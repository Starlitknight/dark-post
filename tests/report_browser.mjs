// Game 2, a builder's report of their zone in the race, on a phone: the zone with the number of runners each trap
// has caught, how it stands against the other zones, and who came through, slowest first. The table of every zone
// opens only for a player who has run the whole maze. Start from an empty local database, with DP_TEST=1.
import puppeteer from "puppeteer-core";
const BASE = process.argv[2] || "http://127.0.0.1:8787", SH = "/tmp/rp";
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
const at = (n) => numOf.indexOf(n); // the seat of player n
import fs from "node:fs"; fs.mkdirSync(SH, { recursive: true });
const later = (ms) => call("POST", "/api/host/race/rig", { skew: ms }, host);
const buy = async (n, kinds) => { await call("POST", "/api/host/coins", { number: n, amount: 60 }, host); for (const kind of kinds) await call("POST", "/api/traps/buy", { kind }, seat(at(n))); };
const Z = "100001" + "101101" + "000100" + "110110" + "100000" + "101101";
await buy(1, ["glue", "pit", "decoy", "fog"]); await buy(2, ["spin", "door"]);
await call("POST", "/api/maze", { g: Z, t: [{ r: 2, c: 2, k: "glue" }, { r: 4, c: 3, k: "pit" }, { r: 5, c: 4, k: "decoy" }, { r: 1, c: 1, k: "fog" }] }, seat(at(1)));
await call("POST", "/api/maze", { g: Z + "@04", t: [{ r: 1, c: 1, k: "spin" }, { r: 0, c: 3, k: "door" }] }, seat(at(2)));
const act0 = await call("GET", "/api/host/activity", null, host);
const zoneOf = {}; act0.maze.zones.forEach((z) => { zoneOf[z.n] = z.g; }); zoneOf[0] = act0.maze.gm.g;
await call("POST", "/api/host/race", { on: true }, host);
const way = (g) => { const N = g.length >= 100 ? 10 : 6, s0 = (N / 2 - 1) + ",0", grid = g.slice(0, N * N), out = g.length > N * N ? [Number(g[N * N + 1]), Number(g[N * N + 2])] : [N / 2, N - 1], prev = { [s0]: null }, q = [[N / 2 - 1, 0]];
  while (q.length) { const [r, c] = q.shift(); if (r === out[0] && c === out[1]) { const p = []; let k = r + "," + c; while (k !== s0) { p.unshift(k.split(",").map(Number)); k = prev[k]; } return p; }
    for (const [dr, dc] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const R = r + dr, C = c + dc, k = R + "," + C; if (R >= 0 && C >= 0 && R < N && C < N && grid[R * N + C] === "0" && !(k in prev)) { prev[k] = r + "," + c; q.push([R, C]); } } }
  return null; };
// a runner goes by these squares, pulling free of glue and waiting out a pitfall; `dawdle` is time lost looking about
const go = async (n, path, dawdle = 0) => {
  const me = seat(at(n)); let v = null;
  if (dawdle) await later(dawdle);
  for (let k = 0, guard = 0; k < path.length && guard < 400; guard++) {
    const res = await call("POST", "/api/race/step", { r: path[k][0], c: path[k][1] }, me);
    if (res.http === 409 && /glue/.test(res.error)) { await later(4000); await call("POST", "/api/race/pull", { n: 60 }, me); continue; }
    if (res.http === 409 && /pitfall/.test(res.error)) { await later(21000); continue; }
    if (res.http !== 200) throw new Error("runner " + n + " could not walk on: " + JSON.stringify(res).slice(0, 160));
    v = res; k = res.sprung === "door" ? 0 : k + 1;
  }
  return v;
};
const enter = (n) => call("POST", "/api/race/enter", {}, seat(at(n)));
const next = async (n, dawdle = 0) => { const v = await enter(n); return go(n, way(zoneOf[v.owner]), dawdle); }; // the next zone, by its true way
const LOW = [[2, 1], [2, 2], [3, 2], [4, 2], [4, 3], [4, 4], [4, 5], [3, 5]], DECOY = [[2, 1], [2, 2], [3, 2], [4, 2], [4, 3], [4, 4], [5, 4], [4, 4], [4, 5], [3, 5]], HIGH = [[2, 1], [1, 1], [0, 1], [0, 2], [0, 3], [0, 4], [1, 4], [2, 4], [2, 5], [3, 5]];
// five runners come through Player 1's zone, each their own way, and one more is still inside it
await enter(5); await go(5, DECOY, 9000);
await enter(8); await go(8, HIGH, 3000);
await enter(9); await go(9, LOW, 2000);
await enter(12); await go(12, HIGH, 14000);
await enter(3); await go(3, DECOY, 21000);
await enter(14); await go(14, [[2, 1]]);
// some go on, so that other zones have a record to stand against
for (const n of [5, 8, 9]) { await next(n, 4000); await next(n, 6000); }
await next(12, 2000);

