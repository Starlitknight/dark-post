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
ok("who is in the estate right now is marked", row(1).on && row(7).on && row(10).on && !row(3).on && /Online now/.test(row(7).text) && /Last active /.test(row(3).text));
// what changed, and when: the row says when the zone was last saved and the last thing done at the shop
ok("a row says when the zone was last saved and what was last done at the shop", /Zone last saved today \d+:\d\d [AP]M · Shop: bought Fog bomb, today \d+:\d\d [AP]M/.test(row(1).text) && /Zone never changed · Shop: bought Spinner, today/.test(row(7).text) && /Zone never changed$/.test(row(3).text.trim()));
ok("the shop log is folded away until the GM wants it", await hp.$eval("#g2-box details[data-k=shoplog]", (d) => !d.open));
await hp.evaluate(() => { document.querySelector("#g2-box details[data-k=shoplog]").open = true; }); await sleep(200);
await hp.evaluate(() => document.querySelector("#g2-box details[data-k=shoplog]").scrollIntoView({ block: "start" })); await sleep(200);
await hp.screenshot({ path: SH + "/2c-shop-log.png" });
const shopLog = await hp.$$eval("#g2-box details[data-k=shoplog] .g2-logrow", (els) => els.map((e) => e.innerText.replace(/\s+/g, " ")));
ok("the shop's whole log is one tap away, latest first: who bought what, and when", (await hp.$eval("#g2-box details[data-k=shoplog] summary", (e) => e.innerText)) === "Trap shop log (latest 18)" && shopLog.length === 18 && /^today \d+:\d\d [AP]M Player 16 · .* bought Pitfall \(\u22124\)$/.test(shopLog[0]) && /Player 1 · .* bought Glue \(\u22123\)$/.test(shopLog[17]));
await hp.evaluate(() => { document.querySelector("#g2-box details[data-k=shoplog]").open = false; }); await sleep(150);
// a player sent straight to the workshop never walks a step: saving a zone, or returning a trap, still counts as being here
const before16 = (await call("GET", "/api/host/activity", null, host)).ready.find((p) => p.n === 16);
await sleep(1100);
const back16 = await call("POST", "/api/traps/return", { i: 0 }, seat(at(16)));
const z16 = await call("GET", "/api/maze", null, seat(at(16)));
const after16 = (await call("GET", "/api/host/activity", null, host)).ready.find((p) => p.n === 16);
ok("returning a trap takes it out of the zone, and the console says who did it and when", back16.http === 200 && z16.t.length === 2 && before16.set.length === 3 && after16.set.length === 2 && after16.bought.length === 2 && after16.shop.back === true && after16.shop.kind === "glue" && after16.shop.at > before16.shop.at && after16.seen >= after16.shop.at && after16.seen > before16.seen);
await buy(16, ["glue"]); await place(16, 3, false);
const again16 = (await call("GET", "/api/host/activity", null, host)).ready.find((p) => p.n === 16);
ok("and back as it was: three traps placed, the zone saved later than before", again16.set.length === 3 && again16.at > before16.at && again16.seen >= again16.at);
const ctl = await hp.$eval("#g2-box .g2-ctl", (e) => e.innerText.replace(/\s+/g, " "));
ok("the shop, the workshop, the locks and the link are in the same panel", /The shop is open/.test(ctl) && /The workshop is open/.test(ctl) && /Lock the traps in/.test(ctl) && /Lock the mazes/.test(ctl) && ctl.includes("/?go=maze") && /Copy who is still missing/.test(ctl));
ok("every zone is one tap away: fifteen in the maze, the GM's own, and the one left by the player who is out", (await hp.$eval("#g2-box details[data-k=zones] summary", (e) => e.innerText)) === "See every zone (15 in the maze, and yours)" && (await hp.$$("#g2-box .mz-card")).length === 17 && (await hp.$$("#g2-box .mz-card.out")).length === 1 && (await hp.$$("#g2-box .mz-card.gm")).length === 1);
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
// ---- the GM's own zone: the last of the maze ----
const act0 = await call("GET", "/api/host/activity", null, host);
ok("the GM has a zone of their own: designed, ten squares by ten, with all twelve traps set", !!act0.maze.gm && act0.maze.gm.g.length === 103 && act0.maze.gm.g.endsWith("@90") && act0.maze.gm.t.length === 12 && act0.maze.gm.supply.length === 12 && act0.maze.zones.every((z) => z.g !== act0.maze.gm.g));
ok("no player is sent it", !JSON.stringify(await call("GET", "/api/hall", null, seat(at(1)))).includes(act0.maze.gm.g) && (await call("GET", "/api/maze", null, seat(at(1)))).g !== act0.maze.gm.g);
const sq = (r, c) => hp.evaluate((r, c) => { const b = document.querySelector("#mz-mount #mz-svg").getBoundingClientRect(); const v = document.querySelector("#mz-mount #mz-svg").viewBox.baseVal, VB = { x: v.x, y: v.y, w: v.width, h: v.height }; return { x: b.left + (c * 60 + 30 - VB.x) / VB.w * b.width, y: b.top + (r * 60 + 30 - 7 - VB.y) / VB.h * b.height }; }, r, c);
const tapSq = async (r, c) => { const pt = await sq(r, c); await hp.touchscreen.tap(pt.x, pt.y); await sleep(300); };
const over = () => hp.evaluate(() => { const o = document.getElementById("mz-over"); return !!o && !o.hidden; });
await hp.evaluate(() => document.querySelector('#g2-box [data-gm="edit"]').click()); await sleep(900);
ok("Build your zone opens the builder over the console, in words for the GM", (await over()) && (await hp.$eval("#mz-mount .ts-head h2", (e) => e.textContent)) === "Build the last zone" && /ten squares by ten/.test(await hp.$eval("#mz-mount .ts-head p", (e) => e.textContent)));
await hp.evaluate(() => document.querySelector('#mz-mount [data-mz="trap"]').click()); await sleep(300);
ok("all six traps are there, every one already set, with nothing to buy", (await hp.$$eval("#mz-mount .mz-item", (els) => els.map((e) => e.querySelector("span").textContent).join("|"))) === Array(6).fill("all set").join("|") && !(await hp.$("#mz-mount .mz-shop")));
ok("the builder shows the whole of the big zone at once", (await hp.$eval("#mz-mount #mz-svg", (e) => e.getAttribute("viewBox"))) === "-24 -38 648 662" && /10 by 10/.test(await hp.$eval("#mz-mount #mz-svg", (e) => e.getAttribute("aria-label"))) && (await hp.$$('#mz-mount #mz-svg svg[viewBox="0 0 44 44"]')).length === 12);
const way = await hp.evaluate((g) => window.MAZE.route(window.MAZE.parse(g)), act0.maze.gm.g);
await hp.evaluate(() => document.querySelector("#mz-mount .mz-board").scrollIntoView({ block: "center" })); await sleep(300);
const pit0 = act0.maze.gm.t.find((t) => t.k === "pit");
await tapSq(pit0.r, pit0.c); // a finger on a set trap picks it up
ok("tapping a trap on the big board picks that one up", (await hp.$eval('#mz-mount .mz-item[data-k="pit"] span', (e) => e.textContent)) === "1 to set" && (await hp.$$('#mz-mount #mz-svg svg[viewBox="0 0 44 44"]')).length === 11);
await hp.evaluate(() => document.querySelector("#mz-mount .mz-board").scrollIntoView({ block: "center" })); await sleep(300);
await tapSq(way[2][0], way[2][1]); await sleep(1300);
let gmNow = (await call("GET", "/api/host/activity", null, host)).maze.gm;
ok("a trap the GM moves is saved on the server", gmNow.t.length === 12 && gmNow.t.filter((t) => t.k === "pit").some((t) => t.r === way[2][0] && t.c === way[2][1]) && !gmNow.t.some((t) => t.r === pit0.r && t.c === pit0.c));
ok("and the GM cannot set more than two of a kind", (await call("POST", "/api/host/maze/zone", { g: gmNow.g, t: [0, 1, 2].map((i) => ({ r: way[i + 1][0], c: way[i + 1][1], k: "door" })) }, host)).http === 400);
await hp.evaluate(() => window.scrollTo(0, 0)); await hp.evaluate(() => { document.getElementById("mz-over").scrollTop = 0; }); await sleep(300);
await hp.screenshot({ path: SH + "/6-gm-zone.png" });
ok("the button under the board offers the designed zone back", (await hp.$eval('#mz-mount [data-mz="auto"]', (e) => e.textContent)) === "Put the designed zone back");
await hp.evaluate(() => document.querySelector('#mz-mount [data-mz="auto"]').click()); await sleep(1500);
gmNow = (await call("GET", "/api/host/activity", null, host)).maze.gm;
ok("and it comes back as designed, traps and all", gmNow.g === act0.maze.gm.g && JSON.stringify(gmNow.t) === JSON.stringify(act0.maze.gm.t) && (await hp.$$('#mz-mount #mz-svg svg[viewBox="0 0 44 44"]')).length === 12);
await hp.evaluate(() => document.getElementById("mz-close").click()); await sleep(1500);
ok("Back returns to the console, which counts the traps", !(await over()) && /It has 12 traps set/.test(await hp.$eval("#g2-box .g2-test", (e) => e.innerText)));

