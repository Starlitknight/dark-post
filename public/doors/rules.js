// Dark Post · Game 4, Ten Doors: what a player may know of the rules, for the page to draw and to word things.
// The game itself is not in here. Every flip, card, tile, box, puzzle and count is decided on the server
// (src/doors.js, which is never sent to a page): this file can be read by anyone, and gives nothing away.
// tests/doors_rules.mjs checks that every number here is the server's own.
(function (root) {
  "use strict";
  var D = { START: 10, FLOORS: 10, SLOTS: 3, KEY: 15, RIVAL: 3 };
  // What the winners keep: 1st, 2nd, 3rd. Everyone else must return the coins they won in this game.
  D.PRIZES = [5, 3, 1];

  // chip: the label on a door card, one line or two
  D.FAMILIES = {
    gold: { name: "Safe", chip: ["Safe", "Small win"], color: "#F2C230" },
    green: { name: "Safe", chip: ["Safe", "Small win"], color: "#7FCB6A" },
    blue: { name: "Gamble", chip: ["Gamble"], color: "#6EA8FF" },
    red: { name: "High risk", chip: ["High risk", "High pay"], color: "#F0564B" },
    mystery: { name: "Surprise", chip: ["Surprise"], color: "#BDBDBD" },
    final: { name: "Last door", chip: [], color: "#E0B040" },
  };
  // Every kind of door, in plain words, and short.
  //   family: the colour (how risky) · type: what sort of game · how: the rule, for the card on the door
  //   short: one line, for the list under the map · win / lose: the most it can pay or cost · shared: other players decide the result
  D.KINDS = {
    croupier: { family: "blue", name: "Coin Flip", type: "Luck game",
      how: "Bet coins. Guess heads or tails. Right: your bet doubles, and you can flip again (3 flips at most). Wrong: you lose your bet.",
      short: "Guess heads or tails. Right: your bet doubles.", win: "2×, 4× or 8× your bet", lose: "your bet" },
    hightable: { family: "red", name: "High or Low", type: "Card game",
      how: "Is the next card higher or lower? Each right guess wins more: HIGH_LADDER. Stop any time. One wrong guess: you lose HIGH_BUY.",
      short: "Is the next card higher or lower? Stop any time.", win: "up to +HIGH_TOP", lose: "−HIGH_BUY" },
    gallery: { family: "red", name: "Trap Tiles", type: "Luck game",
      how: "6 tiles. 1 is a trap. Each safe tile pays more: HALL_PAYS. Stop any time. Hit the trap: you win nothing and lose HALL_TOLL.",
      short: "6 tiles, 1 trap. Each safe tile pays more. Stop any time.", win: "up to +HALL_TOP", lose: "−HALL_TOLL" },
    ace: { family: "red", name: "Find the Ace", type: "Card game",
      how: "5 cards. 1 is the ace. Pick a card. The dealer turns over 2 wrong cards. Then you may switch. Find the ace: +ACE_WIN. Miss: −ACE_COST.",
      short: "Find the ace among 5 cards. You get one chance to switch.", win: "+ACE_WIN", lose: "−ACE_COST" },
    locksmith: { family: "blue", name: "Lock Puzzle", type: "Puzzle",
      how: "Bet 1, 3 or 5 coins. Then solve a puzzle against the clock. Solve it: you win your bet. Fail: you lose it.",
      short: "Bet first. Then solve a timed puzzle.", win: "+1, +3 or +5", lose: "your bet" },
    sticks: { family: "blue", name: "Last Stick", type: "Brain game",
      how: "You and the Butler take 1, 2 or 3 sticks in turn. Whoever takes the last stick loses. Win: +STICK_WIN. Lose: −STICK_LOSE.",
      short: "Take 1, 2 or 3 sticks in turn. Do not take the last one.", win: "+STICK_WIN", lose: "−STICK_LOSE" },
    count: { family: "blue", name: "Crowd Guess", type: "Other players", shared: true,
      how: "Guess how many players pick this door. Count yourself. Exactly right: +8. One away: +3. Anything else: −1.",
      short: "Guess how many players pick this door.", win: "+8", lose: "−1" },
    broker: { family: "green", name: "Shop", type: "Shop",
      how: "Buy items that help you later. You can carry SLOTS_N. There are 2 shops: behind SHOP_DOORS.",
      short: "Buy items that help you later. The 2 shops: SHOP_DOORS.", win: "items", lose: "nothing" },
    parlour: { family: "green", name: "Safe Room", type: "Rest",
      how: "No risk here. Take REST_COINS coins. Or take a Double: at your next door, anything you win or lose is doubled.",
      short: "No risk here. REST_COINS coins, or double your next win or loss.", win: "+REST_COINS, or a Double", lose: "nothing" },
    mystery: { family: "mystery", name: "Mystery", type: "Surprise",
      how: "Nobody knows what is behind this door. It can be good or bad. You always get a choice.",
      short: "A surprise. Good or bad. You always get a choice.", win: "?", lose: "?" },
    boxes: { family: "gold", name: "Five Boxes", type: "Bluff game",
      how: "5 boxes hold BOX_VALUES coins. Pick one. The Banker looks inside and says what it holds. He may lie. Believe him: you get what he said. Call him a liar: if he lied, you get all of it. If he told the truth, you get nothing.",
      short: "The Banker says what is in your box. He may lie. Believe him, or call him a liar.", win: "up to +BOX_TOP", lose: "nothing" },
    final: { family: "final", name: "Last Door", type: "Secret bid",
      how: "One key, worth KEY_N coins. Everyone bids in secret. The highest bid wins the key. But everyone pays half of their own bid.",
      short: "A secret bid for a key worth KEY_N. Everyone pays half their bid.", win: "+KEY_N", lose: "half your bid" },
  };
  // Items, sold in the two shops. once: used up at the next door that pays or costs coins · hold: cannot be thrown away
  D.INSURE = { at: 5, pays: 12 };
  D.BET = { at: 30, win: 6, lose: 3 };
  D.PAPERS = {
    double: { name: "Double", cost: 1, once: true, text: "At your next door, anything you win or lose is doubled." },
    cushion: { name: "Half Loss", cost: 1, once: true, text: "At your next door, if you lose coins, you lose only half." },
    die: { name: "Lucky Coin", cost: 2, text: "In Coin Flip you win 6 flips out of 10, not 5." },
    key: { name: "Second Chance", cost: 2, text: "In Lock Puzzle, your first wrong answer costs you nothing." },
    interest: { name: "Interest", cost: 1, text: "At the end you get 1 extra coin for every 5 coins you have. 5 extra at most." },
    insurance: { name: "Insurance", cost: 3, text: "If you finish with INS_AT coins or fewer, you get INS_PAYS coins." },
    iou: { name: "Loan", cost: 0, hold: true, text: "You get 8 coins now. You pay back 10 coins at the end." },
    slip: { name: "BET_AT Coin Bet", cost: 0, hold: true, text: "If you finish with BET_AT coins or more, you get BET_WIN more. If not, you lose BET_LOSE." },
  };
  D.PAPER_IDS = Object.keys(D.PAPERS);

  // ---------- for the drawing only: the grain of the paper map, the dust in a room ----------
  function rng(seed) {
    var a = seed >>> 0;
    return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  D.rng = rng; D.hash = hash;

  // ---------- the map: the same for every player, and no secret ----------
  // Ten rows of 3, 4, 3, 4... doors. From any door, two doors in the row above are in reach.
  var UP34 = [[0, 1], [1, 2], [2, 3]], UP43 = [[0, 1], [0, 1], [1, 2], [1, 2]];
  // the doors in reach in the row above (floor -1 is the entrance: all of the first row)
  D.reach = function (map, floor, door) {
    if (floor < 0) return map.floors[0].map(function (_, i) { return i; });
    if (floor >= map.floors.length - 1) return [];
    return (map.floors[floor].length === 3 ? UP34 : UP43)[door].slice();
  };

  // ---------- what the page needs to word a choice (the server checks every one of them again) ----------
  D.has = function (p, id) { return p.papers.indexOf(id) >= 0; };
  D.canBuy = function (p, id) {
    var paper = D.PAPERS[id];
    if (!paper) return "No such item.";
    if (D.has(p, id)) return "You have this.";
    if (p.papers.length >= D.SLOTS) return "You already carry " + D.SLOTS + " items.";
    if (p.purse < paper.cost) return "Not enough coins.";
    return "";
  };
  // With a Double on, a loss is doubled too: what a game costs to enter (or the most that may be bet) must cover it.
  D.need = function (cost, m) { return cost * (m && m.x2 ? 2 : 1); };
  D.RIDES = 3;
  D.croupier = { pile: function (stake, wins) { return stake * Math.pow(2, wins); } };
  D.HIGH = { buy: 4, ladder: [3, 7, 12, 18], cards: 5, names: ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"] };
  D.ACE = { cards: 5, shown: 2, win: 12, cost: 3 };
  D.BOXES = { values: [1, 2, 3, 5, 8], shown: 2 };
  D.STICKS = { take: 3, win: 4, lose: 2 };
  D.REST = { coins: 2 };
  D.GUARD = { most: 10, each: 0.08 };
  D.SCALE = { light: 6, heavy: 3 };
  D.WHISPER = { cost: 2 };
  D.SATCHEL = { coins: 3, items: 2 };
  D.mystery = {
    // the guard: how likely he is to wake when so many coins are taken (the page shows it before the player chooses)
    wakes: function (take) { return Math.min(1, D.GUARD.each * take); },
    canTake: function (p, id) { return D.has(p, id) ? "You have this." : p.papers.length >= D.SLOTS ? "You already carry " + D.SLOTS + " items." : ""; },
  };
  D.HALL = { pays: [2, 3, 4, 5, 6], plates: 6, toll: 3 };
  D.hall = { sum: function (k) { for (var s = 0, i = 0; i < k; i++) s += D.HALL.pays[i]; return s; } };
  D.WAGERS = [1, 3, 5];
  // Notes: anyone leaving Crowd Guess may leave one line on the door for those who come later. It need not be true.
  D.NOTES = { count: [{ text: "Guess 3." }, { text: "Guess 6." }] };
  // where the two shops are, by row (the rows themselves are shuffled, so this says nothing more than the map does)
  var SHOP_ROWS = [0, 5];

  // the numbers in the words on the doors and the items come from the rules themselves
  (function () {
    var fill = {
      HIGH_LADDER: D.HIGH.ladder.map(function (x) { return "+" + x; }).join(", "), HIGH_BUY: D.HIGH.buy, HIGH_TOP: D.HIGH.ladder[D.HIGH.ladder.length - 1],
      HALL_PAYS: D.HALL.pays.join(", "), HALL_TOLL: D.HALL.toll, HALL_TOP: D.hall.sum(D.HALL.pays.length),
      SLOTS_N: D.SLOTS, SHOP_DOORS: SHOP_ROWS.map(function (i) { return "door " + (i + 1); }).join(" and "),
      ACE_WIN: D.ACE.win, ACE_COST: D.ACE.cost, STICK_WIN: D.STICKS.win, STICK_LOSE: D.STICKS.lose,
      REST_COINS: D.REST.coins, KEY_N: D.KEY,
      BOX_VALUES: D.BOXES.values.slice(0, -1).join(", ") + " and " + D.BOXES.values[D.BOXES.values.length - 1], BOX_TOP: Math.max.apply(null, D.BOXES.values),
      INS_AT: D.INSURE.at, INS_PAYS: D.INSURE.pays, BET_AT: D.BET.at, BET_WIN: D.BET.win, BET_LOSE: D.BET.lose,
    };
    var put = function (o, fields) { fields.forEach(function (f) { o[f] = o[f].replace(/[A-Z]+_[A-Z]+/g, function (w) { return fill[w] != null ? fill[w] : w; }); }); };
    Object.keys(D.KINDS).forEach(function (k) { put(D.KINDS[k], ["name", "how", "short", "win", "lose"]); });
    Object.keys(D.PAPERS).forEach(function (k) { put(D.PAPERS[k], ["name", "text"]); });
  })();

  root.DP_DOORS = D;
})(typeof self !== "undefined" ? self : globalThis);
