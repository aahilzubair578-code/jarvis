// ---- effects: vibration, sparks, confetti and a flashing alarm ----
let effectsOn = localStorage.getItem("jarvis.effects") !== "off";
const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Android vibrates directly. iPhones have no vibrate command, but flipping a hidden switch gives a small tick.
const tickLabel = document.createElement("label"), tickSwitch = document.createElement("input");
tickSwitch.type = "checkbox";
tickSwitch.setAttribute("switch", "");
tickLabel.style.display = "none";
tickLabel.setAttribute("aria-hidden", "true");
tickLabel.append(tickSwitch);
document.head.append(tickLabel);
function buzz(pattern) {
  if (!effectsOn) return;
  if (navigator.vibrate) navigator.vibrate(pattern);
  else tickLabel.click();
}

const fxStyle = document.createElement("style");
fxStyle.textContent = `.spark{position:fixed;z-index:30;width:8px;height:8px;margin:-4px;border-radius:50%;pointer-events:none}
.shake{animation:shake .32s}
@keyframes shake{20%,60%{transform:translateX(-9px)}40%,80%{transform:translateX(9px)}}
body.fx #alarm.on{animation:flash 1s steps(2,start) infinite}
@keyframes flash{50%{background:#0a5f86f5}}
body.fx #alarm.on b::after{content:"";position:absolute;left:50%;top:50%;width:90px;height:90px;margin:-45px;border-radius:50%;border:3px solid #35e0ff;animation:wave 1s ease-out infinite}
#alarm b{position:relative}
@keyframes wave{to{transform:scale(3.2);opacity:0}}
@media (prefers-reduced-motion:reduce){.shake,body.fx #alarm.on,body.fx #alarm.on b::after{animation:none}}`;
document.head.append(fxStyle);
document.body.classList.toggle("fx", effectsOn);

function burst(x, y, count, reach) {
  if (!effectsOn || calm) return;
  const colours = ["#35e0ff", "#4cd97b", "#ffd166", "#ff6fb5", "#b9a6ff"];
  for (let i = 0; i < count; i++) {
    const spark = document.createElement("i");
    spark.className = "spark";
    const [ax, ay] = toApp(x, y);
    spark.style.cssText = `left:${ax}px;top:${ay}px;background:${colours[i % colours.length]}`;
    document.body.append(spark);
    const angle = Math.random() * Math.PI * 2, far = reach * (0.4 + Math.random() * 0.6);
    spark.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 },
      { transform: `translate(${Math.cos(angle) * far}px,${Math.sin(angle) * far + reach * 0.5}px) scale(.3)`, opacity: 0 }],
      { duration: 500 + Math.random() * 500, easing: "cubic-bezier(.2,.7,.4,1)" }).onfinish = () => spark.remove();
  }
}

// every button gives a tick
document.addEventListener("click", (e) => { if (e.target.closest("button")) buzz(8); }, true);

// the piano: sparks for a right note, a shake for a wrong one, confetti at the end
const plainPlayed = played;
played = function (midi) {
  if (mode !== "learn") { buzz(8); return plainPlayed(midi); }
  const right = lesson[step].midi === midi, last = right && step === lesson.length - 1;
  plainPlayed(midi);
  const box = keyOf.get(midi)?.getBoundingClientRect();
  if (right) {
    buzz(12);
    if (box) burst(box.left + box.width / 2, box.top, 10, 70);
  } else {
    buzz([40, 50, 40]);
    if (effectsOn && !calm) { say.classList.remove("shake"); void say.offsetWidth; say.classList.add("shake"); }
  }
  if (last) {
    buzz([60, 60, 60, 60, 200]);
    for (let i = 0; i < 5; i++) setTimeout(() => burst(innerWidth * (0.15 + Math.random() * 0.7), innerHeight * (0.2 + Math.random() * 0.3), 26, 150), i * 220);
  }
};

// the alarm keeps buzzing until it is stopped
setInterval(() => { if (document.getElementById("alarm").classList.contains("on")) buzz([400, 200, 400]); }, 1000);

const plainSend = send;
send = function (message) {
  const m = message.trim().toLowerCase().match(/^(?:turn )?effects? (on|off)$|^(?:turn )?(on|off) effects?$/);
  if (!m) return plainSend(message);
  effectsOn = (m[1] || m[2]) === "on";
  localStorage.setItem("jarvis.effects", effectsOn ? "on" : "off");
  document.body.classList.toggle("fx", effectsOn);
  show("you", message.trim());
  show("jarvis", effectsOn ? "Effects are on, Sir." : "Effects are off, Sir.");
};
