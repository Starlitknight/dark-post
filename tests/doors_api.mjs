// Game 4, Ten Doors, through the API alone: the GM starts it, ten players play every kind of room, cheating is tried
// at every step, and the count pays the winners and sends the last two out. Nothing hidden may ever be in a
// player's response. Run after tests/heist_setup.mjs and tests/doors_setup.mjs on a fresh server.
//   node tests/doors_api.mjs [slow]     slow: also waits out a lock puzzle's clock (about 70 seconds)
import fs from "fs";
const BASE = "http://127.0.0.1:8787", SLOW = process.argv.includes("slow");
const S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8"));
const host = { Cookie: S.host }, tok = (n) => S.tokens[S.numOf.indexOf(n)];
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); const text = await r.text(); let j = {}; try { j = JSON.parse(text); } catch (e) {} j.http = r.status; j.raw = text; return j; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0, passed = 0; const ok = (l, c) => { if (c) passed++; else { failed++; console.log("FAIL " + l); } };
const seat = (n) => ({ "X-Seat": tok(n) });
const get = (n) => call("GET", "/api/doors", null, seat(n));
const act = (n, body) => call("POST", "/api/doors/act", body, seat(n));

// ----- what a player's response must never hold -----
const leaks = [];
function audit(n, j, where) {
  const raw = j.raw || "";
  // the names of the server's hidden things, and anything as long as the GM's seed
  for (const word of ["sec", "house", "deal", "t0", "heads", "order", "players", "log", "trail", "story", "style", "rooms", "ctx", "coinsAt", "papers\":{"]) if (raw.includes('"' + word + (word.endsWith("{") ? "" : '":'))) leaks.push("P" + n + " " + where + ": " + word);
  if (/[0-9a-f]{32}/.test(raw)) leaks.push("P" + n + " " + where + ": a long hex string");
  const v = j.view || (j.status ? j : null), room = v && v.room;
  if (!room) return;
  const st = room.st || {};
  if (!room.done) {
    if (room.kind === "gallery" && st.trap != null) leaks.push("trap shown early");
    if (room.kind === "ace" && st.ace != null) leaks.push("ace shown early");
    if (room.kind === "boxes" && (st.all != null || st.lied != null)) leaks.push("box shown early");
    if (room.kind === "hightable" && st.cards && st.cards.length !== st.wins + 1) leaks.push("cards shown early");
    if (room.kind === "locksmith" && (st.answer != null || raw.includes('"answer"'))) leaks.push("answer shown early");
    if (room.kind === "locksmith" && st.s === "bet" && (st.lines || st.rule)) leaks.push("puzzle shown before the bet");
  }
}
// what a win or a loss comes to with a Double or a Half Loss on
const bend = (delta, m) => { if (m && m.x2) delta *= 2; if (m && m.half && delta < 0) delta = -Math.floor(-delta / 2); return delta; };

// ----- before the start -----
await call("POST", "/api/host/doors", { do: "reset" }, host); // a game left by an earlier run (test servers only)
const live = (await call("GET", "/api/host/doors", null, host)).roster;
ok("ten players are still in", live.length === 10);
const A = live[0], B = live[1];
let v = await get(A);
ok("before the start: nothing to see", v.http === 200 && v.status === "none" && !v.map && !v.me);
ok("before the start: no move is taken", (await act(A, { a: "begin" })).http === 409);
ok("the GM's view needs the GM", (await call("GET", "/api/host/doors")).http !== 200 && (await call("POST", "/api/host/doors", { do: "start" })).http !== 200 && (await call("POST", "/api/host/doors", { do: "start" }, seat(A))).http !== 200);
ok("no seat, no game", (await call("GET", "/api/doors")).http === 403 && (await call("POST", "/api/doors/act", { a: "begin" })).http === 403);
ok("the hall says nothing yet", (await call("GET", "/api/hall", null, seat(A))).doors === null);

