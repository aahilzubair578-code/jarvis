// ---- screenshots: the ones that show a contact's name are filed in that person's folder, all on this device ----
const shotStyle = document.createElement("style");
shotStyle.textContent = `#shots{position:fixed;inset:0;z-index:5;display:none;flex-direction:column;gap:10px;overflow:auto;background:linear-gradient(#0b1f33,#030a10);color:#dff6ff;padding:calc(env(safe-area-inset-top) + 12px) 12px calc(env(safe-area-inset-bottom) + 12px)}
#shots.open{display:flex}#shots .row{display:flex;gap:8px;align-items:center}#shots .row b{margin-right:auto;color:#35e0ff;letter-spacing:3px}
#shots button{background:#0d2b3d;color:#35e0ff;border:0;border-radius:14px;padding:9px 13px;font-size:15px}
#shots input[type=text],#shots form input{flex:1;min-width:0;background:#0a1c2b;color:#dff6ff;border:1px solid #1d4a63;border-radius:12px;padding:8px 10px;font-size:16px}
#shots h3{margin:6px 0 0;display:flex;gap:8px;align-items:center;font-size:16px}#shots h3 span{margin-right:auto}
#shots textarea{width:100%;box-sizing:border-box;min-height:70px;background:#0a1c2b;color:#dff6ff;border:1px solid #1d4a63;border-radius:12px;padding:8px 10px;font:16px inherit;font-family:inherit}
#shots .pile{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}#shots .pile img{width:100%;aspect-ratio:9/16;object-fit:cover;border-radius:8px}
#shots #said{min-height:20px;font-size:14px;color:#8fb4c4}#shotview{position:fixed;inset:0;z-index:30;display:flex;flex-direction:column;background:#000;padding:calc(env(safe-area-inset-top) + 24px) 8px calc(env(safe-area-inset-bottom) + 24px);touch-action:manipulation}
#shotview button{order:1;align-self:center;flex:none;min-width:60%;margin-top:12px;background:#0d2b3d;color:#35e0ff;border:0;border-radius:16px;padding:11px 18px;font-size:17px;cursor:pointer}
#shotview img{flex:1;min-height:0;width:100%;object-fit:contain}`;
document.head.append(shotStyle);

const shots = document.createElement("div");
shots.id = "shots";
shots.innerHTML = '<div class="row"><b>SCREENSHOTS</b><button type="button" data-s="add">➕ Add</button><button type="button" data-s="leave">✕ Chat</button></div><form class="row"><input maxlength="40" placeholder="Contact name to file" aria-label="Contact name"><button type="submit">Add</button></form><div id="said"></div><div data-folders></div><input type="file" accept="image/*" multiple hidden>';
document.body.append(shots);
const said = shots.querySelector("#said"), shotPicker = shots.querySelector("input[type=file]");
let people = JSON.parse(localStorage.getItem("jarvis.people") || "[]"), reading = false;
const savePeople = () => localStorage.setItem("jarvis.people", JSON.stringify(people));
// your own notes about each person, typed by you
let about = JSON.parse(localStorage.getItem("jarvis.about") || "{}");
const saveAbout = () => localStorage.setItem("jarvis.about", JSON.stringify(about));

const drawer = (kind, run) => new Promise((done, fail) => {
  const open = indexedDB.open("jarvis-shots", 1);
  open.onupgradeneeded = () => open.result.createObjectStore("shots", { keyPath: "id" });
  open.onerror = () => fail(open.error);
  open.onsuccess = () => {
    const deal = open.result.transaction("shots", kind), ask = run(deal.objectStore("shots"));
    deal.oncomplete = () => { open.result.close(); done(ask.result); };
    deal.onerror = () => { open.result.close(); fail(deal.error); };
  };
});

// whole words only, so "Sam" is not found inside "same"
const plain = (text) => " " + text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() + " ";
const namesIn = (text) => people.filter((name) => plain(text).includes(plain(name)));

