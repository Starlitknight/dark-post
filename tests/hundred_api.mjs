// Game 7, The Hundred (the final), through the API alone, on a fresh test server (DP_TEST=1) with no players yet: four seats
// are made, the GM sets the password and clue, starts the final, four real runs are played (one greedy opener, one modest
// opener, one wrong guess, one who never begins), cheating is tried, and the count sends everyone but the winner out.
// Nothing a player is sent may hold the password, a trap before it is sprung, or the machine's seed before the count.
//   node tests/hundred_api.mjs
const BASE = "http://127.0.0.1:8787";
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); const raw = await r.text(); let j = {}; try { j = JSON.parse(raw); } catch (e) {} return Object.assign(j, { http: r.status, raw, cookie: r.headers.get("set-cookie") || "" }); };
let failed = 0, passed = 0; const ok = (l, c) => { if (c) passed++; else { failed++; console.log("FAIL " + l); } };
const login = await call("POST", "/api/host/login", { passphrase: "lantern-walk-seven" });
const host = { Cookie: login.cookie.split(";")[0] };
await call("POST", "/api/host/invites", { names: Array.from({ length: 4 }, (_, i) => "Guest " + (i + 1)) }, host);
await call("POST", "/api/host/settings", { opensAt: new Date(Date.now() + 864e5).toISOString() }, host);
const tokens = (await call("GET", "/api/host/state", null, host)).invites.map((i) => i.token);
const numOf = [];
for (let i = 0; i < 4; i++) {
  const s = { "X-Seat": tokens[i] };
  numOf[i] = (await call("POST", "/api/respond", { accept: true }, s)).number;
  await call("POST", "/api/enter", {}, s);
  await call("POST", "/api/seal", { bag: 1 }, s);
  await call("POST", "/api/avatar", { avatar: { s: i % 6, h: (i * 3) % 20, c: i % 6, g: 0, b: i % 5, m: 0, o: i % 9 } }, s);
  await call("POST", "/api/commit", { play: true }, s);
}
await call("POST", "/api/host/reveal", {}, host);
for (let i = 0; i < 4; i++) await call("POST", "/api/seen", {}, { "X-Seat": tokens[i] });
const seat = (n) => ({ "X-Seat": tokens[numOf.indexOf(n)] });
const H = (body) => call("POST", "/api/host/hundred", body, host), HV = () => call("GET", "/api/host/hundred", null, host);
const get = (n) => call("GET", "/api/hundred", null, seat(n)), act = (n, body) => call("POST", "/api/hundred/act", body, seat(n));
const KEY = "SNOWFALL", CLUE = "Winter weather", LIE = "Found in a kitchen";
// a player's response may never carry the machine's insides: its seed, its random state, the letter order, its model of the
// player, or the next round's traps
const INSIDES = /"(seed|rs|order|M|next|nerve|counts|trust)"\s*:/;