// ----- the GM starts it -----
let hv = await call("POST", "/api/host/doors", { do: "start" }, host);
ok("the GM starts Ten Doors", hv.http === 200 && hv.view.status === "open" && hv.view.roster.length === 10);
ok("it cannot be started twice", (await call("POST", "/api/host/doors", { do: "start" }, host)).http === 409);
let floors = hv.view.floors, mys = hv.view.mys;
ok("ten rows of 3 and 4 doors, one safe door in each", floors.length === 10 && floors.every((r, i) => r.length === (i % 2 ? 4 : 3)));
// a Start nobody has played can be taken back, even on the real server (here: test mode allows it anyway)
const gone = S.numOf.find((n) => !live.includes(n));
v = await get(gone);
ok("a player who is out can look, but is not playing", v.http === 200 && v.status === "open" && v.playing === false && !v.me && !!v.map);
ok("and cannot move", (await act(gone, { a: "begin" })).http === 403);
v = await get(A); audit(A, v, "first view");
ok("a player sees the map and their own 10 coins", v.playing && v.me.purse === 10 && v.me.stage === "new" && v.map.floors.length === 10 && v.n === 10);
ok("the map says only what kind each door is", v.map.floors.every((r) => r.every((x) => Object.keys(x).join() === "kind")));
ok("no move before beginning", (await act(A, { a: "open", d: 0 })).http === 409);
const hall = await call("GET", "/api/hall", null, seat(A));
ok("the hall knows the game is open", hall.doors && hall.doors.status === "open" && hall.doors.playing && hall.doors.stage === "new" && hall.doors.of === 10);

// ----- each move is taken once: a page that is behind (q is not the server's count) plays nothing -----
{
  const n = gone === live[9] ? live[8] : live[9];
  let j = await act(n, { a: "begin", q: 5 });
  ok("a move from a page that is out of step is refused, and the page is shown how things stand", j.http === 409 && j.stale === true && j.view.me.stage === "new" && j.view.me.q === 0);
  j = await act(n, { a: "begin", q: 0 });
  ok("in step, the move is taken and the count goes up", j.http === 200 && j.view.me.stage === "corridor" && j.view.me.q === 1);
  const again = await act(n, { a: "begin", q: 0 });
  ok("the same move sent again (its answer was lost) is not played twice", again.http === 409 && again.stale === true && again.view.me.q === 1);
  const first = await act(n, { a: "open", d: 0, q: 1 }), twice = await act(n, { a: "open", d: 1, q: 1 });
  ok("two doors sent in the same step: only the first opens", first.http === 200 && twice.http === 409 && twice.stale && twice.view.room.d === 0 && twice.view.me.path.length === 1);
  ok("a refused move does not move the count", (await act(n, { a: "open", d: 0, q: twice.view.me.q })).http === 409 && (await get(n)).me.q === twice.view.me.q);
  // put the game back as it was, so that the players below start level
  await call("POST", "/api/host/doors", { do: "reset" }, host);
  hv = await call("POST", "/api/host/doors", { do: "start" }, host);
  ok("a fresh game for the climb", hv.http === 200 && hv.view.order.length === 0);
}
const floors2 = hv.view.floors, mys2 = hv.view.mys;

