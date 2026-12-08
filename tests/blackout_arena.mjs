// The arena once Ten Doors is over: dressed for Blackout, and its attendant offers practice against the bots until
// Blackout starts (and beside the game once it is on). Run on a test server where Ten Doors has been counted.
import fs from "fs"; import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8")), host = { Cookie: S.host };
const call = async (m, p, b) => { const r = await fetch(BASE + p, { method: m, headers: { "Content-Type": "application/json", ...host }, body: b ? JSON.stringify(b) : undefined }); return r.json(); };
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await call("POST", "/api/host/blackout", { do: "reset" });
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 860 });
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
const roster = (await call("GET", "/api/host/blackout")).roster, who = roster[roster.length - 1];
await p.setCookie({ name: "dp_seat", value: S.tokens[S.numOf.indexOf(who)], url: BASE });
await p.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(2000);
for (let i = 0; i < 4; i++) { const later = await p.evaluate(() => { const b = Array.from(document.querySelectorAll("button")).find((e) => /^later$/i.test(e.innerText.trim()) && e.offsetParent); if (b) { b.click(); return true; } return false; }); if (!later) break; await sleep(800); }
await p.evaluate(() => { const x = document.createElement("button"); x.setAttribute("data-act", "go"); x.setAttribute("data-scene", "arena"); document.getElementById("app").appendChild(x); x.click(); });
await sleep(2500);
ok("the arena is dressed for Blackout", await p.evaluate(() => !!document.querySelector('image[href="/art/rooms/arena-blackout.webp"]')));
// walk to the attendant
const said = await p.evaluate(() => document.body.innerText);
await p.screenshot({ path: "/tmp/bos/arena-1.png" });
await p.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(1500);
for (let i = 0; i < 4; i++) { const later = await p.evaluate(() => { const b = Array.from(document.querySelectorAll("button")).find((e) => /^later$/i.test(e.innerText.trim()) && e.offsetParent); if (b) { b.click(); return true; } return false; }); if (!later) break; await sleep(800); }
await p.evaluate(() => { const d = document.getElementById("dr"); if (d) d.remove(); });
await p.waitForFunction(() => { const m = document.getElementById("menu-btn"); return m && !m.disabled; }, { timeout: 8000 }).catch(() => {});
await p.evaluate(() => document.getElementById("menu-btn").click()); await sleep(700);
await p.screenshot({ path: "/tmp/bos/arena-menu.png" });
ok("the menu offers practice", /Blackout against bots/i.test(await p.evaluate(() => document.body.innerText)));
await p.screenshot({ path: "/tmp/bos/arena-menu.png" });
// in the arena, at the stage: its button takes the player to practice
await fetch(BASE + "/api/move", { method: "POST", headers: { "Content-Type": "application/json", "X-Seat": S.tokens[S.numOf.indexOf(who)] }, body: JSON.stringify({ r: "arena", x: 750, y: 960 }) });
await p.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(2500);
for (let i = 0; i < 4; i++) { const later = await p.evaluate(() => { const b = Array.from(document.querySelectorAll("button")).find((e) => /^later$/i.test(e.innerText.trim()) && e.offsetParent); if (b) { b.click(); return true; } return false; }); if (!later) break; await sleep(800); }
await p.evaluate(() => { const d = document.getElementById("dr"); if (d) d.remove(); }); await sleep(800);
await p.screenshot({ path: "/tmp/bos/arena-room.png" });
const btxt = await p.evaluate(() => document.body.innerText);
ok("at the stage the button says Practise Blackout", /Practise Blackout/i.test(btxt));
const clicked = await p.evaluate(() => { const b = Array.from(document.querySelectorAll("button")).find((e) => /Practise Blackout/i.test(e.innerText) && e.offsetParent); if (b) { b.click(); return true; } return false; });
await sleep(1500);
ok("and it opens practice: " + p.url(), clicked && /practice=1/.test(p.url()));
ok("no page errors: " + errs.join(" | "), errs.length === 0);
await b.close();
console.log(failed ? failed + " FAILED" : "ALL PASS"); process.exit(failed ? 1 : 0);
