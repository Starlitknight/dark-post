// Game 4, Ten Doors: a bad connection and a second open page must never play a move twice or lose one.
//   1. the game open in two pages: a move from the page that is behind plays nothing, and that page catches up
//   2. the server takes a move but its answer is lost on the way: the page asks again, and the move is played once
//   3. no connection at all: the page says so, keeps trying, and goes on when the connection is back
// Starts a new game on the local test server (tests/doors_new.mjs is not needed first).
import fs from "fs";
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8")), host = { Cookie: S.host };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); j.http = r.status; return j; };
await call("POST", "/api/host/doors", { do: "reset" }, host);
const hv = (await call("POST", "/api/host/doors", { do: "start" }, host)).view;
const N = hv.roster[3], token = S.tokens[S.numOf.indexOf(N)], seat = { "X-Seat": token };
const view = () => call("GET", "/api/doors", null, seat);
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const errs = [];
const open = async (name) => {
  const ctx = await browser.createBrowserContext(), p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(name + ": " + e.message));
  await p.setViewport({ width: 390, height: 740, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await p.setCookie({ name: "dp_seat", value: token, url: BASE });
  await p.goto(BASE + "/doors.html", { waitUntil: "networkidle0" });
  await sleep(700);
  return p;
};
const click = (p, sel) => p.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 10, clientY: 10 })); return true; }, sel);
const has = (p, sel) => p.evaluate((s) => !!document.querySelector(s), sel);
// tap through whatever is on screen until `sel` is there (words that wait for a tap, the film, the title)
const until = async (p, sel, ms = 30000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await has(p, sel)) return true;
    if (await has(p, "#sd-film:not(.out)")) await click(p, (await has(p, "#sd-film-go:not([hidden])")) ? "#sd-film-go" : "[data-film-skip]");
    else if (await has(p, "#sd-enter")) await click(p, "#sd-enter");
    else if (await has(p, "#sd-continue")) await click(p, "#sd-continue");
    else if (await has(p, ".sd-more.on")) await click(p, "#sd-talk");
    await sleep(250);
  }
  return false;
};
// ----- two pages, one seat -----
const A = await open("A");
ok("page A reaches the first doors", await until(A, "#sd-hud:not([hidden])"));
await sleep(2500);
// the Coin Flip door of the first row
const flipDoor = hv.floors[0].indexOf("croupier");
await sleep(1500);
for (let k = 0; k < 60 && !(await has(A, "#sd-open")); k++) { if (await has(A, ".sd-more.on")) await click(A, "#sd-talk"); else await click(A, '.sd-door[data-door="' + flipDoor + '"] .sd-hit'); await sleep(400); }
ok("page A stands at the Coin Flip door", await has(A, "#sd-open"));
await click(A, "#sd-open");
ok("page A is asked for a bet", await until(A, ".sd-step"));
const B = await open("B");
ok("page B (the same seat, opened again) goes on in the same room", await until(B, ".sd-step"));
const q0 = (await view()).me.q;
await click(A, "#sd-go");
ok("page A bets, and is asked heads or tails", await until(A, "[data-call]"));
let v = await view();
ok("the bet was taken once", v.me.q === q0 + 1 && v.room.st.s === "call");
const stake = v.room.st.stake;
await click(B, "#sd-plus"); await click(B, "#sd-plus"); await click(B, "#sd-go"); // page B is behind, and tries to bet more
ok("page B's bet plays nothing, and page B catches up to heads or tails", await until(B, "[data-call]"));
v = await view();
ok("the bet is still page A's", v.me.q === q0 + 1 && v.room.st.stake === stake);
ok("page B shows no error for it", !(await has(B, "#sd-toast:not([hidden])")));

// ----- the server takes the move, but the answer is lost on the way -----
await A.setRequestInterception(true);
let dropped = 0;
A.on("request", async (req) => {
  if (req.method() === "POST" && /\/api\/doors\/act$/.test(req.url()) && !dropped) {
    dropped++;
    await fetch(req.url(), { method: "POST", headers: { "Content-Type": "application/json", ...seat }, body: req.postData() }); // the server takes it
    return req.abort("connectionreset"); // and the page never hears
  }
  req.continue().catch(() => {});
});
await click(A, '[data-call="heads"]');
await sleep(600);
ok("the page says the connection is gone, and keeps trying", dropped === 1 && await has(A, "#sd-net:not([hidden])"));
ok("then it hears how things stand, and the coin is flipped on screen", await until(A, ".sd-coinwrap", 15000));
v = await view();
ok("the flip was played exactly once", v.me.q === q0 + 2 && (v.room.done || v.room.st.wins === 1));
ok("the notice is gone again", !(await has(A, "#sd-net:not([hidden])")));
const won = !v.room.done;
// page B is behind again: its flip plays nothing, and it is shown what page A's flip did
await click(B, '[data-call="tails"]');
ok("page B catches up to the flip page A made", await until(B, won ? ".sd-cards" : "#sd-one", 20000));
ok("and the count has not moved", (await view()).me.q === q0 + 2);
await B.close();

// ----- no connection at all -----
if (won) { ok("page A is asked: stop, or flip again", await until(A, ".sd-cards")); await click(A, '.sd-card[data-card="take"]'); await sleep(300); await click(A, "#sd-go"); }
ok("page A is done with the room", await until(A, "#sd-one", 20000));
await click(A, "#sd-one");
await sleep(4000);
for (let k = 0; k < 60 && !(await has(A, "#sd-open")); k++) { if (await has(A, ".sd-more.on")) await click(A, "#sd-talk"); else await click(A, '.sd-door[data-door="0"] .sd-hit'); await sleep(400); }
const q1 = (await view()).me.q;
await A.setOfflineMode(true);
await click(A, "#sd-open");
await sleep(2500);
ok("offline: the page says so and the door stays shut", await has(A, "#sd-net:not([hidden])") && (await view()).me.q === q1);
await A.setOfflineMode(false);
ok("online again: the door opens", await until(A, ".sd-curtain.on", 20000) || (await view()).me.stage === "room");
await sleep(1500);
v = await view();
ok("the door was opened exactly once", v.me.q === q1 + 1 && v.me.path.length === 2);
ok("no errors on either page: " + errs.join(" | "), errs.length === 0);
await browser.close();
console.log(failed ? failed + " FAILED" : "ALL PASS");
process.exit(failed ? 1 : 0);
