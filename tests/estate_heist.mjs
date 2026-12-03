// The estate during The Heist: no Game 1/2 leftovers, the explainer on the first walk into the arena, the bag/pocket chip.
import fs from "fs";
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", N = +(process.argv[2] || 5), W = +(process.argv[3] || 390), H = +(process.argv[4] || 844);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8"));
const host = { Cookie: S.host }, tok = (n) => S.tokens[S.numOf.indexOf(n)];
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); j.http = r.status; return j; };
await call("POST", "/api/host/heist", { do: "reset" }, host);
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const ctx = await b.createBrowserContext(), p = await ctx.newPage();
await p.setViewport({ width: W, height: H, deviceScaleFactor: W < 600 ? 2 : 1, isMobile: W < 600, hasTouch: W < 600 });
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.setCookie({ name: "dp_seat", value: tok(N), url: BASE });
const shot = (n) => p.screenshot({ path: `/tmp/hs/est-${n}_${W}.png` });
const walk = async (to, title) => {
  if ((await p.$eval("#top-room", (el) => el.textContent)) === title) { await walk("hall", "The hall"); await sleep(800); }
  await p.$eval('#world [data-exit="' + to + '"]', (el) => { const b = el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: b.left + b.width / 2, clientY: b.top + b.height / 2 })); });
  for (let i = 0; i < 240; i++) { if ((await p.$eval("#top-room", (el) => el.textContent)) === title) return true; await sleep(250); }
  return false;
};
const goScene = (sc) => p.evaluate((sc) => { const b = document.createElement("button"); b.setAttribute("data-act", "go"); b.setAttribute("data-scene", sc); b.style.display = "none"; document.body.appendChild(b); b.click(); b.remove(); }, sc);
await p.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(3000);
ok("no Game 2 curtain on arrival", await p.evaluate(() => !document.getElementById("mega")));
ok("ribbon says Game 3", await p.evaluate(() => /Game 3/.test(document.getElementById("now-a").textContent) && !/Game 2/.test(document.body.innerText)));
ok("no race-zone button", await p.evaluate(() => !document.getElementById("zone-btn")));
ok("chip hidden before The Heist starts", await p.evaluate(() => document.getElementById("heist-chip").hidden));
await shot("1-hall-soon");
ok("walked into the arena", await walk("arena", "The arena")); await sleep(1800);
ok("first walk into the arena plays the explainer", await p.evaluate(() => !!document.querySelector("#mega.hx")));
await shot("2-intro-1");
const beats = [];
for (let k = 0; k < 9; k++) { const has = await p.evaluate(() => !!document.querySelector("#mega.hx .hx-beat")); if (!has) break; await sleep(1900); await shot("3-beat-" + k); beats.push(k); const end = await p.evaluate(() => !!document.getElementById("hx-practice")); if (end) break; await p.evaluate(() => document.querySelector("#mega-body .hx-beat").click()); await sleep(300); }
ok("the explainer ends on Practice first", await p.evaluate(() => !!document.getElementById("hx-practice") && /Practice first/.test(document.body.innerText)));
await p.click("#hx-later"); await sleep(1200);
ok("closing it shows the attendant", await p.evaluate(() => !document.getElementById("npc-talk").hidden && /Heist/.test(document.getElementById("npc-talk").innerText)));
await shot("4-arena-soon");
await p.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(2500);
if ((await p.$eval("#top-room", (el) => el.textContent)) !== "The arena") await walk("arena", "The arena"); await sleep(2200);
ok("the explainer plays only once", await p.evaluate(() => !document.querySelector("#mega.hx")));
// the real game opens
await call("POST", "/api/host/heist", { do: "start" }, host);
await call("POST", "/api/heist/open", { col: "B" }, { "X-Seat": tok(N) });
const v = await call("GET", "/api/heist", null, { "X-Seat": tok(N) });
await call("POST", "/api/heist/stash", { gave: Math.ceil(v.me.pending.found / 2) }, { "X-Seat": tok(N) });
await call("POST", "/api/host/heist", { do: "next" }, host);
const mine = (await call("GET", "/api/heist", null, { "X-Seat": tok(N) })).me;
await p.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(3000);
ok("chip shows my bag and pocket (" + mine.gave + "/" + mine.pocket + ")", await p.evaluate((m) => { const c = document.getElementById("heist-chip"); return !c.hidden && document.getElementById("hc-bag").textContent == m.gave && document.getElementById("hc-pocket").textContent == m.pocket; }, mine));
ok("chip flags round 2 to play", await p.evaluate(() => document.getElementById("heist-chip").classList.contains("has")));
ok("ribbon: round 2 of 3", await p.evaluate(() => /Round 2 of 3/.test(document.getElementById("now-a").textContent)));
await shot("5-hall-open");
await p.click("#bell-btn"); await sleep(900);
ok("bell offers round 2", await p.evaluate(() => /Round 2 of The Heist is open/.test(document.getElementById("menu").innerText)));
await shot("6-bell");
await p.evaluate(() => document.querySelector('[data-act="menuClose"]').click()); await sleep(1200);
await p.click("#menu-btn"); for (let i = 0; i < 20 && !(await p.evaluate(() => /Menu/.test((document.getElementById("menu") || {}).innerText || ""))); i++) await sleep(250);
ok("menu shows Game 3, not Game 2", await p.evaluate(() => /Game 3 · The Heist/i.test(document.getElementById("menu").innerText) && !/Labyrinth/i.test(document.getElementById("menu").innerText)));
await shot("7-menu");
await p.evaluate(() => document.querySelector('[data-act="menuClose"]').click()); await sleep(400);
if ((await p.$eval("#top-room", (el) => el.textContent)) !== "The arena") await walk("arena", "The arena");
await p.evaluate(() => { const b = document.createElement("button"); b.setAttribute("data-act", "npc"); document.getElementById("app").appendChild(b); b.click(); b.remove(); }); await sleep(1500);
ok("arena attendant: round 2", await p.evaluate(() => /Round 2/.test(document.getElementById("npc-talk").innerText)));
await shot("8-arena-open");
await Promise.all([p.waitForNavigation({ timeout: 8000 }).catch(() => null), p.click("#heist-chip")]);
ok("the chip opens The Heist", /\/heist(\.html)?$/.test(p.url()));
ok("no page errors " + JSON.stringify(errs.slice(0, 3)), errs.length === 0);
await b.close(); process.exit(failed ? 1 : 0);
