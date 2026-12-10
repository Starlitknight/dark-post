// Dark Post · Game 5, Blackout: the count, as a film.
// The map lies dark and a few of the night's beams cut across it. Then the lights come on square by square and everyone
// is where they hid. Every beam that was fired flashes over the map at once. The best hidden player is named. Then the
// count: points tick up, the rows shuffle into their places, the top three light gold and the last two red. The last
// two are stamped OUT and a car rolls up to the gate. The top three climb the podium. Then the player's own place, and
// how many are still in the game.
// Every picture is a function of one clock, so it can be skipped, replayed and filmed frame by frame
// (DP_BLACKOUT_REVEAL.film(o).seek(t)). It shows only what /api/blackout already tells everyone after the count.
(function (root) {
  "use strict";
  const AV = root.DP_AVATAR;
  const W = 420, H = 760;
  const ART = { out: "/art/night1/stamp-out.webp", car: "/art/night1/out-car.webp", coin: "/art/doors/props/coin.webp" };
  const COINI = '<img class="bk-coini" src="' + ART.coin + '" alt="">';
  const COLS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const clamp = (x, a, b) => Math.max(a == null ? 0 : a, Math.min(b == null ? 1 : b, x));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const lerp = (a, b, x) => a + (b - a) * x;
  const eo = (x) => 1 - Math.pow(1 - x, 3);
  const eio = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const back = (x) => { const c = 1.9; return x <= 0 ? 0 : x >= 1 ? 1 : 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const pulse = (t, a, d) => (t < a || t > a + d ? 0 : Math.sin(Math.PI * (t - a) / d));
  function el(parent, cls, html, css) { const e = document.createElement("div"); e.className = cls; if (html != null) e.innerHTML = html; if (css) e.style.cssText = css; parent.appendChild(e); return e; }
  function at(e, x, y, s, r, ay) { e.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) translate(-50%," + (ay == null ? -50 : ay) + "%)" + (s != null && s !== 1 ? " scale(" + s.toFixed(3) + ")" : "") + (r ? " rotate(" + r.toFixed(2) + "deg)" : ""); }
  function op(e, o) { e.style.opacity = o <= 0.001 ? "0" : o >= 0.999 ? "1" : o.toFixed(3); }
  const plural = (n, a, b) => n + " " + (n === 1 ? a : b);
  const sqName = (sq) => (sq ? COLS[sq[0]] + (sq[1] + 1) : "?");

  // ---------- sound: synthesised, scheduled on the film's clock ----------
  const NOISE = new WeakMap();
  function noiseBuf(c) { let b = NOISE.get(c); if (!b) { b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = b.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; } NOISE.set(c, b); } return b; }
  function env(g, when, a, peak, d) { g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + a); g.gain.exponentialRampToValueAtTime(0.0001, when + a + d); }
  function osc(c, out, when, type, f, d, peak, f2, a) { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, when); if (f2) o.frequency.exponentialRampToValueAtTime(f2, when + d); env(g, when, a || 0.008, peak, d); o.connect(g); g.connect(out); o.start(when); o.stop(when + d + 0.1); }
  function hiss(c, out, when, d, peak, type, f, f2, q, a) { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = noiseBuf(c); fl.type = type || "bandpass"; fl.frequency.setValueAtTime(f || 1000, when); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, when + d); fl.Q.value = q || 1; env(g, when, a || 0.005, peak, d); s.connect(fl); fl.connect(g); g.connect(out); s.start(when); s.stop(when + d + 0.1); }
  const SND = {
    zap(c, o, t, a) { osc(c, o, t, "sawtooth", 1800 + (a.p || 0) * 160, 0.32, 0.05, 260); hiss(c, o, t, 0.2, 0.05, "highpass", 4000); },
    hum(c, o, t, a) { osc(c, o, t, "sawtooth", 110, a.d || 1.2, 0.02, 112, 0.2); },
    click(c, o, t, a) { osc(c, o, t, "square", 520 + (a.p || 0) * 30, 0.05, 0.05, 240); hiss(c, o, t, 0.04, 0.06, "highpass", 2500); },
    slam(c, o, t) { osc(c, o, t, "sine", 90, 0.5, 0.3, 40); hiss(c, o, t, 0.25, 0.18, "lowpass", 900, 200); },
    chime(c, o, t) { [880, 1320, 1760].forEach((f, i) => osc(c, o, t + i * 0.09, "sine", f, 0.9, 0.06)); },
    roll(c, o, t, a) { const n = Math.round((a.d || 2) * 22); for (let i = 0; i < n; i++) hiss(c, o, t + i / 22, 0.06, 0.03 + 0.06 * (i / n), "bandpass", 220, null, 2); },
    tick(c, o, t, a) { osc(c, o, t, "square", 1200 + (a.p || 0) * 90, 0.04, 0.02); },
    swish(c, o, t) { hiss(c, o, t, 0.5, 0.08, "bandpass", 400, 2400, 1.2, 0.15); },
    stamp(c, o, t) { osc(c, o, t, "sine", 70, 0.35, 0.4, 35); hiss(c, o, t, 0.12, 0.25, "lowpass", 1400, 300); },
    engine(c, o, t, a) { const d = a.d || 1.6; osc(c, o, t, "sawtooth", a.f0 || 40, d, a.v || 0.05, a.f1 || 70, 0.3); hiss(c, o, t, d, 0.03, "lowpass", 300, 500, 1, 0.3); },
    coin(c, o, t, a) { osc(c, o, t, "triangle", 1568 + (a.p || 0) * 120, 0.25, 0.07); osc(c, o, t + 0.06, "triangle", 2093 + (a.p || 0) * 120, 0.3, 0.05); },
    win(c, o, t) { [523, 659, 784, 1047].forEach((f, i) => osc(c, o, t + i * 0.1, "triangle", f, 1.1, 0.07)); },
    low(c, o, t) { [196, 233, 147].forEach((f, i) => osc(c, o, t + i * 0.22, "sine", f, 0.9, 0.07)); },
    drone(c, o, t, a) { osc(c, o, t, "sine", a.f || 55, a.d || 3, a.v || 0.03, null, 0.6); osc(c, o, t, "sine", (a.f || 55) * 1.5, a.d || 3, (a.v || 0.03) * 0.5, null, 0.6); },
  };
  function chain(c) { const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; const g = c.createGain(); g.gain.value = 0.9; comp.connect(g); g.connect(c.destination); return comp; }

  // ---------- the map ----------
  // A beam's path, as the server traces it: from the middle of the player's square, turning on its own mirrors,
  // to the edge of the map. Points are in squares (the middle of A1 is 0.5, 0.5).
  const DIRS = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
  function beamPath(size, sq, d, mirrors) {
    if (!sq || !DIRS[d]) return null;
    let [x, y] = sq, [dx, dy] = DIRS[d];
    const pts = [[x + 0.5, y + 0.5]], m = new Map((mirrors || []).map((k) => [k[0] + "," + k[1], k[2]]));
    x += dx; y += dy;
    let guard = 0;
    while (x >= 0 && y >= 0 && x < size && y < size && guard++ < 400) {
      const k = m.get(x + "," + y);
      if (k === "/" || k === "\\") { pts.push([x + 0.5, y + 0.5]); if (k === "/") [dx, dy] = [-dy, -dx]; else [dx, dy] = [dy, dx]; }
      x += dx; y += dy;
    }
    pts.push([x + 0.5 - dx * 0.5, y + 0.5 - dy * 0.5]);
    return pts;
  }
  function pathLen(p) { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; }
  // the map as one SVG: squares, labels, a layer for beams. Its geometry is G.
  function mapGeo(size) { const cell = Math.floor(340 / size), w = cell * size; return { size, cell, w, x0: (W - w) / 2, y0: 186 }; }
  function mapSVG(G, beams, id) {
    const { size, cell, w } = G;
    let s = '<svg class="bk-map" viewBox="-22 -22 ' + (w + 30) + " " + (w + 30) + '" width="' + (w + 30) + '" height="' + (w + 30) + '" aria-hidden="true">' +
      '<defs><filter id="bk-blur-' + id + '" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter></defs>';
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) s += '<rect class="bk-sq" data-k="' + x + "," + y + '" x="' + (x * cell + 1) + '" y="' + (y * cell + 1) + '" width="' + (cell - 2) + '" height="' + (cell - 2) + '" rx="3"/>';
    for (let i = 0; i < size; i++) s += '<text class="bk-lab" x="' + (i * cell + cell / 2) + '" y="-8">' + COLS[i] + '</text><text class="bk-lab" x="-11" y="' + (i * cell + cell / 2 + 4) + '">' + (i + 1) + "</text>";
    s += '<g class="bk-beams">' + beams.map((b) => {
      const d = "M" + b.pts.map((p) => (p[0] * cell).toFixed(1) + " " + (p[1] * cell).toFixed(1)).join(" L");
      const L = (b.len * cell).toFixed(1);
      return '<g class="bk-bm" style="--L:' + L + '"><path class="g" d="' + d + '" filter="url(#bk-blur-' + id + ')"/><path class="c" d="' + d + '"/></g>';
    }).join("") + "</g></svg>";
    return s;
  }
  function beamDraw(g, p, fade) { g.style.setProperty("--p", clamp(p).toFixed(3)); op(g, (p > 0 ? 1 : 0) * (1 - clamp(fade || 0))); }

  // ---------- the scenes ----------
  // 1. the dark map; a few of the night's beams cut across it
  function sOpen(F) {
    const n = F.rank.length, outs = F.outs.length, shots = F.sample;
    const cues = shots.map((b, i) => ["zap", 0.6 + i * 0.55, { p: i }]).concat([["slam", 3.0], ["drone", 0, { d: 4.8, f: 49, v: 0.03 }]]);
    return {
      d: 4.8, cues,
      build(r) {
        el(r, "bk-bg bk-dark");
        const m = el(r, "bk-mapw dim", mapSVG(F.G, shots, "o"));
        return { m, bs: Array.from(m.querySelectorAll(".bk-bm")), k: el(r, "bk-kick", "Game 5 · The count"), t: el(r, "bk-title", "Blackout"), s: el(r, "bk-sub", plural(n, "player", "players") + " hid in the dark. " + (outs === 1 ? "One goes" : outs + " go") + " home.") };
      },
      draw(t, x) {
        at(x.m, W / 2, F.G.y0 + F.G.w / 2 - 20, lerp(0.92, 1, eo(seg(t, 0, 0.8)))); op(x.m, 0.55 * eo(seg(t, 0, 0.6)) * (1 - 0.6 * seg(t, 3.0, 3.4)));
        x.bs.forEach((g, i) => { const a = 0.6 + i * 0.55; beamDraw(g, eo(seg(t, a, a + 0.45)), seg(t, a + 0.9, a + 1.4)); });
        at(x.k, W / 2, 560); op(x.k, eo(seg(t, 3.0, 3.4)));
        at(x.t, W / 2, 626, lerp(1.2, 1, eo(seg(t, 3.1, 3.6)))); op(x.t, eo(seg(t, 3.1, 3.5)));
        at(x.s, W / 2, 694); op(x.s, eo(seg(t, 3.6, 4.0)));
        F.shake = 6 * pulse(t, 3.0, 0.25);
      },
    };
  }
  // 2. lights on: the squares come on in a sweep and everyone is where they hid
  function sLights(F) {
    const G = F.G, hid = F.rank.filter((r) => F.sq(r.n));
    const lit = (x, y) => 0.5 + (x + y) * 0.07;
    const cues = [["click", 0.45, { p: 0 }], ["hum", 0.5, { d: 2.2 }], ...hid.map((r, i) => ["click", 0.55 + (F.sq(r.n)[0] + F.sq(r.n)[1]) * 0.07, { p: 2 + (i % 4) }]), ["chime", 2.4]];
    return {
      d: 5.2, cues,
      build(r) {
        el(r, "bk-bg bk-hall");
        const m = el(r, "bk-mapw", mapSVG(G, [], "l"));
        return { m, sqs: Array.from(m.querySelectorAll(".bk-sq")), k: el(r, "bk-kick", "Lights on"), t: el(r, "bk-title sm", "Where everyone hid"),
          ps: hid.map((row) => ({ row, e: el(r, "bk-pin" + (row.n === F.you ? " me" : ""), F.face(row.n) + "<b>" + F.nm(row.n) + "</b><small>" + sqName(F.sq(row.n)) + "</small>") })) };
      },
      draw(t, x) {
        at(x.k, W / 2, 96); op(x.k, eo(seg(t, 0, 0.4)));
        at(x.t, W / 2, 140); op(x.t, eo(seg(t, 0.15, 0.55)));
        at(x.m, W / 2, G.y0 + G.w / 2 - 20); op(x.m, 1);
        x.sqs.forEach((q) => { const [a, b] = q.getAttribute("data-k").split(",").map(Number); q.style.setProperty("--on", eo(seg(t, lit(a, b), lit(a, b) + 0.35)).toFixed(3)); });
        x.ps.forEach((p) => {
          const [a, b] = F.sq(p.row.n), w0 = lit(a, b) + 0.05, cx = G.x0 + (a + 0.5) * G.cell, cy = G.y0 + (b + 0.5) * G.cell;
          at(p.e, cx, cy - 4, lerp(0.3, 1, back(seg(t, w0, w0 + 0.45))), 0, -78); op(p.e, seg(t, w0, w0 + 0.2));
        });
      },
    };
  }
  // 3. every beam that was fired, all at once
  function sBeams(F) {
    const G = F.G, all = F.allBeams, total = F.totalBeams, guesses = F.guesses;
    const drawn = all.slice(0, 120), step = drawn.length ? 1.6 / drawn.length : 0;
    const cues = [["swish", 0.4], ["hum", 0.4, { d: 2.6 }], ...[0, 1, 2, 3, 4, 5].map((i) => ["zap", 0.45 + i * 0.27, { p: i }]), ["slam", 2.3]];
    return {
      d: 5.0, cues,
      build(r) {
        el(r, "bk-bg bk-dark");
        const m = el(r, "bk-mapw", mapSVG(G, drawn, "b"));
        m.querySelectorAll(".bk-sq").forEach((q) => q.style.setProperty("--on", "0.35"));
        return { m, bs: Array.from(m.querySelectorAll(".bk-bm")), k: el(r, "bk-kick", "Every beam of the night"),
          n: el(r, "bk-big", "0"), l: el(r, "bk-sub", "beams fired"),
          g: el(r, "bk-line", guesses.right + " of " + guesses.made + " guesses right") };
      },
      draw(t, x) {
        at(x.m, W / 2, G.y0 + G.w / 2 - 50, 0.86); op(x.m, eo(seg(t, 0, 0.3)));
        x.bs.forEach((g, i) => { const a = 0.4 + i * step; beamDraw(g, eo(seg(t, a, a + 0.35))); g.classList.toggle("old", t > a + 0.5); });
        at(x.k, W / 2, 92); op(x.k, eo(seg(t, 0, 0.4)));
        const c = eo(seg(t, 0.4, 2.2));
        x.n.textContent = String(Math.round(total * c));
        at(x.n, W / 2, 590, 1 + 0.08 * pulse(t, 2.3, 0.3)); op(x.n, seg(t, 0.4, 0.6));
        at(x.l, W / 2, 652); op(x.l, eo(seg(t, 0.6, 1.0)));
        at(x.g, W / 2, 700); op(x.g, eo(seg(t, 2.5, 2.9)));
        F.shake = 4 * pulse(t, 2.3, 0.2);
      },
    };
  }
  // 4. the best hidden: found by the fewest
  function sHidden(F) {
    const best = F.bestHidden, G = F.G, n = F.rank.length - 1;
    return {
      d: 4.2, cues: [["chime", 0.4], ["drone", 0, { d: 4.2, f: 62, v: 0.025 }]],
      build(r) {
        el(r, "bk-bg bk-gold");
        const m = el(r, "bk-mapw", mapSVG(G, [], "h"));
        m.querySelectorAll(".bk-sq").forEach((q) => q.style.setProperty("--on", "0.25"));
        best.forEach((row) => { const s = F.sq(row.n), q = m.querySelector('[data-k="' + s[0] + "," + s[1] + '"]'); if (q) q.classList.add("gold"); });
        return { m, k: el(r, "bk-kick", best.length > 1 ? "Best hidden, tied" : "Best hidden"),
          fs: best.map((row) => el(r, "bk-face mid" + (row.n === F.you ? " me" : ""), F.face(row.n) + "<b>" + F.nm(row.n) + "</b><small>" + sqName(F.sq(row.n)) + "</small>")),
          s: el(r, "bk-line gold", best[0].foundBy.length === 0 ? "Nobody found " + (best.length > 1 ? "them" : best[0].n === F.you ? "you" : "them") : "Found by only " + best[0].foundBy.length + " of " + n) };
      },
      draw(t, x) {
        at(x.k, W / 2, 110); op(x.k, eo(seg(t, 0, 0.4)));
        const many = x.fs.length;
        x.fs.forEach((f, i) => { const p = seg(t, 0.3 + i * 0.2, 0.8 + i * 0.2); at(f, W / 2 + (i - (many - 1) / 2) * Math.min(140, 360 / many), 220, lerp(0.5, 1, back(p))); op(f, p); });
        at(x.s, W / 2, 346); op(x.s, eo(seg(t, 0.9, 1.3)));
        at(x.m, W / 2, 560, 0.62); op(x.m, eo(seg(t, 1.1, 1.6)));
        F.shake = 0;
      },
    };
  }
  // 5. the count: rows in seat order, points ticking up, then into their places
  function sCount(F) {
    const R = F.rank, n = R.length, byN = R.slice().sort((a, b) => a.n - b.n), top = Math.max(1, ...R.map((r) => r.score));
    const gap = Math.min(58, 500 / n), y0 = 210, T1 = 1.0, T2 = 3.6, S1 = 4.0, S2 = 5.4, L = 5.7;
    const cues = [["roll", T1, { d: T2 - T1 }], ["swish", S1], ["slam", L], ["drone", 0, { d: 7.8, f: 55, v: 0.025 }]];
    for (let i = 0; i < 14; i++) cues.push(["tick", T1 + (i * (T2 - T1)) / 14, { p: i % 5 }]);
    const detail = (row) => '<span class="f">' + row.finds.length + " found</span>" + (row.foundBy.length ? '<span class="b">found by ' + row.foundBy.length + "</span>" : '<span class="g">never found</span>') + (row.wrong.length ? '<span class="b">' + row.wrong.length + " wrong</span>" : "");
    return {
      d: 7.8, cues,
      build(r) {
        el(r, "bk-bg bk-hall");
        return { k: el(r, "bk-kick", "+2 a find · −1 each time found"), t: el(r, "bk-title sm", "The count"),
          rows: byN.map((row) => ({ row, from: byN.indexOf(row), to: row.place - 1, e: el(r, "bk-row" + (row.n === F.you ? " me" : ""),
            '<span class="pl">' + row.place + "</span>" + F.face(row.n) + '<span class="nm">' + F.nm(row.n) + '<small class="dt">' + detail(row) + '</small></span><span class="bar"><i></i></span><span class="num">0</span>') })) };
      },
      draw(t, x) {
        at(x.k, W / 2, 98); op(x.k, eo(seg(t, 0, 0.4)));
        at(x.t, W / 2, 142); op(x.t, eo(seg(t, 0.15, 0.55)));
        const c = eo(seg(t, T1, T2)), s = eio(seg(t, S1, S2)), lit = seg(t, L, L + 0.3);
        x.rows.forEach((o, i) => {
          const row = o.row, e = o.e, v = Math.round(lerp(0, row.score, c));
          at(e, W / 2 + lerp(-40, 0, eo(seg(t, 0.25 + i * 0.05, 0.7 + i * 0.05))), y0 + lerp(o.from, o.to, s) * gap);
          op(e, eo(seg(t, 0.25 + i * 0.05, 0.6 + i * 0.05)));
          e.querySelector(".num").textContent = v;
          e.querySelector(".bar i").style.width = (Math.max(0, v) / top * 100).toFixed(1) + "%";
          e.classList.toggle("neg", v < 0);
          e.classList.toggle("shown", c > 0.05);
          e.classList.toggle("placed", s > 0.98);
          e.classList.toggle("top", lit > 0.5 && row.keep > 0);
          e.classList.toggle("gone", lit > 0.5 && !!row.out);
        });
        F.shake = 4 * pulse(t, L, 0.2);
      },
    };
  }
  // 6. the last two: stamped out, and the car at the gate
  function sOut(F) {
    const out = F.outs.slice().sort((a, b) => (b.n === F.you) - (a.n === F.you)), named = out.map((r) => F.nm(r.n)).join(" and "), meOut = out.some((r) => r.n === F.you);
    return {
      d: 6.2, cues: [["low", 0.1], ...out.map((r, i) => ["stamp", 0.9 + i * 0.45]), ["engine", 2.4, { d: 1.8 }], ["drone", 0, { d: 6.2, f: 41, v: 0.035 }]],
      build(r) {
        el(r, "bk-bg bk-red");
        return { k: el(r, "bk-kick red", "Out of the game"),
          fs: out.map((row) => el(r, "bk-face big gone", F.face(row.n) + '<img class="bk-st" src="' + ART.out + '" alt=""><b>' + F.nm(row.n) + "</b><em>Place " + row.place + "</em><small>" + plural(row.score, "point", "points") + "</small>")),
          h: el(r, "bk-title sm", named + "<br>" + (out.length === 1 && !meOut ? "is" : "are") + " eliminated"),
          car: el(r, "bk-car", '<img src="' + ART.car + '" alt="">'), s: el(r, "bk-sub", "A car is waiting at the gate") };
      },
      draw(t, x) {
        at(x.k, W / 2, 120); op(x.k, eo(seg(t, 0, 0.4)));
        x.fs.forEach((f, i) => { const p = seg(t, 0.4 + i * 0.45, 0.8 + i * 0.45); at(f, W / 2 + (x.fs.length > 1 ? (i ? 98 : -98) : 0), 268, lerp(0.6, 1, back(p))); op(f, p); f.classList.toggle("st", t > 0.9 + i * 0.45); });
        at(x.h, W / 2, 470); op(x.h, eo(seg(t, 1.7, 2.1)));
        at(x.car, lerp(-260, W / 2, eo(seg(t, 2.4, 3.6))), 606); op(x.car, seg(t, 2.4, 2.7));
        at(x.s, W / 2, 704); op(x.s, eo(seg(t, 3.4, 3.8)));
        F.shake = 7 * pulse(t, 0.9, 0.18) + (x.fs.length > 1 ? 7 * pulse(t, 1.35, 0.18) : 0);
      },
    };
  }
  // 7. the top three climb the podium: third, then second, then first
  function sPodium(F) {
    const top = F.rank.filter((r) => r.keep > 0).slice(0, 3), slot = { 1: [W / 2, 160], 2: [W / 2 - 132, 112], 3: [W / 2 + 132, 78] };
    const when = (p) => 0.6 + (3 - p) * 0.75;
    return {
      d: 5.8, cues: [...top.map((r) => ["coin", when(r.place) + 0.45, { p: 3 - r.place }]), ["win", when(1) + 0.55], ["drone", 0, { d: 5.8, f: 65, v: 0.025 }]],
      build(r) {
        el(r, "bk-bg bk-gold");
        return { k: el(r, "bk-kick", "They win real coins"), t: el(r, "bk-title sm", "The top three"),
          ps: top.map((row) => ({ row, block: el(r, "bk-block p" + row.place, "<span>" + row.place + "</span>"),
            fig: el(r, "bk-fig" + (row.n === F.you ? " me" : ""), F.sprite(row.n)),
            tag: el(r, "bk-tag" + (row.n === F.you ? " me" : ""), "<b>" + F.nm(row.n) + "</b><small>" + plural(row.score, "point", "points") + "</small>"),
            plus: el(r, "bk-plus big", "+" + row.keep + " " + COINI) })),
          rays: el(r, "bk-rays") };
      },
      draw(t, x) {
        at(x.k, W / 2, 112); op(x.k, eo(seg(t, 0, 0.4)));
        at(x.t, W / 2, 160); op(x.t, eo(seg(t, 0.15, 0.55)));
        const base = 640;
        x.ps.forEach((p) => {
          const [cx, h] = slot[p.row.place] || slot[3], w0 = when(Math.min(3, p.row.place)), up = eo(seg(t, w0, w0 + 0.5));
          p.block.style.height = (h * up).toFixed(1) + "px"; at(p.block, cx, base, 1, 0, -100); op(p.block, seg(t, w0, w0 + 0.1));
          const top = base - h * up;
          at(p.fig, cx, top - 4 - 26 * pulse(t, w0 + 0.4, 0.4), 1, 0, -100); op(p.fig, seg(t, w0 + 0.2, w0 + 0.4));
          at(p.tag, cx, base + 30); op(p.tag, eo(seg(t, w0 + 0.3, w0 + 0.6)));
          at(p.plus, cx, top - 168 - 20 * eo(seg(t, w0 + 0.45, w0 + 1.2)), lerp(0.4, 1, back(seg(t, w0 + 0.45, w0 + 0.8)))); op(p.plus, seg(t, w0 + 0.45, w0 + 0.6));
        });
        at(x.rays, W / 2, 400, 1, t * 8); op(x.rays, 0.55 * eo(seg(t, when(1) + 0.4, when(1) + 1)));
      },
    };
  }
  // 8. the player's own night
  function sYou(F) {
    const my = F.mine, n = F.rank.length;
    const line = my.keep ? "You win +" + my.keep + " " + (my.keep === 1 ? "coin" : "coins") : my.out ? "You are out of the game" : "Safe. Through to Game 6";
    const sub = my.finds.length + " of " + (n - 1) + " found · " + (my.foundBy.length ? "found by " + my.foundBy.length : "nobody found you");
    return {
      d: 3.8, cues: [[my.keep ? "win" : my.out ? "low" : "chime", 0.5]],
      build(r) {
        el(r, "bk-bg " + (my.keep ? "bk-gold" : my.out ? "bk-red" : "bk-hall"));
        return { k: el(r, "bk-kick", "Your night"), f: el(r, "bk-face big me" + (my.out ? " gone" : ""), F.face(F.you)), p: el(r, "bk-place", "<small>Place</small><b>" + my.place + "</b><small>of " + n + "</small>"),
          l: el(r, "bk-line" + (my.out ? " bad" : my.keep ? " gold" : ""), line), c: el(r, "bk-sub", sub), q: el(r, "bk-sub dim", plural(my.score, "point", "points") + " · " + plural(my.used, "beam", "beams") + " to your last guess") };
      },
      draw(t, x) {
        at(x.k, W / 2, 150); op(x.k, eo(seg(t, 0, 0.4)));
        at(x.f, W / 2, 280, lerp(0.6, 1, back(seg(t, 0.1, 0.5)))); op(x.f, seg(t, 0.1, 0.3));
        at(x.p, W / 2, 430, lerp(1.6, 1, eo(seg(t, 0.4, 0.7)))); op(x.p, seg(t, 0.4, 0.6));
        at(x.l, W / 2, 530); op(x.l, eo(seg(t, 0.9, 1.3)));
        at(x.c, W / 2, 576); op(x.c, eo(seg(t, 1.2, 1.6)));
        at(x.q, W / 2, 612); op(x.q, eo(seg(t, 1.5, 1.9)));
      },
    };
  }
  function sFinal(F) {
    const left = F.rank.length - F.outs.length, meOut = !!(F.mine && F.mine.out);
    return {
      d: 3.4, end: true, cues: [["slam", 0.25], ["drone", 0, { d: 3.6, f: 55, v: 0.03 }]],
      build(r) {
        el(r, "bk-bg bk-hall");
        return { k: el(r, "bk-kick", "Still in the game"), n: el(r, "bk-num", String(left)), l: el(r, "bk-sub", left === 1 ? "player remains" : "players remain"),
          m: el(r, "bk-line" + (meOut ? " bad" : ""), !F.mine ? "" : meOut ? "You are out of the game." : "You are through to Game 6."), nx: el(r, "bk-kick dim", "Game 6 is next"),
          c: el(r, "bk-cta", '<button type="button" class="bk-btn" data-bk="close">Back to the estate</button><button type="button" class="bk-link" data-bk="blackout">Every beam, in full</button>') };
      },
      draw(t, x) {
        at(x.k, W / 2, 170); op(x.k, eo(seg(t, 0, 0.4)));
        const p = seg(t, 0.2, 0.5); at(x.n, W / 2, 300, lerp(1.8, 1, eo(p))); op(x.n, p);
        at(x.l, W / 2, 392); op(x.l, eo(seg(t, 0.6, 1.0)));
        at(x.m, W / 2, 446); op(x.m, eo(seg(t, 1.0, 1.4)));
        at(x.nx, W / 2, 506); op(x.nx, eo(seg(t, 1.4, 1.8)));
        at(x.c, W / 2, 620); op(x.c, eo(seg(t, 1.8, 2.2))); x.c.style.pointerEvents = t > 2 ? "auto" : "none";
        F.shake = 3 * pulse(t, 0.25, 0.2);
      },
    };
  }

  // ---------- the film ----------
  // o: { view (from /api/blackout, counted: end and all), looks: { number: avatar } }
  function film(o) {
    const v = o.view, E = v.end, all = v.all || {}, you = v.n, size = v.size || 10, memo = {};
    const looks = Object.assign({}, v.faces || {}, o.looks || {});
    const rank = E.rank.slice().sort((a, b) => a.place - b.place);
    const look = (n) => looks[n] || AV.PRESETS[(n * 7 + 3) % AV.PRESETS.length];
    const G = mapGeo(size);
    // every beam, in order of when it was fired as far as the film knows (player by player, shot by shot, interleaved)
    const lists = rank.map((r) => ((all[r.n] && all[r.n].shots) || []).map((s) => ({ n: r.n, pts: beamPath(size, all[r.n].sq, s.d, s.m), hits: (s.hits || []).length })).filter((b) => b.pts));
    const allBeams = []; for (let i = 0; lists.some((l) => l[i]); i++) lists.forEach((l) => { if (l[i]) allBeams.push(l[i]); });
    allBeams.forEach((b) => { b.len = pathLen(b.pts); });
    // for the opening: up to four beams that crossed someone, from different players
    const seen = new Set(), sample = [];
    allBeams.filter((b) => b.hits > 1).concat(allBeams).forEach((b) => { if (sample.length < 4 && !seen.has(b.n)) { seen.add(b.n); sample.push(b); } });
    const made = rank.reduce((a, r) => a + r.finds.length + r.wrong.length, 0), right = rank.reduce((a, r) => a + r.finds.length, 0);
    const fewest = Math.min(...rank.map((r) => r.foundBy.length));
    const F = {
      E, rank, you, G, sample, allBeams, totalBeams: rank.reduce((a, r) => a + (r.fired != null ? r.fired : ((all[r.n] && all[r.n].shots) || []).length), 0),
      guesses: { made, right }, bestHidden: rank.filter((r) => r.foundBy.length === fewest).slice(0, 3),
      outs: rank.filter((r) => r.out), mine: rank.find((r) => r.n === you) || null,
      sq: (n) => (all[n] && all[n].sq) || null,
      face: (n) => memo["f" + n] || (memo["f" + n] = AV.draw(look(n), { label: "Player " + n, ring: n === you ? "#f3d48a" : "#c9a85a" })),
      sprite: (n) => memo["s" + n] || (memo["s" + n] = AV.sprite(look(n), n)),
      nm: (n) => (n === you ? "You" : "P" + n),
    };
    const scenes = [sOpen(F), sLights(F)];
    if (allBeams.length) scenes.push(sBeams(F));
    if (rank.length > 1 && F.bestHidden.length && F.bestHidden.length < rank.length) scenes.push(sHidden(F));
    scenes.push(sCount(F));
    if (F.outs.length) scenes.push(sOut(F));
    if (rank.some((r) => r.keep > 0)) scenes.push(sPodium(F));
    if (F.mine) scenes.push(sYou(F));
    scenes.push(sFinal(F));
    let t0 = 0; scenes.forEach((s) => { s.t0 = t0; t0 += s.d; });
    const dur = t0, cues = [];
    scenes.forEach((s) => (s.cues || []).forEach((c) => cues.push({ k: c[0], t: s.t0 + c[1], a: c[2] || {} })));
    cues.sort((a, b) => a.t - b.t);
    let stage = null, cur = null;
    Object.values(ART).forEach((src) => { const i = new Image(); i.src = src; });
    return {
      dur, cues, marks: scenes.map((s) => s.t0), last: scenes[scenes.length - 1].t0, F,
      mount(b) { stage = b.querySelector(".bk-stage"); cur = null; },
      seek(t) {
        t = clamp(t, 0, dur);
        const s = scenes.find((x) => t >= x.t0 && t < x.t0 + x.d) || scenes[scenes.length - 1];
        if (s !== cur) { if (cur && cur.el) cur.el.remove(); cur = s; s.el = el(stage, "bk-scene"); s.refs = s.build(s.el); }
        const lt = Math.min(t - s.t0, s.d);
        F.shake = 0;
        s.draw(lt, s.refs);
        op(s.el, s.end && lt >= s.d - 0.01 ? 1 : Math.min(1, seg(lt, 0, 0.3), s.end ? 1 : 1 - seg(lt, s.d - 0.3, s.d)));
        stage.style.setProperty("--shake", (F.shake || 0).toFixed(1) + "px");
        return s;
      },
    };
  }

  // ---------- the player: a Watch card first (the tap lets the sound play), Skip, sound on or off ----------
  const soundOff = () => { try { return localStorage.getItem("dp-sound") === "off"; } catch (e) { return false; } };
  const SPK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path class="w" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="x" d="M16 9l6 6M22 9l-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  // o: film options plus { now (skip the card), onStart, onClose, onAction(name) }
  function play(o) {
    const f1 = film(o);
    const box = document.createElement("div");
    box.id = "bk"; box.className = "bk"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Blackout: the count");
    box.innerHTML = '<div class="bk-vig"></div><div class="bk-stage"></div><div class="bk-bar"><button type="button" class="bk-snd" aria-label="Sound on or off">' + SPK + '</button><button type="button" class="bk-skip">Skip</button></div>';
    document.body.appendChild(box);
    f1.mount(box);
    const stage = box.querySelector(".bk-stage");
    const fit = () => { stage.style.setProperty("--s", Math.min(innerWidth / W, innerHeight / H).toFixed(4)); };
    fit(); addEventListener("resize", fit);
    let ctx = null, master = null, base = 0, raf = 0, t = 0, running = false, closed = false, muted = soundOff(), started = false;
    box.classList.toggle("muted", muted);
    const clock = () => (ctx && !muted ? ctx.currentTime : performance.now() / 1000);
    function schedule(from) {
      if (!ctx || muted) return;
      if (master) { const g = master; try { g.gain.setTargetAtTime(0, ctx.currentTime, 0.03); } catch (e) {} setTimeout(() => { try { g.disconnect(); } catch (e) {} }, 400); }
      master = ctx.createGain(); master.connect(chain(ctx));
      f1.cues.forEach((q) => {
        if (q.t >= from - 0.001) { try { SND[q.k](ctx, master, base + q.t, q.a); } catch (e) {} }
        else if (q.k === "drone" && q.a.d && q.t + q.a.d > from + 0.3) { try { SND.drone(ctx, master, base + from, Object.assign({}, q.a, { d: q.t + q.a.d - from })); } catch (e) {} }
      });
    }
    function startAt(from) {
      if (!started) { started = true; if (o.onStart) { try { o.onStart(); } catch (e) {} } }
      if (!ctx && !muted) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; } }
      if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
      base = clock() + 0.06 - from; t = from; running = true;
      schedule(from);
      box.querySelector(".bk-skip").hidden = false;
      cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }
    function loop() {
      if (closed) return;
      if (!box.isConnected) return close(true);
      t = Math.min(f1.dur, clock() - base);
      f1.seek(t);
      if (t >= f1.dur) { running = false; box.querySelector(".bk-skip").hidden = true; return; }
      raf = requestAnimationFrame(loop);
    }
    function skip() { const next = f1.marks.find((a) => a > t + 0.05); startAt(next != null ? next : f1.last); }
    function close(silent) {
      if (closed) return; closed = true; running = false; cancelAnimationFrame(raf); removeEventListener("resize", fit);
      if (ctx) { try { ctx.close(); } catch (e) {} }
      box.classList.add("out"); setTimeout(() => box.remove(), 300);
      if (!silent && o.onClose) o.onClose();
    }
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.classList.contains("bk-skip")) return skip();
      if (b.classList.contains("bk-snd")) {
        muted = !muted; try { localStorage.setItem("dp-sound", muted ? "off" : "on"); } catch (err) {} box.classList.toggle("muted", muted);
        if (!running) return;
        const now = t; if (master) { try { master.gain.value = 0; } catch (err) {} master = null; }
        if (!muted) startAt(now); else base = performance.now() / 1000 - now;
        return;
      }
      const act = b.getAttribute("data-bk");
      if (act === "watch") { box.querySelector(".bk-gate").remove(); return startAt(0); }
      if (act === "again") { return startAt(0); }
      if (act) { close(); if (o.onAction) o.onAction(act); }
    });
    box.addEventListener("keydown", (e) => { if (e.key === "Escape") { if (running) skip(); else close(); } });
    if (o.now) startAt(0);
    else {
      box.querySelector(".bk-skip").hidden = true;
      const gate = el(box, "bk-gate", '<div class="bk-gbeam"><i></i></div><i class="bk-kick red">Game 5 · Blackout</i><h1>The lights come on</h1><p>Where everyone hid, and who goes home</p><button type="button" class="bk-btn" data-bk="watch">Watch</button><small>Sound on</small><button type="button" class="bk-link" data-bk="later">Later</button>');
      f1.seek(0); setTimeout(() => { const w = gate.querySelector("[data-bk=watch]"); if (w) w.focus(); }, 60);
    }
    return { close, film: f1, get t() { return t; } };
  }
  root.DP_BLACKOUT_REVEAL = { film, play, beamPath };
})(window);
