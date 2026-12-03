// The end of The Labyrinth as every player is shown it once: the race is over, the three fastest, the three who
// leave, how many remain, then Game 3, The Heist, and the four teams dealt from the race's order. Start from an empty
// local database, with DP_TEST=1. The race's order is the real one's top six and three out; the middle is made up.
import fs from "fs";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
// A local season brought to where the real one is: Game 1 over (one out), the Labyrinth over with its real top six.
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787";
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); return Object.assign(await r.json().catch(() => ({})), { status: r.status, cookie: r.headers.get("set-cookie") }); };
const login = await call("POST", "/api/host/login", { passphrase: "lantern-walk-seven" });
const host = { Cookie: login.cookie.split(";")[0] };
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
const at = (n) => numOf.indexOf(n);
// Game 1: Player 15 never plays, so is last and goes out
await call("POST", "/api/host/night/start", { game: "ladder" }, host);
for (let stage = 1; stage <= 5; stage++) {
  for (let i = 0; i < 16; i++) {
    if (numOf[i] === 15) continue;
    const v = await call("GET", "/api/night", null, seat(i));
    const hand = v.hand.slice().sort(() => Math.random() - 0.5);
    await call("POST", "/api/night/seal", { plays: v.opponents[stage - 1].map((opp, k) => ({ opp, card: hand[k] })) }, seat(i));
  }
  await call("POST", "/api/host/night/stage", {}, host);
}
const g1 = await call("GET", "/api/night", null, seat(0));
// every player has seen the end of Game 1
for (let i = 0; i < 16; i++) await call("POST", "/api/heard", { keys: ["finale1"] }, seat(i)).catch(() => {});
// Game 2: the Labyrinth's order as the real one ended (top six and the three out), the middle filled in
const m = (mm, ss) => Math.round((mm * 60 + ss) * 1000);
const result = [
  [3, m(13, 57.7)], [13, m(14, 2.8)], [6, m(14, 31.2)], [16, m(15, 56.8)], [8, m(16, 51.5)], [5, m(17, 20.4)],
  [1, m(17, 44.9)], [2, m(18, 2.3)], [7, m(18, 19.6)], [9, m(18, 31.0)], [11, m(18, 39.2)], [12, m(19, 50.1)],
].map(([n, ms]) => ({ n, state: "done", zones: 16, ms })).concat([{ n: 4, state: "zone", zones: 5, ms: m(41, 3) }, { n: 10, state: "ready" }, { n: 14, state: "ready" }]);
console.log("rig", (await call("POST", "/api/host/race/rig", { result, total: 16 }, host)).status);
const hall = await call("GET", "/api/hall", null, seat(at(11)));
console.log("game 1 out:", g1.result && g1.result.out, "| hall.heist:", JSON.stringify(hall.heist), "| race:", JSON.stringify(hall.race));

const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
ok("the teams are dealt like a snake from the race's order", JSON.stringify(hall.heist.teams) === "[[3,2,7],[13,1,9],[6,5,11],[16,8,12]]" && hall.heist.mine === 2);
const S = { tokens, numOf };
fs.mkdirSync("/tmp/hs", { recursive: true });
for (const [who, tag] of [[11, "p11"], [14, "p14"]]) {
const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.setCookie({ name: "dp_seat", value: S.tokens[S.numOf.indexOf(who)], url: BASE });
await p.goto(BASE + "/?notype=1", { waitUntil: "networkidle0" });
for (let k = 0; k < 50; k++) { if (await p.$("#mega.lb-end")) break; await sleep(200); }
ok("the Labyrinth's ending plays by itself on opening", !!(await p.$("#mega.lb-end")));
ok("and not Game 1's", !(await p.$("#mega.finale:not(.lb-end)")));
const t0 = Date.now(), shots = [[1800, "1-title"], [7000, "2-podium"], [11700, "3-lead"], [16500, "4-out"], [22200, "5-remain"], [26500, "6-heist"], [31500, "7-teams"]];
const said = {};
for (const [ms, name] of shots) { const w = ms - (Date.now() - t0); if (w > 0) await sleep(w); await p.screenshot({ path: `/tmp/hs/${tag}-${name}.png` }); said[name] = await p.evaluate(() => { const m = document.getElementById("mega"); return m ? m.innerText.replace(/\s+/g, " ") : ""; }); }
for (const k in said) console.log(k, "|", said[k].slice(0, 220));
await p.evaluate(() => { const d = document.getElementById("mega-done"); if (d) d.click(); }); await sleep(800);
ok("Close takes it away", !(await p.$("#mega")));
const st = await p.evaluate(() => { const a = document.getElementById("now-a"), b2 = document.getElementById("now-b"), d = document.getElementById("now-do"); return [a && a.textContent, b2 && b2.textContent, d && d.textContent].join(" | "); });
console.log("STATUS:", st);
if (who === 14) ok("a player the race put out is left at their last words", /your last words/i.test(await p.evaluate(() => document.body.innerText)));
else ok("the status says Game 2 is over and The Heist is next, and the player's team", /Game 2 is over \| Game 3: The Heist \| You are on Team 3 with Player 6 and Player 5/.test(st));
await p.screenshot({ path: `/tmp/hs/${tag}-8-after.png` });
// a reload does not play it again
await p.goto(BASE + "/?notype=1", { waitUntil: "networkidle0" }); await sleep(3500);
ok("it is not played twice", !(await p.$("#mega")));
ok("no page errors " + JSON.stringify(errs), !errs.length);
}
await b.close();
console.log(failed ? failed + " FAILED" : "all passed");
process.exit(failed ? 1 : 0);
