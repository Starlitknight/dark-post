// Dark Post · Game 4, Ten Doors: the rules, and they stay on the server. Nothing in this file is sent to a player's
// page: the page has its own short copy of what a player may know (public/doors/rules.js), and asks the server for
// everything that happens behind a door. Ten rows of doors, then the last door, where the GameMaster waits.
// Everyone starts with 10 coins. Behind each door is a game. The colour of a door says how risky it is:
//   gold, green  safe: coins cannot be lost here, but the wins are small
//   blue         a gamble
//   red          high risk, high pay
//   grey         a surprise: nobody knows what is inside until the door is open
// The game is played alone and in a player's own time. Nothing behind a door waits on another player: the doors
// that depend on other players save the choice and settle together at the end. The three richest win and keep
// +5, +3 and +1 coin. Everyone else must return the coins they won. The two poorest are out.
// No DOM in here. The House (the first player's rival) plays with the same functions as the players.
(function (root) {
  "use strict";
  var D = { START: 10, FLOORS: 10, N: 10, SLOTS: 3, KEY: 15, RIVAL: 3, PAR: 24 };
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

  // ---------- chance ----------
  function rng(seed) {
    var a = seed >>> 0;
    return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function shuffle(list, rand) { var a = list.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(list, rand) { return list[Math.floor(rand() * list.length)]; }
  D.rng = rng; D.hash = hash;

  // ---------- the map: the same for every player ----------
  // Ten rows of 3, 4, 3, 4... doors. From any door, two doors in the row above are in reach, and they are never
  // the same kind. Every row has exactly one safe door (green or gold): a shop, a Safe Room or Five Boxes. No kind
  // of door is in two rows next to each other, so nobody plays the same game twice running. The two shops are in
  // the first row and the sixth. The four grey doors (Mystery) are in rows 2, 4, 6 and 8. No Safe Room is in the
  // last row: the Double it offers needs a next door.
  var FLOORS = [
    ["broker", "croupier", "gallery"],
    ["parlour", "mystery", "locksmith", "ace"],
    ["boxes", "sticks", "hightable"],
    ["parlour", "mystery", "count", "gallery"],
    ["boxes", "croupier", "ace"],
    ["broker", "mystery", "locksmith", "hightable"],
    ["parlour", "sticks", "count"],
    ["boxes", "mystery", "ace", "locksmith"],
    ["parlour", "croupier", "hightable"],
    ["boxes", "gallery", "sticks", "count"],
  ];
  var UP34 = [[0, 1], [1, 2], [2, 3]], UP43 = [[0, 1], [0, 1], [1, 2], [1, 2]];
  D.makeMap = function (seed) {
    var rand = rng(hash("map:" + seed));
    return { seed: seed, floors: FLOORS.map(function (kinds) { return shuffle(kinds, rand).map(function (k) { return { kind: k }; }); }) };
  };
  // the doors in reach in the row above (floor -1 is the entrance: all of the first row)
  D.reach = function (map, floor, door) {
    if (floor < 0) return map.floors[0].map(function (_, i) { return i; });
    if (floor >= map.floors.length - 1) return [];
    return (map.floors[floor].length === 3 ? UP34 : UP43)[door].slice();
  };

  // ---------- a player ----------
  D.newPlayer = function (n, look, style) {
    return { n: n, look: look || null, style: style || null, purse: D.START, papers: [], path: [], rooms: [], log: [], trail: [], story: [], bid: 0, keyUsed: false, x2: false, tips: [] };
  };
  D.has = function (p, id) { return p.papers.indexOf(id) >= 0; };
  function drop(p, id) { var i = p.papers.indexOf(id); if (i >= 0) p.papers.splice(i, 1); }
  D.canBuy = function (p, id) {
    var paper = D.PAPERS[id];
    if (!paper) return "No such item.";
    if (D.has(p, id)) return "You have this.";
    if (p.papers.length >= D.SLOTS) return "You already carry " + D.SLOTS + " items.";
    if (p.purse < paper.cost) return "Not enough coins.";
    return "";
  };
  D.buy = function (p, id) {
    var why = D.canBuy(p, id);
    if (why) return why;
    var paper = D.PAPERS[id];
    p.purse -= paper.cost;
    if (id === "iou") p.purse += 8;
    p.papers.push(id);
    p.log.push({ t: "paper", id: id, cost: paper.cost });
    return "";
  };
  D.tear = function (p, id) { if (D.PAPERS[id] && !D.PAPERS[id].hold && D.has(p, id)) { drop(p, id); return true; } return false; };
  // Double and Half Loss belong to the next door that pays or costs coins. Taken off as that door is entered.
  // A Double is the item from the shop, or the one taken in a Safe Room (p.x2).
  D.arm = function (p) {
    var m = { x2: D.has(p, "double") || !!p.x2, half: D.has(p, "cushion") };
    if (D.has(p, "double")) drop(p, "double"); else p.x2 = false;
    if (m.half) drop(p, "cushion");
    return m;
  };
  // With a Double on, a loss is doubled too: what a game costs to enter (or the most that may be bet) must cover it.
  D.need = function (cost, m) { return cost * (m && m.x2 ? 2 : 1); };
  D.bend = function (delta, m) {
    if (m && m.x2) delta *= 2;
    if (m && m.half && delta < 0) delta = -Math.floor(-delta / 2);
    return delta;
  };
  function settleNow(p, delta, m, what) { var d = D.bend(delta, m); p.purse += d; p.log.push({ t: what, delta: d }); return d; }
  D.pay = settleNow;
  // Is something won or lost behind this door as it is played? Double and Half Loss wait for a door where it is.
  // Not in a shop or a Safe Room (their coins are a gift, not a win), and not at the two surprises that are a
  // purchase or a find (the Whisperer, the satchel). what: which surprise is behind a grey door.
  D.pays = function (kind, what) { return kind !== "broker" && kind !== "final" && kind !== "parlour" && !(kind === "mystery" && what !== "guard" && what !== "scale"); };

  // ---------- Coin Flip: the only game in its room ----------
  // Every right call doubles what is on the table. Stop and take it, or flip again (three flips at most).
  // One wrong call and the bet is gone.
  D.FLIP_ODDS = function (p) { return D.has(p, "die") ? 0.6 : 0.5; };
  D.RIDES = 3;
  D.croupier = {
    // the most that may be bet: all the coins, or half of them with a Double on (the loss is doubled too)
    most: function (p, m) { return Math.max(1, Math.floor(Math.max(1, p.purse) / D.need(1, m))); },
    stake: function (p, stake, m) { return Math.max(1, Math.min(Math.floor(stake) || 1, D.croupier.most(p, m))); },
    toss: function (p, rand) { return rand() < D.FLIP_ODDS(p); },
    pile: function (stake, wins) { return stake * Math.pow(2, wins); },
    bank: function (p, stake, wins, lost, m) { return settleNow(p, lost ? -stake : stake * (Math.pow(2, wins) - 1), m, "flip"); },
  };
  function ride(p, stake, tosses, rand, m) {
    if (p.purse < 1) return 0;
    stake = D.croupier.stake(p, stake, m);
    for (var wins = 0, lost = false; wins < tosses && !lost;) { if (D.croupier.toss(p, rand)) wins++; else lost = true; }
    return D.croupier.bank(p, stake, wins, lost, m);
  }

  // ---------- High or Low ----------
  // Five cards are dealt from one suit of thirteen, 2 lowest and ace highest, so no two are the same and every
  // card seen changes the odds. The first is turned; call the next higher or lower. Each right call is a rung of
  // the ladder, and the player may take what the rung pays at any time. One wrong call costs the buy-in.
  D.HIGH = { buy: 4, ladder: [3, 7, 12, 18], cards: 5, names: ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"] };
  D.high = {
    deal: function (rand) { var all = []; for (var v = 1; v <= 13; v++) all.push(v); return shuffle(all, rand).slice(0, D.HIGH.cards); },
    // with `turned` cards face up, how the cards still unseen sit against the last one
    odds: function (cards, turned) {
      var cur = cards[turned - 1], hi = 0, lo = 0;
      for (var v = 1; v <= 13; v++) if (cards.slice(0, turned).indexOf(v) < 0) { if (v > cur) hi++; else lo++; }
      return { hi: hi, lo: lo, call: hi >= lo ? "hi" : "lo", p: Math.max(hi, lo) / (hi + lo) };
    },
    right: function (cards, turned, call) { return (cards[turned] > cards[turned - 1]) === (call === "hi"); },
    settle: function (p, wins, lost, m) { return settleNow(p, lost ? -D.HIGH.buy : wins ? D.HIGH.ladder[wins - 1] : 0, m, "high"); },
  };

  // ---------- Find the Ace ----------
  // Five cards face down; one is the ace. The player picks one. The dealer turns over two of the other four that are
  // not the ace, and the player may switch to one of the two still face down. Keeping the first card finds the ace
  // 1 time in 5; switching finds it 2 times in 5. That is the whole trick, and nobody is told.
  D.ACE = { cards: 5, shown: 2, win: 12, cost: 3 };
  D.ace = {
    deal: function (rand) { return Math.floor(rand() * D.ACE.cards); },
    // the cards the dealer turns over: never the ace, never the player's own
    show: function (ace, mine, rand) { var rest = []; for (var i = 0; i < D.ACE.cards; i++) if (i !== ace && i !== mine) rest.push(i); return shuffle(rest, rand).slice(0, D.ACE.shown); },
    settle: function (p, found, m) { return settleNow(p, found ? D.ACE.win : -D.ACE.cost, m, "ace"); },
  };

  // ---------- Five Boxes ----------
  // Five boxes hold 1, 2, 3, 5 and 8 coins. The player picks one. The Banker looks inside and says what it holds,
  // and that is what he pays for it. Half the time he tells the truth. Half the time he names less (one of the two
  // next smaller amounts), to keep the difference. He never names more, so he never pays more than the box holds;
  // a box with 1 coin leaves him nothing to shave, so then he tells the truth. He opens two of the other boxes
  // (never the one that holds the amount he named: that would give a lie away). Then the player believes him and
  // takes what he said, or calls him a liar and the box is opened: if he lied, the player gets all of it; if he
  // told the truth, the player gets nothing. Nothing can be lost.
  // So an honest Banker wins when he is doubted, and a lying Banker wins when he is trusted.
  // The player is told only that he may lie: not which way, and not how often. (That he never names more is for the
  // player to work out, or to buy from the Whisperer.)
  D.BOXES = { values: [1, 2, 3, 5, 8], shown: 2, truth: 0.5, reach: 2 };
  D.boxes = {
    deal: function (rand) { return shuffle(D.BOXES.values, rand); },
    // the amounts he may name when he lies about a box that holds v
    lies: function (v) { return D.BOXES.values.filter(function (x) { return x < v; }).slice(-D.BOXES.reach); },
    // what the Banker says is in the player's box: the truth, or less
    claim: function (deal, mine, rand) {
      var less = D.boxes.lies(deal[mine]);
      return !less.length || rand() < D.BOXES.truth ? deal[mine] : pick(less, rand);
    },
    // the boxes he opens: not the player's, and not the one that holds the amount he named
    show: function (deal, mine, said, rand) {
      var rest = []; deal.forEach(function (v, i) { if (i !== mine && v !== said) rest.push(i); });
      return shuffle(rest, rand).slice(0, D.BOXES.shown);
    },
    // For someone who knows his habits: how likely it is that he lied, and what the box then holds on average.
    // left: the amounts not seen yet (the player's own box is one of them).
    odds: function (said, left) {
      var B = D.BOXES, n = B.values.length - 1, q = B.truth, ways = function (a, b) { for (var r = 1, i = 0; i < b; i++) r = r * (a - i) / (i + 1); return r; };
      var wt = (D.boxes.lies(said).length ? q : 1) / ways(n, B.shown), wl = 0, sum = 0;
      left.forEach(function (v) {
        var less = D.boxes.lies(v);
        if (v <= said || less.indexOf(said) < 0) return;
        var w = (1 - q) / less.length / ways(n - 1, B.shown);
        wl += w; sum += w * v;
      });
      return { lie: wl / (wt + wl), mean: wl ? sum / wl : 0 };
    },
    // believe: what he said. call: all of it if he lied, nothing if he told the truth.
    pays: function (deal, mine, said, call) { return call ? (deal[mine] > said ? deal[mine] : 0) : said; },
    settle: function (p, coins, m) { return settleNow(p, coins, m, "boxes"); },
  };
  // ---------- Last Stick ----------
  // A row of sticks. The player and the Butler take 1, 2 or 3 in turn, the player first; whoever takes the last
  // stick loses. Leaving the other side 1, 5, 9 or 13 sticks wins, and the row always starts so that the player can.
  // The Butler plays the end well (from 6 sticks down) and the opening at random, so thinking ahead beats him.
  D.STICKS = { counts: [11, 12, 14, 15, 16], take: 3, win: 4, lose: 2, sees: 6 };
  D.sticksAt = function (seed, f, d) { return D.STICKS.counts[hash("sticks:" + seed + ":" + f + ":" + d) % D.STICKS.counts.length]; };
  D.sticks = {
    // the take that leaves the other side stuck, or 0 if there is none
    best: function (n) { var t = (n - 1) % 4; return t >= 1 && t <= D.STICKS.take ? t : 0; },
    butler: function (n, rand) { var b = D.sticks.best(n); return b && n <= D.STICKS.sees ? b : 1 + Math.floor(rand() * Math.min(D.STICKS.take, n)); },
    settle: function (p, won, m) { return settleNow(p, won ? D.STICKS.win : -D.STICKS.lose, m, "sticks"); },
  };

  // ---------- Safe Room ----------
  // Nothing to lose in this room: 2 coins, or a Double for the next door (whatever is won or lost there is doubled).
  // The coins are the sure thing; the Double is worth more to a player who trusts their next door.
  D.REST = { coins: 2 };
  D.parlour = function (p, what) {
    if (what === "double") { p.x2 = true; p.log.push({ t: "rest", double: true }); return { delta: 0, double: true }; }
    return { delta: settleNow(p, D.REST.coins, null, "rest"), double: false };
  };

  // ---------- Mystery ----------
  // Nobody knows what is behind a grey door until it is open. There are four surprises, one behind each of the four
  // grey doors of a map: the same for every player, but which one is where changes from game to game.
  //   guard:   a guard asleep on a pile of coins. Take 1 to 10. Each coin taken adds 8 in 100 to the chance that he
  //            wakes. If he wakes, the coins are dropped and nothing is won. Nothing can be lost.
  //   scale:   it weighs the player's coins against what the House had at this point of its own game. Lighter than
  //            the House: 6 coins. Heavier, or the same: 3 coins are lost. Or walk past. (It also tells a player,
  //            without a number, whether they are ahead of a steady game or behind it.)
  //   whisper: for 2 coins the Whisperer tells one true secret about a kind of door still ahead. The player picks which.
  //   satchel: a lost satchel with two items and 3 coins in it. One thing may be taken.
  D.MYSTERIES = ["guard", "scale", "whisper", "satchel"];
  D.GUARD = { most: 10, each: 0.08 };
  D.SCALE = { light: 6, heavy: 3 };
  D.WHISPER = { cost: 2, topics: 3 };
  D.SATCHEL = { coins: 3, items: 2 };
  // What the Whisperer sells: one true thing about a kind of door.
  D.TIPS = {
    ace: "Find the Ace: when the dealer has turned over 2 cards, switch to another card. You find the ace twice as often.",
    sticks: "Last Stick: after your turn, leave the Butler 1, 5, 9 or 13 sticks. Then he must take the last one.",
    gallery: "Trap Tiles: stop after 3 safe tiles. After that, the trap is too likely.",
    boxes: "Five Boxes: the Banker lies half the time. When he lies, he says less than there is, but never by much: your box then holds one of the 2 next bigger amounts. If those are both open, he is telling the truth.",
    locksmith: "Lock Puzzle: try each vault in turn. If the gold were in it, how many signs would be true? Only one vault fits the rule.",
  };
  // which surprise is behind the grey door of row f
  D.mysteryAt = function (map, f) {
    var rows = []; map.floors.forEach(function (doors, i) { if (doors.some(function (x) { return x.kind === "mystery"; })) rows.push(i); });
    return shuffle(D.MYSTERIES, rng(hash("mystery:" + map.seed)))[Math.max(0, rows.indexOf(f)) % D.MYSTERIES.length];
  };
  D.mystery = {
    // guard: how likely he is to wake when so many coins are taken
    wakes: function (take) { return Math.min(1, D.GUARD.each * take); },
    guard: function (p, take, rand, m) {
      take = Math.max(0, Math.min(D.GUARD.most, Math.floor(take) || 0));
      if (!take) return { woke: false, delta: 0 };
      var woke = rand() < D.mystery.wakes(take);
      return { woke: woke, delta: woke ? 0 : settleNow(p, take, m, "guard") };
    },
    // scale: theirs is what the House had here (D.houseAt)
    scale: function (p, step, theirs, m) {
      if (!step) return { light: null, delta: 0 };
      var light = p.purse < theirs;
      return { light: light, delta: settleNow(p, light ? D.SCALE.light : -D.SCALE.heavy, m, "scale") };
    },
    // whisper: the kinds of door he will talk about at this door: three that are still ahead, the same for every player
    topics: function (map, f) {
      var ahead = {}; map.floors.forEach(function (doors, i) { if (i > f) doors.forEach(function (x) { if (D.TIPS[x.kind]) ahead[x.kind] = true; }); });
      return shuffle(Object.keys(D.TIPS).filter(function (k) { return ahead[k]; }), rng(hash("whisper:" + map.seed + ":" + f))).slice(0, D.WHISPER.topics);
    },
    whisper: function (p, kind) {
      if (!D.TIPS[kind] || p.purse < D.WHISPER.cost || p.tips.indexOf(kind) >= 0) return { delta: 0 };
      p.tips.push(kind);
      return { tip: D.TIPS[kind], delta: settleNow(p, -D.WHISPER.cost, null, "whisper") };
    },
    // satchel: the two items in it (never a debt), the same for every player
    items: function (map, f) { return shuffle(D.PAPER_IDS.filter(function (id) { return D.PAPERS[id].cost > 0; }), rng(hash("satchel:" + map.seed + ":" + f))).slice(0, D.SATCHEL.items); },
    canTake: function (p, id) { return D.has(p, id) ? "You have this." : p.papers.length >= D.SLOTS ? "You already carry " + D.SLOTS + " items." : ""; },
    satchel: function (p, what) {
      if (what === "coins") return { delta: settleNow(p, D.SATCHEL.coins, null, "found") };
      if (!what || !D.PAPERS[what] || D.mystery.canTake(p, what)) return { delta: 0 };
      p.papers.push(what); p.log.push({ t: "found", id: what });
      return { id: what, delta: 0 };
    },
  };

  // ---------- Trap Tiles ----------
  // Six tiles that all look the same, and exactly one is a trap. The player steps on any tile they like. Each safe
  // tile pays more than the last (2, 3, 4, 5, 6); stop at any time and keep it. Step on the trap and the room pays
  // nothing, and costs the toll besides. The odds are in the open: 1 in 6, then 1 in 5, 1 in 4, 1 in 3, 1 in 2.
  D.HALL = { pays: [2, 3, 4, 5, 6], plates: 6, toll: 3 };
  D.hall = {
    lay: function (rand) { return Math.floor(rand() * D.HALL.plates); },
    sum: function (k) { for (var s = 0, i = 0; i < k; i++) s += D.HALL.pays[i]; return s; },
    settle: function (p, steps, fell, m) { return settleNow(p, fell ? -D.HALL.toll : D.hall.sum(steps), m, "hall"); },
  };

  // ---------- Lock Puzzle ----------
  // Three vaults, one holds the gold, an inscription on each. The rule says how many inscriptions are true.
  // A riddle is kept only if exactly one vault can hold the gold.
  var NUM = ["I", "II", "III"];
  function say(i, s) {
    var here = function (j) { return j === i ? "this vault" : "vault " + NUM[j]; };
    if (s.t === "in") return "The gold is in " + here(s.j) + ".";
    if (s.t === "not") return "The gold is not in " + here(s.j) + ".";
    if (s.t === "lie") return "The sign on vault " + NUM[s.j] + " is false.";
    return "The sign on vault " + NUM[s.j] + " is true.";
  }
  function holds(s, g, t) { return s.t === "in" ? g === s.j : s.t === "not" ? g !== s.j : s.t === "lie" ? !t[s.j] : !!t[s.j]; }
  function worlds(stmts, rule) {
    var ok = [];
    for (var g = 0; g < 3; g++) {
      for (var bits = 0; bits < 8; bits++) {
        var t = [bits & 1, (bits >> 1) & 1, (bits >> 2) & 1], good = true, count = t[0] + t[1] + t[2];
        if ((rule === "one" && count !== 1) || (rule === "two" && count !== 2)) continue;
        for (var i = 0; i < 3 && good; i++) good = holds(stmts[i], g, t) === !!t[i];
        if (good) { if (ok.indexOf(g) < 0) ok.push(g); }
      }
    }
    return ok;
  }
  D.riddle = function (seed, hard) {
    var rand = rng(hash("riddle:" + seed));
    for (var tries = 0; tries < 4000; tries++) {
      var rule = hard ? pick(["one", "two"], rand) : "one", stmts = [], refs = 0;
      for (var i = 0; i < 3; i++) {
        var kind = rand() < (hard ? 0.45 : 0) ? pick(["lie", "true"], rand) : pick(["in", "not"], rand), j;
        if (kind === "lie" || kind === "true") { do { j = Math.floor(rand() * 3); } while (j === i); refs++; }
        else j = Math.floor(rand() * 3);
        stmts.push({ t: kind, j: j });
      }
      if (hard && !refs) continue;
      // no two inscriptions may read the same
      var texts = stmts.map(function (st, k) { return say(k, st); });
      if (texts[0] === texts[1] || texts[1] === texts[2] || texts[0] === texts[2]) continue;
      var ok = worlds(stmts, rule);
      if (ok.length !== 1) continue;
      return { rule: rule === "one" ? "Rule: exactly 1 of the 3 signs is true." : "Rule: exactly 1 of the 3 signs is false.", lines: stmts.map(function (s, k) { return say(k, s); }), answer: ok[0], hard: !!hard };
    }
    return { rule: "Rule: exactly 1 of the 3 signs is true.", lines: ["The gold is in this vault.", "The gold is not in this vault.", "The gold is not in vault I."], answer: 1, hard: false };
  };
  // the locks in the lower half of the house are the plain riddle; in the upper half, the harder one
  D.puzzle = function (seed, f) { var r = D.riddle(seed, f >= D.FLOORS / 2); r.type = "vaults"; return r; };
  D.WAGERS = [1, 3, 5];
  D.SECONDS = function (r) { return r.hard ? 75 : 60; };
  // right: +wager. wrong or out of time: -wager, unless a Second Chance forgives it (once).
  D.locksmith = function (p, wager, right, m) {
    if (!right && D.has(p, "key") && !p.keyUsed) { p.keyUsed = true; drop(p, "key"); p.log.push({ t: "key" }); return { forgiven: true, delta: 0 }; }
    return { forgiven: false, delta: settleNow(p, right ? wager : -wager, m, "riddle") };
  };

  // ---------- the door that depends on other players (Crowd Guess): the guess is saved, the result comes at the end ----------
  // choice: { guess }
  D.enter = function (p, f, d, kind, choice, m) {
    var room = { f: f, d: d, kind: kind, choice: choice || {}, m: m || null, stake: 0, note: (choice && choice.note) || "" };
    p.rooms.push(room);
    return room;
  };

  // ---------- the last door ----------
  D.bid = function (p, amount) { p.bid = Math.max(0, Math.min(Math.floor(amount) || 0, Math.max(0, p.purse))); return p.bid; };

  // ---------- the count ----------
  // players: in the order they began · house: the House's own game (it is the first player's rival, and is not ranked).
  // A player marked unfinished (they had not bid at the last door when the count ran) bids nothing, wins nothing
  // from a rival, keeps no prize, and ranks below everyone who finished: among themselves by doors passed, then coins.
  // tie(a, b): how two players level on coins and on their bid are told apart (negative: a ranks higher).
  // Returns what each door did, what each item did, the key, and the ranking.
  D.settle = function (map, players, house, tie) {
    var out = { doors: [], papers: {}, key: null, rank: [] }, by = {};
    players.forEach(function (p) { by[p.n] = p; p.before = p.purse; });
    map.floors.forEach(function (doors, f) {
      doors.forEach(function (door, d) {
        if (!D.KINDS[door.kind].shared) return;
        var who = players.filter(function (p) { return p.rooms.some(function (r) { return r.f === f && r.d === d; }); })
          .map(function (p) { return { p: p, room: p.rooms.filter(function (r) { return r.f === f && r.d === d; })[0], net: 0 }; });
        var n = who.length, rec = { f: f, d: d, kind: door.kind, n: n, who: [] };
        if (door.kind === "count") who.forEach(function (w) { var g = w.room.choice.guess; w.net = g === n ? 8 : Math.abs(g - n) === 1 ? 3 : -1; });
        who.forEach(function (w) {
          // late: what is paid now, at the count
          var net = D.bend(w.net, w.room.m);
          w.p.purse += net;
          rec.who.push({ n: w.p.n, choice: w.room.choice, net: net, late: net, note: w.room.note });
        });
        out.doors.push(rec);
      });
    });
    players.forEach(function (p) {
      var items = [];
      if (D.has(p, "iou")) { p.purse -= 10; items.push({ id: "iou", delta: -10 }); }
      if (D.has(p, "slip")) { var s = p.purse >= D.BET.at ? D.BET.win : -D.BET.lose; p.purse += s; items.push({ id: "slip", delta: s }); }
      if (D.has(p, "interest")) { var gain = Math.max(0, Math.min(5, Math.floor(p.purse / 5))); p.purse += gain; items.push({ id: "interest", delta: gain }); }
      if (D.has(p, "insurance")) { var pay = p.purse <= D.INSURE.at ? D.INSURE.pays : 0; p.purse += pay; items.push({ id: "insurance", delta: pay }); }
      out.papers[p.n] = items;
    });
    // the key: highest bid wins it (shared on a tie); everyone pays half of what they bid, rounded up
    var top = Math.max.apply(null, players.map(function (p) { return p.bid; })), winners = players.filter(function (p) { return top > 0 && p.bid === top; });
    out.key = { top: top, share: winners.length ? Math.floor(D.KEY / winners.length) : 0, winners: winners.map(function (p) { return p.n; }), bids: players.map(function (p) { return { n: p.n, bid: p.bid, pay: Math.ceil(p.bid / 2) }; }) };
    players.forEach(function (p) { p.purse -= Math.ceil(p.bid / 2); if (out.key.winners.indexOf(p.n) >= 0) p.purse += out.key.share; });
    // the rival: whoever played just before. The first player's rival is the House. Finishing richer pays.
    out.rivals = {};
    players.forEach(function (p, i) {
      if (p.rival == null) p.rival = i ? players[i - 1].n : 0;
      var theirs = p.rival ? by[p.rival].purse : house ? house.purse : D.PAR;
      out.rivals[p.n] = { n: p.rival, theirs: theirs, mine: p.purse, won: !p.unfinished && p.purse > theirs };
    });
    players.forEach(function (p) { if (out.rivals[p.n].won) p.purse += D.RIVAL; });
    // richest first; a tie goes to the one who bid less for the key, then to tie(a, b), then the lower number.
    // keep: what a winner keeps (5, 3, 1). Everyone else returns the coins they won. out: the two poorest.
    out.rank = players.slice().sort(function (a, b) {
      return (a.unfinished ? 1 : 0) - (b.unfinished ? 1 : 0) || (a.unfinished ? b.path.length - a.path.length : 0) || b.purse - a.purse || a.bid - b.bid || (tie ? tie(a, b) : 0) || a.n - b.n;
    }).map(function (p, i) {
      return { n: p.n, total: p.purse, before: p.before, place: i + 1, keep: p.unfinished ? 0 : D.PRIZES[i] || 0, out: i >= players.length - 2, unfinished: !!p.unfinished, doors: p.path.length, bid: p.bid };
    });
    return out;
  };

  // ---------- the other players (the prototype's bots; the simulation uses them too) ----------
  D.STYLES = ["safe", "sharp", "bold", "thief", "gambler", "random"];
  // how much each kind of player likes each kind of door
  var LIKE = {
    safe: { hightable: 1, parlour: 5, croupier: 1, gallery: 2, ace: 1, locksmith: 3, sticks: 3, broker: 4, mystery: 2, boxes: 5, count: 3 },
    sharp: { hightable: 6, parlour: 2, croupier: 1, gallery: 4, ace: 6, locksmith: 6, sticks: 7, broker: 4, mystery: 4, boxes: 3, count: 4 },
    bold: { hightable: 6, parlour: 1, croupier: 5, gallery: 6, ace: 5, locksmith: 3, sticks: 3, broker: 3, mystery: 4, boxes: 3, count: 2 },
    thief: { hightable: 3, parlour: 3, croupier: 3, gallery: 3, ace: 3, locksmith: 2, sticks: 2, broker: 3, mystery: 5, boxes: 3, count: 2 },
    gambler: { hightable: 7, parlour: 1, croupier: 7, gallery: 7, ace: 7, locksmith: 2, sticks: 2, broker: 3, mystery: 5, boxes: 4, count: 2 },
    random: { hightable: 3, parlour: 3, croupier: 3, gallery: 3, ace: 3, locksmith: 3, sticks: 3, broker: 3, mystery: 3, boxes: 3, count: 3 },
  };
  var WANT = {
    safe: ["insurance", "interest", "cushion", "key"], sharp: ["interest", "key", "die"], bold: ["double", "interest", "die", "iou"],
    thief: ["interest", "double"], gambler: ["iou", "double", "die", "slip"], random: D.PAPER_IDS,
  };
  // how often each solves a lock; how often each finds the right take at Last Stick
  var SKILL = { safe: 0.7, sharp: 0.9, bold: 0.75, thief: 0.65, gambler: 0.6, random: 0.6, house: 0.6 };
  var NIM = { safe: 0.6, sharp: 1, bold: 0.6, thief: 0.5, gambler: 0.4, random: 0.3, house: 0.4 };
  // how often each switches cards at Find the Ace
  var SWITCH = { safe: 0.3, sharp: 1, bold: 0.6, thief: 0.5, gambler: 0.5, random: 0.5, house: 0.5 };
  // Notes: anyone leaving Crowd Guess may leave one line on the door for those who come later. It need not be true.
  D.NOTES = {
    count: [{ text: "Guess 3.", tone: "say" }, { text: "Guess 6.", tone: "say" }],
  };
  D.scratch = function (ctx, key, n, kind, i) {
    var note = D.NOTES[kind][i];
    (ctx.notes[key] = ctx.notes[key] || []).push({ n: n, text: note.text, tone: note.tone });
    return { text: note.text, lied: false };
  };
  // one bot's games at the doors that do not depend on other players (the House plays these too)
  function playAce(p, rand, m, sw) {
    if (p.purse < D.need(D.ACE.cost, m)) return;
    var ace = D.ace.deal(rand), mine = Math.floor(rand() * D.ACE.cards), shown = D.ace.show(ace, mine, rand);
    if (rand() < sw) { var rest = []; for (var i = 0; i < D.ACE.cards; i++) if (i !== mine && shown.indexOf(i) < 0) rest.push(i); mine = pick(rest, rand); }
    D.ace.settle(p, mine === ace, m);
  }
  // calls(said, left): does this player call the Banker a liar? said: what he says the box holds ·
  // left: the amounts not seen yet
  function playBoxes(p, rand, m, calls) {
    var deal = D.boxes.deal(rand), mine = Math.floor(rand() * deal.length), said = D.boxes.claim(deal, mine, rand), shown = D.boxes.show(deal, mine, said, rand);
    var left = deal.filter(function (_, i) { return shown.indexOf(i) < 0; });
    return D.boxes.settle(p, D.boxes.pays(deal, mine, said, !!calls(said, left)), m);
  }
  function playSticks(p, seed, f, d, rand, m, skill) {
    var n = D.sticksAt(seed, f, d), mine = true;
    while (n > 0) {
      var t;
      if (mine) { var b = D.sticks.best(n); t = b && rand() < skill ? b : 1 + Math.floor(rand() * Math.max(1, Math.min(D.STICKS.take, n - 1))); }
      else t = D.sticks.butler(n, rand);
      n -= t;
      if (n === 0) return D.sticks.settle(p, !mine, m);
      mine = !mine;
    }
  }
  // The House's way up: of all the ways, one that passes the fewest doors that depend on other players (almost always none).
  function housePath(map, rand) {
    var all = [];
    (function walk(f, at, path, shared) {
      if (f === map.floors.length) { all.push({ path: path, shared: shared }); return; }
      D.reach(map, f - 1, at).forEach(function (d) { walk(f + 1, d, path.concat(d), shared + (D.KINDS[map.floors[f][d].kind].shared ? 1 : 0)); });
    })(0, -1, [], 0);
    var least = Math.min.apply(null, all.map(function (x) { return x.shared; }));
    return pick(all.filter(function (x) { return x.shared === least; }), rand).path;
  }
  // The House: a computer that plays first, so that the first real player has a rival too. It is not one of the
  // players: it is not ranked, it takes nothing from the doors that depend on other players, buys nothing and does not bid.
  D.house = function (map, seed) { return D.climb(map, D.newPlayer(0, null, "house"), seed, { heads: {}, notes: {} }); };
  // the House's game for a map (kept, so that the scale behind a grey door can weigh every player against it)
  var kept = { key: "", house: null };
  D.houseOf = function (map, seed) { var k = map.seed + "|" + seed; if (kept.key !== k) kept = { key: k, house: D.house(map, seed) }; return kept.house; };
  // what the House had at the moment it stood where a player stands on entering row f
  D.houseAt = function (house, f) { return house && f > 0 ? house.trail[f - 1] : D.START; };
  // one bot plays all the doors. ctx: what earlier players left behind them: { heads: how many came through
  // each Crowd Guess door, notes }
  D.climb = function (map, p, seed, ctx) {
    var rand = rng(hash("bot:" + seed + ":" + p.n)), st = p.style, at = -1, fixed = st === "house" ? housePath(map, rand) : null;
    ctx = ctx || { heads: {}, notes: {} };
    ctx.notes = ctx.notes || {};
    var tone = function (key, t) { return (ctx.notes[key] || []).some(function (x) { return x.tone === t; }); };
    // a secret bought from the Whisperer makes a bot play that kind of door well
    var knows = function (k) { return p.tips.indexOf(k) >= 0; };
    for (var f = 0; f < map.floors.length; f++) {
      var opts = D.reach(map, f - 1, at), best = fixed ? fixed[f] : opts[0], bestW = -1;
      if (!fixed) opts.forEach(function (d) {
        var w = LIKE[st][map.floors[f][d].kind] * (0.5 + rand()), k = f + "," + d;
        // a note on the door sways those who read it
        if (tone(k, "away")) w *= 0.6;
        if (tone(k, "come")) w *= 1.3;
        if (w > bestW) { bestW = w; best = d; }
      });
      at = best; p.path.push(at);
      var kind = map.floors[f][at].kind, what = kind === "mystery" ? D.mysteryAt(map, f) : "", m = D.pays(kind, what) ? D.arm(p) : null, was = p.purse;
      if (st === "house") {
        // steady play; nothing at a door that depends on other players. Tuned so that the first player beats the
        // House about as often as anyone else beats their rival (49% against 49% over 12,000 games).
        if (kind === "croupier") ride(p, Math.min(4, p.purse), 1, rand, m);
        else if (kind === "hightable" && p.purse >= D.need(D.HIGH.buy, m)) {
          var hc = D.high.deal(rand), hwon = 0, hlost = false;
          while (hwon < 2 && !hlost) { var ho = D.high.odds(hc, hwon + 1); if (hwon && ho.p < 0.7) break; if (D.high.right(hc, hwon + 1, ho.call)) hwon++; else hlost = true; }
          D.high.settle(p, hwon, hlost, m);
        }
        else if (kind === "parlour") D.parlour(p, "coins");
        else if (kind === "gallery") D.hall.settle(p, 2, D.hall.lay(rand) < 2, m);
        else if (kind === "locksmith") D.locksmith(p, Math.min(3, Math.max(1, Math.floor(p.purse / D.need(1, m)))), rand() < SKILL.house, m);
        else if (kind === "ace") playAce(p, rand, m, SWITCH.house);
        else if (kind === "boxes") playBoxes(p, rand, m, function (said) { return said <= 1; });
        else if (kind === "sticks") playSticks(p, seed, f, at, rand, m, NIM.house);
        else if (kind === "mystery" && what === "guard") D.mystery.guard(p, 4, rand, m);
        else if (kind === "mystery" && what === "satchel") D.mystery.satchel(p, "coins");
      } else if (kind === "croupier") {
        var low = p.purse < 9;
        if (st === "safe") ride(p, Math.min(2, p.purse), 1, rand, m);
        else if (st === "sharp") { if (D.has(p, "die")) ride(p, Math.min(5, p.purse), 2, rand, m); else ride(p, Math.min(2, p.purse), 1, rand, m); }
        else if (st === "bold") { if (p.purse >= 28 && !D.has(p, "die")) ride(p, 3, 1, rand, m); else ride(p, Math.min(low ? p.purse : 6, p.purse), low ? 2 : 1, rand, m); }
        else if (st === "gambler") ride(p, rand() < 0.5 ? p.purse : Math.ceil(p.purse / 2), rand() < 0.5 ? 2 : 1, rand, m);
        else if (st === "thief") ride(p, Math.min(3, p.purse), 1, rand, m);
        else ride(p, Math.ceil(rand() * p.purse), 1 + Math.floor(rand() * D.RIDES), rand, m);
      } else if (kind === "hightable") {
        if (p.purse >= D.need(D.HIGH.buy, m) && !(st === "safe" && p.purse < 9)) {
          var cards = D.high.deal(rand), hw = 0, hl = false, rungs = { safe: 1, sharp: 4, bold: 3, thief: 2, gambler: 4, random: 1 + Math.floor(rand() * 4) }[st];
          while (hw < rungs && !hl) {
            var od = D.high.odds(cards, hw + 1);
            if ((st === "sharp" || st === "bold") && hw > 0 && od.p < 0.7) break;
            if (D.high.right(cards, hw + 1, od.call)) hw++; else hl = true;
          }
          D.high.settle(p, hw, hl, m);
        }
      } else if (kind === "parlour") {
        // the careful take the coins; the others take the Double for their next door
        D.parlour(p, !p.x2 && (st === "sharp" || st === "bold" || st === "gambler" || (st === "random" && rand() < 0.5)) ? "double" : "coins");
      } else if (kind === "gallery") {
        var goal = knows("gallery") ? 3 : { safe: 1, sharp: 3, bold: 3, thief: 2, gambler: 4, random: 1 + Math.floor(rand() * 5) }[st];
        if (p.purse < 6 && (st === "bold" || st === "gambler")) goal = 4;
        D.hall.settle(p, goal, D.hall.lay(rand) < goal, m);
      } else if (kind === "locksmith") {
        var wager = Math.min(st === "safe" || st === "thief" ? 3 : st === "random" ? pick(D.WAGERS, rand) : 5, Math.max(1, Math.floor(p.purse / D.need(1, m))));
        D.locksmith(p, wager, rand() < SKILL[st] + (knows("locksmith") ? 0.1 : 0) - (f >= D.FLOORS / 2 ? 0.1 : 0), m);
      } else if (kind === "ace") {
        if (st !== "safe") playAce(p, rand, m, knows("ace") ? 1 : SWITCH[st]);
      } else if (kind === "boxes") {
        // safe always believes the Banker. sharp weighs how likely he is to be lying. thief and bold call a small
        // amount a lie; gambler calls everything but the biggest; random tosses for it.
        playBoxes(p, rand, m, st === "safe" && !knows("boxes") ? function () { return false; }
          : st === "sharp" || knows("boxes") ? function (said, left) { var o = D.boxes.odds(said, left); return o.lie * o.mean > said; }
          : st === "thief" ? function (said) { return said <= 1; }
          : st === "bold" ? function (said) { return said <= 3; }
          : st === "gambler" ? function (said) { return said < 8; }
          : function () { return rand() < 0.5; });
      } else if (kind === "sticks") {
        playSticks(p, seed, f, at, rand, m, knows("sticks") ? 1 : NIM[st]);
      } else if (kind === "mystery") {
        if (what === "guard") D.mystery.guard(p, { safe: 3, sharp: 6, bold: 7, thief: 8, gambler: 9, random: 1 + Math.floor(rand() * D.GUARD.most) }[st], rand, m);
        else if (what === "scale") {
          // each steps on if they think they are behind: about 2 coins a door is a steady game
          var par = D.START + 2 * f;
          D.mystery.scale(p, st === "gambler" || (st === "random" ? rand() < 0.5 : st !== "safe" && p.purse < par + (st === "bold" ? 3 : 0)), D.houseAt(D.houseOf(map, seed), f), m);
        } else if (what === "whisper") {
          // those who do not know the tricks buy one, if they can spare the coins
          var topics = D.mystery.topics(map, f).filter(function (k) { return !knows(k); });
          if (st !== "sharp" && topics.length && p.purse >= 8 && rand() < { safe: 0.5, bold: 0.5, thief: 0.3, gambler: 0.3, random: 0.5 }[st]) D.mystery.whisper(p, pick(topics, rand));
        } else {
          // the satchel: an item this kind of player wants, or else the coins
          var its = D.mystery.items(map, f).filter(function (id) { return !D.mystery.canTake(p, id); }), want = WANT[st].filter(function (id) { return its.indexOf(id) >= 0; })[0];
          D.mystery.satchel(p, want && st !== "gambler" && st !== "thief" ? want : "coins");
        }
      } else if (kind === "broker") {
        // up to two of the things this kind of player wants, while leaving coins to play with
        var shelf = D.shelf(seed, p.n, f, at), bought = 0;
        WANT[st].forEach(function (id) {
          if (bought < 2 && shelf.indexOf(id) >= 0 && !D.canBuy(p, id) && p.purse - D.PAPERS[id].cost >= 6 && (st !== "random" || rand() < 0.6)) { D.buy(p, id); bought++; }
        });
      } else {
        // Crowd Guess: the one door that depends on other players
        var choice = { guess: 2 + Math.floor(rand() * 3) }, key = f + "," + at, before = ctx.heads[key] || 0;
        if (rand() < 0.5) { var note = D.scratch(ctx, key, p.n, kind, rand() < 0.5 ? 0 : 1); choice.note = note.text; choice.lied = note.lied; }
        ctx.heads[key] = before + 1;
        D.enter(p, f, at, kind, choice, m);
      }
      // what this player had after each door, and what each door did
      p.trail.push(p.purse); p.story.push({ f: f, d: at, kind: kind, delta: p.purse - was });
    }
    if (st === "house") return p;
    // the last door: the poor bid hard for the key, the rich bid little
    var need = p.purse < 12, base = { safe: 2, sharp: 5, bold: 8, thief: 6, gambler: 11, random: Math.floor(rand() * 8) }[st];
    D.bid(p, need ? Math.max(base, Math.floor(p.purse * 0.8)) : base + Math.floor(rand() * 3) - 1);
    return p;
  };
  // the four items the Shop lays out: different for every player
  D.shelf = function (seed, n, f, d) { return shuffle(D.PAPER_IDS, rng(hash("shelf:" + seed + ":" + n + ":" + f + ":" + d))).slice(0, 4); };
  // how many have passed each shared door so far
  D.heads = function (players) {
    var h = {};
    players.forEach(function (p) { p.rooms.forEach(function (r) { var k = r.f + "," + r.d; h[k] = (h[k] || 0) + 1; }); });
    return h;
  };

  // the numbers in the words on the doors and the items come from the rules themselves
  (function () {
    var fill = {
      HIGH_LADDER: D.HIGH.ladder.map(function (x) { return "+" + x; }).join(", "), HIGH_BUY: D.HIGH.buy, HIGH_TOP: D.HIGH.ladder[D.HIGH.ladder.length - 1],
      HALL_PAYS: D.HALL.pays.join(", "), HALL_TOLL: D.HALL.toll, HALL_TOP: D.hall.sum(D.HALL.pays.length),
      SLOTS_N: D.SLOTS, SHOP_DOORS: FLOORS.map(function (kinds, i) { return kinds.indexOf("broker") >= 0 ? "door " + (i + 1) : ""; }).filter(Boolean).join(" and "),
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