// ---- the GM runs the maze exactly as a player will: the player's own screens, walked on the server ----
const act1 = await call("GET", "/api/host/activity", null, host);
const later = (ms) => call("POST", "/api/host/race/rig", { skew: ms }, host);
const testBox = () => hp.$eval("#g2-box .g2-test", (e) => e.innerText.replace(/\s+/g, " "));
const rv = () => hp.evaluate(() => window.DP_RACEVIEW.state());
const wtext = (sel) => hp.$eval("#walk-box " + sel, (e) => e.innerText.replace(/\s+/g, " ")).catch(() => "");
const box = () => hp.$eval("#mz-mount #mz-svg", (e) => e.getAttribute("viewBox"));
const wview = (q = "") => call("GET", "/api/host/walk" + q, null, host);
const routeOf = (g) => hp.evaluate((g) => window.MAZE.route(window.MAZE.parse(g)).slice(1), g);
const toBoard = async () => { await hp.evaluate(() => document.querySelector("#mz-mount .mz-board").scrollIntoView({ block: "center" })); await sleep(300); };
const reopen = async () => { await hp.close(); hp = await openHost(); hp.on("dialog", (d) => d.accept()); };
// the zone the GM is in, by its true way from where they stand, asked of the server: pulling free of glue, waiting out a pitfall
const gwalk = async (q = "") => {
  let v = await wview(q);
  const zone = v.owner ? (await call("GET", "/api/host/activity", null, host)).maze.zones.find((z) => z.n === v.owner) : act1.maze.gm, path = await routeOf(zone.g);
  let k = path.findIndex((sq) => sq[0] === v.me.r && sq[1] === v.me.c) + 1;
  for (let guard = 0; k < path.length && guard < 400; guard++) {
    const res = await call("POST", "/api/host/walk/step" + q, { r: path[k][0], c: path[k][1] }, host);
    if (res.http === 409 && /glue/.test(res.error)) { await later(4000); await call("POST", "/api/host/walk/pull" + q, { n: 60 }, host); continue; }
    if (res.http === 409 && /pitfall/.test(res.error)) { await later(21000); continue; }
    if (res.http !== 200) throw new Error("could not walk on: " + JSON.stringify(res).slice(0, 200));
    v = res; k = res.sprung === "door" ? 0 : k + 1;
  }
  return v;
};
ok("the console offers a run of the maze as a player, and none is under way", /Run the maze exactly as a player will\./.test(await testBox()) && /Every zone is dark to you, your own included\./.test(await testBox()) && (await hp.$eval('#g2-box [data-test="all"]', (e) => e.textContent)) === "Run the maze as a player (16 zones)" && !(await hp.$('#g2-box [data-test="again"]')) && act1.walk.state === "");
await hp.evaluate(() => document.querySelector('#g2-box [data-test="all"]').click()); await sleep(1500);
let wt = await wtext("#rc-ready");
ok("it opens on the start a player sees, under a flag that says it is a test", (await over()) && /^Test run · exactly what a player sees · not counted$/i.test(await hp.$eval("#mz-mount .ts-flag", (e) => e.innerText.replace(/\s+/g, " "))) && /16 zones, in the dark\./.test(wt) && /The clock runs inside a zone\. It does not stop if you leave the page\./.test(wt) && /The three fastest win 5, 3 and 1 coins\. The three slowest are out of the game\./.test(wt) && !/is your own/.test(wt));
ok("looking at the start begins nothing", (await wview()).state === "ready" && (await call("GET", "/api/host/activity", null, host)).walk.state === "");
await hp.screenshot({ path: SH + "/7-run-start.png" });
await hp.evaluate(() => document.querySelector('#walk-box [data-rn="next"]').click()); await sleep(1300);
let st = await rv();
ok("Enter zone 1: Player 1's zone, in the dark, as the server tells it", st.state === "zone" && st.i === 0 && st.owner === 1 && st.own === false && st.lit === 1.9 && st.traps.length === 0 && st.gates.length === 0 && JSON.stringify(st.me) === '{"r":2,"c":0}' && (await wtext("#rn-title")) === "ZONE 1 OF 16" && /Player 1.s zone/.test(await wtext("#rn-who")) && (await box()) === "-24 -38 408 422" && (await hp.$eval("#mz-mini", (e) => e.hidden)));
ok("the page holds only the squares the lantern has lit: nothing of the zone's traps or its way out", st.g.length === 36 && st.g !== act1.maze.zones[0].g.slice(0, 36) && !/"k":/.test(JSON.stringify(st)));
ok("there is no skipping a zone and no showing its traps: a player has neither", !(await hp.$('#mz-mount [data-rn="skip"]')) && !(await hp.$('#mz-mount [data-rn="reveal"]')) && !(await hp.$('#mz-mount [data-rn="unstick"]')));
const c0 = await wtext("#mz-clock"); await sleep(700);
ok("the clock is running", (await wtext("#mz-clock")) !== c0);
const way1 = await routeOf(act1.maze.zones[0].g);
await toBoard();
await tapSq(way1[0][0], way1[0][1]); await sleep(600);
st = await rv();
ok("a tap on a lit square is a step taken on the server", st.steps === 1 && (await wview()).steps === 1);
await hp.screenshot({ path: SH + "/8-run-zone1.png" });
ok("no player is told, the race is still closed, and nothing is locked", (await call("GET", "/api/race", null, seat(at(1)))).on === false && (await call("GET", "/api/hall", null, seat(at(1)))).race.on === false && (await call("GET", "/api/host/activity", null, host)).race.started === 0 && (await call("GET", "/api/host/activity", null, host)).maze.locked === false);
// leave in the middle of a zone: the clock runs on, and the console says so
await hp.evaluate(() => document.getElementById("mz-close").click()); await sleep(1500);
let tb = await testBox();
ok("back in the console mid-zone: it says where the run stands and that the clock is running", !(await over()) && /Your run: in zone 1 of 16, and the clock is running · \d+:\d\d\.\d/.test(tb) && (await hp.$eval('#g2-box [data-test="all"]', (e) => e.textContent)) === "Go back to your run" && (await hp.$eval('#g2-box [data-test="again"]', (e) => e.textContent)) === "Start again from zone 1");
await hp.evaluate(() => document.querySelector("#g2-box .g2-test").scrollIntoView({ block: "center" })); await sleep(300);
await hp.screenshot({ path: SH + "/8b-run-console.png" });
const ms0 = (await call("GET", "/api/host/activity", null, host)).walk.ms; await later(5000);
ok("the clock ran while the page was shut", (await call("GET", "/api/host/activity", null, host)).walk.ms >= ms0 + 5000);
// to the way out of zone 1, then back to the run: the gate a player sees
st = await gwalk();
ok("zone 1 run to its way out leaves the GM at a gate", st.state === "gate" && st.i === 0 && st.done.n === 1);
await reopen();
ok("the console: resting at a gate", /Your run: 1 of 16 zones done, resting at a gate/.test(await testBox()));
await hp.evaluate(() => document.querySelector('#g2-box [data-test="all"]').click()); await sleep(1500);
let tzText = await wtext("#rn-through");
ok("going back to the run shows the gate a player sees: the zone's time, the total, and the two choices", (await over()) && /Zone 1 complete/i.test(tzText) && /The clock is stopped\. It starts again when you continue\./.test(tzText) && (await hp.$$eval("#rn-through .tz-go button", (els) => els.map((e) => e.textContent).join("|"))) === "Continue to zone 2|Save progress and quit");
await hp.screenshot({ path: SH + "/9-run-gate.png" });
const held = (await wview()).totalMs; await later(30000);
ok("the clock stands still at the gate", (await wview()).totalMs === held);
await hp.evaluate(() => document.querySelector('#rn-through [data-rn="quit"]').click()); await sleep(1500);
ok("Save progress and quit goes back to the console, with the place kept on the server", !(await over()) && (await wview()).state === "gate");
// a player changes their zone: the GM is told the run is over the maze as it was
await place(2, 0, true);
await reopen();
ok("when a zone has changed since the GM set off, the console says so", /A zone has changed since you set off\. Start again to run the maze as it stands now\./.test(await testBox()));
await hp.evaluate(() => document.querySelector('#g2-box [data-test="again"]').click()); await sleep(1800);
ok("Start again asks first, then shows the start once more, with nothing kept", (await over()) && !!(await hp.$("#walk-box #rc-ready")) && (await wview()).state === "ready" && (await wview()).stale === false);
await hp.evaluate(() => document.querySelector('#walk-box [data-rn="quit"]').click()); await sleep(1500);
ok("Not now goes back to the console, and nothing about the run changed a zone", !(await over()) && !/Your run:/.test(await testBox()) && JSON.stringify((await call("GET", "/api/host/activity", null, host)).maze.zones.filter((z) => z.n !== 2)) === JSON.stringify(act1.maze.zones.filter((z) => z.n !== 2)));

