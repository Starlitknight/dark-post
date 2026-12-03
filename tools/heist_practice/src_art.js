  // ---------- the vaults: three giant round bank-vault doors, each set in a steel wall of its own colour ----------
  // Drawn in the game's manner (slate, brass, soft light), but new: green, blue and red steel, chrome bolts that pull
  // back, a five-spoke wheel that spins, a door that swings open on its hinge, and a lit chamber behind it.
  const STEEL = {
    G: { hi: "#5c9a76", mid: "#1f5136", lo: "#0a2016", deep: "#04140c", glow: "#5fd38a" },
    B: { hi: "#6a8fc4", mid: "#1f3d70", lo: "#0a1630", deep: "#040a1a", glow: "#62a6ff" },
    R: { hi: "#b9645a", mid: "#6e211d", lo: "#260908", deep: "#180404", glow: "#ff5d4f" },
  };
  function artDefs() {
    let s = "";
    for (const c of ["G", "B", "R"]) { const k = STEEL[c];
      s += `<linearGradient id="vg-steel-${c}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${k.hi}"/><stop offset=".32" stop-color="${k.mid}"/><stop offset="1" stop-color="${k.lo}"/></linearGradient>` +
        `<radialGradient id="vg-door-${c}" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="${k.hi}"/><stop offset=".42" stop-color="${k.mid}"/><stop offset="1" stop-color="${k.lo}"/></radialGradient>` +
        `<radialGradient id="vg-inner-${c}" cx=".5" cy=".8" r=".8"><stop offset="0" stop-color="${k.glow}" stop-opacity=".75"/><stop offset=".45" stop-color="${k.deep}"/><stop offset="1" stop-color="#000"/></radialGradient>`; }
    s += `<radialGradient id="vg-chrome" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#c9d1d8"/><stop offset=".8" stop-color="#5d666e"/><stop offset="1" stop-color="#2a3036"/></radialGradient>` +
      `<linearGradient id="vg-chromeL" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f7fa"/><stop offset=".5" stop-color="#8d979f"/><stop offset="1" stop-color="#e2e7eb"/></linearGradient>` +
      `<radialGradient id="vg-rivet" cx=".35" cy=".3"><stop offset="0" stop-color="#f6e7b8"/><stop offset=".6" stop-color="#a7843a"/><stop offset="1" stop-color="#4a3510"/></radialGradient>` +
      `<radialGradient id="vg-spec" cx=".5" cy=".5"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` +
      `<pattern id="vg-brush" width="400" height="6" patternUnits="userSpaceOnUse"><rect width="400" height="6" fill="none"/><path d="M0 1.5H400" stroke="#fff" stroke-opacity=".05"/><path d="M0 4.5H400" stroke="#000" stroke-opacity=".08"/></pattern>` +
      `<filter id="vg-neon" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
    return s;
  }
  const rivet = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r || 4.2}" fill="url(#vg-rivet)" stroke="#2a1d08" stroke-width=".8"/>`;
  function frameSVG(c) { // the wall, its neon outline, the nameplate and beacon, the plinth, and the chamber behind the door
    const k = STEEL[c], V = VAULTS[c];
    let rv = ""; for (let x = 46; x <= 354; x += 38.5) rv += rivet(x, 70) + rivet(x, 404);
    for (let y = 108; y <= 368; y += 37) rv += rivet(38, y) + rivet(362, y);
    let shelves = ""; [292, 328, 360].forEach((y) => { shelves += `<path d="M86 ${y}H314" stroke="#000" stroke-opacity=".55" stroke-width="5"/><path d="M86 ${y + 3}H314" stroke="${k.glow}" stroke-opacity=".18" stroke-width="1.5"/>`; });
    return `<rect x="16" y="432" width="368" height="24" rx="6" fill="#111517" stroke="#000" stroke-width="2"/><rect x="30" y="418" width="340" height="18" rx="4" fill="url(#vg-brassV)" stroke="#4a3510"/>` +
      `<rect x="20" y="46" width="360" height="378" rx="24" fill="url(#vg-steel-${c})" stroke="#020304" stroke-width="3"/><rect x="20" y="46" width="360" height="378" rx="24" fill="url(#vg-brush)"/>` +
      `<rect x="27" y="53" width="346" height="364" rx="19" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="2"/><rect x="31" y="57" width="338" height="356" rx="17" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2"/>` +
      `<rect class="vg-neon" x="38" y="64" width="324" height="342" rx="15" fill="none" stroke="${k.glow}" stroke-width="3" filter="url(#vg-neon)"/>` + rv +
      `<circle cx="200" cy="255" r="156" fill="#000" opacity=".45"/><circle cx="200" cy="255" r="149" fill="url(#vg-steel-${c})" stroke="#020304" stroke-width="2"/><circle cx="200" cy="255" r="146" fill="none" stroke="url(#vg-brass)" stroke-width="7"/>` +
      `<clipPath id="vg-hole-${c}"><circle cx="200" cy="255" r="140"/></clipPath><g clip-path="url(#vg-hole-${c})"><circle cx="200" cy="255" r="140" fill="url(#vg-inner-${c})"/>` +
      `<circle cx="200" cy="262" r="118" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="4"/><circle cx="200" cy="270" r="96" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="3"/><circle cx="200" cy="276" r="76" fill="none" stroke="${k.glow}" stroke-opacity=".12" stroke-width="2"/>${shelves}` +
      `<rect x="60" y="118" width="280" height="10" fill="${k.glow}" opacity=".45" filter="url(#vg-neon)"/></g>` +
      `<rect x="336" y="204" width="40" height="104" rx="9" fill="url(#vg-steel-${c})" stroke="#020304" stroke-width="2"/><rect x="346" y="196" width="20" height="120" rx="6" fill="url(#vg-chromeL)" stroke="#2a3036"/>${rivet(356, 214, 3.5)}${rivet(356, 298, 3.5)}` +
      `<rect x="120" y="70" width="160" height="38" rx="6" fill="url(#vg-brassV)" stroke="#4a3510" stroke-width="1.5"/><rect x="125" y="75" width="150" height="28" rx="4" fill="none" stroke="#fff3c9" stroke-opacity=".5"/>` +
      `<text x="200" y="97" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="24" letter-spacing="6" fill="#3b2a0e">${V.name.toUpperCase()}</text>` +
      `<rect x="176" y="26" width="48" height="24" rx="6" fill="#1b2022" stroke="#000" stroke-width="1.5"/><ellipse class="vg-beacon" cx="200" cy="26" rx="20" ry="15" fill="${k.glow}" filter="url(#vg-neon)"/><ellipse cx="194" cy="21" rx="7" ry="4" fill="#fff" opacity=".75"/>`;
  }
  function doorSVG(c) { // the door, in its own 320 x 320 box centred on the hole: bolts, rim, grooves, dial, wheel, shine
    let bolts = ""; for (let i = 0; i < 14; i++) bolts += `<g transform="rotate(${(i * 360) / 14 + 12.8} 160 160)"><rect class="vg-bolt" x="152" y="6" width="16" height="30" rx="5" fill="url(#vg-chromeL)" stroke="#20262b" stroke-width="1.2"/></g>`;
    let brush = ""; for (let r = 8; r < 138; r += 4) brush += `<circle cx="160" cy="160" r="${r}" fill="none" stroke="${r % 8 ? "#fff" : "#000"}" stroke-opacity="${r % 8 ? 0.035 : 0.06}"/>`;
    let rv = ""; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; rv += rivet(160 + Math.cos(a) * 121, 160 + Math.sin(a) * 121, 3.6); }
    let ticks = ""; for (let i = 0; i < 20; i++) ticks += `<path d="M160 ${i % 5 ? 52 : 50}V55" stroke="#1b1f22" stroke-width="1.2" transform="rotate(${i * 18} 160 66)"/>`;
    let spokes = ""; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2, x1 = 160 + Math.cos(a) * 18, y1 = 160 + Math.sin(a) * 18, x2 = 160 + Math.cos(a) * 58, y2 = 160 + Math.sin(a) * 58, x3 = 160 + Math.cos(a) * 70, y3 = 160 + Math.sin(a) * 70;
      spokes += `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x3.toFixed(1)} ${y3.toFixed(1)}" stroke="#20262b" stroke-width="12" stroke-linecap="round"/><path d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x3.toFixed(1)} ${y3.toFixed(1)}" stroke="url(#vg-chromeL)" stroke-width="8" stroke-linecap="round"/><circle cx="${x3.toFixed(1)}" cy="${y3.toFixed(1)}" r="8.5" fill="url(#vg-brassV)" stroke="#4a3510" stroke-width="1.2"/>`; void x2; void y2; }
    return `<circle cx="166" cy="168" r="142" fill="#000" opacity=".5"/>${bolts}<circle cx="160" cy="160" r="139" fill="url(#vg-door-${c})" stroke="#020304" stroke-width="3"/>${brush}` +
      `<circle cx="160" cy="160" r="133" fill="none" stroke="url(#vg-brass)" stroke-width="6"/><circle cx="160" cy="160" r="129" fill="none" stroke="#000" stroke-opacity=".4" stroke-width="2"/>${rv}` +
      `<circle cx="160" cy="160" r="108" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="3"/><circle cx="160" cy="160" r="106" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="1.5"/>` +
      `<circle cx="160" cy="160" r="88" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2"/><circle cx="160" cy="160" r="86.5" fill="none" stroke="#fff" stroke-opacity=".1"/>` +
      `<circle cx="160" cy="66" r="17" fill="url(#vg-chrome)" stroke="#20262b" stroke-width="1.5"/>${ticks}<circle cx="160" cy="66" r="7" fill="#20262b"/><path d="M160 66V54" stroke="#ff5d4f" stroke-width="2" stroke-linecap="round"/>` +
      `<g class="vg-wheel"><circle cx="160" cy="160" r="72" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="13" transform="translate(3 5)"/><circle cx="160" cy="160" r="70" fill="none" stroke="#20262b" stroke-width="13"/><circle cx="160" cy="160" r="70" fill="none" stroke="url(#vg-chromeL)" stroke-width="9"/>${spokes}` +
      `<circle cx="160" cy="160" r="24" fill="url(#vg-chrome)" stroke="#20262b" stroke-width="2"/><circle cx="160" cy="160" r="11" fill="url(#vg-brassV)" stroke="#4a3510"/></g>` +
      `<ellipse cx="112" cy="98" rx="92" ry="58" fill="url(#vg-spec)" transform="rotate(-32 112 98)"/>`;
  }
  // a closed vault, whole, for the start screen and the pick cards
  const vaultMini = (c) => `<svg viewBox="0 0 400 460" class="vg-mini" aria-hidden="true">${frameSVG(c)}<g transform="translate(40 95)">${doorSVG(c)}</g></svg>`;