// ----- helpers to play -----
floors = floors2; mys = mys2;
const UP34 = [[0, 1], [1, 2], [2, 3]], UP43 = [[0, 1], [0, 1], [1, 2], [1, 2]];
const reach = (f, d) => (f < 0 ? floors[0].map((_, i) => i) : (floors[f].length === 3 ? UP34 : UP43)[d]);
const seenKinds = new Set(), did = new Set();
const mark = (x) => did.add(x);
// one whole room, played through the API. style decides the choices; every answer is audited.
async function room(n, vw, style, raw0) {
  let rm = vw.room, me = vw.me, j = { raw: raw0 || "" };
  const go = async (body, where) => { j = await act(n, body); audit(n, j, where || body.a); if (j.view) { rm = j.view.room; me = j.view.me; } return j; };
  const kind = rm.kind, what = rm.what, purse0 = me.purse;
  seenKinds.add(kind === "mystery" ? "mystery:" + what : kind);
  if (rm.done) { mark(kind + ":shut"); return; } // no coins to play (Coin Flip with nothing, Find the Ace without 3)
  if (kind === "croupier") {
    // cheating: bet more than there is, bet a fraction, bet a string, flip before betting
    ok("flip before bet is refused", (await go({ a: "flip", call: "heads" })).http === 409);
    ok("a bet above the purse is refused", (await go({ a: "bet", v: rm.st.most + 1 })).http === 409);
    ok("a fraction is refused", (await go({ a: "bet", v: 1.5 })).http === 409);
    ok("a string is refused", (await go({ a: "bet", v: "2" })).http === 409);
    ok("a negative bet is refused", (await go({ a: "bet", v: -3 })).http === 409);
    if (style === "leave") { await go({ a: "leave" }); mark("croupier:leave"); return; }
    const stake = Math.min(rm.st.most, style === "bold" ? rm.st.most : 2);
    await go({ a: "bet", v: stake });
    ok("the bet is taken", rm.st.s === "call" && rm.st.stake === stake);
    ok("a second bet is refused", (await go({ a: "bet", v: 1 })).http === 409);
    for (let k = 0; k < 3 && !rm.done; k++) {
      ok("stopping before a flip is refused", (await go({ a: "stop" })).http === 409);
      await go({ a: "flip", call: k % 2 ? "tails" : "heads" });
      if (rm.done) break;
      ok("after a right call: stop or again", rm.st.s === "more");
      if (style !== "bold" || k === 1) { await go({ a: "stop" }); mark("croupier:stop"); } else { await go({ a: "again" }); mark("croupier:again"); }
    }
    ok("Coin Flip pays what the rules say", rm.done && me.purse - purse0 === rm.st.delta && rm.st.delta === bend(rm.st.lost ? -rm.st.stake : rm.st.stake * (2 ** rm.st.wins - 1), rm.m));
    mark(rm.st.lost ? "croupier:lost" : "croupier:won");
  } else if (kind === "hightable") {
    ok("a guess before sitting is refused", (await go({ a: "guess", call: "hi" })).http === 409);
    if (rm.st.off) { ok("no coins, no game", (await go({ a: "sit" })).http === 409); await go({ a: "leave" }); mark("high:off"); return; }
    if (style === "leave") { await go({ a: "leave" }); mark("high:leave"); return; }
    await go({ a: "sit" });
    ok("one card is turned", rm.st.cards.length === 1 && rm.st.s === "guess");
    ok("taking before a guess is refused", (await go({ a: "take" })).http === 409);
    ok("leaving after sitting is refused", (await go({ a: "leave" })).http === 409);
    const goal = style === "bold" ? 4 : 1;
    while (!rm.done) {
      const cur = rm.st.cards[rm.st.cards.length - 1], seen = rm.st.cards;
      let hi = 0, lo = 0; for (let c = 1; c <= 13; c++) if (!seen.includes(c)) { if (c > cur) hi++; else lo++; }
      const before = rm.st.cards.length;
      await go({ a: "guess", call: hi >= lo ? "hi" : "lo" });
      ok("each guess turns exactly one card", rm.st.cards.length === before + 1);
      if (!rm.done && rm.st.wins >= goal) { await go({ a: "take" }); mark("high:take"); }
    }
    ok("High or Low pays the ladder", me.purse - purse0 === rm.st.delta && rm.st.delta === bend(rm.st.lost ? -4 : [3, 7, 12, 18][rm.st.wins - 1], rm.m));
    mark(rm.st.lost ? "high:lost" : "high:won");
  } else if (kind === "gallery") {
    if (style === "leave") { await go({ a: "stop" }); ok("leaving Trap Tiles shows no trap", rm.done && rm.st.trap == null && rm.st.left); mark("gallery:leave"); return; }
    ok("a tile off the floor is refused", (await go({ a: "step", i: 6 })).http === 409 && (await go({ a: "step", i: -1 })).http === 409);
    const goal = style === "bold" ? 5 : 2;
    for (let i = 0; i < 6 && !rm.done; i++) {
      await go({ a: "step", i });
      if (!rm.done) ok("the same tile twice is refused", (await go({ a: "step", i })).http === 409);
      if (!rm.done && rm.st.k >= goal) await go({ a: "stop" });
    }
    ok("Trap Tiles: the trap is shown at the end, and the pay is right", rm.done && rm.st.trap != null && !rm.st.used.includes(rm.st.trap) && me.purse - purse0 === rm.st.delta && rm.st.delta === bend(rm.st.fell ? -3 : [2, 3, 4, 5, 6].slice(0, rm.st.k).reduce((a, x) => a + x, 0), rm.m));
    mark(rm.st.fell ? "gallery:fell" : "gallery:safe");
  } else if (kind === "ace") {
    ok("the last pick before the first is refused", (await go({ a: "final", i: 0 })).http === 409);
    if (style === "leave") { await go({ a: "leave" }); mark("ace:leave"); return; }
    await go({ a: "pick", i: n % 5 });
    ok("the dealer turns over 2 other cards", rm.st.out.length === 2 && !rm.st.out.includes(rm.st.mine) && rm.st.s === "final");
    ok("picking again is refused", (await go({ a: "pick", i: 0 })).http === 409);
    ok("a turned card cannot be chosen", (await go({ a: "final", i: rm.st.out[0] })).http === 409);
    const rest = [0, 1, 2, 3, 4].filter((i) => i !== rm.st.mine && !rm.st.out.includes(i));
    await go({ a: "final", i: style === "bold" ? rest[0] : rm.st.mine });
    ok("Find the Ace pays +12 or -3", rm.done && me.purse - purse0 === rm.st.delta && rm.st.delta === bend(rm.st.found ? 12 : -3, rm.m) && rm.st.found === (rm.st.pick === rm.st.ace) && !rm.st.out.includes(rm.st.ace));
    mark(rm.st.found ? "ace:found" : "ace:missed");
  } else if (kind === "boxes") {
    ok("deciding before picking is refused", (await go({ a: "decide", call: true })).http === 409);
    await go({ a: "pick", i: n % 5 });
    const shown = Object.keys(rm.st.open).map(Number);
    ok("the Banker names an amount and opens 2 other boxes", [1, 2, 3, 5, 8].includes(rm.st.said) && shown.length === 2 && !shown.includes(rm.st.mine) && !Object.values(rm.st.open).includes(rm.st.said));
    ok("a decision must be yes or no", (await go({ a: "decide", call: "yes" })).http === 409);
    const call = style === "bold";
    await go({ a: "decide", call });
    ok("Five Boxes: he never says more than the box holds", rm.st.all >= rm.st.said && rm.st.lied === (rm.st.all > rm.st.said));
    ok("Five Boxes pays what was chosen", me.purse - purse0 === rm.st.delta && rm.st.delta === bend(call ? (rm.st.lied ? rm.st.all : 0) : rm.st.said, rm.m));
    mark(call ? (rm.st.lied ? "boxes:caught" : "boxes:wrongcall") : "boxes:believe");
  } else if (kind === "sticks") {
    ok("taking 4 sticks is refused", (await go({ a: "take", k: 4 })).http === 409 && (await go({ a: "take", k: 0 })).http === 409);
    if (style === "leave") { await go({ a: "leave" }); mark("sticks:leave"); return; }
    while (!rm.done) {
      const left = rm.st.n, best = (left - 1) % 4, k = style === "bold" && best >= 1 ? best : 1;
      await go({ a: "take", k: Math.min(k, left) });
      if (!rm.done) ok("leaving a game that has begun is refused", (await go({ a: "leave" })).http === 409);
    }
    const sum = rm.st.moves.reduce((a, x) => a + x[1], 0);
    ok("Last Stick: every stick is taken in turn, 1 to 3 at a time", sum === rm.st.total && rm.st.moves.every((x, i) => x[0] === (i % 2 ? "him" : "me") && x[1] >= 1 && x[1] <= 3));
    ok("Last Stick: whoever took the last one lost", rm.st.won === (rm.st.moves[rm.st.moves.length - 1][0] === "him") && me.purse - purse0 === rm.st.delta && rm.st.delta === bend(rm.st.won ? 4 : -2, rm.m));
    mark(rm.st.won ? "sticks:won" : "sticks:lost");
  } else if (kind === "locksmith") {
    ok("answering before the bet is refused", (await go({ a: "answer", pick: 0 })).http === 409);
    ok("a bet of 2 is refused", (await go({ a: "bet", w: 2 })).http === 409);
    if (me.purse < 1 || style === "leave") { await go({ a: "leave" }); mark("lock:leave"); return; }
    const w = [5, 3, 1].find((x) => me.purse >= x * (rm.m && rm.m.x2 ? 2 : 1));
    if (!w) { await go({ a: "leave" }); return; }
    ok("a bet above the purse is refused", me.purse >= 5 * (rm.m && rm.m.x2 ? 2 : 1) || (await go({ a: "bet", w: 5 })).http === 409);
    await go({ a: "bet", w });
    ok("the puzzle comes only after the bet, with a clock", rm.st.s === "solve" && rm.st.lines.length === 3 && rm.left > 50000 && rm.left <= 75000);
    if (style === "slow") {
      // the clock is the server's: looking again does not restart it, and a late answer is a lost bet
      const l1 = rm.left; await sleep(1500);
      const again = await get(n); audit(n, again, "lock reload");
      ok("looking again does not restart the clock", again.room.left < l1 - 1000 && again.room.st.lines.join() === rm.st.lines.join());
      await sleep(rm.left + 5500);
      await go({ a: "answer", pick: solve(rm.st) });
      ok("an answer after time is up is a lost bet", rm.done && rm.st.right === false && rm.st.pick === -1 && (rm.st.forgiven || me.purse < purse0));
      mark("lock:late"); return;
    }
    const want = solve(rm.st), pick = style === "bold" ? want : (want + 1) % 3;
    await go({ a: "answer", pick });
    ok("Lock Puzzle: the answer is shown at the end and the solver agrees", rm.done && rm.st.answer === want && rm.st.right === (pick === want));
    ok("Lock Puzzle pays the bet, or a Second Chance forgives it", rm.st.forgiven ? me.purse === purse0 && !rm.st.right : me.purse - purse0 === rm.st.delta && rm.st.delta === bend(rm.st.right ? w : -w, rm.m));
    ok("a second answer is refused", (await go({ a: "answer", pick: want })).http === 409);
    mark(rm.st.right ? "lock:right" : rm.st.forgiven ? "lock:forgiven" : "lock:wrong");
  } else if (kind === "count") {
    ok("a guess of 0 or 11 is refused", (await go({ a: "guess", v: 0 })).http === 409 && (await go({ a: "guess", v: 11 })).http === 409);
    ok("a message before the guess is refused", (await go({ a: "note", i: 0 })).http === 409);
    await go({ a: "guess", v: 2 + (n % 3) });
    ok("the guess is saved, nothing is paid yet", rm.st.s === "note" && me.purse === purse0);
    ok("guessing twice is refused", (await go({ a: "guess", v: 3 })).http === 409);
    await go({ a: "note", i: n % 3 - 1 });
    ok("Crowd Guess is done", rm.done);
    mark("count:" + (rm.st.note ? "note" : "nonote"));
  } else if (kind === "broker") {
    ok("the shop shows 4 items", rm.st.shelf.length === 4);
    const notOn = ["double", "cushion", "die", "key", "interest", "insurance", "iou", "slip"].find((x) => !rm.st.shelf.includes(x));
    ok("an item that is not on the shelf is refused", (await go({ a: "buy", id: notOn })).http === 409 && (await go({ a: "buy", id: "__proto__" })).http === 409);
    let bought = 0;
    for (const id of rm.st.shelf) {
      if (rm.done || style === "leave") break;
      const cost = { double: 1, cushion: 1, die: 2, key: 2, interest: 1, insurance: 3, iou: 0, slip: 0 }[id], had = me.purse, items = me.papers.length;
      if (style !== "bold" && (id === "iou" || id === "slip")) continue;
      const r = await go({ a: "buy", id });
      if (r.http === 200) { bought++; ok("buying takes the price (a Loan gives 8)", me.purse === had - cost + (id === "iou" ? 8 : 0) && me.papers.length === items + 1); ok("the same item twice is refused", rm.done || (await go({ a: "buy", id })).http === 409); }
      else ok("a refused purchase changes nothing", me.purse === had && me.papers.length === items);
    }
    if (!rm.done) await go({ a: "leave" });
    ok("the shop is done; three items at most", rm.done && me.papers.length <= 3);
    mark("broker:" + bought);
  } else if (kind === "parlour") {
    ok("the Safe Room takes coins or a Double only", (await go({ a: "rest", what: "gold" })).http === 409);
    const what = style === "bold" && !me.x2 ? "double" : "coins", had = me.x2;
    if (had) ok("a second Double is refused while one is waiting", (await go({ a: "rest", what: "double" })).http === 409);
    await go({ a: "rest", what });
    ok("Safe Room: 2 coins, or a Double for the next door", rm.done && (what === "coins" ? me.purse === purse0 + 2 && me.x2 === had : me.purse === purse0 && me.x2));
    ok("resting twice is refused", (await go({ a: "rest", what: "coins" })).http === 409);
    mark("parlour:" + what);
  } else if (kind === "mystery") {
    ok("the surprise is what the GM's map says", what === mys[rm.f]);
    if (what === "guard") {
      ok("taking 11 coins is refused", (await go({ a: "take", v: 11 })).http === 409 && (await go({ a: "step" })).http === 409);
      if (style === "leave") { await go({ a: "leave" }); mark("guard:leave"); return; }
      const take = style === "bold" ? 8 : 3;
      await go({ a: "take", v: take });
      ok("the guard: all of it, or nothing", rm.done && me.purse - purse0 === rm.st.delta && rm.st.delta === (rm.st.woke ? 0 : bend(take, rm.m)));
      mark(rm.st.woke ? "guard:woke" : "guard:slept");
    } else if (what === "scale") {
      if (style === "leave") { await go({ a: "leave" }); mark("scale:leave"); return; }
      await go({ a: "step" });
      const theirs = rm.f > 0 ? hv.view.house.trail[rm.f - 1] : 10;
      ok("the scale weighs against the House", rm.done && rm.st.light === (purse0 < theirs) && me.purse - purse0 === rm.st.delta && rm.st.delta === bend(rm.st.light ? 6 : -3, rm.m));
      mark(rm.st.light ? "scale:light" : "scale:heavy");
    } else if (what === "whisper") {
      ok("the Whisperer offers up to 3 secrets, and tells none before he is paid", rm.st.topics.length >= 1 && rm.st.topics.length <= 3 && !rm.st.tip && !j.raw.includes("Butler 1, 5, 9"));
      ok("a secret he does not sell is refused", (await go({ a: "buy", k: "croupier" })).http === 409);
      if (style === "leave" || me.purse < 2) { await go({ a: "leave" }); mark("whisper:leave"); return; }
      await go({ a: "buy", k: rm.st.topics[0] });
      ok("the secret costs 2 coins and is kept", rm.done && me.purse === purse0 - 2 && me.tips.length >= 1 && me.tips.some((t) => t.k === rm.st.bought && t.text === rm.st.tip) && rm.st.tip.length > 20);
      mark("whisper:bought");
    } else {
      ok("the satchel holds 2 items", rm.st.items.length === 2);
      ok("something that is not in it is refused", (await go({ a: "take", id: "iou" })).http === 409 || rm.st.items.includes("iou"));
      const can = rm.st.items.find((id) => !me.papers.includes(id) && me.papers.length < 3);
      const id = style === "bold" && can ? can : "coins";
      if (style === "leave") { await go({ a: "leave" }); mark("satchel:leave"); return; }
      await go({ a: "take", id });
      ok("the satchel gives one thing", rm.done && (id === "coins" ? me.purse === purse0 + 3 : me.purse === purse0 && me.papers.includes(id)));
      mark("satchel:" + (id === "coins" ? "coins" : "item"));
    }
  }
  ok("P" + n + " " + kind + ": the room is over", rm.done && j.view.me.stage === "corridor");
}
// the three vaults: which one can hold the gold, by trying each
function solve(st) {
  const two = /false/.test(st.rule), NUM = ["I", "II", "III"], ok3 = [];
  const parse = (line, i) => {
    let m;
    if ((m = /^The gold is (not )?in (this vault|vault (I+))\.$/.exec(line))) return { t: m[1] ? "not" : "in", j: m[2] === "this vault" ? i : NUM.indexOf(m[3]) };
    if ((m = /^The sign on vault (I+) is (true|false)\.$/.exec(line))) return { t: m[2] === "false" ? "lie" : "true", j: NUM.indexOf(m[1]) };
    throw new Error("unknown sign: " + line);
  };
  const s = st.lines.map(parse), holds = (x, g, t) => (x.t === "in" ? g === x.j : x.t === "not" ? g !== x.j : x.t === "lie" ? !t[x.j] : !!t[x.j]);
  for (let g = 0; g < 3; g++) for (let bits = 0; bits < 8; bits++) {
    const t = [bits & 1, (bits >> 1) & 1, (bits >> 2) & 1], count = t[0] + t[1] + t[2];
    if (count !== (two ? 2 : 1)) continue;
    if (s.every((x, i) => holds(x, g, t) === !!t[i]) && !ok3.includes(g)) ok3.push(g);
  }
  if (ok3.length !== 1) throw new Error("the lock has " + ok3.length + " answers");
  return ok3[0];
}