// ---- one zone on its own: the last one, ten squares by ten, exactly as a runner meets it ----
await hp.evaluate(() => { document.querySelector("#g2-box details[data-k=zones]").open = true; }); await sleep(300);
await hp.evaluate(() => document.querySelector('#g2-box .mz-card.gm [data-test="0"]').click()); await sleep(1800);
st = await rv();
ok("Try it on the GM's zone goes straight into it: dark, ten squares a side, the runner at its way in", (await over()) && st.state === "zone" && st.total === 1 && st.owner === 0 && st.own === false && st.lit === 1.9 && st.g.length === 100 && JSON.stringify(st.me) === '{"r":4,"c":0}' && /Game Master.s zone/i.test(await wtext("#rn-who")) && (await box()) === "-24 52 408 422");
ok("a small map beside the clock shows where they are, as it will for a runner", !(await hp.$eval("#mz-mini", (e) => e.hidden)) && (await hp.$eval("#mz-mini svg circle", (e) => e.getAttribute("cx") + "," + e.getAttribute("cy"))) === "3,27" && /A bigger zone/.test(await wtext("#rc-hint")));
await toBoard();
await hp.screenshot({ path: SH + "/9b-big-zone-start.png" });
await tapSq(3, 0); await sleep(500); await tapSq(3, 1); await sleep(500); await tapSq(2, 1); await sleep(600);
st = await rv();
ok("the picture follows the GM across the zone, and the small map with it", JSON.stringify(st.me) === '{"r":2,"c":1}' && (await box()) === "-24 -38 408 422" && (await hp.$eval("#mz-mini svg circle", (e) => e.getAttribute("cx") + "," + e.getAttribute("cy"))) === "9,15");
await tapSq(1, 1); await sleep(700);
st = await rv();
ok("the GM's own glue catches the GM: the board says how many taps", st.glue === 30 && /Stuck in glue: tap the maze 30 more times/.test(await wtext("#rn-fx")));
await hp.screenshot({ path: SH + "/9c-big-zone-glue.png" });
st = await gwalk("?zone=0");
ok("run to its way out, the GM's zone is done: every trap on the true way caught the GM", st.state === "done" && st.log.length === 1 && ["glue", "pit", "fog", "spin"].every((k) => st.log[0].hits.includes(k)));
await hp.evaluate(() => document.getElementById("mz-close").click()); await sleep(1200);

