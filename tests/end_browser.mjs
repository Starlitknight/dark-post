// Game 2, the end of the race, on phones: the GM ends it from the console after reading what it will do; every
// player is then shown the result: the three fastest on their steps, the three who are out, and the whole order.
// Start from an empty local database, with DP_TEST=1.
import puppeteer from "puppeteer-core";
const BASE = process.argv[2] || "http://127.0.0.1:8787", SH = "/tmp/en";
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
const whole = async (n, dawdle) => { let v = await call("GET", "/api/race", null, seat(at(n))); while (v.state !== "done") v = await next(n, dawdle); return v; };
// four run the whole maze; 12 gets five zones in; 2 gets one; the rest but 15 and 16 are inside zone 1
const t5 = await whole(5, 1000), t9 = await whole(9, 2000), t8 = await whole(8, 3000), t3 = await whole(3, 5000);
for (let i = 0; i < 5; i++) await next(12, 500);
await next(2, 800);
for (const n of [1, 4, 6, 7, 10, 11, 13, 14]) { await enter(n); await later(100); }
const clock = (ms) => { const t = Math.max(0, ms) / 1000; return Math.floor(t / 60) + ":" + (t % 60).toFixed(1).padStart(4, "0"); };
const nameOf = {}; (await call("GET", "/api/host/state", null, host)).invites.forEach((i) => { nameOf[i.number] = i.name; });
const hw = (n) => "Player " + n + " · " + nameOf[n];

const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const phone = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const errs = [];
const pageFor = async (n) => { const p = await (await browser.createBrowserContext()).newPage(); p.on("pageerror", (e) => errs.push(e.message)); await p.setViewport(phone); await p.setCookie({ name: "dp_seat", value: tokens[at(n)], url: BASE }); return p; };
const open = async (p, path) => { await p.goto(BASE + path, { waitUntil: "networkidle0" }); await sleep(1700); };
const text = (p, sel) => p.$eval(sel, (e) => e.innerText.replace(/\s+/g, " ")).catch(() => "");

// ---- the console: read what ending will do, then end it ----
const hp = await (await browser.createBrowserContext()).newPage();
hp.on("pageerror", (e) => errs.push(e.message));
const said = []; let answer = false; hp.on("dialog", async (d) => { said.push(d.message()); if (answer) await d.accept(); else await d.dismiss(); });
await hp.setViewport(phone);
await hp.setCookie({ name: "dp_host", value: host.Cookie.split("=")[1], url: BASE });
await hp.goto(BASE + "/host", { waitUntil: "networkidle0" }); await sleep(2500);
let rb = await text(hp, "#g2-race");
ok("the console offers to end the race, and says what that means", /When the running is done, end the race\./.test(rb) && /The three fastest finishers win 5, 3 and 1 coins, the last three in this order are out of the game/.test(rb) && /It cannot be undone\./.test(rb) && (await hp.$eval('#g2-race [data-race="end"]', (e) => e.textContent)) === "End the race");
await hp.evaluate(() => document.querySelector('#g2-race [data-race="end"]').scrollIntoView({ block: "center" })); await sleep(300);
await hp.screenshot({ path: SH + "/1-console-before.png" });
await hp.evaluate(() => document.querySelector('#g2-race [data-race="end"]').click()); await sleep(900);
const act = await call("GET", "/api/host/activity", null, host), order = act.race.rows.map((x) => x.n), out3 = act.race.verdict.out;
ok("pressing it asks first, naming who wins the coins and who goes out", said.length === 1 && said[0].startsWith("End the race now? This cannot be undone.") && said[0].includes("Win coins: " + hw(5) + " +5, " + hw(9) + " +3, " + hw(8) + " +1") && said[0].includes("Out of the game: " + out3.map(hw).join(", ")) && out3.length === 3 && out3.includes(15) && out3.includes(16));
ok("and how many are still running or never set off", /10 runners are still in the maze and will be stopped where they stand\. 2 players have not set off\. They are placed below everyone who finished, by how far they got\./.test(said[0]) && !/Careful/.test(said[0]));
ok("saying no ends nothing", act.race.ended === 0 && (await call("GET", "/api/race", null, seat(at(5)))).state === "done");
answer = true;
await hp.evaluate(() => document.querySelector('#g2-race [data-race="end"]').click()); await sleep(2200);
rb = await text(hp, "#g2-race");
const crow = await hp.$$eval("#g2-race .g2-rrow", (els) => els.map((e) => e.className.replace("g2-rrow ", "") + " | " + e.innerText.replace(/\s+/g, " ")));
ok("saying yes ends it: the console says the race is over, and the buttons to open, close and end it are gone", said.length === 2 && /The race is over\. It ended .* 4 of 16 ran the whole maze\. The three fastest have their coins, and the last three are out of the game\. Every player can see this order\./.test(rb) && !(await hp.$('#g2-race [data-race="end"]')) && !(await hp.$('#g2-race [data-race="open"]')) && !(await hp.$('#g2-race [data-race="close"]')) && !(await hp.$('#g2-race [data-race="reset"]')));
ok("every runner has a place; the winners and the three out are marked", crow.length === 16 && crow[0].startsWith("done won | 1 " + hw(5) + " Finished · won 5 coins") && crow[2].includes("won 1 coin") && !/won/.test(crow[3]) && crow.filter((x) => /out of the game/.test(x)).length === 3 && /Never set off · out of the game/.test(crow[15]) && /Stopped in zone 1 of 17 · out of the game/.test(crow[13]));
await hp.evaluate(() => document.getElementById("g2-race").scrollIntoView({ block: "start" })); await sleep(300);
await hp.screenshot({ path: SH + "/2-console-after.png" });

