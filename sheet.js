// ---- sheet music PDFs made by the LilyPond engraver: every symbol is a drawn shape, so read the shapes ----
async function pdfPages(buffer) {
  const bytes = new Uint8Array(buffer), text = new TextDecoder("latin1").decode(bytes), pages = [];
  const finder = /stream\r?\n/g;
  for (let m; (m = finder.exec(text)); ) {
    let end = text.indexOf("endstream", finder.lastIndex);
    if (end < 0) break;
    const from = finder.lastIndex;
    finder.lastIndex = end + 9;
    while (end > from && (bytes[end - 1] === 10 || bytes[end - 1] === 13)) end--;
    try {
      const page = await new Response(new Blob([bytes.subarray(from, end)]).stream().pipeThrough(new DecompressionStream("deflate"))).text();
      if (page.includes(" cm\n") && page.includes(" m\n")) pages.push(page);
    } catch { /* not a compressed drawing */ }
  }
  return pages;
}
// every filled or stroked shape on a page, with where it sits
function pageShapes(page) {
  const takes = { m: 2, l: 2, c: 6, re: 4, h: 0 }, shapes = [], stack = [];
  let ctm = [1, 0, 0, 1, 0, 0], nums = [], points = [], count = 0, curve = false;
  for (const [t] of page.matchAll(/<[^>]*>|\[[^\]]*\]|\([^)]*\)|\/[\w.]+|[-+]?[\d.]+|[A-Za-z*'"]+/g)) {
    if (/^[-+]?[\d.]+$/.test(t)) { nums.push(Number(t)); continue; }
    if (t === "q") stack.push(ctm);
    else if (t === "Q") ctm = stack.pop() || ctm;
    else if (t === "cm") {
      const a = nums.slice(-6), b = ctm;
      ctm = [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
    } else if (Object.hasOwn(takes, t)) {
      let a = takes[t] ? nums.slice(-takes[t]) : [];
      if (t === "re") a = [a[0], a[1], a[0] + a[2], a[1], a[0], a[1] + a[3], a[0] + a[2], a[1] + a[3]];
      for (let i = 0; i + 1 < a.length; i += 2) points.push([a[i] * ctm[0] + a[i + 1] * ctm[2] + ctm[4], a[i] * ctm[1] + a[i + 1] * ctm[3] + ctm[5]]);
      count++;
    } else if (t === "v" || t === "y") {   // only ties and slurs are drawn with these
      const a = nums.slice(-4);
      for (let i = 0; i + 1 < a.length; i += 2) points.push([a[i] * ctm[0] + a[i + 1] * ctm[2] + ctm[4], a[i] * ctm[1] + a[i + 1] * ctm[3] + ctm[5]]);
      curve = true;
    } else if (["f", "f*", "S", "B", "b", "s", "n"].includes(t)) {
      if (points.length && t !== "n") {
        const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
        shapes.push({ x: ctm[4], y: ctm[5], x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), stroke: t === "S" || t === "s", n: count, curve, unit: Math.abs(ctm[0]), points });
      }
      points = [];
      count = 0;
      curve = false;
    }
    nums = [];
  }
  return shapes;
}
// what each symbol is, told apart by how many strokes draw it and its size in staff spaces
function symbol(n, w, h) {
  const is = (count, wide, high) => n === count && Math.abs(w - wide) < 0.15 && Math.abs(h - high) < 0.15;
  if (is(6, 1.18, 1)) return "black";
  if (is(14, 1.2, 1)) return "half";
  if (is(6, 0.4, 0.4)) return "dot";
  if (is(24, 0.9, 2.46)) return "flat";
  if (is(31, 0.67, 2.7)) return "natural";
  if (n !== 39 && w > 0.95 && w < 1.2 && h > 2.7 && h < 3.1) return "sharp";
  if (is(13, 1.2, 3.3) || is(14, 1.1, 3.3)) return "flag1";
  if (is(29, 1.2, 3.3) || is(34, 1.1, 3.3)) return "flag2";
  if (is(39, 1.08, 3)) return "rest1";
  if (is(20, 0.99, 1.7)) return "rest0.5";
  if (is(31, 1.28, 2.72)) return "rest0.25";
  if (is(10, 1.1, 0.6)) return "rest2";
  if (is(62, 2.68, 7)) return "treble";
  return "";
}
async function pdfTracks(buffer) {
  const track = [], lengths = [];
  let start = 0, key = {};
  for (const page of await pdfPages(buffer)) {
    const shapes = pageShapes(page);
    const lines = shapes.filter((s) => s.stroke && s.y1 - s.y0 < 0.01 && s.x1 - s.x0 > 40 * s.unit).sort((a, b) => b.y0 - a.y0);
    if (lines.length < 5) continue;
    const sp = lines[0].y0 - lines[1].y0, staves = [];
    for (let i = 0; i + 4 < lines.length; i += 5) staves.push({ top: lines[i].y0, bottom: lines[i + 4].y0, things: [] });
    const nearest = (y) => staves.reduce((a, b) => (Math.abs(y - (b.top + b.bottom) / 2) < Math.abs(y - (a.top + a.bottom) / 2) ? b : a));
    const beams = [], stems = [], bars = [], ties = [];
    for (const s of shapes) if (!s.stroke && symbol(s.n, (s.x1 - s.x0) / sp, (s.y1 - s.y0) / sp) === "treble") nearest(s.y).treble = true;
    const away = (y, t) => (y > t.top ? (y - t.top) * (t.treble ? 0.6 : 1) : Math.max(0, t.bottom - y));
    const owner = (y) => staves.reduce((a, b) => (away(y, b) < away(y, a) ? b : a));
    for (const s of shapes) {
      const w = (s.x1 - s.x0) / sp, h = (s.y1 - s.y0) / sp;
      if (s.stroke) {
        if (w < 0.01 && h > 1.5) {
          const onLine = (y) => staves.some((t) => Math.abs(t.top - y) < 0.2 * sp || Math.abs(t.bottom - y) < 0.2 * sp);
          (h > 3.9 && onLine(s.y0) && onLine(s.y1) ? bars : stems).push(s);
        }
        continue;
      }
      if (s.curve) { ties.push(s); continue; }
      if (s.n === 5 && w > 0.8 && h < 2.5) { beams.push(s); continue; }
      const kind = symbol(s.n, w, h);
      if (kind && Math.abs(s.unit - sp) < 0.1 * sp) owner(s.y).things.push({ ...s, kind });
    }
    for (const staff of staves) {
      if (!staff.treble) continue;
      const heads = staff.things.filter((t) => t.kind === "black" || t.kind === "half").sort((a, b) => a.x - b.x);
      if (!heads.length) continue;
      for (const head of heads) head.step = Math.round((2 * (head.y - staff.bottom)) / sp);
      const signature = {};
      for (const sign of staff.things.filter((t) => ["flat", "natural", "sharp"].includes(t.kind))) {
        const step = Math.round((2 * (sign.y - staff.bottom)) / sp), change = { flat: -1, natural: 0, sharp: 1 }[sign.kind];
        const head = heads.find((n) => n.step === step && n.x0 > sign.x && n.x0 - sign.x < 2.4 * sp);
        if (head) head.sign = change;
        else if (sign.x < heads[0].x) signature[(30 + step) % 7] = change;
      }
      key = signature;
      const events = [];
      for (const head of heads) {
        const same = events.find((e) => Math.abs(e.x - head.x) < 0.4 * sp);
        if (same) { same.heads.push(head); continue; }
        events.push({ x: head.x, heads: [head], head });
      }
      for (const e of events) {
        const head = e.head;
        e.beats = head.kind === "half" ? 2 : 1;
        const stem = stems.find((s) => s.x0 > head.x0 - 0.2 * sp && s.x0 < head.x1 + 0.2 * sp && (Math.abs(s.y0 - head.y) < 0.6 * sp || Math.abs(s.y1 - head.y) < 0.6 * sp));
        if (!stem || head.kind === "half") continue;
        const crossing = beams.filter((b) => {
          if (stem.x0 < b.x0 - 0.2 * sp || stem.x0 > b.x1 + 0.2 * sp) return false;
          const end = (x) => { const near = b.points.filter((p) => Math.abs(p[0] - x) < 0.05 * sp); return near.reduce((sum, p) => sum + p[1], 0) / near.length; };
          const at = end(b.x0) + ((end(b.x1) - end(b.x0)) * (stem.x0 - b.x0)) / (b.x1 - b.x0);
          return at > stem.y0 - 0.6 * sp && at < stem.y1 + 0.6 * sp;
        }).length;
        const flag = staff.things.find((t) => t.kind.startsWith("flag") && Math.abs(t.x - stem.x0) < 0.4 * sp && (Math.abs(t.y - stem.y0) < 1.5 * sp || Math.abs(t.y - stem.y1) < 1.5 * sp));
        const tails = Math.max(crossing, flag ? (flag.kind === "flag2" ? 2 : 1) : 0);
        e.beats = 1 / 2 ** tails;
      }
      for (const t of staff.things) if (t.kind.startsWith("rest")) events.push({ x: t.x, rest: t, beats: Number(t.kind.slice(4)) });
      for (const e of events) {
        const from = e.rest || e.head;
        if (staff.things.some((d) => d.kind === "dot" && d.x > from.x && d.x - from.x1 < 1.6 * sp && Math.abs(d.y - from.y) < 0.8 * sp)) e.beats *= 1.5;
      }
      events.sort((a, b) => a.x - b.x);
      const barsHere = bars.filter((b) => b.y0 <= staff.bottom + 0.2 * sp && b.y1 >= staff.top - 0.2 * sp).map((b) => b.x0).sort((a, b) => a - b);
      const edges = [...new Set([...barsHere.filter((x) => x > events[0].x), Infinity])];
      let i = 0;
      for (const edge of edges) {
        const inBar = [];
        while (i < events.length && events[i].x < edge) inBar.push(events[i++]);
        if (!inBar.length) continue;
        const marks = {};
        let now = 0;
        for (const e of inBar) {
          if (e.heads) {
            let top = null;
            for (const head of e.heads) {
              const index = 30 + head.step;
              if (head.sign !== undefined) marks[index] = head.sign;
              const midi = 12 * (Math.floor(index / 7) + 1) + [0, 2, 4, 5, 7, 9, 11][index % 7] + (marks[index] ?? key[index % 7] ?? 0);
              const tied = ties.some((t) => Math.abs(head.x0 - t.x1) < 1.2 * sp && Math.abs(t.y - head.y) < 1.2 * sp);
              if (!tied && (top === null || midi > top)) top = midi;
            }
            if (top !== null) track.push({ at: start + now, midi: top });
          }
          now += e.beats;
        }
        lengths.push(now);
        start += now;
      }
    }
  }
  if (!track.length) throw new Error("no notes");
  const seen = new Map();
  for (const l of lengths) seen.set(l, (seen.get(l) || 0) + 1);
  const usual = [...seen].sort((a, b) => b[1] - a[1])[0][0];
  pdfTracks.report = { bars: lengths.length, uneven: lengths.filter((l) => l !== usual).length, notes: track.length };
  return [track];
}
