// The GM's console once Game 1 is over: Game 2 on top (who has set their traps), Game 1 folded into an archive.
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", SH = process.env.SH || "/tmp/con";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (label, cond) => { console.log((cond ? "PASS  " : "FAIL  ") + label); if (!cond) failed++; };
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); return Object.assign(await r.json().catch(() => ({})), { http: r.status, cookie: r.headers.get("set-cookie") }); };
const login = await call("POST", "/api/host/login", { passphrase: "lantern-walk-seven" });
const host = { Cookie: login.cookie.split(";")[0] };
const NAMES = ["Asha", "Ben", "Chidi", "Dara", "Eli", "Farah", "Gus", "Hana", "Ivo", "Jun", "Kavi", "Lena", "Milo", "Nia", "Omar", "Pia"];
await call("POST", "/api/host/invites", { names: NAMES }, host);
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
const at = (n) => numOf.indexOf(n); // the seat of player n

// a fresh console, before Game 1: its panels are in the open and there is no archive of it
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const phone = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const openHost = async () => {
  const page = await (await browser.createBrowserContext()).newPage();
  page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message)); page.on("console", (m) => { if (m.type() === "error") page.errs.push(m.text()); });
  await page.setViewport(phone);
  await page.setCookie({ name: "dp_host", value: host.Cookie.split("=")[1], url: BASE });
  await page.goto(BASE + "/host", { waitUntil: "networkidle0" }); await sleep(2500);
  return page;
};
const where = (page) => page.evaluate(() => ({
  nightIn: document.getElementById("night-panel").parentNode.id, activeIn: document.getElementById("active-panel").parentNode.id,
  archHidden: document.getElementById("g1-archive").hidden, archOpen: document.getElementById("g1-archive").open,
  order: [...document.querySelectorAll("#console > section, #console > details")].map((e) => e.id),
  summary: document.getElementById("summary").innerText.replace(/\s+/g, " "), armHidden: document.getElementById("treasury-arm").hidden,
}));
let hp = await openHost();
let w = await where(hp);
ok("before Game 1 is over, its panels are in the open and nothing is archived", w.nightIn === "console" && w.activeIn === "console" && w.archHidden && /Invited/i.test(w.summary) && !w.armHidden);
ok("and Game 2 waits below the estate, not on top", w.order.indexOf("g2-panel") > w.order.indexOf("gm-panel"));
await hp.close();

// Game 1, played to its end. Player 11 never plays, so they are clearly last.
await call("POST", "/api/host/night/start", { game: "ladder" }, host);
for (let stage = 1; stage <= 5; stage++) {
  for (let i = 0; i < 16; i++) {
    if (i === at(11)) continue;
    const v = await call("GET", "/api/night", null, seat(i));
    const hand = v.hand.slice().sort(() => Math.random() - 0.5);
    await call("POST", "/api/night/seal", { plays: v.opponents[stage - 1].map((opp, k) => ({ opp, card: hand[k] })) }, seat(i));
  }
  await call("POST", "/api/host/night/stage", {}, host);
}
const end = await call("GET", "/api/night", null, seat(at(1)));
ok("Game 1 is over and Player 11 is out", end.status === "done" && end.result.out === 11);
for (let i = 0; i < 16; i++) { const r = await call("POST", "/api/move", { r: "hall", x: 30 + i * 2, y: 44 }, seat(i)); if (r.http !== 200) console.log("move failed", r.error); }

