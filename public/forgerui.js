// Dark Post: The Forger, as the player sees it. A brass balance, thirteen lettered gold coins and the player's own
// genuine one, a ledger of weighings, and one accusation. The rules and the forger are in forger.js; the server
// answers every weighing (the page never knows the fake).
//
//   DP_FORGERUI.mount(box, opts) -> { destroy, update(view) }
//   opts.view       what the server says (see forgerView in the worker)
//   opts.weigh(l, r)       -> Promise of the next view
//   opts.accuse("F+")      -> Promise of the next view (with .right)
//   opts.ended(view)       called once the accusation is settled, for the coin or the miss
//   opts.heard(key) / opts.markHeard(key)   the picture intro is shown once
//   opts.toast(text)
(function (root) {
  "use strict";
  var F = root.FORGER;
  var MINE = F.MINE, N = F.SUSPECTS + 1;
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var label = function (c, mine) { return c === MINE ? String(mine) : F.LETTERS.charAt(c); };

  // ---------- sound: a clink for a coin, a heavy settle for the scale. Off if the player turned sound off. ----------
  var ctx = null;
  function sound(kind) {
    try {
      if (root.localStorage && root.localStorage.getItem("dp-sound") === "off") return;
      var A = root.AudioContext || root.webkitAudioContext;
      if (!A) return;
      if (!ctx) ctx = new A();
      if (ctx.state === "suspended" && ctx.resume) ctx.resume();
      var t = ctx.currentTime;
      var tone = function (f0, f1, at, len, vol, type) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type || "sine"; o.frequency.setValueAtTime(f0, t + at); o.frequency.exponentialRampToValueAtTime(f1, t + at + len);
        g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(vol, t + at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
        o.connect(g); g.connect(ctx.destination); o.start(t + at); o.stop(t + at + len + 0.02);
      };
      if (kind === "clink") { tone(2600, 2300, 0, 0.12, 0.05); tone(3900, 3600, 0.01, 0.09, 0.025); }
      if (kind === "lift") tone(1800, 1500, 0, 0.08, 0.03);
      if (kind === "weigh") { tone(140, 70, 0, 0.6, 0.12, "triangle"); tone(900, 700, 0.55, 0.25, 0.04); }
      if (kind === "accuse") { tone(196, 98, 0, 0.9, 0.1, "triangle"); }
    } catch (e) { /* no sound is fine */ }
  }

  // ---------- art ----------
  // One gold coin, face up, for the tray. mine: the player's own, genuine.
  var uid = 0;
  function coinSVG(c, mine, size) {
    var id = "fgc" + (++uid), own = c === MINE;
    var face = own ? ["#fff4d0", "#e9cf8a", "#a27a33"] : ["#fff1bf", "#e5b54a", "#8a5f14"];
    var ticks = "";
    for (var i = 0; i < 40; i++) {
      var a = (i / 40) * Math.PI * 2;
      ticks += '<line x1="' + (32 + 28.6 * Math.cos(a)).toFixed(2) + '" y1="' + (32 + 28.6 * Math.sin(a)).toFixed(2) + '" x2="' + (32 + 30.4 * Math.cos(a)).toFixed(2) + '" y2="' + (32 + 30.4 * Math.sin(a)).toFixed(2) + '"/>';
    }
    var text = label(c, mine), small = text.length > 1;
    return '<svg class="fg-coinart" viewBox="0 0 64 64" width="' + (size || 52) + '" height="' + (size || 52) + '" aria-hidden="true"><defs>' +
      '<radialGradient id="' + id + 'f" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="' + face[0] + '"/><stop offset=".55" stop-color="' + face[1] + '"/><stop offset="1" stop-color="' + face[2] + '"/></radialGradient>' +
      '<linearGradient id="' + id + 'r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7e3a0"/><stop offset=".5" stop-color="#b9862a"/><stop offset="1" stop-color="#6f4a0e"/></linearGradient></defs>' +
      '<ellipse cx="33" cy="35" rx="30" ry="30" fill="#000" opacity=".35"/>' +
      '<circle cx="32" cy="32" r="30.5" fill="url(#' + id + 'r)"/>' +
      '<g stroke="#6f4a0e" stroke-width=".9" opacity=".7">' + ticks + "</g>" +
      '<circle cx="32" cy="32" r="26.5" fill="url(#' + id + 'f)"/>' +
      '<circle cx="32" cy="32" r="22.5" fill="none" stroke="#8a5f14" stroke-width="1" opacity=".55"/>' +
      (own ? '<path d="M14 41h36l-3 6H17z" fill="#1f7f73"/><text x="32" y="45.6" text-anchor="middle" font-family="var(--label, sans-serif)" font-weight="700" font-size="5.6" letter-spacing=".8" fill="#dffaf5">GENUINE</text>' : "") +
      '<text x="32" y="' + (own ? 35 : 42) + '" text-anchor="middle" font-family="var(--serif, serif)" font-weight="700" font-size="' + (own ? (small ? 17 : 21) : 26) + '" fill="#fff7d6" opacity=".75">' + esc(text) + "</text>" +
      '<text x="32" y="' + (own ? 34 : 41) + '" text-anchor="middle" font-family="var(--serif, serif)" font-weight="700" font-size="' + (own ? (small ? 17 : 21) : 26) + '" fill="' + (own ? "#5b4416" : "#4e3205") + '">' + esc(text) + "</text>" +
      '<path d="M13 24a21 21 0 0 1 20-14" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".45"/></svg>';
  }

  // A coin standing in a pan, face on, so its letter reads.
  function panCoin(c, mine, x, y) {
    var t = label(c, mine), own = c === MINE;
    return '<g transform="translate(' + x + " " + y + ')">' +
      '<circle r="12.5" fill="' + (own ? "#7d6227" : "#7a5212") + '"/>' +
      '<circle r="11.2" fill="' + (own ? "url(#fgCoinOwn)" : "url(#fgCoin)") + '"/>' +
      '<circle r="8.6" fill="none" stroke="#8a5f14" stroke-width=".7" opacity=".6"/>' +
      (own ? '<circle r="12.4" fill="none" stroke="#35C2B0" stroke-width="1.8"/>' : "") +
      '<text y="' + (t.length > 1 ? 3.6 : 4.4) + '" text-anchor="middle" font-family="var(--serif, serif)" font-weight="700" font-size="' + (t.length > 1 ? 9.5 : 12.5) + '" fill="' + (own ? "#1f5f56" : "#4e3205") + '">' + esc(t) + "</text>" +
      '<path d="M-7 -5a9 9 0 0 1 7-4" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity=".5"/></g>';
  }

  // The balance. tilt: "L" (left pan down), "R", or "E"/"" (level). The beam turns and the pans hang level.
  var TILT = 9, ARM = 140, PIVOT = [200, 86];
  function scaleSVG(left, right, mine) {
    var pan = function (side, coins) {
      var x = PIVOT[0] + (side === "L" ? -ARM : ARM);
      // up to seven coins in a row, overlapping a little more as the pan fills
      var shown = coins.slice(0, 7), gap = shown.length > 1 ? Math.min(25, 100 / (shown.length - 1)) : 0;
      var stack = shown.map(function (c, i) { return panCoin(c, mine, x + (i - (shown.length - 1) / 2) * gap, 166); }).join("");
      var more = coins.length > 7 ? '<text x="' + x + '" y="146" text-anchor="middle" font-family="var(--label, sans-serif)" font-weight="700" font-size="14" fill="#ffe9a8">+' + (coins.length - 7) + "</text>" : "";
      return '<g class="fg-pan" data-side="' + side + '">' +
        // three chains from the hook to the rim
        '<path d="M' + x + " " + PIVOT[1] + "L" + (x - 58) + " 172M" + x + " " + PIVOT[1] + "L" + (x + 58) + " 172M" + x + " " + PIVOT[1] + "L" + x + ' 170" stroke="#c9a253" stroke-width="1.6" stroke-dasharray="3 2" opacity=".85"/>' +
        '<circle cx="' + x + '" cy="' + PIVOT[1] + '" r="4.5" fill="#e9c66d" stroke="#6f4a0e" stroke-width="1.2"/>' +
        // the pan: a shallow brass bowl
        '<path d="M' + (x - 66) + " 176q66 40 132 0z\" fill=\"url(#fgPan)\" stroke=\"#6f4a0e\" stroke-width=\"1.4\"/>" +
        '<ellipse cx="' + x + '" cy="176" rx="66" ry="9" fill="url(#fgPanTop)" stroke="#f3d27a" stroke-width="1.2"/>' +
        stack + more +
        '<path d="M' + (x - 66) + " 176a66 9 0 0 0 132 0" + '" fill="none" stroke="#f3d27a" stroke-width="2"/>' +
        '<text class="fg-panname" x="' + x + '" y="222" text-anchor="middle">' + (side === "L" ? "LEFT" : "RIGHT") + " · " + coins.length + "</text></g>";
    };
    return '<svg class="fg-scale" viewBox="0 0 400 250" role="img" aria-label="A brass balance with ' + left.length + " coins on the left pan and " + right.length + ' on the right"><defs>' +
      '<linearGradient id="fgBrass" x1="0" x2="1"><stop offset="0" stop-color="#7a5212"/><stop offset=".35" stop-color="#f3d27a"/><stop offset=".55" stop-color="#e0b040"/><stop offset="1" stop-color="#6f4a0e"/></linearGradient>' +
      '<linearGradient id="fgBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0bf"/><stop offset=".45" stop-color="#e0b040"/><stop offset="1" stop-color="#7a5212"/></linearGradient>' +
      '<linearGradient id="fgPan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8ab4a"/><stop offset="1" stop-color="#5e3d08"/></linearGradient>' +
      '<radialGradient id="fgPanTop" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#3b2c12"/><stop offset="1" stop-color="#20180a"/></radialGradient>' +
      '<linearGradient id="fgWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3a22"/><stop offset="1" stop-color="#26170c"/></linearGradient>' +
      '<radialGradient id="fgCoin" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#fff1bf"/><stop offset=".55" stop-color="#e5b54a"/><stop offset="1" stop-color="#8a5f14"/></radialGradient>' +
      '<radialGradient id="fgCoinOwn" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#fff4d0"/><stop offset=".55" stop-color="#e9cf8a"/><stop offset="1" stop-color="#a27a33"/></radialGradient>' +
      '<radialGradient id="fgGlow" cx="50%" cy="45%" r="55%"><stop offset="0" stop-color="#A98BEA" stop-opacity=".22"/><stop offset="1" stop-color="#A98BEA" stop-opacity="0"/></radialGradient></defs>' +
      '<ellipse cx="200" cy="120" rx="210" ry="130" fill="url(#fgGlow)"/>' +
      // the plinth and the pillar
      '<ellipse cx="200" cy="243" rx="92" ry="7" fill="#000" opacity=".45"/>' +
      '<path d="M128 228h144l10 14H118z" fill="url(#fgWood)" stroke="#120a04" stroke-width="1"/>' +
      '<rect x="140" y="218" width="120" height="11" rx="2" fill="url(#fgBrass)"/>' +
      '<rect x="193" y="' + (PIVOT[1] + 8) + '" width="14" height="' + (218 - PIVOT[1] - 8) + '" fill="url(#fgBrass)"/>' +
      '<path d="M197 ' + (PIVOT[1] + 14) + "V214M203 " + (PIVOT[1] + 14) + 'V214" stroke="#6f4a0e" stroke-width=".8" opacity=".6"/>' +
      '<path d="M184 218q16-16 32 0z" fill="url(#fgBrass)"/>' +
      // the beam, which turns, and the two pans, which hang from its ends
      '<g class="fg-beam"><rect x="' + (PIVOT[0] - ARM - 6) + '" y="' + (PIVOT[1] - 4) + '" width="' + (2 * ARM + 12) + '" height="8" rx="4" fill="url(#fgBeam)" stroke="#6f4a0e" stroke-width="1"/>' +
      '<path d="M' + (PIVOT[0] - 30) + " " + (PIVOT[1] - 4) + "q30-18 60 0" + '" fill="none" stroke="#e0b040" stroke-width="2.4"/>' +
      // the pointer, which swings over the dial
      '<path d="M200 ' + (PIVOT[1] - 2) + 'V' + (PIVOT[1] - 44) + '" stroke="#fff0bf" stroke-width="2.4" stroke-linecap="round"/></g>' +
      // the dial behind the pointer's tip
      '<path d="M178 ' + (PIVOT[1] - 40) + "q22-12 44 0" + '" fill="none" stroke="#8a5f14" stroke-width="3" stroke-linecap="round" opacity=".8"/>' +
      '<circle cx="200" cy="' + (PIVOT[1] - 47) + '" r="2.6" fill="#f3d27a"/>' +
      pan("L", left) + pan("R", right) +
      // the pivot, in front
      '<circle cx="200" cy="' + PIVOT[1] + '" r="9" fill="url(#fgBrass)" stroke="#6f4a0e" stroke-width="1.2"/><circle cx="200" cy="' + PIVOT[1] + '" r="3.2" fill="#3a280a"/>' +
      "</svg>";
  }
  // Turn the beam and lower one pan.
  function setTilt(svg, o) {
    if (!svg) return;
    var deg = o === "L" ? -TILT : o === "R" ? TILT : 0;
    var dy = ARM * Math.sin((deg * Math.PI) / 180);
    var beam = svg.querySelector(".fg-beam");
    if (beam) beam.style.transform = "rotate(" + deg + "deg)";
    Array.prototype.forEach.call(svg.querySelectorAll(".fg-pan"), function (p) {
      var side = p.getAttribute("data-side");
      p.style.transform = "translateY(" + (side === "L" ? -dy : dy).toFixed(1) + "px)";
    });
  }

  // A small picture of one weighing for the ledger
  function miniTilt(o) {
    var deg = o === "L" ? -14 : o === "R" ? 14 : 0;
    return '<svg class="fg-mini" viewBox="0 0 40 26" aria-hidden="true"><path d="M17 24h6l2 2H15z" fill="#8a5f14"/><path d="M20 9v15" stroke="#b9862a" stroke-width="2"/>' +
      '<g transform="rotate(' + deg + ' 20 9)"><path d="M4 9h32" stroke="#f3d27a" stroke-width="2.4" stroke-linecap="round"/><path d="M0 14q4 4 8 0zM32 14q4 4 8 0z" fill="#e0b040"/><path d="M4 9v5M36 9v5" stroke="#c9a253" stroke-width="1"/></g>' +
      '<circle cx="20" cy="9" r="2.2" fill="#fff0bf"/></svg>';
  }
  var SAID = { L: "Left pan sank", R: "Right pan sank", E: "Level" };

  // ---------- the picture intro, shown once ----------
  function introScreens(mine) {
    var row = function (n) { var s = ""; for (var c = 0; c < n; c++) s += coinSVG(c, mine, 34); return s; };
    return [
      { line: "Thirteen gold coins. One of them is a forgery.", pic: '<div class="fgi-coins">' + row(13) + "</div>" },
      { line: "The fake is heavier or lighter than the others. Nobody says which.", pic: '<div class="fgi-pair">' + coinSVG(5, mine, 70) + '<span class="fgi-q">?</span></div>' },
      { line: "This one is yours, with your number. It is genuine, and you may weigh it too.", pic: '<div class="fgi-pair">' + coinSVG(MINE, mine, 86) + "</div>" },
      { line: "Put the same number of coins on each pan and weigh. Up to five weighings.", pic: '<div class="fgi-scale">' + scaleSVG([0, 1, 2], [3, 4, MINE], mine) + "</div>", tilt: "L" },
      { line: "Then name the fake, and say heavier or lighter. One accusation. Fewer weighings pay more.", pic: '<div class="fgi-pay"><b>3</b><span>weighings<br>3 coins</span><b>4</b><span>weighings<br>2 coins</span><b>5</b><span>weighings<br>1 coin</span></div>' },
      { line: "The forger is watching. He moves the fake to wherever your weighings cannot rule out, so a guess never gets lucky.", pic: '<div class="fgi-pair">' + coinSVG(11, mine, 60) + coinSVG(2, mine, 60) + coinSVG(8, mine, 60) + "</div>" },
    ];
  }

  // ---------- the puzzle ----------
  function mount(box, opts) {
    var v = opts.view, mine = v.mine;
    var on = {};          // coin -> "L" | "R"
    var side = "L";       // the pan a tapped coin goes to
    var marking = false;  // tapping a coin marks it instead of placing it
    var naming = null;    // { c, s } while the accusation is being chosen
    var shown = null;     // the result on the scale: "L" | "R" | "E", or null while coins are being moved
    var busy = false, intro = null;
    var notesKey = "dp-forger-notes-" + v.no;
    var marks = {};
    try { marks = JSON.parse(root.localStorage.getItem(notesKey) || "{}") || {}; } catch (e) { marks = {}; }
    var saveMarks = function () { try { root.localStorage.setItem(notesKey, JSON.stringify(marks)); } catch (e) {} };
    var MARK_ORDER = ["", "g", "h", "l"], MARK_TEXT = { g: "✓", h: "H?", l: "L?" };

    function pans() {
      var l = [], r = [];
      for (var c = 0; c < N; c++) { if (on[c] === "L") l.push(c); if (on[c] === "R") r.push(c); }
      return { l: l, r: r };
    }

    function draw() {
      if (opts.heard && !opts.heard("forgerIntro") && !v.end && intro === null && !v.weighs.length) intro = 0;
      if (intro !== null) return drawIntro();
      var p = pans(), done = !!v.end, used = v.weighs.length, last = v.weighs[used - 1];
      var canWeigh = !done && !busy && p.l.length > 0 && p.l.length === p.r.length && used < v.max;
      var head = '<div class="s-card now fg-head"><i>Up to 3 coins · one accusation</i><h2>' + esc(v.title || "The Forger") + "</h2>" +
        "<p>One of thirteen coins is a forgery, heavier or lighter. Weigh them on the balance, then name the fake.</p>" +
        '<button type="button" class="link fg-how" data-fg="how">How it works</button></div>';
      var stage = '<div class="s-card fg-stage"><div class="fg-scalewrap">' + scaleSVG(p.l, p.r, mine) + "</div>" +
        '<p class="fg-said' + (shown ? " on" : "") + '" id="fg-said">' + (shown ? SAID[shown] : done ? "" : p.l.length || p.r.length ? (p.l.length === p.r.length ? "Ready to weigh." : "Both pans need the same number of coins.") : "Tap coins to put them on the scale.") + "</p></div>";
      var payRow = '<div class="fg-payrow">' + [3, 4, 5].map(function (k) {
        // the tier an accusation now would earn is lit; tiers already passed are struck out
        var cls = done ? (v.end.right && used === k ? " hit" : " gone") : used > k ? " gone" : used === k || (used < 3 && k === 3) ? " next" : "";
        return '<span class="fg-tier' + cls + '"><b>' + k + "</b><small>weighings</small><em>+" + F.PAY[k] + (F.PAY[k] === 1 ? " coin" : " coins") + "</em></span>";
      }).join("") + "</div>";
      var tray = "";
      if (!done) {
        tray = '<div class="s-card fg-trayc"><div class="fg-sides" role="group" aria-label="Which pan a coin goes on">' +
          '<button type="button" class="fg-side' + (side === "L" && !marking ? " on" : "") + '" data-fg="side" data-s="L">Left pan</button>' +
          '<button type="button" class="fg-side' + (side === "R" && !marking ? " on" : "") + '" data-fg="side" data-s="R">Right pan</button>' +
          '<button type="button" class="fg-side fgmk' + (marking ? " on" : "") + '" data-fg="mark" aria-pressed="' + marking + '">Mark</button></div>' +
          '<div class="fg-tray">' + Array.apply(null, Array(N)).map(function (_, c) {
            var where = on[c], m = marks[c];
            return '<button type="button" class="fg-coin' + (where ? " placed" : "") + (c === MINE ? " mine" : "") + '" data-fg="coin" data-c="' + c + '" aria-label="' +
              (c === MINE ? "Your coin, number " + mine + ", genuine" : "Coin " + F.LETTERS.charAt(c)) + (where ? ", on the " + (where === "L" ? "left" : "right") + " pan" : "") + (m ? ", marked " + { g: "genuine", h: "maybe heavier", l: "maybe lighter" }[m] : "") + '">' +
              coinSVG(c, mine, 50) + (where ? '<em class="fg-on">' + where + "</em>" : "") + (m ? '<em class="fg-mark ' + m + '">' + MARK_TEXT[m] + "</em>" : "") + "</button>";
          }).join("") + "</div>" +
          '<p class="fg-tip">' + (marking ? "Marking: tap a coin to note ✓ genuine, H? maybe heavier, L? maybe lighter. Only you see the marks." : "Tap a coin to put it on the " + (side === "L" ? "left" : "right") + " pan. Tap it again to take it off.") + "</p>" +
          '<div class="fg-acts"><button type="button" class="btn" data-fg="weigh"' + (canWeigh ? "" : " disabled") + ">" + (busy ? "Weighing…" : "Weigh") + '</button><button type="button" class="btn ghost" data-fg="clear"' + (p.l.length || p.r.length ? "" : " disabled") + ">Clear</button></div>" +
          '<p class="fg-count">' + (used >= v.max ? "No weighings left. Name the fake." : "Weighing " + (used + 1) + " of " + v.max) + "</p></div>";
      }
      var ledger = '<div class="s-card fg-ledger"><i>Your weighings</i>' + (used ? '<ol class="fg-rows">' + v.weighs.map(function (w, k) {
        var side = function (cs) { return cs.map(function (c) { return '<b class="fg-l' + (c === MINE ? " mine" : "") + '">' + esc(label(c, mine)) + "</b>"; }).join(""); };
        return '<li class="fg-row ' + w.o + '"><span class="fg-k">' + (k + 1) + '</span><span class="fg-set">' + side(w.l) + "</span>" + miniTilt(w.o) + '<span class="fg-set">' + side(w.r) + '</span><span class="fg-o">' + SAID[w.o] + "</span></li>";
      }).join("") + "</ol>" : '<p class="fg-none">None yet. Every result stays here.</p>') + "</div>";
      var name = "";
      if (!done) {
        name = naming
          ? '<div class="s-card now fg-name" id="fg-name"><i>Name the fake</i><p>One accusation. If any other coin could still be the fake, the forger says it was that one.</p>' +
            '<div class="fg-pick">' + Array.apply(null, Array(F.SUSPECTS)).map(function (_, c) {
              return '<button type="button" class="fg-coin small' + (naming.c === c ? " chosen" : "") + '" data-fg="pick" data-c="' + c + '" aria-label="Coin ' + F.LETTERS.charAt(c) + '">' + coinSVG(c, mine, 40) + "</button>";
            }).join("") + "</div>" +
            '<div class="fg-hl"><button type="button" class="fg-side' + (naming.s === 1 ? " on" : "") + '" data-fg="hl" data-s="1">Heavier</button><button type="button" class="fg-side' + (naming.s === -1 ? " on" : "") + '" data-fg="hl" data-s="-1">Lighter</button></div>' +
            '<div class="fg-acts"><button type="button" class="btn" data-fg="accuse"' + (naming.c != null && naming.s && !busy ? "" : " disabled") + ">" +
            (naming.c != null && naming.s ? "Accuse coin " + F.LETTERS.charAt(naming.c) + ", " + (naming.s > 0 ? "heavier" : "lighter") : "Accuse") + '</button><button type="button" class="btn ghost" data-fg="unname">Not yet</button></div></div>'
          : '<button type="button" class="btn fg-namebtn" data-fg="name">Name the fake</button>';
      }
      var end = "";
      if (done) {
        var e = v.end, who = F.LETTERS.charAt(e.c) + ", " + (e.s > 0 ? "heavier" : "lighter");
        end = '<div class="s-card ' + (e.right ? "now" : "") + ' fg-end"><i>' + (e.right ? "Caught" : "The forger got away") + "</i>" +
          '<div class="fg-endrow">' + coinSVG(e.c, mine, 64) + "<p>" + (e.right
            ? "Coin " + esc(who) + ". Found in " + used + (used === 1 ? " weighing" : " weighings") + ": +" + e.pay + (e.pay === 1 ? " coin." : " coins.")
            : "It was coin " + esc(who) + ". Your weighings left it open, so the forger moved it there.") + "</p></div></div>";
      }
      box.innerHTML = '<div class="fg">' + head + stage + payRow + tray + name + end + ledger + "</div>";
      var svg = box.querySelector(".fg-scale");
      setTilt(svg, "E");
      if (shown) requestAnimationFrame(function () { requestAnimationFrame(function () { setTilt(svg, shown); }); });
    }

    function drawIntro() {
      var screens = introScreens(mine), sc = screens[intro], lastOne = intro === screens.length - 1;
      box.innerHTML = '<div class="fg"><div class="s-card now lzi fgi"><div class="lzi-top"><i>How it works</i><button type="button" class="link" data-fg="skip">Skip</button></div>' +
        '<div class="lzi-pic fgi-pic">' + sc.pic + "</div>" +
        '<p class="lzi-line">' + esc(sc.line) + "</p>" +
        '<div class="lzi-dots">' + screens.map(function (_, k) { return "<i" + (k === intro ? ' class="on"' : "") + "></i>"; }).join("") + "</div>" +
        '<button type="button" class="btn" data-fg="next">' + (lastOne ? "Catch the forger" : "Next") + "</button></div></div>";
      if (sc.tilt) { var svg = box.querySelector(".fg-scale"); setTilt(svg, "E"); setTimeout(function () { setTilt(svg, sc.tilt); }, 500); }
    }

    function finishIntro() { intro = null; if (opts.markHeard) opts.markHeard("forgerIntro"); draw(); try { root.scrollTo(0, 0); } catch (e) {} }

    function click(e) {
      var b = e.target.closest ? e.target.closest("[data-fg]") : null;
      if (!b || b.disabled) return;
      var what = b.getAttribute("data-fg");
      if (what === "next") { if (intro >= introScreens(mine).length - 1) return finishIntro(); intro++; return draw(); }
      if (what === "skip") return finishIntro();
      if (what === "how") { intro = 0; return draw(); }
      if (v.end) return;
      if (what === "side") { side = b.getAttribute("data-s"); marking = false; return draw(); }
      if (what === "mark") { marking = !marking; return draw(); }
      if (what === "coin") {
        var c = Number(b.getAttribute("data-c"));
        if (marking) { var at = MARK_ORDER.indexOf(marks[c] || ""); marks[c] = MARK_ORDER[(at + 1) % MARK_ORDER.length]; if (!marks[c]) delete marks[c]; saveMarks(); return draw(); }
        if (on[c]) { delete on[c]; sound("lift"); }
        else {
          var count = pans()[side === "L" ? "l" : "r"].length;
          if (count >= 7) { if (opts.toast) opts.toast("Seven coins is as many as a pan holds."); return; }
          on[c] = side; sound("clink");
        }
        shown = null;
        return draw();
      }
      if (what === "clear") { on = {}; shown = null; return draw(); }
      if (what === "weigh") {
        var p = pans();
        if (busy || !p.l.length || p.l.length !== p.r.length) return;
        busy = true; draw();
        opts.weigh(p.l, p.r).then(function (next) {
          v = next; busy = false;
          var w = v.weighs[v.weighs.length - 1];
          shown = w ? w.o : null;
          draw(); sound("weigh");
        }, function (err) { busy = false; draw(); if (opts.toast) opts.toast((err && err.message) || "The scale did not answer. Try again."); });
        return;
      }
      if (what === "name") { naming = { c: null, s: 0 }; draw(); var nb = box.querySelector("#fg-name"); if (nb && nb.scrollIntoView) nb.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
      if (what === "unname") { naming = null; return draw(); }
      if (what === "pick") { naming.c = Number(b.getAttribute("data-c")); return draw(); }
      if (what === "hl") { naming.s = Number(b.getAttribute("data-s")); return draw(); }
      if (what === "accuse") {
        if (busy || naming.c == null || !naming.s) return;
        if (!b.getAttribute("data-sure")) { b.setAttribute("data-sure", "1"); b.textContent = "Sure? This is your only accusation"; return; }
        busy = true; sound("accuse");
        opts.accuse(F.LETTERS.charAt(naming.c) + (naming.s > 0 ? "+" : "-")).then(function (next) {
          v = next; busy = false; naming = null; shown = null; draw();
          if (opts.ended) opts.ended(v);
        }, function (err) { busy = false; draw(); if (opts.toast) opts.toast((err && err.message) || "That did not go through. Try again."); });
      }
    }
    box.addEventListener("click", click);
    draw();
    return {
      destroy: function () { box.removeEventListener("click", click); box.innerHTML = ""; },
      update: function (next) { v = next; draw(); },
      state: function () { return { view: v, on: on, side: side, marking: marking, naming: naming, shown: shown, intro: intro, marks: marks }; },
    };
  }

  root.DP_FORGERUI = { mount: mount, coinSVG: coinSVG, scaleSVG: scaleSVG, setTilt: setTilt };
})(typeof window !== "undefined" ? window : globalThis);
