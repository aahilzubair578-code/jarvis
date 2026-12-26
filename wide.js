// ---- piano and robot band sideways, and hold for double speed ----
// The chat stays upright. On an upright phone we turn the piano and band ourselves, so rotation lock doesn't matter.
// While you type it goes upright again, because the iPhone keyboard can't be turned.
const phoneLike = matchMedia("(pointer: coarse)"), upright = matchMedia("(orientation: portrait)");
let typing = false;
const isTurned = () => document.body.classList.contains("turned");
// where a point on the glass is inside the (possibly turned) app
const toApp = (x, y) => (isTurned() ? [y, innerWidth - x] : [x, y]);

const wideStyle = document.createElement("style");
wideStyle.textContent = `
body.turned{inset:auto;top:0;left:0;width:100vh;height:100vw;transform-origin:top left;transform:translateX(100vw) rotate(90deg);
--left:env(safe-area-inset-top);--right:env(safe-area-inset-bottom)}
@supports (height:100dvh){@media (display-mode:browser){body.turned{width:100dvh;height:100dvw;transform:translateX(100dvw) rotate(90deg)}}}
body.short{--low:6px}
body.short:not(.turned){--left:env(safe-area-inset-left);--right:env(safe-area-inset-right)}
body.short>header{padding:6px calc(var(--right) + 14px) 6px calc(var(--left) + 14px)}body.short>header img{width:30px;height:30px}
body.short #home{padding:8px calc(var(--right) + 14px) 4px calc(var(--left) + 14px)}body.short .reactor{width:56px;height:56px;margin-bottom:6px}
body.short #home h1{font-size:19px}body.short .cards{grid-template-columns:repeat(5,1fr);max-width:none;margin-top:10px}
body.short .cards button{padding:8px}body.short .cards small{display:none}
body.short #chat{padding:8px calc(var(--right) + 14px) 8px calc(var(--left) + 14px)}body.short .msg{max-width:70%}
body.short #chips{padding:2px calc(var(--right) + 14px) 4px calc(var(--left) + 14px)}
body.short form{padding:4px calc(var(--right) + 14px) var(--low) calc(var(--left) + 14px)}body.short form button{width:38px;height:38px}body.short input{padding:7px 14px}
body.turned #chips,body.turned #chat,body.turned #home,body.turned #custom{touch-action:auto}
body.short #piano{padding:8px calc(var(--right) + 8px) 8px calc(var(--left) + 8px)}
body.short #alarm{gap:8px}body.short #alarm b{font-size:54px}
body.short #stage{padding:6px calc(var(--right) + 10px) 6px calc(var(--left) + 10px)}
body.short #stage #bubble{min-height:30px;max-height:44px;margin:4px;padding:5px 10px;font-size:13px}
body.short .robot{max-width:74px;font-size:11px;padding:2px}body.short .tray{margin-top:4px}
body.short .icon{padding:3px 0;font-size:11px}body.short .icon b{font-size:18px}
#fast{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:40;display:none;background:#000c;color:#fff;border-radius:16px;padding:5px 16px;font-weight:700;pointer-events:none}
#fall,#robots{touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}`;
document.head.append(wideStyle);

function layout() {
  const playing = !!document.querySelector("#piano.open, #stage.open");
  const turned = playing && phoneLike.matches && upright.matches && !typing;
  document.body.classList.toggle("turned", turned);
  document.body.classList.toggle("short", turned || (phoneLike.matches && !upright.matches));
}
upright.addEventListener("change", layout);
phoneLike.addEventListener("change", layout);
document.addEventListener("focusin", (e) => { if (e.target.matches("input:not([type=checkbox])")) { typing = true; layout(); } });
document.addEventListener("focusout", () => { typing = false; setTimeout(layout, 100); });
// the piano and band are made by later scripts, so watch the page for them opening and closing
let wasPlaying = false;
new MutationObserver(() => {
  const playing = !!document.querySelector("#piano.open, #stage.open");
  if (playing === wasPlaying) return;
  wasPlaying = playing;
  layout();
  // phones that let a web app lock the screen (some Android ones) get the real thing
  if (playing) screen.orientation?.lock?.("landscape").catch(() => {});
  else screen.orientation?.unlock?.();
}).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
layout();

// ---- hold to play at 2x, like Instagram and YouTube ----
let boost = 1, holdTimer = null;
const badge = document.createElement("div");
badge.id = "fast";
badge.textContent = "2× ⏩";
document.body.append(badge);
function setBoost(on) {
  boost = on ? 2 : 1;
  badge.style.display = on ? "block" : "none";
  if (typeof speaker !== "undefined") { speaker.preservesPitch = true; speaker.playbackRate = boost; }
}
function release() {
  clearTimeout(holdTimer);
  if (boost !== 1) setBoost(false);
}
document.addEventListener("pointerdown", (e) => {
  // the falling notes, or the empty space around the robot band
  if (!(e.target.id === "fall" || e.target.id === "robots")) return;
  holdTimer = setTimeout(() => setBoost(true), 300);
});
for (const kind of ["pointerup", "pointercancel"]) document.addEventListener(kind, release);
document.addEventListener("visibilitychange", release);
document.addEventListener("contextmenu", (e) => { if (e.target.id === "fall" || e.target.id === "robots") e.preventDefault(); });
