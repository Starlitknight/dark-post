// The Laser Vault in the puzzle room, on a phone: the film plays once by itself, turrets fire, a repeat shot is free,
// mirrors go down, the one try, the reveal, the coins, and the vault staying cracked after a reload. Every player has the
// same vault, and its mirrors never reach a player before their try is spent. Start from an empty local database, DP_TEST=1.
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
ok("an 8 by 8 vault with 7 mirrors, up to 5 coins", v0.type === "laser" && v0.n === 8 && v0.k === 7 && v0.reward === 5);
ok("no mirrors in a player's view before their try", v0.done === null && !/"mirrors"\s*:/.test(JSON.stringify(v0)));
let v2 = v0;
for (let p = 0; p < 32; p++) v2 = await call("POST", "/api/puzzle/laser", { p, no: v0.no }, seat(at(2)));
ok("firing all 32 turrets counts 16 shots: a laser seen from either end is not charged again", v2.shots.length === 16);
const wrong = await call("POST", "/api/puzzle/crack", { marks: [0, 1, 2, 3, 4, 5, 6].map((c) => ({ r: 0, c: c, t: "/" })), no: v0.no }, seat(at(2)));
ok("a wrong crack pays nothing and shows the real mirrors", wrong.right === false && wrong.done && wrong.done.coins === 0 && wrong.done.mirrors.length === 7);
const real = wrong.done.mirrors;
const v3 = await call("GET", "/api/puzzle", null, seat(at(3)));
ok("the next player has the same vault, untouched", v3.no === v0.no && v3.shots.length === 0 && v3.done === null);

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
await open("/?go=puzzle&notype=1");
ok("the film plays by itself the first time", await page.evaluate(() => { const f = document.querySelector(".lv-film"); return !!f && !f.hidden && /Mr\. Crane/.test(f.textContent) && /8×8 · 7 mirrors/.test(f.textContent); }));
await sleep(1800);
await page.screenshot({ path: SH + "/1-film.png" });
await click(".lv-x"); await sleep(500);
ok("the vault: 32 turrets, 64 tiles, the coin ladder, the crack button waiting for 7 mirrors", (await page.$$(".lv-board.live .lv-tur")).length === 32 && (await page.$$(".lv-board.live .lv-tile")).length === 64 && (await page.$$(".lv-stack")).length === 4 && /7\s*to place/i.test(await page.$eval(".lv-crack", (e) => e.textContent)));
ok("the vault reaches the screen's edges and nothing scrolls sideways", await page.evaluate(() => { const r = document.querySelector(".lv").getBoundingClientRect(); return r.left <= 0 && r.right >= innerWidth && document.documentElement.scrollWidth <= innerWidth; }));
await page.screenshot({ path: SH + "/2-vault.png" });
await click('.lv-board.live .lv-tur[data-port="21"]'); await sleep(1700);
let s = await st();
ok("a turret fires: one shot, kept by the server", s.shots === 1 && (await call("GET", "/api/puzzle", null, seat(at(1)))).shots.length === 1);
const out = (await call("GET", "/api/puzzle", null, seat(at(1)))).shots[0].out;
await click('.lv-board.live .lv-tur[data-port="' + out + '"]'); await sleep(900);
ok("firing the far end of a laser already seen is free", (await st()).shots === 1 && (await call("GET", "/api/puzzle", null, seat(at(1)))).shots.length === 1);
for (const p of [2, 9, 13, 27]) { await click('.lv-board.live .lv-tur[data-port="' + p + '"]'); await sleep(1500); }
s = await st();
const shots = s.shots;
ok("more shots, each with its chip", shots >= 4 && (await page.$$(".lv-chip[data-shot]")).length === shots);
await page.screenshot({ path: SH + "/3-shots.png" });
// the real mirrors, tapped into place: once for "/", twice for "\"
for (const m of real) { await click('.lv-board.live .lv-tile[data-cell="' + m.r + "," + m.c + '"]'); await sleep(120); if (m.t === "\\") { await click('.lv-board.live .lv-mir[data-cell="' + m.r + "," + m.c + '"]'); await sleep(120); } }
s = await st();
ok("seven mirrors down, every shot explained, the crack button open", s.marks.length === 7 && s.explains.every(Boolean) && !(await page.$eval(".lv-crack", (e) => e.disabled)));
await click(".lv-crack"); await sleep(400);
ok("the one try asks first: shots explained and the coins at stake", /shots explained/i.test(await page.$eval(".lv-confirm", (e) => e.textContent)) && /One try/i.test(await page.$eval(".lv-confirm", (e) => e.textContent)));
await page.screenshot({ path: SH + "/4-confirm.png" });
const before = (await call("GET", "/api/hall", null, seat(at(1)))).me;
await click(".lv-yes"); await sleep(5200);
const pay = shots <= 11 ? 5 : shots <= 13 ? 3 : shots <= 15 ? 2 : 1;
ok("cracked: the smoke clears, the end card shows the coins", await page.evaluate((pay) => { const e = document.querySelector(".lv-end"); return !!e && !e.hidden && e.classList.contains("win") && e.textContent.includes("+" + pay) && document.querySelector(".lv-board.live").classList.contains("cleared"); }, pay));
await page.screenshot({ path: SH + "/5-cracked.png" });
const after = await call("GET", "/api/puzzle", null, seat(at(1)));
ok("the server agrees: solved, paid " + pay, after.solved === true && after.done.coins === pay);
await open("/?go=puzzle&notype=1");
ok("after a reload the vault stays cracked, with no film", await page.evaluate(() => { const e = document.querySelector(".lv-end"); const f = document.querySelector(".lv-film"); return !!e && !e.hidden && (!f || f.hidden); }));
// ---- the GM's table ----
const act = await call("GET", "/api/host/activity", null, host);
const mine = act.puzzle.players.find((p) => p.n === 1), theirs = act.puzzle.players.find((p) => p.n === 2);
ok("the GM sees who cracked it and in how many shots", act.puzzle.title === "The Laser Vault" && /Cracked in \d+ shots, \+\d/.test(mine.answer) && /Wrong after 16 shots/.test(theirs.answer));
// ---- everyone is told ----
const hall = await call("GET", "/api/hall", null, seat(at(5)));
ok("every player has the new-puzzle notice on their bell", hall.notices.some((x) => x.kind === "newpz" && x.today) && hall.puzzle.title === "The Laser Vault");
ok("no page errors", errs.length === 0);
if (errs.length) console.log(errs);
await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
