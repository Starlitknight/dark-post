import fs from "fs"; import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8")), host = { Cookie: S.host }, tok = (n) => S.tokens[S.numOf.indexOf(n)];
const call = async (m, path, body, headers = {}) => { const r = await fetch(BASE + path, { method: m, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); return r.json().catch(() => ({})); };
await call("POST", "/api/host/heist", { do: "reset" }, host); await call("POST", "/api/host/heist", { do: "start" }, host);
await call("POST", "/api/heist/open", { col: "G" }, { "X-Seat": tok(3) }); await call("POST", "/api/heist/stash", { gave: 0 }, { "X-Seat": tok(3) });
await call("POST", "/api/heist/open", { col: "B" }, { "X-Seat": tok(7) });
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const pl = await (await b.createBrowserContext()).newPage(); await pl.setCookie({ name: "dp_seat", value: tok(5), url: BASE }); await pl.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(2000);
const errs = [];
for (const [W, H] of [[1280, 900], [390, 844]]) {
  const c = await (await b.createBrowserContext()).newPage(); await c.setViewport({ width: W, height: H, deviceScaleFactor: W < 600 ? 2 : 1, isMobile: W < 600 });
  c.on("pageerror", (e) => errs.push(e.message));
  await c.setCookie({ name: "dp_host", value: S.host.split("=")[1], url: BASE });
  await c.goto(BASE + "/host", { waitUntil: "networkidle0" }); await sleep(3000);
  if (W === 1280) {
    ok("Who is around sits right under The Heist, not in an archive", await c.evaluate(() => { const a = document.getElementById("active-panel"); return a.previousElementSibling && a.previousElementSibling.id === "g3-panel" && !a.closest("details"); }));
    const order = await c.evaluate(() => [...document.querySelectorAll(".ac-row")].map((r) => r.querySelector(".ac-who b").textContent));
    ok("P5 (connected) is first: " + order.slice(0, 4).join(", "), order[0] === "P5");
    const groups = await c.evaluate(() => [...document.querySelectorAll(".ac-group")].map((g) => g.textContent));
    ok("grouped by recency: " + groups.join(" | "), /Online now/.test(groups[0]));
    ok("Heist status shown", await c.evaluate(() => /Played round 1/.test(document.getElementById("active-box").innerText) && /Opened, not split/.test(document.getElementById("active-box").innerText) && /Round 1 not played/.test(document.getElementById("active-box").innerText)));
    ok("the Game 1 score is gone", await c.evaluate(() => !document.querySelector(".act-score")));
  }
  await c.evaluate(() => document.getElementById("active-panel").scrollIntoView()); await sleep(300);
  await c.screenshot({ path: `/tmp/hs/around_${W}.png` });
}
ok("no page errors " + JSON.stringify(errs), errs.length === 0);
await b.close(); process.exit(failed ? 1 : 0);
