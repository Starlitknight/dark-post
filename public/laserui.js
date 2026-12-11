// Dark Post · The Laser Vault, as the player sees it. The vault fills the screen: a steel floor in violet smoke, brass
// laser turrets round the edge. Tap a turret: its laser goes into the smoke and comes out somewhere, and both ends get
// the shot's colour and number. Tap a tile to set a mirror (again to turn it, again to lift it); each shot chip shows
// ✓ when your mirrors explain it. With four placed, crack the vault: the smoke clears, the real mirrors shine and every
// laser lights its whole path. "How it works" is a short animated film of the same board, with almost no words.
//
//   DP_LASERUI.mount(box, opts) -> { destroy, update(view) }
//   opts.view    { no, n, k, shots: [{ p, out }], done: null | { right, coins, mirrors, marks } }
//   opts.fire(p) -> Promise<view> · opts.crack(marks) -> Promise<view> · opts.ended(view)
//   opts.heard(key) / opts.markHeard(key) (the film plays once by itself) · opts.again() · opts.toast(text)
(function (root) {
  "use strict";
  var L = root.LASER;
  var ART = root.DP_LASER_ART || "/art/";
  var COLORS = ["#ff4646", "#ffb22e", "#2fe6c4", "#5aa2ff", "#e46bff", "#ff6fae", "#b4f04e", "#ffe04a", "#ff8a33", "#72f0ff"];
  var C = 56, M = 48;
  var colour = function (i) { return COLORS[i % COLORS.length]; };
  var NS = "http://www.w3.org/2000/svg", uid = 0;

  // ---------- sound ----------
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
        g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(vol, t + at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
        o.connect(g); g.connect(ctx.destination); o.start(t + at); o.stop(t + at + len + 0.02);
      };
      if (kind === "fire") { tone(1800, 200, 0, 0.24, 0.05, "sawtooth"); tone(3400, 900, 0, 0.12, 0.02, "square"); }
      if (kind === "out") { tone(1900, 1500, 0, 0.16, 0.05); tone(2850, 2500, 0.03, 0.14, 0.025); }
      if (kind === "place") { tone(2600, 2400, 0, 0.1, 0.05); tone(3900, 3700, 0.015, 0.08, 0.02); }
      if (kind === "turn") tone(2200, 2000, 0, 0.08, 0.04);
      if (kind === "lift") tone(700, 500, 0, 0.08, 0.04, "triangle");
      if (kind === "nope") tone(300, 240, 0, 0.12, 0.05, "triangle");
      if (kind === "crack") { tone(130, 60, 0, 0.7, 0.14, "triangle"); tone(420, 300, 0.25, 0.2, 0.05, "square"); }
      if (kind === "win") [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, f, 0.08 * i, 0.45, 0.06, "triangle"); });
      if (kind === "lose") { tone(110, 105, 0, 0.55, 0.08, "square"); tone(104, 98, 0.55, 0.6, 0.08, "square"); }
      if (kind === "shine") tone(2400 + Math.random() * 800, 2200, 0, 0.25, 0.03);
    } catch (e) { /* no sound is fine */ }
  }

  // ---------- geometry ----------
  function size(n) { return 2 * M + n * C; }
  function centre(r, c) { return [M + c * C + C / 2, M + r * C + C / 2]; }
  function inward(i, n) { var s = L.port(i, n).side; return s === "T" ? [0, 1] : s === "R" ? [-1, 0] : s === "B" ? [0, -1] : [1, 0]; }
  function turret(i, n) {
    var p = L.port(i, n), W = size(n), a = p.at;
    if (p.side === "T") return [M + a * C + C / 2, M / 2 + 1];
    if (p.side === "R") return [W - M / 2 - 1, M + a * C + C / 2];
    if (p.side === "B") return [M + (n - 1 - a) * C + C / 2, W - M / 2 - 1];
    return [M / 2 + 1, M + (n - 1 - a) * C + C / 2];
  }
  function edge(i, n) { var e = turret(i, n), d = inward(i, n); return [e[0] + d[0] * (M / 2 - 1), e[1] + d[1] * (M / 2 - 1)]; }
  function lens(i, n) { var e = turret(i, n), d = inward(i, n); return [e[0] + d[0] * 11, e[1] + d[1] * 11]; }
  function along(pt, d, k) { return [pt[0] + d[0] * k, pt[1] + d[1] * k]; }
  function pts(list) { return list.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" "); }

  // ---------- art ----------
  var DEFS =
    "<defs>" +
    '<linearGradient id="lv-gun" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#454b5b"/><stop offset=".5" stop-color="#232731"/><stop offset="1" stop-color="#101217"/></linearGradient>' +
    '<linearGradient id="lv-gund" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3f4c"/><stop offset="1" stop-color="#15171d"/></linearGradient>' +
    '<linearGradient id="lv-brass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".3" stop-color="#e2b75a"/><stop offset=".7" stop-color="#a9781f"/><stop offset="1" stop-color="#5c3f0b"/></linearGradient>' +
    '<linearGradient id="lv-chrome" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a6172"/><stop offset=".3" stop-color="#eef2f8"/><stop offset=".55" stop-color="#a9b2c2"/><stop offset="1" stop-color="#3b414e"/></linearGradient>' +
    '<linearGradient id="lv-tile" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b303c"/><stop offset=".55" stop-color="#1c1f27"/><stop offset="1" stop-color="#14161c"/></linearGradient>' +
    '<radialGradient id="lv-lens" cx=".38" cy=".34" r=".75"><stop offset="0" stop-color="#ffb3a6"/><stop offset=".35" stop-color="#ff2a2a"/><stop offset=".75" stop-color="#7a0508"/><stop offset="1" stop-color="#2a0203"/></radialGradient>' +
    '<radialGradient id="lv-amb" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#4a3576" stop-opacity=".5"/><stop offset="1" stop-color="#07070b" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="lv-vig" cx=".5" cy=".5" r=".72"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".65"/></radialGradient>' +
    '<linearGradient id="lv-glass" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#5636b8" stop-opacity=".85"/><stop offset=".46" stop-color="#c3adff"/><stop offset=".52" stop-color="#f4efff"/><stop offset="1" stop-color="#6a4bd0" stop-opacity=".85"/></linearGradient>' +
    '<linearGradient id="lv-silver" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#6b7488"/><stop offset=".44" stop-color="#dfe7f3"/><stop offset=".5" stop-color="#ffffff"/><stop offset=".56" stop-color="#cfd8e6"/><stop offset="1" stop-color="#5d6679"/></linearGradient>' +
    '<linearGradient id="lv-goldg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#a9781f"/><stop offset=".46" stop-color="#ffe29a"/><stop offset=".52" stop-color="#fffbe8"/><stop offset="1" stop-color="#b8892c"/></linearGradient>' +
    '<linearGradient id="lv-redg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#7a0f12"/><stop offset=".46" stop-color="#ff6b6b"/><stop offset=".52" stop-color="#ffd0d0"/><stop offset="1" stop-color="#8a1418"/></linearGradient>' +
    '<radialGradient id="lv-burst"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".25" stop-color="currentColor" stop-opacity=".75"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient>' +
    '<filter id="lv-glow" filterUnits="userSpaceOnUse" x="-60" y="-60" width="__W__" height="__W__"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
    '<filter id="lv-big" filterUnits="userSpaceOnUse" x="-60" y="-60" width="__W__" height="__W__"><feGaussianBlur stdDeviation="7"/></filter>' +
    '<filter id="lv-shadow" filterUnits="userSpaceOnUse" x="-60" y="-60" width="__W__" height="__W__"><feGaussianBlur stdDeviation="2.4"/></filter>' +
    "</defs>";
  // a laser: a wide coloured haze, a bright coloured body and a white-hot core
  function laser(points, col, cls) {
    var p = pts(points);
    return '<g class="lv-laser ' + (cls || "") + '"><polyline points="' + p + '" stroke="' + col + '" stroke-width="12" stroke-opacity=".35" filter="url(#lv-big)"/>' +
      '<polyline points="' + p + '" stroke="' + col + '" stroke-width="4.2" filter="url(#lv-glow)"/><polyline points="' + p + '" stroke="#fff" stroke-width="1.5" stroke-opacity=".9"/></g>';
  }
  function turretSVG(i, n) {
    var e = turret(i, n), s = L.port(i, n).side, rot = s === "T" ? 0 : s === "R" ? 90 : s === "B" ? 180 : -90;
    return '<g class="lv-tur" data-port="' + i + '" transform="translate(' + e[0] + " " + e[1] + ") rotate(" + rot + ')">' +
      '<rect class="lv-hit" x="-' + C / 2 + '" y="-23" width="' + C + '" height="46" fill="transparent"/>' +
      '<ellipse cx="0" cy="5" rx="19" ry="12" fill="#000" opacity=".55" filter="url(#lv-shadow)"/>' +
      '<rect x="-18" y="-15" width="36" height="21" rx="5" fill="url(#lv-gund)" stroke="url(#lv-brass)" stroke-width="1.6"/>' +
      '<path d="M-15 -12.5h30" stroke="#fff" stroke-opacity=".22" stroke-width="1.2" stroke-linecap="round"/>' +
      '<circle class="lv-led" cx="-12" cy="-9" r="1.9"/>' +
      '<rect x="-8.5" y="-3" width="17" height="11" rx="2" fill="url(#lv-chrome)"/>' +
      '<circle class="lv-flare" cx="0" cy="11" r="17" fill="#ff3030" opacity="0" filter="url(#lv-big)"/>' +
      '<circle cx="0" cy="11" r="7.4" fill="url(#lv-chrome)" stroke="#1a1c22" stroke-width=".8"/>' +
      '<circle class="lv-lensdot" cx="0" cy="11" r="5" fill="url(#lv-lens)"/>' +
      '<circle cx="-1.8" cy="9.2" r="1.6" fill="#fff" opacity=".85"/></g>';
  }
  // a mirror: a glass pane on a brass pivot. "mine" is violet guess-glass, "real" is silver.
  function mirrorSVG(r, c, t, kind, extra) {
    var p = centre(r, c), x = extra || "", g = kind === "real" ? "url(#lv-silver)" : / hit/.test(x) ? "url(#lv-goldg)" : / miss/.test(x) ? "url(#lv-redg)" : "url(#lv-glass)";
    return '<g class="lv-mir ' + kind + (extra || "") + '" data-cell="' + r + "," + c + '" transform="translate(' + p[0] + " " + p[1] + ") rotate(" + (t === "/" ? 0 : 90) + ')"><g class="lv-mirb">' +
      '<path d="M-16 21L22 -17" stroke="#000" stroke-opacity=".6" stroke-width="9" stroke-linecap="round" filter="url(#lv-shadow)"/>' +
      '<path d="M-19 19L19 -19" stroke="' + g + '" stroke-width="7.5" stroke-linecap="round"/>' +
      '<path d="M-16.5 13.5L13.5 -16.5" stroke="#fff" stroke-opacity=".85" stroke-width="1.4" stroke-linecap="round"/>' +
      '<circle r="5.2" fill="url(#lv-brass)" stroke="#4a3208" stroke-width=".8"/><circle cx="-1.2" cy="-1.4" r="1.6" fill="#fff8de" opacity=".8"/></g></g>';
  }
  function badge(i, n, k, col, back) {
    var e = turret(i, n), d = inward(i, n), p = along(e, d, -16);
    return '<g class="lv-badge" transform="translate(' + p[0].toFixed(1) + " " + p[1].toFixed(1) + ')"><circle r="11" fill="' + col + '" stroke="#0b0b0f" stroke-width="2"/>' +
      '<text y="5" text-anchor="middle">' + (k + 1) + "</text>" + (back ? '<text class="lv-back" x="13" y="-7" text-anchor="start">↩</text>' : "") + "</g>";
  }
  function burst(i, n, col) {
    var e = edge(i, n), d = inward(i, n), p = along(e, d, 26);
    return '<circle class="lv-burst" cx="' + p[0] + '" cy="' + p[1] + '" r="58" fill="url(#lv-burst)" style="color:' + col + '"/>';
  }
  function boardSVG(n, cls) {
    var W = size(n), pfx = "lv" + (++uid), tiles = "", ports = "";
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
      var x = M + c * C + 2.5, y = M + r * C + 2.5, w = C - 5;
      tiles += '<g class="lv-tile" data-cell="' + r + "," + c + '"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + w + '" rx="5" fill="url(#lv-tile)"/>' +
        '<path d="M' + (x + 1) + " " + (y + w - 4) + "V" + (y + 4) + "Q" + (x + 1) + " " + (y + 1) + " " + (x + 4) + " " + (y + 1) + "H" + (x + w - 4) + '" stroke="#fff" stroke-opacity=".09" fill="none"/>' +
        '<path d="M' + (x + w - 1) + " " + (y + 4) + "V" + (y + w - 4) + "Q" + (x + w - 1) + " " + (y + w - 1) + " " + (x + w - 4) + " " + (y + w - 1) + "H" + (x + 4) + '" stroke="#000" stroke-opacity=".5" fill="none"/></g>';
    }
    for (var i = 0; i < 4 * n; i++) ports += turretSVG(i, n);
    var bolts = [[17, 17], [W - 17, 17], [17, W - 17], [W - 17, W - 17]].map(function (p) {
      return '<circle cx="' + p[0] + '" cy="' + (p[1] + 1.5) + '" r="7" fill="#000" opacity=".5"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="6.5" fill="url(#lv-brass)" stroke="#3a2806"/><path d="M' + (p[0] - 3.5) + " " + (p[1] - 1) + "l7 2" + '" stroke="#4a3208" stroke-width="1.6"/>';
    }).join("");
    var F = n * C, sm = function (k) { return '<g class="lv-sm ' + k + '"><image href="' + ART + 'laser/smoke.webp" x="' + (M - 90) + '" y="' + (M - 90) + '" width="' + (F + 180) + '" height="' + (F + 180) + '" preserveAspectRatio="none"' + (k === "b" ? ' transform="rotate(90 ' + W / 2 + " " + W / 2 + ')"' : k === "c" ? ' transform="rotate(200 ' + W / 2 + " " + W / 2 + ')"' : "") + "/></g>"; };
    var html = '<svg class="lv-board ' + (cls || "") + '" data-pfx="' + pfx + '" viewBox="0 0 ' + W + " " + W + '" role="img" aria-label="The vault, seen from above">' + DEFS.replace(/__W__/g, String(W + 120)) +
      '<clipPath id="lv-clip"><rect x="' + M + '" y="' + M + '" width="' + F + '" height="' + F + '" rx="6"/></clipPath>' +
      '<rect x="1" y="1" width="' + (W - 2) + '" height="' + (W - 2) + '" rx="26" fill="url(#lv-gun)" stroke="#04050a" stroke-width="2"/>' +
      '<rect x="4" y="4" width="' + (W - 8) + '" height="' + (W - 8) + '" rx="23" fill="none" stroke="#fff" stroke-opacity=".1"/>' + bolts +
      '<rect x="' + (M - 7) + '" y="' + (M - 7) + '" width="' + (F + 14) + '" height="' + (F + 14) + '" rx="10" fill="#050609" stroke="url(#lv-brass)" stroke-width="3.5"/>' +
      '<rect x="' + (M - 3) + '" y="' + (M - 3) + '" width="' + (F + 6) + '" height="' + (F + 6) + '" rx="7" fill="none" stroke="#000" stroke-width="2"/>' +
      '<g class="lv-floor">' + tiles + '<rect x="' + M + '" y="' + M + '" width="' + F + '" height="' + F + '" fill="url(#lv-amb)" pointer-events="none"/></g>' +
      '<g class="lv-paths" clip-path="url(#lv-clip)"></g><g class="lv-real"></g>' +
      '<g class="lv-smoke" clip-path="url(#lv-clip)" pointer-events="none">' + sm("a") + sm("b") + sm("c") + "</g>" +
      '<rect x="' + M + '" y="' + M + '" width="' + F + '" height="' + F + '" fill="url(#lv-vig)" pointer-events="none"/>' +
      '<g class="lv-marks"></g><g class="lv-beams"></g><g class="lv-ports">' + ports + '</g><g class="lv-badges"></g><g class="lv-fx"></g><g class="lv-hand"></g></svg>';
    return fix(html, pfx);
  }
  function fix(html, pfx) { return pfx ? html.replace(/id="lv-/g, 'id="' + pfx + "-").replace(/url\(#lv-/g, "url(#" + pfx + "-") : html; }

  // ---------- a board: the drawing and everything that moves on it (the game and the film both use one) ----------
  function Board(host, n, onPort, onCell) {
    host.innerHTML = boardSVG(n, onPort ? "live" : "demo");
    var svg = host.querySelector("svg"), pfx = svg.getAttribute("data-pfx"), timers = [];
    var g = function (k) { return svg.querySelector(".lv-" + k); };
    var put = function (k, html) { g(k).innerHTML = fix(html, pfx); };
    var add = function (k, html) { var el = document.createElementNS(NS, "g"); el.innerHTML = fix(html, pfx); g(k).appendChild(el); measure(el); return el; };
    var later = function (f, ms) { timers.push(setTimeout(f, ms)); };
    // lines are drawn by their real length
    function measure(el) { Array.prototype.forEach.call(el.querySelectorAll("polyline"), function (pl) { try { pl.style.setProperty("--len", Math.ceil(pl.getTotalLength()) + 2); } catch (e) {} }); }
    if (onPort || onCell) svg.addEventListener("click", function (ev) {
      var t = ev.target.closest(".lv-tur"); if (t && onPort) return onPort(+t.getAttribute("data-port"));
      var c = ev.target.closest("[data-cell]"); if (c && onCell) return onCell(c.getAttribute("data-cell"));
    });
    var b = {
      svg: svg,
      // a shot: the laser goes into the smoke, and after the same moment always, comes out
      fire: function (p, out, col, then) {
        var tur = svg.querySelector('.lv-tur[data-port="' + p + '"]');
        tur.classList.add("firing"); sound("fire");
        var F = n * C, ray = add("fx", burst(p, n, col) + laser([lens(p, n), along(edge(p, n), inward(p, n), C * 2.2)], col, "shoot") +
          '<rect class="lv-haze" x="' + M + '" y="' + M + '" width="' + F + '" height="' + F + '" rx="6" fill="' + col + '"/>');
        later(function () {
          tur.classList.remove("firing"); later(function () { ray.remove(); }, 300);
          var o = svg.querySelector('.lv-tur[data-port="' + out + '"]'); o.classList.add("lit"); sound("out");
          var ex = add("fx", burst(out, n, col) + laser([along(edge(out, n), inward(out, n), C * 1.3), lens(out, n)], col, "emerge"));
          later(function () { ex.remove(); o.classList.remove("lit"); }, 760);
          if (then) then();
        }, 560);
      },
      shots: function (list) {
        put("beams", list.map(function (s, j) { var col = colour(j); return laser([lens(s.p, n), along(edge(s.p, n), inward(s.p, n), 24)], col, "stub") + (s.out !== s.p ? laser([lens(s.out, n), along(edge(s.out, n), inward(s.out, n), 24)], col, "stub") : ""); }).join(""));
        measure(g("beams"));
        put("badges", list.map(function (s, j) { return badge(s.p, n, j, colour(j), s.out === s.p) + (s.out !== s.p ? badge(s.out, n, j, colour(j)) : ""); }).join(""));
        Array.prototype.forEach.call(svg.querySelectorAll(".lv-tur"), function (t) { var i = +t.getAttribute("data-port"); t.classList.toggle("used", list.some(function (s) { return s.p === i || s.out === i; })); });
      },
      // both ends of an old shot flash, for "you already know this one"
      pulse: function (s, col) {
        [s.p, s.out].forEach(function (i) { var el = add("fx", burst(i, n, col)); later(function () { el.remove(); }, 800); });
        sound("nope");
      },
      marks: function (list, real) {
        put("marks", list.map(function (m) {
          var hit = real && real.some(function (x) { return x.r === m.r && x.c === m.c && x.t === m.t; });
          return mirrorSVG(m.r, m.c, m.t, "mine", real ? (hit ? " hit" : " miss") : "");
        }).join(""));
      },
      popMark: function (key) { var el = svg.querySelector('.lv-marks .lv-mir[data-cell="' + key + '"]'); if (el) el.classList.add("pop"); },
      smoke: function (on) { svg.classList.toggle("cleared", !on); },
      real: function (mirrors, gap, shine) { mirrors.forEach(function (m, j) { later(function () { add("real", mirrorSVG(m.r, m.c, m.t, "real", " in")); if (shine) sound("shine"); }, j * (gap || 0)); }); },
      // the whole path of a shot, lit from emitter to emitter
      path: function (mirrors, p, col, cls) {
        var f = L.fire(mirrors, p, n), list = [lens(p, n), edge(p, n)];
        f.path.forEach(function (rc) { list.push(centre(rc[0], rc[1])); });
        list.push(edge(f.out, n), lens(f.out, n));
        return add("paths", laser(list, col, "draw " + (cls || "")));
      },
      clear: function (k) { put(k, ""); },
      hand: function (target) {
        if (!target) return put("hand", "");
        var p = target.port != null ? along(edge(target.port, n), inward(target.port, n), -M / 2 + 1) : centre(target.r, target.c);
        put("hand", '<g class="lv-tap" transform="translate(' + p[0] + " " + p[1] + ')"><circle class="lv-ring" r="16"/><circle class="lv-ring two" r="16"/>' +
          '<g class="lv-finger"><g transform="translate(-4 22)"><path d="M0 0v-17a4 4 0 0 1 8 0v12l9 2c3 .8 4.5 3.4 3.8 6.4L18 16H3L-5 6c-1.6-2-.5-4.7 2-4.8z" fill="#fff" stroke="#1a1a20" stroke-width="2" stroke-linejoin="round"/></g></g></g>');
      },
      destroy: function () { timers.forEach(clearTimeout); timers = []; },
      later: later,
    };
    return b;
  }

  // ---------- the pay ladder: a coin stack for each step ----------
  function payHTML(shots, done, big, tiers) {
    var lo = 1;
    tiers = tiers || L.TIERS;
    return tiers.map(function (t) {
      var hi = t[0], label = hi === Infinity ? lo + "+" : "≤" + hi, gone = hi !== Infinity && shots > hi, now = !gone && L.pay(Math.max(shots, 0), tiers) === t[1];
      lo = hi + 1;
      var coins = ""; for (var c = 0; c < t[1]; c++) coins += '<img src="' + ART + 'props/coin.webp" alt="">';
      return '<div class="lv-stack' + (gone ? " gone" : "") + (now && !done ? " now" : "") + '"><div class="lv-coins">' + coins + "</div><b>+" + t[1] + "</b><small>" + label + (big ? " shots" : "") + "</small></div>";
    }).join("");
  }
  var MIRICON = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 17L17 3" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><circle cx="10" cy="10" r="2.4" fill="#e2b75a"/></svg>';
  // a little vault: a brass frame round an n by n floor
  function miniVault(n) {
    var g = "", step = 18 / n;
    for (var i = 1; i < n; i++) g += '<path d="M' + (3 + i * step).toFixed(2) + ' 3V21M3 ' + (3 + i * step).toFixed(2) + 'H21"/>';
    return '<svg class="lv-mini" viewBox="0 0 24 24" aria-hidden="true"><rect x="1.5" y="1.5" width="21" height="21" rx="3" fill="#15161c" stroke="#e2b75a" stroke-width="1.6"/><g stroke="#ffffff22" stroke-width=".6">' + g + "</g></svg>";
  }
  function top(tiers) { return tiers[0][1]; }
  // the last step of a ladder has no limit; JSON carries that as null
  function norm(v) {
    (v.levels || []).forEach(function (x, i) { x.tiers = (x.tiers || (L.LEVELS[i] || {}).tiers || L.TIERS).map(function (t) { return [t[0] == null ? Infinity : t[0], t[1]]; }); });
    return v;
  }

  // view: { no, at: the vault being played (3 once all are done), levels: [{ n, k, tiers, shots, done }], bonus: { coins, got } }
  function mount(box, opts) {
    var view = norm(opts.view), lv = Math.min(view.at, view.levels.length - 1), n, k, marks = {}, busy = false, dead = false, film = null, board = null;
    box.innerHTML =
      '<div class="lv">' +
      '<div class="lv-funbar" hidden><span>✦</span>You are out of the game · playing for fun, no coins</div>' +
      '<div class="lv-levels"></div>' +
      '<div class="lv-room"><div class="lv-boardwrap"></div></div>' +
      '<div class="lv-hud">' +
      '<div class="lv-meter"><b class="lv-shots">0</b><small>shots</small></div>' +
      '<div class="lv-pay"></div>' +
      '<div class="lv-meter lv-mirs"><span class="lv-mirrow"></span><small>mirrors</small></div></div>' +
      '<div class="lv-act"><button type="button" class="btn lv-crack" disabled></button><button type="button" class="lv-clear" aria-label="Lift all mirrors">↺</button></div>' +
      '<div class="lv-chips" aria-label="Your shots"></div>' +
      '<div class="lv-confirm" hidden></div><div class="lv-end" hidden></div>' +
      '<button type="button" class="lv-how"><span>▶</span> How it works</button></div>';
    // the film sits outside the screen (whose entry animation would trap a fixed overlay)
    var filmEl = document.createElement("div");
    filmEl.className = "lv-film"; filmEl.hidden = true;
    (document.getElementById("app") || document.body).appendChild(filmEl);
    var q = function (s) { return box.querySelector(s); };

    function cur() { return view.levels[lv]; }
    function shots() { return cur().shots || []; }
    function done() { return cur().done; }
    function allRight(upTo) { for (var i = 0; i < upTo; i++) if (!(view.levels[i].done && view.levels[i].done.right)) return false; return true; }
    function markList() { return Object.keys(marks).map(function (key) { var rc = key.split(","); return { r: +rc[0], c: +rc[1], t: marks[key] }; }); }
    function explains() { var mine = { g: {} }; markList().forEach(function (m) { mine.g[m.r + "," + m.c] = m.t; }); return shots().map(function (s) { return L.fire(mine, s.p, n).out === s.out; }); }
    function known(p) { var s = shots(); for (var i = 0; i < s.length; i++) if (s[i].p === p || s[i].out === p) return i; return -1; }
    function hint() {
      if (!board) return;
      if (done() || busy || film) return board.hand(null);
      if (!shots().length) return board.hand({ port: 3 * n + Math.floor(n / 2) });
      if (!markList().length && shots().length >= 2) { var c = Math.floor(n / 2); return board.hand({ r: c - 1, c: c }); }
      board.hand(null);
    }
    // the three vaults and the bonus, along the top: done, being played, still locked
    function drawLevels() {
      var bonusLost = view.levels.some(function (x) { return x.done && !x.done.right; });
      q(".lv-levels").innerHTML = view.levels.map(function (x, i) {
        var state = x.done ? (x.done.right ? "won" : "lost") : i === view.at ? "live" : i < view.at ? "live" : "locked";
        var tag = x.done ? (x.done.right ? (view.fun ? "✓ " + x.shots.length + " shots" : "+" + x.done.coins + " ✓") : "✗") : state === "locked" ? "🔒" : view.fun ? "for fun" : "up to +" + top(x.tiers);
        return '<button type="button" class="lv-lvl ' + state + (i === lv ? " on" : "") + '" data-lvl="' + i + '"' + (i > view.at ? " disabled" : "") + ">" + miniVault(x.n) + "<b>" + x.n + "×" + x.n + "</b><small>" + tag + "</small></button>";
      }).join('<i class="lv-arrow">›</i>') +
        '<div class="lv-bonus' + (view.fun ? " fun" : view.bonus.got ? " got" : bonusLost ? " lost" : "") + '"><img src="' + ART + 'props/coin.webp" alt=""><b>+' + view.bonus.coins + "</b><small>all 3</small></div>";
    }
    function drawHUD() {
      var s = shots().length, m = markList().length, ex = explains(), any = m > 0, d = done();
      q(".lv-shots").textContent = s;
      q(".lv-funbar").hidden = !view.fun;
      var pay = q(".lv-pay"); pay.style.setProperty("--tiers", cur().tiers.length); pay.classList.toggle("fun", !!view.fun); pay.innerHTML = payHTML(s, d, false, cur().tiers);
      var row = ""; for (var i = 0; i < k; i++) row += '<i class="' + (i < m ? "on" : "") + '">' + MIRICON + "</i>"; q(".lv-mirrow").innerHTML = row;
      q(".lv-chips").innerHTML = shots().map(function (x, j) { return '<button type="button" class="lv-chip' + (any ? (ex[j] ? " ok" : " no") : "") + '" data-shot="' + j + '" style="--c:' + colour(j) + '"><b>' + (j + 1) + "</b>" + (any ? "<i>" + (ex[j] ? "✓" : "✗") + "</i>" : "") + "</button>"; }).join("");
      var cr = q(".lv-crack"), ready = m === k && !d;
      cr.disabled = !ready; cr.innerHTML = ready ? "Crack the vault" : '<span class="lv-need">' + MIRICON + "<b>" + (k - m) + "</b></span> to place";
      q(".lv-act").hidden = !!d;
      drawLevels();
      hint();
    }
    function drawAll() { board.shots(shots()); board.marks(markList(), done() ? done().mirrors : null); drawHUD(); }
    // show one vault: a fresh board for it, or its reveal if it is over
    function openLevel(i) {
      lv = i; n = cur().n; k = cur().k; marks = {}; busy = false;
      if (board) board.destroy();
      board = Board(q(".lv-boardwrap"), n, function (p) { shoot(p); }, function (key) { place(key); });
      q(".lv-end").hidden = true; q(".lv-confirm").hidden = true;
      drawAll();
      if (done()) { (done().marks || []).forEach(function (m) { marks[m.r + "," + m.c] = m.t; }); reveal(true); }
    }
    function shoot(p) {
      if (busy || done()) return;
      var j = known(p);
      if (j >= 0) { board.pulse(shots()[j], colour(j)); flashChip(j); return; }
      busy = true; board.hand(null);
      var col = colour(shots().length), at = lv;
      Promise.resolve(opts.fire(p, at)).then(function (next) {
        view = norm(next);
        if (lv !== at) { busy = false; return; }
        var s = shots()[shots().length - 1];
        board.fire(p, s.out, col, function () { if (dead) return; busy = false; drawAll(); flashChip(shots().length - 1); });
      }).catch(function (err) { busy = false; if (opts.toast) opts.toast(err.message || "That did not go through."); });
    }
    function flashChip(j) { var c = q('.lv-chip[data-shot="' + j + '"]'); if (c) { c.classList.remove("flash"); void c.offsetWidth; c.classList.add("flash"); } }
    function place(key) {
      if (busy || done()) return;
      var was = marks[key];
      if (!was) { if (markList().length >= k) { var mr = q(".lv-mirrow"); mr.classList.remove("full"); void mr.offsetWidth; mr.classList.add("full"); sound("nope"); return; } marks[key] = "/"; sound("place"); }
      else if (was === "/") { marks[key] = "\\"; sound("turn"); }
      else { delete marks[key]; sound("lift"); }
      board.marks(markList()); board.popMark(key); drawHUD();
    }
    function confirmCrack() {
      var s = shots().length, ex = explains(), good = ex.filter(Boolean).length, c = q(".lv-confirm"), last = lv === view.levels.length - 1, bonus = last && allRight(lv);
      c.innerHTML = '<div class="lv-sheet"><div class="lv-sheetpic"><span class="lv-big">' + good + "<small>/" + s + "</small></span><em>shots explained</em></div>" +
        (view.fun ? '<div class="lv-sheetpic"><span class="lv-big">✦</span><em>for fun · no coins</em></div></div>'
          : '<div class="lv-sheetpic"><span class="lv-big gold">+' + L.pay(s, cur().tiers) + "</span><em>if you’re right</em>" + (bonus ? '<span class="lv-plusbonus">+' + view.bonus.coins + " bonus</span>" : "") + "</div></div>") +
        '<p class="lv-once">One try</p><div class="lv-act2"><button type="button" class="btn lv-yes">Crack it</button><button type="button" class="btn ghost lv-no">Not yet</button></div>';
      c.hidden = false; q(".lv-act").hidden = true; c.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    function crack() {
      if (busy) return;
      busy = true; q(".lv-confirm").hidden = true; sound("crack");
      Promise.resolve(opts.crack(markList(), lv)).then(function (next) { view = norm(next); reveal(false); }).catch(function (err) { busy = false; q(".lv-act").hidden = false; if (opts.toast) opts.toast(err.message || "That did not go through."); });
    }
    // after the last vault: all three at a glance, the bonus, the day's coins
    function summaryHTML() {
      if (view.fun) {
        var got = 0;
        return '<div class="lv-sumrow">' + view.levels.map(function (x) { var ok = x.done && x.done.right; got += ok ? 1 : 0; return '<span class="lv-sum ' + (ok ? "won" : "lost") + '">' + miniVault(x.n) + "<b>" + (ok ? "✓" : "✗") + "</b></span>"; }).join("") + "</div>" +
          '<p class="lv-total">Cracked <b>' + got + "</b> of 3 · for fun</p>";
      }
      var total = 0;
      var row = view.levels.map(function (x) { var ok = x.done && x.done.right; total += ok ? x.done.coins : 0; return '<span class="lv-sum ' + (ok ? "won" : "lost") + '">' + miniVault(x.n) + "<b>" + (ok ? "+" + x.done.coins : "✗") + "</b></span>"; }).join("");
      if (view.bonus.got) total += view.bonus.coins;
      return '<div class="lv-sumrow">' + row + '<span class="lv-sum bonus ' + (view.bonus.got ? "won" : "lost") + '"><img src="' + ART + 'props/coin.webp" alt=""><b>+' + view.bonus.coins + "</b></span></div>" +
        '<p class="lv-total">Today <b>+' + total + "</b></p>";
    }
    function reveal(instant) {
      var d = done(), real = { g: {} }, i = lv; d.mirrors.forEach(function (m) { real.g[m.r + "," + m.c] = m.t; });
      board.hand(null); board.smoke(false);
      board.later(function () { board.real(d.mirrors, instant ? 0 : 260, !instant); }, instant ? 0 : 650);
      shots().forEach(function (s, j) { board.later(function () { board.path(real, s.p, colour(j)); }, instant ? 0 : 1800 + j * 240); });
      board.marks(markList(), d.mirrors); drawHUD();
      board.later(function () {
        if (dead || lv !== i) return;
        var e = q(".lv-end"), s = shots().length, last = view.at >= view.levels.length, nextAt = view.at;
        e.className = "lv-end " + (d.right ? "win" : "lose") + (last ? " final" : "");
        e.innerHTML = d.right && view.fun
          ? '<div class="lv-rays"></div><div class="lv-seal">✓</div><h2>Cracked</h2><p>Vault ' + (i + 1) + " · " + s + (s === 1 ? " shot" : " shots") + " · for fun</p>"
          : d.right
          ? '<div class="lv-rays"></div><img class="lv-coin" src="' + ART + 'props/coin.webp" alt=""><h2>+' + d.coins + "</h2><p>Vault " + (i + 1) + " cracked · " + s + (s === 1 ? " shot" : " shots") + "</p>"
          : '<div class="lv-lock">✕</div><h2>The vault holds</h2><p class="lv-key"><span class="k gold">' + MIRICON + '</span>yours ✓<span class="k red">' + MIRICON + '</span>yours ✗<span class="k silver">' + MIRICON + "</span>real</p>";
        if (last) e.innerHTML += summaryHTML();
        else { var nx = view.levels[nextAt]; e.innerHTML += '<button type="button" class="btn lv-next" data-lvl="' + nextAt + '">' + miniVault(nx.n) + "Vault " + (nextAt + 1) + " · " + nx.n + "×" + nx.n + " →</button>"; }
        if (last && opts.again) e.innerHTML += '<button type="button" class="btn ghost lv-again">Play again</button>';
        e.hidden = false;
        if (!instant) { sound(d.right ? "win" : "lose"); if (last && view.bonus.got) board.later(function () { sound("win"); }, 700); e.scrollIntoView({ block: "center", behavior: "smooth" }); }
        busy = false;
        if (opts.ended && !instant) opts.ended(view);
      }, instant ? 0 : 2300 + shots().length * 240);
    }

    // ---------- the film: how it works, shown on a real board ----------
    // a 4x4 vault with four mirrors. Shot 14 turns once at the top-left mirror; shot 10 turns at all four.
    var DEMO = [{ r: 1, c: 1, t: "/" }, { r: 1, c: 3, t: "\\" }, { r: 3, c: 3, t: "/" }, { r: 3, c: 0, t: "\\" }];
    var dm = { g: {} }; DEMO.forEach(function (m) { dm.g[m.r + "," + m.c] = m.t; });
    var A = 14, B = 10, outA = L.fire(dm, A, 4).out, outB = L.fire(dm, B, 4).out;
    var SCENES = [
      { dur: 4300, say: "Mr. Crane’s vault", sub: "Mirrors, hidden in smoke", play: function (b, at) {
        b.smoke(false); b.real(DEMO, 260, true);
        at(function () { b.smoke(true); b.svg.classList.add("hazy"); }, 1700);
      } },
      { dur: 4000, say: "Fire a laser", sub: "from any brass turret", play: function (b, at) {
        b.smoke(false); b.real(DEMO, 0);
        at(function () { b.hand({ port: A }); }, 200);
        at(function () { b.hand(null); b.path(dm, A, colour(0), "slow"); sound("fire"); }, 1300);
      } },
      { dur: 4800, say: "A mirror turns it", sub: "90°, every time", play: function (b, at) {
        b.smoke(false); b.real(DEMO, 0);
        at(function () { b.path(dm, B, colour(1), "slower"); sound("fire"); }, 400);
      } },
      { dur: 4000, say: "In the smoke", sub: "you only see where it comes out", play: function (b, at) {
        b.smoke(true);
        at(function () { b.hand({ port: A }); }, 200);
        at(function () { b.hand(null); b.fire(A, outA, colour(0), function () { b.shots([{ p: A, out: outA }]); }); }, 1100);
      } },
      { dur: 5000, say: "Place your mirrors", sub: "✓ when they explain a shot", play: function (b, at, chips) {
        b.smoke(true); b.shots([{ p: A, out: outA }]); chips(0, null);
        at(function () { b.hand({ r: 1, c: 1 }); }, 300);
        at(function () { b.hand(null); b.marks([{ r: 1, c: 1, t: "\\" }]); b.popMark("1,1"); sound("place"); chips(0, false); }, 1200);
        at(function () { b.hand({ r: 1, c: 1 }); }, 2100);
        at(function () { b.hand(null); b.marks([{ r: 1, c: 1, t: "/" }]); b.popMark("1,1"); sound("turn"); chips(0, true); }, 3000);
      } },
      { dur: 5400, say: "Crack the vault", sub: "One try. Smoke clears.", play: function (b, at, chips) {
        b.smoke(true); b.shots([{ p: A, out: outA }, { p: B, out: outB }]); b.marks(DEMO); chips(0, true); chips(1, true, true);
        at(function () { b.smoke(false); b.real(DEMO, 220, true); sound("crack"); }, 900);
        at(function () { b.path(dm, A, colour(0)); }, 2000); at(function () { b.path(dm, B, colour(1)); }, 2300);
        at(function () { b.marks(DEMO, DEMO); sound("win"); }, 3000);
      } },
      { dur: 5200, say: "Three vaults a day", sub: "One try each. Crack all three: +" + L.BONUS, vaults: true },
      { say: "Fewer shots, more coins", sub: "New vaults every day", pay: true },
    ];
    // three vaults growing, each with its best pay, then the bonus for all three
    function vaultsScene() {
      return '<div class="lv-vaults">' + view.levels.map(function (x, i) {
        return '<div class="lv-vault" style="--d:' + i * 0.35 + 's;--w:' + x.n * 12 + 'px">' + miniVault(x.n) + "<b>" + x.n + "×" + x.n + '</b><span><img src="' + ART + 'props/coin.webp" alt="">+' + top(x.tiers) + "</span></div>";
      }).join('<i class="lv-arrow">›</i>') + '</div><div class="lv-bonusbig"><img src="' + ART + 'props/coin.webp" alt=""><b>+' + view.bonus.coins + "</b><small>crack all three</small></div>";
    }
    // the coin ladder of the vault about to be played, and nothing for a wrong answer
    function payScene() {
      var x = cur();
      return '<div class="lv-paywhich">' + miniVault(x.n) + "Vault " + (lv + 1) + " · " + x.n + "×" + x.n + '</div><div class="lv-pay big" style="--tiers:' + x.tiers.length + '">' + payHTML(0, true, true, x.tiers) + '</div><div class="lv-paywrong"><span class="lv-nocoin"><img src="' + ART + 'props/coin.webp" alt=""></span><b>0</b><small>wrong</small></div>';
    }
    function playFilm() {
      var f = filmEl, at = 0, fb = null, timers = [];
      var clearT = function () { timers.forEach(clearTimeout); timers = []; if (fb) fb.destroy(); };
      var draw = function () {
        clearT();
        var s = SCENES[at];
        f.innerHTML = '<div class="lv-filmtop"><div class="lv-prog" style="--dur:' + (s.dur || 0) + 'ms">' + SCENES.map(function (_, i) { return "<i" + (i < at || (i === at && s.pay) ? ' class="done"' : i === at ? ' class="on"' : "") + "></i>"; }).join("") + '</div><button type="button" class="lv-x" aria-label="Close">✕</button></div>' +
          '<div class="lv-filmpic">' + (s.pay ? payScene() : s.vaults ? vaultsScene() : '<div class="lv-filmboard"></div><div class="lv-filmchips"></div>') + "</div>" +
          '<div class="lv-filmsay"><h2>' + s.say + "</h2>" + (s.sub ? "<p>" + s.sub + "</p>" : "") + "</div>" +
          '<button type="button" class="btn lv-filmnext">' + (at === SCENES.length - 1 ? "Open vault " + (lv + 1) : "Next") + "</button>";
        if (s.vaults) timers.push(setTimeout(function () { if (!dead && film) { at++; draw(); } }, s.dur));
        if (s.play) {
          fb = Board(f.querySelector(".lv-filmboard"), 4);
          var chips = function (j, ok, more) { var el = f.querySelector(".lv-filmchips"), html = '<span class="lv-chip' + (ok == null ? "" : ok ? " ok" : " no") + '" style="--c:' + colour(j) + '"><b>' + (j + 1) + "</b>" + (ok == null ? "" : "<i>" + (ok ? "✓" : "✗") + "</i>") + "</span>"; el.innerHTML = more ? el.innerHTML + html : html; };
          s.play(fb, function (fn, ms) { timers.push(setTimeout(function () { if (!dead) fn(); }, ms)); }, chips);
          timers.push(setTimeout(function () { if (!dead && film) { at++; draw(); } }, s.dur));
        }
      };
      var close = function () { clearT(); f.hidden = true; f.innerHTML = ""; box.querySelector(".lv").classList.remove("filming"); film = null; hint(); };
      f.onclick = function (ev) {
        if (ev.target.closest(".lv-x")) return close();
        if (ev.target.closest(".lv-filmnext")) { if (at === SCENES.length - 1) return close(); at++; draw(); return; }
        if (ev.target.closest(".lv-filmboard")) draw(); // tap the picture to watch that bit again
      };
      f.hidden = false; box.querySelector(".lv").classList.add("filming"); film = { close: close };
      if (board) board.hand(null);
      draw();
    }

    box.addEventListener("click", function (ev) {
      var t = ev.target;
      if (t.closest(".lv-how")) return playFilm();
      if (t.closest(".lv-clear")) { if (!busy && !done() && markList().length) { marks = {}; sound("lift"); board.marks([]); drawHUD(); } return; }
      var ch = t.closest(".lv-chip[data-shot]"); if (ch) { var j = +ch.getAttribute("data-shot"); board.pulse(shots()[j], colour(j)); return; }
      var to = t.closest("[data-lvl]"); if (to && !busy) { var i = +to.getAttribute("data-lvl"); if (i <= view.at && i < view.levels.length && i !== lv) { openLevel(i); q(".lv").scrollIntoView({ block: "start", behavior: "smooth" }); } return; }
      if (t.closest(".lv-crack")) return confirmCrack();
      if (t.closest(".lv-no")) { q(".lv-confirm").hidden = true; q(".lv-act").hidden = false; return; }
      if (t.closest(".lv-yes")) return crack();
      if (t.closest(".lv-again") && opts.again) return opts.again();
    });
    openLevel(lv);
    if (!done() && opts.heard && !opts.heard("laser-film3")) { if (opts.markHeard) opts.markHeard("laser-film3"); playFilm(); }
    root.DP_LASER_STATE = function () { return { lv: lv, at: view.at, n: n, shots: shots().length, marks: markList(), done: done(), explains: explains(), bonus: view.bonus }; };
    return {
      update: function (v) { if (busy) return; view = norm(v); drawAll(); },
      destroy: function () { dead = true; if (board) board.destroy(); if (film) film.close(); if (filmEl.parentNode) filmEl.parentNode.removeChild(filmEl); box.innerHTML = ""; },
    };
  }
  root.DP_LASERUI = { mount: mount, Board: Board };
})(window);
