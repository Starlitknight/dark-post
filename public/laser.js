// Dark Post · The Laser Vault: the rules. A dark vault of N by N tiles hides K mirrors, each "/" or "\". A laser fired
// in from any of the 4N emitters on the edge travels straight, bounces off every mirror it meets, and comes out at some
// emitter (perhaps the one it went in at). Only the way in and the way out are shown. The player places K mirrors where
// they think they are, and cracks the vault once. An answer is right when it sends every beam the same way the real
// mirrors do, so two layouts nobody could tell apart both count.
//
//   LASER.make(seed)              -> { n, k, mirrors: [{ r, c, t: "/" | "\\" }] }  a fair vault (every mirror is reachable)
//   LASER.fire(mirrors, port, n)  -> { out: port, path: [[r, c], ...] }
//   LASER.port(i, n)              -> { side: "T" | "R" | "B" | "L", at }           emitters 0..4n-1, clockwise from top-left
//   LASER.same(a, b, n)           -> true when two layouts send every beam the same way
//   LASER.pay(shots)              -> coins for a right answer after that many shots
(function (root) {
  "use strict";
  var N = 8, K = 7;
  // 32 turrets make 16 lasers, so firing every one takes exactly 16 shots and pays 1. A perfect reasoner pins the
  // vault in about 11 (SAT-checked over random vaults: p25 10, median 11, p75 13).
  var TIERS = [[11, 8], [13, 5], [15, 3], [Infinity, 1]];
  // Three vaults a day, each bigger. Coins by shots for each one cracked, and a bonus for cracking all three.
  // Firing every laser takes 10, 12 and 16 shots; a perfect reasoner needs about 5, 7 and 11 (SAT-checked medians).
  var LEVELS = [
    { n: 5, k: 3, tiers: [[5, 3], [7, 2], [Infinity, 1]] },
    { n: 6, k: 4, tiers: [[7, 5], [9, 3], [11, 2], [Infinity, 1]] },
    { n: 8, k: 7, tiers: TIERS },
  ];
  var BONUS = 5;

  function port(i, n) {
    n = n || N;
    var s = Math.floor(i / n), at = i % n;
    return { side: "TRBL".charAt(s), at: at };
  }
  // where a beam from emitter i starts (just outside the vault) and which way it goes
  function start(i, n) {
    var p = port(i, n);
    if (p.side === "T") return { r: -1, c: p.at, dr: 1, dc: 0 };
    if (p.side === "R") return { r: p.at, c: n, dr: 0, dc: -1 };
    if (p.side === "B") return { r: n, c: n - 1 - p.at, dr: -1, dc: 0 };
    return { r: n - 1 - p.at, c: -1, dr: 0, dc: 1 };
  }
  // the emitter at a spot just outside the vault
  function portAt(r, c, n) {
    if (r < 0) return c;
    if (c >= n) return n + r;
    if (r >= n) return 2 * n + (n - 1 - c);
    return 3 * n + (n - 1 - r);
  }
  function grid(mirrors) { var g = {}; mirrors.forEach(function (m) { g[m.r + "," + m.c] = m.t; }); return g; }
  function fire(mirrors, i, n) {
    n = n || N;
    var g = mirrors.g || grid(mirrors), b = start(i, n), r = b.r, c = b.c, dr = b.dr, dc = b.dc, path = [], hits = [];
    for (var step = 0; step < 4 * n * n + 8; step++) {
      r += dr; c += dc;
      if (r < 0 || c < 0 || r >= n || c >= n) return { out: portAt(r, c, n), path: path, hits: hits };
      path.push([r, c]);
      var t = g[r + "," + c];
      if (t === "/") { var x = dr; dr = -dc; dc = -x; hits.push(r + "," + c); }
      else if (t === "\\") { var y = dr; dr = dc; dc = y; hits.push(r + "," + c); }
    }
    return { out: -1, path: path, hits: hits }; // cannot happen: a beam from outside always comes out
  }
  function table(mirrors, n) { n = n || N; var m = { g: grid(mirrors) }, out = []; for (var i = 0; i < 4 * n; i++) out.push(fire(m, i, n).out); return out; }
  function same(a, b, n) { var x = table(a, n), y = table(b, n); for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false; return true; }
  // a small, steady random source, so a vault can be dealt again from its number
  function rng(seed) { var a = (seed >>> 0) || 1; return function () { a = (a + 0x6d2b79f5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // A fair vault: every mirror is struck by at least two different beams, and no two mirrors touch side by side
  // (touching mirrors make knots nobody can read).
  function make(seed, n, k) {
    n = n || N; k = k || K;
    var rand = rng(seed);
    for (var tries = 0; tries < 5000; tries++) {
      var cells = [], used = {};
      while (cells.length < k) {
        var r = Math.floor(rand() * n), c = Math.floor(rand() * n), key = r + "," + c;
        if (used[key]) continue;
        var touch = cells.some(function (m) { return Math.abs(m.r - r) + Math.abs(m.c - c) === 1; });
        if (touch) continue;
        used[key] = 1; cells.push({ r: r, c: c, t: rand() < 0.5 ? "/" : "\\" });
      }
      var m = { g: grid(cells) }, struck = {};
      for (var i = 0; i < 4 * n; i++) fire(m, i, n).hits.forEach(function (h) { struck[h] = (struck[h] || 0) + 1; });
      if (cells.every(function (x) { return (struck[x.r + "," + x.c] || 0) >= 2; })) return { n: n, k: k, mirrors: cells };
    }
    return { n: n, k: k, mirrors: cells };
  }
  function pay(shots, tiers) { tiers = tiers || TIERS; for (var i = 0; i < tiers.length; i++) if (shots <= tiers[i][0]) return tiers[i][1]; return 1; }

  var api = { N: N, K: K, TIERS: TIERS, LEVELS: LEVELS, BONUS: BONUS, port: port, start: start, fire: fire, table: table, same: same, make: make, pay: pay, rng: rng };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.LASER = api;
})(typeof window !== "undefined" ? window : globalThis);
