// The ending names the GM's teams; a player who watched it with the first teams is shown the final ones once.
// Run after heist_setup.mjs on a fresh local server.
import fs from "fs";
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8"));
const tok = (n) => S.tokens[S.numOf.indexOf(n)];
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); return Object.assign(await r.json().catch(() => ({})), { status: r.status }); };
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
async function open(n, heardBefore) {
  if (heardBefore) await call("POST", "/api/heard", { keys: ["race2end"] }, { "X-Seat": tok(n) });
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message));
  await p.setCookie({ name: "dp_seat", value: tok(n), url: BASE });
  if (heardBefore) await p.evaluateOnNewDocument((t) => { try { localStorage.setItem("dp_heard_race2end_" + t, "1"); } catch (e) {} }, tok(n));
  await p.goto(BASE + "/?notype=1", { waitUntil: "networkidle0" });
  for (let k = 0; k < 40; k++) { if (await p.$("#mega #mega-body > *")) break; await sleep(200); }
  return p;
}
const text = (p) => p.evaluate(() => { const m = document.getElementById("mega"); return m ? m.innerText.replace(/\s+/g, " ") : ""; });

// Player 5 watched the ending with the first teams
let p = await open(5, true); await sleep(1500);
let t = await text(p); console.log("P5:", t);
ok("Player 5 is shown only the final teams", /the final teams/i.test(t) && /Your team is Team A/i.test(t) && !/race is over/i.test(t));
ok("with the GM's line", /The GM has set the final teams/.test(t) && /group chat in Messages/.test(t));
ok("and Team A is 3, 5, 6", await p.evaluate(() => { const m = document.querySelector(".lb-team.mine"); return m && [...m.querySelectorAll("small")].map((s) => s.textContent).join() === "P3,You,P6"; }));
await p.screenshot({ path: "/tmp/hs/tf-1-p5.png" });
await p.evaluate(() => document.getElementById("mega-done").click()); await sleep(800);
await p.goto(BASE + "/?notype=1", { waitUntil: "networkidle0" }); await sleep(3000);
ok("once only", !(await p.$("#mega")));
ok("no page errors", !p.errs.length);

// Player 6 has not watched it yet: the whole ending, ending on the GM's teams
p = await open(6, false); await sleep(1500);
ok("Player 6 gets the whole ending", /race is over/i.test(await text(p)));
await p.evaluate(() => document.getElementById("mega-skip").click()); await sleep(1500);
t = await text(p); console.log("P6:", t);
ok("its last card is the GM's teams", /Your team is Team A/i.test(t) && /Picked by the GM/.test(t) && !/Dealt from/.test(t));
await p.evaluate(() => document.getElementById("mega-done").click()); await sleep(800);
await p.goto(BASE + "/?notype=1", { waitUntil: "networkidle0" }); await sleep(3000);
ok("and not again after", !(await p.$("#mega")));

// Player 11 is out: no team, nothing more to show
p = await open(11, true); await sleep(2500);
ok("a player who is out is not shown the teams again", !(await p.$("#mega")));
await b.close();
console.log(failed ? failed + " FAILED" : "all passed");
process.exit(failed ? 1 : 0);
