// The Heist ledger beside the messages: once the game is over, every thief round by round, liars marked, all teams.
// Run after tests/heist_film.mjs (which plays The Heist to the end).
import fs from "fs";
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8")), tok = (n) => S.tokens[S.numOf.indexOf(n)];
const host = { Cookie: S.host };
const hv = await (await fetch(BASE + "/api/host/heist", { headers: host })).json();
ok("The Heist is over", hv.status === "done");
// only the GM names liars (from the team chats): one liar, one who told the truth
const kept = hv.players.filter((p) => p.rounds.reduce((a, r) => a + (r.kept || 0), 0) > 0).map((p) => p.n);
const liar = kept[0], truth = kept[1];
const mk = (n, mark) => fetch(BASE + "/api/host/heist", { method: "POST", headers: { "Content-Type": "application/json", ...host }, body: JSON.stringify({ do: "mark", n, mark }) });
for (const p of hv.players) await mk(p.n, null);
ok("a bad mark is refused", (await mk(liar, "maybe")).status === 400);
ok("the GM marks a liar and a truth-teller", (await mk(liar, "liar")).status === 200 && (await mk(truth, "truth")).status === 200);
const liarsWant = 1;
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errs = [];
for (const n of [hv.end.bribers.find((k) => k !== hv.end.loser), hv.teams[hv.end.order[0]][1]]) { // a caught player who got out, and one who got away
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  p.on("pageerror", (e) => errs.push(n + ": " + e.message)); p.on("dialog", (d) => d.dismiss());
  await p.setCookie({ name: "dp_seat", value: tok(n), url: BASE });
  await fetch(BASE + "/api/heard", { method: "POST", headers: { "Content-Type": "application/json", "X-Seat": tok(n) }, body: JSON.stringify({ keys: ["heist3count", "heist3end"] }) }); // the film was seen
  await p.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(4000);
  ok("P" + n + ": the ledger pops up by itself, once", !!(await p.$("#hl .hl-new")));
  await p.click("#hl .hl-x"); await sleep(300);
  await p.reload({ waitUntil: "networkidle0" }); await sleep(4000);
  ok("it does not pop up again", !(await p.$("#hl")));
  ok("the Heist chip is gone now that it is over", await p.$eval("#heist-chip", (e) => e.hidden).catch(() => true));
  const btn = await p.$("#ledger-btn:not([hidden])");
  ok("P" + n + ": the ledger sits beside the messages", !!btn);
  if (!btn) continue;
  await btn.click(); await sleep(1200);
  ok("it opens with all four teams and every thief", (await p.$$("#hl .hl-team")).length === 4 && (await p.$$("#hl .hl-p")).length === hv.teams.flat().length);
  ok("every thief has three rounds", (await p.$$("#hl .hl-r")).length === hv.teams.flat().length * 3);
  ok("only the GM's marks show: one liar, one truth-teller", (await p.$$("#hl .hl-p.liar")).length === liarsWant && (await p.$$("#hl .hl-p.honest")).length === 1 && (await p.$$("#hl .hl-sum .hl-chip")).length === 2);
  ok("bribes and payouts are shown", /paid a bribe of/i.test(await p.$eval("#hl", (e) => e.innerText)) && /took home/i.test(await p.$eval("#hl", (e) => e.innerText)));
  await p.screenshot({ path: "/tmp/hs/film/ledger-" + n + ".png" });
  await p.click('#hl [data-f="liars"]'); await sleep(300);
  ok("Liars only hides the honest", (await p.$$eval("#hl .hl-p", (els) => els.filter((e) => !e.hidden && e.offsetParent).every((e) => e.classList.contains("liar")))));
  await p.click('#hl [data-f="t' + hv.end.order[3] + '"]'); await sleep(300);
  ok("a team button shows just that team", (await p.$$eval("#hl .hl-team", (els) => els.filter((e) => !e.hidden).length)) === 1);
  await p.evaluate(() => document.querySelector("#hl").scrollTo(0, 99999)); await sleep(200);
  await p.click("#hl .hl-x"); await sleep(300);
  ok("it closes", !(await p.$("#hl")));
  await p.close();
}
ok("no page errors " + JSON.stringify(errs.slice(0, 3)), errs.length === 0);
await b.close(); process.exit(failed ? 1 : 0);
