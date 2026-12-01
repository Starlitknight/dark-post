// Game 2, the race, on a phone: the GM opens it from the console, a player runs zones in the dark by tapping, stops
// at a gate and comes back, and finishes. Start from an empty local database, with DP_TEST=1.
import puppeteer from "puppeteer-core";
const BASE = process.argv[2] || "http://127.0.0.1:8787", SH = "/tmp/rc";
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
const at = (n) => numOf.indexOf(n); // the seat of player n
const ME = 6, me = seat(at(ME));
const buy = async (n, kinds) => { await call("POST", "/api/host/coins", { number: n, amount: 60 }, host); for (const kind of kinds) await call("POST", "/api/traps/buy", { kind }, seat(at(n))); };
// zones 1 and 2 are known square by square, with traps where the runner will walk
const Z = "100001" + "101101" + "000100" + "110110" + "100000" + "101101";
await buy(1, ["glue", "pit", "decoy"]); await buy(2, ["spin", "door"]);
await call("POST", "/api/maze", { g: Z, t: [{ r: 2, c: 2, k: "glue" }, { r: 4, c: 3, k: "pit" }, { r: 5, c: 4, k: "decoy" }] }, seat(at(1)));
await call("POST", "/api/maze", { g: Z + "@04", t: [{ r: 1, c: 1, k: "spin" }, { r: 0, c: 3, k: "door" }] }, seat(at(2)));
const later = (ms) => call("POST", "/api/host/race/rig", { skew: ms }, host);

const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const phone = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const page = await (await browser.createBrowserContext()).newPage();
const errs = []; page.on("pageerror", (e) => errs.push(e.message));
await page.setViewport(phone);
// count the sounds the page makes: every puff of noise and every note
await page.evaluateOnNewDocument(() => { window.__snd = { noise: 0, notes: 0 }; const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const b = A.prototype.createBufferSource, o = A.prototype.createOscillator; A.prototype.createBufferSource = function () { window.__snd.noise++; return b.call(this); }; A.prototype.createOscillator = function () { window.__snd.notes++; return o.call(this); }; });
await page.setCookie({ name: "dp_seat", value: tokens[at(ME)], url: BASE });
const open = async (path) => { await page.goto(BASE + path, { waitUntil: "networkidle0" }); await sleep(1600); };
const text = (sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, " ")).catch(() => "");
const toastText = () => page.evaluate(() => { const t = document.querySelector(".toast"); return t ? t.textContent : ""; });
const view = () => page.evaluate(() => window.DP_RACEVIEW && window.DP_RACEVIEW.state());
const settle = async () => { for (let i = 0; i < 40; i++) { const v = await view(); if (v && !v.busy) return v; await sleep(100); } return view(); };
const cell = (r, c) => page.evaluate((r, c) => { const b = document.getElementById("mz-svg").getBoundingClientRect(); const q = document.getElementById("mz-svg").viewBox.baseVal, VB = { x: q.x, y: q.y, w: q.width, h: q.height }; return { x: b.left + (c * 60 + 30 - VB.x) / VB.w * b.width, y: b.top + (r * 60 + 30 - 7 - VB.y) / VB.h * b.height }; }, r, c);
const tap = async (r, c) => { const p = await cell(r, c); await page.touchscreen.tap(p.x, p.y); await sleep(120); return settle(); };
const board = () => page.evaluate(() => document.querySelector(".mz-board").scrollIntoView({ block: "center" }));
const outs = () => page.$$eval("#mz-svg text", (els) => els.filter((e) => e.textContent === "OUT").length);

// before the GM opens it
await open("/?go=race&notype=1");
ok("before the GM opens it, the link says the race has not begun", /The race has not begun\. The Game Master will say when\./.test(await text("#race")) && !(await page.$("#race [data-rn]")));
let hall = await call("GET", "/api/hall", null, me);
ok("and the hall knows of no race", hall.race.on === false && hall.race.state === "");

