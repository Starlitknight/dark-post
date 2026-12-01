// Dark Post, Game 2. Designs the Game Master's zone: the last of the maze, ten squares by ten, and the hardest.
//   node tools/gm_zone.js            prints the zone, its twelve traps, and what makes it hard
//
// How it is chosen. Many mazes are grown the way players' zones are (one path, never joining itself, so every
// false turn ends in a dead end). For each, the way out is tried on every square of the outer edge that is the
// end of a corridor, and the one kept is the hardest to find for a runner who does not know where it is. The
// square on the right where a way out "should" be is left open: it makes the best decoy there is.
// Then the twelve traps (two of each) are set by rule: some on the true way, where nobody escapes them, and the
// rest where a wrong guess leads.
require("../public/maze.js");
const M = globalThis.MAZE, N = M.BIG;
let seed = Number(process.argv[2]) || 20261201;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const key = (r, c) => r + "," + c;

function tree(G) { // from the way in: each square's parent and depth
  const IN = M.entry(G), prev = {}, depth = {}, q = [[IN, 0]];
  depth[key(IN, 0)] = 0;
  while (q.length) { const [r, c] = q.shift(); for (const d of M.DIRS) { const R = r + d[0], C = c + d[1]; if (M.open(G, R, C) && depth[key(R, C)] === undefined) { depth[key(R, C)] = depth[key(r, c)] + 1; prev[key(R, C)] = [r, c]; q.push([R, C]); } } }
  return { prev, depth };
}
const edge = (r, c) => r === 0 || c === 0 || r === N - 1 || c === N - 1;

let best = null;
for (let t = 0; t < 4000; t++) {
  const G = M.grow(rand, N);
  if (!G) continue;
  const home = M.home(G), leaves = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!G[r][c] && edge(r, c) && !M.isIn(r, c, G) && M.ways(G, r, c) === 1 && !(r === home[0] && c === home[1])) leaves.push([r, c]);
  for (const [r, c] of leaves) {
    if (c === N - 1) continue; // not on the right, where a runner would look first
    M.setOut(G, r, c);
    const d = M.difficulty(G), P = M.route(G);
    // hard to find, long to walk, and with plenty of ways to go wrong
    const score = d.wander + d.len * 1.5 + Math.min(d.greedy, d.left, d.right) * 0.5 + M.deadEnds(G) * 2;
    if (d.len >= 30 && (!best || score > best.score)) best = { score, g: M.str(G), d, dead: M.deadEnds(G) };
    M.setOut(G, home[0], home[1]);
  }
}
const G = M.parse(best.g), P = M.route(G), onWay = new Set(P.map((p) => key(p[0], p[1]))), T = tree(G), home = M.home(G);
// every false way: where it leaves the true way, its squares, its far end
const kids = {}; Object.keys(T.prev).forEach((k) => { const p = key(...T.prev[k]); (kids[p] = kids[p] || []).push(k.split(",").map(Number)); });
function branch(from) { const out = [], q = [from]; while (q.length) { const s = q.shift(); out.push(s); for (const k of kids[key(s[0], s[1])] || []) q.push(k); } return out; }
const branches = [];
P.forEach((p, i) => { for (const k of kids[key(p[0], p[1])] || []) if (!onWay.has(key(k[0], k[1]))) { const sq = branch(k); branches.push({ at: i, first: k, squares: sq, end: sq.slice().sort((a, b) => T.depth[key(b[0], b[1])] - T.depth[key(a[0], a[1])])[0] }); } });
branches.sort((a, b) => b.squares.length - a.squares.length);

