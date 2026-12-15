// The Hundred. Pure rules, and the machine. A hundred numbers in ten rows of ten. Each round you burn one and bank its face value,
// unless the machine had a trap on it, which costs a life instead. The machine sets its traps before you choose, and it has to
// show its hand a little: you are told how many traps sit in each row. It learns two things about you from your own picks and
// nothing else: your nerve (how crowded a row you will still walk into, and for how much) and your hand (which place in a row you
// reach for). It never rolls a die: the same picks always meet the same traps, so a server can run it and a run can be checked.
(function (root) {
  "use strict";
  var ENV = typeof process !== "undefined" && process.env ? process.env : {};
  var N = 100, LIVES = +(ENV.LIVES || 4), K0 = +(ENV.K0 || 5), KEVERY = +(ENV.KEVERY || 1), KMAX = +(ENV.KMAX || 60), NERVE0 = +(ENV.NERVE0 || 150), NUP = +(ENV.NUP || 1.25), NDOWN = +(ENV.NDOWN || 0.8), NMIN = 15, NMAX = 900, DECAY = +(ENV.DECAY || 0.9), ETA = +(ENV.ETA || 0.7), PRIOR = +(ENV.PRIORW || 2), FLOOR = 0.1;
  function netSize(round) { return Math.min(KMAX, K0 + Math.floor((round - 1) / KEVERY)); }
  function rowOf(x) { return Math.floor((x - 1) / 10); }
  function rowCounts(traps) { var r = new Array(10).fill(0); traps.forEach(function (t) { r[rowOf(t)]++; }); return r; }

  // ---------- the machine ----------
  // Its read of your hand: three small habits over the place in the row (the last digit), each trusted for how well it has called you so far.
  var HAND = [
    { id: "digit", bins: 10, lean: [1.25, 0.9, 0.9, 1.15, 0.9, 1, 0.9, 1.35, 1, 1.1], bin: function (x) { return x % 10; } },                                                          // a favourite last digit (0 is the top of a row)
    { id: "again", bins: 3, lean: [0.6, 0.9, 1.1], bin: function (x, c) { if (!c.prev) return -1; var d = Math.abs(x % 10 - c.prev % 10); d = Math.min(d, 10 - d); return d === 0 ? 0 : d === 1 ? 1 : 2; } }, // the same place as last time, next to it, or away
    { id: "echo", bins: 2, lean: [0.7, 1.05], bin: function (x, c) { return c.traps ? (c.traps[x] ? 0 : 1) : -1; } }                                                                  // straight back onto a number it has just guarded, or not
  ];
  function newModel() { return { nerve: NERVE0, counts: HAND.map(function (h) { return new Array(h.bins).fill(0); }), trust: HAND.map(function () { return 1; }) }; }
  function context(S) {
    var rows = [], i, r, last = S.hist.length ? S.hist[S.hist.length - 1] : null, traps = null, left = 0;
    for (r = 0; r < 10; r++) rows.push([]); for (i = N; i >= 1; i--) if (!S.burnt[i]) { rows[rowOf(i)].push(i); left++; }
    if (last) { traps = {}; last.traps.forEach(function (t) { traps[t] = 1; }); }
    return { rows: rows, left: left, worth: rows.map(function (a) { return a.length ? a.reduce(function (m, v) { return m + v; }, 0) / a.length : 0; }), prev: last ? last.x : 0, traps: traps };
  }
  function pull(worth, free, t, nerve) { return free ? (1 - t / free) * worth - (t / free) * nerve : -1e9; } // what a row is worth to someone who prices a life at `nerve`
  function share(c, nerve, k, S) { // how many traps each row gets: always one more to whichever row still looks best to you
    var t = new Array(10).fill(0), i, r, best, bv, v, jit = []; for (r = 0; r < 10; r++) jit.push(S ? (srand(S) - 0.5) * JIT : 0);
    for (i = 0; i < k; i++) { best = -1; bv = -1e9; for (r = 9; r >= 0; r--) { if (t[r] >= c.rows[r].length) continue; v = pull(c.worth[r], c.rows[r].length, t[r], nerve) + jit[r]; if (v > bv) { bv = v; best = r; } } if (best < 0) break; t[best]++; }
    return t;
  }
  function hand(S, c, cells) { // within one row: how likely each free number is, by the habits of your hand
    var M = S.M, n = cells.length, p = new Array(n).fill(0), tw = 0, j, i, h, b, size, tot, lean, mass, sum, dens;
    for (j = 0; j < HAND.length; j++) {
      h = HAND[j]; b = cells.map(function (x) { return h.bin(x, c); }); if (b[0] < 0) continue; size = new Array(h.bins).fill(0); for (i = 0; i < n; i++) size[b[i]]++;
      tot = 0; lean = 0; for (i = 0; i < h.bins; i++) { tot += M.counts[j][i]; lean += h.lean[i] * size[i]; }
      dens = new Array(h.bins); sum = 0; for (i = 0; i < h.bins; i++) { mass = size[i] ? (M.counts[j][i] + PRIOR * h.lean[i] * size[i] / lean) / (tot + PRIOR) : 0; dens[i] = size[i] ? mass / size[i] : 0; sum += dens[i] * size[i]; }
      for (i = 0; i < n; i++) p[i] += M.trust[j] * dens[b[i]] / sum; tw += M.trust[j];
    }
    for (i = 0; i < n; i++) p[i] = tw ? (1 - FLOOR) * p[i] / tw + FLOOR / n : 1 / n;
    return p;
  }
  // Each run starts from its own random seed, so Wick never plays the same game twice: its read of you is the same, but where
  // it puts a trap among numbers it rates alike, and which of two near-equal rows it guards, shifts from run to run.
  var NOISE = +(ENV.NOISE || 0.2), JIT = +(ENV.JIT || 4);
  function srand(S) { S.rs = (S.rs * 48271) % 2147483647; return S.rs / 2147483647; }
  function gauss(S) { return srand(S) + srand(S) + srand(S) - 1.5; }
  function setTraps(S) { // the traps for the round about to be played
    var c = context(S), k = Math.min(netSize(S.round), c.left - 1), t = share(c, S.M.nerve, k, S), out = [], r;
    for (r = 0; r < 10; r++) if (t[r]) (function (cells) { var p = hand(S, c, cells).map(function (v) { return v * Math.exp(NOISE * 2 * gauss(S)); }); cells.map(function (x, i) { return [x, p[i]]; }).sort(function (a, b) { return b[1] - a[1] || b[0] - a[0]; }).slice(0, t[r]).forEach(function (q) { out.push(q[0]); }); })(c.rows[r]);
    return out.sort(function (a, b) { return a - b; });
  }
  function learn(S, x) { // after a pick: re-rate your nerve, and note where in the row your hand went
    var M = S.M, c = context(S), t = rowCounts(S.next), r = rowOf(x), cells = c.rows[r], p = hand(S, c, cells), i, j, h, b, best = -1, bv = -1e9, v, mine, ratio, sum = 0, risk = t[r] / cells.length, br;
    for (i = 9; i >= 0; i--) { v = pull(c.worth[i], c.rows[i].length, t[i], M.nerve); if (v > bv) { bv = v; best = i; } }
    mine = pull(c.worth[r], cells.length, t[r], M.nerve); br = t[best] / c.rows[best].length;
    if (mine < bv - 1e-9) { if (risk > br + 1e-9) M.nerve = Math.max(NMIN, M.nerve * NDOWN); else if (risk < br - 1e-9) M.nerve = Math.min(NMAX, M.nerve * NUP); } // braver, or more careful, than it had you down for
    ratio = p[cells.indexOf(x)] * cells.length;
    for (j = 0; j < HAND.length; j++) { h = HAND[j]; b = h.bin(x, c); if (b < 0) continue; (function () { var one = S.M, keep = one.trust.slice(), q; one.trust = HAND.map(function (_, m) { return m === j ? 1 : 0; }); q = hand(S, c, cells)[cells.indexOf(x)] * cells.length; one.trust = keep; M.trust[j] = Math.max(0.1, Math.min(10, M.trust[j] * Math.pow(Math.max(0.25, Math.min(4, q)), ETA))); })(); for (i = 0; i < h.bins; i++) M.counts[j][i] *= DECAY; M.counts[j][b] += 1; }
    for (j = 0; j < HAND.length; j++) sum += M.trust[j]; for (j = 0; j < HAND.length; j++) M.trust[j] *= HAND.length / sum;
    return { risk: risk, odds: ratio };
  }

  // ---------- a run ----------
  // The password, the checkpoints and the tree. Banked points climb through checkpoints that never run out (100, 220, 360, ...,
  // each gap 20 longer than the last). Each checkpoint is one point to spend: a letter of the eight-letter password, or a node on a
  // three-branch tree. Saying the password opens Wick's vault: Wick goes dark, and every heart left becomes one burn with no traps.
  var KEY = ENV.KEY || "MARIGOLD", TRIES = +(ENV.TRIES || 1); // one shot at the door
  // The vault holds 100 gold bars. Each finalist who opens it takes as many as they like. If only one opens it, they win. If more
  // do, while the bars taken add up to more than 100 the greediest (all of them, if tied) are out; then the most bars left wins.
  var BARS = 100;
  function take(S, n) { if (!S.solved || S.bars != null || !(n >= 0 && n <= BARS) || n !== Math.floor(n)) return false; S.bars = n; return true; }
  function resolve(openers) { // openers: [{ id, bars, at: rounds played when they opened }]. Returns each count, who went out at it, and who is left on top
    var live = openers.slice(), steps = [], sum, max, top;
    if (live.length === 1) return { solo: true, steps: [], winners: [live[0].id], tie: false };
    for (;;) { sum = live.reduce(function (a, o) { return a + o.bars; }, 0); if (sum <= BARS || !live.length) break; max = Math.max.apply(null, live.map(function (o) { return o.bars; }));
      steps.push({ sum: sum, out: live.filter(function (o) { return o.bars === max; }).map(function (o) { return o.id; }) }); live = live.filter(function (o) { return o.bars < max; }); }
    if (!live.length) return { solo: false, steps: steps, sum: 0, winners: [], tie: false };
    top = Math.max.apply(null, live.map(function (o) { return o.bars; }));
    var w = live.filter(function (o) { return o.bars === top; }), tied = w.map(function (o) { return o.id; }), early = false, at = null;
    if (w.length > 1 && w.every(function (o) { return o.at != null; })) { // a tie on bars goes to whoever opened in fewer rounds
      at = Math.min.apply(null, w.map(function (o) { return o.at; })); var w2 = w.filter(function (o) { return o.at === at; }); if (w2.length < w.length) { early = true; w = w2; } }
    return { solo: false, steps: steps, sum: sum, winners: w.map(function (o) { return o.id; }), tie: w.length > 1, early: early, tied: tied, at: early ? at : null };
  }
  var CPA = +(ENV.CPA || 10), CPB = +(ENV.CPB || 9); // levels at 100, 220, 360, 520, 700, 900 ...
  function cpAt(k) { return CPA * k * (k + CPB); }
  function norm(t) { return String(t || "").toUpperCase().replace(/[^A-Z]/g, ""); }
  // The password comes a letter at a time and scrambled: you learn which letters, never where. To open the vault you get three
  // tries, and a try says only right or wrong. A guess that isn't a known English word asks for a second press before it uses a try.
  // Tries don't cost hearts, and they stay open after the last heart is gone.
  var WORDSET = null;
  function isWord(g) { if (!root.DICT8) return true; if (!WORDSET) { WORDSET = {}; root.DICT8.split(" ").forEach(function (w) { WORDSET[w] = 1; }); } return !!WORDSET[g]; }
  function solve(S, t, anyway) { if (S.solved || S.tries >= TRIES) return null; var g = norm(t); if (g.length !== S.key.length) return null; var ok = g === S.key;
    if (!ok) { var need = {}, miss = [], i; S.got.forEach(function (c) { need[c] = (need[c] || 0) + 1; }); g.split("").forEach(function (c) { if (need[c]) need[c]--; });
      Object.keys(need).sort().forEach(function (c) { for (i = 0; i < need[c]; i++) miss.push(c); }); if (miss.length) return { missing: miss }; // it can't be right without every letter you hold: no try spent
      for (i = 0; i < g.length; i++) if (S.placed[i] && g[i] !== S.placed[i]) return { misplaced: true }; }
    if (!ok && !anyway && !isWord(g)) return { notWord: true };
    S.tries++; S.guesses.push({ g: g }); if (ok) { S.solved = true; S.over = true; S.next = null; S.openAt = S.hist.length; } else if (S.tries >= TRIES) { S.over = true; S.next = null; }
    return { ok: ok, left: TRIES - S.tries, over: S.over }; }
  function claim(S, what) { // every level brings one point, spent on ONE of: "letter" (a new letter, scrambled), "place:C" (where one of your C's goes), or "clue" (the GM's clue, once)
    if (S.over || S.solved || S.earned <= S.spent) return false;
    if (what === "letter") { if (S.got.length >= S.key.length) return false; S.got.push(S.key[S.order[S.got.length]]); }
    else if (/^place:[A-Z]$/.test(what)) { var c = what.slice(6), held = S.got.filter(function (x) { return x === c; }).length, done = S.placed.filter(function (x) { return x === c; }).length, spots = [], i;
      if (done >= held) return false; for (i = 0; i < S.key.length; i++) if (S.key[i] === c && !S.placed[i]) spots.push(i); if (!spots.length) return false;
      i = spots[(S.seed + S.spent) % spots.length]; S.placed[i] = c; S.lastPlaced = i; } // a doubled letter shows one of its places
    else if (what === "clue") { if (!canClue(S)) return false; S.clueOn = true; S.clueAt = S.round; } // the clue is bought like a letter: it costs the level
    else return false;
    S.spent++; return true; }
  function canClue(S) { return !!S.clue && !S.clueOn; }
  function canPlace(S) { return S.got.some(function (c) { return S.got.filter(function (x) { return x === c; }).length > S.placed.filter(function (x) { return x === c; }).length; }); }
  // Wick lies: a bought clue comes as two, the GM's true one and a decoy, in an order rolled once per run. The view never says which is which.
  function cluesOf(S) { return !S.clueOn ? null : S.decoy ? (S.flip ? [S.decoy, S.clue] : [S.clue, S.decoy]) : [S.clue]; }
  function start(key, rnd, clue, decoy) { // clue: the GM's one-line clue, hidden until the player spends a level on it; decoy: Wick's lie, sold with it // key: the password (the GM's in the final); rnd: a 0..1 source for the order its letters are sold in
    var K = norm(key || KEY), ord = [], q, t, r = rnd || Math.random; for (q = 0; q < K.length; q++) ord.push(q); for (q = K.length - 1; q > 0; q--) { t = Math.floor(r() * (q + 1)); var sw = ord[q]; ord[q] = ord[t]; ord[t] = sw; }
    var S = { seed: 0, rs: 0, key: K, clue: String(clue || ""), order: ord, got: [], guesses: [], dead: false, bars: null, earned: 0, spent: 0, clueOn: false, clueAt: null, placed: K.split("").map(function () { return ""; }), vault: 0, solved: false, tries: 0, burnt: new Array(N + 2).fill(false), hist: [], lives: LIVES, round: 1, score: 0, over: false, M: newModel(), next: null }; S.seed = S.rs = 1 + Math.floor(r() * 2147483645); S.decoy = String(decoy || ""); S.flip = !!S.decoy && r() < 0.5; S.next = setTraps(S); return S; }
  function pick(S, x) { // burn x. Returns what happened, or null if x cannot be burned
    if (S.over || S.dead || !(x >= 1 && x <= N) || x !== Math.floor(x) || S.burnt[x]) return null;
    var traps = S.next, caught = traps.indexOf(x) >= 0, rows = rowCounts(traps), c = context(S), ev = { round: S.round, x: x, traps: traps, rows: rows, caught: caught, gain: caught ? 0 : x, inRow: rows[rowOf(x)], free: c.rows[rowOf(x)].length, nerve: Math.round(S.M.nerve) };
    ev.vault = S.vault > 0; if (!ev.vault) learn(S, x); S.burnt[x] = true; S.hist.push(ev);
    if (caught) S.lives--; else S.score += x;
    S.round++; ev.cp = 0; while (S.score >= cpAt(S.earned + 1)) { S.earned++; ev.cp++; }
    if (ev.vault) { S.vault--; S.next = []; if (!S.vault || S.hist.length >= N) S.over = true; ev.lives = S.lives; ev.score = S.score; ev.over = S.over; return ev; }
    if (S.lives <= 0 || S.hist.length >= N - 1) { S.dead = true; S.next = null; if (S.tries >= TRIES) S.over = true; } else S.next = setTraps(S);
    ev.lives = S.lives; ev.score = S.score; ev.over = S.over; return ev;
  }
  function view(S) { // what a player may see: the count of traps in each row, never the traps themselves, for the round being played
    return { n: N, rows: S.next ? rowCounts(S.next) : null, burnt: S.burnt.slice(), hist: S.hist.map(function (e) { return { round: e.round, x: e.x, traps: e.traps.slice(), caught: e.caught, gain: e.gain }; }), lives: S.lives, maxLives: LIVES, round: S.round, score: S.score, net: S.over ? 0 : netSize(S.round), over: S.over,
      len: S.key.length, got: S.got.slice(), guesses: S.guesses.map(function (x) { return { g: x.g }; }), openAt: S.openAt == null ? null : S.openAt, triesLeft: TRIES - S.tries, dead: S.dead, earned: S.earned, spent: S.spent, cpPrev: S.earned ? cpAt(S.earned) : 0, cpNext: cpAt(S.earned + 1), placed: S.placed.slice(), clues: cluesOf(S), hasClue: !!S.clue, lie: !!S.decoy, canClue: canClue(S), clueAt: S.clueAt == null ? null : S.clueAt, lastPlaced: S.lastPlaced == null ? -1 : S.lastPlaced, canPlace: canPlace(S), vault: S.vault, solved: S.solved, key: S.over ? S.key : null };
  }
  function result(S) { return { solved: S.solved, openAt: S.openAt == null ? null : S.openAt, letters: S.got.length, tries: S.tries, key: S.key, score: S.score, rounds: S.hist.length, safe: S.hist.filter(function (e) { return !e.caught; }).length, lives: S.lives, best: S.hist.reduce(function (m, e) { return e.caught ? m : Math.max(m, e.x); }, 0) }; }
  function times(n) { return n === 1 ? "once" : n === 2 ? "twice" : n + " times"; }
  function read(S) { // what the machine learned, as plain counts from the run itself
    var H = S.hist, n = H.length, out = [], i, dig = new Array(10).fill(0), back = 0, backN = 0, same = 0, bold = 0, free0 = 0, e, best = 0, never = [], sumRisk = 0;
    if (n < 4) return out;
    for (i = 0; i < n; i++) { e = H[i]; dig[e.x % 10]++; if (e.inRow === 0) free0++; else { bold++; sumRisk += e.inRow / e.free; } if (i) { backN++; if (H[i - 1].traps.indexOf(e.x) >= 0) back++; if (H[i - 1].x % 10 === e.x % 10) same++; } }
    out.push({ k: "nerve", share: bold / n, text: (bold ? "You walked into a guarded row " + times(bold) + " in " + n + " rounds, at average odds of 1 in " + Math.max(1, Math.round(bold / sumRisk)) + " of being caught" : "You never once walked into a guarded row") + ". It ended up pricing one of your lives at " + Math.round(S.M.nerve) + " points." });
    for (i = 1; i < 10; i++) if (dig[i] > dig[best]) best = i; for (i = 0; i < 10; i++) if (!dig[i]) never.push(i);
    out.push({ k: "digit", share: dig[best] / n, text: "Your favourite last digit was " + best + ": " + dig[best] + " of " + n + " picks" + (never.length && never.length <= 4 && n >= 12 ? ". You never took one ending in " + never.join(", ").replace(/, (\d)$/, " or $1") : "") + "." });
    if (backN) out.push({ k: "again", share: same / backN, text: same ? "You took the same last digit twice running " + times(same) + " in " + backN + " chances." : "You never took the same last digit twice running." });
    if (backN) out.push({ k: "echo", share: back / backN, text: back ? "You went straight back onto a number it had just guarded " + times(back) + " in " + backN + " chances." : "You never went straight back onto a number it had just guarded." });
    return out;
  }
  var HX = { TRIES: TRIES, isWord: isWord, BARS: BARS, take: take, resolve: resolve, KEY: KEY, cpAt: cpAt, norm: norm, solve: solve, claim: claim, N: N, LIVES: LIVES, K0: K0, KEVERY: KEVERY, rowOf: rowOf, rowCounts: rowCounts, netSize: netSize, start: start, pick: pick, view: view, canClue: canClue, cluesOf: cluesOf, result: result, read: read, pull: pull, _traps: function (S) { return S.next ? S.next.slice() : []; } };
  root.HX = HX; if (typeof module !== "undefined" && module.exports) module.exports = HX;
})(typeof window !== "undefined" ? window : globalThis);
