// Dark Post · Game 4, Ten Doors: the sets. The rooms are portrait cuts of the estate's own painted plates (the casino, the
// puzzle room, the shop, the hall, the arena, the dungeon), so the east wing is the same house. The corridor of doors
// is drawn here to match them: the same wall rail, sconces, brass-lined doorways and dark plaques.
// Every set is 520 wide in the estate's own units (a figure is 64 wide), and taller than a phone, so the camera
// follows the player through it.
(function (root) {
  "use strict";
  var D = root.DP_DOORS, DIR = "/art/doors/";
  var W = 520, drawn = 0;
  function own(svg) { var p = "sd" + (++drawn) + "-"; return svg.replace(/id="sd-/g, 'id="' + p).replace(/url\(#sd-/g, "url(#" + p); }

  // door lacquer and light for each family
  // a door's colour is its risk: gold and green cannot hurt, blue is a bet the player sizes, red is danger
  var FAM = {
    gold: { a: "#c08a22", b: "#63400c", glow: "#F2C230" },
    green: { a: "#2f7d49", b: "#123c22", glow: "#7FCB6A" },
    blue: { a: "#2d5fae", b: "#132c5e", glow: "#6EA8FF" },
    red: { a: "#a52c26", b: "#551411", glow: "#F0564B" },
    mystery: { a: "#50565f", b: "#262a30", glow: "#D8D8D8" },
    final: { a: "#2e2713", b: "#0c0a04", glow: "#E0B040" },
  };
  // the corridor's wall and floor change as the climb goes on: the hall's teal, the puzzle room's violet, the dungeon's stone
  var PAL = [
    { top: "#1b262b", wall0: "#2a383d", wall1: "#44555a", rail: "#93a8aa", trim: "#1a2428", floor: "floor-a" },
    { top: "#1d1d27", wall0: "#2f2f3c", wall1: "#4b4b5c", rail: "#a09fb6", trim: "#1c1c26", floor: "floor-b" },
    { top: "#1c1b19", wall0: "#2f2e2c", wall1: "#4c4944", rail: "#aaa392", trim: "#1b1a18", floor: "floor-c" },
    { top: "#0b0a06", wall0: "#16140d", wall1: "#2c2616", rail: "#c9a14a", trim: "#0b0a06", floor: "floor-d" },
  ];

  // ---------- sigils: one for each kind of door, drawn in a 24 box ----------
  function sigil(kind, color, sw) {
    var g = '<g fill="none" stroke="' + color + '" stroke-width="' + (sw || 1.8) + '" stroke-linecap="round" stroke-linejoin="round">', dot = function (x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + color + '" stroke="none"/>'; };
    if (kind === "croupier") g += '<rect x="4" y="4" width="16" height="16" rx="3.5"/>' + dot(8.6, 8.6, 1.4) + dot(12, 12, 1.4) + dot(15.4, 15.4, 1.4);
    else if (kind === "gallery") { var foot = '<path d="M8.2 3.6c1.6 0 2.6 1.6 2.6 3.9 0 2.1-.6 3.4-.9 4.7H6.6c-.4-1.4-1.1-2.7-1.1-4.7 0-2.3 1.1-3.9 2.7-3.9z"/><path d="M6.8 14.3h3l-.2 1.4a1.4 1.4 0 0 1-2.7 0z"/>'; g += foot + '<g transform="translate(24 5.4) scale(-1 1)">' + foot + "</g>"; }
    else if (kind === "locksmith") g += '<circle cx="12" cy="9" r="4.2"/><path d="M10.2 12.6L8.6 20h6.8l-1.6-7.4"/>';
    else if (kind === "broker") g += '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/>' + dot(12.5, 15, 2.4);
    else if (kind === "count") g += '<path d="M6 6v12M10 6v12M14 6v12M18 6v12M4 16.5L20 7.5"/>';
    else if (kind === "final") g += '<circle cx="8" cy="12" r="4"/><path d="M12 12h9M17.5 12v3.5M20.5 12v2.5"/>';
    else if (kind === "locked") g += '<rect x="6" y="11" width="12" height="9" rx="2"/><path d="M8.5 11V8.5a3.5 3.5 0 0 1 7 0V11"/>';
    else g += '<path d="M8.6 9.2a3.5 3.5 0 1 1 5 3.2c-1 .6-1.6 1.2-1.6 2.4"/>' + dot(12, 18.4, 1);
    return g + "</g>";
  }
  function icon(kind, color) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + sigil(kind, color || "currentColor", 1.8) + "</svg>"; }

  // ---------- emblems: one painted badge for each kind of door ----------
  // A gold rim, an enamel disc in the family's colour, and a small picture of what happens inside. Drawn flat in a
  // 48 box with no gradients or ids, so the same badge sits on a door, on the map, on a card, at any size.
  var OUT = "#1b1208", CREAM = "#f7edd2", GOLD = "#f0c75a", GOLDD = "#b9852a", STEEL = "#cfd6dc", LAC = "#c2372b";
  var ENAMEL = { gold: "#cf921a", green: "#2f8a4f", blue: "#2e62b8", red: "#b3261e", mystery: "#4d545c", final: "#15120b" };
  function ol(d, fill, sw, extra) { return '<path d="' + d + '" fill="' + (fill || "none") + '" stroke="' + OUT + '" stroke-width="' + (sw || 1.7) + '" stroke-linejoin="round" stroke-linecap="round"' + (extra || "") + "/>"; }
  // a line with a dark edge: drawn twice
  function rod(d, col, w) { return '<path d="' + d + '" fill="none" stroke="' + OUT + '" stroke-width="' + (w + 3) + '" stroke-linecap="round" stroke-linejoin="round"/><path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function dot(x, y, r, fill) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + (fill || OUT) + '"/>'; }
  var GLYPH = {
    // a coin with two arrows going round it: a coin flip
    croupier: function () {
      return rod("M10.8 19.2A14 14 0 0 1 33.9 14.1", CREAM, 2.2) + rod("M29.9 14.3L35 15.2L34.1 10.1", CREAM, 2.2) + rod("M37.2 28.8A14 14 0 0 1 14.1 33.9", CREAM, 2.2) + rod("M18.1 33.7L13 32.8L13.9 37.9", CREAM, 2.2) +
        '<circle cx="24" cy="24" r="8.6" fill="' + GOLD + '" stroke="' + OUT + '" stroke-width="1.7"/><circle cx="24" cy="24" r="6.2" fill="none" stroke="' + GOLDD + '" stroke-width="1.1"/>' +
        '<path d="M24 19.8L25.06 22.54L27.99 22.7L25.71 24.56L26.47 27.4L24 25.8L21.53 27.4L22.29 24.56L20.01 22.7L22.94 22.54Z" fill="' + GOLDD + '"/><path d="M18.6 20.4a6.6 6.6 0 0 1 3.4 -3.4" fill="none" stroke="#fff7d0" stroke-width="1.3" stroke-linecap="round"/>';
    },
    // two cards, one arrow up and one down: higher or lower
    hightable: function () {
      return '<g transform="rotate(-14 19 22.5)"><rect x="12.5" y="13" width="13" height="19" rx="2.2" fill="#fffaf0" stroke="' + OUT + '" stroke-width="1.6"/><path d="M15.6 20.2h6.8l-3.4 5.4z" fill="' + LAC + '"/></g>' +
        '<g transform="rotate(10 29 25)"><rect x="22.5" y="15.5" width="13" height="19" rx="2.2" fill="' + CREAM + '" stroke="' + OUT + '" stroke-width="1.6"/><path d="M25.6 27.6h6.8l-3.4-5.4z" fill="' + OUT + '"/></g>';
    },
    // someone walking towards a hole in the floor
    gallery: function () {
      return rod("M9.5 34.6H24.2", GOLD, 2.8) + rod("M33.4 34.6H38.5", GOLD, 2.8) + '<path d="M24 33.4Q28.8 42.5 33.6 33.4Z" fill="#0d0904" stroke="' + OUT + '" stroke-width="1.5" stroke-linejoin="round"/>' +
        rod("M18.4 18.6L19 26L14.8 32.4M19 26L23.8 31.8M18.6 20.8L14.2 24.8M18.6 20.8L23.4 23.8", CREAM, 2.5) + '<circle cx="18.4" cy="14.2" r="3.4" fill="' + CREAM + '" stroke="' + OUT + '" stroke-width="1.6"/>' +
        '<path d="M28.8 20.5V27M26.2 24.6L28.8 27.4L31.4 24.6" fill="none" stroke="' + OUT + '" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M28.8 20.5V27M26.2 24.6L28.8 27.4L31.4 24.6" fill="none" stroke="' + GOLD + '" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>';
    },
    // a padlock: something to crack
    locksmith: function () {
      return rod("M17.6 22V17.4a6.4 6.4 0 0 1 12.8 0V22", STEEL, 3) + '<rect x="12.8" y="21" width="22.4" height="16.6" rx="3.4" fill="' + GOLD + '" stroke="' + OUT + '" stroke-width="1.7"/>' +
        '<rect x="15" y="23" width="18" height="2" rx="1" fill="#fff" fill-opacity=".5"/><rect x="14.4" y="33.4" width="19.2" height="2.6" rx="1.3" fill="' + GOLDD + '" fill-opacity=".7"/>' + dot(24, 28, 2.5) + '<path d="M22.9 29.4L22.2 33.4H25.8L25.1 29.4Z" fill="' + OUT + '"/>';
    },
    // a shop front with a striped awning
    broker: function () {
      var t = [13, 17.4, 21.8, 26.2, 30.6, 35], b = [10, 15.6, 21.2, 26.8, 32.4, 38], st = "";
      for (var i = 0; i < 5; i++) st += '<path d="M' + t[i] + " 13H" + t[i + 1] + "L" + b[i + 1] + " 21H" + b[i] + 'Z" fill="' + (i % 2 ? "#fffaf0" : LAC) + '"/>';
      return '<rect x="12.6" y="20" width="22.8" height="17" fill="' + CREAM + '" stroke="' + OUT + '" stroke-width="1.7" stroke-linejoin="round"/>' +
        '<rect x="20.6" y="27" width="6.8" height="10" fill="#7a4a1c" stroke="' + OUT + '" stroke-width="1.4"/><circle cx="25.6" cy="32.2" r=".9" fill="' + GOLD + '"/>' +
        '<rect x="14.8" y="27" width="4" height="4.6" fill="#9ad0e6" stroke="' + OUT + '" stroke-width="1.1"/><rect x="29.2" y="27" width="4" height="4.6" fill="#9ad0e6" stroke="' + OUT + '" stroke-width="1.1"/>' +
        st + ol("M13 13H35L38 21H10Z", "none", 1.7) + ol("M10 21q2.8 4.4 5.6 0q2.8 4.4 5.6 0q2.8 4.4 5.6 0q2.8 4.4 5.6 0q2.8 4.4 5.6 0Z", "#f1dfb4", 1.4) + '<path d="M9.6 37.4H38.4" stroke="' + OUT + '" stroke-width="2" stroke-linecap="round"/>';
    },

    // a face-up ace between two face-down cards: which one is it?
    ace: function () {
      var back = function (rot, cx) { return '<g transform="rotate(' + rot + " " + cx + ' 26)"><rect x="' + (cx - 6.5) + '" y="14" width="13" height="20" rx="2.2" fill="#22335e" stroke="' + OUT + '" stroke-width="1.5"/><rect x="' + (cx - 4) + '" y="16.5" width="8" height="15" rx="1.2" fill="none" stroke="' + GOLD + '" stroke-width="1"/></g>'; };
      return back(-18, 15) + back(18, 33) +
        '<rect x="16.5" y="11" width="15" height="25" rx="2.4" fill="#fffaf0" stroke="' + OUT + '" stroke-width="1.7"/>' +
        '<path d="M20.9 25.2L24 15.2L27.1 25.2M22 21.9H26" fill="none" stroke="' + OUT + '" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M24 33.4C21.5 31.4 20.6 30.4 20.6 29.2C20.6 28.2 21.4 27.5 22.3 27.5C23 27.5 23.6 27.9 24 28.5C24.4 27.9 25 27.5 25.7 27.5C26.6 27.5 27.4 28.2 27.4 29.2C27.4 30.4 26.5 31.4 24 33.4Z" fill="' + LAC + '"/>';
    },
    // a money case: what is in the box?
    boxes: function () {
      return rod("M19.6 19.5V16.4Q19.6 13.6 22.4 13.6H25.6Q28.4 13.6 28.4 16.4V19.5", "#5a3a1c", 2.2) +
        '<rect x="10.5" y="18.5" width="27" height="18.5" rx="3" fill="#9a6a34" stroke="' + OUT + '" stroke-width="1.7"/>' +
        '<rect x="12.2" y="20.2" width="23.6" height="2" rx="1" fill="#fff" fill-opacity=".35"/><rect x="11.4" y="31.6" width="25.2" height="4.4" rx="1.6" fill="#5a3a1c" fill-opacity=".55"/>' +
        '<path d="M10.5 26.2H37.5" stroke="' + OUT + '" stroke-width="1.4"/>' +
        '<rect x="14.4" y="24" width="4" height="4.6" rx="1" fill="' + GOLD + '" stroke="' + OUT + '" stroke-width="1"/><rect x="29.6" y="24" width="4" height="4.6" rx="1" fill="' + GOLD + '" stroke="' + OUT + '" stroke-width="1"/>' +
        '<circle cx="24" cy="26.4" r="4.4" fill="#ffe98f" stroke="' + OUT + '" stroke-width="1.4"/><circle cx="24" cy="26.4" r="2.5" fill="none" stroke="' + GOLDD + '" stroke-width="1"/>';
    },
    // a row of matchsticks, the last one pulled away
    sticks: function () {
      var st = function (x, rot) { return "<g" + (rot ? ' transform="rotate(' + rot + " " + x + ' 34)"' : "") + ">" + rod("M" + x + " 19V35.5", CREAM, 2.3) + '<ellipse cx="' + x + '" cy="16.6" rx="2.9" ry="3.5" fill="' + OUT + '"/><ellipse cx="' + x + '" cy="16.6" rx="1.8" ry="2.4" fill="#ff6b5e"/></g>'; };
      return st(12.5) + st(18.2) + st(23.9) + st(29.6) + st(36, 20);
    },

    // three heads: how many people
    count: function () {
      var bust = function (cx, cy, r, w, bottom, fill, sw) { return ol("M" + (cx - w) + " " + bottom + "C" + (cx - w) + " " + (cy + r + 4.5) + " " + (cx - w * 0.55) + " " + (cy + r + 1.6) + " " + cx + " " + (cy + r + 1.6) + "S" + (cx + w) + " " + (cy + r + 4.5) + " " + (cx + w) + " " + bottom + "Z", fill, sw) + '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + fill + '" stroke="' + OUT + '" stroke-width="' + sw + '"/>'; };
      return bust(15, 19.4, 4, 6.2, 33.5, "#cdb98a", 1.5) + bust(33, 19.4, 4, 6.2, 33.5, "#cdb98a", 1.5) + bust(24, 20.6, 5.2, 8.8, 38, CREAM, 1.7);
    },
    // nobody knows
    mystery: function () {
      var q = "M17.5 19.4C17.5 14.6 20.5 12 24.3 12C28.3 12 31 14.6 31 18.2C31 21.3 29.2 22.8 27.4 24.2C26 25.3 25.6 26.2 25.6 28.6";
      return '<path d="' + q + '" fill="none" stroke="' + OUT + '" stroke-width="7.2" stroke-linecap="round"/><path d="' + q + '" fill="none" stroke="' + CREAM + '" stroke-width="3.9" stroke-linecap="round"/>' + dot(25.6, 35, 3.5) + dot(25.6, 35, 2, CREAM);
    },
    // a fire to sit by: rest
    parlour: function () {
      return rod("M15.5 37L32.5 33.2", "#8a5a2e", 3) + rod("M15.5 33.2L32.5 37", "#6b4423", 3) +
        ol("M24 10.6C27 15.2 31.6 17.8 31.6 25.4C31.6 30.4 28.2 34 24 34C19.8 34 16.4 30.4 16.4 25.4C16.4 21.4 18.8 19.4 20 16.8C21 19.4 22.2 20 22.6 21C23.2 17.4 22.6 14 24 10.6Z", "#f39a2b") +
        '<path d="M24 21.8C26 24.4 27.7 25.9 27.7 28.7C27.7 31 26 32.6 24 32.6S20.3 31 20.3 28.7C20.3 26.5 22.4 24.9 24 21.8Z" fill="#ffe08a"/>';
    },
    // the key
    final: function () {
      var k = "M24 21.6V37.4M24 31H29.2M24 35.6H28";
      return rod(k, GOLD, 3.2) + '<circle cx="24" cy="15.8" r="5.6" fill="none" stroke="' + OUT + '" stroke-width="6.4"/><circle cx="24" cy="15.8" r="5.6" fill="none" stroke="' + GOLD + '" stroke-width="3.3"/><path d="M19.6 13.2a5.6 5.6 0 0 1 5-3" fill="none" stroke="#fff3c8" stroke-width="1.2" stroke-linecap="round"/>';
    },
  };
  function emblemG(kind) {
    var K = D.KINDS[kind], c = ENAMEL[K.family] || ENAMEL.mystery;
    return '<circle cx="24" cy="24" r="23" fill="' + OUT + '"/><circle cx="24" cy="24" r="21.7" fill="#d9ad4c"/>' +
      '<path d="M5.4 17.2A20.2 20.2 0 0 1 36.4 8" fill="none" stroke="#fff3c8" stroke-width="1.7" stroke-linecap="round"/><path d="M42.6 30.8A20.2 20.2 0 0 1 11.6 40" fill="none" stroke="#7a5512" stroke-width="1.7" stroke-linecap="round"/>' +
      '<circle cx="24" cy="24" r="18.7" fill="' + OUT + '"/><circle cx="24" cy="24" r="17.5" fill="' + c + '"/>' +
      '<path d="M6.5 24A17.5 17.5 0 0 1 41.5 24C35 16.5 13 16.5 6.5 24Z" fill="#fff" fill-opacity=".13"/><path d="M8.2 31.4A17.5 17.5 0 0 0 39.8 31.4C34 39.6 14 39.6 8.2 31.4Z" fill="#000" fill-opacity=".16"/>' +
      (GLYPH[kind] || GLYPH.mystery)();
  }
  function emblem(kind) { return '<svg viewBox="0 0 48 48" class="sd-emb" aria-hidden="true">' + emblemG(kind) + "</svg>"; }

  // ---------- the corridor ----------
  // doors: [{ bay: 0|1|2, kind, name }] · a bay without a door is a locked one · grand: one door, the last
  var BAYS = [96, 260, 424];
  function archPath(cx, half, top, bottom, r) {
    return "M" + (cx - half) + " " + bottom + "V" + (top + r) + "Q" + (cx - half) + " " + top + " " + (cx - half + r) + " " + top + "H" + (cx + half - r) + "Q" + (cx + half) + " " + top + " " + (cx + half) + " " + (top + r) + "V" + bottom + "Z";
  }
  function doorSVG(i, cx, kind, name, grand) {
    var fam = kind === "locked" ? { a: "#3a4146", b: "#1c2124", glow: "#000" } : FAM[D.KINDS[kind].family], id = "sd-d" + i;
    var half = grand ? 96 : 68, top = grand ? 70 : 100, bot = 330, leaf = half - 14, ltop = top + 14, med = grand ? 38 : 30, my = grand ? 196 : 206;
    var panel = function (x, w) {
      return '<rect x="' + x + '" y="' + ltop + '" width="' + w + '" height="' + (bot - ltop) + '" fill="url(#' + id + 'lac)"/>' +
        '<rect x="' + (x + 7) + '" y="' + (ltop + 16) + '" width="' + (w - 14) + '" height="' + (my - med - ltop - 26) + '" rx="3" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1.5"/>' +
        '<rect x="' + (x + 7) + '" y="' + (my + med + 12) + '" width="' + (w - 14) + '" height="' + (bot - my - med - 46) + '" rx="3" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1.5"/>' +
        '<rect x="' + (x + 6) + '" y="' + (bot - 25) + '" width="' + (w - 12) + '" height="17" rx="2" fill="url(#sd-brass)" fill-opacity=".78" stroke="#3a2a08" stroke-width="1"/><rect x="' + (x + 8) + '" y="' + (bot - 23) + '" width="' + (w - 16) + '" height="1.4" fill="#fff" fill-opacity=".4"/>' +
        '<rect x="' + (x + 8) + '" y="' + (ltop + 17) + '" width="' + (w - 16) + '" height="1.2" fill="#fff" fill-opacity=".14"/>' +
        '<rect x="' + (x + 8) + '" y="' + (my + med + 13) + '" width="' + (w - 16) + '" height="1.2" fill="#fff" fill-opacity=".14"/>';
    };
    var medal = kind === "locked"
      ? '<path d="M' + (cx - leaf) + " " + (my - 10) + "H" + (cx + leaf) + "V" + (my + 10) + "H" + (cx - leaf) + 'Z" fill="#2a2f33" stroke="#6b5a36" stroke-width="1.5"/><g transform="translate(' + (cx - 13) + " " + (my - 13) + ') scale(1.08)">' + sigil("locked", "#8f7a4a", 1.8) + "</g>"
      : '<g transform="translate(' + (cx - med) + " " + (my - med) + ") scale(" + (med / 24).toFixed(3) + ')">' + emblemG(kind) + "</g>";
    var plaqueW = grand ? 176 : 132, py = grand ? 14 : 36;
    return '<g class="sd-door' + (kind === "locked" ? " locked" : "") + (grand ? " grand" : "") + '" data-door="' + i + '" style="--glow:' + fam.glow + '">' +
      "<defs>" +
      '<linearGradient id="' + id + 'lac" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + fam.a + '"/><stop offset="1" stop-color="' + fam.b + '"/></linearGradient>' +
      '<radialGradient id="' + id + 'in" cx=".5" cy="1" r=".9"><stop offset="0" stop-color="' + fam.glow + '" stop-opacity=".85"/><stop offset=".55" stop-color="' + fam.glow + '" stop-opacity=".18"/><stop offset="1" stop-color="#05080a" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="' + id + 'sp" cx=".5" cy="0" r="1"><stop offset="0" stop-color="' + fam.glow + '" stop-opacity=".5"/><stop offset="1" stop-color="' + fam.glow + '" stop-opacity="0"/></radialGradient>' +
      '<clipPath id="' + id + 'open"><path d="' + archPath(cx, leaf, ltop, bot, 12) + '"/></clipPath>' +
      '<clipPath id="' + id + 'cl"><rect x="' + (cx - leaf - 2) + '" y="' + (ltop - 2) + '" width="' + (leaf + 2) + '" height="' + (bot - ltop + 4) + '"/></clipPath>' +
      '<clipPath id="' + id + 'cr"><rect x="' + cx + '" y="' + (ltop - 2) + '" width="' + (leaf + 2) + '" height="' + (bot - ltop + 4) + '"/></clipPath>' +
      "</defs>" +
      // the light it throws on the floor
      '<path class="sd-spill" d="M' + (cx - leaf) + " 330L" + (cx - leaf - 46) + " 520H" + (cx + leaf + 46) + "L" + (cx + leaf) + ' 330Z" fill="url(#' + id + 'sp)"/>' +
      '<ellipse class="sd-underglow" cx="' + cx + '" cy="' + (bot + 16) + '" rx="' + (leaf + 6) + '" ry="18" fill="url(#' + id + 'sp)"/>' +
      // the frame, its rim of light, the brass line
      '<path d="' + archPath(cx, half, top, bot, 24) + '" fill="#0a1114"/>' +
      '<path d="' + archPath(cx, half - 2, top + 2, bot, 22) + '" fill="none" stroke="url(#sd-rim)" stroke-width="3.5"/>' +
      '<path class="sd-brassline" d="' + archPath(cx, half - 8, top + 8, bot, 17) + '" fill="none" stroke="#c9a86a" stroke-width="2.2"/>' +
      '<path class="sd-halo" d="' + archPath(cx, half - 8, top + 8, bot, 17) + '" fill="none" stroke="' + fam.glow + '" stroke-width="9" filter="url(#sd-soft)"/>' +
      '<g clip-path="url(#' + id + 'open)">' +
      '<rect x="' + (cx - leaf) + '" y="' + ltop + '" width="' + leaf * 2 + '" height="' + (bot - ltop) + '" fill="#05080a"/>' +
      '<rect class="sd-within" x="' + (cx - leaf) + '" y="' + ltop + '" width="' + leaf * 2 + '" height="' + (bot - ltop) + '" fill="url(#' + id + 'in)"/>' +
      '<g class="sd-leaf l" clip-path="url(#' + id + 'cl)">' + panel(cx - leaf, leaf) + medal + '<rect x="' + (cx - 1.2) + '" y="' + ltop + '" width="1.2" height="' + (bot - ltop) + '" fill="#000" fill-opacity=".6"/></g>' +
      '<g class="sd-leaf r" clip-path="url(#' + id + 'cr)">' + panel(cx, leaf) + medal + '<rect x="' + cx + '" y="' + ltop + '" width="1.2" height="' + (bot - ltop) + '" fill="#fff" fill-opacity=".1"/></g>' +
      "</g>" +
      // the plaque over it
      '<rect x="' + (cx - plaqueW / 2) + '" y="' + py + '" width="' + plaqueW + '" height="' + (grand ? 40 : 44) + '" rx="8" fill="url(#sd-plaque)" stroke="#000" stroke-opacity=".5"/>' +
      '<rect x="' + (cx - 22) + '" y="' + (py + 7) + '" width="44" height="1.6" rx=".8" fill="#c9a86a" fill-opacity="' + (kind === "locked" ? ".35" : ".9") + '"/>' +
      (kind === "locked" ? "" : '<path d="M' + (cx - 5) + " " + (py + 7.8) + 'l5 -4.2 5 4.2 -5 4.2z" fill="' + fam.glow + '" stroke="#0c1215" stroke-width="1"/>') +
      '<text class="sd-plaque-text" x="' + cx + '" y="' + (py + (grand ? 28 : 30)) + '" text-anchor="middle" fill="' + (kind === "locked" ? "#6f6a5c" : "#ecd9a6") + '">' + name.toUpperCase() + "</text>" +
      '<rect class="sd-hit" x="' + (cx - half - 8) + '" y="' + py + '" width="' + (half * 2 + 16) + '" height="' + (bot - py + 60) + '" fill="transparent"/>' +
      "</g>";
  }
  function sconce(x, y) {
    return '<g class="sd-sconce"><circle cx="' + x + '" cy="' + (y + 30) + '" r="46" fill="url(#sd-warm)"/><rect x="' + (x - 7) + '" y="' + (y - 6) + '" width="14" height="72" rx="6" fill="#0d1417" fill-opacity=".8"/><rect x="' + (x - 2.5) + '" y="' + y + '" width="5" height="60" rx="2.5" fill="#f1dfb4"/></g>';
  }
  function defs(pal) {
    return "<defs>" +
      '<linearGradient id="sd-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + pal.wall0 + '"/><stop offset="1" stop-color="' + pal.wall1 + '"/></linearGradient>' +
      '<linearGradient id="sd-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + pal.rail + '" stop-opacity=".95"/><stop offset=".5" stop-color="' + pal.rail + '" stop-opacity=".25"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>' +
      '<linearGradient id="sd-plaque" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1215"/><stop offset=".8" stop-color="#20272a"/><stop offset="1" stop-color="#4a4334"/></linearGradient>' +
      '<linearGradient id="sd-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e2a4"/><stop offset=".45" stop-color="#d0a652"/><stop offset="1" stop-color="#84601c"/></linearGradient>' +
      '<radialGradient id="sd-warm"><stop offset="0" stop-color="#f3d58a" stop-opacity=".34"/><stop offset="1" stop-color="#f3d58a" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="sd-sideL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#05090b"/><stop offset="1" stop-color="' + pal.trim + '"/></linearGradient>' +
      '<linearGradient id="sd-sideR" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#05090b"/><stop offset="1" stop-color="' + pal.trim + '"/></linearGradient>' +
      '<linearGradient id="sd-shadeL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="sd-shadeR" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="sd-shadeT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>' +
      '<pattern id="sd-damask" width="46" height="64" patternUnits="userSpaceOnUse"><g fill="' + pal.rail + '" fill-opacity=".075"><path d="M23 6c7 8 7 16 0 24c-7-8-7-16 0-24z"/><path d="M0 38c7 8 7 16 0 24c-7-8-7-16 0-24zM46 38c7 8 7 16 0 24c-7-8-7-16 0-24z"/><circle cx="23" cy="44" r="2"/><circle cx="0" cy="12" r="2"/><circle cx="46" cy="12" r="2"/></g></pattern>' +
      '<pattern id="sd-rug" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M13 3L23 13L13 23L3 13Z" fill="none" stroke="#e0b860" stroke-opacity=".2" stroke-width="1.2"/><circle cx="13" cy="13" r="1.6" fill="#e0b860" fill-opacity=".25"/></pattern>' +
      '<filter id="sd-soft" filterUnits="userSpaceOnUse" x="-40" y="-40" width="600" height="1400"><feGaussianBlur stdDeviation="7"/></filter>' +
      "</defs>";
  }
  // a papered wall: cornice with dentils, damask, a dado of panels, the skirting and the shadow it throws
  function wall(pal, h) {
    var x, o = '<rect x="0" y="0" width="' + W + '" height="' + h + '" fill="url(#sd-wall)"/><rect x="0" y="30" width="' + W + '" height="' + (h - 112) + '" fill="url(#sd-damask)"/>';
    o += '<rect x="0" y="0" width="' + W + '" height="30" fill="' + pal.top + '"/><rect x="0" y="30" width="' + W + '" height="1.4" fill="' + pal.rail + '" fill-opacity=".5"/><rect x="0" y="14" width="' + W + '" height="1.2" fill="#fff" fill-opacity=".08"/>';
    for (x = 6; x < W; x += 18) o += '<rect x="' + x + '" y="20" width="9" height="7" fill="' + pal.rail + '" fill-opacity=".16"/>';
    o += '<rect x="0" y="' + (h - 82) + '" width="' + W + '" height="64" fill="#000" fill-opacity=".2"/><rect x="0" y="' + (h - 84) + '" width="' + W + '" height="2.4" fill="' + pal.rail + '" fill-opacity=".45"/>';
    for (x = 22; x < W - 20; x += 80) o += '<rect x="' + (x + 6) + '" y="' + (h - 72) + '" width="68" height="46" rx="2" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="1.5"/><rect x="' + (x + 7) + '" y="' + (h - 71) + '" width="66" height="1" fill="#fff" fill-opacity=".08"/>';
    return o + '<rect x="0" y="' + (h - 18) + '" width="' + W + '" height="18" fill="#000" fill-opacity=".3"/><rect x="0" y="' + (h - 19) + '" width="' + W + '" height="1.6" fill="' + pal.rail + '" fill-opacity=".55"/><rect x="0" y="' + h + '" width="' + W + '" height="46" fill="url(#sd-shadeT)"/>';
  }
  // a runner from the way in to the doors, and a strip along the foot of them
  function carpet(grand) {
    var c = grand ? "#100d08" : "#57161a", e = grand ? "#e0b040" : "#c9a86a";
    var strip = function (x, y, w, h) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '" fill-opacity=".93"/><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="url(#sd-rug)"/>'; };
    return '<rect x="30" y="345" width="460" height="62" fill="#000" fill-opacity=".28"/>' + strip(30, 340, 460, 62) + strip(206, 402, 108, 542) +
      '<path d="M212 944V396H36V346H484V396H308V944" fill="none" stroke="' + e + '" stroke-opacity=".55" stroke-width="2"/><path d="M219 944V403M301 944V403" fill="none" stroke="' + e + '" stroke-opacity=".22" stroke-width="1"/>';
  }
  // above every set: the dark of the ceiling, so the top of the screen is never bare
  function ceiling(pal) { return '<rect x="0" y="-140" width="' + W + '" height="141" fill="' + pal.top + '"/><rect x="0" y="-140" width="' + W + '" height="141" fill="#000" fill-opacity=".45"/><rect x="0" y="-1" width="' + W + '" height="1.4" fill="#fff" fill-opacity=".07"/>'; }
  function sideWalls(h, l, r, top) {
    return '<rect x="0" y="' + top + '" width="' + l + '" height="' + (h - top) + '" fill="url(#sd-sideL)"/><rect x="' + l + '" y="' + top + '" width="1.2" height="' + (h - top) + '" fill="#fff" fill-opacity=".16"/><rect x="' + (l + 1) + '" y="' + top + '" width="40" height="' + (h - top) + '" fill="url(#sd-shadeL)"/>' +
      '<rect x="' + (W - r) + '" y="' + top + '" width="' + r + '" height="' + (h - top) + '" fill="url(#sd-sideR)"/><rect x="' + (W - r - 1.2) + '" y="' + top + '" width="1.2" height="' + (h - top) + '" fill="#fff" fill-opacity=".16"/><rect x="' + (W - r - 41) + '" y="' + top + '" width="40" height="' + (h - top) + '" fill="url(#sd-shadeR)"/>';
  }
  // doors: [{ bay, kind }]; stage: 0..3 picks the wall and floor
  function corridor(doors, stage, grand) {
    var pal = PAL[stage], H = 1000, o = "", used = {};
    o += '<svg xmlns="http://www.w3.org/2000/svg" class="sd-over" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '">' + defs(pal);
    // the back wall, papered; the carpet at its foot
    o += wall(pal, 330) + carpet(grand);
    if (grand) {
      o += sconce(118, 150) + sconce(402, 150) + doorSVG(0, 260, "final", D.KINDS.final.name, true);
    } else {
      o += sconce(178, 168) + sconce(342, 168);
      doors.forEach(function (d, i) { used[d.bay] = true; o += doorSVG(i, BAYS[d.bay], d.kind, D.KINDS[d.kind].name, false); });
      BAYS.forEach(function (cx, b) { if (!used[b]) o += doorSVG("x" + b, cx, "locked", "Locked", false); });
    }
    // side walls, and the wall behind the player with the way in
    o += sideWalls(H, 20, 20, -140) + ceiling(pal);
    o += '<rect x="0" y="944" width="' + W + '" height="56" fill="' + pal.trim + '"/><rect x="0" y="943" width="' + W + '" height="1.4" fill="' + pal.rail + '" fill-opacity=".4"/>' +
      '<path d="M196 1000V962Q196 950 208 950H312Q324 950 324 962V1000Z" fill="#05090b" stroke="' + pal.rail + '" stroke-opacity=".5" stroke-width="2"/><rect x="232" y="968" width="56" height="1.6" rx=".8" fill="#c9a86a" fill-opacity=".8"/>';
    return { svg: own(o + "</svg>"), w: W, h: H, floor: { src: DIR + "rooms/" + pal.floor + ".webp", x: 0, y: 300, w: W, h: 700 }, bays: grand ? [260] : doors.map(function (d) { return BAYS[d.bay]; }), walk: [40, 372, 480, 900], enter: [260, 985], start: [260, 640], pin: true };
  }

  // ---------- the rooms ----------
  // plate: the painted set · staff: who stands in it · stand: where the player does business · walk: where feet may go
  // exit: the way on (a door in the right wall, or the door already painted in the plate)
  var LOOKS = {
    House: { s: 0, h: 5, c: 3, e: 1, m: 0, g: 1, o: 8, t: 3 },
    Croupier: { f: 1, s: 4, h: 0, c: 1, b: 2, m: 1, o: 8, t: 3 },
    Locksmith: { s: 1, h: 8, c: 1, e: 1, m: 0, o: 8, t: 3 },
    Broker: { f: 1, s: 0, h: 13, c: 1, b: 4, m: 2, o: 8, t: 3 },
    Notary: { f: 1, s: 2, h: 11, c: 1, m: 0, o: 8, t: 3 },
    Butler: { s: 0, h: 5, c: 5, e: 1, m: 0, o: 8, t: 3 },
    Dealer: { f: 1, s: 3, h: 2, c: 0, b: 1, m: 2, o: 8, t: 3 },
    Housekeeper: { s: 2, h: 12, c: 6, m: 1, o: 8, t: 3 },
    Banker: { s: 1, h: 6, c: 6, e: 1, m: 0, o: 8, t: 3 },
    Guard: { s: 3, h: 4, c: 2, e: 1, m: 0, o: 8, t: 3 },
    Whisperer: { f: 1, s: 1, h: 14, c: 0, m: 1, o: 8, t: 3 },
  };
  var ROOMS = {
    croupier: { plate: "casino", h: 1000, walls: [46, 30], staff: { name: "Croupier", at: [260, 402] }, stand: [260, 640], enter: [260, 985], walk: [70, 590, 465, 930], exit: { y: 760 } },
    hightable: { plate: "casino", h: 1000, walls: [46, 30], staff: { name: "Dealer", at: [260, 402] }, stand: [260, 640], enter: [260, 985], walk: [70, 590, 465, 930], exit: { y: 760 } },
    locksmith: { plate: "puzzle", h: 1000, walls: [20, 20], staff: { name: "Locksmith", at: [428, 318] }, stand: [260, 770], enter: [260, 985], walk: [40, 640, 480, 930], exit: { y: 820 } },
    broker: { plate: "shop", h: 1000, walls: [20, 20], staff: { name: "Broker", at: [150, 290] }, stand: [250, 500], enter: [260, 985], walk: [200, 430, 480, 930], exit: { y: 640 } },
    people: { plate: "hall", h: 1300, walls: [20, 20], staff: { name: "Notary", at: [112, 640] }, stand: [260, 905], enter: [260, 1285], walk: [40, 860, 480, 1230], exit: { top: [[440, 820], [440, 520], [260, 300], [260, 120]] } },
    ace: { plate: "casino", h: 1000, walls: [46, 30], staff: { name: "Dealer", at: [260, 402] }, stand: [260, 640], enter: [260, 985], walk: [70, 590, 465, 930], exit: { y: 760 } },
    boxes: { plate: "studio", h: 1000, walls: [20, 20], staff: { name: "Banker", at: [112, 764] }, stand: [262, 812], enter: [260, 985], walk: [40, 760, 480, 930], exit: { y: 830 } },
    sticks: { plate: "dungeon", h: 1000, walls: [20, 20], staff: { name: "Butler", at: [392, 598] }, stand: [150, 612], enter: [260, 985], walk: [40, 520, 480, 930], exit: { y: 800 } },
    // the dark room behind a grey door; who or what is in it depends on the surprise
    mystery: { plate: "dungeon", h: 1000, walls: [20, 20], staff: null, stand: [250, 812], enter: [260, 985], walk: [40, 740, 480, 930], exit: { y: 840 } },
    final: { plate: "arena", h: 1127, walls: [20, 20], staff: { name: "GameMaster", at: [424, 842], gm: true }, stand: [236, 880], enter: [260, 1110], walk: [40, 800, 480, 1060], exit: null },
  };
  function roomOf(kind) { return ROOMS[kind] ? kind : "people"; }

  function exitDoor(y) {
    // a door in the right wall, drawn like the estate's own side doors, with a brass arrow beside it
    return '<g class="sd-exit"><path class="sd-exit-light" d="M' + (W - 30) + " " + (y - 70) + "L" + (W - 150) + " " + (y - 40) + "V" + (y + 40) + "L" + (W - 30) + " " + (y + 70) + 'Z" fill="url(#sd-exitglow)"/>' +
      '<rect x="' + (W - 34) + '" y="' + (y - 84) + '" width="40" height="168" rx="10" fill="#070c0e" stroke="url(#sd-rim)" stroke-width="3"/>' +
      '<rect x="' + (W - 27) + '" y="' + (y - 70) + '" width="2" height="140" rx="1" fill="#c9a86a"/>' +
      '<g class="sd-exit-sign" transform="translate(' + (W - 96) + " " + (y - 128) + ')"><rect width="58" height="30" rx="6" fill="url(#sd-plaque)" stroke="#c9a86a" stroke-opacity=".7"/><path d="M16 15h24M32 8l8 7-8 7" fill="none" stroke="#ecd9a6" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></g>' +
      '<rect class="sd-hit" data-exit="1" x="' + (W - 130) + '" y="' + (y - 140) + '" width="130" height="250" fill="transparent"/></g>';
  }
  function prop(src, cx, bottom, w, h, cls) {
    return '<ellipse cx="' + cx + '" cy="' + (bottom - 4) + '" rx="' + (w * 0.42) + '" ry="' + (w * 0.09) + '" fill="#000" fill-opacity=".4"/>' +
      '<image class="' + (cls || "") + '" href="' + DIR + "props/" + src + '.webp" x="' + (cx - w / 2) + '" y="' + (bottom - h) + '" width="' + w + '" height="' + h + '"/>';
  }
  var VAULTS = [104, 260, 416], CASES = [84, 172, 260, 348, 436];
  function overlay(kind, what) {
    var key = roomOf(kind), R = ROOMS[key], pal = PAL[kind === "final" ? 3 : 0], o = "";
    o += '<svg xmlns="http://www.w3.org/2000/svg" class="sd-over" viewBox="0 0 ' + W + " " + R.h + '" width="' + W + '" height="' + R.h + '">' + defs(pal) +
      '<defs><linearGradient id="sd-exitglow" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#f3d58a" stop-opacity=".5"/><stop offset="1" stop-color="#f3d58a" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="sd-case" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b07a3e"/><stop offset="1" stop-color="#5e3a1a"/></linearGradient>' +
      '<radialGradient id="sd-pool"><stop offset="0" stop-color="#f3d58a" stop-opacity=".3"/><stop offset="1" stop-color="#f3d58a" stop-opacity="0"/></radialGradient></defs>';
    o += '<path d="M70 -140H190L360 ' + R.h + "H150Z" + '" fill="#fff" fill-opacity=".03"/><path d="M250 -140H330L470 ' + R.h + "H340Z" + '" fill="#fff" fill-opacity=".022"/>';
    if (R.staff) o += '<circle class="sd-flick" cx="' + R.staff.at[0] + '" cy="' + (R.staff.at[1] - 24) + '" r="170" fill="url(#sd-pool)"/>';
    o += sideWalls(R.h, R.walls[0], R.walls[1], -140) + ceiling(pal);
    if (key === "locksmith") {
      VAULTS.forEach(function (cx, i) {
        o += '<g class="sd-vault" data-vault="' + i + '">' + prop("vault", cx, 606, 116, 145, "sd-vault-img") +
          '<text class="sd-vault-num" x="' + cx + '" y="' + (606 - 145 + 31) + '" text-anchor="middle">' + ["I", "II", "III"][i] + "</text>" +
          '<rect class="sd-hit" x="' + (cx - 66) + '" y="440" width="132" height="190" fill="transparent"/></g>';
      });
    }
    if (key === "people") {
      o += '<circle cx="260" cy="690" r="210" fill="url(#sd-pool)"/>';
      // a small table with the coins on it
      var table = function (cx, cy, coins) {
        var t = '<ellipse cx="' + cx + '" cy="' + (cy + 48) + '" rx="62" ry="13" fill="#000" fill-opacity=".4"/><path d="M' + (cx - 9) + " " + cy + "h18l5 44h-28z" + '" fill="#2a1d14" stroke="#0d0906" stroke-width="2"/>' +
          '<ellipse cx="' + cx + '" cy="' + (cy + 44) + '" rx="30" ry="7" fill="#2a1d14" stroke="#0d0906" stroke-width="2"/><ellipse cx="' + cx + '" cy="' + cy + '" rx="74" ry="22" fill="#3a2518" stroke="#0d0906" stroke-width="2.4"/><ellipse cx="' + cx + '" cy="' + (cy - 3) + '" rx="68" ry="18" fill="#57161a"/><ellipse cx="' + cx + '" cy="' + (cy - 3) + '" rx="68" ry="18" fill="none" stroke="#c9a86a" stroke-opacity=".6" stroke-width="1.5"/>';
        coins.forEach(function (c) { t += '<ellipse cx="' + (cx + c[0]) + '" cy="' + (cy + c[1] + 16) + '" rx="15" ry="4" fill="#000" fill-opacity=".35"/><image href="' + DIR + 'props/coin.webp" x="' + (cx + c[0] - 17) + '" y="' + (cy + c[1] - 19) + '" width="34" height="34"/>'; });
        return t;
      };
      if (kind === "count") o += '<g transform="translate(206 628)"><ellipse cx="54" cy="68" rx="62" ry="10" fill="#000" fill-opacity=".4"/><path d="M4 12Q28 2 54 12Q80 2 104 12V60Q80 50 54 60Q28 50 4 60Z" fill="#efe6cf" stroke="#3a2d18" stroke-width="2"/><path d="M54 12V60" stroke="#3a2d18" stroke-width="1.6"/><path d="M14 24v18M22 23v18M30 22v18M38 22v18M10 38L42 26M66 24v18M74 23v18M82 22v18" stroke="#3a2d18" stroke-width="2" stroke-linecap="round"/></g>';
    }
    // Mystery: one of four surprises (what)
    if (key === "mystery") {
      if (what === "guard") {
        // a pile of coins in the lamp light; the guard dozes beside it
        o += '<circle class="sd-beckon" cx="250" cy="690" r="160" fill="url(#sd-pool)"/><g class="sd-hoard">' + prop("gold", 196, 706, 78, 78) + prop("pot", 262, 724, 104, 104) + prop("gold", 318, 744, 68, 68) + "</g>";
      } else if (what === "scale") {
        // a brass scale: the House sits on the left pan, the player steps up to the right one
        var pan = function (x) {
          return '<path d="M' + x + " 558L" + (x - 32) + " 624M" + x + " 558L" + (x + 32) + ' 624" stroke="#c9a86a" stroke-width="2.4" fill="none"/>' +
            '<path d="M' + (x - 44) + " 624H" + (x + 44) + "Q" + (x + 32) + " 648 " + x + " 648Q" + (x - 32) + " 648 " + (x - 44) + ' 624Z" fill="url(#sd-brass)" stroke="#1b1208" stroke-width="2"/>';
        };
        o += '<circle class="sd-beckon" cx="260" cy="640" r="190" fill="url(#sd-pool)"/><g class="sd-scale"><ellipse cx="260" cy="724" rx="80" ry="13" fill="#000" fill-opacity=".45"/>' +
          '<path d="M220 722H300L290 700H230Z" fill="url(#sd-brass)" stroke="#1b1208" stroke-width="2" stroke-linejoin="round"/><rect x="254" y="560" width="12" height="142" fill="url(#sd-brass)" stroke="#1b1208" stroke-width="2"/>' +
          '<g class="sd-beam"><rect x="144" y="552" width="232" height="10" rx="5" fill="url(#sd-brass)" stroke="#1b1208" stroke-width="2"/>' + pan(160) + pan(360) +
          '<path d="M142 624V604L160 590L178 604V624Z" fill="#b3261e" stroke="#1b1208" stroke-width="2" stroke-linejoin="round"/><rect x="155" y="609" width="10" height="15" fill="#f3d58a" stroke="#1b1208" stroke-width="1.4"/></g>' +
          '<circle cx="260" cy="557" r="10" fill="#f3d58a" stroke="#1b1208" stroke-width="2"/></g>';
      } else if (what === "whisper") {
        // the room is darker, and one corner is lit
        o += '<rect x="0" y="0" width="' + W + '" height="' + R.h + '" fill="#04060a" fill-opacity=".42"/><circle class="sd-flick" cx="398" cy="620" r="150" fill="url(#sd-pool)"/>';
      } else {
        // a satchel somebody dropped
        o += '<circle class="sd-beckon" cx="260" cy="690" r="120" fill="url(#sd-pool)"/><g class="sd-lure">' + prop("bag", 260, 732, 112, 112) + "</g>";
      }
    }
    // Five Boxes: five money cases in a row on the studio floor. What is in each is lettered on it by the page.
    if (key === "boxes") {
      o += '<circle cx="260" cy="520" r="240" fill="url(#sd-pool)"/>';
      CASES.forEach(function (cx, i) {
        o += '<g class="sd-case" data-case="' + i + '"><ellipse cx="' + cx + '" cy="562" rx="35" ry="7" fill="#000" fill-opacity=".45"/>' +
          '<path class="trim" d="M' + (cx - 9) + " 514V507Q" + (cx - 9) + " 501 " + (cx - 3) + " 501H" + (cx + 3) + "Q" + (cx + 9) + " 501 " + (cx + 9) + ' 507V514" fill="none" stroke="#2a1a0c" stroke-width="4" stroke-linecap="round"/>' +
          '<rect class="body" x="' + (cx - 33) + '" y="512" width="66" height="48" rx="6" fill="url(#sd-case)" stroke="#1b1208" stroke-width="2"/>' +
          '<rect class="trim" x="' + (cx - 29) + '" y="516" width="58" height="3" rx="1.5" fill="#fff" fill-opacity=".28"/>' +
          '<rect class="trim" x="' + (cx - 30) + '" y="523" width="7" height="9" rx="2" fill="url(#sd-brass)" stroke="#1b1208"/><rect class="trim" x="' + (cx + 23) + '" y="523" width="7" height="9" rx="2" fill="url(#sd-brass)" stroke="#1b1208"/>' +
          '<rect class="ring" x="' + (cx - 39) + '" y="495" width="78" height="72" rx="10" fill="none" stroke="#f3d58a" stroke-width="3"/>' +
          '<rect class="sd-hit" x="' + (cx - 42) + '" y="488" width="84" height="88" fill="transparent"/></g>';
      });
    }
    // Last Stick: the sticks stand in a row on the dark board (what: how many)
    if (key === "sticks") {
      var count = what || 12, gap = Math.min(22, 330 / count), x0 = 260 - gap * (count - 1) / 2;
      o += '<circle cx="260" cy="320" r="240" fill="url(#sd-pool)"/>';
      for (var s = 0; s < count; s++) {
        var sx = (x0 + gap * s).toFixed(1);
        o += '<g class="sd-stick" data-stick="' + s + '"><rect x="' + (sx - 3.5).toFixed(1) + '" y="262" width="7" height="112" rx="3" fill="#efe2bd" stroke="#1b1208" stroke-width="1.4"/><ellipse cx="' + sx + '" cy="258" rx="6.5" ry="9" fill="#c2372b" stroke="#1b1208" stroke-width="1.4"/><ellipse cx="' + (sx - 1.6).toFixed(1) + '" cy="254.5" rx="1.8" ry="2.8" fill="#fff" fill-opacity=".45"/></g>';
      }
    }
    if (key === "final") o += '<circle class="sd-beckon" cx="280" cy="540" r="190" fill="url(#sd-pool)"/>';
    if (R.exit && R.exit.y) o += exitDoor(R.exit.y);
    if (R.exit && R.exit.top) o += '<rect class="sd-hit" data-exit="1" x="150" y="0" width="220" height="220" fill="transparent"/>';
    return own(o + "</svg>");
  }
  // Trap Tiles: six tiles that all look the same, three on each side of an aisle that runs from the way in to the
  // exit. Nothing is written on a tile until it has been stepped on, so no tile can look like the trap.
  var TILES = [[124, 780], [396, 780], [124, 640], [396, 640], [124, 500], [396, 500]];
  function hall() {
    var pal = PAL[2], H = 1040, o = "";
    o += '<svg xmlns="http://www.w3.org/2000/svg" class="sd-over" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '">' + defs(pal) +
      '<defs><linearGradient id="sd-plateface" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b3526"/><stop offset="1" stop-color="#1d1a12"/></linearGradient>' +
      '<radialGradient id="sd-hole" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#170706"/></radialGradient>' +
      '<radialGradient id="sd-pool"><stop offset="0" stop-color="#f3d58a" stop-opacity=".3"/><stop offset="1" stop-color="#f3d58a" stop-opacity="0"/></radialGradient></defs>';
    o += wall(pal, 330);
    o += sconce(118, 168) + sconce(402, 168) + doorSVG(0, 260, "gallery", "Exit", false);
    // the aisle: a runner of carpet from the way in to the exit
    o += '<rect x="214" y="352" width="92" height="640" fill="#3a1416" fill-opacity=".6"/><rect x="214" y="352" width="92" height="640" fill="url(#sd-rug)"/><rect x="214" y="352" width="2.5" height="640" fill="#c9a86a" fill-opacity=".4"/><rect x="303.5" y="352" width="2.5" height="640" fill="#c9a86a" fill-opacity=".4"/>';
    TILES.forEach(function (t, i) {
      var x = t[0], y = t[1];
      o += '<g class="sd-brassplate" data-plate="' + i + '"><rect class="glow" x="' + (x - 88) + '" y="' + (y - 52) + '" width="176" height="104" rx="16" fill="#f3d58a"/><rect class="glow" x="' + (x - 82) + '" y="' + (y - 46) + '" width="164" height="92" rx="12" fill="#f3d58a"/>' +
        '<rect x="' + (x - 76) + '" y="' + (y - 40) + '" width="152" height="80" rx="8" fill="url(#sd-brass)" stroke="#2a1c05" stroke-width="1.5"/>' +
        '<rect class="face" x="' + (x - 69) + '" y="' + (y - 33) + '" width="138" height="66" rx="5" fill="url(#sd-plateface)" stroke="#000" stroke-opacity=".6"/>' +
        '<rect class="pit" x="' + (x - 69) + '" y="' + (y - 33) + '" width="138" height="66" rx="5" fill="url(#sd-hole)" stroke="#b3261e" stroke-width="3"/>' +
        [[-62, -26], [62, -26], [-62, 26], [62, 26]].map(function (r) { return '<circle cx="' + (x + r[0]) + '" cy="' + (y + r[1]) + '" r="2.2" fill="#c9a86a"/>'; }).join("") +
        '<rect class="sd-hit" x="' + (x - 84) + '" y="' + (y - 48) + '" width="168" height="96" fill="transparent"/></g>';
    });
    o += sideWalls(H, 20, 20, -140) + ceiling(pal);
    o += '<rect x="0" y="984" width="' + W + '" height="56" fill="' + pal.trim + '"/><rect x="0" y="983" width="' + W + '" height="1.4" fill="' + pal.rail + '" fill-opacity=".4"/>' +
      '<rect class="sd-hit" data-exit="1" x="180" y="60" width="160" height="300" fill="transparent"/>';
    return { key: "gallery", svg: own(o + "</svg>"), w: W, h: H, floor: { src: DIR + "rooms/floor-c.webp", x: 0, y: 300, w: W, h: 740 }, staff: { name: "Butler", at: [412, 978] }, stand: [260, 900], enter: [260, 1030], walk: [226, 372, 294, 1000], exit: { top: [[260, 372], [260, 324]] }, tiles: TILES };
  }
  // ---------- the map: a plan of every door, read from the bottom up ----------
  // o: { map, path, floor, at, big, heads, token, routes } · floor -1: not yet through a door
  // Each door is its badge with its name under it. The badge's colour is the risk. The player's own way so far is
  // a red line; the doors they may open next are ringed and tagged NEXT. Lines and doors carry data-a / data-b /
  // data-node / data-kind, so the page can light up where a door leads.
  // the plan is as tall as the game is long: the last door at the top, a row every 61, the start at the foot
  var INK = "#2e2010", RED = "#b3261e", CW = 340, ROW = 61, Y0 = 157 + ROW * (D.FLOORS - 1), CH = Y0 + 104;
  var WASH = { gold: "#d1941c", green: "#2f8a4f", blue: "#2e62b8", red: "#b3261e", mystery: "#8a8473", final: "#c9971f" };
  function chartXY(map, f, d, big) {
    var x = 190, y = Y0 + 60;
    if (f >= D.FLOORS) y = 72;
    else if (f >= 0) { x = 64 + 252 * (map.floors[f].length === 3 ? [0.17, 0.5, 0.83][d] : [0.06, 0.355, 0.645, 0.94][d]); y = Y0 - ROW * f; }
    return big ? [x, y] : [x * 76 / CW, y * 100 / CH];
  }
  function chart(o) {
    var big = !!o.big, m = o.map, W = big ? CW : 76, H = big ? CH : 100, out = "", path = o.path || [], here = o.floor >= 0 && o.floor <= D.FLOORS;
    var xy = function (f, d) { return chartXY(m, f, d, big); }, n1 = function (v) { return v.toFixed(1); };
    var rr = D.rng(D.hash("page:" + m.seed)), PAD = big ? 23 : 3.4;
    // the doors still in reach from where the player stands
    var open = {}, next = {};
    (function walk(f, d) {
      var up = f >= D.FLOORS - 1 ? [] : D.reach(m, f, d);
      up.forEach(function (u) { if (!open[(f + 1) + "," + u]) { open[(f + 1) + "," + u] = true; walk(f + 1, u); } });
    })(o.floor < 0 ? -1 : Math.min(o.floor, D.FLOORS - 1), o.at);
    if (o.floor < D.FLOORS - 1) D.reach(m, o.floor, o.at).forEach(function (u) { next[(o.floor + 1) + "," + u] = true; });
    var lastNext = o.floor === D.FLOORS - 1;
    var edge = function (a, b, cls, pad, ka, kb) {
      var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
      return '<path class="' + cls + '"' + (ka ? ' data-a="' + ka + '" data-b="' + kb + '"' : "") + ' d="M' + n1(a[0] + ux * pad) + " " + n1(a[1] + uy * pad) + "L" + n1(b[0] - ux * pad) + " " + n1(b[1] - uy * pad) + '"/>';
    };
    out += '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + " " + H + '" class="sd-chart' + (big ? " big" : " small") + '" aria-hidden="true">';
    // the page
    var pts = [], q = big ? 13 : 100, e = big ? 2.2 : 0, k;
    for (k = 0; k <= W; k += q) pts.push([k, 3 + rr() * e]);
    for (k = q; k <= H; k += q) pts.push([W - 3 - rr() * e, k]);
    for (k = W - q; k >= 0; k -= q) pts.push([k, H - 3 - rr() * e]);
    for (k = H - q; k > 0; k -= q) pts.push([3 + rr() * e, k]);
    var page = big ? "M" + pts.map(function (p) { return n1(p[0]) + " " + n1(p[1]); }).join("L") + "Z" : "M1 1H" + (W - 1) + "V" + (H - 1) + "H1Z";
    out += "<defs>" +
      '<linearGradient id="sd-parch" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f5e9c8"/><stop offset=".55" stop-color="#ead9ad"/><stop offset="1" stop-color="#d8c08c"/></linearGradient>' +
      '<radialGradient id="sd-burn" cx=".5" cy=".5" r=".8"><stop offset=".62" stop-color="#5a3a12" stop-opacity="0"/><stop offset="1" stop-color="#3f2606" stop-opacity=".5"/></radialGradient>' +
      (big ? '<filter id="sd-grain" filterUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '"><feTurbulence type="fractalNoise" baseFrequency=".032 .05" numOctaves="4" seed="' + (D.hash("grain:" + m.seed) % 90) + '" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .36  0 0 0 0 .23  0 0 0 0 .08  0 0 0 .9 -.4" result="st"/><feComposite in="st" in2="SourceGraphic" operator="in"/></filter>' +
        '<radialGradient id="sd-nodeglow"><stop offset=".45" stop-color="#fff3bf" stop-opacity=".95"/><stop offset="1" stop-color="#fff3bf" stop-opacity="0"/></radialGradient>' : "") +
      "</defs>" +
      '<path d="' + page + '" fill="url(#sd-parch)"/>' + (big ? '<path d="' + page + '" fill="#000" filter="url(#sd-grain)"/>' : "") + '<path d="' + page + '" fill="url(#sd-burn)"/>';
    var gate = xy(-1, 0), top = xy(D.FLOORS, 0);
    if (big) {
      // the rows: a faint band under every other one, and "Door 1", "Door 2"... down the left
      for (var fl = 0; fl <= D.FLOORS; fl++) {
        var yy = fl === D.FLOORS ? top[1] : Y0 - ROW * fl;
        if (fl < D.FLOORS && fl % 2 === 0) out += '<rect x="40" y="' + (yy - 30) + '" width="' + (W - 52) + '" height="' + ROW + '" rx="10" fill="#5a3a12" fill-opacity=".08"/>';
        out += fl === D.FLOORS ? '<text class="ct-row" x="22" y="' + n1(yy - 5) + '" text-anchor="middle">LAST</text><text class="ct-row" x="22" y="' + n1(yy + 5) + '" text-anchor="middle">DOOR</text>'
          : '<text class="ct-row" x="22" y="' + n1(yy - 5) + '" text-anchor="middle">DOOR</text><text class="ct-rown" x="22" y="' + n1(yy + 9) + '" text-anchor="middle">' + (fl + 1) + "</text>";
      }
    }
    // every way through
    m.floors[0].forEach(function (_, d) { out += edge(gate, xy(0, d), "ce" + (o.floor >= 0 ? " far" : " nx"), big ? 19 : 3, "-1,0", "0," + d); });
    for (var f = 0; f < D.FLOORS; f++) m.floors[f].forEach(function (_, d) {
      var live = o.floor < 0 || open[f + "," + d] || (f === o.floor && d === o.at);
      (f === D.FLOORS - 1 ? [0] : D.reach(m, f, d)).forEach(function (u) {
        var isNext = f === o.floor && d === o.at;
        out += edge(xy(f, d), xy(f + 1, u), "ce" + (isNext ? " nx" : live && f >= o.floor ? "" : " far"), f === D.FLOORS - 1 && big ? 29 : PAD, f + "," + d, (f + 1) + "," + u);
      });
    });
    // the way walked so far, in red
    if (path.length) out += edge(gate, xy(0, path[0]), "cw", big ? 19 : 3);
    for (var i = 0; i < path.length; i++) {
      var to = i + 1 < path.length ? xy(i + 1, path[i + 1]) : o.floor >= D.FLOORS ? top : null;
      if (to) out += edge(xy(i, path[i]), to, "cw", PAD);
    }
    // routes drawn for the explainer
    (o.routes || []).forEach(function (route, ri) {
      var d = "M" + n1(gate[0]) + " " + n1(gate[1]);
      route.forEach(function (dd, ff) { var p = xy(ff, dd); d += "L" + n1(p[0]) + " " + n1(p[1]); });
      out += '<path class="sd-route r' + ri + '" pathLength="1" d="' + d + "L" + n1(top[0]) + " " + n1(top[1]) + '"/>';
    });
    // the doors
    var pill = function (x, y, word, w) { return '<g class="nxt"><rect x="' + n1(x - w / 2) + '" y="' + n1(y - 6.5) + '" width="' + w + '" height="11.5" rx="5.7" fill="' + RED + '" stroke="#fff3d8" stroke-width=".9"/><text class="ct-next" x="' + n1(x) + '" y="' + n1(y + 2.2) + '" text-anchor="middle">' + word + "</text></g>"; };
    var node = function (f, d, kind) {
      var p = xy(f, d), K = D.KINDS[kind], been = f < path.length && path[f] === d, cur = here && f === o.floor && d === o.at, key = f + "," + d, last = f === D.FLOORS;
      var nx = last ? lastNext : !!next[key], far = !(been || cur || nx || o.floor < 0 || open[key] || last);
      if (!big) return '<circle cx="' + n1(p[0]) + '" cy="' + n1(p[1]) + '" r="' + (last ? 4.4 : 2.9) + '" fill="' + (last ? "#e0b040" : ENAMEL[K.family]) + '"' + (far ? ' fill-opacity=".3"' : "") + ' stroke="' + (been || cur ? RED : INK) + '" stroke-width="' + (been || cur ? 1.7 : 0.8) + '"' + (far ? ' stroke-opacity=".3"' : "") + "/>" + (cur ? '<circle cx="' + n1(p[0]) + '" cy="' + n1(p[1]) + '" r="5.6" fill="none" stroke="' + RED + '" stroke-width="1.4"/>' : "");
      var r = last ? 26 : 19, g = '<g class="cn' + (been ? " been" : "") + (cur ? " cur" : "") + (nx ? " nx" : "") + (far ? " far" : "") + '" data-node="' + key + '" data-kind="' + kind + '" transform="translate(' + n1(p[0]) + " " + n1(p[1]) + ')">';
      if (last) g += '<g stroke="' + INK + '" stroke-opacity=".45" stroke-width="1.2" stroke-linecap="round">' + [-75, -50, -25, 0, 25, 50, 75].map(function (a) { var c = Math.cos((a - 90) * Math.PI / 180), s2 = Math.sin((a - 90) * Math.PI / 180); return '<path d="M' + n1(c * 31) + " " + n1(s2 * 31) + "L" + n1(c * (a % 50 ? 36 : 40)) + " " + n1(s2 * (a % 50 ? 36 : 40)) + '"/>'; }).join("") + "</g>";
      if (nx) g += '<circle class="glow" r="' + (r + 9) + '" fill="url(#sd-nodeglow)"/>';
      g += '<ellipse cx="1.5" cy="' + (r + 1.5) + '" rx="' + (r * 0.8) + '" ry="3.2" fill="#000" fill-opacity=".2"/><g transform="translate(' + -r + " " + -r + ") scale(" + (r / 24).toFixed(3) + ')">' + emblemG(kind) + "</g>";
      if (been || cur) g += '<circle class="ring" r="' + (r + 3.5) + '" fill="none" stroke="' + RED + '" stroke-width="2.6"/>';
      if (nx) g += '<circle class="beck" r="' + (r + 5) + '" fill="none" stroke="' + RED + '" stroke-width="2" stroke-dasharray="3.5 4.5"/>' + pill(-(r - 4), -(r - 1), "NEXT", 27);
      g += '<text class="ct-tag' + (last ? " last" : "") + '" y="' + (r + 12.5) + '" text-anchor="middle">' + K.name + "</text>" + (last ? '<text class="ct-sub" y="' + (r + 22.5) + '" text-anchor="middle">a key worth 15 coins</text>' : "");
      if (o.heads && K.shared) g += '<circle cx="17" cy="-15" r="8.5" fill="' + INK + '" stroke="#f0e1ba" stroke-width="1"/><text class="ct-head" x="17" y="-11.2" text-anchor="middle">' + (o.heads[key] || 0) + "</text>";
      return g + '<circle r="' + (r + 9) + '" fill="transparent"/></g>';
    };
    m.floors.forEach(function (doors, f2) { doors.forEach(function (door, d) { out += node(f2, d, door.kind); }); });
    out += node(D.FLOORS, 0, "final");
    if (big) {
      // the start, at the foot of the page
      out += '<g transform="translate(' + n1(gate[0]) + " " + n1(gate[1]) + ')"><path d="M-22 13H22V17H-22Z" fill="' + INK + '" fill-opacity=".5"/><path d="M-14 13V-3Q-14 -15 0 -15Q14 -15 14 -3V13Z" fill="#3a2a12" stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round"/><path d="M-9.5 13V-2.5Q-9.5 -10.5 0 -10.5Q9.5 -10.5 9.5 -2.5V13Z" fill="#f3d58a" fill-opacity=".55"/><path d="M0 -10.5V13" stroke="' + INK + '" stroke-opacity=".5" stroke-width="1"/><text class="ct-gate" y="29" text-anchor="middle">START</text></g>';
      // where the player is: their own face, with YOU under it
      if (o.token) {
        var at = o.floor < 0 ? gate : xy(Math.min(o.floor, D.FLOORS), o.floor >= D.FLOORS ? 0 : o.at), side = at[0] > W - 80 ? -1 : 1, tx = at[0] + side * (o.floor >= D.FLOORS ? 46 : 38), ty = at[1] - 7;
        out += '<g class="ct-token"><circle cx="' + n1(tx) + '" cy="' + n1(ty) + '" r="15" fill="#15110a" stroke="' + RED + '" stroke-width="2.6"/>' +
          o.token.replace("<svg ", '<svg x="' + n1(tx - 13) + '" y="' + n1(ty - 13) + '" width="26" height="26" ') + pill(tx, ty + 19, "YOU", 24) + "</g>";
      }
    }
    return own(out + "</svg>");
  }

  // ---------- the Parlour: a drawn set. A fire in the back wall, two chairs, a rug, tea ----------
  function parlour() {
    var pal = PAL[1], H = 1000, o = "", chair = function (x, y, flip) {
      return '<g transform="translate(' + x + " " + y + ") scale(" + (flip ? -1 : 1) + ' 1)"><ellipse cx="0" cy="44" rx="52" ry="12" fill="#000" fill-opacity=".35"/><path d="M-44 -34Q-46 -58 -18 -58H18Q46 -58 44 -34V30Q44 42 32 42H-32Q-44 42 -44 30Z" fill="#6d2026" stroke="#1b0c0d" stroke-width="2.4"/><path d="M-30 -16H30V26Q30 32 24 32H-24Q-30 32 -30 26Z" fill="#8a2c33" stroke="#1b0c0d" stroke-width="2"/><path d="M-44 -8H-28V34H-44ZM28 -8H44V34H28Z" fill="#591a1f" stroke="#1b0c0d" stroke-width="2"/><path d="M-22 -48H22" stroke="#fff" stroke-opacity=".16" stroke-width="3" stroke-linecap="round"/><circle cx="-12" cy="-34" r="2.2" fill="#c9a86a"/><circle cx="12" cy="-34" r="2.2" fill="#c9a86a"/></g>';
    };
    o += '<svg xmlns="http://www.w3.org/2000/svg" class="sd-over" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '">' + defs(pal) +
      '<defs><radialGradient id="sd-fire" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffb347" stop-opacity=".55"/><stop offset=".5" stop-color="#ff8c2b" stop-opacity=".18"/><stop offset="1" stop-color="#ff8c2b" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="sd-exitglow" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#f3d58a" stop-opacity=".5"/><stop offset="1" stop-color="#f3d58a" stop-opacity="0"/></linearGradient>' +
      '<radialGradient id="sd-rugg" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#7d2a2e"/><stop offset="1" stop-color="#4a1418"/></radialGradient></defs>';
    o += wall(pal, 330) + sconce(84, 150) + sconce(436, 150);
    // the chimney breast, the mantel, the hearth and its fire; a mirror over it
    o += '<rect x="168" y="14" width="184" height="316" fill="#000" fill-opacity=".22"/><rect x="204" y="52" width="112" height="88" rx="6" fill="#0c1215" stroke="url(#sd-brass)" stroke-width="5"/><path d="M212 132L300 60" stroke="#fff" stroke-opacity=".1" stroke-width="14"/>' +
      '<rect x="160" y="160" width="200" height="18" rx="3" fill="#2a1d14" stroke="#0d0906" stroke-width="2"/><rect x="160" y="160" width="200" height="3" fill="#fff" fill-opacity=".14"/>' +
      '<rect x="176" y="178" width="168" height="152" fill="#3a2a20" stroke="#0d0906" stroke-width="2"/><path d="M204 330V236Q204 204 260 204Q316 204 316 236V330Z" fill="#070504" stroke="#0d0906" stroke-width="2"/>' +
      '<g class="sd-flames"><path class="f1" d="M260 232C276 256 296 268 296 298C296 318 280 330 260 330S224 318 224 298C224 280 236 272 242 258C246 270 252 272 254 278C256 262 254 248 260 232Z" fill="#f2792b"/><path class="f2" d="M260 268C270 282 280 290 280 306C280 320 271 330 260 330S240 320 240 306C240 294 252 286 260 268Z" fill="#ffc24a"/><path class="f3" d="M260 296C265 304 270 308 270 316C270 324 266 330 260 330S250 324 250 316C250 310 256 306 260 296Z" fill="#fff0b0"/></g>' +
      '<path d="M222 330L236 318H284L298 330Z" fill="#2a1a10"/><candle/>'.replace("<candle/>", '<rect x="182" y="140" width="8" height="20" fill="#efe6cf"/><circle class="sd-candle" cx="186" cy="134" r="5" fill="#ffd27a"/><rect x="330" y="140" width="8" height="20" fill="#efe6cf"/><circle class="sd-candle" cx="334" cy="134" r="5" fill="#ffd27a"/>');
    // firelight on the floor, the rug, the chairs, the tea table
    o += '<ellipse class="sd-firelight" cx="260" cy="470" rx="290" ry="250" fill="url(#sd-fire)"/>' +
      '<ellipse cx="260" cy="560" rx="186" ry="118" fill="url(#sd-rugg)" stroke="#c9a86a" stroke-opacity=".55" stroke-width="3"/><ellipse cx="260" cy="560" rx="160" ry="98" fill="none" stroke="#c9a86a" stroke-opacity=".35" stroke-width="1.5" stroke-dasharray="6 6"/><ellipse cx="260" cy="560" rx="70" ry="42" fill="none" stroke="#c9a86a" stroke-opacity=".3" stroke-width="1.5"/>' +
      chair(118, 478, false) + chair(402, 478, true) +
      '<ellipse cx="260" cy="470" rx="34" ry="9" fill="#000" fill-opacity=".35"/><ellipse cx="260" cy="450" rx="36" ry="20" fill="#3a2518" stroke="#0d0906" stroke-width="2"/><ellipse cx="260" cy="447" rx="30" ry="15" fill="#4c3221"/>' +
      '<ellipse cx="254" cy="444" rx="11" ry="8" fill="#efe6cf" stroke="#1b1208" stroke-width="1.6"/><path d="M264 442q8-2 8 3" fill="none" stroke="#1b1208" stroke-width="1.8" stroke-linecap="round"/><circle cx="254" cy="437" r="2.4" fill="#c9a86a" stroke="#1b1208" stroke-width="1"/><ellipse cx="276" cy="452" rx="6" ry="3.6" fill="#efe6cf" stroke="#1b1208" stroke-width="1.3"/>' +
      '<path class="sd-steam" d="M252 430q-4-7 0-13t0-13" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="2" stroke-linecap="round"/>';
    o += sideWalls(H, 20, 20, -140) + ceiling(pal) + exitDoor(700);
    o += '<rect x="0" y="944" width="' + W + '" height="56" fill="' + pal.trim + '"/><rect x="0" y="943" width="' + W + '" height="1.4" fill="' + pal.rail + '" fill-opacity=".4"/>';
    return { key: "parlour", svg: own(o + "</svg>"), w: W, h: H, floor: { src: DIR + "rooms/floor-b.webp", x: 0, y: 300, w: W, h: 700 }, staff: { name: "Housekeeper", at: [372, 392] }, stand: [260, 640], enter: [260, 985], walk: [40, 372, 480, 930], exit: { y: 700 } };
  }

  function room(kind, what) {
    if (kind === "gallery") return hall();
    if (kind === "parlour") return parlour();
    var key = roomOf(kind), R = ROOMS[key];
    if (kind === "mystery") {
      // who is in the room, and how they look: the guard dozes, the Whisperer keeps to the dark
      var cast = { guard: { name: "Guard", at: [398, 716], mood: "asleep" }, whisper: { name: "Whisperer", at: [398, 664], mood: "shade" } }[what] || null;
      return { key: key, what: what, svg: overlay(kind, what), w: W, h: R.h, plate: DIR + "rooms/" + R.plate + ".webp", staff: cast, stand: what === "scale" ? [350, 728] : R.stand, enter: R.enter, walk: R.walk, exit: R.exit, cases: null };
    }
    return { key: key, svg: overlay(kind, what), w: W, h: R.h, plate: DIR + "rooms/" + R.plate + ".webp", staff: R.staff, stand: R.stand, enter: R.enter, walk: R.walk, exit: R.exit, cases: key === "boxes" ? CASES : null };
  }

  root.DP_DOORS_ART = { W: W, FAM: FAM, LOOKS: LOOKS, VAULTS: VAULTS, CASES: CASES, INK: INK, WASH: WASH, ENAMEL: ENAMEL, sigil: sigil, icon: icon, emblem: emblem, emblemG: emblemG, corridor: corridor, room: room, chart: chart, DIR: DIR };
})(window);
