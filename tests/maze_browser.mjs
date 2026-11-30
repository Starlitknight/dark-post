// The maze workshop on a phone: the one link, a zone of one's own, hedges, traps, the walk, the GM's view.
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", SH = "/tmp/mz";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (label, cond) => { console.log((cond ? "PASS  " : "FAIL  ") + label); if (!cond) failed++; };
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); return Object.assign(await r.json(), { status: r.status, cookie: r.headers.get("set-cookie") }); };
const login = await call("POST", "/api/host/login", { passphrase: "lantern-walk-seven" });
const host = { Cookie: login.cookie.split(";")[0] };
await call("POST", "/api/host/invites", { names: Array.from({ length: 16 }, (_, i) => "Guest " + (i + 1)) }, host);
await call("POST", "/api/host/settings", { opensAt: new Date(Date.now() + 864e5).toISOString() }, host);
const tokens = (await call("GET", "/api/host/state", null, host)).invites.map((i) => i.token);
const seat = (i) => ({ "X-Seat": tokens[i] });
for (let i = 0; i < 16; i++) {
  await call("POST", "/api/respond", { accept: true }, seat(i));
  await call("POST", "/api/enter", {}, seat(i));
  await call("POST", "/api/seal", { bag: i < 5 ? 2 : 1 }, seat(i));
  await call("POST", "/api/avatar", { avatar: { s: i % 6, h: (i * 3) % 20, c: i % 6, g: 0, b: i % 5, m: 0, o: i % 9 } }, seat(i));
  await call("POST", "/api/commit", { play: true }, seat(i));
}
await call("POST", "/api/host/reveal", {}, host);
for (let i = 0; i < 16; i++) await call("POST", "/api/seen", {}, seat(i));
const me = (await call("GET", "/api/hall", null, seat(8))).you;
await call("POST", "/api/host/coins", { number: me, amount: 30 }, host);
for (const kind of ["glue", "glue", "pit", "door"]) await call("POST", "/api/traps/buy", { kind }, seat(8));

const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const phone = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const open = async (i, path) => {
  const page = await (await browser.createBrowserContext()).newPage();
  page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message));
  await page.setViewport(phone);
  await page.setCookie({ name: "dp_seat", value: tokens[i], url: BASE });
  await page.goto(BASE + path, { waitUntil: "networkidle0" });
  for (let k = 0; k < 40; k++) { if (await page.$("#maze .mz-board svg")) break; await sleep(250); }
  await sleep(900);
  return page;
};
const page = await open(8, "/?go=maze&notype=1");
ok("the link lands straight on the maze workshop", !!(await page.$("#maze .mz-board svg")));
ok("and the address is tidied afterwards", !(await page.evaluate(() => location.search)));
const zone = () => call("GET", "/api/maze", null, seat(8));
let z = await zone();
ok("the board shows the zone the server holds for this player", z.on && z.g.length === 36);
await page.screenshot({ path: SH + "/1-zone.png" });
const top = async (sel) => { await page.evaluate((sel) => { const e = document.querySelector(sel); const p = document.querySelector(".page"); p.scrollTop += e.getBoundingClientRect().top - 150; }, sel); await sleep(350); };
await top(".mz-board");
// a square of the board, in screen pixels
const at = (r, c) => page.evaluate((r, c) => { const b = document.getElementById("mz-svg").getBoundingClientRect(); const VB = { x: -24, y: -38, w: 408, h: 422 }; return { x: b.left + (c * 60 + 30 - VB.x) / VB.w * b.width, y: b.top + (r * 60 + 30 - 7 - VB.y) / VB.h * b.height }; }, r, c);
const tap = async (r, c) => { const p = await at(r, c); await page.touchscreen.tap(p.x, p.y); await sleep(250); };
const toastText = () => page.evaluate(() => { const t = document.querySelector(".toast"); return t ? t.textContent : ""; });
const G = (g) => Array.from({ length: 6 }, (_, r) => Array.from({ length: 6 }, (_, c) => +g[r * 6 + c]));
const through = (g) => page.evaluate((g) => { const M = window.MAZE; return !!M.route(M.parse(g)); }, g);
const flip = (g, r, c) => g.slice(0, r * 6 + c) + (g[r * 6 + c] === "1" ? "0" : "1") + g.slice(r * 6 + c + 1);

