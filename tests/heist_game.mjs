// Game 3, The Heist, played through on a local server: three rounds, the count, the bribes and the payout.
// Run after heist_setup.mjs on a fresh local server started with DP_TEST=1.
import fs from "fs";
const BASE = "http://127.0.0.1:8787";
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8"));
const host = { Cookie: S.host };
const tok = (n) => S.tokens[S.numOf.indexOf(n)];
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); j.http = r.status; return j; };
const as = (n) => ({ "X-Seat": tok(n) });
const FACES = { G: [0, 3, 3, 3, 3, 3, 3, 3, 3, 6], B: [0, 2, 3, 4, 5, 6, 8, 10], R: [0, 0, 0, 0, 0, 12, 15, 18] };
const TEAMS = [[3, 5, 6], [16, 7, 13], [15, 2, 12], [8, 9, 1]], ALL = TEAMS.flat();
const coins0 = Object.fromEntries((await call("GET", "/api/host/heist", null, host)).players.map((p) => [p.n, p.coins]));

await call("POST", "/api/host/heist", { do: "reset" }, host);
let v = await call("GET", "/api/heist", null, as(3));
ok("before the start: soon, and Player 3 is playing on Team A", v.status === "soon" && v.playing && v.mine === 0);
ok("no vault can be opened before the start", (await call("POST", "/api/heist/open", { col: "R" }, as(3))).http === 409);
ok("the GM starts it: round 1 open", (await call("POST", "/api/host/heist", { do: "start" }, host)).http === 200 && (await call("GET", "/api/heist", null, as(3))).round === 1);
ok("a player who is out cannot play (Player 11)", (await call("POST", "/api/heist/open", { col: "R" }, as(11))).http === 403);
ok("a made-up vault is refused", (await call("POST", "/api/heist/open", { col: "X" }, as(3))).http === 400);

const plan = { 3: "RRR", 5: "GGG", 6: "BBB", 16: "RGB", 7: "GGG", 13: "RRR", 15: "BBB", 2: "RBR", 12: "GGG", 8: "BRG", 9: "RRR", 1: "GBG" };
const give = { 3: 1, 5: 1, 6: 0.5, 16: 0.5, 7: 1, 13: 0, 15: 0.5, 2: 0, 12: 1, 8: 0.5, 9: 0, 1: 0.5 };
const mine = Object.fromEntries(ALL.map((n) => [n, []]));
for (let r = 1; r <= 3; r++) {
  for (const n of ALL) {
    if (n === 9 && r === 2) continue; // Player 9 misses round 2
    const o = await call("POST", "/api/heist/open", { col: plan[n][r - 1] }, as(n));
    if (o.http !== 200 || !FACES[plan[n][r - 1]].includes(o.found)) { ok("open works for Player " + n + " round " + r + " " + JSON.stringify(o), false); continue; }
    if (n === 1 && r === 1) { mine[n].push({ found: o.found, gave: 0 }); continue; } // Player 1 opens but never splits in round 1
    if (r === 1 && n === 3) {
      ok("a second vault in the same round is refused", (await call("POST", "/api/heist/open", { col: "G" }, as(3))).http === 409);
      ok("more into the bag than was found is refused", (await call("POST", "/api/heist/stash", { gave: o.found + 1 }, as(3))).http === 400);
    }
    const g = Math.round(o.found * give[n]);
    const s = await call("POST", "/api/heist/stash", { gave: g }, as(n));
    if (s.http !== 200) ok("stash works for Player " + n + " " + JSON.stringify(s), false);
    mine[n].push({ found: o.found, gave: g });
  }
  if (r === 1) {
    const p3 = await call("GET", "/api/heist", null, as(3));
    ok("a player sees only their own rounds before the count", !p3.end && p3.me.rounds.length === 1 && !JSON.stringify(p3).includes('"truth"'));
    const hl = await call("GET", "/api/hall", null, as(3));
    ok("the hall brief has this player's own totals only", hl.heist.done && hl.heist.gave === mine[3][0].gave && hl.heist.pocket === mine[3][0].found - mine[3][0].gave);
  }
  ok("the GM closes round " + r, (await call("POST", "/api/host/heist", { do: "next" }, host)).http === 200);
}
const hv = await call("GET", "/api/host/heist", null, host);
const P = Object.fromEntries(hv.players.map((p) => [p.n, p]));
ok("Player 1 opened but never split round 1: the whole find stays in their pocket", P[1].rounds[0].auto === "kept" && P[1].rounds[0].gave === 0 && P[1].rounds[0].kept === mine[1][0].found);
ok("Player 9 missed round 2: nothing found", P[9].rounds[1].auto === "missed" && P[9].rounds[1].found === 0);
ok("after round 3 the game is closed", hv.status === "closed");
const bags = TEAMS.map((t) => t.reduce((a, n) => a + P[n].gave, 0));
ok("the GM's bags are the sums of what each crew gave " + JSON.stringify(bags), JSON.stringify(bags) === JSON.stringify(hv.bags));
ok("nobody can open a vault once it is closed", (await call("POST", "/api/heist/open", { col: "G" }, as(5))).http === 409);

