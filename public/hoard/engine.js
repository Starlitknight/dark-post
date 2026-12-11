// Dark Post · Game 6, Dragon Hoard: the rules. One thief, three hoards, no second chances. Pure rules, no DOM.
// The same file runs on the player's page (practice against bots) and on the game server (the real run, where every roll is made).
// Every thief plays alone and on their own time; only the final table brings them together.
(function (root) {
  "use strict";
  const START_HEARTS = 3, NIGHT_CAP = 40, GEMS_A_NIGHT = 2;
  const DRAGONS = [
    { id: "ignis", name: "Ignis", title: "the Red", goal: 250, mult: 1, wake: 1, look: "lair", flavour: "honest",
      tell: "His face never lies." },
    { id: "rimehorn", name: "Rimehorn", title: "the Frost", goal: 500, mult: 1, wake: 1.25, look: "rime", flavour: "memory",
      tell: "Frost lingers. Tonight's noise sets tomorrow's sleep." },
    { id: "vesperax", name: "Vesperax", title: "the Eclipse", goal: 1000, mult: 1, wake: 1.3, look: "vesperax", flavour: "liar",
      tell: "His face can lie. The eclipse never does." },
  ];
  // how deeply he sleeps tonight: his starting point, hidden behind words
  const SLEEP = [
    { name: "Deep sleep", base: 0, w: 22 },
    { name: "Sound sleep", base: 1, w: 36 },
    { name: "Light sleep", base: 2, w: 28 },
    { name: "Fitful sleep", base: 4, w: 14 },
  ];
  // gold per grab (the same on every dragon), and the noise each grab adds to his hidden wake chance
  const MOVE = {
    small: { name: "Small grab", gold: 10, noise: 0.6 },
    big: { name: "Big grab", gold: 20, noise: 1.2 },
    gem: { name: "Gem", gold: 40, noise: 3.6 },
  };
  // his hidden wake chance shows only as one of four looks. He can wake at any of them
  const MOODS = [
    { lo: 0, look: "sleep", name: "Asleep", tells: ["Snoring softly.", "A sleepy smile.", "Slow, heavy breaths."] },
    { lo: 5, look: "stir", name: "Stirring", tells: ["His ear twitches.", "A frown in his sleep.", "He shifts on the gold."] },
    { lo: 10, look: "restless", name: "Restless", tells: ["He snorts.", "One eye squeezes.", "Puffs from his nose."] },
    { lo: 15, look: "growl", name: "Growling", tells: ["Smoke curls up.", "Teeth bared.", "A low growl."] },
  ];
  const moodOf = (r) => { let m = 0; MOODS.forEach((x, i) => { if (r >= x.lo) m = i; }); return m; };

  // ---------- powers: one to start, then Heal or a power after each dragon. Each power is taken once and kept all run ----------
  // V: the tuning numbers, so the balance can be read (and tested) in one place
  const V = { step: 0.8, quick: 1.3, magpie: 1.25, cloak: 0.5, gloves: 0.6, cutter: 0.7, last: 0.5, hoard: 0.1, head: 0.15, dare: 30, near: 1.66, fence: 10, smoke: 10, tnear: 2.2, getaway: 4, sixth: 0.2, charm: 0.4,
    golden: 3, owl: 2, draught: 1, moon: 0.75, loupe: 0.7 };
  const POWERS = {
    step: { name: "Soft Steps", art: "perk-step", lv: ["Your grabs make less noise."] },
    quick: { name: "Quick Fingers", art: "perk-quick", lv: ["Small and big grabs pay more."] },
    magpie: { name: "Magpie's Eye", art: "perk-magpie", lv: ["Gems pay more gold."] },
    lullaby: { name: "Lullaby", art: "perk-lullaby", lv: ["Once a night, calm him down a look."] },
    cat: { name: "Cat's Luck", art: "perk-cat", lv: ["Survive one wake-up. You drop your sack."] },
    touch: { name: "Thief's Touch", art: "perk-touch", lv: ["A tingle warns you before a risky grab."] },
    cloak: { name: "Fireproof Cloak", art: "perk-cloak", lv: ["If he wakes, keep half your sack."] },
    shield: { name: "Scale Shield", art: "perk-iron", lv: ["+1 heart."] },
    owl: { name: "Night Owl", art: "perk-owl", lv: ["Your first 2 nights on each dragon are free."] },
    fence: { name: "The Fence", art: "perk-fence", lv: ["Every bank pays 10 gold extra."] },
    draught: { name: "Sleeping Draught", art: "perk-draught", lv: ["He always sleeps deep or sound."] },
    silent: { name: "Silent Start", art: "perk-silent", lv: ["Your first grab each night is silent. Not gems."] },
    charm: { name: "Lucky Charm", art: "perk-charm", lv: ["Sometimes stops his first wake-up on each dragon."] },
    dare: { name: "Daredevil", art: "perk-dare", lv: ["More near misses. Each adds 30 gold to your sack."] },
    moon: { name: "Moonsight", art: "perk-moon", lv: ["Vesperax can't lie to you, and wakes less easily."] },
    kit: { name: "Healer's Kit", art: "perk-kit", lv: ["Rob a dragon, get a heart back."] },
    pockets: { name: "Deep Pockets", art: "perk-pockets", lv: ["If he wakes, you keep your gems."] },
    hoarder: { name: "Hoarder", art: "perk-hoarder", lv: ["Every bank adds a tenth to your sack."] },
    cutter: { name: "Gem Cutter", art: "perk-cutter", lv: ["Gems make much less noise."] },
    loupe: { name: "Jeweller's Loupe", art: "perk-loupe", lv: ["Take 3 gems a night, and gems are quieter."] },
    gloves: { name: "Velvet Gloves", art: "perk-gloves", lv: ["Big grabs make less noise."] },
    smoke: { name: "Smoke Bomb", art: "perk-smoke", lv: ["If he wakes on your first grab, keep your heart."] },
    getaway: { name: "Getaway", art: "perk-getaway", lv: ["If he wakes, keep your heart. Lose 4 nights."] },
    tamer: { name: "Dragon Tamer", art: "perk-tamer", lv: ["More near misses. Each puts him back to deep sleep."] },
    head: { name: "Head Start", art: "perk-head", lv: ["Start each dragon with gold already banked."] },
    sixth: { name: "Sixth Sense", art: "perk-sixth", lv: ["Sometimes you freeze just before he wakes."] },
    last: { name: "Last Stand", art: "perk-last", lv: ["On your last heart, grabs make half the noise."] },
    golden: { name: "Golden Touch", art: "perk-golden", lv: ["Every 3rd grab of a night pays double."] },
  };
  Object.keys(POWERS).forEach((id) => { POWERS[id].max = 1; });
  // retired: never offered again. A thief who already took one keeps it for the rest of the run
  ["owl", "charm", "tamer", "dare", "gloves", "cutter", "pockets", "getaway", "fence"].forEach((id) => { POWERS[id].retired = true; });
  const offerable = (id) => !!POWERS[id] && !POWERS[id].retired;
  const lvl = (T, id) => (T.powers[id] ? 1 : 0);
  const has = (T, id) => !!T.powers[id];
  const maxHearts = (T) => START_HEARTS + lvl(T, "shield");
  // nights that count: Night Owl's free nights are not counted, Getaway's lost nights are
  const counted = (T) => T.night - (T.free || 0) + (T.lostNights || 0);

  let rnd = Math.random;
  const setRandom = (f) => { rnd = f; };
  const pick = (items) => { const t = items.reduce((s, i) => s + i.w, 0); let u = rnd() * t; for (const it of items) if ((u -= it.w) < 0) return it; return items[items.length - 1]; };

  function newThief(name) {
    const deck = Object.keys(POWERS); for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    return { name, hearts: START_HEARTS, powers: {}, deck, d: 0, bank: 0, total: 0, night: 0, nights: [0, 0, 0], picks: 0,
      status: "picking", catLeft: 0, lastNoise: 0, lastWoke: false, N: null, log: [], result: null, free: 0, lostNights: 0, charmd: [0, 0, 0] };
  }
  // each pick offers 3 powers you don't have yet, fixed by the run's deck (so a reload can't reroll them)
  function offers(T) {
    const fresh = (T.deck || Object.keys(POWERS)).filter((id) => offerable(id) && !T.powers[id]);
    return fresh.slice(0, 3);
  }
  // a pick: "heal" or one of the offered powers (a new one, or the next level of one you have)
  function canPick(T, id) { if (id === "heal") return T.hearts < maxHearts(T); return offerable(id) && !T.powers[id]; }
  const canTake = (T, id) => canPick(T, id) && (id === "heal" ? T.picks > 0 : offers(T).includes(id));
  function takePick(T, id) {
    if (!canTake(T, id)) return false;
    if (id === "heal") T.hearts += 1;
    else { T.powers[id] = lvl(T, id) + 1; if (id === "shield") T.hearts += 1; }
    if (id === "cat") T.catLeft += 1;
    T.picks += 1; T.status = "dusk"; T.lastNoise = 0; T.lastWoke = false;
    return true;
  }
  const dragon = (T) => DRAGONS[T.d];
  // Rimehorn's sleep is set by how loud you were last night; the others sleep as they please
  function sleepTonight(T) {
    let si;
    if (dragon(T).flavour !== "memory") si = SLEEP.indexOf(pick(SLEEP));
    else si = T.lastWoke ? 3 : T.lastNoise < 4 ? 0 : T.lastNoise < 8 ? 1 : T.lastNoise < 12 ? 2 : 3;
    return has(T, "draught") ? Math.min(si, V.draught) : si;
  }
  function dusk(T) {
    const firstHere = T.nights[T.d] === 0, free = T.nights[T.d] < V.owl && has(T, "owl");
    T.night += 1; T.nights[T.d] += 1;
    if (free) T.free = (T.free || 0) + 1;
    if (firstHere && has(T, "head")) T.bank += Math.round(dragon(T).goal * V.head);
    const si = sleepTonight(T), base = SLEEP[si].base;
    T.N = { n: T.night, dn: T.nights[T.d], si, rage: base, shown: moodOf(base), moves: 0, sack: 0, gems: 0, gemGold: 0, hums: 0, noise: 0, ended: null, free };
    T.status = "night";
    return T.N;
  }
  // at: which grab of the night this is (the next one, unless told)
  function goldFor(T, m, at) {
    let g = MOVE[m].gold * dragon(T).mult;
    if (m === "gem") { if (has(T, "magpie")) g *= V.magpie; } else if (has(T, "quick")) g *= V.quick;
    const n = at || (T.N ? T.N.moves + 1 : 1);
    if (has(T, "golden") && n % V.golden === 0) g *= 2;
    return Math.round(g);
  }
  const gemsAllowed = (T) => GEMS_A_NIGHT + (has(T, "loupe") ? 1 : 0);
  // each dragon wakes more easily than the last: every grab is louder to him
  function noiseOf(T, m) {
    if (has(T, "silent") && m !== "gem" && T.N && T.N.moves === 0) return 0;
    let n = MOVE[m].noise * (dragon(T).wake || 1);
    if (has(T, "step")) n *= V.step;
    if (m === "big" && has(T, "gloves")) n *= V.gloves;
    if (m === "gem" && has(T, "cutter")) n *= V.cutter;
    if (m === "gem" && has(T, "loupe")) n *= V.loupe;
    if (dragon(T).flavour === "liar" && has(T, "moon")) n *= V.moon;
    if (has(T, "last") && T.hearts === 1) n *= V.last;
    return n;
  }
  function canMove(T, m) { const N = T.N; if (!N || N.ended) return false; if (m === "gem") return N.gems < gemsAllowed(T); return !!MOVE[m]; }
  const after = (T, m) => Math.min(95, T.N.rage + noiseOf(T, m));
  // the look the player sees: true on Ignis and Rimehorn; Vesperax sometimes looks one step calmer than he is
  const face = (T) => (dragon(T).flavour === "liar" && !has(T, "moon") ? T.N.shown : moodOf(T.N.rage));
  // Vesperax can fake his face but not the eclipse: it flares whenever he is truly Growling
  const flare = (T) => dragon(T).flavour === "liar" && moodOf(T.N.rage) >= 3;
  // Thief's Touch: a tingle on any button that would push him to Restless or worse
  const tingle = (T, m) => has(T, "touch") && canMove(T, m) && moodOf(after(T, m)) >= 2;

  function act(T, m) {
    if (!canMove(T, m)) return null;
    const N = T.N, before = N.rage;
    N.rage = after(T, m); N.noise += N.rage - before; N.moves += 1;
    const u = rnd() * 100, ev = { m, idx: N.moves, gold: 0 };
    if (u < N.rage) {
      // Sixth Sense: you freeze before the grab, and he sleeps on. The grab never happened
      if (has(T, "sixth") && rnd() < V.sixth) { N.noise -= N.rage - before; N.rage = before; N.moves -= 1; ev.froze = true; return ev; }
      const cd = T.charmd || (T.charmd = [0, 0, 0]);
      if (has(T, "charm") && !cd[T.d]) { cd[T.d] = 1; if (rnd() < V.charm) ev.charm = true; }
      if (ev.charm) ev.near = true;
      else if (T.catLeft > 0) { T.catLeft -= 1; ev.near = ev.cat = true; ev.dropped = N.sack; N.sack = 0; N.gemGold = 0; }
      else { ev.woke = true; burn(T, ev); return ev; }
    } else if (u < N.rage * (has(T, "tamer") ? V.tnear : has(T, "dare") ? V.near : 1.33)) {
      ev.near = true; // a near miss: a third as likely as a wake, so it stays a rare scare
      if (has(T, "dare")) { ev.dare = V.dare; N.sack += V.dare; }
      if (has(T, "tamer")) { N.rage = Math.min(N.rage, MOODS[0].lo + 1); N.shown = 0; ev.calm = true; }
    }
    if (m === "gem") N.gems += 1;
    ev.gold = goldFor(T, m, N.moves); N.sack += ev.gold;
    if (m === "gem") N.gemGold = (N.gemGold || 0) + ev.gold;
    if (dragon(T).flavour === "liar" && !ev.calm) { const t = moodOf(N.rage); N.shown = t > 0 && rnd() < 0.35 ? t - 1 : t; }
    return ev;
  }
  const humsAllowed = (T) => (has(T, "lullaby") ? 1 : 0);
  function hum(T) {
    const N = T.N; if (!N || N.ended || N.hums >= humsAllowed(T)) return false;
    const to = Math.max(0, moodOf(N.rage) - 1);
    N.hums += 1; N.rage = Math.min(N.rage, MOODS[to].lo + 1); N.shown = moodOf(N.rage);
    return true;
  }
  function burn(T, ev) {
    const N = T.N;
    let kept = has(T, "cloak") ? Math.floor(N.sack * V.cloak) : 0;
    if (has(T, "pockets")) kept = Math.max(kept, Math.min(N.sack, N.gemGold || 0));
    ev.lost = N.sack - kept; ev.kept = kept;
    // Smoke Bomb keeps the heart on a small sack; Getaway keeps it for a price in nights
    if (has(T, "smoke") && N.sack < V.smoke) ev.smoke = true;
    else if (has(T, "getaway")) { ev.getaway = V.getaway; T.lostNights = (T.lostNights || 0) + V.getaway; }
    else T.hearts -= 1;
    T.lastWoke = true; T.lastNoise = N.noise; N.ended = { type: "woke", lost: ev.lost, kept };
    T.bank += kept; T.total += kept;
    T.log.push({ n: N.n, d: T.d, type: "woke", gold: kept, lost: ev.lost });
    close(T);
  }
  function bank(T, forced) {
    const N = T.N; if (!N || N.ended || N.moves === 0) return null;
    N.ended = { type: "bank", gold: N.sack, forced: !!forced }; T.lastWoke = false; T.lastNoise = N.noise;
    const bonus = (has(T, "hoarder") ? Math.round(N.sack * V.hoard) : 0) + (has(T, "fence") ? V.fence : 0);
    if (bonus) { N.ended.gold += bonus; N.ended.bonus = bonus; }
    T.bank += N.sack + bonus; T.total += N.sack + bonus;
    T.log.push({ n: N.n, d: T.d, type: "bank", gold: N.sack + bonus });
    close(T);
    return N.ended;
  }
  // the end of a night: out of hearts, a dragon beaten, out of nights, or on to the next dusk
  function close(T) {
    if (T.hearts <= 0) { T.status = "dead"; T.result = { done: false, why: "burned", total: T.total, nights: counted(T), dragons: T.d }; return; }
    if (T.bank >= dragon(T).goal) {
      T.N.beat = dragon(T).id;
      if (has(T, "kit")) T.hearts = Math.min(maxHearts(T), T.hearts + 1);
      if (T.d === 2) { T.status = "won"; T.result = { done: true, total: T.total, nights: counted(T), hearts: T.hearts, dragons: 3 }; return; }
      T.d += 1; T.bank = 0; T.status = "picking"; return;
    }
    if (counted(T) >= NIGHT_CAP) { T.status = "dawn"; T.result = { done: false, why: "cap", total: T.total, nights: counted(T), dragons: T.d }; return; }
    T.status = "dusk";
  }
  // the final table: finishers by fewest nights (then more hearts, then more gold); everyone else by gold
  function rank(list) {
    return list.slice().sort((a, b) => {
      const A = a.result, B = b.result;
      if (A.done !== B.done) return A.done ? -1 : 1;
      if (A.done) return A.nights - B.nights || B.hearts - A.hearts || B.total - A.total;
      return B.total - A.total;
    });
  }
  const PRIZES = [5, 3, 1], OUT = 2;

  // ---------- bots: they see only what a player sees (his look, the rumble, the tingle), never his number ----------
  const GUESS = [2.5, 7.5, 12.5, 20];
  const STYLES = {
    careful: { heart: 140, picks: ["cat", "step", "lullaby"] },
    steady: { heart: 100, picks: ["quick", "cat", "step"] },
    bold: { heart: 60, picks: ["quick", "magpie", "quick"] },
    jeweller: { heart: 90, picks: ["magpie", "magpie", "quick"] },
    sly: { heart: 100, picks: ["touch", "lullaby", "touch"] },
  };
  function botPick(T, style) {
    const st = STYLES[style];
    if (T.picks > 0 && T.hearts < Math.min(2, maxHearts(T)) && canPick(T, "heal")) return "heal";
    const o = offers(T);
    for (const id of st.picks) if (o.includes(id)) return id;
    return o[0] || "heal";
  }
  function botGuess(T) { let g = GUESS[face(T)]; if (flare(T)) g = Math.max(g, 19); return g; }
  function botMove(T, style) {
    const st = STYLES[style], N = T.N, d = dragon(T);
    if (humsAllowed(T) > N.hums && face(T) >= 2 && hum(T)) return botMove(T, style);
    const need = d.goal - T.bank, guess = botGuess(T);
    const H = st.heart * [1.2, 1.8, 2.6][T.d] * (T.hearts <= 1 ? 2.2 : 1) * (0.7 + rnd() * 0.6);
    let best = "bank", bv = 0.6;
    for (const m of ["small", "big", "gem"]) {
      if (!canMove(T, m)) continue;
      const q = (tingle(T, m) ? Math.max(guess, 19) : guess) / 100 + noiseOf(T, m) / 100, g = goldFor(T, m);
      const v = (1 - q) * g - q * (N.sack + H) + (N.sack + g >= need ? 12 : 0);
      if (v > bv) { bv = v; best = m; }
    }
    if (best === "bank" && N.moves === 0) best = "small";
    if (N.sack >= need) best = "bank";
    return best;
  }
  function playBot(name, style) {
    const T = newThief(name);
    let guard = 0;
    while (!T.result && guard++ < 4000) {
      if (T.status === "picking") { takePick(T, botPick(T, style)); continue; }
      if (T.status === "dusk") dusk(T);
      const m = botMove(T, style);
      if (m === "bank") bank(T); else act(T, m);
    }
    return T;
  }
  const API = { START_HEARTS, NIGHT_CAP, GEMS_A_NIGHT, DRAGONS, SLEEP, MOVE, MOODS, POWERS, PRIZES, OUT, STYLES,
    V, moodOf, lvl, has, counted, maxHearts, setRandom, newThief, offers, canPick, canTake, takePick, dragon, dusk, goldFor, gemsAllowed, noiseOf, canMove, after,
    face, flare, tingle, act, humsAllowed, hum, bank, rank, botPick, botMove, playBot };
  root.DP_HOARD = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
