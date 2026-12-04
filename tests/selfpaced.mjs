import fs from "fs"; import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8")), host = { Cookie: S.host }, tok = (n) => S.tokens[S.numOf.indexOf(n)];
const call = async (m, path, body, headers = {}) => { const r = await fetch(BASE + path, { method: m, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); j.http = r.status; return j; };
// a player who is already connected when the change lands gets the pop-up
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errs = [];
const es = await (await b.createBrowserContext()).newPage(); await es.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
es.on("pageerror", (e) => errs.push("estate: " + e.message));
await es.setCookie({ name: "dp_seat", value: tok(16), url: BASE });
await es.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(3500);
const hall = await call("GET", "/api/hall", null, { "X-Seat": tok(16) });
ok("the change posted one announcement", (hall.notices || []).filter((x) => x.kind === "heistfree").length === 1);
ok("P16 (played round 1) is now on round 2", hall.heist.round === 2 && !hall.heist.opened && !hall.heist.done);
await sleep(2500);
const pop = await es.$eval("#note", (el) => (el.hidden ? "" : el.innerText)).catch(() => "");
ok("the pop-up tells them (" + pop.replace(/\n/g, " ").slice(0, 80) + ")", /Rounds 2 and 3/.test(pop));
await es.screenshot({ path: "/tmp/hs/sp-popup.png" });
// P3 plays round 2 and 3 straight away
for (const r of [2, 3]) { const o = await call("POST", "/api/heist/open", { col: "B" }, { "X-Seat": tok(3) }); ok("P3 opens round " + r, o.ok); await call("POST", "/api/heist/stash", { gave: 1 }, { "X-Seat": tok(3) }); }
const v3 = await call("GET", "/api/heist", null, { "X-Seat": tok(3) });
ok("P3 has played all three and is done", v3.me.rounds.length === 3 && v3.me.done && v3.me.opened);
ok("a fourth open is refused", (await call("POST", "/api/heist/open", { col: "R" }, { "X-Seat": tok(3) })).http === 409);
// P7 still had round 1 open from before: it is still there to split
const v7 = await call("GET", "/api/heist", null, { "X-Seat": tok(7) });
ok("P7's open round 1 survived the change", v7.me.pending && v7.me.round === 1);
// in the browser: P16 plays round 2, tells the crew, and round 3 is offered at once
const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
p.on("pageerror", (e) => errs.push("heist: " + e.message));
await p.setCookie({ name: "dp_seat", value: tok(16), url: BASE });
await p.goto(BASE + "/heist", { waitUntil: "networkidle0" }); await sleep(1200);
await p.evaluate(() => window.VG_TEST.speed(0.15));
ok("the page offers round 2", /Round 2/.test(await p.$eval(".vg-cue", (el) => el.textContent)));
await p.click('.vg-pick[data-v="G"]'); await sleep(300); await p.click("#vg-yes");
await p.waitForFunction(() => ["split", "talk"].includes(window.VG_TEST.S.phase), { timeout: 20000 });
if (await p.evaluate(() => window.VG_TEST.S.phase === "split")) await p.click("#vg-stash");
await p.waitForFunction(() => window.VG_TEST.S.phase === "talk" && !window.VG_TEST.S.busy, { timeout: 20000 });
await sleep(9000); // the page checks for news every 8 seconds: it must not skip the crew message
ok("still on 'tell your crew' after the update check", await p.evaluate(() => window.VG_TEST.S.phase === "talk" && !!document.getElementById("vg-say")));
await p.click("#vg-say");
await p.waitForFunction(() => window.VG_TEST.S.phase === "pick", { timeout: 15000 }).catch(() => {});
ok("round 3 offered straight after telling the crew", /Round 3/.test(await p.$eval(".vg-cue", (el) => el.textContent).catch(() => "")));
await p.screenshot({ path: "/tmp/hs/sp-round3.png" });
// the GM closes the rounds: P5 (never played) gets three empty rounds, P7 keeps its unsplit find
const c = await call("POST", "/api/host/heist", { do: "next" }, host);
const hv = await call("GET", "/api/host/heist", null, host), P = Object.fromEntries(hv.players.map((x) => [x.n, x]));
ok("closing settles every round", hv.status === "closed" && hv.players.filter((x) => !x.gone).every((x) => x.rounds.length === 3));
ok("P5 never played: three empty rounds", P[5].rounds.every((r) => r.auto === "missed"));
ok("P7's unsplit round 1 kept whole, rounds 2-3 empty", P[7].rounds[0].auto === "kept" && P[7].rounds[1].auto === "missed");
ok("no page errors " + JSON.stringify(errs.slice(0, 3)), errs.length === 0);
await b.close(); process.exit(failed ? 1 : 0);
