// Dark Post: the casino in the betting room. The rules and the odds of its three games, and nothing else, so the
// server and the game share one copy. Only the server spins, draws and deals; the game shows what the server did.
//
//   roulette   one zero and thirty-six numbers. Even chances pay 1 to 1, a dozen 2 to 1, one number 35 to 1.
//   slots      three reels, one coin a pull. Three alike pay from 4 coins to the jackpot of 25; two cherries pay 2.
//   blackjack  one deck, shuffled for every hand. The dealer stands on 17. Blackjack pays 3 to 2.
//
// These are a casino's odds: the house keeps a little of every game (about 2.7% at roulette, 7% at the slots and
// 1 to 2% at blackjack), so over time the house wins.
(function (root) {
  var MAX_STAKE = 3;   // coins on one play
  var PER_DAY = 10;    // plays a player may make in a day, across all three games
  var SLOT_STAKE = 1;  // the slot machine takes this and no more, so its jackpot is the most a pull can pay

  // ---------- roulette ----------
  var RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
  // the numbers in the order they sit round the wheel
  var WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  function colour(n) { return n === 0 ? "green" : RED.indexOf(n) >= 0 ? "red" : "black"; }
  // what can be bet on: its name, what it pays for each coin (on top of the coin itself), and the most that may go on it
  var BETS = {
    red: { name: "Red", pays: 1 }, black: { name: "Black", pays: 1 },
    odd: { name: "Odd", pays: 1 }, even: { name: "Even", pays: 1 },
    low: { name: "1 to 18", pays: 1 }, high: { name: "19 to 36", pays: 1 },
    d1: { name: "1 to 12", pays: 2 }, d2: { name: "13 to 24", pays: 2 }, d3: { name: "25 to 36", pays: 2 },
    n: { name: "One number", pays: 35, max: 1 },
  };
  // "red", "d2", or "n:17" for one number. Returns { kind, n, name, pays, max } or null.
  function bet(text) {
    text = String(text || "");
    if (text.slice(0, 2) === "n:") {
      var n = Number(text.slice(2));
      if (!/^\d{1,2}$/.test(text.slice(2)) || n < 0 || n > 36) return null;
      return { kind: "n", n: n, name: "Number " + n, pays: BETS.n.pays, max: BETS.n.max };
    }
    var b = BETS[text];
    return b && text !== "n" ? { kind: text, n: -1, name: b.name, pays: b.pays, max: MAX_STAKE } : null;
  }
  // does this bet win when the ball lands on n? Zero beats everything but a bet on zero itself.
  function wins(b, n) {
    if (b.kind === "n") return b.n === n;
    if (n === 0) return false;
    if (b.kind === "red" || b.kind === "black") return colour(n) === b.kind;
    if (b.kind === "odd") return n % 2 === 1;
    if (b.kind === "even") return n % 2 === 0;
    if (b.kind === "low") return n <= 18;
    if (b.kind === "high") return n >= 19;
    if (b.kind === "d1") return n <= 12;
    if (b.kind === "d2") return n >= 13 && n <= 24;
    if (b.kind === "d3") return n >= 25;
    return false;
  }

  // ---------- slots ----------
  // Each reel stops on one of these, with these chances out of a hundred.
  var SYMBOLS = [
    { k: "cherry", name: "Cherry", weight: 32 },
    { k: "lemon", name: "Lemon", weight: 38 },
    { k: "bell", name: "Bell", weight: 15 },
    { k: "bar", name: "Bar", weight: 10 },
    { k: "seven", name: "Seven", weight: 5 },
  ];
  // what a line pays, in coins, for the one coin a pull costs (that coin included). Three sevens are the jackpot.
  // With the chances above the machine gives back 93 coins of every 100, and a pull in three or four pays something.
  var LINES = [
    { k: "seven", name: "Three sevens", x: 25 },
    { k: "bar", name: "Three bars", x: 15 },
    { k: "bell", name: "Three bells", x: 10 },
    { k: "lemon", name: "Three lemons", x: 6 },
    { k: "cherry", name: "Three cherries", x: 4 },
    { k: "cherry2", name: "Two cherries", x: 2 },
  ];
  function symbolAt(roll) { // roll: 0..99
    var acc = 0;
    for (var i = 0; i < SYMBOLS.length; i++) { acc += SYMBOLS[i].weight; if (roll < acc) return SYMBOLS[i].k; }
    return SYMBOLS[0].k;
  }
  function line(reels) {
    if (reels[0] === reels[1] && reels[1] === reels[2]) { for (var i = 0; i < LINES.length; i++) if (LINES[i].k === reels[0]) return LINES[i]; }
    var cherries = reels.filter(function (s) { return s === "cherry"; }).length;
    return cherries === 2 ? LINES[LINES.length - 1] : null;
  }
  // what the machine gives back of every coin, over a long time
  function slotsReturn() {
    var total = 0;
    SYMBOLS.forEach(function (a) { SYMBOLS.forEach(function (b) { SYMBOLS.forEach(function (c) {
      var l = line([a.k, b.k, c.k]);
      if (l) total += (a.weight / 100) * (b.weight / 100) * (c.weight / 100) * l.x;
    }); }); });
    return total;
  }

  // ---------- blackjack ----------
  // A card is two letters: its rank (A 2 3 4 5 6 7 8 9 T J Q K) and its suit (S H D C).
  var RANKS = "A23456789TJQK", SUITS = "SHDC";
  function deck() { var d = []; for (var s = 0; s < 4; s++) for (var r = 0; r < 13; r++) d.push(RANKS.charAt(r) + SUITS.charAt(s)); return d; }
  // the best total of a hand, and whether an ace in it still counts eleven
  function total(cards) {
    var sum = 0, aces = 0;
    cards.forEach(function (c) { var r = c.charAt(0); if (r === "A") { aces++; sum += 11; } else sum += "TJQK".indexOf(r) >= 0 ? 10 : Number(r); });
    while (sum > 21 && aces) { sum -= 10; aces--; }
    return { total: sum, soft: aces > 0 };
  }
  function natural(cards) { return cards.length === 2 && total(cards).total === 21; }
  // what comes back to the player when a hand ends, the stake included: blackjack pays 3 to 2, in whole coins
  function bjPaid(result, stake) {
    return result === "blackjack" ? stake + Math.floor(stake * 3 / 2) : result === "win" ? stake * 2 : result === "push" ? stake : 0;
  }
  // how a finished hand came out for the player
  function bjResult(player, dealer) {
    var p = total(player).total, d = total(dealer).total, pn = natural(player), dn = natural(dealer);
    if (p > 21) return "bust";
    if (pn && dn) return "push";
    if (pn) return "blackjack";
    if (dn) return "lose";
    if (d > 21) return "win";
    return p > d ? "win" : p < d ? "lose" : "push";
  }

  root.DP_CASINO = {
    MAX_STAKE: MAX_STAKE, PER_DAY: PER_DAY, SLOT_STAKE: SLOT_STAKE, JACKPOT: LINES[0].x * SLOT_STAKE,
    RED: RED, WHEEL: WHEEL, BETS: BETS, colour: colour, bet: bet, wins: wins,
    SYMBOLS: SYMBOLS, LINES: LINES, symbolAt: symbolAt, line: line, slotsReturn: slotsReturn,
    deck: deck, total: total, natural: natural, bjPaid: bjPaid, bjResult: bjResult,
  };
})(typeof self !== "undefined" ? self : globalThis);