// ---- Player 1's phone ----
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const phone = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const errs = [];
const pageFor = async (n) => { const p = await (await browser.createBrowserContext()).newPage(); p.on("pageerror", (e) => errs.push(e.message)); await p.setViewport(phone); await p.setCookie({ name: "dp_seat", value: tokens[at(n)], url: BASE }); return p; };
const page = await pageFor(1);
const open = async (p, path) => { await p.goto(BASE + path, { waitUntil: "networkidle0" }); await sleep(1700); };
const text = (p, sel) => p.$eval(sel, (e) => e.innerText.replace(/\s+/g, " ")).catch(() => "");
const clock = (ms) => { const t = Math.max(0, ms) / 1000; return Math.floor(t / 60) + ":" + (t % 60).toFixed(1).padStart(4, "0"); };
const rep = async (n) => (await call("GET", "/api/maze", null, seat(at(n)))).report;
let R = await rep(1);
let hall = await call("GET", "/api/hall", null, seat(at(1)));
ok("the hall tells Player 1 there is a report, and that five runners have come through", hall.maze.report === true && hall.maze.ran === 5 && R.rows.length === 5 && R.inside === 1);
await open(page, "/?go=maze&notype=1");
let t = await text(page, "#zr");
ok("in place of the workshop: the zone in the race, how many have come through, and who is inside it", !!(await page.$("#zr")) && (await text(page, ".room-head h1")) === "Your zone" && /Your zone in the race/i.test(t) && /5 of 15 runners have come through it\. One is inside it now\. It is zone 1 of 17 in the maze\./.test(t) && !(await page.$("#mz-design")));
const badges = await page.$$eval("#zr-svg .zr-badge text", (els) => els.map((e) => e.textContent).join(","));
ok("the zone is drawn with every trap in sight, and on each the number of runners it caught", badges === R.t.map((x) => x.caught).join(",") && badges === "3,3,2,2" && (await page.$$('#zr-svg svg[viewBox="0 0 44 44"]')).length === 4 && /The number on a trap is how many runners it caught\./.test(t));
ok("two numbers on top: the average time through it, and the traps sprung", (await page.$$eval("#zr-tiles .tz-time", (els) => els.map((e) => e.querySelector("span").textContent + "=" + e.querySelector("b").textContent).join("|"))) === "Average time=" + clock(R.avg) + "|Traps sprung=" + R.sprung && R.sprung === 10);
const vs = await text(page, "#zr-vs");
ok("how it compares: its average beside the other zones', and where it ranks", /Your zone/i.test(vs) && vs.includes(clock(R.avg)) && vs.includes(clock(R.othersAvg)) && /The hardest of the 3 zones players built that have been run so far\./.test(vs) && R.rank === 1 && R.of === 3);
ok("its own bar is the longer one", (await page.$$eval("#zr-vs .zr-bar i em", (els) => els.map((e) => parseInt(e.style.width, 10)))).join() === "100," + Math.max(4, Math.round(R.othersAvg / R.avg * 100)));
const tbl = await page.$$eval("#zr-table .zc", (els) => els.map((e) => e.className.replace("zc", "").trim() + ":" + e.querySelector(".zc-head b").textContent.replace(/^\d+\. /, "") + ":" + e.querySelector(".zc-line.avg b").textContent));
ok("every zone run so far, side by side, the hardest first, with this player's own picked out: open to all, whether or not they have run the maze", tbl.join("|") === R.table.map((z) => (z.n === 1 ? "me" : "") + ":" + (z.n === 1 ? "Your zone" : "Player " + z.n + "’s zone") + ":" + clock(z.avg)).join("|") && R.table.length === 3 && !(await page.$("#zr-locked")) && /Every zone, the hardest first/i.test(t));
const rows = await page.$$eval("#zr-rows .zr-row", (els) => els.map((e) => e.querySelector(".zr-who b").textContent + " " + e.querySelector(".zr-time b").textContent + " " + e.querySelectorAll(".zr-ic").length + (e.querySelector(".zr-face svg") ? " face" : " noface")));
ok("who came through, slowest first: their figure, their time, and a picture of each trap that caught them", rows.length === 5 && rows.join("|") === R.rows.map((x) => "Player " + x.n + " " + clock(x.ms) + " " + x.hits.length + " face").join("|") && R.rows[0].n === 3 && R.rows[0].hits.join() === "glue,pit,decoy" && R.rows[4].hits.join() === "fog");
ok("of another zone it gives its average and no more: never its hedges, its traps or who ran it", t.includes("Player 2’s zone") && !JSON.stringify(R).includes("@04") && !/"k":"(spin|door)"/.test(JSON.stringify(R)) && R.table.every((z) => Object.keys(z).sort().join() === "avg,mine,n,runs,sprung") && /You have not run this zone yet\./.test(t) && /You built this one, so your own time in it does not count\./.test(t));
const live = await page.$$eval("#zr-live .rs-row", (els) => els.map((e) => e.className.replace("rs-row", "").trim() + "|" + (e.querySelector(".rs-place .zr-medal") ? e.querySelector(".zr-medal").getAttribute("aria-label").slice(-1) : e.querySelector(".rs-place").textContent) + "|" + e.querySelector(".rs-who b").textContent + "|" + e.querySelector(".rs-who span").textContent));
ok("the race right now, live: all sixteen in order, who is in which zone and on what clock, this player picked out", live.length === 16 && R.standings.length === 16 && /The race right now Live/i.test(t) && live.every((x, i) => x.includes("|" + (R.standings[i].n === 1 ? "You" : "Player " + R.standings[i].n) + "|")) && /^\|1\|Player \d+\|(In zone|Reached zone) \d+ of 17 · \d+:\d\d\.\d$/.test(live[0]) && live.filter((x) => x.startsWith("me|")).length === 1 && live.some((x) => /^\|–\|Player \d+\|Not set off yet$/.test(x)));
ok("the first three in the live order wear gold, silver and bronze; nobody else does", (await page.$$eval("#zr-live .rs-row", (els) => els.map((e) => { const m = e.querySelector(".zr-medal"); return m ? m.getAttribute("aria-label") : ""; }).join("|"))) === "Gold medal, place 1|Silver medal, place 2|Bronze medal, place 3" + "|".repeat(13));
ok("a finger on the zone's picture scrolls the page: the picture does not swallow the touch", (await page.$eval("#zr-svg", (e) => getComputedStyle(e).touchAction)) === "pan-y");
ok("it fits a phone: nothing is wider than the screen", await page.evaluate(() => document.documentElement.scrollWidth <= 390));
await page.screenshot({ path: SH + "/1-report-top.png" });
await page.evaluate(() => document.querySelector("#zr-vs").scrollIntoView({ block: "start" })); await sleep(300);
await page.screenshot({ path: SH + "/2-report-compare.png" });
await page.screenshot({ path: SH + "/0-report-full.png", fullPage: true });
ok("having looked, this phone remembers how many it has been shown", (await page.evaluate(() => localStorage.getItem("dp-zone-seen-1"))) === "5");
// one more runner comes through: the bell says so, and the report on screen catches up by itself
await go(14, LOW.slice(1), 5000);
await open(page, "/?notype=1");
const bell = await page.evaluate(() => { const b = document.querySelector("#bell, .bell, [data-act='bell']"); if (b) b.click(); return !!b; }); await sleep(600);
const todo = await page.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
ok("the bell tells the builder when one more runner has come through", bell && /One more runner has come through your zone/i.test(todo));
await page.evaluate(() => { const b = document.querySelector("[data-act='bell']"); if (b && b.getAttribute("aria-expanded") === "true") b.click(); }); await sleep(400);
await open(page, "/?notype=1");
const zb = await page.$eval("#zone-btn", (e) => ({ hidden: e.hidden, badge: e.querySelector(".badge") ? e.querySelector(".badge").textContent : "", label: e.getAttribute("aria-label"), box: e.getBoundingClientRect().toJSON(), bell: document.getElementById("bell-btn").getBoundingClientRect().toJSON(), msg: document.getElementById("msg-btn").getBoundingClientRect().toJSON() }));
ok("on the home screen, beside the bell and the messages, a button for their zone, with the one new runner on it", zb.hidden === false && zb.badge === "1" && /Your zone in the race/.test(zb.label) && Math.abs(zb.box.top - zb.bell.top) < 2 && zb.box.left > zb.msg.left && zb.box.left - zb.msg.right < 16 && zb.box.width >= 44 && zb.box.right <= 390);
await page.screenshot({ path: SH + "/6-home-zone-button.png" });
await page.touchscreen.tap(zb.box.x + zb.box.width / 2, zb.box.y + zb.box.height / 2); await sleep(1800);
ok("a tap on it opens the report of their zone", !!(await page.$("#zr")) && (await page.$$("#zr-rows .zr-row")).length === 6);
await open(page, "/?notype=1");
ok("and once they have looked, the number is gone from the button", (await page.$eval("#zone-btn", (e) => !e.hidden && !e.querySelector(".badge"))));
await open(page, "/?go=maze&notype=1");
R = await rep(1);
ok("the report now lists six", (await page.$$("#zr-rows .zr-row")).length === 6 && /6 of 15 runners have come through it\. It is zone 1/.test(await text(page, "#zr")) && R.inside === 0 && (await page.evaluate(() => localStorage.getItem("dp-zone-seen-1"))) === "6");