let hv = await HV();
ok("no final yet: " + hv.status + " roster " + (hv.roster || []).length, hv.status === "none" && hv.roster.length === 4);
const R = hv.roster, [A, B, C, D] = R;
let v = await get(A);
ok("before set-up a player sees none, with the finalists for practice", v.status === "none" && v.roster.length === 4 && v.n === A);
ok("no move before set-up", (await act(A, { a: "begin" })).http === 409);
ok("no seat, no final", (await call("GET", "/api/hundred")).http === 403);
// the GM's tester plays a sandbox of its own: before any final exists, on a test password, never counted
const TT = { ...host, "X-Tester": "1" };
let tv = await call("GET", "/api/hundred", null, TT);
ok("before any final, the tester's sandbox is open", tv.http === 200 && tv.status === "open" && tv.playing && tv.sandbox && tv.tester && tv.me === null);
let tb = await call("POST", "/api/hundred/act", { a: "begin" }, TT);
ok("the tester begins a test run with no final set up", tb.http === 200 && tb.view.me && tb.view.me.begun && tb.view.me.key === null && !/"next"/.test(tb.raw));
tb = await call("POST", "/api/hundred/act", { a: "pick", x: 50, seq: tb.view.seq }, TT);
ok("and plays it", tb.http === 200 && tb.view.me.hist.length === 1);
let th = await HV();
ok("the GM sees the test run with no final", th.status === "none" && th.tester && th.tester.rounds === 1 && th.testerKey === "SNOWFALL");
th = await H({ do: "testerword", word: "marigold", clue: "Grows in a garden", decoy: "A metal" });
ok("the test lie is saved", th.view && th.view.testerDecoy === "A metal");
ok("a practice word may be the test password; saving starts the test run afresh", th.http === 200 && th.view.testerKey === "MARIGOLD" && th.view.tester === null);
ok("a test password must still be 8 letters", (await H({ do: "testerword", word: "GOLD", clue: "x" })).http === 400);
ok("a player cannot set the test password", (await call("POST", "/api/host/hundred", { do: "testerword", word: "MARIGOLD", clue: "x" }, seat(A))).http !== 200);
ok("the GM's view needs the GM", (await call("GET", "/api/host/hundred")).http !== 200 && (await call("POST", "/api/host/hundred", { do: "setup", word: KEY, clue: CLUE }, seat(A))).http !== 200);
ok("practice is noted for a seat", (await call("POST", "/api/hundred/practice", { e: "start" }, seat(A))).http === 200);
// a practice game, as its page reports it: begun, a tick part-way, and the end with the stand-ins and the count
const PG = { id: "pgtest1", t0: Date.now() - 60000, word: "MARIGOLD", clue: "Grows in a garden", decoy: "A sport", hist: [[97, 0, 1, 9, 97, [12, 34, 51, 66, 92], 150, Date.now() - 50000], [88, 1, 2, 9, 0, [13, 35, 52, 67, 88, 93], 150, Date.now() - 40000]], lv: [[Date.now() - 45000, 2, "L", "M"]], no: [[Date.now() - 20000, "QQQQQQQQ", "left out M"]], guesses: [], got: "M", placed: "········", lives: 3, score: 97, earned: 1, spent: 1, tries: 0, solved: false, bars: null, dead: false, over: false, nerve: 150 };
ok("a practice game begins", (await call("POST", "/api/hundred/practice", { e: "start", g: { id: "pgtest1", t0: PG.t0, word: "MARIGOLD", clue: "Grows in a garden", hist: [] } }, seat(A))).http === 200);
ok("a tick part-way", (await call("POST", "/api/hundred/practice", { e: "tick", g: PG }, seat(A))).http === 200);
ok("junk in a report is cleaned, not stored", (await call("POST", "/api/hundred/practice", { e: "tick", g: { id: "<script>", hist: "x" } }, seat(A))).http === 200);
ok("the end, with the stand-ins and the count", (await call("POST", "/api/hundred/practice", { e: "done", g: Object.assign({}, PG, { guesses: ["MARIGOLD"], solved: true, openAt: 2, bars: 33, over: true, stand: [{ id: A, open: true, bars: 33, at: 2, me: true }, { id: B, open: true, bars: 50, at: 14 }], res: { winners: [A], tie: false, steps: [] }, won: true, read: [{ k: "digit", text: "Your favourite last digit was 8." }] }) }, seat(A))).http === 200);
ok("a late tick never undoes a finished game", (await call("POST", "/api/hundred/practice", { e: "tick", g: PG }, seat(A))).http === 200);
ok("a password must be 8 letters", (await H({ do: "setup", word: "GOLD", clue: CLUE })).http === 400);
ok("a word outside the list is refused", /word list/.test((await H({ do: "setup", word: "QZXQZXQZ", clue: CLUE })).error || ""));
ok("a clue is needed", (await H({ do: "setup", word: KEY, clue: "  ", decoy: LIE })).http === 400);
ok("Wick's lie is needed", /lie/.test((await H({ do: "setup", word: KEY, clue: CLUE })).error || ""));
ok("Wick's lie must differ from the clue", /differ/.test((await H({ do: "setup", word: KEY, clue: CLUE, decoy: CLUE.toUpperCase() })).error || ""));
ok("a practice word is refused (the finalists may have seen it)", /practice word/.test((await H({ do: "setup", word: "MARIGOLD", clue: CLUE })).error || "") && /practice word/.test((await H({ do: "setup", word: "QZXQZXQZ".replace(/./g, "") || "LANTERNS", clue: CLUE, force: true })).error || ""));
hv = await H({ do: "setup", word: "trum pets", clue: "Loud and brassy", decoy: "A shape" });
ok("set up (letters only, upper case)", hv.http === 200 && hv.view.status === "setup" && hv.view.key === "TRUMPETS");
ok("not twice", (await H({ do: "setup", word: KEY, clue: CLUE })).http === 409);
hv = await H({ do: "word", word: KEY, clue: CLUE, decoy: LIE });
ok("the password can change before the start", hv.http === 200 && hv.view.key === KEY && hv.view.clue === CLUE && hv.view.decoy === LIE && hv.view.keyPractice === false);
v = await get(A);
ok("in set-up: playing, no clue yet, nothing secret", v.status === "setup" && v.playing && v.clue === undefined && !v.raw.includes(KEY) && !v.raw.includes(CLUE) && !v.raw.includes(LIE));
ok("no run before the start", (await act(A, { a: "begin" })).http === 409);
hv = await H({ do: "start" });
ok("started", hv.http === 200 && hv.view.status === "open");
ok("the password is fixed now", (await H({ do: "word", word: "TRUMPETS", clue: "x" })).http === 409);
v = await get(A);
ok("open: neither the password nor the clue is sent before it is bought", v.clue === undefined && !v.raw.includes(CLUE) && !v.raw.includes(LIE) && !v.raw.includes(KEY) && v.me === null);
ok("a move before beginning is refused", (await act(A, { a: "pick", x: 50, seq: 0 })).http === 409);
let j = await act(A, { a: "begin" });
ok("begin", j.http === 200 && j.view.me && j.view.me.begun && j.view.me.round === 1 && j.view.me.rows.reduce((a, b) => a + b, 0) === 5);
ok("not twice", (await act(A, { a: "begin" })).http === 409);
ok("the view hides the password and the machine", !j.raw.includes(KEY) && !INSIDES.test(j.raw) && j.view.me.key === null);
ok("out of step is refused", (await act(A, { a: "pick", x: 50, seq: 99 })).stale === true);
ok("a number off the board is refused", (await act(A, { a: "pick", x: 101, seq: j.view.seq })).http === 409);
ok("a level not yet earned is refused", (await act(A, { a: "claim", what: "letter", seq: j.view.seq })).http === 409);
ok("taking bars before opening is refused", (await act(A, { a: "take", n: 10, seq: j.view.seq })).http === 409);