// ---- a zone whose builder moved the way out to the top edge, with glue on the way and a decoy on the right-hand edge ----
await setCoins(14, 20); await buy(14, ["glue"]);
const Z14 = "100001" + "101101" + "000100" + "110110" + "100000" + "101101";
const s14 = await call("POST", "/api/maze", { g: Z14 + "@04", t: [{ r: 2, c: 2, k: "glue" }, { r: 4, c: 5, k: "decoy" }] }, seat(at(14)));
ok("a builder may move the way out, and set a decoy on the edge where runners would look for it", s14.http === 200 && s14.g === Z14 + "@04" && s14.t.length === 2);
await reopen();
await hp.evaluate(() => { document.querySelector("#g2-box details[data-k=zones]").open = true; }); await sleep(300);
await hp.evaluate(() => document.querySelector('#g2-box .mz-card [data-test="14"]').click()); await sleep(1800);
const outs = () => hp.$$eval("#mz-mount #mz-svg text", (els) => els.filter((e) => e.textContent === "OUT").length);
st = await rv();
ok("Try it on a player's zone: that zone alone, dark, with no way out in sight", (await over()) && st.state === "zone" && st.total === 1 && st.owner === 14 && /Player 14.s zone/.test(await wtext("#rn-who")) && (await outs()) === 0);
await toBoard();
await tapSq(2, 1); await sleep(500); await tapSq(2, 2); await sleep(700);
st = await rv();
ok("the glue holds the GM as it will a runner", st.glue === 30 && st.traps.length === 1 && st.traps[0].k === "glue");
const mid = await sq(2, 2);
for (let i = 0; i < 33; i++) { await hp.touchscreen.tap(mid.x, mid.y); await sleep(95); }
await sleep(1000);
st = await rv();
ok("thirty taps on the maze pull free", st.glue === 0 && !/glue/i.test(await wtext("#rn-fx")));
for (const [r, c] of [[3, 2], [4, 2], [4, 3], [4, 4]]) { await tapSq(r, c); await sleep(450); }
ok("the decoy on the right-hand edge looks like a way out", (await outs()) === 1 && (await rv()).gates.length === 1);
await hp.screenshot({ path: SH + "/10-run-decoy-ahead.png" });
await tapSq(4, 5); await sleep(1200);
st = await rv();
let dzText = await hp.$eval("#rc-decoy", (e) => (e.hidden ? "" : e.innerText.replace(/\s+/g, " ")));
ok("stepping into it shows the player's own decoy screen: fooled, by whom, and what it cost", /You have been decoyed/i.test(dzText) && /Player 14/i.test(dzText) && /Added to your time \+0:30\.0/i.test(dzText) && st.zoneMs >= 30000);
await hp.screenshot({ path: SH + "/11-run-decoyed.png" });
await hp.evaluate(() => document.querySelector('#rc-decoy [data-rn="back"]').click()); await sleep(400);
for (const [r, c] of [[3, 5], [2, 5], [2, 4], [1, 4]]) { await tapSq(r, c); await sleep(450); }
ok("the real way out comes into sight on the top edge", (await outs()) === 1 && JSON.stringify((await rv()).gates) === "[[0,4]]");
await tapSq(0, 4); await sleep(1500);
st = await rv();
wt = await wtext("#rc-done");
ok("through it, the zone is done: its time, and the traps that caught the GM", st.state === "done" && st.log.length === 1 && st.log[0].hits.join() === "glue,decoy" && /You are through/i.test(wt) && /Your time for this zone/i.test(wt) && /The zone is done · 2 traps caught you/i.test(wt));
await hp.evaluate(() => document.querySelector('#rc-done [data-rn="quit"]').click()); await sleep(1300);
ok("the button a player has for going back closes the test", !(await over()));

// the arena, for a player: dressed for The Labyrinth now that The Ladder is over
ok("for players, the arena is dressed for The Labyrinth", await players[0].evaluate(() => window.DP_WORLD.svg("arena").includes("arena-maze.webp")));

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
