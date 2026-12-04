import fs from "fs"; import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8")), host = { Cookie: S.host }, tok = (n) => S.tokens[S.numOf.indexOf(n)];
const call = async (m, path, body, headers = {}) => { const r = await fetch(BASE + path, { method: m, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); j.http = r.status; return j; };
await call("POST", "/api/host/heist", { do: "reset" }, host); await call("POST", "/api/host/heist", { do: "start" }, host);
for (let r = 0; r < 3; r++) { await call("POST", "/api/heist/open", { col: "G" }, { "X-Seat": tok(16) }); await call("POST", "/api/heist/stash", { gave: 0 }, { "X-Seat": tok(16) }); }
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errs = [];
// the Heist page, a player who has just played their third round
const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
p.on("pageerror", (e) => errs.push("heist: " + e.message));
await p.setCookie({ name: "dp_seat", value: tok(16), url: BASE });
await p.goto(BASE + "/heist", { waitUntil: "networkidle0" }); await sleep(1500);
if (await p.$("#vg-quiet")) await p.click("#vg-quiet"); else if (await p.$("#vg-say")) await p.click("#vg-say");
await sleep(3500);
ok("after round 3 the Heist page asks for a review", !!(await p.$("#review")) && /Your 3 rounds are done/i.test(await p.$eval("#vg-action", (el) => el.innerText).catch(() => "")));
await p.screenshot({ path: "/tmp/hs/rv-heist.png" });
await p.click('[data-star="5"]'); await p.click("#rv-send"); await sleep(800);
ok("it sends from the Heist page", /Thank you/.test(await p.$eval("#review", (el) => el.innerText).catch(() => "")));
const rv = (await call("GET", "/api/hall", null, { "X-Seat": tok(16) })).review;
ok("saved on the server (5 stars)", rv && rv.stars === 5);
// the estate, someone who has not reviewed: 15 seconds
const q = await (await b.createBrowserContext()).newPage(); await q.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
q.on("pageerror", (e) => errs.push("estate: " + e.message));
await q.setCookie({ name: "dp_seat", value: tok(6), url: BASE });
await q.goto(BASE + "/", { waitUntil: "networkidle0" });
const t0 = Date.now(); let shown = false;
for (let i = 0; i < 40 && !shown; i++) { await sleep(1000); shown = !!(await q.$("#review")); }
ok("the estate asks after about 15 seconds (" + Math.round((Date.now() - t0) / 1000) + " s)", shown && Date.now() - t0 < 30000);
ok("no page errors " + JSON.stringify(errs), errs.length === 0);
await b.close(); process.exit(failed ? 1 : 0);
