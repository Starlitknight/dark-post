import fs from "fs"; import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8")), host = { Cookie: S.host }, tok = (n) => S.tokens[S.numOf.indexOf(n)];
const call = async (m, path, body, headers = {}) => { const r = await fetch(BASE + path, { method: m, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); return r.json().catch(() => ({})); };
await call("POST", "/api/host/heist", { do: "reset" }, host); await call("POST", "/api/host/heist", { do: "start" }, host);
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.setCookie({ name: "dp_seat", value: tok(5), url: BASE });
// the arena attendant, with round 1 open and not played
await p.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(2500);
if ((await p.$eval("#top-room", (el) => el.textContent)) !== "The arena") {
  if ((await p.$eval("#top-room", (el) => el.textContent)) !== "The hall") { await p.$eval('#world [data-exit="hall"]', (el) => { const r = el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); }); for (let i = 0; i < 120 && (await p.$eval("#top-room", (el) => el.textContent)) !== "The hall"; i++) await sleep(250); }
  await p.$eval('#world [data-exit="arena"]', (el) => { const r = el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); });
  for (let i = 0; i < 160 && (await p.$eval("#top-room", (el) => el.textContent)) !== "The arena"; i++) await sleep(250);
}
await p.evaluate(() => { const b = document.createElement("button"); b.setAttribute("data-act", "npc"); document.getElementById("app").appendChild(b); b.click(); b.remove(); }); await sleep(1500);
const talk = await p.$eval("#npc-talk", (el) => el.innerText);
ok("attendant offers Play round 1 and Practice vs bots", /Play round 1/i.test(talk) && /Practice vs bots/i.test(talk));
await p.screenshot({ path: "/tmp/hs/po-1-arena.png" });
// the real game's vault screen
await p.goto(BASE + "/heist", { waitUntil: "networkidle0" }); await sleep(1500);
ok("vault screen offers practice", !!(await p.$("a.vg-prlink")));
await p.screenshot({ path: "/tmp/hs/po-2-pick.png" });
await Promise.all([p.waitForNavigation(), p.click("a.vg-prlink")]); await sleep(1200);
ok("the link opens practice", /heist-practice/.test(p.url()) && (await p.evaluate(() => !!document.querySelector(".vg-prtag") && /Practice/i.test(document.querySelector(".vg-prtag").textContent))));
await p.screenshot({ path: "/tmp/hs/po-3-practice.png" });
const leave = (await p.$("#vg-leave")) || (await p.$("#vg-back"));
await Promise.all([p.waitForNavigation({ timeout: 8000 }).catch(() => null), leave.click()]); await sleep(800);
ok("leaving practice goes back to the real game (" + p.url() + ")", /\/heist(\.html)?$/.test(p.url()));
const srv = await call("GET", "/api/heist", null, { "X-Seat": tok(5) });
ok("practising touched nothing in the real game", !srv.me.opened && !srv.me.rounds.length);
ok("no page errors " + JSON.stringify(errs), errs.length === 0);
await b.close(); process.exit(failed ? 1 : 0);
