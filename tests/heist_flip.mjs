import puppeteer from "puppeteer-core";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.goto("http://127.0.0.1:8787/heist-practice.html?n=5&t=3.5.6-16.7.13-15.2.12-8.9.1", { waitUntil: "networkidle0" }); await sleep(800);
await p.evaluate(() => { const T = window.VG_TEST; T.speed(0.1); document.getElementById("vg-go").click(); });
await sleep(600);
await p.evaluate(() => { const T = window.VG_TEST, S = T.S; S.players.forEach((q) => { q.gave = q.ti < 2 ? 5 : 3; q.pocket = 2; q.rounds = [{ col: "G", found: 3, gave: 1 }, { col: "G", found: 3, gave: 1 }, { col: "G", found: 3, gave: 1 }]; }); S.round = 3; T.settle(); S.step = 0; T.go("count"); });
let seen = false;
for (let k = 0; k < 30 && !seen; k++) { await sleep(250); seen = await p.evaluate(() => !!document.querySelector(".vg-flip")); }
await sleep(700); await p.screenshot({ path: "/tmp/hs/flip.png" });
console.log((seen ? "PASS" : "FAIL") + " coin flip shown for tied bags; flips=" + JSON.stringify(await p.evaluate(() => window.VG_TEST.S.end.flips)) + " errs=" + JSON.stringify(errs));
await b.close();
