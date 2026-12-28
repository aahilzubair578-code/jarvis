// ---- your music: songs you upload play like a playlist, and each one is linked to the piano ----
const musicStyle = document.createElement("style");
musicStyle.textContent = `#music{position:fixed;inset:0;z-index:5;display:none;flex-direction:column;gap:8px;background:linear-gradient(#0b1f33,#030a10);color:#dff6ff;
padding:calc(env(safe-area-inset-top) + 12px) 12px calc(env(safe-area-inset-bottom) + 12px)}
#music.open{display:flex}#music .row{display:flex;gap:8px;align-items:center}#music .row b{margin-right:auto;color:#35e0ff;letter-spacing:3px}
#music button{background:#0d2b3d;color:#35e0ff;border:0;border-radius:16px;padding:9px 13px;font-size:15px}
#music ul{flex:1;min-height:170px;overflow:auto;list-style:none;margin:0;padding:0}#music li{display:flex;gap:6px;align-items:center;margin-bottom:6px}
#music li .name{flex:1;min-width:0;text-align:left;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:#dff6ff;background:#0a1c2b}
#music li.on .name{background:#12506b;color:#fff}#music #note{min-height:20px;font-size:14px;color:#8fb4c4;text-align:center}
#music #now{text-align:center;font-weight:700;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#music input[type=range]{flex:none;width:100%;margin:0;padding:0;border:0;background:none;accent-color:#35e0ff}#music .controls{justify-content:center}#music .controls button{font-size:20px;min-width:48px}
#music .controls button.on{background:#35e0ff;color:#02202b}
#music #tabs{display:flex;gap:6px;overflow-x:auto;flex:none}#music #tabs button{flex:none;font-size:14px;padding:6px 12px}
#music #tabs button.on{background:#35e0ff;color:#02202b}#music form{display:flex;gap:6px}#music form[hidden],#music #tools[hidden]{display:none}
#music form input{flex:1;min-width:0;background:#0a1c2b;color:#dff6ff;border:1px solid #1d4a63;border-radius:12px;padding:8px 10px;font-size:16px}
#music li .cover{flex:none;width:44px;height:44px;padding:0;border-radius:8px;background:#0a1c2b center/cover no-repeat;font-size:18px}
#music .backup a{background:#0d2b3d;color:#35e0ff;border-radius:16px;padding:6px 10px;font-size:13px;text-decoration:none}#music #art{flex:0 1 auto;min-height:0;align-self:center;height:min(52vw,22vh);aspect-ratio:1;border-radius:14px;background:center/cover no-repeat}#music #art[hidden]{display:none}
#music .backup button{font-size:13px;min-width:0;padding:6px 10px}@media (max-height:760px){#music #art{height:14vh}#music ul{min-height:130px}}`;
document.head.append(musicStyle);

const music = document.createElement("div");
music.id = "music";
music.innerHTML = '<div class="row"><b>MUSIC</b><button type="button" data-m="add">➕ Add songs</button><button type="button" data-m="leave">✕ Chat</button></div><div id="tabs"></div><form hidden><input maxlength="30" placeholder="Name your playlist" aria-label="Playlist name"><button type="submit">Make</button></form><div id="tools" class="row" hidden><button type="button" data-m="pick"></button><button type="button" data-m="drop">🗑 Delete playlist</button></div><div id="note"></div><ul></ul><div id="art" hidden></div><div id="now">Nothing playing</div><input type="range" min="0" max="1000" value="0" aria-label="Position in the song"><div class="row controls"><button type="button" data-m="shuffle" aria-label="Shuffle">🔀</button><button type="button" data-m="prev" aria-label="Previous">⏮</button><button type="button" data-m="play" aria-label="Play or pause">▶</button><button type="button" data-m="next" aria-label="Next">⏭</button><button type="button" data-m="loop" aria-label="Repeat this song">🔁</button><button type="button" data-m="stop" aria-label="Stop the music">⏹</button></div><input type="file" accept=".mp3,.m4a,.wav,audio/*" multiple hidden><input type="file" accept="image/*" data-cover hidden>';
document.body.append(music);
const player = new Audio();
player.addEventListener("playing", () => audioRole("playback"));   // your songs play on silent and with the screen locked
const songList = music.querySelector("ul"), musicNote = music.querySelector("#note"), seek = music.querySelector("input[type=range]"), picker = music.querySelector("input[type=file]");
let library = [], current = null, shuffle = false, adding = false;

const shelf = (kind, run) => new Promise((done, fail) => {
  const open = indexedDB.open("jarvis-music", 1);
  open.onupgradeneeded = () => open.result.createObjectStore("songs", { keyPath: "name" });
  open.onerror = () => fail(open.error);
  open.onsuccess = () => {
    const deal = open.result.transaction("songs", kind), ask = run(deal.objectStore("songs"));
    deal.oncomplete = () => { open.result.close(); done(ask.result); };
    deal.onerror = () => { open.result.close(); fail(deal.error); };
  };
});

