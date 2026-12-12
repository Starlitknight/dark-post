// Dark Post · Game 6, Dragon Hoard: the count, as a film.
// Three dragons asleep on their gold, one after another. Then the road: every thief sets off at once, past Ignis, past
// Rimehorn, past Vesperax, and stops where a dragon caught them or the nights ran out. Then who woke which dragon, a few
// honours from the night (most gems, closest shaves, woke a dragon most), the count shuffling into place, the last two
// stamped OUT with a car at the gate, the podium, the player's own run, and how many are still in the game.
// Every picture is a function of one clock, so it can be skipped, replayed and filmed frame by frame
// (DP_HOARD_REVEAL.film(o).seek(t)). It shows only what /api/hoard tells everyone after the count.
(function (root) {
  "use strict";
  const AV = root.DP_AVATAR;
  const W = 420, H = 760;
  const A = "/hoard/art/";
  const ART = { out: "/art/night1/stamp-out.webp", car: "/art/night1/out-car.webp", coin: A + "coin.webp", sack: A + "sack-bulging.webp", ruby: A + "t-ruby.webp", heart: A + "heart.webp", heart0: A + "heart-empty.webp" };
  const DR = [
    { name: "Ignis", title: "the Red", look: "lair", col: "#FF8A6A", glow: "rgba(255,90,40,.55)", face: "50% 46%", goal: 250, caught: "Ignis woke up" },
    { name: "Rimehorn", title: "the Frost", look: "rime", col: "#8FE6FF", glow: "rgba(127,227,255,.5)", face: "40% 44%", goal: 500, caught: "Rimehorn remembered" },
    { name: "Vesperax", title: "the Eclipse", look: "vesperax", col: "#D9A6FF", glow: "rgba(178,102,255,.55)", face: "42% 40%", goal: 1000, caught: "The eclipse saw them" },
  ];
  ["sleep", "awake"].forEach((m) => DR.forEach((d) => { ART[d.look + "-" + m] = A + d.look + "-" + m + ".webp"; }));
  const COINI = '<img class="hf-coini" src="' + ART.coin + '" alt="">';
  // where a road ended: robbed all three, caught (flame), out of nights (moon), never went in
  const MK = {
    win: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l2-9 4.5 4L12 5l2.5 7L19 8l2 9z" fill="#F2C14E" stroke="#5a3d08" stroke-width="1.2" stroke-linejoin="round"/><rect x="3" y="17.5" width="18" height="2.6" rx="1" fill="#F2C14E" stroke="#5a3d08" stroke-width="1.2"/></svg>',
    fire: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 5 5.5 5 11a5 5 0 0 1-10 0c0-2.6 1.4-4.2 2.4-5.4.3 1.6 1 2.6 2 3C11 8 10.6 5 12 2z" fill="#FF6A3A"/><path d="M12 11c.4 1.8 2.6 2.6 2.6 5a2.6 2.6 0 0 1-5.2 0c0-1.5.9-2.4 1.6-3 .2.8.6 1.2 1 1.4-.2-1.2-.4-2.3 0-3.4z" fill="#FFD37A"/></svg>',
    moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 3.5A8.5 8.5 0 1 0 20.5 16 7 7 0 0 1 15.5 3.5z" fill="#AFC4FF"/></svg>',
    dash: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="2.4" rx="1.2" fill="#8f8a9c"/></svg>',
  };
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
  const gold = (n) => (n || 0).toLocaleString("en-US");
  const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
  const med = (d, cls) => '<span class="hf-med' + (cls ? " " + cls : "") + '" style="--c:' + d.col + ";background-image:url(" + ART[d.look + "-sleep"] + ");background-position:" + d.face + '"></span>';
  // how a run ended, in words
  const ending = (r) => (r.done ? "Robbed all three" : r.why === "burned" ? "Caught by " + DR[Math.min(r.dragons, 2)].name : r.why === "cap" ? "Out of nights at " + DR[Math.min(r.dragons, 2)].name : r.why === "never" ? "Never went in" : "Stopped at " + DR[Math.min(r.dragons, 2)].name);
  const score = (r) => (r.done ? plural(r.nights, "night", "nights") : gold(r.total) + " gold");

  // ---------- sound: synthesised, scheduled on the film's clock ----------
  const NOISE = new WeakMap();
  function noiseBuf(c) { let b = NOISE.get(c); if (!b) { b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = b.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; } NOISE.set(c, b); } return b; }
  function env(g, when, a, peak, d) { g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + a); g.gain.exponentialRampToValueAtTime(0.0001, when + a + d); }
  function osc(c, out, when, type, f, d, peak, f2, a) { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, when); if (f2) o.frequency.exponentialRampToValueAtTime(f2, when + d); env(g, when, a || 0.008, peak, d); o.connect(g); g.connect(out); o.start(when); o.stop(when + d + 0.1); }
  function hiss(c, out, when, d, peak, type, f, f2, q, a) { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = noiseBuf(c); fl.type = type || "bandpass"; fl.frequency.setValueAtTime(f || 1000, when); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, when + d); fl.Q.value = q || 1; env(g, when, a || 0.005, peak, d); s.connect(fl); fl.connect(g); g.connect(out); s.start(when); s.stop(when + d + 0.1); }
  const SND = {
    snore(c, o, t) { hiss(c, o, t, 1.3, 0.05, "lowpass", 260, 520, 3, 0.7); osc(c, o, t + 0.2, "sine", 62, 1.0, 0.03, 54, 0.5); },
    roar(c, o, t) { osc(c, o, t, "sawtooth", 140, 1.1, 0.09, 55, 0.05); osc(c, o, t, "square", 72, 1.0, 0.05, 38, 0.05); hiss(c, o, t, 1.0, 0.16, "lowpass", 1600, 300, 1, 0.04); },
    fire(c, o, t) { hiss(c, o, t, 0.9, 0.12, "bandpass", 900, 2600, 0.8, 0.05); },
    click(c, o, t, a) { osc(c, o, t, "square", 520 + (a.p || 0) * 30, 0.05, 0.05, 240); hiss(c, o, t, 0.04, 0.06, "highpass", 2500); },
    slam(c, o, t) { osc(c, o, t, "sine", 90, 0.5, 0.3, 40); hiss(c, o, t, 0.25, 0.18, "lowpass", 900, 200); },
    chime(c, o, t) { [880, 1320, 1760].forEach((f, i) => osc(c, o, t + i * 0.09, "sine", f, 0.9, 0.06)); },
    roll(c, o, t, a) { const n = Math.round((a.d || 2) * 22); for (let i = 0; i < n; i++) hiss(c, o, t + i / 22, 0.06, 0.03 + 0.06 * (i / n), "bandpass", 220, null, 2); },
    tick(c, o, t, a) { osc(c, o, t, "square", 1200 + (a.p || 0) * 90, 0.04, 0.02); },
    swish(c, o, t) { hiss(c, o, t, 0.5, 0.08, "bandpass", 400, 2400, 1.2, 0.15); },
    stamp(c, o, t) { osc(c, o, t, "sine", 70, 0.35, 0.4, 35); hiss(c, o, t, 0.12, 0.25, "lowpass", 1400, 300); },
    engine(c, o, t, a) { const d = a.d || 1.6; osc(c, o, t, "sawtooth", a.f0 || 40, d, a.v || 0.05, a.f1 || 70, 0.3); hiss(c, o, t, d, 0.03, "lowpass", 300, 500, 1, 0.3); },
    coin(c, o, t, a) { osc(c, o, t, "triangle", 1568 + (a.p || 0) * 120, 0.25, 0.07); osc(c, o, t + 0.06, "triangle", 2093 + (a.p || 0) * 120, 0.3, 0.05); },
    coins(c, o, t, a) { for (let i = 0; i < (a.n || 5); i++) osc(c, o, t + i * 0.05, "triangle", 1700 + ((i * 137) % 600), 0.18, 0.04); },
    win(c, o, t) { [523, 659, 784, 1047].forEach((f, i) => osc(c, o, t + i * 0.1, "triangle", f, 1.1, 0.07)); },
    low(c, o, t) { [196, 233, 147].forEach((f, i) => osc(c, o, t + i * 0.22, "sine", f, 0.9, 0.07)); },
    drone(c, o, t, a) { osc(c, o, t, "sine", a.f || 55, a.d || 3, a.v || 0.03, null, 0.6); osc(c, o, t, "sine", (a.f || 55) * 1.5, a.d || 3, (a.v || 0.03) * 0.5, null, 0.6); },
  };
  function chain(c) { const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; const g = c.createGain(); g.gain.value = 0.9; comp.connect(g); g.connect(c.destination); return comp; }

  // ---------- the scenes ----------
  // 1. three dragons asleep on their gold, one after another
  function sOpen(F) {
    const beat = 2.3, d = 0.4 + beat * 3 + 0.4, many = WORDS[F.rank.length] || String(F.rank.length);
    return {
      d, cues: [["drone", 0, { d, f: 49, v: 0.03 }], ...DR.map((_, i) => ["snore", 0.5 + i * beat]), ["chime", 0.6]],
      build(r) {
        el(r, "hf-bg hf-night");
        return { arts: DR.map((dg) => el(r, "hf-art", null, "background-image:url(" + ART[dg.look + "-sleep"] + ")")),
          names: DR.map((dg) => el(r, "hf-dname", "<b style=\"color:" + dg.col + "\">" + dg.name + "</b><small>" + dg.title + " · " + gold(dg.goal) + " gold to steal</small>")),
          k: el(r, "hf-kick", "Game 6 · Dragon Hoard"), t: el(r, "hf-title sm", "Three dragons slept"), s: el(r, "hf-sub", many + " thieves went in") };
      },
      draw(t, x) {
        x.arts.forEach((a, i) => {
          const t0 = 0.1 + i * beat, v = Math.min(seg(t, t0, t0 + 0.6), i === 2 ? 1 : 1 - seg(t, t0 + beat, t0 + beat + 0.6));
          at(a, W / 2, 250, lerp(1.1, 1.0, eo(seg(t, t0, t0 + beat + 0.6)))); op(a, v);
          const nv = Math.min(seg(t, t0 + 0.3, t0 + 0.7), i === 2 ? 1 - seg(t, d - 1.1, d - 0.7) : 1 - seg(t, t0 + beat - 0.1, t0 + beat + 0.2));
          at(x.names[i], W / 2, 482 - 8 * eo(seg(t, t0 + 0.3, t0 + 0.8))); op(x.names[i], nv);
        });
        at(x.k, W / 2, 572); op(x.k, eo(seg(t, 0.3, 0.8)));
        at(x.t, W / 2, 618); op(x.t, eo(seg(t, 0.5, 1.1)));
        at(x.s, W / 2, 670); op(x.s, eo(seg(t, beat * 2, beat * 2 + 0.6)));
      },
    };
  }
  // 2. the road: every thief at once, past each dragon in turn, stopping where it ended
  function sRoad(F) {
    const R = F.bySeat, n = R.length, gap = Math.min(66, 430 / n), y0 = 266, X0 = 142, XS = [210, 282, 354], XE = 388;
    const P0 = 1.3, PD = 1.9, END = P0 + 3 * PD;
    const stop = (r) => (r.done ? 3 : Math.min(r.dragons, 3)), failAt = (r) => P0 + r.dragons * PD + 0.9;
    const cues = [["drone", 0, { d: END + 1.8, f: 52, v: 0.028 }], ["swish", 0.3]];
    for (let k = 0; k < 3; k++) {
      const made = R.filter((r) => stop(r) > k).length;
      if (made) cues.push(["coins", P0 + k * PD + 0.75, { n: Math.min(8, made + 2) }]);
      const caught = R.filter((r) => !r.done && r.dragons === k && r.why === "burned").length;
      if (caught) { cues.push(["roar", P0 + k * PD + 0.85]); cues.push(["fire", P0 + k * PD + 0.95]); }
    }
    if (R.some((r) => r.done)) cues.push(["win", END + 0.1]);
    return {
      d: END + 1.8, cues,
      build(r) {
        el(r, "hf-bg hf-hall");
        return { k: el(r, "hf-kick", "The road"), t: el(r, "hf-title sm", "How far each got"),
          meds: DR.map((dg, i) => el(r, "hf-medw", med(dg) + "<small>" + dg.name + "</small>")),
          rows: R.map((row) => {
            const e = el(r, "hf-lane" + (row.n === F.you ? " me" : ""), F.face(row.n) + '<span class="nm">' + F.nm(row.n) + '</span><span class="tr"><i class="ln"></i>' + XS.map((_, i) => '<i class="st s' + i + '" style="left:' + (XS[i] - X0) + 'px;--c:' + DR[i].col + '"></i>').join("") + '<i class="fin" style="left:' + (XE - X0) + 'px"></i></span>');
            const kind = row.done ? "win" : row.why === "burned" ? "fire" : row.why === "cap" ? "moon" : "dash";
            return { row, e, tok: el(r, "hf-tok", '<img src="' + ART.sack + '" alt="">'), mark: el(r, "hf-mark " + kind, MK[kind]),
              lab: el(r, "hf-lab" + (row.done ? " gold" : ""), row.done ? plural(row.nights, "night", "nights") : row.why === "burned" ? "caught" : row.why === "cap" ? "out of nights" : row.why === "never" ? "never went in" : "") };
          }) };
      },
      draw(t, x) {
        at(x.k, W / 2, 86); op(x.k, eo(seg(t, 0, 0.4)));
        at(x.t, W / 2, 128); op(x.t, eo(seg(t, 0.15, 0.55)));
        x.meds.forEach((m, i) => { at(m, XS[i], 196, lerp(0.6, 1, back(seg(t, 0.3 + i * 0.12, 0.8 + i * 0.12)))); op(m, seg(t, 0.3 + i * 0.12, 0.6 + i * 0.12)); m.classList.toggle("lit", t > P0 + i * PD + 0.7); });
        x.rows.forEach((o, i) => {
          const y = y0 + i * gap, row = o.row, s = stop(row);
          at(o.e, W / 2, y); op(o.e, eo(seg(t, 0.4 + i * 0.06, 0.8 + i * 0.06)));
          // the sack walks from station to station; a stop that ended the run sits just before that dragon
          let px = X0;
          for (let k = 0; k < 3 && row.why !== "never"; k++) {
            const a = P0 + k * PD; if (t < a) break;
            const p = eio(seg(t, a, a + 0.75)), from = k ? XS[k - 1] : X0;
            if (k < s) px = lerp(from, XS[k], p);
            else { px = lerp(from, XS[k] - 24, p); break; }
          }
          if (row.done) px = lerp(px, XE, eio(seg(t, END - 0.3, END + 0.4)));
          at(o.tok, px, y, 1 + 0.25 * pulse(t, P0 + Math.min(s, 2) * PD + 0.7, 0.3)); op(o.tok, seg(t, 0.8, 1.1) * (row.done || t < failAt(row) ? 1 : 1 - 0.55 * seg(t, failAt(row), failAt(row) + 0.3)));
          for (let k = 0; k < 3; k++) o.e.querySelector(".s" + k).classList.toggle("ok", k < s && t > P0 + k * PD + 0.7);
          const mt = row.done ? END + 0.3 : failAt(row);
          at(o.mark, row.done ? XE : XS[Math.min(s, 2)], y, lerp(1.8, 1, eo(seg(t, mt, mt + 0.3)))); op(o.mark, seg(t, mt, mt + 0.15));
          at(o.lab, row.done ? XE : XS[Math.min(s, 2)], y + 21); op(o.lab, eo(seg(t, mt + 0.2, mt + 0.5)));
          o.e.classList.toggle("dead", !row.done && t > failAt(row));
        });
        let sh = 0; for (let k = 0; k < 3; k++) if (x.rows.some((o) => !o.row.done && o.row.dragons === k && o.row.why === "burned")) sh += 6 * pulse(t, P0 + k * PD + 0.9, 0.25);
        F.shake = sh;
      },
    };
  }
  // 3. who woke which dragon: each dragon that caught someone, awake, with the faces it caught
  function sWake(F) {
    const groups = DR.map((dg, i) => ({ dg, i, who: F.rank.filter((r) => !r.done && r.why === "burned" && Math.min(r.dragons, 2) === i) })).filter((g) => g.who.length);
    const beat = 2.6, d = 0.2 + groups.length * beat;
    return {
      d, cues: groups.flatMap((g, j) => [["roar", 0.25 + j * beat], ["fire", 0.4 + j * beat], ...g.who.map((_, k) => ["stamp", 1.0 + j * beat + k * 0.2])]).concat([["drone", 0, { d, f: 41, v: 0.035 }]]),
      build(r) {
        el(r, "hf-bg hf-red");
        const beats = groups.map((g) => ({ g, art: el(r, "hf-art awake", null, "background-image:url(" + ART[g.dg.look + "-awake"] + ")"),
          h: el(r, "hf-title sm", g.dg.caught), fs: el(r, "hf-faces", g.who.map((row) => '<span class="hf-face mid gone">' + F.face(row.n) + "<b>" + F.nm(row.n) + "</b><small>" + plural(row.nights, "night", "nights") + "</small></span>").join("")) }));
        return { beats, k: el(r, "hf-kick red", "Who woke the dragon") };
      },
      draw(t, x) {
        at(x.k, W / 2, 96); op(x.k, eo(seg(t, 0, 0.4)));
        x.beats.forEach((b, j) => {
          const t0 = 0.1 + j * beat, v = Math.min(seg(t, t0, t0 + 0.25), j === x.beats.length - 1 ? 1 : 1 - seg(t, t0 + beat - 0.25, t0 + beat));
          at(b.art, W / 2, 262, lerp(1.18, 1.04, eo(seg(t, t0, t0 + 0.5))) + 0.02 * pulse(t, t0 + 0.2, 0.6)); op(b.art, v);
          at(b.h, W / 2, 548); op(b.h, Math.min(v, eo(seg(t, t0 + 0.5, t0 + 0.9))));
          at(b.fs, W / 2, 648, lerp(0.7, 1, back(seg(t, t0 + 0.85, t0 + 1.3)))); op(b.fs, Math.min(v, seg(t, t0 + 0.85, t0 + 1.0)));
        });
        F.shake = x.beats.reduce((s, b, j) => s + 9 * pulse(t, 0.3 + j * beat, 0.4), 0);
      },
    };
  }
  // 4. honours from the night: most gems, closest shaves, woke a dragon most
  function sHonours(F) {
    const best = (k) => { const m = Math.max(0, ...F.rank.map((r) => (F.run(r.n)[k] || 0))); return m > 0 ? { row: F.rank.find((r) => (F.run(r.n)[k] || 0) === m), m } : null; };
    const list = [["gems", "Greediest hands", (m) => plural(m, "gem", "gems") + " grabbed", ART.ruby], ["near", "Ice in the veins", (m) => plural(m, "close shave", "close shaves"), ART.heart], ["wakes", "The alarm clock", (m) => "woke a dragon " + (m === 1 ? "once" : m + " times"), null]]
      .map((h) => Object.assign({ h }, best(h[0]))).filter((x) => x.row).slice(0, 3);
    F.honours = list.length;
    const d = 0.9 + list.length * 1.0 + 1.6;
    return {
      d, cues: list.map((_, i) => ["chime", 0.9 + i * 1.0]).concat([["drone", 0, { d, f: 58, v: 0.022 }]]),
      build(r) {
        el(r, "hf-bg hf-hall");
        return { k: el(r, "hf-kick", "From the night"), t: el(r, "hf-title sm", "Honours"),
          cards: list.map((x) => el(r, "hf-hon" + (x.row.n === F.you ? " me" : ""), (x.h[3] ? '<img class="ic" src="' + x.h[3] + '" alt="">' : '<span class="ic hf-med" style="--c:#FF8A6A;background-image:url(' + ART["lair-awake"] + ');background-position:50% 40%"></span>') + '<span class="tx"><small>' + x.h[1] + "</small><b>" + F.nm(x.row.n) + "</b><em>" + x.h[2](x.m) + "</em></span>" + F.face(x.row.n))) };
      },
      draw(t, x) {
        at(x.k, W / 2, 120); op(x.k, eo(seg(t, 0, 0.4)));
        at(x.t, W / 2, 166); op(x.t, eo(seg(t, 0.15, 0.55)));
        x.cards.forEach((c, i) => { const a = 0.8 + i * 1.0; at(c, W / 2 + lerp(60, 0, eo(seg(t, a, a + 0.45))), 290 + i * 128); op(c, eo(seg(t, a, a + 0.35))); });
      },
    };
  }
  // 5. the count: rows in seat order, scores ticking up, then into their places
  function sCount(F) {
    const R = F.rank, n = R.length, byN = F.bySeat, gap = Math.min(60, 500 / n), y0 = 214, T1 = 1.0, T2 = 3.4, S1 = 3.8, S2 = 5.2, L = 5.5;
    const cues = [["roll", T1, { d: T2 - T1 }], ["swish", S1], ["slam", L], ["drone", 0, { d: 7.6, f: 55, v: 0.025 }]];
    for (let i = 0; i < 12; i++) cues.push(["tick", T1 + (i * (T2 - T1)) / 12, { p: i % 5 }]);
    return {
      d: 7.6, cues,
      build(r) {
        el(r, "hf-bg hf-hall");
        return { k: el(r, "hf-kick", "Fewest nights wins · then gold"), t: el(r, "hf-title sm", "The count"),
          rows: byN.map((row) => ({ row, from: byN.indexOf(row), to: row.place - 1, e: el(r, "hf-row" + (row.n === F.you ? " me" : "") + (row.done ? " done" : ""),
            '<span class="pl">' + row.place + "</span>" + F.face(row.n) + '<span class="nm">' + F.nm(row.n) + '<small class="dt">' + ending(row) + (row.done ? " · " + plural(row.hearts, "heart", "hearts") + " left" : "") + '</small></span><span class="num"><b>0</b><small>' + (row.done ? "nights" : "gold") + "</small></span>") })) };
      },
      draw(t, x) {
        at(x.k, W / 2, 98); op(x.k, eo(seg(t, 0, 0.4)));
        at(x.t, W / 2, 142); op(x.t, eo(seg(t, 0.15, 0.55)));
        const c = eo(seg(t, T1, T2)), s = eio(seg(t, S1, S2)), lit = seg(t, L, L + 0.3);
        x.rows.forEach((o, i) => {
          const row = o.row, e = o.e, target = row.done ? row.nights : row.total;
          at(e, W / 2 + lerp(-40, 0, eo(seg(t, 0.25 + i * 0.05, 0.7 + i * 0.05))), y0 + lerp(o.from, o.to, s) * gap);
          op(e, eo(seg(t, 0.25 + i * 0.05, 0.6 + i * 0.05)));
          e.querySelector(".num b").textContent = gold(Math.round(lerp(0, target, c)));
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
    const out = F.outs.slice().sort((a, b) => (b.n === F.you) - (a.n === F.you)), meOut = out.some((r) => r.n === F.you);
    return {
      d: 6.2, cues: [["low", 0.1], ...out.map((r, i) => ["stamp", 0.9 + i * 0.45]), ["engine", 2.4, { d: 1.8 }], ["drone", 0, { d: 6.2, f: 41, v: 0.035 }]],
      build(r) {
        el(r, "hf-bg hf-red");
        return { k: el(r, "hf-kick red", "Out of the game"),
          fs: out.map((row) => el(r, "hf-face big gone", F.face(row.n) + '<img class="hf-st" src="' + ART.out + '" alt=""><b>' + F.nm(row.n) + "</b><em>Place " + row.place + "</em><small>" + ending(row) + "</small>")),
          h: el(r, "hf-title sm", out.length === 1 ? (meOut ? "You go home" : "One thief goes home") : (WORDS[out.length] || out.length) + " thieves go home"),
          car: el(r, "hf-car", '<img src="' + ART.car + '" alt="">'), s: el(r, "hf-sub", "A car is waiting at the gate") };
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
        el(r, "hf-bg hf-gold");
        return { k: el(r, "hf-kick", "They win real coins"), t: el(r, "hf-title sm", "The top three"),
          ps: top.map((row) => ({ row, block: el(r, "hf-block p" + row.place, "<span>" + row.place + "</span>"),
            fig: el(r, "hf-fig" + (row.n === F.you ? " me" : ""), F.sprite(row.n)),
            tag: el(r, "hf-tag" + (row.n === F.you ? " me" : ""), "<b>" + F.nm(row.n) + "</b><small>" + score(row) + "</small>"),
            plus: el(r, "hf-plus big", "+" + row.keep + " " + COINI) })),
          rays: el(r, "hf-rays") };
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
  // 8. the player's own run: place, how it ended, the road dragon by dragon, the powers they carried
  function sYou(F) {
    const my = F.mine, n = F.rank.length, run = F.run(F.you), s = my.done ? 3 : Math.min(my.dragons, 3);
    const line = my.keep ? "You win +" + my.keep + " " + (my.keep === 1 ? "coin" : "coins") : my.out ? "You are out of the game" : "Safe. Through to the final";
    return {
      d: 4.6, cues: [[my.keep ? "win" : my.out ? "low" : "chime", 0.5], ["drone", 0, { d: 4.6, f: 55, v: 0.022 }]],
      build(r) {
        el(r, "hf-bg " + (my.keep ? "hf-gold" : my.out ? "hf-red" : "hf-hall"));
        return { k: el(r, "hf-kick", "Your heist"), f: el(r, "hf-face big me" + (my.out ? " gone" : ""), F.face(F.you)), p: el(r, "hf-place", "<small>Place</small><b>" + my.place + "</b><small>of " + n + "</small>"),
          l: el(r, "hf-line" + (my.out ? " bad" : my.keep ? " gold" : ""), line), c: el(r, "hf-sub", ending(my) + " · " + score(my)),
          road: el(r, "hf-myroad", DR.map((dg, i) => '<span class="' + (i < s ? "ok" : i === s && !my.done ? "end" : "far") + '">' + med(dg) + "<b>" + (run.nights[i] ? plural(run.nights[i], "night", "nights") : "–") + "</b></span>").join("")),
          pw: el(r, "hf-pows", run.powers.map((p) => '<img src="' + A + p.art + '.webp" alt="' + p.name + '" title="' + p.name + '">').join("")) };
      },
      draw(t, x) {
        at(x.k, W / 2, 120); op(x.k, eo(seg(t, 0, 0.4)));
        at(x.f, W / 2, 232, lerp(0.6, 1, back(seg(t, 0.1, 0.5)))); op(x.f, seg(t, 0.1, 0.3));
        at(x.p, W / 2, 376, lerp(1.6, 1, eo(seg(t, 0.4, 0.7)))); op(x.p, seg(t, 0.4, 0.6));
        at(x.l, W / 2, 470); op(x.l, eo(seg(t, 0.9, 1.3)));
        at(x.c, W / 2, 510); op(x.c, eo(seg(t, 1.1, 1.5)));
        at(x.road, W / 2, 596); op(x.road, eo(seg(t, 1.4, 1.9)));
        at(x.pw, W / 2, 680); op(x.pw, eo(seg(t, 1.8, 2.3)));
      },
    };
  }
  function sFinal(F) {
    const left = F.rank.length - F.outs.length, meOut = !!(F.mine && F.mine.out);
    return {
      d: 3.4, end: true, cues: [["slam", 0.25], ["drone", 0, { d: 3.6, f: 55, v: 0.03 }]],
      build(r) {
        el(r, "hf-bg hf-hall");
        return { k: el(r, "hf-kick", "Still in the game"), n: el(r, "hf-num", String(left)), l: el(r, "hf-sub", left === 1 ? "player remains" : "players remain"),
          m: el(r, "hf-line" + (meOut ? " bad" : ""), !F.mine ? "" : meOut ? "You are out of the game." : "You are in the final " + (WORDS[left] || left).toLowerCase() + "."), nx: el(r, "hf-kick dim", "Game 7 is next"),
          c: el(r, "hf-cta", '<button type="button" class="hf-btn" data-hf="close">Back to the estate</button><button type="button" class="hf-link" data-hf="hoard">The table, in full</button>') };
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
  // o: { view (from /api/hoard, counted: end, runs, faces), looks: { number: avatar } }
  function film(o) {
    const v = o.view, E = v.end, you = v.n, memo = {}, runs = v.runs || {};
    const looks = Object.assign({}, v.faces || {}, o.looks || {});
    const rank = E.rank.slice().sort((a, b) => a.place - b.place);
    const look = (n) => looks[n] || AV.PRESETS[(n * 7 + 3) % AV.PRESETS.length];
    const F = {
      E, rank, you, bySeat: rank.slice().sort((a, b) => a.n - b.n),
      outs: rank.filter((r) => r.out), mine: rank.find((r) => r.n === you) || null,
      run: (n) => runs[n] || { nights: [0, 0, 0], powers: [], grabs: 0, gems: 0, near: 0, wakes: 0 },
      face: (n) => memo["f" + n] || (memo["f" + n] = AV.draw(look(n), { label: "Player " + n, ring: n === you ? "#f3d48a" : "#c9a85a" })),
      sprite: (n) => memo["s" + n] || (memo["s" + n] = AV.sprite(look(n), n)),
      nm: (n) => (n === you ? "You" : "P" + n),
    };
    const scenes = [sOpen(F), sRoad(F)];
    if (rank.some((r) => !r.done && r.why === "burned")) scenes.push(sWake(F));
    if (v.runs && rank.length > 2) { const h = sHonours(F); if (F.honours) scenes.push(h); }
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
      mount(b) { stage = b.querySelector(".hf-stage"); cur = null; },
      seek(t) {
        t = clamp(t, 0, dur);
        const s = scenes.find((x) => t >= x.t0 && t < x.t0 + x.d) || scenes[scenes.length - 1];
        if (s !== cur) { if (cur && cur.el) cur.el.remove(); cur = s; s.el = el(stage, "hf-scene"); s.refs = s.build(s.el); }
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
    box.id = "hf"; box.className = "hf"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Dragon Hoard: the count");
    box.innerHTML = '<div class="hf-vig"></div><div class="hf-stage"></div><div class="hf-bar"><button type="button" class="hf-snd" aria-label="Sound on or off">' + SPK + '</button><button type="button" class="hf-skip">Skip</button></div>';
    document.body.appendChild(box);
    f1.mount(box);
    const stage = box.querySelector(".hf-stage");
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
      box.querySelector(".hf-skip").hidden = false;
      cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }
    function loop() {
      if (closed) return;
      if (!box.isConnected) return close(true);
      t = Math.min(f1.dur, clock() - base);
      f1.seek(t);
      if (t >= f1.dur) { running = false; box.querySelector(".hf-skip").hidden = true; return; }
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
      if (b.classList.contains("hf-skip")) return skip();
      if (b.classList.contains("hf-snd")) {
        muted = !muted; try { localStorage.setItem("dp-sound", muted ? "off" : "on"); } catch (err) {} box.classList.toggle("muted", muted);
        if (!running) return;
        const now = t; if (master) { try { master.gain.value = 0; } catch (err) {} master = null; }
        if (!muted) startAt(now); else base = performance.now() / 1000 - now;
        return;
      }
      const act = b.getAttribute("data-hf");
      if (act === "watch") { box.querySelector(".hf-gate").remove(); return startAt(0); }
      if (act) { close(); if (o.onAction) o.onAction(act); }
    });
    box.addEventListener("keydown", (e) => { if (e.key === "Escape") { if (running) skip(); else close(); } });
    if (o.now) startAt(0);
    else {
      box.querySelector(".hf-skip").hidden = true;
      const gate = el(box, "hf-gate", '<div class="hf-gart"></div><i class="hf-kick">Game 6 · Dragon Hoard</i><h1>The dragons wake</h1><p>Who robbed them. Who goes home.</p><button type="button" class="hf-btn" data-hf="watch">Watch</button><small>Sound on</small><button type="button" class="hf-link" data-hf="later">Later</button>');
      f1.seek(0); setTimeout(() => { const w = gate.querySelector("[data-hf=watch]"); if (w) w.focus(); }, 60);
    }
    return { close, film: f1, get t() { return t; } };
  }
  root.DP_HOARD_REVEAL = { film, play };
})(window);
