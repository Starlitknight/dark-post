// Stand-ins: ways of choosing a number, each using only what a player can see.
(function (root) {
  "use strict";
  var HX = root.HX || require("./hundred.js");
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function left(V) { var a = [], i; for (i = V.n; i >= 1; i--) if (!V.burnt[i]) a.push(i); return a; } // highest first
  function weighted(list, w, rand) { var tot = 0, i, r; for (i = 0; i < list.length; i++) tot += w[i]; r = rand() * tot; for (i = 0; i < list.length; i++) { r -= w[i]; if (r <= 0) return list[i]; } return list[list.length - 1]; }
  var P = {
    dice: function (seed) { var rand = rng(seed); return function (V) { var a = left(V); return a[Math.floor(rand() * a.length)]; }; },                                  // any number left, by the roll of a die
    diceTop: function (seed, share) { var rand = rng(seed); return function (V) { var a = left(V), m = Math.max(2, Math.ceil(a.length * share)); return a[Math.floor(rand() * m)]; }; }, // a die, but only over the top share of what is left
    greedy: function () { return function (V) { return left(V)[0]; }; },                                                                                              // always the biggest number left
    under: function () { return function (V) { var a = left(V); return a[Math.min(a.length - 1, V.net)]; }; },                                                        // always the one just under where a net of this size would sit
    dodge: function (seed) { var rand = rng(seed); return function (V) { var a = left(V), last = V.hist.length ? V.hist[V.hist.length - 1].traps : [], i; for (i = 0; i < a.length; i++) if (last.indexOf(a[i]) < 0 && rand() < 0.75) return a[i]; return a[0]; }; }, // the biggest number it did not guard last time
    // reads the counts: weighs each row's worth against its odds, takes the best row, then a number in it by die (or its top, or a pet digit)
    odds: function (seed, life, how, slack) { var rand = rng(seed); life = life === undefined ? 200 : life;
      return function (V) { var a = left(V), rows = {}, best = -1, bv = -1e9, r, u, cells, pets; a.forEach(function (x) { r = HX.rowOf(x); (rows[r] = rows[r] || []).push(x); });
        for (r in rows) { u = HX.pull(rows[r].reduce(function (m, x) { return m + x; }, 0) / rows[r].length, rows[r].length, V.rows ? V.rows[r] : 0, typeof life === "function" ? life(V) : life) + (slack ? (rand() - 0.5) * slack : 0); if (u > bv) { bv = u; best = r; } }
        cells = rows[best]; if (how === true) return cells[0]; if (how === "pet") { pets = cells.filter(function (x) { return x % 10 === 7 || x % 10 === 3; }); if (pets.length && rand() < 0.7) return pets[Math.floor(rand() * pets.length)]; }
        return cells[Math.floor(rand() * cells.length)]; }; },
    staged: function (seed) { return P.odds(seed, function (V) { return V.lives >= 3 ? 80 : V.lives === 2 ? 180 : 600; }); },
    // a person: leans to big numbers, has pet digits, jumps about, flinches after a catch. Each trait can be turned up or down
    person: function (seed, t) {
      var rand = rng(seed); t = t || {}; var greed = t.greed === undefined ? 1.4 : t.greed, pet = t.pet || [7, 3], petW = t.petW === undefined ? 2.2 : t.petW, jump = t.jump === undefined ? 1.6 : t.jump, flinch = t.flinch === undefined ? 0.5 : t.flinch, wild = t.wild === undefined ? 0.15 : t.wild;
      return function (V) {
        var a = left(V), last = V.hist.length ? V.hist[V.hist.length - 1] : null, w, g = last && last.caught ? greed * flinch : greed;
        if (rand() < wild) return a[Math.floor(rand() * a.length)];
        w = a.map(function (x, i) { var r = 1 - i / a.length, v = Math.pow(0.05 + r, g * 2); if (pet.indexOf(x % 10) >= 0) v *= petW; if (x % 10 === 0) v *= 0.6; if (last) { var d = Math.abs(x - last.x); v *= d > 25 ? jump : d < 4 ? 0.5 : 1; if (last.traps.indexOf(x) >= 0) v *= 0.6; } if (V.rows && t.heed) v *= Math.pow(t.heed, Math.min(3, V.rows[HX.rowOf(x)])); return v; });
        return weighted(a, w, rand);
      };
    }
  };
  function play(make, keep) { var S = HX.start(), pl = make, lim = 0, ev; while (!S.over && lim++ < 200) { ev = HX.pick(S, pl(HX.view(S))); if (!ev) break; } var r = HX.result(S); if (keep) r.S = S; return r; }
  var HP = { rng: rng, left: left, P: P, play: play };
  root.HP = HP; if (typeof module !== "undefined" && module.exports) module.exports = HP;
})(typeof window !== "undefined" ? window : globalThis);
