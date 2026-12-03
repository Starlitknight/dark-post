// Game 3's team chats and the arena dressed for The Heist. Run after heist_setup.mjs on a fresh local server.
// The GM's teams: A 3,5,6 · B 16,7,13 · C 15,2,12 · D 8,9,1. Player 11 is out (Game 1), and 4, 10, 14 (the Labyrinth).
import fs from "fs";
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8"));
const host = { Cookie: S.host };
const tok = (n) => S.tokens[S.numOf.indexOf(n)];
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); return Object.assign(await r.json().catch(() => ({})), { status: r.status }); };
const as = (n) => ({ "X-Seat": tok(n) });
const HELLO = "Group chat is now enabled for your team. Happy strategising!";

const h3 = await call("GET", "/api/hall", null, as(3));
ok("the GM's teams are the teams", JSON.stringify(h3.heist.teams) === "[[3,5,6],[16,7,13],[15,2,12],[8,9,1]]");
ok("Player 3 is on Team A (1), with the GM's line first", h3.teamChat && h3.teamChat.team === 1 && h3.teamChat.last && h3.teamChat.last.body === HELLO && h3.teamChat.unread === 1);
const m3 = await call("GET", "/api/messages?room=team", null, as(3));
ok("Team A's chat holds the GM's line, once", m3.messages.length === 1 && m3.messages[0].body === HELLO);
console.log("message shape:", JSON.stringify(m3.messages[0]));
ok("each of the four chats has its own opening line", (await call("GET", "/api/host/messages?room=teams", null, host)).messages.filter((m) => m.body === HELLO).map((m) => m.to).sort().join() === "1,2,3,4");
ok("Player 3 can write to the team", (await call("POST", "/api/messages", { room: "team", body: "West door at nine." }, as(3))).status === 200);
const h5 = await call("GET", "/api/hall", null, as(5));
ok("Player 5 (Team A) has 2 unread in the team chat", h5.teamChat.unread === 2 && h5.teamChat.last.body === "West door at nine.");
const m16 = await call("GET", "/api/messages?room=team", null, as(16));
ok("Team B (Player 16) cannot read Team A", m16.messages.length === 1 && m16.messages[0].body === HELLO && !m16.messages.some((m) => /West door/.test(m.body)));
const g11 = await call("GET", "/api/messages?room=team", null, as(11)), p11 = await call("POST", "/api/messages", { room: "team", body: "boo" }, as(11));
ok("a player who is out has no team chat " + g11.status + "/" + p11.status, g11.status >= 400 && p11.status >= 400);
const h11 = await call("GET", "/api/hall", null, as(11));
ok("and the hall gives them none", !h11.teamChat || !h11.teamChat.team);
ok("the GM can write into Team C", (await call("POST", "/api/host/messages", { room: "team", to: 3, body: "GM: the vault opens Friday." }, host)).status === 200);
const m15 = await call("GET", "/api/messages?room=team", null, as(15)), m2 = await call("GET", "/api/messages?room=team", null, as(2));
ok("Team C sees it, and only Team C", m15.messages.some((m) => /Friday/.test(m.body)) && m2.messages.some((m) => /Friday/.test(m.body)) && !(await call("GET", "/api/messages?room=team", null, as(8))).messages.some((m) => /Friday/.test(m.body)));
const act = await call("GET", "/api/host/activity", null, host);
ok("the console has the teams, marked as the GM's, with coins", act.heistBy === "gm" && act.heistCoins && act.heistCoins[3] != null && act.heistCoins[11] == null);
// a second read of the hall does not seed the line twice
await call("GET", "/api/hall", null, as(9));
ok("the GM's line is written only once per team", (await call("GET", "/api/host/messages?room=teams", null, host)).messages.filter((m) => m.body === HELLO).length === 4);