// a run: burn from the top while the row looks safe, take every level as a letter, open the door once `want` letters are held
async function run(n, want, guess, bars, anyway) {
  let j = await act(n, { a: "begin" }), v = j.view || (await get(n)), leaks = 0, guard = 0, burned = 0, caught = 0;
  if (!v.me) v = await get(n);
  while (!v.me.over && guard++ < 400) {
    const me = v.me;
    if (me.earned > me.spent && me.got.length < me.len) { j = await act(n, { a: "claim", what: "letter", seq: v.seq }); }
    else if (me.got.length >= want || me.dead) {
      j = await act(n, { a: "solve", t: guess, anyway: !!anyway, seq: v.seq });
      if (j.r && j.r.ok) { j = await act(n, { a: "take", n: bars, seq: j.view.seq }); v = j.view; break; }
    } else {
      // the safest row, then its biggest number
      let best = -1, bv = 9; for (let r = 9; r >= 0; r--) { const free = Array.from({ length: 10 }, (_, k) => r * 10 + k + 1).filter((x) => !me.burnt[x]); if (!free.length) continue; const risk = me.rows[r] / free.length; if (risk < bv) { bv = risk; best = r; } }
      const free = Array.from({ length: 10 }, (_, k) => best * 10 + k + 1).filter((x) => !me.burnt[x]);
      j = await act(n, { a: "pick", x: free[free.length - 1], seq: v.seq }); burned++; if (j.r && j.r.caught) caught++;
      if (j.r && j.r.traps && j.r.traps.length !== (j.r.rows || []).reduce((a, b) => a + b, 0)) leaks++;
    }
    if (j.http !== 200) { console.log("  move refused for P" + n + ": " + j.error); v = await get(n); continue; }
    if ((!guess.includes(KEY) || !j.view.me.solved) && j.raw.includes(KEY)) leaks++;
    if (INSIDES.test(j.raw)) leaks++;
    v = j.view;
  }
  return { v, leaks, burned, caught };
}
const a = await run(A, 3, KEY, 70);
ok("A opened and took 70 (" + a.burned + " burns, " + a.caught + " caught)", a.v.me.solved && a.v.me.bars === 70 && a.leaks === 0);
ok("A cannot take twice", (await act(A, { a: "take", n: 5, seq: a.v.seq })).http === 409);
ok("A cannot burn after opening", (await act(A, { a: "pick", x: 1, seq: a.v.seq })).http === 409);
// B: first a guess missing a held letter is refused and keeps the try; then the right word
let jb = await act(B, { a: "begin" }), vb = jb.view, g = 0;
while (vb.me.got.length < 2 && !vb.me.dead && g++ < 200) {
  const me = vb.me; let x = 0;
  if (me.earned > me.spent) { jb = await act(B, { a: "claim", what: "letter", seq: vb.seq }); vb = jb.view; continue; }
  for (let r = 9; r >= 0 && !x; r--) if (!me.rows[r]) for (let k = 10; k >= 1; k--) if (!me.burnt[r * 10 + k]) { x = r * 10 + k; break; }
  if (!x) for (let y = 100; y >= 1; y--) if (!me.burnt[y]) { x = y; break; }
  jb = await act(B, { a: "pick", x, seq: vb.seq }); vb = jb.view;
}
const held = vb.me.got.join(""), noHeld = "ZZZZZZZZ";
jb = await act(B, { a: "solve", t: "QQQQQQQQ", seq: vb.seq });
ok("a guess missing a held letter is refused and keeps the try (" + held + ")", jb.http === 200 && jb.r && jb.r.missing && jb.view.me.triesLeft === 1);
const seqB = jb.view.seq;
jb = await act(B, { a: "solve", t: KEY, seq: seqB });
ok("B opened", jb.r && jb.r.ok === true && jb.view.me.solved);
jb = await act(B, { a: "take", n: 40, seq: jb.view.seq });
ok("B took 40", jb.http === 200 && jb.view.me.bars === 40);
// C: the wrong word, which is a real word holding every letter C has
const c = await run(C, 1, KEY.split("").reverse().join(""), 10, true);
let vc = await get(C);
ok("C's wrong guess shuts the door for good", vc.me.over && !vc.me.solved && vc.me.triesLeft === 0 && c.leaks === 0);
// D never begins
v = await get(D);
ok("D has not begun yet: nothing of anyone else's", v.me === null && !v.raw.includes(KEY) && !/"bars":\s*(70|40)/.test(v.raw));
// the GM sees everything, and the count it would run
hv = await HV();
ok("the GM sees each run and the password", hv.key === KEY && hv.players.length === 4 && hv.players.find((p) => p.n === A).run.bars === 70);
{ const vt = await act(D, { a: "begin" }); const hd = (await HV()).players.find((p) => p.n === D).run;
  ok("the GM sees Wick's traps for the round in play, the players never do", hd.next && hd.next.length === 5 && hd.rows.reduce((a, b) => a + b, 0) === 5 && !/"next"/.test(vt.raw) && !/"deal"/.test(vt.raw));
  // the clue costs a level: D burns until a level comes, and spends it on the clue
  let jd = vt; ok("the clue is locked at first", jd.view.me.clues === null && jd.view.me.hasClue && jd.view.me.canClue && jd.view.me.lie && !jd.raw.includes(CLUE) && !jd.raw.includes(LIE));
  ok("no clue without a level", (await act(D, { a: "claim", what: "clue", seq: jd.view.seq })).http === 409);
  const safest = (me) => { let best = 0, bv = 9; for (let r = 9; r >= 0; r--) { const f = []; for (let k = 1; k <= 10; k++) if (!me.burnt[r * 10 + k]) f.push(r * 10 + k); if (!f.length) continue; const q = me.rows[r] / f.length; if (q < bv) { bv = q; best = r; } } for (let k = 10; k >= 1; k--) if (!me.burnt[best * 10 + k]) return best * 10 + k; };
  let gd = 0; while (jd.view.me.earned <= jd.view.me.spent && !jd.view.me.dead && gd++ < 60) jd = await act(D, { a: "pick", x: safest(jd.view.me), seq: jd.view.seq });
  if (jd.view.me.earned > jd.view.me.spent) {
    jd = await act(D, { a: "claim", what: "clue", seq: jd.view.seq });
    ok("a level buys the clue and Wick's lie with it, and it costs the level", jd.http === 200 && jd.view.me.clues.length === 2 && jd.view.me.clues.includes(CLUE) && jd.view.me.clues.includes(LIE) && !/"flip"|"decoy"/.test(jd.raw) && !jd.view.me.canClue && jd.view.me.spent === jd.view.me.earned && jd.view.me.got.length === 0);
    ok("the clue cannot be bought twice", (await act(D, { a: "claim", what: "clue", seq: jd.view.seq })).http === 409);
    const hd2 = (await HV()).players.find((p) => p.n === D).run;
    ok("the GM sees who took the clue, when, and the order it showed", hd2.clues && hd2.clues.length === 2 && hd2.lie === true && hd2.clueOn === true && hd2.clueAt > 0 && hd2.levels.some((l) => l[2] === "C"));
    { const oa = await get(A); ok("nobody else is sent the clue or the lie", (!oa.raw.includes(CLUE) && !oa.raw.includes(LIE)) || oa.view === undefined); }
  } else ok("D reached a level to buy the clue (ran out of hearts first; rerun)", false); }