// the GM opens it from the console
const hp = await (await browser.createBrowserContext()).newPage();
hp.errs = []; hp.on("pageerror", (e) => hp.errs.push(e.message));
const said = []; hp.on("dialog", async (d) => { said.push(d.message()); await d.accept(); });
await hp.setViewport(phone);
await hp.setCookie({ name: "dp_host", value: host.Cookie.split("=")[1], url: BASE });
await hp.goto(BASE + "/host", { waitUntil: "networkidle0" }); await sleep(2500);
let rb = await hp.$eval("#g2-race", (e) => e.innerText.replace(/\s+/g, " "));
ok("the console says the race is closed until the GM opens it, and what opening does", /The race is closed\. No player can run the maze until you open it\. Build and test your own zone first\./.test(rb) && /16 players. zones and yours, which has 12 traps/.test(rb) && /The traps and the mazes are locked with it/.test(rb) && /Open the race to players/i.test(rb));
await hp.evaluate(() => document.getElementById("g2-race").scrollIntoView({ block: "center" })); await sleep(300);
await hp.screenshot({ path: SH + "/1-console-closed.png" });
await hp.evaluate(() => document.querySelector('#g2-race [data-race="open"]').click()); await sleep(1800);
rb = await hp.$eval("#g2-race", (e) => e.innerText.replace(/\s+/g, " "));
ok("opening asks first, then the console shows it open, the course set, and the link to send", said.length === 1 && /Open the race to every player now\?/.test(said[0]) && /The race is open\. 0 of 16 have set off, and 0 have finished\./.test(rb) && /The course was set today \d+:\d\d [AP]M: 17 zones, yours the last\. No zone can change now\./.test(rb) && rb.includes("/?go=race") && /Close the race/.test(rb) && (await hp.$$("#g2-race .g2-rrow.ready")).length === 16);