// ---- a player with nobody through their zone yet ----
const p7 = await pageFor(7);
await open(p7, "/?go=maze&notype=1");
t = await text(p7, "#zr");
ok("a zone nobody has reached says so, and still shows the zone", /Nobody has come through it yet\. It is zone 7 of 17 in the maze\./.test(t) && !!(await p7.$("#zr-svg")) && !(await p7.$("#zr-tiles")) && !(await p7.$("#zr-vs")) && /they are listed here with their time/.test(t));
await p7.screenshot({ path: SH + "/3-report-empty.png" });

// ---- a player who has run the whole maze is shown every zone, side by side ----
let v = await call("GET", "/api/race", null, seat(at(5)));
while (v.state !== "done") v = await next(5, 1500);
const p5 = await pageFor(5);
await open(p5, "/?go=maze&notype=1");
const R5 = await rep(5);
const table = await p5.$$eval("#zr-table .zc", (els) => els.map((e) => e.className.replace("zc", "").trim() + ":" + e.querySelector(".zc-head b").textContent.replace(/^\d+\. /, "") + ":" + e.querySelector(".zc-line.avg b").textContent));
const mineRows = await p5.$$eval("#zr-table .zc", (els) => els.map((e) => (e.querySelector(".zc-line.you b") ? e.querySelector(".zc-line.you b").textContent : "") + "/" + (e.querySelector(".zc-gap") ? e.querySelector(".zc-gap").textContent : "")));
ok("beside each zone's average, the finisher's own time there, and in words how much faster or slower", mineRows.length === R5.table.length && mineRows.every((x, i) => { const z = R5.table[i], d = z.mine - z.avg; return x.startsWith(clock(z.mine) + "/") && (Math.abs(d) < 500 ? /Level with the average/.test(x) : d < 0 ? /▲ .* faster$/.test(x) : /▼ .* slower$/.test(x)); }) && /Average of everyone\s*Your time/.test(await text(p5, ".zc-key")));
ok("a finisher is shown every zone that has been run, the hardest first, with the Game Master's marked", R5.table.length === table.length && table.join("|") === R5.table.map((z) => (z.n === 0 ? "last" : "") + ":" + (z.n ? "Player " + z.n + "’s zone" : "The Game Master’s zone") + ":" + clock(z.avg)).join("|") && table.some((x) => x.startsWith("last:")) && !(await p5.$("#zr-locked")) && /Every zone, the hardest first/i.test(await text(p5, "#zr")) && /Nobody has come through it yet/.test(await text(p5, "#zr")));
await p5.evaluate(() => { const el = document.querySelector("#zr-table"); if (el) el.scrollIntoView({ block: "start" }); }); await sleep(300);
await p5.screenshot({ path: SH + "/4-report-table.png" });

