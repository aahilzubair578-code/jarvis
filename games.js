// ---- mini games. The casino ones use pretend coins: there is no way to put money in or take it out ----
const gameStyle = document.createElement("style");
gameStyle.textContent = `#games{position:fixed;inset:0;z-index:5;display:none;flex-direction:column;gap:10px;align-items:center;overflow:auto;background:linear-gradient(#0b1f33,#030a10);color:#dff6ff;text-align:center;
padding:calc(env(safe-area-inset-top) + 12px) 12px calc(env(safe-area-inset-bottom) + 12px)}
#games.open{display:flex}#games .row{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;align-items:center}#games .top{align-self:stretch;flex-wrap:nowrap}#games .top b{margin-right:auto;color:#35e0ff;letter-spacing:3px}
#games button{background:#0d2b3d;color:#35e0ff;border:0;border-radius:14px;padding:10px 15px;font-size:16px}#games button:disabled{opacity:.4}
#games .menu{display:grid;grid-template-columns:1fr 1fr;gap:10px;width:min(100%,420px)}#games .menu button{padding:18px 6px}#games h3{margin:8px 0 0;width:100%;grid-column:1/-1;font-size:14px;color:#8fb4c4}
#games canvas{width:min(92vw,52vh,420px);aspect-ratio:1;background:#061521;border-radius:12px;touch-action:none}
#games .grid{display:grid;gap:6px;width:min(92vw,52vh,380px)}#games .grid button{aspect-ratio:1;font-size:30px;padding:0}
#games .big{font-size:56px;min-height:70px;letter-spacing:8px}#games .cards-in{font-size:30px;min-height:44px}#games p{margin:0;min-height:22px}`;
document.head.append(gameStyle);

const games = document.createElement("div");
games.id = "games";
document.body.append(games);
let leaving = () => {};   // stops whatever the current game has running
let coins = Number(localStorage.getItem("jarvis.coins") ?? 500);
const keepCoins = (n) => { coins = n; localStorage.setItem("jarvis.coins", String(coins)); const tag = games.querySelector("[data-coins]"); if (tag) tag.textContent = `🪙 ${coins}`; };
const anyOf = (list) => list[Math.floor(Math.random() * list.length)];

function make(tag, props = {}, kids = []) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}
const button = (text, run, more = {}) => make("button", { type: "button", textContent: text, onclick: run, ...more });
const row = (...kids) => make("div", { className: "row" }, kids);
function screen(title, ...kids) {
  leaving();
  leaving = () => {};
  const head = make("div", { className: "row top" }, [make("b", { textContent: title }), make("span", { textContent: `🪙 ${coins}` })]);
  head.lastChild.dataset.coins = "";
  if (title !== "GAMES") head.append(button("☰ Games", menu));
  head.append(button("✕ Chat", () => { menu(); games.classList.remove("open"); }, { className: "leave" }));
  games.replaceChildren(head, ...kids);
}
function menu() {
  screen("GAMES", make("div", { className: "menu" }, [
    make("h3", { textContent: "2 PLAYERS · one screen, sit facing each other" }), button("🏒 Air hockey", hockey), button("🪢 Tug of war", tugOfWar), button("⚡ Quick draw", quickDraw), button("⭕ Noughts duel", noughts),
    make("h3", { textContent: "MINI GAMES" }), button("🐍 Snake", snake), button("🧠 Memory", memory), button("❌ Tic-tac-toe", ticTacToe), button("⚡ Reaction", reaction),
    make("h3", { textContent: "CASINO · pretend coins, no real money" }), button("🎰 Slots", slots), button("🃏 Blackjack", blackjack), button("🔴 Red or black", roulette), button("🪙 Free coins", () => { keepCoins(coins + 100); }),
  ]));
}

