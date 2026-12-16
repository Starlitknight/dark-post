// Dark Post · Game 7, The Hundred: the page. It draws only what a view gives it: the counts beside the rows for the round being
// played, and the traps of rounds already over. Two modes. Practice vs bots runs the machine here, in the browser, and counts for
// nothing. The real run (REAL) sits on the server: every move is sent there, and the page never holds a trap, the password or the
// machine's seed before the count.
(function () {
  "use strict";
  var $ = function (i) { return document.getElementById(i); }, HX = window.HX, HP = window.HP, FINALISTS = [5, 6, 7, 16];
  var STANDIN = { 5: function (s) { return HP.P.odds(s, 200); }, 6: function (s) { return HP.P.odds(s, 420); }, 7: function (s) { return HP.P.odds(s, 120); }, 16: function (s) { return HP.P.person(s, { heed: 0.25, greed: 1 }); } };
  var S = null, V = null, me = 0, sel = 0, busy = false, muted = false, cell = {}, cnt = [], rowEl = [], ghost = {}, shown = {}, hot = 0, timers = [], seenRules = false, seed = 0, thinking = false, reveal = [], typeT = 0, still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- the server: the real run, and who this player is ----------
  var Q = new URLSearchParams(location.search), TESTER = Q.get("tester") === "1", REAL = false, SEQ = 0, RV = null, SV = null, asking = false;
  function api(method, path, body) { var h = { "Content-Type": "application/json" }; if (TESTER) h["X-Tester"] = "1";
    return fetch(path, { method: method, headers: h, credentials: "same-origin", body: body ? JSON.stringify(body) : undefined }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) { if (!r.ok) { var e = new Error((j && j.error) || "Something went wrong. Try again."); e.data = j; throw e; } return j; }); }); }
  function mirror() { S = { real: true, seed: RV.lineSeed || 1, hist: RV.hist, over: RV.over, bars: RV.bars, key: RV.key, clue: RV.clue, openAt: RV.openAt }; }
  function useView(v) { if (!v) return; SV = v; if (v.roster && v.roster.length) FINALISTS = v.roster.slice(); if (v.n != null && v.n !== "") me = v.n; if (v.me) { RV = v.me; SEQ = v.seq || 0; if (REAL) mirror(); } }
  function remote(a, extra) { return api("POST", "/api/hundred/act", Object.assign({ a: a, seq: SEQ }, extra || {})).then(function (j) { useView(j.view); return j.r; },
    function (e) { if (e.data && e.data.view) useView(e.data.view); toast(e.message); throw e; }); }
  function view() { return REAL ? RV : HX.view(S); }
  function toast(t) { var el = $("toast"); if (!el) { el = document.createElement("div"); el.id = "toast"; el.className = "toast"; document.body.appendChild(el); } el.textContent = t; el.classList.add("on"); clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove("on"); }, 3200); }
  // a move: in practice the rules answer at once; in the real run the server answers, and nothing moves until it has
  function ask(a, extra, local, then) { if (!REAL) { var r = local(); if (r) { note(a, extra, r); then(r); } return; } if (asking) return; asking = true;
    remote(a, extra).then(function (r) { asking = false; if (r) then(r); }, function () { asking = false; }); }
  // practice games are noted for the GameMaster (that one began, and how it went); they count for nothing
  function report(b) { if (REAL) return; try { api("POST", "/api/hundred/practice", b).catch(function () {}); } catch (e) {} }
  // the practice game as the GameMaster sees it: every burn (with that round's traps and when), every letter and place, every
  // guess (refused ones too), the bars, the stand-ins and the count. Sent a moment after each move, at the end, and on leaving.
  var PR = null;
  function prec() { if (!PR || !S || S.real) return null;
    return { id: PR.id, t0: PR.t0, word: S.key, clue: S.clue, decoy: S.decoy || "", hist: S.hist.map(function (e, i) { return [e.x, e.caught ? 1 : 0, e.inRow, e.free, e.gain, e.traps.slice(), e.nerve, PR.tm[i] || null]; }),
      lv: PR.lv, no: PR.no, guesses: S.guesses.map(function (q) { return q.g; }), got: S.got.join(""), placed: S.placed.map(function (c) { return c || "·"; }).join(""),
      lives: S.lives, score: S.score, earned: S.earned, spent: S.spent, tries: S.tries, solved: S.solved, openAt: S.openAt == null ? null : S.openAt, bars: S.bars, dead: S.dead, over: S.over, nerve: Math.round(S.M.nerve) }; }
  function tick() { if (!PR || REAL || PR.done) return; clearTimeout(PR.tt); PR.tt = setTimeout(function () { var g = prec(); if (g) report({ e: "tick", g: g }); }, 1800); }
  function note(a, extra, r) { if (!PR || REAL) return;
    if (a === "claim") { var w = extra.what; PR.lv.push(w === "letter" ? [Date.now(), S.round, "L", S.got[S.got.length - 1]] : w === "clue" ? [Date.now(), S.round, "C", ""] : [Date.now(), S.round, "P", w.slice(6), S.lastPlaced]); }
    if (a === "solve" && !r.bad && !("ok" in r)) PR.no.push([Date.now(), extra.t, r.missing ? "left out " + r.missing.join(", ") : r.misplaced ? "moved a placed letter" : "not in the word list"]);
    tick(); }
  window.addEventListener("pagehide", function () { if (!PR || REAL || PR.done) return; var g = prec(); if (!g) return; try { var body = JSON.stringify({ e: "tick", g: g }); if (!(navigator.sendBeacon && navigator.sendBeacon("/api/hundred/practice", body))) report({ e: "tick", g: g }); } catch (e) {} });

  // ---------- sound: a tick, a soft bell, a thud ----------
  var AC = null;
  function ac() { if (muted) return null; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); return AC; } catch (e) { return null; } }
  function tone(type, f0, f1, dur, vol, delay) { var a = ac(); if (!a) return; var t = a.currentTime + (delay || 0), o = a.createOscillator(), v = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(v); v.connect(a.destination); o.start(t); o.stop(t + dur + 0.03); }
  var NB = null;
  function noise(dur, vol, freq) { var a = ac(); if (!a) return; var i, d, src, f, v, t = a.currentTime; if (!NB) { NB = a.createBuffer(1, a.sampleRate, a.sampleRate); d = NB.getChannelData(0); for (i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.04 ? 1 : 0.25); }
    src = a.createBufferSource(); src.buffer = NB; f = a.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 0.7; v = a.createGain(); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0008, t + dur); src.connect(f); f.connect(v); v.connect(a.destination); src.start(t); src.stop(t + dur + 0.02); }
  var SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98, 1760, 2093];
  function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
  var sfx2 = { pick: function (k) { tone("triangle", 880 + (k % 10) * 40, 820, 0.05, 0.05); buzz(6); },
    ignite: function () { noise(0.35, 0.09, 3200); tone("sine", 140, 420, 0.28, 0.05); },
    pop: function (k) { var f = SCALE[Math.min(SCALE.length - 1, k)]; noise(0.18, 0.14, 1800); tone("sine", f, f, 0.55, 0.09); tone("sine", f * 2, f * 2, 0.35, 0.03, 0.02); tone("triangle", f * 1.5, f * 1.5, 0.4, 0.025, 0.06); buzz(18); },
    cp: function () { [0, 2, 4, 7, 9].forEach(function (k, i) { var f = SCALE[k] * 2; tone("sine", f, f, 0.9, 0.06, 0.08 * i); }); buzz([12, 40, 12, 40, 30]); },
    power: function () { tone("sine", 660, 1320, 0.25, 0.06); tone("triangle", 990, 1980, 0.3, 0.03, 0.05); buzz(10); } };
  var sfx = { tap: function () { tone("sine", 520, 480, 0.05, 0.05); }, tick: function (k) { tone("square", 1500 + (k % 5) * 60, 1300, 0.025, 0.018); }, safe: function () { tone("sine", 660, 660, 0.5, 0.07); tone("sine", 990, 990, 0.6, 0.05, 0.08); }, hit: function () { tone("sawtooth", 150, 40, 0.5, 0.2); tone("square", 90, 45, 0.35, 0.12); }, think: function () { [0, 1, 2, 3, 4, 5].forEach(function (k) { tone("square", 2100 - k * 90 + (k % 2) * 300, 1900, 0.02, 0.012, k * 0.09); }); }, light: function () { noise(0.25, 0.05, 2200); }, burn: function () { noise(0.8, 0.11, 900); tone("sine", 180, 70, 0.5, 0.05); },
    end: function () { [330, 262, 196].forEach(function (f, i) { tone("sine", f, f, 0.7, 0.07, i * 0.2); }); } };

  // ---------- the board ----------
  function build() {
    var h = "", r, c, x; for (r = 0; r < 10; r++) { h += '<div class="row" data-r="' + r + '">'; for (c = 1; c <= 10; c++) { x = r * 10 + c; h += '<button class="n" data-x="' + x + '"><span>' + x + "</span></button>"; } h += '<span class="cnt"></span></div>'; }
    $("grid").innerHTML = h; [].forEach.call($("grid").querySelectorAll(".n"), function (b) { var x = +b.dataset.x; cell[x] = b; b.onclick = function () { tap(x); }; });
    [].forEach.call($("grid").querySelectorAll(".row"), function (el, i) { rowEl[i] = el; cnt[i] = el.lastChild; });
  }
  function fate(x) { var i, e; for (i = V.hist.length - 1; i >= 0; i--) { e = V.hist[i]; if (e.x === x) return e.caught ? " lost" : " mine"; } return ""; }
  function paint(x) { var c = "n" + (V.burnt[x] && x !== hot ? " burnt" + fate(x) : "") + (sel === x || hot === x ? " sel" : "") + (ghost[x] && !shown[x] ? " ghost" : "") + (shown[x] ? " trap" : ""); if (cell[x]._c !== c) { cell[x].className = c; cell[x]._c = c; } }
  function freeIn(r) { var n = 0, x; for (x = r * 10 + 1; x <= r * 10 + 10; x++) if (!V.burnt[x] || x === hot) n++; return n; }
  function render() {
    var x, r, f, t, l = "", i;
    for (x = 1; x <= HX.N; x++) paint(x);
    for (r = 0; r < 10; r++) { f = freeIn(r); t = counts ? counts[r] : 0; if (thinking && !reveal[r]) { cnt[r].className = "cnt wait" + (f ? "" : " hide"); cnt[r].innerHTML = "··"; } else { cnt[r].className = "cnt" + (t ? "" : " zero") + (f ? "" : " hide"); cnt[r].innerHTML = t + "<small>/" + f + "</small>"; } rowEl[r].classList.toggle("on", !!sel && HX.rowOf(sel) === r); cnt[r].setAttribute("aria-label", t + " traps among " + f + " numbers in this row"); }
    for (i = 0; i < Math.max(V.maxLives, V.lives); i++) l += '<svg class="heart' + (i < V.lives ? "" : " gone") + '" viewBox="0 0 24 22" aria-hidden="true"><path d="M12 20.5 3.300 12.200A5.300 5.300 0 0 1 12 5.100a5.300 5.300 0 0 1 8.700 7.100Z"/></svg>'; if (lastLives !== l) { $("lives").innerHTML = l; lastLives = l; }
    $("lives").setAttribute("aria-label", V.lives + " lives");
    track(); $("roundL").textContent = "Round " + (V.over ? V.hist.length : shownRound);
    look(sel || hot); $("burn").disabled = !sel || busy; $("burn").textContent = busy ? "…" : sel ? "Burn " + sel : "Tap a number";
  }
  var counts = null, shownRound = 1, shownNet = 0, bank = 0, lastLives = "";
  function say(t) { $("say").innerHTML = t; }
  function setBank(to) { var from = bank, t0 = performance.now(); bank = to; (function step(t) { var p = Math.min(1, (t - t0) / 500); $("bank").textContent = Math.round(from + (to - from) * p).toLocaleString("en-US"); if (p < 1) requestAnimationFrame(step); })(t0); }
  function oddsLine(x) { var r = HX.rowOf(x), t = counts[r], f = freeIn(r); return "<b>" + x + ".</b> " + (t ? (t === 1 ? "1 trap" : t + " traps") + " among the " + f + " numbers left in this row" + (t >= f ? ". It is certainly under you." : ": about 1 chance in " + (Math.round(f / t * 10) / 10) + " that it is under you.") : "No traps in this row. It is yours for the taking."); }
  function tap(x) { if (busy || !S || S.over || V.dead || V.burnt[x]) return; if (sel === x) { burn(); return; } sel = x; sfx2.pick(x); cell[x].classList.remove("pick"); void cell[x].offsetWidth; cell[x].classList.add("pick"); render(); say(sel ? oddsLine(sel) + " <b>Tap again to burn.</b>" : "Round " + V.round + ". " + V.net + " traps are down. The red figure beside each row says how many are in it."); }

  // ---------- one round ----------
  function burn() {
    if (busy || asking || !sel || !S || S.over) return; var x = sel;
    if (REAL) { busy = true; render(); remote("pick", { x: x }).then(function (ev) { busy = false; if (ev) lit(x, ev); else render(); }, function () { busy = false; sel = 0; render(); }); return; }
    var ev = HX.pick(S, x); if (!ev) return; if (PR) PR.tm.push(Date.now()); tick(); lit(x, ev);
  }
  function lit(x, ev) { var gap;
    busy = true; hot = x; sel = 0; ghost = {}; shown = {}; render(); cell[x].classList.add("lit"); sfx2.ignite(); flame(x, true); mind(burnLine(x), "", true); say("<b>" + x + ".</b> It is alight. Wick shows its traps."); gap = Math.max(14, Math.min(34, 420 / Math.max(1, ev.traps.length)));
    ev.traps.forEach(function (t, k) { timers.push(setTimeout(function () { shown[t] = 1; paint(t); if (k % 2 === 0) sfx.tick(k); }, 160 + k * gap)); });
    timers.push(setTimeout(function () { verdict(ev); }, 160 + ev.traps.length * gap + 200));
  }
  var streak = 0, scanning = false;
  // ---------- icons: one line-drawn set, so the screens say things with pictures instead of sentences ----------
  var ICON = {
    shield: '<path d="M12 3 5 6v6c0 4.400 3 7.900 7 9 4-1.100 7-4.600 7-9V6z"/>',
    mend: '<path d="M11 20 4 13.300A4.300 4.300 0 0 1 11 7.500a4.300 4.300 0 0 1 4.600-1.700"/><path d="M18 9v8M14 13h8"/>',
    aegis: '<path d="M12 3 5 6v6c0 4.400 3 7.900 7 9 4-1.100 7-4.600 7-9V6z"/><path d="M14.600 10.400A3 3 0 1 0 15 13"/><path d="M15 8.500v2.200h-2.200"/>',
    scan: '<path d="M2.500 12S6 6 12 6s9.500 6 9.500 6-3.500 6-9.500 6-9.500-6-9.500-6z"/><circle cx="12" cy="12" r="2.800"/>',
    tell: '<path d="M4 5h16v10h-9l-4 4v-4H4z"/><path d="m9 10 2 2 4-4"/>',
    lantern: '<path d="M10 3h4M12 3v2M8 6h8l1 3v8l-1 3H8l-1-3V9z"/><path d="M12 10.500c1.600 1.600 1.600 3.600 0 4.500-1.600-.900-1.600-2.900 0-4.500z"/>',
    double: '<text x="12" y="16.500" text-anchor="middle">×2</text>',
    interest: '<text x="12" y="16.500" text-anchor="middle">%</text>',
    jackpot: '<path d="M4 18h16l1-10-5 4-4-6-4 6-5-4z"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8.500-8.500M16 7l2.500 2.500M14 9l2 2"/>',
    lock: '<rect x="5.500" y="10.500" width="13" height="9.500" rx="1.500"/><path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500"/>',
    coin: '<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.500 10.500 12 8l2.500 2.500"/>',
    vault: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v6M12 15v6M3 12h6M15 12h6"/>',
    bar: '<path d="M3 17h18l-3.500-7h-11z"/>',
    shuffle: '<path d="M3 7h3c4.500 0 6.500 10 11 10h4M3 17h3c1.800 0 3.100-1.600 4.300-3.500M13.700 9.500C14.900 7.600 16.200 7 18 7h3"/><path d="m18.500 4.500 2.500 2.500-2.500 2.500M18.500 14.500l2.500 2.500-2.500 2.500"/>',
    del: '<path d="M9 5h11v14H9l-6-7z"/><path d="m12 9.500 5 5M17 9.500l-5 5"/>',
    flame: '<path d="M12 3c3 3.500 5 6 5 9.500a5 5 0 0 1-10 0C7 10 9 9 9.500 6.500 11 8 11.500 9 12 3z"/>'
  };
  var COIN = '<img class="coinimg" src="coin.webp" alt="">';
  function ico(k, cls) { return '<svg class="ic ' + (cls || "") + '" viewBox="0 0 24 24" aria-hidden="true">' + ICON[k] + "</svg>"; }
  function points() { return V ? V.earned - V.spent : 0; } // levels waiting to be spent
  function choiceSheet(done) { // the fork. A level is one point: a new letter, where one of yours goes, or the clue. One of them.
    var canL = V.got.length < V.len, canP = V.canPlace, canC = !!V.canClue, pts = points(),
      fin = function () { if (points() && !V.over && !V.solved && (V.got.length < V.len || V.canPlace || V.canClue)) choiceSheet(done); else if (done) done(); };
    if (!canL && !canP && !canC) { if (done) done(); return; }
    sheet('<div class="th"><span class="lvbig">' + V.earned + '</span><span class="ptbig has">' + COIN + "<b>" + pts + '</b></span></div><p class="chq">Choose one</p><div class="fork three">' +
      '<button class="fk" id="chL"' + (canL ? "" : " disabled") + '><span class="fkpic"><span class="ftile">?</span></span><b>Letter</b><small>' + (canL ? "A new one" : "All " + V.len + " found") + "</small></button>" +
      '<button class="fk" id="chP"' + (canP ? "" : " disabled") + '><span class="fkpic"><span class="slotpic"><i></i><i></i><i class="on">?</i><i></i><i></i></span></span><b>Place</b><small>' + (canP ? "Where one goes" : V.got.length ? "All placed" : "Needs a letter") + "</small></button>" +
      '<button class="fk" id="chC"' + (canC ? "" : " disabled") + '><span class="fkpic"><span class="cluepic">“ ”</span></span><b>Clue</b><small>' + (canC ? (V.lie ? "Two hints. One lies" : "A hint, once") : V.hasClue ? "Already yours" : "No clue") + "</small></button>" +
      '</div><button class="btn line" id="later">Later</button>');
    $("chL").onclick = function () { if (!canL) return; sfx2.pick(2); letterSheet(fin, function () { choiceSheet(done); }); };
    $("chP").onclick = function () { if (!canP) return; sfx2.pick(5); placeSheet(fin, function () { choiceSheet(done); }); };
    $("chC").onclick = function () { if (!canC) return; sfx2.pick(7); clueSheet(fin, function () { choiceSheet(done); }); };
    $("later").onclick = function () { closeSheet(); if (done) done(); };
  }
  function slotsHTML(fresh) { return V.placed.map(function (c, i) { return '<span class="sl' + (c ? " on" : "") + (i === fresh ? " new" : "") + '">' + c + "</span>"; }).join(""); }
  function ordinal(n) { return ["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth"][n - 1] || n + "th"; }
  function placeLine(i, c) { return ["Fine. ", "Alright. ", "Okay. "][V.spent % 3] + c + " is letter number " + (i + 1) + "."; }
  function placeSheet(then, back) { // tap one of your letters and it drops into its place in the word
    var done = false, left = {}, list = [];
    V.got.forEach(function (c) { left[c] = (left[c] || 0) + 1; }); V.placed.forEach(function (c) { if (c) left[c]--; });
    Object.keys(left).sort().forEach(function (c) { for (var k = 0; k < left[c]; k++) list.push(c); });
    sheet('<p class="kick">Level ' + V.earned + '</p><div class="slots big" id="slots">' + slotsHTML(-1) + '</div><p class="lhint" id="phint">Tap a letter to see where it goes</p><div class="ppick" id="ppick">' +
      list.map(function (c, i) { return '<button class="pk" data-c="' + c + '" style="--r:' + TILT[i % 8] + 'deg">' + c + "</button>"; }).join("") +
      '</div><button class="btn solid" id="pnext" disabled>Continue</button><button class="btn line" id="pback">Back</button>');
    $("pback").onclick = function () { if (!done) back(); };
    [].forEach.call($("ppick").querySelectorAll(".pk"), function (b) { b.onclick = function () { if (done) return; ask("claim", { what: "place:" + b.dataset.c }, function () { return HX.claim(S, "place:" + b.dataset.c); }, function () { if (done) return; done = true; V = view();
      b.classList.add("gone"); $("slots").innerHTML = slotsHTML(V.lastPlaced); sfx2.power(); tone("sine", 990, 990, 0.5, 0.05, 0.15); buzz(15);
      $("phint").textContent = ordinal(V.lastPlaced + 1) + " letter"; $("pback").hidden = true; mind(placeLine(V.lastPlaced, b.dataset.c), ""); render(); timers.push(setTimeout(function () { $("pnext").disabled = false; }, 500)); }); }; });
    $("pnext").onclick = function () { closeSheet(); timers.push(setTimeout(then, 250)); };
  }
  function checkpoint(done) { // a level brings one point, and the fork: a letter or a place
    if (V.over || V.solved || !points()) { done(); return; } sfx2.cp(); $("fill").classList.remove("pop"); void $("fill").offsetWidth; $("fill").classList.add("pop");
    choiceSheet(done); }
  function letterSheet(then, back) { // one face-down tile; tap it and the next letter of the password turns over
    var turned = false;
    sheet('<p class="kick">Level ' + V.earned + '</p><div class="lflip"><button class="bigtile" id="bigt" aria-label="Turn over your letter"><span class="bk">?</span><span class="fr"></span></button></div><p class="lhint" id="lhint">Tap to turn over a letter</p><div class="trayrow">' + ico("key") + '<div class="tray big">' + trayHTML(false) + '</div></div><p class="anyorder">' + ico("shuffle", "sm") + 'In the word. Order unknown.</p><button class="btn solid" id="lnext" disabled>Continue</button><button class="btn line" id="lback">Back</button>');
    $("lback").onclick = function () { if (!turned) back(); };
    $("bigt").onclick = function () { if (turned) return; ask("claim", { what: "letter" }, function () { return HX.claim(S, "letter"); }, function () { if (turned) return; turned = true; V = view(); var c = V.got[V.got.length - 1]; $("bigt").querySelector(".fr").textContent = c; $("bigt").classList.add("on"); sfx2.power(); tone("sine", 990, 990, 0.5, 0.05, 0.15); buzz(15);
      $("lhint").textContent = "A letter in the word"; $("lback").hidden = true; mind(letterLine(), ""); render(); timers.push(setTimeout(function () { var tr = $("sheet").querySelector(".tray"); if (tr) tr.innerHTML = trayHTML(false); $("lnext").disabled = false; }, 650)); }); };
    $("lnext").onclick = function () { closeSheet(); timers.push(setTimeout(then, 250)); };
  }
  function cluesHTML(cs, cls) { return (cs || []).map(function (c) { return "<b>" + String(c).replace(/</g, "&lt;") + "</b>"; }).join('<em class="' + (cls || "or") + '">or</em>'); }
  function clueSheet(then, back) { // one face-down card; tap it and the clue turns over beside Wick's lie (two, in an order rolled for the run). It costs the level, like a letter
    var turned = false;
    sheet('<p class="kick">Level ' + V.earned + '</p><div class="lflip"><button class="bigtile cluecard" id="bigc" aria-label="Turn over the clue"><span class="bk">“ ”</span><span class="fr"></span></button></div><p class="lhint" id="chint">Tap to turn over the clue</p><p class="anyorder">' + (V.lie ? "Wick slips a lie in with it. It costs this level: one letter fewer." : "It costs this level: one letter fewer.") + '</p><button class="btn solid" id="cnext" disabled>Continue</button><button class="btn line" id="cback">Back</button>');
    $("cback").onclick = function () { if (!turned) back(); };
    $("bigc").onclick = function () { if (turned) return; ask("claim", { what: "clue" }, function () { return HX.claim(S, "clue"); }, function () { if (turned) return; turned = true; V = view();
      var fr = $("bigc").querySelector(".fr"); fr.innerHTML = cluesHTML(V.clues); fr.classList.toggle("two", (V.clues || []).length > 1); $("bigc").classList.add("on"); sfx2.power(); tone("sine", 990, 990, 0.5, 0.05, 0.15); buzz(15);
      $("chint").textContent = (V.clues || []).length > 1 ? "One of them is a lie" : "The clue"; $("cback").hidden = true; mind((V.clues || []).length > 1 ? "Two hints. One of them is mine. Your letters will tell you which, if you have enough of them." : "Fine. Here's your hint. Don't say I never gave you anything.", ""); render(); timers.push(setTimeout(function () { $("cnext").disabled = false; }, 650)); }); };
    $("cnext").onclick = function () { closeSheet(); timers.push(setTimeout(then, 250)); };
  }
  function nudge(id) { var el = $(id); el.classList.remove("no"); void el.offsetWidth; el.classList.add("no"); }
  function usePower() { if (busy || !S || S.over) return; if (points() && (V.got.length < V.len || V.canPlace || V.canClue)) choiceSheet(null); else nudge("p_tree"); }
  function track() { var span = V.cpNext - V.cpPrev, into = Math.max(0, V.score - V.cpPrev), pts = points();
    $("fill").style.width = (Math.min(1, into / span) * 100).toFixed(2) + "%"; $("lvl2").textContent = V.earned;
    var tr = trayHTML(false), tp = "", q; if ($("pw")._h !== tr) { var was = $("pw")._s || "", cur = trayOrder().map(function (t) { return t.c + t.at; }).join(","), wl = was ? was.split(",") : [], cl = cur ? cur.split(",") : [], ti = 0; while (ti < cl.length && wl[ti] === cl[ti]) ti++; $("pw").innerHTML = tr; if (ti < cl.length) { /* the first tile that changed: a new letter, or one that just found its place */ var nt = $("pw").querySelectorAll(".tt")[ti]; if (nt) nt.classList.add("new"); } $("pw")._h = tr; $("pw")._s = cur; }
    var ct = (V.clues || []).join("|") + "|" + (V.hasClue ? 1 : 0); if ($("clue")._t !== ct) { $("clue").innerHTML = V.clues ? '<span class="ck">' + (V.clues.length > 1 ? "One lies" : "Clue") + "</span>" + cluesHTML(V.clues) : V.hasClue ? '<span class="ck">Clue</span><i class="locked">Spend a level to see it</i>' : ""; $("clue")._t = ct; }
    for (q = 0; q < HX.TRIES; q++) tp += '<i class="' + (q < HX.TRIES - V.triesLeft ? "used" : "") + '"></i>'; $("tries").innerHTML = tp;
    $("p_tree").innerHTML = COIN + "<i>" + pts + "</i>"; $("p_tree").setAttribute("aria-label", pts + (pts === 1 ? " level" : " levels") + " to spend"); $("p_tree").className = "ichip coin" + (pts ? " has glow" : "");
    $("solve").disabled = busy || !S || S.over || V.solved || !V.triesLeft; }
  function verdict(ev) {
    var b = cell[ev.x], g, br, cr;
    V = view();
    flame(ev.x, false); b.classList.remove("lit"); b.classList.add("burning"); embers(ev.x, ev.caught); sfx.burn();
    if (ev.caught) { streak = 0; b.classList.add("caught"); $("eye").classList.add("wide"); mind(caughtLine(ev), "hit"); $("grid").classList.remove("shake"); void $("grid").offsetWidth; $("grid").classList.add("shake"); sfx.hit(); say('<span class="r">Caught on ' + ev.x + ".</span> " + (ev.shielded ? "<b>Your shield took it.</b> No life lost. " : "It was one of " + ev.inRow + " in that row. ") + (V.lives ? V.lives + (V.lives === 1 ? " life" : " lives") + " left." : "That was your last life.")); }
    else { streak++; b.classList.add("safe"); sfx2.pop(streak - 1); $("grid").classList.remove("thud"); void $("grid").offsetWidth; $("grid").classList.add("thud"); mind(ev.doubled ? "Doubled. " + ev.gain + ". Nice one." : safeLine(ev), ""); setBank(V.score); br = b.getBoundingClientRect(); cr = $("play").getBoundingClientRect(); g = document.createElement("span"); g.className = "gain"; g.textContent = "+" + ev.gain; g.style.left = br.left - cr.left + "px"; g.style.top = br.top - cr.top - 6 + "px"; $("play").appendChild(g); timers.push(setTimeout(function () { g.remove(); }, 950)); say("<b>Banked " + ev.x + ".</b> " + (ev.inRow ? "The row held " + ev.inRow + (ev.inRow === 1 ? " trap" : " traps") + "; none was under you." : "That row was clear.")); }
    render(); timers.push(setTimeout(function () { if (ev.cp) checkpoint(function () { next(ev); }); else next(ev); }, ev.caught ? 1300 : 820));
  }
  function next(ev) {
    [].forEach.call(document.querySelectorAll(".n.lant"), function (c) { c.classList.remove("lant"); }); var b = cell[ev.x]; b.classList.remove("caught", "safe", "burning", "lit"); b._c = ""; hot = 0; ghost = {}; ev.traps.forEach(function (t) { if (!V.burnt[t]) ghost[t] = 1; }); shown = {}; $("eye").classList.remove("wide");
    if (V.over) { busy = false; counts = null; render(); b.classList.add("fresh"); mind(lastLine(), "hit"); sfx.end(); timers.push(setTimeout(end, 1300)); return; }
    if (V.dead) { busy = false; counts = null; render(); b.classList.add("fresh"); sfx.end(); mind("No hearts left. You can still try the door. " + V.triesLeft + (V.triesLeft === 1 ? " try" : " tries") + " left.", "hit"); timers.push(setTimeout(openSolve, 1500)); return; }
    counts = V.rows; shownRound = V.round; shownNet = V.net; render(); b.classList.add("fresh"); timers.push(setTimeout(function () { b.classList.remove("fresh"); }, 1300));
    if (V.vault) { ghost = {}; counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; render(); busy = false; say("<b>The vault is open.</b> " + V.vault + (V.vault === 1 ? " burn" : " burns") + " left, and no traps. Take the biggest numbers you can."); return; }
    think(function () { $("say").innerHTML = "<b>Round " + V.round + ":</b> " + V.net + " traps down." + (V.round === 2 ? " The grey rings are where they were a moment ago." : " Tap a number to see its odds."); });
  }
  // ---------- the machine: it lays its traps where you can see it working, and it says what it has noticed ----------
  function think(done) {
    var sc = $("scan"), r, T = still ? 60 : 480; thinking = true; busy = true; reveal = []; render(); $("eye").classList.add("think"); sfx.think(); mind(thinkLine(), "dim", true);
    sc.classList.remove("go"); void sc.offsetWidth; sc.classList.add("go");
    for (r = 0; r < 10; r++) (function (r2) { timers.push(setTimeout(function () { reveal[r2] = 1; render(); }, T * (r2 + 0.6) / 10)); })(r);
    timers.push(setTimeout(function () { thinking = false; busy = false; $("eye").classList.remove("think"); sc.classList.remove("go"); render(); mind(roundLine(), ""); if (done) done(); }, T + 140));
  }
  function mind(t, cls, fast) { var el = $("mind"), k = 0, my = ++typeT, tag = tellTag; tellTag = null; el.className = "mind " + (cls || ""); $("eye").parentNode.classList.remove("pop"); void el.offsetWidth; $("eye").parentNode.classList.add("pop"); function fin() { if (tag) { var sp = document.createElement("span"); sp.className = "tag " + tag; sp.textContent = tag === "lie" ? "Lie" : "True"; el.appendChild(sp); } } if (still) { el.textContent = t; fin(); return; } el.textContent = ""; (function step() { if (my !== typeT) return; k = Math.min(t.length, k + (fast ? 3 : 2)); el.textContent = t.slice(0, k); $("eye").classList.toggle("talk", k < t.length); if (k < t.length) setTimeout(step, 22); else fin(); })(); }
  var tellTag = null;
  function look() {}
  function span(r) { return (r * 10 + 1) + " to " + (r * 10 + 10); }
  function stats() { var H = S.hist, n = H.length, dig = new Array(10).fill(0), same = 0, back = 0, bold = 0, best = 0, run = 0, i; for (i = 0; i < n; i++) { dig[H[i].x % 10]++; if (H[i].inRow) bold++; run = H[i].caught ? 0 : run + 1; if (i) { if (H[i - 1].x % 10 === H[i].x % 10) same++; if (H[i - 1].traps.indexOf(H[i].x) >= 0) back++; } } for (i = 1; i < 10; i++) if (dig[i] > dig[best]) best = i; return { n: n, dig: dig, best: best, same: same, back: back, bold: bold, run: run }; }
  // Wick. The machine has a name, a ledger and a temper. What it says about the player's own picks and about the row counts is
  // always true. Every third round it also makes a claim about one number, and that claim may be a lie: the number and the claim
  // are both chosen from the player's picks alone, never from where the traps are, so a claim tells the player nothing. It owns up after.
  var said = [], once = [], claim = null;
  function choose(list) { var i, k, plain; for (i = 0; i < list.length; i++) { if (!list[i]) continue; k = list[i][0]; plain = /^[a-z]\d+$/.test(k); if ((plain ? once : said).indexOf(k) < 0) { if (plain) once.push(k); else { said.push(k); if (said.length > 7) said.shift(); } return list[i][1]; } } once = once.filter(function (k2) { return k2[0] !== list[list.length - 1][0][0]; }); for (i = list.length - 1; i >= 0; i--) if (list[i]) return list[i][1]; return ""; }
  function hsh(salt) { var h = 7 + salt + (S.seed % 9973), i; for (i = 0; i < S.hist.length; i++) h = (h * 31 + S.hist[i].x * 131 + i) % 1000003; return h; }
  function prime(x) { var d; if (x < 2) return false; for (d = 2; d * d <= x; d++) if (x % d === 0) return false; return true; }
  function who() { return me === "T" ? "Tester" : me ? "P" + me : "you"; }
  function thinkLine() { var n = S.hist.length; return n ? ["Hmm.", "Give me a second.", "Thinking.", "Let me guess where you'll go.", "Hang on.", "Okay. Got it.", "Moving things around."][n % 7] : "Setting up the traps."; }
  function burnLine(x) { var n = S.hist.length;
    return choose([
      x === 1 && ["b_1", "1? Risking a heart for one point. Brave."], x === 7 && ["b_7", "Lucky 7. Let's see how lucky."], x === 13 && ["b_13", "13. Not superstitious? Good."],
      x === 100 && ["b_100", "The big one. Of course."], x === 99 && ["b_99", "99. So close to 100."],
      ["b1", x + ". Are you sure? Too late."], ["b2", x + ". Let's see."], ["b3", "Okay, " + x + "."], ["b4", x + ". Fingers crossed. Yours, not mine."], ["b5", x + ". Here we go."], ["b6", x + ". Interesting pick."]]); }
  function claimLine(ev) { // owning up to what it said about a number last round
    if (!claim) return null; var c = claim, x = c.x, trap = ev.traps.indexOf(x) >= 0, took = ev.x === x; claim = null;
    if (c.says === "clear") return took ? (trap ? "I said " + x + " was safe. I lied. Sorry. Not sorry." : "See? " + x + " was safe. I told you.")
      : (trap ? x + " was a trap, by the way. Good call not trusting me." : x + " really was safe. I was telling the truth for once.");
    return took ? (trap ? "I told you to stay off " + x + ". I warned you." : "You ignored me about " + x + ". Fair enough. I was bluffing.")
      : (trap ? x + " was a trap, like I said. You're welcome." : "There was nothing on " + x + ". I just didn't want you to have it.");
  }
  function caughtLine(ev) { var q = stats(), n = q.n, e = ev.x % 10, x = ev.x, before = 0, i, c = claimLine(ev); if (c) return c; for (i = n - 2; i >= 0 && !S.hist[i].caught; i--) before++;
    return choose([
      before >= 5 && ["c_wait", "Finally. I've been waiting " + before + " rounds for that."],
      n > 1 && S.hist[n - 2].traps.indexOf(x) >= 0 && ["c_back", "You went back to " + x + ". I never moved."],
      n > 1 && S.hist[n - 2].traps.indexOf(x) >= 0 && ["c_back2", x + " was guarded last round too. I left it there for you."],
      n >= 4 && q.best === e && q.dig[e] >= 3 && ["c_dig", x + " again. " + q.dig[e] + " of your " + n + " picks end in " + e + ". I noticed."],
      n >= 4 && q.best === e && q.dig[e] >= 3 && ["c_dig2", "Another one ending in " + e + ". That's " + q.dig[e] + " of " + n + ". Easy."],
      n > 1 && S.hist[n - 2].x % 10 === e && ["c_same", "Same spot in the row as last time. I saw it coming."],
      n > 1 && Math.min(Math.abs(S.hist[n - 2].x % 10 - e), 10 - Math.abs(S.hist[n - 2].x % 10 - e)) === 1 && ["c_next", "Right next to where you went last time. You drift."],
      ev.inRow >= 2 && ev.inRow / Math.max(1, ev.free) >= 0.25 && ["c_odds", ev.inRow + " of " + ev.free + " in that row were traps. You knew that."],
      x >= 90 && ["c_greed", x + ". Everyone goes for the big numbers."],
      ev.inRow >= 3 && ["c_bold", ev.inRow + " traps in that row and you still went in. Brave."],
      ["c1", "Got you."], ["c2", "There you are, " + who() + "."], ["c3", "Caught you on " + x + "."], ["c4", x + " was mine."], ["c5", "I had a feeling you'd go there."], ["c6", "Sorry. Not really."]]); }
  function safeLine(ev) { var q = stats(), x = ev.x, risky = ev.inRow && ev.inRow / Math.max(1, ev.free) >= 0.3, c = claimLine(ev); if (c) return c;
    return choose([
      q.run >= 8 && q.run % 4 === 0 && ["s_run8", q.run + " in a row. Okay, now I'm annoyed."],
      q.run >= 4 && q.run % 4 === 0 && ["s_run", q.run + " in a row. Lucky streak."],
      !ev.inRow && !q.bold && q.n >= 3 && ["s_free", x + ". You only take the safe ones, huh? That won't last."],
      risky && ["s_risk", "You walked past " + ev.inRow + " of my traps for " + x + ". Nice."],
      ev.inRow && ["s_g1", "Missed you on " + x + ". Next time."], ev.inRow && ["s_g2", x + ". Fine, keep it."], ev.inRow && ["s_g3", "You'll take a risk for " + x + ". Good to know."], ev.inRow && ["s_g4", "That was close."],
      !ev.inRow && ["s_f1", x + ". Nothing there. Take it."], !ev.inRow && ["s_f2", x + " was free. Enjoy."], !ev.inRow && ["s_f3", "Sure, take " + x + "."], ["s_x", x + " is yours."]]); }
  function makeClaim() { var n = S.hist.length, pool = [], x, r; if (claim || n < 2 || n % 3 !== 2) return null; for (x = 1; x <= HX.N; x++) { r = HX.rowOf(x); if (!V.burnt[x] && counts[r] > 0 && counts[r] < freeIn(r)) pool.push(x); } if (!pool.length) return null;
    claim = { x: pool[hsh(1) % pool.length], says: hsh(2) % 2 ? "clear" : "trap" }; x = claim.x;
    return claim.says === "clear" ? ["Between us, " + who() + ": " + x + " is safe.", "Go for " + x + ". Nothing on it. Trust me.", x + " is empty. I'm being nice today."][hsh(3) % 3]
      : ["Stay away from " + x + ".", "I wouldn't touch " + x + " if I were you.", "Not " + x + ". Anything but " + x + "."][hsh(3) % 3]; }
  function roundLine() {
    var q = stats(), n = q.n, r, top = 0, free = 0, H = S.hist, L = H[n - 1], K = H[n - 2], c;
    for (r = 1; r < 10; r++) if (counts[r] >= counts[top]) top = r; for (r = 0; r < 10; r++) if (!counts[r] && freeIn(r)) free++;
    if (!n) return "I'm Wick. My password opens a vault full of gold. Earn it one letter at a time, " + who() + ".";
    c = makeClaim(); if (c) return c;
    return choose([
      V.lives === 1 && L.caught && ["r_last", "One heart left. Careful now."],
      V.lives === 1 && ["r_last2", "One heart left. I only need to be right once."],
      L.caught && ["r_took" + V.lives, "That's " + (V.maxLives - V.lives) + " of your " + V.maxLives + " hearts gone."],
      K && !L.caught && K.traps.indexOf(L.x) >= 0 && ["r_echo", "You went right where my trap was last round. Gutsy."],
      n >= 5 && q.dig[q.best] >= 3 && q.dig[q.best] / n >= 0.3 && ["r_dig", q.dig[q.best] + " of your " + n + " picks end in " + q.best + ". I've noticed."],
      K && K.x % 10 === L.x % 10 && ["r_same", K.x + ", then " + L.x + ". Same last digit. Habit, or a trick?"],
      K && HX.rowOf(K.x) === HX.rowOf(L.x) && ["r_row", "Two in a row from " + span(HX.rowOf(L.x)) + ". You like it there."],
      n >= 5 && !q.bold && ["r_meek", n + " rounds and not one risk. Playing it safe, huh?"],
      !free && ["r_nofree", "No safe rows this time. Sorry."],
      free === 1 && ["r_onefree", "Only one safe row left."],
      V.score >= 500 && ["r_rich", V.score + " banked. Don't get comfortable."],
      top >= 7 && counts[top] >= 2 && ["r_top", counts[top] + " traps in " + span(top) + ". That's where the big numbers are."],
      ["r1", "You think you're being random. Everyone does."], ["r2", "Twelve players are already gone. Just you four left."], ["r3", "Take your time. I'm not going anywhere."],
      ["r4", "Go on. Surprise me."], ["r5", V.net + " traps now. I get one more every round."], ["r6", "I'm watching how you pick. Just so you know."], ["r7", "Your move."], ["r8", "The number you want is out there. I know which one."]]);
  }
  function lastLine() { return V.lives ? "Nothing left to burn. That was fun." : "That's your last heart, " + who() + ". " + S.hist.length + " rounds. Not bad."; }
  // ---------- fire: the number you burn catches, flares, and leaves a scorch ----------
  var FX = null, fxc = null, P = [], F = [], flames = {}, raf = 0, DPR = Math.min(2, window.devicePixelRatio || 1);
  function fit() { FX = $("fx"); var r = $("play").getBoundingClientRect(); if (r.width < 50) return; FX.width = r.width * DPR; FX.height = r.height * DPR; fxc = FX.getContext("2d"); }
  function at(x) { var b = cell[x].getBoundingClientRect(), c = $("play").getBoundingClientRect(); return { x: b.left - c.left + b.width / 2, y: b.top - c.top + b.height / 2 }; }
  function spark(p, spread, up, life, size, red) { P.push({ x: p.x + (Math.random() - 0.5) * spread, y: p.y + (Math.random() - 0.3) * spread * 0.6, vx: (Math.random() - 0.5) * (up ? 40 : 330), vy: up ? -50 - Math.random() * 120 : (Math.random() - 0.6) * 330, life: 1, k: 1 / (life * (0.6 + Math.random() * 0.8)), s: size * (0.5 + Math.random()), red: red }); }
  function flame(x, on) { if (still) return; if (on) flames[x] = at(x); else delete flames[x]; run(); }
  function embers(x, red) { if (still) return; var p = at(x), i; F.push({ x: p.x, y: p.y, life: 1, red: red }); for (i = 0; i < 70; i++) spark(p, 22, i % 2 === 0, 0.55, 3.2, red); run(); }
  function glow(x, y, r, a, red) { var g = fxc.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, red ? "rgba(255,225,215," + a + ")" : "rgba(255,255,245," + a + ")"); g.addColorStop(0.35, red ? "rgba(255,70,50," + a * 0.8 + ")" : "rgba(255,200,110," + a * 0.75 + ")"); g.addColorStop(1, "rgba(255,90,20,0)"); fxc.fillStyle = g; fxc.beginPath(); fxc.arc(x, y, r, 0, 6.283); fxc.fill(); }
  function run() { if (raf || !fxc) return; var t0 = performance.now(); raf = requestAnimationFrame(function step(t) { var dt = Math.min(0.05, (t - t0) / 1000), i, q, a, k, live = 0; t0 = t; for (k in flames) { live = 1; spark(flames[k], 16, true, 0.5, 2.2, false); if (Math.random() < 0.5) spark(flames[k], 12, true, 0.5, 1.6, false); }
      fxc.setTransform(DPR, 0, 0, DPR, 0, 0); fxc.clearRect(0, 0, FX.width, FX.height); fxc.globalCompositeOperation = "lighter";
      for (k in flames) glow(flames[k].x, flames[k].y, 26 + Math.random() * 4, 0.45, false);
      for (i = F.length - 1; i >= 0; i--) { q = F[i]; q.life -= dt / 0.38; if (q.life <= 0) { F.splice(i, 1); continue; } a = q.life; glow(q.x, q.y, 18 + (1 - a) * 62, a * a, q.red); if (a > 0.6) glow(q.x, q.y, 14, 1, q.red); }
      for (i = P.length - 1; i >= 0; i--) { q = P[i]; q.life -= q.k * dt; if (q.life <= 0) { P.splice(i, 1); continue; } q.x += q.vx * dt + Math.sin(t / 90 + i) * 0.3; q.y += q.vy * dt; q.vy -= 40 * dt; q.vx *= 0.96; a = q.life;
        fxc.fillStyle = q.red ? (a > 0.6 ? "rgba(255,190,170," + a + ")" : "rgba(255,59,48," + a + ")") : a > 0.66 ? "rgba(255,244,214," + a + ")" : a > 0.33 ? "rgba(255,166,60," + a + ")" : "rgba(190,70,24," + a * 1.4 + ")"; fxc.beginPath(); fxc.arc(q.x, q.y, Math.max(0.4, q.s * (0.4 + a * 0.6)), 0, 6.283); fxc.fill(); }
      if (P.length || F.length || live) raf = requestAnimationFrame(step); else { raf = 0; fxc.clearRect(0, 0, FX.width, FX.height); } }); }

  // the letters you own, as a loose pile: sorted A to Z and tumbled, never in slots, so nothing suggests where they go
  var TILT = [-9, 6, -4, 10, -7, 3, -11, 8], LIFT = [1, -2, 2, -1, 0, 2, -2, 1];
  function trayOrder() { var free = V.got.slice(), out = []; V.placed.forEach(function (c, i) { if (c) { free.splice(free.indexOf(c), 1); out.push({ c: c, at: i }); } });
    return out.concat(free.sort().map(function (c) { return { c: c, at: -1 }; })); }
  function trayHTML(buy, pts) { var k = 0, h = trayOrder().map(function (t) { return t.at >= 0 ? '<span class="tt pl">' + t.c + "<sub>" + (t.at + 1) + "</sub></span>" : '<span class="tt" style="--r:' + TILT[k % 8] + 'deg;--y:' + LIFT[k++ % 8] + 'px">' + t.c + "</span>"; }).join("");
    if (buy && V.got.length < V.len) h += '<button class="tt buy" id="buyL"' + (pts ? "" : " disabled") + ' aria-label="Buy a letter">?</button>';
    return '<span class="pile">' + (h || '<span class="none">No letters yet</span>') + '</span><span class="pcount">' + V.got.length + "<small>/" + V.len + "</small></span>"; }
  function openSolve() { if (busy || !S || S.over || !V.triesLeft) return; var T = still ? 0 : 1, typed = "", warned = "", freeN = V.placed.filter(function (c) { return !c; }).length;
    function full() { var j = 0, g = ""; V.placed.forEach(function (c) { if (c) g += c; else if (j < typed.length) g += typed[j++]; }); return typed.length === freeN ? g : typed; }
    function status() { var st = {}; V.got.forEach(function (c) { st[c] = 1; }); return st; } // a try says only right or wrong, so the keys light up just the letters you hold
    function keys() { var st = status(); [].forEach.call($("kb").querySelectorAll(".k[data-c]"), function (b) { var c = b.dataset.c; b.className = "k" + (c in st ? " c" + st[c] : ""); }); }
    function show() { var boxes = $("otp") ? [].slice.call($("otp").querySelectorAll(".ob")) : [], j = 0, cur = false; boxes.forEach(function (b, k) { var c = V.placed[k];
      if (c) { b.textContent = c; b.className = "ob lock"; return; } var t = typed[j++] || ""; b.textContent = t; b.className = "ob" + (t ? " typed" : "") + (!t && !cur ? " cur" : ""); if (!t) cur = true; }); }
    function grid(newest) { var h = "", i, k; V.guesses.forEach(function (q, gi) { var right = V.solved && gi === V.guesses.length - 1; h += '<div class="wrow ' + (right ? "right" + (gi === newest ? " flip" : "") : "wrong" + (gi === newest ? " shake" : "")) + '">' + q.g.split("").map(function (c, ci) { return '<span' + (right ? ' class="c2"' : "") + ' style="--d:' + ci * 95 + 'ms">' + c + "</span>"; }).join("") + "</div>"; });
      if (!V.over && V.triesLeft) { h += '<div class="otp wrow" id="otp">'; for (k = 0; k < V.len; k++) h += '<span class="ob"></span>'; h += "</div>"; for (i = 1; i < V.triesLeft; i++) { h += '<div class="wrow e">'; for (k = 0; k < V.len; k++) h += "<span></span>"; h += "</div>"; } }
      $("wgrid").innerHTML = h; show(); }
    var KB = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"], kb = KB.map(function (row, ri) { return '<div class="krow">' + row.split("").map(function (c) { return '<button class="k" data-c="' + c + '">' + c + "</button>"; }).join("") + (ri === 2 ? '<button class="k kdel" id="kdel" aria-label="Delete">' + ico("del") + "</button>" : "") + "</div>"; }).join("");
    sheet('<div class="vh">' + VA.vault(true) + '</div>' + (V.clues ? '<p class="clue door"><span class="ck">' + (V.clues.length > 1 ? "One lies" : "Clue") + "</span>" + cluesHTML(V.clues) + "</p>" : V.hasClue ? '<p class="clue door"><span class="ck">Clue</span><i class="locked">Not taken</i></p>' : "") + '<div class="wgrid" id="wgrid"></div><div class="trayrow">' + ico("key") + '<div class="tray big">' + trayHTML(false) + '</div></div><div class="kb" id="kb">' + kb + '</div><div class="two">' + (V.dead ? "" : '<button class="btn line" id="nv">Back</button>') + '<button class="btn solid gold-b" id="say2"></button></div>');
    function label() { $("say2").textContent = warned ? "Try anyway" : HX.TRIES === 1 ? "Open the vault" : "Try · " + V.triesLeft + " left"; } grid(-1); keys(); label();
    function type(c) { if (busy || V.over) return; if ($("otp")) $("otp").classList.remove("bad"); if (c === "del") typed = typed.slice(0, -1); else if (typed.length < freeN) typed += c; if (warned && full() !== warned) { warned = ""; label(); } tone("triangle", c === "del" ? 300 : 700 + typed.length * 30, 600, 0.04, 0.03); show(); }
    [].forEach.call($("kb").querySelectorAll(".k[data-c]"), function (b) { b.onclick = function () { type(b.dataset.c); }; }); $("kdel").onclick = function () { type("del"); };
    function onkey(e) { if (!$("kb")) { document.removeEventListener("keydown", onkey); return; } if (e.key === "Enter") { $("say2").click(); e.preventDefault(); } else if (e.key === "Backspace") { type("del"); e.preventDefault(); } else if (/^[a-z]$/i.test(e.key)) type(e.key.toUpperCase()); }
    document.addEventListener("keydown", onkey);
    function close() { document.removeEventListener("keydown", onkey); closeSheet(); }
    if ($("nv")) $("nv").onclick = close;
    function nudge() { $("otp").classList.remove("bad"); void $("otp").offsetWidth; $("otp").classList.add("bad"); }
    $("say2").onclick = function () { if (busy || asking) return; var gs = full(), any = !!(warned && warned === gs);
      if (REAL && gs.length !== V.len) { nudge(); return; }
      ask("solve", { t: gs, anyway: any }, function () { return HX.solve(S, gs, any) || { bad: true }; }, function (r) {
      if (r.bad) { nudge(); return; }
      if (r.missing) { nudge(); mind("You left out " + r.missing.join(", ") + ". Every letter you hold is in the word. That one didn't count.", ""); return; }
      if (r.misplaced) { nudge(); return; }
      if (r.notWord) { warned = gs; nudge(); label(); mind("I don't know that word. Press again if you're sure.", ""); return; }
      warned = ""; typed = ""; V = view(); busy = true; grid(V.guesses.length - 1); render();
      if (r.ok) [0, 1, 2, 3, 4, 5, 6, 7].forEach(function (k) { tone("sine", 880 + k * 40, 880 + k * 40, 0.12, 0.04, k * 0.095); }); else { tone("triangle", 200, 120, 0.3, 0.06); buzz([30, 60, 30]); }
      timers.push(setTimeout(function () { busy = false; keys();
        if (r.ok) { sfx2.cp(); close(); render(); timers.push(setTimeout(openVault, 300)); return; }
        sfx.hit(); mind(!r.left ? "That's all your tries. The vault stays shut." : ["Nope.", "Not it.", "Wrong word."][V.guesses.length % 3] + " " + r.left + (r.left === 1 ? " try" : " tries") + " left.", r.left ? "hit" : "");
        if (r.over) { busy = true; timers.push(setTimeout(function () { close(); end(); }, 1400)); return; } label(); }, (r.ok ? V.len * 95 + 450 : 520) * T)); }); };
  }
  // ---------- the vault: Wick's door, spun and swung open on 100 gold bars ----------
  function openVault() {
    var n = 0, T = still ? 0 : 1; busy = true; $("eye").classList.add("dark");
    $("vstage").innerHTML = '<div class="vframe">' + VA.vault(false, 100) + '</div><div class="vdoor" id="vdoor">' + VA.doorOnly() + "</div>";
    $("vtake").classList.remove("on"); screen("vaultS"); var ig = [].slice.call($("vstage").querySelectorAll(".ig")).sort(function (a, b) { return +a.dataset.k - +b.dataset.k; });
    mind("Alright. A hundred gold bars. Take what you want. The others might come too.", "dim");
    timers.push(setTimeout(function () { $("vdoor").classList.add("spin"); tone("square", 90, 140, 1.1, 0.04); noise(1.1, 0.03, 600); }, 250 * T));
    timers.push(setTimeout(function () { $("vdoor").classList.add("unbolt"); [0, 1, 2].forEach(function (k) { tone("square", 160 - k * 20, 80, 0.08, 0.06, k * 0.07); }); buzz([20, 40, 20]); }, 1450 * T));
    timers.push(setTimeout(function () { $("vdoor").classList.add("swing"); $("vstage").classList.add("lit"); tone("sine", 60, 40, 1.2, 0.08); noise(0.9, 0.05, 300); }, 1800 * T));
    timers.push(setTimeout(function () { $("vtake").classList.add("on"); sfx2.cp(); busy = false; }, 2900 * T));
    function set(v) { n = Math.max(0, Math.min(HX.BARS, v)); $("gn").textContent = n; $("gr").value = n; $("takeg").textContent = "Take " + n; ig.forEach(function (b, k) { b.classList.toggle("take", k < n); }); tone("sine", 380 + n * 9, 380 + n * 9, 0.05, 0.03); }
    $("gr").oninput = function () { set(+this.value); }; $("minus").onclick = function () { set(n - 1); }; $("plus").onclick = function () { set(n + 1); };
    $("takeg").onclick = function () { if (busy) return; var k = n; ask("take", { n: k }, function () { return HX.take(S, k); }, function () { busy = true; sfx2.cp(); $("vstage").classList.add("taken"); $("vtake").classList.remove("on");
      mind(n === 0 ? "Nothing? Interesting." : n >= 60 ? n + ". That's a lot. Hope the others are shy." : n <= 20 ? n + ". Modest. Could be smart." : n + ". Not bad.", "");
      timers.push(setTimeout(function () { screen("play"); end(); }, 1300 * T)); }); };
    set(0);
  }
  function letterLine() { var n = V.got.length; return n === 1 ? "Your first letter. " + (V.len - 1) + " to go." : n >= 6 ? n + " letters. You're getting close." : "That's " + n + " letters. Now work out the order."; }
  var WORDS = "MARIGOLD LANTERNS DIAMONDS HEDGEROW MIDNIGHT KEYSTONE BLACKOUT SAPPHIRE MOONBEAM FIREWORK GOLDFISH NOTEBOOK SUNLIGHT MOUNTAIN ELEPHANT CHAMPION UMBRELLA STARFISH SNOWBALL BIRTHDAY PAINTING DINOSAUR MAGNOLIA LAVENDER CINNAMON HORIZONS VELOCITY PASSPORT FOOTBALL SANDWICH WHISPERS CROSSBOW SKELETON HEADLINE KANGAROO MARATHON TERRACES PRISONER RAINDROP SEASHELL HAYSTACK BLUEBELL SPECTRUM TOMORROW CAMPFIRE ANTELOPE FLAMINGO SQUIRREL HEDGEHOG MONGOOSE REINDEER SEAHORSE MOSQUITO SCORPION TORTOISE PORPOISE BULLFROG STINGRAY BLUEBIRD PARAKEET STARLING WEREWOLF CHIPMUNK PLATYPUS DAFFODIL HYACINTH SYCAMORE HAWTHORN ROSEMARY TURMERIC MUSHROOM BROCCOLI CUCUMBER MEATBALL DOUGHNUT OMELETTE DUMPLING MEATLOAF LEMONADE ESPRESSO HONEYDEW TORTILLA MACARONI CARDAMOM GERANIUM HIBISCUS SNOWDROP SHAMROCK WETLANDS HILLSIDE FARMLAND WOODLAND VINEYARD HOSPITAL FORTRESS WINDMILL BUNGALOW BATHROOM BASEMENT DOORBELL CORRIDOR CUPBOARD BOOKCASE WARDROBE MATTRESS BARRACKS PHARMACY BOOKSHOP AQUARIUM BACKYARD SCISSORS TEASPOON ENVELOPE BACKPACK SUITCASE SLIPPERS SNEAKERS RAINCOAT OVERALLS MAGAZINE TEXTBOOK SHOELACE LIPSTICK CALENDAR TWEEZERS CHAINSAW CATAPULT CONFETTI BALLOONS POSTCARD LUNCHBOX BOOKMARK SWIMSUIT NECKLACE BRACELET EARRINGS AMETHYST PLATINUM TITANIUM CONCRETE CHARCOAL BLIZZARD SUNSHINE ASTEROID WILDFIRE DOWNPOUR RAINFALL TWILIGHT DAYBREAK FEBRUARY NOVEMBER THURSDAY FESTIVAL CARNIVAL VACATION LIFETIME CEREMONY BASEBALL SWIMMING HANDBALL LACROSSE SOFTBALL CHECKERS DOMINOES CHARADES CLARINET BAGPIPES MANDOLIN TROMBONE SYMPHONY PORTRAIT MUSICIAN MAGICIAN STRANGER TEENAGER GARDENER ENGINEER MECHANIC REPORTER CHILDREN DAUGHTER GRANDSON PRINCESS SPRINTER SORCERER DIPLOMAT INVENTOR COMEDIAN SHOULDER FOREHEAD BACKBONE KINDNESS PATIENCE STRENGTH JEALOUSY PLEASURE SYMPATHY SURPRISE LAUGHTER APPLAUSE FOOTSTEP BIRDSONG TRIANGLE CYLINDER PENTAGON FRACTION EQUATION GEOMETRY DIAMETER ADDITION THOUSAND FOURTEEN EIGHTEEN MOMENTUM FRICTION PRESSURE ELECTRON COMPUTER KEYBOARD INTERNET SOFTWARE DATABASE HARDWARE ELEVATOR AIRPLANE CARRIAGE MONORAIL SAILBOAT TRICYCLE AARDVARK ANTEATER DORMOUSE MARMOSET PANGOLIN STALLION TERRAPIN PALOMINO LONGHORN SHEEPDOG COCKATOO WOODCOCK SONGBIRD PHEASANT TERMITES HONEYBEE BLOWFISH BARNACLE MINOTAUR BOGEYMAN BASILISK FOXGLOVE GARDENIA LARKSPUR CLEMATIS CAMELLIA PRIMROSE WISTERIA MAHOGANY CHESTNUT MULBERRY PLANTAIN TARRAGON MARJORAM ALLSPICE ZUCCHINI EGGPLANT SCALLION PARSNIPS POTATOES BEETROOT SHALLOTS CHICKPEA PANCAKES BISCUITS SAUSAGES BAGUETTE FLAPJACK CROUTONS HAZELNUT BROWNIES CUPCAKES MARZIPAN LOLLIPOP LICORICE TRUFFLES SMOOTHIE COCKTAIL PARKLAND LOWLANDS HIGHLAND BADLANDS HEADLAND FOOTHILL CREVASSE PLATEAUS GLACIERS RIVERBED SEASHORE HILLTOPS BALLROOM PLAYROOM SHOWROOM STAIRWAY SKYLIGHT DUNGEONS DOORSTEP CHIMNEYS DRIVEWAY WORKSHOP PAVILION TEAHOUSE ARMCHAIR RECLINER BARSTOOL CABINETS BOUTIQUE PAWNSHOP PENKNIFE CLIPPERS COLANDER SAUCEPAN MATCHBOX CARDIGAN OVERCOAT PULLOVER TROUSERS JUMPSUIT LEGGINGS BATHROBE SOMBRERO MOCCASIN STILETTO SNOWSHOE TOMAHAWK BLOWPIPE SCIMITAR PAMPHLET BROCHURE HANDBOOK COOKBOOK YEARBOOK CONTRACT PETITION PINWHEEL DOORKNOB BLANKETS EMERALDS PENDANTS BROOCHES TUNGSTEN CHROMIUM CERAMICS CORDUROY CASHMERE CERULEAN BURGUNDY HEATWAVE OVERCAST GALAXIES SUNSPOTS FLOODING MUDSLIDE HEADLAMP LAMPPOST GASLIGHT SOLSTICE DECEMBER SATURDAY DAYLIGHT WEEKENDS YULETIDE HOLIDAYS CONCERTS REUNIONS BANQUETS PREMIERE JAMBOREE AUCTIONS KICKBALL CANOEING KAYAKING CLIMBING JOUSTING SCRABBLE LEAPFROG ROUNDERS SKITTLES TOBOGGAN DULCIMER RECORDER TAPESTRY FRESCOES ETCHINGS CONCERTO SERENADE MELODIES NOCTURNE OVERTURE RHAPSODY MADRIGAL FLAMENCO DIRECTOR FARMHAND MERCHANT NOVELIST OPTICIAN SALESMAN SCULPTOR SHEPHERD WATCHMAN COMPOSER SIBLINGS ANCESTOR ARCHDUKE SMUGGLER WANDERER EXPLORER NEWCOMER OPTIMIST BACHELOR CUSTOMER RESIDENT GUARDIAN INTRUDER EYEBROWS KNUCKLES NOSTRILS FOREARMS TOENAILS KNEECAPS EARLOBES FONDNESS CALMNESS GLADNESS SUSPENSE EUPHORIA FAIRNESS HUMILITY PRUDENCE GOODNESS BOLDNESS RUSTLING RUMBLING CHIRPING DRUMBEAT GIGGLING KNOCKING RINGTONE QUADRANT PARABOLA VARIABLE INTEGERS DIVISION MULTIPLY SUBTRACT CALCULUS EXPONENT CRESCENT POLYGONS PYRAMIDS THIRTEEN NINETEEN PARTICLE NEUTRONS PENDULUM NEUTRINO ROBOTICS FIREWALL JOYSTICK TURBINES ZEPPELIN JETLINER SEAPLANE UNICYCLE RICKSHAW LIFEBOAT LONGBOAT MOTORCAR AIRCRAFT CAPYBARA NUTHATCH SILKWORM LIONFISH BEGONIAS PETUNIAS ROSEBUDS SEEDLING BRAMBLES CONIFERS TAMARIND APRICOTS COCONUTS PORRIDGE PRETZELS PARMESAN BURRITOS TYPHOONS CYCLONES MONSOONS SANDBANK".split(" "); // practice only: the final uses the GM's word. 500 words, so nobody can learn the pool
  var CLUES = {"MARIGOLD": "A flower", "LANTERNS": "Things that give light", "DIAMONDS": "Gemstones", "HEDGEROW": "Part of a landscape", "MIDNIGHT": "A time", "KEYSTONE": "Part of a building", "BLACKOUT": "It can happen to a city", "SAPPHIRE": "A gemstone", "MOONBEAM": "Light at night", "FIREWORK": "Seen at a celebration", "GOLDFISH": "A pet", "NOTEBOOK": "Found in a schoolbag", "SUNLIGHT": "A source of warmth", "MOUNTAIN": "A landform", "ELEPHANT": "An animal", "CHAMPION": "A title", "UMBRELLA": "Something you carry", "STARFISH": "A sea creature", "SNOWBALL": "Something cold", "BIRTHDAY": "A special day", "PAINTING": "A work of art", "DINOSAUR": "A creature", "MAGNOLIA": "A tree", "LAVENDER": "A plant", "CINNAMON": "A spice", "HORIZONS": "Part of a view", "VELOCITY": "A physics word", "PASSPORT": "A document", "FOOTBALL": "A sport", "SANDWICH": "Food", "WHISPERS": "Sounds", "CROSSBOW": "A weapon", "SKELETON": "Part of the body", "HEADLINE": "Found in a newspaper", "KANGAROO": "An animal", "MARATHON": "A race", "TERRACES": "Part of a landscape", "PRISONER": "A kind of person", "RAINDROP": "Weather", "SEASHELL": "Found at the beach", "HAYSTACK": "Found on a farm", "BLUEBELL": "A flower", "SPECTRUM": "A physics word", "TOMORROW": "A time", "CAMPFIRE": "Something outdoors", "ANTELOPE": "An animal", "FLAMINGO": "A bird", "SQUIRREL": "An animal", "HEDGEHOG": "An animal", "MONGOOSE": "An animal", "REINDEER": "An animal", "SEAHORSE": "A sea creature", "MOSQUITO": "An insect", "SCORPION": "A creature", "TORTOISE": "An animal", "PORPOISE": "A sea creature", "BULLFROG": "An animal", "STINGRAY": "A sea creature", "BLUEBIRD": "A bird", "PARAKEET": "A bird", "STARLING": "A bird", "WEREWOLF": "A monster", "CHIPMUNK": "An animal", "PLATYPUS": "An animal", "DAFFODIL": "A flower", "HYACINTH": "A flower", "SYCAMORE": "A tree", "HAWTHORN": "A tree", "ROSEMARY": "A herb", "TURMERIC": "A spice", "MUSHROOM": "Food", "BROCCOLI": "A vegetable", "CUCUMBER": "A vegetable", "MEATBALL": "Food", "DOUGHNUT": "A sweet treat", "OMELETTE": "Food", "DUMPLING": "Food", "MEATLOAF": "Food", "LEMONADE": "A drink", "ESPRESSO": "A drink", "HONEYDEW": "A fruit", "TORTILLA": "Food", "MACARONI": "Food", "CARDAMOM": "A spice", "GERANIUM": "A flower", "HIBISCUS": "A flower", "SNOWDROP": "A flower", "SHAMROCK": "A plant", "WETLANDS": "A landscape", "HILLSIDE": "Part of a landscape", "FARMLAND": "A landscape", "WOODLAND": "A landscape", "VINEYARD": "Found in the countryside", "HOSPITAL": "A building", "FORTRESS": "A building", "WINDMILL": "A building", "BUNGALOW": "A home", "BATHROOM": "A room", "BASEMENT": "Part of a house", "DOORBELL": "Part of a house", "CORRIDOR": "Part of a building", "CUPBOARD": "Furniture", "BOOKCASE": "Furniture", "WARDROBE": "Furniture", "MATTRESS": "Found in a bedroom", "BARRACKS": "A building", "PHARMACY": "A shop", "BOOKSHOP": "A shop", "AQUARIUM": "A place to visit", "BACKYARD": "Part of a home", "SCISSORS": "A tool", "TEASPOON": "Found in a kitchen", "ENVELOPE": "Found at a post office", "BACKPACK": "Something you carry", "SUITCASE": "Something you carry", "SLIPPERS": "Footwear", "SNEAKERS": "Footwear", "RAINCOAT": "Clothing", "OVERALLS": "Clothing", "MAGAZINE": "Something you read", "TEXTBOOK": "Something you read", "SHOELACE": "Part of a shoe", "LIPSTICK": "Make-up", "CALENDAR": "Found on a wall", "TWEEZERS": "A tool", "CHAINSAW": "A tool", "CATAPULT": "A weapon", "CONFETTI": "Seen at a party", "BALLOONS": "Seen at a party", "POSTCARD": "Something you send", "LUNCHBOX": "Found in a schoolbag", "BOOKMARK": "Found in a book", "SWIMSUIT": "Clothing", "NECKLACE": "Jewellery", "BRACELET": "Jewellery", "EARRINGS": "Jewellery", "AMETHYST": "A gemstone", "PLATINUM": "A metal", "TITANIUM": "A metal", "CONCRETE": "A material", "CHARCOAL": "A colour", "BLIZZARD": "Weather", "SUNSHINE": "Weather", "ASTEROID": "Found in space", "WILDFIRE": "A disaster", "DOWNPOUR": "Weather", "RAINFALL": "Weather", "TWILIGHT": "A time", "DAYBREAK": "A time", "FEBRUARY": "A time", "NOVEMBER": "A time", "THURSDAY": "A time", "FESTIVAL": "An event", "CARNIVAL": "An event", "VACATION": "Time off", "LIFETIME": "A time", "CEREMONY": "An event", "BASEBALL": "A sport", "SWIMMING": "A sport", "HANDBALL": "A sport", "LACROSSE": "A sport", "SOFTBALL": "A sport", "CHECKERS": "A game", "DOMINOES": "A game", "CHARADES": "A game", "CLARINET": "An instrument", "BAGPIPES": "An instrument", "MANDOLIN": "An instrument", "TROMBONE": "An instrument", "SYMPHONY": "Music", "PORTRAIT": "A work of art", "MUSICIAN": "A kind of person", "MAGICIAN": "A kind of person", "STRANGER": "A kind of person", "TEENAGER": "A kind of person", "GARDENER": "A job", "ENGINEER": "A job", "MECHANIC": "A job", "REPORTER": "A job", "CHILDREN": "People", "DAUGHTER": "Family", "GRANDSON": "Family", "PRINCESS": "Royalty", "SPRINTER": "An athlete", "SORCERER": "From a fairy tale", "DIPLOMAT": "A job", "INVENTOR": "A kind of person", "COMEDIAN": "A job", "SHOULDER": "Part of the body", "FOREHEAD": "Part of the body", "BACKBONE": "Part of the body", "KINDNESS": "A virtue", "PATIENCE": "A virtue", "STRENGTH": "A quality", "JEALOUSY": "A feeling", "PLEASURE": "A feeling", "SYMPATHY": "A feeling", "SURPRISE": "A feeling", "LAUGHTER": "A sound", "APPLAUSE": "A sound", "FOOTSTEP": "A sound", "BIRDSONG": "A sound", "TRIANGLE": "A shape", "CYLINDER": "A shape", "PENTAGON": "A shape", "FRACTION": "A maths word", "EQUATION": "A maths word", "GEOMETRY": "A maths word", "DIAMETER": "A maths word", "ADDITION": "A maths word", "THOUSAND": "A number", "FOURTEEN": "A number", "EIGHTEEN": "A number", "MOMENTUM": "A physics word", "FRICTION": "A physics word", "PRESSURE": "A physics word", "ELECTRON": "A physics word", "COMPUTER": "A machine", "KEYBOARD": "Found on a desk", "INTERNET": "Technology", "SOFTWARE": "Technology", "DATABASE": "Technology", "HARDWARE": "Technology", "ELEVATOR": "A machine", "AIRPLANE": "Transport", "CARRIAGE": "Transport", "MONORAIL": "Transport", "SAILBOAT": "Transport", "TRICYCLE": "Transport", "AARDVARK": "An animal", "ANTEATER": "An animal", "DORMOUSE": "An animal", "MARMOSET": "An animal", "PANGOLIN": "An animal", "STALLION": "An animal", "TERRAPIN": "An animal", "PALOMINO": "An animal", "LONGHORN": "An animal", "SHEEPDOG": "An animal", "COCKATOO": "A bird", "WOODCOCK": "A bird", "SONGBIRD": "A bird", "PHEASANT": "A bird", "TERMITES": "An insect", "HONEYBEE": "An insect", "BLOWFISH": "A sea creature", "BARNACLE": "A sea creature", "MINOTAUR": "A monster", "BOGEYMAN": "A monster", "BASILISK": "A monster", "FOXGLOVE": "A flower", "GARDENIA": "A flower", "LARKSPUR": "A flower", "CLEMATIS": "A flower", "CAMELLIA": "A flower", "PRIMROSE": "A flower", "WISTERIA": "A flower", "MAHOGANY": "A tree", "CHESTNUT": "A tree", "MULBERRY": "A fruit", "PLANTAIN": "A fruit", "TARRAGON": "A herb", "MARJORAM": "A herb", "ALLSPICE": "A spice", "ZUCCHINI": "A vegetable", "EGGPLANT": "A vegetable", "SCALLION": "A vegetable", "PARSNIPS": "A vegetable", "POTATOES": "A vegetable", "BEETROOT": "A vegetable", "SHALLOTS": "A vegetable", "CHICKPEA": "Food", "PANCAKES": "Food", "BISCUITS": "Food", "SAUSAGES": "Food", "BAGUETTE": "Food", "FLAPJACK": "Food", "CROUTONS": "Food", "HAZELNUT": "Food", "BROWNIES": "A sweet treat", "CUPCAKES": "A sweet treat", "MARZIPAN": "A sweet treat", "LOLLIPOP": "A sweet treat", "LICORICE": "A sweet treat", "TRUFFLES": "A sweet treat", "SMOOTHIE": "A drink", "COCKTAIL": "A drink", "PARKLAND": "A landscape", "LOWLANDS": "A landscape", "HIGHLAND": "A landscape", "BADLANDS": "A landscape", "HEADLAND": "A landform", "FOOTHILL": "A landform", "CREVASSE": "A landform", "PLATEAUS": "A landform", "GLACIERS": "A landform", "RIVERBED": "Part of a landscape", "SEASHORE": "Part of a landscape", "HILLTOPS": "Part of a landscape", "BALLROOM": "A room", "PLAYROOM": "A room", "SHOWROOM": "A room", "STAIRWAY": "Part of a building", "SKYLIGHT": "Part of a building", "DUNGEONS": "Part of a building", "DOORSTEP": "Part of a house", "CHIMNEYS": "Part of a house", "DRIVEWAY": "Part of a home", "WORKSHOP": "A building", "PAVILION": "A building", "TEAHOUSE": "A building", "ARMCHAIR": "Furniture", "RECLINER": "Furniture", "BARSTOOL": "Furniture", "CABINETS": "Furniture", "BOUTIQUE": "A shop", "PAWNSHOP": "A shop", "PENKNIFE": "A tool", "CLIPPERS": "A tool", "COLANDER": "Found in a kitchen", "SAUCEPAN": "Found in a kitchen", "MATCHBOX": "Found in a kitchen", "CARDIGAN": "Clothing", "OVERCOAT": "Clothing", "PULLOVER": "Clothing", "TROUSERS": "Clothing", "JUMPSUIT": "Clothing", "LEGGINGS": "Clothing", "BATHROBE": "Clothing", "SOMBRERO": "Clothing", "MOCCASIN": "Footwear", "STILETTO": "Footwear", "SNOWSHOE": "Footwear", "TOMAHAWK": "A weapon", "BLOWPIPE": "A weapon", "SCIMITAR": "A weapon", "PAMPHLET": "Something you read", "BROCHURE": "Something you read", "HANDBOOK": "Something you read", "COOKBOOK": "Something you read", "YEARBOOK": "Something you read", "CONTRACT": "A document", "PETITION": "A document", "PINWHEEL": "A toy", "DOORKNOB": "Found on a door", "BLANKETS": "Found in a bedroom", "EMERALDS": "Gemstones", "PENDANTS": "Jewellery", "BROOCHES": "Jewellery", "TUNGSTEN": "A metal", "CHROMIUM": "A metal", "CERAMICS": "A material", "CORDUROY": "A material", "CASHMERE": "A material", "CERULEAN": "A colour", "BURGUNDY": "A colour", "HEATWAVE": "Weather", "OVERCAST": "Weather", "GALAXIES": "Found in space", "SUNSPOTS": "Found in space", "FLOODING": "A disaster", "MUDSLIDE": "A disaster", "HEADLAMP": "Gives light", "LAMPPOST": "Gives light", "GASLIGHT": "Gives light", "SOLSTICE": "A time", "DECEMBER": "A time", "SATURDAY": "A time", "DAYLIGHT": "A time", "WEEKENDS": "A time", "YULETIDE": "A time", "HOLIDAYS": "Time off", "CONCERTS": "An event", "REUNIONS": "An event", "BANQUETS": "An event", "PREMIERE": "An event", "JAMBOREE": "An event", "AUCTIONS": "An event", "KICKBALL": "A game", "CANOEING": "A sport", "KAYAKING": "A sport", "CLIMBING": "A sport", "JOUSTING": "A sport", "SCRABBLE": "A game", "LEAPFROG": "A game", "ROUNDERS": "A game", "SKITTLES": "A game", "TOBOGGAN": "Transport", "DULCIMER": "An instrument", "RECORDER": "An instrument", "TAPESTRY": "A work of art", "FRESCOES": "A work of art", "ETCHINGS": "A work of art", "CONCERTO": "Music", "SERENADE": "Music", "MELODIES": "Music", "NOCTURNE": "Music", "OVERTURE": "Music", "RHAPSODY": "Music", "MADRIGAL": "Music", "FLAMENCO": "A dance", "DIRECTOR": "A job", "FARMHAND": "A job", "MERCHANT": "A job", "NOVELIST": "A job", "OPTICIAN": "A job", "SALESMAN": "A job", "SCULPTOR": "A job", "SHEPHERD": "A job", "WATCHMAN": "A job", "COMPOSER": "A job", "SIBLINGS": "Family", "ANCESTOR": "Family", "ARCHDUKE": "Royalty", "SMUGGLER": "A kind of person", "WANDERER": "A kind of person", "EXPLORER": "A kind of person", "NEWCOMER": "A kind of person", "OPTIMIST": "A kind of person", "BACHELOR": "A kind of person", "CUSTOMER": "A kind of person", "RESIDENT": "A kind of person", "GUARDIAN": "A kind of person", "INTRUDER": "A kind of person", "EYEBROWS": "Part of the body", "KNUCKLES": "Part of the body", "NOSTRILS": "Part of the body", "FOREARMS": "Part of the body", "TOENAILS": "Part of the body", "KNEECAPS": "Part of the body", "EARLOBES": "Part of the body", "FONDNESS": "A feeling", "CALMNESS": "A feeling", "GLADNESS": "A feeling", "SUSPENSE": "A feeling", "EUPHORIA": "A feeling", "FAIRNESS": "A virtue", "HUMILITY": "A virtue", "PRUDENCE": "A virtue", "GOODNESS": "A virtue", "BOLDNESS": "A quality", "RUSTLING": "A sound", "RUMBLING": "A sound", "CHIRPING": "A sound", "DRUMBEAT": "A sound", "GIGGLING": "A sound", "KNOCKING": "A sound", "RINGTONE": "A sound", "QUADRANT": "A maths word", "PARABOLA": "A maths word", "VARIABLE": "A maths word", "INTEGERS": "A maths word", "DIVISION": "A maths word", "MULTIPLY": "A maths word", "SUBTRACT": "A maths word", "CALCULUS": "A maths word", "EXPONENT": "A maths word", "CRESCENT": "A shape", "POLYGONS": "A shape", "PYRAMIDS": "A shape", "THIRTEEN": "A number", "NINETEEN": "A number", "PARTICLE": "A physics word", "NEUTRONS": "A physics word", "PENDULUM": "A physics word", "NEUTRINO": "A physics word", "ROBOTICS": "Technology", "FIREWALL": "Technology", "JOYSTICK": "Technology", "TURBINES": "A machine", "ZEPPELIN": "Transport", "JETLINER": "Transport", "SEAPLANE": "Transport", "UNICYCLE": "Transport", "RICKSHAW": "Transport", "LIFEBOAT": "Transport", "LONGBOAT": "Transport", "MOTORCAR": "Transport", "AIRCRAFT": "Transport", "CAPYBARA": "An animal", "NUTHATCH": "A bird", "SILKWORM": "An insect", "LIONFISH": "A sea creature", "BEGONIAS": "A flower", "PETUNIAS": "A flower", "ROSEBUDS": "A flower", "SEEDLING": "A plant", "BRAMBLES": "A plant", "CONIFERS": "A tree", "TAMARIND": "A fruit", "APRICOTS": "A fruit", "COCONUTS": "A fruit", "PORRIDGE": "Food", "PRETZELS": "Food", "PARMESAN": "Food", "BURRITOS": "Food", "TYPHOONS": "Weather", "CYCLONES": "Weather", "MONSOONS": "Weather", "SANDBANK": "Part of a landscape"}; // practice clues: a broad, true category (a flower, a spice), never a definition, so the letters still matter
  // Wick lies: a bought clue comes with a false one. Each word's families (the first is its clue's), so a lie is never secretly true
  var FAMS = {"MARIGOLD":"gr","LANTERNS":"li","DIAMONDS":"va ma co","HEDGEROW":"pl","MIDNIGHT":"ti","KEYSTONE":"bu","BLACKOUT":"li ti","SAPPHIRE":"va co","MOONBEAM":"li","FIREWORK":"ti li","GOLDFISH":"an","NOTEBOOK":"ob","SUNLIGHT":"li","MOUNTAIN":"pl","ELEPHANT":"an","CHAMPION":"pe","UMBRELLA":"ob","STARFISH":"an","SNOWBALL":"li","BIRTHDAY":"ti","PAINTING":"ar","DINOSAUR":"an","MAGNOLIA":"gr co","LAVENDER":"gr co","CINNAMON":"gr co","HORIZONS":"pl","VELOCITY":"ma","PASSPORT":"ob","FOOTBALL":"sp","SANDWICH":"gr","WHISPERS":"so","CROSSBOW":"ob","SKELETON":"bo sp","HEADLINE":"ob","KANGAROO":"an","MARATHON":"sp ti","TERRACES":"pl","PRISONER":"pe","RAINDROP":"li","SEASHELL":"pl an","HAYSTACK":"pl","BLUEBELL":"gr","SPECTRUM":"ma","TOMORROW":"ti","CAMPFIRE":"pl li","ANTELOPE":"an","FLAMINGO":"an","SQUIRREL":"an","HEDGEHOG":"an","MONGOOSE":"an","REINDEER":"an","SEAHORSE":"an","MOSQUITO":"an","SCORPION":"an","TORTOISE":"an","PORPOISE":"an","BULLFROG":"an","STINGRAY":"an","BLUEBIRD":"an","PARAKEET":"an","STARLING":"an","WEREWOLF":"an","CHIPMUNK":"an","PLATYPUS":"an","DAFFODIL":"gr","HYACINTH":"gr","SYCAMORE":"gr","HAWTHORN":"gr","ROSEMARY":"gr","TURMERIC":"gr co","MUSHROOM":"gr","BROCCOLI":"gr","CUCUMBER":"gr","MEATBALL":"gr","DOUGHNUT":"gr","OMELETTE":"gr","DUMPLING":"gr","MEATLOAF":"gr","LEMONADE":"gr","ESPRESSO":"gr","HONEYDEW":"gr","TORTILLA":"gr","MACARONI":"gr","CARDAMOM":"gr","GERANIUM":"gr","HIBISCUS":"gr","SNOWDROP":"gr","SHAMROCK":"gr","WETLANDS":"pl","HILLSIDE":"pl","FARMLAND":"pl","WOODLAND":"pl","VINEYARD":"pl","HOSPITAL":"bu","FORTRESS":"bu","WINDMILL":"bu te","BUNGALOW":"bu","BATHROOM":"bu","BASEMENT":"bu","DOORBELL":"bu te","CORRIDOR":"bu","CUPBOARD":"bu","BOOKCASE":"bu","WARDROBE":"bu ob","MATTRESS":"bu","BARRACKS":"bu","PHARMACY":"bu","BOOKSHOP":"bu","AQUARIUM":"bu","BACKYARD":"bu pl","SCISSORS":"ob","TEASPOON":"ob","ENVELOPE":"ob","BACKPACK":"ob","SUITCASE":"ob","SLIPPERS":"ob","SNEAKERS":"ob","RAINCOAT":"ob","OVERALLS":"ob","MAGAZINE":"ob","TEXTBOOK":"ob","SHOELACE":"ob","LIPSTICK":"ob","CALENDAR":"ob","TWEEZERS":"ob","CHAINSAW":"ob te","CATAPULT":"ob te","CONFETTI":"ob ti","BALLOONS":"ob ti","POSTCARD":"ob","LUNCHBOX":"ob","BOOKMARK":"ob","SWIMSUIT":"ob","NECKLACE":"va ob","BRACELET":"va ob","EARRINGS":"va ob","AMETHYST":"va co","PLATINUM":"va co","TITANIUM":"va","CONCRETE":"va","CHARCOAL":"co va li","BLIZZARD":"li","SUNSHINE":"li","ASTEROID":"li","WILDFIRE":"li pl","DOWNPOUR":"li","RAINFALL":"li","TWILIGHT":"ti li","DAYBREAK":"ti li","FEBRUARY":"ti","NOVEMBER":"ti","THURSDAY":"ti","FESTIVAL":"ti","CARNIVAL":"ti","VACATION":"ti","LIFETIME":"ti","CEREMONY":"ti","BASEBALL":"sp","SWIMMING":"sp","HANDBALL":"sp","LACROSSE":"sp","SOFTBALL":"sp","CHECKERS":"sp","DOMINOES":"sp","CHARADES":"sp","CLARINET":"ar","BAGPIPES":"ar","MANDOLIN":"ar","TROMBONE":"ar","SYMPHONY":"ar","PORTRAIT":"ar","MUSICIAN":"pe ar","MAGICIAN":"pe","STRANGER":"pe","TEENAGER":"pe","GARDENER":"pe","ENGINEER":"pe","MECHANIC":"pe","REPORTER":"pe","CHILDREN":"pe","DAUGHTER":"pe","GRANDSON":"pe","PRINCESS":"pe","SPRINTER":"pe sp","SORCERER":"pe","DIPLOMAT":"pe","INVENTOR":"pe","COMEDIAN":"pe","SHOULDER":"bo","FOREHEAD":"bo","BACKBONE":"bo","KINDNESS":"fe","PATIENCE":"fe","STRENGTH":"fe","JEALOUSY":"fe","PLEASURE":"fe","SYMPATHY":"fe","SURPRISE":"fe ti","LAUGHTER":"so","APPLAUSE":"so","FOOTSTEP":"so","BIRDSONG":"so","TRIANGLE":"ma ar","CYLINDER":"ma","PENTAGON":"ma bu","FRACTION":"ma","EQUATION":"ma","GEOMETRY":"ma","DIAMETER":"ma","ADDITION":"ma bu","THOUSAND":"ma","FOURTEEN":"ma","EIGHTEEN":"ma","MOMENTUM":"ma","FRICTION":"ma","PRESSURE":"ma fe","ELECTRON":"ma","COMPUTER":"te","KEYBOARD":"te ar ob","INTERNET":"te","SOFTWARE":"te","DATABASE":"te","HARDWARE":"te ob","ELEVATOR":"te tr bu","AIRPLANE":"tr te","CARRIAGE":"tr","MONORAIL":"tr te","SAILBOAT":"tr","TRICYCLE":"tr te","AARDVARK":"an","ANTEATER":"an","DORMOUSE":"an","MARMOSET":"an","PANGOLIN":"an","STALLION":"an","TERRAPIN":"an","PALOMINO":"an","LONGHORN":"an","SHEEPDOG":"an","COCKATOO":"an","WOODCOCK":"an","SONGBIRD":"an","PHEASANT":"an gr","TERMITES":"an","HONEYBEE":"an","BLOWFISH":"an","BARNACLE":"an","MINOTAUR":"an","BOGEYMAN":"an pe","BASILISK":"an","FOXGLOVE":"gr","GARDENIA":"gr","LARKSPUR":"gr","CLEMATIS":"gr","CAMELLIA":"gr","PRIMROSE":"gr co","WISTERIA":"gr co","MAHOGANY":"gr co va","CHESTNUT":"gr co","MULBERRY":"gr co","PLANTAIN":"gr","TARRAGON":"gr","MARJORAM":"gr","ALLSPICE":"gr","ZUCCHINI":"gr","EGGPLANT":"gr co","SCALLION":"gr","PARSNIPS":"gr","POTATOES":"gr","BEETROOT":"gr co","SHALLOTS":"gr","CHICKPEA":"gr","PANCAKES":"gr","BISCUITS":"gr","SAUSAGES":"gr","BAGUETTE":"gr","FLAPJACK":"gr","CROUTONS":"gr","HAZELNUT":"gr co","BROWNIES":"gr","CUPCAKES":"gr","MARZIPAN":"gr","LOLLIPOP":"gr","LICORICE":"gr","TRUFFLES":"gr","SMOOTHIE":"gr","COCKTAIL":"gr","PARKLAND":"pl","LOWLANDS":"pl","HIGHLAND":"pl","BADLANDS":"pl","HEADLAND":"pl","FOOTHILL":"pl","CREVASSE":"pl","PLATEAUS":"pl","GLACIERS":"pl","RIVERBED":"pl","SEASHORE":"pl","HILLTOPS":"pl","BALLROOM":"bu","PLAYROOM":"bu","SHOWROOM":"bu","STAIRWAY":"bu","SKYLIGHT":"bu li","DUNGEONS":"bu","DOORSTEP":"bu","CHIMNEYS":"bu","DRIVEWAY":"bu pl","WORKSHOP":"bu","PAVILION":"bu","TEAHOUSE":"bu","ARMCHAIR":"bu","RECLINER":"bu","BARSTOOL":"bu","CABINETS":"bu","BOUTIQUE":"bu","PAWNSHOP":"bu","PENKNIFE":"ob","CLIPPERS":"ob","COLANDER":"ob","SAUCEPAN":"ob","MATCHBOX":"ob li","CARDIGAN":"ob","OVERCOAT":"ob","PULLOVER":"ob","TROUSERS":"ob","JUMPSUIT":"ob","LEGGINGS":"ob","BATHROBE":"ob","SOMBRERO":"ob","MOCCASIN":"ob","STILETTO":"ob","SNOWSHOE":"ob sp","TOMAHAWK":"ob","BLOWPIPE":"ob","SCIMITAR":"ob","PAMPHLET":"ob","BROCHURE":"ob","HANDBOOK":"ob","COOKBOOK":"ob","YEARBOOK":"ob","CONTRACT":"ob","PETITION":"ob","PINWHEEL":"ob","DOORKNOB":"ob bu","BLANKETS":"ob bu","EMERALDS":"va co","PENDANTS":"va ob","BROOCHES":"va ob","TUNGSTEN":"va","CHROMIUM":"va","CERAMICS":"va","CORDUROY":"va ob","CASHMERE":"va ob","CERULEAN":"co","BURGUNDY":"co gr","HEATWAVE":"li","OVERCAST":"li","GALAXIES":"li","SUNSPOTS":"li","FLOODING":"li pl","MUDSLIDE":"li pl","HEADLAMP":"li ob","LAMPPOST":"li bu ob","GASLIGHT":"li","SOLSTICE":"ti li","DECEMBER":"ti","SATURDAY":"ti","DAYLIGHT":"ti li","WEEKENDS":"ti","YULETIDE":"ti","HOLIDAYS":"ti","CONCERTS":"ti ar","REUNIONS":"ti","BANQUETS":"ti","PREMIERE":"ti","JAMBOREE":"ti","AUCTIONS":"ti","KICKBALL":"sp","CANOEING":"sp tr","KAYAKING":"sp tr","CLIMBING":"sp","JOUSTING":"sp","SCRABBLE":"sp","LEAPFROG":"sp","ROUNDERS":"sp","SKITTLES":"sp gr","TOBOGGAN":"tr sp","DULCIMER":"ar","RECORDER":"ar te","TAPESTRY":"ar ob","FRESCOES":"ar","ETCHINGS":"ar","CONCERTO":"ar","SERENADE":"ar","MELODIES":"ar","NOCTURNE":"ar","OVERTURE":"ar","RHAPSODY":"ar","MADRIGAL":"ar","FLAMENCO":"ar","DIRECTOR":"pe","FARMHAND":"pe","MERCHANT":"pe","NOVELIST":"pe","OPTICIAN":"pe","SALESMAN":"pe","SCULPTOR":"pe ar","SHEPHERD":"pe","WATCHMAN":"pe","COMPOSER":"pe ar","SIBLINGS":"pe","ANCESTOR":"pe","ARCHDUKE":"pe","SMUGGLER":"pe","WANDERER":"pe","EXPLORER":"pe","NEWCOMER":"pe","OPTIMIST":"pe","BACHELOR":"pe","CUSTOMER":"pe","RESIDENT":"pe","GUARDIAN":"pe","INTRUDER":"pe","EYEBROWS":"bo","KNUCKLES":"bo","NOSTRILS":"bo","FOREARMS":"bo","TOENAILS":"bo","KNEECAPS":"bo","EARLOBES":"bo","FONDNESS":"fe","CALMNESS":"fe","GLADNESS":"fe","SUSPENSE":"fe","EUPHORIA":"fe","FAIRNESS":"fe","HUMILITY":"fe","PRUDENCE":"fe","GOODNESS":"fe","BOLDNESS":"fe","RUSTLING":"so","RUMBLING":"so","CHIRPING":"so","DRUMBEAT":"so ar","GIGGLING":"so","KNOCKING":"so","RINGTONE":"so te","QUADRANT":"ma","PARABOLA":"ma","VARIABLE":"ma","INTEGERS":"ma","DIVISION":"ma","MULTIPLY":"ma","SUBTRACT":"ma","CALCULUS":"ma","EXPONENT":"ma","CRESCENT":"ma li","POLYGONS":"ma","PYRAMIDS":"ma bu","THIRTEEN":"ma","NINETEEN":"ma","PARTICLE":"ma","NEUTRONS":"ma","PENDULUM":"ma ob","NEUTRINO":"ma","ROBOTICS":"te","FIREWALL":"te","JOYSTICK":"te ob","TURBINES":"te","ZEPPELIN":"tr te","JETLINER":"tr te","SEAPLANE":"tr te","UNICYCLE":"tr te","RICKSHAW":"tr","LIFEBOAT":"tr","LONGBOAT":"tr","MOTORCAR":"tr te","AIRCRAFT":"tr te","CAPYBARA":"an","NUTHATCH":"an","SILKWORM":"an","LIONFISH":"an","BEGONIAS":"gr","PETUNIAS":"gr","ROSEBUDS":"gr","SEEDLING":"gr","BRAMBLES":"gr","CONIFERS":"gr","TAMARIND":"gr","APRICOTS":"gr co","COCONUTS":"gr","PORRIDGE":"gr","PRETZELS":"gr","PARMESAN":"gr","BURRITOS":"gr","TYPHOONS":"li","CYCLONES":"li","MONSOONS":"li ti","SANDBANK":"pl"};
  var LIES = {"An animal": "an", "A bird": "an", "An insect": "an", "A sea creature": "an", "A flower": "gr", "A tree": "gr", "A herb": "gr", "A spice": "gr", "A vegetable": "gr", "A fruit": "gr", "Food": "gr", "A drink": "gr", "A landscape": "pl", "A landform": "pl", "A building": "bu", "A room": "bu", "Furniture": "bu", "A shop": "bu", "A tool": "ob", "Clothing": "ob", "Footwear": "ob", "A weapon": "ob", "Something you read": "ob", "Jewellery": "va", "A gemstone": "va", "A metal": "va", "Weather": "li", "A time": "ti", "An event": "ti", "A sport": "sp", "A game": "sp", "An instrument": "ar", "A job": "pe", "Family": "pe", "Part of the body": "bo", "A feeling": "fe", "A virtue": "fe", "A sound": "so", "A shape": "ma", "A number": "ma", "A maths word": "ma", "A physics word": "ma", "Technology": "te", "A machine": "te", "Transport": "tr", "A colour": "co"}; // the categories a lie may be, each with its family
  function lieFor(w) { // the clue of another practice word from a different family, picked among those sharing the most letters with w
    var fam = (FAMS[w] || "").split(" "), pool = [], have = {}, i; for (i = 0; i < w.length; i++) have[w[i]] = (have[w[i]] || 0) + 1;
    WORDS.forEach(function (o) { var c = CLUES[o], f = LIES[c]; if (!f || o === w || c === CLUES[w] || fam.indexOf(f) >= 0) return; var h = {}, n = 0, j; for (j = 0; j < o.length; j++) { h[o[j]] = (h[o[j]] || 0) + 1; if (h[o[j]] <= (have[o[j]] || 0)) n++; } pool.push([n + Math.random() * 0.5, c]); });
    pool.sort(function (a, b) { return b[0] - a[0]; }); return pool.length ? pool[Math.floor(Math.random() * Math.min(5, pool.length))][1] : ""; }
  // ---------- a run, start to table ----------
  function start() {
    timers.forEach(clearTimeout); timers = []; typeT++; streak = 0; scanning = false; lastLives = ""; $("eye").classList.remove("dark"); said = []; once = []; claim = null; var w0 = WORDS[Math.floor(Math.random() * WORDS.length)]; REAL = false; $("quit").hidden = false; S = HX.start(w0, null, CLUES[w0], lieFor(w0)); V = view(); if (PR && !PR.done) { var old = prec(); if (old && old.hist.length) report({ e: "tick", g: old }); } PR = { id: Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), t0: Date.now(), tm: [], lv: [], no: [] }; report({ e: "start", g: prec() }); sel = 0; hot = 0; busy = false; ghost = {}; shown = {}; counts = V.rows; shownRound = 1; shownNet = V.net; bank = 0; seed = Math.floor(Math.random() * 1e9); $("bank").textContent = "0";
    Object.keys(cell).forEach(function (x) { cell[x]._c = ""; cell[x].classList.remove("fresh", "burning", "lit"); }); P = []; F = []; flames = {}; screen("play"); fit(); render(); say(""); hook(); think(function () { say("<b>Round 1.</b> " + V.net + " traps are down. The red figure beside each row says how many are in it; where in the row, it does not say."); });
  }
  // ---------- the stand-ins: the other three finalists, each playing a run the way a person does ----------
  // How often a person without a word finder opens with one try, by letters known (placed ones count too), for a broad clue.
  // From the head-solver model (category clue, about 100 words fit it); an estimate to retune after real playtests.
  var PERSON_DOOR = [0.01, 0.03, 0.11, 0.32, 0.6, 0.83, 0.94, 0.98, 1];
  var PERSON_LIE = [0.005, 0.015, 0.05, 0.18, 0.42, 0.7, 0.88, 0.97, 1]; // the clue beside Wick's lie: half as good with few letters, until the letters give the lie away
  var PERSON_NOCLUE = [0, 0.001, 0.002, 0.008, 0.032, 0.098, 0.252, 0.482, 0.696]; // the same model, with no clue
  var PERSON_BARS = [[25, 18], [20, 8], [30, 8], [33, 10], [34, 4], [40, 6], [50, 14], [10, 5], [15, 3], [24, 3], [26, 3], [49, 3], [51, 2], [60, 4], [75, 3], [100, 6]]; // round numbers and fair shares, a few greedy
  function standIn(id) { var B = HX.start(S.key, null, S.clue, S.decoy), pick = HP.P.person(Math.floor(Math.random() * 1e9) + id, { heed: 0.25, greed: 1 }), nerve = 0.5 + Math.random() * 0.4, g = 0, odds = 0, w = 0, k, t;
    function door() { var e = Math.min(8, B.got.length + B.placed.filter(function (c) { return c; }).length); return (B.clueOn ? (B.decoy ? PERSON_LIE : PERSON_DOOR) : PERSON_NOCLUE)[e]; }
    function spend() { while (B.spent < B.earned) { if (HX.canClue(B) && Math.random() < (B.got.length ? 0.35 : 0.5) && HX.claim(B, "clue")) continue; var free = B.got.filter(function (c, i) { return B.got.indexOf(c) === i && B.got.filter(function (x) { return x === c; }).length > B.placed.filter(function (x) { return x === c; }).length; });
      if (!((B.got.length >= 4 && free.length && Math.random() < 0.3 && HX.claim(B, "place:" + free[0])) || HX.claim(B, "letter"))) break; } }
    while (!B.dead && g++ < 120) { spend(); if (door() >= nerve) break; HX.pick(B, pick(HX.view(B))); } // opens as soon as it feels sure enough, or when the hearts run out
    spend(); // levels reached on the last pick
    odds = door(); if (Math.random() >= odds) return { open: false, at: B.hist.length, bars: 0 };
    PERSON_BARS.forEach(function (q) { w += q[1]; }); t = Math.random() * w; for (k = 0; k < PERSON_BARS.length; k++) { t -= PERSON_BARS[k][1]; if (t < 0) break; }
    return { open: true, at: B.hist.length, bars: PERSON_BARS[Math.min(k, PERSON_BARS.length - 1)][0] }; }
  // ---------- the count: every opener's bars, the greediest out while the total is over 100 ----------
  function seats() { var f = FINALISTS.filter(function (n) { return n !== me; }).slice(0, 3); return [me].concat(f).sort(function (a, b) { return (typeof a === "number" ? a : 999) - (typeof b === "number" ? b : 999); }); }
  function end(pre) {
    if (REAL && !pre) return realEnd();
    var r = pre ? pre.r : HX.result(S), all = pre ? pre.all : seats().map(function (n) { var mine = n === me, b = mine ? null : standIn(n), op = mine ? r.solved && S.bars != null : b.open; return { id: n, me: mine, open: op, bars: mine ? (op ? S.bars : 0) : op ? b.bars : 0, at: mine ? r.openAt : b.at }; }),
      openers = all.filter(function (o) { return o.open; }), res = pre ? pre.res : openers.length ? HX.resolve(openers.map(function (o) { return { id: o.id, bars: o.bars, at: o.at }; })) : null, nm = function (id) { return id === me ? "You" : id === "T" ? "Tester" : "P" + id; }, T = still ? 0 : 1;
    sheet('<p class="kick">' + (r.solved ? "The count" : "The vault stayed shut") + '</p><p class="keyrev">' + r.key.split("").map(function (c) { return "<i>" + c + "</i>"; }).join("") + '</p><div class="cols" id="cols">' + all.map(function (o) { return '<div class="colm' + (o.open ? "" : " shut") + (o.me ? " me" : "") + '" data-id="' + o.id + '"><div class="stack"><div class="stk">' + (o.open ? VA.stack(Math.max(1, o.bars)) : "") + '<span class="crown">' + ico("jackpot") + '</span></div></div><b class="cn">' + (o.open ? o.bars : "") + '</b><span class="wn">' + (o.open ? "" : ico("lock", "sm")) + nm(o.id) + "</span>" + (o.open ? '<small class="rn">' + o.at + " rounds</small>" : "") + "</div>"; }).join("") +
      '</div><div class="tot" id="tot"></div><h3 class="vd" id="vd"></h3><p class="vds" id="vds"></p><div class="two" id="btns" hidden><button class="btn line" id="home">Home</button><button class="btn solid" id="again">Again</button></div><p class="fine2">' + (pre ? "The real count. Every finalist's one run." : "The other three are stand-ins here, playing like people do") + '</p>');
    if (pre) $("again").textContent = "Practice"; $("again").onclick = function () { closeSheet(); start(); }; $("home").onclick = function () { closeSheet(); home(); };
    if (!pre && PR && !PR.done) { var fin = prec(); PR.done = true; clearTimeout(PR.tt);
      fin.stand = all.map(function (o) { return { id: o.me ? (typeof me === "number" ? me : 0) : o.id, open: o.open, bars: o.bars, at: o.at, me: !!o.me }; });
      fin.res = res ? { winners: res.winners.map(function (w) { return typeof w === "number" ? w : 0; }), tie: !!res.tie, solo: !!res.solo, early: !!res.early, steps: (res.steps || []).map(function (st) { return { sum: st.sum, out: st.out.map(function (w) { return typeof w === "number" ? w : 0; }) }; }) } : null;
      fin.won = !!(res && res.winners.indexOf(me) >= 0 && !res.tie); fin.read = HX.read(S).map(function (q) { return { k: q.k, text: q.text }; });
      report({ e: "done", g: fin }); }
    var col = function (id) { return $("cols").querySelector('[data-id="' + id + '"]'); }, t = 300;
    function at(ms, f) { t += ms * T; timers.push(setTimeout(f, t)); }
    at(0, function () { all.forEach(function (o) { if (!o.open) return; var c = col(o.id); c.querySelector(".stk").classList.add("up"); c.querySelector(".crown").style.top = "calc(" + ((1 - Math.ceil(Math.ceil(Math.max(1, o.bars) / 4) / 2) * 8.5 / 125) * 100).toFixed(1) + "% - 34px)"; }); tone("sine", 300, 600, 0.6, 0.04); });
    function total(sum) { $("tot").innerHTML = "<b>" + sum + '</b><span>/ 100</span>'; $("tot").className = "tot on" + (sum > 100 ? " over" : " ok"); }
    if (!res) { at(900, function () { $("vd").textContent = "Nobody opened the vault."; $("btns").hidden = false; }); return; }
    if (res.solo) { at(1000, function () { col(res.winners[0]).classList.add("win"); sfx2.cp(); $("vd").textContent = (res.winners[0] === me ? "Only you opened it. You win Dark Post." : "Only " + nm(res.winners[0]) + " opened it, and wins."); $("btns").hidden = false; }); return; }
    var live = openers.map(function (o) { return o.id; });
    at(1000, function () { total(openers.reduce(function (a, o) { return a + o.bars; }, 0)); tone("sine", 220, 220, 0.3, 0.05); });
    res.steps.forEach(function (st) {
      at(1100, function () { st.out.forEach(function (id) { col(id).classList.add("greedy"); }); sfx.hit(); });
      at(900, function () { st.out.forEach(function (id) { col(id).classList.remove("greedy"); col(id).classList.add("out"); live.splice(live.indexOf(id), 1); }); total(openers.filter(function (o) { return live.indexOf(o.id) >= 0; }).reduce(function (a, o) { return a + o.bars; }, 0)); });
    });
    at(1100, function () { if (!res.winners.length) { $("vd").textContent = "Nobody survives the count."; } else { res.winners.forEach(function (id) { col(id).classList.add("win"); }); sfx2.cp();
      if (res.tied.length > 1) res.tied.forEach(function (id) { col(id).classList.add("tied"); });
      $("vd").textContent = res.tie ? "Tiebreaker: " + res.winners.map(nm).join(" and ") + "." : res.winners[0] === me ? "You win Dark Post." : nm(res.winners[0]) + " wins Dark Post.";
      if (res.early) $("vds").textContent = "Tied on bars. " + (res.winners[0] === me ? "You" : nm(res.winners[0])) + " opened in fewer rounds."; } $("btns").hidden = false; });
  }
  // ---------- the title: practice is always there; the real run is offered when the server has one for this player ----------
  function practice() { if (!seenRules) { seenRules = true; rules(start); } else start(); }
  function home() { REAL = false; screen("title"); hall(); }
  // abandon a practice game: it counts for nothing, so show the word and go home. The GameMaster sees it as abandoned.
  function abandon() { if (REAL || !S || S.over) return;
    sheet('<p class="kick">Practice</p><h3 class="vd">Abandon this game?</h3><p class="vds">It counts for nothing. You can start a new one any time.</p><div class="two"><button class="btn line" id="qno">Keep playing</button><button class="btn solid" id="qyes">Abandon</button></div>');
    $("qno").onclick = closeSheet;
    $("qyes").onclick = function () { timers.forEach(clearTimeout); timers = [];
      if (PR && !PR.done) { var g = prec(); PR.done = true; clearTimeout(PR.tt); if (g) { g.abandoned = true; report({ e: "done", g: g }); } }
      var key = S.key; S = null; busy = false;
      sheet('<p class="kick">Abandoned</p><p class="keyrev">' + key.split("").map(function (c) { return "<i>" + c + "</i>"; }).join("") + '</p><p class="vds">That was the word.</p><div class="two"><button class="btn line" id="qhome">Home</button><button class="btn solid" id="qagain">New game</button></div>');
      $("qhome").onclick = function () { closeSheet(); home(); }; $("qagain").onclick = function () { closeSheet(); start(); }; }; }
  function hall() {
    api("GET", "/api/hundred").then(function (v) { useView(v); realBox(v); }, function () { realBox(null); }); }
  function realBox(v) {
    var box = $("realbox"), label = "", sub = "", me1 = v && v.me;
    if (!box) return;
    if (v && v.playing) {
      if (v.status === "setup") sub = "The final begins soon. Practise against the bots until the GameMaster starts it.";
      else if (v.status === "done") { label = "See the count"; sub = "The final has been counted."; }
      else if (me1 && me1.over && !(me1.solved && me1.bars == null)) { label = v.sandbox ? "Your test run" : "Your run"; sub = v.sandbox ? "Your test run is over. Start afresh from the GM console." : "Your run is over. The count comes when all four have played."; }
      else if (me1) { label = (v.sandbox ? "Continue your test run · round " : "Continue your real run · round ") + me1.round; sub = v.sandbox ? "Your own test run, on the test password. Never counted." : "This one counts. One run, no restarts."; }
      else { label = v.sandbox ? "Play your test run" : "Play your real run"; sub = v.sandbox ? "Your own test run, on the test password. Never counted." : "This one counts. One run, no restarts."; }
    } else if (v && v.status === "done") { label = "See the count"; sub = "The final has been counted."; }
    box.innerHTML = (label ? '<button class="btn solid" id="realb">' + label + "</button>" : "") + (sub ? '<p class="realsub">' + sub + "</p>" : "");
    $("go").textContent = v && !v.playing && v.out ? "Play for fun" : "Practice vs bots";
    $("go").className = label ? "btn line" : "btn solid";
    if (label) $("realb").onclick = function () { ac(); if (v.status === "done" && !(v.playing && me1)) return realEnd(); if (!me1 && !seenRules) { seenRules = true; rules(beginReal); } else beginReal(); };
  }
  // the real run: begun once on the server, then picked up wherever it was left
  function beginReal() { if (asking) return;
    if (SV && SV.me) return startReal(); asking = true;
    api("POST", "/api/hundred/act", { a: "begin", seq: 0 }).then(function (j) { asking = false; useView(j.view); startReal(); }, function (e) { asking = false; if (e.data && e.data.view) useView(e.data.view); toast(e.message); }); }
  function startReal() {
    if (!SV || !SV.me) return; REAL = true; $("quit").hidden = true; RV = SV.me; mirror();
    timers.forEach(clearTimeout); timers = []; typeT++; streak = 0; scanning = false; lastLives = ""; $("eye").classList.remove("dark"); said = []; once = []; claim = null;
    V = view(); sel = 0; hot = 0; busy = false; ghost = {}; shown = {}; counts = V.rows; shownRound = V.round; shownNet = V.net; bank = V.score; seed = RV.lineSeed || 1; $("bank").textContent = V.score.toLocaleString("en-US");
    var last = V.hist[V.hist.length - 1]; if (last && !V.over) last.traps.forEach(function (t) { if (!V.burnt[t]) ghost[t] = 1; });
    Object.keys(cell).forEach(function (x) { cell[x]._c = ""; cell[x].classList.remove("fresh", "burning", "lit"); }); P = []; F = []; flames = {}; screen("play"); fit(); render(); say(""); hook();
    if (SV.status !== "done" && V.solved && V.bars == null) return openVault();
    if (SV.status === "done" || V.over) return realEnd();
    if (V.dead) { mind("No hearts left. You can still try the door.", "hit"); return timers.push(setTimeout(openSolve, 900)); }
    if (!V.hist.length) return think(function () { say("<b>Round 1.</b> " + V.net + " traps are down. The red figure beside each row says how many are in it; where in the row, it does not say."); });
    counts = V.rows; render(); mind("You're back, " + who() + ". Round " + V.round + ".", ""); say("<b>Round " + V.round + ":</b> " + V.net + " traps down. Tap a number to see its odds.");
    if (V.earned > V.spent && (V.got.length < V.len || V.canPlace || V.canClue)) timers.push(setTimeout(function () { choiceSheet(null); }, 700));
  }
  // the end of the real run: what this player did, and the table once the GameMaster has counted
  function realEnd() {
    closeSheet(); screen("play");
    var v = SV, E = v && v.end;
    if (v && v.status === "done" && E) {
      var all = E.all.map(function (o) { return { id: o.id, me: o.id === me, open: o.open, bars: o.bars, at: o.at }; }), mine = E.all.filter(function (o) { return o.id === me; })[0];
      return end({ r: { solved: true, key: E.key, mine: mine }, all: all, res: E.res });
    }
    var m = RV || {}, opened = m.solved && m.bars != null;
    sheet('<p class="kick">Your run is over</p><div class="vh">' + VA.vault(!opened, opened ? 100 : 0) + '</div><h3 class="vd">' + (opened ? "You opened the vault and took " + m.bars + (m.bars === 1 ? " bar." : " bars.") : "The vault stayed shut.") + '</h3>' +
      '<p class="vds">' + (m.hist ? m.hist.length : 0) + ' rounds · ' + (m.got ? m.got.length : 0) + ' letters · ' + (m.score || 0).toLocaleString("en-US") + ' banked</p><p class="realsub">' + (SV && SV.sandbox ? "This was your test run. Start afresh from the GM console's Tester tab." : "The count comes when all four have played. The GameMaster runs it, and everyone sees it here.") + '</p>' +
      '<div class="two"><button class="btn line" id="home">Home</button><button class="btn solid" id="again">Practice</button></div>');
    $("home").onclick = function () { closeSheet(); home(); }; $("again").onclick = function () { closeSheet(); start(); };
  }
  function rules(then) {
    var row = function (pic, txt) { return '<div class="hw"><span class="hp">' + pic + "</span><span>" + txt + "</span></div>"; };
    sheet('<h3>How it works</h3><div class="howv">' +
      row('<span class="mini">47</span>' + ico("flame", "fl"), "Tap twice to burn it. Bank its value.") +
      row('<span class="minired">2<small>/9</small></span>', "Traps hiding in that row.") +
      row('<span class="lvb sm">3</span>' + COIN, "Every level: a new letter, where one of yours goes, or the clue.") +
      row('<span class="minipw w x"><i>G</i><i>O</i><i>L</i><i>D</i></span>', "Letters come scrambled. The clue costs a level, and Wick slips a lie in beside it. " + (HX.TRIES === 1 ? "One try at the door." : HX.TRIES + " tries at the door, each just right or wrong.")) +
      row('<span class="minibars">' + VA.ingot("mi") + VA.ingot("mi") + VA.ingot("mi") + '</span>', "Take gold bars. Total over 100? The greediest goes. Tied? Fewer rounds wins.") +
      '</div><button class="btn solid" id="ok">' + (then ? "Begin" : "Back") + "</button>");
    $("ok").onclick = function () { closeSheet(); if (then) then(); };
  }
  function sheet(h) { $("sheet").innerHTML = h; $("sheet").classList.add("on"); $("scrim").classList.add("on"); $("sheet").scrollTop = 0; }
  function closeSheet() { $("sheet").classList.remove("on"); $("scrim").classList.remove("on"); }
  function screen(s) { ["title", "play", "vaultS"].forEach(function (k) { $(k).classList.toggle("on", k === s); }); }
  function hook() { window.__h = { claim: function () { return claim; }, fits: function () { var m = $("mind"); return m.scrollHeight <= m.clientHeight + 1; }, state: function () { return S; }, view: function () { return V; }, busy: function () { return busy; }, tap: tap, burn: burn, traps: function () { return HX._traps(S); } }; }
  function hero() { // the board as a night sky: a hundred quiet dots, a few burnt, a few of Wick's red rings, one alight
    var burnt = [100, 97, 93, 88, 86, 79, 71, 64, 60, 55, 48, 37, 30, 12], traps = [99, 96, 92, 84, 82, 77, 73, 68], h = "", x;
    for (x = 1; x <= 100; x++) h += '<i class="' + (x === 45 ? "fire" : burnt.indexOf(x) >= 0 ? "b" : traps.indexOf(x) >= 0 ? "t" : "") + '" style="animation-delay:' + (300 + ((x * 37) % 100) * 9) + 'ms"></i>';
    $("hero").innerHTML = '<div class="sky">' + h + '<span class="halo"></span><span class="sparks"><b></b><b></b><b></b><b></b><b></b><b></b></span></div>'; }
  function boot() {
    document.body.insertAdjacentHTML("afterbegin", VA.defsSVG()); build(); hero();
    hall();
    $("go").onclick = function () { ac(); practice(); };
    $("how").onclick = function () { ac(); rules(null); }; $("help").onclick = function () { rules(null); };
    $("mute").onclick = function () { muted = !muted; $("mute").classList.toggle("off", muted); }; $("quit").onclick = abandon;
    $("burn").onclick = burn; $("solve").onclick = openSolve; $("p_tree").onclick = usePower;  $("keyic").innerHTML = ico("key"); $("solve").innerHTML = ico("key") + "<span>Open</span>"; window.addEventListener("resize", function () { if (S) fit(); }); hook();
  }
  boot();
})();