// ----- ten players climb. Each prefers kinds of door nobody has played yet, so that every room is tried. -----
const ROT = Number(process.env.ROT) || 0, STYLES0 = ["bold", "safe", "bold", "leave", "bold", "safe", "bold", "safe", "bold", "safe"], STYLES = STYLES0.map((_, i) => STYLES0[(i + ROT) % STYLES0.length]);
const order = [];
let slowDone = !SLOW;
for (const [idx, n] of live.entries()) {
  const style = STYLES[idx];
  let j = await act(n, { a: "begin" }); audit(n, j, "begin");
  ok("P" + n + " begins", j.http === 200 && j.view.me.stage === "corridor" && j.view.me.rival === (order.length ? order[order.length - 1] : 0));
  order.push(n);
  ok("beginning twice is refused", (await act(n, { a: "begin" })).http === 409);
  let vw = j.view;
  for (let f = 0; f < 10; f++) {
    const can = reach(f - 1, vw.me.at);
    ok("the corridor is for the next row", vw.me.stage === "corridor" && vw.me.floor === f - 1 && !!vw.corridor);
    if (vw.corridor.ghost) ok("a ghost is an earlier player (or the House) at a door in reach", can.includes(vw.corridor.ghost.d) && (idx === 0 ? vw.corridor.ghost.n === 0 : order.slice(0, idx).includes(vw.corridor.ghost.n)));
    // cheating: a door out of reach, a door that is not there, a room move while in the corridor
    const far = floors[f].map((_, i) => i).find((i) => !can.includes(i));
    if (far != null) ok("a door out of reach is refused", (await act(n, { a: "open", d: far })).http === 409);
    ok("a door that is not there is refused", (await act(n, { a: "open", d: 9 })).http === 409 && (await act(n, { a: "open", d: "0" })).http === 409 && (await act(n, { a: "open" })).http === 409);
    ok("a room move in the corridor is refused", (await act(n, { a: "flip", call: "heads" })).http === 409 && (await act(n, { a: "bid", v: 1 })).http === 409);
    const fresh = can.find((d) => { const k = floors[f][d] === "mystery" ? "mystery:" + mys[f] : floors[f][d]; return !seenKinds.has(k); });
    let d = fresh != null ? fresh : can[(n + f + ROT) % can.length];
    // with ROT set, the bold go for the locks and the shops, so that a right answer and a Second Chance are seen too
    if (ROT && style === "bold") { const want = can.find((x) => floors[f][x] === "locksmith" || floors[f][x] === "broker"); if (want != null) d = want; }
    if (SLOW && !slowDone) { const lk = can.find((x) => floors[f][x] === "locksmith"); if (lk != null) d = lk; }
    j = await act(n, { a: "open", d }); audit(n, j, "open");
    ok("P" + n + " opens door " + (f + 1), j.http === 200 && j.view.room.kind === floors[f][d] && j.view.room.f === f && j.view.me.path.length === f + 1);
    ok("a second door while in a room is refused", j.view.room.done || (await act(n, { a: "open", d })).http === 409);
    const slow = SLOW && !slowDone && floors[f][d] === "locksmith" && j.view.me.purse >= 1 && !j.view.room.done;
    if (slow) slowDone = true;
    await room(n, j.view, slow ? "slow" : style, j.raw);
    vw = await get(n); audit(n, vw, "after room");
    ok("after the room: back at the doors", vw.me.stage === "corridor" && vw.me.floor === f);
  }
  // the Last Door
  ok("no corridor news at the Last Door", !vw.corridor);
  j = await act(n, { a: "open", d: 0 }); audit(n, j, "last door");
  ok("P" + n + " is at the Last Door", j.http === 200 && j.view.me.stage === "last");
  const purse = j.view.me.purse;
  ok("a bid above the purse is refused", (await act(n, { a: "bid", v: Math.max(0, purse) + 1 })).http === 409 && (await act(n, { a: "bid", v: -1 })).http === 409 && (await act(n, { a: "bid", v: 2.5 })).http === 409);
  // the last player in is left unfinished at the Last Door, to see how the count treats them
  if (idx === live.length - 1) { ok("the count is refused while someone is still playing", (await call("POST", "/api/host/doors", { do: "count" }, host)).http === 409); continue; }
  const bid = Math.max(0, Math.min(purse, idx % 4 === 0 ? 6 : idx % 4));
  j = await act(n, { a: "bid", v: bid }); audit(n, j, "bid");
  ok("P" + n + " bids " + bid, j.http === 200 && j.view.me.stage === "done" && j.view.me.bid === bid && j.view.me.purse === purse);
  ok("nothing more can be done after the bid", (await act(n, { a: "bid", v: 0 })).http === 409 && (await act(n, { a: "open", d: 0 })).http === 409 && (await act(n, { a: "tear", id: "interest" })).http === 409);
  ok("nobody is shown a result before the count", !j.view.end && !(await get(n)).end);
}
console.log("rooms played:", [...did].sort().join(" "));
const WANT = ["croupier", "hightable", "gallery", "ace", "boxes", "sticks", "locksmith", "count", "broker", "parlour", "mystery:guard", "mystery:scale", "mystery:whisper", "mystery:satchel"];
if (!ROT) ok("every kind of room was played: missing " + WANT.filter((k) => !seenKinds.has(k)).join(","), WANT.every((k) => seenKinds.has(k)));

