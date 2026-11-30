// The two leaderboards: on the wall of the puzzle room and of the betting room, and the page behind each.
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", SH = process.env.SH || "/tmp/rk";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (label, cond) => { console.log((cond ? "PASS  " : "FAIL  ") + label); if (!cond) failed++; };
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); return Object.assign(await r.json().catch(() => ({})), { http: r.status, cookie: r.headers.get("set-cookie") }); };
const login = await call("POST", "/api/host/login", { passphrase: "lantern-walk-seven" });
const host = { Cookie: login.cookie.split(";")[0] };
// the betting room is a casino now; the deals it used to take are this test's history, and only a test server makes them
await call("POST", "/api/host/casino/rig", { deals: true }, host);
await call("POST", "/api/host/invites", { names: Array.from({ length: 16 }, (_, i) => "Guest " + (i + 1)) }, host);
await call("POST", "/api/host/settings", { opensAt: new Date(Date.now() + 864e5).toISOString() }, host);
const tokens = (await call("GET", "/api/host/state", null, host)).invites.map((i) => i.token);
const seat = (i) => ({ "X-Seat": tokens[i] });
const numOf = [];
for (let i = 0; i < 16; i++) {
  numOf[i] = (await call("POST", "/api/respond", { accept: true }, seat(i))).number;
  await call("POST", "/api/enter", {}, seat(i));
  await call("POST", "/api/seal", { bag: i < 5 ? 2 : 1 }, seat(i));
  await call("POST", "/api/avatar", { avatar: { s: i % 6, h: (i * 3) % 20, c: i % 6, g: i % 3 === 0 ? 1 : 0, b: i % 5, m: 0, o: i % 9 } }, seat(i));
  await call("POST", "/api/commit", { play: true }, seat(i));
}
await call("POST", "/api/host/reveal", {}, host);
for (let i = 0; i < 16; i++) await call("POST", "/api/seen", {}, seat(i));
const at = (n) => numOf.indexOf(n), as = (n) => seat(at(n));
const boards = async (n) => (await call("GET", "/api/hall", null, as(n))).boards;
const brief = (rows) => rows.filter((r) => r.c > 0).map((r) => r.n + ":" + r.v).join(" ");

let b = await boards(5);
ok("before anything is played, both boards list every player and nobody is on them", b.puzzle.length === 16 && b.bets.length === 16 && brief(b.puzzle) === "" && brief(b.bets) === "");

// four puzzles, solved by fewer players each time
const SOLVERS = [[7, 2, 12, 5, 1, 9, 14], [7, 2, 12, 5], [7, 2, 12], [7]];
for (let r = 0; r < SOLVERS.length; r++) {
  const answers = new Map((await call("GET", "/api/host/activity", null, host)).puzzle.players.map((p) => [p.n, p.answer]));
  for (const n of SOLVERS[r]) { const res = await call("POST", "/api/puzzle", { answer: String(answers.get(n)) }, as(n)); if (res.right !== true) console.log("puzzle", r + 1, "player", n, "not solved:", res.error || JSON.stringify(res).slice(0, 120)); }
  if (r < SOLVERS.length - 1) await call("POST", "/api/host/puzzle", { next: true }, host);
}
b = await boards(5);
ok("the puzzle board ranks by puzzles solved, most first", brief(b.puzzle) === "7:4 2:3 12:3 5:2 1:1 9:1 14:1");

// deals: cooperate or betray
await call("POST", "/api/host/settings", { bettingOpen: true }, host);
const deal = async (a, ca, bb, cb) => { const o = await call("POST", "/api/deal", { to: bb, choice: ca }, as(a)); const r = await call("POST", "/api/deal/answer", { id: o.mine && o.mine.id, choice: cb }, as(bb)); if (r.http !== 200) console.log("deal failed", a, bb, o.error, r.error); };
await deal(3, "c", 8, "c"); await deal(6, "b", 10, "c"); await deal(13, "c", 15, "b"); await deal(4, "b", 16, "b"); await deal(1, "c", 11, "c");
// an offer nobody has answered yet counts for nothing
await call("POST", "/api/deal", { to: 9, choice: "c" }, as(2));
b = await boards(5);
ok("the betting board ranks by coins won and lost in settled deals, and an open offer counts for nothing", brief(b.bets) === "6:2 15:2 1:1 3:1 8:1 11:1 4:-1 16:-1 10:-2 13:-2");
ok("a board gives a number and a net, and never a stake, a pick or a partner", b.bets.every((r) => Object.keys(r).sort().join() === "c,n,v") && b.puzzle.every((r) => Object.keys(r).sort().join() === "c,n,v"));

