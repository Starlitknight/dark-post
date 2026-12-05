// Dark Post · Game 3, The Heist: the count, as a film.
// Two acts. "The Count" plays when the Game Master runs the count: the four bags are weighed, two crews get away, the
// other two are put in a lineup, their pockets are emptied, and the greediest thief is arrested. "The Bribes" plays when
// the Game Master closes the bribes: the sealed envelopes are opened, the smallest bribe is eliminated, pockets turn into
// coins, and what every thief really did comes out. Whoever sees neither before the end gets both, one after the other.
// Every picture is a function of one clock, so the film can be skipped, replayed, and filmed frame by frame
// (DP_HEIST_REVEAL.film(o).seek(t)). The sound is synthesised and scheduled on the same clock.
// It shows only what the game has already told this player (/api/heist); nothing is decided or fetched here.
(function (root) {
  "use strict";
  const AV = root.DP_AVATAR;
  const W = 420, H = 760;
  const ART = { gem: "/art/heist/gem.webp", pocket: "/art/heist/pocket.webp", sack: "/art/heist/sack.webp", coin: "/art/props/coin.webp", out: "/art/night1/stamp-out.webp", car: "/art/night1/out-car.webp" };
  const TEAMS = [
    { name: "Team A", short: "A", color: "#E0B040", hat: "#6b5214", cuff: "#8a6c22" },
    { name: "Team B", short: "B", color: "#35C2B0", hat: "#155b53", cuff: "#1f7a70" },
    { name: "Team C", short: "C", color: "#A98BEA", hat: "#3e2d6b", cuff: "#55408f" },
    { name: "Team D", short: "D", color: "#FF7A5C", hat: "#6b2a1c", cuff: "#8f3a28" },
  ];
  const PRESET_OF = [14, 1, 19, 4, 22, 9, 13, 6, 20, 11, 16, 2];

  // ---------- easing and placing ----------
  const clamp = (x, a, b) => Math.max(a == null ? 0 : a, Math.min(b == null ? 1 : b, x));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const lerp = (a, b, x) => a + (b - a) * x;
  const eo = (x) => 1 - Math.pow(1 - x, 3);
  const ei = (x) => x * x * x;
  const eio = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const back = (x) => { const c = 1.9; return x <= 0 ? 0 : x >= 1 ? 1 : 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const pulse = (t, a, d) => (t < a || t > a + d ? 0 : Math.sin(Math.PI * (t - a) / d));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  function el(parent, cls, html, css) { const e = document.createElement("div"); e.className = cls; if (html != null) e.innerHTML = html; if (css) e.style.cssText = css; parent.appendChild(e); return e; }
  // centre an element on (x, y) of the stage; ay -100 stands it on y (a figure's feet)
  function at(e, x, y, s, r, ay, extra) { e.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) translate(-50%," + (ay == null ? -50 : ay) + "%)" + (s != null && s !== 1 ? " scale(" + s.toFixed(3) + ")" : "") + (r ? " rotate(" + r.toFixed(2) + "deg)" : "") + (extra || ""); }
  function op(e, o) { e.style.opacity = o <= 0.001 ? "0" : o >= 0.999 ? "1" : o.toFixed(3); }
  // a background that runs well past the stage on every side, so it fills any screen
  function bg(parent, cls) { return el(parent, "hr-bg " + cls); }
  const GEM = '<img class="hr-gemi" src="' + ART.gem + '" alt="">';
  const COINI = '<img class="hr-coini" src="' + ART.coin + '" alt="">';

  // ---------- the robbers and the police (the same art as the game) ----------
  const ell = (x, y, rx, ry) => "M" + (x - rx) + " " + y + "a" + rx + " " + ry + " 0 1 0 " + 2 * rx + " 0a" + rx + " " + ry + " 0 1 0 " + -2 * rx + " 0Z";
  const disguise = (t) =>
    '<path d="M99 50q10 -1 15 -8q2 8 -6 12q9 2 11 11q-9 -1 -18 -8z" fill="#17151c" stroke="#050507" stroke-width="1.3"/>' +
    '<path d="M18 47Q60 37 102 45L103 66Q60 59 17 69Z' + ell(44, 57.6, 9, 8) + ell(77.5, 56.2, 9, 8) + '" fill="#17151c" fill-rule="evenodd" stroke="#050507" stroke-width="1.5"/>' +
    '<path d="M25 49Q60 41 96 47" stroke="#4a4654" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
    '<path d="M16 41Q13 2 60 -1Q107 2 104 41Z" fill="' + t.hat + '" stroke="#0c0b10" stroke-width="1.6"/>' +
    [-30, -18, -6, 6, 18, 30].map((d) => '<path d="M' + (60 + d * 1.25) + " 36Q" + (60 + d * 1.1) + " 16 " + (60 + d * 0.55) + ' 2" stroke="#000" stroke-opacity=".22" stroke-width="2.2" fill="none"/>').join("") +
    '<path d="M28 12Q44 2 60 2" stroke="#fff" stroke-opacity=".18" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
    '<rect x="12" y="30" width="96" height="16" rx="8" fill="' + t.cuff + '" stroke="#0c0b10" stroke-width="1.5"/>' +
    Array.from({ length: 15 }, (_, i) => '<path d="M' + (19 + i * 5.9) + ' 33v10" stroke="#000" stroke-opacity=".25" stroke-width="2"/>').join("") +
    '<circle cx="60" cy="-3" r="9.5" fill="' + t.color + '" stroke="#0c0b10" stroke-width="1.5"/><circle cx="57" cy="-6" r="3" fill="#fff" opacity=".35"/>';
  const COP_CAP =
    '<g transform="translate(0 -9)"><path d="M8 33Q10 6 60 2Q110 6 112 33Q104 41 60 41Q16 41 8 33Z" fill="#1d2b4f" stroke="#070a12" stroke-width="1.6"/>' +
    '<path d="M22 18Q60 4 98 18" stroke="#fff" stroke-opacity=".16" stroke-width="3" fill="none" stroke-linecap="round"/>' +
    '<path d="M16 34Q60 44 104 34L104 46Q60 55 16 46Z" fill="#0b0f1a" stroke="#070a12" stroke-width="1.2"/><path d="M18 40Q60 49 102 40" stroke="#e8e4da" stroke-opacity=".55" stroke-width="1.6" fill="none" stroke-dasharray="4 3"/>' +
    '<path d="M60 14l8 4v8q0 7 -8 11q-8 -4 -8 -11v-8Z" fill="#e2b84a" stroke="#6b4c12" stroke-width="1.2"/><circle cx="60" cy="24" r="3.2" fill="#fff3c4"/>' +
    '<path d="M24 46Q60 60 96 46Q92 58 60 62Q28 58 24 46Z" fill="#05070c" stroke="#000"/><path d="M36 52Q60 58 84 52" stroke="#fff" stroke-opacity=".25" stroke-width="1.6" fill="none"/></g>';
  let COPS = null;
  const cop = (k) => { if (!COPS) COPS = [[2, 1], [4, 3], [1, 0], [3, 2]].map(([sk, hr]) => AV.sprite({ s: sk, h: hr, c: 0, e: 1, m: 1, x: 0, o: 3, t: 0 }, null).replace(/<\/g><\/g><\/svg>$/, COP_CAP + "</g></g></svg>")); return COPS[k % COPS.length]; };

  // ---------- props ----------
  const LAMP = '<svg viewBox="0 0 420 760" aria-hidden="true"><defs><linearGradient id="hr-cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2cc" stop-opacity=".34"/><stop offset=".55" stop-color="#ffe7a8" stop-opacity=".1"/><stop offset="1" stop-color="#ffe7a8" stop-opacity="0"/></linearGradient><radialGradient id="hr-bulb"><stop offset="0" stop-color="#fff8e0"/><stop offset=".4" stop-color="#ffe6a0" stop-opacity=".55"/><stop offset="1" stop-color="#ffd270" stop-opacity="0"/></radialGradient></defs>' +
    '<path d="M168 150H252L420 760H0Z" fill="url(#hr-cone)"/><line x1="210" y1="0" x2="210" y2="102" stroke="#3a3a40" stroke-width="3"/><circle cx="210" cy="150" r="70" fill="url(#hr-bulb)"/>' +
    '<path d="M186 102H234L262 148H158Z" fill="#26262c" stroke="#0a0a0c" stroke-width="2"/><path d="M190 106H230" stroke="#fff" stroke-opacity=".18" stroke-width="3"/><ellipse cx="210" cy="149" rx="40" ry="6" fill="#fff6d6"/></svg>';
  const VAULT = '<svg viewBox="0 0 220 170" aria-hidden="true"><defs><radialGradient id="hr-vs" cx=".4" cy=".35"><stop offset="0" stop-color="#3f6e68"/><stop offset="1" stop-color="#17302e"/></radialGradient><linearGradient id="hr-vb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0d38a"/><stop offset=".5" stop-color="#b8913f"/><stop offset="1" stop-color="#6f511b"/></linearGradient></defs>' +
    '<ellipse cx="114" cy="160" rx="70" ry="8" fill="#000" opacity=".5"/><circle cx="110" cy="84" r="70" fill="url(#hr-vb)"/><circle cx="110" cy="84" r="62" fill="url(#hr-vs)"/><circle cx="110" cy="84" r="54" fill="none" stroke="#c9a24a" stroke-opacity=".5" stroke-width="1.5"/>' +
    [0, 90, 180, 270].map((a) => '<circle cx="' + (110 + Math.cos(a * Math.PI / 180) * 66).toFixed(1) + '" cy="' + (84 + Math.sin(a * Math.PI / 180) * 66).toFixed(1) + '" r="3.4" fill="#5b4416"/>').join("") +
    '<g class="hr-wheel"><circle cx="110" cy="84" r="33" fill="none" stroke="url(#hr-vb)" stroke-width="7"/>' + [-90, 30, 150].map((a) => '<path d="M110 84L' + (110 + Math.cos(a * Math.PI / 180) * 33).toFixed(1) + " " + (84 + Math.sin(a * Math.PI / 180) * 33).toFixed(1) + '" stroke="#d9b765" stroke-width="7" stroke-linecap="round"/>').join("") + '<circle cx="110" cy="84" r="9" fill="url(#hr-vb)" stroke="#5b4416" stroke-width="1.5"/></g>' +
    '<g class="hr-lasers"><line x1="-10" y1="46" x2="230" y2="64" stroke="#ff3b4a" stroke-opacity=".25" stroke-width="9"/><line x1="-10" y1="46" x2="230" y2="64" stroke="#ffd9dc" stroke-width="1.6"/><line x1="-10" y1="128" x2="230" y2="112" stroke="#ff3b4a" stroke-opacity=".25" stroke-width="9"/><line x1="-10" y1="128" x2="230" y2="112" stroke="#ffd9dc" stroke-width="1.6"/></g></svg>';
  const CROWN = '<svg viewBox="0 0 64 40" aria-hidden="true"><path d="M4 34L8 8L22 22L32 4L42 22L56 8L60 34Z" fill="#f2cd5c" stroke="#7a5a12" stroke-width="2.4" stroke-linejoin="round"/><rect x="4" y="32" width="56" height="7" rx="2" fill="#d9a92e" stroke="#7a5a12" stroke-width="2"/><circle cx="32" cy="22" r="3.4" fill="#ff5d4f"/><circle cx="18" cy="27" r="2.4" fill="#62a6ff"/><circle cx="46" cy="27" r="2.4" fill="#5fd38a"/></svg>';
  const CUFFS = '<svg viewBox="0 0 80 40" aria-hidden="true"><g fill="none" stroke-linecap="round"><circle cx="18" cy="20" r="12" stroke="#0b0c10" stroke-width="9"/><circle cx="62" cy="20" r="12" stroke="#0b0c10" stroke-width="9"/><circle cx="18" cy="20" r="12" stroke="#c9ced8" stroke-width="5.5"/><circle cx="62" cy="20" r="12" stroke="#c9ced8" stroke-width="5.5"/><path d="M14 11a10 10 0 0 1 10 1" stroke="#fff" stroke-width="2"/><path d="M58 11a10 10 0 0 1 10 1" stroke="#fff" stroke-width="2"/><path d="M30 20h20" stroke="#0b0c10" stroke-width="6"/><path d="M30 20h20" stroke="#9aa2b0" stroke-width="3" stroke-dasharray="4 2"/></g></svg>';
  const STREETLAMP = '<svg viewBox="0 0 60 300" aria-hidden="true"><defs><radialGradient id="hr-sl"><stop offset="0" stop-color="#ffe9b0" stop-opacity=".9"/><stop offset="1" stop-color="#ffe9b0" stop-opacity="0"/></radialGradient></defs><circle cx="30" cy="28" r="30" fill="url(#hr-sl)"/><rect x="27" y="40" width="6" height="260" fill="#14161b"/><path d="M18 18H42L38 40H22Z" fill="#1c1f26" stroke="#000"/><rect x="22" y="22" width="16" height="14" fill="#ffe9b0"/><path d="M14 18H46L30 6Z" fill="#14161b"/></svg>';
  const DESKLAMP = '<svg viewBox="0 0 420 760" aria-hidden="true"><defs><linearGradient id="hr-dl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0c4" stop-opacity=".38"/><stop offset="1" stop-color="#fff0c4" stop-opacity="0"/></linearGradient></defs><path d="M176 92H244L400 700H20Z" fill="url(#hr-dl)"/><line x1="210" y1="0" x2="210" y2="56" stroke="#2c2f36" stroke-width="3"/><path d="M168 92Q172 54 210 52Q248 54 252 92Z" fill="#1f4d3c" stroke="#0a1611" stroke-width="2"/><path d="M180 66Q210 56 240 66" stroke="#fff" stroke-opacity=".25" stroke-width="3" fill="none"/><ellipse cx="210" cy="92" rx="42" ry="6" fill="#fff4d0"/></svg>';
  const ENVELOPE = '<svg viewBox="0 0 120 80" aria-hidden="true"><rect x="2" y="4" width="116" height="74" rx="4" fill="#e9dcbc" stroke="#6b5a36" stroke-width="2"/><path d="M2 76L60 40L118 76" fill="none" stroke="#b7a57c" stroke-width="2"/><path d="M4 6L60 44L116 6" fill="#ddcfa9" stroke="#b7a57c" stroke-width="1.5"/></svg>';
  const FLAP = '<svg viewBox="0 0 120 50" aria-hidden="true"><path d="M2 2H118L60 46Z" fill="#d6c79e" stroke="#6b5a36" stroke-width="2" stroke-linejoin="round"/><circle cx="60" cy="30" r="11" fill="#8e1b1b" stroke="#4d0b0b" stroke-width="2"/><path d="M55 30h10M60 25v10" stroke="#c94a4a" stroke-width="2"/></svg>';
  const BARS = '<svg viewBox="0 0 120 140" aria-hidden="true"><defs><linearGradient id="hr-bar" x1="0" x2="1"><stop offset="0" stop-color="#2b2f36"/><stop offset=".45" stop-color="#9aa1ad"/><stop offset="1" stop-color="#2b2f36"/></linearGradient></defs><rect x="0" y="0" width="120" height="10" fill="#3a3f48"/><rect x="0" y="128" width="120" height="10" fill="#3a3f48"/>' + [8, 32, 56, 80, 104].map((x) => '<rect x="' + x + '" y="0" width="9" height="140" rx="4" fill="url(#hr-bar)"/>').join("") + "</svg>";
  const SPARKS = 14;

  // ---------- sound ----------
  // Every sound is a function of (context, output, when, args): the same calls play live and render offline.
  const NOISE = new WeakMap();
  function noiseBuf(c) { let b = NOISE.get(c); if (!b) { b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = b.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; } NOISE.set(c, b); } return b; }
  function env(g, when, a, peak, d) { g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + a); g.gain.exponentialRampToValueAtTime(0.0001, when + a + d); }
  function osc(c, out, when, type, f, d, peak, f2, a) {
    const o = c.createOscillator(), g = c.createGain(); a = a || 0.005;
    o.type = type; o.frequency.setValueAtTime(f, when); if (f2) o.frequency.exponentialRampToValueAtTime(f2, when + a + d);
    env(g, when, a, peak, d); o.connect(g); g.connect(out); o.start(when); o.stop(when + a + d + 0.05);
  }
  function hiss(c, out, when, d, peak, type, f, f2, q, a) {
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); a = a || 0.004;
    s.buffer = noiseBuf(c); fl.type = type || "bandpass"; fl.frequency.setValueAtTime(f || 1000, when); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, when + a + d); fl.Q.value = q || 0.8;
    env(g, when, a, peak, d); s.connect(fl); fl.connect(g); g.connect(out); s.start(when, (when * 0.37) % 1.5); s.stop(when + a + d + 0.05);
  }
  const SND = {
    drone(c, out, w, a) { // a dark bed under a whole scene or two: two detuned saws and a sub, slowly opening
      const d = a.d, f = a.f || 55, lp = c.createBiquadFilter(), g = c.createGain();
      lp.type = "lowpass"; lp.frequency.setValueAtTime(220, w); lp.frequency.linearRampToValueAtTime(a.open || 520, w + d * 0.8); lp.Q.value = 3;
      g.gain.setValueAtTime(0.0001, w); g.gain.linearRampToValueAtTime(a.v || 0.05, w + Math.min(2, d / 3)); g.gain.setValueAtTime(a.v || 0.05, w + d - Math.min(2, d / 3)); g.gain.linearRampToValueAtTime(0.0001, w + d);
      [[f, "sawtooth"], [f * 1.006, "sawtooth"], [f / 2, "sine"], [f * 1.5, "triangle"]].forEach(([fr, ty], i) => { const o = c.createOscillator(), og = c.createGain(); o.type = ty; o.frequency.value = fr; og.gain.value = [0.5, 0.5, 0.9, 0.18][i]; o.connect(og); og.connect(lp); o.start(w); o.stop(w + d + 0.1); });
      lp.connect(g); g.connect(out);
    },
    pulse(c, out, w, a) { // a heartbeat-like kick that speeds up from b0 to b1 beats a minute
      let t = 0; while (t < a.d) { const bpm = lerp(a.b0, a.b1, t / a.d); osc(c, out, w + t, "sine", 95, 0.2, 0.32, 38); hiss(c, out, w + t, 0.03, 0.05, "lowpass", 900); t += 60 / bpm; }
    },
    tick(c, out, w, a) { osc(c, out, w, "square", 520 + (a.p || 0) * 700, 0.035, 0.035); },
    clack(c, out, w) { hiss(c, out, w, 0.035, 0.22, "highpass", 2400, null, 0.7); osc(c, out, w, "square", 180, 0.03, 0.04); },
    thunk(c, out, w) { osc(c, out, w, "sine", 150, 0.32, 0.4, 45); hiss(c, out, w, 0.08, 0.12, "lowpass", 600); },
    slam(c, out, w) { osc(c, out, w, "sine", 85, 0.9, 0.55, 32); osc(c, out, w, "triangle", 170, 0.4, 0.16, 60); hiss(c, out, w, 0.5, 0.35, "lowpass", 2400, 200, 0.5); },
    whoosh(c, out, w, a) { hiss(c, out, w, (a && a.d) || 0.6, 0.22, "bandpass", 300, 3200, 1.4, 0.25); },
    chime(c, out, w) { osc(c, out, w, "sine", 880, 0.6, 0.09); osc(c, out, w + 0.08, "sine", 1320, 0.8, 0.07); },
    win(c, out, w) { [523, 659, 784, 1047, 1319].forEach((f, i) => { osc(c, out, w + i * 0.1, "triangle", f, 0.5, 0.08); osc(c, out, w + i * 0.1, "sine", f * 2, 0.4, 0.03); }); },
    alarm(c, out, w) { for (let i = 0; i < 4; i++) osc(c, out, w + i * 0.18, "square", i % 2 ? 620 : 830, 0.15, 0.05); },
    coin(c, out, w, a) { const k = (a && a.p) || 0; osc(c, out, w, "sine", 1568 + k * 120, 0.12, 0.09); osc(c, out, w + 0.06, "sine", 2093 + k * 160, 0.3, 0.08); },
    siren(c, out, w, a) {
      const o = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain(), d = a.d;
      o.type = "sawtooth"; o2.type = "square";
      for (let t = 0; t < d; t += 0.34) { const hi = Math.round(t / 0.34) % 2; o.frequency.linearRampToValueAtTime(hi ? 940 : 690, w + t + 0.05); o2.frequency.linearRampToValueAtTime(hi ? 470 : 345, w + t + 0.05); }
      lp.type = "lowpass"; lp.frequency.value = 2200;
      g.gain.setValueAtTime(0.0001, w); g.gain.linearRampToValueAtTime(0.06, w + 0.15); g.gain.setValueAtTime(0.06, w + d - 0.5); g.gain.linearRampToValueAtTime(0.0001, w + d);
      o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out); o.start(w); o2.start(w); o.stop(w + d + 0.05); o2.stop(w + d + 0.05);
    },
    engine(c, out, w, a) {
      const d = a.d, o = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
      o.type = "sawtooth"; o.frequency.setValueAtTime(a.f0 || 40, w); o.frequency.exponentialRampToValueAtTime(a.f1 || 110, w + d);
      lp.type = "lowpass"; lp.frequency.setValueAtTime(380, w); lp.frequency.linearRampToValueAtTime(900, w + d);
      g.gain.setValueAtTime(0.0001, w); g.gain.linearRampToValueAtTime(a.v || 0.09, w + 0.2); g.gain.linearRampToValueAtTime(0.0001, w + d);
      o.connect(lp); lp.connect(g); g.connect(out); o.start(w); o.stop(w + d + 0.05);
      hiss(c, out, w, d, 0.06, "lowpass", 400, 900, 0.7, 0.2);
    },
    heart(c, out, w) { osc(c, out, w, "sine", 62, 0.16, 0.6, 40); osc(c, out, w + 0.22, "sine", 58, 0.2, 0.42, 36); },
    stamp(c, out, w) { hiss(c, out, w, 0.14, 0.5, "lowpass", 1800, 300); osc(c, out, w, "sine", 110, 0.25, 0.5, 45); },
    cuffs(c, out, w) { [0, 0.09, 0.2].forEach((dt, i) => { osc(c, out, w + dt, "square", 2300 + i * 380, 0.05, 0.05); osc(c, out, w + dt, "sine", 3400 + i * 300, 0.25, 0.04); hiss(c, out, w + dt, 0.04, 0.12, "highpass", 4000); }); },
    clang(c, out, w) { [190, 287, 431, 612, 861].forEach((f, i) => osc(c, out, w, i % 2 ? "triangle" : "sine", f, 1.8 - i * 0.2, 0.09)); hiss(c, out, w, 0.2, 0.3, "highpass", 1500); osc(c, out, w, "sine", 70, 0.6, 0.5, 35); },
    rip(c, out, w) { hiss(c, out, w, 0.32, 0.3, "bandpass", 1400, 4200, 2, 0.02); hiss(c, out, w + 0.1, 0.18, 0.18, "bandpass", 2400, 5200, 3); },
    click(c, out, w) { osc(c, out, w, "square", 1400, 0.012, 0.08); hiss(c, out, w, 0.02, 0.2, "highpass", 3000); },
    hum(c, out, w, a) { const o = c.createOscillator(), g = c.createGain(); o.type = "sine"; o.frequency.value = 120; g.gain.setValueAtTime(0.0001, w); g.gain.linearRampToValueAtTime(0.018, w + 0.3); g.gain.setValueAtTime(0.018, w + a.d - 0.5); g.gain.linearRampToValueAtTime(0.0001, w + a.d); o.connect(g); g.connect(out); o.start(w); o.stop(w + a.d + 0.05); },
    pop(c, out, w, a) { const k = (a && a.p) || 0; osc(c, out, w, "triangle", 300 + k * 500, 0.14, 0.12, 200 + k * 400); },
    step(c, out, w) { osc(c, out, w, "triangle", 130, 0.06, 0.08); },
    free(c, out, w) { osc(c, out, w, "sine", 660, 0.25, 0.08); osc(c, out, w + 0.09, "sine", 990, 0.4, 0.07); },
    rise(c, out, w, a) { const o = c.createOscillator(), g = c.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(110, w); o.frequency.exponentialRampToValueAtTime(440, w + a.d); const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(300, w); lp.frequency.exponentialRampToValueAtTime(2400, w + a.d); g.gain.setValueAtTime(0.0001, w); g.gain.exponentialRampToValueAtTime(0.05, w + a.d); g.gain.exponentialRampToValueAtTime(0.0001, w + a.d + 0.05); o.connect(lp); lp.connect(g); g.connect(out); o.start(w); o.stop(w + a.d + 0.1); },
  };
  function chain(c) { const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 8; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.2; const g = c.createGain(); g.gain.value = 0.9; comp.connect(g); g.connect(c.destination); return comp; }

  // ---------- the scenes ----------
  // A scene is { d (seconds), build(root) -> refs, draw(t, refs, F), cues: [[name, t, args]] }.
  function captions(root, list, y) {
    const els = list.map((c) => el(root, "hr-cap " + (c[2] || ""), c[1]));
    return (t) => els.forEach((e, i) => { const a = list[i][0], next = list[i + 1] ? list[i + 1][0] : 1e9, p = eo(seg(t, a, a + 0.35)) * (1 - seg(t, next - 0.3, next)); at(e, W / 2, (y || 724) + (1 - p) * 10); op(e, p); });
  }
  function you(root) { return el(root, "hr-you", "You"); }
  function figure(root, svg, w, flip) { const f = el(root, "hr-fig", '<i class="hr-shadow"></i><div class="hr-fb">' + svg + "</div>"); f.style.width = w + "px"; if (flip) f.classList.add("flip"); return f; }
  // a figure stood on (x, y); walking makes it bob
  function stand(f, x, y, walking, t, s) { at(f, x, y, s || 1, 0, -100); const b = f.lastChild; b.style.transform = walking ? "translateY(" + (-Math.abs(Math.sin(t * 9)) * 5).toFixed(1) + "px) rotate(" + (Math.sin(t * 9) * 3).toFixed(1) + "deg)" : "scaleY(" + (1 + Math.sin(t * 2.2) * 0.012).toFixed(3) + ")"; }

  function sOpen(F) {
    const lines = [F.rounds + " rounds", F.thieves + " thieves", "4 bags"];
    return {
      d: 5.0,
      build(r) { return { lamp: el(r, "hr-lamp", LAMP), ls: lines.map((s) => el(r, "hr-typed", esc(s))) }; },
      draw(t, x) {
        const sw = Math.sin(t * 1.25) * 3.5;
        x.lamp.style.transform = "rotate(" + sw.toFixed(2) + "deg)"; op(x.lamp, eo(seg(t, 0, 1.1)) * (0.94 + 0.06 * Math.sin(t * 31)));
        x.ls.forEach((e, i) => { const a = 0.8 + i * 0.85, p = eo(seg(t, a, a + 0.3)); at(e, W / 2, 340 + i * 58 + (1 - p) * 14); op(e, p); });
      },
      cues: [["drone", 0, { d: 24, f: 55, open: 700 }], ...[0, 1, 2].flatMap((i) => [["clack", 0.8 + i * 0.85], ["clack", 0.87 + i * 0.85], ["clack", 0.95 + i * 0.85]])],
    };
  }
  function sTitle(F, act) {
    const big = act === 1 ? "The Count" : "The Bribes";
    return {
      d: 3.8,
      build(r) { return { v: el(r, "hr-vault", VAULT), k: el(r, "hr-kick red", "Game 3 · The Heist"), b: el(r, "hr-title", big), s: el(r, "hr-sub", act === 1 ? "The bags are weighed" : "The smallest bribe is eliminated") }; },
      draw(t, x, F) {
        at(x.v, W / 2, 300, lerp(0.8, 1, eo(seg(t, 0, 0.7)))); op(x.v, eo(seg(t, 0, 0.5)));
        x.v.querySelector(".hr-wheel").setAttribute("transform", "rotate(" + (t * 70).toFixed(1) + " 110 84)");
        x.v.querySelector(".hr-lasers").style.opacity = (0.55 + 0.45 * Math.abs(Math.sin(t * 6))).toFixed(2);
        at(x.k, W / 2, 168); op(x.k, eo(seg(t, 0.1, 0.5)));
        const p = seg(t, 0.35, 0.55); at(x.b, W / 2, 494, lerp(1.7, 1, eo(p))); op(x.b, p);
        at(x.s, W / 2, 556); op(x.s, eo(seg(t, 1.1, 1.5)));
        if (t > 0.55 && t < 0.95) F.shake = Math.sin(t * 90) * 6 * (1 - seg(t, 0.55, 0.95));
      },
      cues: [["whoosh", 0.05, { d: 0.5 }], ["slam", 0.55]],
    };
  }

  // The weigh-in: four bags at the foot of four glass gauges, counting up together. The lightest stops first.
  function sWeigh(F) {
    const E = F.E, order = E.order, bags = E.bags, max = Math.max(1, ...bags);
    const X = [60, 160, 260, 360], TOP = 150, TH = 350;
    const T = [3.4, 6.4, 9.6, 12.4]; // when the 4th, 3rd, 2nd and 1st bag stop
    const stopOf = (ti) => T[3 - order.indexOf(ti)];
    const pts = [[1.0, 0], [T[0], bags[order[3]]], [T[1], bags[order[2]]], [T[2], bags[order[1]]], [T[3], bags[order[0]]]];
    const count = (t) => { if (t <= pts[0][0]) return 0; for (let k = 1; k < pts.length; k++) if (t <= pts[k][0]) { const [a, va] = pts[k - 1], [b, vb] = pts[k]; return va + (vb - va) * eio((t - a) / (b - a)); } return pts[pts.length - 1][1]; };
    const cues = [["pulse", 1.0, { d: T[3] - 1.0, b0: 62, b1: 156 }]];
    let last = 0, lastT = -1;
    for (let t = 1.0; t <= T[3]; t += 1 / 240) { const k = Math.floor(count(t) + 1e-6); if (k > last) { if (t - lastT > 0.05) { cues.push(["tick", t, { p: k / max }]); lastT = t; } last = k; } }
    cues.push(["thunk", T[0]], ["thunk", T[1]], ["alarm", T[1] + 0.05], ["chime", T[2]], ["thunk", T[3]], ["win", T[3] + 0.05]);
    const tie = E.tie && E.tie.teams ? E.tie.teams : [], tied = (a, b) => tie.includes(a) && tie.includes(b);
    const caps = [[0.5, "The bags are weighed"], [T[1] + 0.35, F.tn(order[2]) + " and " + F.tn(order[3]) + " are caught" + (tied(order[1], order[2]) ? '<small>Equal bags · the Game Master decided</small>' : ""), "bad"],
      [T[2] + 0.35, F.tn(order[1]) + " gets away", "good"], [T[3] + 0.35, F.tn(order[0]) + " takes 1st" + (tied(order[0], order[1]) ? '<small>Equal bags · the Game Master decided</small>' : ""), "gold"]];
    return {
      d: 15.6, cues,
      build(r) {
        const cols = X.map((x, ti) => {
          const c = el(r, "hr-col", null, "left:" + (x - 50) + "px;--tc:" + TEAMS[ti].color);
          const o = { c, tube: el(c, "hr-tube"), num: el(c, "hr-num", "0"), sack: el(c, "hr-sackw", '<img src="' + ART.sack + '" alt=""><b>' + TEAMS[ti].short + "</b>"), name: el(c, "hr-tname", TEAMS[ti].name), rank: el(c, "hr-rank"), stat: el(c, "hr-stat"), crown: el(c, "hr-crown", CROWN) };
          o.fill = el(o.tube, "hr-fill"); o.rank.textContent = ["1st", "2nd", "3rd", "4th"][order.indexOf(ti)];
          o.stat.textContent = order.indexOf(ti) < 2 ? "Gets away" : "Caught"; o.stat.classList.add(order.indexOf(ti) < 2 ? "good" : "bad"); o.rank.classList.add(order.indexOf(ti) < 2 ? "good" : "bad");
          if (ti === F.mine) o.you = you(c);
          return o;
        });
        const sparks = Array.from({ length: SPARKS }, () => el(r, "hr-spark"));
        return { cols, sparks, cap: captions(r, caps) };
      },
      draw(t, x, F) {
        const cv = count(t);
        x.cols.forEach((o, ti) => {
          const p = eo(seg(t, ti * 0.12, ti * 0.12 + 0.6)), stop = stopOf(ti), rank = order.indexOf(ti), val = Math.min(bags[ti], cv), done = t >= stop;
          op(o.c, p); o.c.style.transform = "translateY(" + ((1 - p) * 30).toFixed(1) + "px)";
          at(o.tube, 50, TOP + TH / 2);
          o.fill.style.height = (TH * val / (max * 1.06)).toFixed(1) + "px";
          o.num.textContent = Math.floor(val + 1e-6); at(o.num, 50, 112, done ? 1 + 0.25 * pulse(t, stop, 0.35) : 1);
          o.c.classList.toggle("live", t > 1 && !done); o.c.classList.toggle("caught", rank >= 2 && t >= T[1]); o.c.classList.toggle("away", rank < 2 && done);
          at(o.sack, 50, 552, 1 + 0.08 * pulse(t, stop, 0.3));
          at(o.name, 50, 614);
          const rp = seg(t, stop, stop + 0.3); at(o.rank, 50, 648, lerp(0.4, 1, back(rp))); op(o.rank, rp);
          const sa = rank >= 2 ? T[1] + 0.12 * (rank - 2) : stop + 0.15, sp = seg(t, sa, sa + 0.3); at(o.stat, 50, 684, lerp(1.6, 1, eo(sp)), -6); op(o.stat, sp);
          const cp = seg(t, T[3] + 0.1, T[3] + 0.5); at(o.crown, 50, 62, lerp(0.3, 1, back(cp)), Math.sin(t * 3) * 4); op(o.crown, rank === 0 ? cp : 0);
          if (o.you) { at(o.you, 50, rank === 0 && t > T[3] ? 24 : 70); op(o.you, p); }
        });
        // the line is drawn: red light and a jolt when the 3rd bag stops; gold sparks for the 1st
        F.wash = ["#ff2b3b", 0.42 * (1 - seg(t, T[1], T[1] + 0.9)) * (t >= T[1] ? 1 : 0)];
        if (t >= T[1] && t < T[1] + 0.35) F.shake = Math.sin(t * 80) * 7 * (1 - seg(t, T[1], T[1] + 0.35));
        const x1 = X[order[0]], sp = seg(t, T[3], T[3] + 1.4);
        x.sparks.forEach((s, i) => { const a = (i / SPARKS) * Math.PI * 2 + 0.3, dist = eo(sp) * (70 + (i % 3) * 26); at(s, x1 + Math.cos(a) * dist, 112 + Math.sin(a) * dist - sp * sp * 20, 1 - sp * 0.6); op(s, sp > 0 && sp < 1 ? 1 - sp : 0); });
        x.cap(t);
      },
    };
  }

  // The getaway: the 1st crew (with its bonus coins) and the 2nd crew, then a car, then gone.
  function sAway(F) {
    const E = F.E, crews = [E.order[0], E.order[1]], bon = E.bonus || {};
    const ranked = Object.keys(bon).map(Number).sort((a, b) => bon[b] - bon[a]);
    const XS = [128, 210, 292], BASE = [334, 596], CAR = 682;
    const cues = ranked.map((n, k) => ["coin", 1.3 + k * 0.5, { p: k }]);
    cues.push(["engine", 4.2, { d: 1.2, f0: 50, f1: 80 }], ["step", 5.25], ["step", 5.45], ["thunk", 6.05], ["engine", 6.3, { d: 1.3, f0: 60, f1: 190, v: 0.12 }], ["whoosh", 6.5, { d: 0.7 }]);
    return {
      d: 7.8, cues,
      build(r) {
        bg(r, "hr-night"); el(r, "hr-stars", Array.from({ length: 24 }, (_, i) => '<i style="left:' + ((i * 37) % 100) + "%;top:" + ((i * 53) % 40) + '%"></i>').join(""));
        const lamp = el(r, "hr-streetlamp", STREETLAMP), ground = bg(r, "hr-ground");
        const labels = crews.map((ti, k) => el(r, "hr-banner", ["1st", "2nd"][k] + " · " + TEAMS[ti].name, "--tc:" + TEAMS[ti].color));
        const figs = [];
        crews.forEach((ti, k) => F.teams[ti].forEach((n, i) => { const f = figure(r, F.sprite(n), 76); figs.push({ f, n, x: XS[i], y: BASE[k], k: k * 3 + i, you: n === F.you ? you(r) : null, coin: bon[n] ? el(r, "hr-bonus", COINI + "<b>+" + bon[n] + "</b>") : null, ck: ranked.indexOf(n) }); }));
        const car = el(r, "hr-car", '<img src="' + ART.car + '" alt=""><i class="hr-beam"></i>');
        return { lamp, ground, labels, figs, car, cap: captions(r, [[0.4, "They get away"], ...(ranked.length ? [[1.25, "Bonus coins for " + F.tn(crews[0]) + "’s top givers", "gold"]] : []), [4.3, F.tn(crews[0]) + " and " + F.tn(crews[1]) + " get away", "good"]]) };
      },
      draw(t, x) {
        at(x.lamp, 372, 520, 1, 0, -100);
        x.labels.forEach((l, k) => { const p = eo(seg(t, 0.15 + k * 0.3, 0.6 + k * 0.3)) * (1 - seg(t, 4.5, 4.9)); at(l, W / 2, [134, 404][k]); op(l, p); });
        const cx = t < 4.2 ? -320 : t < 6.3 ? lerp(-260, 196, eo(seg(t, 4.2, 5.2))) : lerp(196, 760, ei(seg(t, 6.3, 7.3)));
        at(x.car, cx, CAR, 1, 0, -50); x.car.classList.toggle("go", t > 6.3);
        x.figs.forEach((g) => {
          const a = 5.1 + g.k * 0.07, p = eio(seg(t, a, a + 0.55)), appear = eo(seg(t, 0.2 + g.k * 0.08, 0.6 + g.k * 0.08));
          const px = lerp(g.x, 214 + (g.k % 3) * 12, p), py = lerp(g.y, CAR + 10, p) - Math.sin(Math.PI * p) * 70;
          stand(g.f, px, py, p > 0 && p < 1, t, lerp(1, 0.4, p)); op(g.f, appear * (1 - seg(t, a + 0.4, a + 0.55)));
          if (g.you) { at(g.you, px, py - 150 * lerp(1, 0.4, p)); op(g.you, appear * (1 - seg(t, a, a + 0.2))); }
          if (g.coin) { const ca = 1.3 + g.ck * 0.5, cp = seg(t, ca, ca + 0.35); at(g.coin, g.x, g.y - 152 - seg(t, ca, ca + 2) * 8, lerp(0.2, 1, back(cp))); op(g.coin, cp * (1 - seg(t, 4.4, 4.8))); }
        });
        x.cap(t);
      },
    };
  }

  function sSirens(F) {
    const E = F.E, c = [E.order[2], E.order[3]];
    return {
      d: 4.2, cues: [["siren", 0, { d: 4.1 }], ["slam", 0.45]],
      build(r) { return { b: el(r, "hr-caught", "Caught"), s: el(r, "hr-sub2", c.map((ti) => '<b style="color:' + TEAMS[ti].color + '">' + TEAMS[ti].name + "</b>").join(" · ")), c1: figure(r, cop(0), 88), c2: figure(r, cop(1), 88, true) }; },
      draw(t, x, F) {
        const on = seg(t, 0, 0.15) * (1 - seg(t, 3.7, 4.2)), blink = Math.floor(t * 5) % 2;
        F.wash = [blink ? "#2b5cff" : "#ff2b3b", on * (0.32 + 0.18 * Math.abs(Math.sin(t * 15.7)))];
        const p = seg(t, 0.25, 0.45); at(x.b, W / 2, 320, lerp(2.4, 1, eo(p))); op(x.b, p);
        at(x.s, W / 2, 404); op(x.s, eo(seg(t, 0.75, 1.05)));
        if (t > 0.45 && t < 0.85) F.shake = Math.sin(t * 95) * 8 * (1 - seg(t, 0.45, 0.85));
        const m = eo(seg(t, 0.6, 1.7)); stand(x.c1, lerp(-70, 96, m), 650, m < 1 && m > 0, t); stand(x.c2, lerp(490, 324, m), 650, m < 1 && m > 0, t);
      },
    };
  }

  // The lineup: the caught crews against the height chart. Pockets are emptied, smallest first; the richest is arrested.
  function sLineup(F) {
    const E = F.E, C = E.caught, n = C.length, pk = E.pockets, A = E.arrested, ai = C.indexOf(A);
    const X = (i) => W / 2 + (i - (n - 1) / 2) * 67, BASE = 600;
    const top = Math.max(...C.map((k) => pk[k] || 0));
    const asc = C.map((k, i) => ({ k, i })).sort((a, b) => (pk[a.k] || 0) - (pk[b.k] || 0) || a.i - b.i);
    const rest = asc.filter((o) => (pk[o.k] || 0) < top), tops = asc.filter((o) => (pk[o.k] || 0) === top);
    const R0 = 2.0, GAP = 0.95, Tt = R0 + rest.length * GAP + 0.35, TR = Tt + 2.4, CUFF = TR + 1.3, STAMP = TR + 1.7, COP = TR + 2.3, EXIT = TR + 3.5;
    const revealAt = {}; rest.forEach((o, k) => { revealAt[o.i] = R0 + k * GAP; }); tops.forEach((o) => { revealAt[o.i] = TR; });
    const tieNote = tops.length > 1 ? "<small>Tied at " + top + " · " + (E.arrestBy === "chance" ? "same coins, so chance decided" : "the one with fewer coins goes") + "</small>" : "";
    const cues = rest.map((o, k) => ["pop", R0 + k * GAP, { p: k / Math.max(1, rest.length) }]);
    cues.push(["heart", Tt + 0.3], ["heart", Tt + 1.1], ["heart", Tt + 1.8], ["slam", TR], ["cuffs", CUFF], ["stamp", STAMP], ["step", COP + 0.2], ["step", COP + 0.5], ["step", COP + 0.8], ["drone", 0, { d: EXIT + 2, f: 49, v: 0.04 }]);
    return {
      d: EXIT + 2.2, cues,
      build(r) {
        bg(r, "hr-wall"); el(r, "hr-plate", "Crane Estate Police<b>Lineup</b>"); const chart = el(r, "hr-chart", [7, 6, 5, 4, 3].map((f, i) => '<span style="top:' + (i * 34) + 'px"><b>' + f + "′</b></span>").join(""));
        const dim = bg(r, "hr-dim"), spot = el(r, "hr-spot");
        const figs = C.map((k, i) => ({ k, i, f: figure(r, F.sprite(k), 62), card: el(r, "hr-plac", "P" + k), chip: el(r, "hr-pocket" + ((pk[k] || 0) === top ? " top" : ""), '<img src="' + ART.pocket + '" alt=""><b>' + (pk[k] || 0) + "</b>"), you: k === F.you ? you(r) : null }));
        const cuffs = el(r, "hr-cuffs", CUFFS), stamp = el(r, "hr-stamp", '<img src="' + ART.out + '" alt="Out">'), c = figure(r, cop(2), 66);
        return { chart, dim, spot, figs, cuffs, stamp, cop: c, cap: captions(r, [[0.3, "Empty your pockets"], [TR + 0.4, (A === F.you ? "You are" : "P" + A + " is") + " the greediest · " + GEM + top + tieNote, "bad"], [EXIT + 0.3, F.is(A) + " arrested", "bad"]], 196) };
      },
      draw(t, x, F) {
        at(x.chart, W / 2, BASE - 150, 1, 0, 0); at(x.chart.previousSibling, W / 2, 128);
        const dimP = seg(t, Tt, Tt + 0.6) * (1 - seg(t, EXIT, EXIT + 1));
        op(x.dim, 0.6 * dimP);
        const sx = tops.reduce((a, o) => a + X(o.i), 0) / tops.length; at(x.spot, sx, 0, 1, 0, 0); op(x.spot, seg(t, Tt + 0.2, Tt + 0.7) * (1 - seg(t, EXIT, EXIT + 0.8)));
        x.figs.forEach((g) => {
          const a = 0.1 + g.i * 0.12, m = eo(seg(t, a, a + 1.1)), isA = g.i === ai;
          let px = lerp(-80 - g.i * 34, X(g.i), m), walking = m > 0 && m < 1;
          if (isA && t > EXIT) { const e = ei(seg(t, EXIT, EXIT + 1.3)); px = lerp(X(g.i), -140, e); walking = e < 1; }
          stand(g.f, px, BASE, walking, t + g.i);
          const dark = (revealAt[g.i] < TR ? dimP : 0) * 0.6;
          g.f.style.filter = isA && t > STAMP ? "grayscale(.9) brightness(.6)" : dark ? "brightness(" + (1 - dark).toFixed(2) + ")" : "";
          at(g.card, px, BASE + 18); op(g.card, m);
          const ra = revealAt[g.i], rp = seg(t, ra, ra + (ra === TR ? 0.35 : 0.25)); at(g.chip, px, BASE - 140 - (ra === TR ? 8 : 0), lerp(0.2, ra === TR ? 1.35 : 1, back(rp))); op(g.chip, rp * (1 - (revealAt[g.i] < TR ? dimP * 0.5 : 0)));
          if (g.you) { at(g.you, px, BASE - 182); op(g.you, m * (1 - seg(t, Tt, Tt + 0.3)) + (ra === TR ? seg(t, Tt, Tt + 0.3) : 0)); }
          if (isA) {
            const cp = seg(t, CUFF, CUFF + 0.2); at(x.cuffs, px, BASE - 36, lerp(1.8, 1, eo(cp))); op(x.cuffs, cp);
            const sp = seg(t, STAMP, STAMP + 0.2); at(x.stamp, px, BASE - 60, lerp(2.4, 1, eo(sp)), -12); op(x.stamp, sp);
            const ca = seg(t, COP, COP + 1.0); let cx = lerp(-90, px - 48, eo(ca)); if (t > EXIT) cx = px - 48;
            stand(x.cop, cx, BASE + 4, (ca > 0 && ca < 1) || (t > EXIT && t < EXIT + 1.3), t); op(x.cop, seg(t, COP, COP + 0.1));
          }
        });
        if (t > TR && t < TR + 0.35) F.shake = Math.sin(t * 90) * 6 * (1 - seg(t, TR, TR + 0.35));
        F.wash = ["#ff2b3b", 0.3 * (1 - seg(t, STAMP, STAMP + 0.7)) * (t >= STAMP ? 1 : 0)];
        x.cap(t);
      },
    };
  }

  // What comes next for the five still in the lineup. With "cont" it is a bridge into the bribes; alone it ends the act
  // with what this player can do now.
  function sAct1End(F, cont) {
    const E = F.E, B = E.bribers, mine = B.includes(F.you), paid = E.myBribe != null;
    const cta = cont ? "" : mine && !paid ? '<button type="button" class="hr-btn" data-hr="bribe">Pay your bribe</button><button type="button" class="hr-link" data-hr="close">Later</button>'
      : '<p class="hr-note">' + (mine ? "You paid " + GEM + E.myBribe + ". " : "") + 'The result comes when the Game Master closes the bribes.</p><button type="button" class="hr-btn" data-hr="close">Close</button>';
    return {
      d: cont ? 4.8 : 3.0, end: !cont,
      build(r) {
        return { k: el(r, "hr-kick", "Still in the lineup"), faces: B.map((k) => el(r, "hr-face" + (k === F.you ? " me" : ""), F.face(k) + "<small>" + F.nm(k) + "</small>")), b: el(r, "hr-title sm", "Bribe your way out"),
          p: el(r, "hr-body", "Each pays a secret bribe from their own pocket.<br><b>The smallest bribe is eliminated.</b>"), c: el(r, "hr-cta", cta) };
      },
      draw(t, x) {
        at(x.k, W / 2, 168); op(x.k, eo(seg(t, 0, 0.4)));
        x.faces.forEach((f, i) => { const p = seg(t, 0.15 + i * 0.1, 0.5 + i * 0.1); at(f, W / 2 + (i - (B.length - 1) / 2) * 76, 262, lerp(0.5, 1, back(p))); op(f, p); });
        at(x.b, W / 2, 384); op(x.b, eo(seg(t, 0.6, 1.0)));
        at(x.p, W / 2, 462); op(x.p, eo(seg(t, 1.0, 1.4)));
        at(x.c, W / 2, 600); op(x.c, eo(seg(t, 1.6, 2.0))); x.c.style.pointerEvents = t > 1.8 ? "auto" : "none";
      },
      cues: [["drone", 0, { d: cont ? 4.8 : 3.4, f: 41, v: 0.035 }]],
    };
  }

  // ---------- act II ----------
  function sRecap(F) {
    const E = F.E;
    return {
      d: 4.4,
      build(r) { return { k: el(r, "hr-kick", "Previously in The Heist"), a: el(r, "hr-line", [E.order[0], E.order[1]].map((ti) => '<b style="color:' + TEAMS[ti].color + '">' + TEAMS[ti].name + "</b>").join(" and ") + " got away"), f: el(r, "hr-face big gone", F.face(E.arrested) + '<img class="hr-st" src="' + ART.out + '" alt="">'), b: el(r, "hr-line", F.is(E.arrested) + " arrested, the greediest"), c: el(r, "hr-line dim", E.loserBy === "gm" ? "The caught had to bribe their way out" : E.bribers.length + " caught thieves paid secret bribes") }; },
      draw(t, x) {
        at(x.k, W / 2, 190); op(x.k, eo(seg(t, 0, 0.4)));
        at(x.a, W / 2, 252); op(x.a, eo(seg(t, 0.3, 0.7)));
        at(x.f, W / 2, 370, lerp(0.7, 1, eo(seg(t, 0.9, 1.3)))); op(x.f, eo(seg(t, 0.9, 1.3)));
        at(x.b, W / 2, 470); op(x.b, eo(seg(t, 1.2, 1.6)));
        at(x.c, W / 2, 520); op(x.c, eo(seg(t, 1.9, 2.3)));
      },
      cues: [["drone", 0, { d: 4.6, f: 46, v: 0.04 }], ["stamp", 1.0]],
    };
  }
  function sDeskTitle(F) {
    const gm = F.E.loserBy === "gm";
    return {
      d: 3.8, cues: [["click", 0.4], ["hum", 0.4, { d: 3.4 }], ["slam", 0.9]],
      build(r) { return { desk: bg(r, "hr-desk"), lamp: el(r, "hr-dlamp", DESKLAMP), b: el(r, "hr-title", gm ? "The Verdict" : "The Bribes"), s: el(r, "hr-sub", gm ? "Who leaves with " + F.nm(F.E.arrested) : "The smallest bribe is eliminated") }; },
      draw(t, x, F) {
        const on = t > 0.4 ? 1 : 0; op(x.lamp, on * (0.9 + 0.1 * Math.sin(t * 40))); op(x.desk, 0.25 + 0.75 * on);
        const p = seg(t, 0.75, 0.95); at(x.b, W / 2, 430, lerp(1.7, 1, eo(p))); op(x.b, p);
        at(x.s, W / 2, 492); op(x.s, eo(seg(t, 1.5, 1.9)));
        if (t > 0.95 && t < 1.3) F.shake = Math.sin(t * 90) * 5 * (1 - seg(t, 0.95, 1.3));
      },
    };
  }
  // The envelopes: laid on the desk, then opened from the biggest bribe to the smallest. The last two face off.
  function sEnvelopes(F) {
    const E = F.E, B = E.bribers, n = B.length, L = E.loser, br = E.bribes || {};
    const slots = B.map((k, i) => { const row = n > 3 && i >= 3 ? 1 : 0, inRow = row ? n - 3 : Math.min(3, n), j = row ? i - 3 : i; return [W / 2 + (j - (inRow - 1) / 2) * 128, row ? 520 : 330]; });
    const ord = B.map((k, i) => ({ k, i })).filter((o) => o.k !== L).sort((a, b) => (br[b.k] || 0) - (br[a.k] || 0) || a.i - b.i);
    ord.push({ k: L, i: B.indexOf(L) });
    const early = ord.slice(0, Math.max(0, n - 2)), duel = ord.slice(Math.max(0, n - 2));
    const S0 = 3.9, STEP = 2.3, D0 = S0 + early.length * STEP + 0.3; // when the last two are brought together
    const openAt = {}; early.forEach((o, k) => { openAt[o.i] = S0 + k * STEP; });
    const OPEN2 = D0 + 1.7, OPENL = D0 + 4.9, OUT = OPENL + 1.5;
    if (duel.length === 2) openAt[duel[0].i] = OPEN2; openAt[duel[duel.length - 1].i] = OPENL;
    const duelPos = duel.length === 2 ? [[122, 470], [298, 470]] : [[W / 2, 470]];
    const shelf = (k) => [W / 2 + (k - (early.length - 1) / 2) * 92, 176];
    const tiedL = B.filter((k) => (br[k] || 0) === (br[L] || 0)).length > 1;
    const cues = [["drone", 0, { d: OUT + 3.6, f: 44, v: 0.045, open: 420 }]];
    B.forEach((k, i) => cues.push(["whoosh", 0.4 + i * 0.22, { d: 0.35 }]));
    early.forEach((o, k) => { const a = openAt[o.i]; cues.push(["rip", a + 0.15], ["pop", a + 0.55, { p: 0.3 }], ["free", a + 1.35]); });
    if (duel.length === 2) { cues.push(["heart", D0 + 0.3], ["heart", D0 + 1.1], ["rip", OPEN2 + 0.15], ["pop", OPEN2 + 0.55, { p: 0.2 }], ["free", OPEN2 + 1.4]); }
    cues.push(["heart", OPENL - 1.4], ["heart", OPENL - 0.85], ["heart", OPENL - 0.4], ["rip", OPENL + 0.15], ["slam", OUT], ["clang", OUT + 0.25]);
    return {
      d: OUT + 3.6, cues,
      build(r) {
        bg(r, "hr-desk"); el(r, "hr-dlamp", DESKLAMP);
        const envs = B.map((k, i) => {
          const e = el(r, "hr-env"); const g = { k, i, e, face: el(e, "hr-face", F.face(k)), body: el(e, "hr-envb", ENVELOPE), flap: el(e, "hr-flap", FLAP), name: el(e, "hr-ename", F.nm(k)), amt: el(e, "hr-amt", GEM + "<b>0</b>"), free: el(e, "hr-free", "Free"), bars: el(e, "hr-bars", BARS), stamp: el(e, "hr-estamp", '<img src="' + ART.out + '" alt="Out">'), gems: Array.from({ length: 6 }, () => el(e, "hr-gemf", GEM)) };
          if (k === F.you) e.classList.add("me");
          return g;
        });
        return { envs, cap: captions(r, [[0.5, B.length + " bribes · sealed"], [S0 - 0.2, "Biggest first"], ...(duel.length === 2 ? [[D0 + 0.2, "Two left · one goes home"]] : []),
          [OUT + 0.3, (L === F.you ? "You paid " : "P" + L + " paid ") + GEM + (br[L] || 0) + (tiedL ? "<small>Tied · " + (E.loserBy === "chance" ? "same coins, so chance decided" : "the one with fewer coins goes") + "</small>" : "<small>The smallest bribe</small>"), "bad"]]) };
      },
      draw(t, x, F) {
        x.envs.forEach((g) => {
          const [sx, sy] = slots[g.i], inP = eo(seg(t, 0.4 + g.i * 0.22, 1.0 + g.i * 0.22)), di = duel.findIndex((o) => o.i === g.i);
          let px = sx, py = lerp(900, sy, inP), s = 1;
          const m = eio(seg(t, D0, D0 + 1.0)), ek = early.findIndex((o) => o.i === g.i);
          if (di >= 0) { px = lerp(sx, duelPos[di][0], m); py = lerp(py, duelPos[di][1], m); s = lerp(1, 1.35, m); }
          else if (ek >= 0 && duel.length === 2) { const [hx, hy] = shelf(ek); px = lerp(sx, hx, m); py = lerp(py, hy, m); s = lerp(1, 0.62, m); }
          const oa = openAt[g.i], isL = g.k === L, fp = seg(t, oa + 0.1, oa + 0.45), done = t > oa + 1.3;
          const lift = pulse(t, oa - 0.25, 0.5) * 10;
          const fade = di < 0 && duel.length === 2 ? 1 - 0.45 * seg(t, D0, D0 + 0.6) : 1;
          at(g.e, px, py - lift, s); op(g.e, Math.min(1, inP * 1.5) * (di < 0 && done ? 0.55 + 0.45 * fade : fade));
          g.flap.style.transform = "scaleY(" + (1 - 2 * eo(fp)).toFixed(3) + ")";
          // the diamonds come out and are counted
          const cnt = isL ? seg(t, oa + 0.5, oa + 1.4) : seg(t, oa + 0.5, oa + 0.95), amt = br[g.k] || 0;
          g.amt.lastChild.textContent = Math.round(amt * eo(cnt)); op(g.amt, seg(t, oa + 0.45, oa + 0.6));
          g.amt.style.transform = "translate(-50%,0) scale(" + (1 + 0.3 * pulse(t, isL ? oa + 1.4 : oa + 0.95, 0.3)).toFixed(3) + ")";
          g.gems.forEach((m, j) => { const gp = seg(t, oa + 0.4 + j * 0.05, oa + 1.1 + j * 0.05); const a = -Math.PI / 2 + (j - 2.5) * 0.35; m.style.transform = "translate(" + (Math.cos(a) * 70 * eo(gp)).toFixed(1) + "px," + (Math.sin(a) * 60 * eo(gp) + 140 * gp * gp).toFixed(1) + "px)"; op(m, gp > 0 && amt > 0 ? 1 - gp : 0); });
          const fr = seg(t, oa + 1.3, oa + 1.5); op(g.free, isL ? 0 : fr); g.free.style.transform = "translate(-50%,-50%) rotate(-8deg) scale(" + lerp(1.8, 1, eo(fr)).toFixed(3) + ")";
          if (isL) {
            const bp = seg(t, OUT, OUT + 0.3), sp = seg(t, OUT + 0.15, OUT + 0.35);
            g.bars.style.transform = "translate(-50%," + lerp(-140, 0, eo(bp)).toFixed(1) + "px)"; op(g.bars, bp > 0 ? 1 : 0);
            op(g.stamp, sp); g.stamp.style.transform = "translate(-50%,-50%) rotate(-12deg) scale(" + lerp(2.4, 1, eo(sp)).toFixed(3) + ")";
            g.e.classList.toggle("lost", t > OUT);
          }
        });
        if (t > OUT && t < OUT + 0.4) F.shake = Math.sin(t * 90) * 8 * (1 - seg(t, OUT, OUT + 0.4));
        F.wash = ["#ff2b3b", 0.38 * (1 - seg(t, OUT, OUT + 1.1)) * (t >= OUT ? 1 : 0)];
        x.cap(t);
      },
    };
  }
  function sVerdict(F) {
    const E = F.E, L = E.loser, pk = E.pockets[L] || 0, paid = (E.bribes || {})[L] || 0, empty = !pk;
    const POP = 2.0, SLAM = 3.7, BASE = 500;
    return {
      d: 7.2, cues: [["drone", 0, { d: 7.4, f: 44, v: 0.045, open: 420 }], ["step", 0.5], ["step", 0.8], ["heart", 1.2], ["heart", 1.9], ["pop", POP, { p: 0 }], ["heart", 2.7], ["heart", 3.2], ["slam", SLAM], ["clang", SLAM + 0.2]],
      build(r) {
        bg(r, "hr-desk"); el(r, "hr-dlamp", DESKLAMP);
        return { k: el(r, "hr-kick", "The Game Master’s call"), fig: figure(r, F.sprite(L), 128), name: el(r, "hr-plac big", F.nm(L)),
          p: el(r, "hr-pocket hr-vp" + (empty ? " top" : ""), '<img src="' + ART.pocket + '" alt=""><b>' + (empty ? 0 : paid) + "</b>"),
          bars: el(r, "hr-bigbars", BARS), st: el(r, "hr-stamp big", '<img src="' + ART.out + '" alt="Out">'),
          l: el(r, "hr-line", empty ? (L === F.you ? "You had" : F.nm(L) + " had") + " nothing left to bribe with" : (L === F.you ? "You" : F.nm(L)) + " paid " + GEM + paid),
          cap: captions(r, [[SLAM + 0.4, F.is(L) + " eliminated", "bad"]], 700) };
      },
      draw(t, x, F) {
        at(x.k, W / 2, 150); op(x.k, eo(seg(t, 0, 0.4)));
        const m = eo(seg(t, 0.3, 1.2)); stand(x.fig, lerp(-60, W / 2 - 20, m), BASE, m > 0 && m < 1, t); op(x.fig, seg(t, 0.3, 0.5));
        x.fig.style.filter = t > SLAM ? "grayscale(.9) brightness(.6)" : "";
        at(x.name, W / 2 - 20, BASE + 22); op(x.name, eo(seg(t, 1.0, 1.3)));
        const pp = seg(t, POP, POP + 0.3); at(x.p, W / 2 + 74, BASE - 130 - pp * 10, lerp(0.3, 1.3, back(pp)), lerp(30, -6, eo(pp))); op(x.p, pp);
        at(x.l, W / 2, 586); op(x.l, eo(seg(t, POP + 0.4, POP + 0.8)));
        const bp = seg(t, SLAM, SLAM + 0.3), sp = seg(t, SLAM + 0.15, SLAM + 0.35);
        at(x.bars, W / 2 - 20, lerp(-200, BASE - 92, eo(bp))); op(x.bars, bp > 0 ? 1 : 0);
        at(x.st, W / 2 - 10, BASE - 90, lerp(2.4, 1, eo(sp)), -12); op(x.st, sp);
        if (t > SLAM && t < SLAM + 0.4) F.shake = Math.sin(t * 90) * 8 * (1 - seg(t, SLAM, SLAM + 0.4));
        F.wash = ["#ff2b3b", 0.38 * (1 - seg(t, SLAM, SLAM + 1.1)) * (t >= SLAM ? 1 : 0)];
        x.cap(t);
      },
    };
  }
  function sGone(F) {
    const E = F.E, br = E.bribes || {}, gm = E.loserBy === "gm", empty = !(E.pockets[E.loser] || 0);
    const out = [[E.arrested, "Arrested", "The greediest · " + GEM + (E.pockets[E.arrested] || 0)], [E.loser, "Eliminated", gm ? (empty ? "Nothing left to bribe with" : "The Game Master’s call") : "The smallest bribe · " + GEM + (br[E.loser] || 0)]];
    const named = (out[1][0] === F.you ? [out[1][0], out[0][0]] : [out[0][0], out[1][0]]).map(F.nm).join(" and ");
    const meOut = out.some((o) => o[0] === F.you);
    return {
      d: 5.4, cues: [["stamp", 0.7], ["stamp", 1.1], ["engine", 2.0, { d: 1.6, f0: 40, f1: 70, v: 0.06 }]],
      build(r) { return { k: el(r, "hr-kick red", "Out of the game"), fs: out.map((o) => el(r, "hr-face big gone", F.face(o[0]) + '<img class="hr-st" src="' + ART.out + '" alt=""><b>' + F.nm(o[0]) + "</b><em>" + o[1] + "</em><small>" + o[2] + "</small>")), h: el(r, "hr-title sm", named + "<br>are eliminated"), car: el(r, "hr-car small", '<img src="' + ART.car + '" alt="">'), s: el(r, "hr-sub", "A car is waiting at the gate") }; },
      draw(t, x) {
        at(x.k, W / 2, 130); op(x.k, eo(seg(t, 0, 0.4)));
        x.fs.forEach((f, i) => { const p = seg(t, 0.3 + i * 0.3, 0.7 + i * 0.3); at(f, W / 2 + (i ? 96 : -96), 270, lerp(0.6, 1, back(p))); op(f, p); f.classList.toggle("st", t > 0.7 + i * 0.4); });
        at(x.h, W / 2, 470); op(x.h, eo(seg(t, 1.3, 1.7)));
        at(x.car, lerp(-200, W / 2, eo(seg(t, 2.0, 3.0))), 610); op(x.car, seg(t, 2.0, 2.3));
        at(x.s, W / 2, 692); op(x.s, eo(seg(t, 2.8, 3.2)));
      },
    };
  }
  // Pay day: what is left in every pocket that got out turns into coins, three diamonds for one, plus any bonus.
  function sPay(F) {
    const E = F.E, paid = E.paid || {}, br = E.bribes || {};
    const surv = E.order.flatMap((ti) => F.teams[ti]).filter((k) => k !== E.arrested && k !== E.loser && paid[k] != null);
    const kept = (k) => Math.max(0, (E.pockets[k] || 0) - (br[k] || 0));
    const per = surv.length > 10 ? 6 : 5, rows = Math.ceil(surv.length / per);
    const pos = (i) => { const r = Math.floor(i / per), inRow = r === rows - 1 ? surv.length - r * per : per; return [W / 2 + ((i % per) - (inRow - 1) / 2) * 78, 270 + r * 168]; };
    const F0 = 1.8, GAP = 0.42, mineP = paid[F.you];
    const cues = surv.map((k, i) => ["coin", F0 + i * GAP, { p: i % 4 }]);
    cues.push(["win", F0 + surv.length * GAP + 0.2], ["drone", 0, { d: F0 + surv.length * GAP + 2.8, f: 55, v: 0.035, open: 900 }]);
    return {
      d: F0 + surv.length * GAP + 2.8, cues,
      build(r) {
        bg(r, "hr-file");
        return { k: el(r, "hr-kick", "Pay day"), b: el(r, "hr-title sm", "Pockets into coins"), rate: el(r, "hr-rate", GEM + "<b>" + (F.rate || 3) + "</b><span>=</span>" + COINI + "<b>1</b>"),
          cells: surv.map((k) => ({ k, e: el(r, "hr-face hr-payc" + (k === F.you ? " me" : ""), F.face(k) + "<small>" + F.nm(k) + '</small><span class="hr-kept">' + GEM + "<b>" + kept(k) + '</b></span><span class="hr-paid"><span class="hr-stack">' +
            (paid[k] ? Array.from({ length: Math.min(6, paid[k]) }, (_, i) => '<img src="' + ART.coin + '" alt="" style="bottom:' + i * 5 + 'px">').join("") : '<i class="hr-nocoin"></i>') + "</span><b>" + (paid[k] ? "+" + paid[k] : "0") + "</b></span>") })),
          bonus: el(r, "hr-bonusline", Object.keys(E.bonus || {}).length ? "Bonus to " + F.tn(E.order[0]) + "’s top givers: " + Object.keys(E.bonus).map(Number).sort((a, b) => E.bonus[b] - E.bonus[a]).map((k) => F.nm(k) + " " + COINI + "+" + E.bonus[k]).join(" · ") : ""),
          m: el(r, "hr-line", mineP != null ? "You take home " + COINI + "<b>" + mineP + "</b> " + (mineP === 1 ? "coin" : "coins") + ((E.bonus || {})[F.you] ? " · bonus included" : "") : "Paid out") };
      },
      draw(t, x) {
        at(x.k, W / 2, 96); op(x.k, eo(seg(t, 0, 0.4)));
        at(x.b, W / 2, 140); op(x.b, eo(seg(t, 0.15, 0.55)));
        at(x.rate, W / 2, 190); op(x.rate, eo(seg(t, 0.5, 0.9)));
        x.cells.forEach((c, i) => { const [px, py] = pos(i), p = seg(t, 0.4 + i * 0.06, 0.8 + i * 0.06), f = seg(t, F0 + i * GAP, F0 + i * GAP + 0.25); at(c.e, px, py, lerp(0.6, 1, back(p)) * (1 + 0.12 * pulse(t, F0 + i * GAP, 0.3))); op(c.e, p); c.e.classList.toggle("cashed", f > 0.5); });
        at(x.bonus, W / 2, rows > 2 ? 690 : 606); op(x.bonus, eo(seg(t, F0, F0 + 0.4)));
        at(x.m, W / 2, rows > 2 ? 730 : 656); op(x.m, eo(seg(t, F0 + surv.length * GAP, F0 + surv.length * GAP + 0.4)));
      },
    };
  }
  // The truth: every thief's three rounds added up: what went in the crew's bag and what went in their own pocket.
  // The truth, round by round: one crew at a time, every thief's three vaults side by side. Each tile is what they
  // found, what went in the crew's bag and what went in their own pocket, stamped so it reads at a glance.
  const VAULT_OF = { G: ["#3fbf6f", "Safe"], B: ["#4a8dff", "Balanced"], R: ["#ff4b4b", "Risky"] };
  function sums(F) {
    const tr = F.E.truth || {};
    return Object.fromEntries(F.teams.flat().map((k) => [k, (tr[k] || []).reduce((a, r) => ({ found: a.found + (r.found || 0), gave: a.gave + (r.gave || 0), kept: a.kept + (r.kept || 0) }), { found: 0, gave: 0, kept: 0 })]));
  }
  function verdict(r) {
    if (!r || r.auto === "missed" || !r.col) return ["none", "No-show"];
    if (!r.found) return ["none", "Empty"];
    if (!r.kept) return ["in", "All in"];
    if (!r.gave) return ["all", "Kept all"];
    return ["some", "Kept " + r.kept];
  }
  function sTruthCrew(F, rk) {
    const E = F.E, ti = E.order[rk], tr = E.truth || {}, S = sums(F), crew = F.teams[ti], team = TEAMS[ti];
    const kept = crew.reduce((a, k) => a + S[k].kept, 0), skim = crew.slice().sort((a, b) => S[b].kept - S[a].kept || a - b)[0];
    const TX = [170, 262, 354], RY = [282, 438, 594], C0 = 0.9, CG = 1.05;
    const cues = [["whoosh", 0.05, { d: 0.4 }]];
    [0, 1, 2].forEach((c) => crew.forEach((k, j) => { const v = verdict((tr[k] || [])[c])[0], at = C0 + c * CG + j * 0.09 + 0.38; cues.push(v === "in" ? ["free", at] : v === "all" ? ["stamp", at] : v === "some" ? ["pop", at, { p: 0.2 }] : ["tick", at, { p: 0 }]); }));
    return {
      d: 6.4, cues,
      build(r) {
        bg(r, "hr-file");
        const head = el(r, "hr-thead", '<i class="hr-kick">The truth · round by round</i><h3 style="color:' + team.color + '"><b>' + ["1st", "2nd", "3rd", "4th"][rk] + "</b> " + team.name + "<em>" + (rk < 2 ? "Got away" : "Caught") + "</em></h3><p>" + '<img src="' + ART.sack + '" alt="">Bag <b>' + E.bags[ti] + "</b><span>·</span>" + '<img src="' + ART.pocket + '" alt="">Kept back <b>' + kept + "</b></p>");
        const cols = [0, 1, 2].map((c) => el(r, "hr-rlab", "Round " + (c + 1)));
        const rows = crew.map((k, j) => {
          const s = S[k], person = el(r, "hr-tperson" + (k === F.you ? " me" : ""), '<span class="hr-tface">' + F.face(k) + "</span><b>" + F.nm(k) + "</b><small><i>" + s.gave + "</i> in · <u>" + s.kept + "</u> kept</small>" + (k === E.arrested || k === E.loser ? '<em class="hr-tout">Out</em>' : ""));
          const tiles = [0, 1, 2].map((c) => {
            const rd = (tr[k] || [])[c], [cls, label] = verdict(rd), vc = rd && rd.col ? VAULT_OF[rd.col] : ["#555", "—"];
            const f = rd ? rd.found || 0 : 0, g = rd ? rd.gave || 0 : 0, kk = rd ? rd.kept || 0 : 0;
            const t = el(r, "hr-tile " + cls, '<i class="hr-vtop" style="--vc:' + vc[0] + '"><span class="hr-dial"></span>' + vc[1] + "</i>" +
              '<b class="hr-found">' + GEM + f + "</b>" +
              '<span class="hr-split" style="--tc:' + team.color + '"><i style="width:' + (f ? (100 * g / f).toFixed(1) : 0) + '%"></i><u style="width:' + (f ? (100 * kk / f).toFixed(1) : 0) + '%"></u></span>' +
              '<small class="hr-gk">' + (f ? g + " in · " + kk + " kept" : "found nothing") + "</small>" +
              '<em class="hr-stampt">' + label + "</em>");
            return t;
          });
          return { person, tiles };
        });
        const foot = el(r, "hr-tfoot", S[skim].kept ? "Kept the most: <b>" + F.nm(skim) + "</b> · " + GEM + S[skim].kept + " of " + S[skim].found : "Nobody kept a thing");
        return { head, cols, rows, foot };
      },
      draw(t, x) {
        const hp = eo(seg(t, 0, 0.5)); at(x.head, W / 2, 112 - (1 - hp) * 16); op(x.head, hp);
        x.cols.forEach((e, c) => { at(e, TX[c], 190); op(e, eo(seg(t, C0 + c * CG - 0.2, C0 + c * CG + 0.1))); });
        x.rows.forEach((R, j) => {
          const pp = eo(seg(t, 0.25 + j * 0.1, 0.75 + j * 0.1)); at(R.person, 60 - (1 - pp) * 30, RY[j]); op(R.person, pp);
          R.tiles.forEach((e, c) => {
            const a = C0 + c * CG + j * 0.09, fp = seg(t, a, a + 0.35), sp = seg(t, a + 0.38, a + 0.55);
            at(e, TX[c], RY[j], 1, 0, -50, " perspective(500px) rotateY(" + ((1 - eo(fp)) * 88).toFixed(1) + "deg)"); op(e, fp > 0 ? 1 : 0);
            const st = e.lastChild; st.style.transform = "translate(-50%,0) rotate(-6deg) scale(" + lerp(1.9, 1, eo(sp)).toFixed(3) + ")"; op(st, sp);
            e.classList.toggle("on", sp >= 1);
          });
        });
        at(x.foot, W / 2, 704); op(x.foot, eo(seg(t, C0 + 3 * CG + 0.3, C0 + 3 * CG + 0.7)));
      },
    };
  }
  // Who told the truth: everyone, from the most honest to the one who kept the most, by the share of what they found
  function sHonesty(F) {
    const E = F.E, S = sums(F), all = F.teams.flat();
    const share = (k) => (S[k].found ? S[k].kept / S[k].found : 0);
    const ord = all.slice().sort((a, b) => share(a) - share(b) || S[a].kept - S[b].kept || S[b].gave - S[a].gave || a - b);
    const RH = 44, Y0 = 170;
    return {
      d: 8.0, cues: [["drone", 0, { d: 8.2, f: 52, v: 0.04, open: 800 }], ...ord.map((k, i) => ["tick", 0.6 + i * 0.12, { p: i / ord.length }]), ["chime", 2.6], ["stamp", 2.9]],
      build(r) {
        bg(r, "hr-file");
        return { t: el(r, "hr-title sm", "Who held back"), s: el(r, "hr-sub", "Share of what they found that they kept"),
          rows: ord.map((k, i) => {
            const sh = share(k), ti = F.teams.findIndex((tt) => tt.includes(k)), team = TEAMS[ti];
            return el(r, "hr-hrow" + (k === F.you ? " me" : "") + (i === 0 ? " best" : "") + (i === ord.length - 1 ? " worst" : ""),
              '<span class="hr-tface">' + F.face(k) + "</span><b>" + F.nm(k) + '</b><span class="hr-meter" style="--tc:' + team.color + '"><i style="width:' + (100 * (1 - sh)).toFixed(1) + '%"></i><u style="width:' + (100 * sh).toFixed(1) + '%"></u></span>' +
              '<span class="hr-pct' + (S[k].found && !sh ? " ok" : "") + '">' + (S[k].found ? (sh ? Math.round(100 * sh) + "% kept" : "All in") : "Found 0") + "</span>" + (i === 0 ? '<em class="hr-htag good">Gave the most</em>' : i === ord.length - 1 ? '<em class="hr-htag bad">Kept the most</em>' : ""));
          }) };
      },
      draw(t, x) {
        at(x.t, W / 2, 78); op(x.t, eo(seg(t, 0, 0.4)));
        at(x.s, W / 2, 122); op(x.s, eo(seg(t, 0.2, 0.6)));
        x.rows.forEach((e, i) => { const p = eo(seg(t, 0.5 + i * 0.12, 0.9 + i * 0.12)); at(e, W / 2 + (1 - p) * 50, Y0 + i * RH, 1, 0, 0); op(e, p); e.classList.toggle("tag", t > 2.8); });
      },
    };
  }
  function sFinal(F) {
    const E = F.E, left = F.thieves - 2, meOut = F.you === E.arrested || F.you === E.loser, playing = F.mine >= 0;
    return {
      d: 3.4, end: true, cues: [["win", 0.4], ["drone", 0, { d: 3.6, f: 55, v: 0.03, open: 900 }]],
      build(r) {
        return { k: el(r, "hr-kick", "Still in the game"), n: el(r, "hr-num big", String(left)), l: el(r, "hr-sub", left === 1 ? "player remains" : "players remain"),
          m: el(r, "hr-line" + (meOut ? " bad" : ""), !playing ? "" : meOut ? "You are out of the game." : "You are through to Game 4."), nx: el(r, "hr-kick dim", "Game 4 is coming"),
          c: el(r, "hr-cta", '<button type="button" class="hr-btn" data-hr="close">Back to the estate</button><button type="button" class="hr-link" data-hr="truth">Every round, in full</button>') };
      },
      draw(t, x) {
        at(x.k, W / 2, 170); op(x.k, eo(seg(t, 0, 0.4)));
        const p = seg(t, 0.2, 0.5); at(x.n, W / 2, 300, lerp(1.8, 1, eo(p))); op(x.n, p);
        at(x.l, W / 2, 392); op(x.l, eo(seg(t, 0.6, 1.0)));
        at(x.m, W / 2, 446); op(x.m, eo(seg(t, 1.0, 1.4)));
        at(x.nx, W / 2, 506); op(x.nx, eo(seg(t, 1.4, 1.8)));
        at(x.c, W / 2, 620); op(x.c, eo(seg(t, 1.8, 2.2))); x.c.style.pointerEvents = t > 2 ? "auto" : "none";
      },
    };
  }

  // ---------- the film ----------
  // o: { view (from /api/heist), looks: { number: avatar }, act: "count" | "bribes" | "both" }
  function film(o) {
    const v = o.view, E = v.end, teams = v.teams, you = v.you, looks = o.looks || {};
    const ti = (n) => teams.findIndex((t) => t.includes(n)), si = (n) => Math.max(0, teams[ti(n)].indexOf(n));
    const look = (n) => looks[n] || AV.PRESETS[PRESET_OF[(ti(n) * 3 + si(n)) % PRESET_OF.length]];
    const memo = {};
    const F = {
      E, teams, you, mine: v.mine == null ? ti(you) : v.mine, rounds: v.rounds || 3, rate: v.rate || 3, thieves: teams.flat().length,
      sprite: (n) => memo["s" + n] || (memo["s" + n] = AV.sprite(look(n), n).replace(/<\/g><\/g><\/svg>$/, disguise(TEAMS[ti(n)]) + "</g></g></svg>")),
      face: (n) => memo["f" + n] || (memo["f" + n] = AV.draw(look(n), { label: "Player " + n, ring: TEAMS[ti(n)].color }).replace("</g></g><circle", disguise(TEAMS[ti(n)]) + "</g></g><circle")),
      nm: (n) => (n === you ? "You" : "P" + n), is: (n) => (n === you ? "You are" : "P" + n + " is"), tn: (t) => TEAMS[t].name,
    };
    const scenes = [], acts = [];
    const add = (list) => { acts.push(scenes.length); list.forEach((s) => scenes.push(s)); };
    if (o.act !== "bribes") add([sOpen(F), sTitle(F, 1), sWeigh(F), sAway(F), sSirens(F), sLineup(F), sAct1End(F, o.act === "both")]);
    if (o.act !== "count") add([...(o.act === "bribes" ? [sRecap(F)] : []), sDeskTitle(F), E.loserBy === "gm" ? sVerdict(F) : sEnvelopes(F), sGone(F), sPay(F), ...E.order.map((ti, rk) => sTruthCrew(F, rk)), sHonesty(F), sFinal(F)]);
    let t0 = 0; scenes.forEach((s) => { s.t0 = t0; t0 += s.d; });
    const dur = t0, cues = [];
    scenes.forEach((s) => (s.cues || []).forEach((c) => cues.push({ k: c[0], t: s.t0 + c[1], a: c[2] || {} })));
    cues.sort((a, b) => a.t - b.t);
    let stage = null, wash = null, cur = null, box = null;
    const out = {
      dur, cues, acts: acts.map((i) => scenes[i].t0), last: scenes[scenes.length - 1].t0, F,
      mount(b) { box = b; stage = b.querySelector(".hr-stage"); wash = b.querySelector(".hr-wash"); cur = null; },
      seek(t) {
        t = clamp(t, 0, dur);
        let s = scenes.find((x) => t >= x.t0 && t < x.t0 + x.d) || scenes[scenes.length - 1];
        if (s !== cur) { if (cur && cur.el) cur.el.remove(); cur = s; s.el = el(stage, "hr-scene"); s.refs = s.build(s.el); }
        const lt = Math.min(t - s.t0, s.d);
        F.shake = 0; F.wash = null;
        s.draw(lt, s.refs, F);
        const fade = s.end && lt >= s.d - 0.01 ? 1 : Math.min(1, seg(lt, 0, 0.3), s.end ? 1 : 1 - seg(lt, s.d - 0.3, s.d));
        op(s.el, fade);
        stage.style.setProperty("--shake", (F.shake || 0).toFixed(1) + "px");
        if (F.wash && F.wash[1] > 0.001) { wash.style.background = F.wash[0]; op(wash, F.wash[1]); } else op(wash, 0);
        return s;
      },
      // the whole sound track, rendered offline: a mono WAV
      async audio(sr) {
        sr = sr || 32000;
        const c = new OfflineAudioContext(1, Math.ceil((dur + 1) * sr), sr), outN = chain(c);
        cues.forEach((q) => { try { SND[q.k](c, outN, q.t, q.a); } catch (e) {} });
        const buf = await c.startRendering(), d = buf.getChannelData(0), n = d.length, ab = new ArrayBuffer(44 + n * 2), dv = new DataView(ab);
        const s = (o2, str) => { for (let i = 0; i < str.length; i++) dv.setUint8(o2 + i, str.charCodeAt(i)); };
        s(0, "RIFF"); dv.setUint32(4, 36 + n * 2, true); s(8, "WAVE"); s(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, sr, true); dv.setUint32(28, sr * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); s(36, "data"); dv.setUint32(40, n * 2, true);
        for (let i = 0; i < n; i++) dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
        return ab;
      },
    };
    // warm the pictures, so nothing pops in late
    Object.values(ART).forEach((src) => { const i = new Image(); i.src = src; });
    return out;
  }

  // ---------- the player ----------
  const soundOff = () => { try { return localStorage.getItem("dp-sound") === "off"; } catch (e) { return false; } };
  const SPK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path class="w" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="x" d="M16 9l6 6M22 9l-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  // o: film options plus { now (skip the gate: the tap that opened it is the gesture), gate: { kicker, title, sub }, onAction(name) }
  function play(o) {
    const film1 = film(o);
    const box = document.createElement("div");
    box.id = "hr"; box.className = "hr"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "The Heist: the count");
    box.innerHTML = '<div class="hr-wash"></div><div class="hr-vig"></div><div class="hr-stage"></div><div class="hr-bar"><button type="button" class="hr-snd" aria-label="Sound on or off">' + SPK + '</button><button type="button" class="hr-skip">Skip</button></div>';
    document.body.appendChild(box);
    film1.mount(box);
    const stage = box.querySelector(".hr-stage");
    const fit = () => { const s = Math.min(innerWidth / W, innerHeight / H); stage.style.setProperty("--s", s.toFixed(4)); };
    fit(); addEventListener("resize", fit);
    let ctx = null, master = null, base = 0, raf = 0, t = 0, running = false, closed = false, muted = soundOff();
    box.classList.toggle("muted", muted);
    const clock = () => (ctx && !muted ? ctx.currentTime : performance.now() / 1000);
    function schedule(from) {
      if (!ctx || muted) return;
      if (master) { const g = master; try { g.gain.setTargetAtTime(0, ctx.currentTime, 0.03); } catch (e) {} setTimeout(() => { try { g.disconnect(); } catch (e) {} }, 400); }
      master = ctx.createGain(); master.connect(chain(ctx));
      film1.cues.forEach((q) => {
        if (q.t >= from - 0.001) { try { SND[q.k](ctx, master, base + q.t, q.a); } catch (e) {} }
        else if (q.a && q.a.d && q.t + q.a.d > from + 0.3 && (q.k === "drone" || q.k === "hum")) { try { SND[q.k](ctx, master, base + from, Object.assign({}, q.a, { d: q.t + q.a.d - from })); } catch (e) {} } // a bed already under way
      });
    }
    let started = false;
    function startAt(from) {
      if (!started) { started = true; if (o.onStart) { try { o.onStart(); } catch (e) {} } } // it counts as seen once it plays
      if (!ctx && !muted) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; } }
      if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
      base = clock() + 0.06 - from; t = from; running = true;
      schedule(from);
      box.querySelector(".hr-skip").hidden = false;
      cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }
    function loop() {
      if (closed) return;
      if (!box.isConnected) return close(true);
      t = Math.min(film1.dur, clock() - base);
      film1.seek(t);
      if (t >= film1.dur) { running = false; box.querySelector(".hr-skip").hidden = true; return; }
      raf = requestAnimationFrame(loop);
    }
    function skip() { const next = film1.acts.find((a) => a > t + 0.05); startAt(next != null ? next : film1.last); }
    function close(silent) {
      if (closed) return; closed = true; running = false; cancelAnimationFrame(raf); removeEventListener("resize", fit);
      if (ctx) { try { ctx.close(); } catch (e) {} }
      box.classList.add("out"); setTimeout(() => box.remove(), 300);
      if (!silent && o.onClose) o.onClose();
    }
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.classList.contains("hr-skip")) return skip();
      if (b.classList.contains("hr-snd")) {
        muted = !muted; try { localStorage.setItem("dp-sound", muted ? "off" : "on"); } catch (err) {} box.classList.toggle("muted", muted);
        if (!running) return;
        const now = t; if (master) { try { master.gain.value = 0; } catch (err) {} master = null; }
        if (!muted) startAt(now); else { base = performance.now() / 1000 - now; }
        return;
      }
      const act = b.getAttribute("data-hr");
      if (act === "watch") { box.querySelector(".hr-gate").remove(); return startAt(0); }
      if (act) { close(); if (o.onAction) o.onAction(act); }
    });
    box.addEventListener("keydown", (e) => { if (e.key === "Escape") { if (running) skip(); else close(); } });
    if (o.now) startAt(0);
    else {
      const g = o.gate || {};
      box.querySelector(".hr-skip").hidden = true;
      const gate = el(box, "hr-gate", '<div class="hr-gvault">' + VAULT + '</div><i class="hr-kick red">' + esc(g.kicker || "Game 3 · The Heist") + "</i><h1>" + esc(g.title || "The count is in") + "</h1><p>" + esc(g.sub || "Who got away, and who was caught") + '</p><button type="button" class="hr-btn" data-hr="watch">Watch</button><small>Sound on</small><button type="button" class="hr-link" data-hr="later">Later</button>');
      film1.seek(0); setTimeout(() => { const w = gate.querySelector("[data-hr=watch]"); if (w) w.focus(); }, 60);
    }
    return { close, film: film1, get t() { return t; } };
  }

  // ---------- the ledger ----------
  // Once The Heist is over: every thief of every crew, round by round, what they found, put in and kept, what they paid
  // as a bribe and what they took home. Anyone who kept diamonds from their crew in any round is marked a liar.
  function ledger(o) {
    const F = film(Object.assign({}, o, { act: "both" })).F, E = F.E, tr = E.truth || {}, br = E.bribes || {}, paid = E.paid || {}, bon = E.bonus || {};
    const S = sums(F), all = F.teams.flat();
    const marks = E.marks || {};
    const mark = (k) => (marks[k] === "liar" ? "liar" : marks[k] === "truth" ? "honest" : "none"); // only the GM says who lied
    const word = { liar: "Liar", honest: "Told the truth", none: "" };
    const liars = all.filter((k) => mark(k) === "liar").sort((a, b) => S[b].kept - S[a].kept), honest = all.filter((k) => mark(k) === "honest");
    const chip = (k) => '<span class="hl-chip' + (k === F.you ? " me" : "") + '">' + F.face(k) + "<b>" + F.nm(k) + "</b>" + (mark(k) === "liar" ? "<small>" + S[k].kept + "</small>" : "") + "</span>";
    const money = (k) => {
      const bits = [];
      if (k === E.arrested) bits.push('<span class="bad">Arrested · greediest pocket ' + GEM + (E.pockets[k] || 0) + "</span>");
      else if (k === E.loser) bits.push('<span class="bad">Eliminated · ' + (E.loserBy === "gm" ? "the Game Master’s call" : "smallest bribe") + " · paid " + GEM + (br[k] || 0) + "</span>");
      else if (E.bribers.includes(k)) bits.push("Caught · paid a bribe of " + GEM + "<b>" + (br[k] || 0) + "</b>");
      else bits.push('<span class="good">Got away</span>');
      if (paid[k] != null) bits.push("Took home " + COINI + "<b>" + paid[k] + "</b>" + (bon[k] ? " (bonus +" + bon[k] + ")" : ""));
      return bits.join('<i class="hl-dot">·</i>');
    };
    const tile = (rd, c, team) => {
      const [cls, label] = verdict(rd), vc = rd && rd.col ? VAULT_OF[rd.col] : ["#555", "No vault"], f = rd ? rd.found || 0 : 0, g = rd ? rd.gave || 0 : 0, kk = rd ? rd.kept || 0 : 0;
      return '<div class="hl-r ' + cls + '"><i style="--vc:' + vc[0] + '">R' + (c + 1) + " · " + vc[1] + "</i><b>" + GEM + f + '</b><span class="hl-split" style="--tc:' + team.color + '"><i style="width:' + (f ? (100 * g / f).toFixed(1) : 0) + '%"></i><u style="width:' + (f ? (100 * kk / f).toFixed(1) : 0) + '%"></u></span><small>' + (f ? g + " in · " + kk + " kept" : "found nothing") + "</small><em>" + label + "</em></div>";
    };
    const teamsHTML = E.order.map((ti, rk) => {
      const team = TEAMS[ti], crew = F.teams[ti], kept = crew.reduce((a, k) => a + S[k].kept, 0);
      return '<section class="hl-team" data-team="' + ti + '" style="--tc:' + team.color + '"><header><b>' + ["1st", "2nd", "3rd", "4th"][rk] + "</b><h3>" + team.name + "</h3><em>" + (rk < 2 ? "Got away" : "Caught") + '</em><span><img src="' + ART.sack + '" alt="">' + E.bags[ti] + '<i>kept back ' + kept + "</i></span></header>" +
        crew.map((k) => { const m = mark(k), s2 = S[k]; return '<article class="hl-p ' + m + (k === F.you ? " me" : "") + '" data-mark="' + m + '"><div class="hl-who"><span class="hl-face">' + F.face(k) + "</span><div><b>" + F.nm(k) + "</b>" + (word[m] ? '<em class="hl-badge ' + m + '">' + word[m] + "</em>" : "") + '<small>found ' + s2.found + " · put in " + s2.gave + " · kept <u>" + s2.kept + "</u></small></div></div>" +
          '<div class="hl-rounds">' + [0, 1, 2].map((c) => tile((tr[k] || [])[c], c, team)).join("") + '</div><p class="hl-money">' + money(k) + "</p></article>"; }).join("") + "</section>";
    }).join("");
    const box = document.createElement("div");
    box.id = "hl"; box.className = "hl"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "The Heist ledger");
    box.innerHTML = '<div class="hl-top"><div><i>Game 3 · The Heist</i><h2>The ledger</h2></div><button type="button" class="hl-x" aria-label="Close">✕</button></div><div class="hl-body">' +
      (o.pop ? '<div class="hl-new"><b>New</b><p>Who lied to their crew? Every player’s three rounds are in here.<br>It stays beside your messages.</p></div>' : "") +
      '<p class="hl-key"><em class="hl-badge liar">Liar</em> told their crew one thing in the team chat and did another. <em class="hl-badge honest">Told the truth</em> did what they said, even if that was keeping some. The Game Master read the chats.</p>' +
      (liars.length || honest.length ? '<div class="hl-sum"><h4>Liars <b>' + liars.length + "</b></h4><div>" + (liars.map(chip).join("") || "<p>Nobody lied.</p>") + "</div>" + (honest.length ? '<h4 class="ok">Told the truth <b>' + honest.length + "</b></h4><div>" + honest.map(chip).join("") + "</div>" : "") + "</div>"
        : '<div class="hl-sum"><p>The Game Master is still reading the team chats. Liars will be named here.</p></div>') +
      '<div class="hl-filter" role="group" aria-label="Show"><button type="button" class="on" data-f="all">All teams</button>' + E.order.map((ti) => '<button type="button" data-f="t' + ti + '" style="--tc:' + TEAMS[ti].color + '">' + TEAMS[ti].short + "</button>").join("") + '<button type="button" data-f="liars">Liars only</button></div>' +
      teamsHTML + '<p class="hl-foot">Round by round: the vault opened, what was found, what went in the crew’s bag and what was kept.</p></div>';
    document.body.appendChild(box);
    const close = () => { box.remove(); removeEventListener("keydown", key); if (o.onClose) o.onClose(); };
    const key = (e) => { if (e.key === "Escape") close(); };
    addEventListener("keydown", key);
    box.addEventListener("click", (e) => {
      if (e.target.closest(".hl-x")) return close();
      const b = e.target.closest("[data-f]"); if (!b) return;
      box.querySelectorAll("[data-f]").forEach((x) => x.classList.toggle("on", x === b));
      const f = b.getAttribute("data-f");
      box.querySelectorAll(".hl-team").forEach((t) => { t.hidden = f[0] === "t" && t.getAttribute("data-team") !== f.slice(1); });
      box.querySelectorAll(".hl-p").forEach((p2) => { p2.hidden = f === "liars" && p2.getAttribute("data-mark") !== "liar"; });
      box.querySelectorAll(".hl-team").forEach((t) => { if (f === "liars") t.hidden = !t.querySelector('.hl-p[data-mark="liar"]'); });
    });
    box.querySelector(".hl-x").focus();
    return { close };
  }

  root.DP_HEIST_REVEAL = { play, film, ledger, TEAMS };
})(window);
