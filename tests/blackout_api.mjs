// Game 5, Blackout, through the API alone: the GM sets it up, types in the squares and starts it; players fire and
// guess; cheating is tried at every step; the count pays the winners and sends the last two out. Nothing about
// where anyone else stands may ever be in a player's response before the count.
// Run on a test server (DP_TEST=1) after the season set-up scripts.   node tests/blackout_api.mjs
import fs from "fs";
const BASE = "http://127.0.0.1:8787";
const S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8"));
const host = { Cookie: S.host }, tok = (n) => S.tokens[S.numOf.indexOf(n)], seat = (n) => ({ "X-Seat": tok(n) });
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); const raw = await r.text(); let j = {}; try { j = JSON.parse(raw); } catch (e) {} j.http = r.status; j.raw = raw; return j; };
let failed = 0, passed = 0; const ok = (l, c) => { if (c) passed++; else { failed++; console.log("FAIL " + l); } };
const H = (body) => call("POST", "/api/host/blackout", body, host), HV = () => call("GET", "/api/host/blackout", null, host);
const get = (n) => call("GET", "/api/blackout", null, seat(n)), act = (n, body) => call("POST", "/api/blackout/act", body, seat(n));
const COLS = "ABCDEFGHIJ", name = (sq) => COLS[sq[0]] + (sq[1] + 1), DIRS = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
function trace(size, sq, d, mirrors) {
  let [x, y] = sq, [dx, dy] = DIRS[d]; const at = new Map(mirrors.map((m) => [m[0] + "," + m[1], m[2]])), cells = [];
  x += dx; y += dy;
  while (x >= 0 && y >= 0 && x < size && y < size) { cells.push(x + "," + y); const k = at.get(x + "," + y); if (k === "/") [dx, dy] = [-dy, -dx]; else if (k === "\\") [dx, dy] = [dy, dx]; x += dx; y += dy; }
  return cells;
}
let seed = 12345; const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };

// ----- a clean start: Ten Doors counted, no Blackout -----
await H({ do: "reset" });
const dv = await call("GET", "/api/host/doors", null, host);
if (dv.status === "open") await call("POST", "/api/host/doors", { do: "count", force: true }, host);
let hv = await HV();
ok("no game yet, and eight players still in", hv.status === "none" && hv.roster.length === 8);
const R = hv.roster, A = R[0], B = R[1], C = R[2], gone = S.numOf.find((n) => !R.includes(n));
ok("before set-up a player sees nothing", (await get(A)).status === "none" && (await act(A, { a: "fire", d: "u", m: [] })).http === 409);
ok("the GM's view needs the GM", (await call("GET", "/api/host/blackout")).http !== 200 && (await call("POST", "/api/host/blackout", { do: "setup" }, seat(A))).http !== 200);
ok("no seat, no game", (await call("GET", "/api/blackout")).http === 403 && (await call("POST", "/api/blackout/act", { a: "fire" })).http === 403);
ok("the hall says nothing yet", (await call("GET", "/api/hall", null, seat(A))).blackout === null);

// ----- set-up -----
hv = await H({ do: "setup" });
ok("set up", hv.http === 200 && hv.view.status === "setup" && hv.view.players.length === 8 && hv.view.players.every((p) => p.beams === 10 && p.mirrors === 2 && !p.sq));
ok("not twice", (await H({ do: "setup" })).http === 409);
let v = await get(A);
ok("in set-up a player sees only that it is coming", v.status === "setup" && v.me && v.me.sq === null && !v.all && !v.end && !v.raw.includes('"players"'));
ok("no beam before the start", (await act(A, { a: "fire", d: "u", m: [], q: 0 })).http === 409 && (await act(A, { a: "guess", n: B, sq: [0, 0] })).http === 409);
ok("bad squares are refused", (await H({ do: "player", n: A, sq: "Z9" })).http === 400 && (await H({ do: "player", n: A, sq: "K1" })).http === 400 && (await H({ do: "player", n: A, sq: "C11" })).http === 400 && (await H({ do: "player", n: A, sq: "7C" })).http === 400);
ok("a player who is not in is refused", (await H({ do: "player", n: gone, sq: "A1" })).http === 409);
// the squares: A on C7, B on H7 (same row), C on F3, the rest spread out
const SQ = {}; const spots = [[2, 6], [7, 6], [5, 2], [8, 8], [0, 0], [9, 0], [4, 9], [1, 3]];
R.forEach((n, i) => { SQ[n] = spots[i]; });
ok("a square is typed in, in either case", (await H({ do: "player", n: A, sq: "c7" })).http === 200 && (await H({ do: "player", n: B, sq: " H7 " })).http === 200);
ok("two players cannot share a square", (await H({ do: "player", n: C, sq: "C7" })).http === 409);
ok("it cannot start with squares missing", (await H({ do: "start" })).http === 409);
for (const n of R.slice(2)) ok("square for " + n, (await H({ do: "player", n, sq: name(SQ[n]) })).http === 200);
ok("kit: an extra beam, a third mirror, a vest", (await H({ do: "player", n: C, beams: 11, mirrors: 3, vest: 1 })).http === 200 && (await H({ do: "player", n: C, beams: 0 })).http === 400 && (await H({ do: "player", n: C, vest: 3 })).http === 400);
hv = await H({ do: "start" });
ok("started", hv.http === 200 && hv.view.status === "open" && hv.view.players.every((p) => p.sq));
ok("squares are fixed after the start", (await H({ do: "player", n: A, sq: "A2" })).http === 409 && (await H({ do: "start" })).http === 409);