// the reader is fetched the first time it is needed; the pictures themselves never leave the device
let reader = null;
async function getReader() {
  if (reader) return reader;
  said.textContent = "Getting the text reader (first time only)…";
  const base = "https://cdn.jsdelivr.net/npm/";
  if (!window.Tesseract) await new Promise((done, fail) => document.head.append(Object.assign(document.createElement("script"), { src: base + "tesseract.js@5.1.1/dist/tesseract.min.js", onload: done, onerror: fail })));
  reader = await window.Tesseract.createWorker("eng", 1, { workerPath: base + "tesseract.js@5.1.1/dist/worker.min.js", corePath: base + "tesseract.js-core@5.1.0", langPath: base + "@tesseract.js-data/eng@1.0.0/4.0.0_best_int" });
  return reader;
}
async function smaller(file) {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, 1400 / Math.max(picture.width, picture.height)), board = document.createElement("canvas");
  board.width = Math.round(picture.width * scale);
  board.height = Math.round(picture.height * scale);
  board.getContext("2d").drawImage(picture, 0, 0, board.width, board.height);
  return board;
}
shotPicker.onchange = async () => {
  const files = [...shotPicker.files];
  shotPicker.value = "";
  if (!files.length || reading) return;
  if (!people.length) { said.textContent = "Add a contact's name first."; return; }
  reading = true;
  let filed = 0, unread = 0;
  try {
    const ocr = await getReader();
    for (const [i, file] of files.entries()) {
      said.textContent = `Reading screenshot ${i + 1} of ${files.length}…`;
      try {
        const board = await smaller(file), { data } = await ocr.recognize(board);
        const found = namesIn(data.text);   // the words are only used for this check, not kept
        for (const person of found) await drawer("readwrite", (s) => s.put({ id: `${person}|${file.name}|${file.size}`, person, image: board.toDataURL("image/jpeg", 0.8), added: Date.now() + i }));
        if (found.length) filed++;
      } catch { unread++; }
    }
    said.textContent = `Filed ${filed} of ${files.length}.` + (unread ? ` ${unread} couldn't be read.` : "");
  } catch {
    reader = null;
    said.textContent = "I couldn't get the text reader. Check your internet and try again.";
  }
  reading = false;
  drawFolders();
};
// one picture full screen, with a Close button that is easy to reach; tapping anywhere closes it too
function showBig(src, alt) {
  const view = Object.assign(document.createElement("div"), { id: "shotview" });
  const close = Object.assign(document.createElement("button"), { type: "button", textContent: "✕ Close" });
  view.append(close, Object.assign(document.createElement("img"), { src, alt }));
  view.onclick = () => view.remove();
  view.addEventListener("touchstart", (e) => e.stopPropagation(), { passive: true });   // not a private-mode pull
  document.body.append(view);
}
async function drawFolders() {
  const all = (await drawer("readonly", (s) => s.getAll())).sort((a, b) => b.added - a.added);
  shots.querySelector("[data-folders]").replaceChildren(...people.flatMap((person) => {
    const mine = all.filter((s) => s.person === person);
    const title = document.createElement("h3"), label = document.createElement("span"), remove = document.createElement("button"), pile = document.createElement("div");
    label.textContent = `📁 ${person} (${mine.length})`;
    remove.type = "button";
    remove.textContent = "🗑";
    remove.setAttribute("aria-label", `Delete ${person}'s folder`);
    remove.onclick = async () => {
      if (!confirm(`Delete ${person}'s folder and its notes and ${mine.length} screenshots from JARVIS?`)) return;
      for (const s of mine) await drawer("readwrite", (d) => d.delete(s.id));
      people = people.filter((n) => n !== person);
      savePeople();
      delete about[person];
      saveAbout();
      drawFolders();
    };
    title.append(label, remove);
    const page = document.createElement("textarea");
    page.value = about[person] || "";
    page.placeholder = `Notes ${person} is happy for you to keep, like a birthday or favorite things`;
    page.setAttribute("aria-label", `Notes about ${person}`);
    page.oninput = () => { about[person] = page.value; saveAbout(); };
    pile.className = "pile";
    pile.append(...mine.map((s) => {
      const img = document.createElement("img");
      img.src = s.image;
      img.alt = `Screenshot filed under ${person}`;
      img.onclick = () => showBig(s.image, img.alt);
      return img;
    }));
    return [title, page, pile];
  }));
}
shots.querySelector("form").onsubmit = (e) => {
  e.preventDefault();
  const input = e.target.querySelector("input"), name = input.value.trim().replace(/\s+/g, " ");
  if (plain(name).trim().length < 2) return;
  if (!people.some((n) => plain(n) === plain(name))) people.push(name);
  savePeople();
  input.value = "";
  input.blur();
  drawFolders();
};
shots.addEventListener("click", (e) => {
  const what = e.target.closest("[data-s]")?.dataset.s;
  if (what === "add") shotPicker.click();
  if (what === "leave") shots.classList.remove("open");
});
function openShots() {
  document.getElementById("box")?.blur();
  shots.classList.add("open");
  drawFolders();
}
document.querySelector("#home .cards")?.append(Object.assign(document.createElement("button"), { type: "button", innerHTML: "<b>📸</b>Screenshots<small>File by contact</small>", onclick: openShots }));
