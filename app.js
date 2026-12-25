"use strict";
// JARVIS command chat. Everything stays in this browser; nothing is sent anywhere.
const load = (key) => { try { const v = JSON.parse(localStorage.getItem("jarvis." + key)); return Array.isArray(v) ? v : []; } catch { return []; } };
const save = (key, value) => localStorage.setItem("jarvis." + key, JSON.stringify(value));

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const niceDay = (s) => new Date(s + "T12:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const niceTime = (t) => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${pad(m)} ${h < 12 ? "AM" : "PM"}`; };
const plus = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };

function monthDay(month, day) {
  const today = plus(0);
  for (let year = today.getFullYear(); year < today.getFullYear() + 9; year++) {
    const d = new Date(year, month, day, 12);
    if (d.getMonth() === month && d >= today) return d;
  }
  return null;
}

// Finds a date and a time in a phrase and returns what is left over as the title.
function parseEvent(text) {
  let rest = " " + text + " ", date = null, time = "";
  const take = (pattern, use) => {
    const m = rest.match(pattern);
    if (m && use(m) !== false) rest = rest.replace(m[0], " ");
  };
  take(/\b(?:at )?(noon|midnight)\b/i, (m) => { time = m[1].toLowerCase() === "noon" ? "12:00" : "00:00"; });
  if (!time) take(/(?:\bat |@ ?)?\b(\d{1,2})(?::(\d\d))? ?(a\.?m\.?|p\.?m\.?)(?![a-z])|\bat (\d{1,2})(?::(\d\d))?\b(?![\/-])/i, (m) => {
    let h = Number(m[1] ?? m[4]);
    const min = Number(m[2] ?? m[5] ?? 0), half = (m[3] || "").toLowerCase()[0];
    if (min > 59 || h > 23 || (half && (h < 1 || h > 12))) return false;
    if (half) h = (h % 12) + (half === "p" ? 12 : 0);
    else if (h >= 1 && h <= 6) h += 12;          // "at 4" almost always means the afternoon
    time = `${pad(h)}:${pad(min)}`;
  });
  const month = "(" + MONTHS.map((m) => m.slice(0, 3) + "(?:" + m.slice(3) + ")?").join("|") + ")";
  const monthIndex = (word) => MONTHS.findIndex((m) => m.startsWith(word.toLowerCase().slice(0, 3)));
  take(/\b(?:on )?(today|tonight|tomorrow)\b/i, (m) => { date = plus(m[1].toLowerCase() === "tomorrow" ? 1 : 0); });
  if (!date) take(/\bin (\d{1,3}) (day|week)s?\b/i, (m) => { date = plus(Number(m[1]) * (m[2].toLowerCase() === "week" ? 7 : 1)); });
  if (!date) take(new RegExp("\\b(?:on )?" + month + "\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b", "i"), (m) => { date = monthDay(monthIndex(m[1]), Number(m[2])); return !!date; });
  if (!date) take(new RegExp("\\b(?:on )?(\\d{1,2})(?:st|nd|rd|th)? (?:of )?" + month + "\\b", "i"), (m) => { date = monthDay(monthIndex(m[2]), Number(m[1])); return !!date; });
  if (!date) take(/\b(?:on )?(\d{1,2})\/(\d{1,2})\b/, (m) => { date = m[1] <= 12 ? monthDay(m[1] - 1, Number(m[2])) : null; return !!date; });
  if (!date) take(new RegExp("\\b(?:on )?(next )?(" + DAYS.join("|") + ")\\b", "i"), (m) => {
    let ahead = (DAYS.indexOf(m[2].toLowerCase()) - new Date().getDay() + 7) % 7;
    if (m[1] && ahead === 0) ahead = 7;
    date = plus(ahead);
  });
  const title = rest.replace(/\s+/g, " ").replace(/^[\s,:-]*(?:(?:on|at|for|the|a|an) )*|[\s,.:-]*(?: (?:on|at|for))?[\s,.:-]*$/gi, "");
  return { title: title ? title[0].toUpperCase() + title.slice(1) : "", date: date && iso(date), time };
}