// playlists are just lists of song names
let lists = JSON.parse(localStorage.getItem("jarvis.playlists") || "{}");
let view = "", queue = "", picking = false;   // "" means all songs
const saveLists = () => localStorage.setItem("jarvis.playlists", JSON.stringify(lists));
const songsIn = (name) => (Object.hasOwn(lists, name) ? lists[name].map((n) => library.find((s) => s.name === n)).filter(Boolean) : library);
const nameForm = music.querySelector("form"), tools = music.querySelector("#tools");
function drawTabs() {
  const tab = (text, on, run) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.className = on ? "on" : "";
    button.onclick = run;
    return button;
  };
  const show = (name) => () => { view = name; picking = false; nameForm.hidden = true; musicNote.textContent = ""; drawList(); };
  music.querySelector("#tabs").replaceChildren(tab("All songs", !view, show("")), ...Object.keys(lists).map((n) => tab(n, view === n, show(n))),
    tab("＋ Playlist", false, () => { nameForm.hidden = !nameForm.hidden; if (!nameForm.hidden) nameForm.querySelector("input").focus(); }));
  tools.hidden = !view;
  tools.querySelector('[data-m="pick"]').textContent = picking ? "✔ Done" : "✏️ Choose songs";
}
nameForm.onsubmit = (e) => {
  e.preventDefault();
  const input = nameForm.querySelector("input"), name = input.value.trim();
  if (!name || name === "__proto__") return;
  if (!Object.hasOwn(lists, name)) lists[name] = [];
  saveLists();
  input.value = "";
  input.blur();
  nameForm.hidden = true;
  view = name;
  picking = true;
  drawList();
};
function drawList() {
  if (view && !Object.hasOwn(lists, view)) view = "";
  drawTabs();
  songList.replaceChildren(...(picking ? library : songsIn(view)).map((song) => {
    const row = document.createElement("li");
    row.className = song.name === current ? "on" : "";
    const add = (text, label, run, cls) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.setAttribute("aria-label", label);
      if (cls) button.className = cls;
      button.onclick = run;
      row.append(button);
    };
    add(song.cover ? "" : "🖼", `${song.cover ? "Change" : "Add"} album cover for ${song.name}`, () => { coverFor = song.name; coverPicker.click(); }, "cover");
    if (song.cover) row.lastChild.style.backgroundImage = `url("${song.cover}")`;
    if (picking) {
      const has = lists[view].includes(song.name);
      row.className = has ? "on" : "";
      add((has ? "✓ " : "＋ ") + song.name, `${has ? "Remove" : "Add"} ${song.name}`, () => {
        lists[view] = has ? lists[view].filter((n) => n !== song.name) : [...lists[view], song.name];
        saveLists();
        drawList();
      }, "name");
      return row;
    }
    add(song.name, `Play ${song.name}`, () => { queue = view; playSong(song.name); }, "name");
    add("🎹", `Learn ${song.name} on the piano`, () => learnSong(song.name));
    add("✏️", `Rename ${song.name}`, () => renameSong(song.name));
    add("🗑", `Delete ${song.name}`, () => dropSong(song.name));
    return row;
  }));
  showArt();
  if (!library.length && !adding) musicNote.textContent = "Tap ➕ Add songs and pick audio files from your device.";
  else if (view && !picking && !songsIn(view).length) musicNote.textContent = "This playlist is empty. Tap ✏️ Choose songs.";
}
const coverPicker = music.querySelector("[data-cover]"), art = music.querySelector("#art");
let coverFor = null;
function showArt() {
  const cover = library.find((s) => s.name === current)?.cover;
  art.hidden = !cover;
  art.style.backgroundImage = cover ? `url("${cover}")` : "";
  if (navigator.mediaSession?.metadata && current) navigator.mediaSession.metadata.artwork = cover ? [{ src: cover, sizes: "400x400", type: "image/jpeg" }] : [];
}
// cover pictures are cut square and shrunk before they are kept
coverPicker.onchange = async () => {
  const file = coverPicker.files[0];
  coverPicker.value = "";
  const song = library.find((s) => s.name === coverFor);
  if (!file || !song) return;
  try {
    const picture = await createImageBitmap(file);
    const side = Math.min(picture.width, picture.height), board = document.createElement("canvas");
    board.width = board.height = Math.min(400, side);
    board.getContext("2d").drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, board.width, board.height);
    await shelf("readwrite", (s) => s.put({ ...song, cover: board.toDataURL("image/jpeg", 0.85) }));
  } catch { musicNote.textContent = "I couldn't use that picture."; return; }
  musicNote.textContent = "";
  await refreshMusic();
};
// ---- starter songs: original tunes made right here on the device, added once ----
// melody: notes (":" gives beats, 1 if left out); bass: one low note for every four beats
const STARTERS = [
  { name: "Arc Reactor", beat: 0.5, colours: ["#35e0ff", "#0b3a5e"], bass: [36, 43, 45, 41, 36, 43, 41, 36],
    tune: "C4 E4 G4 C5 B4 G4 D4:2 A4 C5 B4 A4 F4:2 A4:2 G4 E4 C4 E4 G4 A4 G4:2 F4 A4 G4 F4 E4 D4 C4:2" },
  { name: "Night Patrol", beat: 0.6, colours: ["#8a6bff", "#14102e"], bass: [45, 41, 36, 43, 45, 41, 43, 45],
    tune: "A4:1.5 E4:0.5 A4 B4 C5:2 A4:2 G4:1.5 E4:0.5 G4 C5 B4:2 G4:2 A4:1.5 E4:0.5 A4 C5 A4 F4 C4:2 D4 E4 G4 B4 A4:4" },
  { name: "Morning Boot", beat: 0.45, colours: ["#ffb347", "#7a2e3a"], bass: [41, 36, 43, 45, 41, 36, 43, 36],
    tune: "F4 A4 C5 A4 G4 E4 C4:2 D4 G4 B4 G4 A4 C5 A4:2 F4 A4 C5 A4 G4 C5 E4:2 D4 F4 G4 B4 C5:4" },
];
const semitone = (note) => ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 })[note[0]] + (note[1] === "#" ? 1 : 0) + 12 * (Number(note.at(-1)) + 1);
const pitch = (midi) => 440 * 2 ** ((midi - 69) / 12);
async function makeStarter({ beat, tune, bass }) {
  const rate = 22050, length = bass.length * 4 * beat + 1.5;
  const audio = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, Math.ceil(length * rate), rate);
  const tone = (kind, hz, at, seconds, loud) => {
    const wave = audio.createOscillator(), volume = audio.createGain();
    wave.type = kind;
    wave.frequency.value = hz;
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(loud, at + 0.01);
    volume.gain.exponentialRampToValueAtTime(0.001, at + seconds);
    wave.connect(volume).connect(audio.destination);
    wave.start(at);
    wave.stop(at + seconds);
  };
  let at = 0;
  for (const word of tune.split(" ")) {
    const [note, beats = 1] = word.split(":");
    tone("triangle", pitch(semitone(note)), at, beats * beat * 0.98, 0.5);
    at += beats * beat;
  }
  bass.forEach((root, bar) => {
    for (let i = 0; i < 4; i++) {
      const when = (bar * 4 + i) * beat;
      tone("sine", pitch(root + (i === 2 ? 7 : 0)), when, beat * 0.9, 0.28);
      tone("square", 6000, when + beat / 2, 0.03, 0.03);                  // a soft tick between beats
    }
  });
  const samples = (await audio.startRendering()).getChannelData(0), view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (from, s) => [...s].forEach((c, i) => view.setUint8(from + i, c.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, "data"); view.setUint32(40, samples.length * 2, true);
  samples.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  return new File([view], "starter.wav", { type: "audio/wav" });
}
function starterCover([from, to]) {
  const board = Object.assign(document.createElement("canvas"), { width: 400, height: 400 }), paint = board.getContext("2d");
  const fade = paint.createLinearGradient(0, 0, 400, 400);
  fade.addColorStop(0, from);
  fade.addColorStop(1, to);
  paint.fillStyle = fade;
  paint.fillRect(0, 0, 400, 400);
  paint.fillStyle = "#fff";
  paint.font = "200px sans-serif";
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillText("\u266b", 200, 210);
  return board.toDataURL("image/jpeg", 0.85);
}
let addingStarters = null;
function addStarters() {
  if (localStorage.getItem("jarvis.starters")) return Promise.resolve();   // once only, so deleted ones stay deleted
  return addingStarters ||= (async () => {
    for (const [i, song] of STARTERS.entries()) {
      if (Object.hasOwn(PIANO_SONGS, song.name) || await shelf("readonly", (s) => s.get(song.name))) continue;
      const tune = `${song.tune} ${song.tune}`, file = await makeStarter({ ...song, tune, bass: [...song.bass, ...song.bass] });   // twice through
      await shelf("readwrite", (s) => s.put({ name: song.name, file, added: i + 1, cover: starterCover(song.colours) }));
      // the piano gets the very same notes and timing, with the song as its backing
      mySongs[song.name] = PIANO_SONGS[song.name] = tune;
      songPick.add(new Option("⭐ " + song.name, song.name));
      localStorage.setItem("jarvis.songs", JSON.stringify(mySongs));
      localStorage.setItem("jarvis.timing", JSON.stringify({ ...timings(), [song.name]: { beat: song.beat, start: 0 } }));
      await store("readwrite", (s) => s.put(file, song.name));
      remember(song.name, { title: song.name, artist: "JARVIS", synced: "", plain: "\u266a Instrumental", offset: 0 });
    }
    localStorage.setItem("jarvis.starters", "1");
  })().catch(() => { addingStarters = null; });                             // try again next time
}

