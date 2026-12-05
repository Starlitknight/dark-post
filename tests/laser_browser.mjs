// The Laser Vault in the puzzle room, on a phone: the film plays once by itself, three vaults in order (5x5, 6x6, 8x8),
// turrets fire, a repeat shot is free, mirrors go down, one try at each, the reveal, the coins, the bonus for all three,
// and the day's result staying after a reload. Every player has the same vaults, and a vault's mirrors never reach a
// player before their try at it is spent. Start from an empty local database, DP_TEST=1.
import puppeteer from "puppeteer-core";
const BASE = process.argv[2] || "http://127.0.0.1:8787", SH = "/tmp/lvb";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0, passed = 0;
const ok = (label, cond) => { console.log((cond ? "PASS  " : "FAIL  ") + label); if (cond) passed++; else failed++; };
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); return Object.assign(await r.json().catch(() => ({})), { http: r.status, cookie: r.headers.get("set-cookie") }); };

const login = await call("POST", "/api/host/login", { passphrase: "lantern-walk-seven" });
const host = { Cookie: login.cookie.split(";")[0] };
await call("POST", "/api/host/invites", { names: ["Asha", "Ben", "Chidi", "Dara", "Eli", "Farah", "Gus", "Hana", "Ivo", "Jun", "Kavi", "Lena", "Milo", "Nora", "Omar", "Pia"] }, host);
await call("POST", "/api/host/settings", { opensAt: new Date(Date.now() + 864e5).toISOString() }, host);
const tokens = (await call("GET", "/api/host/state", null, host)).invites.map((i) => i.token);
const seat = (i) => ({ "X-Seat": tokens[i] });
const numOf = [];
for (let i = 0; i < 16; i++) {
  numOf[i] = (await call("POST", "/api/respond", { accept: true }, seat(i))).number;
  await call("POST", "/api/enter", {}, seat(i));
  await call("POST", "/api/seal", { bag: i < 5 ? 2 : 1 }, seat(i));
  await call("POST", "/api/avatar", { avatar: { s: i % 6, h: (i * 3) % 20, c: i % 6, g: 0, b: i % 5, m: 0, o: i % 9 } }, seat(i));
  await call("POST", "/api/commit", { play: true }, seat(i));
}
await call("POST", "/api/host/reveal", {}, host);
for (let i = 0; i < 16; i++) await call("POST", "/api/seen", {}, seat(i));
const at = (n) => numOf.indexOf(n);
import fs from "node:fs"; fs.mkdirSync(SH, { recursive: true });
const started = await call("POST", "/api/host/puzzle", { next: true, kind: "laser" }, host);
ok("the GM starts The Laser Vault", started.ok === true);

// ---- the server ----
const v0 = await call("GET", "/api/puzzle", null, seat(at(2)));
ok("three vaults, 5x5 with 3 mirrors, 6x6 with 4, 8x8 with 7; up to 21 coins", v0.type === "laser" && v0.levels.map((l) => l.n + "/" + l.k).join(" ") === "5/3 6/4 8/7" && v0.at === 0 && v0.reward === 21 && v0.bonus.coins === 5);
ok("no mirrors in a player's view before their try", v0.levels.every((l) => l.done === null) && !/"mirrors"\s*:/.test(JSON.stringify(v0)));
ok("the next vault cannot be played first", (await call("POST", "/api/puzzle/laser", { p: 0, lv: 1, no: v0.no }, seat(at(2)))).http === 409);
const real = [];
let v2 = v0;
for (let lv = 0; lv < 3; lv++) {
  const n = v0.levels[lv].n, k = v0.levels[lv].k;
  for (let p = 0; p < 4 * n; p++) v2 = await call("POST", "/api/puzzle/laser", { p, lv, no: v0.no }, seat(at(2)));
  if (lv === 0) ok("firing all 20 turrets of the 5x5 counts 10 shots: a laser seen from either end is charged once", v2.levels[0].shots.length === 10);
  const wrong = await call("POST", "/api/puzzle/crack", { marks: [...Array(k).keys()].map((c) => ({ r: 0, c, t: "/" })), lv, no: v0.no }, seat(at(2)));
  if (lv === 0) ok("a wrong crack pays nothing, shows that vault's mirrors, and opens the next vault", wrong.right === false && wrong.levels[0].done.coins === 0 && wrong.levels[0].done.mirrors.length === 3 && wrong.at === 1 && wrong.levels[1].done === null && !("mirrors" in (wrong.levels[1].done || {})));
  real.push(wrong.levels[lv].done.mirrors);
  v2 = wrong;
}
ok("all three played: no bonus after a miss, and the run is over", v2.at === 3 && v2.bonus.got === false && v2.solved === false && (await call("POST", "/api/puzzle/laser", { p: 0, lv: 2, no: v0.no }, seat(at(2)))).http === 409);
const v3 = await call("GET", "/api/puzzle", null, seat(at(3)));
ok("the next player has the same three vaults, untouched", v3.no === v0.no && v3.at === 0 && v3.levels[0].shots.length === 0);

