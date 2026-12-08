// The Ten Doors count film in the estate: it pops up once for a player who has not seen it, plays, is remembered,
// and the menu replays it. Run on a test server where Ten Doors has been counted.
import fs from "fs";
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8"));
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tok = S.tokens[Number(process.env.SEAT || 1)];
const st = await (await fetch(BASE + "/api/doors", { headers: { "X-Seat": tok } })).json();
ok("Ten Doors is counted here", st.status === "done" && !!st.end);
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.setCookie({ name: "dp_seat", value: tok, url: BASE });
// forget that this player has seen it
await p.goto(BASE + "/", { waitUntil: "networkidle0" });
await p.evaluate(() => { try { Object.keys(localStorage).forEach((k) => { if (/heard/i.test(k)) { const v = localStorage.getItem(k); localStorage.setItem(k, v.replace(/"doors4film",?/g, "")); } }); } catch (e) {} });
await p.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(800);
for (let i = 0; i < 3 && (await p.url()).includes("/doors"); i++) { await p.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(800); }
await sleep(2500);
const gate = await p.$(".dr-gate");
ok("the Watch card pops up in the estate", !!gate); await p.screenshot({ path: "/tmp/dr/estate-gate.png" });
if (gate) {
  await p.click("[data-dr=watch]"); await sleep(9000); await p.screenshot({ path: "/tmp/dr/estate-mid.png" });
  ok("it plays", await p.$eval(".dr-scene", (e) => e.innerText.length > 0));
  for (let i = 0; i < 8; i++) { const s = await p.$(".dr-skip:not([hidden])"); if (!s) break; await s.click(); await sleep(400); }
  await sleep(3500); await p.screenshot({ path: "/tmp/dr/estate-end.png" });
  ok("it ends on how many remain, with a way back", /REMAIN/i.test(await p.$eval(".dr-scene", (e) => e.innerText)) && !!(await p.$("[data-dr=close]")));
  await p.click("[data-dr=close]"); await sleep(600);
  ok("closing it leaves the estate", !(await p.$("#dr")));
  await p.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(4000);
  ok("it does not pop up a second time", !(await p.$("#dr")));
}
ok("no page errors: " + errs.slice(0, 3).join(" | "), errs.length === 0);
await b.close(); console.log(failed ? failed + " FAILED" : "ALL PASS"); process.exit(failed ? 1 : 0);
