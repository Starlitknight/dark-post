// The Forger in the puzzle room, on a phone: the picture intro, coins onto the pans, a weighing that tips the
// balance, the ledger, marks, and the one accusation with its result. Start from an empty local database, DP_TEST=1.
import puppeteer from "puppeteer-core";
const BASE = process.argv[2] || "http://127.0.0.1:8787", SH = "/tmp/fgs";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0, passed = 0;
const ok = (label, cond) => { console.log((cond ? "PASS  " : "FAIL  ") + label); if (cond) passed++; else failed++; };
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); return Object.assign(await r.json().catch(() => ({})), { http: r.status, cookie: r.headers.get("set-cookie") }); };

const login = await call("POST", "/api/host/login", { passphrase: "lantern-walk-seven" });
const host = { Cookie: login.cookie.split(";")[0] };
await call("POST", "/api/host/invites", { names: ["Asha", "Ben", "Chidi", "Dara", "Eli", "Farah", "Gus", "Hana", "Ivo", "Jun", "Kavi", "Lena", "Milo", "Nora", "Omar", "Pia"] }, host);
await call("POST", "/api/host/settings", { opensAt: new Date(Date.now() + 864e5).toISOString() }, host);
const tokens = (await call("GET", "/api/host/state", null, host)).invites.map((i) => i.token);
const seat = (i) => ({ "X-Seat": tokens[i] });
const numOf = [];
for (let i = 0; i < 16; i++) {
  numOf[i] = (await call("POST", "/api/respond", { accept: true }, seat(i))).number;
  await call("POST", "/api/enter", {}, seat(i));
  await call("POST", "/api/seal", { bag: i < 5 ? 2 : 1 }, seat(i));
  await call("POST", "/api/avatar", { avatar: { s: i % 6, h: (i * 3) % 20, c: i % 6, g: 0, b: i % 5, m: 0, o: i % 9 } }, seat(i));
  await call("POST", "/api/commit", { play: true }, seat(i));
}
await call("POST", "/api/host/reveal", {}, host);
for (let i = 0; i < 16; i++) await call("POST", "/api/seen", {}, seat(i));
const at = (n) => numOf.indexOf(n);
import fs from "node:fs"; fs.mkdirSync(SH, { recursive: true });
await call("POST", "/api/host/puzzle", { next: true, kind: "forger" }, host);

const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const phone = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const errs = [];
const page = await (await browser.createBrowserContext()).newPage();
page.on("pageerror", (e) => errs.push(e.message));
await page.setViewport(phone);
await page.setCookie({ name: "dp_seat", value: tokens[at(1)], url: BASE });
const open = async (path) => { await page.goto(BASE + path, { waitUntil: "networkidle0" }); await sleep(1600); };
const text = (sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, " ")).catch(() => "");
const tapSel = async (sel) => { await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: "center" }), sel); await sleep(150); const b = await page.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await page.touchscreen.tap(b[0], b[1]); await sleep(260); };
const st = () => page.evaluate(() => window.DP_FORGER_STATE ? window.DP_FORGER_STATE() : null);
const pz = () => call("GET", "/api/puzzle", null, seat(at(1)));

