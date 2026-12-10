// The Blackout count film in the estate: after the count it pops up once for a player, plays, is remembered, and
// "Watch the count" replays it. Sets up and counts a game of its own, then takes it all back. Test server (DP_TEST=1).
import fs from "fs";
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8"));
const host = { Cookie: S.host }, tok = (n) => S.tokens[S.numOf.indexOf(n)], seat = (n) => ({ "X-Seat": tok(n) });
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); let j = {}; try { j = await r.json(); } catch (e) {} j.http = r.status; return j; };
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = (body) => call("POST", "/api/host/blackout", body, host);
await H({ do: "reset" });
const dv = await call("GET", "/api/host/doors", null, host);
if (dv.status === "open") await call("POST", "/api/host/doors", { do: "count", force: true }, host);
let hv = await call("GET", "/api/host/blackout", null, host);
const R = hv.roster, spots = ["C7", "H7", "F3", "I9", "A1", "J1", "E10", "B4"], COLS = "ABCDEFGHIJ";
await H({ do: "setup" });
for (let i = 0; i < R.length; i++) await H({ do: "player", n: R[i], sq: spots[i] });
await H({ do: "start" });
const at = (s) => [COLS.indexOf(s[0]), Number(s.slice(1)) - 1];
// everyone fires a few beams; player i finds the next i players and gets one wrong
for (let i = 0; i < R.length; i++) {
  for (const d of ["u", "r", "d"].slice(0, 1 + (i % 3))) await call("POST", "/api/blackout/act", { a: "fire", d, m: [[2, 2, "/"]] }, seat(R[i]));
  for (let k = 1; k <= i % 6; k++) { const j = (i + k) % R.length; await call("POST", "/api/blackout/act", { a: "guess", n: R[j], sq: at(spots[j]) }, seat(R[i])); }
  if (i % 4 === 3) { const j = (i + 7) % R.length; await call("POST", "/api/blackout/act", { a: "guess", n: R[j], sq: [9, 9] }, seat(R[i])); }
}
hv = await H({ do: "count" });
ok("counted", hv.http === 200 && hv.view.status === "done");
const rank = hv.view.end.rank;
// a player who has already watched it (on any phone) is not shown it again: pick a winner and an out player who have not
const fresh = async (n) => !((await call("GET", "/api/hall", null, seat(n))).heard || []).includes("blackout5film");
let who = null, outN = null;
for (const r of rank) if (!r.out && who == null && (await fresh(r.n))) who = r.n;
for (const r of rank.slice().reverse()) if (r.out && outN == null && (await fresh(r.n))) outN = r.n;
ok("players who have not seen the film yet: " + who + ", " + outN, who != null && outN != null);

const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
async function visit(n, tag) {
  const cx = await b.createBrowserContext(), p = await cx.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
  await p.setCookie({ name: "dp_seat", value: tok(n), url: BASE });
  await p.goto(BASE + "/", { waitUntil: "networkidle0" });
  await p.evaluate(() => { try { Object.keys(localStorage).forEach((k) => { if (/heard/i.test(k)) { const v = localStorage.getItem(k); localStorage.setItem(k, v.replace(/"blackout5film",?/g, "")); } }); } catch (e) {} });
  // other films the player has not seen yet are let past first
  for (let i = 0; i < 4; i++) { await p.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(3500); if (await p.$("#bk")) break; const other = await p.$("[data-dr=later], [data-dr=close]"); if (other) { await other.click(); await sleep(500); } }
  const gate = await p.$(".bk-gate");
  ok(tag + ": the Watch card pops up in the estate", !!gate); await p.screenshot({ path: "/tmp/bkt/" + tag + "-gate.png" });
  if (gate) {
    await p.click("[data-bk=watch]"); await sleep(7000); await p.screenshot({ path: "/tmp/bkt/" + tag + "-mid.png" });
    ok(tag + ": it plays, with the map lit", await p.$eval(".bk-scene", (e) => e.innerText.length > 0));
    for (let i = 0; i < 10; i++) { const s = await p.$(".bk-skip:not([hidden])"); if (!s) break; await s.click(); await sleep(500); }
    await sleep(3500); await p.screenshot({ path: "/tmp/bkt/" + tag + "-end.png" });
    const txt = await p.$eval(".bk-scene", (e) => e.innerText);
    ok(tag + ": it ends on how many remain, with a way back", /REMAIN/i.test(txt) && !!(await p.$("[data-bk=close]")));
    await p.click("[data-bk=close]"); await sleep(600);
    ok(tag + ": closing it leaves the film", !(await p.$("#bk")));
    if (tag === "out") ok("out: then they are taken to their last words", /lastwords/.test(await p.url()) || /last words/i.test(await p.$eval("body", (e) => e.innerText)));
    await p.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(4500);
    ok(tag + ": it does not pop up a second time", !(await p.$("#bk")));
    // the menu replays it (a player who is out is on their last words first; their menu comes after)
    if (tag === "out") { ok("out: back in the estate they go to their last words", /last words/i.test(await p.$eval("body", (e) => e.innerText))); }
    else {
    if (await p.$("#menu-btn:not([disabled])")) { await p.click("#menu-btn"); await sleep(500); }
    await p.evaluate(() => { const b = [...document.querySelectorAll("#menu [data-act=blackoutGo]")][0]; if (b) b.click(); });
    await sleep(1500);
    const again = await p.$("#bk");
    ok(tag + ": Watch the count replays it, straight away", !!again && !(await p.$(".bk-gate")));
    if (again) { await sleep(800); await p.keyboard.press("Escape"); }
    }
  }
  ok(tag + ": no page errors " + errs.slice(0, 2).join(" | "), errs.length === 0);
  await cx.close();
}
if (who != null) await visit(who, "winner");
if (outN != null) await visit(outN, "out");
await b.close();
await H({ do: "reset" });
console.log(failed ? failed + " FAILED" : "ALL PASS"); process.exit(failed ? 1 : 0);