// ---- the winner's phone ----
const p5 = await pageFor(5);
await open(p5, "/?notype=1");
const hall5 = await call("GET", "/api/hall", null, seat(at(5)));
ok("the hall tells the winner: first, and 5 coins", hall5.race.ended === true && hall5.race.place === 1 && hall5.race.prize === 5 && hall5.race.out === false);
await p5.evaluate(() => { const b = document.querySelector("[data-act='bell']"); if (b) b.click(); }); await sleep(600);
ok("the bell says the Labyrinth is over", /The Labyrinth is over: see the result/i.test(await p5.evaluate(() => document.body.innerText.replace(/\s+/g, " "))));
await open(p5, "/?go=race&notype=1");
let t = await text(p5, "#rc-result");
const cols = await p5.$$eval("#rs-podium .rs-col", (els) => els.map((e) => e.className.replace("rs-col ", "") + ":" + e.querySelector("b").textContent + ":" + e.querySelector("i").textContent + ":" + e.querySelector(".rs-coin").textContent + ":" + (e.querySelector(".rs-fig svg") ? "fig" : "nofig")));
ok("the result: the three fastest on their steps, the winner in the middle and highest, each with their time and coins", /The race is over/i.test(t) && cols.join("|") === "p2:Player 9:" + clock(t9.totalMs) + ":+3:fig|p1:You:" + clock(t5.totalMs) + ":+5:fig|p3:Player 8:" + clock(t8.totalMs) + ":+1:fig" && (await p5.$eval("#rs-podium .p1 .rs-step", (e) => e.getBoundingClientRect().height)) > (await p5.$eval("#rs-podium .p2 .rs-step", (e) => e.getBoundingClientRect().height)));
ok("their own result, in words", /Your result You won the race Your time: /i.test(await text(p5, "#rs-you")) && (await text(p5, "#rs-you")).includes(clock(t5.totalMs)) && /You won 5 coins\./.test(await text(p5, "#rs-you")) && (await p5.$eval("#rs-you", (e) => e.className)).includes("good"));
ok("the three who are out are shown, greyed", (await p5.$$("#rs-gone .rs-lost")).length === 3 && (await p5.$$eval("#rs-gone .rs-lost b", (els) => els.map((e) => e.textContent).join())) === out3.map((n) => "Player " + n).join() && (await p5.$$("#rs-gone .rs-fig.dim")).length === 3);
const rws = await p5.$$eval("#rs-rows .rs-row", (els) => els.map((e) => e.className.replace("rs-row", "").trim() + "|" + e.querySelector(".rs-place").textContent + "|" + e.querySelector(".rs-who b").textContent + "|" + e.querySelector(".rs-who span").textContent + "|" + (e.querySelector(".rs-chip") ? e.querySelector(".rs-chip").textContent : "")));
ok("the whole order: sixteen places, their own row picked out, times for finishers and how far for the rest", rws.length === 16 && rws[0] === "me|1|You|" + clock(t5.totalMs) + "|+5" && rws[3] === "|4|Player 3|" + clock(t3.totalMs) + "|" && rws[4] === "|5|Player 12|Reached zone 6 of 17|" && rws[15] === "out|16|Player 16|Did not set off|Out" && rws.filter((x) => x.endsWith("|Out")).length === 3);
ok("it fits a phone", await p5.evaluate(() => document.documentElement.scrollWidth <= 390));
await p5.screenshot({ path: SH + "/3-result-winner.png" });
await p5.evaluate(() => document.querySelector("#rs-gone").scrollIntoView({ block: "center" })); await sleep(300);
await p5.screenshot({ path: SH + "/4-result-out-and-order.png" });
await open(p5, "/?notype=1");
await p5.evaluate(() => { const b = document.querySelector("[data-act='bell']"); if (b) b.click(); }); await sleep(600);
ok("having seen it, the bell no longer says so", !/The Labyrinth is over: see the result/i.test(await p5.evaluate(() => document.body.innerText.replace(/\s+/g, " "))));
ok("the winner has the coins", (await call("GET", "/api/hall", null, seat(at(5)))).coins === hall5.coins && hall5.coins >= 5);

// ---- a player the race put out ----
const p16 = await pageFor(16);
await open(p16, "/?go=race&notype=1");
t = await text(p16, "#rs-you");
ok("a player who is out is told so, plainly, and still sees the whole result", /Your result You are out of the game You were among the last three: 16th of 16\. Did not set off\./i.test(t) && (await p16.$eval("#rs-you", (e) => e.className)).includes("bad") && (await p16.$$("#rs-rows .rs-row")).length === 16 && (await p16.$$("#rs-rows .rs-row.me.out")).length === 1);
await p16.screenshot({ path: SH + "/5-result-out.png" });
ok("they cannot run now", [403, 409].includes((await call("POST", "/api/race/enter", {}, seat(at(16)))).http) && (await call("POST", "/api/race/enter", {}, seat(at(12)))).http === 409);

// ---- a player in the middle ----
const p3 = await pageFor(3);
await open(p3, "/?go=race&notype=1");
t = await text(p3, "#rs-you");
ok("the fourth is told their place and time, that no coins came with it, and that they go on", /Your result You came 4th Your time: /i.test(t) && t.includes(clock(t3.totalMs)) && /You are through to the next game\./.test(t) && !/coin/.test(t));
ok("no page threw an error", errs.length === 0);
if (errs.length) console.log(errs.join("\n"));
await browser.close();
console.log("\n" + passed + " passed" + (failed ? ", " + failed + " FAILED" : "") + (failed ? "" : "\nNO PROBLEMS"));
process.exit(failed ? 1 : 0);