await open("/?go=puzzle&notype=1");
// ---- the intro ----
let t = await text(".fgi");
ok("the first visit opens on a picture intro: thirteen coins, one a forgery", /How it works/i.test(t) && /Thirteen gold coins\. One of them is a forgery\./.test(t) && (await page.$$(".fgi-coins svg")).length === 13);
await page.screenshot({ path: SH + "/1-intro-coins.png" });
const intro = [];
for (let i = 0; i < 5; i++) { await tapSel('[data-fg="next"]'); await sleep(i === 2 ? 1500 : 400); intro.push(await text(".lzi-line")); if (i === 2) await page.screenshot({ path: SH + "/2-intro-scale.png" }); if (i === 3) await page.screenshot({ path: SH + "/2b-intro-pay.png" }); }
ok("it explains heavier or lighter, your genuine coin, the scale, the pay and the forger", /heavier or lighter/.test(intro[0]) && /yours, with your number/.test(intro[1]) && /same number of coins on each pan/.test(intro[2]) && /One accusation/.test(intro[3]) && /their own fake/.test(intro[4]));
await tapSel('[data-fg="next"]');
ok("its last button reads Catch the forger, and leads to the puzzle", !(await page.$(".fgi")) && !!(await page.$(".fg-scale")));
// ---- the puzzle ----
t = await text(".fg");
ok("the puzzle: title, up to 5 coins, the balance, fourteen coins in the tray, six weighings", /The Forger/i.test(t) && /Up to 5 coins/i.test(t) && (await page.$$(".fg-tray .fg-coin")).length === 14 && /Weighing 1 of 6/i.test(t) && /None yet/.test(t));
ok("your own coin carries your number and says genuine", /Your coin, number 1, genuine/.test(await page.$eval('.fg-tray [data-c="13"]', (e) => e.getAttribute("aria-label"))));
ok("the pay is shown: 3 weighings 5 coins, 4 three, 5 two, 6 one", (await page.$$eval(".fg-tier", (els) => els.map((e) => e.innerText.replace(/\s+/g, " ")).join("|"))) === "3 weighings +5 coins|4 weighings +3 coins|5 weighings +2 coins|6 weighings +1 coin");
await page.screenshot({ path: SH + "/3-puzzle.png" });
// four on the left, four on the right
for (const c of [0, 1, 2, 3]) await tapSel(`.fg-tray [data-c="${c}"]`);
ok("tapped coins go on the left pan and fade in the tray", (await page.$$(".fg-tray .fg-coin.placed")).length === 4 && /LEFT · 4/.test(await page.$eval(".fg-scale", (e) => e.textContent)));
ok("unequal pans cannot be weighed", await page.$eval('[data-fg="weigh"]', (e) => e.disabled) && /same number of coins/i.test(await text("#fg-said")));
await tapSel('[data-fg="side"][data-s="R"]');
for (const c of [4, 5, 6, 7]) await tapSel(`.fg-tray [data-c="${c}"]`);
await page.evaluate(() => document.querySelector(".fg-stage").scrollIntoView({ block: "start" })); await sleep(300);
await page.screenshot({ path: SH + "/4-loaded.png" });
ok("four against four: ready to weigh", !(await page.$eval('[data-fg="weigh"]', (e) => e.disabled)) && /Ready to weigh/i.test(await text("#fg-said")));
await tapSel('[data-fg="weigh"]'); await sleep(1600);
let v = await pz();
ok("the server answered and the page shows it, in the ledger: " + v.weighs[0].o, v.weighs.length === 1 && ({ E: /Level/i, L: /Left pan sank/i, R: /Right pan sank/i })[v.weighs[0].o].test(await text("#fg-said")) && (await page.$$(".fg-row")).length === 1 && /Weighing 2 of 6/i.test(await text(".fg")));
await page.evaluate(() => document.querySelector(".fg-stage").scrollIntoView({ block: "start" })); await sleep(200);
await page.screenshot({ path: SH + "/5-level.png" });
// now something that tips: A B C against yours and J K... the forger has 10 open among I..M: weigh I J K against A B C
await tapSel('[data-fg="clear"]');
await tapSel('[data-fg="side"][data-s="L"]');
for (const c of [8, 9, 10]) await tapSel(`.fg-tray [data-c="${c}"]`);
await tapSel('[data-fg="side"][data-s="R"]');
for (const c of [0, 1, 13]) await tapSel(`.fg-tray [data-c="${c}"]`);
await tapSel('[data-fg="weigh"]'); await sleep(1800);
v = await pz();
const o = v.weighs[1].o;
const beam = await page.$eval(".fg-beam", (e) => getComputedStyle(e).transform);
ok("a weighing that tips turns the beam: " + o, (o === "E" ? /Level/i : o === "L" ? /Left pan sank/i : /Right pan sank/i).test(await text("#fg-said")) && (o === "E" || beam !== "none"));
await page.evaluate(() => document.querySelector(".fg-stage").scrollIntoView({ block: "start" })); await sleep(200);
await page.screenshot({ path: SH + "/6-tipped.png" });
// marks
await tapSel('[data-fg="mark"]');
await tapSel('.fg-tray [data-c="0"]');
await tapSel('.fg-tray [data-c="4"]'); await tapSel('.fg-tray [data-c="4"]');
ok("marks: tap once for genuine, twice for maybe heavier", (await page.$eval('.fg-tray [data-c="0"] .fg-mark', (e) => e.textContent)) === "✓" && (await page.$eval('.fg-tray [data-c="4"] .fg-mark', (e) => e.textContent)) === "H?");
await page.evaluate(() => document.querySelector(".fg-trayc").scrollIntoView({ block: "start" })); await sleep(200);
await page.screenshot({ path: SH + "/7-marks.png" });
await open("/?go=puzzle&notype=1");
ok("marks are kept on the phone, and the intro does not come back", !(await page.$(".fgi")) && (await page.$eval('.fg-tray [data-c="0"] .fg-mark', (e) => e.textContent).catch(() => "")) === "✓" && (await page.$$(".fg-row")).length === 2);
// accuse a coin the weighings have already cleared, so it is surely wrong -- player 1 shows the miss
const tipOf = (c, sg, w) => (w.l.includes(c) ? (sg > 0 ? "L" : "R") : w.r.includes(c) ? (sg > 0 ? "R" : "L") : "E");
const cleared = (() => { const ws = v.weighs; for (let c = 0; c < 13; c++) for (const sg of [1, -1]) if (!ws.every((w) => tipOf(c, sg, w) === w.o)) return { c, sg }; })();
const LETS = "ABCDEFGHIJKLM", want = "Accuse coin " + LETS[cleared.c] + ", " + (cleared.sg > 0 ? "heavier" : "lighter");
await tapSel('[data-fg="name"]');
ok("Name the fake opens the choice: thirteen coins, heavier or lighter", (await page.$$(".fg-pick .fg-coin")).length === 13 && /One accusation/.test(await text("#fg-name")));
await tapSel(`.fg-pick [data-c="${cleared.c}"]`); await tapSel(`[data-fg="hl"][data-s="${cleared.sg > 0 ? 1 : -1}"]`);
ok("the button says exactly what will be accused: " + want, (await text('[data-fg="accuse"]')).toLowerCase().includes(want.toLowerCase()));
await page.screenshot({ path: SH + "/8-name.png" });
await tapSel('[data-fg="accuse"]');
ok("it asks once more", /Sure\? This is your only accusation/i.test(await text('[data-fg="accuse"]')));
await tapSel('[data-fg="accuse"]'); await sleep(1500);
v = await pz();
ok("a wrong accusation: the miss screen says which coin it was", v.end && v.end.right === false && /The forger got away/i.test(await text("#pz-result")) && /The fake was coin [A-M], (heavier|lighter)/i.test(await text("#pz-result")));
await page.screenshot({ path: SH + "/9-miss.png" });
await page.evaluate(() => { const b = document.querySelector('[data-act="pzDone"]'); if (b) b.click(); }); await sleep(600);
ok("afterwards the page shows how it ended, and the weighing controls are gone", /The forger got away/i.test(await text(".fg-end")) && !(await page.$(".fg-tray")) && !(await page.$('[data-fg="weigh"]')));
// player 2 finds it perfectly through the API, then looks at the page
const p2 = await (await browser.createBrowserContext()).newPage();
p2.on("pageerror", (e) => errs.push(e.message));
await p2.setViewport(phone);
await p2.setCookie({ name: "dp_seat", value: tokens[at(2)], url: BASE });
// the first perfect weighing: A B C D against E F G H? No: the well known one with your own coin
const F = (await import("/home/claude/dark-post/public/forger.js")).default || globalThis.FORGER;
const P2 = (l, r) => call("POST", "/api/puzzle/weigh", { l, r, no: v.no }, seat(at(2)));
// a perfect plan for 13 with a genuine coin: 1st: A..E vs F..I + yours(13)
let w = await P2([0, 1, 2, 3, 4], [5, 6, 7, 8, 13]);
const left = () => F.open(w.weighs);
// keep weighing with a quick search, as the server test does
const memo = new Map();
const plan = (hs, k) => {
  if (hs.length <= 1) return "done"; if (!k || hs.length > 3 ** k) return null;
  const key = hs.map((h) => h.c * 2 + (h.s > 0 ? 0 : 1)).join(",") + "/" + k; if (memo.has(key)) return memo.get(key);
  const cls = { u: [], h: [], l: [], g: [] };
  for (let c = 0; c < 13; c++) { const hv = hs.some((x) => x.c === c && x.s > 0), lt = hs.some((x) => x.c === c && x.s < 0); (hv && lt ? cls.u : hv ? cls.h : lt ? cls.l : cls.g).push(c); }
  cls.g.push(13); let found = null;
  const U = cls.u.length, H = cls.h.length, L = cls.l.length, G = cls.g.length;
  outer: for (let u1 = 0; u1 <= U; u1++) for (let u2 = 0; u1 + u2 <= U; u2++) for (let h1 = 0; h1 <= H; h1++) for (let h2 = 0; h1 + h2 <= H; h2++) for (let l1 = 0; l1 <= L; l1++) for (let l2 = 0; l1 + l2 <= L; l2++) for (let g1 = 0; g1 <= G; g1++) {
    const lt = u1 + h1 + l1 + g1, g2 = lt - (u2 + h2 + l2); if (g2 < 0 || g1 + g2 > G || !lt) continue;
    const l = [...cls.u.slice(0, u1), ...cls.h.slice(0, h1), ...cls.l.slice(0, l1), ...cls.g.slice(0, g1)], r = [...cls.u.slice(u1, u1 + u2), ...cls.h.slice(h1, h1 + h2), ...cls.l.slice(l1, l1 + l2), ...cls.g.slice(g1, g1 + g2)];
    const parts = { L: [], R: [], E: [] }; hs.forEach((x) => parts[F.tip(x, l, r)].push(x));
    if (["L", "R", "E"].every((o) => plan(parts[o], k - 1) !== null)) { found = { l, r }; break outer; }
  }
  memo.set(key, found); return found;
};
while (left().length > 1) { const pl = plan(left(), 3 - w.weighs.length); w = await P2(pl.l, pl.r); }
await p2.goto(BASE + "/?go=puzzle&notype=1", { waitUntil: "networkidle0" }); await sleep(1500);
await p2.evaluate(() => { const s = document.querySelector('[data-fg="skip"]'); if (s) s.click(); }); await sleep(500);
await p2.evaluate(() => { const b = document.querySelector('[data-fg="name"]'); b.scrollIntoView({ block: "center" }); b.click(); }); await sleep(400);
const ans = left()[0];
await p2.evaluate((c, s) => { document.querySelector('.fg-pick [data-c="' + c + '"]').click(); }, ans.c); await sleep(200);
await p2.evaluate((s) => { document.querySelector('[data-fg="hl"][data-s="' + s + '"]').click(); }, ans.s); await sleep(200);
await p2.evaluate(() => document.querySelector('[data-fg="accuse"]').click()); await sleep(200);
await p2.evaluate(() => document.querySelector('[data-fg="accuse"]').click()); await sleep(1600);
const r2 = await p2.$eval("#pz-result", (e) => e.innerText.replace(/\s+/g, " ")).catch(() => "");
ok("three perfect weighings and a right accusation: Puzzle solved, +5 coins", /Puzzle solved/i.test(r2) && /\+5 COINS/i.test(r2));
await p2.screenshot({ path: SH + "/10-win.png" });
await p2.evaluate(() => { const b = document.querySelector('[data-act="pzDone"]'); if (b) b.click(); }); await sleep(600);
await p2.evaluate(() => document.querySelector(".fg-end").scrollIntoView({ block: "start" })); await sleep(300);
await p2.screenshot({ path: SH + "/11-win-after.png" });
ok("the ledger shows all three weighings, and the end card the coin and the pay", (await p2.$$(".fg-row")).length === 3 && /Caught/i.test(await p2.$eval(".fg-end", (e) => e.innerText)) && /\+5 coins/i.test(await p2.$eval(".fg-end", (e) => e.innerText)));
ok("nothing is wider than the phone", await page.evaluate(() => document.documentElement.scrollWidth <= 390) && await p2.evaluate(() => document.documentElement.scrollWidth <= 390));
ok("no page threw an error", errs.length === 0);
if (errs.length) console.log(errs.join("\n"));
await browser.close();
console.log("\n" + passed + " passed" + (failed ? ", " + failed + " FAILED" : "") + (failed ? "" : "\nNO PROBLEMS"));
process.exit(failed ? 1 : 0);
