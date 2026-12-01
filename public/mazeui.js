// Dark Post, Game 2: The Labyrinth. The maze workshop: where a player shapes their own zone, sets their traps and
// chooses where its way out is.
// The rules of a zone are in maze.js (shared with the server); this file is only the board and the fingers on it.
// Every change is sent to the server as it is made. Nothing is kept in the browser.
(function (root) {
  const M = root.MAZE, DIRS = M.DIRS, isIn = M.isIn, isOut = M.isOut;
  const CELL = 60, B = 24, H = 14;
  // The picture's own measure of a zone: how many squares a side (six, or ten for the Game Master's), how wide that
  // is drawn, and the box the whole of it sits in.
  const geo = (g) => { const n = g.length, W = n * CELL; return { n: n, W: W, VB: { x: -B, y: -B - H, w: W + 2 * B, h: W + 2 * B + H } }; };
  // What of a zone a runner's screen shows. A zone of six squares shows whole. A bigger one is looked at through a
  // window six squares wide that keeps the runner in its middle, so every square is the size it is in any other
  // zone, and the zone feels as large as it is.
  const SPAN = 6;
  function windowOf(g, me) {
    const q = geo(g);
    if (q.n <= SPAN || !me) return q.VB;
    const w = SPAN * CELL, at = (v) => Math.max(0, Math.min(q.W - w, v * CELL + CELL / 2 - w / 2));
    return { x: at(me.c) - B, y: at(me.r) - B - H, w: w + 2 * B, h: w + 2 * B + H };
  }
  const boxOf = (vb) => [vb.x, vb.y, vb.w, vb.h].join(" ");
  // A zone too big for the picture gets a small map beside the clock: the whole zone, the way in, the part in view
  // and the runner. It shows no hedge and no path: it tells a runner where they are, as the whole picture of a
  // small zone does, and nothing more.
  function miniMap(g, me) {
    const n = g.length, u = 6, w = n * u, at = (v) => Math.max(0, Math.min(n - SPAN, v + 0.5 - SPAN / 2)) * u, IN = M.entry(g);
    return `<svg viewBox="-3 -3 ${w + 6} ${w + 6}" width="58" height="58" role="img" aria-label="Where you are in this zone"><rect x="-2" y="-2" width="${w + 4}" height="${w + 4}" rx="6" fill="#0b0d0c" stroke="#2f6b3c" stroke-width="2"/>` +
      `<rect x="${at(me.c)}" y="${at(me.r)}" width="${SPAN * u}" height="${SPAN * u}" rx="3" fill="#f3d98f" fill-opacity=".1" stroke="#f3d98f" stroke-opacity=".45" stroke-width="1"/>` +
      `<path d="M-2 ${IN * u}v${u}" stroke="#35C2B0" stroke-width="3" stroke-linecap="round"/>` +
      `<circle cx="${me.c * u + u / 2}" cy="${me.r * u + u / 2}" r="3.4" fill="#ffe3a0" stroke="#0b0c0e" stroke-width="1"/></svg>`;
  }
  function showMini(el, g, me, flipped) {
    if (!el) return;
    el.hidden = g.length <= SPAN || !me;
    if (el.hidden) return;
    el.innerHTML = miniMap(g, me);
    el.style.transform = flipped ? "rotate(180deg)" : "";
  }
  // which square of the zone a touch on the picture lands on, whatever part of the zone the picture is showing
  function cellOf(svg, e, n, flipped) {
    const b = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
    let fx = (e.clientX - b.left) / b.width, fy = (e.clientY - b.top) / b.height;
    if (flipped) { fx = 1 - fx; fy = 1 - fy; }
    const c = Math.floor((vb.x + fx * vb.width) / CELL), r = Math.floor((vb.y + fy * vb.height + H / 2) / CELL);
    return r >= 0 && c >= 0 && r < n && c < n ? [r, c] : null;
  }
  const LIT = M.LIT; // how far the lantern reaches when you walk your own zone

  // a small picture of each trap, as it sits on the path
  const ICON = {
    glue: '<path d="M8 22q-3-9 7-11 5-6 12-2 9-1 11 7 6 4 2 10-1 8-11 7-6 4-13 0-9 1-10-5-2-3 2-6z" fill="#e0a92b"/><circle cx="26" cy="16" r="2.4" fill="#fff3c4"/><path d="M12 15q5-4 11-2" stroke="#fff3c4" stroke-width="2" fill="none" stroke-linecap="round"/>',
    pit: '<ellipse cx="22" cy="24" rx="17" ry="11" fill="#060708"/><ellipse cx="22" cy="24" rx="17" ry="11" fill="none" stroke="#4a4f5a" stroke-width="2.5"/><g fill="#9aa0aa"><path d="M14 30l3-9 3 9z"/><path d="M20 32l3-11 3 11z"/><path d="M26 30l3-9 3 9z"/></g>',
    fog: '<g fill="#8a82a6"><circle cx="14" cy="27" r="8"/><circle cx="24" cy="29" r="9"/><circle cx="32" cy="25" r="7"/></g><circle cx="22" cy="17" r="8" fill="#15161b" stroke="#4a4f5a" stroke-width="2"/><path d="M24 9q3-5 7-5" stroke="#c9a85a" stroke-width="2" fill="none"/><circle cx="31" cy="4.5" r="2.5" fill="#ffe08a"/>',
    spin: '<circle cx="22" cy="22" r="17" fill="#1f1830"/><path d="M22 8a14 14 0 1 1-12 8" stroke="#a98bea" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M22 15a7 7 0 1 1-6 4" stroke="#e4d8ff" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="22" cy="22" r="2.5" fill="#fff"/>',
    decoy: '<path d="M11 40V18q0-12 11-12t11 12v22z" fill="#2fd07a"/><path d="M14 40V19q0-9 8-9t8 9v21z" fill="#8bffb8"/><path d="M18 24q2-2 4 0M24 24q2-2 4 0" stroke="#0b1f14" stroke-width="2" fill="none"/><path d="M18 30q5 4 10 0" stroke="#0b1f14" stroke-width="2" fill="none"/>',
    door: '<rect x="6" y="16" width="32" height="22" rx="2" fill="#060708" stroke="#3a2a16" stroke-width="3"/><path d="M6 16l5-12h28l-5 12z" fill="#7a5228" stroke="#3a2a16" stroke-width="2"/><path d="M16 18l-2 18M28 18l2 18M15 24h14M14 31h16" stroke="#6b4a26" stroke-width="2"/>',
  };
  const icon = (k, size) => `<svg viewBox="0 0 44 44" width="${size}" height="${size}" aria-hidden="true">${ICON[k] || ""}</svg>`;

  // ---- the art: a moonlit hedge labyrinth on the estate grounds, seen from above ----
  function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }
  function leafy(id, size, base, blobs, specks, seed, count) {
    const R = rng(seed); let s = `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><rect width="${size}" height="${size}" fill="${base}"/>`;
    for (let i = 0; i < count; i++) {
      const x = R() * size, y = R() * size, r = 1.6 + R() * 3.2, col = blobs[Math.floor(R() * blobs.length)];
      for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) if (x + dx > -r && x + dx < size + r && y + dy > -r && y + dy < size + r) s += `<circle cx="${(x + dx).toFixed(1)}" cy="${(y + dy).toFixed(1)}" r="${r.toFixed(1)}" fill="${col}"/>`;
    }
    for (let i = 0; i < count / 3; i++) s += `<circle cx="${(R() * size).toFixed(1)}" cy="${(R() * size).toFixed(1)}" r="${(0.8 + R() * 1.2).toFixed(1)}" fill="${specks}"/>`;
    return s + "</pattern>";
  }
  function gravel() {
    const R = rng(7); let s = `<pattern id="mz-gravel" width="36" height="36" patternUnits="userSpaceOnUse"><rect width="36" height="36" fill="#38342d"/>`;
    for (let i = 0; i < 46; i++) s += `<circle cx="${(R() * 36).toFixed(1)}" cy="${(R() * 36).toFixed(1)}" r="${(0.6 + R() * 1.4).toFixed(1)}" fill="${["#3d3830", "#25221e", "#4a443a", "#353029"][i % 4]}"/>`;
    return s + "</pattern>";
  }
  const DEFS = {};
  function defs(VB) {
    const key = VB.w + "x" + VB.h;
    return DEFS[key] || (DEFS[key] = `<defs>
      ${leafy("mz-leaf", 48, "#2a5334", ["#356841", "#21432a", "#437a4b", "#2e5b38", "#3c6f45", "#4f8a55"], "#86c483", 11, 150)}
      ${leafy("mz-leafD", 48, "#13281a", ["#1a3421", "#0e1f13", "#21402a"], "#2b4f31", 23, 110)}
      ${gravel()}
      <filter id="mz-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
      <linearGradient id="mz-moon" gradientUnits="userSpaceOnUse" x1="${VB.x}" y1="${VB.y}" x2="${VB.x + VB.w}" y2="${VB.y + VB.h}"><stop offset="0" stop-color="#d8f0ff" stop-opacity=".22"/><stop offset=".45" stop-color="#d8f0ff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
      <linearGradient id="mz-face" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>
      <radialGradient id="mz-vig" cx=".5" cy=".5" r=".72"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient>
      <radialGradient id="mz-glowT"><stop offset="0" stop-color="#35C2B0" stop-opacity=".55"/><stop offset="1" stop-color="#35C2B0" stop-opacity="0"/></radialGradient>
      <radialGradient id="mz-glowG"><stop offset="0" stop-color="#ffd36a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd36a" stop-opacity="0"/></radialGradient>
      <radialGradient id="mz-lamp"><stop offset="0" stop-color="#ffd36a" stop-opacity=".3"/><stop offset="1" stop-color="#ffd36a" stop-opacity="0"/></radialGradient>
      <radialGradient id="mz-hole"><stop offset=".45" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
    </defs>`);
  }
  const rect = (x, y, w, h, rx) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"${rx ? ` rx="${rx}"` : ""}/>`;
  // one shape for every hedge, so neighbouring hedges grow together
  function hedgeShape(g, gates) {
    const N = g.length, W = N * CELL;
    // each face of the outer hedge is one run, broken where a gate stands in it
    const gaps = { T: [], B: [], L: [M.entry(g)], R: [] };
    for (const q of gates) { const sd = M.sideOf(q[0], q[1], g); gaps[sd].push(sd === "T" || sd === "B" ? q[1] : q[0]); }
    let s = "";
    for (const sd of ["T", "B", "L", "R"]) {
      let from = -B;
      for (const i of gaps[sd].slice().sort((a, b) => a - b).concat([N + 9])) {
        const to = i > N ? W + B : i * CELL;
        if (to > from) s += sd === "T" ? rect(from, -B, to - from, B) : sd === "B" ? rect(from, W, to - from, B) : sd === "L" ? rect(-B, from, B, to - from) : rect(W, from, B, to - from);
        from = (i + 1) * CELL;
      }
    }
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      if (!g[r][c]) continue;
      const x = c * CELL, y = r * CELL, h2 = CELL / 2;
      s += rect(x, y, CELL, CELL, 14);
      if (c < N - 1 && g[r][c + 1]) s += rect(x + h2, y, CELL, CELL);
      if (r < N - 1 && g[r + 1][c]) s += rect(x, y + h2, CELL, CELL);
      if (c === 0) s += rect(-B, y, B + h2, CELL);
      if (c === N - 1) s += rect(x + h2, y, h2 + B, CELL);
      if (r < N - 1 && c < N - 1 && g[r + 1][c + 1] && !g[r][c + 1] && !g[r + 1][c]) s += rect(x + CELL - 14, y + CELL - 14, 28, 28);
      if (r < N - 1 && c > 0 && g[r + 1][c - 1] && !g[r][c - 1] && !g[r + 1][c]) s += rect(x - 14, y + CELL - 14, 28, 28);
      if (r === 0) s += rect(x, -B, CELL, B + h2);
      if (r === N - 1) s += rect(x, y + h2, CELL, h2 + B);
    }
    return s;
  }
  const lantern = (x, y) => `<circle cx="${x}" cy="${y}" r="22" fill="url(#mz-glowG)"/><rect x="${x - 4}" y="${y - 6}" width="8" height="11" rx="2" fill="#ffe3a0" stroke="#7a5a22" stroke-width="1.5"/><path d="M${x - 5} ${y - 6}h10l-5-4z" fill="#7a5a22"/>`;

  // A zone drawn small and plain, for the GM's list: hedge, path, the way in and out, a dot for each trap.
  function thumb(gs, traps, size) {
    const g = M.parse(gs); if (!g) return "";
    const COL = { glue: "#f2b53a", pit: "#aab2c4", fog: "#a08ad8", spin: "#c9a6ff", decoy: "#3fe08a", door: "#e08a4a" };
    const N = g.length, w = N * 10 + 4;
    let s = `<svg viewBox="-2 -2 ${w} ${w}" width="${size || 96}" height="${size || 96}" aria-hidden="true"><rect x="-2" y="-2" width="${w}" height="${w}" rx="5" fill="#2f6b3c"/>`;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!g[r][c]) s += `<rect x="${c * 10 + 0.5}" y="${r * 10 + 0.5}" width="9" height="9" rx="1.5" fill="${isIn(r, c, g) ? "#35C2B0" : isOut(r, c, g) ? "#f3d98f" : "#15130f"}"/>`;
    for (const t of traps || []) s += `<circle cx="${t.c * 10 + 5}" cy="${t.r * 10 + 5}" r="3.2" fill="${COL[t.k] || "#fff"}" stroke="#0b0c0e" stroke-width="1"/>`;
    return s + "</svg>";
  }

  // A way out as a runner meets it: a gap in the outer hedge with a lantern either side, an arrow pointing out of
  // the zone, and OUT on the square. `under` is the glow and the lettering, `over` the lanterns on top of the hedge.
  const FONT = 'style="font-family:var(--label)" font-weight="700" font-size="17" letter-spacing="3"';
  function gateArt(r, c, g) {
    const W = g.length * CELL, sd = M.sideOf(r, c, g), cx = c * CELL + 30, cy = r * CELL + 30, up = sd === "T" || sd === "B";
    const gx = sd === "L" ? 14 : sd === "R" ? W - 14 : cx, gy = sd === "T" ? 14 : sd === "B" ? W - 14 : cy;
    const arrow = sd === "R" ? `M${W + 8} ${cy - 9}l12 9 -12 9` : sd === "L" ? `M-8 ${cy - 9}l-12 9 12 9` : sd === "T" ? `M${cx - 9} -10l9 -12 9 12` : `M${cx - 9} ${W + 4}l9 12 9 -12`;
    const lamps = up
      ? lantern(c * CELL - 9, (sd === "T" ? -B / 2 : W + B / 2) - H) + lantern((c + 1) * CELL + 9, (sd === "T" ? -B / 2 : W + B / 2) - H)
      : lantern(sd === "L" ? -B / 2 : W + B / 2, r * CELL - H - 4) + lantern(sd === "L" ? -B / 2 : W + B / 2, (r + 1) * CELL - H + 10);
    return {
      under: `<ellipse cx="${gx}" cy="${gy}" rx="${up ? 40 : 62}" ry="${up ? 62 : 40}" fill="url(#mz-glowG)"/><path d="${arrow}" fill="none" stroke="#ffe3a0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><text x="${cx}" y="${cy + 6}" text-anchor="middle" ${FONT} fill="#ffe9b0">OUT</text>`,
      over: lamps,
    };
  }

  // The board as a picture. o.traps: the traps to show (faint: one already sprung). o.fakes: decoys, which look like the
  // way out, gap in the hedge and all when they stand on the edge. o.bad: a square to flash. o.pickOut: mark the
  // squares the way out may be moved to. o.walk: the runner, their trail and their lantern; everything past it is dark.
  // o.gates: the ways out to draw, and no others: [[row, column], ...]. A runner in the race is told only of the
  // ones their lantern has found, real or false, and they all look the same.
  function boardSVG(g, o) {
    const q0 = geo(g), N = q0.n, W = q0.W, VB = q0.VB, ENTRY = M.entry(g);
    const exit = M.out(g), fakes = o.gates ? o.gates.filter((q) => !M.mayBeOut(q[0], q[1], g)).map((q) => ({ r: q[0], c: q[1] })) : o.fakes || [];
    const gates = o.gates ? o.gates.filter((q) => M.mayBeOut(q[0], q[1], g)) : [exit].concat(fakes.filter((t) => M.mayBeOut(t.r, t.c, g)).map((t) => [t.r, t.c]));
    let s = defs(VB) + `<defs><g id="mz-hedge">${hedgeShape(g, gates)}</g></defs>`;
    s += `<rect x="${VB.x}" y="${VB.y}" width="${VB.w}" height="${VB.h}" fill="url(#mz-gravel)"/>`;
    let grid = ""; for (let i = 1; i < N; i++) grid += `M${i * CELL} 0V${W}M0 ${i * CELL}H${W}`;
    s += `<path d="${grid}" stroke="#ffffff" stroke-opacity=".06" stroke-width="1" stroke-dasharray="2 6"/>`;
    const iy = ENTRY * CELL + CELL / 2, font = FONT, art = gates.map((q) => gateArt(q[0], q[1], g));
    s += `<ellipse cx="14" cy="${iy}" rx="62" ry="40" fill="url(#mz-glowT)"/>`;
    s += `<path d="M${-B + 4} ${iy - 9} l12 9 -12 9" fill="none" stroke="#7ff0de" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><text x="30" y="${iy + 6}" text-anchor="middle" ${font} fill="#bff8ef">IN</text>`;
    s += art.map((a) => a.under).join("");
    for (const t of fakes) if (!M.mayBeOut(t.r, t.c, g)) s += `<ellipse cx="${t.c * CELL + 30}" cy="${t.r * CELL + 30}" rx="46" ry="34" fill="url(#mz-glowG)"/><text x="${t.c * CELL + 30}" y="${t.r * CELL + 36}" text-anchor="middle" ${font} fill="#ffe9b0">OUT</text>`;
    for (const t of o.traps || []) s += `<g${t.faint ? ' opacity=".45"' : ""}><ellipse cx="${t.c * CELL + 30}" cy="${t.r * CELL + 46}" rx="20" ry="6" fill="#000" opacity=".45"/><g transform="translate(${t.c * CELL + 9} ${t.r * CELL + 7})">${icon(t.k, 42)}</g></g>`;
    if (o.bad) s += `<rect x="${o.bad.c * CELL + 4}" y="${o.bad.r * CELL + 4}" width="${CELL - 8}" height="${CELL - 8}" rx="10" fill="#FF5A4D2e" stroke="#FF5A4D" stroke-width="3"/>`;
    // hedges: a soft shadow, the dark side you see, then the moonlit top
    s += `<use href="#mz-hedge" fill="#000" opacity=".6" filter="url(#mz-soft)" transform="translate(6 8)"/>`;
    s += `<use href="#mz-hedge" fill="url(#mz-leafD)"/><use href="#mz-hedge" fill="url(#mz-face)"/>`;
    s += `<use href="#mz-hedge" fill="#7dbb78" opacity=".55" transform="translate(-1.5 ${-H - 2.5})"/>`;
    s += `<use href="#mz-hedge" fill="url(#mz-leaf)" transform="translate(0 ${-H})"/><mask id="mz-topm" maskUnits="userSpaceOnUse" x="${VB.x}" y="${VB.y}" width="${VB.w}" height="${VB.h}"><use href="#mz-hedge" fill="#fff" transform="translate(0 ${-H})"/></mask><rect x="${VB.x}" y="${VB.y}" width="${VB.w}" height="${VB.h}" fill="url(#mz-moon)" mask="url(#mz-topm)"/>`;
    s += lantern(-B / 2, ENTRY * CELL - H - 4) + lantern(-B / 2, (ENTRY + 1) * CELL - H + 10) + art.map((a) => a.over).join("");
    // choosing the way out: every square on the edge it could move to, hedge or path
    if (o.pickOut) for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (M.mayBeOut(r, c, g) && !isOut(r, c, g)) {
      const y = r * CELL + 8 - (g[r][c] ? H : 0);
      s += `<rect x="${c * CELL + 8}" y="${y}" width="${CELL - 16}" height="${CELL - 16}" rx="12" fill="#ffd36a" fill-opacity=".14" stroke="#ffe3a0" stroke-opacity=".85" stroke-width="2.5" stroke-dasharray="5 6"/>`;
    }
    // walking: the runner, their trail, and the dark beyond the lantern
    if (o.walk) {
      const w = o.walk, me = w.me, cx = me.c * CELL + 30, cy = me.r * CELL + 30, reach = w.lit / LIT;
      s += w.trail.map((p) => `<circle cx="${p[1] * CELL + 30}" cy="${p[0] * CELL + 30}" r="4" fill="#f3d98f" opacity=".4"/>`).join("");
      s += `<circle cx="${cx}" cy="${cy}" r="${CELL * 1.6 * reach}" fill="url(#mz-lamp)"/>`;
      const marked = (r, c) => (o.gates ? o.gates.some((q) => q[0] === r && q[1] === c) : isOut(r, c, g)) || fakes.some((t) => t.r === r && t.c === c);
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if ((r !== me.r || c !== me.c) && !marked(r, c) && Math.hypot(r - me.r, c - me.c) <= w.lit && w.can(r, c)) s += `<circle cx="${c * CELL + 30}" cy="${r * CELL + 30}" r="9" fill="none" stroke="#ffe3a0" stroke-opacity=".55" stroke-width="2"/><circle cx="${c * CELL + 30}" cy="${r * CELL + 30}" r="3" fill="#ffe3a0" opacity=".6"/>`;
      const sw = 42, sh = sw * 124 / 72, tug = w.glue ? (w.glue.left % 2 ? -4 : 4) : 0;
      if (w.glue) s += `<ellipse cx="${cx}" cy="${cy + 22}" rx="27" ry="10" fill="#c9861a"/><ellipse cx="${cx}" cy="${cy + 20}" rx="23" ry="7.5" fill="#efb43b"/><path d="M${cx - 12} ${cy + 20}q${4 + tug} -14 ${6 + tug} -22M${cx + 10} ${cy + 20}q${-2 + tug} -12 ${-5 + tug} -19" stroke="#efb43b" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="${cx - 8}" cy="${cy + 18}" rx="6" ry="2" fill="#fff7d8" opacity=".8"/>`;
      if (w.hero) s += `<g transform="translate(${cx + tug} ${cy + 26 - (w.glue ? 3 : 0)}) scale(${w.facing} 1)"><g transform="translate(${-sw / 2} ${-sh})">${w.hero.replace("<svg ", `<svg width="${sw}" height="${sh}" `)}</g></g>`;
      else s += `<circle cx="${cx + tug}" cy="${cy}" r="13" fill="#f3d98f"/>`;
      if (w.glue) {
        // a ring that empties as they pull, and the pulls still to make
        const R0 = 34, turn = 2 * Math.PI * R0, by = Math.max(46, cy - 62);
        s += `<circle cx="${cx}" cy="${by}" r="${R0}" fill="#17130a" fill-opacity=".9" stroke="#5a4410" stroke-width="5"/><circle cx="${cx}" cy="${by}" r="${R0}" fill="none" stroke="#efb43b" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(turn * w.glue.left / w.glue.of).toFixed(1)} ${turn.toFixed(1)}" transform="rotate(-90 ${cx} ${by})"/>`;
        s += `<text x="${cx}" y="${by - 5}" text-anchor="middle" style="font-family:var(--label)" font-weight="700" font-size="13" letter-spacing="2.5" fill="#ffe9b0">TAP</text><text x="${cx}" y="${by + 20}" text-anchor="middle" style="font-family:var(--label)" font-weight="700" font-size="27" fill="#fff3c4">${w.glue.left}</text>`;
      }
      s += `<mask id="mz-lm" maskUnits="userSpaceOnUse" x="${VB.x}" y="${VB.y}" width="${VB.w}" height="${VB.h}"><rect x="${VB.x}" y="${VB.y}" width="${VB.w}" height="${VB.h}" fill="#fff"/><circle cx="${cx}" cy="${cy}" r="${CELL * 1.9 * reach}" fill="url(#mz-hole)"/></mask><rect x="${VB.x}" y="${VB.y}" width="${VB.w}" height="${VB.h}" fill="#030304" mask="url(#mz-lm)"/>`;
    }
    const V = o.view || VB;
    return s + `<rect x="${V.x}" y="${V.y}" width="${V.w}" height="${V.h}" fill="url(#mz-vig)" pointer-events="none"/>`;
  }

  function mount(box, opts) {
    const TR = root.DP_TRAPS, toast = opts.toast || function () {};
    const HERO = opts.hero || "";
    const WORDS = opts.words || {};
    let g = M.parse(opts.zone.g) || M.blank();
    let N = g.length; // six squares a side for a player, ten for the Game Master
    let traps = (opts.zone.t || []).map((t) => ({ r: t.r, c: t.c, k: t.k }));
    let owned = (opts.zone.owned || []).slice();
    let lockedAll = !!opts.zone.locked;
    let tool = "wall", pick = null, mode = "design";
    let me = null, startAt = 0, ticking = null, trail = [], walking = null, facing = 1;
    let bad = null, badT = null, saveT = null, saveN = 0, saved = "saved", dead = false, dealing = false;
    const $ = (id) => box.querySelector("#" + id);

    box.innerHTML =
      '<div class="ts-head"><i>Game 2 · The Labyrinth</i><h2>' + (WORDS.title || "Build your zone") + "</h2>" +
      "<p>" + (WORDS.intro || "Every other player has to run through your zone, from IN to OUT, in the dark. This layout was made for you alone, and it is a hard one. Change the hedges as you like, then set your traps. Your own traps never catch you, and each one catches an opponent only once.") + "</p></div>" +
      '<div class="mz-board"><svg id="mz-svg" viewBox="' + boxOf(geo(g).VB) + '" role="img" aria-label="Your zone: a ' + N + " by " + N + ' hedge maze"></svg></div>' +
      '<div id="mz-design"><div class="mz-tools"><button type="button" class="mz-tool on" data-mz="wall">Hedges</button><button type="button" class="mz-tool" data-mz="trap">Traps</button><button type="button" class="mz-tool" data-mz="exit">Way out</button></div>' +
      '<p class="mz-hint" id="mz-hint"></p><div class="mz-tray" id="mz-tray" hidden></div></div>' +
      '<div class="mz-status" id="mz-status"></div>' +
      '<div class="mz-row" id="mz-actions"><button type="button" class="btn ghost" data-mz="walk">Walk it yourself</button></div>' +
      '<button type="button" class="mz-auto" id="mz-auto" data-mz="auto">' + (WORDS.auto || "Want a different layout? Deal me a new one") + '</button>' +
      '<div id="mz-walkbox" hidden><div class="mz-clock"><span>Your time</span><b id="mz-clock">0:00.0</b></div><p class="mz-hint">Tap a lit square to walk there. Your lantern only shows what is close.</p>' +
      '<div class="mz-row"><button type="button" class="btn ghost" data-mz="back">Back to building</button></div></div>';
    const svg = $("mz-svg");

    const trapAt = (r, c) => traps.find((t) => t.r === r && t.c === c);
    const floor = (r, c) => M.open(g, r, c);
    const name = (k) => (TR && TR.find(k) ? TR.find(k).name : k);
    // the traps this player holds that are not yet on the board, by kind
    function spare() {
      const left = {};
      owned.forEach((k) => { left[k] = (left[k] || 0) + 1; });
      traps.forEach((t) => { left[t.k] = (left[t.k] || 0) - 1; });
      return left;
    }

    function draw() {
      svg.innerHTML = boardSVG(g, { traps: traps, bad: bad, pickOut: mode === "design" && tool === "exit" && !lockedAll, walk: mode === "walk" && me ? { me: me, trail: trail, lit: LIT, facing: facing, hero: HERO, can: (r, c) => !!pathTo(r, c) } : null });
      status(M.route(g));
    }

    // about how many steps a runner needs who cannot see past their lantern and does not know which side the way
    // out is on (see MAZE.difficulty: the one who wanders)
    function steps() { const d = M.difficulty(g); return d ? "about " + Math.round(d.wander) : "many"; }

    function status(P) {
      const st = $("mz-status");
      const keep = lockedAll ? "Locked. This is your zone as it will be run." : saved === "saving" ? "Saving…" : saved === "failed" ? "Not saved. Check your connection." : WORDS.saved || "Saved. You can change it until the mazes are locked.";
      if (P) {
        st.className = "mz-status ok" + (saved === "failed" ? " warn" : "");
        st.innerHTML = `<span class="mz-mark">✓</span><span><b>There is a way through</b><small>Shortest way: ${P.length} squares · ${steps(g)} steps for a runner in the dark · ${traps.length ? traps.length + (traps.length === 1 ? " trap" : " traps") + " set" : "no traps set"}</small><em>${keep}</em></span>`;
      } else {
        st.className = "mz-status bad";
        st.innerHTML = `<span class="mz-mark">✕</span><span><b>No way through</b><small>Clear a hedge so runners can reach the way out.</small></span>`;
      }
    }

    function drawTray() {
      const tray = $("mz-tray"), left = spare();
      let s = "";
      if (!owned.length) s = '<p class="mz-none">You have no traps yet.</p>';
      else {
        s = '<div class="mz-items">' + (TR ? TR.LIST : []).filter((t) => owned.indexOf(t.k) >= 0).map((t) => {
          const n = left[t.k] || 0;
          return `<button type="button" class="mz-item${pick === t.k ? " pick" : ""}" data-k="${t.k}" ${n ? "" : "disabled"}>${TR.art(t.k, 58)}<b>${t.name}</b><span>${n ? n + " to set" : "all set"}</span></button>`;
        }).join("") + "</div>";
      }
      if (opts.zone.shop && opts.goShop) s += `<button type="button" class="link quiet mz-shop" data-mz="shop">${owned.length ? "Buy more traps in the shop" : "Buy traps in the shop"}</button>`;
      tray.innerHTML = s;
    }

    function setTool(t) {
      tool = t; pick = null;
      box.querySelectorAll(".mz-tool").forEach((b) => b.classList.toggle("on", b.getAttribute("data-mz") === t));
      $("mz-tray").hidden = t !== "trap";
      $("mz-hint").textContent = t === "wall" ? "Tap or drag across squares to grow hedges. Tap a hedge to clear it." : t === "exit" ? "Tap a marked square on the edge to move the way OUT there. Runners only see it when they are close." : owned.length ? "Pick a trap, then tap an open square. Tap a set trap to pick it up again." : "";
      drawTray(); draw();
    }

    function lockView() {
      lockedAll = true;
      $("mz-design").hidden = true; $("mz-auto").hidden = true;
      draw();
    }

    // every change goes to the server a moment after it is made; only the newest answer counts
    let waiting = false;
    function save() {
      if (lockedAll || dead) return;
      saved = "saving"; status(M.route(g));
      clearTimeout(saveT);
      waiting = true;
      saveT = setTimeout(() => {
        waiting = false;
        const n = ++saveN;
        opts.save(M.str(g), traps.map((t) => ({ r: t.r, c: t.c, k: t.k }))).then((z) => {
          if (dead || n !== saveN) return;
          saved = "saved";
          if (z && z.owned) { owned = z.owned.slice(); opts.zone.shop = z.shop; }
          if (z && z.locked) return lockView();
          status(M.route(g));
        }).catch((err) => {
          if (dead || n !== saveN) return;
          saved = "failed"; status(M.route(g));
          toast(err && err.message ? err.message : "Not saved. Try again.");
          if (err && /locked/i.test(err.message || "")) lockView();
        });
      }, 450);
    }

    function flashBad(r, c, why) { bad = { r, c }; clearTimeout(badT); badT = setTimeout(() => { bad = null; if (!dead) draw(); }, 600); toast(why || "That hedge would block the way through."); }

    // hedges: one stroke either grows hedges or clears them, decided by the first square touched
    let painting = null, lastKey = "", changed = false;
    function cellAt(e) { return cellOf(svg, e, N, false); }
    function paint(r, c) {
      const k = r + "," + c; if (k === lastKey) return; lastKey = k;
      if (painting === "lift") { if (g[r][c]) { g[r][c] = 0; changed = true; draw(); } return; }
      if (g[r][c]) return;
      if (isIn(r, c, g) || isOut(r, c, g)) return toast("The way in and the way out stay open.");
      if (trapAt(r, c)) return toast("A trap is set there. Pick it up first.");
      g[r][c] = 1;
      if (!M.route(g)) { g[r][c] = 0; flashBad(r, c); draw(); return; }
      changed = true; draw();
    }
    function tapTrap(r, c) {
      const at = traps.findIndex((t) => t.r === r && t.c === c);
      if (at >= 0) { const k = traps.splice(at, 1)[0].k; pick = k; drawTray(); draw(); save(); return toast(name(k) + " picked up."); }
      if (!owned.length) return toast("You have no traps. Buy some in the shop first.");
      if (!pick) return toast("Pick a trap first.");
      if (isIn(r, c, g) || isOut(r, c, g)) return toast("Not on the way in or the way out.");
      if (g[r][c]) return toast("Traps go on open path, not in a hedge.");
      const k = pick;
      traps.push({ r, c, k });
      if (!(spare()[k] > 0)) pick = null;
      drawTray(); draw(); save();
      toast(name(k) + " set.");
    }

    // the way out moves to a square on the outer edge. A hedge there is cleared; it must still be reachable.
    function tapExit(r, c) {
      if (isOut(r, c, g)) return toast("The way out is here now.");
      if (isIn(r, c, g)) return toast("That is the way in.");
      if (!M.mayBeOut(r, c, g)) return toast("The way out goes on the outer edge. Tap a marked square.");
      if (trapAt(r, c)) return toast("A trap is set there. Pick it up first.");
      const was = M.out(g), hedge = g[r][c];
      g[r][c] = 0; M.setOut(g, r, c);
      if (!M.route(g)) { M.setOut(g, was[0], was[1]); g[r][c] = hedge; flashBad(r, c, "No path leads to that square yet. Clear the hedges to it first."); draw(); return; }
      draw(); save();
      toast("The way out is moved.");
    }

    svg.addEventListener("pointerdown", (e) => {
      if (mode === "walk") { const w = cellAt(e); if (w) walkTo(w[0], w[1]); return; }
      if (mode !== "design" || lockedAll) return;
      const at = cellAt(e); if (!at) return;
      if (tool === "trap") return tapTrap(at[0], at[1]);
      if (tool === "exit") return tapExit(at[0], at[1]);
      painting = g[at[0]][at[1]] ? "lift" : "lay"; lastKey = ""; changed = false;
      try { svg.setPointerCapture(e.pointerId); } catch (_) {}
      paint(at[0], at[1]);
    });
    svg.addEventListener("pointermove", (e) => { if (!painting) return; const at = cellAt(e); if (at) paint(at[0], at[1]); });
    const endPaint = () => { if (painting && changed) save(); painting = null; lastKey = ""; changed = false; };
    svg.addEventListener("pointerup", endPaint);
    svg.addEventListener("pointercancel", endPaint);

    // walking your own zone, in the dark, against the clock
    const fmt = (ms) => { const s = ms / 1000; return Math.floor(s / 60) + ":" + (s % 60).toFixed(1).padStart(4, "0"); };
    function startWalk() {
      if (!M.route(g)) return toast("There is no way through yet.");
      mode = "walk"; facing = 1; me = { r: M.entry(g), c: 0 }; trail = []; startAt = 0; clearInterval(ticking);
      $("mz-clock").textContent = "0:00.0";
      $("mz-design").hidden = true; $("mz-actions").hidden = true; $("mz-auto").hidden = true; $("mz-walkbox").hidden = false;
      draw();
      try { box.querySelector(".mz-board").scrollIntoView({ block: "center", behavior: "smooth" }); } catch (_) {}
    }
    function stopWalk() {
      mode = "design"; clearInterval(ticking); clearTimeout(walking);
      $("mz-design").hidden = lockedAll; $("mz-actions").hidden = false; $("mz-auto").hidden = lockedAll; $("mz-walkbox").hidden = true;
      setTool(tool);
    }
    // the way from where you stand to a square, only through squares your lantern lights
    function pathTo(r, c) {
      const ok = (R, C) => floor(R, C) && Math.hypot(R - me.r, C - me.c) <= LIT;
      if (!ok(r, c)) return null;
      const prev = {}, start = me.r + "," + me.c, seen = new Set([start]), q = [[me.r, me.c]];
      while (q.length) {
        const at = q.shift(), R = at[0], C = at[1];
        if (R === r && C === c) { const p = []; let k = R + "," + C; while (k !== start) { p.unshift(k.split(",").map(Number)); k = prev[k]; } return p; }
        for (const d of DIRS) { const k = (R + d[0]) + "," + (C + d[1]); if (!seen.has(k) && ok(R + d[0], C + d[1])) { seen.add(k); prev[k] = R + "," + C; q.push([R + d[0], C + d[1]]); } }
      }
      return null;
    }
    function walkTo(r, c) {
      if (mode !== "walk" || !me || (r === me.r && c === me.c)) return;
      const p = pathTo(r, c);
      if (!p) return toast(g[r][c] ? "That is a hedge." : "You can only walk where your lantern shines.");
      if (!startAt) { startAt = Date.now(); ticking = setInterval(() => { const el = $("mz-clock"); if (el) el.textContent = fmt(Date.now() - startAt); }, 100); }
      clearTimeout(walking);
      const step = () => {
        if (dead || mode !== "walk" || !p.length) return;
        const at = p.shift(), R = at[0], C = at[1];
        if (C !== me.c) facing = C > me.c ? 1 : -1;
        trail.push([me.r, me.c]); me = { r: R, c: C };
        const t = trapAt(R, C);
        if (t) toast("Your own " + name(t.k).toLowerCase() + ". You pass safely. Others will not.");
        draw();
        if (isOut(R, C, g)) return finish();
        if (p.length) walking = setTimeout(step, 130);
      };
      step();
    }
    function finish() {
      clearInterval(ticking); clearTimeout(walking); mode = "done";
      toast("Through your zone in " + fmt(startAt ? Date.now() - startAt : 0) + ". Others will not know the way.");
      setTimeout(() => { if (!dead) stopWalk(); }, 1400);
    }

    box.onclick = (e) => {
      const item = e.target.closest(".mz-item");
      if (item && !item.disabled) { pick = pick === item.getAttribute("data-k") ? null : item.getAttribute("data-k"); drawTray(); return; }
      const b = e.target.closest("[data-mz]");
      if (!b) return;
      const what = b.getAttribute("data-mz");
      if (what === "wall" || what === "trap" || what === "exit") { if (!lockedAll) setTool(what); }
      else if (what === "walk") startWalk();
      else if (what === "back") stopWalk();
      else if (what === "shop") { if (opts.goShop) opts.goShop(); }
      else if (what === "auto") {
        if (lockedAll || dealing) return;
        dealing = true;
        // anything still waiting to be saved goes first, then the new layout is dealt on the server
        clearTimeout(saveT);
        const first = waiting ? opts.save(M.str(g), traps.map((t) => ({ r: t.r, c: t.c, k: t.k }))).catch(() => {}) : Promise.resolve();
        waiting = false; ++saveN;
        first.then(() => opts.fresh()).then((z) => {
          dealing = false;
          if (dead || !z || !z.g) return;
          const before = traps.length;
          g = M.parse(z.g) || g; traps = (z.t || []).map((t) => ({ r: t.r, c: t.c, k: t.k })); owned = (z.owned || owned).slice(); pick = null; saved = "saved";
          if (z.locked) return lockView();
          if (g.length !== N) { N = g.length; svg.setAttribute("viewBox", boxOf(geo(g).VB)); }
          drawTray(); draw();
          toast(WORDS.dealt || (traps.length < before ? "A new layout. Some traps are back in your hand." : "A new layout, and a hard one. Change anything you like."));
        }).catch((err) => { dealing = false; if (!dead) toast(err && err.message ? err.message : "Try again."); });
      }
    };

    if (lockedAll) { $("mz-design").hidden = true; $("mz-auto").hidden = true; }
    setTool("wall");
    return {
      // leaving the workshop: a change still waiting to be sent goes now
      destroy: function () {
        if (waiting && !lockedAll && M.route(g)) { try { opts.save(M.str(g), traps.map((t) => ({ r: t.r, c: t.c, k: t.k }))).catch(function () {}); } catch (_) {} }
        dead = true; clearTimeout(saveT); clearTimeout(badT); clearInterval(ticking); clearTimeout(walking); box.onclick = null;
      },
    };
  }

  // ---- running a zone in the dark ----
  // The race below is the only run there is: a player's, and the GM's test of it, which is the same screens asked
  // of another address. Traps are hidden until stepped on, and each bites once. A decoy looks like the way out.
  const STEP = M.RUN.STEP, PIT = M.RUN.PIT, FOG = M.RUN.FOG, SPIN = M.RUN.SPIN, DECOY = M.RUN.DECOY, GLUE = M.RUN.GLUE;
  // ---- between two zones: through the gate ----
  // The picture: a gate in the hedge at night, a lantern either side, the runner in it, the next gate small and
  // far off down the path, and over the arch the number of the zone just finished, wreathed and ticked.
  function passArt(n, hero) {
    let stars = "", leaves = "", flies = "";
    const S = [[22, 18, 1.1], [58, 34, 0.8], [96, 14, 1], [128, 26, 0.7], [236, 16, 0.9], [262, 30, 0.7], [318, 20, 1.1], [344, 40, 0.8], [40, 48, 0.6], [300, 54, 0.6], [78, 22, 0.6], [330, 8, 0.7]];
    S.forEach((q, i) => { stars += `<circle class="tz-star" style="animation-delay:${(i * 0.37 % 2.2).toFixed(2)}s" cx="${q[0]}" cy="${q[1]}" r="${q[2]}" fill="#fff6d8"/>`; });
    // a wreath: leaves up both sides of the medal, from the foot towards the top, each leaning out a little
    for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 7; i++) {
      const a = (168 - i * 20) * Math.PI / 180, x = 180 + side * 34 * Math.sin(a), y = 42 - 34 * Math.cos(a);
      const turn = Math.atan2(-Math.sin(a), -side * Math.cos(a)) * 180 / Math.PI + side * 24;
      leaves += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="6.4" ry="2.6" fill="url(#tz-gold)" stroke="#6b4f16" stroke-width=".6" transform="rotate(${turn.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    }
    [[150, 150, 0], [214, 132, 0.7], [96, 96, 1.3], [270, 104, 0.4], [60, 140, 1.8], [306, 150, 1.1]].forEach((q) => { flies += `<circle class="tz-fly" style="animation-delay:${q[2]}s" cx="${q[0]}" cy="${q[1]}" r="1.7" fill="#ffe9a8"/>`; });
    const top = "M0 78H98Q112 78 120 64Q142 30 180 30Q218 30 240 64Q248 78 262 78H360";
    const wall = top + "V214H0Z", gap = "M134 214V120Q134 76 180 76Q226 76 226 120V214Z";
    const trees = "M0 78V58q10 -16 22 -4q8 -20 24 -8q10 -14 24 0q12 -10 22 6q10 -6 16 8V78ZM360 78V60q-12 -18 -26 -6q-10 -16 -26 -4q-12 -12 -24 4q-10 -8 -18 6V78Z";
    const post = (x) => `<circle class="tz-glow" cx="${x}" cy="112" r="50" fill="url(#tz-lamp)"/><rect x="${x - 2.5}" y="122" width="5" height="70" fill="#2a1d0c"/><rect x="${x - 6}" y="188" width="12" height="5" rx="2" fill="#2a1d0c"/>` +
      `<path d="M${x - 9} 104h18l-3 -7h-12z" fill="#3a2a14"/><rect x="${x - 7.5}" y="104" width="15" height="19" rx="3" fill="#ffd98a" stroke="#3a2a14" stroke-width="2"/><path d="M${x} 104v19" stroke="#3a2a14" stroke-width="1.6"/><ellipse cx="${x}" cy="198" rx="38" ry="7" fill="url(#tz-lamp)" opacity=".55"/>`;
    return `<svg class="tz-art" viewBox="0 0 360 210" role="img" aria-label="Through the gate of zone ${n}"><defs>` +
      '<linearGradient id="tz-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0f2a"/><stop offset=".62" stop-color="#14203f"/><stop offset="1" stop-color="#0b1118"/></linearGradient>' +
      '<radialGradient id="tz-moon"><stop offset="0" stop-color="#fff6d8" stop-opacity=".85"/><stop offset=".3" stop-color="#ffe9a8" stop-opacity=".25"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="tz-lamp"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".95"/><stop offset=".3" stop-color="#ffb84a" stop-opacity=".38"/><stop offset="1" stop-color="#ffb84a" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="tz-hedge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#357a48"/><stop offset=".45" stop-color="#1f4d2f"/><stop offset="1" stop-color="#0d2114"/></linearGradient>' +
      '<linearGradient id="tz-path" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a7c5c"/><stop offset="1" stop-color="#2a251c"/></linearGradient>' +
      '<linearGradient id="tz-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".5" stop-color="#e6b94f"/><stop offset="1" stop-color="#9a7424"/></linearGradient>' +
      '<linearGradient id="tz-low" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>' +
      '<radialGradient id="tz-thru" cx=".5" cy=".62" r=".6"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".55"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>' +
      '<pattern id="tz-leaf" width="15" height="13" patternUnits="userSpaceOnUse"><path d="M2 9q3 -6 7 -3M9 12q2 -5 6 -4M1 3q3 -3 5 -1" stroke="#4c9a60" stroke-width="1.5" fill="none" stroke-linecap="round" opacity=".5"/><circle cx="12" cy="4" r="1.1" fill="#62b877" opacity=".45"/></pattern>' +
      '<clipPath id="tz-clip"><rect width="360" height="210" rx="18"/></clipPath><clipPath id="tz-arch"><path d="' + gap + '"/></clipPath></defs>' +
      '<g clip-path="url(#tz-clip)"><rect width="360" height="210" fill="url(#tz-sky)"/>' + stars +
      '<circle cx="304" cy="34" r="62" fill="url(#tz-moon)"/><circle cx="304" cy="34" r="12" fill="#fff6d8"/><circle cx="300" cy="31" r="2.2" fill="#e9dcae"/><circle cx="308" cy="38" r="1.5" fill="#e9dcae"/>' +
      `<path d="${trees}" fill="#0c1a22"/>` +
      // through the gate: the path running on to the next one, small and lit
      '<g clip-path="url(#tz-arch)"><rect x="134" y="76" width="92" height="138" fill="#0d1526"/><path d="M134 150q46 -16 92 0V214H134Z" fill="#12271a"/>' +
      '<path d="M150 214L176 146h8L210 214Z" fill="url(#tz-path)"/><rect x="134" y="76" width="92" height="138" fill="url(#tz-thru)"/>' +
      '<circle class="tz-glow" cx="180" cy="138" r="20" fill="url(#tz-lamp)"/><path d="M171 148v-9a9 9 0 0 1 18 0v9z" fill="#0d2114" stroke="#ffe2a0" stroke-width="1.6"/><path d="M175.5 148v-8a4.5 4.5 0 0 1 9 0v8z" fill="#ffe9a8"/></g>' +
      // the hedge, with the gate cut through it
      `<path d="${wall}${gap}" fill="url(#tz-hedge)" fill-rule="evenodd"/><path d="${wall}${gap}" fill="url(#tz-leaf)" fill-rule="evenodd"/>` +
      `<path d="${top}" fill="none" stroke="#7fd197" stroke-width="2.4" opacity=".6"/><path d="M0 84H96Q114 84 124 68Q144 37 180 37Q216 37 236 68Q246 84 264 84H360" fill="none" stroke="#0d2114" stroke-width="2" opacity=".5"/>` +
      '<rect y="150" width="360" height="64" fill="url(#tz-low)"/>' +
      '<path d="M134 214V120Q134 76 180 76Q226 76 226 120V214" fill="none" stroke="#08150d" stroke-width="7"/><path d="M130 214V120Q130 72 180 72Q230 72 230 120V214" fill="none" stroke="#e6b94f" stroke-width="1.6" opacity=".7"/>' +
      '<rect y="196" width="360" height="18" fill="#0a1a10"/><path d="M122 214L138 192h84L238 214Z" fill="url(#tz-path)"/>' + post(110) + post(250) +
      // the runner, in the gate
      (hero ? `<circle class="tz-glow" cx="161" cy="170" r="34" fill="url(#tz-lamp)" opacity=".8"/><ellipse cx="161" cy="200" rx="16" ry="4" fill="#000" opacity=".5"/><g class="tz-hero"><g transform="translate(143 139)">${hero.replace("<svg ", '<svg width="36" height="62" ')}</g></g>` : "") + flies +
      // the zone just finished: its number in a wreath, ticked. Before the first zone there is none.
      (n < 1 ? "" : `<g class="tz-medal"><circle cx="180" cy="42" r="27" fill="#14100a" stroke="url(#tz-gold)" stroke-width="3.2"/><circle cx="180" cy="42" r="21.5" fill="none" stroke="#e6b94f" stroke-width="1" opacity=".55"/>${leaves}` +
      `<text x="180" y="${n > 9 ? 52 : 53}" text-anchor="middle" style="font-family:var(--label)" font-weight="700" font-size="${n > 9 ? 27 : 31}" fill="url(#tz-gold)">${n}</text></g>` +
      '<g class="tz-tick"><circle cx="203" cy="60" r="11" fill="#2fa36b" stroke="#08150d" stroke-width="2.5"/><path d="M197.5 60.5l4 4 7.5 -8.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>') + "</g></svg>";
  }
  // ---- fooled by a decoy ----
  // The picture: the same gate at night, but there is no way through it. The arch is hedge from side to side, with
  // a grinning face in it; the OUT sign hangs by one nail; the lanterns burn red; and the runner stands before it.
  function decoyArt(hero, secs) {
    let stars = "";
    [[26, 20, 1], [70, 36, 0.8], [118, 16, 0.9], [244, 22, 0.8], [330, 30, 1], [300, 58, 0.6], [48, 54, 0.6]].forEach((q, i) => { stars += `<circle class="tz-star" style="animation-delay:${(i * 0.41 % 2.2).toFixed(2)}s" cx="${q[0]}" cy="${q[1]}" r="${q[2]}" fill="#ffd9c9"/>`; });
    const top = "M0 78H98Q112 78 120 64Q142 30 180 30Q218 30 240 64Q248 78 262 78H360";
    const wall = top + "V214H0Z", gap = "M134 214V120Q134 76 180 76Q226 76 226 120V214Z";
    const trees = "M0 78V58q10 -16 22 -4q8 -20 24 -8q10 -14 24 0q12 -10 22 6q10 -6 16 8V78ZM360 78V60q-12 -18 -26 -6q-10 -16 -26 -4q-12 -12 -24 4q-10 -8 -18 6V78Z";
    const post = (x) => `<circle class="tz-glow" cx="${x}" cy="112" r="50" fill="url(#dz-lamp)"/><rect x="${x - 2.5}" y="122" width="5" height="70" fill="#2a1d0c"/><rect x="${x - 6}" y="188" width="12" height="5" rx="2" fill="#2a1d0c"/>` +
      `<path d="M${x - 9} 104h18l-3 -7h-12z" fill="#3a2a14"/><rect x="${x - 7.5}" y="104" width="15" height="19" rx="3" fill="#ff8a5c" stroke="#3a2a14" stroke-width="2"/><path d="M${x} 104v19" stroke="#3a2a14" stroke-width="1.6"/><ellipse cx="${x}" cy="198" rx="38" ry="7" fill="url(#dz-lamp)" opacity=".5"/>`;
    return '<svg class="tz-art dz-art" viewBox="0 0 360 210" role="img" aria-label="A false way out: the gate is a wall of hedge with a grinning face"><defs>' +
      '<linearGradient id="dz-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#170a1c"/><stop offset=".62" stop-color="#2b1226"/><stop offset="1" stop-color="#120a10"/></linearGradient>' +
      '<radialGradient id="dz-moon"><stop offset="0" stop-color="#ffb199" stop-opacity=".8"/><stop offset=".3" stop-color="#ff7a5c" stop-opacity=".22"/><stop offset="1" stop-color="#ff7a5c" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="dz-lamp"><stop offset="0" stop-color="#ffb08a" stop-opacity=".95"/><stop offset=".3" stop-color="#ff5a3d" stop-opacity=".36"/><stop offset="1" stop-color="#ff5a3d" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="dz-hedge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f6b44"/><stop offset=".45" stop-color="#1c4129"/><stop offset="1" stop-color="#0b1a10"/></linearGradient>' +
      '<linearGradient id="dz-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#143320"/><stop offset="1" stop-color="#081109"/></linearGradient>' +
      '<radialGradient id="dz-eye"><stop offset="0" stop-color="#fff0e8"/><stop offset=".35" stop-color="#ff5a3d"/><stop offset="1" stop-color="#ff5a3d" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="dz-low" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></linearGradient>' +
      '<linearGradient id="dz-path" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a6a54"/><stop offset="1" stop-color="#2a221c"/></linearGradient>' +
      '<pattern id="dz-leaf" width="15" height="13" patternUnits="userSpaceOnUse"><path d="M2 9q3 -6 7 -3M9 12q2 -5 6 -4M1 3q3 -3 5 -1" stroke="#4c9a60" stroke-width="1.5" fill="none" stroke-linecap="round" opacity=".45"/><circle cx="12" cy="4" r="1.1" fill="#62b877" opacity=".4"/></pattern>' +
      '<clipPath id="dz-clip"><rect width="360" height="210" rx="18"/></clipPath></defs>' +
      '<g clip-path="url(#dz-clip)"><rect width="360" height="210" fill="url(#dz-sky)"/>' + stars +
      '<circle cx="304" cy="34" r="62" fill="url(#dz-moon)"/><circle cx="304" cy="34" r="12" fill="#ffb199"/>' + `<path d="${trees}" fill="#120a12"/>` +
      // the wall, whole: no way through. The arch is only a frame on it, and something in the leaves is smiling.
      `<path d="${wall}" fill="url(#dz-hedge)"/><path d="${wall}" fill="url(#dz-leaf)"/>` +
      `<path d="${gap}" fill="url(#dz-fill)"/><path d="${gap}" fill="url(#dz-leaf)" opacity=".8"/>` +
      `<path d="${top}" fill="none" stroke="#7fd197" stroke-width="2.4" opacity=".5"/>` +
      '<path d="M134 214V120Q134 76 180 76Q226 76 226 120V214" fill="none" stroke="#08150d" stroke-width="7"/><path d="M130 214V120Q130 72 180 72Q230 72 230 120V214" fill="none" stroke="#ff6a4d" stroke-width="1.8" opacity=".85"/>' +
      '<g class="dz-face" transform="translate(0 -22)"><circle cx="164" cy="128" r="13" fill="url(#dz-eye)"/><circle cx="196" cy="128" r="13" fill="url(#dz-eye)"/>' +
      '<path d="M156 121l14 5M204 121l-14 5" stroke="#0b1a10" stroke-width="4" stroke-linecap="round"/><circle cx="164" cy="129" r="2.2" fill="#2a0806"/><circle cx="196" cy="129" r="2.2" fill="#2a0806"/>' +
      '<path d="M154 150q26 22 52 0q-26 9 -52 0z" fill="#ff5a3d"/><path d="M164 154v5M173 156v6M180 157v6M187 156v6M196 154v5" stroke="#2a0806" stroke-width="1.6"/></g>' +
      '<rect y="150" width="360" height="64" fill="url(#dz-low)"/><rect y="196" width="360" height="18" fill="#0a1a10"/><path d="M122 214L138 192h84L238 214Z" fill="url(#dz-path)"/>' + post(110) + post(250) +
      // the sign, hanging by one nail, struck through
      '<g class="dz-sign"><g transform="rotate(-11 152 30)"><path d="M152 30v12" stroke="#c9a052" stroke-width="2"/><rect x="140" y="40" width="82" height="28" rx="4" fill="#2a2108" stroke="#c9a052" stroke-width="2.2"/>' +
      '<text x="181" y="61" text-anchor="middle" style="font-family:var(--label)" font-weight="700" font-size="21" letter-spacing="5" fill="#ffe08a">OUT</text><path d="M146 60L216 47" stroke="#ff4d3d" stroke-width="4.5" stroke-linecap="round"/></g><circle cx="152" cy="30" r="3.2" fill="#e6b94f"/></g>' +
      // the runner, pulled up short
      (hero ? `<ellipse cx="180" cy="201" rx="16" ry="4" fill="#000" opacity=".5"/><g class="dz-hero"><g transform="translate(162 140)">${hero.replace("<svg ", '<svg width="36" height="62" ')}</g></g>` +
        '<g class="dz-bang"><circle cx="206" cy="146" r="10" fill="#ffd36a" stroke="#2a2108" stroke-width="2"/><path d="M206 140v7" stroke="#2a2108" stroke-width="3" stroke-linecap="round"/><circle cx="206" cy="151.5" r="1.7" fill="#2a2108"/></g>' : "") +
      // what it cost
      '<g class="dz-stamp"><g transform="rotate(12 296 146)"><circle cx="296" cy="146" r="32" fill="#2a0806" fill-opacity=".85" stroke="#ff5a3d" stroke-width="3.5"/><circle cx="296" cy="146" r="26" fill="none" stroke="#ff5a3d" stroke-width="1.2" stroke-dasharray="3 4"/>' +
      '<text x="296" y="151" text-anchor="middle" style="font-family:var(--label)" font-weight="700" font-size="25" fill="#ffb39f">+' + secs + '</text><text x="296" y="164" text-anchor="middle" style="font-family:var(--label)" font-weight="700" font-size="8.5" letter-spacing="2" fill="#ff8a70">SECONDS</text></g></g>' +
      "</g></svg>";
  }
  // The screen when a decoy has fooled the runner. d: by (who set it, in words), hero, secs. Button: data-rn="back".
  function decoyShow(el, d) {
    el.innerHTML = '<div class="tz dz">' + decoyArt(d.hero, d.secs) +
      '<div class="tz-head"><i>A false way out' + (d.by ? " · set by " + d.by : "") + "</i><h2>You have been decoyed</h2></div>" +
      '<div class="tz-times one"><div class="tz-time bad"><span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="14" r="7.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 14V9.5M9.5 3h5M12 3v3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>Added to your time</span><b>+' + clock(d.secs * 1000) + "</b></div></div>" +
      '<p class="dz-say">That was not the way out. The real one is somewhere else in this zone.</p>' +
      '<div class="tz-go"><button type="button" class="btn" data-rn="back">Keep looking</button></div>' +
      '<p class="tz-note">The clock is still running.</p></div>';
  }

  // The way through the whole maze: one lamp for each zone. Lit and ticked behind the runner, a ring on the one that
  // comes next, dark ahead, and a diamond for the last zone of all.
  function trackSVG(done, total) {
    const x = (i) => total > 1 ? 16 + i * (308 / (total - 1)) : 170, y = 18;
    let s = `<svg class="tz-track" viewBox="0 0 340 36" role="img" aria-label="${done} of ${total} zones done"><path d="M${x(0)} ${y}H${x(total - 1)}" stroke="#3a3d44" stroke-width="2.5" stroke-dasharray="1 6" stroke-linecap="round"/>`;
    if (done > 1) s += `<path d="M${x(0)} ${y}H${x(done - 1)}" stroke="#e6b94f" stroke-width="3" stroke-linecap="round"/>`;
    for (let i = 0; i < total; i++) {
      const cx = x(i).toFixed(1), last = i === total - 1 && total > 1;
      if (i < done) s += `<circle cx="${cx}" cy="${y}" r="${i === done - 1 ? 8.5 : 6.5}" fill="#e6b94f" stroke="#fff3c4" stroke-width="${i === done - 1 ? 2 : 0}"/><path d="M${cx - 3.2} ${y + 0.3}l2.3 2.4 4.2 -5" fill="none" stroke="#1a1408" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`;
      else if (last) s += `<path class="${i === done ? "tz-next" : ""}" d="M${cx} ${y - 8.5}l8.5 8.5 -8.5 8.5 -8.5 -8.5z" fill="#231012" stroke="#ff9a8a" stroke-width="2"/>`;
      else if (i === done) s += `<circle class="tz-next" cx="${cx}" cy="${y}" r="6.5" fill="#1a1408" stroke="#ffe3a0" stroke-width="2.4"/>`;
      else s += `<circle cx="${cx}" cy="${y}" r="4.6" fill="#1f2228" stroke="#4a4f58" stroke-width="1.5"/>`;
    }
    return s + "</svg>";
  }

  const clock = (ms) => { const t = Math.max(0, ms) / 1000; return Math.floor(t / 60) + ":" + (t % 60).toFixed(1).padStart(4, "0"); };
  const trapName = (k) => (root.DP_TRAPS && root.DP_TRAPS.find(k) ? root.DP_TRAPS.find(k).name : k);
  // The screen at a gate, between two zones. d: n (the zone just done) of total, who (whose zone it was), ms (its
  // time), totalMs (the time so far), hits (the traps that caught the runner), last (the next zone is the last),
  // quit (offer to stop here), hero, count (let the two times count up). Buttons: data-rn="next" and "quit".
  function gateShow(el, d, alive) {
    const TR = root.DP_TRAPS;
    const hits = d.hits.length
      ? '<div class="tz-hits' + (d.hits.length > 2 ? " many" : "") + '"><span>' + (d.hits.length === 1 ? "The trap that caught you" : "The traps that caught you") + '</span><div>' + d.hits.map((k) => '<i title="' + trapName(k) + '">' + (TR ? TR.art(k, 38) : "") + "<small>" + trapName(k) + "</small></i>").join("") + "</div></div>"
      : '<div class="tz-hits clean"><span>A clean run</span><b>No trap caught you in this zone.</b></div>';
    el.innerHTML = '<div class="tz">' + passArt(d.n, d.hero) +
      '<div class="tz-head"><i>' + d.who + "</i><h2>Zone " + d.n + " complete</h2></div>" +
      '<div class="tz-times"><div class="tz-time"><span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="14" r="7.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 14V9.5M9.5 3h5M12 3v3.5M18 7.5l1.6-1.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>This zone</span><b id="tz-zone" data-ms="' + d.ms + '">' + clock(d.ms) + "</b></div>" +
      '<div class="tz-time total"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V10M10 20V4M15 20v-8M20 20V7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>Total time</span><b id="tz-total" data-ms="' + d.totalMs + '">' + clock(d.totalMs) + "</b></div></div>" + hits +
      '<div class="tz-way">' + trackSVG(d.n, d.total) + "<p><b>" + d.n + " of " + d.total + "</b> zones done" + (d.last ? " · <em>the last zone is the Game Master’s, and the hardest</em>" : "") + "</p></div>" +
      '<div class="tz-go"><button type="button" class="btn" data-rn="next">' + (d.last ? "Continue to the last zone" : "Continue to zone " + (d.n + 1)) + "</button>" +
      (d.quit ? '<button type="button" class="btn ghost" data-rn="quit">Save progress and quit</button>' : "") + "</div>" +
      '<p class="tz-note">The clock is stopped. It starts again when you continue.</p></div>';
    // the two times count up to what they are
    const quiet = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (d.count && !quiet && root.requestAnimationFrame) ["tz-zone", "tz-total"].forEach((id) => {
      const b = el.querySelector("#" + id), to = Number(b.getAttribute("data-ms")), from = id === "tz-total" ? Math.max(0, to - d.ms) : 0, t0 = Date.now();
      const tick = () => { if (!alive() || !b.isConnected) return; const k = Math.min(1, (Date.now() - t0) / 800), e = 1 - Math.pow(1 - k, 3); b.textContent = clock(from + (to - from) * e); if (k < 1) root.requestAnimationFrame(tick); };
      b.textContent = clock(from); root.requestAnimationFrame(tick);
    });
  }

  // ---- the sounds of the race, made on the spot: no files ----
  // A footstep, each trap's own noise, the gate, the finish. They start with the runner's first tap (a browser
  // allows no sound before one), they are quiet, and a phone on silent stays silent. Sound is on unless the runner
  // turned it off with the button under the maze; that choice is kept on the device.
  const SND = (() => {
    let ctx = null;
    const off = () => { try { return root.localStorage.getItem("dp-sound") === "off"; } catch (e) { return false; } };
    const ac = () => { const A = root.AudioContext || root.webkitAudioContext; if (!A) return null; if (!ctx) ctx = new A(); if (ctx.state === "suspended" && ctx.resume) ctx.resume(); return ctx; };
    // one voice: a wave sliding from f0 to f1, swelling and dying away
    const tone = (c, type, f0, f1, at, len, vol) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + len + 0.03); };
    // a puff of noise through a filter: gravel, fog, a thud
    const hiss = (c, freq, at, len, vol) => { const n = Math.floor(c.sampleRate * len), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n); const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at; src.buffer = buf; f.type = "lowpass"; f.frequency.value = freq; g.gain.value = vol; src.connect(f); f.connect(g); g.connect(c.destination); src.start(t); };
    const SOUNDS = {
      step: (c) => hiss(c, 900, 0, 0.07, 0.10),
      glue: (c) => { tone(c, "sine", 220, 70, 0, 0.32, 0.22); hiss(c, 500, 0.02, 0.2, 0.12); },
      pull: (c) => tone(c, "triangle", 150, 260, 0, 0.07, 0.10),
      free: (c) => { tone(c, "sine", 300, 900, 0, 0.16, 0.16); },
      pit: (c) => { tone(c, "sine", 520, 60, 0, 0.5, 0.22); hiss(c, 300, 0.42, 0.25, 0.3); },
      fog: (c) => { hiss(c, 1600, 0, 0.9, 0.14); tone(c, "sine", 180, 120, 0, 0.6, 0.06); },
      spin: (c) => { tone(c, "sawtooth", 300, 1200, 0, 0.3, 0.06); tone(c, "sawtooth", 1200, 300, 0.3, 0.3, 0.06); },
      door: (c) => { hiss(c, 2500, 0, 0.06, 0.3); tone(c, "square", 140, 45, 0.04, 0.4, 0.12); },
      decoy: (c) => { tone(c, "square", 330, 311, 0, 0.22, 0.09); tone(c, "square", 247, 233, 0.24, 0.22, 0.09); tone(c, "square", 175, 110, 0.48, 0.5, 0.10); },
      gate: (c) => { [523.25, 659.25, 783.99].forEach((f, i) => tone(c, "sine", f, f, i * 0.11, 0.5, 0.14)); },
      done: (c) => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(c, "triangle", f, f, i * 0.14, i === 3 ? 1.1 : 0.3, 0.16)); },
    };
    return {
      off: off,
      set: (quiet) => { try { root.localStorage.setItem("dp-sound", quiet ? "off" : "on"); } catch (e) {} },
      play: (name) => { if (off() || !SOUNDS[name]) return; try { const c = ac(); if (c) SOUNDS[name](c); } catch (e) {} },
    };
  })();

  // ---- the race itself: for a player, and for the GM's test run of it ----
  // Nothing of a zone is known to this page but what the server has told it. Every step is asked of the server,
  // which walks it, springs any trap, keeps the clock, and answers with what the lantern now lights.
  // opts: api(method, path, body) → a promise of the answer; who(n) → whose zone number n is, in words; hero;
  // toast; leave() to go back to the estate.
  function race(box, opts) {
    const toast = opts.toast || function () {}, HERO = opts.hero || "", TAG = "Game 2 · The Labyrinth";
    const who = opts.who || ((n) => (n ? "Player " + n + "’s zone" : "The Game Master’s zone"));
    let v = null, got = 0, dead = false, busy = false, ticking = null, walking = null, pullT = null, fresh = false, fooledNow = false;
    let me = null, facing = 1, trailCut = 0, glue = 0, pulls = 0, stuckUntil = 0, fogUntil = 0, spinUntil = 0, wasFog = false, wasSpin = false, wasStuck = false;
    const $ = (id) => box.querySelector("#" + id);
    const now = () => Date.now();
    const spun = () => now() < spinUntil;
    const grid = () => M.parse(v.g) || M.blank();
    const total = () => v.totalMs + (v.state === "zone" ? now() - got : 0);

    // what the server says now. In a zone, the timers of whatever a trap is doing are set by this page's own clock.
    function take(res) {
      v = res; got = now();
      if (v.state === "zone") {
        stuckUntil = v.stuck ? got + v.stuck : 0; fogUntil = v.fog ? got + v.fog : 0; spinUntil = v.spin ? got + v.spin : 0;
        wasFog = v.fog > 0; wasSpin = v.spin > 0; wasStuck = v.stuck > 0;
        glue = Math.max(0, v.glue - pulls);
        // Where the runner stands is the server's to say. (While a walk is being shown the figure is still on its
        // way there.) This matters when the same player has the game open on two phones: the one left behind
        // catches up with the other at its next tap.
        if (!busy) me = { r: v.me.r, c: v.me.c };
      }
    }
    function fail(err) {
      busy = false;
      if (dead) return;
      toast((err && err.message) || "That did not go through. Try again.");
      opts.api("GET", "/api/race").then((res) => { if (dead) return; take(res); me = v.me || me; trailCut = 0; paint(); }, function () {});
    }
    // the way from where the runner stands to a square, through open squares the lantern lights
    function pathTo(G, r, c) {
      const ok = (R, C) => M.open(G, R, C) && Math.hypot(R - me.r, C - me.c) <= v.lit;
      if (!ok(r, c)) return null;
      const prev = {}, start = me.r + "," + me.c, seen = new Set([start]), q = [[me.r, me.c]];
      while (q.length) {
        const at = q.shift(), R = at[0], C = at[1];
        if (R === r && C === c) return true;
        for (const d of DIRS) { const k = (R + d[0]) + "," + (C + d[1]); if (!seen.has(k) && ok(R + d[0], C + d[1])) { seen.add(k); prev[k] = 1; q.push([R + d[0], C + d[1]]); } }
      }
      return null;
    }
    function draw() {
      const svg = $("mz-svg");
      if (!svg || !v || v.state !== "zone") return;
      const G = grid(), trail = trailCut ? v.trail.slice(0, Math.max(0, v.trail.length - trailCut)) : v.trail;
      const free = !busy && !glue && now() >= stuckUntil;
      const view = windowOf(G, me); // a big zone is seen through a window that follows the runner
      svg.setAttribute("viewBox", boxOf(view));
      showMini($("mz-mini"), G, me, spun());
      svg.innerHTML = boardSVG(G, { view: view, traps: v.traps, gates: v.gates, walk: { me: me, trail: trail, lit: v.lit, facing: facing, hero: HERO, can: (r, c) => free && !!pathTo(G, r, c), glue: glue ? { left: glue, of: GLUE } : null } });
      svg.style.transform = spun() ? "rotate(180deg)" : "";
    }
    function fx() {
      const el = $("rn-fx");
      if (!el) return;
      const t = now(), chips = [];
      if (t < stuckUntil) chips.push('<span class="rn-chip bad">In a pitfall: ' + Math.ceil((stuckUntil - t) / 1000) + " s</span>");
      if (glue > 0) chips.push('<span class="rn-chip bad">Stuck in glue: tap the maze ' + glue + (glue === 1 ? " more time" : " more times") + " to pull free</span>");
      if (t < fogUntil) chips.push('<span class="rn-chip">Fog: small lantern for ' + Math.ceil((fogUntil - t) / 1000) + " s</span>");
      if (t < spinUntil) chips.push('<span class="rn-chip">Upside down for ' + Math.ceil((spinUntil - t) / 1000) + " s</span>");
      const html = chips.join("");
      if (el.rendered !== html) { el.innerHTML = html; el.rendered = html; }
    }

    // ---- the race is over: the three fastest on their steps, the three who are out, and the whole order ----
    function resultShow() {
      const face = opts.face || (() => ""), rows = v.rows, mine = rows.find((r) => r.n === v.you);
      const name = (n) => (n === v.you ? "You" : "Player " + n);
      const fig = (n, cls) => '<span class="rs-fig ' + (cls || "") + '">' + (face(n) || '<b class="zr-num">' + n + "</b>") + "</span>";
      const top = rows.filter((r) => r.prize), gone = rows.filter((r) => r.out);
      const col = (r) => (r ? '<div class="rs-col p' + r.place + '"><em class="rs-coin">+' + r.prize + "</em>" + fig(r.n) + "<b>" + name(r.n) + "</b><i>" + clock(r.ms) + '</i><div class="rs-step">' + r.place + "</div></div>" : '<div class="rs-col none"></div>');
      const podium = top.length ? '<div class="rs-podium" id="rs-podium">' + col(top[1]) + col(top[0]) + col(top[2]) + "</div>" : '<p class="zr-note">Nobody ran the whole maze, so no coins were won.</p>';
      const what = (r) => (r.state === "done" ? clock(r.ms) : r.state === "ready" ? "Did not set off" : "Reached zone " + Math.min(v.total, r.zones + 1) + " of " + v.total);
      const yours = !mine ? "" : '<div class="rs-you ' + (mine.out ? "bad" : mine.prize ? "good" : "") + '" id="rs-you"><span>Your result</span><b>' +
        (mine.out ? "You are out of the game" : nth(mine.place).trim() ? "You came " + nth(mine.place).trim() : "You won the race") + "</b><p>" +
        (mine.out ? "You were among the last three: " + nth(mine.place) + "of " + rows.length + ". " + (mine.state === "done" ? "Your time was " + clock(mine.ms) + "." : what(mine) + ".")
          : (mine.state === "done" ? "Your time: " + clock(mine.ms) + "." : what(mine) + ".") + (mine.prize ? " You won " + mine.prize + (mine.prize === 1 ? " coin." : " coins.") : " You are through to the next game.")) + "</p></div>";
      box.innerHTML = '<div class="tz rs" id="rc-result"><div class="tz-head"><i>' + TAG + "</i><h2>The race is over</h2></div>" + podium + yours +
        (gone.length ? '<h3 class="zr-h bad">Out of the game</h3><div class="rs-gone" id="rs-gone">' + gone.map((r) => '<div class="rs-lost">' + fig(r.n, "dim") + "<b>" + name(r.n) + "</b><i>" + what(r) + "</i></div>").join("") + "</div>" : "") +
        '<h3 class="zr-h">The whole order</h3><div class="rs-rows" id="rs-rows">' + rows.map((r) =>
          '<div class="rs-row' + (r.n === v.you ? " me" : "") + (r.out ? " out" : "") + '"><b class="rs-place">' + r.place + "</b>" + fig(r.n, "small") + '<div class="rs-who"><b>' + name(r.n) + "</b><span>" + what(r) + "</span></div>" +
          (r.prize ? '<em class="rs-chip win">+' + r.prize + "</em>" : r.out ? '<em class="rs-chip lost">Out</em>' : "") + "</div>").join("") + "</div>" +
        '<div class="tz-go"><button type="button" class="btn" data-rn="quit">Back to the estate</button></div></div>';
      if (opts.seen) opts.seen(v);
    }

    // ---- the screens ----
    const rule = (icon, head, text) => '<div class="rc-rule"><svg viewBox="0 0 24 24" aria-hidden="true">' + icon + "</svg><p><b>" + head + "</b> " + text + "</p></div>";
    function paint() {
      if (dead) return;
      if (!v) { box.innerHTML = '<p class="mz-wait">Finding the maze…</p>'; return; }
      if (v.state === "result") { resultShow(); return; }
      if (v.out) { box.innerHTML = '<div class="ts-head"><i>' + TAG + "</i><h2>The Labyrinth</h2><p>You are out of the game, so you do not run the maze.</p></div>"; return; }
      if (!v.state) { box.innerHTML = '<div class="ts-head"><i>' + TAG + "</i><h2>The Labyrinth</h2><p>The race has not begun. The Game Master will say when.</p></div>"; return; }
      if (v.state === "ready") {
        box.innerHTML = '<div class="tz" id="rc-ready">' + passArt(0, HERO) + '<div class="tz-head"><i>Game 2</i><h2>The Labyrinth</h2></div><div class="rc-rules">' +
          rule('<path d="M9 3h6M12 3v3M7 9h10l-1.5 11h-7zM12 12v5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>', v.total + " zones, in the dark.", "Find the way OUT of each one.") +
          rule('<circle cx="12" cy="14" r="7.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 14V9.5M9.5 3h5M12 3v3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>', "The clock runs inside a zone.", "It does not stop if you leave the page.") +
          rule('<path d="M5 21V11a7 7 0 0 1 14 0v10M9 21v-9a3 3 0 0 1 6 0v9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>', "It stands still at every gate.", "Rest there, or save your place and come back.") +
          rule('<path d="M12 3l9 16H3zM12 10v4M12 16.5v.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>', "Traps are hidden.", "Each one catches you once." + (v.own ? " Zone " + v.own + " is your own: you see all of it, and your traps do nothing to you." : "")) +
          '</div><div class="tz-go"><button type="button" class="btn" data-rn="next">Enter zone 1</button><button type="button" class="btn ghost" data-rn="quit">Not now</button></div>' +
          '<p class="tz-note">The three fastest win 5, 3 and 1 coins. The three slowest are out of the game.<br>The last zone is the Game Master\u2019s, and the hardest.</p></div>';
        return;
      }
      if (v.state === "gate") {
        box.innerHTML = '<div id="rn-through"></div>';
        gateShow($("rn-through"), { n: v.i + 1, total: v.total, who: who(v.done.n), ms: v.done.ms, totalMs: v.totalMs, hits: v.done.hits, last: v.last, quit: true, hero: HERO, count: fresh }, () => !dead && v && v.state === "gate");
        fresh = false;
        return;
      }
      if (v.state === "done") {
        const hits = v.log.reduce((k, z) => k + z.hits.length, 0);
        box.innerHTML = '<div class="tz" id="rc-done">' + passArt(v.total, HERO) + '<div class="tz-head"><i>' + TAG + "</i><h2>You are through</h2></div>" +
          '<div class="tz-times one"><div class="tz-time total"><span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="14" r="7.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 14V9.5M9.5 3h5M12 3v3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>Your time for ' + (v.total === 1 ? "this zone" : "the whole maze") + '</span><b id="tz-total">' + clock(v.totalMs) + "</b></div></div>" +
          '<div class="tz-way">' + trackSVG(v.total, v.total) + "<p><b>" + (v.total === 1 ? "The zone is</b>" : "All " + v.total + "</b> zones") + " done · " + hits + (hits === 1 ? " trap caught you" : " traps caught you") + "</p></div>" +
          '<table class="rn-table"><thead><tr><th>Zone</th><th>Time</th><th>Traps that caught you</th></tr></thead><tbody>' + v.log.map((z, i) =>
            "<tr><td><b>" + (i + 1) + "</b> " + who(z.n) + "</td><td>" + clock(z.ms) + "</td><td>" + (z.hits.length ? z.hits.map(trapName).join(", ") : "None") + "</td></tr>").join("") + "</tbody></table>" +
          '<p class="tz-note">Your time is kept. The Game Master will announce the result.</p>' +
          '<div class="tz-go"><button type="button" class="btn" data-rn="quit">Back to the estate</button></div></div>';
        return;
      }
      // in a zone
      if (!$("rc-play")) {
        box.innerHTML = '<div id="rc-play"><div class="ts-head"><i>' + TAG + '</i><h2 id="rn-title"></h2><p id="rn-who"></p></div>' +
          '<div class="mz-board"><svg id="mz-svg" viewBox="' + boxOf(geo(M.blank()).VB) + '" role="img" aria-label="The zone, in the dark"></svg></div>' +
          '<div class="mz-clock"><span>Your time</span><span class="mz-mini" id="mz-mini" hidden></span><b id="mz-clock">' + clock(total()) + "</b></div>" +
          '<div class="rn-fx" id="rn-fx"></div><p class="mz-hint" id="rc-hint"></p><button type="button" class="link rc-sound" id="rc-sound" data-rn="sound">' + (SND.off() ? "Sound is off. Turn it on" : "Sound is on. Turn it off") + "</button></div>";
        $("mz-svg").addEventListener("pointerdown", tap);
      }
      $("rn-title").textContent = "Zone " + (v.i + 1) + " of " + v.total;
      $("rn-who").textContent = who(v.owner);
      $("rc-hint").textContent = v.own ? "This is your own zone. You can see all of it, and your traps do nothing to you. Walk to the way OUT." : grid().length > SPAN ? "A bigger zone: you see part of it, and the small map shows where you are. Find the way OUT." : "Tap a lit square to walk there. Find the way OUT. The clock is running.";
      draw(); fx();
    }

    // ---- what the runner does ----
    function cellAt(e) { return cellOf($("mz-svg"), e, grid().length, spun()); }
    function tap(e) {
      if (dead || !v || v.state !== "zone") return;
      if (glue > 0) return pull();
      const w = cellAt(e);
      if (w) walkTo(w[0], w[1]);
    }
    function walkTo(r, c) {
      if (dead || busy || fooledNow || !v || v.state !== "zone") return;
      if (glue > 0) return pull();
      if (r === me.r && c === me.c) return;
      if (now() < stuckUntil) return toast("Stuck in the pitfall for " + Math.ceil((stuckUntil - now()) / 1000) + " more seconds.");
      const G = grid();
      if (!pathTo(G, r, c)) return toast(G[r][c] && Math.hypot(r - me.r, c - me.c) <= v.lit ? "That is a hedge." : "You can only walk where your lantern shines.");
      busy = true;
      opts.api("POST", "/api/race/step", { r: r, c: c }).then(walked, fail);
    }
    // the server has walked it: this page walks it too, square by square, and then shows where that leaves them
    function walked(res) {
      if (dead) return;
      const steps = res.walk || [], on = res.state === "zone";
      if (on) take(res); // the lantern has shown more; a zone just finished is walked on the picture as it was
      let j = 0;
      const next = () => {
        if (dead) return;
        if (j < steps.length) {
          const sq = steps[j];
          if (sq[1] !== me.c) facing = sq[1] > me.c ? 1 : -1;
          me = { r: sq[0], c: sq[1] }; trailCut = on ? steps.length - 1 - j : 0; j++;
          draw();
          SND.play("step");
          walking = setTimeout(next, STEP);
          return;
        }
        busy = false; trailCut = 0;
        if (!on) { take(res); fresh = true; }
        else me = { r: v.me.r, c: v.me.c };
        if (res.sprung) SND.play(res.sprung);
        else if (!on) SND.play(res.state === "done" ? "done" : "gate");
        if (res.sprung === "decoy" && on) return decoyed();
        if (res.said) toast(res.said);
        paint();
        if (!on && box.scrollIntoView) box.scrollIntoView({ block: "start" });
      };
      next();
    }
    // Fooled by a decoy: a screen says so, over the zone, until the runner goes back to it. The clock runs on.
    function decoyed() {
      paint();
      let el = $("rc-decoy");
      if (!el) { el = document.createElement("div"); el.id = "rc-decoy"; box.appendChild(el); }
      $("rc-play").hidden = true; el.hidden = false; fooledNow = true;
      decoyShow(el, { by: opts.name ? opts.name(v.owner) : v.owner ? "Player " + v.owner : "the Game Master", hero: HERO, secs: M.RUN.DECOY / 1000 });
      if (box.scrollIntoView) box.scrollIntoView({ block: "start" });
    }
    function undecoy() {
      const el = $("rc-decoy");
      fooledNow = false;
      if (el) el.remove();
      if ($("rc-play")) $("rc-play").hidden = false;
      draw(); fx();
    }
    // held in glue: every tap on the maze is one pull. They are counted here at once and told to the server in handfuls.
    function pull() {
      if (dead || !v || v.state !== "zone" || glue <= 0) return;
      glue--; pulls++;
      SND.play(glue > 0 ? "pull" : "free");
      draw(); fx();
      clearTimeout(pullT);
      if (glue <= 0) tell(); else pullT = setTimeout(tell, 220);
    }
    function tell() {
      clearTimeout(pullT);
      if (dead || !pulls) return;
      const n = pulls;
      pulls = 0;
      opts.api("POST", "/api/race/pull", { n: n }).then((res) => { if (dead) return; take(res); if (res.said && !glue) toast(res.said); draw(); fx(); }, fail);
    }
    function enter() {
      if (dead || busy) return;
      busy = true;
      opts.api("POST", "/api/race/enter", {}).then((res) => {
        busy = false;
        if (dead) return;
        take(res); me = v.me ? { r: v.me.r, c: v.me.c } : null; facing = 1; trailCut = 0; pulls = 0;
        paint();
        if (box.scrollIntoView) box.scrollIntoView({ block: "start" });
      }, fail);
    }

    box.onclick = (e) => {
      const b = e.target.closest("[data-rn]");
      if (!b) return;
      const what = b.getAttribute("data-rn");
      if (what === "next") enter();
      else if (what === "back") undecoy();
      else if (what === "sound") { const quiet = !SND.off(); SND.set(quiet); b.textContent = quiet ? "Sound is off. Turn it on" : "Sound is on. Turn it off"; if (!quiet) SND.play("gate"); }
      else if (what === "quit") { if (v && v.state === "gate") toast("Your place is saved. Come back to the arena to go on."); if (opts.leave) opts.leave(); }
    };
    ticking = setInterval(() => {
      if (dead || !v || v.state !== "zone") return;
      const el = $("mz-clock");
      if (el) el.textContent = clock(total());
      const t = now(), f = t < fogUntil, sp = t < spinUntil, st = t < stuckUntil;
      // the fog lifts: ask what the full lantern shows. The world turns back, the pit lets go: draw it again.
      if (wasFog && !f && !busy) { wasFog = false; opts.api("GET", "/api/race").then((res) => { if (dead || busy || res.state !== "zone") return; take(res); draw(); fx(); }, function () {}); }
      if (sp !== wasSpin || st !== wasStuck) { wasSpin = sp; wasStuck = st; draw(); }
      fx();
    }, 100);

    paint();
    opts.api("GET", "/api/race").then((res) => { if (dead) return; take(res); me = v.me ? { r: v.me.r, c: v.me.c } : null; paint(); }, (err) => { if (!dead) box.innerHTML = '<p class="mz-wait">' + ((err && err.message) || "The maze could not be reached.") + "</p>"; });
    return {
      destroy: function () { dead = true; clearInterval(ticking); clearTimeout(walking); clearTimeout(pullT); box.onclick = null; },
      // for tests: what this page knows, and a way to send the runner to a square
      state: function () { return v ? Object.assign({}, v, { at: me, busy: busy, glueNow: glue, decoyed: fooledNow, ms: v.state ? total() : 0 }) : null; },
      walkTo: walkTo,
    };
  }

  // ---- a builder's report: how their zone is doing in the race ----
  // Shown where the workshop was, once the race course is set. opts.report is what the server says (mazeReport):
  // who has come through the zone, slowest first, the time each took and the traps that caught them; how many
  // runners each trap has caught; and how the zone stands against the others.
  // opts: report; who(n) → a runner in words; face(n) → their figure, if the page has it; mine → the builder's number.
  const nth = (k) => (k === 1 ? "" : k + (k % 10 === 1 && k % 100 !== 11 ? "st " : k % 10 === 2 && k % 100 !== 12 ? "nd " : k % 10 === 3 && k % 100 !== 13 ? "rd " : "th "));
  function report(box, opts) {
    const R = opts.report, TR = root.DP_TRAPS, who = opts.who || ((n) => (n ? "Player " + n : "The Game Master")), face = opts.face || (() => "");
    const G = M.parse(R.g) || M.blank(), VB = geo(G).VB, through = R.rows.length;
    const icon = (k) => (TR ? '<span class="zr-ic" title="' + trapName(k) + '">' + TR.art(k, 30) + "</span>" : trapName(k));
    // the zone as it is run, every trap in plain sight, and on each the number of runners it has caught
    const badges = R.t.map((t) => {
      const x = t.c * CELL + CELL - 13, y = t.r * CELL + 12, hot = t.caught > 0;
      return `<g class="zr-badge"><circle cx="${x}" cy="${y}" r="13" fill="${hot ? "#d8442f" : "#3a3f3c"}" stroke="#0b0c0e" stroke-width="2.5"/><text x="${x}" y="${y + 5.5}" text-anchor="middle" font-family="var(--label, sans-serif)" font-weight="700" font-size="16" fill="${hot ? "#fff" : "#aeb5ae"}">${t.caught}</text></g>`;
    }).join("");
    const slow = R.rows[0], worst = Math.max(1, slow ? slow.ms : 1);
    const head = '<div class="ts-head"><i>Game 2 · The Labyrinth</i><h2>Your zone in the race</h2><p>' +
      (through ? "<b>" + through + " of " + R.runners + "</b> runners have come through it." : "Nobody has come through it yet.") +
      (R.inside ? " " + (R.inside === 1 ? "One is" : R.inside + " are") + " inside it now." : "") +
      " It is zone " + (R.i + 1) + " of " + R.total + " in the maze.</p></div>";
    const board = '<div class="mz-board zr-board"><svg id="zr-svg" viewBox="' + boxOf(VB) + '" role="img" aria-label="Your zone, with the number of runners each trap has caught">' + boardSVG(G, { traps: R.t }) + badges + "</svg></div>" +
      (R.t.length ? '<p class="zr-key"><span class="zr-dot">3</span>The number on a trap is how many runners it caught.</p>' : '<p class="zr-key">You set no traps in it.</p>');
    const tile = (cls, label, big) => '<div class="tz-time ' + cls + '"><span>' + label + "</span><b>" + big + "</b></div>";
    const tiles = through ? '<div class="tz-times zr-tiles" id="zr-tiles">' +
      tile("total", "Average time", clock(R.avg)) +
      tile(R.sprung ? "bad" : "", "Traps sprung", String(R.sprung)) +
      "</div>" : "";
    // against the other zones: two bars, and where it ranks. The whole table only for a builder who has run the maze.
    const scale = Math.max(R.avg, R.othersAvg, 1);
    const bar = (cls, label, ms, of) => '<div class="zr-bar ' + cls + '"><span>' + label + '</span><i><em style="width:' + Math.max(4, Math.round(ms / of * 100)) + '%"></em></i><b>' + clock(ms) + "</b></div>";
    let versus = "";
    if (through && R.of > 1) {
      versus = '<h3 class="zr-h">How it compares</h3><div class="zr-vs" id="zr-vs">' + bar("me", "Your zone", R.avg, scale) + bar("", "The other zones players built, on average", R.othersAvg, scale) +
        '<p class="zr-rank"><b>' + (R.rank === 1 ? "The hardest" : "The " + nth(R.rank) + "hardest") + "</b> of the " + R.of + " zones players built that have been run so far. Harder means a longer average time through.</p></div>";
    }
    if (R.table && R.table.length) {
      // every zone: the average time through it, and beside it this player's own time there, with the difference in words
      const top = Math.max.apply(null, R.table.map((z) => Math.max(z.avg, z.mine || 0)).concat(1));
      const pct = (ms) => Math.max(3, Math.round(ms / top * 100));
      const gap = (z) => { const d = z.mine - z.avg, secs = Math.abs(d) / 1000, t = secs >= 60 ? clock(Math.abs(d)) : (secs < 10 ? secs.toFixed(1) : Math.round(secs)) + " s"; return Math.abs(d) < 500 ? '<em class="zc-gap even">Level with the average</em>' : '<em class="zc-gap ' + (d < 0 ? "good" : "bad") + '">' + (d < 0 ? "▲ " : "▼ ") + t + (d < 0 ? " faster" : " slower") + "</em>"; };
      versus += '<h3 class="zr-h">Every zone, the hardest first</h3><p class="zc-key"><span class="zc-sw avg"></span>Average of everyone<span class="zc-sw you"></span>Your time</p><div class="zr-table" id="zr-table">' + R.table.map((z, k) =>
        '<div class="zc' + (z.n === opts.mine ? " me" : z.n === 0 ? " last" : "") + '"><div class="zc-head"><b>' + (k + 1) + ". " + (z.n === opts.mine ? "Your zone" : z.n ? who(z.n) + "’s zone" : "The Game Master’s zone") + "</b>" + (z.mine != null ? gap(z) : "") + "</div>" +
        '<div class="zc-line avg"><span>Average</span><i><em style="width:' + pct(z.avg) + '%"></em></i><b>' + clock(z.avg) + "</b></div>" +
        (z.mine != null ? '<div class="zc-line you"><span>You</span><i><em style="width:' + pct(z.mine) + '%"></em></i><b>' + clock(z.mine) + "</b></div>"
          : '<p class="zc-none">' + (z.n === opts.mine ? "You built this one, so your own time in it does not count." : "You have not run this zone yet.") + "</p>") + "</div>").join("") + "</div>";
    }
    const rows = through ? '<h3 class="zr-h">Who came through, slowest first</h3><div class="zr-rows" id="zr-rows">' + R.rows.map((r) =>
      '<div class="zr-row"><span class="zr-face">' + (face(r.n) || '<b class="zr-num">' + r.n + "</b>") + '</span><div class="zr-who"><b>' + who(r.n) + "</b><span>" +
      (r.hits.length ? r.hits.map(icon).join("") : '<em class="zr-clean">No trap caught them</em>') + '</span></div><div class="zr-time"><b>' + clock(r.ms) + '</b><i><em style="width:' + Math.max(4, Math.round(r.ms / worst * 100)) + '%"></em></i></div></div>').join("") + "</div>"
      : '<p class="zr-note">When a runner finds the way out of your zone, they are listed here with their time and the traps that caught them.</p>';
    // the race itself, as it stands: everyone, in order
    const S = R.standings || [];
    // gold, silver and bronze for the first three in the order (not for anyone who has not set off)
    // Struck medals: a striped silk ribbon through a gilt clasp, a milled rim, a recessed field with a laurel and
    // the place number in relief, a sheen across the face, and a slow glint for the gold.
    const medal = (k) => {
      const M = [
        { hi: "#fff4c4", mid: "#f1c84b", lo: "#a8761a", deep: "#5e3d06", rib: ["#b3202a", "#f3d27a", "#7d1219"] },
        { hi: "#ffffff", mid: "#d5dae1", lo: "#8b939e", deep: "#3c424b", rib: ["#1f4f8f", "#e9edf2", "#163a6b"] },
        { hi: "#ffd9b5", mid: "#d08a52", lo: "#87502a", deep: "#3f2210", rib: ["#1f6b45", "#e6b88c", "#144a2f"] },
      ][k - 1], id = "zm" + k;
      const notches = Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return `<line x1="${(22 + 15.2 * Math.cos(a)).toFixed(2)}" y1="${(34 + 15.2 * Math.sin(a)).toFixed(2)}" x2="${(22 + 16.6 * Math.cos(a)).toFixed(2)}" y2="${(34 + 16.6 * Math.sin(a)).toFixed(2)}"/>`; }).join("");
      const leaf = (x, y, r) => `<ellipse cx="${x}" cy="${y}" rx="1.25" ry="2.4" transform="rotate(${r} ${x} ${y})"/>`;
      const laurel = [leaf(12.6, 38, -30), leaf(12.2, 33.6, -10), leaf(13.4, 29.4, 12), leaf(31.4, 38, 30), leaf(31.8, 33.6, 10), leaf(30.6, 29.4, -12)].join("");
      return `<svg class="zr-medal m${k}" viewBox="0 0 44 52" role="img" aria-label="${["Gold", "Silver", "Bronze"][k - 1]} medal, place ${k}"><defs>` +
        `<linearGradient id="${id}r" x1="0" x2="1"><stop offset="0" stop-color="${M.rib[2]}"/><stop offset=".3" stop-color="${M.rib[0]}"/><stop offset=".42" stop-color="${M.rib[1]}"/><stop offset=".58" stop-color="${M.rib[1]}"/><stop offset=".7" stop-color="${M.rib[0]}"/><stop offset="1" stop-color="${M.rib[2]}"/></linearGradient>` +
        `<linearGradient id="${id}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${M.hi}"/><stop offset=".35" stop-color="${M.mid}"/><stop offset=".7" stop-color="${M.lo}"/><stop offset="1" stop-color="${M.mid}"/></linearGradient>` +
        `<linearGradient id="${id}f" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${M.hi}"/><stop offset=".45" stop-color="${M.mid}"/><stop offset="1" stop-color="${M.lo}"/></linearGradient>` +
        `<linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
        `<clipPath id="${id}c"><circle cx="22" cy="34" r="13"/></clipPath></defs>` +
        // the ribbon, folded in a V behind the clasp
        `<path d="M10 1h10l5 15h-10z" fill="url(#${id}r)"/><path d="M34 1H24l-5 15h10z" fill="url(#${id}r)"/><path d="M15 16h14l-2-4H17z" fill="#000" opacity=".25"/>` +
        // the clasp
        `<rect x="15.5" y="14" width="13" height="5" rx="1.6" fill="url(#${id}m)" stroke="${M.deep}" stroke-width=".6"/><rect x="17" y="15.2" width="10" height="1" rx=".5" fill="${M.hi}" opacity=".8"/>` +
        // the disc: shadow, milled rim, recessed field
        `<circle cx="22.6" cy="35" r="16.8" fill="#000" opacity=".35"/><circle cx="22" cy="34" r="16.6" fill="url(#${id}m)"/>` +
        `<g stroke="${M.deep}" stroke-width=".7" opacity=".55">${notches}</g>` +
        `<circle cx="22" cy="34" r="14.2" fill="${M.deep}" opacity=".55"/><circle cx="22" cy="34" r="13.4" fill="url(#${id}f)"/>` +
        `<circle cx="22" cy="34" r="13.4" fill="none" stroke="${M.hi}" stroke-width=".6" opacity=".7"/>` +
        // laurel and the number, struck in relief: a dark cut below, a light edge above
        `<g fill="${M.deep}" opacity=".55">${laurel}</g>` +
        `<text x="22" y="41" text-anchor="middle" font-family="var(--label, sans-serif)" font-weight="700" font-size="18" fill="${M.hi}" opacity=".9">${k}</text>` +
        `<text x="22" y="40" text-anchor="middle" font-family="var(--label, sans-serif)" font-weight="700" font-size="18" fill="${M.deep}">${k}</text>` +
        // the sheen, and for the gold a glint that crosses the face now and then
        `<g clip-path="url(#${id}c)"><path d="M6 22 L38 22 L38 27 Q22 31 6 27z" fill="#fff" opacity=".22"/>` +
        (k === 1 ? `<rect class="zr-glint" x="-14" y="18" width="9" height="34" fill="url(#${id}s)" transform="skewX(-20)"/>` : "") + `</g></svg>`;
    };
    const how = (r) => (r.state === "done" ? "Finished · " + clock(r.ms) : r.state === "ready" ? (R.over ? "Did not set off" : "Not set off yet") : (r.state === "zone" && !R.over ? "In zone " : "Reached zone ") + Math.min(R.total, r.zones + 1) + " of " + R.total + " · " + clock(r.ms));
    const live = S.length ? '<h3 class="zr-h">' + (R.over ? "The final order" : 'The race right now <em class="zr-live">Live</em>') + '</h3><div class="rs-rows" id="zr-live">' + S.map((r) =>
      '<div class="rs-row' + (r.n === opts.mine ? " me" : "") + '"><b class="rs-place">' + (r.state === "ready" && !R.over ? "–" : r.state !== "ready" && r.place <= 3 ? medal(r.place) : r.place) + '</b><span class="rs-fig small">' + (face(r.n) || '<b class="zr-num">' + r.n + "</b>") + '</span><div class="rs-who"><b>' + (r.n === opts.mine ? "You" : who(r.n)) + "</b><span>" + how(r) + "</span></div></div>").join("") + "</div>" : "";
    box.innerHTML = '<div class="zr" id="zr">' + head + live + '<h3 class="zr-h">Your zone</h3>' + board + tiles + versus + rows + "</div>";
    return { destroy: function () { box.innerHTML = ""; }, report: true };
  }

  root.DP_MAZEUI = { mount: mount, thumb: thumb, race: race, report: report };
})(typeof self !== "undefined" ? self : globalThis);