// ---- a player on a phone ----
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const phone = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const errs = [];
const page = await (await browser.createBrowserContext()).newPage();
page.on("pageerror", (e) => errs.push(e.message));
await page.setViewport(phone);
await page.setCookie({ name: "dp_seat", value: tokens[at(1)], url: BASE });
const open = async (path) => { await page.goto(BASE + path, { waitUntil: "networkidle0" }); await sleep(1600); };
const st = () => page.evaluate(() => (window.DP_LASER_STATE ? window.DP_LASER_STATE() : null));
const click = (sel) => page.evaluate((s) => { const el = document.querySelector(s); el.dispatchEvent(new MouseEvent("click", { bubbles: true })); return true; }, sel);
const coins0 = (await call("GET", "/api/hall", null, seat(at(1)))).coins;
await open("/?go=puzzle&notype=1");
ok("the film plays by itself the first time", await page.evaluate(() => { const f = document.querySelector(".lv-film"); return !!f && !f.hidden && /Mr\. Crane/.test(f.textContent); }));
for (let i = 0; i < 6; i++) { await click(".lv-filmnext"); await sleep(120); }
await sleep(1800);
ok("the film shows the three vaults, their best pay and the bonus", await page.evaluate(() => { const t = document.querySelector(".lv-film").textContent; return /Three vaults a day/.test(t) && document.querySelectorAll(".lv-film .lv-vault").length === 3 && /\+8/.test(t) && /crack all three/i.test(t); }));
await page.screenshot({ path: SH + "/1-film-vaults.png" });
await click(".lv-x"); await sleep(500);
ok("along the top: three vaults and the bonus; the first is open, the others locked", (await page.$$(".lv-lvl")).length === 3 && !!(await page.$(".lv-lvl.on[data-lvl='0']")) && (await page.$$(".lv-lvl.locked")).length === 2 && !!(await page.$(".lv-bonus")));
ok("vault 1: 20 turrets, 25 tiles, waiting for 3 mirrors", (await page.$$(".lv-board.live .lv-tur")).length === 20 && (await page.$$(".lv-board.live .lv-tile")).length === 25 && /3\s*to place/i.test(await page.$eval(".lv-crack", (e) => e.textContent)));
ok("the vault reaches the screen's edges and nothing scrolls sideways", await page.evaluate(() => { const r = document.querySelector(".lv").getBoundingClientRect(); return r.left <= 0 && r.right >= innerWidth && document.documentElement.scrollWidth <= innerWidth; }));
await page.screenshot({ path: SH + "/2-vault1.png" });
await click('.lv-board.live .lv-tur[data-port="2"]'); await sleep(1700);
ok("a turret fires: one shot, kept by the server", (await st()).shots === 1 && (await call("GET", "/api/puzzle", null, seat(at(1)))).levels[0].shots.length === 1);
const out = (await call("GET", "/api/puzzle", null, seat(at(1)))).levels[0].shots[0].out;
await click('.lv-board.live .lv-tur[data-port="' + out + '"]'); await sleep(900);
ok("firing the far end of a laser already seen is free", (await st()).shots === 1);
const crackLevel = async (lv, ports) => {
  for (const p of ports) { await click('.lv-board.live .lv-tur[data-port="' + p + '"]'); await sleep(1500); }
  for (const m of real[lv]) { await click('.lv-board.live .lv-tile[data-cell="' + m.r + "," + m.c + '"]'); await sleep(110); if (m.t === "\\") { await click('.lv-board.live .lv-mir[data-cell="' + m.r + "," + m.c + '"]'); await sleep(110); } }
  const s = await st();
  await click(".lv-crack"); await sleep(400);
  const sheet = await page.$eval(".lv-confirm", (e) => e.textContent);
  await click(".lv-yes"); await sleep(5600);
  return { s, sheet };
};
const r1 = await crackLevel(0, [7, 12]);
ok("vault 1: every shot explained, cracked, coins on the end card, a button to vault 2", r1.s.explains.every(Boolean) && await page.evaluate(() => { const e = document.querySelector(".lv-end"); return !e.hidden && e.classList.contains("win") && /Vault 2 · 6×6/.test(e.textContent); }));
await page.screenshot({ path: SH + "/3-vault1-won.png" });
await click(".lv-next"); await sleep(600);
ok("vault 2: 24 turrets, 36 tiles, 4 mirrors; vault 1 marked won", (await page.$$(".lv-board.live .lv-tur")).length === 24 && (await page.$$(".lv-board.live .lv-tile")).length === 36 && !!(await page.$(".lv-lvl.won[data-lvl='0']")));
await crackLevel(1, [0, 9, 14]);
await click(".lv-next"); await sleep(600);
ok("vault 3: 32 turrets, 64 tiles, 7 mirrors", (await page.$$(".lv-board.live .lv-tur")).length === 32 && (await page.$$(".lv-board.live .lv-tile")).length === 64);
const r3 = await crackLevel(2, [0, 9, 14, 20]);
ok("before the last try, the sheet shows the bonus at stake", /\+5 bonus/i.test(r3.sheet));
ok("all three cracked: the end card adds them up with the bonus", await page.evaluate(() => { const e = document.querySelector(".lv-end"); return e.classList.contains("final") && document.querySelectorAll(".lv-sum").length === 4 && !!document.querySelector(".lv-sum.bonus.won") && /Today/.test(e.textContent); }));
await page.screenshot({ path: SH + "/4-all-three.png", fullPage: true });
const after = await call("GET", "/api/puzzle", null, seat(at(1)));
const earned = after.levels.reduce((a, l) => a + l.done.coins, 0) + 5;
ok("the server agrees: all three right, bonus paid, solved", after.at === 3 && after.levels.every((l) => l.done.right) && after.bonus.got && after.solved);
ok("the balance grew by the three vaults plus the bonus (" + earned + ")", (await call("GET", "/api/hall", null, seat(at(1)))).coins - coins0 === earned);
await open("/?go=puzzle&notype=1");
ok("after a reload the day's result stays, with no film", await page.evaluate(() => { const e = document.querySelector(".lv-end"); const f = document.querySelector(".lv-film"); return !!e && !e.hidden && e.classList.contains("final") && (!f || f.hidden); }));
await click(".lv-lvl[data-lvl='0']"); await sleep(500);
ok("tapping a finished vault shows its reveal again", (await page.$$(".lv-board.live .lv-tur")).length === 20 && await page.evaluate(() => document.querySelector(".lv-board.live").classList.contains("cleared")));
// ---- the GM's table ----
const act = await call("GET", "/api/host/activity", null, host);
const mine = act.puzzle.players.find((p) => p.n === 1), theirs = act.puzzle.players.find((p) => p.n === 2);
ok("the GM sees each vault, its shots and coins, and the bonus", act.puzzle.title === "The Laser Vault" && /5×5 \+\d in \d+ · 6×6 \+\d in \d+ · 8×8 \+\d in \d+ · bonus \+5/.test(mine.answer) && /5×5 ✗ after 10 · 6×6 ✗ after 12 · 8×8 ✗ after 16$/.test(theirs.answer));
// ---- everyone is told ----
const hall = await call("GET", "/api/hall", null, seat(at(5)));
ok("every player has the new-puzzle notice on their bell", hall.notices.some((x) => x.kind === "newpz" && x.today) && hall.puzzle.title === "The Laser Vault");
ok("no page errors", errs.length === 0);
if (errs.length) console.log(errs);
await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