// clear a hedge with a tap
let grid = G(z.g), hr = -1, hc = -1;
for (let r = 0; r < 6 && hr < 0; r++) for (let c = 0; c < 6; c++) if (grid[r][c]) { hr = r; hc = c; break; }
await tap(hr, hc); await sleep(1300);
let z2 = await zone();
ok("tapping a hedge clears it, and the server has it a moment later", z2.g === flip(z.g, hr, hc));
ok("the status says it is saved", (await page.$eval("#mz-status", (e) => e.innerText)).includes("Saved"));
// a hedge that would shut the way through is refused
let blocker = null;
for (let r = 0; r < 6 && !blocker; r++) for (let c = 0; c < 6; c++) { if (z2.g[r * 6 + c] === "0" && !(r === 2 && c === 0) && !(r === 3 && c === 5) && !(await through(flip(z2.g, r, c)))) { blocker = [r, c]; break; } }
if (blocker) { await tap(blocker[0], blocker[1]); await sleep(400); ok("a hedge that would block the way is refused", (await toastText()).includes("block the way") && (await zone()).g === z2.g); await page.screenshot({ path: SH + "/2-blocked.png" }); await sleep(900); }
// grow hedges by dragging a finger across squares that may be hedged
const free = [];
for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) if (z2.g[r * 6 + c] === "0" && !(r === 2 && c === 0) && !(r === 3 && c === 5) && (await through(flip(z2.g, r, c)))) free.push([r, c]);
if (free.length) {
  const [r, c] = free[0], p = await at(r, c);
  await page.touchscreen.touchStart(p.x, p.y); await sleep(80); await page.touchscreen.touchMove(p.x + 3, p.y + 2); await sleep(80); await page.touchscreen.touchEnd(); await sleep(1300);
  const z3 = await zone();
  ok("a finger on open path grows a hedge there", z3.g === flip(z2.g, r, c));
  z2 = z3;
}
// traps: pick one you own, tap an open square
await page.evaluate(() => document.querySelector('#maze [data-mz="trap"]').click()); await sleep(400);
const trayText = await page.$eval("#mz-tray", (e) => e.innerText.replace(/\s+/g, " "));
ok("the tray shows the traps this player bought, and how many are left to set", /GLUE\s*2 to set/i.test(trayText) && /PITFALL\s*1 to set/i.test(trayText) && /TRAPDOOR\s*1 to set/i.test(trayText) && !/FOG/i.test(trayText));
const route = await page.evaluate((g) => window.MAZE.route(window.MAZE.parse(g)), z2.g);
const mid = route.slice(1, -1);
const spots = [mid[Math.floor(mid.length * 0.3)], mid[Math.floor(mid.length * 0.6)], mid[mid.length - 1]];
for (const [k, sp] of [["glue", spots[0]], ["pit", spots[1]], ["door", spots[2]]]) {
  await page.evaluate((k) => document.querySelector('#maze .mz-item[data-k="' + k + '"]').click(), k); await sleep(200);
  await top(".mz-board"); await tap(sp[0], sp[1]); await sleep(300);
}
await sleep(1300);
let z4 = await zone();
ok("three traps are set where the finger put them", z4.t.length === 3 && z4.t.some((t) => t.k === "door" && t.r === spots[2][0] && t.c === spots[2][1]));
await page.screenshot({ path: SH + "/3-traps.png" });
await page.evaluate(() => document.querySelector(".page").scrollTop += 330); await sleep(400);
await page.screenshot({ path: SH + "/3b-tray.png" });
// a trap cannot go on the way in
await page.evaluate(() => document.querySelector('#maze .mz-item[data-k="glue"]').click()); await sleep(200);
await top(".mz-board"); await tap(2, 0); await sleep(300);
ok("no trap on the way in", (await toastText()).includes("way in") && (await zone()).t.length === 3);
// pick one up again
await sleep(600); await tap(spots[0][0], spots[0][1]); await sleep(1300);
ok("tapping a set trap picks it up again", (await zone()).t.length === 2);
await tap(spots[0][0], spots[0][1]); await sleep(1300);
ok("and it can be set straight back", (await zone()).t.length === 3);