async function refreshMusic() {
  try { library = (await shelf("readonly", (s) => s.getAll())).sort((a, b) => a.added - b.added); }
  catch { musicNote.textContent = "This browser won't let me keep songs."; return; }
  drawList();
  if (music.classList.contains("open") && !adding) fillCovers();
}

// ---- album covers: songs without a picture are looked up in Apple's free song search, by name only ----
const simple = (text) => String(text).toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]|\b(feat|ft)\b.*$/g, " ").replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const hasAll = (words, part) => { const need = simple(part).split(" ").filter(Boolean); return need.length > 0 && need.every((w) => words.includes(w)); };
let findingCovers = false;
async function coverFrom(name) {
  // no "media=music" here: with it, Apple sends iPhones to the Music app instead of answering
  const answer = await fetch("https://itunes.apple.com/search?entity=song&limit=10&term=" + encodeURIComponent(searchWords(name)), { signal: AbortSignal.timeout(15000) });
  if (!answer.ok) throw new Error(answer.status);
  const words = simple(searchWords(name)).split(" ");
  // only a song whose title is in your file's name, so a wrong picture is unlikely; the right artist wins
  const fits = (await answer.json()).results.filter((r) => r.artworkUrl100 && hasAll(words, r.trackName));
  const best = fits.find((r) => hasAll(words, r.artistName)) || fits[0];
  if (!best) return null;
  const picture = await fetch(best.artworkUrl100.replace("100x100bb", "400x400bb"), { signal: AbortSignal.timeout(15000) });
  if (!picture.ok) throw new Error(picture.status);
  const blob = await picture.blob();
  return new Promise((done, fail) => { const read = new FileReader(); read.onload = () => done(read.result); read.onerror = fail; read.readAsDataURL(blob); });
}
async function fillCovers() {
  if (findingCovers) return;
  findingCovers = true;
  try {
    for (;;) {
      const none = JSON.parse(localStorage.getItem("jarvis.nocover") || "[]");     // looked before, nothing fitted
      const next = library.find((s) => !s.cover && !none.includes(s.name));
      if (!next) break;
      const cover = await coverFrom(next.name);
      const song = await shelf("readonly", (s) => s.get(next.name));              // it may have been renamed or removed meanwhile
      if (cover && song && !song.cover) await shelf("readwrite", (s) => s.put({ ...song, cover }));
      if (!cover) localStorage.setItem("jarvis.nocover", JSON.stringify([...none, next.name].slice(-500)));
      library = (await shelf("readonly", (s) => s.getAll())).sort((a, b) => a.added - b.added);
      drawList();
      await new Promise((done) => setTimeout(done, 3000));                          // Apple limits how fast you can ask
    }
  } catch { /* offline or busy: try again next time */ }
  findingCovers = false;
}

function playSong(name) {
  const song = library.find((s) => s.name === name);
  if (!song) return;
  if (name !== current) {
    if (player.src) URL.revokeObjectURL(player.src);
    player.src = URL.createObjectURL(song.file);
    current = name;
  } else if (!player.paused) return player.pause();
  if (typeof stopMusic === "function") stopMusic();
  player.play().catch((e) => { if (e.name !== "AbortError") musicNote.textContent = "That file wouldn't play."; });
  music.querySelector("#now").textContent = name;
  if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title: name, artist: "JARVIS" });
  drawList();
}
function stepSong(way) {
  const songs = songsIn(queue);
  if (!songs.length) return;
  const at = songs.findIndex((s) => s.name === current);
  let to = at < 0 ? 0 : (at + way + songs.length) % songs.length;
  if (shuffle && songs.length > 1) do to = Math.floor(Math.random() * songs.length); while (to === at);
  if (songs[to].name === current) { player.currentTime = 0; player.play(); } else playSong(songs[to].name);
}