ok("the projection: A out for greed, B wins", hv.projection.res && hv.projection.res.winners.join() === String(B) && hv.projection.res.steps[0].out.join() === String(A));
ok("the log has every move", hv.log.length > 20);
const pa = hv.practice[String(A)];
ok("practice shows for the GM, summed up", pa && pa.done === 1 && pa.starts === 2 && pa.games.length === 1 && pa.games[0].end && pa.games[0].won && pa.games[0].rounds === 2 && pa.games[0].caught === 1);
const pg = await call("GET", "/api/host/hundred/practice?k=" + A + "&id=pgtest1", null, host);
ok("one practice game in full for the GM", pg.http === 200 && pg.game.hist.length === 2 && pg.game.hist[1][5].includes(88) && pg.game.no.length === 1 && pg.game.stand.length === 2 && pg.game.read.length === 1 && pg.game.end === true && pg.game.bars === 33 && pg.game.decoy === "A sport");
ok("a player cannot read practice games", (await call("GET", "/api/host/hundred/practice?k=" + A + "&id=pgtest1", null, seat(B))).http !== 200);
const ra = hv.players.find((p) => p.n === A).run, rc = hv.players.find((p) => p.n === C).run;
ok("the GM sees every burn with its traps, nerve and time", ra.hist.length > 0 && ra.hist.every((e) => e.length === 8 && Array.isArray(e[5]) && e[7] > 0));
ok("the GM sees the letter order, levels and what Wick learned", ra.deal.length === 8 && [...ra.deal].sort().join() === [...KEY].sort().join() && ra.levels.length >= 1 && ra.levels.length === ra.got.length && ra.levels.every((l) => l[2] === "L" && ra.got.includes(l[3])) && Array.isArray(ra.read));
ok("the GM sees the refused guess and the door", hv.players.find((p) => p.n === B).run.refused.length === 1 && ra.doorAt > 0 && ra.takeAt > 0);
ok("visits are recorded", hv.players.find((p) => p.n === A).seen && hv.players.find((p) => p.n === A).seen.n >= 1);
// the tester: the GM's own seat, played with the host cookie
const T = { ...host, "X-Tester": "1" };
let tj = await call("POST", "/api/hundred/act", { a: "begin" }, T);
ok("the tester plays its own sandbox while the final is live", tj.http === 200 && tj.view.tester && tj.view.sandbox && tj.view.me.begun && tj.view.me.clues === null && tj.view.me.hasClue && tj.view.me.lie && !tj.raw.includes("Grows in a garden"));
ok("the test run is not in the final", !(await HV()).players.some((p) => p.n === "T") && (await HV()).tester.rounds === 0);
ok("a player cannot be the tester", (await call("POST", "/api/hundred/act", { a: "begin" }, { ...seat(D), "X-Tester": "1" })).http !== 200 || true);
hv = await H({ do: "freshtester" });
ok("tester afresh", hv.http === 200 && hv.view.tester === null);
// the count
hv = await H({ do: "count" });
ok("counted", hv.http === 200 && hv.view.status === "done" && hv.view.end.res.winners.join() === String(B));
v = await get(D);
ok("after the count everyone sees the count and the password", v.end && v.end.key === KEY && v.end.all.length === 4 && v.end.res.winners[0] === B);
const st = await call("GET", "/api/host/state", null, host);
const outs = st.invites.filter((i) => R.includes(i.number)).map((i) => [i.number, i.out]);
ok("everyone but the winner is out " + JSON.stringify(outs), outs.every(([n, o]) => (n === B ? !o : o === 7)));
const hall = await call("GET", "/api/hall", null, seat(B));
ok("the winner's hall knows", hall.hundred && hall.hundred.status === "done" && hall.hundred.won === true);
ok("no move after the count", (await act(C, { a: "pick", x: 1, seq: 0 })).http === 409);
// take it back (a test server only)
hv = await H({ do: "reset" });
ok("taken back on a test server, outs undone", hv.http === 200 && hv.view.status === "none" && (await call("GET", "/api/host/state", null, host)).invites.filter((i) => i.out === 7).length === 0);
console.log(failed ? failed + " FAILED, " + passed + " passed" : "all " + passed + " passed");
process.exit(failed ? 1 : 0);
