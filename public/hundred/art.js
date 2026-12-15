// The Hundred: the vault and the gold, drawn in the house manner of Dark Post's vaults (graphite steel, brass, chrome bolts,
// soft light), with Wick's cold blue for its beacon. Pure SVG strings; the page decides where they go and how they move.
(function (root) {
  "use strict";
  var DEFS = '<defs>' +
    '<linearGradient id="wk-steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5f666e"/><stop offset=".34" stop-color="#2a2f35"/><stop offset="1" stop-color="#0c0e11"/></linearGradient>' +
    '<radialGradient id="wk-door" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#717a83"/><stop offset=".44" stop-color="#2d3339"/><stop offset="1" stop-color="#0d1013"/></radialGradient>' +
    '<radialGradient id="wk-inner" cx=".5" cy=".8" r=".85"><stop offset="0" stop-color="#E0B040" stop-opacity=".9"/><stop offset=".45" stop-color="#3a2706"/><stop offset="1" stop-color="#000"/></radialGradient>' +
    '<linearGradient id="wk-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F7E3A0"/><stop offset=".45" stop-color="#C99A3B"/><stop offset="1" stop-color="#6b4a12"/></linearGradient>' +
    '<linearGradient id="wk-brassV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F7E3A0"/><stop offset=".5" stop-color="#D2A548"/><stop offset="1" stop-color="#7a5414"/></linearGradient>' +
    '<radialGradient id="wk-chrome" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#c9d1d8"/><stop offset=".8" stop-color="#5d666e"/><stop offset="1" stop-color="#2a3036"/></radialGradient>' +
    '<linearGradient id="wk-chromeL" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f7fa"/><stop offset=".5" stop-color="#8d979f"/><stop offset="1" stop-color="#e2e7eb"/></linearGradient>' +
    '<radialGradient id="wk-rivet" cx=".35" cy=".3"><stop offset="0" stop-color="#f6e7b8"/><stop offset=".6" stop-color="#a7843a"/><stop offset="1" stop-color="#4a3510"/></radialGradient>' +
    '<radialGradient id="wk-spec" cx=".5" cy=".5"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
    '<filter id="wk-neon" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
    '<linearGradient id="wk-igF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE9A8"/><stop offset=".45" stop-color="#E0B040"/><stop offset="1" stop-color="#8A5F14"/></linearGradient>' +
    '<linearGradient id="wk-igT" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#F7E3A0"/><stop offset=".5" stop-color="#FFF6D6"/><stop offset="1" stop-color="#E8C46A"/></linearGradient>' +
    '<linearGradient id="wk-igD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a4318"/><stop offset="1" stop-color="#241904"/></linearGradient>' +
    '<symbol id="wk-ingot" viewBox="0 0 40 18"><path d="M3 6.500h34L40 18H0z" fill="url(#wk-igF)"/><path d="M7.500 0h25l4.500 6.500H3z" fill="url(#wk-igT)"/><path d="M3 6.500h34" stroke="#fff8dc" stroke-opacity=".8" stroke-width=".8"/><path d="M14 11.500h12" stroke="#7a5414" stroke-opacity=".55" stroke-width="1.2" stroke-linecap="round"/></symbol>' +
    '<symbol id="wk-ingotD" viewBox="0 0 40 18"><path d="M3 6.500h34L40 18H0z" fill="url(#wk-igD)"/><path d="M7.500 0h25l4.500 6.500H3z" fill="#4c3a14"/><path d="M3 6.500h34" stroke="#8a6a2a" stroke-opacity=".5" stroke-width=".8"/></symbol>' +
    '</defs>';
  function rivet(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + (r || 4.2) + '" fill="url(#wk-rivet)" stroke="#2a1d08" stroke-width=".8"/>'; }
  // the wall, nameplate, beacon, plinth and the chamber behind the door (400 x 460). `pile` is drawn inside the chamber.
  function frame(pile) {
    var rv = "", x, y;
    for (x = 46; x <= 354; x += 38.5) rv += rivet(x.toFixed(1), 70) + rivet(x.toFixed(1), 404);
    for (y = 108; y <= 368; y += 37) rv += rivet(38, y) + rivet(362, y);
    return '<rect x="16" y="432" width="368" height="24" rx="6" fill="#111416" stroke="#000" stroke-width="2"/><rect x="30" y="418" width="340" height="18" rx="4" fill="url(#wk-brassV)" stroke="#4a3510"/>' +
      '<rect x="20" y="46" width="360" height="378" rx="24" fill="url(#wk-steel)" stroke="#020304" stroke-width="3"/>' +
      '<rect x="27" y="53" width="346" height="364" rx="19" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="2"/><rect x="31" y="57" width="338" height="356" rx="17" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2"/>' +
      '<rect class="wk-neon" x="38" y="64" width="324" height="342" rx="15" fill="none" stroke="#5cc8ff" stroke-opacity=".75" stroke-width="2.5" filter="url(#wk-neon)"/>' + rv +
      '<circle cx="200" cy="255" r="156" fill="#000" opacity=".45"/><circle cx="200" cy="255" r="149" fill="url(#wk-steel)" stroke="#020304" stroke-width="2"/><circle cx="200" cy="255" r="146" fill="none" stroke="url(#wk-brass)" stroke-width="7"/>' +
      '<clipPath id="wk-hole"><circle cx="200" cy="255" r="140"/></clipPath><g clip-path="url(#wk-hole)"><circle cx="200" cy="255" r="140" fill="url(#wk-inner)"/>' +
      '<circle cx="200" cy="262" r="118" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="4"/><circle cx="200" cy="270" r="96" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="3"/>' +
      '<path d="M78 334H322" stroke="#000" stroke-opacity=".65" stroke-width="6"/><path d="M78 337H322" stroke="#E0B040" stroke-opacity=".25" stroke-width="1.5"/>' + (pile || "") + '</g>' +
      '<rect x="336" y="204" width="40" height="104" rx="9" fill="url(#wk-steel)" stroke="#020304" stroke-width="2"/><rect x="346" y="196" width="20" height="120" rx="6" fill="url(#wk-chromeL)" stroke="#2a3036"/>' + rivet(356, 214, 3.5) + rivet(356, 298, 3.5) +
      '<rect x="120" y="70" width="160" height="38" rx="6" fill="url(#wk-brassV)" stroke="#4a3510" stroke-width="1.5"/><rect x="125" y="75" width="150" height="28" rx="4" fill="none" stroke="#fff3c9" stroke-opacity=".5"/>' +
      '<text x="200" y="97" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="24" letter-spacing="7" fill="#3b2a0e">WICK</text>' +
      '<rect x="176" y="26" width="48" height="24" rx="6" fill="#1b2022" stroke="#000" stroke-width="1.5"/><ellipse class="wk-beacon" cx="200" cy="26" rx="20" ry="15" fill="#5cc8ff" filter="url(#wk-neon)"/><ellipse cx="194" cy="21" rx="7" ry="4" fill="#fff" opacity=".75"/>';
  }
  // the door, in its own 320 x 320 box centred on the hole: bolts, brass rim, grooves, dial, five-spoke wheel, shine
  function door() {
    var bolts = "", brush = "", rv = "", ticks = "", spokes = "", i, a, r, x1, y1, x3, y3;
    for (i = 0; i < 14; i++) bolts += '<g transform="rotate(' + ((i * 360) / 14 + 12.8).toFixed(1) + ' 160 160)"><rect class="wk-bolt" x="152" y="6" width="16" height="30" rx="5" fill="url(#wk-chromeL)" stroke="#20262b" stroke-width="1.2"/></g>';
    for (r = 8; r < 138; r += 4) brush += '<circle cx="160" cy="160" r="' + r + '" fill="none" stroke="' + (r % 8 ? "#fff" : "#000") + '" stroke-opacity="' + (r % 8 ? 0.035 : 0.06) + '"/>';
    for (i = 0; i < 24; i++) { a = (i / 24) * Math.PI * 2; rv += rivet((160 + Math.cos(a) * 121).toFixed(1), (160 + Math.sin(a) * 121).toFixed(1), 3.6); }
    for (i = 0; i < 20; i++) ticks += '<path d="M160 ' + (i % 5 ? 52 : 50) + 'V55" stroke="#1b1f22" stroke-width="1.2" transform="rotate(' + i * 18 + ' 160 66)"/>';
    for (i = 0; i < 5; i++) { a = (i / 5) * Math.PI * 2 - Math.PI / 2; x1 = (160 + Math.cos(a) * 18).toFixed(1); y1 = (160 + Math.sin(a) * 18).toFixed(1); x3 = (160 + Math.cos(a) * 70).toFixed(1); y3 = (160 + Math.sin(a) * 70).toFixed(1);
      spokes += '<path d="M' + x1 + " " + y1 + "L" + x3 + " " + y3 + '" stroke="#20262b" stroke-width="12" stroke-linecap="round"/><path d="M' + x1 + " " + y1 + "L" + x3 + " " + y3 + '" stroke="url(#wk-chromeL)" stroke-width="8" stroke-linecap="round"/><circle cx="' + x3 + '" cy="' + y3 + '" r="8.5" fill="url(#wk-brassV)" stroke="#4a3510" stroke-width="1.2"/>'; }
    return '<circle cx="166" cy="168" r="142" fill="#000" opacity=".5"/>' + bolts + '<circle cx="160" cy="160" r="139" fill="url(#wk-door)" stroke="#020304" stroke-width="3"/>' + brush +
      '<circle cx="160" cy="160" r="133" fill="none" stroke="url(#wk-brass)" stroke-width="6"/><circle cx="160" cy="160" r="129" fill="none" stroke="#000" stroke-opacity=".4" stroke-width="2"/>' + rv +
      '<circle cx="160" cy="160" r="108" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="3"/><circle cx="160" cy="160" r="106" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="1.5"/>' +
      '<circle cx="160" cy="160" r="88" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2"/>' +
      '<circle cx="160" cy="66" r="17" fill="url(#wk-chrome)" stroke="#20262b" stroke-width="1.5"/>' + ticks + '<circle cx="160" cy="66" r="7" fill="#20262b"/><path d="M160 66V54" stroke="#5cc8ff" stroke-width="2" stroke-linecap="round"/>' +
      '<g class="wk-wheel"><circle cx="160" cy="160" r="70" fill="none" stroke="#20262b" stroke-width="13"/><circle cx="160" cy="160" r="70" fill="none" stroke="url(#wk-chromeL)" stroke-width="9"/>' + spokes +
      '<circle cx="160" cy="160" r="24" fill="url(#wk-chrome)" stroke="#20262b" stroke-width="2"/><circle cx="160" cy="160" r="11" fill="url(#wk-brassV)" stroke="#4a3510"/></g>' +
      '<ellipse cx="112" cy="98" rx="92" ry="58" fill="url(#wk-spec)" transform="rotate(-32 112 98)"/>';
  }
  // 100 ingots as a stepped pile on the chamber floor, top rows first so "taking n" lights the top n. Returns [svg, order].
  function pile(n) {
    var rows = [12, 12, 11, 11, 10, 10, 9, 9, 8, 8], out = "", k = 0, i, j, y, x0, w = 19, h = 8.6, cnt = 0, list = [], tot = 0;
    rows.forEach(function (c) { tot += c; }); // 100
    for (i = rows.length - 1; i >= 0; i--) { y = 332 - (i + 1) * (h - 0.8); x0 = 200 - (rows[i] * w) / 2; for (j = 0; j < rows[i]; j++) list.push([x0 + j * w, y]); } // top row first
    for (k = list.length - 1; k >= 0; k--) out += '<use class="ig" data-k="' + k + '" href="#wk-ingot" x="' + list[k][0].toFixed(1) + '" y="' + list[k][1].toFixed(1) + '" width="' + w + '" height="' + (h + 1) + '"/>';
    return out;
  }
  function vault(withDoor, pileN) { // a whole vault, closed (door on) or open (pile shown), as one SVG
    return '<svg class="wk-vault" viewBox="0 0 400 460" aria-hidden="true">' + frame(pile(pileN == null ? 100 : pileN)) + (withDoor ? '<g class="wk-doorg" transform="translate(40 95)">' + door() + "</g>" : "") + "</svg>";
  }
  function doorOnly() { return '<svg viewBox="0 0 320 320" aria-hidden="true">' + door() + "</svg>"; }
  // a stack of ingots for the count: one ingot drawn per 4 bars, bricked in rows of 2 and 1
  function stack(bars) {
    var n = Math.ceil(bars / 4), out = "", i, row, y, x, H = 9;
    for (i = 0; i < n; i++) { row = Math.floor(i / 2); y = 124 - (row + 1) * (H - 0.5); x = i % 2 ? 26 : 2; if (i === n - 1 && n % 2) x = 14; out += '<use href="#wk-ingot" x="' + x + '" y="' + y.toFixed(1) + '" width="22" height="' + H + '"/>'; }
    return '<svg class="wk-stack" viewBox="0 0 50 125" preserveAspectRatio="xMidYMax meet" aria-hidden="true">' + out + "</svg>";
  }
  function ingot(cls) { return '<svg class="' + (cls || "") + '" viewBox="0 0 40 18" aria-hidden="true"><use href="#wk-ingot" width="40" height="18"/></svg>'; }
  // ---------- medals for the tree: brass rim, enamel by branch, a raised emblem ----------
  var MDEFS = '<radialGradient id="md-rim" cx=".35" cy=".25" r=".9"><stop offset="0" stop-color="#FFF1C2"/><stop offset=".35" stop-color="#E0B040"/><stop offset=".75" stop-color="#8A5F14"/><stop offset="1" stop-color="#4a3208"/></radialGradient>' +
    '<radialGradient id="md-g" cx=".4" cy=".3" r=".85"><stop offset="0" stop-color="#3f8a5c"/><stop offset=".55" stop-color="#174a2c"/><stop offset="1" stop-color="#06180d"/></radialGradient>' +
    '<radialGradient id="md-s" cx=".4" cy=".3" r=".85"><stop offset="0" stop-color="#3f72b8"/><stop offset=".55" stop-color="#173566"/><stop offset="1" stop-color="#060f24"/></radialGradient>' +
    '<radialGradient id="md-y" cx=".4" cy=".3" r=".85"><stop offset="0" stop-color="#7a3a2a"/><stop offset=".55" stop-color="#3e1710"/><stop offset="1" stop-color="#160605"/></radialGradient>' +
    '<linearGradient id="md-silver" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#cfd6dc"/><stop offset="1" stop-color="#7d8790"/></linearGradient>' +
    '<linearGradient id="md-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF3C8"/><stop offset=".45" stop-color="#F0C24E"/><stop offset="1" stop-color="#9C6B14"/></linearGradient>' +
    '<linearGradient id="md-red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a7a"/><stop offset=".5" stop-color="#E0453A"/><stop offset="1" stop-color="#8f1d14"/></linearGradient>' +
    '<radialGradient id="md-flame" cx=".5" cy=".65" r=".6"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#FFE39A"/><stop offset=".7" stop-color="#ffa63c"/><stop offset="1" stop-color="#ff7a1a" stop-opacity="0"/></radialGradient>' +
    '<filter id="md-sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="1.6" stdDeviation="1.2" flood-color="#000" flood-opacity=".7"/></filter>' +
    '<filter id="md-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
  var SH = '<path d="M32 14 19 19v9c0 8.500 5.500 15 13 18 7.500-3 13-9.500 13-18v-9z" fill="url(#md-silver)" stroke="#3a434b" stroke-width="1"/><path d="M32 14v32c7.500-3 13-9.500 13-18v-9z" fill="#000" opacity=".16"/><path d="M32 19v22" stroke="#fff" stroke-opacity=".7" stroke-width="1.2"/>';
  var EMB = {
    shield: SH,
    mend: '<path d="M32 46 20 34.500a7.500 7.500 0 0 1 12-9 7.500 7.500 0 0 1 12 9z" fill="url(#md-red)" stroke="#5a120c" stroke-width="1"/><ellipse cx="25.500" cy="29" rx="3" ry="2" fill="#fff" opacity=".55" transform="rotate(-30 25.500 29)"/><circle cx="42.500" cy="20.500" r="6.500" fill="url(#md-gold)" stroke="#5a3d0a"/><path d="M42.500 17v7M39 20.500h7" stroke="#3b2a0e" stroke-width="2" stroke-linecap="round"/>',
    aegis: SH + '<path d="M17.500 26a15 15 0 0 1 26-9" fill="none" stroke="url(#md-gold)" stroke-width="2.6" stroke-linecap="round" filter="url(#md-glow)"/><path d="m44.500 12.500-.5 5.500-5.500-.5" fill="none" stroke="#FFE39A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    scan: '<path d="M14 32s7-11 18-11 18 11 18 11-7 11-18 11-18-11-18-11z" fill="url(#md-silver)" stroke="#3a434b"/><circle cx="32" cy="32" r="7.500" fill="#5cc8ff" stroke="#0b3550" stroke-width="1.2" filter="url(#md-glow)"/><circle cx="32" cy="32" r="3.200" fill="#04121c"/><circle cx="29.800" cy="29.600" r="1.500" fill="#fff"/>',
    tell: '<path d="M16 19h32v19H29l-7 6v-6h-6z" fill="url(#md-silver)" stroke="#3a434b" stroke-linejoin="round"/><path d="m23 28 4 4 7-8" fill="none" stroke="#1d7a3e" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="m37 25 6 6m0-6-6 6" stroke="#C2372B" stroke-width="2.6" stroke-linecap="round"/>',
    lantern: '<path d="M27 15h10M29 15v3M35 15v3" stroke="url(#md-gold)" stroke-width="2" stroke-linecap="round"/><path d="M24 19h16l2 5v14l-2 5H24l-2-5V24z" fill="#1b1206" stroke="url(#md-gold)" stroke-width="2.2"/><ellipse cx="32" cy="33" rx="9" ry="11" fill="url(#md-flame)" filter="url(#md-glow)"/><path d="M32 26c3 3.500 3 7.500 0 9-3-1.500-3-5.500 0-9z" fill="#fff8e0"/><path d="M22 31h20" stroke="url(#md-gold)" stroke-width="1.4" opacity=".7"/>',
    double: '<circle cx="27" cy="35" r="10" fill="url(#md-gold)" stroke="#5a3d0a" stroke-width="1.2"/><circle cx="27" cy="35" r="7" fill="none" stroke="#8a5f14" stroke-width="1"/><circle cx="37" cy="28" r="10" fill="url(#md-gold)" stroke="#5a3d0a" stroke-width="1.2" filter="url(#md-sh)"/><circle cx="37" cy="28" r="7" fill="none" stroke="#8a5f14" stroke-width="1"/><text x="37" y="31.500" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="10" fill="#3b2a0e">×2</text>',
    interest: '<g fill="url(#md-gold)" stroke="#5a3d0a" stroke-width="1"><ellipse cx="27" cy="43" rx="9" ry="3.500"/><ellipse cx="27" cy="39" rx="9" ry="3.500"/><ellipse cx="27" cy="35" rx="9" ry="3.500"/><ellipse cx="27" cy="31" rx="9" ry="3.500"/></g><path d="M40 42V22m-5.500 5.500L40 22l5.500 5.500" fill="none" stroke="#7CE0A0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" filter="url(#md-glow)"/>',
    jackpot: '<path d="M16 41h32l2.500-17-9 7-9.500-12-9.500 12-9-7z" fill="url(#md-gold)" stroke="#5a3d0a" stroke-width="1.2" stroke-linejoin="round" filter="url(#md-sh)"/><rect x="16" y="41" width="32" height="5" rx="1.500" fill="url(#md-gold)" stroke="#5a3d0a"/><circle cx="32" cy="34" r="2.800" fill="#E0453A" stroke="#5a120c" stroke-width=".8"/><circle cx="23" cy="36" r="2" fill="#5cc8ff"/><circle cx="41" cy="36" r="2" fill="#7CE0A0"/><circle cx="32" cy="19" r="2" fill="url(#md-gold)"/>'
  };
  var EN = { guard: "md-g", sight: "md-s", greed: "md-y" };
  function medal(kind, branch) {
    var rv = "", i, a; for (i = 0; i < 16; i++) { a = (i / 16) * Math.PI * 2; rv += '<circle cx="' + (32 + Math.cos(a) * 27.200).toFixed(1) + '" cy="' + (32 + Math.sin(a) * 27.200).toFixed(1) + '" r="1" fill="#fff3c9" opacity=".55"/>'; }
    return '<svg class="medal" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="33.500" r="30" fill="#000" opacity=".55"/><circle cx="32" cy="32" r="30" fill="url(#md-rim)" stroke="#2a1d08" stroke-width="1"/>' + rv +
      '<circle cx="32" cy="32" r="24.500" fill="url(#' + EN[branch] + ')" stroke="#2a1d08" stroke-width="1.2"/><circle cx="32" cy="32" r="24.500" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="1"/>' +
      '<g filter="url(#md-sh)">' + (EMB[kind] || "") + '</g><ellipse cx="25" cy="18" rx="15" ry="7" fill="#fff" opacity=".10" transform="rotate(-24 25 18)"/></svg>';
  }
  // the gradients and symbols live once, in a zero-size SVG at the top of the page, so every drawing can use them
  function defsSVG() { return '<svg width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false">' + DEFS.replace('</defs>', MDEFS + '</defs>') + '</svg>'; }
  var VA = { medal: medal, defsSVG: defsSVG, DEFS: DEFS, frame: frame, door: door, doorOnly: doorOnly, pile: pile, vault: vault, stack: stack, ingot: ingot };
  root.VA = VA; if (typeof module !== "undefined" && module.exports) module.exports = VA;
})(typeof window !== "undefined" ? window : globalThis);
