// ---- small apps: calculator, timer, notes and a drawing pad. Everything stays on this device ----
const toolStyle = document.createElement("style");
toolStyle.textContent = `#tool{position:fixed;inset:0;z-index:5;display:none;flex-direction:column;gap:10px;background:linear-gradient(#0b1f33,#030a10);color:#dff6ff;padding:calc(env(safe-area-inset-top) + 12px) 12px calc(env(safe-area-inset-bottom) + 12px)}
#tool.open{display:flex}#tool .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}#tool .row>b{margin-right:auto;color:#35e0ff;letter-spacing:3px}
#tool button{background:#0d2b3d;color:#35e0ff;border:0;border-radius:14px;padding:10px 14px;font-size:16px;touch-action:manipulation}
#tool .body{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:10px;width:100%;max-width:460px;margin:0 auto}
#tool output{display:block;text-align:right;font-size:38px;min-height:56px;overflow-wrap:anywhere;background:#0a1c2b;border-radius:14px;padding:12px}
#tool .keys{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}#tool .keys button{font-size:24px;padding:16px 0}
#tool .big{text-align:center;font-size:52px;font-variant-numeric:tabular-nums}#tool .mid{justify-content:center}
#tool input[type=text],#tool input[type=number]{flex:1;min-width:0;background:#0a1c2b;color:#dff6ff;border:1px solid #1d4a63;border-radius:12px;padding:10px;font-size:16px}
#tool ul{list-style:none;margin:0;padding:0}#tool li{display:flex;gap:8px;align-items:flex-start;background:#0a1c2b;border-radius:12px;padding:10px;margin-bottom:6px}#tool li span{flex:1;white-space:pre-wrap;overflow-wrap:anywhere}
#tool canvas{flex:1;min-height:0;width:100%;background:#fff;border-radius:14px;touch-action:none}
#tool .ink{width:36px;height:36px;border-radius:50%;padding:0}#tool .ink.on{outline:3px solid #fff}`;
document.head.append(toolStyle);

const tool = document.createElement("div");
tool.id = "tool";
tool.innerHTML = '<div class="row"><b></b><button type="button">✕ Chat</button></div><div class="body"></div>';
document.body.append(tool);
tool.addEventListener("touchstart", (e) => e.stopPropagation(), { passive: true });   // not a private-mode pull
const toolBody = tool.querySelector(".body");
let toolTimer = null;
const closeTool = () => { clearInterval(toolTimer); tool.classList.remove("open"); };
tool.querySelector(".row button").onclick = closeTool;
const toolPart = (tag, props = {}) => Object.assign(document.createElement(tag), tag === "button" ? { type: "button" } : {}, props);

