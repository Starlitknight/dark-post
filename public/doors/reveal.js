// Dark Post · Game 4, Ten Doors: the count, as a film.
// Ten doors light up one by one and go dark. If anyone won the key, it turns and goes to them. Then the count: every
// player's coins tick up from where they started, the rows shuffle into their places, the top three light gold and the
// last two red. The last two are stamped OUT and a car rolls up to the gate. The top three climb the podium and take
// their coins. Then the player's own place, and how many are still in the game.
// Every picture is a function of one clock, so it can be skipped, replayed and filmed frame by frame
// (DP_DOORS_REVEAL.film(o).seek(t)). It shows only what /api/doors already tells this player; nothing is fetched here.
(function (root) {
  "use strict";
  const AV = root.DP_AVATAR;
  const W = 420, H = 760;
  const ART = { out: "/art/night1/stamp-out.webp", car: "/art/night1/out-car.webp", coin: "/art/doors/props/coin.webp" };
  const COINI = '<img class="dr-coini" src="' + ART.coin + '" alt="">';
  const clamp = (x, a, b) => Math.max(a == null ? 0 : a, Math.min(b == null ? 1 : b, x));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const lerp = (a, b, x) => a + (b - a) * x;
  const eo = (x) => 1 - Math.pow(1 - x, 3);
  const eio = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const back = (x) => { const c = 1.9; return x <= 0 ? 0 : x >= 1 ? 1 : 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const pulse = (t, a, d) => (t < a || t > a + d ? 0 : Math.sin(Math.PI * (t - a) / d));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  function el(parent, cls, html, css) { const e = document.createElement("div"); e.className = cls; if (html != null) e.innerHTML = html; if (css) e.style.cssText = css; parent.appendChild(e); return e; }
  function at(e, x, y, s, r, ay) { e.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) translate(-50%," + (ay == null ? -50 : ay) + "%)" + (s != null && s !== 1 ? " scale(" + s.toFixed(3) + ")" : "") + (r ? " rotate(" + r.toFixed(2) + "deg)" : ""); }
  function op(e, o) { e.style.opacity = o <= 0.001 ? "0" : o >= 0.999 ? "1" : o.toFixed(3); }
  const plural = (n, a, b) => n + " " + (n === 1 ? a : b);

  // ---------- sound: synthesised, scheduled on the film's clock ----------
  const NOISE = new WeakMap();
  function noiseBuf(c) { let b = NOISE.get(c); if (!b) { b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = b.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; } NOISE.set(c, b); } return b; }
  function env(g, when, a, peak, d) { g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + a); g.gain.exponentialRampToValueAtTime(0.0001, when + a + d); }
  function osc(c, out, when, type, f, d, peak, f2, a) { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, when); if (f2) o.frequency.exponentialRampToValueAtTime(f2, when + d); env(g, when, a || 0.008, peak, d); o.connect(g); g.connect(out); o.start(when); o.stop(when + d + 0.1); }
  function hiss(c, out, when, d, peak, type, f, f2, q, a) { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = noiseBuf(c); fl.type = type || "bandpass"; fl.frequency.setValueAtTime(f || 1000, when); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, when + d); fl.Q.value = q || 1; env(g, when, a || 0.005, peak, d); s.connect(fl); fl.connect(g); g.connect(out); s.start(when); s.stop(when + d + 0.1); }
  const SND = {
    door(c, o, t, a) { osc(c, o, t, "triangle", 330 + (a.i || 0) * 44, 0.18, 0.05); hiss(c, o, t, 0.08, 0.05, "highpass", 3000); },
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

  // ---------- pictures ----------
  // a door: dark panels, a brass number, and a line of light underneath when it is lit
  function doorHTML(k) {
    return '<svg viewBox="0 0 64 112" aria-hidden="true"><rect x="1" y="1" width="62" height="110" rx="6" fill="#0e1517" stroke="#c9a85a" stroke-width="2"/>' +
      '<rect class="dr-glow" x="4" y="4" width="56" height="104" rx="4" fill="url(#dr-dg)"/>' +
      '<rect x="9" y="12" width="46" height="38" rx="3" fill="none" stroke="#34464a" stroke-width="2"/><rect x="9" y="58" width="46" height="42" rx="3" fill="none" stroke="#34464a" stroke-width="2"/>' +
      '<circle cx="51" cy="58" r="3.5" fill="#c9a85a"/><text x="32" y="38" text-anchor="middle" font-family="Bodoni Moda, serif" font-weight="700" font-size="20" fill="#e8cf8a">' + (k + 1) + "</text></svg>";
  }
  const KEY = '<svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="dr-kg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2c4"/><stop offset=".5" stop-color="#e0b040"/><stop offset="1" stop-color="#8a6620"/></linearGradient></defs>' +
    '<circle cx="38" cy="60" r="24" fill="none" stroke="url(#dr-kg)" stroke-width="11"/><circle cx="38" cy="60" r="8" fill="url(#dr-kg)"/><rect x="58" y="54" width="54" height="12" rx="4" fill="url(#dr-kg)"/><rect x="90" y="64" width="9" height="16" rx="2" fill="url(#dr-kg)"/><rect x="102" y="64" width="8" height="12" rx="2" fill="url(#dr-kg)"/></svg>';

  // ---------- the scenes ----------
  function sOpen(F) {
    const n = F.rank.length, outs = F.outs.length;
    const cues = Array.from({ length: 10 }, (_, k) => ["door", 0.4 + k * 0.16, { i: k }]).concat([["slam", 2.3], ["drone", 0, { d: 4.4, f: 49, v: 0.03 }]]);
    return {
      d: 4.4, cues,
      build(r) {
        el(r, "dr-bg dr-hall");
        return { doors: Array.from({ length: 10 }, (_, k) => el(r, "dr-door", doorHTML(k))), k: el(r, "dr-kick", "Game 4 · The count"), t: el(r, "dr-title", "Ten Doors"), s: el(r, "dr-sub", plural(n, "player", "players") + " climbed. " + (outs === 1 ? "One goes" : outs + " go") + " home.") };
      },
      draw(t, x) {
        x.doors.forEach((d, k) => {
          const col = k % 5, row = Math.floor(k / 5), lit = seg(t, 0.4 + k * 0.16, 0.6 + k * 0.16), dark = seg(t, 2.3, 2.6);
          at(d, W / 2 + (col - 2) * 74, 220 + row * 134, lerp(0.85, 1, eo(seg(t, 0, 0.5))));
          op(d, eo(seg(t, 0, 0.4)) * (1 - 0.55 * dark));
          d.style.setProperty("--lit", (lit * (1 - dark)).toFixed(3));
        });
        at(x.k, W / 2, 500); op(x.k, eo(seg(t, 2.5, 2.9)));
        at(x.t, W / 2, 566, lerp(1.2, 1, eo(seg(t, 2.6, 3.1)))); op(x.t, eo(seg(t, 2.6, 3.0)));
        at(x.s, W / 2, 636); op(x.s, eo(seg(t, 3.1, 3.5)));
        F.shake = 6 * pulse(t, 2.3, 0.25);
      },
    };
  }
  function sKey(F) {
    const k = F.E.key, win = k.winners;
    return {
      d: 4.2, cues: [["chime", 0.5], ["swish", 1.6], ...win.map((w, i) => ["coin", 2.2 + i * 0.2, { p: i }])],
      build(r) {
        el(r, "dr-bg dr-gold");
        return { k: el(r, "dr-kick", "The last door"), t: el(r, "dr-title sm", "The key"), key: el(r, "dr-key", KEY),
          fs: win.map((w) => el(r, "dr-face mid" + (w === F.you ? " me" : ""), F.face(w) + "<b>" + F.nm(w) + '</b><span class="dr-plus">+' + k.share + "</span>")),
          s: el(r, "dr-sub", (win.length > 1 ? "A tie at " : "The highest bid: ") + k.top + (win.length > 1 ? ". They share it." : "")) };
      },
      draw(t, x) {
        at(x.k, W / 2, 120); op(x.k, eo(seg(t, 0, 0.4)));
        at(x.t, W / 2, 172); op(x.t, eo(seg(t, 0.15, 0.55)));
        const fly = eio(seg(t, 1.6, 2.2));
        at(x.key, W / 2, lerp(330, 300, fly), lerp(0.4, 1, back(seg(t, 0.4, 1.1))) * lerp(1, 0.55, fly), (1 - fly) * Math.sin(t * 3) * 20 + fly * -30); op(x.key, seg(t, 0.4, 0.7));
        x.fs.forEach((f, i) => { const p = seg(t, 2.0 + i * 0.2, 2.5 + i * 0.2); at(f, W / 2 + (i - (x.fs.length - 1) / 2) * 140, 470, lerp(0.5, 1, back(p))); op(f, p); });
        at(x.s, W / 2, 610); op(x.s, eo(seg(t, 2.6, 3.0)));
      },
    };
  }
  // the count: rows in seat order, coins ticking up, then into their places
  function sCount(F) {
    const R = F.rank, n = R.length, byN = R.slice().sort((a, b) => a.n - b.n), top = Math.max(1, ...R.map((r) => r.total));
    const gap = Math.min(54, 510 / n), y0 = 204, T1 = 1.0, T2 = 3.6, S1 = 4.0, S2 = 5.4, L = 5.7;
    const cues = [["roll", T1, { d: T2 - T1 }], ["swish", S1], ["slam", L], ["drone", 0, { d: 7.6, f: 55, v: 0.025 }]];
    for (let i = 0; i < 14; i++) cues.push(["tick", T1 + (i * (T2 - T1)) / 14, { p: i % 5 }]);
    return {
      d: 7.6, cues,
      build(r) {
        el(r, "dr-bg dr-hall");
        return { k: el(r, "dr-kick", "Coins at the last door"), t: el(r, "dr-title sm", "The count"),
          rows: byN.map((row) => ({ row, from: byN.indexOf(row), to: row.place - 1, e: el(r, "dr-row" + (row.n === F.you ? " me" : ""),
            '<span class="pl">' + row.place + "</span>" + F.face(row.n) + '<span class="nm">' + F.nm(row.n) + (row.unfinished ? "<small>did not finish</small>" : "") + '</span><span class="bar"><i></i></span><span class="num">' + row.before + "</span>") })) };
      },
      draw(t, x) {
        at(x.k, W / 2, 92); op(x.k, eo(seg(t, 0, 0.4)));
        at(x.t, W / 2, 136); op(x.t, eo(seg(t, 0.15, 0.55)));
        const c = eo(seg(t, T1, T2)), s = eio(seg(t, S1, S2)), lit = seg(t, L, L + 0.3);
        x.rows.forEach((o, i) => {
          const row = o.row, e = o.e, v = Math.round(lerp(row.before, row.total, c));
          at(e, W / 2 + lerp(-40, 0, eo(seg(t, 0.25 + i * 0.05, 0.7 + i * 0.05))), y0 + lerp(o.from, o.to, s) * gap);
          op(e, eo(seg(t, 0.25 + i * 0.05, 0.6 + i * 0.05)));
          e.querySelector(".num").textContent = v;
          e.querySelector(".bar i").style.width = (Math.max(0, v) / top * 100).toFixed(1) + "%";
          e.classList.toggle("neg", v < 0);
          e.classList.toggle("placed", s > 0.98);
          e.classList.toggle("top", lit > 0.5 && row.keep > 0);
          e.classList.toggle("gone", lit > 0.5 && !!row.out);
        });
        F.shake = 4 * pulse(t, L, 0.2);
      },
    };
  }
  function sOut(F) {
    const out = F.outs, named = out.map((r) => F.nm(r.n)).join(" and "), meOut = out.some((r) => r.n === F.you);
    return {
      d: 6.2, cues: [["low", 0.1], ...out.map((r, i) => ["stamp", 0.9 + i * 0.45]), ["engine", 2.4, { d: 1.8 }], ["drone", 0, { d: 6.2, f: 41, v: 0.035 }]],
      build(r) {
        el(r, "dr-bg dr-red");
        return { k: el(r, "dr-kick red", "Out of the game"),
          fs: out.map((row) => el(r, "dr-face big gone", F.face(row.n) + '<img class="dr-st" src="' + ART.out + '" alt=""><b>' + F.nm(row.n) + "</b><em>Place " + row.place + "</em><small>" + (row.unfinished ? "Did not finish" : COINI + row.total) + "</small>")),
          h: el(r, "dr-title sm", (meOut ? named.replace(/^You/, "You") : named) + "<br>" + (out.length === 1 ? (meOut ? "are" : "is") : "are") + " eliminated"),
          car: el(r, "dr-car", '<img src="' + ART.car + '" alt="">'), s: el(r, "dr-sub", "A car is waiting at the gate") };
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
  // the top three climb the podium: third, then second, then first
  function sPodium(F) {
    const top = F.rank.filter((r) => r.keep > 0).slice(0, 3), slot = { 1: [W / 2, 160], 2: [W / 2 - 132, 112], 3: [W / 2 + 132, 78] };
    const when = (p) => 0.6 + (3 - p) * 0.75;
    return {
      d: 5.8, cues: [...top.map((r) => ["coin", when(r.place) + 0.45, { p: 3 - r.place }]), ["win", when(1) + 0.55], ["drone", 0, { d: 5.8, f: 65, v: 0.025 }]],
      build(r) {
        el(r, "dr-bg dr-gold");
        return { k: el(r, "dr-kick", "They keep their winnings"), t: el(r, "dr-title sm", "The top three"),
          ps: top.map((row) => ({ row, block: el(r, "dr-block p" + row.place, "<span>" + row.place + "</span>"),
            fig: el(r, "dr-fig" + (row.n === F.you ? " me" : ""), F.sprite(row.n)),
            tag: el(r, "dr-tag" + (row.n === F.you ? " me" : ""), "<b>" + F.nm(row.n) + "</b><small>" + COINI + row.total + "</small>"),
            plus: el(r, "dr-plus big", "+" + row.keep + " " + COINI) })),
          rays: el(r, "dr-rays") };
      },
      draw(t, x) {
        at(x.k, W / 2, 112); op(x.k, eo(seg(t, 0, 0.4)));
        at(x.t, W / 2, 160); op(x.t, eo(seg(t, 0.15, 0.55)));
        const base = 640;
        x.ps.forEach((p) => {
          const [cx, h] = slot[p.row.place], w0 = when(p.row.place), up = eo(seg(t, w0, w0 + 0.5));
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
  function sYou(F) {
    const my = F.mine, n = F.rank.length;
    const line = my.keep ? "You keep +" + my.keep + " " + (my.keep === 1 ? "coin" : "coins") : my.out ? "You are out of the game" : "Safe. The coins you won go back";
    return {
      d: 3.6, cues: [[my.keep ? "win" : my.out ? "low" : "chime", 0.5]],
      build(r) {
        el(r, "dr-bg " + (my.keep ? "dr-gold" : my.out ? "dr-red" : "dr-hall"));
        return { k: el(r, "dr-kick", "Your climb"), f: el(r, "dr-face big me" + (my.out ? " gone" : ""), F.face(F.you)), p: el(r, "dr-place", "<small>Place</small><b>" + my.place + "</b><small>of " + n + "</small>"),
          l: el(r, "dr-line" + (my.out ? " bad" : my.keep ? " gold" : ""), line), c: el(r, "dr-sub", my.unfinished ? "You did not finish before the count" : COINI + " " + my.total + " at the last door") };
      },
      draw(t, x) {
        at(x.k, W / 2, 150); op(x.k, eo(seg(t, 0, 0.4)));
        at(x.f, W / 2, 280, lerp(0.6, 1, back(seg(t, 0.1, 0.5)))); op(x.f, seg(t, 0.1, 0.3));
        at(x.p, W / 2, 430, lerp(1.6, 1, eo(seg(t, 0.4, 0.7)))); op(x.p, seg(t, 0.4, 0.6));
        at(x.l, W / 2, 530); op(x.l, eo(seg(t, 0.9, 1.3)));
        at(x.c, W / 2, 576); op(x.c, eo(seg(t, 1.2, 1.6)));
      },
    };
  }
  function sFinal(F) {
    const left = F.rank.length - F.outs.length, meOut = !!(F.mine && F.mine.out);
    return {
      d: 3.4, end: true, cues: [["slam", 0.25], ["drone", 0, { d: 3.6, f: 55, v: 0.03 }]],
      build(r) {
        el(r, "dr-bg dr-hall");
        return { k: el(r, "dr-kick", "Still in the game"), n: el(r, "dr-num", String(left)), l: el(r, "dr-sub", left === 1 ? "player remains" : "players remain"),
          m: el(r, "dr-line" + (meOut ? " bad" : ""), !F.mine ? "" : meOut ? "You are out of the game." : "You are through to Game 5."), nx: el(r, "dr-kick dim", "Game 5 · Blackout is next"),
          c: el(r, "dr-cta", '<button type="button" class="dr-btn" data-dr="close">Back to the estate</button><button type="button" class="dr-link" data-dr="doors">Every door, in full</button>') };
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
  // o: { view (from /api/doors, counted), looks: { number: avatar } }
  function film(o) {
    const v = o.view, E = v.end, you = v.you, looks = Object.assign({}, v.cast || {}, o.looks || {}), memo = {};
    const rank = E.rank.slice().sort((a, b) => a.place - b.place);
    const look = (n) => looks[n] || AV.PRESETS[(n * 7 + 3) % AV.PRESETS.length];
    const F = {
      E, rank, you, outs: rank.filter((r) => r.out), mine: rank.find((r) => r.n === you) || null,
      face: (n) => memo["f" + n] || (memo["f" + n] = AV.draw(look(n), { label: "Player " + n, ring: n === you ? "#f3d48a" : "#c9a85a" })),
      sprite: (n) => memo["s" + n] || (memo["s" + n] = AV.sprite(look(n), n)),
      nm: (n) => (n === you ? "You" : "P" + n),
    };
    const scenes = [sOpen(F)];
    if (E.key && E.key.winners && E.key.winners.length) scenes.push(sKey(F));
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
      mount(b) { stage = b.querySelector(".dr-stage"); cur = null; },
      seek(t) {
        t = clamp(t, 0, dur);
        const s = scenes.find((x) => t >= x.t0 && t < x.t0 + x.d) || scenes[scenes.length - 1];
        if (s !== cur) { if (cur && cur.el) cur.el.remove(); cur = s; s.el = el(stage, "dr-scene"); s.refs = s.build(s.el); }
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
    box.id = "dr"; box.className = "dr"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Ten Doors: the count");
    box.innerHTML = '<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="dr-dg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffd27a" stop-opacity=".95"/><stop offset=".35" stop-color="#ff9a4a" stop-opacity=".35"/><stop offset="1" stop-color="#ff9a4a" stop-opacity="0"/></linearGradient></defs></svg>' +
      '<div class="dr-vig"></div><div class="dr-stage"></div><div class="dr-bar"><button type="button" class="dr-snd" aria-label="Sound on or off">' + SPK + '</button><button type="button" class="dr-skip">Skip</button></div>';
    document.body.appendChild(box);
    f1.mount(box);
    const stage = box.querySelector(".dr-stage");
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
      box.querySelector(".dr-skip").hidden = false;
      cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }
    function loop() {
      if (closed) return;
      if (!box.isConnected) return close(true);
      t = Math.min(f1.dur, clock() - base);
      f1.seek(t);
      if (t >= f1.dur) { running = false; box.querySelector(".dr-skip").hidden = true; return; }
      raf = requestAnimationFrame(loop);
    }
    // Skip goes to the next scene; from the count onwards, straight to the end
    function skip() { const next = f1.marks.find((a) => a > t + 0.05); startAt(next != null ? next : f1.last); }
    function close(silent) {
      if (closed) return; closed = true; running = false; cancelAnimationFrame(raf); removeEventListener("resize", fit);
      if (ctx) { try { ctx.close(); } catch (e) {} }
      box.classList.add("out"); setTimeout(() => box.remove(), 300);
      if (!silent && o.onClose) o.onClose();
    }
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.classList.contains("dr-skip")) return skip();
      if (b.classList.contains("dr-snd")) {
        muted = !muted; try { localStorage.setItem("dp-sound", muted ? "off" : "on"); } catch (err) {} box.classList.toggle("muted", muted);
        if (!running) return;
        const now = t; if (master) { try { master.gain.value = 0; } catch (err) {} master = null; }
        if (!muted) startAt(now); else base = performance.now() / 1000 - now;
        return;
      }
      const act = b.getAttribute("data-dr");
      if (act === "watch") { box.querySelector(".dr-gate").remove(); return startAt(0); }
      if (act === "again") { return startAt(0); }
      if (act) { close(); if (o.onAction) o.onAction(act); }
    });
    box.addEventListener("keydown", (e) => { if (e.key === "Escape") { if (running) skip(); else close(); } });
    if (o.now) startAt(0);
    else {
      box.querySelector(".dr-skip").hidden = true;
      const gate = el(box, "dr-gate", '<div class="dr-gdoors">' + [0, 1, 2].map((k) => '<div class="dr-door">' + doorHTML(k + 3) + "</div>").join("") + '</div><i class="dr-kick red">Game 4 · Ten Doors</i><h1>The count is in</h1><p>Who keeps their coins, and who goes home</p><button type="button" class="dr-btn" data-dr="watch">Watch</button><small>Sound on</small><button type="button" class="dr-link" data-dr="later">Later</button>');
      f1.seek(0); setTimeout(() => { const w = gate.querySelector("[data-dr=watch]"); if (w) w.focus(); }, 60);
    }
    return { close, film: f1, get t() { return t; } };
  }
  root.DP_DOORS_REVEAL = { film, play };
})(window);
