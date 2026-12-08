// The GM's own player seat (number 99): signed into with its word like any player, it walks the estate, and no list
// a real player sees mentions it. In Blackout it is the tester: in the estate's shop, on its own page with its own
// avatar, invisible to everyone else. Run on a test server after the seat has been made and has entered the estate.
import fs from "fs"; import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8")), host = { Cookie: S.host };
const call = async (m, p, b, h = host) => { const r = await fetch(BASE + p, { method: m, headers: { "Content-Type": "application/json", ...h }, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch (e) {} j.http = r.status; j.raw = t; return j; };
let failed = 0, passed = 0; const ok = (l, c) => { if (c) passed++; else { failed++; console.log("FAIL " + l); } };
const H = (b) => call("POST", "/api/host/blackout", b, host);
const st = await call("GET", "/api/host/state"), seat = st.invites.find((i) => i.number === 99);
ok("the GM's seat exists, number 99, entered, with an avatar", seat && seat.entered && seat.avatar);
const me = { "X-Seat": seat.token }, real = { "X-Seat": S.tokens[0] };
const hallT = await call("GET", "/api/hall", null, me);
ok("the seat is in the hall", hallT.http === 200);
// nothing a real player is sent names seat 99
const hallR = await call("GET", "/api/hall", null, real);
ok("a real player's hall never mentions player 99", hallR.http === 200 && !/"number":99\b|"n":99\b|\b99\b,|\[99\]|"99"/.test(hallR.raw));
await H({ do: "reset" });
const R = (await H({ do: "setup" })).view.roster;
ok("Blackout's line-up leaves the seat out", !R.includes(99));
const hb = await call("GET", "/api/hall", null, me);
ok("in the estate the seat is playing Blackout, as the tester", hb.blackout && hb.blackout.playing === true && hb.blackout.tester === true);
let v = await call("GET", "/api/blackout", null, me);
ok("its Blackout page is the tester's, with its own avatar and test coins", v.tester === true && v.n === "T" && !!v.faces.T && v.me.coins === 40);
ok("it buys with test coins", (await call("POST", "/api/blackout/act", { a: "buy", item: "beam" }, me)).view.me.beams === 11);
const sqs = ["C7", "H7", "C2", "J10", "A1", "J5", "B9", "I3"]; for (let i = 0; i < R.length; i++) await H({ do: "player", n: R[i], sq: sqs[i] });
await H({ do: "tester", sq: "E7" }); await H({ do: "start" });
const f = await call("POST", "/api/blackout/act", { a: "fire", d: "r", m: [], q: 0 }, me);
ok("it fires and sees real players", f.http === 200 && f.r.hits.includes(R[1]));
const f2 = await call("POST", "/api/blackout/act", { a: "fire", d: "r", m: [], q: 0 }, { "X-Seat": S.tokens[S.numOf.indexOf(R[0])] });
ok("a real beam across its square never names it", f2.http === 200 && !f2.raw.includes('"T"') && !/\b99\b/.test(JSON.stringify(f2.r)));
ok("the GM's console shows its beam under the tester", (await call("GET", "/api/host/blackout")).tester.shots.length === 1);
// in a browser: the estate's shop takes the seat to the tester's shop, and its vault shows its own avatar
await H({ do: "tester", fresh: true }); await H({ do: "tester", sq: "E7" });
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await br.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.setCookie({ name: "dp_seat", value: seat.token, url: BASE });
await p.goto(BASE + "/", { waitUntil: "networkidle0" }); await new Promise((r) => setTimeout(r, 1500));
await p.evaluate(() => { const d = document.getElementById("dr"); if (d) d.remove(); const x = document.createElement("button"); x.setAttribute("data-act", "go"); x.setAttribute("data-scene", "shop"); document.getElementById("app").appendChild(x); x.click(); });
await new Promise((r) => setTimeout(r, 2500));
const t1 = await p.evaluate(() => document.body.innerText);
ok("the estate's shop opens the tester's Blackout shop: " + p.url(), /blackout(\.html)?\?shop=1/.test(p.url()) && /test coins/.test(t1));
await p.goto(BASE + "/blackout.html", { waitUntil: "networkidle0" }); await new Promise((r) => setTimeout(r, 600));
ok("its vault is live, marked as the tester", /TESTER/.test(await p.evaluate(() => document.body.innerText)) && !!(await p.$(".bo-fire")));
await p.screenshot({ path: "/tmp/bos/seat-vault.png" });
// live: the seat open and walking in one browser, a real player in another; nothing about 99 reaches the player
await p.goto(BASE + "/", { waitUntil: "networkidle0" }); await new Promise((r) => setTimeout(r, 1500));
const meHall = await p.evaluate(() => fetch("/api/hall").then((r) => r.json()));
ok("in its own hall the seat finds its own figure", meHall.seats.some((x) => x.number === 99 && x.avatar));
await p.screenshot({ path: "/tmp/bos/seat-hall.png" });
const ctx2 = await br.createBrowserContext(), q = await ctx2.newPage(); await q.setViewport({ width: 390, height: 844 });
const frames = []; const cdp = await q.target().createCDPSession(); await cdp.send("Network.enable");
cdp.on("Network.webSocketFrameReceived", (e) => frames.push(e.response.payloadData));
await q.setCookie({ name: "dp_seat", value: S.tokens[0], url: BASE });
await q.goto(BASE + "/", { waitUntil: "networkidle0" }); await new Promise((r) => setTimeout(r, 1500));
await call("POST", "/api/move", { r: "hall", x: 0.5, y: 0.5 }, me); await call("POST", "/api/move", { r: "hall", x: 0.4, y: 0.6 }, me);
await new Promise((r) => setTimeout(r, 800));
const realHall = await call("GET", "/api/hall", null, real);
ok("the player's hall: not online, no seat, no position for 99", !/\b99\b/.test(realHall.raw));
ok("the player's live feed never mentions 99 (" + frames.length + " frames)", frames.length > 0 && !frames.some((f) => /"n":99\b|\b99\b/.test(f)));
ok("the seat cannot write where players read", (await call("POST", "/api/messages", { room: "table", body: "hello" }, me)).http === 403 && (await call("POST", "/api/deal", { to: 2, give: 1, get: 1 }, me)).http === 403);
await ctx2.close();
ok("no page errors: " + errs.join(" | "), errs.length === 0);
await br.close(); await H({ do: "reset" });
console.log(failed ? failed + " FAILED of " + (passed + failed) : "ALL PASS (" + passed + ")"); process.exit(failed ? 1 : 0);
