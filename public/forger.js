// Dark Post: The Forger, a puzzle for the puzzle room. The rules and the forger himself, and nothing else, so the
// server and the game share one copy. Only the server weighs; the game shows what the server said.
//
// Thirteen gold coins, lettered A to M. One of them is a forgery: heavier or lighter than the rest, nobody says
// which. A fourteenth coin carries the player's own number and is certainly genuine. The player weighs coins on a
// balance, as many as they like on each pan as long as both pans hold the same number, and then accuses one coin,
// saying whether it is heavy or light. Three weighings are enough for a perfect plan, and only just: 13 coins, each
// heavy or light, make 26 possibilities, and three weighings have 27 outcomes. It cannot be done without the
// player's own genuine coin, so the famous answer to the twelve-coin puzzle does not carry over.
//
// The forger is watching. The fake is not chosen in advance: at every weighing the balance shows the result that
// leaves the player the most possibilities still open, always consistent with every result shown before. A plan
// that cannot tell two coins apart therefore never gets lucky, and there is no answer for one player to hand
// another: each player's forger answers their own weighings.
(function (root) {
  var SUSPECTS = 13;          // coins A to M
  var MINE = SUSPECTS;        // the player's own coin, genuine: index 13
  var LETTERS = "ABCDEFGHIJKLM";
  var MAX_WEIGHS = 5;         // after five weighings the player must accuse
  var PAY = { 3: 3, 4: 2, 5: 1 }; // coins for a right accusation after this many weighings (fewer than 3 cannot be right)

  // every possibility: coin c is the fake, and it is heavy (s = 1) or light (s = -1)
  function all() {
    var out = [];
    for (var c = 0; c < SUSPECTS; c++) { out.push({ c: c, s: 1 }); out.push({ c: c, s: -1 }); }
    return out;
  }

  // which pan goes down if this possibility is the truth: "L", "R", or "E" for level
  function tip(h, l, r) {
    if (l.indexOf(h.c) >= 0) return h.s > 0 ? "L" : "R";
    if (r.indexOf(h.c) >= 0) return h.s > 0 ? "R" : "L";
    return "E";
  }

  // the possibilities still open after these weighings: [{ l, r, o }]
  function open(weighs) {
    return all().filter(function (h) {
      return (weighs || []).every(function (w) { return tip(h, w.l, w.r) === w.o; });
    });
  }

  // a weighing the balance accepts: two pans of distinct coins (0 to 13), the same number on each, at least one
  function valid(l, r) {
    if (!Array.isArray(l) || !Array.isArray(r) || !l.length || l.length !== r.length) return false;
    var seen = {};
    return l.concat(r).every(function (c) {
      if (typeof c !== "number" || c !== Math.floor(c) || c < 0 || c > MINE || seen[c]) return false;
      seen[c] = true;
      return true;
    });
  }

  // a small, fixed hash, so the forger breaks a tie the same way every time for the same player and weighing
  function hash(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  // The forger's answer to a weighing: of the three results, the one that leaves the most possibilities open.
  // A tie is broken by the seed, so it cannot be predicted, but reloading the page never changes it.
  function weigh(weighs, l, r, seed) {
    var left = open(weighs), count = { L: 0, R: 0, E: 0 };
    left.forEach(function (h) { count[tip(h, l, r)]++; });
    var best = Math.max(count.L, count.R, count.E);
    var ties = ["L", "R", "E"].filter(function (o) { return count[o] === best; });
    return ties[hash(String(seed) + ":" + weighs.length + ":" + l.join(",") + "|" + r.join(",")) % ties.length];
  }

  // The accusation. Right only if it is the one possibility left: while two remain, the forger takes the other.
  // Returns { right, c, s }: the fake as it turned out, which is the accused coin when right.
  function accuse(weighs, c, s, seed) {
    var left = open(weighs);
    if (left.length === 1 && left[0].c === c && left[0].s === s) return { right: true, c: c, s: s };
    var others = left.filter(function (h) { return !(h.c === c && h.s === s); });
    var pick = others.length ? others[hash(String(seed) + ":accuse") % others.length] : left[0];
    return { right: false, c: pick.c, s: pick.s };
  }

  function pay(weighCount) { return PAY[weighCount] || 0; }
  function name(c) { return c === MINE ? "yours" : LETTERS.charAt(c); }

  var FORGER = { SUSPECTS: SUSPECTS, MINE: MINE, LETTERS: LETTERS, MAX_WEIGHS: MAX_WEIGHS, PAY: PAY,
    all: all, tip: tip, open: open, valid: valid, weigh: weigh, accuse: accuse, pay: pay, name: name };
  root.FORGER = FORGER;
  if (typeof module !== "undefined" && module.exports) module.exports = FORGER;
})(typeof globalThis !== "undefined" ? globalThis : this);