// the player: the bell, and the start
await open("/?notype=1");
hall = await call("GET", "/api/hall", null, me);
ok("the hall now says the race is open, and this player is ready", hall.race.on === true && hall.race.state === "ready" && hall.race.total === 17);
await open("/?go=race&notype=1");
let t = await text("#race");
ok("the start: seventeen zones, the rules of the clock, and which zone is their own", /The Labyrinth/i.test(t) && /17 zones, in the dark\./.test(t) && /The clock runs inside a zone\. It does not stop if you leave the page\./.test(t) && /It stands still at every gate\./.test(t) && /Zone 6 is your own: you see all of it/.test(t) && /Enter zone 1/i.test(t) && /Not now/i.test(t) && /three fastest win 5, 3 and 1 coins\. The three slowest are out/.test(t) && /The last zone is the Game Master.s, and the hardest/.test(t));
ok("the way in is on the first screen of a phone, without scrolling", (await page.$eval('#race [data-rn="next"]', (e) => e.getBoundingClientRect().bottom)) < 844);
await page.screenshot({ path: SH + "/2-start.png" });
const look0 = (pg, sel) => pg.$eval(sel, (e) => { const c = getComputedStyle(e); return [c.fontFamily, c.fontSize, c.letterSpacing, c.backgroundImage, c.color, c.borderRadius, Math.round(e.getBoundingClientRect().width)].join(" | "); });
const btnLook = await look0(page, '#race [data-rn="next"]'), ghostLook = await look0(page, '#race [data-rn="quit"]');
// the bones of a screen: every element outside a picture, with its id and classes. The GM's test run is held against these.
const bones = (pg, sel) => pg.$eval(sel, (b) => [...b.querySelectorAll("*")].filter((e) => !e.closest("svg")).map((e) => e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + (typeof e.className === "string" && e.className ? "." + e.className.trim().split(/\s+/).join(".") : "")).join(" "));
const seen = { start: t, startBones: await bones(page, "#race") };
ok("nothing has started: the server has no run for them yet", (await call("GET", "/api/race", null, me)).state === "ready");
await page.evaluate(() => document.querySelector('#race [data-rn="next"]').click()); await sleep(900);
let v = await settle();
ok("into zone 1: whose zone it is, and the clock running", v.state === "zone" && v.i === 0 && (await text("#rn-title")) === "ZONE 1 OF 17" && /Player 1.s zone/.test(await text("#rn-who")) && /Find the way OUT\. The clock is running\./.test(await text("#rc-hint")));
Object.assign(seen, { zoneBones: await bones(page, "#race"), title: await text("#rn-title"), who: await text("#rn-who"), hint: await text("#rc-hint"), box: await page.$eval("#mz-svg", (e) => e.getAttribute("viewBox")), g: v.g, lit: v.lit });
const c0 = await text("#mz-clock"); await sleep(700);
ok("the clock on the page is ticking", (await text("#mz-clock")) !== c0);
// what the server tells of a zone from a square: a square is told as it is once any part of it is in the lantern's round patch of light
const told = (g, r0, c0) => g.slice(0, 36).split("").map((ch, i) => (Math.hypot(Math.max(0, Math.abs(Math.floor(i / 6) - r0) - 0.5), Math.max(0, Math.abs(i % 6 - c0) - 0.5)) < 1.9 ? ch : "1")).join("");
ok("a path at the edge of the light is drawn as a path, not closed off by a hedge: two squares ahead is open ground", Z[2 * 6 + 2] === "0" && v.g[2 * 6 + 2] === "0" && Z[2 * 6 + 4] === "0" && v.g[2 * 6 + 4] === "1");
ok("the page holds only the squares the lantern has lit, and no way out yet", v.g !== Z && v.g === told(Z, 2, 0) && v.gates.length === 0 && (await outs()) === 0 && v.traps.length === 0 && !/"k":/.test(JSON.stringify(v)));
await board(); await sleep(300);
await page.screenshot({ path: SH + "/3-zone1.png" });
// sound: on unless turned off, and a step makes one
ok("under the maze, a button says the sound is on", (await text("#rc-sound")) === "Sound is on. Turn it off" && (await page.evaluate(() => window.__snd.noise)) === 0);
await page.evaluate(() => document.getElementById("rc-sound").click()); await sleep(200);
ok("turned off, it says so, the choice is kept on the phone, and a step is silent", (await text("#rc-sound")) === "Sound is off. Turn it on" && (await page.evaluate(() => localStorage.getItem("dp-sound"))) === "off");
await page.evaluate(() => document.getElementById("rc-sound").click()); await sleep(300);
ok("turned on again, it plays a note to say so", (await text("#rc-sound")) === "Sound is on. Turn it off" && (await page.evaluate(() => window.__snd.notes)) === 3);
v = await tap(4, 4);
ok("a tap in the dark goes nowhere", v.at.r === 2 && v.at.c === 0 && /lantern/.test(await toastText()));
v = await tap(2, 1); await sleep(300); v = await settle();
ok("a tap on a lit square walks there", v.at.r === 2 && v.at.c === 1 && v.steps === 1);
ok("and the step is heard: one footfall", (await page.evaluate(() => window.__snd.noise)) === 1);
const heard = await page.evaluate(() => window.__snd.notes);
v = await tap(2, 2); await sleep(400); v = await settle();
ok("the glue has a sound of its own", (await page.evaluate(() => window.__snd.notes)) > heard && (await page.evaluate(() => window.__snd.noise)) >= 3);
ok("glue: held fast, and the board says how many taps", v.glue === 30 && v.glueNow === 30 && /Stuck in glue: tap the maze 30 more times/.test(await text("#rn-fx")) && (await page.$$eval("#mz-svg text", (els) => els.some((e) => e.textContent === "TAP"))));
await page.screenshot({ path: SH + "/4-glue.png" });
const mid = await cell(3, 3);
for (let i = 0; i < 30; i++) { await page.touchscreen.tap(mid.x, mid.y); await sleep(85); }
await sleep(900); v = await settle();
if (v.glueNow > 0) { for (let i = 0; i < v.glueNow + 2; i++) { await page.touchscreen.tap(mid.x, mid.y); await sleep(95); } await sleep(900); v = await settle(); }
ok("thirty taps on the maze pull them free", v.glue === 0 && v.glueNow === 0 && v.at.r === 2 && v.at.c === 2 && !/glue/i.test(await text("#rn-fx")));
await tap(3, 2); await sleep(250); await tap(4, 2); await sleep(250);
v = await tap(4, 3); await sleep(400); v = await settle();
ok("a pitfall: held, with the seconds counting down", v.stuck > 15000 && /In a pitfall: \d+ s/.test(await text("#rn-fx")));
v = await tap(4, 4);
ok("no walking out of it", v.at.c === 3 && /Stuck in the pitfall/.test(await toastText()));
// twenty seconds later (the server's clock is pushed on; the page is opened again, as after a break)
await later(21000);
await open("/?go=race&notype=1");
v = await settle();
ok("leaving the page mid-zone and coming back: still in the zone, where they stood, the clock having run on", v.state === "zone" && v.i === 0 && v.at.r === 4 && v.at.c === 3 && v.stuck === 0 && v.zoneMs > 21000 && (await text("#rn-title")) === "ZONE 1 OF 17");
await board(); await sleep(200);
v = await tap(4, 4); await sleep(400); v = await settle();
ok("two ways out are in the light, drawn alike", v.gates.length === 2 && (await outs()) === 2);
await page.screenshot({ path: SH + "/5-two-ways-out.png" });
v = await tap(5, 4); await sleep(500); v = await settle();
let dz = await text("#rc-decoy");
ok("the false one: a screen says they have been decoyed, by whom, and what it cost", v.decoyed === true && v.state === "zone" && /A false way out · set by Player 1 YOU HAVE BEEN DECOYED/i.test(dz) && /Added to your time \+0:30\.0/i.test(dz) && /That was not the way out\. The real one is somewhere else in this zone\./.test(dz) && /Keep looking/i.test(dz) && /The clock is still running\./.test(dz) && (await page.$eval("#rc-play", (e) => e.hidden)));
ok("its picture: the gate walled up, their own figure before it, and +30 stamped on it", !!(await page.$("#rc-decoy .dz-art .dz-face")) && !!(await page.$("#rc-decoy .dz-art .dz-hero svg")) && /^OUT .*\+30 SECONDS$/.test(await page.$$eval("#rc-decoy .dz-art text", (els) => els.map((e) => e.textContent).join(" "))));
await page.evaluate(() => { document.querySelector(".page").scrollTop = 0; }); await sleep(700);
await page.screenshot({ path: SH + "/5b-decoyed.png" });
const zc = (await view()).ms; await sleep(600);
ok("the shop's card for the decoy says the same number as the run uses", await page.evaluate(() => window.DP_TRAPS.find("decoy").what.includes("loses " + window.MAZE.RUN.DECOY / 1000 + " seconds") && window.MAZE.RUN.DECOY === 30000 && window.DP_TRAPS.GLUE_TAPS === window.MAZE.RUN.GLUE));
ok("the clock runs on behind it, and the maze cannot be walked from here", (await view()).ms > zc && (await page.evaluate(() => { window.DP_RACEVIEW.walkTo(4, 4); return window.DP_RACEVIEW.state().at.r; })) === 5);
await page.evaluate(() => document.querySelector('#rc-decoy [data-rn="back"]').click()); await sleep(400);
v = await settle();
ok("keep looking: back in the zone, and the false way out is gone", !v.decoyed && !(await page.$("#rc-decoy")) && !(await page.$eval("#rc-play", (e) => e.hidden)) && v.gates.length === 1 && (await outs()) === 1 && v.state === "zone");
await board(); await sleep(200);
await tap(4, 4); await sleep(300); await tap(4, 5); await sleep(300);
await tap(3, 5); await sleep(1900);
v = await view();
t = await text("#rn-through");
ok("through the real one: the gate, with this zone's time, the total and the traps that caught them", v.state === "gate" && /Player 1.s zone ZONE 1 COMPLETE/i.test(t) && /This zone \d+:\d\d\.\d Total time \d+:\d\d\.\d/i.test(t) && /The traps that caught you/i.test(t) && /Glue/.test(t) && /Pitfall/.test(t) && /Decoy exit/.test(t) && /1 of 17 zones done/.test(t) && (await page.$$("#rn-through .tz-hits .trap-art")).length === 3);
ok("this zone's time has the pit and the decoy in it", v.done.ms > 51000 && (await text("#tz-zone")) === (await text("#tz-total")));
ok("the picture shows their own figure in the gate, under the number of the zone", (await page.$eval("#rn-through .tz-art .tz-medal text", (e) => e.textContent)) === "1" && !!(await page.$("#rn-through .tz-art .tz-hero svg")));
ok("go on, or save and quit", (await page.$$eval("#rn-through .tz-go button", (els) => els.map((e) => e.textContent).join(" | "))) === "Continue to zone 2 | Save progress and quit");
await page.evaluate(() => { document.querySelector(".page").scrollTop = 0; }); await sleep(300);
await page.screenshot({ path: SH + "/6-gate.png" });

