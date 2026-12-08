// Game 5, Blackout, in a real browser at phone size: one player lays mirrors, fires, reads the answers, guesses, and
// sees the count. Screenshots go to /tmp/bos. Run on a test server after tests/blackout_api.mjs has passed.
import fs from "fs";
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8"));
const host = { Cookie: S.host }, tok = (n) => S.tokens[S.numOf.indexOf(n)];
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); j.http = r.status; return j; };
const H = (body) => call("POST", "/api/host/blackout", body, host);
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
await H({ do: "reset" });
const dv = await call("GET", "/api/host/doors", null, host); if (dv.status === "open") await call("POST", "/api/host/doors", { do: "count", force: true }, host);
const R = (await H({ do: "setup" })).view.roster, A = R[0], B = R[1], C = R[2];
const names = ["C7", "H7", "F3", "I9", "A1", "J1", "E10", "B4"];
const W = Number(process.argv[2] || 390), Hh = Number(process.argv[3] || 844);
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const page = await browser.newPage(); await page.setViewport({ width: W, height: Hh, deviceScaleFactor: 2, isMobile: W < 700, hasTouch: W < 700 });
const errs = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
await page.setCookie({ name: "dp_seat", value: tok(A), url: BASE });
const shot = (n) => page.screenshot({ path: "/tmp/bos/" + n + "-" + W + ".png" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = () => page.evaluate(() => document.getElementById("bo").innerText);
const tapCell = (c, r) => page.evaluate((c, r) => { const el = document.querySelector('[data-c="' + c + '"][data-r="' + r + '"]'); el.dispatchEvent(new MouseEvent("click", { bubbles: true })); }, c, r);
const tap = (sel) => page.evaluate((sel) => { const el = document.querySelector(sel); if (!el) return false; el.click(); return true; }, sel);
await page.goto(BASE + "/blackout.html", { waitUntil: "networkidle0" });
ok("before a square is typed in, the page asks for one", /Choose a square/.test(await text())); await shot("0-setup");
for (let i = 0; i < R.length; i++) await H({ do: "player", n: R[i], sq: names[i] });
await page.reload({ waitUntil: "networkidle0" });
ok("hidden, waiting for the start", /You are hidden/.test(await text()) && /C7/.test(await text()));
await H({ do: "start" });
await page.reload({ waitUntil: "networkidle0" });
ok("the vault is open: 10 beams, 2 mirrors, and the player's own figure", /10 beams/.test(await text()) && /2 mirrors/.test(await text()) && (await page.$$eval(".bo-fig.me svg.sprite", (e) => e.length)) === 1); await shot("1-open");
ok("no sideways scroll", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
// a plain beam to the right
await tap('[data-a="dir"][data-v="r"]'); await sleep(100); await shot("2-aim");
ok("the fire button arms first", await tap('[data-a="fire"]') && /FIRE!/.test(await text())); await shot("2b-armed");
await tap('[data-a="fire"]'); await sleep(430); await shot("3a-flying"); await sleep(330); await shot("3b-flying"); await sleep(1500);
ok("the answer shows who, P" + B, (await page.$eval(".bo-res", (e) => e.className + " " + e.innerText)).includes("hit") && new RegExp("P" + B + "\\b").test(await page.$eval(".bo-res", (e) => e.innerText))); await shot("3-hit");
// a mirror halfway
await tap('[data-a="aim"]'); await tapCell(5, 6); await sleep(80); await tap('[data-a="dir"][data-v="r"]'); await sleep(100); await shot("4-mirror");
await tap('[data-a="fire"]'); await sleep(80); await tap('[data-a="fire"]'); await sleep(700); await shot("5a-bounce"); await sleep(1500);
ok("with a mirror the beam hits P" + C, new RegExp("P" + C + "\\b").test(await page.$eval(".bo-res", (e) => e.innerText)) && /8 beams/.test(await text())); await shot("5-mirror-hit");
// turn the mirror, lift it, own square, too many mirrors
await tap('[data-a="aim"]'); await sleep(60);
ok("after a shot the mirrors are lifted: the next beam starts clean", (await page.$$eval(".bo-mirror", (e) => e.length)) === 0 && (await page.$eval(".bo-lift", (e) => e.disabled)));
await tapCell(5, 6); await tapCell(5, 6); await tapCell(5, 6); await sleep(60);
ok("a mirror lays, turns and lifts", (await page.$$eval(".bo-mirror", (e) => e.length)) === 0);
await tapCell(5, 6); await tapCell(3, 2); await sleep(60);
ok("the lift-all button counts them", /2 of 2/.test(await page.$eval(".bo-mbar", (e) => e.innerText)) && !(await page.$eval(".bo-lift", (e) => e.disabled))); await shot("5b-mbar");
await tap('[data-a="lift"]'); await sleep(60);
ok("and lifts them all", (await page.$$eval(".bo-mirror", (e) => e.length)) === 0);
await tapCell(1, 1); await tapCell(3, 3); await tapCell(4, 4); await sleep(60);
ok("only two mirrors can be laid", (await page.$$eval(".bo-mirror", (e) => e.length)) === 2);
await tap('[data-a="lift"]'); await sleep(60);
await tap('[data-a="mode"][data-v="log"]'); await sleep(80); await shot("5c-log"); await tap('[data-a="show"][data-v="0"]'); await sleep(2200); ok("the log keeps both beams, and one runs again", /BEAM 1/.test(await text()) && (await page.$$eval(".bo-shot", (e) => e.length)) === 2 && (await page.$$eval(".bo-per", (e) => e.length)) === 7); await shot("5d-log-one");
// guess
await tap('[data-a="mode"][data-v="guess"]'); await sleep(60); await tap('[data-a="sel"][data-v="' + B + '"]'); await sleep(60); await tapCell(7, 6); await sleep(500);
ok("a guess is set on H7", /H7/.test(await text()) && /1\/7/.test(await text())); await shot("6-guess");
await H({ do: "shade", on: true }); await page.reload({ waitUntil: "networkidle0" }); await tap('[data-a="mode"][data-v="guess"]'); await tap('[data-a="sel"][data-v="' + B + '"]'); await sleep(100);
ok("the helper shades where the player can still be", (await page.$$eval(".bo-shade", (e) => e.length)) === 4); await shot("7-helper");
await tap('[data-a="how"]'); await sleep(60); ok("the rules open and close", /How Blackout works/.test(await text())); await shot("8-rules"); await tap('.bo-over [data-a="how"]');
// the count
await H({ do: "count" }); await page.reload({ waitUntil: "networkidle0" });
ok("the count shows everyone", /Place \d of 8/.test(await text()) && (await page.$$eval(".bo-fig.them", (e) => e.length)) === 7); await shot("9-end");
ok("no page errors: " + errs.slice(0, 3).join(" | "), errs.length === 0);
// the GM console
const hp = await browser.newPage(); await hp.setViewport({ width: 1200, height: 1500 });
const [hn, hval] = S.host.split("="); await hp.setCookie({ name: hn, value: hval, url: BASE });
await hp.goto(BASE + "/host", { waitUntil: "networkidle0" }); await sleep(800);
const el = await hp.$("#g5-panel"); if (el) await el.screenshot({ path: "/tmp/bos/console-done.png" });
await H({ do: "reset" }); await H({ do: "setup" }); await hp.reload({ waitUntil: "networkidle0" }); await sleep(800);
const el2 = await hp.$("#g5-panel"); if (el2) await el2.screenshot({ path: "/tmp/bos/console-setup.png" });
await H({ do: "reset" });
await browser.close();
console.log(failed ? failed + " FAILED" : "ALL PASS"); process.exit(failed ? 1 : 0);
