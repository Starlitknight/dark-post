// Game 4, Ten Doors: the page's copy of the rules (public/doors/rules.js) must say what the server's rules say, and
// must hold nothing a player is not meant to know. So must every other file a browser can fetch for the game.
//   node tests/doors_rules.mjs
import fs from "fs";
import path from "path";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
await import(path.join(root, "src/doors.js"));
const S = globalThis.DP_DOORS; delete globalThis.DP_DOORS;
await import(path.join(root, "public/doors/rules.js"));
const P = globalThis.DP_DOORS;
ok("two different copies were loaded", S && P && S !== P && typeof S.settle === "function" && typeof P.settle === "undefined");

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
for (const k of ["START", "FLOORS", "SLOTS", "KEY", "RIVAL", "PRIZES", "FAMILIES", "KINDS", "INSURE", "BET", "PAPERS", "PAPER_IDS", "RIDES", "HIGH", "ACE", "REST", "GUARD", "SCALE", "SATCHEL", "HALL", "WAGERS"]) ok("the same " + k, same(S[k], P[k]));
ok("the same Five Boxes amounts", same(S.BOXES.values, P.BOXES.values) && S.BOXES.shown === P.BOXES.shown);
ok("the same Last Stick stakes", ["take", "win", "lose"].every((k) => S.STICKS[k] === P.STICKS[k]));
ok("the same price for a secret", S.WHISPER.cost === P.WHISPER.cost);
ok("the same messages for Crowd Guess", same(S.NOTES.count.map((x) => x.text), P.NOTES.count.map((x) => x.text)));
const map = S.makeMap("a test map");
let reach = true;
for (let f = -1; f < 10; f++) for (let d = 0; d < (f < 0 ? 1 : map.floors[f].length); d++) reach = reach && same(S.reach(map, f, d), P.reach(map, f, d));
ok("the same doors in reach from every door", reach);
const pl = (purse, papers) => ({ purse, papers });
ok("the same answer on what can be bought", S.PAPER_IDS.every((id) => [pl(0, []), pl(5, []), pl(5, [id]), pl(9, ["double", "die", "key"])].every((p) => S.canBuy(p, id) === P.canBuy(p, id))));
ok("the same cost with a Double on", [1, 3, 4, 5].every((c) => [null, { x2: true }, { x2: false, half: true }].every((m) => S.need(c, m) === P.need(c, m))));
ok("the same odds for the guard", [1, 4, 10, 13].every((t) => S.mystery.wakes(t) === P.mystery.wakes(t)));
ok("the same tile sums and coin piles", [0, 1, 3, 5].every((k) => S.hall.sum(k) === P.hall.sum(k)) && [0, 1, 2, 3].every((w) => S.croupier.pile(3, w) === P.croupier.pile(3, w)));
ok("the same hash and dice for the drawing", S.hash("page:abc") === P.hash("page:abc") && S.rng(7)() === P.rng(7)());

// ----- nothing hidden in anything a browser can fetch -----
// the server's secrets, by the words that would give them away
const SECRET = [
  ["the Whisperer's secrets", Object.values(S.TIPS).map((t) => t.slice(t.indexOf(": ") + 2, t.indexOf(": ") + 30))],
  ["how the Banker lies", ["truth: 0", "reach: 2", "boxes.lies", "boxes.claim", "never names more", "names less", "next smaller", "next bigger"]],
  ["how the Butler plays", ["sees:", "sticks.butler", "sticks.best", "counts: ["]],
  ["the lock puzzle maker", ["D.riddle", "D.puzzle", "worlds(", "stmts"]],
  ["the House and the bots", ["housePath", "D.climb", "SKILL", "NIM", "LIKE", "playAce", "playBoxes"]],
  ["the count", ["D.settle", "D.arm", "D.bend", "settleNow"]],
  ["the dice of the rooms", ["Math.random() <", "ace.deal", "high.deal", "boxes.deal", "hall.lay", "croupier.toss", "D.sticksAt", "D.shelf", "mysteryAt", "FLIP_ODDS", "getRandomValues"]],
];
const files = [];
(function walk(dir) { for (const f of fs.readdirSync(dir)) { const p = path.join(dir, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.(js|html|css|json|txt)$/.test(f)) files.push(p); } })(path.join(root, "public/doors"));
files.push(path.join(root, "public/doors.html"));
ok("the page's files are there", files.length >= 5);
for (const [what, words] of SECRET) {
  const hits = [];
  for (const f of files) { const src = fs.readFileSync(f, "utf8"); for (const w of words) if (src.includes(w)) hits.push(path.basename(f) + ": " + w); }
  ok("not in any public file: " + what + (hits.length ? " (" + hits.slice(0, 4).join("; ") + ")" : ""), hits.length === 0);
}
ok("the server's rules are not in public/", !fs.existsSync(path.join(root, "public/doors/doors.js")) && !fs.existsSync(path.join(root, "public/doors.js")));
ok("no script in the page itself (the site allows none)", !/<script(?![^>]*\bsrc=)[^>]*>/.test(fs.readFileSync(path.join(root, "public/doors.html"), "utf8")) && !/\son[a-z]+=/.test(fs.readFileSync(path.join(root, "public/doors.html"), "utf8")));
console.log(failed ? failed + " FAILED" : "ALL PASS");
process.exit(failed ? 1 : 0);
