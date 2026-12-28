// ---- app icons in JARVIS's own style: glowing line drawings inside arc-reactor rings ----
(() => {
  const look = document.createElement("style");
  look.textContent = `.cards button b.hud,#appScreen button b.hud{position:relative;border-radius:50%;color:#8ff0ff;background:radial-gradient(circle,#0f4257 0%,#06202e 58%,#020b12 100%);border:1.5px solid #35e0ff;box-shadow:0 0 12px #35e0ff66,inset 0 0 14px #35e0ff55;transition:transform .12s}
b.hud::before{content:"";position:absolute;inset:-6px;border-radius:50%;border:1.5px dashed #35e0ff80;animation:hudSpin 24s linear infinite}
b.hud svg{width:52%;height:52%;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 3px #35e0ff)}
.cards button{font-size:10px;letter-spacing:.6px;text-transform:uppercase;color:#bfefff}
#appScreen button{text-transform:uppercase;letter-spacing:1.5px;font-size:12px;color:#bfefff}
@keyframes hudSpin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){b.hud::before{animation:none}}`;
  document.head.append(look);
  const icons = {
    "my day": '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4M8 14h3M13 14h3M8 17h3"/>',
    "tasks": '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12l3 3 5-6"/>',
    "stage": '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 8V4M9 16h6M2 12v3M22 12v3"/><circle cx="9.5" cy="12.5" r="1"/><circle cx="14.5" cy="12.5" r="1"/>',
    "joke": '<circle cx="12" cy="12" r="9"/><path d="M7.5 14c2.5 4 6.500 4 9 0zM8.500 9.500h.01M15.500 9.500h.01"/>',
    "piano": '<rect x="3" y="5" width="18" height="14" rx="1.500"/><path d="M9 5v14M15 5v14M7.500 5v8h3V5M13.500 5v8h3V5"/>',
    "music": '<path d="M9 17V5l11-2v12"/><circle cx="6.500" cy="17" r="2.500"/><circle cx="17.500" cy="15" r="2.500"/>',
    "games": '<path d="M7 8h10a5 5 0 0 1 5 5c0 6-4 6-6 2H8c-2 4-6 4-6-2a5 5 0 0 1 5-5zM7 10.500v4M5 12.500h4M16 11h.01M18 13h.01"/>',
    "screenshots": '<path d="M3 8V4h4M17 4h4v4M21 16v4h-4M7 20H3v-4"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>',
    "calculator": '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>',
    "timer": '<circle cx="12" cy="13" r="8"/><path d="M12 13V9M9 2h6M19 6l1.5 1.5"/>',
    "notes": '<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7"/>',
    "draw": '<path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4"/>',
    "3d preview": '<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9"/>',
    "phone access": '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  };
  icons["robot band"] = icons.stage;
  for (const button of document.querySelectorAll(".cards button, #appScreen button")) {
    const tile = button.querySelector("b"), name = tile?.nextSibling?.textContent.trim().toLowerCase();
    if (!icons[name]) continue;
    tile.className = "hud";
    tile.removeAttribute("style");
    tile.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
  }
})();