// Game 2: some have set every trap, some bought and left them in hand, some bought nothing
const coinsOf = async (n) => (await call("GET", "/api/hall", null, seat(at(n)))).coins;
const setCoins = async (n, want) => { const have = await coinsOf(n); if (want !== have) await call("POST", "/api/host/coins", { number: n, amount: want - have }, host); };
const buy = async (n, kinds) => { for (const kind of kinds) { const r = await call("POST", "/api/traps/buy", { kind }, seat(at(n))); if (r.http !== 200) console.log("buy failed", n, kind, r.error); } };
const place = async (n, count, reshape) => {
  const z = await call("GET", "/api/maze", null, seat(at(n)));
  let g = z.g;
  if (reshape) { const i = [...g].findIndex((ch, k) => ch === "1" && k % 6 > 0 && k % 6 < 5 && k > 5 && k < 30); g = g.slice(0, i) + "0" + g.slice(i + 1); }
  const free = [];
  for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) if (g[r * 6 + c] === "0" && !(r === 2 && c === 0) && !(r === 3 && c === 5)) free.push([r, c]);
  const t = z.owned.slice(0, count).map((k, i) => ({ r: free[i * 2 + 1][0], c: free[i * 2 + 1][1], k }));
  const r = await call("POST", "/api/maze", { g, t }, seat(at(n)));
  if (r.http !== 200) console.log("place failed", n, r.error);
};
const PLAN = {
  1: [["glue", "pit", "fog"], 3, true], 4: [["door"], 1, false], 6: [["spin", "glue"], 2, true], 9: [["decoy", "pit"], 2, true], 13: [["fog"], 1, false], 16: [["glue", "glue", "pit"], 3, true],
  2: [["pit", "fog", "door"], 1, true], 7: [["glue", "spin"], 0, false], 14: [["decoy"], 0, true],
};
const LEFT = { 3: 7, 5: 2, 8: 11, 10: 0, 12: 4, 15: 1 };
for (const n of Object.keys(PLAN).map(Number)) { await setCoins(n, 20); await buy(n, PLAN[n][0]); }
for (const n of Object.keys(LEFT).map(Number)) await setCoins(n, LEFT[n]);
// the workshop deals every zone the first time the console looks
await call("GET", "/api/host/activity", null, host);
for (const n of Object.keys(PLAN).map(Number)) if (PLAN[n][1] || PLAN[n][2]) await place(n, PLAN[n][1], PLAN[n][2]);

// three players are in the estate right now
const players = [];
for (const n of [1, 7, 10]) {
  const page = await (await browser.createBrowserContext()).newPage();
  await page.setViewport(phone);
  await page.setCookie({ name: "dp_seat", value: tokens[at(n)], url: BASE });
  await page.goto(BASE + "/?notype=1", { waitUntil: "networkidle0" });
  players.push(page);
}
await sleep(2500);