// ---- on a phone, as Player 5: fourth on the puzzle board, not on the betting board ----
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const phone = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const page = await (await browser.createBrowserContext()).newPage();
page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message));
await page.setViewport(phone);
await page.setCookie({ name: "dp_seat", value: tokens[at(5)], url: BASE });
await page.goto(BASE + "/?notype=1", { waitUntil: "networkidle0" }); await sleep(2500);
const scene = () => page.$eval("#app", (el) => el.dataset.scene);
const tryClick = (sel) => page.evaluate((s) => { const el = [...document.querySelectorAll(s)].find((x) => !x.disabled && !x.inert && !x.closest("[inert]") && x.offsetParent !== null); if (el) { el.click(); return true; } return false; }, sel);
const walk = async (to, title) => {
  const there = await page.evaluate((to) => { const el = document.querySelector('#world [data-exit="' + to + '"]'); if (!el) return false; const r = el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); return true; }, to);
  if (!there) return false;
  for (let i = 0; i < 240; i++) { if ((await page.$eval("#top-room", (el) => el.textContent)) === title) { await sleep(1300); return true; } await sleep(250); }
  return false;
};
const text = (sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, " "));
// bring the wall board into view for the picture
const lookAt = (sel) => page.evaluate((s) => { const el = document.querySelector(s); if (el) el.scrollIntoView({ block: "center", inline: "center" }); }, sel);

ok("Player 5 walks into the puzzle room", await walk("puzzle", "Puzzle room"));
await tryClick('[data-act="talkClose"]'); await tryClick('[data-act="later"]'); await sleep(500);
let wall = await page.evaluate(() => { const w = document.querySelector("#world .rank-wall"); return w ? { n: w.querySelectorAll(".rank-sock").length, faces: w.querySelectorAll(".rank-sock svg").length, label: w.getAttribute("aria-label"), art: !!document.querySelector('#world svg.map-art text') && [...document.querySelectorAll("#world svg.map-art text")].some((t) => t.textContent === "LEADERBOARD") } : null; });
ok("a leaderboard hangs on the wall, with the three leaders' faces in it", !!wall && wall.n === 3 && wall.faces === 3 && wall.label === "See the leaderboard" && wall.art);
ok("standing in front of it, the big button offers it; elsewhere it offers the puzzle", await page.evaluate(() => DP_WORLD.spotAt("puzzle", 255, 280).scene === "pzrank" && DP_WORLD.spotAt("puzzle", 650, 600).scene === "puzzle"));
await page.screenshot({ path: SH + "/1-puzzle-room.png" });
await page.evaluate(() => document.querySelector("#world .rank-wall").click()); await sleep(1200);
ok("tapping the board opens the puzzle leaderboard", (await scene()) === "pzrank" && (await text(".room-head h1")) === "Puzzle leaderboard");
let pod = await page.$$eval("#ranks .rk-col", (els) => els.map((e) => e.className.replace("rk-col ", "") + "|" + e.querySelector("b").textContent + "|" + e.querySelector("small").textContent + "|" + e.querySelector("i").textContent + "|" + (e.querySelector(".rk-face svg") ? "face" : "none")));
ok("the podium: Player 7 first in the middle, Players 2 and 12 level in second", pod.join(" ; ") === "rk-2|Player 2|3 solved|2|face ; rk-1|Player 7|4 solved|1|face ; rk-3|Player 12|3 solved|2|face");
let list = await page.$$eval("#ranks .rk-list li", (els) => els.map((e) => e.className + "|" + e.innerText.replace(/\s+/g, " ")));
ok("then everyone else on the board, with this player's own row marked", list.length === 4 && list[0] === "mine|4 Player 5 you 2 solved" && list[1] === "|5 Player 1 1 solved" && list[3] === "|5 Player 14 1 solved");
ok("their own place is shown, and that level players share a place", /Your place 4/.test(await text("#ranks .rk-you")) && /Ranked by daily puzzles solved\. Players who are level share a place\./.test(await text("#ranks .rk-by")));
ok("those not on the board yet are shown apart, without a place", (await text("#ranks .rk-h")) .toUpperCase() === "NO PUZZLE SOLVED YET" && (await page.$$("#ranks .rk-rest span")).length === 9);
await page.screenshot({ path: SH + "/2-puzzle-board.png" });
await page.screenshot({ path: SH + "/2-puzzle-board-full.png", fullPage: true });
await tryClick('.room-head [data-act="hall"]'); await sleep(1500);
ok("Back returns to the puzzle room", (await page.$eval("#top-room", (el) => el.textContent)) === "Puzzle room");