// ----- the GM's view, and the count -----
hv = await call("GET", "/api/host/doors", null, host);
ok("the GM sees everyone", hv.players.length === 10 && hv.finished === 9 && hv.order.join() === order.join() && !!hv.projection);
const lastN = live[live.length - 1], coinsBefore = Object.fromEntries(hv.players.map((p) => [p.n, p.coins]));
const cnt = await call("POST", "/api/host/doors", { do: "count", force: true }, host);
ok("the GM counts", cnt.http === 200 && cnt.view.status === "done" && cnt.view.end.rank.length === 10);
const rank = cnt.view.end.rank;
ok("the unfinished player is last, with no prize", rank[9].n === lastN && rank[9].unfinished && rank[9].keep === 0 && rank[9].out);
ok("finishers are ranked richest first", rank.slice(0, 9).every((r, i) => i === 0 || rank[i - 1].total >= r.total));
ok("the three richest keep 5, 3 and 1; the last two are out", rank.map((r) => r.keep).join() === "5,3,1,0,0,0,0,0,0,0" && rank.map((r) => +r.out).join() === "0,0,0,0,0,0,0,0,1,1");
const after = await call("GET", "/api/host/doors", null, host);
ok("only the prizes become real coins", after.players.every((p) => p.coins === coinsBefore[p.n] + (rank.find((r) => r.n === p.n).keep)));
ok("the last two are out of the game", (await call("GET", "/api/host/doors", null, host)).end.rank.filter((r) => r.out).length === 2 && (await call("GET", "/api/hall", null, seat(rank[9].n))).out === 4 && (await call("GET", "/api/hall", null, seat(rank[8].n))).out === 4 && (await call("GET", "/api/hall", null, seat(rank[0].n))).out === 0);
ok("it cannot be counted twice", (await call("POST", "/api/host/doors", { do: "count", force: true }, host)).http === 409);
ok("the key: the highest bid wins it, and everyone pays half", (() => { const k = cnt.view.end.key, top = Math.max(...k.bids.map((b) => b.bid)); return k.top === top && k.winners.every((w) => k.bids.find((b) => b.n === w).bid === top) && k.bids.every((b) => b.pay === Math.ceil(b.bid / 2)); })());
v = await get(rank[0].n); audit(rank[0].n, v, "end view");
ok("a player sees the result after the count", v.status === "done" && v.end && v.end.rank.length === 10 && v.end.rival && Array.isArray(v.end.items) && v.end.key.bids.length === 10);
ok("and their own shared doors only", v.end.doors.every((rec) => rec.who.some((w) => w.n === rank[0].n)));
ok("no move after the count", (await act(rank[0].n, { a: "begin" })).http === 409);
const hb = (await call("GET", "/api/hall", null, seat(rank[0].n))).doors;
ok("the hall has the winner's place and prize", hb.status === "done" && hb.place === 1 && hb.keep === 5 && hb.out === false);
ok("nothing hidden was ever sent: " + [...new Set(leaks)].slice(0, 6).join(" | "), leaks.length === 0);
console.log(failed ? failed + " FAILED, " + passed + " passed" : "ALL " + passed + " PASS");
process.exit(failed ? 1 : 0);