// A small calculator that never runs the text as code.
function calculate(source) {
  const tokens = source.match(/\d+\.?\d*|\.\d+|[-+*\/^()]/g) || [];
  if (tokens.join("") !== source.replace(/\s/g, "")) return null;
  let i = 0;
  const atom = () => {
    const t = tokens[i++];
    if (t === "-") return -power();
    if (t === "(") { const v = sum(); if (tokens[i++] !== ")") throw 0; return v; }
    if (!/\d/.test(t || "")) throw 0;
    return Number(t);
  };
  const power = () => { const v = atom(); return tokens[i] === "^" ? (i++, v ** power()) : v; };
  const product = () => { let v = power(); while (tokens[i] === "*" || tokens[i] === "/") v = tokens[i++] === "*" ? v * power() : v / power(); return v; };
  const sum = () => { let v = product(); while (tokens[i] === "+" || tokens[i] === "-") v = tokens[i++] === "+" ? v + product() : v - product(); return v; };
  try { const v = sum(); return i === tokens.length && Number.isFinite(v) ? Number(v.toPrecision(12)) : null; } catch { return null; }
}

const HELP = `Here's what I can do on this phone:
• add task buy milk  /  show tasks  /  done 1
• add event practice friday at 4pm
• what's on my calendar  /  delete event 1
• note the wifi is upstairs  /  show notes  /  delete note 1
• set a timer for 5 minutes
• remind me in 20 minutes to stretch
• 12 * (3 + 4)  /  15% of 80
• time  /  date  /  flip a coin  /  roll a die  /  joke
• clear chat
Timers only alert while this app is open. I can't answer open questions yet.`;
const JOKES = ["Why did the robot go on holiday? To recharge.", "I would tell you a UDP joke, but you might not get it.", "Why was the computer cold? It left its Windows open."];

const sortedEvents = () => load("events").sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
const upcoming = () => sortedEvents().filter((e) => e.date >= iso(plus(0)));
const numbered = (items, show, empty) => items.length ? items.map((x, i) => `${i + 1}. ${show(x)}`).join("\n") : empty;
const showEvent = (e) => `${e.title}, ${niceDay(e.date)}${e.time ? " at " + niceTime(e.time) : ""}`;

function remove(key, list, number, label) {
  const target = list[number - 1];
  if (!target) return `There's no ${label} ${number}.`;
  save(key, load(key).filter((x) => x.id !== target.id));
  return `Removed: ${target.title || target.text}.`;
}
const add = (key, item) => save(key, [...load(key), { id: Date.now() + Math.random(), ...item }]);

