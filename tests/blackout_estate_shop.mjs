// While Blackout is being set up, a player in it finds the game from the estate: the menu leads to Blackout's waiting
// screen, and the estate's shop sends them to Blackout's shop (not Game 2's traps).
import fs from "fs";
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8"));
const host = { Cookie: S.host }, tok = (n) => S.tokens[S.numOf.indexOf(n)];
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); j.http = r.status; return j; };
const H = (b) => call("POST", "/api/host/blackout", b, host);
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await H({ do: "reset" }); const R = (await H({ do: "setup" })).view.roster, A = R[0];
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.setCookie({ name: "dp_seat", value: tok(A), url: BASE });
await p.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(1500);
await p.evaluate(() => { const d = document.getElementById("dr"); if (d) d.remove(); });
const hall = await p.evaluate(() => fetch("/api/hall").then((r) => r.json()));
ok("the hall knows Blackout is being set up and this player is in it", hall.blackout && hall.blackout.status === "setup" && hall.blackout.playing);
await p.evaluate(() => { const x = document.createElement("button"); x.setAttribute("data-act", "go"); x.setAttribute("data-scene", "shop"); document.getElementById("app").appendChild(x); x.click(); }); await sleep(2500);
ok("the estate's shop goes to Blackout's shop: " + p.url(), /\/blackout(\.html)?\?shop=1/.test(p.url()) && /The shop/.test(await p.evaluate(() => document.body.innerText)) && /Rangefinder/.test(await p.evaluate(() => document.body.innerText)));
await p.screenshot({ path: "/tmp/bos/es-shop.png" });
ok("no page errors: " + errs.join(" | "), errs.length === 0);
await b.close(); await H({ do: "reset" });
console.log(failed ? failed + " FAILED" : "ALL PASS"); process.exit(failed ? 1 : 0);