// the way out: a third tool. Every square on the edge it may move to is marked, and a tap moves it there.
await page.evaluate(() => document.querySelector('#maze [data-mz="exit"]').click()); await sleep(400);
const zB = await zone();
ok("the Way out tool marks the eighteen squares on the edge it may move to", (await page.$$eval("#mz-svg rect[stroke-dasharray='5 6']", (els) => els.length)) === 18 && /Tap a marked square on the edge/.test(await page.$eval("#mz-hint", (e) => e.textContent)));
await top(".mz-board");
await tap(2, 0); await sleep(300);
ok("it cannot go on the way in", (await toastText()).includes("way in") && (await zone()).g === zB.g);
await sleep(700); await tap(2, 2); await sleep(300);
ok("nor in the middle of the zone", /outer edge/.test(await toastText()) && (await zone()).g === zB.g);
// a square on another face that a path already reaches, with no trap on it
const target = await page.evaluate((g, traps) => {
  const M = window.MAZE, G = M.parse(g);
  for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) if (M.mayBeOut(r, c) && !G[r][c] && !traps.some((t) => t.r === r && t.c === c)) { const T = M.parse(g); M.setOut(T, r, c); if (M.route(T)) return [r, c]; }
  return null;
}, zB.g, zB.t);
await sleep(700); await tap(target[0], target[1]); await sleep(1400);
const zM = await zone();
ok("a tap moves the way out there, and the server keeps it", zM.g === zB.g + "@" + target[0] + target[1] && zM.t.length === 3);
ok("the board shows OUT on that square and nowhere else", (await page.$$eval("#mz-svg text", (els) => els.filter((e) => e.textContent === "OUT").map((e) => e.getAttribute("x") + "," + e.getAttribute("y")).join(" "))) === (target[1] * 60 + 30) + "," + (target[0] * 60 + 36) && (await page.$$eval("#mz-svg rect[stroke-dasharray='5 6']", (els) => els.length)) === 18);
await page.screenshot({ path: SH + "/3c-way-out.png" });
await page.evaluate(() => document.querySelector('#maze [data-mz="wall"]').click()); await sleep(300);
await top(".mz-board"); await tap(target[0], target[1]); await sleep(400);
ok("the new way out cannot be hedged over", /stay open/.test(await toastText()) && (await zone()).g === zM.g);
const route2 = await page.evaluate((g) => window.MAZE.route(window.MAZE.parse(g)), zM.g);
ok("the way through now ends at the new way out", route2[route2.length - 1].join() === target.join());
await sleep(700);

// walk it: only lit squares, traps are safe for their owner
await page.evaluate(() => document.querySelector('#maze [data-mz="walk"]').click()); await sleep(900);
await top(".mz-board");
await page.screenshot({ path: SH + "/4-walk-start.png" });
await tap(3, 5); await sleep(400);
ok("the walk refuses a square the lantern does not reach", /lantern|hedge/i.test(await toastText()));
let fr = 0; const shot = async () => page.screenshot({ path: SH + "/w" + String(fr++).padStart(4, "0") + ".jpg", type: "jpeg", quality: 85 });
for (let i = 1; i < route2.length; i++) { await shot(); await tap(route2[i][0], route2[i][1]); await sleep(180); await shot(); if (i === Math.floor(route2.length / 2)) await page.screenshot({ path: SH + "/5-walk-mid.png" }); }
await sleep(300); const done = await toastText(); await shot();
ok("walking to the way out where it now is finishes with a time", /Through your zone in/.test(done));
await sleep(1800);
ok("and returns to building", !(await page.$eval("#mz-design", (e) => e.hidden)));

// a different layout, keeping the traps where they are
await page.evaluate(() => document.querySelector('#maze [data-mz="auto"]').click()); await sleep(1500);
const z5 = await zone();
ok("a new layout is dealt on request, with every trap still on open path or back in the hand", z5.g !== z4.g && z5.g.length === 36 && z5.t.length <= 3 && z5.t.every((t) => z5.g[t.r * 6 + t.c] === "0") && (await through(z5.g)) && z5.owned.length === 4);
const hardNow = await page.evaluate((g) => window.MAZE.difficulty(window.MAZE.parse(g)), z5.g);
ok("and it is a hard one (" + hardNow.greedy + " steps for a runner heading for the way out)", hardNow.greedy >= 22 && Math.min(hardNow.left, hardNow.right) >= 16);
ok("the board now shows the new layout", (await page.$eval("#mz-status", (e) => e.innerText)).includes("steps for a runner in the dark"));
await top(".mz-board"); await page.screenshot({ path: SH + "/6-new-layout.png" });

