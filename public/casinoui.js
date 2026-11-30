// Dark Post: the casino in the betting room. Three games: the roulette wheel, the slot machine, the blackjack table.
// The odds and rules are in casino.js (shared with the server). This file is only the pictures and the fingers on
// them: every spin, pull and card comes from the server, and nothing here decides an outcome.
(function (root) {
  const C = root.DP_CASINO;
  const coins = (n) => n + (n === 1 ? " coin" : " coins");
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));

  // ---------- shared: the stake, the plays left, the result ----------
  function chips(stake, max, have) {
    let s = '<div class="cs-chips" role="group" aria-label="Coins to bet">';
    for (let k = 1; k <= C.MAX_STAKE; k++) s += '<button type="button" class="cs-chip' + (k === stake ? " on" : "") + '" data-cs="stake" data-k="' + k + '"' + (k > max || k > have ? " disabled" : "") + ">" + k + "</button>";
    return s + "</div>";
  }
  function foot(st) {
    return '<p class="cs-foot">' + (st.left ? "<b>" + st.left + "</b> of " + st.perDay + " plays left today" : "No plays left today") + " · you hold <b>" + coins(st.coins || 0) + "</b></p>";
  }
  // why this player cannot play right now, or ""
  function blocked(st, opts) {
    if (opts.out) return "You are out of the game. You can watch, but the casino is for players still in it.";
    if (!st.on) return "The casino is closed. The Game Master opens it.";
    if (!st.left) return "That was your last play for today. The casino deals each player " + st.perDay + " a day.";
    if (!(st.coins > 0)) return "You have no coins to bet.";
    return "";
  }
  function banner(kind, head, sub) { return '<div class="cs-result ' + kind + '" role="status"><b>' + head + "</b>" + (sub ? "<span>" + sub + "</span>" : "") + "</div>"; }

  // ---------- roulette ----------
  const COL = { red: "#b3261e", black: "#16181b", green: "#1f8a4c" };
  function wheelSVG() {
    const n = C.WHEEL.length, step = 360 / n, R = 140, r = 96;
    let s = '<svg viewBox="-160 -160 320 320" class="rl-wheel" aria-hidden="true"><circle r="156" fill="#3a2a14"/><circle r="150" fill="#c9a052"/><circle r="144" fill="#2a1c0c"/><g class="rl-spin" id="rl-spin">';
    C.WHEEL.forEach((num, i) => {
      const a0 = (i * step - step / 2 - 90) * Math.PI / 180, a1 = (i * step + step / 2 - 90) * Math.PI / 180;
      const p = (rad, a) => (rad * Math.cos(a)).toFixed(2) + " " + (rad * Math.sin(a)).toFixed(2);
      s += '<path d="M' + p(R, a0) + "A" + R + " " + R + " 0 0 1 " + p(R, a1) + "L" + p(r, a1) + "A" + r + " " + r + " 0 0 0 " + p(r, a0) + 'Z" fill="' + COL[C.colour(num)] + '" stroke="#c9a052" stroke-width="1"/>' +
        '<text transform="rotate(' + i * step + ') translate(0 -' + (R - 17) + ')" text-anchor="middle" font-size="13" font-weight="700" fill="#fff" style="font-family:var(--sans)">' + num + "</text>";
    });
    s += '<circle r="' + r + '" fill="#4a3418"/><circle r="' + (r - 6) + '" fill="#6b4a22"/>';
    for (let i = 0; i < 4; i++) s += '<rect x="-5" y="-' + (r - 14) + '" width="10" height="' + (r - 30) + '" rx="5" fill="#c9a052" transform="rotate(' + (i * 90 + 45) + ')"/>';
    s += '<circle r="26" fill="#c9a052"/><circle r="16" fill="#f1d58c"/><circle id="rl-ball" r="7" cy="-' + (r + 12) + '" fill="#fff" stroke="#999" stroke-width="1" opacity="0"/></g>' +
      '<path d="M0 -158l9 -14h-18z" fill="#f3d98f" stroke="#3a2a14" stroke-width="1.5" transform="translate(0 10)"/></svg>';
    return s;
  }
  function roulette(box, opts) {
    let st = opts.state, bet = "red", stake = 1, busy = false, turns = 0, last = null, pickNumber = false, dead = false;
    const B = () => C.bet(bet);
    const betBtn = (k, cls) => { const b = C.BETS[k]; return '<button type="button" class="rl-bet ' + (cls || "") + (bet === k ? " on" : "") + '" data-cs="bet" data-k="' + k + '"><b>' + b.name + "</b><small>pays " + b.pays + " to 1</small></button>"; };
    function controls() {
      const why = blocked(st, opts), b = B(), max = Math.min(b.max, st.max || C.MAX_STAKE);
      if (stake > max) stake = max;
      if (stake > (st.coins || 0)) stake = Math.max(1, Math.min(max, st.coins || 1));
      let s = "";
      box.querySelector("#rl-out").innerHTML = last ? banner(last.won ? "won" : "lost", last.n + (last.n ? " " + last.colour[0].toUpperCase() + last.colour.slice(1) : " Green") + ".", last.won ? "You won " + coins(last.net) + " on " + esc(last.name) + "." : esc(last.name) + " loses. You lost " + coins(-last.net) + ".") : "";
      if (why) return s + '<div class="cs-closed">' + why + "</div>" + foot(st);
      s += '<div class="rl-bets"><div class="rl-row">' + betBtn("red", "red") + betBtn("black", "black") + '</div><div class="rl-row">' + betBtn("odd") + betBtn("even") + '</div><div class="rl-row">' + betBtn("low") + betBtn("high") +
        '</div><div class="rl-row three">' + betBtn("d1") + betBtn("d2") + betBtn("d3") + "</div>" +
        '<button type="button" class="rl-bet wide' + (b.kind === "n" ? " on" : "") + '" data-cs="number"><b>' + (b.kind === "n" ? "Number " + b.n : "One number") + "</b><small>pays 35 to 1 · 1 coin only</small></button>";
      if (pickNumber) {
        s += '<div class="rl-nums">';
        for (let n = 0; n <= 36; n++) s += '<button type="button" class="rl-num ' + C.colour(n) + (bet === "n:" + n ? " on" : "") + '" data-cs="num" data-k="' + n + '">' + n + "</button>";
        s += "</div>";
      }
      s += "</div>" + '<div class="cs-stake"><span>Coins to bet</span>' + chips(stake, max, st.coins || 0) + "</div>" +
        '<button type="button" class="btn cs-go" data-cs="spin"' + (busy ? " disabled" : "") + ">Spin: " + coins(stake) + " on " + esc(b.name) + "</button>" + foot(st);
      return s;
    }
    function draw() { if (!dead) box.querySelector("#cs-ctl").innerHTML = controls(); }
    box.innerHTML = '<div class="cs-stage rl-stage">' + wheelSVG() + '<div id="rl-out"></div></div><div id="cs-ctl"></div>' +
      '<p class="cs-odds">One zero, thirty-six numbers. Zero beats every bet but a bet on zero.</p>';
    draw();
    function spin() {
      if (busy) return;
      const b = B();
      busy = true; last = null; draw();
      opts.api("POST", "/api/casino/roulette", { bet: bet, stake: stake }).then((r) => {
        if (dead) return;
        // turn the wheel so that the winning number stops under the pointer, after a few full turns
        const i = C.WHEEL.indexOf(r.n), stepDeg = 360 / C.WHEEL.length;
        turns += 5;
        const spinG = box.querySelector("#rl-spin"), ball = box.querySelector("#rl-ball");
        ball.setAttribute("transform", "rotate(" + i * stepDeg + ")"); ball.setAttribute("opacity", "1");
        spinG.style.transition = opts.still ? "none" : "transform 3.6s cubic-bezier(.12,.6,.1,1)";
        spinG.style.transform = "rotate(" + (turns * 360 - i * stepDeg) + "deg)";
        setTimeout(() => {
          if (dead) return;
          st = r; busy = false; last = { n: r.n, colour: r.colour, won: r.won, net: r.net, name: b.name };
          if (opts.onState) opts.onState(r);
          draw();
        }, opts.still ? 0 : 3700);
      }).catch((err) => { busy = false; opts.toast(err.message); opts.api("GET", "/api/casino").then((v) => { st = v; draw(); }).catch(() => draw()); });
    }
    box.onclick = (e) => {
      const el = e.target.closest("[data-cs]");
      if (!el || busy) return;
      const what = el.getAttribute("data-cs"), k = el.getAttribute("data-k");
      if (what === "bet") { bet = k; pickNumber = false; last = null; draw(); }
      else if (what === "number") { pickNumber = !pickNumber; if (pickNumber && B().kind !== "n") { bet = "n:17"; stake = 1; } last = null; draw(); }
      else if (what === "num") { bet = "n:" + k; stake = 1; last = null; draw(); }
      else if (what === "stake") { stake = Number(k); draw(); }
      else if (what === "spin") spin();
    };
    return { destroy: function () { dead = true; box.onclick = null; } };
  }

  // ---------- the slot machine ----------
  const SYM = {
    cherry: '<path d="M14 30q2-16 14-22M26 30q-2-14 2-22" stroke="#3f8a3a" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M28 8q7-4 10 2-6 4-10-2z" fill="#4fa348"/><circle cx="13" cy="31" r="8" fill="#d2262b"/><circle cx="27" cy="32" r="8" fill="#b81f24"/><circle cx="10" cy="28" r="2.2" fill="#fff" opacity=".7"/><circle cx="24" cy="29" r="2.2" fill="#fff" opacity=".6"/>',
    lemon: '<ellipse cx="20" cy="21" rx="15" ry="11" fill="#f2cf3a" transform="rotate(-18 20 21)"/><path d="M5 26q-3 1-3 3 3 1 5-1M35 16q3-1 3-3-3-1-5 1" fill="#f2cf3a"/><ellipse cx="15" cy="17" rx="5" ry="2.6" fill="#fff6b0" opacity=".7" transform="rotate(-18 15 17)"/>',
    bell: '<path d="M20 5a3 3 0 0 1 3 3q9 3 9 14v6l3 4H5l3-4v-6q0-11 9-14a3 3 0 0 1 3-3z" fill="#e3b341" stroke="#8d6626" stroke-width="1.5"/><circle cx="20" cy="35" r="3.4" fill="#8d6626"/><path d="M13 15q2-5 7-6" stroke="#fff3c4" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/>',
    bar: '<rect x="3" y="11" width="34" height="18" rx="4" fill="#16181b" stroke="#c9a052" stroke-width="2"/><text x="20" y="25" text-anchor="middle" font-size="12" font-weight="800" letter-spacing="1.5" fill="#f3d98f" style="font-family:var(--sans)">BAR</text>',
    seven: '<path d="M8 7h25v6L21 35h-9l11-20H8z" fill="#d2262b" stroke="#7a1216" stroke-width="1.6" stroke-linejoin="round"/><path d="M11 10h18" stroke="#ff9a8a" stroke-width="2" stroke-linecap="round" opacity=".8"/>',
  };
  const sym = (k, size) => '<svg viewBox="0 0 40 40" width="' + (size || 40) + '" height="' + (size || 40) + '" aria-hidden="true">' + (SYM[k] || "") + "</svg>";
  function slots(box, opts) {
    let st = opts.state, stake = 1, busy = false, last = null, dead = false, shown = ["seven", "seven", "seven"];
    const any = () => C.SYMBOLS[Math.floor(Math.random() * C.SYMBOLS.length)].k; // only for the blur of a spinning reel
    const reelHTML = (k) => '<div class="sl-reel"><div class="sl-strip"><div class="sl-cell">' + sym(k, 64) + "</div></div></div>";
    function payTable() {
      return '<div class="sl-pays">' + C.LINES.map((l) => '<div class="sl-pay"><span>' + (l.k === "cherry2" ? sym("cherry", 22) + sym("cherry", 22) + '<i class="sl-any">any</i>' : sym(l.k, 22) + sym(l.k, 22) + sym(l.k, 22)) + "</span><b>×" + l.x + "</b></div>").join("") + "</div>";
    }
    function controls() {
      const why = blocked(st, opts);
      if (stake > (st.coins || 0)) stake = Math.max(1, Math.min(C.MAX_STAKE, st.coins || 1));
      let s = last ? (last.line ? banner("won", esc(last.line.name) + ": ×" + last.line.x + ".", last.net > 0 ? "You won " + coins(last.net) + "." : "Your stake comes back.") : banner("lost", "Nothing this time.", "You lost " + coins(-last.net) + ".")) : "";
      if (why) return s + '<div class="cs-closed">' + why + "</div>" + foot(st);
      return s + '<div class="cs-stake"><span>Coins to bet</span>' + chips(stake, st.max || C.MAX_STAKE, st.coins || 0) + "</div>" +
        '<button type="button" class="btn cs-go" data-cs="pull"' + (busy ? " disabled" : "") + ">Pull the lever: " + coins(stake) + "</button>" + foot(st);
    }
    function draw() { if (!dead) box.querySelector("#cs-ctl").innerHTML = controls(); }
    box.innerHTML = '<div class="cs-stage sl-stage"><div class="sl-machine"><div class="sl-top">LUCKY CRANE</div><div class="sl-window" id="sl-window">' + shown.map(reelHTML).join("") + '<i class="sl-line"></i></div></div></div>' +
      '<div id="cs-ctl"></div><p class="cs-odds">What a line pays for each coin you bet, your coin included.</p>' + payTable();
    draw();
    function pull() {
      if (busy) return;
      busy = true; last = null; draw();
      opts.api("POST", "/api/casino/slots", { stake: stake }).then((r) => {
        if (dead) return;
        // each reel runs a strip of symbols past the window and stops on the one the server drew
        const reels = box.querySelectorAll(".sl-reel");
        r.reels.forEach((k, i) => {
          const n = 14 + i * 6, cells = [];
          cells.push(shown[i]);
          for (let j = 0; j < n; j++) cells.push(any());
          cells.push(k);
          const strip = reels[i].querySelector(".sl-strip");
          strip.style.transition = "none"; strip.style.transform = "translateY(0)";
          strip.innerHTML = cells.map((c) => '<div class="sl-cell">' + sym(c, 64) + "</div>").join("");
          void strip.offsetHeight;
          strip.style.transition = opts.still ? "none" : "transform " + (1.3 + i * 0.5) + "s cubic-bezier(.15,.7,.2,1)";
          strip.style.transform = "translateY(-" + (cells.length - 1) * 100 / cells.length + "%)";
        });
        shown = r.reels.slice();
        setTimeout(() => {
          if (dead) return;
          st = r; busy = false; last = { line: r.line, net: r.net };
          if (opts.onState) opts.onState(r);
          draw();
        }, opts.still ? 0 : 2500);
      }).catch((err) => { busy = false; opts.toast(err.message); opts.api("GET", "/api/casino").then((v) => { st = v; draw(); }).catch(() => draw()); });
    }
    box.onclick = (e) => {
      const el = e.target.closest("[data-cs]");
      if (!el || busy) return;
      const what = el.getAttribute("data-cs");
      if (what === "stake") { stake = Number(el.getAttribute("data-k")); draw(); }
      else if (what === "pull") pull();
    };
    return { destroy: function () { dead = true; box.onclick = null; } };
  }

  // ---------- blackjack ----------
  const SUIT = { S: ["♠", "#16181b"], H: ["♥", "#c0262b"], D: ["♦", "#c0262b"], C: ["♣", "#16181b"] };
  function card(c, i) {
    if (!c) return '<div class="bj-card back" style="--i:' + i + '"><i></i></div>';
    const r = c.charAt(0) === "T" ? "10" : c.charAt(0), su = SUIT[c.charAt(1)] || ["?", "#000"];
    return '<div class="bj-card" style="--i:' + i + ";color:" + su[1] + '" aria-label="' + r + " of " + { S: "spades", H: "hearts", D: "diamonds", C: "clubs" }[c.charAt(1)] + '"><b>' + r + "</b><span>" + su[0] + "</span><em>" + su[0] + "</em></div>";
  }
  const RESULT = {
    blackjack: ["won", "Blackjack!", (h) => "It pays 3 to 2. You won " + coins(h.net) + "."],
    win: ["won", "You win.", (h) => "You won " + coins(h.net) + "."],
    push: ["even", "A push.", () => "Level with the dealer. Your stake comes back."],
    lose: ["lost", "The dealer wins.", (h) => "You lost " + coins(-h.net) + "."],
    bust: ["lost", "Bust.", (h) => "Over 21. You lost " + coins(-h.net) + "."],
  };
  function blackjack(box, opts) {
    let st = opts.state, stake = 1, busy = false, dead = false, hand = st.hand || null;
    function table() {
      if (!hand) return '<div class="bj-row"><i>Dealer</i><div class="bj-cards">' + card("", 0) + card("", 1) + '</div></div><div class="bj-row"><i>You</i><div class="bj-cards">' + card("", 0) + card("", 1) + "</div></div>";
      const d = hand.over ? hand.d : [hand.d[0], ""];
      return '<div class="bj-row"><i>Dealer' + (hand.over ? " · " + hand.dealer : "") + '</i><div class="bj-cards">' + d.map(card).join("") + "</div></div>" +
        '<div class="bj-row"><i>You · ' + hand.total + (hand.soft ? " (soft)" : "") + '</i><div class="bj-cards">' + hand.p.map(card).join("") + "</div></div>";
    }
    function controls() {
      let s = "";
      if (hand && !hand.over) {
        const canDouble = hand.can.double && (st.coins || 0) >= hand.stake;
        return '<p class="cs-odds">' + coins(hand.stake) + " on this hand.</p>" + '<div class="bj-acts"><button type="button" class="btn" data-cs="hit"' + (busy ? " disabled" : "") + '>Hit</button><button type="button" class="btn ghost" data-cs="stand"' + (busy ? " disabled" : "") + ">Stand</button>" +
          (hand.can.double ? '<button type="button" class="btn ghost" data-cs="double"' + (busy || !canDouble ? " disabled" : "") + ">Double</button>" : "") + "</div>" + foot(st);
      }
      if (hand && hand.over) { const R = RESULT[hand.result]; s += banner(R[0], R[1], R[2](hand)); }
      const why = blocked(st, opts);
      if (why) return s + '<div class="cs-closed">' + why + "</div>" + foot(st);
      if (stake > (st.coins || 0)) stake = Math.max(1, Math.min(C.MAX_STAKE, st.coins || 1));
      return s + '<div class="cs-stake"><span>Coins to bet</span>' + chips(stake, st.max || C.MAX_STAKE, st.coins || 0) + "</div>" +
        '<button type="button" class="btn cs-go" data-cs="deal"' + (busy ? " disabled" : "") + ">" + (hand ? "Deal again: " : "Deal: ") + coins(stake) + "</button>" + foot(st);
    }
    function draw() { if (dead) return; box.querySelector("#bj-table").innerHTML = table(); box.querySelector("#cs-ctl").innerHTML = controls(); }
    box.innerHTML = '<div class="cs-stage bj-stage"><div class="bj-table" id="bj-table"></div></div><div id="cs-ctl"></div>' +
      '<p class="cs-odds">Get closer to 21 than the dealer without going over. The dealer stands on 17. Blackjack pays 3 to 2. Double: one more card for twice the stake.</p>';
    draw();
    function act(what) {
      if (busy) return;
      busy = true; draw();
      opts.api("POST", "/api/casino/blackjack", what === "deal" ? { act: "deal", stake: stake } : { act: what }).then((r) => {
        if (dead) return;
        st = r; hand = r.hand; busy = false;
        if (opts.onState) opts.onState(r);
        draw();
      }).catch((err) => { busy = false; opts.toast(err.message); opts.api("GET", "/api/casino").then((v) => { st = v; if (v.hand) hand = v.hand; draw(); }).catch(() => draw()); });
    }
    box.onclick = (e) => {
      const el = e.target.closest("[data-cs]");
      if (!el || busy) return;
      const what = el.getAttribute("data-cs");
      if (what === "stake") { stake = Number(el.getAttribute("data-k")); draw(); }
      else act(what);
    };
    return { destroy: function () { dead = true; box.onclick = null; } };
  }

  root.DP_CASINOUI = { roulette: roulette, slots: slots, blackjack: blackjack, sym: sym };
})(typeof self !== "undefined" ? self : globalThis);