// ---- the GM's console: every zone's record ----
const hp = await (await browser.createBrowserContext()).newPage();
hp.on("pageerror", (e) => errs.push(e.message));
await hp.setViewport(phone);
await hp.setCookie({ name: "dp_host", value: host.Cookie.split("=")[1], url: BASE });
await hp.goto(BASE + "/host", { waitUntil: "networkidle0" }); await sleep(2500);
await hp.evaluate(() => { const d = document.querySelector('#g2-race details[data-k="zonestats"]'); d.open = true; d.scrollIntoView({ block: "start" }); }); await sleep(400);
const zr = await hp.$$eval("#g2-race .g2-zrow:not(.head)", (els) => els.map((e) => e.innerText.replace(/\s+/g, " ")));
const bz = (await call("GET", "/api/host/activity", null, host)).race.byZone.filter((z) => z.runs).sort((a, b) => b.avg - a.avg || a.n - b.n);
ok("the console lists every zone that has been run, the hardest first: how many through, the average, the traps sprung", zr.length === bz.length && zr.every((row, i) => row.includes(bz[i].n ? "Player " + bz[i].n : "The last zone") && row.includes(clock(bz[i].avg)) && row.endsWith(" " + bz[i].sprung)) && zr.some((x) => /The last zone · yours/.test(x)));
await hp.screenshot({ path: SH + "/5-console-zones.png" });
ok("no page threw an error", errs.length === 0);
if (errs.length) console.log(errs.join("\n"));
await browser.close();
console.log("\n" + passed + " passed" + (failed ? ", " + failed + " FAILED" : "") + (failed ? "" : "\nNO PROBLEMS"));
process.exit(failed ? 1 : 0);
