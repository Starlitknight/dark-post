// Game 4 after the count, from the estate: a player who played is taken to the count once (before the estate tells
// them how it ended), sees it, comes back, and is not sent again. A player who went out then leaves last words.
// Plays a new game to its count first (on the local test server), through the API.
//   node tests/doors_end_estate.mjs
import fs from "fs";
import { execFileSync } from "child_process";
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8")), host = { Cookie: S.host };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const post = (body) => fetch(BASE + "/api/host/doors", { method: "POST", headers: { "Content-Type": "application/json", ...host }, body: JSON.stringify(body) });
await post({ do: "reset" }); await post({ do: "start" });
execFileSync("node", [new URL("./doors_fill.mjs", import.meta.url).pathname], { env: { ...process.env, COUNT: "1" }, stdio: "ignore" });
const hv = await (await fetch(BASE + "/api/host/doors", { headers: host })).json();
ok("the game has been counted", hv.status === "done");
const rank = hv.end.rank, winner = rank[0].n, out = rank[rank.length - 1].n, watcher = S.numOf.find((n) => !hv.roster.includes(n));
const tok = (n) => S.tokens[S.numOf.indexOf(n)];
// nobody has seen the count yet
for (const n of [winner, out, watcher]) { const had = await (await fetch(BASE + "/api/hall", { headers: { "X-Seat": tok(n) } })).json(); if ((had.heard || []).includes("doors4end")) console.log("note: P" + n + " had already seen the count"); }
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const errs = [];
const click = (p, sel) => p.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 10, clientY: 10 })); return true; }, sel);
for (const [n, who] of [[winner, "the winner"], [out, "the player who went out"]]) {
  const p = await (await b.createBrowserContext()).newPage();
  p.on("pageerror", (e) => errs.push("P" + n + ": " + e.message));
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await p.setCookie({ name: "dp_seat", value: tok(n), url: BASE });
  await p.goto(BASE + "/", { waitUntil: "networkidle0" });
  await p.waitForFunction(() => /\/doors/.test(location.pathname), { timeout: 20000 }).catch(() => {});
  ok(who + " (P" + n + ") opens the estate and is taken to the count", /\/doors/.test(p.url()));
  await p.waitForSelector("#sd-continue", { timeout: 15000 }).catch(() => {});
  ok("the page offers the result", /See the result/i.test(await p.$eval("#sd-continue", (e) => e.textContent).catch(() => "")));
  await click(p, "#sd-continue"); await sleep(1200);
  for (let k = 0; k < 8 && await p.$("[data-next]"); k++) { await click(p, "[data-next]"); await sleep(500); }
  const verdict = await p.$eval(".sd-rv-foot .sd-rv-note", (e) => e.textContent).catch(() => "");
  ok("and tells them how it ended: " + verdict, n === winner ? /You win, and you keep \+5 coins/.test(verdict) : /out of the game/.test(verdict));
  await Promise.all([p.waitForNavigation({ waitUntil: "networkidle0", timeout: 20000 }).catch(() => {}), click(p, "[data-home]")]);
  await sleep(5000);
  ok("back in the estate, they are not sent to the count again", !/\/doors/.test(p.url()));
  const hall = await (await fetch(BASE + "/api/hall", { headers: { "X-Seat": tok(n) } })).json();
  ok("the game knows they have seen the count", (hall.heard || []).includes("doors4end"));
  if (n === out) ok("the player who went out is asked for last words", /last words/i.test(await p.evaluate(() => document.body.innerText)));
  else {
    // (a bell row is shown until it has been seen once, so the menu is the place that always says it)
    await p.click("#menu-btn").catch(() => {}); await sleep(900);
    const menu = await p.$eval(".menu-night", (e) => e.innerText.replace(/\n+/g, " | ") + " -> " + e.getAttribute("data-act")).catch(() => "");
    ok("the winner's menu leads back to the result: " + menu, /Finished/i.test(menu) && /Ten Doors/i.test(menu) && /doorsGo/.test(menu));
  }
  await p.screenshot({ path: "/tmp/dd/estate/end-P" + n + ".png" });
  // a second phone: the game remembers, so it is not sent either
  const p2 = await (await b.createBrowserContext()).newPage();
  await p2.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await p2.setCookie({ name: "dp_seat", value: tok(n), url: BASE });
  await p2.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(4500);
  ok("on another phone they are not sent again either", !/\/doors/.test(p2.url()));
  await p2.close(); await p.close();
}
// a player who did not play is never sent anywhere
const w = await (await b.createBrowserContext()).newPage();
await w.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await w.setCookie({ name: "dp_seat", value: tok(watcher), url: BASE });
await w.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(4500);
ok("a player who did not play (P" + watcher + ") stays in the estate", !/\/doors/.test(w.url()));
ok("no errors: " + errs.join(" | "), errs.length === 0);
await b.close();
console.log(failed ? failed + " FAILED" : "ALL PASS");
process.exit(failed ? 1 : 0);