// each song gets its notes worked out and itself set as the piano's backing
async function linkToPiano(name, file) {
  const notes = await tuneFromSound(await soundOf(await file.arrayBuffer()));
  mySongs[name] = PIANO_SONGS[name] = notes;
  songPick.add(new Option("⭐ " + name, name));
  localStorage.setItem("jarvis.songs", JSON.stringify(mySongs));
  localStorage.setItem("jarvis.timing", JSON.stringify({ ...timings(), [name]: heardTiming }));
  saveSync(name, null);
  await store("readwrite", (s) => s.put(file, name));
  backingFor = null;
}
picker.onchange = async () => {
  const files = [...picker.files];
  picker.value = "";
  if (!files.length || adding) return;
  adding = true;
  let added = 0;
  for (const [i, file] of files.entries()) {
    if (file.size > 3e7) { musicNote.textContent = `${file.name} is too big.`; continue; }
    const base = file.name.replace(/\.[a-z0-9]{2,4}$/i, "").replace(/_+/g, " ").trim().slice(0, 40) || "My song";
    let name = base;
    for (let n = 2; Object.hasOwn(PIANO_SONGS, name) || library.some((s) => s.name === name); n++) name = `${base} (${n})`;
    try { await shelf("readwrite", (s) => s.put({ name, file, added: Date.now() + i })); }
    catch { musicNote.textContent = "There isn't room to save that song."; continue; }
    await refreshMusic();
    added++;
    musicNote.textContent = `Working out the piano notes (${i + 1} of ${files.length})…`;
    try { await linkToPiano(name, file); } catch { /* still plays as music */ }
  }
  adding = false;
  if (added) musicNote.textContent = `Added ${added} song${added === 1 ? "" : "s"}. Tap a name to play it, or 🎹 to learn it.`;
  fillCovers();
};

async function learnSong(name) {
  if (adding) { musicNote.textContent = "Still working on the notes. One moment."; return; }
  if (!Object.hasOwn(mySongs, name)) {
    musicNote.textContent = "Working out the piano notes…";
    const song = library.find((s) => s.name === name);
    try { await linkToPiano(name, song.file); } catch { musicNote.textContent = "I couldn't pick a tune out of that song. It still plays here."; return; }
  }
  musicNote.textContent = "";
  player.pause();
  // in the PC app the piano gets its own tab, and this one stays on your music
  if (location.hash === "#music") {
    localStorage.setItem("jarvis.learn", JSON.stringify({ name, at: Date.now() }));
    try { if ((await fetch("/open-piano", { method: "POST" })).ok) return; } catch { /* not inside JARVIS */ }
  }
  showOnPiano(name);
}
function showOnPiano(name) {
  songPick.value = name;
  openPiano();
  songPick.dispatchEvent(new Event("change"));
  say.textContent = "Notes worked out by ear. Practice or Play it with the song behind you.";
}
// the piano tab picks up the song the music tab asked for
function takeRequest() {
  const wanted = JSON.parse(localStorage.getItem("jarvis.learn") || "null");
  if (location.hash !== "#piano" || !wanted || Date.now() - wanted.at > 30000 || !Object.hasOwn(PIANO_SONGS, wanted.name)) return;
  localStorage.removeItem("jarvis.learn");
  backingFor = null;
  showOnPiano(wanted.name);
}
window.addEventListener("storage", (e) => { if (e.key === "jarvis.learn") takeRequest(); });
setTimeout(takeRequest, 0);
// our own rename box: the browser's pop-up doesn't appear everywhere (embedded and home-screen windows)
function askName(old) {
  return new Promise((done) => {
    const view = Object.assign(document.createElement("div"), { id: "rename" });
    view.innerHTML = '<form><b>Rename this song</b><input maxlength="40" aria-label="New name"><div><button type="button">Cancel</button><button type="submit">Save</button></div></form>';
    const input = view.querySelector("input"), finish = (name) => { view.remove(); done(name); };
    input.value = old;
    view.querySelector("form").onsubmit = (e) => { e.preventDefault(); finish(input.value); };
    view.querySelector('[type="button"]').onclick = () => finish("");
    view.onkeydown = (e) => { e.stopPropagation(); if (e.key === "Escape") finish(""); };
    music.append(view);
    input.focus();
    input.select();
  });
}
const renameStyle = document.createElement("style");
renameStyle.textContent = `#rename{position:fixed;inset:0;z-index:25;display:flex;justify-content:center;align-items:flex-start;background:#02070ce6;padding:calc(env(safe-area-inset-top) + 70px) 16px 16px}
#music #rename form{flex-direction:column;gap:12px;width:min(360px,100%)}#rename div{display:flex;gap:8px;justify-content:flex-end}#music #rename input{flex:none}`;
document.head.append(renameStyle);

// a song is filed under its name, so renaming moves everything that goes with it
async function renameSong(old) {
  const song = library.find((s) => s.name === old);
  if (adding || !song) return;
  const name = (await askName(old)).trim().replace(/\s+/g, " ").slice(0, 40);
  if (!name || name === old) return;
  if (name === "__proto__" || Object.hasOwn(PIANO_SONGS, name) || library.some((s) => s.name === name)) {
    musicNote.textContent = "That name is already used.";
    return;
  }
  try {
    await shelf("readwrite", (s) => s.put({ ...song, name }));
  } catch { musicNote.textContent = "There isn't room to rename that song."; return; }
  const backed = await store("readonly", (s) => s.get(old)).catch(() => null);
  if (backed) {
    await store("readwrite", (s) => s.put(backed, name));
    await store("readwrite", (s) => s.delete(old));
  }
  for (const key of ["jarvis.timing", "jarvis.sync", "jarvis.shifts", "jarvis.lyrics"]) {
    const all = JSON.parse(localStorage.getItem(key) || "{}");
    if (!Object.hasOwn(all, old)) continue;
    all[name] = all[old];
    delete all[old];
    localStorage.setItem(key, JSON.stringify(all));
  }
  if (Object.hasOwn(mySongs, old)) {
    mySongs[name] = PIANO_SONGS[name] = mySongs[old];
    delete mySongs[old];
    delete PIANO_SONGS[old];
    const option = [...songPick.options].find((o) => o.value === old);
    if (option) { option.value = name; option.text = "⭐ " + name; }
    localStorage.setItem("jarvis.songs", JSON.stringify(mySongs));
  }
  for (const key of Object.keys(lists)) lists[key] = lists[key].map((n) => (n === old ? name : n));
  saveLists();
  await shelf("readwrite", (s) => s.delete(old));
  if (current === old) {
    current = name;
    music.querySelector("#now").textContent = name;
    if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title: name, artist: "JARVIS" });
  }
  backingFor = null;
  musicNote.textContent = "";
  await refreshMusic();
}
async function dropSong(name) {
  if (adding || !confirm(`Delete "${name}"?`)) return;
  if (current === name) {
    player.pause();
    URL.revokeObjectURL(player.src);
    player.removeAttribute("src");
    current = null;
    music.querySelector("#now").textContent = "Nothing playing";
    showArt();
  }
  await shelf("readwrite", (s) => s.delete(name));
  for (const key of Object.keys(lists)) lists[key] = lists[key].filter((n) => n !== name);
  saveLists();
  if (Object.hasOwn(mySongs, name)) {
    delete mySongs[name];
    delete PIANO_SONGS[name];
    [...songPick.options].find((o) => o.value === name)?.remove();
    localStorage.setItem("jarvis.songs", JSON.stringify(mySongs));
    const times = timings();
    delete times[name];
    localStorage.setItem("jarvis.timing", JSON.stringify(times));
    saveSync(name, null);
    await store("readwrite", (s) => s.delete(name));
    backingFor = null;
  }
  musicNote.textContent = "";
  await refreshMusic();
}