hp = await openHost();
w = await where(hp);
ok("once Game 1 is over, Game 2 is the first panel on the console", w.order[0] === "summary" && w.order[1] === "g2-panel");
ok("Game 1 (the ladder, who was active) is folded into a closed archive at the foot", w.nightIn === "g1-archive" && w.activeIn === "g1-archive" && !w.archHidden && !w.archOpen && w.order.indexOf("g1-archive") === w.order.length - 2);
ok("the strip on top counts Game 2: 15 in, 6 set, 3 not placed, 6 with none", /15 Players in Game 2/i.test(w.summary) && /6 Traps set/i.test(w.summary) && /3 Bought, not placed/i.test(w.summary) && /6 No traps bought/i.test(w.summary));
ok("the treasury no longer offers to open 'when stage 1 closes'", w.armHidden);
const rows = await hp.$$eval("#g2-box .g2-row", (els) => els.map((e) => ({ cls: e.className.replace("g2-row ", ""), text: e.innerText.replace(/\s+/g, " "), on: e.querySelector(".g2-face").classList.contains("on") })));
const row = (n) => rows.find((r) => r.text.startsWith("Player " + n + " "));
ok("every player still in the game has a row, and the player who is out has none", rows.length === 15 && !row(11));
ok("those who still have traps in hand come first, then those with none, then those who are done", rows.slice(0, 3).every((r) => r.cls === "part") && rows.slice(3, 9).every((r) => r.cls === "none") && rows.slice(9).every((r) => r.cls === "done"));
ok("a player who placed everything reads as set, with the traps named", row(1).cls === "done" && /All 3 traps placed: /.test(row(1).text) && /Hedges changed/.test(row(1).text) && /Traps set/i.test(row(1).text));
ok("a player with traps still in hand reads as not placed, with what is left", row(2).cls === "part" && /1 of 3 placed\. Still in hand: /.test(row(2).text) && row(7).cls === "part" && /0 of 2 placed/.test(row(7).text));
ok("a player with no traps shows the coins they hold, and whether they can afford one", row(3).cls === "none" && /No traps bought\. Holds 7 coins\./.test(row(3).text) && /Holds 0 coins, not enough for any trap/.test(row(10).text) && /Holds 1 coin, not enough/.test(row(15).text));
ok("who is in the estate right now is marked", row(1).on && row(7).on && row(10).on && !row(3).on && /Online now/.test(row(7).text) && /Last online /.test(row(3).text));
const ctl = await hp.$eval("#g2-box .g2-ctl", (e) => e.innerText.replace(/\s+/g, " "));
ok("the shop, the workshop, the locks and the link are in the same panel", /The shop is open/.test(ctl) && /The workshop is open/.test(ctl) && /Lock the traps in/.test(ctl) && /Lock the mazes/.test(ctl) && ctl.includes("/?go=maze") && /Copy who is still missing/.test(ctl));
ok("every zone is one tap away: fifteen in the maze, and the one left by the player who is out", (await hp.$eval("#g2-box details[data-k=zones] summary", (e) => e.innerText)) === "See every zone (15 in the maze)" && (await hp.$$("#g2-box .mz-card")).length === 16 && (await hp.$$("#g2-box .mz-card.out")).length === 1);
ok("the old trap and workshop panels are gone", !(await hp.$("#traps-panel")) && !(await hp.$("#maze-panel")));
await hp.screenshot({ path: SH + "/1-top.png" });
await hp.screenshot({ path: SH + "/full.png", fullPage: true });
await (await hp.$("#g2-panel")).screenshot({ path: SH + "/2-g2-panel.png" });
// copying who is missing
await hp.evaluate(() => { window.__copied = ""; Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: (t) => { window.__copied = t; return Promise.resolve(); } } }); });
await hp.evaluate(() => document.querySelector('[data-maze="who"]').click()); await sleep(300);
const copied = await hp.evaluate(() => window.__copied);
ok("the names still missing can be copied in one tap", /^Bought traps but have not placed them all: Player 2 \(Ben\), Player 7 \(/.test(copied) || /Bought traps but have not placed them all: Player \d+ \(/.test(copied) && /No traps bought yet: Player \d+ \(/.test(copied));
console.log("copied:", copied);

// locking the traps from here still works
hp.on("dialog", (d) => d.accept());
await hp.evaluate(() => document.querySelector('#g2-box [data-traps="lock"]').click()); await sleep(1500);
ok("the traps can be locked from the panel", /Traps are locked in/.test(await hp.$eval("#g2-box .g2-ctl", (e) => e.innerText)) && (await call("GET", "/api/host/activity", null, host)).traps.locked === true);
await hp.evaluate(() => document.querySelector('#g2-box [data-traps="lock"]').click()); await sleep(1500);
// the zones, opened; and they stay open when the page refreshes itself
await hp.evaluate(() => { document.querySelector("#g2-box details[data-k=zones]").open = true; }); await sleep(300);
await (await hp.$("#g2-box details[data-k=zones]")).screenshot({ path: SH + "/3-zones.png" });
// the archive opens to the ladder as it was
await hp.evaluate(() => { const a = document.getElementById("g1-archive"); a.open = true; a.scrollIntoView({ block: "start" }); }); await sleep(600);
const arch = await hp.$eval("#g1-archive", (e) => e.innerText.replace(/\s+/g, " "));
ok("opened, the archive still holds the ladder's result and who was active", /Game 1: The Ladder is over\. Player 11 . Kavi is out|Game 1: The Ladder is over\. Player 11/.test(arch) && /Who is active/i.test(arch));
await hp.screenshot({ path: SH + "/4-archive-open.png" });
await hp.evaluate(() => { document.getElementById("g1-archive").open = false; window.scrollTo(0, document.body.scrollHeight); }); await sleep(500);
await hp.screenshot({ path: SH + "/5-foot.png" });
ok("no script errors on the console", hp.errs.length === 0);
if (hp.errs.length) console.log(hp.errs);
await browser.close();
console.log(failed ? failed + " FAILED" : "ALL PASSED");
process.exit(failed ? 1 : 0);