const traps = [], used = new Set([key(M.entry(G), 0), key(...M.out(G))]);
const put = (sq, k) => { if (!sq || used.has(key(sq[0], sq[1]))) return false; used.add(key(sq[0], sq[1])); traps.push({ r: sq[0], c: sq[1], k }); return true; };
const along = (f) => { for (let i = Math.round((P.length - 1) * f), j = 0; j < P.length; j++) { const p = P[Math.min(P.length - 2, Math.max(1, i + (j % 2 ? -1 : 1) * Math.ceil(j / 2)))]; if (!used.has(key(p[0], p[1]))) return p; } return null; };
const wayTo = (sq) => { const out = []; let k = sq; while (k && !onWay.has(key(k[0], k[1]))) { out.unshift(k); k = T.prev[key(k[0], k[1])]; } return out; }; // the false way's squares, from the true way to this one
// the decoys: where a way out "should" be, on the right; and the end of a corridor on another face, far from the real one
const O = M.out(G), far = (p) => Math.hypot(p[0] - O[0], p[1] - O[1]);
const fakeEnds = []; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!G[r][c] && edge(r, c) && M.ways(G, r, c) === 1 && !M.isIn(r, c, G) && !M.isOut(r, c, G) && !(r === home[0] && c === home[1])) fakeEnds.push([r, c]);
put(home, "decoy");
const decoy2 = fakeEnds.filter((p) => M.sideOf(p[0], p[1], G) !== M.sideOf(home[0], home[1], G)).sort((a, b) => far(b) - far(a))[0] || fakeEnds[0];
put(decoy2, "decoy");
// on the true way, where nobody escapes them: glue early, a pitfall, fog through the middle, a spinner near the end
put(along(0.1), "glue"); put(along(0.3), "pit"); put(along(0.5), "fog"); put(along(0.72), "spin");
// trapdoors, which send a runner back to the way in: at the far end of the longest false way (for the runner who
// walks a dead end all the way down), and two squares into the last false way before the way out (the cruel one)
const plain = branches.filter((b) => !b.squares.some((s) => used.has(key(s[0], s[1]))));
put(plain[0] && plain[0].end, "door") || put(along(0.35), "door");
const late = plain.filter((b) => b !== plain[0] && b.squares.length >= 2).sort((a, b) => b.at - a.at)[0];
put(late && (wayTo(late.end)[1] || late.end), "door") || put(plain[1] && plain[1].end, "door") || put(along(0.8), "door");
// and a wrong guess costs something: a trap in the mouth of each of the biggest false ways still without one.
// Fog first, in the earliest of them, so a wrong first turn is made half blind.
const empty = () => branches.filter((b) => !b.squares.some((s) => used.has(key(s[0], s[1]))) || !used.has(key(b.first[0], b.first[1])) && b.squares.length > 2);
const mouths = branches.filter((b) => !used.has(key(b.first[0], b.first[1])) && b.squares.length >= 2);
const first = mouths.slice().sort((a, b) => a.at - b.at)[0];
put(first && first.first, "fog") || put(along(0.2), "fog");
for (const k of ["pit", "spin", "glue"]) { const b = mouths.find((m) => !used.has(key(m.first[0], m.first[1]))); put(b && b.first, k) || put(along(k === "pit" ? 0.4 : k === "spin" ? 0.85 : 0.92), k); }

const wrong = M.check(best.g, traps, Object.keys({ glue: 1, pit: 1, fog: 1, spin: 1, decoy: 1, door: 1 }).flatMap((k) => [k, k]));
const MARK = { glue: "g", pit: "p", fog: "f", spin: "s", decoy: "D", door: "T" };
console.log("zone  " + best.g);
console.log("traps " + JSON.stringify(traps));
console.log("check " + (wrong || "ok") + " | traps " + traps.length + " | way through " + P.length + " squares | dead ends " + best.dead + " | false ways " + branches.length + " | steps for a runner who does not know the way out: about " + Math.round(best.d.wander) + " (greedy " + best.d.greedy + ", left hand " + best.d.left + ", right hand " + best.d.right + ")");
console.log("on the true way: " + traps.filter((t) => onWay.has(key(t.r, t.c))).map((t) => t.k).join(", "));
for (let r = 0; r < N; r++) { let line = ""; for (let c = 0; c < N; c++) { const t = traps.find((x) => x.r === r && x.c === c); line += G[r][c] ? "██" : t ? MARK[t.k] + " " : M.isIn(r, c, G) ? "> " : M.isOut(r, c, G) ? "X " : onWay.has(key(r, c)) ? "· " : "  "; } console.log("   " + line); }