music.addEventListener("click", (e) => {
  const what = e.target.closest("[data-m]")?.dataset.m;
  if (what === "add") picker.click();
  if (what === "stop") { pauseAll(); player.currentTime = 0; }
  if (what === "pick") { picking = !picking; musicNote.textContent = ""; drawList(); }
  if (what === "drop" && confirm(`Delete the playlist "${view}"? The songs stay.`)) {
    delete lists[view];
    saveLists();
    if (queue === view) queue = "";
    view = "";
    picking = false;
    drawList();
  }
  if (what === "leave") music.classList.remove("open");   // the song keeps playing
  if (what === "play") { if (current && (!view || songsIn(view).some((s) => s.name === current))) playSong(current); else { queue = view; stepSong(1); } }
  if (what === "next") stepSong(1);
  if (what === "prev") player.currentTime > 3 ? (player.currentTime = 0) : stepSong(-1);
  if (what === "shuffle") { shuffle = !shuffle; e.target.classList.toggle("on", shuffle); }
  if (what === "loop") { player.loop = !player.loop; e.target.classList.toggle("on", player.loop); }
});
for (const kind of ["play", "pause"]) player.addEventListener(kind, () => { music.querySelector('[data-m="play"]').textContent = player.paused ? "▶" : "⏸"; });
player.addEventListener("ended", () => stepSong(1));
player.addEventListener("timeupdate", () => { if (player.duration) seek.value = String(Math.round((1000 * player.currentTime) / player.duration)); });
seek.oninput = () => { if (player.duration) player.currentTime = (seek.value / 1000) * player.duration; };
// taking an AirPod out sends "pause": stop whatever is making sound, and leave it stopped
function pauseAll() {
  player.pause();
  if (!backing.paused) pauseLesson();
  if (!speaker.paused) stopMusic();
}
if (navigator.mediaSession) for (const [action, run] of [["play", () => player.play()], ["pause", pauseAll], ["previoustrack", () => stepSong(-1)], ["nexttrack", () => stepSong(1)]]) navigator.mediaSession.setActionHandler(action, run);
// the music stops when you go to the piano or the robot band
new MutationObserver(() => { if (document.querySelector("#piano.open, #stage.open")) player.pause(); })
  .observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });

function openMusic() {
  document.getElementById("box")?.blur();
  music.classList.add("open");
  addStarters().then(refreshMusic);
}
const musicChip = document.createElement("button");
musicChip.type = "button";
musicChip.textContent = "🎵 Music";
musicChip.onclick = openMusic;
document.getElementById("chips").prepend(musicChip);
const musicCard = document.createElement("button");
musicCard.type = "button";
musicCard.innerHTML = "<b>🎵</b>Music<small>Your songs</small>";
musicCard.onclick = openMusic;
document.querySelector(".cards")?.append(musicCard);

// songs added or removed in another window of this app show up here too
window.addEventListener("storage", (e) => {
  if (e.key !== "jarvis.songs") return;
  const fresh = JSON.parse(e.newValue) || {};
  for (const name of Object.keys(mySongs)) if (!fresh[name]) { delete mySongs[name]; delete PIANO_SONGS[name]; [...songPick.options].find((o) => o.value === name)?.remove(); }
  for (const [name, notes] of Object.entries(fresh)) {
    if (!mySongs[name]) songPick.add(new Option("⭐ " + name, name));
    mySongs[name] = PIANO_SONGS[name] = notes;
  }
  if (music.classList.contains("open")) refreshMusic();
});

// ---- back up and restore: everything about your songs in one private file, made and read on this device ----
const BACKUP_MARK = "JARVIS-SONGS-1\n";
const kept = (key) => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };

async function makeBackup() {
  const songs = await shelf("readonly", (s) => s.getAll()), parts = [], list = [];
  for (const song of songs) {
    const backing = await store("readonly", (s) => s.get(song.name)).catch(() => null);
    list.push({ name: song.name, added: song.added, cover: song.cover, size: song.file.size, type: song.file.type, backing: backing ? { size: backing.size, type: backing.type } : null });
    parts.push(song.file, ...(backing ? [backing] : []));
  }
  const about = JSON.stringify({ songs: list, lists, notes: kept("jarvis.songs"), timing: kept("jarvis.timing"), sync: kept("jarvis.sync"), shifts: kept("jarvis.shifts") });
  const head = new Blob([about]);
  return { count: list.length, file: new File([BACKUP_MARK, `${head.size}\n`, head, ...parts], "jarvis-songs.jarvisbackup", { type: "application/octet-stream" }) };
}

