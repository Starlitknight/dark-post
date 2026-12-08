// Blackout: the GM's tester seat and the practice counts. The tester plays the real game from the GM's sign-in, with
// test coins; nobody's beams hit it, nobody can guess it, the count leaves it out, and a player cannot pose as it.
// Then the tester's page in a browser. Run on a test server.   node tests/blackout_tester.mjs
import fs from "fs";
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8"));
const host = { Cookie: S.host }, tok = (n) => S.tokens[S.numOf.indexOf(n)];
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch (e) {} j.http = r.status; j.raw = t; return j; };
let failed = 0, passed = 0; const ok = (l, c) => { if (c) passed++; else { failed++; console.log("FAIL " + l); } };
const H = (b) => call("POST", "/api/host/blackout", b, host), HV = () => call("GET", "/api/host/blackout", null, host);
const T = { ...host, "X-Tester": "1" }, tget = () => call("GET", "/api/blackout", null, T), tact = (b) => call("POST", "/api/blackout/act", b, T);
const get = (n) => call("GET", "/api/blackout", null, { "X-Seat": tok(n) }), act = (n, b) => call("POST", "/api/blackout/act", b, { "X-Seat": tok(n) });
await H({ do: "reset" });
const R = (await H({ do: "setup" })).view.roster, [A, B] = R;
let v = await tget();
ok("the tester sees the waiting game with 40 test coins and no square", v.status === "setup" && v.tester === true && v.n === "T" && v.me.coins === 40 && v.me.sq === null);
const realA = (await get(A)).me.coins;
let j = await tact({ a: "buy", item: "range" });
ok("the tester buys with test coins", j.http === 200 && j.view.me.coins === 30 && j.view.me.range === 1);
ok("no real player's coins moved", (await get(A)).me.coins === realA);
// squares: A on C7, B on H7, the tester on E7, between them on the same row
const sqs = ["C7", "H7", "C2", "J10", "A1", "J5", "B9", "I3"]; for (let i = 0; i < R.length; i++) await H({ do: "player", n: R[i], sq: sqs[i] });
ok("the tester cannot fire without a square", (await tact({ a: "fire", d: "r", m: [], q: 0 })).http === 409);
j = await H({ do: "tester", sq: "E7" }); ok("the GM gives the tester a square", j.http === 200 && j.view.tester.sq[0] === 4 && j.view.tester.sq[1] === 6);
await H({ do: "start" });
j = await tact({ a: "fire", d: "r", m: [], q: 0, r: true });
ok("the tester's beam crosses a real player, with the rangefinder", j.http === 200 && j.r.hits.includes(B) && j.r.dist[B] === 3);
j = await act(A, { a: "fire", d: "r", m: [], q: 0 });
ok("a real player's beam passes the tester's square and never names it", j.http === 200 && j.r.hits.includes(B) && !j.r.hits.includes("T") && JSON.stringify(j.r).indexOf('"T"') < 0);
ok("no player can guess the tester", (await act(A, { a: "guess", n: "T", sq: [4, 6] })).http === 400);
j = await tact({ a: "guess", n: B, sq: [7, 6] }); ok("the tester guesses a real player", j.http === 200 && j.view.me.guesses[B]);
ok("a player's own page has no trace of the tester", (await get(A)).raw.indexOf('"T"') < 0 && (await get(A)).raw.indexOf("tester") < 0);
// a player who sends the tester's header is still only themselves
const forged = await call("GET", "/api/blackout", null, { "X-Seat": tok(A), "X-Tester": "1" });
ok("a player sending the tester's header gets their own seat", forged.n === A && !forged.tester);
const fa = await call("POST", "/api/blackout/act", { a: "buy", item: "beam" }, { "X-Seat": tok(A), "X-Tester": "1" });
ok("and buys with their own coins", fa.http === 200 ? fa.view.n === A && !fa.view.tester : true);
ok("nobody signed in gets nothing", (await call("GET", "/api/blackout", null, { "X-Tester": "1" })).http === 403);
v = await HV();
ok("the GM sees the tester, its beams, buys and guesses, and the log names it", v.tester && v.tester.shots.length === 1 && v.tester.bought.range === 1 && v.log.some((e) => e.n === "T" && /RANGEFINDER/.test(e.t)));
ok("the count would leave the tester out", v.projection.length === R.length && !v.projection.some((r) => r.n === "T"));
j = await H({ do: "tester", sq: "F2" }); ok("the tester cannot move once it has fired", j.http === 409);
j = await H({ do: "tester", fresh: true }); ok("starting the tester afresh clears it", j.http === 200 && j.view.tester.shots.length === 0 && j.view.tester.coins === 40 && j.view.tester.sq === null);
// a rangefinder is never wasted: 2 rangefinders and 2 beams left means both beams are rangefinders, asked or not
await H({ do: "tester", sq: "E7" });
await tact({ a: "buy", item: "range" }); await tact({ a: "buy", item: "range" });
for (let q = 0; q < 8; q++) await tact({ a: "fire", d: "u", m: [], q });
j = await tact({ a: "fire", d: "r", m: [], q: 8 });
ok("with 2 rangefinders and 2 beams left, a plain beam fires as a rangefinder", j.http === 200 && j.view.me.shots[8].r === true && j.r.dist && j.r.dist[B] === 3 && j.view.me.range === 1);
j = await tact({ a: "fire", d: "r", m: [], q: 9 });
ok("and so does the last one", j.http === 200 && j.view.me.shots[9].r === true && j.view.me.range === 0 && j.view.me.left === 0);
await H({ do: "tester", fresh: true });
// practice counts
await call("POST", "/api/blackout/practice", { e: "start" }, { "X-Seat": tok(A) });
await call("POST", "/api/blackout/practice", { e: "done", place: 3, score: 4, finds: 3, foundBy: 2 }, { "X-Seat": tok(A) });
await call("POST", "/api/blackout/practice", { e: "start" }, { "X-Seat": tok(A) });
v = await HV(); const pa = v.practice[A];
ok("the GM sees P" + A + "'s practice: 2 started, 1 finished, best place 3", pa && pa.starts >= 2 && pa.games >= 1 && pa.best.place <= 3);
ok("practice needs a seat", (await call("POST", "/api/blackout/practice", { e: "start" })).http === 403);
// the tester's page in a browser, from the GM's sign-in
await H({ do: "tester", sq: "E7" });
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await br.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
const [hn, hv] = S.host.split("="); await p.setCookie({ name: hn, value: hv, url: BASE });
await p.goto(BASE + "/blackout.html?tester=1", { waitUntil: "networkidle0" }); await new Promise((r) => setTimeout(r, 500));
const txt = () => p.evaluate(() => document.getElementById("bo").innerText);
ok("the tester's page is the live vault, marked as the tester", /TESTER/.test(await txt()) && /10 beams/.test(await txt()) && !!(await p.$(".bo-fire")));
await p.evaluate(() => { const c = (s) => document.querySelector(s).click(); c('[data-a="dir"][data-v="r"]'); c('[data-a="fire"]'); c('[data-a="fire"]'); }); await new Promise((r) => setTimeout(r, 2600));
ok("the tester fires from the page and sees who it hit", /HIT/.test(await txt()) && new RegExp("P" + B).test(await txt()));
await p.screenshot({ path: "/tmp/bos/tester.png" });
await p.goto(BASE + "/blackout.html?tester=1&shop=1", { waitUntil: "networkidle0" }); await new Promise((r) => setTimeout(r, 400));
ok("the tester's shop says test coins", /test coins/.test(await txt()));
ok("no page errors: " + errs.join(" | "), errs.length === 0);
await br.close(); await H({ do: "reset" });
console.log(failed ? failed + " FAILED of " + (passed + failed) : "ALL PASS (" + passed + ")"); process.exit(failed ? 1 : 0);
