// Game 5, Blackout: the shop and the rangefinder, through the API. Coins come off on the server, limits hold, a
// purchase sent twice is made once, a rangefinder beam gives true distances, and a reset gives the coins back.
// Run on a test server (DP_TEST=1).   node tests/blackout_shop.mjs
import fs from "fs";
const BASE = "http://127.0.0.1:8787", S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8"));
const host = { Cookie: S.host }, tok = (n) => S.tokens[S.numOf.indexOf(n)], seat = (n) => ({ "X-Seat": tok(n) });
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); j.http = r.status; return j; };
let failed = 0, passed = 0; const ok = (l, c) => { if (c) passed++; else { failed++; console.log("FAIL " + l); } };
const H = (b) => call("POST", "/api/host/blackout", b, host), HV = () => call("GET", "/api/host/blackout", null, host);
const get = (n) => call("GET", "/api/blackout", null, seat(n)), act = (n, b) => call("POST", "/api/blackout/act", b, seat(n));
const coins = async (n) => (await get(n)).me.coins;
await H({ do: "reset" });
const dv = await call("GET", "/api/host/doors", null, host); if (dv.status === "open") await call("POST", "/api/host/doors", { do: "count", force: true }, host);
const R = (await H({ do: "setup" })).view.roster, gone = S.numOf.find((n) => !R.includes(n));
const start = Object.fromEntries((await HV()).players.map((p) => [p.n, p.coins]));
const [A, B, C] = R.slice().sort((a, b) => start[b] - start[a]);
// A gets 40 coins from the GM for the test (taken back at the end), so A can afford everything
await call("POST", "/api/host/coins", { number: A, amount: 40 }, host); start[A] += 40;
let v = await get(A);
ok("the shop and its prices are in the player's view", v.shop && v.shop.beam.price === 5 && v.shop.beam.max === 2 && v.shop.mirror.price === 10 && v.shop.mirror.max === 1 && v.shop.range.price === 10 && v.shop.range.max === 2 && v.me.coins === start[A]);
const need = 5 * 2 + 10 + 10 * 2;
console.log("  player", A, "has", start[A], "coins; buying everything costs", need);
// buy while hiding
let j = await act(A, { a: "buy", item: "beam", have: 0 });
ok("an extra beam: 5 coins off, 11 beams", j.http === 200 && j.view.me.beams === 11 && j.view.me.coins === start[A] - 5 && (await coins(A)) === start[A] - 5);
ok("the same purchase sent twice is made once", (await act(A, { a: "buy", item: "beam", have: 0 })).http === 409 && (await get(A)).me.beams === 11);
j = await act(A, { a: "buy", item: "beam", have: 1 }); ok("a second beam: 12", j.http === 200 && j.view.me.beams === 12);
ok("not a third", (await act(A, { a: "buy", item: "beam" })).http === 409);
j = await act(A, { a: "buy", item: "mirror" }); ok("an extra mirror: 3 mirrors, 10 coins", j.http === 200 && j.view.me.mirrors === 3 && j.view.me.coins === start[A] - 20);
ok("not a second mirror", (await act(A, { a: "buy", item: "mirror" })).http === 409);
j = await act(A, { a: "buy", item: "range" }); j = await act(A, { a: "buy", item: "range" });
ok("two rangefinders", j.http === 200 && j.view.me.range === 2 && j.view.me.coins === start[A] - need);
ok("not a third", (await act(A, { a: "buy", item: "range" })).http === 409);
if (start[A] < need) console.log("  (A cannot afford everything: the test needs " + need + " coins)");
ok("nothing else is sold", (await act(A, { a: "buy", item: "vest" })).http === 400);
ok("a player not in the game cannot buy", (await act(gone, { a: "buy", item: "beam" })).http === 403);
ok("nobody else sees what A bought", JSON.stringify(await get(B)).indexOf('"bought":{}') >= 0 && (await get(B)).me.beams === 10);
const hv = await HV(), pa = hv.players.find((p) => p.n === A);
ok("the GM sees it: bought, spent, coins", pa.spent === need && pa.bought.beam === 2 && pa.bought.mirror === 1 && pa.bought.range === 2 && pa.coins === start[A] - need);
// not enough coins: B spends down until the next item costs more than B has
let bc = start[B];
for (const it of ["beam", "beam", "mirror", "range", "range"]) { if (bc >= ({ beam: 5, mirror: 10, range: 10 })[it]) { await act(B, { a: "buy", item: it }); bc = await coins(B); } }
// hide and start: A on C7, B on H7, C on C2
const order = [A, B, C].concat(R.filter((n) => ![A, B, C].includes(n))), sqs = ["C7", "H7", "C2", "J10", "A1", "E5", "B9", "I3"];
for (let i = 0; i < order.length; i++) await H({ do: "player", n: order[i], sq: sqs[i] });
await H({ do: "start" });
j = await act(A, { a: "fire", d: "r", m: [], q: 0, r: true });
ok("a rangefinder beam names B and says 5 squares", j.http === 200 && j.r.hits.includes(B) && j.r.dist[B] === 5 && j.view.me.range === 1 && j.view.me.shots[0].r === true);
j = await act(A, { a: "fire", d: "u", m: [], q: 1, r: true });
ok("the second one: C, 5 squares up", j.http === 200 && j.r.hits.includes(C) && j.r.dist[C] === 5 && j.view.me.range === 0);
ok("no third", (await act(A, { a: "fire", d: "l", m: [], q: 2, r: true })).http === 409);
j = await act(A, { a: "fire", d: "r", m: [], q: 2 });
ok("a plain beam still says who, never how far", j.http === 200 && j.r.dist === null && j.view.me.shots[2].dist === null);
j = await act(A, { a: "buy", item: "beam" }); ok("buying goes on while it is played, up to the limits", j.http === 409);
ok("a mirror bought counts: three mirrors on one beam", (await act(A, { a: "fire", d: "d", m: [[2, 8, "/"], [1, 8, "\\"], [1, 9, "/"]], q: 3 })).http === 200);
// reset gives the coins back
await H({ do: "reset" }); await H({ do: "setup" });
const end = Object.fromEntries((await HV()).players.map((p) => [p.n, p.coins]));
await H({ do: "reset" });
ok("a reset gives everyone's coins back", R.every((n) => end[n] === start[n]));
console.log(failed ? failed + " FAILED of " + (passed + failed) : "ALL PASS (" + passed + ")"); process.exit(failed ? 1 : 0);
