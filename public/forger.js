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
// Each player has their own fake, fixed from the start: which coin, and heavy or light, is chosen from the puzzle's
// secret salt and the player's number. The balance tells the truth. A sound plan always finds the fake; a guess
// can get lucky. No player can hand another the answer, because their fakes differ.
(function (root) {
  var SUSPECTS = 13;          // coins A to M
  var MINE = SUSPECTS;        // the player's own coin, genuine: index 13
  var LETTERS = "ABCDEFGHIJKLM";
  var MAX_WEIGHS = 6;         // after six weighings the player must accuse
  var PAY = { 3: 5, 4: 3, 5: 2, 6: 1 }; // coins for a right accusation after this many weighings (a lucky one after fewer pays 5)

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

  // This player's fake: fixed by the seed, the same on every reload.
  function fake(seed) { var h = all(); return h[hash(String(seed) + ":fake") % h.length]; }

  // The balance's answer to a weighing: the truth about this player's fake.
  function weigh(weighs, l, r, seed) { return tip(fake(seed), l, r); }

  // The accusation. Right if it names the fake and its weight. Returns { right, c, s }: the fake itself.
  function accuse(weighs, c, s, seed) {
    var f = fake(seed);
    return { right: f.c === c && f.s === s, c: f.c, s: f.s };
  }

  function pay(weighCount) { return weighCount < 3 ? PAY[3] : PAY[weighCount] || 0; }
  function name(c) { return c === MINE ? "yours" : LETTERS.charAt(c); }

  var FORGER = { SUSPECTS: SUSPECTS, MINE: MINE, LETTERS: LETTERS, MAX_WEIGHS: MAX_WEIGHS, PAY: PAY,
    all: all, tip: tip, open: open, fake: fake, valid: valid, weigh: weigh, accuse: accuse, pay: pay, name: name };
  root.FORGER = FORGER;
  if (typeof module !== "undefined" && module.exports) module.exports = FORGER;
})(typeof globalThis !== "undefined" ? globalThis : this);
