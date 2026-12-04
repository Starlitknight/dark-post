import fs from "fs"; import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8")), host = { Cookie: S.host }, tok = (n) => S.tokens[S.numOf.indexOf(n)];
const call = async (m, path, body, headers = {}) => { const r = await fetch(BASE + path, { method: m, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); j.http = r.status; return j; };
const before = ((await call("GET", "/api/host/heist", null, host)).practice || {})["5"] || { games: 0, done: 0, rounds: 0 };
// bad reports are refused
ok("no login: refused", (await call("POST", "/api/heist/practice", { kind: "round", game: "abcdef12", round: 1, col: "G", found: 3, gave: 1 })).http === 403);
ok("impossible find: refused", (await call("POST", "/api/heist/practice", { kind: "round", game: "abcdef12", round: 1, col: "G", found: 9, gave: 1 }, { "X-Seat": tok(5) })).http === 400);
ok("more in than found: refused", (await call("POST", "/api/heist/practice", { kind: "round", game: "abcdef12", round: 1, col: "R", found: 3, gave: 5 }, { "X-Seat": tok(5) })).http === 400);
// a full practice game in the browser, as player 5, telling one lie
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.setCookie({ name: "dp_seat", value: tok(5), url: BASE });
await p.goto(BASE + "/heist-practice.html?n=5&t=3.5.6-16.7.13-15.2.12-8.9.1&from=heist", { waitUntil: "networkidle0" }); await sleep(600);
const tap = (sel) => p.evaluate((q) => document.querySelector(q).click(), sel);
await p.evaluate(() => { window.VG_TEST.speed(0.05); document.getElementById("vg-go").click(); });
for (let r = 0; r < 3; r++) {
  await p.waitForFunction(() => window.VG_TEST.S.phase === "pick" && !window.VG_TEST.S.busy, { timeout: 30000 });
  await tap('.vg-pick[data-v="' + ["R", "B", "G"][r] + '"]'); await sleep(200); await tap("#vg-yes");
  await p.waitForFunction(() => ["split", "talk"].includes(window.VG_TEST.S.phase), { timeout: 30000 });
  if (await p.evaluate(() => window.VG_TEST.S.phase === "split")) await tap("#vg-stash");
  await p.waitForFunction(() => window.VG_TEST.S.phase === "talk" && !window.VG_TEST.S.busy && !!document.getElementById("vg-say"), { timeout: 30000 });
  if (r === 0) { await tap('[data-sk="gave"][data-st="1"]'); await tap('[data-sk="found"][data-st="1"]'); }
  await tap("#vg-say"); await sleep(300);
  await p.waitForFunction(() => !!document.getElementById("vg-next"), { timeout: 30000 }); await tap("#vg-next"); await sleep(300);
}
for (let k = 0; k < 60 && !(await p.$(".vg-ledger")); k++) { await sleep(400); if (await p.$("#vg-pay")) await tap("#vg-pay"); else if (await p.$("#vg-beat")) await tap("#vg-beat").catch(() => {}); }
await sleep(1200);
const after = ((await call("GET", "/api/host/heist", null, host)).practice || {})["5"];
ok("3 rounds recorded (" + before.rounds + " → " + (after && after.rounds) + ")", after && after.rounds === before.rounds + 3);
ok("one game started and finished", after.games === before.games + 1 && after.done === before.done + 1);
ok("the lie was counted", after.lies >= 1 && after.claims >= 3);
ok("the console view hides the dedupe keys", after.seen === undefined);
// replaying the same report does not double count
const gid = await p.evaluate(() => window.VG_TEST.S.gid);
await call("POST", "/api/heist/practice", { kind: "round", game: gid, round: 1, col: "R", found: 0, gave: 0 }, { "X-Seat": tok(5) });
ok("a repeated report is not counted twice", ((await call("GET", "/api/host/heist", null, host)).practice["5"].rounds) === after.rounds);
// the console
const c = await (await b.createBrowserContext()).newPage(); await c.setViewport({ width: 1280, height: 900 });
await c.setCookie({ name: "dp_host", value: S.host.split("=")[1], url: BASE });
await c.goto(BASE + "/host", { waitUntil: "networkidle0" }); await sleep(2500);
const txt = await c.$eval(".g3-pr", (el) => el.innerText).catch(() => "");
ok("the console shows the practice table", /Practice vs bots/i.test(txt) && /have practised/.test(txt) && /Not yet/.test(txt));
await c.evaluate(() => document.querySelector(".g3-pr").scrollIntoView()); await sleep(300);
await c.screenshot({ path: "/tmp/hs/practice-stats.png" });
ok("no page errors " + JSON.stringify(errs), errs.length === 0);
await b.close(); process.exit(failed ? 1 : 0);