// the betting room
ok("back through the hall", await walk("hall", "The hall") || (await page.$eval("#top-room", (el) => el.textContent)) === "Hall");
ok("and into the betting room", await walk("betting", "Betting room"));
await tryClick('[data-act="talkClose"]'); await tryClick('[data-act="later"]'); await sleep(500);
ok("the betting room has its own board, with its own three leaders", (await page.$$("#world .rank-wall .rank-sock svg")).length === 3 && (await page.$eval("#world .rank-wall", (e) => e.getAttribute("data-rank"))) === "bets");
await page.screenshot({ path: SH + "/3-betting-room.png" });
await page.evaluate(() => document.querySelector("#world .rank-wall").click()); await sleep(1200);
ok("tapping it opens the betting leaderboard", (await scene()) === "betrank" && (await text(".room-head h1")) === "Betting leaderboard");
pod = await page.$$eval("#ranks .rk-col", (els) => els.map((e) => e.querySelector("b").textContent + "|" + e.querySelector("small").textContent + "|" + e.querySelector("i").textContent));
ok("the podium: Players 6 and 15 level in first on +2 coins, Player 1 third on +1 coin", pod.join(" ; ") === "Player 15|+2 coins|1 ; Player 6|+2 coins|1 ; Player 1|+1 coin|3");
list = await page.$$eval("#ranks .rk-list li", (els) => els.map((e) => e.innerText.replace(/\s+/g, " ")));
ok("losses are shown as losses, at the foot of the board", list.length === 7 && list[0] === "3 Player 3 +1 coin" && list[3] === "7 Player 4 −1 coin" && list[6] === "9 Player 13 −2 coins");
ok("a player who has not bet has no place, and is listed apart", /Your place —/.test(await text("#ranks .rk-you")) && (await text("#ranks .rk-h")).toUpperCase() === "NO BET YET" && (await page.$$eval("#ranks .rk-rest span", (els) => els.map((e) => e.textContent).join(" "))) === "P2 You P7 P9 P12 P14");
await page.screenshot({ path: SH + "/4-betting-board.png" });
await page.screenshot({ path: SH + "/4-betting-board-full.png", fullPage: true });
await tryClick('.room-head [data-act="hall"]'); await sleep(1500);

// ---- the ledger on the counter: every bet and deal that is settled ----
let led = await call("GET", "/api/bets/ledger", null, as(5));
ok("the ledger holds both sides of every settled deal, newest first, and nothing of the offer still open", led.rows.length === 10 && led.total === 10 && led.rows.every((r, i) => r.k === "deal" && r.stake === 2 && (!i || led.rows[i - 1].at >= r.at)) && led.rows.filter((r) => r.n === 6)[0].net === 2 && led.rows.filter((r) => r.n === 13)[0].net === -2 && !led.rows.some((r) => r.n === 2 || r.n === 9));
ok("a line says who, what was at stake, what it came to and when: never a choice or a partner", led.rows.every((r) => Object.keys(r).sort().join() === "at,k,n,net,stake"));
ok("the ledger lies on the counter of the betting room", (await page.$eval("#world .spot-tap", (e) => e.getAttribute("aria-label"))) === "Read the ledger" && (await page.evaluate(() => [...document.querySelectorAll("#world svg.map-art text")].some((t) => t.textContent === "LEDGER"))) && (await page.evaluate(() => DP_WORLD.spotAt("betting", 195, 345).scene)) === "betledger");
await page.evaluate(() => document.querySelector("#world .spot-tap").click()); await sleep(1500);
let lines = await page.$$eval("#ledger .lg-list li", (els) => els.map((e) => e.className + "|" + e.innerText.replace(/\s+/g, " ")));
ok("tapping it opens the ledger: one line for each bet, with won or lost", (await scene()) === "betledger" && (await text(".room-head h1")) === "Betting ledger" && lines.length === 10 && lines.filter((l) => l.startsWith("won|")).length === 6 && lines.filter((l) => l.startsWith("lost|")).length === 4);
ok("a line reads: who, the kind of bet, the stake, the day and time, and the result", lines.some((l) => /^won\|Player 6 Deal 2 coins at stake \w{3} \d+, \d+:\d\d [AP]M EST Won 2$/i.test(l)) && lines.some((l) => /^lost\|Player 13 Deal 2 coins at stake .* EST Lost 2$/i.test(l)));
if (!lines.some((l) => /^won\|Player 6 Deal/i.test(l))) console.log(lines.slice(0, 3));
await page.screenshot({ path: SH + "/5-ledger.png" });
await page.evaluate(() => document.querySelector('#ledger .lg-face[data-n="6"]').click()); await sleep(500);
ok("tapping a face shows only that player, with what they are up or down in all", (await page.$$("#ledger .lg-list li")).length === 1 && /Player 6’s bets \+2/.test(await text("#ledger .standing-balance")));
await page.screenshot({ path: SH + "/6-ledger-one.png" });
await page.evaluate(() => document.querySelector("#ledger .lg-all").click()); await sleep(500);
ok("and back to everyone", (await page.$$("#ledger .lg-list li")).length === 10);
await tryClick('.room-head [data-act="hall"]'); await sleep(1500);
await page.evaluate(() => document.querySelector("#world .rank-wall").click()); await sleep(1200);
ok("the leaderboard leads to the ledger", !!(await page.$('#ranks [data-act="ledgerOpen"]')));
await page.evaluate(() => document.querySelector("#ranks .rk-col.rk-1").click()); await sleep(1200);
ok("and a player on it opens the ledger at their own bets", (await scene()) === "betledger" && /Player 6’s bets \+2/.test(await text("#ledger .standing-balance")));
await tryClick('.room-head [data-act="hall"]'); await sleep(1500);

