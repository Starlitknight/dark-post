// Last words and ghosts on a phone: the eliminated player's own screens, and what everyone else sees.
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", SH = "/tmp/gh";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (label, cond) => { console.log((cond ? "PASS  " : "FAIL  ") + label); if (!cond) failed++; };
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); return Object.assign(await r.json(), { http: r.status, cookie: r.headers.get("set-cookie") }); };
const login = await call("POST", "/api/host/login", { passphrase: "lantern-walk-seven" });
const host = { Cookie: login.cookie.split(";")[0] };
await call("POST", "/api/host/invites", { names: Array.from({ length: 16 }, (_, i) => "Guest " + (i + 1)) }, host);
await call("POST", "/api/host/settings", { opensAt: new Date(Date.now() + 864e5).toISOString() }, host);
const tokens = (await call("GET", "/api/host/state", null, host)).invites.map((i) => i.token);
const seat = (i) => ({ "X-Seat": tokens[i] });
const numOf = [];
for (let i = 0; i < 16; i++) {
  numOf[i] = (await call("POST", "/api/respond", { accept: true }, seat(i))).number;
  await call("POST", "/api/enter", {}, seat(i));
  await call("POST", "/api/seal", { bag: i < 5 ? 2 : 1 }, seat(i));
  await call("POST", "/api/avatar", { avatar: { s: i % 6, h: (i * 3) % 20, c: i % 6, g: i % 3 === 0 ? 1 : 0, b: i % 5, m: 0, o: i % 9 } }, seat(i));
  await call("POST", "/api/commit", { play: true }, seat(i));
}
await call("POST", "/api/host/reveal", {}, host);
for (let i = 0; i < 16; i++) await call("POST", "/api/seen", {}, seat(i));
const G = 11, gi = numOf.indexOf(G);
await call("POST", "/api/host/out", { number: G, out: true }, host);

const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const phone = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const open = async (i) => {
  const page = await (await browser.createBrowserContext()).newPage();
  page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message));
  await page.setViewport(phone);
  await page.setCookie({ name: "dp_seat", value: tokens[i], url: BASE });
  await page.goto(BASE + "/?notype=1", { waitUntil: "networkidle0" });
  await sleep(2500);
  return page;
};
const scene = (p) => p.$eval("#app", (el) => el.dataset.scene);
const toastText = (p) => p.evaluate(() => { const t = document.querySelector(".toast"); return t ? t.textContent : ""; });
const goScene = (p, s) => p.evaluate((s) => { const b = document.createElement("button"); b.setAttribute("data-act", "go"); b.setAttribute("data-scene", s); b.style.display = "none"; document.getElementById("app").appendChild(b); b.click(); }, s);

// ---- the player who is out ----
const g = await open(gi);
for (let k = 0; k < 30 && (await scene(g)) !== "lastwords"; k++) await sleep(250);
ok("the player who is out is taken to their last words", (await scene(g)) === "lastwords" && !!(await g.$("#lw-in")));
ok("nothing can be carved while it is empty", await g.$eval("#lw-go", (b) => b.disabled));
await g.screenshot({ path: SH + "/1-last-words-empty.png" });
await g.type("#lw-in", "I trusted the wrong Ace. Watch Player 13.", { delay: 12 });
await sleep(300);
ok("the words appear over their own head as they type", (await g.$eval("#lw-say", (e) => e.textContent)) === "“I trusted the wrong Ace. Watch Player 13.”" && (await g.$eval("#lw-count", (e) => e.textContent)) === "41 / 80");
await g.screenshot({ path: SH + "/2-last-words-typed.png" });
await g.evaluate(() => document.querySelector('[data-act="lwAsk"]').click()); await sleep(500);
ok("they are asked once more: it cannot be changed", /cannot be changed/i.test(await g.$eval("#lw", (e) => e.innerText)));
await g.screenshot({ path: SH + "/3-last-words-confirm.png" });
await g.evaluate(() => document.querySelector('[data-act="lwYes"]').click()); await sleep(1800);
ok("carved: the page says so, and there is nothing more to write", /Your last words are carved/i.test(await g.$eval("#lw", (e) => e.innerText)) && !(await g.$("#lw-in")));
await g.screenshot({ path: SH + "/4-last-words-carved.png" });
await g.evaluate(() => document.querySelector('#lw [data-act="hall"]').click()); await sleep(2500);
ok("back in the hall, their own character is a ghost with the words over its head", await g.evaluate((G) => { const a = document.querySelector('.actor[data-n="' + G + '"]'); const s = a && a.querySelector(".last-say"); return !!a && a.classList.contains("ghost") && !!s && !s.hidden && s.textContent.includes("wrong Ace"); }, G));
await g.screenshot({ path: SH + "/5-ghost-self.png" });
// a ghost taps another player: nothing opens
const other = numOf.find((n) => n !== G);
await g.evaluate((n) => { const a = [...document.querySelectorAll(".actor[data-n]")].find((e) => e.dataset.n !== String(n) && !e.classList.contains("empty") && !e.classList.contains("npc")); a.click(); }, G); await sleep(700);
ok("a ghost who taps a player is told they cannot speak, and no message page opens", /You are a ghost/.test(await toastText(g)) && (await scene(g)) === "hall");
await goScene(g, "table"); await sleep(1500);
ok("in the broadcast room a ghost has no box to write in", (await scene(g)) === "table" && !(await g.$("#msg")) && /ghost/i.test(await g.$eval("#composer", (e) => e.innerText)));
await g.screenshot({ path: SH + "/6-ghost-cannot-speak.png" });
const again = await open(gi);
ok("coming back later, they are not sent to last words again", (await scene(again)) !== "lastwords");
await again.close();