// save progress and quit, then back
const total1 = v.totalMs;
await page.evaluate(() => document.querySelector('#rn-through [data-rn="quit"]').click()); await sleep(1500);
ok("save progress and quit: back in the estate, and told the place is kept", !(await page.$("#race")) && /Your place is saved/.test(await toastText()));
hall = await call("GET", "/api/hall", null, me);
ok("the hall knows they stopped at the gate after zone 1", hall.race.state === "gate" && hall.race.zone === 1);
await later(3600000);
await open("/?go=race&notype=1");
v = await view(); t = await text("#rn-through");
ok("an hour later the gate is as they left it: the clock has not moved", v.state === "gate" && v.totalMs === total1 && /ZONE 1 COMPLETE/i.test(t) && /Continue to zone 2/i.test(t));
await page.evaluate(() => document.querySelector('#rn-through [data-rn="next"]').click()); await sleep(900);
v = await settle();
ok("continue: zone 2, its clock from nothing, the total going on from where it stood", v.state === "zone" && v.i === 1 && v.zoneMs < 3000 && v.totalMs - total1 < 3000 && (await text("#rn-title")) === "ZONE 2 OF 17");

// zone 2: a spinner turns the board over; a trapdoor before the way out
await board(); await sleep(200);
await tap(2, 1); await sleep(300);
v = await tap(1, 1); await sleep(400); v = await settle();
ok("a spinner: the board is upside down", v.spin > 20000 && (await page.$eval("#mz-svg", (e) => e.style.transform)) === "rotate(180deg)" && /Upside down for \d+ s/.test(await text("#rn-fx")));
await page.screenshot({ path: SH + "/7-upside-down.png" });
// upside down, a tap lands on the square it shows: the one at the mirrored place
const flip = async (r, c) => { const b = await page.evaluate(() => { const x = document.getElementById("mz-svg").getBoundingClientRect(); return { l: x.left, t: x.top, w: x.width, h: x.height }; }); const p = await cell(r, c); await page.touchscreen.tap(b.l + b.w - (p.x - b.l), b.t + b.h - (p.y - b.t)); await sleep(150); return settle(); };
v = await flip(0, 1); await sleep(350); v = await settle();
ok("upside down, a tap on the square as it is shown still walks to it", v.at.r === 0 && v.at.c === 1);
await page.evaluate(() => window.DP_RACEVIEW.walkTo(0, 2)); await sleep(500); await settle();
await page.evaluate(() => window.DP_RACEVIEW.walkTo(0, 3)); await sleep(700);
v = await settle();
ok("a trapdoor: back at the way in", v.at.r === 2 && v.at.c === 0 && /trapdoor/i.test(await toastText()) && v.state === "zone");
for (const q of [[2, 1], [1, 1], [0, 1], [0, 2], [0, 3]]) { await page.evaluate((r, c) => window.DP_RACEVIEW.walkTo(r, c), q[0], q[1]); await sleep(420); await settle(); }
v = await view();
ok("the second time through, neither trap goes off", v.at.r === 0 && v.at.c === 3 && v.traps.length === 2);
await page.evaluate(() => window.DP_RACEVIEW.walkTo(0, 4)); await sleep(1900);
v = await view(); t = await text("#rn-through");
ok("zone 2 complete: the total is the two zones together", v.state === "gate" && /ZONE 2 COMPLETE/i.test(t) && /Spinner/.test(t) && /Trapdoor/.test(t) && v.totalMs === total1 + v.done.ms && /2 of 17 zones done/.test(t));