function answer(message) {
  const text = message.trim().replace(/\s+/g, " ");
  const q = text.toLowerCase().replace(/[?!.]+$/, "");
  let m;
  if (/^(help|commands|what can you do)$/.test(q)) return HELP;
  if (/^(hi|hello|hey)( jarvis)?$/.test(q)) return "Hello, Sir. How can I help?";
  if (/^(what time is it|what's the time|what’s the time|time)$/.test(q)) return `It's ${new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}, Sir.`;
  if (/^(date|what('|’)?s the date|what is the date|what day is it)( today)?$/.test(q)) return `Today is ${new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}.`;
  if ((m = text.match(/^(?:add|new) task:? (.+)$/i))) { add("tasks", { text: m[1] }); return `Added to your tasks: ${m[1]}`; }
  if (/^(show |list )?(my )?tasks$/.test(q)) return numbered(load("tasks"), (t) => t.text, "Your task list is empty, Sir.");
  if ((m = q.match(/^(?:done|complete|delete task|remove task) (\d+)$/))) return remove("tasks", load("tasks"), +m[1], "task");
  if ((m = text.match(/^(?:add |new )?note:? (.+)$/i))) { add("notes", { text: m[1] }); return "Noted, Sir."; }
  if (/^(show |list )?(my )?notes$/.test(q)) return numbered(load("notes"), (n) => n.text, "You have no notes.");
  if ((m = q.match(/^(?:delete|remove) note (\d+)$/))) return remove("notes", load("notes"), +m[1], "note");
  if ((m = q.match(/^(?:delete|remove) event (\d+)$/))) return remove("events", upcoming(), +m[1], "event");
  if ((m = text.match(/^(?:add|new|schedule) (?:an? )?(?:event|appointment):? (.+)$/i) || text.match(/^(?:add|put) (.+?) (?:to|on|in) (?:my |the )?calendar\b(.*)$/i))) {
    const event = parseEvent(m[1] + " " + (m[2] || ""));
    if (!event.date) return "I need a date, like tomorrow, Friday or March 5.";
    if (!event.title) return "What should I call the event?";
    add("events", event);
    return `Added: ${showEvent(event)}.`;
  }
  if (/^((what('|’)?s|what is) on |show |list )?(my )?(calendar|events|schedule)$/.test(q)) return numbered(upcoming(), showEvent, "Nothing coming up, Sir.");
  if ((m = q.match(/^(?:set )?(?:a )?timer (?:for )?(\d+(?:\.\d+)?) ?(s|sec|second|m|min|minute|h|hour)s?$/) ) || (m = text.match(/^remind me in (\d+(?:\.\d+)?) ?(s|sec|second|m|min|minute|h|hour)s?(?: to (.+))?$/i))) {
    const unit = m[2][0].toLowerCase(), ms = m[1] * (unit === "h" ? 3600000 : unit === "m" ? 60000 : 1000);
    if (!(ms > 0 && ms <= 7 * 86400000)) return "Timers can be up to 7 days.";
    add("timers", { due: Date.now() + ms, text: m[3] || "Your timer is done" });
    return `Timer set for ${m[1]} ${unit === "h" ? "hour(s)" : unit === "m" ? "minute(s)" : "second(s)"}. Keep the app open to be alerted.`;
  }
  if (q === "flip a coin") return Math.random() < 0.5 ? "Heads." : "Tails.";
  if (q === "roll a die" || q === "roll a dice") return `You rolled a ${1 + Math.floor(Math.random() * 6)}.`;
  if (/joke/.test(q)) return JOKES[Math.floor(Math.random() * JOKES.length)];
  const sumText = q.replace(/^(calculate|what is|what's|what’s) /, "").replace(/(\d+(?:\.\d+)?)% of /g, "$1/100*").replace(/(\d) ?x ?(?=\d)/g, "$1*");
  if (/\d/.test(sumText) && /[-+*\/^]/.test(sumText)) { const v = calculate(sumText); if (v !== null) return String(v); }
  return 'I don\'t know that one yet, Sir. Say "help" to see what I can do.';
}

const chat = document.getElementById("chat"), box = document.getElementById("box");
function show(who, text, keep = true) {
  const bubble = document.createElement("div");
  bubble.className = "msg " + who;
  bubble.textContent = text;
  chat.append(bubble);
  chat.scrollTop = chat.scrollHeight;
  if (keep) save("chat", [...load("chat"), { who, text }].slice(-100));
}
// One emoji on the end of a reply, chosen from what the reply is about.
const EMOJIS = [[/^Hello/, "👋"], [/^It's \d/, "🕒"], [/^Today is/, "📅"], [/^Timer set/, "⏱️"], [/^(Added:|Nothing coming up)|^\d+\. .+, \w{3}, \w{3} \d/, "📅"],
  [/task/i, "✅"], [/^(Noted|You have no notes)/, "📝"], [/^Removed/, "🗑️"], [/^(Heads|Tails)/, "🪙"], [/^You rolled/, "🎲"],
  [/^-?[\d.e+]+$/, "🧮"], [/^Here's what/, "💡"], [/^Chat cleared/, "🧹"], [/^I (don't|need)|^What should|^There's no|^Timers can/, "🤔"]];
function decorate(message, reply) {
  if (/joke/i.test(message)) return reply + " 😄";
  if (/notes/i.test(message) && /^1\. /.test(reply)) return reply + " 📝";
  if (/tasks/i.test(message) && /^1\. /.test(reply)) return reply + " ✅";
  const found = EMOJIS.find(([pattern]) => pattern.test(reply));
  return found ? reply + " " + found[1] : reply;
}
function send(message) {
  if (!message.trim()) return;
  if (message.trim().toLowerCase() === "clear chat") { save("chat", []); chat.replaceChildren(); show("jarvis", "Chat cleared, Sir."); return; }
  show("you", message.trim());
  show("jarvis", decorate(message, answer(message)));
}
function checkTimers() {
  const all = load("timers"), due = all.filter((t) => t.due <= Date.now());
  if (!due.length) return;
  save("timers", all.filter((t) => t.due > Date.now()));
  due.forEach((t) => show("jarvis", "⏰ " + t.text));
  if (navigator.vibrate) navigator.vibrate(300);
}

document.getElementById("form").addEventListener("submit", (e) => { e.preventDefault(); send(box.value); box.value = ""; });
for (const [label, command] of [["Calendar", "what's on my calendar"], ["Tasks", "show tasks"], ["Notes", "show notes"], ["Help", "help"]]) {
  const chip = document.createElement("button");
  chip.type = "button";
  chip.textContent = label;
  chip.onclick = () => send(command);
  document.getElementById("chips").append(chip);
}
load("chat").forEach((entry) => show(entry.who === "you" ? "you" : "jarvis", String(entry.text), false));
if (!chat.children.length) show("jarvis", 'JARVIS ready, Sir. Say "help" to see what I can do.');
checkTimers();
setInterval(checkTimers, 1000);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
