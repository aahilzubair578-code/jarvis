// ---- your music: songs you upload play like a playlist, and each one is linked to the piano ----
const musicStyle = document.createElement("style");
musicStyle.textContent = `#music{position:fixed;inset:0;z-index:5;display:none;flex-direction:column;gap:8px;background:linear-gradient(#0b1f33,#030a10);color:#dff6ff;
padding:calc(env(safe-area-inset-top) + 12px) 12px calc(env(safe-area-inset-bottom) + 12px)}
#music.open{display:flex}#music .row{display:flex;gap:8px;align-items:center}#music .row b{margin-right:auto;color:#35e0ff;letter-spacing:3px}
#music button{background:#0d2b3d;color:#35e0ff;border:0;border-radius:16px;padding:9px 13px;font-size:15px}
#music ul{flex:1;overflow:auto;list-style:none;margin:0;padding:0}#music li{display:flex;gap:6px;align-items:center;margin-bottom:6px}
#music li .name{flex:1;min-width:0;text-align:left;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:#dff6ff;background:#0a1c2b}
#music li.on .name{background:#12506b;color:#fff}#music #note{min-height:20px;font-size:14px;color:#8fb4c4;text-align:center}
#music #now{text-align:center;font-weight:700;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#music input[type=range]{flex:none;width:100%;margin:0;padding:0;border:0;background:none;accent-color:#35e0ff}#music .controls{justify-content:center}#music .controls button{font-size:20px;min-width:48px}
#music .controls button.on{background:#35e0ff;color:#02202b}
#music #tabs{display:flex;gap:6px;overflow-x:auto;flex:none}#music #tabs button{flex:none;font-size:14px;padding:6px 12px}
#music #tabs button.on{background:#35e0ff;color:#02202b}#music form{display:flex;gap:6px}#music form[hidden],#music #tools[hidden]{display:none}
#music form input{flex:1;min-width:0;background:#0a1c2b;color:#dff6ff;border:1px solid #1d4a63;border-radius:12px;padding:8px 10px;font-size:16px}
#music li .cover{flex:none;width:44px;height:44px;padding:0;border-radius:8px;background:#0a1c2b center/cover no-repeat;font-size:18px}
#music #art{flex:none;align-self:center;width:min(52vw,26vh);aspect-ratio:1;border-radius:14px;background:center/cover no-repeat}#music #art[hidden]{display:none}`;
document.head.append(musicStyle);

const music = document.createElement("div");
music.id = "music";
music.innerHTML = '<div class="row"><b>MUSIC</b><button type="button" data-m="add">➕ Add songs</button><button type="button" data-m="leave">✕ Chat</button></div><div id="tabs"></div><form hidden><input maxlength="30" placeholder="Name your playlist" aria-label="Playlist name"><button type="submit">Make</button></form><div id="tools" class="row" hidden><button type="button" data-m="pick"></button><button type="button" data-m="drop">🗑 Delete playlist</button></div><div id="note"></div><ul></ul><div id="art" hidden></div><div id="now">Nothing playing</div><input type="range" min="0" max="1000" value="0" aria-label="Position in the song"><div class="row controls"><button type="button" data-m="shuffle" aria-label="Shuffle">🔀</button><button type="button" data-m="prev" aria-label="Previous">⏮</button><button type="button" data-m="play" aria-label="Play or pause">▶</button><button type="button" data-m="next" aria-label="Next">⏭</button><button type="button" data-m="loop" aria-label="Repeat this song">🔁</button><button type="button" data-m="stop" aria-label="Stop the music">⏹</button></div><input type="file" accept=".mp3,.m4a,.wav,audio/*" multiple hidden><input type="file" accept="image/*" data-cover hidden>';
document.body.append(music);
const player = new Audio();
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
async function refreshMusic() {
  try { library = (await shelf("readonly", (s) => s.getAll())).sort((a, b) => a.added - b.added); }
  catch { musicNote.textContent = "This browser won't let me keep songs."; return; }
  drawList();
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
// a song is filed under its name, so renaming moves everything that goes with it
async function renameSong(old) {
  const song = library.find((s) => s.name === old);
  if (adding || !song) return;
  const name = (prompt("New name for this song", old) || "").trim().replace(/\s+/g, " ").slice(0, 40);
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
  for (const key of ["jarvis.timing", "jarvis.sync", "jarvis.shifts"]) {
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
  refreshMusic();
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