// ---- players who are out: off the boards, and marked ----
await call("POST", "/api/host/out", { number: 12, out: true }, host);
await call("POST", "/api/host/out", { number: 15, out: true }, host);
b = await boards(5);
ok("the server marks who is out on both boards", b.puzzle.filter((r) => r.o).map((r) => r.n).join() === "12,15" && b.bets.filter((r) => r.o).map((r) => r.n).join() === "15,12");
await page.evaluate(() => document.querySelector("#world .rank-wall").click()); await sleep(1500);
pod = await page.$$eval("#ranks .rk-col", (els) => els.map((e) => e.querySelector("b").textContent + "|" + e.querySelector("small").textContent + "|" + e.querySelector("i").textContent));
ok("an eliminated player holds no place: Player 15 leaves the top of the betting board", pod.join(" ; ") === "Player 1|+1 coin|2 ; Player 6|+2 coins|1 ; Player 3|+1 coin|2");
ok("they are listed below as eliminated, with what they had", (await page.$$eval("#ranks .rk-h", (els) => els.map((e) => e.textContent).join("|"))) === "No bet yet|Eliminated" && (await page.$$eval("#ranks .rk-rest.gone span", (els) => els.map((e) => e.textContent).join(" "))) === "P15+2 coins P12" && (await page.$$eval("#ranks .rk-rest:not(.gone) span", (els) => els.map((e) => e.textContent).join(" "))) === "P2 You P7 P9 P14");
await page.evaluate(() => document.querySelector("#ranks").scrollIntoView({ block: "end" })); await sleep(300);
await page.screenshot({ path: SH + "/7-eliminated.png", fullPage: true });
await tryClick('.room-head [data-act="hall"]'); await sleep(1500);
ok("and their face is off the board on the wall", await page.evaluate(() => { const w = document.querySelector("#world .rank-wall"); return w.querySelectorAll(".rank-sock").length === 3 && !/Player 15"/.test(w.innerHTML) && /Player 6"/.test(w.innerHTML); }));
// the coin standings, when the GM shares them
await page.evaluate(() => { const bt = document.createElement("button"); bt.setAttribute("data-act", "go"); bt.setAttribute("data-scene", "standings"); bt.style.display = "none"; document.getElementById("app").appendChild(bt); bt.click(); }); await sleep(1500);
const stand = await page.evaluate(() => ({ ranked: [...document.querySelectorAll("#standings .standing-list:not(.gone) li")].map((e) => e.innerText.replace(/\s+/g, " ")), gone: [...document.querySelectorAll("#standings .standing-list.gone li")].map((e) => e.innerText.replace(/\s+/g, " ")), all: document.getElementById("standings").innerText.replace(/\s+/g, " ").slice(0, 120) }));
ok("the coin standings rank only players still in the game, and list the eliminated below", stand.ranked.length === 14 && !stand.ranked.some((l) => /Player (12|15) /.test(l)) && stand.gone.length === 2 && /^— Player 12 eliminated \d+ coins?$/.test(stand.gone[0]) && /^— Player 15 eliminated/.test(stand.gone[1]));
if (stand.ranked.length !== 14) console.log("standings:", JSON.stringify(stand));
await page.evaluate(() => document.querySelector("#standings").scrollIntoView({ block: "end" })); await sleep(300);
await page.screenshot({ path: SH + "/8-standings.png", fullPage: true });
await call("POST", "/api/host/out", { number: 12, out: false }, host);
await call("POST", "/api/host/out", { number: 15, out: false }, host);
await tryClick('.room-head [data-act="hall"]'); await sleep(1500);
if ((await page.$eval("#top-room", (el) => el.textContent)) !== "Betting room") { await walk("hall", "The hall"); await walk("betting", "Betting room"); await tryClick('[data-act="talkClose"]'); await sleep(400); }
await page.evaluate(() => fetch("/api/hall").then(() => 0)); await sleep(6000);

