// ---- timer alarm: beeps and fills the screen until you stop it ----
const alarmSound = new Audio();
let alarmPrimed = false, alarmStopAt = null;

function beeps(seconds, volume) {
  const rate = 22050, total = rate * seconds, view = new DataView(new ArrayBuffer(44 + total * 2));
  const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + total * 2, true); text(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, "data"); view.setUint32(40, total * 2, true);
  for (let i = 0; i < total; i++) {
    const t = i / rate, on = t % 1 < 0.6 && (t % 1) % 0.2 < 0.12;   // three quick beeps a second
    view.setInt16(44 + i * 2, on ? Math.sin(2 * Math.PI * 988 * t) * volume * 32767 : 0, true);
  }
  return URL.createObjectURL(new Blob([view], { type: "audio/wav" }));
}

// Mix with whatever the phone is already playing. JARVIS only takes over when it has something of its own to play.
const audioRole = (kind) => { try { if (navigator.audioSession) navigator.audioSession.type = kind; } catch {} };
audioRole("ambient");

// iPhones only let a page make sound later if it has made one during a tap.
function primeAlarm() {
  if (alarmPrimed || alarmStopAt) return;
  alarmSound.src = beeps(1, 0);
  alarmSound.play().then(() => { alarmPrimed = true; }).catch(() => {});
}
document.addEventListener("touchend", primeAlarm);
document.addEventListener("click", primeAlarm);

const alarmScreen = document.createElement("div");
alarmScreen.id = "alarm";
alarmScreen.setAttribute("role", "alertdialog");
alarmScreen.innerHTML = '<b>⏰</b><p></p><button type="button">Stop</button>';
const alarmStyle = document.createElement("style");
alarmStyle.textContent = `#alarm{position:fixed;inset:0;z-index:20;display:none;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#02070cf2;text-align:center;padding:24px}
#alarm.on{display:flex}#alarm b{font-size:76px;animation:ring .5s ease-in-out infinite}#alarm p{font-size:22px;white-space:pre-wrap}
#alarm button{font-size:22px;padding:16px 56px;border-radius:32px;background:#35e0ff;color:#02202b;font-weight:700}
@keyframes ring{25%{transform:rotate(14deg)}75%{transform:rotate(-14deg)}}
@media (prefers-reduced-motion:reduce){#alarm b{animation:none}}`;
document.head.append(alarmStyle);
document.body.append(alarmScreen);

function stopAlarm() {
  clearTimeout(alarmStopAt);
  alarmStopAt = null;
  alarmSound.pause();
  alarmSound.loop = false;
  if (alarmScreen.classList.contains("on")) audioRole("ambient");     // let their music carry on
  alarmScreen.classList.remove("on");
  if (navigator.vibrate) navigator.vibrate(0);
}
function ringAlarm(message) {
  clearTimeout(alarmStopAt);
  alarmScreen.querySelector("p").textContent = message;
  alarmScreen.classList.add("on");
  alarmSound.src = beeps(1, 0.9);
  alarmSound.loop = true;
  audioRole("playback");                 // an alarm should be heard, even on silent
  alarmSound.play().catch(() => {});
  if (navigator.vibrate) navigator.vibrate([400, 200, 400, 200, 400]);
  alarmStopAt = setTimeout(stopAlarm, 60000);
}
alarmScreen.querySelector("button").onclick = (e) => { e.stopPropagation(); stopAlarm(); };
