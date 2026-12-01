// Dark Post, Game 2: The Labyrinth. The rules of one zone, and nothing else, so the server and the game share one copy.
//
// A zone is a square of hedge and path. A player's zone is six squares by six; the Game Master's, the last, is ten
// by ten. Runners come in on the left (in the third row of six, the fifth of ten) and must always be able to reach
// the way out. The way out is a square on the outer edge, wherever the builder puts it, so a runner cannot tell
// which side to make for; until it is moved it is on the right, one row below the way in.
// A zone is kept as one character a square, row by row: "1" is a hedge, "0" is open path; 36 of them, or 100. If
// the way out has been moved, "@" and its row and column follow: "…@05" is a way out in the top right corner of six.
// A trap sits on a square of open path, one to a square, never on the way in or the way out.
(function (root) {
  var N = 6, BIG = 10, ENTRY = 2, EXIT = 3;
  var DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  var DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

  // The run through a zone, as the page that draws it and the server that referees it both need it: how far the
  // lantern reaches (and in fog), how long a step takes to walk, and what each trap costs.
  var RUN = { LIT: 1.9, FOG_LIT: 1, STEP: 130, PIT: 20000, FOG: 40000, SPIN: 25000, DECOY: 30000, GLUE: 30 };

  // Every question about a zone can be asked of a zone of either size. Asked of no zone at all, it is answered
  // for a player's: six squares a side.
  function size(G) { return G ? G.length : N; }
  // the row runners come in on
  function entry(G) { var n = size(G); return n === N ? ENTRY : Math.floor(n / 2) - 1; }
  function isIn(r, c, G) { return r === entry(G) && c === 0; }
  // where the way out is until the builder moves it: on the right, one row below the way in
  function home(G) { return [entry(G) + 1, size(G) - 1]; }
  // where the way out of this zone is, as [row, column]
  function out(G) { return (G && G.out) || home(G); }
  function isOut(r, c, G) { var o = out(G); return r === o[0] && c === o[1]; }
  // may the way out be put on this square? Anywhere on the outer edge but the way in.
  function mayBeOut(r, c, G) { var n = size(G); return r >= 0 && c >= 0 && r < n && c < n && (r === 0 || c === 0 || r === n - 1 || c === n - 1) && !isIn(r, c, G); }
  // which face of the zone an edge square opens on: "T", "B", "L" or "R". A corner opens on the top or the bottom.
  function sideOf(r, c, G) { return r === 0 ? "T" : r === size(G) - 1 ? "B" : c === 0 ? "L" : "R"; }
  function setOut(G, r, c) {
    if (!mayBeOut(r, c, G)) return false;
    var h = home(G);
    if (r === h[0] && c === h[1]) delete G.out; else G.out = [r, c];
    return true;
  }
  function open(G, r, c) { return r >= 0 && c >= 0 && r < G.length && c < G.length && !G[r][c]; }
  function blank(v, n) { var G = []; n = n || N; for (var r = 0; r < n; r++) { G.push([]); for (var c = 0; c < n; c++) G[r].push(v || 0); } return G; }

  var SHAPE = /^([01]+)(?:@(\d)(\d))?$/;
  function parse(s) {
    var m = typeof s === "string" ? SHAPE.exec(s) : null;
    if (!m) return null;
    var n = m[1].length === N * N ? N : m[1].length === BIG * BIG ? BIG : 0;
    if (!n) return null;
    var G = blank(0, n);
    for (var i = 0; i < m[1].length; i++) G[Math.floor(i / n)][i % n] = m[1].charAt(i) === "1" ? 1 : 0;
    if (m[2] !== undefined && !setOut(G, Number(m[2]), Number(m[3]))) return null;
    return G;
  }
  function str(G) { return G.map(function (row) { return row.join(""); }).join("") + (G.out ? "@" + G.out[0] + G.out[1] : ""); }

  // the shortest way from the way in to the way out, as a list of squares, or null if a hedge shuts it
  function route(G) {
    var IN = entry(G), prev = {}, start = IN + ",0", seen = {}, q = [[IN, 0]];
    if (!open(G, IN, 0) || !open(G, out(G)[0], out(G)[1])) return null;
    seen[start] = 1;
    while (q.length) {
      var at = q.shift(), r = at[0], c = at[1];
      if (isOut(r, c, G)) {
        var path = [[r, c]], k = r + "," + c;
        while (prev[k]) { k = prev[k]; path.unshift(k.split(",").map(Number)); }
        return path;
      }
      for (var d = 0; d < 4; d++) {
        var R = r + DIRS[d][0], C = c + DIRS[d][1], key = R + "," + C;
        if (!open(G, R, C) || seen[key]) continue;
        seen[key] = 1; prev[key] = r + "," + c; q.push([R, C]);
      }
    }
    return null;
  }

  function ways(G, r, c) { var n = 0; for (var d = 0; d < 4; d++) if (open(G, r + DIRS[d][0], c + DIRS[d][1])) n++; return n; }
  function deadEnds(G) {
    var n = 0;
    for (var r = 0; r < G.length; r++) for (var c = 0; c < G.length; c++) if (!G[r][c] && !isIn(r, c, G) && !isOut(r, c, G) && ways(G, r, c) === 1) n++;
    return n;
  }

  // Grow the path like a real maze, one square at a time, never joining back onto itself. That gives no short
  // cuts and plenty of false turns that end in a dead end. Null when the way out cannot be joined cleanly.
  function grow(rand, n) {
    var G = blank(1, n), N = G.length, ENTRY = entry(G), EXIT = home(G)[0];
    G[ENTRY][0] = 0;
    // no path may touch another only at a corner: that would look like a gap in the hedge
    function corner(r, c) { return DIAG.some(function (d) { return open(G, r + d[0], c + d[1]) && !open(G, r + d[0], c) && !open(G, r, c + d[1]); }); }
    function ok(r, c) { return r >= 0 && c >= 0 && r < N && c < N && G[r][c] && !isOut(r, c, G) && ways(G, r, c) === 1 && !corner(r, c); }
    var live = [[ENTRY, 0]];
    while (live.length) {
      var i = rand() < 0.6 ? live.length - 1 : Math.floor(rand() * live.length);
      var r = live[i][0], c = live[i][1];
      var next = DIRS.map(function (d) { return [r + d[0], c + d[1]]; }).filter(function (p) { return ok(p[0], p[1]); });
      if (!next.length) { live.splice(i, 1); continue; }
      var p = next[Math.floor(rand() * next.length)];
      G[p[0]][p[1]] = 0; live.push(p);
    }
    if (ways(G, EXIT, N - 1) !== 1 || corner(EXIT, N - 1)) return null;
    G[EXIT][N - 1] = 0;
    return G;
  }

  // ---------- how hard is a zone? ----------
  // Runners are sent through it in the dark and their steps are counted, turning back included. A runner knows
  // only the squares their lantern has shown them (LIT squares around wherever they have stood), never walks into
  // a dead end they can already see, and never walks the same false way twice.
  //   greedy  at every fork takes the way that heads for the way out, as if they knew where it was. They do not
  //           know once a builder may move it, so this is the luckiest guesser a zone will meet.
  //   left, right  keep one hand on the hedge.
  //   wander  takes forks at random: the mean of many runs.
  // A zone that is hard fools all of them.
  var LIT = RUN.LIT;
  function explore(G, pick) {
    var N = G.length, known = {}, visited = {}, stack = [], r = entry(G), c = 0, steps = 0;
    function look(r, c) { for (var R = r - 2; R <= r + 2; R++) for (var C = c - 2; C <= c + 2; C++) if (Math.sqrt((R - r) * (R - r) + (C - c) * (C - c)) <= LIT) known[R + "," + C] = 1; }
    // every way on from this square is known to be hedge: a dead end seen from outside
    function deadSeen(r, c, fr, fc) {
      if (isOut(r, c, G)) return false;
      for (var d = 0; d < 4; d++) {
        var R = r + DIRS[d][0], C = c + DIRS[d][1];
        if ((R === fr && C === fc) || R < 0 || C < 0 || R >= N || C >= N) continue;
        if (!known[R + "," + C] || !G[R][C]) return false;
      }
      return true;
    }
    visited[r + "," + c] = 1; look(r, c);
    for (var guard = 0; guard < N * N * 20; guard++) {
      if (isOut(r, c, G)) return steps;
      var cand = [];
      for (var d = 0; d < 4; d++) {
        var R = r + DIRS[d][0], C = c + DIRS[d][1];
        if (open(G, R, C) && !visited[R + "," + C] && !deadSeen(R, C, r, c)) cand.push([R, C]);
      }
      if (cand.length) { var n = pick(cand); stack.push([r, c]); r = n[0]; c = n[1]; visited[r + "," + c] = 1; look(r, c); }
      else { if (!stack.length) return 999; var b = stack.pop(); r = b[0]; c = b[1]; }
      steps++;
    }
    return 999;
  }
  function byHand(G, hand) {
    var r = entry(G), c = 0, h = 0, steps = 0; // h: which of DIRS the runner faces. They come in facing right.
    for (var guard = 0; guard < G.length * G.length * 20; guard++) {
      if (isOut(r, c, G)) return steps;
      var order = [h + hand, h, h - hand, h + 2], moved = false;
      for (var i = 0; i < 4 && !moved; i++) {
        var o = ((order[i] % 4) + 4) % 4, R = r + DIRS[o][0], C = c + DIRS[o][1];
        if (open(G, R, C)) { r = R; c = C; h = o; steps++; moved = true; }
      }
      if (!moved) return 999;
    }
    return 999;
  }
  function difficulty(G) {
    var P = route(G);
    if (!P) return null;
    var O = out(G);
    function far(p) { return Math.sqrt((p[0] - O[0]) * (p[0] - O[0]) + (p[1] - O[1]) * (p[1] - O[1])); }
    var seed = 12345, total = 0, RUNS = 24;
    function dice() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var i = 0; i < RUNS; i++) total += explore(G, function (cand) { return cand[Math.floor(dice() * cand.length)]; });
    return {
      len: P.length,
      greedy: explore(G, function (cand) { return cand.slice().sort(function (a, b) { return far(a) - far(b); })[0]; }),
      left: byHand(G, -1), right: byHand(G, 1),
      wander: Math.round(total / RUNS * 10) / 10,
    };
  }
  // one number, for choosing between zones: the runner it fools least counts most
  function hardness(d) { return d ? Math.min(d.greedy, d.left, d.right) * 2 + d.greedy + d.wander + d.len * 0.5 : -1; }

  // The hardest of many tries. Squares in `keep` (traps already set) stay open path.
  function generate(rand, keep, tries, n) {
    var best = null, bestScore = -1e9;
    rand = rand || Math.random;
    for (var t = 0; t < (tries || 400); t++) {
      var G = grow(rand, n);
      if (!G) continue;
      if ((keep || []).some(function (x) { return G[x.r][x.c]; })) continue;
      var score = hardness(difficulty(G)) + rand() * 2;
      if (score > bestScore) { bestScore = score; best = G; }
    }
    return best;
  }

  // Is this a zone its builder may keep? `owned` is the list of traps they hold, `side` how many squares a side it
  // must be (a player's is six; left out, either size will do). Returns what is wrong, or "".
  function check(s, traps, owned, side) {
    var G = parse(s);
    if (!G || (side && G.length !== side)) return "That is not a zone.";
    var N = G.length;
    if (G[entry(G)][0] || G[out(G)[0]][out(G)[1]]) return "The way in and the way out stay open.";
    if (!route(G)) return "There is no way through. Clear a hedge.";
    if (!Array.isArray(traps) || traps.length > N * N) return "Those are not traps.";
    var left = (owned || []).slice(), used = {};
    for (var i = 0; i < traps.length; i++) {
      var t = traps[i] || {}, r = t.r, c = t.c;
      if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || c < 0 || r >= N || c >= N) return "A trap is off the zone.";
      if (G[r][c]) return "A trap goes on open path, not in a hedge.";
      if (isIn(r, c, G) || isOut(r, c, G)) return "No trap on the way in or the way out.";
      if (used[r + "," + c]) return "One trap to a square.";
      used[r + "," + c] = 1;
      var at = left.indexOf(t.k);
      if (at < 0) return "You do not have that trap.";
      left.splice(at, 1);
    }
    return "";
  }

  root.MAZE = { N: N, BIG: BIG, ENTRY: ENTRY, EXIT: EXIT, DIRS: DIRS, RUN: RUN, size: size, entry: entry, home: home, isIn: isIn, isOut: isOut, out: out, mayBeOut: mayBeOut, sideOf: sideOf, setOut: setOut, open: open, blank: blank, parse: parse, str: str, route: route, ways: ways, deadEnds: deadEnds, grow: grow, generate: generate, check: check, LIT: LIT, difficulty: difficulty, hardness: hardness };
})(typeof self !== "undefined" ? self : globalThis);