// the same player on a second phone: the run is the player's, not the phone's
const page2 = await (await browser.createBrowserContext()).newPage();
page2.on("pageerror", (e) => errs.push(e.message));
await page2.setViewport(phone);
await page2.setCookie({ name: "dp_seat", value: tokens[at(ME)], url: BASE });
await page2.goto(BASE + "/?go=race&notype=1", { waitUntil: "networkidle0" }); await sleep(1600);
const view2 = () => page2.evaluate(() => window.DP_RACEVIEW.state());
let v2 = await view2();
ok("a second phone opens at the same gate, with the same time", v2.state === "gate" && v2.i === 1 && v2.totalMs === v.totalMs);
await page2.evaluate(() => document.querySelector('#rn-through [data-rn="next"]').click()); await sleep(900);
const way3 = await call("GET", "/api/race", null, me);
// a square next to the way in that is open, from what the lantern shows
const near = [[2, 1], [1, 0], [3, 0]].find((q) => way3.g[q[0] * 6 + q[1]] === "0");
await page2.evaluate((r, c) => window.DP_RACEVIEW.walkTo(r, c), near[0], near[1]); await sleep(700);
v2 = await view2();
ok("it goes on into zone 3 and takes a step there", v2.state === "zone" && v2.i === 2 && v2.at.r === near[0] && v2.at.c === near[1] && v2.steps === 1);
ok("the first phone still shows the gate", (await view()).state === "gate");
await page.evaluate(() => document.querySelector('#rn-through [data-rn="next"]').click()); await sleep(1100);
v = await settle();
ok("and at its next tap it is in zone 3 too, standing where the other phone left the runner: one run, not two", v.state === "zone" && v.i === 2 && v.at.r === near[0] && v.at.c === near[1] && v.steps === 1 && (await call("GET", "/api/race", null, me)).steps === 1);
await page2.close();