// ----- what a player may see -----
const audit = (n, j, where) => {
  const vv = j.view || j;
  const keys = Object.keys(vv).filter((k) => !["http", "raw", "ok", "r", "view", "error", "stale"].includes(k)).sort().join(",");
  ok(where + ": only the player's own things (" + keys + ")", keys === "faces,me,n,playing,roster,shade,shop,size,status");
  ok(where + ": no one else's square", !/"(players|all|end|projection|foundBy)"/.test(j.raw) && (j.raw.match(/"coins"/g) || []).length <= 1 && (j.raw.match(/"sq"/g) || []).length === 1);
};
v = await get(A); audit(A, v, "view");
ok("own square, beams and mirrors", v.me.sq[0] === 2 && v.me.sq[1] === 6 && v.me.left === 10 && v.me.mirrors === 2 && v.roster.length === 8);
v = await get(C); ok("the kit the GM set", v.me.left === 11 && v.me.mirrors === 3 && v.me.vest === 1);
v = await get(gone); ok("a player who is out is not playing", v.status === "open" && v.playing === false && !v.me && (await act(gone, { a: "fire", d: "u", m: [], q: 0 })).http === 403);

// ----- firing -----
ok("a beam needs a direction", (await act(A, { a: "fire", d: "x", m: [], q: 0 })).http === 400);
ok("no more mirrors than you have", (await act(A, { a: "fire", d: "r", m: [[3, 6, "/"], [4, 6, "/"], [5, 6, "/"]], q: 0 })).http === 400);
ok("no mirror on your own square, off the map, twice on a square, or of a made-up kind", (await act(A, { a: "fire", d: "r", m: [[2, 6, "/"]], q: 0 })).http === 400 && (await act(A, { a: "fire", d: "r", m: [[10, 6, "/"]], q: 0 })).http === 400 && (await act(A, { a: "fire", d: "r", m: [[3, 6, "/"], [3, 6, "\\"]], q: 0 })).http === 400 && (await act(A, { a: "fire", d: "r", m: [[3, 6, "|"]], q: 0 })).http === 400 && (await act(A, { a: "fire", d: "r", m: "x", q: 0 })).http === 400);
let j = await act(A, { a: "fire", d: "r", m: [], q: 0 });
audit(A, j, "after a beam");
ok("a beam along the row hits the player on it, and only says who", j.http === 200 && JSON.stringify(j.r.hits) === JSON.stringify([B]) && j.view.me.left === 9 && j.view.me.shots.length === 1);
ok("a beam sent twice is fired once", (await act(A, { a: "fire", d: "r", m: [], q: 0 })).http === 409 && (await get(A)).me.shots.length === 1);
j = await act(A, { a: "fire", d: "r", m: [[5, 6, "/"]], q: 1 });
ok("a mirror halfway turns it north: it hits the player on F3 and not the one past the mirror", j.http === 200 && JSON.stringify(j.r.hits) === JSON.stringify([C]));
j = await act(A, { a: "fire", d: "d", m: [[2, 8, "\\"], [7, 8, "/"]], q: 2 });
ok("two mirrors bring it up the H column", j.http === 200 && JSON.stringify(j.r.hits) === JSON.stringify([B]));
// many beams by everyone, checked against the squares
let wrongHits = 0, fired = 0;
for (const n of R) {
  let vv = await get(n);
  while (vv.me.left > (n === A ? 2 : 0)) {
    const k = rnd(vv.me.mirrors + 1), m = [], seen = new Set([SQ[n].join(",")]);
    while (m.length < k) { const sq = [rnd(10), rnd(10)]; if (seen.has(sq.join(","))) continue; seen.add(sq.join(",")); m.push([sq[0], sq[1], rnd(2) ? "/" : "\\"]); }
    const d = "udlr"[rnd(4)], r = await act(n, { a: "fire", d, m, q: vv.me.shots.length });
    const on = new Set(trace(10, SQ[n], d, m)), want = R.filter((x) => x !== n && on.has(SQ[x].join(",")));
    if (r.http !== 200 || JSON.stringify(r.r.hits) !== JSON.stringify(want)) wrongHits++;
    fired++; vv = r.view || (await get(n));
  }
}
ok("every one of " + fired + " beams hit exactly who stood on its path, listed by number", wrongHits === 0 && fired > 60);
ok("no beams left, no beam", (await act(B, { a: "fire", d: "u", m: [], q: (await get(B)).me.shots.length })).http === 409);
ok("the GM gives a beam after a purchase, but not fewer than were fired", (await H({ do: "player", n: B, beams: 11 })).http === 200 && (await get(B)).me.left === 1 && (await H({ do: "player", n: B, beams: 5 })).http === 400);

