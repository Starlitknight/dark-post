// Game 5, Blackout, in the GM console: only this game is shown; set up, type squares, start; then every player's board,
// beams with their mirrors, purchases, guesses against the truth, the count, and the game log. Run on a test server.
// Usage: node tests/blackout_console.mjs [width height]     Screenshots go to /tmp/bos/gm-*.png
import fs from "fs"; import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8")), host = { Cookie: S.host };
const W = Number(process.argv[2] || 1280), Hh = Number(process.argv[3] || 1400);
const tok = (n) => S.tokens[S.numOf.indexOf(n)];
const call = async (m, p, b, h = host) => { const r = await fetch(BASE + p, { method: m, headers: { "Content-Type": "application/json", ...h }, body: b ? JSON.stringify(b) : undefined }); const j = await r.json().catch(() => ({})); j.http = r.status; return j; };
const act = (n, b) => call("POST", "/api/blackout/act", b, { "X-Seat": tok(n) });
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await call("POST", "/api/host/blackout", { do: "reset" });
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await br.newPage(); await p.setViewport({ width: W, height: Hh, deviceScaleFactor: W < 700 ? 2 : 1, isMobile: W < 700 });
const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => d.accept());
const [hn, hv] = S.host.split("="); await p.setCookie({ name: hn, value: hv, url: BASE });
await p.goto(BASE + "/host", { waitUntil: "networkidle0" }); await sleep(1200);
const click = (sel) => p.evaluate((sel) => { const e = document.querySelector("#g5-box " + sel); if (!e) return false; e.dispatchEvent(new MouseEvent("click", { bubbles: true })); return true; }, sel);
const text = () => p.evaluate(() => document.getElementById("g5-box").innerText);
const shot = (n) => p.screenshot({ path: "/tmp/bos/gm-" + n + "-" + W + ".png", fullPage: true });
// only Blackout is on the page
const shown = await p.evaluate(() => Array.from(document.querySelectorAll("#console > *")).filter((e) => getComputedStyle(e).display !== "none").map((e) => e.id || e.className));
ok("only Blackout and the estate drawer are shown: " + shown.join(", "), shown.includes("g5-panel") && shown.includes("bo-more") && !shown.some((x) => /g[1-4]-|night|treasury|clock|noms|reviews|summary/.test(x)));
ok("the drawer holds messages, who is around and coins", await p.evaluate(() => ["messages-panel", "active-panel", "rooms-panel"].every((id) => document.getElementById(id).closest("#bo-more"))));
ok("the panel offers the set-up", await click('[data-g5="setup"]')); await sleep(900);
let v = await call("GET", "/api/host/blackout"); const R = v.roster;
ok("set up from the console; the squares tab is open", v.status === "setup" && /Players are hiding/.test(await text()) && !!(await p.$("#g5s-" + R[0])));
const sqs = ["C7", "H7", "C2", "J10", "A1", "E5", "B9", "I3"];
for (let i = 0; i < R.length; i++) { await p.$eval("#g5s-" + R[i], (e, s) => { e.value = s; }, sqs[i]); await click('[data-g5="savesq"][data-n="' + R[i] + '"]'); await sleep(250); }
v = await call("GET", "/api/host/blackout");
ok("every square typed and saved", v.players.every((x, i) => x.sq) && v.log.filter((e) => /^hid P/.test(e.t)).length === R.length);
await shot("1-squares");
// a few moves, as players would make them
const [A, B, C] = R;
await call("POST", "/api/host/coins", { number: A, amount: 30 });
await act(A, { a: "buy", item: "range" }); await act(A, { a: "buy", item: "beam" });
ok("the start button", await click('[data-g5="start"]')); await sleep(900);
await act(A, { a: "fire", d: "r", m: [], q: 0, r: true });
await act(A, { a: "fire", d: "u", m: [[2, 3, "\\"]], q: 1 });
await act(B, { a: "fire", d: "l", m: [], q: 0 });
await act(A, { a: "guess", n: B, sq: [7, 6] }); await act(A, { a: "guess", n: C, sq: [5, 5] });
await act(B, { a: "guess", n: A, sq: [2, 6] });
await p.reload({ waitUntil: "networkidle0" }); await sleep(1500);
ok("live: the stats say 3 beams fired and 2 items bought", /3\/\d+\s*beams fired/.test(await text()) && /2\s*items bought/.test(await text()));
await click('[data-g5="pick"][data-n="' + A + '"]'); await sleep(300);
ok("P" + A + "'s board: their square, 2 beams numbered, guesses marked right and wrong", (await p.$$eval("#g5-box .g5b-num", (e) => e.length)) === 2 && (await p.$$eval("#g5-box .g5b-guess.ok", (e) => e.length)) === 1 && (await p.$$eval("#g5-box .g5b-guess.no", (e) => e.length)) === 1);
ok("the beams list shows the rangefinder distance and the mirror", /RANGEFINDER/.test(await text()) && /P\d+ at 5 \(H7\)/.test(await text()) && /mirrors C4 \\/.test(await text()));
ok("what they bought, with prices", /\+1 beam, 1 rangefinder \(0 left\) · paid 15/.test(await text()));
await click('[data-g5="shot"][data-k="1"]'); await sleep(200);
ok("tapping beam 2 draws its mirror", (await p.$$eval("#g5-box .g5b-mir", (e) => e.length)) === 1 && (await p.$$eval("#g5-box .g5b-beam.on", (e) => e.length)) === 1);
await shot("2-player");
await click('[data-g5="tab"][data-v="log"]'); await sleep(200);
const lt = await text();
ok("the game log has the GM's and the players' moves in words", /set up Blackout for/.test(lt) && /bought a rangefinder for 10 coins/.test(lt) && /fired beam 1 of 11 \(RANGEFINDER\)/.test(lt) && /guessed P\d+ is on H7: RIGHT/.test(lt) && /started Blackout/.test(lt));
await p.select("#g5-logf", String(B)); await sleep(200);
ok("the log filters by player", !/bought a rangefinder/.test(await text()) && /fired beam 1 of 10/.test(await text()));
await shot("3-log");
await click('[data-g5="tab"][data-v="count"]'); await sleep(200);
ok("the count tab shows what the count would do", /would be/i.test(await text()));
await click('[data-g5="tab"][data-v="map"]'); await sleep(200);
ok("the map shows everyone", (await p.$$eval("#g5-box .g5-map td.on", (e) => e.length)) === R.length);
ok("no page errors: " + errs.join(" | "), errs.length === 0);
await br.close();
await call("POST", "/api/host/blackout", { do: "reset" }); await call("POST", "/api/host/coins", { number: A, amount: -30 });
console.log(failed ? failed + " FAILED" : "ALL PASS"); process.exit(failed ? 1 : 0);