// the rest of the maze, walked by its true ways (the GM can see every zone)
const act = await call("GET", "/api/host/activity", null, host);
const zoneOf = {}; act.maze.zones.forEach((z) => { zoneOf[z.n] = z.g; }); zoneOf[0] = act.maze.gm.g;
const way = (g) => { const N = g.length >= 100 ? 10 : 6, s0 = (N / 2 - 1) + ",0", grid = g.slice(0, N * N), out = g.length > N * N ? [Number(g[N * N + 1]), Number(g[N * N + 2])] : [N / 2, N - 1], prev = { [s0]: null }, q = [[N / 2 - 1, 0]];
  while (q.length) { const [r, c] = q.shift(); if (r === out[0] && c === out[1]) { const p = []; let k = r + "," + c; while (k !== s0) { p.unshift(k.split(",").map(Number)); k = prev[k]; } return p; }
    for (const [dr, dc] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const R = r + dr, C = c + dc, k = R + "," + C; if (R >= 0 && C >= 0 && R < N && C < N && grid[R * N + C] === "0" && !(k in prev)) { prev[k] = r + "," + c; q.push([R, C]); } } }
  return null; };
// the zone the runner is in, by its true way from where they stand: pulling free of glue, waiting out a pitfall
const walk = async () => {
  let v = await call("GET", "/api/race", null, me);
  const path = way(zoneOf[v.owner]);
  let k = path.findIndex((p) => p[0] === v.me.r && p[1] === v.me.c) + 1;
  for (let guard = 0; k < path.length && guard < 400; guard++) {
    const res = await call("POST", "/api/race/step", { r: path[k][0], c: path[k][1] }, me);
    if (res.http === 409 && /glue/.test(res.error)) { await later(4000); await call("POST", "/api/race/pull", { n: 60 }, me); continue; }
    if (res.http === 409 && /pitfall/.test(res.error)) { await later(21000); continue; }
    if (res.http !== 200) throw new Error("could not walk on: " + JSON.stringify(res).slice(0, 200));
    v = res; k = res.sprung === "door" ? 0 : k + 1;
  }
  return v;
};
let seenOwn = null, r = await call("GET", "/api/race", null, me);
while (!(r.state === "gate" && r.last)) {
  if (r.state === "gate") r = await call("POST", "/api/race/enter", {}, me);
  if (r.own) seenOwn = { g: r.g, lit: r.lit, i: r.i };
  r = await walk();
}
ok("their own zone was shown whole, and came sixth", seenOwn && seenOwn.i === 5 && seenOwn.lit === 99 && seenOwn.g === zoneOf[ME].slice(0, 36));

