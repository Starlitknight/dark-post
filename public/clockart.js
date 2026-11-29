// Dark Post: the clock tower. Lily's story, told in eight shadow-theatre pictures.
// People are paper-cut shadows against the light; the only colour is what Lily left behind: her red ribbon,
// and the six painted figures. Every picture moves a little (the CSS for that is in play.css, under ".ls").
(function (root) {
  var INK = "#0c0806";
  function rnd(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
  function n(v) { return Math.round(v * 10) / 10; }

  // ---------- small parts ----------
  function gearD(r, teeth, depth, holes, holeR, holeAt) {
    var d = "", k = teeth * 4, i, a, rr;
    for (i = 0; i < k; i++) { a = 2 * Math.PI * (i + 0.5) / k; rr = r + ((i % 4 === 1 || i % 4 === 2) ? depth : 0); d += (i ? "L" : "M") + n(rr * Math.cos(a)) + " " + n(rr * Math.sin(a)); }
    d += "Z";
    for (i = 0; i < (holes || 0); i++) {
      a = 2 * Math.PI * i / holes;
      var hx = holeAt * Math.cos(a), hy = holeAt * Math.sin(a);
      d += "M" + n(hx + holeR) + " " + n(hy) + "a" + n(holeR) + " " + n(holeR) + " 0 1 0 " + n(-2 * holeR) + " 0a" + n(holeR) + " " + n(holeR) + " 0 1 0 " + n(2 * holeR) + " 0Z";
    }
    return d;
  }
  function gear(cx, cy, r, teeth, o) {
    o = o || {};
    var d = gearD(r, teeth, o.depth || Math.max(2.5, r * 0.11), o.holes == null ? 5 : o.holes, r * 0.2, r * 0.56);
    return '<g transform="translate(' + cx + " " + cy + ')"><g class="' + (o.cls || "ls-cw") + '" style="animation-duration:' + (o.dur || 20) + 's"><path fill-rule="evenodd" d="' + d + '" fill="' + (o.fill || INK) + '"' + (o.stroke ? ' stroke="' + o.stroke + '" stroke-width="1.2"' : "") + '/><circle r="' + n(r * 0.13) + '" fill="' + (o.hub || "#3a2414") + '"/></g></g>';
  }
  function glow(cx, cy, r, id, cls, op) {
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="url(#' + id + ')"' + (cls ? ' class="' + cls + '"' : "") + (op != null ? ' opacity="' + op + '"' : "") + "/>";
  }
  // a candle: origin at the foot of the candle
  function candle(x, y, h, out) {
    return '<g transform="translate(' + x + " " + y + ')">' +
      '<rect x="-4.5" y="' + -h + '" width="9" height="' + h + '" rx="2" fill="#e9dfc4"/><rect x="-4.5" y="' + -h + '" width="3" height="' + h + '" fill="#fff" fill-opacity=".35"/>' +
      '<path d="M0 ' + -h + "v-4" + '" stroke="#2a1a10" stroke-width="1.2"/>' +
      '<g transform="translate(0 ' + (-h - 3) + ')"><g class="' + (out ? "ls-flameout" : "ls-flick") + '"><path d="M0 0Q8 -9 0 -22Q-8 -9 0 0Z" fill="#ffc94a"/><path d="M0 -2Q4 -8 0 -15Q-4 -8 0 -2Z" fill="#fff6cf"/></g></g></g>';
  }
  // silhouettes: a warm (or cool) copy nudged toward the light makes a rim; the ink copy sits on top
  function sil(draw, dx, dy, rim, rimCls) {
    var wrap = function (c) { return '<g fill="' + c + '" stroke="' + c + '" stroke-width="0" stroke-linecap="round" stroke-linejoin="round">' + draw + "</g>"; };
    return '<g transform="translate(' + dx + " " + dy + ')"' + (rimCls ? ' class="' + rimCls + '"' : "") + ">" + wrap(rim) + "</g>" + wrap(INK);
  }
  function at(x, y, s, flip, rot, inner) {
    return '<g transform="translate(' + x + " " + y + ")" + (rot ? " rotate(" + rot + ")" : "") + " scale(" + (flip ? -s : s) + " " + s + ')">' + inner + "</g>";
  }
  // heads, drawn facing right, standing on the base of the neck
  var ED_HEAD = '<ellipse cx="2" cy="-18" rx="13.5" ry="15"/><path d="M14 -21q8 4 1 9z"/><path d="M-5 -9Q0 7 10 7Q19 3 16 -11Q8 -4 -5 -9Z"/><path d="M-13 -24Q-12 -37 3 -37Q15 -36 17 -27L28 -24Q22 -20 15 -22Q0 -26 -13 -24Z"/><rect x="-5" y="-6" width="10" height="11"/>';
  var ED_GLINT = '<circle cx="10.5" cy="-19" r="3.6" fill="none" stroke="#ffe2a0" stroke-width="1.1"/>';
  var LILY_HEAD = '<circle cx="1" cy="-13" r="11.5"/><path d="M11.5 -14.5q5 2.5 .5 6z"/><path d="M-11 -9Q-13 -27 1 -26Q11 -25 12 -17Q4 -22 -3 -19Q-8 -15 -8 -6Z"/><rect x="-3" y="-3" width="6" height="7"/>';
  var LILY_BRAID = '<path d="M-9 -9Q-17 2 -14 17" fill="none" stroke-width="6.5"/>';
  function bow(x, y, s, c) {
    c = c || "#cf3a2e";
    return '<g transform="translate(' + x + " " + y + ") scale(" + (s || 1) + ')"><path d="M0 0l-9 -6v12zM0 0l9 -6v12z" fill="' + c + '"/><path d="M0 1l-4 11M0 1l3 11" stroke="' + c + '" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle r="2.6" fill="#f06a58"/></g>';
  }
  var RAVEN = '<path d="M-16 -4Q-18 -20 -4 -24Q8 -26 12 -16Q13 -8 6 -3Z"/><circle cx="9" cy="-27" r="7.5"/><path d="M15 -30l12 3.5 -12 3z"/><path d="M-13 -9l-17 11 5 2 14 -7z"/><path d="M-2 -3v5M4 -3v5" stroke-width="1.6" fill="none"/>';
  function raven(x, y, s, flip, c) {
    return '<g fill="' + (c || INK) + '" stroke="' + (c || INK) + '" stroke-width="0">' + at(x, y, s, flip, 0, RAVEN) + "</g>" + at(x, y, s, flip, 0, '<circle cx="11" cy="-28" r="1.3" fill="#ffd98a"/>');
  }
  function tree(x, y, len, ang, w, R, depth) {
    var x2 = x + len * Math.sin(ang), y2 = y - len * Math.cos(ang);
    var s = '<path d="M' + n(x) + " " + n(y) + "L" + n(x2) + " " + n(y2) + '" stroke-width="' + n(w) + '"/>';
    if (depth > 0) {
      s += tree(x2, y2, len * (0.62 + R() * 0.16), ang - 0.3 - R() * 0.4, w * 0.62, R, depth - 1) + tree(x2, y2, len * (0.6 + R() * 0.18), ang + 0.28 + R() * 0.42, w * 0.62, R, depth - 1);
      if (R() < 0.45) s += tree(x2, y2, len * 0.5, ang + (R() - 0.5) * 0.5, w * 0.5, R, depth - 1);
    }
    return s;
  }
  function motes(x0, y0, w, h, count, seed, color) {
    var R = rnd(seed), o = "";
    for (var i = 0; i < count; i++) o += '<circle cx="' + n(x0 + R() * w) + '" cy="' + n(y0 + R() * h) + '" r="' + n(0.8 + R() * 1.3) + '" fill="' + (color || "#ffeec4") + '" class="ls-mote" style="animation-duration:' + n(7 + R() * 6) + "s;animation-delay:" + n(-R() * 12) + 's"/>';
    return o;
  }
  // the great dial, seen from inside the tower: the numerals are back to front, and the hands turn the other way
  function dialInside(cx, cy, r, fill, hAng, mAng, under, id) {
    id = id || "ls-dialclip";
    var NUM = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"], s = "", i, a;
    s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r + 15) + '" fill="#120c07"/><circle cx="' + cx + '" cy="' + cy + '" r="' + (r + 10) + '" fill="#7a5626"/><circle cx="' + cx + '" cy="' + cy + '" r="' + (r + 4) + '" fill="#120c07"/>';
    s += '<clipPath id="' + id + '"><circle cx="' + cx + '" cy="' + cy + '" r="' + r + '"/></clipPath><g clip-path="url(#' + id + ')"><rect x="' + (cx - r) + '" y="' + (cy - r) + '" width="' + 2 * r + '" height="' + 2 * r + '" fill="' + fill + '"/>' + (under || "");
    var iron = "#231709";
    for (i = 0; i < 60; i++) { a = i * 6 * Math.PI / 180; var r0 = r - (i % 5 ? 6 : 13); s += '<path d="M' + n(cx + r * Math.sin(a)) + " " + n(cy - r * Math.cos(a)) + "L" + n(cx + r0 * Math.sin(a)) + " " + n(cy - r0 * Math.cos(a)) + '" stroke="' + iron + '" stroke-width="' + (i % 5 ? 1.3 : 3) + '"/>'; }
    for (i = 0; i < 12; i++) { a = (i * 30 + 15) * Math.PI / 180; s += '<path d="M' + cx + " " + cy + "L" + n(cx + r * 0.64 * Math.sin(a)) + " " + n(cy - r * 0.64 * Math.cos(a)) + '" stroke="' + iron + '" stroke-width="2.2" stroke-opacity=".75"/>'; }
    s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + n(r * 0.64) + '" fill="none" stroke="' + iron + '" stroke-width="3"/><circle cx="' + cx + '" cy="' + cy + '" r="' + n(r * 0.34) + '" fill="none" stroke="' + iron + '" stroke-width="2.2" stroke-opacity=".75"/><circle cx="' + cx + '" cy="' + cy + '" r="' + n(r * 0.915) + '" fill="none" stroke="' + iron + '" stroke-width="1.4" stroke-opacity=".7"/>';
    var fs = n(r * 0.17);
    for (i = 0; i < 12; i++) {
      a = i * 30 * Math.PI / 180;
      s += '<g transform="translate(' + n(cx - r * 0.78 * Math.sin(a)) + " " + n(cy - r * 0.78 * Math.cos(a)) + ') scale(-1 1)"><text y="' + n(fs * 0.36) + '" text-anchor="middle" font-family="Bodoni Moda, Georgia, serif" font-weight="700" font-size="' + fs + '" fill="' + iron + '">' + NUM[i] + "</text></g>";
    }
    s += "</g>";
    // the hands
    s += '<g transform="rotate(' + -mAng + " " + cx + " " + cy + ')"><path d="M' + (cx - 4) + " " + (cy + r * 0.14) + "L" + (cx - 2.2) + " " + n(cy - r * 0.9) + "L" + cx + " " + n(cy - r * 0.97) + "L" + (cx + 2.2) + " " + n(cy - r * 0.9) + "L" + (cx + 4) + " " + (cy + r * 0.14) + 'Z" fill="' + INK + '"/><circle cx="' + cx + '" cy="' + n(cy - r * 0.62) + '" r="6.5" fill="none" stroke="' + INK + '" stroke-width="3"/></g>';
    s += '<g transform="rotate(' + -hAng + " " + cx + " " + cy + ')"><path d="M' + (cx - 5.5) + " " + (cy + r * 0.12) + "L" + (cx - 4) + " " + n(cy - r * 0.44) + "Q" + (cx - 12) + " " + n(cy - r * 0.52) + " " + cx + " " + n(cy - r * 0.66) + "Q" + (cx + 12) + " " + n(cy - r * 0.52) + " " + (cx + 4) + " " + n(cy - r * 0.44) + "L" + (cx + 5.5) + " " + (cy + r * 0.12) + 'Z" fill="' + INK + '"/></g>';
    s += '<circle cx="' + cx + '" cy="' + cy + '" r="9" fill="' + INK + '"/><circle cx="' + cx + '" cy="' + cy + '" r="3" fill="#7a5626"/>';
    return s;
  }
  function wallClock(cx, cy, r, pend, dur, hAng, mAng) {
    var o = '<g transform="translate(' + cx + " " + cy + ')">';
    if (pend) o += '<g class="ls-swing" style="animation-duration:' + dur + 's"><path d="M0 0V' + (r + pend) + '" stroke="' + INK + '" stroke-width="2.2"/><circle cy="' + (r + pend) + '" r="' + n(r * 0.3) + '" fill="' + INK + '"/></g>';
    o += '<circle r="' + r + '" fill="' + INK + '"/><circle r="' + n(r * 0.8) + '" fill="#ffecbd" fill-opacity=".6"/>';
    for (var i = 0; i < 12; i++) o += '<path d="M0 ' + n(-r * 0.76) + "V" + n(-r * 0.62) + '" stroke="' + INK + '" stroke-width="1.1" transform="rotate(' + i * 30 + ')"/>';
    o += '<path d="M0 0V' + n(-r * 0.6) + '" stroke="' + INK + '" stroke-width="1.8" stroke-linecap="round" transform="rotate(' + (mAng == null ? 40 : mAng) + ')"/><path d="M0 0V' + n(-r * 0.4) + '" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round" transform="rotate(' + (hAng == null ? 290 : hAng) + ')"/><circle r="2.2" fill="' + INK + '"/></g>';
    return o;
  }

  var DEFS = "<defs>" +
    '<radialGradient id="ls-vig" cx=".5" cy=".46" r=".75"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".82"/></radialGradient>' +
    '<radialGradient id="ls-gw"><stop offset="0" stop-color="#fff0c0" stop-opacity=".95"/><stop offset=".25" stop-color="#ffd27a" stop-opacity=".55"/><stop offset="1" stop-color="#ffb04a" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="ls-gc"><stop offset="0" stop-color="#f4f8ff" stop-opacity=".9"/><stop offset=".3" stop-color="#b9cdf5" stop-opacity=".35"/><stop offset="1" stop-color="#b9cdf5" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="ls-table" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6e4624"/><stop offset=".3" stop-color="#3c2412"/><stop offset="1" stop-color="#150c06"/></linearGradient>' +
    '<linearGradient id="ls-ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe6a8" stop-opacity=".34"/><stop offset="1" stop-color="#ffe6a8" stop-opacity="0"/></linearGradient>' +
    "</defs>";
  var VIG = '<rect width="600" height="440" fill="url(#ls-vig)"/>';

  // ---------- 1. the workshop ----------
  function sceneBench() {
    var x, o = '<defs><radialGradient id="ls-w1" cx="300" cy="140" r="390" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffedb8"/><stop offset=".15" stop-color="#f6c36a"/><stop offset=".4" stop-color="#b56e25"/><stop offset=".7" stop-color="#4a2511"/><stop offset="1" stop-color="#170c06"/></radialGradient></defs>';
    o += '<rect width="600" height="440" fill="url(#ls-w1)"/>';
    for (x = 36; x < 600; x += 58) o += '<path d="M' + x + ' 0V300" stroke="#000" stroke-opacity=".1" stroke-width="2"/>';
    // the wall of clocks
    o += wallClock(152, 108, 25, 46, 1.9, 300, 60) + wallClock(218, 58, 14, 0, 0, 100, 200) + wallClock(388, 66, 18, 34, 1.5, 20, 250) + wallClock(456, 132, 29, 54, 2.3, 250, 20) + wallClock(506, 52, 12, 0, 0, 330, 130);
    // the long-case clock in the corner
    o += '<path d="M48 300V120Q48 102 60 98Q80 80 100 98Q112 102 112 120V300Z" fill="' + INK + '"/><path d="M44 300h72v-8H44z" fill="' + INK + '"/>' +
      '<circle cx="80" cy="130" r="20" fill="#ffecbd" fill-opacity=".55"/><path d="M80 130V116M80 130l9 5" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>' +
      '<rect x="66" y="168" width="28" height="112" rx="3" fill="#ffd98a" fill-opacity=".3"/><g transform="translate(80 164)"><g class="ls-swing" style="animation-duration:2.7s"><path d="M0 0V98" stroke="' + INK + '" stroke-width="2.6"/><circle cy="100" r="9.5" fill="' + INK + '"/></g></g>';
    // a cuckoo clock, with its pine-cone weights
    o += '<path d="M518 172V132L546 106L574 132V172Z" fill="' + INK + '"/><path d="M510 136L546 100L582 136" stroke="' + INK + '" stroke-width="6" fill="none" stroke-linejoin="round"/><circle cx="546" cy="146" r="12" fill="#ffecbd" fill-opacity=".55"/><path d="M546 146v-8M546 146l5 3" stroke="' + INK + '" stroke-width="1.8" stroke-linecap="round"/>' +
      '<path d="M534 172V236M558 172V214" stroke="' + INK + '" stroke-width="1.4"/><ellipse cx="534" cy="244" rx="5" ry="10" fill="' + INK + '"/><ellipse cx="558" cy="222" rx="5" ry="10" fill="' + INK + '"/>' +
      '<g transform="translate(546 172)"><g class="ls-swing" style="animation-duration:.9s"><path d="M0 0V30" stroke="' + INK + '" stroke-width="1.6"/><path d="M0 28q7 6 0 14q-7 -8 0 -14z" fill="' + INK + '"/></g></g>';
    // the lamp over the bench
    o += '<path d="M300 0V92" stroke="' + INK + '" stroke-width="2.2" stroke-dasharray="5 3"/>' + glow(300, 122, 150, "ls-gw", "ls-glowp") + '<circle cx="300" cy="120" r="12" fill="#fff8dc"/><path d="M272 114Q300 78 328 114Z" fill="' + INK + '"/><rect x="295" y="88" width="10" height="8" fill="' + INK + '"/>';
    o += motes(190, 110, 230, 170, 16, 4);
    // Papa, bent over the work
    var papa = '<path d="M158 304Q148 250 172 224Q194 206 216 214Q238 228 242 304Z"/>' + at(214, 220, 1.18, false, 17, ED_HEAD) +
      '<path d="M226 244Q256 262 266 284L292 283" fill="none" stroke-width="11"/><circle cx="294" cy="283" r="6"/><path d="M298 282l15 -4M298 284l15 0" fill="none" stroke-width="1.5"/>';
    o += sil(papa, 1.8, -1.2, "#ffc76a") + at(214, 220, 1.18, false, 17, ED_GLINT);
    // Lily, chin on her arms, watching
    var lily = '<path d="M382 304Q380 262 391 248H419Q430 262 430 304Z"/>' + at(405, 250, 1.32, true, -10, LILY_HEAD + LILY_BRAID) + '<path d="M392 295H358" fill="none" stroke-width="8"/><path d="M424 298H384" fill="none" stroke-width="8"/>';
    o += sil(lily, -1.8, -1.2, "#ffc76a") + at(405, 250, 1.32, true, -10, bow(-14, 17));
    // the bench, and what is on it
    o += '<g fill="' + INK + '" stroke="' + INK + '">' +
      '<rect x="308" y="262" width="5" height="40"/><rect x="345" y="262" width="5" height="40"/><rect x="304" y="257" width="50" height="6" rx="2"/><rect x="304" y="296" width="50" height="5"/>' +
      '<path d="M76 302V282H90V272H118V282H126V302Z"/><path d="M84 268h44" stroke-width="3.5"/><circle cx="84" cy="268" r="4"/><circle cx="128" cy="268" r="4"/>' +
      '<rect x="476" y="268" width="24" height="34" rx="3"/><path d="M481 268l-5 -30M487 268l1 -38M493 268l6 -32M497 268l11 -22" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
      '<path d="M250 302V262L268 254" stroke-width="3" fill="none"/>' +
      '<ellipse cx="152" cy="299" rx="13" ry="3.5"/><ellipse cx="440" cy="299" rx="10" ry="3"/><ellipse cx="186" cy="300" rx="7" ry="2.5"/></g>' +
      '<circle cx="270" cy="250" r="12" fill="#fff" fill-opacity=".2" stroke="' + INK + '" stroke-width="3"/>';
    o += gear(322, 281, 12, 10, { dur: 10, holes: 4 }) + gear(339, 273, 7, 8, { cls: "ls-ccw", dur: 7, holes: 0 }) + gear(534, 287, 13, 11, { cls: "ls-still", holes: 5 });
    o += '<rect x="20" y="300" width="560" height="19" fill="' + INK + '"/><path d="M20 300.6H580" stroke="#ffd07a" stroke-opacity=".75" stroke-width="1.3"/>' +
      '<rect x="38" y="319" width="524" height="121" fill="#090503"/>';
    for (x = 0; x < 3; x++) o += '<rect x="' + (58 + x * 168) + '" y="336" width="148" height="46" rx="3" fill="none" stroke="#2e1b0e" stroke-width="2"/><circle cx="' + (132 + x * 168) + '" cy="359" r="4" fill="#3d2513"/>';
    // out of focus, close to us
    o += gear(8, 436, 92, 20, { dur: 70, fill: "#050302", hub: "#050302" }) + gear(596, 6, 74, 18, { cls: "ls-ccw", dur: 60, fill: "#050302", hub: "#050302" });
    return o;
  }

  // ---------- 2. the fever ----------
  function sceneFever() {
    var R = rnd(5), i, x, o = '<defs><linearGradient id="ls-sky2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14264a"/><stop offset="1" stop-color="#43608f"/></linearGradient><clipPath id="ls-win2"><path d="M250 280V120Q250 50 350 50Q450 50 450 120V280Z"/></clipPath>' +
      '<radialGradient id="ls-cdl2" cx="62" cy="258" r="250" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffd27a" stop-opacity=".8"/><stop offset=".35" stop-color="#e08a3a" stop-opacity=".3"/><stop offset="1" stop-color="#e08a3a" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="ls-moon2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b4ccff" stop-opacity=".22"/><stop offset="1" stop-color="#b4ccff" stop-opacity="0"/></linearGradient></defs>';
    o += '<rect width="600" height="440" fill="#0c111b"/>';
    for (x = 16; x < 600; x += 34) o += '<path d="M' + x + ' 0V372" stroke="#1b2436" stroke-width="11" stroke-opacity=".4"/>';
    o += '<rect y="372" width="600" height="68" fill="#07090e"/><path d="M0 372H600" stroke="#1d273a" stroke-width="2"/>';
    // the window: moon, bare branches, snow
    o += '<g clip-path="url(#ls-win2)"><rect x="250" y="50" width="200" height="230" fill="url(#ls-sky2)"/>' + glow(396, 112, 70, "ls-gc") + '<circle cx="396" cy="112" r="21" fill="#f3f7ff"/>' +
      '<path d="M452 222Q424 200 398 160M430 196Q414 166 420 138M440 210Q424 246 396 250M418 180Q392 186 376 206M406 168Q396 150 400 132" stroke="#0a1122" stroke-width="3.2" fill="none" stroke-linecap="round"/>';
    for (i = 0; i < 34; i++) o += '<circle cx="' + n(256 + R() * 200) + '" cy="' + n(20 + R() * 20) + '" r="' + n(1 + R() * 1.6) + '" fill="#eef3ff" fill-opacity="' + n(0.5 + R() * 0.5) + '" class="ls-snow" style="animation-duration:' + n(4.5 + R() * 4) + "s;animation-delay:" + n(-R() * 8) + 's"/>';
    o += '<path d="M250 280q26 -34 50 0zM350 280q24 -26 46 0zM400 280q30 -30 50 0zM250 140q16 -16 30 0zM420 140q16 -14 30 0z" fill="#fff" fill-opacity=".16"/></g>';
    o += '<path d="M250 280V120Q250 50 350 50Q450 50 450 120V280Z" fill="none" stroke="#070a11" stroke-width="10"/><path d="M350 52V280M254 140H446M254 212H446" stroke="#070a11" stroke-width="5"/><rect x="236" y="279" width="228" height="12" rx="3" fill="#070a11"/>' +
      '<path d="M206 36H494" stroke="#070a11" stroke-width="5" stroke-linecap="round"/><path d="M236 36Q224 150 240 296Q220 304 210 294Q204 160 216 36Z" fill="#0e1524"/><path d="M464 36Q476 150 460 296Q480 304 490 294Q496 160 484 36Z" fill="#0e1524"/>' +
      '<path d="M262 292H438L540 440H130Z" fill="url(#ls-moon2)"/>';
    // Papa at the bedside, behind the bed, against the window
    var papa = '<path d="M298 304Q294 254 318 234Q340 222 360 234Q380 252 382 304Z"/>' + at(330, 238, 1.18, true, -30, ED_HEAD) + '<path d="M316 252Q288 262 268 286" fill="none" stroke-width="10.5"/><circle cx="265" cy="288" r="6.5"/>';
    o += sil(papa, 0, -1.8, "#a9c0ee");
    // the bed
    o += '<g fill="#06080d"><rect x="92" y="210" width="15" height="166" rx="4"/><circle cx="99.5" cy="206" r="9.5"/><rect x="486" y="258" width="13" height="118" rx="4"/><circle cx="492.5" cy="254" r="8"/><rect x="100" y="338" width="392" height="15"/></g>' +
      '<rect x="104" y="310" width="384" height="30" fill="#0e1420"/>' +
      '<path d="M110 312Q104 286 132 286Q170 284 182 300Q186 312 174 312Z" fill="#c2d0ec" fill-opacity=".34"/>';
    // Lily, asleep
    var lily = at(154, 303, 1.2, false, -84, LILY_HEAD) + '<path d="M134 306Q116 332 122 366" fill="none" stroke-width="7"/><path d="M236 298L262 287" fill="none" stroke-width="5.5"/>';
    o += sil(lily, 0, -1.4, "#9fb6e4") + bow(122, 368, 1.15);
    o += '<path d="M152 312Q178 284 232 290Q330 278 420 294Q472 302 490 312Z" fill="#172033"/><path d="M152 312H490V350Q440 364 396 350Q336 366 276 350Q214 364 152 348Z" fill="#111a2a"/>' +
      '<path d="M210 292Q214 320 206 352M300 284Q304 320 298 356M392 290Q396 322 392 350" stroke="#24324e" stroke-width="2" fill="none"/><path d="M152 330Q320 342 490 328" stroke="#24324e" stroke-width="2" fill="none"/>';
    // the candle on the night table, guttering out
    o += '<rect x="30" y="290" width="62" height="8" rx="2" fill="#06080d"/><rect x="36" y="298" width="50" height="78" fill="#06080d"/><path d="M48 290h28l-5 -6h-18z" fill="#3a2a16"/>' + candle(62, 284, 20, true) +
      '<path d="M62 258q6 -10 0 -20q-6 -10 2 -20" stroke="#aab4c8" stroke-width="1.6" fill="none" stroke-linecap="round" class="ls-smoke"/>' +
      '<rect width="600" height="440" fill="url(#ls-cdl2)" class="ls-glowout"/><rect width="600" height="440" fill="#04060a" class="ls-dimroom"/>';
    return o;
  }

  // ---------- 3. in the dark ----------
  function sceneDark() {
    var R = rnd(9), i, o = '<defs><clipPath id="ls-win3"><path d="M372 330V120Q372 40 452 40Q532 40 532 120V330Z"/></clipPath><linearGradient id="ls-n3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1430"/><stop offset="1" stop-color="#2c4272"/></linearGradient><linearGradient id="ls-d3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fbde8"/><stop offset=".62" stop-color="#ffe6b0"/><stop offset="1" stop-color="#ffae62"/></linearGradient>' +
      '<linearGradient id="ls-sun3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffdca0" stop-opacity=".42"/><stop offset="1" stop-color="#ffdca0" stop-opacity="0"/></linearGradient></defs>';
    o += '<rect width="600" height="440" fill="#050608"/>';
    // the room, barely there
    o += '<g fill="#10141c"><rect x="40" y="250" width="12" height="160" rx="4"/><circle cx="46" cy="246" r="8"/><rect x="46" y="330" width="170" height="14"/><path d="M52 330Q90 300 150 308Q200 312 216 330Z"/><rect x="204" y="290" width="12" height="120" rx="4"/></g>' +
      '<rect y="408" width="600" height="32" fill="#030405"/>';
    // day and night wheel past the window
    o += '<g clip-path="url(#ls-win3)"><rect x="372" y="40" width="160" height="290" fill="url(#ls-n3)"/><g class="ls-night">';
    for (i = 0; i < 26; i++) o += '<circle cx="' + n(376 + R() * 152) + '" cy="' + n(46 + R() * 200) + '" r="' + n(0.6 + R() * 1.1) + '" fill="#fff"/>';
    o += '</g><rect x="372" y="40" width="160" height="290" fill="url(#ls-d3)" class="ls-day"/>' +
      '<g transform="translate(452 372)"><g class="ls-wheel">' + glow(0, -236, 62, "ls-gw") + '<circle cy="-236" r="23" fill="#fff8dc"/>' + glow(0, 236, 46, "ls-gc") + '<path d="M0 216a20 20 0 1 0 0 40a14 20 0 1 1 0 -40z" fill="#f1f5ff"/></g></g>' +
      '<path d="M372 330V292Q408 270 452 286Q500 302 532 278V330Z" fill="#070b16"/><path d="M372 330V306Q420 292 470 304Q510 312 532 300V330Z" fill="#04060c"/></g>';
    o += '<path d="M372 330V120Q372 40 452 40Q532 40 532 120V330Z" fill="none" stroke="#020304" stroke-width="11"/><path d="M452 42V330M376 136H528M376 232H528" stroke="#020304" stroke-width="5"/>';
    // the light that crosses the floor, and that she cannot see
    o += '<g class="ls-day"><path d="M376 334H528L640 440H250Z" fill="url(#ls-sun3)"/><path d="M52 330Q90 300 150 308Q200 312 216 330" stroke="#ffcf8a" stroke-opacity=".35" stroke-width="1.5" fill="none"/><path d="M216 290V408M52 250V408" stroke="#ffcf8a" stroke-opacity=".25" stroke-width="1.5"/><path d="M262 330.5H582" stroke="#ffcf8a" stroke-opacity=".5" stroke-width="1.2"/></g>';
    // the window seat
    o += '<rect x="262" y="330" width="320" height="15" rx="4" fill="#020304"/><rect x="270" y="345" width="304" height="95" fill="#030406"/><path d="M270 372H574" stroke="#0c0f15" stroke-width="2"/>';
    // Lily, knees drawn up, listening
    var lily = '<path d="M290 331Q284 298 298 278Q310 271 317 283L340 293Q351 297 351 307L355 331Z"/>' + at(305, 280, 1.2, false, -10, LILY_HEAD + LILY_BRAID) + '<path d="M307 290Q326 306 347 303" fill="none" stroke-width="7"/>';
    o += '<g transform="translate(86 0)"><g class="ls-day">' + sil(lily, 1.8, -0.8, "#ffcf8a") + "</g>" + '<g class="ls-night">' + sil(lily, 1.6, -0.6, "#7f97cc") + "</g>" + at(305, 280, 1.2, false, -10, bow(-14, 17)) + "</g>";
    // Pip
    o += raven(504, 331, 0.95, true, "#020304");
    return o;
  }

  // ---------- 4. the tower ----------
  function sceneTower() {
    var R = rnd(21), i, o = '<defs><linearGradient id="ls-sky4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060b1e"/><stop offset=".6" stop-color="#1b2f5c"/><stop offset="1" stop-color="#50699e"/></linearGradient><linearGradient id="ls-snow4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b5c7ea"/><stop offset=".2" stop-color="#5a70a2"/><stop offset="1" stop-color="#0f1830"/></linearGradient></defs>';
    o += '<rect width="600" height="440" fill="url(#ls-sky4)"/>';
    for (i = 0; i < 70; i++) o += '<circle cx="' + n(R() * 600) + '" cy="' + n(R() * 270) + '" r="' + n(0.5 + R() * 1.2) + '" fill="#fff" class="ls-twinkle" style="animation-duration:' + n(2 + R() * 3) + "s;animation-delay:" + n(-R() * 5) + 's"/>';
    o += glow(112, 84, 96, "ls-gc") + '<circle cx="112" cy="84" r="30" fill="#f4f7ff"/><circle cx="102" cy="76" r="6" fill="#d5def2"/><circle cx="122" cy="94" r="4" fill="#d5def2"/><circle cx="118" cy="70" r="2.5" fill="#d5def2"/>';
    o += '<g class="ls-drift" fill="#9fb2d8" fill-opacity=".14"><ellipse cx="220" cy="120" rx="90" ry="9"/><ellipse cx="470" cy="70" rx="110" ry="8"/><ellipse cx="330" cy="200" rx="130" ry="7"/></g>';
    o += '<path d="M0 300Q90 250 190 280Q300 240 420 276Q520 250 600 284V440H0Z" fill="#33496f"/><path d="M0 330Q120 296 240 318Q380 290 600 322V440H0Z" fill="#1c2c50"/>';
    // the house, one window lit
    o += '<g fill="#0a1124"><rect x="36" y="262" width="170" height="90"/><path d="M26 264L66 222H176L216 264Z"/><path d="M96 264V234L121 208L146 234V264Z"/><rect x="58" y="204" width="13" height="26"/><rect x="172" y="202" width="13" height="28"/></g>' +
      '<g fill="#141e3c"><rect x="52" y="276" width="11" height="17"/><rect x="78" y="276" width="11" height="17"/><rect x="180" y="276" width="11" height="17"/><rect x="52" y="310" width="11" height="17"/><rect x="78" y="310" width="11" height="17"/><rect x="152" y="310" width="11" height="17"/><rect x="180" y="310" width="11" height="17"/><rect x="115" y="238" width="11" height="15"/></g>' +
      glow(157, 285, 30, "ls-gw", "ls-glowp") + '<rect x="151" y="276" width="12" height="18" fill="#ffd98a"/><path d="M157 276v18M151 285h12" stroke="#0a1124" stroke-width="1.2"/>' +
      '<g class="ls-drift" stroke="#9fb2d8" stroke-opacity=".3" stroke-width="5" fill="none" stroke-linecap="round"><path d="M64 200q-8 -14 2 -26q8 -12 -2 -26"/><path d="M178 198q8 -14 -2 -28q-8 -12 2 -24"/></g>';
    // the tower goes up
    var stone = "#0b1226", sky = "#34507f";
    var tw = '<g fill="' + stone + '"><path d="M376 372L383 134H437L444 372Z"/><rect x="374" y="124" width="72" height="11"/><rect x="380" y="84" width="60" height="42"/><rect x="372" y="76" width="76" height="10"/><path d="M374 77L410 22L446 77Z"/><rect x="408.5" y="6" width="3" height="18"/></g>' +
      '<path d="M392 124V104Q392 90 410 90Q428 90 428 104V124Z" fill="' + sky + '"/>' +
      '<g transform="translate(410 93)"><g class="ls-swing" style="animation-duration:1.15s;animation-delay:2.8s"><path d="M-10 24Q-10 6 0 3Q10 6 10 24Z" fill="' + stone + '"/><circle cy="26" r="3" fill="' + stone + '"/></g></g>' +
      '<path d="M404 8h14l-5 -5z" fill="' + stone + '"/>' +
      '<g stroke="#1c2a4c" stroke-width="1" fill="none"><path d="M382 210H438M381 250H439M380 290H440M379 330H441M400 134V170M420 210V250M396 250V290M424 290V330"/></g>' +
      '<circle cx="410" cy="176" r="23" fill="#050914" stroke="#24365e" stroke-width="2"/>' +
      '<g class="ls-lightup">' + glow(410, 176, 62, "ls-gw", "ls-glowp") + '<circle cx="410" cy="176" r="20" fill="#ffeab4"/>';
    for (i = 0; i < 12; i++) tw += '<path d="M410 158v4" stroke="' + stone + '" stroke-width="1.4" transform="rotate(' + i * 30 + ' 410 176)"/>';
    tw += '<path d="M410 176V162M410 176l8 6" stroke="' + stone + '" stroke-width="2.2" stroke-linecap="round"/><rect x="405" y="226" width="10" height="16" rx="5" fill="#ffd98a"/><rect x="405" y="282" width="10" height="16" rx="5" fill="#ffd98a"/></g>' +
      '<path d="M400 372V346Q400 334 410 334Q420 334 420 346V372Z" fill="#04070f"/>' +
      '<g class="ls-scaf" stroke="' + stone + '" stroke-width="2.2" fill="none"><path d="M364 372V60M456 372V60M364 100H456M364 150H456M364 200H456M364 250H456M364 300H456M364 100L456 150M456 200L364 250M364 250L456 300M456 100L364 150"/></g>';
    o += '<g class="ls-rise">' + tw + "</g>";
    // the bell carries
    o += '<g transform="translate(410 106)">';
    for (i = 0; i < 3; i++) o += '<circle r="16" fill="none" stroke="#ffd98a" stroke-width="1.7" class="ls-ring" style="animation-delay:' + n(3.4 + i * 1.2) + 's"/>';
    o += "</g>";
    // snow, trees, and a small man looking up
    o += '<path d="M0 356Q120 334 260 352Q380 366 470 350Q540 340 600 352V440H0Z" fill="url(#ls-snow4)"/>';
    o += '<g stroke="#060a16" stroke-linecap="round" fill="none">' + tree(268, 356, 50, -0.08, 7, rnd(3), 4) + tree(548, 352, 62, 0.1, 8, rnd(8), 4) + tree(20, 362, 40, 0.15, 6, rnd(14), 3) + "</g>";
    for (i = 0; i < 7; i++) o += '<path d="M' + (290 + i * 16) + " " + n(360 + i * 0.6) + 'v-14" stroke="#060a16" stroke-width="2.4"/>';
    o += '<path d="M288 352L390 356" stroke="#060a16" stroke-width="1.6"/>';
    var man = '<path d="M-10 0L-9 -58Q0 -68 9 -58L10 0Z"/>' + at(0, -60, 1, true, 24, ED_HEAD) + '<path d="M-6 -52L-20 -66" fill="none" stroke-width="7"/>';
    o += glow(470, 327, 20, "ls-gw", "ls-glowp") + '<g transform="translate(478 352) scale(.36)">' + sil(man, -3, -2, "#ffc76a") + "</g>" + '<circle cx="470" cy="328" r="2.2" fill="#fff3c8"/>';
    return o;
  }

  // ---------- 5. the six figures ----------
  function sceneFigures(figure, kinds) {
    var o = '<defs><radialGradient id="ls-w5" cx="400" cy="150" r="460" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f1b85e"/><stop offset=".22" stop-color="#b9742e"/><stop offset=".55" stop-color="#5a3114"/><stop offset=".85" stop-color="#1f1108"/><stop offset="1" stop-color="#100805"/></radialGradient></defs>';
    o += '<rect width="600" height="440" fill="url(#ls-w5)"/>';
    for (var x = 36; x < 600; x += 58) o += '<path d="M' + x + ' 0V314" stroke="#000" stroke-opacity=".1" stroke-width="2"/>';
    // the shelf of unfinished things, and the lamp
    o += '<g fill="' + INK + '"><rect x="0" y="96" width="250" height="7"/><rect x="24" y="60" width="16" height="36"/><rect x="46" y="48" width="12" height="48"/><rect x="64" y="66" width="20" height="30"/><path d="M110 96V70Q110 58 122 58Q134 58 134 70V96Z"/><circle cx="184" cy="76" r="20"/><circle cx="184" cy="76" r="14" fill="#ffecbd" fill-opacity=".45"/><rect x="218" y="62" width="14" height="34"/></g>' +
      '<path d="M184 76V66M184 76l6 4" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>';
    o += '<path d="M404 0V88" stroke="' + INK + '" stroke-width="2.2" stroke-dasharray="5 3"/>' + glow(404, 118, 170, "ls-gw", "ls-glowp") + '<circle cx="404" cy="116" r="12" fill="#fff8dc"/><path d="M376 110Q404 74 432 110Z" fill="' + INK + '"/><rect x="399" y="84" width="10" height="8" fill="' + INK + '"/>' + motes(280, 130, 250, 170, 16, 7);
    o += '<rect y="314" width="600" height="126" fill="url(#ls-table)"/><path d="M0 314.6H600" stroke="#ffd07a" stroke-opacity=".55" stroke-width="1.2"/><path d="M0 356H600M0 402H600" stroke="#000" stroke-opacity=".25" stroke-width="2"/>';
    // the six, as Papa carved them
    kinds.forEach(function (k, j) {
      var fx = 270 + j * 57;
      o += '<g class="ls-pop" style="animation-delay:' + n(0.6 + j * 0.65) + 's"><ellipse cx="' + fx + '" cy="349" rx="33" ry="8" fill="#000" fill-opacity=".4"/><g transform="translate(' + fx + ' 346) scale(2.35)">' + figure(k) + "</g></g>";
    });
    // Lily, shaping the next one in clay
    var back = '<path d="M120 364Q172 368 204 336" fill="none" stroke-width="13"/><circle cx="207" cy="332" r="9"/>';
    var lily = '<path d="M-10 446Q-10 362 46 338Q88 328 116 346Q138 368 142 446Z"/>' + at(84, 336, 2.4, false, 8, LILY_HEAD + LILY_BRAID) + '<path d="M108 382Q146 386 172 354" fill="none" stroke-width="15"/><circle cx="175" cy="349" r="10.5"/>';
    o += sil(back, 1.8, -1.4, "#ffc76a") +
      '<ellipse cx="191" cy="348" rx="24" ry="6" fill="#000" fill-opacity=".4"/><path d="M175 348Q171 316 179 305H203Q211 316 207 348Z" fill="#b9714a"/><path d="M175 348Q171 316 179 305H187Q179 320 183 348Z" fill="#9c5a38"/><circle cx="191" cy="293" r="12.5" fill="#c98258"/><path d="M183 324q8 5 16 0" stroke="#8f5232" stroke-width="2" fill="none"/><circle cx="195" cy="290" r="3" fill="#e0a07a" fill-opacity=".7"/>' +
      sil(lily, 2, -1.4, "#ffc76a") + at(84, 336, 2.4, false, 8, bow(-14, 17));
    // shavings, and the knife
    o += '<g stroke="#e9cf9c" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-opacity=".8"><path d="M250 394q8 -9 16 0q-8 7 -12 0"/><path d="M330 410q9 -8 16 2"/><path d="M420 390q7 -9 15 -1q-6 8 -12 2"/><path d="M196 408q8 -6 14 2"/></g>' +
      '<path d="M452 414L520 400" stroke="#aeb4bd" stroke-width="5" stroke-linecap="round"/><path d="M520 400L566 390" stroke="#5a3a20" stroke-width="9" stroke-linecap="round"/>';
    return o;
  }

  // ---------- 6. Papa reads the time, from inside ----------
  function edStanding(armUp) {
    return '<path d="M-12 0L-10 -82H-1L-3 0Z"/><path d="M2 0L1 -82H12L13 0Z"/><path d="M-15 0h13v-5h-11z"/><path d="M1 0h17v-4l-6 -2h-11z"/><path d="M-17 -74Q-22 -118 -14 -144Q0 -152 14 -144Q21 -118 18 -72Q0 -66 -17 -74Z"/>' +
      at(1, -146, 1, false, -22, ED_HEAD) + (armUp ? '<path d="M8 -134Q28 -150 38 -176" fill="none" stroke-width="9"/>' : "") + '<path d="M-8 -132Q-17 -110 -12 -88" fill="none" stroke-width="9"/>';
  }
  function sceneBackwards() {
    var i, a, o = '<defs><radialGradient id="ls-glass6" cx="300" cy="178" r="150" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fffbe6"/><stop offset=".55" stop-color="#f6d58c"/><stop offset="1" stop-color="#c88a36"/></radialGradient></defs>';
    o += '<rect width="600" height="440" fill="#0b0806"/>';
    // the stones round the dial
    for (i = 0; i < 28; i++) {
      a = i * (360 / 28) * Math.PI / 180; var a2 = (i + 0.92) * (360 / 28) * Math.PI / 180;
      o += '<path d="M' + n(300 + 168 * Math.sin(a)) + " " + n(178 - 168 * Math.cos(a)) + "L" + n(300 + 200 * Math.sin(a)) + " " + n(178 - 200 * Math.cos(a)) + "L" + n(300 + 200 * Math.sin(a2)) + " " + n(178 - 200 * Math.cos(a2)) + "L" + n(300 + 168 * Math.sin(a2)) + " " + n(178 - 168 * Math.cos(a2)) + 'Z" fill="' + (i % 2 ? "#1a130d" : "#221910") + '"/>';
    }
    for (i = 0; i < 9; i++) o += '<path d="M0 ' + (20 + i * 48) + 'H600" stroke="#17110b" stroke-width="2"/>';
    o += glow(300, 178, 250, "ls-gw", "ls-rays", 0.5);
    o += dialInside(300, 178, 150, "url(#ls-glass6)", 142.5, 270, "", "ls-dc6");
    // the light that falls through the glass
    o += '<g class="ls-rays"><path d="M210 300L120 440H250L270 316Z" fill="url(#ls-ray)"/><path d="M290 328L270 440H340L318 328Z" fill="url(#ls-ray)"/><path d="M344 318L372 440H500L398 300Z" fill="url(#ls-ray)"/></g>' + motes(170, 200, 260, 200, 22, 12);
    // the gallery he stands on
    o += '<rect x="96" y="344" width="408" height="10" fill="' + INK + '"/><path d="M96 344.600H504" stroke="#ffd07a" stroke-opacity=".6" stroke-width="1.2"/><path d="M120 354L96 400M480 354L504 400M200 354V440M400 354V440" stroke="' + INK + '" stroke-width="7"/>' +
      '<path d="M104 344V300M496 344V300M104 302H150M450 302H496" stroke="' + INK + '" stroke-width="5" stroke-linecap="round" fill="none"/>';
    // Papa, lantern up, reading the hands
    o += glow(326, 209, 34, "ls-gw", "ls-glowp") + '<g transform="translate(354 344) scale(-.72 .72)">' + sil(edStanding(true), 2, -1.5, "#ffd98a") + at(1, -146, 1, false, -22, ED_GLINT) + '<rect x="33" y="-196" width="12" height="17" rx="3" fill="#fff3c8" stroke="' + INK + '" stroke-width="2.5"/><path d="M33 -196l6 -7 6 7z" fill="' + INK + '"/></g>';
    // the works, close to us
    o += gear(34, 404, 100, 22, { dur: 64, stroke: "#6a441c" }) + gear(572, 372, 78, 18, { cls: "ls-ccw", dur: 50, stroke: "#6a441c" }) + gear(486, 424, 34, 10, { dur: 22, stroke: "#6a441c" }) + gear(40, 42, 52, 14, { cls: "ls-ccw", dur: 42, stroke: "#6a441c" }) +
      '<rect x="560" y="0" width="12" height="300" fill="' + INK + '"/><rect x="552" y="120" width="28" height="10" fill="' + INK + '"/>';
    return o;
  }

  // ---------- 7. the seventh figure ----------
  function sceneSeventh(figure, kinds) {
    var o = '<defs><radialGradient id="ls-w7" cx="300" cy="250" r="360" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#9a5f28"/><stop offset=".35" stop-color="#4a2812"/><stop offset=".8" stop-color="#150c07"/><stop offset="1" stop-color="#0c0705"/></radialGradient><linearGradient id="ls-wood7" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f3e0b8"/><stop offset=".55" stop-color="#e0c698"/><stop offset="1" stop-color="#b3946a"/></linearGradient></defs>';
    o += '<rect width="600" height="440" fill="url(#ls-w7)"/>';
    // the six, on the shelf, watching
    o += '<rect x="50" y="150" width="500" height="9" fill="#0b0705"/><path d="M50 150.500H550" stroke="#ffd07a" stroke-opacity=".25"/><g opacity=".5">';
    kinds.forEach(function (k, j) { o += '<g transform="translate(' + (112 + j * 75) + ' 150) scale(1.3)">' + figure(k) + "</g>"; });
    o += '</g><rect x="50" y="60" width="500" height="92" fill="#0c0705" fill-opacity=".35"/>';
    o += glow(74, 280, 110, "ls-gw", "ls-glowp", 0.8) + candle(74, 332, 40);
    o += '<rect y="330" width="600" height="110" fill="url(#ls-table)"/><path d="M0 330.600H600" stroke="#ffd07a" stroke-opacity=".5" stroke-width="1.2"/><path d="M0 372H600M0 414H600" stroke="#000" stroke-opacity=".25" stroke-width="2"/>';
    // the seventh, in pale wood, with no face
    o += glow(300, 250, 150, "ls-gw", "ls-breathe", 0.75) +
      '<ellipse cx="300" cy="338" rx="46" ry="11" fill="#000" fill-opacity=".5"/><ellipse cx="300" cy="332" rx="38" ry="12" fill="#8a6238"/><ellipse cx="300" cy="329" rx="38" ry="11" fill="#b08650"/>' +
      '<path d="M272 328Q262 270 280 254Q300 246 320 254Q338 270 328 328Q300 336 272 328Z" fill="url(#ls-wood7)"/><path d="M284 292q16 7 32 0M282 308q18 8 36 0" stroke="#b79868" stroke-width="1.5" fill="none"/>' +
      '<circle cx="300" cy="232" r="27" fill="url(#ls-wood7)"/><path d="M282 220q8 -10 22 -9" stroke="#fff3d6" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-opacity=".8"/>';
    // her hand, finding where the face would be
    var hand = '<path d="M620 254Q480 240 378 244" fill="none" stroke-width="20"/><ellipse cx="360" cy="242" rx="15" ry="10.5"/><path d="M350 239L330 235" fill="none" stroke-width="7"/><ellipse cx="346" cy="248" rx="8" ry="5.5"/>';
    o += sil(hand, -1.4, -1.8, "#ffc76a") + bow(392, 256, 1.5);
    // his hand, letting the chisel go
    var his = '<path d="M-20 322Q70 314 150 322" fill="none" stroke-width="30"/><ellipse cx="168" cy="322" rx="22" ry="12.5"/><rect x="176" y="313" width="36" height="18" rx="9"/><path d="M162 311Q174 301 188 306" fill="none" stroke-width="8"/>';
    o += sil(his, 1.2, -2, "#ffc76a") + '<path d="M232 334L268 336" stroke="#b6bcc6" stroke-width="5" stroke-linecap="round"/><path d="M214 333L234 334" stroke="#5a3a20" stroke-width="9" stroke-linecap="round"/>';
    o += '<g stroke="#e9cf9c" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-opacity=".85"><path d="M344 350q8 -9 16 0q-8 7 -12 0"/><path d="M250 356q9 -8 16 2"/><path d="M372 372q7 -9 15 -1q-6 8 -12 2"/><path d="M286 384q8 -6 14 2"/><path d="M408 346q8 -7 14 1"/></g>';
    return o;
  }

  // ---------- 8. sixty years of mornings ----------
  function sceneWind() {
    var i, o = '<defs><linearGradient id="ls-dawn8" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9cbe8"/><stop offset=".38" stop-color="#ffe9b8"/><stop offset=".7" stop-color="#ffb070"/><stop offset="1" stop-color="#e2626a"/></linearGradient></defs>';
    o += '<rect width="600" height="440" fill="#0d0907"/>';
    for (i = 0; i < 9; i++) o += '<path d="M0 ' + (20 + i * 48) + 'H600" stroke="#1a130c" stroke-width="2"/>';
    o += glow(240, 190, 300, "ls-gw", "ls-rays", 0.55);
    var under = '<g class="ls-sunrise">' + glow(240, 286, 110, "ls-gw") + '<circle cx="240" cy="286" r="40" fill="#fffbe6"/></g>' +
      '<g fill="none" stroke="#3a2a2a" stroke-width="2.2" stroke-linecap="round"><g class="ls-bird"><path d="M100 150q6 -7 12 0q6 -7 12 0"/></g><g class="ls-bird" style="animation-delay:-5s"><path d="M80 110q5 -6 10 0q5 -6 10 0"/></g><g class="ls-bird" style="animation-delay:-9s"><path d="M120 210q5 -6 10 0q5 -6 10 0"/></g></g>';
    o += dialInside(240, 190, 172, "url(#ls-dawn8)", 181, 12, under, "ls-dc8");
    o += '<g class="ls-rays"><path d="M130 330L40 440H190L200 356Z" fill="url(#ls-ray)"/><path d="M228 364L214 440H300L270 364Z" fill="url(#ls-ray)"/><path d="M300 356L340 440H470L356 326Z" fill="url(#ls-ray)"/></g>' + motes(90, 200, 330, 200, 24, 31);
    // the floor of the clock room
    o += '<rect y="384" width="600" height="56" fill="#070504"/><path d="M0 384.600H600" stroke="#ffcf8a" stroke-opacity=".55" stroke-width="1.2"/><path d="M90 384V440M250 384V440M410 384V440M530 384V440" stroke="#150e08" stroke-width="2"/>';
    // her ledger, open on its desk, and Pip on the rail
    o += '<g fill="' + INK + '" stroke="' + INK + '"><path d="M34 384V326L96 310V384Z"/><path d="M28 328L100 308" stroke-width="6" stroke-linecap="round"/><path d="M130 384V338M110 340H236M226 384V338" stroke-width="5" fill="none" stroke-linecap="round"/></g>' +
      '<path d="M40 318L64 311L66 322L42 329Z" fill="#f1e6c8"/><path d="M66 311L90 304L92 315L68 322Z" fill="#e6d8b4"/><path d="M45 321l16 -4.500M46 325l12 -3.500M71 314l16 -4.5" stroke="#7a6a50" stroke-width="1"/><path d="M92 304L108 280" stroke="#e9e2d0" stroke-width="2" stroke-linecap="round"/>' +
      raven(196, 340, 1, false, INK);
    // the winding wheel
    o += '<g stroke="' + INK + '" fill="none" stroke-linecap="round"><path d="M492 300L462 384M492 300L522 384M450 384H534" stroke-width="8"/><path d="M492 300V0" stroke-width="2.5" stroke-dasharray="6 4"/></g>' + gear(492, 300, 26, 14, { dur: 9, holes: 0, stroke: "#8a5a22" }) +
      '<g transform="translate(492 300)"><g class="ls-cw" style="animation-duration:16s"><circle r="50" fill="none" stroke="' + INK + '" stroke-width="8"/><circle r="50" fill="none" stroke="#ffc98a" stroke-opacity=".5" stroke-width="1"/>';
    for (i = 0; i < 8; i++) o += '<path d="M0 0V-66" stroke="' + INK + '" stroke-width="5.5" stroke-linecap="round" transform="rotate(' + i * 45 + ')"/><circle cy="-66" r="4.5" fill="' + INK + '" transform="rotate(' + i * 45 + ')"/>';
    o += '<circle r="11" fill="' + INK + '"/></g></g>';
    // Lily, grey now, her hands on the wheel
    var OLD_HEAD = '<circle cx="2" cy="-13" r="11.5"/><path d="M12.5 -14q5 3 .5 6.500z"/><path d="M-10 -8Q-12 -27 2 -26Q12 -25 13 -17Q5 -22 -2 -19Q-7 -15 -7 -6Z"/><circle cx="-11" cy="-21" r="7.5"/><rect x="-2" y="-3" width="6" height="7"/>';
    var lily = '<path d="M-22 0Q-19 -60 -9 -84H11Q22 -60 26 0Z"/><path d="M-10 -80Q-14 -108 -6 -121H9Q15 -108 12 -80Z"/><path d="M-15 -123Q0 -131 15 -121L24 -92Q6 -101 -18 -90Z"/>' + at(2, -121, 1, false, 8, OLD_HEAD) + '<path d="M7 -112L36 -106" fill="none" stroke-width="7.5"/><path d="M5 -103L32 -84" fill="none" stroke-width="7.5"/>';
    o += '<g transform="translate(410 384) rotate(4) scale(1.08)">' + sil(lily, -2, -1, "#ffc98a") + at(2, -121, 1, false, 8, bow(-12, -22, 0.8, "#c9584c")) + "</g>";
    return o;
  }

  function scene(kind, figure, kinds) {
    var body = kind === "bench" ? sceneBench() : kind === "fever" ? sceneFever() : kind === "dark" ? sceneDark() : kind === "tower" ? sceneTower() : kind === "figures" ? sceneFigures(figure, kinds) :
      kind === "backwards" ? sceneBackwards() : kind === "seventh" ? sceneSeventh(figure, kinds) : kind === "wind" ? sceneWind() : "";
    return '<svg class="ck-pic ls" viewBox="0 0 600 440" aria-hidden="true">' + DEFS + body + VIG + "</svg>";
  }

  // ---------- the face of the great clock, from the garden: the one a player sets ----------
  // hDeg and mDeg are clockwise from twelve; `active` is the hand being set ("h" or "m"), drawn in red.
  function face(hDeg, mDeg, active) {
    var NUM = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"], i, a, s = "";
    s += '<defs><linearGradient id="lf-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f8e3a4"/><stop offset=".45" stop-color="#c9a14a"/><stop offset="1" stop-color="#6e4c20"/></linearGradient>' +
      '<linearGradient id="lf-brass2" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#f8e3a4"/><stop offset=".5" stop-color="#b98d3c"/><stop offset="1" stop-color="#6e4c20"/></linearGradient>' +
      '<radialGradient id="lf-enamel" cx=".42" cy=".34" r=".8"><stop offset="0" stop-color="#fffaf0"/><stop offset=".65" stop-color="#f4e8c8"/><stop offset="1" stop-color="#d6c08c"/></radialGradient></defs>';
    s += '<circle cx="120" cy="120" r="119" fill="#2a1c0c"/><circle cx="120" cy="120" r="117" fill="url(#lf-brass)"/><circle cx="120" cy="120" r="109" fill="url(#lf-brass2)"/><circle cx="120" cy="120" r="103.5" fill="#2a1c0c"/><circle cx="120" cy="120" r="102" fill="url(#lf-enamel)"/>';
    for (i = 0; i < 48; i++) { a = i * 7.5 * Math.PI / 180; s += '<circle cx="' + n(120 + 113 * Math.sin(a)) + '" cy="' + n(120 - 113 * Math.cos(a)) + '" r="1.5" fill="#5a3d18" fill-opacity=".7"/>'; }
    var ink = "#2a1d10";
    s += '<circle cx="120" cy="120" r="99" fill="none" stroke="' + ink + '" stroke-width="1"/><circle cx="120" cy="120" r="91" fill="none" stroke="' + ink + '" stroke-width="1"/><circle cx="120" cy="120" r="60" fill="none" stroke="' + ink + '" stroke-width=".8" stroke-opacity=".6"/><circle cx="120" cy="120" r="57" fill="none" stroke="' + ink + '" stroke-width=".5" stroke-opacity=".5"/>';
    for (i = 0; i < 60; i++) { a = i * 6 * Math.PI / 180; s += '<path d="M' + n(120 + 99 * Math.sin(a)) + " " + n(120 - 99 * Math.cos(a)) + "L" + n(120 + 91 * Math.sin(a)) + " " + n(120 - 91 * Math.cos(a)) + '" stroke="' + ink + '" stroke-width="' + (i % 5 ? 0.9 : 2.6) + '"/>'; }
    for (i = 0; i < 12; i++) { a = i * 30 * Math.PI / 180; s += '<text x="' + n(120 + 75.5 * Math.sin(a)) + '" y="' + n(126 - 75.5 * Math.cos(a)) + '" text-anchor="middle" font-family="Bodoni Moda, Georgia, serif" font-weight="700" font-size="17" fill="' + ink + '">' + NUM[i] + "</text>"; }
    // a rosette in the middle, and the maker's name
    for (i = 0; i < 24; i++) s += '<path d="M120 120Q' + 132 + " " + 92 + " 120 66Q" + 108 + " " + 92 + ' 120 120Z" fill="none" stroke="#b9a274" stroke-width=".7" stroke-opacity=".7" transform="rotate(' + i * 15 + ' 120 120)"/>';
    s += '<text x="120" y="159" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="7.5" letter-spacing="2.4" fill="#6a573a">E. CRANE · 1888</text>';
    var steel = "#1b2440", red = "#9a2a1c";
    s += '<g transform="rotate(' + hDeg + ' 120 120)"><path d="M115.5 132L117 86Q109 78 120 60Q131 78 123 86L124.5 132Z" fill="' + (active === "h" ? red : steel) + '"/><circle cx="120" cy="78" r="3" fill="#f4e8c8"/></g>';
    s += '<g transform="rotate(' + mDeg + ' 120 120)"><path d="M117 136L118.6 44L120 27L121.4 44L123 136Z" fill="' + (active !== "h" ? red : steel) + '"/><circle cx="120" cy="52" r="4.6" fill="none" stroke="' + (active !== "h" ? red : steel) + '" stroke-width="2.2"/></g>';
    s += '<circle cx="120" cy="120" r="7" fill="url(#lf-brass)" stroke="#5a3d18" stroke-width="1"/><circle cx="118.5" cy="118.5" r="2" fill="#fff6d8"/>';
    s += '<path d="M48 78A84 84 0 0 1 150 40" stroke="#fff" stroke-opacity=".28" stroke-width="5" fill="none" stroke-linecap="round"/>';
    return s;
  }

  root.DP_CLOCKART = { scene: scene, face: face };
})(typeof window !== "undefined" ? window : globalThis);
