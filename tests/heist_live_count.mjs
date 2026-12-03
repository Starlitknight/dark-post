// The count on the live page: a caught player pays a bribe in the browser; after the GM settles, the full count and truth play; a non-player can watch.
import fs from "fs";
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", W = 390, H = 844;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8"));
const host = { Cookie: S.host }, tok = (n) => S.tokens[S.numOf.indexOf(n)];
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); j.http = r.status; return j; };
await call("POST", "/api/host/heist", { do: "reset" }, host);
await call("POST", "/api/host/heist", { do: "start" }, host);
const teams = (await call("GET", "/api/host/heist", null, host)).teams;
for (let r = 1; r <= 3; r++) {
  for (const [ti, t] of teams.entries()) for (const n of t) {
    await call("POST", "/api/heist/open", { col: ["G", "B", "R", "B"][ti] }, { "X-Seat": tok(n) });
    const v = await call("GET", "/api/heist", null, { "X-Seat": tok(n) }); const f = v.me.pending.found;
    await call("POST", "/api/heist/stash", { gave: ti === 0 ? f : Math.floor(f / 2) }, { "X-Seat": tok(n) });
  }
  await call("POST", "/api/host/heist", { do: "next" }, host);
}
let c = await call("POST", "/api/host/heist", { do: "count" }, host);
if (c.http === 409) { const tv = await call("GET", "/api/host/heist", null, host); c = await call("POST", "/api/host/heist", { do: "count", order: tv.projection.order }, host); }
ok("count ran", c.http === 200);
const view = (await call("GET", "/api/host/heist", null, host)).end;
const briber = view.bribers[0], other = view.bribers.slice(1);
const all = teams.flat(), watcher = [...Array(16)].map((_, i) => i + 1).find((n) => !all.includes(n) && S.numOf.includes(n));
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errs = [];
const open = async (n) => { const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({ width: W, height: H, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); p.on("pageerror", (e) => errs.push(n + ": " + e.message)); await p.setCookie({ name: "dp_seat", value: tok(n), url: BASE }); await p.goto(BASE + "/heist.html", { waitUntil: "networkidle0" }); await sleep(1000); await p.evaluate(() => window.VG_TEST.speed(0.1)); return p; };
const p = await open(briber);
ok("a caught player is offered the count", await p.evaluate(() => !!document.getElementById("vg-count")));
await p.click("#vg-count");
// step through the beats until the bribe slider appears
for (let k = 0; k < 12 && !(await p.$("#vg-pay")); k++) { await sleep(900); const nx = await p.$("#vg-beat"); if (nx && !(await p.$("#vg-pay"))) await nx.click().catch(() => {}); }
await p.screenshot({ path: "/tmp/hs/count-1-bribe.png" });
ok("the bribe slider is shown", !!(await p.$("#vg-pay")));
await p.evaluate(() => { const r = document.getElementById("vg-brange"); r.value = Math.min(4, +r.max); r.dispatchEvent(new Event("input")); });
await p.click("#vg-pay"); await sleep(1500);
const sv = await call("GET", "/api/heist", null, { "X-Seat": tok(briber) });
ok("the bribe is on the server", sv.end && sv.end.myBribe != null);
await p.screenshot({ path: "/tmp/hs/count-2-paid.png" });
ok("after paying: waiting for the GM", await p.evaluate(() => /The result comes/.test(document.body.textContent)));
for (const n of other.slice(0, 2)) await call("POST", "/api/heist/bribe", { amount: 1 }, { "X-Seat": tok(n) });
const st = await call("POST", "/api/host/heist", { do: "settle" }, host);
ok("settled", st.http === 200);
await p.goto(BASE + "/heist.html", { waitUntil: "networkidle0" }); await sleep(1000); await p.evaluate(() => window.VG_TEST.speed(0.1));
await p.click("#vg-count");
for (let k = 0; k < 20 && !(await p.evaluate(() => !!document.querySelector(".vg-ledger"))); k++) { await sleep(900); const nx = await p.$("#vg-beat"); if (nx) await nx.click().catch(() => {}); }
await p.screenshot({ path: "/tmp/hs/count-3-truth.png" });
ok("the truth table shows every player", await p.evaluate(() => document.querySelectorAll(".vg-ledger .vg-lrow, .vg-ledger tr").length >= 12 || document.querySelectorAll(".vg-lcell").length >= 36));
const w = await open(watcher);
await w.screenshot({ path: "/tmp/hs/count-4-watch.png" });
ok("a non-player sees the count button", await w.evaluate(() => !!document.getElementById("vg-count")));
ok("no page errors " + JSON.stringify(errs.slice(0, 3)), errs.length === 0);
await b.close(); process.exit(failed ? 1 : 0);
