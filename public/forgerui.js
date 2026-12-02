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
  // Rendered in 3D (brass, walnut, gold) and laid out here in the balance's own frame, 400 by 250.
  var ART = root.DP_FORGER_ART || "/art/forger/";
  var CELL = 144, COLS = 8, SHEET = [1152, 576]; // coins.webp: A to M, then the genuine coins numbered 1 to 16
  var LAYER = { base: [110.33, 23, 179.33, 227], beam: [38.33, 28.67, 323.33, 67], pan: [3.33, 87, 117.33, 102.67] };
  var TILT = 9, ARM = 138, PIVOT = [200, 83.1], PAN_X = 62, PAN_FLOOR = 186;

  function cellOf(c, mine) { return c === MINE ? 12 + Math.min(16, Math.max(1, Number(mine) || 1)) : c; }
  function sheet(c, mine) { var k = cellOf(c, mine); return [(k % COLS) * CELL, Math.floor(k / COLS) * CELL]; }
  // One coin, face on, for the tray, the choice and the intro. mine: the player's own number, on the genuine coin.
  function coinSVG(c, mine, size) {
    var at = sheet(c, mine), z = size || 52;
    return '<svg class="fg-coinart" viewBox="' + at[0] + " " + at[1] + " " + CELL + " " + CELL + '" width="' + z + '" height="' + z + '" aria-hidden="true">' +
      '<image href="' + ART + 'coins.webp" width="' + SHEET[0] + '" height="' + SHEET[1] + '"/></svg>';
  }
  // A coin standing in a pan. fresh: the one just put there drops in.
  function panCoin(c, mine, x, y, z, fresh) {
    var at = sheet(c, mine);
    return '<svg class="fg-pc' + (fresh ? " fg-drop" : "") + '" x="' + (x - z / 2).toFixed(2) + '" y="' + (y - z / 2).toFixed(2) + '" width="' + z + '" height="' + z +
      '" viewBox="' + at[0] + " " + at[1] + " " + CELL + " " + CELL + '"><image href="' + ART + 'coins.webp" width="' + SHEET[0] + '" height="' + SHEET[1] + '"/></svg>';
  }
  function img(name, box, dx) {
    return '<image href="' + ART + name + '.webp" x="' + (box[0] + (dx || 0)) + '" y="' + box[1] + '" width="' + box[2] + '" height="' + box[3] + '"/>';
  }

  // The balance, level. setTilt turns the beam and moves the pans.
  function scaleSVG(left, right, mine, fresh) {
    var pan = function (side, coins) {
      var dx = side === "L" ? 0 : 2 * ARM, cx = PAN_X + dx, z = 30;
      var shown = coins.slice(0, 7), back = shown.length > 4 ? shown.slice(4) : [], front = shown.slice(0, 4);
      var row = function (list, y, size, gapMax) {
        var gap = list.length > 1 ? Math.min(gapMax, 78 / (list.length - 1)) : 0;
        return list.map(function (c, i) { return panCoin(c, mine, cx + (i - (list.length - 1) / 2) * gap, y, size, c === fresh); }).join("");
      };
      var more = coins.length > 7 ? '<text class="fg-more" x="' + cx + '" y="142" text-anchor="middle">+' + (coins.length - 7) + "</text>" : "";
      return '<g class="fg-pan" data-side="' + side + '">' + img("pan", LAYER.pan, dx) +
        row(back, 158, z - 3, 23) + row(front, 167, z, 25) +
        img("panfront", LAYER.pan, dx) + more +
        '<text class="fg-panname" x="' + cx + '" y="212" text-anchor="middle">' + (side === "L" ? "LEFT" : "RIGHT") + " · " + coins.length + "</text></g>";
    };
    return '<svg class="fg-scale" viewBox="0 0 400 250" role="img" aria-label="A brass balance with ' + left.length + " coins on the left pan and " + right.length + ' on the right"><defs>' +
      '<radialGradient id="fgGlow" cx="50%" cy="42%" r="55%"><stop offset="0" stop-color="#A98BEA" stop-opacity=".3"/><stop offset=".6" stop-color="#6a4fb0" stop-opacity=".08"/><stop offset="1" stop-color="#A98BEA" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="fgShade" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#000" stop-opacity=".6"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>' +
      '<ellipse cx="200" cy="115" rx="215" ry="135" fill="url(#fgGlow)"/>' +
      '<ellipse cx="200" cy="247" rx="110" ry="9" fill="url(#fgShade)"/>' +
      img("base", LAYER.base) +
      '<g class="fg-beam">' + img("beam", LAYER.beam) + "</g>" +
      pan("L", left) + pan("R", right) + "</svg>";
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
      { line: "Put the same number of coins on each pan and weigh. Up to six weighings.", pic: '<div class="fgi-scale">' + scaleSVG([0, 1, 2], [3, 4, MINE], mine) + "</div>", tilt: "L" },
      { line: "Then name the fake, and say heavier or lighter. One accusation. Fewer weighings pay more.", pic: '<div class="fgi-pay"><b>3</b><span>weighings<br>5 coins</span><b>4</b><span>weighings<br>3 coins</span><b>5</b><span>weighings<br>2 coins</span><b>6</b><span>weighings<br>1 coin</span></div>' },
      { line: "Every player has their own fake. Plan your weighings well and you never have to guess.", pic: '<div class="fgi-pair">' + coinSVG(11, mine, 60) + coinSVG(2, mine, 60) + coinSVG(8, mine, 60) + "</div>" },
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
    var busy = false, intro = null, fresh = null; // fresh: the coin just put on a pan, which drops in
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
      var head = '<div class="s-card now fg-head"><i>Up to 5 coins · one accusation</i><h2>' + esc(v.title || "The Forger") + "</h2>" +
        "<p>One of thirteen coins is a forgery, heavier or lighter. Weigh them on the balance, then name the fake.</p>" +
        '<button type="button" class="link fg-how" data-fg="how">How it works</button></div>';
      var stage = '<div class="s-card fg-stage"><div class="fg-scalewrap">' + scaleSVG(p.l, p.r, mine, fresh) + "</div>" +
        '<p class="fg-said' + (shown ? " on" : "") + '" id="fg-said">' + (shown ? SAID[shown] : done ? "" : p.l.length || p.r.length ? (p.l.length === p.r.length ? "Ready to weigh." : "Both pans need the same number of coins.") : "Tap coins to put them on the scale.") + "</p></div>";
      fresh = null; // it drops in once
      var payRow = '<div class="fg-payrow">' + [3, 4, 5, 6].map(function (k) {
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
          ? '<div class="s-card now fg-name" id="fg-name"><i>Name the fake</i><p>One accusation. Pick the coin, and whether it is heavier or lighter.</p>' +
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
        fresh = null;
        if (on[c]) { delete on[c]; sound("lift"); }
        else {
          var count = pans()[side === "L" ? "l" : "r"].length;
          if (count >= 7) { if (opts.toast) opts.toast("Seven coins is as many as a pan holds."); return; }
          on[c] = side; sound("clink"); fresh = c;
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
