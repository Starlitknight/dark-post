// Dark Post, Game 2: The Labyrinth. The maze workshop: where a player shapes their own zone and sets their traps.
// The rules of a zone are in maze.js (shared with the server); this file is only the board and the fingers on it.
// Every change is sent to the server as it is made. Nothing is kept in the browser.
(function (root) {
  const M = root.MAZE, N = M.N, ENTRY = M.ENTRY, EXIT = M.EXIT, DIRS = M.DIRS, isIn = M.isIn, isOut = M.isOut;
  const CELL = 60, B = 24, H = 14, W = N * CELL;
  const VB = { x: -B, y: -B - H, w: W + 2 * B, h: W + 2 * B + H };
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
  let DEFS = "";
  function defs() {
    return DEFS || (DEFS = `<defs>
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
  function hedgeShape(g) {
    let s = rect(-B, -B, W + 2 * B, B) + rect(-B, W, W + 2 * B, B);
    s += rect(-B, -B, B, ENTRY * CELL + B) + rect(-B, (ENTRY + 1) * CELL, B, W - (ENTRY + 1) * CELL + B);
    s += rect(W, -B, B, EXIT * CELL + B) + rect(W, (EXIT + 1) * CELL, B, W - (EXIT + 1) * CELL + B);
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
    let s = `<svg viewBox="-2 -2 64 64" width="${size || 96}" height="${size || 96}" aria-hidden="true"><rect x="-2" y="-2" width="64" height="64" rx="5" fill="#2f6b3c"/>`;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!g[r][c]) s += `<rect x="${c * 10 + 0.5}" y="${r * 10 + 0.5}" width="9" height="9" rx="1.5" fill="${isIn(r, c) ? "#35C2B0" : isOut(r, c) ? "#f3d98f" : "#15130f"}"/>`;
    for (const t of traps || []) s += `<circle cx="${t.c * 10 + 5}" cy="${t.r * 10 + 5}" r="3.2" fill="${COL[t.k] || "#fff"}" stroke="#0b0c0e" stroke-width="1"/>`;
    return s + "</svg>";
  }

  function mount(box, opts) {
    const TR = root.DP_TRAPS, toast = opts.toast || function () {};
    const HERO = opts.hero || "";
    let g = M.parse(opts.zone.g) || M.blank();
    let traps = (opts.zone.t || []).map((t) => ({ r: t.r, c: t.c, k: t.k }));
    let owned = (opts.zone.owned || []).slice();
    let lockedAll = !!opts.zone.locked;
    let tool = "wall", pick = null, mode = "design";
    let me = null, startAt = 0, ticking = null, trail = [], walking = null, facing = 1;
    let bad = null, badT = null, saveT = null, saveN = 0, saved = "saved", dead = false, dealing = false;
    const $ = (id) => box.querySelector("#" + id);

    box.innerHTML =
      '<div class="ts-head"><i>Game 2 · The Labyrinth</i><h2>Build your zone</h2>' +
      "<p>Every other player has to run through your zone, from IN to OUT, in the dark. This layout was made for you alone, and it is a hard one. Change the hedges as you like, then set your traps. Your own traps never catch you, and each one catches an opponent only once.</p></div>" +
      '<div class="mz-board"><svg id="mz-svg" viewBox="' + [VB.x, VB.y, VB.w, VB.h].join(" ") + '" role="img" aria-label="Your zone: a 6 by 6 hedge maze"></svg></div>' +
      '<div id="mz-design"><div class="mz-tools"><button type="button" class="mz-tool on" data-mz="wall">Hedges</button><button type="button" class="mz-tool" data-mz="trap">Traps</button></div>' +
      '<p class="mz-hint" id="mz-hint"></p><div class="mz-tray" id="mz-tray" hidden></div></div>' +
      '<div class="mz-status" id="mz-status"></div>' +
      '<div class="mz-row" id="mz-actions"><button type="button" class="btn ghost" data-mz="walk">Walk it yourself</button></div>' +
      '<button type="button" class="mz-auto" id="mz-auto" data-mz="auto">Want a different layout? Deal me a new one</button>' +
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
      const P = M.route(g);
      let s = defs() + `<defs><g id="mz-hedge">${hedgeShape(g)}</g></defs>`;
      s += `<rect x="${VB.x}" y="${VB.y}" width="${VB.w}" height="${VB.h}" fill="url(#mz-gravel)"/>`;
      let grid = ""; for (let i = 1; i < N; i++) grid += `M${i * CELL} 0V${W}M0 ${i * CELL}H${W}`;
      s += `<path d="${grid}" stroke="#ffffff" stroke-opacity=".06" stroke-width="1" stroke-dasharray="2 6"/>`;
      const iy = ENTRY * CELL + CELL / 2, oy = EXIT * CELL + CELL / 2, font = 'style="font-family:var(--label)" font-weight="700" font-size="17" letter-spacing="3"';
      s += `<ellipse cx="14" cy="${iy}" rx="62" ry="40" fill="url(#mz-glowT)"/><ellipse cx="${W - 14}" cy="${oy}" rx="62" ry="40" fill="url(#mz-glowG)"/>`;
      s += `<path d="M${-B + 4} ${iy - 9} l12 9 -12 9" fill="none" stroke="#7ff0de" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><text x="30" y="${iy + 6}" text-anchor="middle" ${font} fill="#bff8ef">IN</text>`;
      s += `<path d="M${W + 8} ${oy - 9} l12 9 -12 9" fill="none" stroke="#ffe3a0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><text x="${W - 30}" y="${oy + 6}" text-anchor="middle" ${font} fill="#ffe9b0">OUT</text>`;
      for (const t of traps) s += `<ellipse cx="${t.c * CELL + 30}" cy="${t.r * CELL + 46}" rx="20" ry="6" fill="#000" opacity=".45"/><g transform="translate(${t.c * CELL + 9} ${t.r * CELL + 7})">${icon(t.k, 42)}</g>`;
      if (bad) s += `<rect x="${bad.c * CELL + 4}" y="${bad.r * CELL + 4}" width="${CELL - 8}" height="${CELL - 8}" rx="10" fill="#FF5A4D2e" stroke="#FF5A4D" stroke-width="3"/>`;
      // hedges: a soft shadow, the dark side you see, then the moonlit top
      s += `<use href="#mz-hedge" fill="#000" opacity=".6" filter="url(#mz-soft)" transform="translate(6 8)"/>`;
      s += `<use href="#mz-hedge" fill="url(#mz-leafD)"/><use href="#mz-hedge" fill="url(#mz-face)"/>`;
      s += `<use href="#mz-hedge" fill="#7dbb78" opacity=".55" transform="translate(-1.5 ${-H - 2.5})"/>`;
      s += `<use href="#mz-hedge" fill="url(#mz-leaf)" transform="translate(0 ${-H})"/><mask id="mz-topm" maskUnits="userSpaceOnUse" x="${VB.x}" y="${VB.y}" width="${VB.w}" height="${VB.h}"><use href="#mz-hedge" fill="#fff" transform="translate(0 ${-H})"/></mask><rect x="${VB.x}" y="${VB.y}" width="${VB.w}" height="${VB.h}" fill="url(#mz-moon)" mask="url(#mz-topm)"/>`;
      s += lantern(-B / 2, ENTRY * CELL - H - 4) + lantern(-B / 2, (ENTRY + 1) * CELL - H + 10) + lantern(W + B / 2, EXIT * CELL - H - 4) + lantern(W + B / 2, (EXIT + 1) * CELL - H + 10);
      // walking: the runner, their trail, and the dark beyond the lantern
      if (mode === "walk" && me) {
        const cx = me.c * CELL + 30, cy = me.r * CELL + 30;
        s += trail.map((p) => `<circle cx="${p[1] * CELL + 30}" cy="${p[0] * CELL + 30}" r="4" fill="#f3d98f" opacity=".4"/>`).join("");
        s += `<circle cx="${cx}" cy="${cy}" r="${CELL * 1.6}" fill="url(#mz-lamp)"/>`;
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if ((r !== me.r || c !== me.c) && Math.hypot(r - me.r, c - me.c) <= LIT && pathTo(r, c)) s += `<circle cx="${c * CELL + 30}" cy="${r * CELL + 30}" r="9" fill="none" stroke="#ffe3a0" stroke-opacity=".55" stroke-width="2"/><circle cx="${c * CELL + 30}" cy="${r * CELL + 30}" r="3" fill="#ffe3a0" opacity=".6"/>`;
        const sw = 42, sh = sw * 124 / 72;
        if (HERO) s += `<g transform="translate(${cx} ${cy + 26}) scale(${facing} 1)"><g transform="translate(${-sw / 2} ${-sh})">${HERO.replace("<svg ", `<svg width="${sw}" height="${sh}" `)}</g></g>`;
        else s += `<circle cx="${cx}" cy="${cy}" r="13" fill="#f3d98f"/>`;
        s += `<mask id="mz-lm" maskUnits="userSpaceOnUse" x="${VB.x}" y="${VB.y}" width="${VB.w}" height="${VB.h}"><rect x="${VB.x}" y="${VB.y}" width="${VB.w}" height="${VB.h}" fill="#fff"/><circle cx="${cx}" cy="${cy}" r="${CELL * 1.9}" fill="url(#mz-hole)"/></mask><rect x="${VB.x}" y="${VB.y}" width="${VB.w}" height="${VB.h}" fill="#030304" mask="url(#mz-lm)"/>`;
      }
      s += `<rect x="${VB.x}" y="${VB.y}" width="${VB.w}" height="${VB.h}" fill="url(#mz-vig)" pointer-events="none"/>`;
      svg.innerHTML = s;
      status(P);
    }

    // about how many steps a runner needs who cannot see past their lantern (see MAZE.difficulty)
    function steps() { const d = M.difficulty(g); return d ? "about " + Math.round((d.greedy + d.wander) / 2) : "many"; }

    function status(P) {
      const st = $("mz-status");
      const keep = lockedAll ? "Locked. This is your zone as it will be run." : saved === "saving" ? "Saving…" : saved === "failed" ? "Not saved. Check your connection." : "Saved. You can change it until the mazes are locked.";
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
      $("mz-hint").textContent = t === "wall" ? "Tap or drag across squares to grow hedges. Tap a hedge to clear it." : owned.length ? "Pick a trap, then tap an open square. Tap a set trap to pick it up again." : "";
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

    function flashBad(r, c) { bad = { r, c }; clearTimeout(badT); badT = setTimeout(() => { bad = null; if (!dead) draw(); }, 600); toast("That hedge would block the way through."); }

    // hedges: one stroke either grows hedges or clears them, decided by the first square touched
    let painting = null, lastKey = "", changed = false;
    function cellAt(e) {
      const b = svg.getBoundingClientRect();
      const vx = VB.x + (e.clientX - b.left) / b.width * VB.w, vy = VB.y + (e.clientY - b.top) / b.height * VB.h + H / 2;
      const c = Math.floor(vx / CELL), r = Math.floor(vy / CELL);
      return r >= 0 && c >= 0 && r < N && c < N ? [r, c] : null;
    }
    function paint(r, c) {
      const k = r + "," + c; if (k === lastKey) return; lastKey = k;
      if (painting === "lift") { if (g[r][c]) { g[r][c] = 0; changed = true; draw(); } return; }
      if (g[r][c]) return;
      if (isIn(r, c) || isOut(r, c)) return toast("The way in and the way out stay open.");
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
      if (isIn(r, c) || isOut(r, c)) return toast("Not on the way in or the way out.");
      if (g[r][c]) return toast("Traps go on open path, not in a hedge.");
      const k = pick;
      traps.push({ r, c, k });
      if (!(spare()[k] > 0)) pick = null;
      drawTray(); draw(); save();
      toast(name(k) + " set.");
    }

    svg.addEventListener("pointerdown", (e) => {
      if (mode === "walk") { const w = cellAt(e); if (w) walkTo(w[0], w[1]); return; }
      if (mode !== "design" || lockedAll) return;
      const at = cellAt(e); if (!at) return;
      if (tool === "trap") return tapTrap(at[0], at[1]);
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
      mode = "walk"; facing = 1; me = { r: ENTRY, c: 0 }; trail = []; startAt = 0; clearInterval(ticking);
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
        if (isOut(R, C)) return finish();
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
      if (what === "wall" || what === "trap") { if (!lockedAll) setTool(what); }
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
          drawTray(); draw();
          toast(traps.length < before ? "A new layout. Some traps are back in your hand." : "A new layout, and a hard one. Change anything you like.");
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

  root.DP_MAZEUI = { mount: mount, thumb: thumb };
})(typeof self !== "undefined" ? self : globalThis);