// a deal settles while the player stands in the room: the wall changes without leaving
await call("POST", "/api/deal/answer", { id: (await call("GET", "/api/deals", null, as(9))).incoming[0].id, choice: "b" }, as(9));
let changed = false;
for (let i = 0; i < 40 && !changed; i++) { await sleep(500); changed = await page.evaluate(() => { const w = document.querySelector("#world .rank-wall"); return !!w && /Player 9"/.test(w.innerHTML); }); }
b = await boards(5);
ok("when a deal settles, the board moves: Player 9 joins the leaders on +2, Player 2 drops to the foot", brief(b.bets).startsWith("6:2 9:2 15:2 ") && brief(b.bets).endsWith(" 2:-2 10:-2 13:-2"));
ok("and the wall in the room shows the new leader without the player leaving", changed);

// the betting room closed: the board can still be read
await call("POST", "/api/host/settings", { bettingOpen: false }, host);
await page.reload({ waitUntil: "networkidle0" }); await sleep(2500);
if ((await page.$eval("#top-room", (el) => el.textContent)) !== "Betting room") { await walk("hall", "The hall"); await walk("betting", "Betting room"); }
await tryClick('[data-act="talkClose"]'); await sleep(500);
ok("with the betting room closed, the board and the ledger can still be read, and nothing else can be pressed", (await page.$$("#world .rank-wall .rank-sock svg")).length === 3 && !!(await page.$("#world .spot-tap")) && (await page.$("#world .mark")) === null && (await page.$eval("#hud-action", (el) => el.hidden)));
await page.evaluate(() => document.querySelector("#world .rank-wall").click()); await sleep(1200);
ok("and it still opens", (await scene()) === "betrank" && (await page.$$("#ranks .rk-col .rk-face svg")).length === 3);
ok("no script errors", page.errs.length === 0);
if (page.errs.length) console.log(page.errs);
await browser.close();

// ---- bets in The Ladder: pending while the game is played, counted once it is over ----
await call("POST", "/api/host/settings", { bettingOpen: true }, host);
if (process.env.NO_LADDER) { console.log(failed ? failed + " FAILED" : "ALL PASSED (stopped before The Ladder)"); process.exit(failed ? 1 : 0); }
await call("POST", "/api/host/night/start", { game: "ladder" }, host);
const before = brief((await boards(5)).bets);
const bv = await call("GET", "/api/bet", null, as(7));
const placed = await call("POST", "/api/bet", { score: bv.high, stake: 2 }, as(7));
ok("a player bets on their own score", placed.http === 200);
ok("a bet that is not settled is not on the board", brief((await boards(5)).bets) === before);
for (let stage = 1; stage <= 5; stage++) {
  for (let i = 0; i < 16; i++) {
    const v = await call("GET", "/api/night", null, seat(i));
    const hand = v.hand.slice().sort(() => Math.random() - 0.5);
    await call("POST", "/api/night/seal", { plays: v.opponents[stage - 1].map((opp, k) => ({ opp, card: hand[k] })) }, seat(i));
  }
  await call("POST", "/api/host/night/stage", {}, host);
}
const mine = (await boards(5)).bets.find((r) => r.n === 7);
const act = (await call("GET", "/api/host/activity", null, host)).night;
const bet = (act.bets || []).find((x) => x.number === 7);
ok("when the game ends the bet is settled and counts: what it paid less what was staked", !!bet && mine.c === 1 && mine.v === (bet.paid || 0) - bet.stake);
const lrow = (await call("GET", "/api/bets/ledger", null, as(5))).rows.find((r) => r.k === "score");
ok("and it is written in the ledger with its stage and what that stage paid", !!lrow && lrow.n === 7 && lrow.stake === 2 && lrow.net === mine.v && lrow.stage === 1 && lrow.mult === 5);
console.log("bet:", JSON.stringify(bet), "board:", JSON.stringify(mine));
console.log(failed ? failed + " FAILED" : "ALL PASSED");
process.exit(failed ? 1 : 0);
