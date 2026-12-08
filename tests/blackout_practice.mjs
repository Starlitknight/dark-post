// Blackout practice against bots, and the beam log, in a real browser. Practice runs wholly on the page: this also
// checks that it sends nothing to the game. Screenshots go to /tmp/bos. Usage: node tests/blackout_practice.mjs [w h]
import fs from "fs";
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8"));
const W = Number(process.argv[2] || 390), Hh = Number(process.argv[3] || 844);
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const page = await browser.newPage(); await page.setViewport({ width: W, height: Hh, deviceScaleFactor: 2, isMobile: W < 700, hasTouch: W < 700 });
const errs = [], posts = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
page.on("request", (r) => { if (r.method() !== "GET") posts.push(r.url()); });
await page.setCookie({ name: "dp_seat", value: S.tokens[0], url: BASE });
const shot = (n) => page.screenshot({ path: "/tmp/bos/p-" + n + "-" + W + ".png" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = () => page.evaluate(() => document.getElementById("bo").innerText);
const tapCell = (c, r) => page.evaluate((c, r) => { document.querySelector('[data-c="' + c + '"][data-r="' + r + '"]').dispatchEvent(new MouseEvent("click", { bubbles: true })); }, c, r);
const tap = (sel) => page.evaluate((sel) => { const el = document.querySelector(sel); if (!el) return false; el.click(); return true; }, sel);
const state = () => page.evaluate(() => JSON.parse(localStorage.getItem("dp-bo-practice")));
await page.goto(BASE + "/blackout.html?practice=1", { waitUntil: "networkidle0" });
await page.evaluate(() => localStorage.removeItem("dp-bo-practice")); await page.reload({ waitUntil: "networkidle0" });
ok("practice opens on the shop, with three items", /The shop/.test(await text()) && (await page.$$eval(".bo-item", (e) => e.length)) === 3); await shot("0-shop");
for (const it of ["beam", "beam", "beam", "mirror", "mirror", "range", "range", "range"]) await tap('[data-a="pitem"][data-v="' + it + '"][data-d="1"]');
await sleep(80); ok("the most you can buy: 2 beams, 1 mirror, 2 rangefinders, 40 coins", /40 coins/.test(await text())); await shot("0b-shop-all");
await tap('[data-a="pshop"]'); await sleep(100);
ok("then choosing a square", /Practice against seven bots/.test(await text()) && /PRACTICE/.test(await text())); await shot("0c-pick");
await tapCell(2, 6); await sleep(80); ok("a tapped square can be hidden on", /HIDE ON C7/.test(await text())); await shot("1-picked");
await tap('[data-a="phide"]'); await sleep(150);
let g = await state();
ok("seven bots are hidden on seven other squares", new Set(Object.values(g.bots).map((b) => b.sq.join()).concat(g.sq.join())).size === 8);
ok("the vault opens with 12 beams and 3 mirrors", /12 beams/.test(await text()) && /3 mirrors/.test(await text()) && !!(await page.$(".bo-rng")));
// fire four beams; each answer must match where the bots really are
const fireDir = async (d, mirror) => { await tap('[data-a="aim"]'); if (mirror) { await tapCell(mirror[0], mirror[1]); await sleep(50); } await tap('[data-a="dir"][data-v="' + d + '"]'); await sleep(60); await tap('[data-a="fire"]'); await sleep(60); await tap('[data-a="fire"]'); await sleep(2100); };
await fireDir("r"); await shot("2-first");
await fireDir("u");
// the rangefinder, on a beam with a mirror
await tap('[data-a="aim"]'); await tap('[data-a="rng"]'); await sleep(60); await fireDir("r", [6, 6]);
await tap('[data-a="aim"]'); await sleep(60); ok("one rangefinder is left", /1 left/.test(await page.$eval(".bo-rng", (e) => e.innerText))); await tap('[data-a="aim"]'); await tap('[data-a="lift"]'); await fireDir("d");
g = await state();
const rowHit = Object.entries(g.bots).filter(([, b]) => b.sq[1] === 6 && b.sq[0] > 2).map(([k]) => Number(k));
ok("four beams are kept, and beam 1 names exactly the bots on its row", g.shots.length === 4 && JSON.stringify(g.shots[0].hits) === JSON.stringify(rowHit));
{ const s3 = g.shots[2], cells = []; let x = g.sq[0], y = g.sq[1], dx = 1, dy = 0; const mir = {}; s3.m.forEach((m) => (mir[m[0] + "," + m[1]] = m[2]));
  x += dx; y += dy; while (x >= 0 && y >= 0 && x < 10 && y < 10) { cells.push([x, y]); const k = mir[x + "," + y]; if (k) { const t = dx; if (k === "/") { dx = -dy; dy = -t; } else { dx = dy; dy = t; } } x += dx; y += dy; }
  ok("beam 3 is a rangefinder beam and every distance points at the bot's real square", s3.r === true && s3.hits.every((n) => { const c = cells[s3.dist[n] - 1]; return c && c[0] === g.bots[n].sq[0] && c[1] === g.bots[n].sq[1]; }));
  console.log("  rangefinder beam hit", s3.hits.length, "bot(s)"); }
// the log
await tap('[data-a="aim"]'); await tap('[data-a="mode"][data-v="log"]'); await sleep(120);
ok("the log lists four beams, numbered on the map", (await page.$$eval(".bo-shot", (e) => e.length)) === 4 && (await page.$$eval(".bo-num", (e) => e.length)) === 4 && (await page.$$eval(".bo-per", (e) => e.length)) === 7); await shot("3-log");
await tap('[data-a="show"][data-v="2"]'); await sleep(2300);
ok("a beam from the log runs again with its mirror", /BEAM 3/.test(await text()) && (await page.$$eval(".bo-mirror", (e) => e.length)) === 1 && (await page.$$eval(".bo-num.on", (e) => e.length)) === 1); await shot("4-log-one");
ok("no sideways scroll", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
// a reload keeps the practice
await page.reload({ waitUntil: "networkidle0" }); ok("a reload keeps the practice", /8 beams/.test(await text()));
// guess one bot right and one wrong, then end
const b1 = g.bots[1].sq, b2 = g.bots[2].sq, wrong = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((c) => [c, 0]).find((c) => !Object.values(g.bots).some((b) => b.sq.join() === c.join()) && c.join() !== g.sq.join());
await tap('[data-a="mode"][data-v="guess"]'); await tap('[data-a="sel"][data-v="1"]'); await sleep(50); await tapCell(b1[0], b1[1]); await sleep(120);
await tap('[data-a="sel"][data-v="2"]'); await sleep(50); await tapCell(wrong[0], wrong[1]); await sleep(120); await shot("5-guess");
ok("guesses show the bots by name", /Bot 1/.test(await text()) && /2\/7/.test(await text()));
await tap('[data-a="pcount"]'); await sleep(80); ok("ending asks twice", /TAP AGAIN TO END/.test(await text()));
await tap('[data-a="pcount"]'); await sleep(400);
g = await state(); const me = g.end.rank.find((r) => r.n === 0);
ok("the count: one find, one wrong, score adds up", me.finds.join() === "1" && me.wrong.join() === "2" && me.score === 2 - 1 - me.foundBy.length);
ok("the count is shown as practice", /You would/.test(await text()) && /Practice only/.test(await text()) && (await page.$$eval(".bo-fig.them", (e) => e.length)) === 7); await shot("6-count");
await tap('[data-a="view"][data-v="' + g.end.rank[0].n + '"]'); await sleep(150); await shot("7-count-beams");
ok("every bot fired all its beams and no bot guessed its own square", Object.entries(g.all).every(([k, a]) => k === "0" || (a.shots.length === g.bots[k].beams && !a.guesses[k])));
await tap('[data-a="pagain"]'); await sleep(200); ok("practise again starts fresh, at the shop", /The shop/.test(await text()));
ok("practice sent nothing to the game, only its start and its end to the practice count: " + posts.join(" "), posts.every((u) => u.endsWith("/api/blackout/practice")) && posts.length === 2);
ok("no page errors: " + errs.slice(0, 3).join(" | "), errs.length === 0);
// how good the bots are: 40 counts with the player idle
const stats = await page.evaluate(async () => {
  const out = []; const click = (s) => document.querySelector(s).click(); const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 40; i++) { click('[data-a="pshop"]'); await wait(5); click('[data-a="prand"]'); await wait(5); click('[data-a="pcount"]'); click('[data-a="pcount"]'); await wait(5); const g = JSON.parse(localStorage.getItem("dp-bo-practice")); for (const r of g.end.rank) if (r.n) out.push({ skill: g.bots[r.n].skill, finds: r.finds.length, wrong: r.wrong.length, score: r.score, foundMe: r.finds.includes(0) }); click('[data-a="pagain"]'); await wait(5); }
  return out;
});
for (const k of [2, 1, 0]) { const a = stats.filter((s) => s.skill === k), avg = (f) => (a.reduce((t, s) => t + f(s), 0) / a.length).toFixed(2); console.log("bots skill " + k + ": finds " + avg((s) => s.finds) + " of 7, wrong " + avg((s) => s.wrong) + ", score " + avg((s) => s.score) + ", found the player " + avg((s) => (s.foundMe ? 1 : 0))); }
await browser.close();
console.log(failed ? failed + " FAILED" : "ALL PASS"); process.exit(failed ? 1 : 0);