// songs you already have are left alone; returns how many were added
async function readBackup(file) {
  const start = await file.slice(0, BACKUP_MARK.length + 20).text();
  const size = Number(start.slice(BACKUP_MARK.length).split("\n")[0]);
  if (!start.startsWith(BACKUP_MARK) || !Number.isInteger(size) || size <= 0) throw new Error("not a backup");
  let at = BACKUP_MARK.length + `${size}\n`.length;
  const about = JSON.parse(await file.slice(at, at + size).text());
  at += size;
  const piece = (info) => {
    if (!Number.isInteger(info.size) || info.size < 0 || at + info.size > file.size) throw new Error("cut short");
    const part = file.slice(at, at + info.size, String(info.type || ""));
    at += info.size;
    return part;
  };
  const have = new Set((await shelf("readonly", (s) => s.getAll())).map((s) => s.name)), extra = {};
  let added = 0;
  const bring = async (name) => {          // the piano notes and timings that belong to one song
    const notes = about.notes?.[name];
    if (typeof notes === "string" && /^([A-G]#?[45](:[\d.]+)?)( [A-G]#?[45](:[\d.]+)?)*$/.test(notes) && !Object.hasOwn(PIANO_SONGS, name)) {
      mySongs[name] = PIANO_SONGS[name] = notes;
      songPick.add(new Option("⭐ " + name, name));
    }
    for (const key of ["timing", "sync", "shifts"]) if (about[key] && Object.hasOwn(about[key], name)) (extra[key] ||= {})[name] = about[key][name];
  };
  for (const song of about.songs) {
    const sound = piece(song), backing = song.backing ? piece(song.backing) : null, name = String(song.name);
    if (name === "__proto__" || have.has(name)) continue;
    const cover = typeof song.cover === "string" && song.cover.startsWith("data:image/") ? song.cover : undefined;
    await shelf("readwrite", (s) => s.put({ name, file: sound, added: Number(song.added) || Date.now(), cover }));
    if (backing) await store("readwrite", (s) => s.put(backing, name));
    await bring(name);
    added++;
  }
  // tunes recorded or typed on the piano that have no song file
  for (const name of Object.keys(about.notes || {})) if (name !== "__proto__" && !about.songs.some((s) => s.name === name) && !Object.hasOwn(mySongs, name)) await bring(name);
  localStorage.setItem("jarvis.songs", JSON.stringify(mySongs));
  for (const [key, values] of Object.entries(extra)) localStorage.setItem(`jarvis.${key}`, JSON.stringify({ ...kept(`jarvis.${key}`), ...values }));
  for (const [list, names] of Object.entries(about.lists || {})) {
    if (list === "__proto__" || !Array.isArray(names)) continue;
    lists[list] = [...new Set([...(Object.hasOwn(lists, list) ? lists[list] : []), ...names.map(String)])];
  }
  saveLists();
  backingFor = null;
  return added;
}

const backupRow = document.createElement("div");
backupRow.className = "row controls";
backupRow.innerHTML = '<button type="button" data-b="make">📤 Back up songs</button><button type="button" data-b="save" hidden>💾 Save the file</button><button type="button" data-b="open">📥 Restore</button><a data-b="free" href="https://pixabay.com/music/" target="_blank" rel="noopener">🌐 Free music</a><input type="file" hidden>';
music.append(backupRow);
const backupPicker = backupRow.querySelector("input"), saveButton = backupRow.querySelector('[data-b="save"]');
backupRow.style.flexWrap = "wrap";
// free tracks to download, then bring in with Add songs
backupRow.querySelector('[data-b="free"]').addEventListener("click", () => {
  musicNote.textContent = "Download a track there, come back, then tap ➕ Add songs.";
});
let backupFile = null;
backupRow.onclick = async (e) => {
  const what = e.target.closest("[data-b]")?.dataset.b;
  if (what === "open") backupPicker.click();
  if (what === "make") {
    musicNote.textContent = "Packing your songs…";
    try {
      const made = await makeBackup();
      backupFile = made.file;
      saveButton.hidden = false;
      musicNote.textContent = `Packed ${made.count} song${made.count === 1 ? "" : "s"}. Tap 💾 to save the file.`;
    } catch { musicNote.textContent = "I couldn't pack your songs. There may not be enough room."; }
  }
  // saving needs its own tap: phones only open the share sheet straight from one
  if (what === "save" && backupFile) {
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [backupFile] })) {
      try { await navigator.share({ files: [backupFile] }); return; } catch (error) { if (error.name === "AbortError") return; }
    }
    const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(backupFile), download: backupFile.name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    musicNote.textContent = "Saved. Look in Downloads.";
  }
};
backupPicker.onchange = async () => {
  const file = backupPicker.files[0];
  backupPicker.value = "";
  if (!file || adding) return;
  adding = true;
  musicNote.textContent = "Restoring…";
  let said;
  try {
    const added = await readBackup(file);
    said = `Restored ${added} song${added === 1 ? "" : "s"}. Songs you already had were left as they are.`;
  } catch { said = "I couldn't read that file. Pick a jarvis-songs backup."; }
  adding = false;
  await refreshMusic();
  musicNote.textContent = said;
};

// ---- lyrics: looked up on lrclib.net only when you ask, then followed along with the song ----
const lyricsStyle = document.createElement("style");
lyricsStyle.textContent = `#music #lyrics{display:none;flex:1;min-height:0;flex-direction:column;gap:8px}#music.words #lyrics{display:flex}
#music.words>ul,#music.words>#art,#music.words>#tabs,#music.words>#tools,#music.words>#note,#music.words>.backup{display:none}
#music.words{background:var(--tint,#0f6f8c);transition:background .5s}#music #lyrics form[hidden]{display:none}
#lyrics #lines{flex:1;overflow-y:auto;text-align:left;position:relative;scroll-behavior:smooth;scrollbar-width:none;padding:0 8px}#lyrics #lines::-webkit-scrollbar{display:none}
#lyrics #lines p{margin:0;padding:8px 0;font-size:clamp(24px,7vw,34px);font-weight:800;line-height:1.25;letter-spacing:-.3px;color:#000000a6;cursor:pointer;transition:color .25s}
#lyrics #lines p.sung{color:#ffffffa6}#lyrics #lines p.now{color:#fff}#lyrics #lines.loose p{color:#fff;cursor:auto}
#music.words button{background:#00000040;color:#fff}#music.words .row b,#music.words #found{color:#fff}#music.words input[type=range]{accent-color:#fff}
#music.words [data-m="play"]{background:#fff;color:#000;border-radius:50%;width:56px;height:56px}
#lyrics .controls button{font-size:14px;min-width:0;white-space:nowrap}#lyrics .controls{flex-wrap:wrap}
#lyrics #found{font-size:13px;color:#8fb4c4;text-align:center}#music #words{align-self:center}`;
document.head.append(lyricsStyle);
backupRow.classList.add("backup");

