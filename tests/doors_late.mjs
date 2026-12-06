// Game 4, Ten Doors: the GM counts while a player's page is still open in the middle of the climb. Their next tap must
// not play anything: the page shows the result, with that player below everyone who finished.
//   node tests/doors_late.mjs
import fs from "fs";
import { execFileSync } from "child_process";
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8")), host = { Cookie: S.host };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const post = async (body) => (await fetch(BASE + "/api/host/doors", { method: "POST", headers: { "Content-Type": "application/json", ...host }, body: JSON.stringify(body) })).json();
await post({ do: "reset" });
const hv = (await post({ do: "start" })).view, N = hv.roster[2], token = S.tokens[S.numOf.indexOf(N)];
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const p = await b.newPage(); const errs = [];
p.on("pageerror", (e) => errs.push(e.message));
await p.setViewport({ width: 390, height: 740, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await p.setCookie({ name: "dp_seat", value: token, url: BASE });
await p.goto(BASE + "/doors.html", { waitUntil: "networkidle0" }); await sleep(700);
const click = (sel) => p.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 10, clientY: 10 })); return true; }, sel);
const has = (sel) => p.evaluate((s) => !!document.querySelector(s), sel);
for (let k = 0; k < 80 && !(await has("#sd-open")); k++) {
  if (await has("#sd-film:not(.out)")) await click((await has("#sd-film-go:not([hidden])")) ? "#sd-film-go" : "[data-film-skip]");
  else if (await has("#sd-enter")) await click("#sd-enter");
  else if (await has(".sd-more.on")) await click("#sd-talk");
  else if (await has("#sd-hud:not([hidden])")) await click('.sd-door[data-door="1"] .sd-hit');
  await sleep(400);
}
ok("the player stands at a door of the first row, ready to open it", await has("#sd-open"));
// everyone else finishes, and the GM counts without waiting
execFileSync("node", [new URL("./doors_fill.mjs", import.meta.url).pathname, String(N)], { stdio: "ignore" });
const c = await post({ do: "count", force: true });
ok("the GM counts while that player is still at the first doors", c.ok && c.view.status === "done" && c.view.end.rank[9].n === N && c.view.end.rank[9].unfinished);
await click("#sd-open");
await p.waitForSelector("#sd-reveal", { timeout: 15000 }).catch(() => {});
ok("their next tap opens no door: the page shows the result", await has("#sd-reveal") && !(await has(".sd-curtain.on")));
for (let k = 0; k < 8 && await has("[data-next]"); k++) { await click("[data-next]"); await sleep(400); }
const verdict = await p.$eval(".sd-rv-foot .sd-rv-note", (e) => e.textContent).catch(() => "");
ok("and says where that leaves them: " + verdict, /did not finish before the count/i.test(verdict) && /out of the game/.test(verdict));
const v = await (await fetch(BASE + "/api/doors", { headers: { "X-Seat": token } })).json();
ok("nothing was played after the count", v.status === "done" && v.me.path.length === 0 && v.me.purse === 10);
ok("no errors: " + errs.join(" | "), errs.length === 0);
await b.close();
console.log(failed ? failed + " FAILED" : "ALL PASS");
process.exit(failed ? 1 : 0);
