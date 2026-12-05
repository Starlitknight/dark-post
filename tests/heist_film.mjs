// The Heist's count as a film: shown once per part in the estate, replayed from the menu, on The Heist page and in the
// GM console; a caught player is sent from it to pay their bribe; nobody is shown what the game has not told them.
import fs from "fs";
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", W = 390, H = 844;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8"));
const host = { Cookie: S.host }, tok = (n) => S.tokens[S.numOf.indexOf(n)];
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); j.http = r.status; return j; };
const shots = "/tmp/hs/film"; fs.mkdirSync(shots, { recursive: true });
// a real Heist, played to the count
await call("POST", "/api/host/heist", { do: "reset" }, host);
await call("POST", "/api/host/heist", { do: "start" }, host);
const teams = (await call("GET", "/api/host/heist", null, host)).teams, all = teams.flat();
for (let r = 1; r <= 3; r++) for (const [ti, t] of teams.entries()) for (const n of t) {
  await call("POST", "/api/heist/open", { col: ["G", "B", "R", "B"][(ti + r) % 4] }, { "X-Seat": tok(n) });
  const v = await call("GET", "/api/heist", null, { "X-Seat": tok(n) }); const f = v.me.pending.found;
  await call("POST", "/api/heist/stash", { gave: ti === 0 ? f : Math.floor(f / (1 + (n % 3))) }, { "X-Seat": tok(n) });
}
await call("POST", "/api/host/heist", { do: "next" }, host);
let c = await call("POST", "/api/host/heist", { do: "count" }, host);
if (c.http === 409) { const tv = await call("GET", "/api/host/heist", null, host); c = await call("POST", "/api/host/heist", { do: "count", order: tv.projection.order }, host); }
ok("count ran", c.http === 200);
const E = (await call("GET", "/api/host/heist", null, host)).end;
const briber = E.bribers[0], other = E.bribers[1], escaped = teams[E.order[0]][0];
const watcher = [...Array(16)].map((_, i) => i + 1).find((n) => !all.includes(n) && S.numOf.includes(n));

