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
• when I say gym, add task go to the gym
• that means show tasks  (after I get one wrong)
• convert 10 miles to km  /  days until christmas
• download ai  /  delete ai  (answers open questions)
• time  /  date  /  flip a coin  /  roll a die  /  joke
• clear chat
Timers only alert while this app is open. Without the AI, I offer a web search for open questions.`;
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

function send(message) {
  if (!message.trim()) return;
  if (/^(clear|clear chat|clear the chat)$/i.test(message.trim())) { save("chat", []); chat.replaceChildren(); show("jarvis", "Chat cleared, Sir."); return; }
  show("you", message.trim());
  const wanted = message.trim().toLowerCase().replace(/[.!?]+$/, "");
  if (/^(download|get|turn on|start|add)( the)? ai( model)?$/.test(wanted)) return setupAI();
  if (/^(turn off|delete|remove)( the)? ai( model)?$/.test(wanted)) return removeAI();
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
  if (navigator.vibrate) navigator.vibrate(300);
}

document.getElementById("form").addEventListener("submit", (e) => { e.preventDefault(); send(box.value); box.value = ""; });
for (const [label, command] of [["Calendar", "what's on my calendar"], ["Tasks", "show tasks"], ["Notes", "show notes"], ["Help", "help"], ["🧠 AI", "download ai"]]) {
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