const wordsButton = Object.assign(document.createElement("button"), { type: "button", id: "words", textContent: "🎤 Lyrics" });
music.querySelector("#now").before(wordsButton);
const panel = document.createElement("div");
panel.id = "lyrics";
panel.innerHTML = '<form><input maxlength="80" placeholder="Song title and artist" aria-label="Song title and artist"><button type="submit">Search</button></form><div id="found"></div><div id="lines"></div><div class="row controls"><button type="button" data-l="early">◀ Earlier</button><button type="button" data-l="late">Later ▶</button><button type="button" data-l="other">Wrong song?</button><button type="button" data-l="search" aria-label="Search for the lyrics">🔍</button></div>';
music.querySelector("#art").before(panel);
const lines = panel.querySelector("#lines"), foundNote = panel.querySelector("#found"), queryBox = panel.querySelector("input");
let shownFor = null, matches = [], times = [], lit = -1, asked = 0;

// "[01:02.50] words" lines into [{ at: 62.5, text }]
function readLrc(lrc) {
  const out = [];
  for (const row of String(lrc).split(/\r?\n/)) {
    const stamps = [...row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    const text = row.replace(/\[[^\]]*\]/g, "").trim();
    for (const stamp of stamps) out.push({ at: Number(stamp[1]) * 60 + Number(stamp[2]), text: text || "♪" });
  }
  return out.sort((a, b) => a.at - b.at);
}
// file names often carry extras that spoil a search
const searchWords = (name) => name.replace(/\([^)]*\)|\[[^\]]*\]/g, " ").replace(/\b(official|lyrics?|audio|video|hd|hq)\b/gi, " ").replace(/\s+/g, " ").trim() || name;

// the screen takes its colour from the album cover, darkened enough for white words
async function tint() {
  const cover = library.find((s) => s.name === shownFor)?.cover;
  music.style.removeProperty("--tint");
  if (!cover) return;
  try {
    const picture = await new Promise((done, fail) => { const img = new Image(); img.onload = () => done(img); img.onerror = fail; img.src = cover; });
    const dot = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    dot.drawImage(picture, 0, 0, 1, 1);
    const [r, g, b] = dot.getImageData(0, 0, 1, 1).data, scale = Math.min(1.6, 110 / Math.max(1, (r + g + b) / 3));
    music.style.setProperty("--tint", `rgb(${[r, g, b].map((v) => Math.min(190, Math.round(v * scale))).join(",")})`);
  } catch { /* keep the usual colour */ }
}
const searchForm = () => panel.querySelector("form");

function showWords(entry) {
  const list = entry.synced ? readLrc(entry.synced) : String(entry.plain || "").split(/\r?\n/).map((text) => ({ text }));
  times = entry.synced ? list.map((l) => l.at) : [];
  lit = -1;
  lines.replaceChildren(...list.map((l) => Object.assign(document.createElement("p"), { textContent: l.text || " " })));
  lines.scrollTop = 0;
  lines.classList.toggle("loose", !entry.synced);
  searchForm().hidden = true;
  foundNote.textContent = `${entry.title} · ${entry.artist}` + (entry.synced ? "" : " · no timing for this one, so scroll yourself");
  followWords();
}
function followWords() {
  if (!music.classList.contains("words") || !times.length || shownFor !== current) return;
  const now = player.currentTime + (kept("jarvis.lyrics")[current]?.offset || 0);
  let at = -1;
  while (at + 1 < times.length && times[at + 1] <= now) at++;
  if (at === lit) return;
  lit = at;
  [...lines.children].forEach((p, i) => { p.classList.toggle("sung", i < at); p.classList.toggle("now", i === at); });
  const line = lines.children[at];
  if (!line) return;
  line.classList.add("now");
  lines.scrollTop = line.offsetTop - lines.clientHeight / 2 + line.offsetHeight / 2;
}
const remember = (name, entry) => localStorage.setItem("jarvis.lyrics", JSON.stringify({ ...kept("jarvis.lyrics"), [name]: entry }));

async function findWords(query) {
  const name = current, turn = ++asked;
  foundNote.textContent = "Looking online…";
  lines.replaceChildren();
  times = [];
  try {
    const answer = await fetch("https://lrclib.net/api/search?q=" + encodeURIComponent(query), { signal: AbortSignal.timeout(20000) });
    if (!answer.ok) throw new Error(answer.status);
    const length = player.duration || 0;
    const found = (await answer.json()).filter((r) => r.syncedLyrics || r.plainLyrics)
      // timed lyrics first, then the one whose length is nearest to your file
      .sort((a, b) => !!b.syncedLyrics - !!a.syncedLyrics || (length ? Math.abs(a.duration - length) - Math.abs(b.duration - length) : 0))
      .slice(0, 8).map((r) => ({ title: r.trackName, artist: r.artistName, synced: r.syncedLyrics || "", plain: r.plainLyrics || "", offset: 0 }));
    if (turn !== asked || name !== current) return;
    matches = found;
    if (!found.length) { searchForm().hidden = false; foundNote.textContent = "No lyrics found. Try typing the title and artist, then Search."; return; }
    remember(name, found[0]);
    showWords(found[0]);
  } catch {
    if (turn === asked) searchForm().hidden = false, foundNote.textContent = "I couldn't reach the lyrics site. Check your internet and tap Search.";
  }
}
function loadWords() {
  shownFor = current;
  matches = [];
  times = [];
  lines.replaceChildren();
  tint();
  searchForm().hidden = false;
  if (!current) { foundNote.textContent = "Play a song first."; queryBox.value = ""; return; }
  queryBox.value = searchWords(current);
  const saved = kept("jarvis.lyrics")[current];
  if (saved) showWords(saved);
  else findWords(queryBox.value);
}
wordsButton.onclick = () => {
  const open = music.classList.toggle("words");
  wordsButton.textContent = open ? "✕ Close lyrics" : "🎤 Lyrics";
  if (open) loadWords();
};
panel.querySelector("form").onsubmit = (e) => {
  e.preventDefault();
  queryBox.blur();
  if (current && queryBox.value.trim()) findWords(queryBox.value.trim());
};
panel.addEventListener("click", (e) => {
  const what = e.target.closest("[data-l]")?.dataset.l;
  if (!what) {                                   // tap a line to jump the song to it
    const i = [...lines.children].indexOf(e.target);
    if (i >= 0 && times.length && shownFor === current) {
      player.currentTime = Math.max(0, times[i] - (kept("jarvis.lyrics")[current]?.offset || 0) + 0.01);
      player.play().catch(() => {});
      followWords();
    }
    return;
  }
  if (what === "search") { searchForm().hidden = !searchForm().hidden; return; }
  if (!current) return;
  const saved = kept("jarvis.lyrics")[current];
  if (what === "other") {
    if (matches.length < 2) return findWords(queryBox.value.trim() || searchWords(current));
    matches.push(matches.shift());
    remember(current, matches[0]);
    return showWords(matches[0]);
  }
  if (!saved) return;
  saved.offset = Math.round((saved.offset + (what === "early" ? 0.5 : -0.5)) * 10) / 10;
  remember(current, saved);
  foundNote.textContent = `Words moved: ${saved.offset > 0 ? saved.offset + " s earlier" : saved.offset < 0 ? -saved.offset + " s later" : "back to normal"}.`;
  lit = -1;
  for (const line of lines.children) line.classList.remove("now", "sung");
  followWords();
});
player.addEventListener("timeupdate", followWords);
player.addEventListener("play", () => { if (music.classList.contains("words") && shownFor !== current) loadWords(); });