// in the browser: Player 5, on a phone, after the Labyrinth's ending
await call("POST", "/api/heard", { keys: ["race2end"] }, as(5));
await call("POST", "/api/move", { r: "arena", x: 1500, y: 1900 }, as(5));
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.setCookie({ name: "dp_seat", value: tok(5), url: BASE });
await p.evaluateOnNewDocument((t) => { try { localStorage.setItem("dp_heard_race2end_" + t, "1"); } catch (e) {} }, tok(5));
await p.goto(BASE + "/?notype=1", { waitUntil: "networkidle0" }); await sleep(2500);
const mega = await p.$("#mega"); if (mega) { await p.evaluate(() => { const d = document.getElementById("mega-done"); if (d) d.click(); }); await sleep(800); }
const art = await p.evaluate(() => [...document.querySelectorAll("img, image, [style*=background]")].map((e) => e.getAttribute("src") || e.getAttribute("href") || e.getAttribute("xlink:href") || e.getAttribute("style")).filter((s) => /art\/rooms\//.test(s || "")).join(" "));
console.log("room art:", art.slice(0, 200));
ok("the arena shows The Heist's set", /arena-heist\.webp/.test(art));
await p.screenshot({ path: "/tmp/hs/tc-1-arena.png" });
const st = await p.evaluate(() => { const d = document.getElementById("now-do"); return d && d.textContent; });
console.log("STATUS:", st);
ok("the status names Team A", /You are on Team A with Player 3 and Player 6/.test(st || ""));
const badge = await p.evaluate(() => { const n = document.getElementById("msg-n"); return n && n.textContent; });
ok("the Messages button counts the team chat " + JSON.stringify(badge), /2/.test(badge || ""));
await p.click("#msg-btn"); await sleep(1200);
await p.screenshot({ path: "/tmp/hs/tc-2-messages.png" });
const first = await p.evaluate(() => { const t = document.querySelector(".thread"); return t ? t.className + " | " + t.innerText.replace(/\s+/g, " ") : ""; });
console.log("FIRST THREAD:", first);
ok("the team chat is first on the Messages page", /team-thread/.test(first) && /Team A/.test(first));
await p.click(".thread.team-thread"); await sleep(1500);
await p.screenshot({ path: "/tmp/hs/tc-3-chat.png" });
const txt = await p.evaluate(() => document.body.innerText);
ok("the chat shows the GM's line and Player 3's", txt.includes(HELLO) && txt.includes("West door at nine."));
ok("and says who can read it", /Only your team and the GM can read this chat/.test(txt));
// writing from the page
const box = await p.$("textarea, input[type=text]");
if (box) { await box.type("On it."); await p.keyboard.press("Enter"); await sleep(1200); }
const fromPage = (await call("GET", "/api/messages?room=team", null, as(6))).messages.some((m) => m.body === "On it.");
ok("Player 5 can write from the page, and Player 6 reads it", fromPage);
ok("no page errors " + JSON.stringify(errs), !errs.length);

// the GM's console: the Team chats tab
const c = await (await b.createBrowserContext()).newPage(); await c.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true });
const cerrs = []; c.on("pageerror", (e) => cerrs.push(e.message));
await c.setCookie({ name: S.host.split("=")[0], value: S.host.split("=").slice(1).join("="), url: BASE });
await c.goto(BASE + "/host", { waitUntil: "networkidle0" }); await sleep(1500);
const tab = await c.evaluateHandle(() => [...document.querySelectorAll("button, a")].find((e) => /Team chats/.test(e.textContent)));
ok("the console has a Team chats tab", !!(await tab.evaluate((e) => !!e)));
if (await tab.evaluate((e) => !!e)) { await tab.click(); await sleep(1500); }
const ctext = await c.evaluate(() => document.body.innerText);
ok("it shows Teams A to D, with what was said", /Team A/i.test(ctext) && /Team D/i.test(ctext) && ctext.includes("West door at nine."));
await c.evaluate(() => { const e = [...document.querySelectorAll("h2")].find((h) => /Team chats|Messages/.test(h.textContent)); if (e) e.scrollIntoView(); });
await c.screenshot({ path: "/tmp/hs/tc-4-console.png" });
const panel = await c.evaluate(() => { const e = document.getElementById("g3-teams"); if (e) e.scrollIntoView(); return e ? e.innerText.replace(/\s+/g, " ") : ""; });
console.log("TEAMS PANEL:", panel.slice(0, 400));
ok("the teams panel says these are the GM's teams, with coins in all", /The teams you picked/i.test(panel) && /coins in all/i.test(panel));
await c.screenshot({ path: "/tmp/hs/tc-5-teams.png" });
ok("no console errors " + JSON.stringify(cerrs), !cerrs.length);
await b.close();
console.log(failed ? failed + " FAILED" : "all passed");
process.exit(failed ? 1 : 0);
