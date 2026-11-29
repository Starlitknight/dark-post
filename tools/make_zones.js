// Dark Post, Game 2: The Labyrinth. Makes the stock of hard zones the server hands out (src/zones.js).
//
// It grows a few million zones, sends runners through each in the dark (the scoring is MAZE.difficulty in
// public/maze.js), and keeps only the ones that fool every kind of runner. Run it again to make a fresh stock:
//   node tools/make_zones.js [tries]
const fs = require("fs"), path = require("path");
require("../public/maze.js");
const M = globalThis.MAZE, N = M.N;
const TRIES = +process.argv[2] || 3000000;

// what counts as hard: steps for a runner who heads for the way out, for the two who follow a hedge, for one who wanders
const BAR = { greedy: 22, hand: 16, wander: 18, len: 11 };

const seen = new Set();
const turned = (s) => s.split("").reverse().join(""); // half a turn: the way in and the way out change places
for (let i = 0; i < TRIES; i++) { const G = M.grow(Math.random); if (!G) continue; const s = M.str(G); seen.add(s); seen.add(turned(s)); }

// no path may touch another only at a corner (it reads as a gap in the hedge)
const corner = (G, r, c) => [[-1, -1], [-1, 1], [1, -1], [1, 1]].some((d) => M.open(G, r + d[0], c + d[1]) && !M.open(G, r + d[0], c) && !M.open(G, r, c + d[1]));
const zones = [];
for (const s of seen) {
  const G = M.parse(s);
  let bad = false;
  for (let r = 0; r < N && !bad; r++) for (let c = 0; c < N; c++) if (!G[r][c] && corner(G, r, c)) { bad = true; break; }
  if (bad) continue;
  const d = M.difficulty(G);
  if (!d || d.greedy < BAR.greedy || Math.min(d.left, d.right) < BAR.hand || d.wander < BAR.wander || d.len < BAR.len) continue;
  zones.push({ s, d });
}
zones.sort((a, b) => (a.s < b.s ? -1 : 1));
const mean = (f) => Math.round(zones.reduce((t, z) => t + f(z.d), 0) / zones.length * 10) / 10;
const out =
  "// Dark Post, Game 2: The Labyrinth. The stock of hard zones a player's first layout is drawn from.\n" +
  "// Made by tools/make_zones.js; do not edit by hand. Kept on the server so no player can read the stock.\n" +
  "// " + zones.length + " zones. Each one was run in the dark by four kinds of runner (see MAZE.difficulty): one who heads for the way\n" +
  "// out needs " + BAR.greedy + " steps or more, one who follows a hedge " + BAR.hand + " or more, one who wanders " + BAR.wander + " or more, and the true way is at least " + BAR.len + " squares.\n" +
  "// On average here: " + mean((d) => d.greedy) + " steps heading for the way out, " + mean((d) => d.wander) + " wandering, a true way of " + mean((d) => d.len) + " squares.\n" +
  "// Each entry: the zone, then how hard it is (MAZE.hardness), so the server can deal the hardest without working it out again.\n" +
  "export const ZONES = [\n" + zones.map((z) => '  ["' + z.s + '", ' + M.hardness(z.d) + "],").join("\n") + "\n];\n";
fs.writeFileSync(path.join(__dirname, "../src/zones.js"), out);
console.log(seen.size, "distinct zones grown;", zones.length, "are hard enough. Mean steps heading for the way out:", mean((d) => d.greedy), "| wandering:", mean((d) => d.wander), "| true way:", mean((d) => d.len));