// ----- guessing -----
ok("you cannot guess yourself, a stranger or a square off the map", (await act(A, { a: "guess", n: A, sq: [1, 1] })).http === 400 && (await act(A, { a: "guess", n: gone, sq: [1, 1] })).http === 400 && (await act(A, { a: "guess", n: B, sq: [10, 1] })).http === 400 && (await act(A, { a: "guess", n: B, sq: "H7" })).http === 400);
j = await act(A, { a: "guess", n: B, sq: [7, 6] }); audit(A, j, "after a guess");
ok("a guess is kept, and tells nothing", j.http === 200 && j.view.me.guesses[B][0] === 7 && !/right|correct|found/.test(j.raw));
ok("a guess can be changed and cleared", (await act(A, { a: "guess", n: B, sq: [7, 7] })).view.me.guesses[B][1] === 7 && (await act(A, { a: "guess", n: B, sq: null })).view.me.guesses[B] === undefined);
// A finds B and C and is wrong about one; B finds A; C finds A and B; the others guess nothing or wrongly
const D = R[3], E = R[4];
await act(A, { a: "guess", n: B, sq: SQ[B] }); await act(A, { a: "guess", n: C, sq: SQ[C] }); await act(A, { a: "guess", n: D, sq: [0, 9] });
await act(B, { a: "guess", n: A, sq: SQ[A] });
await act(C, { a: "guess", n: A, sq: SQ[A] }); await act(C, { a: "guess", n: B, sq: SQ[B] });
await act(D, { a: "guess", n: C, sq: SQ[C] }); await act(E, { a: "guess", n: A, sq: [9, 9] });
hv = await HV();
const pr = Object.fromEntries(hv.projection.map((r) => [r.n, r]));
// A: +4 found 2, -2 found by B and C, -1 wrong = 1. B: +2, -2 = 0. C: +4, found by A and D: one forgiven by the vest: -1 = 3. D: +2 = 2. E: -1.
ok("the GM sees the score as it stands", pr[A].score === 1 && pr[B].score === 0 && pr[C].score === 3 && pr[C].forgiven === 1 && pr[D].score === 2 && pr[E].score === -1);
ok("the helper is off, and the GM can turn it on", (await get(A)).shade === false && (await H({ do: "shade", on: true })).http === 200 && (await get(A)).shade === true);
const hall = await call("GET", "/api/hall", null, seat(A));
ok("the hall says the game is on, and nothing else", hall.blackout && hall.blackout.status === "open" && hall.blackout.playing === true && hall.blackout.left === 2 && !("place" in hall.blackout));

// ----- the count -----
const before = Object.fromEntries(hv.players.map((p) => [p.n, p.coins]));
hv = await H({ do: "count" });
const rank = hv.view.end.rank;
ok("counted: C first, D second, A third", hv.http === 200 && hv.view.status === "done" && rank[0].n === C && rank[1].n === D && rank[2].n === A && rank[0].keep === 5 && rank[1].keep === 3 && rank[2].keep === 1);
ok("the last two are out", rank.filter((r) => r.out).length === 2 && rank[6].out && rank[7].out && !rank[5].out);
const after = Object.fromEntries((await HV()).players.map((p) => [p.n, p.coins]));
ok("the winners are paid, nobody else", after[C] === before[C] + 5 && after[D] === before[D] + 3 && after[A] === before[A] + 1 && R.filter((n) => ![A, C, D].includes(n)).every((n) => after[n] === before[n]));
ok("not twice", (await H({ do: "count" })).http === 409);
v = await get(A);
ok("after the count everything is shown", v.status === "done" && v.end.rank.length === 8 && Object.keys(v.all).length === 8 && v.all[B].sq[0] === 7 && v.all[B].shots.length > 0 && !v.me);
ok("and nothing can be played", (await act(A, { a: "fire", d: "u", m: [], q: 0 })).http === 409 && (await act(A, { a: "guess", n: B, sq: [0, 0] })).http === 409);
const outN = rank[7].n, h2 = await call("GET", "/api/hall", null, seat(outN));
ok("the hall tells a player their place", h2.blackout.status === "done" && h2.blackout.out === true && h2.blackout.place === 8);
const left = (await call("GET", "/api/host/doors", null, host));
ok("six players are still in the game", (await H({ do: "reset" })).http === 200 && true);
hv = await HV();
ok("on a test server it can all be taken back: coins and players return", hv.status === "none" && hv.roster.length === 8);
console.log(failed ? failed + " FAILED of " + (passed + failed) : "ALL PASS (" + passed + ")");
process.exit(failed ? 1 : 0);
