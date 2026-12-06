// Game 4, Ten Doors, through the page, the way a player would play it: every tap is a real tap on the page, and the
// page is photographed on the way. Needs a game the GM has started (tests/doors_api.mjs leaves one counted: start a
// new one with tests/doors_new.mjs).
//   node tests/doors_browser.mjs <player number> [out dir] [width] [height]
// env: FAST=1 (skip the rules film) · PREF=kind,kind (doors to prefer; a kind ending in * is always preferred)
//      RELOAD=n (close and open the page again in the middle of door n, and after it; RELOAD=all: in every room) · STOP=n (stop after door n)
//      NOBID=1 (stop at the Last Door without bidding) · WAITCOUNT=1 (after the bid, wait for the count and read the result)
import fs from "fs";
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787";
const N = +process.argv[2], OUT = (process.argv[3] || "/tmp/dd/p" + N) + "/", VW = +(process.argv[4] || 390), VH = +(process.argv[5] || 740);
const PREF = (process.env.PREF || "").split(",").filter(Boolean), FAST = !!process.env.FAST, RELOAD = process.env.RELOAD === "all" ? -1 : +process.env.RELOAD || 0, STOP = +process.env.STOP || 0;
// a room that has been played part of the way: the moment to close the page and open it again
const partWay = (kind, st) => !!st && ({ croupier: st.s === "more" || (st.s === "call" && st.wins > 0), hightable: st.s === "guess" && st.wins >= 1, gallery: st.k >= 1, ace: st.s === "final", boxes: st.s === "decide", sticks: st.moves && st.moves.length >= 2, locksmith: st.s === "solve", count: st.s === "note", broker: st.bought && st.bought.length >= 1 }[kind] || false);
const S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8")), token = S.tokens[S.numOf.indexOf(N)];
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage();
const errs = [], leaks = [];
page.on("pageerror", (e) => errs.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error" && !/favicon/.test(m.text())) errs.push("console: " + m.text()); });
page.on("requestfailed", (r) => errs.push("failed: " + r.url()));
// everything the server sends this page is read: nothing hidden may be in it
page.on("response", async (r) => {
  const u = r.url();
  if (r.status() >= 400 && !/favicon/.test(u) && !(r.status() === 409 && /\/api\/doors\/act/.test(u))) errs.push(r.status() + " " + u);
  if (!/\/api\/doors/.test(u)) return;
  const raw = await r.text().catch(() => "");
  for (const word of ["sec", "house", "deal", "t0", "heads", "order", "players", "log", "trail", "story", "style", "rooms", "ctx", "coinsAt"]) if (raw.includes('"' + word + '":')) leaks.push(word);
  if (/[0-9a-f]{32}/.test(raw)) leaks.push("long hex");
  try { const v = JSON.parse(raw), rm = (v.view || v).room; if (rm && !rm.done && ((rm.kind === "gallery" && rm.st.trap != null) || (rm.kind === "ace" && rm.st.ace != null) || (rm.kind === "boxes" && rm.st.all != null) || (rm.kind === "locksmith" && rm.st.answer != null))) leaks.push("early " + rm.kind); } catch (e) {}
});
await page.setViewport({ width: VW, height: VH, deviceScaleFactor: 2, isMobile: VW < 600, hasTouch: VW < 600 });
await page.setCookie({ name: "dp_seat", value: token, url: BASE });
await page.goto(BASE + "/doors.html", { waitUntil: "networkidle0" });
await sleep(900);
let shot = 0; const seen = new Set();
const snap = async (name, once = true) => { if (once && seen.has(name)) return; seen.add(name); await page.screenshot({ path: OUT + String(++shot).padStart(2, "0") + "-" + name + ".png" }); };
const click = (sel) => page.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 10, clientY: 10 })); return true; }, sel);
// what the page shows, and what the server says of this player (asked with the page's own seat)
const state = () => page.evaluate(async () => {
  const q = (s) => !!document.querySelector(s), txt = (s) => (document.querySelector(s) || {}).textContent || "";
  let v = {};
  try { v = await (await fetch("/api/doors", { credentials: "same-origin", cache: "no-store" })).json(); } catch (e) {}
  const me = v.me || {}, rm = v.room || null, map = v.map || { floors: [] };
  return {
    status: v.status, stage: me.stage || "", floor: me.floor == null ? -9 : me.floor, at: me.at, purse: me.purse, papers: me.papers || [], q: me.q,
    kind: rm && !rm.done ? rm.kind : "", what: rm ? rm.what : "", st: rm && !rm.done ? rm.st : null, left: rm ? rm.left : 0,
    doors: [...document.querySelectorAll(".sd-door[data-door]")].map((el) => el.getAttribute("data-door")),
    kinds: map.floors.map((r) => r.map((x) => x.kind)),
    enter: q("#sd-enter"), cont: q("#sd-continue"), more: q(".sd-more.on"), open: q("#sd-open"), cards: q(".sd-cards"), on: q(".sd-card.on"), go: q("#sd-go:not([disabled])"), step: q(".sd-step"), call: q("[data-call]"),
    film: q("#sd-film:not(.out)"), filmGo: q("#sd-film-go:not([hidden])"), high: q("[data-high]"), noteq: q("[data-note]"), one: q("#sd-one"), oneText: txt("#sd-one"), next: q("[data-next]"), home: q("[data-home]"),
    curtain: q(".sd-curtain.on"), seal: q(".sd-seal"), coin: q(".sd-coinwrap"), take: q("[data-take]"), hall: q("[data-hall]"), aceTable: q("#sd-five"), keep: q("#sd-keep"), pass: q("#sd-pass"), vault: q("button[data-v]"),
    wait: q(".sd-h1s"), gate: q(".sd-gate"), reveal: q("#sd-reveal"), net: q("#sd-net:not([hidden])"), toast: q("#sd-toast:not([hidden])") ? txt("#sd-toast") : "",
    cardIds: [...document.querySelectorAll(".sd-card")].map((c) => c.getAttribute("data-card") + (c.classList.contains("off") ? "!" : "")), say: txt("#sd-say"), picking: q(".sd-world.picking"),
    sticks: document.querySelectorAll(".sd-stick:not(.gone)").length, lines: [...document.querySelectorAll(".sd-lines li")].map((li) => li.textContent.replace(/^I+/, "")), rule: txt(".sd-rule"),
    turned: [...document.querySelectorAll(".sd-pcs .sd-pc:not(.back) b")].map((b) => b.textContent), ladderWon: document.querySelectorAll(".sd-ladder .won").length,
  };
});
// the three vaults: which one can hold the gold, by trying each
function solve(lines, rule) {
  const two = /false/.test(rule), NUM = ["I", "II", "III"], ok3 = [];
  const parse = (line, i) => {
    let m;
    if ((m = /The gold is (not )?in (this vault|vault (I+))\./.exec(line))) return { t: m[1] ? "not" : "in", j: m[2] === "this vault" ? i : NUM.indexOf(m[3]) };
    if ((m = /The sign on vault (I+) is (true|false)\./.exec(line))) return { t: m[2] === "false" ? "lie" : "true", j: NUM.indexOf(m[1]) };
    throw new Error("unknown sign: " + line);
  };
  const s = lines.map(parse), holds = (x, g, t) => (x.t === "in" ? g === x.j : x.t === "not" ? g !== x.j : x.t === "lie" ? !t[x.j] : !!t[x.j]);
  for (let g = 0; g < 3; g++) for (let bits = 0; bits < 8; bits++) {
    const t = [bits & 1, (bits >> 1) & 1, (bits >> 2) & 1];
    if (t[0] + t[1] + t[2] !== (two ? 2 : 1)) continue;
    if (s.every((x, i) => holds(x, g, t) === !!t[i]) && !ok3.includes(g)) ok3.push(g);
  }
  return ok3.length === 1 ? ok3[0] : 0;
}
const UP34 = [[0, 1], [1, 2], [2, 3]], UP43 = [[0, 1], [0, 1], [1, 2], [1, 2]];
const t0 = Date.now(), visits = {}, log = [];
let done = false, lastSig = "", stuck = 0, filmBeat = 0, rides = 0, tileSteps = 0, tileFloor = -9, aceN = 0, boxN = 0, notes = 0, mapShown = false, satchelShown = false, reloaded = {}, highShots = 0, ghosts = 0, result = "";
const reload = async (why) => { log.push("  [page closed and opened again: " + why + "]"); await page.reload({ waitUntil: "networkidle0" }); await sleep(1100); };
while (!done && Date.now() - t0 < 900000) {
  const s = await state();
  const sig = JSON.stringify([s.stage, s.floor, s.kind, s.st && s.st.s, s.q, s.enter, s.cont, s.more, s.open, s.cards, s.on, s.go, s.step, s.call, s.one, s.next, s.curtain, s.take, s.hall, s.keep, s.vault, s.noteq, s.film, s.filmGo, s.say.length, s.sticks, s.turned.length]);
  stuck = sig === lastSig ? stuck + 1 : 0; lastSig = sig;
  if (stuck > 90) { log.push("STUCK at " + sig + " say=" + s.say); await snap("stuck", false); break; }
  if (s.gate) { await snap("gate"); result = "gate: " + await page.evaluate(() => document.querySelector(".sd-gate").innerText.replace(/\n+/g, " | ")); break; }
  if (ghosts < 2 && !s.curtain && await page.evaluate(() => !!document.querySelector(".actor.ghost:not(.gone)"))) { await sleep(400); await snap("ghost-" + ghosts++); continue; }
  if (s.film) {
    if (s.filmGo) { await snap("film-end"); await click("#sd-film-go"); await sleep(900); continue; }
    if (FAST) { await click("[data-film-skip]"); await sleep(900); continue; }
    await sleep(filmBeat === 1 ? 4300 : 2300); await snap("film-" + String(filmBeat).padStart(2, "0")); filmBeat++;
    if (!(await page.evaluate(() => !!document.querySelector("#sd-film-go:not([hidden])")))) await click("#sd-film-stage");
    await sleep(300); continue; }
  if (s.reveal) {
    await sleep(1500); await snap("reveal-" + shot, false);
    if (s.next) { await click("[data-next]"); await sleep(400); continue; }
    result = "result: " + await page.evaluate(() => document.querySelector(".sd-rv-foot .sd-rv-note").textContent); done = true; break; }
  if (s.curtain) { await sleep(700); await snap("curtain-" + (s.kind || "x")); await sleep(200); continue; }
  if (s.seal) { await snap("seal-" + s.kind); await sleep(300); continue; }
  if (s.coin) { await sleep(700); await snap("coin"); await sleep(1200); continue; }
  if (s.wait) {
    await sleep(600); await snap("waiting");
    if (!process.env.WAITCOUNT) { result = "waiting for the count: " + await page.evaluate(() => document.querySelector("#sd-body p").textContent); done = true; break; }
    await sleep(3000); continue; }
  if (s.cont) { await sleep(500); await snap("title-" + (s.status === "done" ? "over" : "saved")); await click("#sd-continue"); await sleep(900); continue; }
  if (s.enter) { await sleep(300); await snap("title"); await click("#sd-enter"); await sleep(400); continue; }
  if (s.more) { await sleep(150); await snap("hold-" + (s.kind || s.stage) + "-" + s.say.length); log.push("  “" + s.say + "”"); await click("#sd-talk"); await sleep(250); continue; }
  if (s.open) { await sleep(900); await snap("corridor-" + (s.floor + 2) + "-door");
    if (!mapShown && s.floor >= 0) { mapShown = true; await click("#sd-mini"); await sleep(1000); await snap("map"); await page.evaluate(() => { document.querySelector(".sd-sheet-body").scrollTop = 99999; }); await sleep(300); await snap("map-foot"); await click("[data-close]"); await sleep(300); }
    await click("#sd-open"); await sleep(600); continue; }
  if (s.stage === "corridor" && s.doors.length && !s.open && !s.one && !s.cards && !s.curtain && /Tap (a|it)/.test(s.say)) {
    await sleep(700); await snap("corridor-" + (s.floor + 2));
    const f = s.floor + 1;
    if (f >= 10) { await click('.sd-door[data-door="0"] .sd-hit'); await sleep(400); continue; }
    const reach = f === 0 ? s.kinds[0].map((_, i) => i) : (s.kinds[f - 1].length === 3 ? UP34 : UP43)[s.at], ks = reach.map((d) => s.kinds[f][d]);
    let i = -1;
    for (const k0 of PREF) { const always = k0.endsWith("*"), k = always ? k0.slice(0, -1) : k0; if (i < 0 && (always || !visits[k])) i = ks.indexOf(k); }
    if (i < 0) i = ks.findIndex((k) => !visits[k]); if (i < 0) i = Math.floor(Math.random() * ks.length);
    await click('.sd-door[data-door="' + i + '"] .sd-hit'); await sleep(350); continue; }
  // ----- in a room -----
  if (s.kind) visits[s.kind] = visits[s.kind] || 0;
  // the page is closed in the middle of a room, and opened again: the room must go on from where it stood
  if (RELOAD && s.stage === "room" && (RELOAD < 0 || s.floor + 1 === RELOAD) && !reloaded["mid" + s.floor] && partWay(s.kind, s.st) && !s.curtain && !s.coin && !s.seal) {
    reloaded["mid" + s.floor] = true; await sleep(1200); await snap("before-reload-" + s.kind, false);
    await reload("in the middle of door " + (s.floor + 1) + " (" + s.kind + ", " + s.st.s + ")"); await snap("after-reload-" + s.kind, false); continue; }
  if (s.keep) { await sleep(600); await snap("ace-keep-or-switch"); visits.ace++;
    if (aceN++ % 2 === 0) await page.evaluate(() => { const b = [...document.querySelectorAll("[data-ace]")].find((x) => !x.disabled && !x.classList.contains("mine")); b.click(); }); else await click("#sd-keep");
    await sleep(1200); await snap("ace-reveal-" + aceN); await sleep(1500); continue; }
  if (s.aceTable && s.pass && s.kind === "ace") { await sleep(600); await snap("ace-pick"); await click('[data-ace="2"]'); await sleep(900); continue; }
  if (s.kind === "boxes" && s.st.s === "pick" && s.picking) { await sleep(700); await snap("boxes-pick"); visits.boxes++; await click('.sd-case[data-case="1"] .sd-hit'); await sleep(900); continue; }
  if (s.take) { await sleep(500); await snap("sticks-" + s.sticks); visits.sticks++;
    const best = (s.sticks - 1) % 4, k = best >= 1 ? best : 1;
    await click('[data-take="' + Math.min(k, s.sticks) + '"]'); await sleep(1300); continue; }
  if (s.hall && s.kind === "gallery") {
    if (tileFloor !== s.floor) { tileFloor = s.floor; tileSteps = s.st.used.length; }
    await sleep(700); await snap("tiles-" + tileSteps);
    visits.gallery++;
    const order = [3, 0, 5, 2, 1, 4].filter((i) => !s.st.used.includes(i));
    if (s.st.k < 3) { await click('.sd-brassplate[data-plate="' + order[0] + '"] .sd-hit'); tileSteps++; await sleep(2400); await snap("tiles-after-" + tileSteps); }
    else { await click('[data-hall="back"]'); await sleep(900); }
    continue; }
  if (s.vault) {
    await sleep(700); await snap("lock-puzzle"); visits.locksmith++;
    const ans = solve(s.lines, s.rule);
    if (process.env.LOCKWAIT) { await sleep(Math.min(20000, s.left + 2000)); continue; }
    await click('.sd-vault[data-vault="' + ans + '"] .sd-hit'); await sleep(1500); await snap("lock-open"); continue; }
  if (s.cards && !s.on) {
    await sleep(500); await snap("room-" + (s.kind || s.stage) + "-cards");
    const n = (visits[s.kind] = (visits[s.kind] || 0) + 1), ids = s.cardIds.filter((c) => !c.endsWith("!"));
    let pick = ids[0];
    if (s.kind === "croupier") pick = ids.includes("ride") ? (rides++ < 1 ? "ride" : "take") : ids[0];
    if (s.kind === "locksmith") pick = ids.includes("3") ? "3" : ids[0];
    if (s.kind === "hightable") pick = ids.includes("sit") ? "sit" : "no";
    if (s.kind === "parlour") pick = process.env.SAFE && ids.includes(process.env.SAFE) ? process.env.SAFE : ids.includes("double") && n % 2 === 1 ? "double" : "coins";
    if (s.kind === "boxes") { pick = boxN % 2 === 0 ? "call" : "sell"; boxN++; }
    if (s.kind === "mystery" && ids.includes("step")) pick = "step";
    if (s.kind === "mystery" && s.what === "satchel") pick = ids.find((c) => c !== "coins") || "coins";
    if (s.kind === "broker" && (s.st.bought.length >= 2 || !pick)) pick = null;
    if (!pick) { await click("#sd-pass"); await sleep(400); continue; }
    await click('.sd-card[data-card="' + pick + '"]'); await sleep(350); await snap("room-" + (s.kind || s.stage) + "-picked-" + pick); continue; }
  if (s.cards && s.on && s.go) { await click("#sd-go"); await sleep(500); continue; }
  if (s.step) { await sleep(400); if (s.kind === "croupier") await click("#sd-plus"); await snap("step-" + (s.kind || s.stage)); if (s.kind) visits[s.kind]++;
    if (s.stage === "last" && process.env.NOBID) { result = "stopped at the Last Door without bidding"; done = true; break; }
    await click("#sd-go"); await sleep(500); continue; }
  if (s.call) { await snap("call"); await click('[data-call="heads"]'); await sleep(300); continue; }
  if (s.high) {
    await sleep(500); await snap("high-" + highShots++); visits.hightable++;
    const NAMES = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"], cards = s.turned.map((x) => NAMES.indexOf(x) + 1), cur = cards[cards.length - 1];
    let hi = 0, lo = 0; for (let c = 1; c <= 13; c++) if (!cards.includes(c)) { if (c > cur) hi++; else lo++; }
    const act = s.ladderWon >= 2 && Math.max(hi, lo) / (hi + lo) < 0.7 ? "take" : hi >= lo ? "hi" : "lo";
    await click('[data-high="' + act + '"]'); await sleep(1900); continue; }
  if (s.noteq) { await sleep(900); await snap("note"); await click(notes++ % 2 ? "#sd-pass" : '[data-note="0"]'); await sleep(500); continue; }
  if (s.one) {
    if (/^Go to the/.test(s.oneText)) {
      await sleep(900); await snap("after-door-" + (s.floor + 1));
      if (!satchelShown && s.papers.length) { satchelShown = true; await click("#sd-satchel"); await sleep(400); await snap("satchel"); await click("[data-close]"); await sleep(300); }
      log.push("door " + (s.floor + 1) + " " + s.kinds[s.floor][s.at] + " · coins " + s.purse + " · items " + (s.papers.join("+") || "none") + " · “" + s.say + "”");
      if (STOP && s.floor + 1 >= STOP) { result = "stopped after door " + (s.floor + 1); done = true; break; }
      if (RELOAD > 0 && s.floor + 1 === RELOAD && !reloaded.after) { reloaded.after = true; await reload("after door " + RELOAD); continue; } }
    await click("#sd-one"); await sleep(500); continue; }
  await sleep(220);
}
const end = await state();
console.log(log.join("\n"));
console.log("P" + N + " " + VW + "x" + VH + " · " + (result || "ran out of time") + " · stage " + end.stage + " · coins " + end.purse + " · shots " + shot + " · seconds " + Math.round((Date.now() - t0) / 1000));
console.log("errors:", errs.length ? errs.slice(0, 8) : "none", "· hidden things sent:", leaks.length ? [...new Set(leaks)] : "none");
await browser.close();
process.exit(errs.length || leaks.length || !result ? 1 : 0);