// ---- everyone else ----
// stand a neighbour next to the ghost: the player whose place in the hall is nearest
const near = await g.evaluate((G) => { const W = window.DP_WORLD, m = W.marker(G); let best = null; for (let n = 1; n <= 16; n++) { if (n === G) continue; const q = W.marker(n), d = Math.hypot(q[0] - m[0], q[1] - m[1]); if (!best || d < best[1]) best = [n, d]; } return best; }, G);
const v = await open(numOf.indexOf(near[0]));
const seen = await v.evaluate((G) => { const a = document.querySelector('.actor[data-n="' + G + '"]'); if (!a) return null; const s = a.querySelector(".last-say"), r = s.getBoundingClientRect(); return { ghost: a.classList.contains("ghost"), text: s.textContent, hidden: s.hidden, inView: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, box: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] }; }, G);
console.log("neighbour is Player", near[0], "| sees", JSON.stringify(seen));
ok("another player sees the ghost, and reads the last words over its head", !!seen && seen.ghost && !seen.hidden && seen.text.includes("Watch Player 13"));
await v.screenshot({ path: SH + "/7-others-see-ghost.png" });
await v.evaluate((G) => document.querySelector('.actor[data-n="' + G + '"]').click(), G); await sleep(900);
ok("tapping the ghost opens no conversation: it shows they are out, and their words", /is out of the game/.test(await toastText(v)) && /wrong Ace/.test(await toastText(v)) && (await scene(v)) === "hall");
await v.screenshot({ path: SH + "/8-tap-ghost.png" });
ok("players still in the game are not ghosts", await v.evaluate((G) => [...document.querySelectorAll(".actor[data-n]")].filter((a) => a.dataset.n !== String(G)).every((a) => !a.classList.contains("ghost") && a.querySelector(".last-say") ? a.querySelector(".last-say").hidden : true), G));

// ---- the GM ----
const hp = await (await browser.createBrowserContext()).newPage();
hp.errs = []; hp.on("pageerror", (e) => hp.errs.push(e.message));
await hp.setViewport(phone);
await hp.setCookie({ name: "dp_host", value: host.Cookie.split("=")[1], url: BASE });
await hp.goto(BASE + "/host", { waitUntil: "networkidle0" }); await sleep(2500);
const panel = await hp.$eval("#ghosts-box", (e) => e.innerText.replace(/\s+/g, " "));
ok("the console lists the ghost and the line, with a way to erase it", panel.includes("wrong Ace") && !!(await hp.$("#ghosts-box [data-ghost]")));
await (await hp.$("#ghosts-panel")).screenshot({ path: SH + "/9-console.png" });
console.log("page errors", g.errs, v.errs, hp.errs);
if (g.errs.length || v.errs.length || hp.errs.length) failed++;
console.log(failed ? failed + " FAILED" : "NO PROBLEMS");
await browser.close();
process.exit(failed ? 1 : 0);
