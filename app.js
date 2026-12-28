"use strict";
// JARVIS command chat. Everything stays in this browser; nothing is sent anywhere.
const load = (key) => { try { const v = JSON.parse(localStorage.getItem("jarvis." + key)); return Array.isArray(v) ? v : []; } catch { return []; } };
let incognito = false;          // private mode: the conversation is never written down
const save = (key, value) => { if (!(incognito && key === "chat")) localStorage.setItem("jarvis." + key, JSON.stringify(value)); };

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
• when I say gym, add task go to the gym
• that means show tasks  (after I get one wrong)
• convert 10 miles to km  /  days until christmas
• download ai  /  delete ai  (answers open questions)
• time  /  date  /  flip a coin  /  roll a die  /  joke
• clear chat
Timers only alert while this app is open. Without the AI, I offer a web search for open questions.`;
const JOKES = ["Why did the robot go on holiday? To recharge.", "I would tell you a UDP joke, but you might not get it.", "Why was the computer cold? It left its Windows open."];

// why each joke is funny, in the same order as JOKES
const WHY = ["A holiday is for recharging your energy. A robot really does recharge: its battery.",
  "UDP is a way of sending data that never checks whether it arrived. So you might not \"get\" it: not understand it, or never receive it.",
  "Windows is the computer system, but it also means real windows. Leave those open and it gets cold."];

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
// ---- understanding everyday wording, and learning from corrections ----
const UNKNOWN = "I don't know that one yet, Sir.";
const key = (s) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, "").replace(/\b(jarvis|please|hey|can you|could you|would you)\b/g, "").replace(/\s+/g, " ").trim();
const lessons = () => load("lessons");
let lastAsked = "";

const UNITS = { "miles km": [1.609344, 0], "km miles": [0.6213712, 0], "lb kg": [0.4535924, 0], "pounds kg": [0.4535924, 0], "kg lb": [2.204623, 0], "kg pounds": [2.204623, 0],
  "inches cm": [2.54, 0], "cm inches": [0.3937008, 0], "feet meters": [0.3048, 0], "meters feet": [3.28084, 0], "f c": [5 / 9, -160 / 9], "c f": [1.8, 32] };
const onDay = (date) => { const found = sortedEvents().filter((e) => e.date === date); return found.length ? `On ${niceDay(date)}:\n` + found.map((e) => "• " + showEvent(e)).join("\n") : `Nothing on ${niceDay(date)}, Sir.`; };

// Turns casual wording into a command that answer() knows. Returns null to leave it alone.
function rephrase(text) {
  let m;
  if ((m = text.match(/^remind me to (.+?) in (\d+(?:\.\d+)?) ?(seconds?|secs?|minutes?|mins?|hours?)$/i))) return `remind me in ${m[2]} ${m[3]} to ${m[1]}`;
  if ((m = text.match(/^(?:remind me to|remind me about|i have to|i need to|i gotta|i got to|don't forget to|dont forget to) (.+)$/i)))
    return parseEvent(m[1]).date ? "add event " + m[1] : "add task " + m[1];
  if ((m = text.match(/^(?:add|put) (.+?) (?:to|on|in) (?:my |the )?(?:to ?-?do(?: list)?|tasks?(?: list)?|list)$/i))) return "add task " + m[1];
  if (/^(what do i (need|have) to do|(what's |what is |show |open )?(on )?my (to ?-?do( list)?|list)|to ?-?do list)$/i.test(text)) return "show tasks";
  if ((m = text.match(/^(?:i finished|i did|finished|check off|cross off) (.+)$/i))) {
    const i = load("tasks").findIndex((t) => t.text.toLowerCase().includes(m[1].toLowerCase()));
    if (i >= 0) return `done ${i + 1}`;
  }
  if ((m = text.match(/^(?:write down|take a note|make a note|jot down|remember)(?: that| of)?:? (.+)$/i))) return "note " + m[1];
  if (/^(what did i tell you|what do you remember|what did i write( down)?|read my notes)$/i.test(text)) return "show notes";
  if ((m = text.match(/^(?:i have|i've got|ive got|there's|there is|schedule) (?:a |an )?(.+)$/i)) && parseEvent(m[1]).date) return "add event " + m[1];
  if ((m = text.match(/^(?:what's|what is|whats) ([\d\s.]+(?:(?:plus|minus|times|divided by|multiplied by|over)[\d\s.]+)+)$/i)))
    return m[1].replace(/plus/gi, "+").replace(/minus/gi, "-").replace(/times|multiplied by/gi, "*").replace(/divided by|over/gi, "/");
  return null;
}

function chat_extras(text) {
  const q = text.toLowerCase();
  let m;
  if ((m = q.match(/^(?:convert |what(?:'s| is) )?(-?\d+(?:\.\d+)?) ?(?:degrees? )?([a-z]+) (?:to|in) (?:degrees? )?([a-z]+)$/))) {
    const unit = (u) => u.replace(/^fahrenheit$/, "f").replace(/^celsius$/, "c").replace(/^kilometers?$/, "km").replace(/^kilograms?$/, "kg");
    const rule = UNITS[unit(m[2]) + " " + unit(m[3])];
    if (rule) return `${m[1]} ${m[2]} is ${Number((m[1] * rule[0] + rule[1]).toFixed(2))} ${m[3]}. 📏`;
  }
  if ((m = text.match(/^(?:how many days (?:until|till|to)|days (?:until|till)|how long (?:until|till)) (.+)$/i))) {
    const target = /christmas/i.test(m[1]) ? iso(monthDay(11, 25)) : /new year/i.test(m[1]) ? iso(monthDay(0, 1)) : parseEvent(m[1]).date;
    if (target === iso(plus(0))) return "That's today, Sir. 🎉";
    if (target) return `${Math.round((new Date(target + "T12:00") - plus(0)) / 86400000)} days until ${niceDay(target)}. ⏳`;
  }
  if (/^(what('s| is|s)? (happening|going on|up|on)|what do i have( planned)?|am i (busy|free))\b/.test(q) || /^(my )?(plans|schedule) (for )?/.test(q)) {
    const date = parseEvent(q).date;
    if (date) return onDay(date) + " 📅";
  }
  if ((m = text.match(/^(?:pick|choose)(?: between)? (.+? or .+)$/i))) {
    const options = m[1].split(/,| or /i).map((s) => s.trim()).filter(Boolean);
    return `I'd go with ${options[Math.floor(Math.random() * options.length)]}. 🎯`;
  }
  if ((m = q.match(/random number (?:between|from) (\d+) (?:and|to) (\d+)/))) return `${Math.floor(Math.random() * (Math.abs(m[2] - m[1]) + 1)) + Math.min(+m[1], +m[2])} 🎲`;
  if (/^how are you/.test(q)) return "Running smoothly, Sir. How can I help? 🙂";
  if (/^(thanks|thank you)/.test(q)) return "Always a pleasure, Sir. 🙂";
  if (/^(who are you|what are you|what's your name)/.test(q)) return "I'm JARVIS, your phone assistant, Sir. 🤖";
  if (/^(good ?night|bye|goodbye|see you)/.test(q)) return "Goodbye, Sir. 👋";
  if (/^good (morning|afternoon|evening)/.test(q)) return "Good " + q.split(" ")[1] + ", Sir. 👋";
  return null;
}

function respond(message) {
  const raw = message.trim().replace(/\s+/g, " ");
  const text = raw.replace(/^(?:(?:hey |ok )?jarvis[, ]+)?(?:(?:can|could|would|will) you |please |i want you to )*/i, "").replace(/(?: please)?[?!.]*$/i, "");
  let m;
  if ((m = raw.match(/^(?:when|if) i say (.+?)(?:,| then| you (?:should )?(?:say|do|answer)) (.+)$/i))) return teach(m[1], m[2]);
  if ((m = raw.match(/^(?:that means|it means|that should be|the answer is|wrong[,.:]?(?: it's| the answer is)?)[:,]? (.+)$/i)) && lastAsked) return teach(lastAsked, m[1]);
  if (/^(what have you learned|show lessons)$/i.test(text)) return numbered(lessons(), (l) => `"${l.ask}" → ${l.means}`, "Nothing yet, Sir.") + " 🎓";
  if (/^(forget that|bad answer|that's wrong|thats wrong|wrong)$/i.test(text)) {
    const had = lessons().some((l) => l.ask === key(lastAsked));
    save("lessons", lessons().filter((l) => l.ask !== key(lastAsked)));
    return had ? "Forgotten, Sir. 🎓" : 'Tell me the right way: say "that means ..." or "the answer is ..." 🎓';
  }
  if (/^forget (everything you learned|all lessons)$/i.test(text)) { save("lessons", []); return "All lessons forgotten, Sir. 🎓"; }
  lastAsked = text;
  const lesson = lessons().find((l) => l.ask === key(text));
  if (lesson) {
    const run = understand(lesson.means);
    return run === null ? lesson.means + " 🎓" : run;
  }
  return understand(text) ?? `${UNKNOWN} Teach me: say "that means ..." with a command or an answer, or search the web below. 🤔`;
}

function understand(text) {
  const extra = chat_extras(text);
  if (extra) return extra;
  const command = rephrase(text) ?? text;
  const reply = answer(command);
  return reply.startsWith("I don't know that one") ? null : decorate(command, reply);
}

function teach(ask, means) {
  means = means.trim().replace(/^(?:say|answer|reply)(?: with)? /i, "");
  if (!key(ask)) return "What should I learn, Sir?";
  save("lessons", [...lessons().filter((l) => l.ask !== key(ask)), { ask: key(ask), means: means.trim() }].slice(-300));
  return `Learned. When you say "${ask.trim()}", I'll use: ${means.trim()} 🎓`;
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
// ---- optional AI that runs on the phone itself ----
// Nothing is downloaded until you agree. The library and model come from the web once; questions stay on the phone.
const AI_LIBRARY = "https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm";
let engine = null, aiBusy = false;
const aiOn = () => localStorage.getItem("jarvis.ai") !== null;

async function aiModel() {
  const gpu = navigator.gpu && await navigator.gpu.requestAdapter();
  if (!gpu) return null;
  return "SmolLM2-360M-Instruct-" + (gpu.features.has("shader-f16") ? "q4f16_1" : "q4f32_1") + "-MLC";
}

async function loadAI(bubble) {
  if (engine) return engine;
  const model = await aiModel();
  if (!model) throw new Error("unsupported");
  const { CreateMLCEngine } = await import(AI_LIBRARY);
  engine = await CreateMLCEngine(model, { initProgressCallback: (p) => { bubble.textContent = `Loading the AI… ${Math.round(p.progress * 100)}%`; } });
  return engine;
}

const bubbleNow = (text) => { show("jarvis", text, false); return chat.lastElementChild; };
function finish(bubble, text) {
  bubble.textContent = text;
  save("chat", [...load("chat"), { who: "jarvis", text }].slice(-100));
  chat.scrollTop = chat.scrollHeight;
}
const AI_FAILED = "The AI couldn't start on this phone. It needs a recent iPhone and iOS, free space and enough memory. Everything else still works. 🤔";

async function setupAI() {
  if (aiBusy) return show("jarvis", "The AI is still busy, Sir.");
  if (!(await aiModel().catch(() => null))) return show("jarvis", "This browser can't run the AI. It needs a recent iPhone and iOS. 🤔");
  if (!confirm("Download the AI model (a few hundred MB)? Use Wi-Fi. It may be slow or close the app on some phones.")) return show("jarvis", "Okay, no download.");
  aiBusy = true;
  const bubble = bubbleNow("Loading the AI… 0%");
  try {
    await loadAI(bubble);
    localStorage.setItem("jarvis.ai", "1");
    finish(bubble, "The AI is ready, Sir. Ask me anything. It's small, so check what it says. 🧠");
  } catch {
    finish(bubble, AI_FAILED);
  }
  aiBusy = false;
}

async function removeAI() {
  localStorage.removeItem("jarvis.ai");
  engine = null;
  try {
    const { deleteModelAllInfoInCache } = await import(AI_LIBRARY);
    const model = await aiModel();
    if (model) await deleteModelAllInfoInCache(model);
    show("jarvis", "The AI is off and its download is deleted. 🗑️");
  } catch {
    show("jarvis", "The AI is off. I couldn't delete its download; clearing Safari website data will.");
  }
}

// Two sentences to a chunk, so answers are easy to read on a small screen.
function shortParts(text) {
  return text.replace(/\*\*/g, "").split("\n").map((line) => {
    let count = 0;
    return line.replace(/([a-z)"'][.!?]) +(?=[A-Z])/g, (all, end) => (++count % 2 ? end + " " : end + "\n\n"));
  }).join("\n");
}

async function askAI(question) {
  if (aiBusy) return show("jarvis", "One moment, Sir. I'm still on the last one.");
  aiBusy = true;
  const bubble = bubbleNow("Thinking…");
  try {
    await loadAI(bubble);
    bubble.textContent = "Thinking…";
    const reply = await engine.chat.completions.create({
      temperature: 0.3, max_tokens: 200,
      messages: [{ role: "system", content: "You are JARVIS, a helpful assistant. Use simple words and short sentences. Put separate points on their own lines. Say when you are not sure." },
                 { role: "user", content: question }],
    });
    finish(bubble, shortParts(reply.choices[0].message.content.trim() || "I have no answer for that.") + " 🧠");
  } catch {
    finish(bubble, AI_FAILED);
    offerSearch(question);
  }
  aiBusy = false;
}

// "I don't get it" is about the last thing JARVIS said
const CONFUSED = /^(?:(?:wait|huh|um+|sorry),? )?(?:what\??|huh\??|i (?:don'?t|do not|didn'?t) (?:get|understand)(?: (?:it|that|this|(?:the|that|your) joke))?|(?:can you |please )?explain(?: (?:it|that|this|(?:the|that|your) joke))?|what(?: does that|'?s that supposed to)? mean|why is (?:it|that) funny)(?: please)?[.!?]*$/i;
function explain(message) {
  const last = load("chat").filter((entry) => entry.who === "jarvis").pop()?.text || "";
  const joke = JOKES.findIndex((j) => last.startsWith(j));
  if (joke >= 0) return show("jarvis", WHY[joke] + " 💡");
  if (aiOn() && last) return askAI(`Explain this in simpler words: "${last.slice(0, 600)}"`);
  return show("jarvis", "Which part, Sir? Ask me another way and I'll try again. 🤔");
}
function send(message) {
  if (!message.trim()) return;
  if (/^((hey )?jarvis,? )?((can|could|will) you )?(please )?(clear|reset|wipe)( ((the|this|my|our) )?((whole|entire) )?(chat|screen|conversation)( history)?)?( please| for me)?[.!?]*$/i.test(message.trim())) { save("chat", []); chat.replaceChildren(); show("jarvis", "Chat cleared, Sir."); return; }
  show("you", message.trim());
  const wanted = message.trim().toLowerCase().replace(/[.!?]+$/, "");
  if (/^((turn on|start|enter|go) )?(incognito|private( mode)?)( mode| on)?$/.test(wanted)) return setIncognito(true);
  if (/^(turn off|stop|exit|leave) (incognito|private)( mode)?$|^(incognito|private mode) off$/.test(wanted)) return setIncognito(false);
  if (/^(download|get|turn on|start|add)( the)? ai( model)?$/.test(wanted)) return setupAI();
  if (/^(turn off|delete|remove)( the)? ai( model)?$/.test(wanted)) return removeAI();
  if (/^(open |play |learn |start )?(the )?piano( lessons?)?$/.test(wanted)) return openPiano();
  if (/^(open |play |show )?(my )?(music|songs|playlist|library)$/.test(wanted)) return openMusic();
  if (/^(open |play |show )?(some |the )?(mini ?)?(games?|casino)$/.test(wanted)) return openGames();
  if (/^(open |show )?(my )?screen ?shots?$/.test(wanted)) return openShots();
  const small = wanted.match(/^(?:open |show )?(?:the |my )?(calculator|timer|stopwatch|draw(?:ing)?(?: pad)?)$/) || wanted.match(/^open (?:the |my )?(notes)$/);
  if (small) return openTool(small[1] === "stopwatch" ? "timer" : small[1].startsWith("draw") ? "draw" : small[1]);
  if (/^(stop|pause)( the)? (music|band|beat)$/.test(wanted)) { pauseAll(); stopMusic(); return show("jarvis", "Music stopped. 🔇"); }
  if (CONFUSED.test(message.trim().replace(/’/g, "'"))) return explain(message);
  const reply = respond(message);
  if (reply.startsWith(UNKNOWN) && aiOn()) return askAI(message.trim());
  show("jarvis", reply);
  if (reply.startsWith(UNKNOWN)) offerSearch(lastAsked);
}
// The question only leaves the phone if you tap this.
function offerSearch(question) {
  const link = document.createElement("a");
  link.className = "msg jarvis";
  link.textContent = "🔎 Search the web";
  link.href = "https://duckduckgo.com/?q=" + encodeURIComponent(question);
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  chat.append(link);
  chat.scrollTop = chat.scrollHeight;
}
function checkTimers() {
  const all = load("timers"), due = all.filter((t) => t.due <= Date.now());
  if (!due.length) return;
  save("timers", all.filter((t) => t.due > Date.now()));
  due.forEach((t) => show("jarvis", "⏰ " + t.text));
  ringAlarm(due.map((t) => t.text).join("\n"));
  if (navigator.vibrate) navigator.vibrate(300);
}

document.getElementById("form").addEventListener("submit", (e) => { e.preventDefault(); send(box.value); box.value = ""; });
for (const [label, command] of [["📅 Calendar", "what's on my calendar"], ["✅ Tasks", "show tasks"], ["📝 Notes", "show notes"], ["❓ Help", "help"], ["🧠 AI", "download ai"]]) {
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


// ---- home screen: greeting, clock and shortcuts until you say something ----
const home = document.getElementById("home");
function tick() {
  const now = new Date(), hour = now.getHours();
  document.getElementById("clock").textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  document.getElementById("today").textContent = now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
  document.getElementById("hello").textContent = `Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, Sir`;
}
for (const [icon, title, hint, command] of [
  ["📅", "My day", "What's on the calendar", "what's on my calendar"],
  ["✅", "Tasks", "Your to-do list", "show tasks"],
  ["🤖", "Stage", "Play with the robot band", ""],
  ["😄", "Joke", "Lighten the mood", "tell me a joke"],
]) {
  const card = document.createElement("button");
  card.type = "button";
  const big = document.createElement("b"), small = document.createElement("small");
  big.textContent = icon;
  small.textContent = hint;
  card.append(big, title, small);
  card.onclick = () => (command ? send(command) : openStage());
  home.querySelector(".cards").append(card);
}
function arrange() {
  const talking = incognito || !!chat.querySelector(".you");
  home.classList.toggle("hidden", talking);
  chat.classList.toggle("hidden", !talking);
  if (talking) chat.scrollTop = chat.scrollHeight;
}
new MutationObserver(arrange).observe(chat, { childList: true });
arrange();
tick();
setInterval(tick, 5000);

// ---- private mode: pull up at the bottom of the chat and hold, like Instagram ----
const banner = document.createElement("button"), hint = document.createElement("div");
banner.type = "button";
banner.id = "private";
banner.textContent = "🕶️ Private chat · nothing said here is saved · tap to leave";
banner.onclick = () => setIncognito(false);
hint.id = "hint";
document.querySelector("header").after(banner);
document.getElementById("chips").before(hint);

function setIncognito(on) {
  if (on === incognito) return;
  incognito = on;
  document.body.classList.toggle("incognito", on);
  chat.replaceChildren();
  if (on) show("jarvis", "Private mode on. These messages vanish when you leave it. Tasks, events and notes you add are still saved.");
  else {
    load("chat").forEach((entry) => show(entry.who === "you" ? "you" : "jarvis", String(entry.text), false));
    if (!chat.children.length) show("jarvis", "Private mode off, Sir.", false);
  }
  arrange();
}

function showRing() {
  hint.innerHTML = '<svg viewBox="0 0 48 48"><circle class="track" cx="24" cy="24" r="20"/><circle class="fill" cx="24" cy="24" r="20"/></svg><span></span>';
  hint.querySelector("span").textContent = incognito ? "Leaving private mode…" : "Going private…";
}
document.getElementById("spy").onclick = () => {
  stopPull();
  showRing();
  pullTimer = setTimeout(() => { stopPull(); setIncognito(!incognito); }, 700);
};
let pullFrom = null, pullTimer = null;
function stopPull() { clearTimeout(pullTimer); pullTimer = null; hint.textContent = ""; }
document.addEventListener("touchstart", (e) => {
  stopPull();
  const area = incognito || chat.querySelector(".you") ? chat : home;
  const outside = e.target.closest("#stage, #piano, #music, #games, #shots, #chips, form, header");
  const atBottom = area.scrollTop + area.clientHeight >= area.scrollHeight - 4;
  pullFrom = !outside && atBottom && e.touches.length === 1 ? toApp(e.touches[0].clientX, e.touches[0].clientY)[1] : null;
}, { passive: true });
document.addEventListener("touchmove", (e) => {
  if (pullFrom === null) return;
  const pull = pullFrom - toApp(e.touches[0].clientX, e.touches[0].clientY)[1];
  if (pull > 8) e.preventDefault();
  if (pull > 55 && !pullTimer) {
    showRing();
    pullTimer = setTimeout(() => { stopPull(); pullFrom = null; setIncognito(!incognito); }, 700);
  } else if (pull < 35) stopPull();
}, { passive: false });
document.addEventListener("touchend", stopPull);
document.addEventListener("touchcancel", stopPull);

// ---- the stage: our own little robot band. Drag an icon onto a robot. ----
// All art is drawn here and all sound is made on the phone; nothing is downloaded.
const SOUNDS = [
  { id: "drum", icon: "🥁", name: "Drum", colour: "#ff6b6b", beat: "10001010", notes: [1] },
  { id: "hat", icon: "✨", name: "Tick", colour: "#ffd166", beat: "01010111", notes: [1] },
  { id: "bass", icon: "🎸", name: "Bass", colour: "#7c5cff", beat: "10101010", notes: [110, 110, 110, 131, 147, 147, 131, 131] },
  { id: "lead", icon: "🎹", name: "Keys", colour: "#35e0ff", beat: "10110101", notes: [440, 494, 523, 659, 587, 523, 494, 587] },
  { id: "beep", icon: "📡", name: "Beeps", colour: "#4cd97b", beat: "00100101", notes: [880, 880, 880, 988, 988, 988, 784, 784] },
];
const JOBS = [
  { id: "tasks", icon: "✅", name: "Tasks", command: "show tasks" },
  { id: "cal", icon: "📅", name: "Calendar", command: "what's on my calendar" },
  { id: "joke", icon: "😄", name: "Joke", command: "tell me a joke" },
];
const CHOICES = {
  speed: { label: "Speed", options: { Slow: 0.4, Normal: 0.3, Fast: 0.21 } },
  pitch: { label: "Pitch", options: { Low: 0.5, Normal: 1, High: 2 } },
  volume: { label: "Volume", options: { Quiet: 0.35, Normal: 0.7, Loud: 1 } },
  robot: { label: "Robot colour", options: { Rainbow: "", Blue: "#35e0ff", Pink: "#ff6fb5", Gold: "#ffc857", Green: "#4cd97b" } },
  sky: { label: "Background", options: { Night: "#141036,#06212e", Sunset: "#4a1942,#7a3a1d", Forest: "#0b3326,#10201a", Space: "#000000,#14102b" } },
};
const standard = () => ({ speed: "Normal", pitch: "Normal", volume: "Normal", robot: "Rainbow", sky: "Night", beats: Object.fromEntries(SOUNDS.map((s) => [s.id, s.beat])) });
let mix = standard();
try {
  const saved = JSON.parse(localStorage.getItem("jarvis.stage")) || {};
  for (const key in CHOICES) if (Object.hasOwn(CHOICES[key].options, saved[key])) mix[key] = saved[key];
  for (const s of SOUNDS) if (/^[01]{8}$/.test(saved.beats?.[s.id])) mix.beats[s.id] = saved.beats[s.id];
} catch { /* damaged settings: use the standard ones */ }
const setting = (key) => CHOICES[key].options[mix[key]];
const colourOf = (sound) => setting("robot") || sound.colour;
const band = Array(4).fill(null);

// The band is turned into one short loop and played like a song.
const RATE = 22050;
const speaker = new Audio();
speaker.loop = true;
speaker.addEventListener("playing", () => audioRole("playback"));
let loopUrl = null, version = 0, unlocked = false;

function note(audio, out, noise, sound, step, at) {
  if (mix.beats[sound.id][step] !== "1") return;
  const gain = audio.createGain();
  gain.connect(out);
  const fade = (from, seconds) => { gain.gain.setValueAtTime(from, at); gain.gain.exponentialRampToValueAtTime(0.001, at + seconds); };
  if (sound.id === "hat") {
    const source = audio.createBufferSource(), filter = audio.createBiquadFilter();
    source.buffer = noise;
    filter.type = "highpass";
    filter.frequency.value = 6000;
    source.connect(filter).connect(gain);
    fade(0.15, 0.06);
    source.start(at);
    source.stop(at + 0.07);
    return;
  }
  const tone = audio.createOscillator();
  tone.type = { drum: "sine", bass: "triangle", lead: "square", beep: "sine" }[sound.id];
  tone.frequency.setValueAtTime(sound.id === "drum" ? 160 : sound.notes[step] * setting("pitch"), at);
  if (sound.id === "drum") tone.frequency.exponentialRampToValueAtTime(40, at + 0.14);
  tone.connect(gain);
  fade({ drum: 0.6, bass: 0.3, lead: 0.07, beep: 0.12 }[sound.id], sound.id === "bass" ? 0.28 : 0.16);
  tone.start(at);
  tone.stop(at + 0.32);
}

function wav(samples) {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, "data"); view.setUint32(40, samples.length * 2, true);
  const volume = setting("volume");
  samples.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v * volume)) * 32767, true));
  return new Blob([view], { type: "audio/wav" });
}

async function makeLoop() {
  const step = setting("speed"), length = Math.round(step * 8 * RATE);
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const audio = new Offline(1, length * 2, RATE);
  const noise = audio.createBuffer(1, RATE / 10, RATE);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  // two rounds, keeping the second, so the end of one round flows into the start of the next
  for (let i = 0; i < 16; i++) band.forEach((sound) => sound && note(audio, audio.destination, noise, sound, i % 8, i * step));
  const rendered = await audio.startRendering();
  // Phones pause for a moment each time a track restarts, so the beat is repeated into a track about 2 minutes long.
  const one = rendered.getChannelData(0).subarray(length), times = Math.ceil(120 / (step * 8));
  const long = new Float32Array(length * times);
  for (let i = 0; i < times; i++) long.set(one, i * length);
  return wav(long);
}

async function refreshMusic() {
  const mine = ++version;
  if (!band.some(Boolean)) return speaker.pause();
  if (!unlocked) {          // iPhones only allow sound that starts during a tap
    unlocked = true;
    speaker.src = URL.createObjectURL(wav(new Float32Array(RATE / 10)));
    speaker.play().catch(() => {});
  }
  const loop = await makeLoop();
  if (mine !== version) return;
  if (loopUrl) URL.revokeObjectURL(loopUrl);
  speaker.src = loopUrl = URL.createObjectURL(loop);
  try {
    await speaker.play();
    if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title: "JARVIS Stage", artist: "Your robot band" });
  } catch {
    if (mine === version) bubble.textContent = "Tap a sound again to start the music.";
  }
}

const robotArt = `<svg viewBox="0 0 80 112" aria-hidden="true">
<line x1="40" y1="4" x2="40" y2="18" stroke="#9fb9c6" stroke-width="3"/><circle class="tip" cx="40" cy="6" r="5"/>
<rect x="12" y="18" width="56" height="42" rx="16" fill="#dce9f0"/><rect x="19" y="27" width="42" height="24" rx="10" fill="#0a1d29"/>
<circle class="eye" cx="31" cy="39" r="4.5"/><circle class="eye" cx="49" cy="39" r="4.5"/>
<rect class="body" x="18" y="64" width="44" height="40" rx="12"/><circle cx="40" cy="83" r="9" fill="#0a1d29"/><circle class="tip" cx="40" cy="83" r="4"/></svg>`;

const stageStyle = document.createElement("style");
stageStyle.textContent = `#stage{position:fixed;inset:0;z-index:5;display:none;flex-direction:column;padding:calc(env(safe-area-inset-top) + 10px) 10px calc(env(safe-area-inset-bottom) + 10px)}
#stage.open{display:flex}#stage header{border:0;padding:0;justify-content:space-between;gap:6px}#stage header b{margin-right:auto}
#bubble{min-height:74px;max-height:120px;overflow:auto;margin:10px 4px;padding:9px 12px;border-radius:14px;background:#0a1d29cc;white-space:pre-wrap}
#robots{flex:1;display:flex;align-items:flex-end;justify-content:center;gap:4px}
.robot{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;max-width:110px;background:none;padding:6px 2px;border:2px dashed transparent;border-radius:16px;color:#e6f7ff;font-size:13px}
.robot svg{width:100%;transform-origin:50% 100%}.robot .body{fill:#46616f}.robot .tip,.robot .eye{fill:#6d8794}
.robot.on .body,.robot.on .tip,.robot.on .eye{fill:var(--c)}.robot.on svg{animation:bop .6s ease-in-out infinite}
.robot.over{border-color:#35e0ff}
@keyframes bop{50%{transform:scaleY(.93) rotate(2deg)}}
@media (prefers-reduced-motion:reduce){.robot.on svg{animation:none}}
.tray{display:flex;justify-content:center;gap:8px;margin-top:10px}
.icon{touch-action:none;user-select:none;-webkit-user-select:none;width:62px;padding:8px 0;border-radius:16px;font-size:12px;line-height:1.3}
.icon b{display:block;font-size:24px}.icon.picked,#stage .chosen{outline:2px solid #35e0ff}
#custom{display:none;flex:1;overflow:auto;padding:2px}#stage.editing #custom{display:block}
#stage.editing #bubble,#stage.editing #robots,#stage.editing .tray{display:none}
.row{margin:12px 2px}.row>span,.grid>span{display:block;margin-bottom:6px;font-size:14px}
.row div{display:flex;flex-wrap:wrap;gap:6px}
.grid{margin:12px 2px}.line{display:flex;gap:3px;margin-bottom:3px}.line b{width:30px;font-size:20px;line-height:38px}
.line button{flex:1;min-width:0;height:38px;padding:0;border-radius:7px;background:#0a1d29}.line button.lit{background:var(--c)}
.line button:nth-of-type(5){margin-left:5px}
#ghost{position:fixed;z-index:9;pointer-events:none;font-size:38px;transform:translate(-50%,-70%)}`;
document.head.append(stageStyle);

const stage = document.createElement("div");
stage.id = "stage";
stage.innerHTML = '<header><b>STAGE</b><button type="button" id="edit">⚙️</button><button type="button" id="hush">⏹ Stop</button><button type="button" id="leave">✕ Chat</button></header><div id="bubble"></div><div id="custom"></div><div id="robots"></div><div class="tray" id="sounds"></div><div class="tray" id="jobs"></div>';
document.body.append(stage);
const bubble = stage.querySelector("#bubble");
let picked = null;

const robots = band.map((_, i) => {
  const robot = document.createElement("button");
  robot.type = "button";
  robot.className = "robot";
  robot.innerHTML = robotArt + "<span>empty</span>";
  robot.onclick = () => give(picked, i);
  stage.querySelector("#robots").append(robot);
  return robot;
});

function dress(sound, i) {
  band[i] = sound;
  robots[i].classList.toggle("on", !!sound);
  robots[i].style.setProperty("--c", sound ? colourOf(sound) : "");
  robots[i].querySelector("span").textContent = sound ? sound.name : "empty";
}
function give(item, i) {
  if (item && item.command) {
    bubble.textContent = respond(item.command);
  } else {
    dress(item, i);
    refreshMusic();
  }
  pick(null);
}
function pick(item, button) {
  picked = item;
  stage.querySelectorAll(".icon").forEach((b) => b.classList.toggle("picked", b === button));
}
function stopMusic() {
  band.forEach((_, i) => dress(null, i));
  refreshMusic();
}

for (const [tray, items] of [["#sounds", SOUNDS], ["#jobs", JOBS]]) {
  for (const item of items) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "icon";
    button.innerHTML = `<b>${item.icon}</b>${item.name}`;
    let ghost = null, from = null;
    const under = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest(".robot");
    const end = () => { ghost?.remove(); ghost = from = null; robots.forEach((r) => r.classList.remove("over")); };
    button.onpointerdown = (e) => { from = [e.clientX, e.clientY]; button.setPointerCapture(e.pointerId); };
    button.onpointermove = (e) => {
      if (!from || (!ghost && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 8)) return;
      if (!ghost) { ghost = document.createElement("div"); ghost.id = "ghost"; ghost.textContent = item.icon; document.body.append(ghost); }
      ghost.style.left = toApp(e.clientX, e.clientY)[0] + "px";
      ghost.style.top = toApp(e.clientX, e.clientY)[1] + "px";
      robots.forEach((r) => r.classList.toggle("over", r === under(e)));
    };
    button.onpointerup = (e) => {
      if (!from) return;
      const dragged = !!ghost, target = dragged ? under(e) : null;
      end();
      if (target) give(item, robots.indexOf(target));
      else if (!dragged) { pick(item, button); bubble.textContent = `Now tap a robot to give it ${item.name}.`; }
    };
    button.onpointercancel = end;
    stage.querySelector(tray).append(button);
  }
}

// ---- customise: a beat grid to tap, plus speed, pitch, volume and colours ----
const custom = stage.querySelector("#custom");
const paint = () => { stage.style.background = `linear-gradient(${setting("sky")} 70%,#030a10)`; };
function changed() {
  localStorage.setItem("jarvis.stage", JSON.stringify(mix));
  paint();
  band.forEach(dress);
  drawCustom();
  refreshMusic();
}
function control(text, on, lit, name = text) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.className = lit;
  button.setAttribute("aria-label", name);
  button.onclick = on;
  return button;
}
function element(tag, className, ...children) {
  const made = document.createElement(tag);
  made.className = className;
  made.append(...children);
  return made;
}
function drawCustom() {
  const scroll = custom.scrollTop;
  const lines = SOUNDS.map((sound) => {
    const beat = mix.beats[sound.id];
    const squares = [...beat].map((on, i) => control("", () => {
      mix.beats[sound.id] = beat.slice(0, i) + (on === "1" ? "0" : "1") + beat.slice(i + 1);
      changed();
    }, on === "1" ? "lit" : "", `${sound.name} step ${i + 1}`));
    const line = element("div", "line", element("b", "", sound.icon), ...squares);
    line.style.setProperty("--c", colourOf(sound));
    return line;
  });
  const grid = element("section", "grid", element("span", "", "Tap squares to make your beat. A sound plays when a robot has it."), ...lines);
  const rows = Object.entries(CHOICES).map(([key, choice]) => element("section", "row", element("span", "", choice.label),
    element("div", "", ...Object.keys(choice.options).map((name) => control(name, () => { mix[key] = name; changed(); }, mix[key] === name ? "chosen" : "")))));
  custom.replaceChildren(grid, ...rows, control("Reset to normal", () => { mix = standard(); changed(); }, ""));
  custom.scrollTop = scroll;
}

function openStage() {
  stage.classList.add("open");
  stage.classList.remove("editing");
  bubble.textContent = "Drag an icon onto a robot. Tap a robot to quiet it. Music keeps playing when you go back to chat.";
}
stage.querySelector("#edit").onclick = () => { drawCustom(); stage.classList.toggle("editing"); };
stage.querySelector("#hush").onclick = stopMusic;
stage.querySelector("#leave").onclick = () => stage.classList.remove("open");
paint();

const stageChip = document.createElement("button");
stageChip.type = "button";
stageChip.textContent = "🤖 Stage";
stageChip.onclick = openStage;
document.getElementById("chips").prepend(stageChip);
