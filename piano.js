// ---- piano lessons: notes fall onto the keys and wait until you play them ----
const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const noteName = (midi) => NOTE_NAMES[midi % 12];
const noteHz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
const KEY_LOW = 48;
const KEY_HIGH = 84;   // three octaves, with middle C in the lower half
// Old tunes that anyone may use. "E4:2" holds that note twice as long.
const PIANO_SONGS = {
  "Mary had a little lamb": "E4 D4 C4 D4 E4 E4 E4:2 D4 D4 D4:2 E4 G4 G4:2 E4 D4 C4 D4 E4 E4 E4 E4 D4 D4 E4 D4 C4:4",
  "Twinkle twinkle": "C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2",
  "Ode to Joy": "E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:0.5 D4:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:0.5 C4:2",
  "Jingle Bells": "E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4 D4 E4:4 F4 F4 F4 F4 F4 E4 E4 E4 E4 D4 D4 E4 D4:2 G4:2",
  "Happy Birthday": "C4:0.5 C4:0.5 D4 C4 F4 E4:2 C4:0.5 C4:0.5 D4 C4 G4 F4:2 C4:0.5 C4:0.5 C5 A4 F4 E4 D4 A#4:0.5 A#4:0.5 A4 F4 G4 F4:2",
  "Für Elise (opening)": "E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5 D5:0.5 C5:0.5 A4:1.5 C4:0.5 E4:0.5 A4:0.5 B4:1.5 E4:0.5 G#4:0.5 B4:0.5 C5:1.5 E4:0.5 E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5 D5:0.5 C5:0.5 A4:2",
  "Canon (Pachelbel)": "E5:2 D5:2 C5:2 B4:2 A4:2 G4:2 A4:2 B4:2 C5 D5 E5 C5 D5 C5 B4 D5 C5 B4 A4 C5 B4:2 G4:2",
  "Amazing Grace": "C4 F4:2 A4:0.5 F4:0.5 A4:2 G4 F4:2 D4 C4:2 C4 F4:2 A4:0.5 F4:0.5 A4:2 G4:0.5 A4:0.5 C5:3",
  "When the Saints": "C4 E4 F4 G4:4 C4 E4 F4 G4:4 C4 E4 F4 G4:2 E4:2 C4:2 E4:2 D4:4",
};
function readSong(text) {
  let at = 0;
  return text.split(" ").map((word) => {
    const [, letter, sharp, octave, length] = word.match(/^([A-G])(#?)(\d)(?::([\d.]+))?$/);
    const midi = 12 * (Number(octave) + 1) + NOTE_NAMES.indexOf(letter + sharp);
    const note = { midi, at, beats: Number(length || 1) };
    at += note.beats;
    return note;
  });
}

// Which note is this sound? Returns a MIDI number, or null for noise and silence.
function pitchOf(samples, rate) {
  let power = 0;
  for (const v of samples) power += v * v;
  if (Math.sqrt(power / samples.length) < 0.01) return null;
  const size = samples.length >> 1, shortest = Math.floor(rate / 1100), longest = Math.min(size - 1, Math.ceil(rate / 120));
  const score = new Float32Array(longest + 2);
  let best = 0;
  for (let lag = shortest; lag <= longest + 1; lag++) {
    let both = 0, each = 0;
    for (let i = 0; i < size; i++) { both += samples[i] * samples[i + lag]; each += samples[i] ** 2 + samples[i + lag] ** 2; }
    score[lag] = each ? 2 * both / each : 0;
    if (lag <= longest) best = Math.max(best, score[lag]);
  }
  if (best < 0.8) return null;
  // the first strong peak is the note itself; later ones are octaves below it
  for (let lag = shortest + 1; lag <= longest; lag++) {
    if (score[lag] >= best * 0.93 && score[lag] >= score[lag - 1] && score[lag] >= score[lag + 1]) {
      const bend = score[lag - 1] - 2 * score[lag] + score[lag + 1];
      const exact = lag + (bend ? (score[lag - 1] - score[lag + 1]) / (2 * bend) : 0);
      return Math.round(69 + 12 * Math.log2(rate / exact / 440));
    }
  }
  return null;
}

const pianoStyle = document.createElement("style");
pianoStyle.textContent = `#piano{position:fixed;inset:0;z-index:6;display:none;flex-direction:column;background:linear-gradient(#0b1f33,#030a10);padding:calc(env(safe-area-inset-top) + 10px) 8px calc(env(safe-area-inset-bottom) + 10px);-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#piano.open{display:flex}#piano .bar{display:flex;gap:6px;align-items:center;flex-wrap:wrap}#piano .bar b{margin-right:auto;color:#35e0ff;letter-spacing:3px}
#piano select{font:inherit;background:#092331;color:#e6f7ff;border:1px solid #1d5b73;border-radius:14px;padding:7px 8px;flex:1 0 100%;min-width:0}
#piano .on{outline:2px solid #35e0ff}#say{min-height:44px;margin:8px 4px 4px;text-align:center;color:#cdeffb}
#fall{flex:1;min-height:0;width:100%;display:block}
#keys{position:relative;height:30vh;max-height:220px;min-height:130px;flex:none;touch-action:none}
#keys div{position:absolute;top:0;display:flex;align-items:flex-end;justify-content:center;padding-bottom:6px;font-size:12px;border-radius:0 0 7px 7px}
#keys .white{height:100%;background:#eef7fb;color:#35586a;border:1px solid #06141f}
#keys .black{height:60%;background:#0c1116;color:#9fc3d3;z-index:1;font-size:10px}
#keys div.next{background:#35e0ff;color:#02202b}#keys div.down{filter:brightness(.7);background:#4cd97b;color:#02200d}`;
// the piano is always sideways: turned by us when the phone is upright, so rotation lock doesn't matter
pianoStyle.textContent += `
#piano.open{padding:8px max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left))}
#piano .bar{flex-wrap:nowrap;margin-top:0!important;margin-bottom:5px}
#piano select{flex:0 1 170px;padding:5px 8px}#piano select[data-speed],#piano select[data-level]{flex:0 0 auto}#piano button{padding:5px 11px;font-size:14px}
#say{min-height:20px;margin:0;font-size:14px}
#keys{height:40%;max-height:none;min-height:110px}
`;
document.head.append(pianoStyle);

const piano = document.createElement("div");
piano.id = "piano";
piano.innerHTML = '<div class="bar"><b>PIANO</b><button type="button" data-do="record">➕ Record a song</button><button type="button" data-do="taps">👆 Tap keys</button><button type="button" data-do="delete" hidden>🗑 Delete song</button><button type="button" data-do="leave">✕ Chat</button></div><div class="bar"><select aria-label="Song"></select><select aria-label="Speed" data-speed><option value="0.5">🐢 0.5×</option><option value="0.75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option><option value="1.5">🐇 1.5×</option></select><select aria-label="Difficulty" data-level><option value="easy">🟢 Easy</option><option value="normal" selected>🟡 Normal</option><option value="hard">🔴 Hard</option></select><button type="button" data-do="hands">🤚 One hand</button><button type="button" data-do="learn">🐢 Practice</button><button type="button" data-do="play">▶ Play</button><button type="button" data-do="listen">👂 Hear it</button><button type="button" data-do="mic">🎤 Mic off</button></div><div id="say"></div><canvas id="fall"></canvas><div id="keys"></div>';
document.body.append(piano);
const songPick = piano.querySelector("select"), say = piano.querySelector("#say"), fall = piano.querySelector("#fall"), keys = piano.querySelector("#keys");
for (const name of Object.keys(PIANO_SONGS)) songPick.add(new Option(name));

const isBlack = (midi) => noteName(midi).endsWith("#");
let WHITES = [];
// where a key sits across the keyboard, as fractions of its width
function spot(midi) {
  const each = 1 / WHITES.length;
  if (!isBlack(midi)) return [WHITES.indexOf(midi) * each, each];
  return [(WHITES.indexOf(midi - 1) + 0.68) * each, each * 0.64];
}
const keyOf = new Map();
function buildKeys() {
keys.replaceChildren();
keyOf.clear();
WHITES = [];
for (let m = KEY_LOW; m <= KEY_HIGH; m++) if (!isBlack(m)) WHITES.push(m);
for (let m = KEY_LOW; m <= KEY_HIGH; m++) {
  const key = document.createElement("div"), [left, width] = spot(m);
  key.className = isBlack(m) ? "black" : "white";
  key.style.left = left * 100 + "%";
  key.style.width = width * 100 + "%";
  key.textContent = noteName(m);
  key.dataset.midi = m;
  keys.append(key);
  keyOf.set(m, key);
}
}
buildKeys();

let tones = null;
// iPhones drop the sound after a lock, a call or using the microphone, so wake it or make a new one
function wakeSound() {
  const Audio_ = window.AudioContext || window.webkitAudioContext;
  if (!tones || tones.state === "closed" || tones.state === "interrupted") {
    tones?.close().catch(() => {});
    tones = new Audio_();
  }
  if (tones.state !== "running") tones.resume().catch(() => {});
}
// "playback" also makes sound while the iPhone's silent switch is on (newer iPhones only)
const soundFor = (kind) => { try { if (navigator.audioSession) navigator.audioSession.type = kind; } catch {} };
function sound(midi, seconds = 0.9) {
  wakeSound();
  const now = tones.currentTime, gain = tones.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.35, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  gain.connect(tones.destination);
  for (const [times, type] of [[1, "triangle"], [2, "sine"]]) {
    const wave = tones.createOscillator();
    wave.type = type;
    wave.frequency.value = noteHz(midi) * times;
    wave.connect(gain);
    wave.start(now);
    wave.stop(now + seconds);
  }
}

// ---- the lesson ----
let sounded = 0, lesson = [], step = 0, mistakes = 0, mode = "free", clock = 0, lastFrame = 0, running = false, demo = [];
const AHEAD = 4;
let NORMAL_BEAT = 0.55, heardTiming = null;
const timings = () => { try { return JSON.parse(localStorage.getItem("jarvis.timing")) || {}; } catch { return {}; } };
let BEAT = NORMAL_BEAT, both = false;   // seconds a beat lasts, beats visible above the keys

const CHORDS = [[48, [0, 4, 7]], [53, [5, 9, 0]], [55, [7, 11, 2]], [57, [9, 0, 4]], [52, [4, 8, 11]], [50, [2, 5, 9]]];
function addLeftHand(song) {
  let bar = -1;
  for (const note of song) {
    const here = Math.floor(note.at / 4);
    if (here === bar) continue;
    bar = here;
    const inBar = song.filter((n) => Math.floor(n.at / 4) === here);
    const fit = ([, tones]) => inBar.reduce((sum, n) => sum + (tones.includes(n.midi % 12) ? n.beats : 0), 0);
    note.left = CHORDS.reduce((best, chord) => (fit(chord) > fit(best) ? chord : best))[0];
  }
  return song;
}
let leftDone = false, rightDone = false;
// Easy: one note a beat at most and no holding. Hard: no lit keys or letter names, and tighter timing.
let level = localStorage.getItem("jarvis.level") || "normal";
function easier(song) {
  const kept = song.filter((note, i) => !i || Math.floor(note.at) !== Math.floor(song[i - 1].at));
  return kept.map((note, i) => ({ ...note, beats: kept[i + 1] ? kept[i + 1].at - note.at : note.beats }));
}
// ---- Play: the song keeps going, and every note counts if it's played close to its time ----
let EARLY = 0.6, LATE = 0.9;   // beats, set by the difficulty
function tally(midi) {
  const near = (note) => clock >= note.at - EARLY && clock <= note.at + LATE;
  const note = lesson.find((n) => !n.hit && noteName(n.midi) === noteName(midi) && near(n));
  if (note) { note.hit = true; say.textContent = "Good."; return; }
  const low = lesson.find((n) => n.left && !n.leftHit && noteName(n.left) === noteName(midi) && near(n));
  if (low) { low.leftHit = true; say.textContent = "Good."; return; }
  mistakes++;
  say.textContent = `${noteName(midi)} wasn't it. Keep going.`;
}
function playOn(beats) {
  clock += beats;
  const was = step;
  while (step < lesson.length - 1 && clock > lesson[step].at + 0.4 && clock >= lesson[step + 1].at - EARLY) step++;
  if (step !== was) mark();
  if (clock <= lesson[lesson.length - 1].at + LATE + 0.3) return;
  const wanted = lesson.length + lesson.filter((n) => n.left).length;
  const hits = lesson.filter((n) => n.hit).length + lesson.filter((n) => n.leftHit).length;
  const score = Math.round((100 * hits) / (wanted + mistakes));
  say.textContent = `You got ${hits} of ${wanted} notes, with ${mistakes} wrong. Score ${score}%. ${score > 90 ? "Excellent." : "Tap Play to try again."}`;
  mode = "free";
  mark();
}
function mark() {
  const now = mode === "learn" || mode === "play" ? lesson[step] : null;
  for (const [midi, key] of keyOf) key.classList.toggle("next", level !== "hard" && !!now && (now.midi === midi && !rightDone || now.left === midi && !leftDone));
}
function quiet() {
  demo.forEach(clearTimeout); demo = [];
  for (const key of keyOf.values()) key.classList.remove("down");   // the timers that would have let go are gone
}
function begin(kind) {
  quiet();
  NORMAL_BEAT = (backing.src && syncs()[songPick.value]?.beat) || timings()[songPick.value]?.beat || 0.55;
  BEAT = NORMAL_BEAT / Number(piano.querySelector("[data-speed]").value);
  lesson = readSong(PIANO_SONGS[songPick.value]);
  if (level === "easy") lesson = easier(lesson);
  if (both) addLeftHand(lesson);
  leftDone = rightDone = false;
  holding = null; step = 0; mistakes = 0; mode = kind; clock = -AHEAD * 0.6;
  for (const note of lesson) note.hit = note.leftHit = false;
  [EARLY, LATE] = level === "easy" ? [0.9, 1.3] : level === "hard" ? [0.3, 0.45] : [0.6, 0.9];
  if (kind === "play") { clock = -AHEAD; say.textContent = "Keep up. It won't wait for you."; }
  if (kind === "learn") say.textContent = "Play the lit key. The note waits for you.";
  if (kind === "listen") {
    say.textContent = "Listen and watch.";
    sounded = 0;
    clock = -0.5;
  }
  mark();
}
// ---- note length: a long note has to keep sounding before it counts ----
let holding = null;
const fingers = new Set();   // screen keys being held down
function strike(midi) {
  holding = null;
  const wanted = mode === "learn" ? lesson[step] : null;
  if (wanted?.left && !leftDone) {
    if (midi === wanted.left) {
      leftDone = true;
      if (!rightDone) { say.textContent = `Left hand ✓. Now ${noteName(wanted.midi)} with your right.`; return mark(); }
      midi = wanted.midi;
    } else if (midi === wanted.midi) {
      rightDone = true;
      say.textContent = `Right hand ✓. Now ${noteName(wanted.left)} with your left.`;
      return mark();
    }
  }
  if (!wanted || midi !== wanted.midi || wanted.beats < 1 || level === "easy") return played(midi);
  const now = performance.now();
  holding = { midi, beats: wanted.beats, from: now, seen: now, need: wanted.beats * BEAT * (level === "hard" ? 850 : 700) };   // most of its length
  say.textContent = `Hold ${noteName(midi)}…`;
}
function checkHold() {
  if (!holding) return;
  if (mode !== "learn") { holding = null; return; }
  const now = performance.now();
  if (fingers.has(holding.midi)) holding.seen = now;
  if (now - holding.from >= holding.need && now - holding.seen < 250) {
    const midi = holding.midi;
    holding = null;
    played(midi);
  } else if (now - holding.seen >= 250) {
    say.textContent = `Too short. Hold ${noteName(holding.midi)} for ${holding.beats} beat${holding.beats === 1 ? "" : "s"}, then play it again.`;
    holding = null;
    if (mic) mic.sent = null;
  }
}

function played(midi) {
  if (mode === "record") return keep(midi);
  if (mode === "play") return tally(midi);
  if (mode !== "learn") return;
  const wanted = lesson[step];
  if (midi !== wanted.midi) {
    mistakes++;
    say.textContent = `That was ${noteName(midi)}. Try ${noteName(wanted.midi)}, ${midi < wanted.midi ? "higher" : "lower"}.`;
    return;
  }
  step++;
  leftDone = rightDone = false;
  if (mic) mic.ready = false;
  if (step === lesson.length) {
    const score = Math.round(100 * lesson.length / (lesson.length + mistakes));
    say.textContent = `Song finished! ${score}% clean, ${mistakes} wrong note${mistakes === 1 ? "" : "s"}. ${score > 90 ? "Excellent." : "Try it once more."}`;
    mode = "free";
  } else say.textContent = step % 6 ? "Good." : "Nicely done, keep going.";
  mark();
}

function draw(time) {
  if (!running) return;
  const passed = Math.min(0.1, (time - lastFrame) / 1000 || 0);
  lastFrame = time;
  const ratio = window.devicePixelRatio || 1, width = fall.clientWidth, height = fall.clientHeight;
  if (fall.width !== Math.round(width * ratio) || fall.height !== Math.round(height * ratio)) { fall.width = width * ratio; fall.height = height * ratio; }
  const pen = fall.getContext("2d");
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  pen.clearRect(0, 0, width, height);
  if (mode === "learn") clock = Math.min(clock + passed * boost / BEAT, lesson[step].at);   // wait at the key
  if (mode === "play") playOn(passed * boost / BEAT);
  if (mode === "listen") {
    clock += passed * boost / BEAT;
    while (sounded < lesson.length && lesson[sounded].at <= clock) {
      const note = lesson[sounded++], long = note.beats * BEAT / boost;
      sound(note.midi, Math.max(0.3, long));
      if (note.left) sound(note.left, BEAT * 3.5 / boost);
      keyOf.get(note.midi).classList.add("down");
      demo.push(setTimeout(() => keyOf.get(note.midi).classList.remove("down"), long * 850));
    }
    const last = lesson[lesson.length - 1];
    if (clock > last.at + last.beats) { mode = "free"; say.textContent = "Now tap Practice or Play."; }
  }
  if (mode === "learn" || mode === "listen" || mode === "play") {
    const unit = height / AHEAD;
    lesson.forEach((note, i) => {
      if (mode === "learn" && i < step) return;
      if (note.left && !(mode === "learn" && i === step && leftDone)) {
        const base = height - (note.at - clock) * unit, high = unit * 2 - 4, [x, wide] = spot(note.left);
        if (base >= 0 && base - high <= height) {
          pen.fillStyle = note.leftHit ? "#4cd97b" : mode !== "listen" && i === step ? "#b9a6ff" : "#4b3a8f";
          pen.fillRect(x * width + 2, base - high, wide * width - 4, high);
          pen.fillStyle = "#14092e";
          pen.font = "bold 13px system-ui";
          pen.textAlign = "center";
          if (level !== "hard") pen.fillText(noteName(note.left), (x + wide / 2) * width, base - 6);
        }
      }
      const bottom = height - (note.at - clock) * unit, tall = Math.max(18, note.beats * unit - 4);
      if (bottom < 0 || bottom - tall > height) return;
      const [left, w] = spot(note.midi);
      pen.fillStyle = note.hit && mode === "play" ? "#4cd97b" : mode !== "listen" && i === step ? "#35e0ff" : "#1d6f8c";
      pen.beginPath();
      if (pen.roundRect) pen.roundRect(left * width + 2, bottom - tall, w * width - 4, tall, 7);
      else pen.rect(left * width + 2, bottom - tall, w * width - 4, tall);
      pen.fill();
      if (holding && i === step) {   // fills up while you hold the note
        const done = Math.min(1, (performance.now() - holding.from) / holding.need);
        pen.fillStyle = "#4cd97b";
        pen.fillRect(left * width + 2, bottom - tall * done, w * width - 4, tall * done);
      }
      pen.fillStyle = "#02131c";
      pen.font = "bold 13px system-ui";
      pen.textAlign = "center";
      if (level !== "hard") pen.fillText(noteName(note.midi), (left + w / 2) * width, bottom - 6);
    });
  }
  hear();
  checkHold();
  requestAnimationFrame(draw);
}

// ---- listening to a real piano through the microphone ----
let mic = null;
async function toggleMic() {
  const button = piano.querySelector('[data-do="mic"]');
  if (mic) { mic.stream.getTracks().forEach((t) => t.stop()); mic.audio.close(); mic = null; soundFor("playback"); button.classList.remove("on"); button.textContent = "🎤 Mic off"; say.textContent = "Microphone off."; return; }
  try {
    soundFor("play-and-record");
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const audio = new (window.AudioContext || window.webkitAudioContext)();
    const ears = audio.createAnalyser();
    ears.fftSize = 2048;
    audio.createMediaStreamSource(stream).connect(ears);
    audio.resume();
    const wide = audio.createAnalyser();
    wide.fftSize = 8192;
    wide.smoothingTimeConstant = 0.2;
    audio.createMediaStreamSource(stream).connect(wide);
    mic = { wide, spectrum: new Float32Array(wide.frequencyBinCount), ready: true, before: 0, count: 0, stream, audio, ears, data: new Float32Array(ears.fftSize), seen: null, sent: null, loud: 0 };
    button.classList.add("on");
    button.textContent = "🎤 Listening";
    say.textContent = "Listening. The sound stays on your phone. Play your piano.";
    return true;
  } catch {
    soundFor("playback");
    say.textContent = "I couldn't use the microphone. Allow it in your phone's settings, or tap the keys here.";
    setTaps(true);
  }
  return !!mic;
}
function present(midi, spectrum, floor) {
  const each = mic.audio.sampleRate / (spectrum.length * 2);
  return [1, 2].some((times) => {
    const f = noteHz(midi) * times;
    for (let i = Math.floor((f * 0.975) / each); i <= Math.ceil((f * 1.025) / each); i++)
      if (spectrum[i] > floor && spectrum[i] >= spectrum[i - 2] && spectrum[i] >= spectrum[i + 2]) return true;
    return false;
  });
}
function hearBoth(loud) {
  const wanted = lesson[step];
  mic.wide.getFloatFrequencyData(mic.spectrum);
  const floor = Math.max(-60, Math.max(...mic.spectrum.subarray(10, 400)) - 30);
  const right = loud > 0.01 && present(wanted.midi, mic.spectrum, floor);
  const left = !wanted.left || (loud > 0.01 && present(wanted.left, mic.spectrum, floor));
  if (holding) { if (right) holding.seen = performance.now(); return; }
  if (!right || loud > mic.before * 1.3) mic.ready = true;   // released, or struck again
  mic.before = loud;
  mic.count = right && left ? mic.count + 1 : 0;
  if (mic.ready && mic.count === 4) {
    mic.ready = false;
    leftDone = true;
    strike(wanted.midi);
  }
}
function hear() {
  if (!mic) return;
  mic.ears.getFloatTimeDomainData(mic.data);
  const loud = Math.sqrt(mic.data.reduce((sum, v) => sum + v * v, 0) / mic.data.length);
  if (loud > mic.loud * 1.6 && loud > 0.03) mic.sent = null;   // struck again
  mic.loud = loud;
  if (both && mode === "learn") return hearBoth(loud);
  const midi = pitchOf(mic.data, mic.audio.sampleRate);
  if (midi === null) { if (loud < 0.01) mic.sent = null; mic.count = 0; return; }
  const now = performance.now();
  if (holding && noteName(midi) === noteName(holding.midi)) holding.seen = now;
  const last = mode === "record" ? taken[taken.length - 1] : null;
  if (last && noteName(midi) === noteName(last.midi) && now - last.end < 250) last.end = now;
  mic.count = midi === mic.seen ? mic.count + 1 : 1;
  mic.seen = midi;
  if (mic.count === 3 && midi !== mic.sent) {
    mic.sent = midi;
    const wanted = mode === "learn" || mode === "play" ? lesson[step].midi : null;
    strike(wanted !== null && noteName(wanted) === noteName(midi) ? wanted : midi);
  }
}

let screenKeys = false, taken = [];
function setTaps(on) {
  screenKeys = on;
  piano.querySelector('[data-do="taps"]').classList.toggle("on", on);
}
let mySongs = {};
try {
  for (const [name, notes] of Object.entries(JSON.parse(localStorage.getItem("jarvis.songs")) || {}))
    if (/^([A-G]#?[45](:[\d.]+)?)( [A-G]#?[45](:[\d.]+)?)*$/.test(notes)) mySongs[name] = notes;
} catch { /* damaged list: start again */ }
for (const [name, notes] of Object.entries(mySongs)) { PIANO_SONGS[name] = notes; songPick.add(new Option("⭐ " + name, name)); }
const showDelete = () => { piano.querySelector('[data-do="delete"]').hidden = !Object.hasOwn(mySongs, songPick.value); };

function keep(midi) {
  while (midi < KEY_LOW) midi += 12;   // songs are stored within the keys on screen
  while (midi > KEY_HIGH) midi -= 12;
  const when = performance.now();
  taken.push({ midi, when, end: when });
  recordButton().textContent = `✅ Save (${taken.length})`;
  say.textContent = `Heard ${noteName(midi)}. Keep playing, then tap Save.`;
}
const recordButton = () => piano.querySelector('[data-do="record"]');
function stopRecording() {
  taken = [];
  recordButton().textContent = "➕ Record a song";
  recordButton().classList.remove("on");
  if (mode === "record") mode = "free";
}
async function record() {
  if (mode !== "record") {
    quiet(); stopRecording(); mode = "record"; mark();
    recordButton().classList.add("on");
    recordButton().textContent = "✅ Save (0)";
    say.textContent = "Play your song one note at a time.";
    if (!mic && !screenKeys) await toggleMic();
    return;
  }
  if (taken.length < 2) { stopRecording(); say.textContent = "Nothing saved: I heard fewer than two notes."; return; }
  const name = (prompt("Name this song") || "").trim().slice(0, 40);
  if (!name) return;   // still recording, so nothing is lost
  if (Object.hasOwn(PIANO_SONGS, name) && !Object.hasOwn(mySongs, name)) { say.textContent = "That name is already used. Tap Save again."; return; }
  const notes = taken.map((n, i) => {
    const length = (n.end - n.when) / 1000 / NORMAL_BEAT;   // how long the note sounded
    const beats = Math.max(0.5, Math.min(4, Math.round(length * 2) / 2));
    return noteName(n.midi) + (Math.floor(n.midi / 12) - 1) + (beats === 1 ? "" : ":" + beats);
  }).join(" ");
  if (!Object.hasOwn(mySongs, name)) songPick.add(new Option("⭐ " + name, name));
  mySongs[name] = PIANO_SONGS[name] = notes;
  localStorage.setItem("jarvis.songs", JSON.stringify(mySongs));
  songPick.value = name;
  stopRecording(); showDelete();
  say.textContent = `Saved "${name}". Tap Practice to learn it.`;
}
function removeSong() {
  const name = songPick.value;
  if (!Object.hasOwn(mySongs, name) || !confirm(`Delete "${name}"?`)) return;
  delete mySongs[name];
  delete PIANO_SONGS[name];
  store("readwrite", (s) => s.delete(name)).catch(() => {});
  saveSync(name, null);
  for (const [key, all] of [["jarvis.timing", timings()], ["jarvis.shifts", shifts()]]) { delete all[name]; localStorage.setItem(key, JSON.stringify(all)); }
  backingFor = null;
  songPick.remove(songPick.selectedIndex);
  localStorage.setItem("jarvis.songs", JSON.stringify(mySongs));
  quiet(); mode = "free"; showDelete(); mark();
}

keys.addEventListener("pointerdown", (e) => {
  const key = e.target.closest("[data-midi]");
  if (!key) return;
  e.preventDefault();
  const midi = Number(key.dataset.midi);
  if (!screenKeys) { say.textContent = "Play it on your real piano. To play on the screen, turn on 👆 Tap keys."; return; }
  sound(midi);
  key.classList.add("down");
  fingers.add(midi);
  const started = performance.now();
  const lift = () => {
    fingers.delete(midi);
    key.classList.remove("down");
    const note = taken.find((n) => n.when >= started - 5 && n.midi % 12 === midi % 12);
    if (note) note.end = performance.now();
    for (const kind of ["pointerup", "pointercancel"]) window.removeEventListener(kind, lift);
  };
  for (const kind of ["pointerup", "pointercancel"]) window.addEventListener(kind, lift);
  strike(midi);
});
function openPiano() {
  if (typeof stopMusic === "function") stopMusic();
  document.getElementById("box").blur();
  piano.classList.add("open");
  say.textContent = "Pick a song. Practice waits for you; Play keeps going and scores you.";
  showDelete();
  mode = "free";
  mark();
  running = true;
  lastFrame = performance.now();
  requestAnimationFrame(draw);
}
function closePiano() {
  running = false;
  stopRecording();
  mode = "free";
  quiet();
  if (mic) toggleMic();
  piano.classList.remove("open");
}
piano.addEventListener("click", (e) => {
  const what = e.target.closest("[data-do]")?.dataset.do;
  if (what === "leave") closePiano();
  if (what === "learn" || what === "listen" || what === "play") {
    stopRecording();
    begin(what);
    if (what !== "listen" && !mic && !screenKeys) toggleMic().then((on) => { if (on && mode === what) say.textContent = "Listening. Play the lit key on your piano."; });
  }
  if (what === "record") record();
  if (what === "hands") {
    both = !both;
    e.target.closest("button").textContent = both ? "🙌 Both hands" : "🤚 One hand";
    buildKeys();
    quiet(); stopRecording(); mode = "free"; mark();
    say.textContent = both ? "Purple notes are your left hand. Tap Practice or Play." : "Right hand only. Tap Practice or Play.";
  }
  if (what === "taps") setTaps(!screenKeys);
  if (what === "delete") removeSong();
  if (what === "mic") toggleMic();
});
piano.querySelector("[data-speed]").onchange = (e) => {
  BEAT = NORMAL_BEAT / Number(e.target.value);
  if (mode === "listen") begin("listen");
};
songPick.onchange = () => { quiet(); stopRecording(); showDelete(); mode = "free"; mark(); say.textContent = "Tap Practice or Play when you're ready."; };
document.addEventListener("visibilitychange", () => { if (document.hidden && piano.classList.contains("open")) { quiet(); stopRecording(); mode = "free"; if (mic) toggleMic(); mark(); } });

const pianoChip = document.createElement("button");
pianoChip.type = "button";
pianoChip.textContent = "🎹 Piano";
pianoChip.onclick = openPiano;
document.getElementById("chips").prepend(pianoChip);
const pianoCard = document.createElement("button");
pianoCard.type = "button";
pianoCard.innerHTML = "<b>🎹</b>Piano<small>Learn a song</small>";
pianoCard.onclick = openPiano;
document.querySelector("#home .cards").append(pianoCard);

// ---- add a song from a MIDI file (.mid) ----
function midiTracks(buffer) {
  const data = new DataView(buffer);
  const tag = (at) => String.fromCharCode(...new Uint8Array(buffer, at, 4));
  if (buffer.byteLength < 14 || tag(0) !== "MThd") throw new Error("not midi");
  const perBeat = data.getUint16(12);
  if (!perBeat || perBeat & 0x8000) throw new Error("timing");
  const tracks = [];
  for (let at = 8 + data.getUint32(4); at + 8 <= buffer.byteLength; ) {
    const end = Math.min(buffer.byteLength, at + 8 + data.getUint32(at + 4));
    const isTrack = tag(at) === "MTrk";
    let i = at + 8, time = 0, status = 0;
    const notes = [];
    const byte = () => { if (i >= end) throw new Error("cut short"); return data.getUint8(i++); };
    const number = () => { let n = 0, b; do { b = byte(); n = n * 128 + (b & 127); } while (b & 128); return n; };
    while (isTrack && i < end) {
      time += number();
      let first = byte();
      if (first === 0xff) { byte(); const skip = number(); i += skip; continue; }
      if (first === 0xf0 || first === 0xf7) { const skip = number(); i += skip; continue; }
      if (first & 128) { status = first; first = byte(); } else if (!status) throw new Error("bad");
      const kind = status & 0xf0;
      const second = kind === 0xc0 || kind === 0xd0 ? 0 : byte();
      if (kind === 0x90 && second && (status & 15) !== 9) notes.push({ midi: first, at: time / perBeat });   // channel 10 is drums
    }
    if (notes.length) tracks.push(notes);
    at = end;
  }
  return tracks;
}
// The tune is taken to be the highest-sounding part, one note at a time, fitted to the keys on screen.
// ---- sheet music as MusicXML (.musicxml, .xml, or the zipped .mxl) ----
async function unzipScore(buffer) {
  const view = new DataView(buffer), text = new TextDecoder();
  let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("not a zip");
  const files = new Map();
  let at = view.getUint32(end + 16, true);
  for (let i = view.getUint16(end + 10, true); i > 0; i--) {
    const length = view.getUint16(at + 28, true);
    files.set(text.decode(new Uint8Array(buffer, at + 46, length)), { method: view.getUint16(at + 10, true), size: view.getUint32(at + 20, true), where: view.getUint32(at + 42, true) });
    at += 46 + length + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  const read = async (name) => {
    const f = files.get(name);
    if (!f || f.size > 2e7) throw new Error("missing");
    const from = f.where + 30 + view.getUint16(f.where + 26, true) + view.getUint16(f.where + 28, true);
    const data = new Uint8Array(buffer, from, f.size);
    if (f.method === 0) return data.slice().buffer;
    return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer();
  };
  const listed = files.has("META-INF/container.xml") && text.decode(await read("META-INF/container.xml")).match(/full-path=["']([^"']+)["']/);
  return read(listed ? listed[1] : [...files.keys()].find((n) => /\.(musicxml|xml)$/i.test(n) && !n.startsWith("META-INF/")));
}
// gives the same shape as midiTracks: one list of {at (in beats), midi} for each staff
function scoreTracks(buffer) {
  const bytes = new Uint8Array(buffer);
  const code = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
  const page = new DOMParser().parseFromString(new TextDecoder(code).decode(buffer), "application/xml");
  const tracks = new Map();
  let tempo = 0;
  for (const part of page.querySelectorAll("score-partwise > part")) {
    let divisions = 1, start = 0;
    for (const bar of part.querySelectorAll(":scope > measure")) {
      let now = start, last = start, far = start;
      for (const item of bar.children) {
        const get = (tag) => item.querySelector(tag)?.textContent;
        if (item.tagName === "attributes") divisions = Number(get("divisions")) || divisions;
        tempo = tempo || Number((item.matches("sound") ? item : item.querySelector("sound"))?.getAttribute("tempo")) || 0;
        const long = (Number(get("duration")) || 0) / divisions;
        if (item.tagName === "backup") now -= long;
        if (item.tagName === "forward") now += long;
        if (item.tagName === "note" && !item.querySelector("grace, cue")) {
          const at = item.querySelector("chord") ? last : now;
          if (!item.querySelector("chord")) { last = now; now += long; }
          const step = get("pitch > step");
          if (step && !item.querySelector('tie[type="stop"]')) {
            const staff = part.getAttribute("id") + " " + (get("staff") || 1);
            if (!tracks.has(staff)) tracks.set(staff, []);
            tracks.get(staff).push({ at, midi: 12 * (Number(get("pitch > octave")) + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[step] + Math.round(Number(get("pitch > alter")) || 0) });
          }
        }
        far = Math.max(far, now);
      }
      start = far;
    }
  }
  if (tempo >= 30 && tempo <= 300) heardTiming = { beat: 60 / tempo, start: 0 };
  return [...tracks.values()];
}
function tuneFrom(tracks) {
  const average = (t) => t.reduce((sum, n) => sum + n.midi, 0) / t.length;
  const long = tracks.filter((t) => t.length >= 12);
  const track = (long.length ? long : tracks).sort((a, b) => average(b) - average(a))[0];
  if (!track) throw new Error("empty");
  const top = new Map();
  for (const n of track) {
    const when = Math.round(n.at * 4) / 4;
    if (!top.has(when) || n.midi > top.get(when)) top.set(when, n.midi);
  }
  const times = [...top.keys()].sort((a, b) => a - b).slice(0, 600);
  return times.map((when, i) => {
    let midi = top.get(when);
    while (midi < 60) midi += 12;
    while (midi > KEY_HIGH) midi -= 12;
    const beats = Math.min(4, Math.max(0.25, i + 1 < times.length ? times[i + 1] - when : 1));
    return noteName(midi) + (Math.floor(midi / 12) - 1) + (beats === 1 ? "" : ":" + beats);
  }).join(" ");
}
// ---- MP3s and other recordings: work the notes out from the sound ----
// Good with one instrument or a voice playing a tune. A full band confuses it.
const SOUND_RATE = 11025, FRAME = 1024, HOP = 256, LONGEST = 120;
async function soundOf(buffer) {
  const reader = new (window.AudioContext || window.webkitAudioContext)();
  let audio;
  try { audio = await reader.decodeAudioData(buffer); } finally { reader.close(); }
  const seconds = Math.min(audio.duration, LONGEST);
  const offline = new OfflineAudioContext(1, Math.ceil(seconds * SOUND_RATE), SOUND_RATE);
  const source = offline.createBufferSource();
  source.buffer = audio;
  const low = offline.createBiquadFilter();
  low.type = "highpass";
  low.frequency.value = 90;
  source.connect(low).connect(offline.destination);
  source.start();
  return (await offline.startRendering()).getChannelData(0);
}
// the pitch of one short slice (the "YIN" method), or null if it isn't a clear note
function pitchAt(sound, from, diff) {
  const shortest = 8, longest = diff.length - 1, width = FRAME - longest;
  let sum = 0;
  for (let lag = 1; lag <= longest; lag++) {
    let d = 0;
    for (let i = from; i < from + width; i++) { const x = sound[i] - sound[i + lag]; d += x * x; }
    sum += d;
    diff[lag] = sum ? (d * lag) / sum : 1;
  }
  for (let lag = shortest; lag < longest; lag++) {
    if (diff[lag] >= 0.2) continue;
    while (lag + 1 < longest && diff[lag + 1] < diff[lag]) lag++;
    const a = diff[lag - 1], b = diff[lag], c = diff[lag + 1], bend = a - 2 * b + c;
    return SOUND_RATE / (lag + (bend ? (a - c) / (2 * bend) : 0));
  }
  return null;
}
async function tuneFromSound(sound) {
  const diff = new Float32Array(115), frames = [];
  for (let from = 0, i = 0; from + FRAME < sound.length; from += HOP, i++) {
    let power = 0;
    for (let k = from; k < from + 512; k++) power += sound[k] * sound[k];
    frames.push({ loud: Math.sqrt(power / 512), from });
    if (i % 300 === 299) {
      say.textContent = `Listening to the song… ${Math.round((100 * from) / sound.length)}%`;
      await new Promise((done) => setTimeout(done));
    }
  }
  const loudest = frames.reduce((most, f) => Math.max(most, f.loud), 0);
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i], hz = f.loud > loudest * 0.08 ? pitchAt(sound, f.from, diff) : null;
    f.midi = hz ? Math.round(69 + 12 * Math.log2(hz / 440)) : null;
    if (i % 300 === 299) await new Promise((done) => setTimeout(done));
  }
  // smooth out single wrong slices: each takes the commonest note around it
  const smooth = frames.map((_, i) => {
    const seen = new Map();
    for (const f of frames.slice(Math.max(0, i - 2), i + 3)) seen.set(f.midi, (seen.get(f.midi) || 0) + 1);
    const [midi, count] = [...seen].sort((a, b) => b[1] - a[1])[0];
    return count >= 3 ? midi : frames[i].midi;
  });
  const each = HOP / SOUND_RATE, notes = [];
  let now = null, struck = -99;
  for (let i = 0; i < frames.length; i++) {
    const midi = smooth[i], again = i > 4 && frames[i].loud > 1.5 * frames[i - 4].loud && i - struck > 8;
    if (midi === null) { now = null; continue; }
    if (!now || now.midi !== midi || again) {
      now = { midi, at: i * each, frames: 0 };
      notes.push(now);
      struck = i;
    }
    now.frames++;
  }
  const real = notes.filter((n) => n.frames * each >= 0.09).slice(0, 600);
  if (real.length < 4) throw new Error("no tune");
  const gaps = real.slice(1).map((n, i) => n.at - real[i].at).sort((a, b) => a - b);
  const beat = Math.min(0.9, Math.max(0.3, gaps[Math.floor(gaps.length / 2)]));
  heardTiming = { beat, start: real[0].at };
  const place = (n) => Math.round(((n.at - real[0].at) / beat) * 4) / 4;
  return real.map((n, i) => {
    let midi = n.midi;
    while (midi < 60) midi += 12;
    while (midi > KEY_HIGH) midi -= 12;
    const length = i + 1 < real.length ? place(real[i + 1]) - place(n) : Math.round((n.frames * each / beat) * 4) / 4;
    const beats = Math.min(16, Math.max(0.25, length));
    return noteName(midi) + (Math.floor(midi / 12) - 1) + (beats === 1 ? "" : ":" + beats);
  }).join(" ");
}

const songFile = document.createElement("input");
songFile.type = "file";
songFile.accept = ".pdf,application/pdf,.mid,.midi,.mp3,.m4a,.wav,audio/*,.mxl,.musicxml,.xml,text/xml,application/xml,application/zip,application/vnd.recordare.musicxml,application/vnd.recordare.musicxml+xml";
songFile.hidden = true;
const fileButton = document.createElement("button");
fileButton.type = "button";
fileButton.textContent = "📂 Add a file";
fileButton.onclick = () => songFile.click();
piano.querySelector('[data-do="record"]').after(fileButton, songFile);
songFile.onchange = async () => {
  const file = songFile.files[0];
  songFile.value = "";
  if (!file) return;
  if (file.size > 2e7) { say.textContent = "That file is too big. Try a shorter song."; return; }
  let notes, heard = false;
  heardTiming = null;
  quiet(); stopRecording(); mode = "free"; mark();
  fileButton.disabled = true;
  try {
    const buffer = await file.arrayBuffer();
    if (/\.midi?$/i.test(file.name)) notes = tuneFrom(midiTracks(buffer));
    else if (/\.pdf$/i.test(file.name)) notes = tuneFrom(await pdfTracks(buffer));
    else if (/\.(mxl|musicxml|xml)$/i.test(file.name)) notes = tuneFrom(scoreTracks(/\.mxl$/i.test(file.name) ? await unzipScore(buffer) : buffer));
    else {
      say.textContent = "Listening to the song…";
      heard = true;
      notes = await tuneFromSound(await soundOf(buffer));
    }
  } catch {
    say.textContent = /\.pdf$/i.test(file.name) ? "I can't read this PDF. I can only read ones made by the LilyPond engraver, not scans or photos." : "I couldn't find a tune in that file. MIDI, MusicXML, or a recording of one instrument, works best.";
    return;
  } finally { fileButton.disabled = false; }
  let name = file.name.replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[_]+/g, " ").trim().slice(0, 40) || "My song";
  while (Object.hasOwn(PIANO_SONGS, name)) name += " (2)";
  quiet(); stopRecording(); mode = "free";
  songPick.add(new Option("⭐ " + name, name));
  mySongs[name] = PIANO_SONGS[name] = notes;
  localStorage.setItem("jarvis.songs", JSON.stringify(mySongs));
  if (heardTiming) localStorage.setItem("jarvis.timing", JSON.stringify({ ...timings(), [name]: heardTiming }));
  songPick.value = name;
  showDelete(); mark();
  say.textContent = heard ? `Added "${name}". I worked the notes out by ear, so tap Hear it to check.` : `Added "${name}". Tap Hear it, or Practice.`;
};

// ---- rewind and skip: two bars at a time, in Learn and in Hear it ----
const SKIP_BEATS = 8;
function skip(way) {
  if (mode !== "learn" && mode !== "listen") { say.textContent = "Skipping works in Practice and Hear it."; return; }
  const goal = (mode === "learn" ? lesson[step].at : clock) + way * SKIP_BEATS;
  let to = lesson.findIndex((note) => note.at >= goal - 0.01);
  if (to < 0) to = lesson.length - 1;
  holding = null;
  leftDone = rightDone = false;
  if (mic) { mic.ready = false; mic.sent = null; mic.count = 0; }
  if (mode === "learn") {
    step = to;
    clock = lesson[to].at - 1;
  } else {
    quiet();
    for (const key of keyOf.values()) key.classList.remove("down");
    sounded = to;
    clock = lesson[to].at - 0.5;
  }
  say.textContent = `${way < 0 ? "Back" : "Forward"} to note ${to + 1} of ${lesson.length}.`;
  mark();
}
const skipStyle = document.createElement("style");
skipStyle.textContent = "#piano [data-skip]{min-width:40px}";
document.head.append(skipStyle);
const skipButtons = [[-1, "⏪", "Rewind"], [1, "⏩", "Skip ahead"]].map(([way, icon, name]) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = icon;
  button.dataset.skip = way;
  button.setAttribute("aria-label", name);
  button.onclick = () => skip(way);
  return button;
});
piano.querySelector("[data-speed]").after(...skipButtons);
document.addEventListener("keydown", (e) => {   // arrow keys on a computer
  if (!piano.classList.contains("open") || e.target.closest?.("select, input") || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
  e.preventDefault();
  skip(e.key === "ArrowLeft" ? -1 : 1);
});

// ---- backing track: your own recording of the rest of the music, kept in step with the notes ----
const backing = new Audio();
backing.preservesPitch = true;
let backingFor = null, backingShift = 0, lastClock = 0, stillFor = 0;
const store = (kind, run) => new Promise((done, fail) => {
  const open = indexedDB.open("jarvis-backing", 1);
  open.onupgradeneeded = () => open.result.createObjectStore("tracks");
  open.onerror = () => fail(open.error);
  open.onsuccess = () => {
    const deal = open.result.transaction("tracks", kind), ask = run(deal.objectStore("tracks"));
    deal.oncomplete = () => { open.result.close(); done(ask.result); };
    deal.onerror = () => { open.result.close(); fail(deal.error); };
  };
});
const shifts = () => { try { return JSON.parse(localStorage.getItem("jarvis.shifts")) || {}; } catch { return {}; } };
const backingButton = (text, label, run) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.setAttribute("aria-label", label);
  button.onclick = run;
  return button;
};
const backingFile = document.createElement("input");
backingFile.type = "file";
backingFile.accept = ".mp3,.m4a,.wav,audio/*";
backingFile.hidden = true;
const backingAdd = backingButton("🎶 Backing", "Add a recording of the rest of the music", () => backingFile.click());
const nudge = (by) => () => {
  backingShift = Math.round((backingShift + by) * 100) / 100;
  localStorage.setItem("jarvis.shifts", JSON.stringify({ ...shifts(), [backingFor]: backingShift }));
  say.textContent = `The backing now starts ${Math.abs(backingShift)} s ${backingShift < 0 ? "later" : "further in"}.`;
};
const backingExtras = [
  backingButton("−½s", "Make the backing later", nudge(-0.5)),
  backingButton("+½s", "Make the backing earlier", nudge(0.5)),
  backingButton("✖ Backing", "Remove the backing", async () => {
    await store("readwrite", (s) => s.delete(songPick.value));
    saveSync(songPick.value, null);
    await loadBacking();
    say.textContent = "Backing removed.";
  }),
];
fileButton.after(backingAdd, backingFile, ...backingExtras);
async function loadBacking() {
  const name = songPick.value;
  backingFor = name;
  restBacking();
  if (backing.src) URL.revokeObjectURL(backing.src);
  backing.removeAttribute("src");
  let file;
  try { file = await store("readonly", (s) => s.get(name)); } catch { file = null; }
  if (backingFor !== name) return;
  if (file) backing.src = URL.createObjectURL(file);
  backingShift = shifts()[name] ?? syncs()[name]?.shift ?? timings()[name]?.start ?? 0;
  backingAdd.textContent = file ? "🎶 Backing ✓" : "🎶 Backing";
  for (const button of backingExtras) button.hidden = !file;
}
backingFile.onchange = async () => {
  const file = backingFile.files[0];
  backingFile.value = "";
  if (!file) return;
  if (file.size > 3e7) { say.textContent = "That file is too big. Try a shorter song."; return; }
  try { await store("readwrite", (s) => s.put(file, songPick.value)); }
  catch { say.textContent = "This device wouldn't save that file."; return; }
  saveSync(songPick.value, null);
  await loadBacking();
  await autoSync();
};
// if something else pauses the track (an AirPod taken out, a call), stop the lesson instead of starting it again
let backingOn = false;
const restBacking = () => { backingOn = false; backing.pause(); };
function pauseLesson() {
  restBacking();
  quiet(); stopRecording(); mode = "free"; mark();
  say.textContent = "Paused. Tap Practice, Play or Hear it to start again.";
}
backing.addEventListener("pause", () => { if (backingOn && !backing.ended && backing.paused) pauseLesson(); });
function keepBackingInStep() {
  if (!piano.classList.contains("open")) return restBacking();
  if (backingFor !== songPick.value) return loadBacking();
  if (!backing.src || !["learn", "play", "listen"].includes(mode)) return restBacking();
  stillFor = clock === lastClock ? stillFor + 1 : 0;   // Practice holds the clock while it waits for you
  lastClock = clock;
  const want = clock * NORMAL_BEAT + backingShift;
  if (stillFor > 1 || want < 0 || want >= backing.duration) return restBacking();
  backing.playbackRate = (NORMAL_BEAT / BEAT) * boost;
  if (Math.abs(backing.currentTime - want) > 0.35) backing.currentTime = want;
  if (backing.paused) { backingOn = true; backing.play().catch(() => {}); }
}
setInterval(keepBackingInStep, 100);
// iPhones only allow sound that a tap started, so start it silently on the tap
piano.addEventListener("click", (e) => {
  const what = e.target.closest("[data-do]")?.dataset.do;
  if (!backing.src || !["learn", "play", "listen"].includes(what)) return;
  backing.muted = true;
  backing.play().then(() => { backing.pause(); backing.muted = false; }).catch(() => { backing.muted = false; });
}, true);

// ---- line the backing up by itself: find the start and speed where the song's notes best fit the recording ----
const syncs = () => { try { return JSON.parse(localStorage.getItem("jarvis.sync")) || {}; } catch { return {}; } };
function saveSync(name, value) {
  const all = syncs(), moved = shifts();
  delete moved[name];
  if (value) all[name] = value; else delete all[name];
  localStorage.setItem("jarvis.sync", JSON.stringify(all));
  localStorage.setItem("jarvis.shifts", JSON.stringify(moved));
}
// for every slice of the recording: how much new sound starts there, and which notes are in it
async function listenTo(sound) {
  const pitches = [];
  for (let midi = 48; midi < 84; midi++) pitches.push(2 * Math.cos((2 * Math.PI * noteHz(midi)) / SOUND_RATE));
  const starts = [], chroma = [];
  let before = new Float32Array(pitches.length);
  for (let from = 0, i = 0; from + FRAME < sound.length; from += HOP, i++) {
    const now = new Float32Array(pitches.length), classes = new Float32Array(12);
    let rise = 0;
    for (let p = 0; p < pitches.length; p++) {
      const turn = pitches[p];
      let a = 0, b = 0;
      for (let k = from; k < from + FRAME; k++) { const c = sound[k] + turn * a - b; b = a; a = c; }
      const strength = Math.sqrt(Math.max(0, a * a + b * b - turn * a * b));
      now[p] = Math.log1p(strength);
      rise += Math.max(0, now[p] - before[p]);
      classes[p % 12] += strength;
    }
    const most = Math.max(...classes) || 1;
    for (let c = 0; c < 12; c++) classes[c] /= most;
    before = now;
    starts.push(i ? rise : 0);
    chroma.push(classes);
    if (i % 100 === 99) {
      say.textContent = `Lining up the backing… ${Math.round((100 * from) / sound.length)}%`;
      await new Promise((done) => setTimeout(done));
    }
  }
  const top = [...starts].sort((a, b) => a - b)[Math.floor(starts.length * 0.98)] || 1;
  return { starts: starts.map((v) => Math.min(1, v / top)), chroma };
}
async function bestFit(sound, song, usual, known) {
  const { starts, chroma } = await listenTo(sound.subarray(0, 60 * SOUND_RATE));
  const each = HOP / SOUND_RATE, notes = song.slice(0, 48);
  const low = known ? usual * 0.8 : 0.28, high = known ? usual * 1.25 : 0.95;
  let best = null, total = 0, tries = 0;
  for (let beat = low; beat <= high; beat *= 1.004) {
    const at = notes.map((n) => Math.round((n.at * beat) / each));
    const fits = starts.length - at[at.length - 1] - 8;
    const trust = 1 - 0.12 * Math.abs(Math.log2(beat / usual));
    for (let off = 0; off < Math.min(fits, 30 / each); off++) {
      let sum = 0;
      for (let k = 0; k < at.length; k++) {
        const i = off + at[k];
        sum += Math.max(starts[i], starts[i + 1] * 0.8, i ? starts[i - 1] * 0.8 : 0) + 0.6 * chroma[i + 4][notes[k].midi % 12];
      }
      const score = (sum / at.length) * trust * (1 - (0.001 * off * each));
      total += score;
      tries++;
      if (!best || score > best.score) best = { score, beat, off };
    }
    if (tries % 3000 < 30) await new Promise((done) => setTimeout(done));
  }
  if (!best) return null;
  // a slice "starts" a note when the note reaches the later part of it
  return { beat: best.beat, shift: (best.off * HOP + FRAME * 0.75) / SOUND_RATE, sure: best.score / (total / tries) };
}
let syncing = false;
async function autoSync() {
  if (syncing) return;
  const name = songPick.value;
  syncing = true;
  quiet(); stopRecording(); mode = "free"; mark();
  try {
    say.textContent = "Lining up the backing…";
    const file = await store("readonly", (s) => s.get(name));
    const sound = await soundOf(await file.arrayBuffer());
    const added = timings()[name];
    const fit = await bestFit(sound, readSong(PIANO_SONGS[name]), added?.beat || 0.55, !!added);
    if (!fit) throw new Error("too short");
    saveSync(name, { beat: fit.beat, shift: fit.shift });
    if (songPick.value === name) backingShift = fit.shift;
    say.textContent = fit.sure > 1.45 ? "Lined up. Tap Play." : "I've lined it up as best I can, but I'm not sure. If it's off, use −½s and +½s.";
  } catch {
    say.textContent = "I couldn't line that one up. Use −½s and +½s instead.";
  } finally { syncing = false; }
}
backingExtras.unshift(backingButton("🪄 Sync", "Line the backing up automatically", autoSync));
backingAdd.after(backingFile, backingExtras[0]);
backingExtras[0].hidden = true;

// any tap on the piano is a chance to wake the sound, which iPhones only allow from a tap
for (const kind of ["pointerdown", "touchend", "click"]) piano.addEventListener(kind, () => { if (!mic) soundFor("playback"); wakeSound(); }, true);
document.addEventListener("visibilitychange", () => { if (!document.hidden && tones) { tones.close().catch(() => {}); tones = null; } });

const levelPick = piano.querySelector("[data-level]");
levelPick.value = level;
levelPick.onchange = () => {
  level = levelPick.value;
  localStorage.setItem("jarvis.level", level);
  quiet(); stopRecording(); mode = "free"; mark();
  say.textContent = { easy: "Easy: fewer notes, no holding, and generous timing.", normal: "Normal: every note of the tune.", hard: "Hard: no lit keys or letters, and tight timing." }[level] + " Tap Practice or Play.";
};