// ---- the last zone, the Game Master's: ten squares by ten, on a phone ----
await open("/?go=race&notype=1");
t = await text("#rn-through");
ok("the gate before it says the last zone is the Game Master's, and the hardest", /Zone 16 complete/i.test(t) && /the last zone is the Game Master.s, and the hardest/.test(t) && (await page.$eval('#rn-through [data-rn="next"]', (e) => e.textContent)) === "Continue to the last zone");
await page.evaluate(() => document.querySelector('#rn-through [data-rn="next"]').click()); await sleep(1100);
const box = () => page.$eval("#mz-svg", (e) => e.getAttribute("viewBox"));
const dot = () => page.$eval("#mz-mini svg circle", (e) => e.getAttribute("cx") + "," + e.getAttribute("cy")).catch(() => "");
v = await view();
ok("the last zone is ten squares a side: the runner is told a hundred squares, and stands at its way in", v.state === "zone" && v.i === 16 && v.owner === 0 && v.g.length === 100 && v.me.r === 4 && v.me.c === 0 && /Zone 17 of 17/i.test(await text("#rn-title")) && /Game Master/i.test(await text("#rn-who")));
// the spinner of zone 2 is still turning: the clock stood still at every gate since. The small map turns with the picture.
ok("a spinner still turning is carried into it: the picture is upside down, and the small map with it", v.spin > 0 && (await page.$eval("#mz-svg", (e) => e.style.transform)) === "rotate(180deg)" && (await page.$eval("#mz-mini", (e) => e.style.transform)) === "rotate(180deg)");
await later(30000); await open("/?go=race&notype=1");
v = await view();
ok("when it stops, both are the right way up again", v.spin === 0 && (await page.$eval("#mz-svg", (e) => e.style.transform)) === "" && (await page.$eval("#mz-mini", (e) => e.style.transform)) === "");
ok("the picture shows six squares of it, as large as in any zone, around the runner", (await box()) === "-24 52 408 422" && (await page.$eval("#mz-svg", (e) => Math.round(e.getBoundingClientRect().width))) > 330);
ok("a small map beside the clock shows where they are, and the hint says the zone is bigger", !(await page.$eval("#mz-mini", (e) => e.hidden)) && (await dot()) === "3,27" && /A bigger zone/.test(await text("#rc-hint")));
ok("the small map gives away no hedge, no path and no way out", (await page.$$eval("#mz-mini svg *", (els) => els.map((e) => e.tagName).join(","))) === "rect,rect,path,circle" && !/OUT/.test(await page.$eval("#mz-mini", (e) => e.textContent)));
await board(); await sleep(300);
await page.screenshot({ path: SH + "/7b-big-zone.png" });
v = await tap(3, 0);
ok("a tap on a lit square walks there", v.me.r === 3 && v.me.c === 0);
v = await tap(3, 1); v = await tap(2, 1);
ok("as they walk, the picture moves with them and the small map follows", v.me.r === 2 && v.me.c === 1 && (await box()) === "-24 -38 408 422" && (await dot()) === "9,15");
ok("a square of the zone that is off the picture cannot be reached by a stray touch", (await call("POST", "/api/race/step", { r: 9, c: 9 }, me)).http === 400);
await page.screenshot({ path: SH + "/7c-big-zone-moved.png" });
r = await walk();
ok("the true way through it, glue and pitfall and all, ends the race", r.state === "done" && r.log.length === 17 && r.log[16].n === 0 && r.log[16].steps === 37 && ["glue", "pit", "fog", "spin"].every((k) => r.log[16].hits.includes(k)));
await open("/?go=race&notype=1");
t = await text("#race");
ok("through: the whole time, every zone with its time, the GM's last, and word that the GM will announce the result", /YOU ARE THROUGH/i.test(t) && /Your time for the whole maze \d+:\d\d\.\d/i.test(t) && /All 17 zones done/.test(t) && (await page.$$("#rc-done .rn-table tbody tr")).length === 17 && /Your own zone/.test(await text("#rc-done .rn-table tbody tr:nth-child(6)")) && /The Game Master.s zone, the last/.test(await text("#rc-done .rn-table tbody tr:last-child")) && /The Game Master will announce the result/.test(t) && !(await page.$('#race [data-rn="next"]')));
await page.screenshot({ path: SH + "/8-through.png" });
await page.evaluate(() => document.querySelector('#race [data-rn="quit"]').click()); await sleep(1200);
ok("and back to the estate", !(await page.$("#race")));