// ---- do the words match the singing? a small speech model on this device listens and compares (rough: singing is hard) ----
const plainWords = (text) => String(text).toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, " ").split(/\s+/).filter(Boolean);

// heard: [{ start, text }], sheet: [{ at, text }] -> share of the heard words found in the lyrics, and how early the words run
function compareWords(heard, sheet) {
  const pool = new Set(sheet.flatMap((line) => plainWords(line.text)));
  const said = heard.flatMap((h) => plainWords(h.text));
  const share = said.length ? said.filter((w) => pool.has(w)).length / said.length : 0;
  const gaps = [];
  for (const piece of heard) {
    const words = plainWords(piece.text);
    let best = null, bestScore = 0;
    for (const line of sheet) {
      const own = plainWords(line.text);
      if (own.length < 3 || line.at === undefined) continue;
      const hit = own.filter((w) => words.includes(w)).length / own.length;
      // a repeated chorus matches several lines: take the one nearest in time
      if (hit > bestScore || (best && hit === bestScore && Math.abs(line.at - piece.start) < Math.abs(best.at - piece.start))) { best = line; bestScore = hit; }
    }
    // only a line that starts the piece says anything about timing
    if (best && bestScore >= 0.6 && plainWords(best.text)[0] === words[0]) gaps.push(best.at - piece.start);
  }
  gaps.sort((a, b) => a - b);
  // the model often starts a piece in the silence before it, which makes gaps too big: lean to the small side
  return { share, said: said.length, gap: gaps.length >= 3 ? gaps[Math.floor((gaps.length - 1) / 3)] : null };
}

let ear = null;
async function getEar() {
  if (ear) return ear;
  const { pipeline } = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1");
  const hear = await pipeline("automatic-speech-recognition", "onnx-community/whisper-tiny", { dtype: "q8" });
  ear = async (samples) => (await hear(samples, { chunk_length_s: 30, stride_length_s: 5, return_timestamps: true })).chunks.map((c) => ({ start: c.timestamp[0], text: c.text }));
  return ear;
}
// the first minute and a half of the song, as the model wants it
async function firstPart(file) {
  const context = new AudioContext();
  try {
    const whole = await context.decodeAudioData(await file.arrayBuffer());
    const seconds = Math.min(90, whole.duration), small = new OfflineAudioContext(1, Math.ceil(seconds * 16000), 16000);
    const source = small.createBufferSource();
    source.buffer = whole;
    source.connect(small.destination);
    source.start();
    return (await small.startRendering()).getChannelData(0);
  } finally { context.close(); }
}

const checkButton = Object.assign(document.createElement("button"), { type: "button", textContent: "✔ Check match" });
panel.querySelector(".controls").append(checkButton);
let checking = false;
checkButton.onclick = async () => {
  const name = current, song = library.find((s) => s.name === name), saved = kept("jarvis.lyrics")[name];
  if (checking || !song || !saved || shownFor !== name) { if (!checking) foundNote.textContent = "Play a song and find its words first."; return; }
  if (!localStorage.getItem("jarvis.ear") && !confirm("Checking needs a speech model (about 40 MB, downloaded once). Your song stays on this device. Get it now?")) return;
  checking = true;
  foundNote.textContent = "Listening to the song… this can take a minute or two.";
  try {
    const listen = await getEar();
    localStorage.setItem("jarvis.ear", "1");
    const heard = await listen(await firstPart(song.file));
    const sheet = saved.synced ? readLrc(saved.synced) : String(saved.plain).split(/\r?\n/).map((text) => ({ text }));
    const { share, said, gap } = compareWords(heard, sheet);
    if (name !== current || shownFor !== name) return;
    if (said < 8) { foundNote.textContent = "I couldn't make out enough of the singing to judge."; return; }
    let verdict = share >= 0.6 ? "These look like the right words" : share >= 0.35 ? "Hard to tell; some words match" : "These may be the wrong words. Try Wrong song?";
    verdict += ` (${Math.round(share * 100)}% of what I heard is in them).`;
    if (share >= 0.35 && saved.synced && gap !== null) {
      const offset = Math.round(gap * 2) / 2;
      if (Math.abs(offset - saved.offset) >= 3 && Math.abs(offset) <= 30) {
        remember(name, { ...saved, offset });
        verdict += " I moved the timing to match; fine-tune with Earlier / Later.";
        lit = -1;
        followWords();
      }
    }
    foundNote.textContent = verdict;
  } catch {
    foundNote.textContent = "I couldn't check this one. It needs internet the first time and enough memory.";
  } finally { checking = false; }
};