// leaving and coming back: the zone is as it was left
await page.evaluate(() => document.querySelector('[data-act="hall"]').click()); await sleep(1500);
const back = await open(8, "/?go=maze&notype=1");
ok("coming back, the zone is as it was left", (await zone()).g === z5.g && (await back.$$eval("#mz-svg svg", (els) => els.length)) === 3);
await back.close();

// another player gets a different zone, and sees nothing of this one
const other = await open(3, "/?go=maze&notype=1");
const zo = await call("GET", "/api/maze", null, seat(3));
ok("another player has a different zone, with no traps of ours", zo.g !== z5.g && zo.t.length === 0 && zo.owned.length === 0);
await other.screenshot({ path: SH + "/7-other-player.png" });

// the GM's console: every zone, and the link
const hostPage = await (await browser.createBrowserContext()).newPage();
hostPage.errs = []; hostPage.on("pageerror", (e) => hostPage.errs.push(e.message));
await hostPage.setViewport(phone);
await hostPage.setCookie({ name: "dp_host", value: host.Cookie.split("=")[1], url: BASE });
await hostPage.goto(BASE + "/host", { waitUntil: "networkidle0" }); await sleep(2500);
await hostPage.evaluate(() => document.getElementById("g2-panel").scrollIntoView({ block: "start" })); await sleep(500);
const panel = await hostPage.$eval("#g2-box", (e) => e.innerText.replace(/\s+/g, " "));
const g2rows = await hostPage.$$eval("#g2-box .g2-row", (els) => els.map((e) => e.className.replace("g2-row ", "")));
ok("the console shows the link, all sixteen zones, and who has set traps", panel.includes("/?go=maze") && (await hostPage.$$("#g2-box .mz-card")).length === 17 && g2rows.length === 16 &&
  g2rows.filter((c) => c === "part").length === 1 && g2rows.filter((c) => c === "none").length === 15 && g2rows[0] === "part" && /3 of 4 placed\. Still in hand: /.test(panel));
ok("and every zone is one tap away, folded until the GM wants it", (await hostPage.$eval("#g2-box details[data-k=zones]", (d) => !d.open && d.querySelector("summary").innerText)) === "See every zone (16 in the maze, and yours)");
await hostPage.screenshot({ path: SH + "/8-console.png" });
await hostPage.evaluate(() => { document.querySelector("#g2-box details[data-k=zones]").open = true; }); await sleep(300);
await (await hostPage.$("#g2-panel")).screenshot({ path: SH + "/8-console-panel.png" });

// every player's first layout is a hard one
{
  let weakest = 99, least = 99;
  for (let i = 0; i < 16; i++) { if (i === 8) continue; const zi = await call("GET", "/api/maze", null, seat(i)); const d = await page.evaluate((g) => window.MAZE.difficulty(window.MAZE.parse(g)), zi.g); weakest = Math.min(weakest, d.greedy); least = Math.min(least, d.wander); }
  ok("every player is dealt a hard zone (the easiest: " + weakest + " steps heading for the way out, " + least + " wandering)", weakest >= 22 && least >= 18);
}
// four other players' boards, side by side for the mock-up: no two alike
for (const i of [0, 1, 2, 5]) { const p = await open(i, "/?go=maze&notype=1"); await (await p.$(".mz-board")).screenshot({ path: SH + "/board-" + i + ".png" }); await p.close(); }
// locked by the GM: the player can look, not change
await call("POST", "/api/host/maze", { locked: true }, host);
const lockedPage = await open(8, "/?go=maze&notype=1");
ok("once locked, the tools are gone and the status says so", (await lockedPage.$eval("#mz-design", (e) => e.hidden)) && (await lockedPage.$eval("#mz-status", (e) => e.innerText)).includes("Locked"));
await lockedPage.screenshot({ path: SH + "/9-locked.png" });
console.log("page errors", page.errs, other.errs, hostPage.errs, lockedPage.errs);
if (page.errs.length || other.errs.length || hostPage.errs.length || lockedPage.errs.length) failed++;
console.log(failed ? failed + " FAILED" : "NO PROBLEMS", "| walk frames", fr);
await browser.close();
process.exit(failed ? 1 : 0);