// the console: where every runner stands
await call("POST", "/api/race/enter", {}, seat(at(3)));
await hp.reload({ waitUntil: "networkidle0" }); await sleep(2500);
rb = await hp.$eval("#g2-race", (e) => e.innerText.replace(/\s+/g, " "));
const rows = await hp.$$eval("#g2-race .g2-rrow", (els) => els.map((e) => e.className.replace("g2-rrow ", "") + " | " + e.innerText.replace(/\s+/g, " ")));
ok("the console: two have set off, one has finished; the finisher first with their time, then the one in a zone, then the rest", /The race is open\. 2 of 16 have set off, and 1 has finished\./.test(rb) && rows.length === 16 && /^done \| 1 Player 6 · \w+ Finished · 9 traps caught them · .* · Send back to the start \d+:\d\d\.\d$/.test(rows[0]) && /^zone \| 2 Player 3 · \w+ In zone 1 of 17, its clock running/.test(rows[1]) && /^ready \| – Player 1 · \w+ Not set off yet$/.test(rows[2]));
await hp.evaluate(() => document.getElementById("g2-race").scrollIntoView({ block: "start" })); await sleep(300);
await hp.screenshot({ path: SH + "/9-console-open.png" });
await hp.evaluate(() => document.querySelector('#g2-race [data-race="reset"][data-n="3"]').click()); await sleep(1500);
ok("the GM can send a runner back to the start, after being asked", said.length === 2 && /Send Player 3 · \w+ back to the start\?/.test(said[1]) && (await call("GET", "/api/race", null, seat(at(3)))).state === "ready");
await hp.evaluate(() => document.querySelector('#g2-race [data-race="close"]').click()); await sleep(1500);
rb = await hp.$eval("#g2-race", (e) => e.innerText.replace(/\s+/g, " "));
ok("and close the race: places are kept, and it can be opened again", said.length === 3 && /Close the race\?/.test(said[2]) && /The race is closed\. Nobody can go into a zone until you open it again\. 1 of 16 have set off, and their places are kept\./.test(rb) && /Open the race again/i.test(rb) && (await call("GET", "/api/race", null, seat(at(9)))).on === false);

// ---- the GM's test run is the player's race, screen for screen ----
const htext = (sel) => hp.$eval(sel, (e) => e.innerText.replace(/\s+/g, " ")).catch(() => "");
await hp.evaluate(() => document.querySelector('#g2-box [data-test="all"]').click()); await sleep(1600);
const own = / Zone 6 is your own: you see all of it, and your traps do nothing to you\./;
ok("the player's start named their own zone; the GM has none", own.test(seen.start));
ok("the GM's start is the player's, word for word, but for the zone of their own", (await htext("#walk-box")) === seen.start.replace(own, "").replace(/^6 /, "")); // the 6 is the number on the player's own figure
ok("and it is built of the same parts", (await bones(hp, "#walk-box")) === seen.startBones);
const look = (pg, sel) => pg.$eval(sel, (e) => { const c = getComputedStyle(e); return [c.fontFamily, c.fontSize, c.letterSpacing, c.backgroundImage, c.color, c.borderRadius, Math.round(e.getBoundingClientRect().width)].join(" | "); });
seen.gmBtn = await look(hp, '#walk-box [data-rn="next"]'); seen.gmGhost = await look(hp, '#walk-box [data-rn="quit"]');
await hp.screenshot({ path: SH + "/10a-gm-start.png" });
await hp.evaluate(() => document.querySelector('#walk-box [data-rn="next"]').click()); await sleep(1400);
const gv = await hp.evaluate(() => window.DP_RACEVIEW.state());
ok("its buttons look as the player's do: the same face, size, gold and width", seen.gmBtn === btnLook && seen.gmGhost === ghostLook);
ok("zone 1 on the GM's screen is zone 1 as the player first saw it: the same title, owner, hint and picture", (await htext("#rn-title")) === seen.title && (await htext("#rn-who")) === seen.who && (await htext("#rc-hint")) === seen.hint && (await hp.$eval("#walk-box #mz-svg", (e) => e.getAttribute("viewBox"))) === seen.box);
ok("the same lantern over the same squares, and nothing more", gv.g === seen.g && gv.lit === seen.lit && gv.traps.length === 0 && gv.gates.length === 0 && !/"k":/.test(JSON.stringify(gv)));
ok("and the zone screen is built of the same parts", (await bones(hp, "#walk-box")) === seen.zoneBones);
ok("the GM's run is in no row of the race, and the runner count has not moved", (await call("GET", "/api/host/activity", null, host)).race.started === 1 && (await call("GET", "/api/host/activity", null, host)).race.rows.length === 16 && (await call("GET", "/api/host/activity", null, host)).walk.state === "zone");
await hp.screenshot({ path: SH + "/10-gm-run.png" });
ok("no page threw an error", errs.length === 0 && hp.errs.length === 0);
if (errs.length || hp.errs.length) console.log(errs.concat(hp.errs).join("\n"));

await browser.close();
console.log("\n" + passed + " passed" + (failed ? ", " + failed + " FAILED" : "") + (failed ? "" : "\nNO PROBLEMS"));
process.exit(failed ? 1 : 0);