function snake() {
  const board = make("canvas", { width: 340, height: 340 }), info = make("p");
  let body, way, turn, food, timer = 0;
  const pen = board.getContext("2d");
  const free = () => { let at; do at = [Math.floor(Math.random() * 17), Math.floor(Math.random() * 17)]; while (body.some((p) => p[0] === at[0] && p[1] === at[1])); return at; };
  const paint = () => {
    pen.clearRect(0, 0, 340, 340);
    pen.fillStyle = "#ff5b6e";
    pen.fillRect(food[0] * 20 + 3, food[1] * 20 + 3, 14, 14);
    pen.fillStyle = "#35e0ff";
    for (const p of body) pen.fillRect(p[0] * 20 + 1, p[1] * 20 + 1, 18, 18);
  };
  const steer = (x, y) => { if (x !== -way[0] || y !== -way[1]) turn = [x, y]; };
  const start = () => {
    clearInterval(timer);
    body = [[8, 8], [7, 8], [6, 8]];
    way = turn = [1, 0];
    food = free();
    info.textContent = `Score 0 · Best ${localStorage.getItem("jarvis.snake") || 0}`;
    paint();
    timer = setInterval(() => {
      if (document.hidden) return;
      way = turn;
      const head = [body[0][0] + way[0], body[0][1] + way[1]];
      if (head.some((v) => v < 0 || v > 16) || body.slice(0, -1).some((p) => p[0] === head[0] && p[1] === head[1])) { clearInterval(timer); info.textContent = `Game over at ${body.length - 3}. Tap New game.`; return; }
      body.unshift(head);
      if (head[0] === food[0] && head[1] === food[1]) {
        food = free();
        const best = Math.max(body.length - 3, Number(localStorage.getItem("jarvis.snake") || 0));
        localStorage.setItem("jarvis.snake", String(best));
        info.textContent = `Score ${body.length - 3} · Best ${best}`;
      } else body.pop();
      paint();
    }, 140);
  };
  const keys = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  const onKey = (e) => { if (keys[e.key]) { e.preventDefault(); steer(...keys[e.key]); } };
  let from = null;
  board.onpointerdown = (e) => { from = [e.clientX, e.clientY]; board.setPointerCapture(e.pointerId); };
  board.onpointermove = (e) => {
    if (!from) return;
    const x = e.clientX - from[0], y = e.clientY - from[1];
    if (Math.max(Math.abs(x), Math.abs(y)) < 18) return;
    Math.abs(x) > Math.abs(y) ? steer(Math.sign(x), 0) : steer(0, Math.sign(y));
    from = [e.clientX, e.clientY];
  };
  board.onpointerup = () => { from = null; };
  screen("SNAKE", info, board, row(button("◀", () => steer(-1, 0)), button("▲", () => steer(0, -1)), button("▼", () => steer(0, 1)), button("▶", () => steer(1, 0))), button("New game", start));
  window.addEventListener("keydown", onKey);
  leaving = () => { clearInterval(timer); window.removeEventListener("keydown", onKey); };
  start();
}

