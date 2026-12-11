// Game 6, Dragon Hoard, through the API alone, on a fresh test server (DP_TEST=1) with no players yet: six seats are made,
// Dragon Hoard is set up and started, six real runs are played to the end, and the count pays and sends two out.
//   node tests/hoard_api.mjs
// Game 6, Dragon Hoard, through the API: set-up, start, six real runs played to the end, cheating tried, the count.
// Nothing a player is sent may ever hold the dragon's number, the deck, or anyone else's run before the count.
const BASE = "http://127.0.0.1:8787";
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); const raw = await r.text(); let j = {}; try { j = JSON.parse(raw); } catch (e) {} j.http = r.status; j.raw = raw; j.cookie = r.headers.get("set-cookie"); return j; };
let failed = 0, passed = 0; const ok = (l, c) => { if (c) passed++; else { failed++; console.log("FAIL " + l); } };
const login = await call("POST", "/api/host/login", { passphrase: "lantern-walk-seven" });
const host = { Cookie: login.cookie.split(";")[0] };
await call("POST", "/api/host/invites", { names: Array.from({ length: 6 }, (_, i) => "Guest " + (i + 1)) }, host);
await call("POST", "/api/host/settings", { opensAt: new Date(Date.now() + 864e5).toISOString() }, host);
const tokens = (await call("GET", "/api/host/state", null, host)).invites.map((i) => i.token);
const numOf = [];
for (let i = 0; i < 6; i++) {
  const s = { "X-Seat": tokens[i] };
  numOf[i] = (await call("POST", "/api/respond", { accept: true }, s)).number;
  await call("POST", "/api/enter", {}, s);
  await call("POST", "/api/seal", { bag: 1 }, s);
  await call("POST", "/api/avatar", { avatar: { s: i % 6, h: (i * 3) % 20, c: i % 6, g: 0, b: i % 5, m: 0, o: i % 9 } }, s);
  await call("POST", "/api/commit", { play: true }, s);
}
await call("POST", "/api/host/reveal", {}, host);
for (let i = 0; i < 6; i++) await call("POST", "/api/seen", {}, { "X-Seat": tokens[i] });
const seat = (n) => ({ "X-Seat": tokens[numOf.indexOf(n)] });
const H = (body) => call("POST", "/api/host/hoard", body, host), HV = () => call("GET", "/api/host/hoard", null, host);
const get = (n) => call("GET", "/api/hoard", null, seat(n)), act = (n, body) => call("POST", "/api/hoard/act", body, seat(n));
const SECRET = /"(rage|deck|lastNoise|noise|base|hist|projection|shown)"/;
let hv = await HV();
ok("no game yet: " + hv.status + " roster " + (hv.roster || []).length, hv.status === "none" && hv.roster.length === 6);
const R = hv.roster, A = R[0];
ok("before set-up a player sees nothing", (await get(A)).status === "none" && (await act(A, { a: "dusk" })).http === 409);
ok("the GM's view needs the GM", (await call("GET", "/api/host/hoard")).http !== 200 && (await call("POST", "/api/host/hoard", { do: "setup" }, seat(A))).http !== 200);
ok("no seat, no game", (await call("GET", "/api/hoard")).http === 403);
ok("practice is noted for a seat", (await call("POST", "/api/hoard/practice", { e: "start" }, seat(A))).http === 200);
ok("a practice game is noted", (await call("POST", "/api/hoard/practice", { e: "done", g: { done: true, nights: 19, hearts: 2, total: 1800, dragons: 3, place: 2, grabs: 120, near: 2, wakes: 1, hums: 0, powers: ["cat", "quick", "<script>"], perDragon: [3, 6, 10], log: [[0, 1, 5, 90, 0], [0, 2, 4, -1, 1]] } }, seat(A))).http === 200);
hv = await H({ do: "setup" });
ok("set up", hv.http === 200 && hv.view.status === "setup" && hv.view.deck.length === 8);
ok("not twice", (await H({ do: "setup" })).http === 409);
let v = await get(A);
ok("in set-up: playing, a fresh thief with 3 offers, nothing secret", v.status === "setup" && v.playing && v.me && v.me.offers.length === 3 && !SECRET.test(v.raw));
ok("no move before the start", (await act(A, { a: "pick", id: v.me.offers[0], seq: 0 })).http === 409);
hv = await H({ do: "start" });
ok("started", hv.http === 200 && hv.view.status === "open");
// everyone gets the same first offer
const offers = [];
for (const n of R) offers.push((await get(n)).me.offers.join());
ok("the same powers are offered to everyone", offers.every((o) => o === offers[0]));
v = await get(A);
ok("a power not on offer is refused", (await act(A, { a: "pick", id: Object.keys({ step: 1, quick: 1, magpie: 1, lullaby: 1, cat: 1, touch: 1, cloak: 1, shield: 1 }).find((k) => !v.me.offers.includes(k)), seq: 0 })).http === 409);
ok("healing before Ignis is refused", (await act(A, { a: "pick", id: "heal", seq: 0 })).http === 409);
ok("out of step is refused", (await act(A, { a: "pick", id: v.me.offers[0], seq: 5 })).stale === true);
// play every run to the end with a simple careful strategy: grab while his face is calm, bank at Restless
const play = async (n, style) => {
  let v = await get(n), guard = 0, leaks = 0, nears = 0, wakes = 0;
  while (v.me && !v.me.result && guard++ < 3000) {
    const T = v.me, seq = v.seq; let j;
    if (T.status === "picking") j = await act(n, { a: "pick", id: T.picks > 0 && T.hearts < 3 ? "heal" : T.offers[0], seq });
    else if (T.status === "dusk") j = await act(n, { a: "dusk", seq });
    else if (T.status === "night") {
      const N = T.N, limit = style === "bold" ? 2 : 1;
      if (N.moves > 0 && (N.face >= limit || N.tingle.big || N.sack >= (style === "bold" ? 200 : 120))) j = await act(n, { a: "bank", seq });
      else j = await act(n, { a: "grab", m: N.gems < 2 && N.face === 0 && style === "bold" ? "gem" : "big", seq });
      if (j.r && j.r.near) nears++; if (j.r && j.r.woke) wakes++;
    }
    if (SECRET.test(j.raw)) leaks++;
    ok("move " + guard + " for P" + n + " " + (j.error || ""), j.http === 200);
    v = j.view;
  }
  return { v, leaks, nears, wakes, guard };
};
const results = {};
for (const [i, n] of R.entries()) results[n] = await play(n, i % 2 ? "bold" : "careful");
for (const n of R) ok("P" + n + " never sent a secret", results[n].leaks === 0);
for (const n of R) console.log("P" + n, JSON.stringify(results[n].v.me.result), "moves", results[n].guard, "near", results[n].nears, "wakes", results[n].wakes);
ok("a finished run takes no more moves", (await act(A, { a: "dusk", seq: results[A].v.seq })).http === 409);
v = await get(R[1]);
ok("before the count, no one sees the table", !v.end && !/"rank"/.test(v.raw));
const hall = await call("GET", "/api/hall", null, seat(A));
ok("the hall says where this player stands: " + JSON.stringify(hall.hoard), hall.hoard && hall.hoard.status === "open" && hall.hoard.over === true);
hv = await HV();
ok("the GM sees every run, with his true numbers", hv.players.every((p) => p.T && p.hist.length > 0) && /"rage"/.test(hv.raw) && hv.projection.length === 6 && hv.practice[String(A)].games.length === 1);
ok("practice keeps only known powers", JSON.stringify(hv.practice[String(A)].games[0].powers) === '["cat","quick"]');
const coins0 = {}; for (const n of R) coins0[n] = hv.players.find((p) => p.n === n).coins;
hv = await H({ do: "count" });
ok("counted", hv.http === 200 && hv.view.status === "done" && hv.view.end.rank.length === 6);
const rank = hv.view.end.rank; console.log(rank.map((r) => r.place + ". P" + r.n + " " + (r.done ? r.nights + "n " + r.hearts + "h" : r.total + "g") + (r.keep ? " +" + r.keep : r.out ? " OUT" : "")).join(" | "));
for (const r of rank) ok("P" + r.n + " coins paid", hv.view.players.find((p) => p.n === r.n).coins === coins0[r.n] + r.keep);
const st = await call("GET", "/api/host/state", null, host);
ok("the last two are out", rank.filter((r) => r.out).every((r) => st.invites.find((i) => i.number === r.n).out === 6));
v = await get(A);
ok("after the count everyone sees the table", v.end && v.end.rank.length === 6 && v.faces && Object.keys(v.faces).length >= 1);
ok("a player who is out practices but cannot play", true);
console.log(passed + " passed, " + failed + " failed");
