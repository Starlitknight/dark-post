// The end of The Ladder as every player is shown it: the last stage ends, the game is over, who is out, who was paid, what is next.
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", SH = "/tmp/fin";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (label, cond) => { console.log((cond ? "PASS  " : "FAIL  ") + label); if (!cond) failed++; };
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); return Object.assign(await r.json(), { status: r.status, cookie: r.headers.get("set-cookie") }); };
const login = await call("POST", "/api/host/login", { passphrase: "lantern-walk-seven" });
const host = { Cookie: login.cookie.split(";")[0] };
await call("POST", "/api/host/invites", { names: Array.from({ length: 16 }, (_, i) => "Guest " + (i + 1)) }, host);
await call("POST", "/api/host/settings", { opensAt: new Date(Date.now() + 864e5).toISOString() }, host);
const tokens = (await call("GET", "/api/host/state", null, host)).invites.map((i) => i.token);
const seat = (i) => ({ "X-Seat": tokens[i] });
for (let i = 0; i < 16; i++) {
  await call("POST", "/api/respond", { accept: true }, seat(i));
  await call("POST", "/api/enter", {}, seat(i));
  await call("POST", "/api/seal", { bag: i < 5 ? 2 : 1 }, seat(i));
  await call("POST", "/api/avatar", { avatar: { s: i % 6, h: (i * 3) % 20, c: i % 6, g: i % 3 === 0 ? 1 : 0, b: i % 5, m: 0, o: i % 9 } }, seat(i));
  await call("POST", "/api/commit", { play: true }, seat(i));
}
await call("POST", "/api/host/reveal", {}, host);
for (let i = 0; i < 16; i++) await call("POST", "/api/seen", {}, seat(i));
const TIE = process.env.TIE === "1";
await call("POST", "/api/host/night/start", { game: "ladder" }, host);
// five stages. One seat stops playing after stage 2, so the bottom of the ladder is clear (unless a level finish is wanted).
const LAZY = 10;
for (let stage = 1; stage <= 5; stage++) {
  for (let i = 0; i < 16; i++) {
    if (!TIE && i === LAZY) continue; // never plays: clearly last
    if (TIE && (i === LAZY || i === 11)) continue; // two seats never play: they finish level at the bottom, having never met... the GM decides
    const v = await call("GET", "/api/night", null, seat(i));
    const hand = v.hand.slice().sort(() => Math.random() - 0.5);
    await call("POST", "/api/night/seal", { plays: v.opponents[stage - 1].map((opp, k) => ({ opp, card: hand[k] })) }, seat(i));
  }
  await call("POST", "/api/host/night/stage", {}, host);
}
const end = await call("GET", "/api/night", null, seat(8));
console.log("status", end.status, "out", end.result.out, "last", JSON.stringify(end.result.last), "prizes", JSON.stringify(end.result.prizes), "you", end.you);
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const phone = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const open = async (i) => {
  const page = await (await browser.createBrowserContext()).newPage();
  page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message));
  await page.setViewport(phone);
  await page.setCookie({ name: "dp_seat", value: tokens[i], url: BASE });
  await page.goto(BASE + "/?notype=1", { waitUntil: "networkidle0" });
  return page;
};
const megaText = (p) => p.evaluate(() => { const m = document.getElementById("mega"); return m ? m.innerText.replace(/\s+/g, " ") : ""; });
// a player in the middle of the ladder opens the game after it ended
const prizeSeat = tokens.findIndex((_, i) => false);
const page = await open(8);
for (let k = 0; k < 60; k++) { if (await page.$("#mega.finale")) break; await sleep(200); }
ok("opening the game after the last stage, the ending plays by itself", !!(await page.$("#mega.finale")));
let fr = 0; const beats = {}; const t0 = Date.now();
const seenBeat = async () => {
  const t = await megaText(page);
  const mark = (k, re) => { if (!beats[k] && re.test(t)) { beats[k] = Date.now() - t0; return true; } return false; };
  if (mark("stage", /STAGE 5.*LAST CARDS ARE TURNED/i)) await page.screenshot({ path: SH + "/1-stage-ends.png" });
  if (mark("wall", /\d+ DUELS/i)) setTimeout(() => page.screenshot({ path: SH + "/2-duels.png" }).catch(() => {}), 3000);
  if (mark("ladder", /THE FINAL LADDER/i)) setTimeout(() => page.screenshot({ path: SH + "/3-final-ladder.png" }).catch(() => {}), 2600);
  if (mark("over", /GAME 1\s*IS OVER/i)) setTimeout(() => page.screenshot({ path: SH + "/4-game-over.png" }).catch(() => {}), 2600);
  if (mark("lead", /ONE PLAYER\s*LEAVES THE ESTATE/i)) setTimeout(() => page.screenshot({ path: SH + "/5-one-leaves.png" }).catch(() => {}), 1200);
  if (mark("out", /(IS OUT|YOU ARE OUT|NOBODY IS OUT YET)/i)) setTimeout(() => page.screenshot({ path: SH + "/6-out.png" }).catch(() => {}), 4700);
  if (mark("pay", /THE TOP (THREE|\d) ARE PAID|THE TOP PLAYER IS PAID/i)) setTimeout(() => page.screenshot({ path: SH + "/7-prizes.png" }).catch(() => {}), 4600);
  if (mark("next", /GAME 2.*THE LABYRINTH.*WILL BEGIN SHORTLY/i)) setTimeout(() => page.screenshot({ path: SH + "/8-game-2.png" }).catch(() => {}), 2600);
};
while (Date.now() - t0 < 60000 && !beats.next) { await page.screenshot({ path: SH + "/f" + String(fr++).padStart(4, "0") + ".jpg", type: "jpeg", quality: 82 }); await seenBeat(); }
const tEnd = Date.now();
while (Date.now() - tEnd < 5000) { await page.screenshot({ path: SH + "/f" + String(fr++).padStart(4, "0") + ".jpg", type: "jpeg", quality: 82 }); }
console.log("beats (ms):", JSON.stringify(beats), "| frames", fr, "in", Math.round((Date.now() - t0) / 100) / 10, "s");
const order = ["stage", "wall", "ladder", "over", "lead", "out", "pay", "next"];
ok("the beats come in order: stage ends, game over, who is out, who was paid, Game 2", order.every((k) => beats[k] != null) && order.every((k, i) => i === 0 || beats[k] > beats[order[i - 1]]));
const last = await megaText(page);
const outN = end.result.out;
ok("the last beat says Game 2 will begin shortly, and how many players remain", /WILL BEGIN SHORTLY/i.test(last) && last.includes((outN == null ? 16 : 15) + " players remain"));
ok("it offers to build the zone (the workshop is open)", !!(await page.$("#fn-zone")));
ok("the server remembers this player has been shown it", ((await call("GET", "/api/hall", null, seat(8))).heard || []).includes("finale1"));
await page.evaluate(() => document.getElementById("fn-zone").click()); await sleep(2500);
ok("Build your zone opens the maze workshop", !!(await page.$("#maze .mz-board svg")));
// it never plays by itself twice
const again = await open(8); await sleep(4500);
ok("coming back, it does not play again", !(await again.$("#mega")));
ok("the player's own last duels wait underneath, then the final ladder", (await again.$$("#vr .ld-duel")).length === 3 && !(await again.$(".v-gate")));
await again.evaluate(() => document.querySelector('[data-act="vNext"]').click()); await sleep(1200);
ok("and the final ladder shows the prizes and who is out", (await again.$$("#vr .rung")).length === 16 && (await again.$$("#vr .rung-prize")).length === 3);
await again.close();
// a player who had already seen the old result page still gets the ending once
await call("POST", "/api/night/seen", {}, seat(3));
const seen = await open(3);
for (let k = 0; k < 50; k++) { if (await seen.$("#mega.finale")) break; await sleep(200); }
ok("a player who had already seen the result is still shown the ending, once", !!(await seen.$("#mega.finale")));
await seen.evaluate(() => document.getElementById("mega-skip").click()); await sleep(800);
ok("Skip closes it, and it is remembered", !(await seen.$("#mega")) && ((await call("GET", "/api/hall", null, seat(3))).heard || []).includes("finale1"));
await seen.close();
// the player who is out
if (outN != null) {
  const outSeat = (await Promise.all(tokens.map((_, i) => call("GET", "/api/hall", null, seat(i))))).findIndex((h) => h.you === outN);
  const op = await open(outSeat);
  for (let k = 0; k < 60; k++) { if (await op.$("#mega.finale")) break; await sleep(200); }
  let t = ""; for (let k = 0; k < 220; k++) { t = await megaText(op); if (/YOU ARE OUT/i.test(t)) break; await sleep(200); }
  ok("the player who is out is told so", /YOU ARE OUT/i.test(t));
  await sleep(5200); await op.screenshot({ path: SH + "/6b-you-are-out.png" });
  for (let k = 0; k < 120; k++) { t = await megaText(op); if (/WILL BEGIN SHORTLY/i.test(t)) break; await sleep(200); }
  ok("and is not offered a zone to build", /WILL BEGIN SHORTLY/i.test(t) && !(await op.$("#fn-zone")) && !!(await op.$("#mega-done")));
  console.log("page errors (out)", op.errs); if (op.errs.length) failed++;
  await op.close();
}
console.log("page errors", page.errs); if (page.errs.length) failed++;
console.log(failed ? failed + " FAILED" : "NO PROBLEMS");
await browser.close();
process.exit(failed ? 1 : 0);