function memory() {
  const faces = ["🍎", "🚀", "🎹", "🐶", "⚽", "🌙", "🤖", "🎲"];
  const deck = [...faces, ...faces].map((f) => [Math.random(), f]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const info = make("p", { textContent: "Find the pairs." });
  let open = [], moves = 0, found = 0, wait = 0;
  const grid = make("div", { className: "grid" }, deck.map((face) => {
    const card = button("", () => {
      if (wait || card.textContent) return;
      card.textContent = face;
      open.push(card);
      if (open.length < 2) return;
      moves++;
      if (open[0].textContent === open[1].textContent) { found++; open = []; info.textContent = found === 8 ? `All found in ${moves} moves!` : `${found} of 8 pairs.`; }
      else wait = setTimeout(() => { for (const c of open) c.textContent = ""; open = []; wait = 0; }, 800);
    });
    return card;
  }));
  grid.style.gridTemplateColumns = "repeat(4,1fr)";
  screen("MEMORY", info, grid, button("New game", memory));
  leaving = () => clearTimeout(wait);
}

function ticTacToe() {
  const marks = Array(9).fill(""), info = make("p", { textContent: "You are ❌." });
  const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const winner = () => lines.map(([a, b, c]) => marks[a] && marks[a] === marks[b] && marks[a] === marks[c] && marks[a]).find(Boolean);
  let over = false;
  // JARVIS wins if it can, blocks if it must, and otherwise sometimes plays a weak square
  const reply = () => {
    const open = marks.map((m, i) => (m ? -1 : i)).filter((i) => i >= 0);
    for (const who of ["⭕", "❌"]) for (const i of open) { marks[i] = who; const wins = winner(); marks[i] = ""; if (wins) return i; }
    return Math.random() < 0.7 && !marks[4] ? 4 : anyOf(open);
  };
  const cells = marks.map((_, i) => button("", () => {
    if (over || marks[i]) return;
    marks[i] = "❌";
    if (!winner() && marks.includes("")) marks[reply()] = "⭕";
    cells.forEach((c, n) => { c.textContent = marks[n]; });
    const won = winner();
    over = !!won || !marks.includes("");
    if (over) info.textContent = won === "❌" ? "You win!" : won ? "JARVIS wins." : "A draw.";
  }));
  const grid = make("div", { className: "grid" }, cells);
  grid.style.gridTemplateColumns = "repeat(3,1fr)";
  screen("TIC-TAC-TOE", info, grid, button("New game", ticTacToe));
}

function reaction() {
  const info = make("p", { textContent: "Tap Start, then tap the pad the moment it turns green." });
  let timer = 0, green = 0;
  const pad = button("Start", () => {
    if (green) { info.textContent = `${Math.round(performance.now() - green)} ms`; green = 0; }
    else if (timer) { clearTimeout(timer); timer = 0; info.textContent = "Too soon!"; }
    else {
      pad.textContent = "Wait…";
      pad.style.background = "#5a1520";
      timer = setTimeout(() => { timer = 0; green = performance.now(); pad.textContent = "TAP!"; pad.style.background = "#1d8a4a"; }, 1200 + Math.random() * 2800);
      return;
    }
    pad.textContent = "Start";
    pad.style.background = "";
  });
  pad.style.cssText = "width:min(80vw,320px);height:200px;font-size:28px";
  screen("REACTION", info, pad);
  leaving = () => clearTimeout(timer);
}

// ---- two players on one screen: the top half is turned round for the player opposite ----
const RED = "#ff5b6e", BLUE = "#35e0ff";
function half(colour, flipped, run) {
  const pad = make("button", { type: "button" });
  pad.style.cssText = `flex:1;width:min(100%,420px);min-height:120px;font-size:28px;touch-action:none;border:2px solid ${colour};color:${colour}${flipped ? ";transform:rotate(180deg)" : ""}`;
  pad.onpointerdown = (e) => { e.preventDefault(); run(); };   // pointerdown so both players can tap at once
  return pad;
}
function hockey() {
  const W = 300, H = 460, board = make("canvas", { width: W, height: H }), pen = board.getContext("2d");
  board.style.cssText = `width:min(94vw,48vh,420px);aspect-ratio:${W}/${H}`;
  const mallets = [{ x: W / 2, y: 60, colour: RED }, { x: W / 2, y: H - 60, colour: BLUE }];
  const puck = { x: W / 2, y: H / 2, vx: 0, vy: 0 }, score = [0, 0], fingers = new Map();
  let frame = 0, over = false;
  const serve = (toward) => Object.assign(puck, { x: W / 2, y: H / 2 + toward * 60, vx: 0, vy: 0 });
  // canvas position of a touch, also when the phone layout has turned the whole screen
  const spot = (e) => ({ x: (e.offsetX * W) / board.clientWidth, y: (e.offsetY * H) / board.clientHeight });
  const move = (e) => {
    const who = fingers.get(e.pointerId);
    if (who === undefined) return;
    const at = spot(e), m = mallets[who];
    m.x = Math.max(24, Math.min(W - 24, at.x));
    m.y = who ? Math.max(H / 2 + 24, Math.min(H - 24, at.y)) : Math.max(24, Math.min(H / 2 - 24, at.y));
  };
  board.onpointerdown = (e) => { e.preventDefault(); fingers.set(e.pointerId, spot(e).y > H / 2 ? 1 : 0); board.setPointerCapture(e.pointerId); move(e); };
  board.onpointermove = move;
  board.onpointerup = board.onpointercancel = (e) => fingers.delete(e.pointerId);
  const step = () => {
    for (const m of mallets) {
      const mx = m.x - (m.px ?? m.x), my = m.y - (m.py ?? m.y);
      m.px = m.x;
      m.py = m.y;
      const dx = puck.x - m.x, dy = puck.y - m.y, gap = Math.hypot(dx, dy);
      if (gap > 0 && gap < 38) {
        const nx = dx / gap, ny = dy / gap, closing = (puck.vx - mx) * nx + (puck.vy - my) * ny;
        puck.x = m.x + nx * 38;
        puck.y = m.y + ny * 38;
        if (closing < 0) { puck.vx -= 1.9 * closing * nx; puck.vy -= 1.9 * closing * ny; }
      }
    }
    const fast = Math.hypot(puck.vx, puck.vy);
    if (fast > 11) { puck.vx *= 11 / fast; puck.vy *= 11 / fast; }
    puck.x += puck.vx;
    puck.y += puck.vy;
    puck.vx *= 0.993;
    puck.vy *= 0.993;
    if (puck.x < 14 || puck.x > W - 14) { puck.x = Math.max(14, Math.min(W - 14, puck.x)); puck.vx = -puck.vx; }
    const inGoal = Math.abs(puck.x - W / 2) < 55;
    if (puck.y < 14 || puck.y > H - 14) {
      if (inGoal) {
        const scorer = puck.y < 14 ? 1 : 0;
        score[scorer]++;
        over = score[scorer] >= 7;
        serve(scorer ? -1 : 1);
      } else { puck.y = Math.max(14, Math.min(H - 14, puck.y)); puck.vy = -puck.vy; }
    }
  };
  const disc = (x, y, r, colour) => { pen.fillStyle = colour; pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill(); };
  const paint = () => {
    pen.clearRect(0, 0, W, H);
    pen.fillStyle = "#1d4a63";
    pen.fillRect(0, H / 2 - 1, W, 2);
    for (const [y, colour] of [[0, RED], [H - 5, BLUE]]) { pen.fillStyle = colour; pen.fillRect(W / 2 - 55, y, 110, 5); }
    pen.font = "bold 34px sans-serif";
    pen.textAlign = "center";
    for (const [who, turn] of [[0, Math.PI], [1, 0]]) {
      pen.save();
      pen.translate(W / 2, H / 2 + (who ? 46 : -46));
      pen.rotate(turn);
      pen.fillStyle = mallets[who].colour;
      pen.fillText(over ? (score[who] >= 7 ? "YOU WIN" : "you lose") : String(score[who]), 0, 12);
      pen.restore();
    }
    for (const m of mallets) disc(m.x, m.y, 24, m.colour);
    disc(puck.x, puck.y, 14, "#dff6ff");
  };
  let last = 0, owed = 0;
  const tick = (now) => {
    owed = Math.min(owed + now - (last || now), 100);
    last = now;
    for (; owed >= 16; owed -= 16) if (!over) step();
    paint();
    frame = requestAnimationFrame(tick);
  };
  screen("AIR HOCKEY", board, button("New match", hockey));
  serve(1);
  paint();
  frame = requestAnimationFrame(tick);
  leaving = () => cancelAnimationFrame(frame);
}
function tugOfWar() {
  let rope = 0;
  const knot = make("div", { className: "cards-in" });
  const show = () => {
    const over = Math.abs(rope) >= 10;
    knot.textContent = over ? (rope < 0 ? "🔴 wins!" : "🔵 wins!") : "─".repeat(10 + rope) + "🪢" + "─".repeat(10 - rope);
    knot.style.cssText = "font-size:18px;letter-spacing:0";
  };
  const pull = (way) => () => { if (Math.abs(rope) < 10) { rope += way; show(); } };
  const top = half(RED, true, pull(-1)), bottom = half(BLUE, false, pull(1));
  top.textContent = bottom.textContent = "TAP TAP TAP";
  screen("TUG OF WAR", top, make("p", { textContent: "Left is red, right is blue." }), knot, bottom, button("New game", tugOfWar));
  show();
}
function quickDraw() {
  const score = [0, 0];
  let timer = 0, live = false;
  const pads = [RED, BLUE].map((colour, who) => half(colour, !who, () => {
    if (!timer && !live) return;
    const early = !live, winner = early ? 1 - who : who;
    clearTimeout(timer);
    timer = 0;
    live = false;
    score[winner]++;
    pads.forEach((pad, i) => { pad.textContent = `${i === winner ? "Point!" : early ? "Too soon!" : "Too slow"}  ${score[i]}`; pad.style.background = ""; });
    go.disabled = false;
  }));
  const go = button("Start round", () => {
    go.disabled = true;
    for (const pad of pads) { pad.textContent = "Wait for green…"; pad.style.background = "#5a1520"; }
    timer = setTimeout(() => { timer = 0; live = true; for (const pad of pads) { pad.textContent = "TAP!"; pad.style.background = "#1d8a4a"; } }, 1200 + Math.random() * 3000);
  });
  for (const pad of pads) pad.textContent = "Ready?";
  screen("QUICK DRAW", pads[0], go, pads[1]);
  leaving = () => clearTimeout(timer);
}
function noughts() {
  const marks = Array(9).fill(""), info = make("p", { textContent: "❌ starts." });
  const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  let turn = "❌", over = false;
  const cells = marks.map((_, i) => button("", () => {
    if (over || marks[i]) return;
    cells[i].textContent = marks[i] = turn;
    over = lines.some((line) => line.every((n) => marks[n] === turn)) || !marks.includes("");
    if (over) info.textContent = marks.includes("") || lines.some((line) => line.every((n) => marks[n] === turn)) ? `${turn} wins!` : "A draw.";
    else info.textContent = `${(turn = turn === "❌" ? "⭕" : "❌")}'s turn.`;
  }));
  const grid = make("div", { className: "grid" }, cells);
  grid.style.gridTemplateColumns = "repeat(3,1fr)";
  screen("NOUGHTS DUEL", info, grid, button("New game", noughts));
}

// a bet picker shared by the casino games
function stake() {
  const select = make("select", { ariaLabel: "Bet" }, [10, 25, 50, 100].map((n) => make("option", { value: String(n), textContent: `Bet ${n}` })));
  return { select, take(info) {
    const bet = Number(select.value);
    if (bet > coins) { info.textContent = coins < 10 ? "Out of coins. Get free ones from the Games menu." : "Not enough coins for that bet."; return 0; }
    keepCoins(coins - bet);
    return bet;
  } };
}
function slots() {
  const icons = ["🍒", "🍋", "🔔", "⭐", "💎"], reels = make("div", { className: "big", textContent: "🍒🍋🔔" }), info = make("p", { textContent: "Three alike pays 10×, two alike gets your bet back." }), bet = stake();
  let timer = 0;
  const spin = button("Spin", () => {
    const paid = bet.take(info);
    if (!paid) return;
    spin.disabled = true;
    let ticks = 0;
    timer = setInterval(() => {
      const line = [anyOf(icons), anyOf(icons), anyOf(icons)];
      reels.textContent = line.join("");
      if (++ticks < 12) return;
      clearInterval(timer);
      spin.disabled = false;
      const kinds = new Set(line).size, won = kinds === 1 ? paid * 10 : kinds === 2 ? paid : 0;
      keepCoins(coins + won);
      info.textContent = won > paid ? `Jackpot! +${won}` : won ? "Two alike: bet returned." : "No match.";
    }, 80);
  });
  screen("SLOTS", reels, info, row(bet.select, spin));
  leaving = () => clearInterval(timer);
}
function blackjack() {
  const info = make("p", { textContent: "Get closer to 21 than the dealer." }), theirs = make("div", { className: "cards-in" }), mine = make("div", { className: "cards-in" }), bet = stake();
  const ranks = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
  let you = [], dealer = [], riding = 0;
  const draw = () => anyOf(ranks) + anyOf(["♠", "♥", "♦", "♣"]);
  const total = (hand) => {
    let sum = 0, aces = 0;
    for (const card of hand) { const r = card.slice(0, -1); sum += r === "A" ? 11 : ["J", "Q", "K"].includes(r) ? 10 : Number(r); if (r === "A") aces++; }
    while (sum > 21 && aces--) sum -= 10;
    return sum;
  };
  const show = (all) => {
    theirs.textContent = dealer.length ? `Dealer: ${all ? `${dealer.join(" ")} (${total(dealer)})` : dealer[0] + " 🂠"}` : "";
    mine.textContent = you.length ? `You: ${you.join(" ")} (${total(you)})` : "";
    deal.disabled = !!riding;
    hit.disabled = stand.disabled = !riding;
  };
  const finish = () => {
    while (total(you) <= 21 && total(dealer) < 17) dealer.push(draw());
    const a = total(you), b = total(dealer), natural = a === 21 && you.length === 2 && !(b === 21 && dealer.length === 2);
    const won = a > 21 ? 0 : natural ? Math.floor(riding * 2.5) : b > 21 || a > b ? riding * 2 : a === b ? riding : 0;
    info.textContent = a > 21 ? "Bust." : won > riding ? `You win ${won - riding}!` : won ? "Push: bet returned." : "Dealer wins.";
    keepCoins(coins + won);
    riding = 0;
    show(true);
  };
  const deal = button("Deal", () => {
    riding = bet.take(info);
    if (!riding) return;
    you = [draw(), draw()];
    dealer = [draw(), draw()];
    info.textContent = "Hit or stand?";
    if (total(you) === 21) return finish();
    show(false);
  });
  const hit = button("Hit", () => { you.push(draw()); total(you) >= 21 ? finish() : show(false); });
  const stand = button("Stand", finish);
  screen("BLACKJACK", theirs, mine, info, row(bet.select, deal, hit, stand));
  show(false);
  leaving = () => { if (riding) keepCoins(coins + riding); riding = 0; };   // an unfinished hand gets its bet back
}
function roulette() {
  const ball = make("div", { className: "big", textContent: "⚪" }), info = make("p", { textContent: "Red or black pays 2×. Green pays 14×." }), bet = stake();
  const reds = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
  const play = (choice, times) => () => {
    const paid = bet.take(info);
    if (!paid) return;
    const n = Math.floor(Math.random() * 37), colour = n === 0 ? "green" : reds.includes(n) ? "red" : "black";
    ball.textContent = `${{ red: "🔴", black: "⚫", green: "🟢" }[colour]}${n}`;
    const won = colour === choice ? paid * times : 0;
    keepCoins(coins + won);
    info.textContent = won ? `${colour}! +${won - paid}` : `${colour}. Lost ${paid}.`;
  };
  screen("RED OR BLACK", ball, info, row(bet.select), row(button("🔴 Red", play("red", 2)), button("⚫ Black", play("black", 2)), button("🟢 Green", play("green", 14))));
}

function openGames() {
  document.getElementById("box")?.blur();
  games.classList.add("open");
  menu();
}
document.getElementById("chips").prepend(button("🎮 Games", openGames));
document.querySelector("#home .cards")?.append(make("button", { type: "button", innerHTML: "<b>🎮</b>Games<small>Play a round</small>", onclick: openGames }));