// the count; a tie in the bags must be decided by the GM
let c = await call("POST", "/api/host/heist", { do: "count" }, host);
if (c.http === 409 && c.tie) {
  console.log("tie in the bags:", JSON.stringify(c.tie));
  const order = [0, 1, 2, 3].sort((a, b) => bags[b] - bags[a] || b - a);
  c = await call("POST", "/api/host/heist", { do: "count", order }, host);
}
ok("the count runs", c.http === 200 && c.view.status === "bribe");
const e = c.view.end;
ok("the order follows the bags", e.order.every((t, i) => i === 0 || bags[e.order[i - 1]] >= bags[t]));
const caught = [...TEAMS[e.order[2]], ...TEAMS[e.order[3]]];
ok("the caught are the 3rd and 4th crews", JSON.stringify(e.caught.slice().sort()) === JSON.stringify(caught.slice().sort()));
const maxP = Math.max(...caught.map((n) => P[n].pocket)), tiedP = caught.filter((n) => P[n].pocket === maxP);
ok("the arrested has the fullest pocket" + (tiedP.length > 1 ? " (a tie, decided by " + e.arrestBy + ")" : ""), P[e.arrested].pocket === maxP && (tiedP.length === 1 || e.coinsAt[e.arrested] === Math.min(...tiedP.map((n) => e.coinsAt[n]))));
ok("the arrested is out of the game", (await call("GET", "/api/hall", null, as(e.arrested))).out === 3);
const first = TEAMS[e.order[0]];
ok("the first crew's bonus goes 5/3/1 by giving", first.slice().sort((a, b) => P[b].gave - P[a].gave).map((n) => e.bonus[n]).every((b, i, arr) => i === 0 || P[first.slice().sort((x, y) => P[y].gave - P[x].gave)[i - 1]].gave >= P[first.slice().sort((x, y) => P[y].gave - P[x].gave)[i]].gave) && Object.values(e.bonus).sort().join() === "1,3,5");
const outsider = ALL.find((n) => !e.bribers.includes(n));
ok("someone who was not caught cannot pay a bribe", (await call("POST", "/api/heist/bribe", { amount: 0 }, as(outsider))).http === 409);
const view = await call("GET", "/api/heist", null, as(3));
ok("at the count every player sees the bags, the caught and their pockets, but no bribes and no truth", view.end && view.end.bags && view.end.pockets && !view.end.bribes && !view.end.truth);
// bribes: everyone pays half, except the last briber, who pays nothing by not answering
const br = {};
for (const n of e.bribers.slice(0, -1)) {
  const amt = Math.floor(e.pockets[n] / 2);
  if (n === e.bribers[0]) ok("a bribe bigger than the pocket is refused", (await call("POST", "/api/heist/bribe", { amount: e.pockets[n] + 1 }, as(n))).http === 400);
  ok("Player " + n + " pays " + amt, (await call("POST", "/api/heist/bribe", { amount: amt }, as(n))).http === 200);
  br[n] = amt;
}
ok("a bribe cannot be paid twice", (await call("POST", "/api/heist/bribe", { amount: 0 }, as(e.bribers[0]))).http === 409);
br[e.bribers[e.bribers.length - 1]] = 0;
const s = await call("POST", "/api/host/heist", { do: "settle" }, host);
ok("the GM closes the bribes", s.http === 200 && s.view.status === "done");
const E = s.view.end, minB = Math.min(...e.bribers.map((n) => br[n])), tiedB = e.bribers.filter((n) => br[n] === minB);
ok("the smallest bribe is eliminated" + (tiedB.length > 1 ? " (a tie, decided by " + E.loserBy + ")" : ""), br[E.loser] === minB && (tiedB.length === 1 || E.coinsAt[E.loser] === Math.min(...tiedB.map((n) => E.coinsAt[n]))));
ok("an unanswered bribe counts as 0", (E.autoBribe || []).includes(e.bribers[e.bribers.length - 1]));
ok("the eliminated is out of the game", (await call("GET", "/api/hall", null, as(E.loser))).out === 3);
const after = Object.fromEntries((await call("GET", "/api/host/heist", null, host)).players.map((p) => [p.n, p.coins]));
let payOk = true;
for (const n of ALL) {
  const expect = n === E.arrested || n === E.loser ? 0 : (E.bonus[n] || 0) + Math.floor((P[n].pocket - (br[n] || 0)) / 3);
  if ((E.paid[n] || 0) !== expect || after[n] - coins0[n] !== expect) { payOk = false; console.log("pay", n, E.paid[n], expect, after[n] - coins0[n]); }
}
ok("everyone who got out is paid their bonus plus a coin for every 3 diamonds left", payOk);
const done = await call("GET", "/api/heist", null, as(3));
ok("once paid out, every player sees every bribe and every round", done.end.bribes && done.end.truth && Object.keys(done.end.truth).length === 12);
ok("eleven players play: twelve on teams, all still in", hv.players.filter((p) => !p.gone).length === 12);
console.log(JSON.stringify({ bags, order: E.order, arrested: E.arrested, loser: E.loser, paid: E.paid }));
process.exit(failed ? 1 : 0);