const TOOLS = {
  calculator() {
    const screen = toolPart("output"), keys = toolPart("div", { className: "keys" });
    let sum = "", answered = false;
    for (const key of ["C", "(", ")", "⌫", "7", "8", "9", "÷", "4", "5", "6", "×", "1", "2", "3", "−", "0", ".", "=", "+"]) {
      keys.append(toolPart("button", { textContent: key, onclick() {
        if (key === "C") sum = "";
        else if (key === "⌫") sum = sum.slice(0, -1);
        else if (key === "=") {
          const value = calculate(sum.replace(/÷/g, "/").replace(/×/g, "*").replace(/−/g, "-"));
          screen.textContent = value === null ? "Can't work that out" : value;
          sum = value === null ? "" : String(value);
          answered = true;
          return;
        } else {
          if (answered && /[\d.(]/.test(key)) sum = "";     // a new number starts a new sum
          sum += key;
        }
        answered = false;
        screen.textContent = sum || "0";
      } }));
    }
    screen.textContent = "0";
    toolBody.append(screen, keys);
  },
  timer() {
    // countdown: handed to JARVIS's own timers, so it rings even after you leave this screen
    const minutes = toolPart("input", { type: "number", min: "1", max: "1440", inputMode: "numeric", placeholder: "Minutes" });
    const note = toolPart("div", { className: "mid row" }), left = toolPart("div", { className: "big" });
    const start = (m) => {
      if (!(m > 0 && m <= 1440)) { note.textContent = "Pick 1 to 1440 minutes."; return; }
      add("timers", { due: Date.now() + m * 60000, text: `Your ${m} minute timer is done` });
      note.textContent = `Timer set for ${m} minute${m === 1 ? "" : "s"}. Keep JARVIS open.`;
    };
    const quick = toolPart("div", { className: "row mid" });
    for (const m of [1, 5, 10, 25]) quick.append(toolPart("button", { textContent: `${m} min`, onclick: () => start(m) }));
    const own = toolPart("div", { className: "row" });
    own.append(minutes, toolPart("button", { textContent: "Start", onclick: () => start(Number(minutes.value)) }));
    // stopwatch
    const watch = toolPart("div", { className: "big", textContent: "0:00.0" }), buttons = toolPart("div", { className: "row mid" });
    let from = null, kept = 0;
    const spent = () => kept + (from === null ? 0 : Date.now() - from);
    const clockText = (ms) => `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(1).padStart(4, "0")}`;
    const go = toolPart("button", { textContent: "▶ Start stopwatch", onclick() {
      if (from === null) from = Date.now(); else { kept = spent(); from = null; }
      go.textContent = from === null ? "▶ Start stopwatch" : "⏸ Stop";
      watch.textContent = clockText(spent());
    } });
    buttons.append(go, toolPart("button", { textContent: "Reset", onclick() { kept = 0; from = from === null ? null : Date.now(); watch.textContent = clockText(spent()); } }));
    toolTimer = setInterval(() => {
      watch.textContent = clockText(spent());
      const next = load("timers").sort((a, b) => a.due - b.due)[0];
      const s = next ? Math.max(0, Math.ceil((next.due - Date.now()) / 1000)) : 0;
      left.textContent = next ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "";
    }, 100);
    toolBody.append(quick, own, note, left, watch, buttons);
  },
  notes() {
    const form = toolPart("form", { className: "row" }), input = toolPart("input", { type: "text", maxLength: 500, placeholder: "New note" }), list = toolPart("ul");
    const draw = () => list.replaceChildren(...(load("notes").length ? load("notes").map((n) => {
      const row = toolPart("li");
      row.append(toolPart("span", { textContent: n.text }), toolPart("button", { textContent: "🗑", ariaLabel: "Delete note", onclick() {
        if (!confirm("Delete this note?")) return;
        save("notes", load("notes").filter((x) => x.id !== n.id));
        draw();
      } }));
      return row;
    }) : [toolPart("li", { textContent: "No notes yet." })]));
    form.append(input, toolPart("button", { type: "submit", textContent: "Add" }));
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!input.value.trim()) return;
      add("notes", { text: input.value.trim() });
      input.value = "";
      draw();
    };
    draw();
    toolBody.append(form, list);
  },
  draw() {
    const inks = toolPart("div", { className: "row mid" }), sheet = toolPart("canvas", { width: 900, height: 1200 }), paint = sheet.getContext("2d");
    const blank = () => { paint.fillStyle = "#fff"; paint.fillRect(0, 0, sheet.width, sheet.height); };
    let ink = "#111111", last = null;
    for (const colour of ["#111111", "#e03131", "#1c7ed6", "#2f9e44", "#f08c00", "#ffffff"]) {
      const button = toolPart("button", { className: "ink" + (colour === ink ? " on" : ""), ariaLabel: colour === "#ffffff" ? "Eraser" : "Colour " + colour, textContent: colour === "#ffffff" ? "⌫" : "" });
      button.style.background = colour;
      button.onclick = () => { ink = colour; for (const b of inks.querySelectorAll(".ink")) b.classList.toggle("on", b === button); };
      inks.append(button);
    }
    inks.append(toolPart("button", { textContent: "Clear", onclick: () => confirm("Clear the drawing?") && blank() }),
      toolPart("button", { textContent: "💾 Save", onclick: () => sheet.toBlob(async (blob) => {
        const file = new File([blob], "jarvis-drawing.png", { type: "image/png" });
        if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
          try { await navigator.share({ files: [file] }); return; } catch (error) { if (error.name === "AbortError") return; }
        }
        const link = toolPart("a", { href: URL.createObjectURL(blob), download: file.name });
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 5000);
      }) }));
    // the sheet is shown shrunk to fit, keeping its shape, so find the finger inside that shape
    const point = (e) => {
      const box = sheet.getBoundingClientRect(), scale = Math.min(box.width / sheet.width, box.height / sheet.height);
      return [(e.clientX - box.x - (box.width - sheet.width * scale) / 2) / scale, (e.clientY - box.y - (box.height - sheet.height * scale) / 2) / scale];
    };
    const line = (from, to) => {
      paint.strokeStyle = ink;
      paint.lineWidth = ink === "#ffffff" ? 48 : 9;
      paint.lineCap = "round";
      paint.beginPath();
      paint.moveTo(...from);
      paint.lineTo(...to);
      paint.stroke();
    };
    sheet.style.objectFit = "contain";
    sheet.style.background = "transparent";
    sheet.onpointerdown = (e) => { sheet.setPointerCapture?.(e.pointerId); last = point(e); line(last, last); };
    sheet.onpointermove = (e) => { if (last) { const now = point(e); line(last, now); last = now; } };
    sheet.onpointerup = sheet.onpointercancel = () => { last = null; };
    blank();
    toolBody.append(inks, sheet);
  },
};
const TOOL_NAMES = { calculator: "Calculator", timer: "Timer", notes: "Notes", draw: "Draw" };

function openTool(name) {
  document.getElementById("box")?.blur();
  clearInterval(toolTimer);
  toolBody.replaceChildren();
  tool.querySelector(".row b").textContent = TOOL_NAMES[name].toUpperCase();
  TOOLS[name]();
  tool.classList.add("open");
}
for (const [name, icon] of [["calculator", "🧮"], ["timer", "⏱️"], ["notes", "📝"], ["draw", "🎨"]]) {
  document.querySelector("#home .cards")?.append(toolPart("button", { innerHTML: `<b>${icon}</b>${TOOL_NAMES[name]}`, onclick: () => openTool(name) }));
}
// on the PC each app is its own tab, which has its own close button
if (Object.hasOwn(TOOL_NAMES, location.hash.slice(1))) {
  openTool(location.hash.slice(1));
  tool.querySelector(".row button").style.display = "none";
}