const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const errs = [];
const open = async (n, path) => {
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({ width: W, height: H, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  p.on("pageerror", (e) => errs.push(n + ": " + e.message));
  if (n) await p.setCookie({ name: "dp_seat", value: tok(n), url: BASE });
  await p.goto(BASE + (path || "/"), { waitUntil: "networkidle0" }); return p;
};
const gate = (p) => p.waitForSelector("#hr .hr-gate", { timeout: 9000 }).then(() => true).catch(() => false);
const skipToEnd = async (p) => { for (let k = 0; k < 4; k++) { const s = await p.$("#hr .hr-skip:not([hidden])"); if (!s) break; await s.click(); await sleep(600); } await sleep(3600); };
const text = (p) => p.evaluate(() => (document.getElementById("hr") || {}).innerText || "");

// 0. "Later" on the card does not count as seen: part 1 comes back
let p = await open(other);
ok("part 1 opens for another caught player", await gate(p));
await p.click("#hr [data-hr=later]"); await sleep(800);
await p.close(); p = await open(other);
ok("after Later, part 1 is offered again", await gate(p));
await p.close();
// 1. a caught player in the estate: part 1 opens on its own, ends with "Pay your bribe", which takes them to pay
p = await open(briber);
ok("part 1 opens by itself in the estate", await gate(p));
await p.screenshot({ path: shots + "/1-gate.png" });
await p.click("#hr [data-hr=watch]"); await sleep(9500);
await p.screenshot({ path: shots + "/2-weigh.png" });
ok("the film plays: the bags are weighed", /the bags are weighed|caught|gets away/i.test(await text(p)));
await skipToEnd(p);
await p.screenshot({ path: shots + "/3-act1-end.png" });
ok("part 1 ends with Pay your bribe for a caught player", !!(await p.$("#hr [data-hr=bribe]")));
ok("part 1 shows no bribes, no payout, no truth", !/pockets into coins|the truth|players remain|paid [0-9]/i.test(await text(p)));
await Promise.all([p.waitForNavigation({ waitUntil: "networkidle0" }), p.click("#hr [data-hr=bribe]")]);
await sleep(1500);
ok("Pay your bribe opens the bribe on The Heist page", !!(await p.$("#vg-pay")) && !(await p.evaluate(() => location.hash)));
await p.evaluate(() => { const r = document.getElementById("vg-brange"); r.value = Math.min(3, +r.max); r.dispatchEvent(new Event("input")); });
await p.click("#vg-pay"); await sleep(1200);
p = await open(briber);
ok("seen once: part 1 does not open again", !(await gate(p)));
await p.close();

// 2. the Heist page offers the film; a non-player can watch it too
p = await open(watcher, "/heist.html"); await sleep(800);
ok("a non-player sees Watch the count", !!(await p.$("#vg-film")));
await p.click("#vg-film"); await sleep(1500);
ok("the film plays on The Heist page", !!(await p.$("#hr .hr-stage .hr-scene")) && !(await p.$("#hr .hr-gate")));
await skipToEnd(p);
ok("a non-player gets Close, not a bribe", !(await p.$("#hr [data-hr=bribe]")) && !!(await p.$("#hr [data-hr=close]")));
await p.close();

// 3. after the bribes close: the caught player sees part 2 alone; a player who missed part 1 sees both
await call("POST", "/api/heist/bribe", { amount: 1 }, { "X-Seat": tok(other) });
// the GM makes the call from the console: one of the caught (who paid nothing) is eliminated
const pick = E.bribers.find((n) => n !== briber && n !== other);
const g0 = await (await b.createBrowserContext()).newPage(); await g0.setViewport({ width: 1280, height: 900 });
g0.on("pageerror", (e) => errs.push("console: " + e.message)); g0.on("dialog", (d) => d.accept());
await g0.setCookie({ name: "dp_host", value: S.host.split("=")[1], url: BASE });
await g0.goto(BASE + "/host", { waitUntil: "networkidle0" }); await sleep(2500);
const callBtn = await g0.$(`[data-g3="settleAs"][data-n="${pick}"]`);
ok("the console offers to eliminate each of the caught", !!callBtn && (await g0.$$('[data-g3="settleAs"]')).length === E.bribers.length);
await callBtn.click(); await sleep(2500);
const E2 = (await call("GET", "/api/host/heist", null, host)).end;
ok("the GM's call is the one eliminated", E2 && E2.loser === pick && E2.loserBy === "gm");
ok("a call on someone not caught is refused", (await call("POST", "/api/host/heist", { do: "settle", loser: escaped }, host)).http === 409);
await g0.close();
p = await open(briber);
ok("part 2 opens by itself", await gate(p));
ok("its card says the verdict is in", /verdict is in/i.test(await text(p)));
await p.click("#hr [data-hr=watch]"); await sleep(2500);
ok("part 2 starts with the story so far", /previously/i.test(await text(p)));
await sleep(9000);
ok("the verdict names the Game Master's call", /game master.s call/i.test(await text(p)));
await sleep(6500);
ok("both who leave are named", new RegExp("P" + E.arrested + " and P" + pick + "|P" + pick + " and P" + E.arrested, "i").test((await text(p)).replace(/\s+/g, " ")));
await skipToEnd(p);
await p.screenshot({ path: shots + "/4-final.png" });
ok("the last card: players remain, and Every round", /players remain/i.test(await text(p)) && !!(await p.$("#hr [data-hr=truth]")));
await Promise.all([p.waitForNavigation({ waitUntil: "networkidle0" }), p.click("#hr [data-hr=truth]")]);
await sleep(1500);
ok("Every round opens the full table on The Heist page", await p.evaluate(() => document.querySelectorAll(".vg-ledger .vg-lp").length >= 12));
await p.close();
p = await open(other);
ok("a player who only tapped Later on part 1 is offered both parts", await gate(p) && /the heist is over/i.test(await text(p)));
await p.close();
p = await open(escaped);
ok("a player who missed part 1 is offered both", await gate(p) && /the heist is over/i.test(await text(p)));
await p.click("#hr [data-hr=watch]"); await sleep(1200);
const acts = await p.evaluate(() => { const f = document.getElementById("hr"); return !!f; });
await p.click("#hr .hr-skip"); await sleep(1500);
ok("Skip goes from part 1 to part 2", /the bribes|the verdict/i.test(await text(p)));
await p.click("#hr .hr-skip"); await sleep(3800);
await p.click("#hr [data-hr=close]"); await sleep(600);
ok("Close leaves the estate as it was", acts && !(await p.$("#hr")));
await sleep(1800);
ok("after the ending, the ledger pops up", !!(await p.$("#hl .hl-new")));
if (await p.$("#hl")) { await p.click("#hl .hl-x"); await sleep(400); }
// the menu replays it
await p.evaluate(() => { const m = document.querySelector('[data-act="menu"], #menu-btn, .menu-btn'); if (m) m.click(); }); await sleep(700);
const replay = await p.$('[data-act="heistFilm"]');
ok("the menu offers Watch the count", !!replay);
if (replay) { await replay.click(); await sleep(1500); ok("the menu replays it straight away (no card)", !!(await p.$("#hr .hr-scene")) && !(await p.$("#hr .hr-gate"))); }
await p.close();

// 4. the GM console plays it as a spectator would see it
const g = await (await b.createBrowserContext()).newPage(); await g.setViewport({ width: 1280, height: 900 });
g.on("pageerror", (e) => errs.push("console: " + e.message));
await g.setCookie({ name: "dp_host", value: S.host.split("=")[1], url: BASE });
await g.goto(BASE + "/host", { waitUntil: "networkidle0" }); await sleep(2500);
const fb = await g.$('[data-g3="film"]');
ok("the console has Watch the reveal", !!fb);
if (fb) { await fb.click(); await sleep(1500); ok("the console plays it", !!(await g.$("#hr .hr-scene"))); await g.screenshot({ path: shots + "/5-console.png" }); }
ok("no page errors " + JSON.stringify(errs.slice(0, 4)), errs.length === 0);
await b.close(); process.exit(failed ? 1 : 0);
