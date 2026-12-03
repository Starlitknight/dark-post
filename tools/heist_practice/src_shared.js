  // ---------- sound ----------
  let AC = null;
  function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } return AC; }
  function tone(f, d, type, v, f2, delay) {
    const c = ac(); if (!c) return;
    const t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v || 0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + 0.02);
  }
  function noise(d, v) {
    const c = ac(); if (!c) return;
    const b = c.createBuffer(1, Math.floor(c.sampleRate * d), c.sampleRate), a = b.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length);
    const s = c.createBufferSource(), g = c.createGain(); g.gain.value = v || 0.2; s.buffer = b; s.connect(g); g.connect(c.destination); s.start();
  }
  const SFX = {
    step() { tone(140, 0.06, "triangle", 0.05); }, bump() { tone(80, 0.12, "square", 0.04); },
    light() { tone(300, 0.35, "sine", 0.05, 900); }, shot() { noise(0.18, 0.35); tone(120, 0.15, "square", 0.05, 50); },
    alarm() { for (let i = 0; i < 4; i++) tone(i % 2 ? 660 : 880, 0.16, "square", 0.035, null, i * 0.17); },
    caught() { tone(220, 0.5, "sawtooth", 0.06, 55); }, pick() { tone(880, 0.15, "sine", 0.06); tone(1320, 0.3, "sine", 0.05, null, 0.12); },
    listen() { tone(500, 0.2, "sine", 0.03, 520); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, "sine", 0.06, null, i * 0.12)); },
  };
  const sfx = (n) => { try { if (store.get("dp-sound") !== "off") SFX[n](); } catch (e) {} };
  const ell = (x, y, rx, ry) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
  const disguise = (t) => // in the figure's own head coordinates (eyes at 44,57.8 and 77.5,56.3)
    `<path d="M99 50q10 -1 15 -8q2 8 -6 12q9 2 11 11q-9 -1 -18 -8z" fill="#17151c" stroke="#050507" stroke-width="1.3"/>` +
    `<path d="M18 47Q60 37 102 45L103 66Q60 59 17 69Z${ell(44, 57.6, 9, 8)}${ell(77.5, 56.2, 9, 8)}" fill="#17151c" fill-rule="evenodd" stroke="#050507" stroke-width="1.5"/>` +
    `<path d="M25 49Q60 41 96 47" stroke="#4a4654" stroke-width="1.8" fill="none" stroke-linecap="round"/>` +
    `<path d="M16 41Q13 2 60 -1Q107 2 104 41Z" fill="${t.hat}" stroke="#0c0b10" stroke-width="1.6"/>` +
    [-30, -18, -6, 6, 18, 30].map((d) => `<path d="M${60 + d * 1.25} 36Q${60 + d * 1.1} 16 ${60 + d * 0.55} 2" stroke="#000" stroke-opacity=".22" stroke-width="2.2" fill="none"/>`).join("") +
    `<path d="M28 12Q44 2 60 2" stroke="#fff" stroke-opacity=".18" stroke-width="2.4" fill="none" stroke-linecap="round"/>` +
    `<rect x="12" y="30" width="96" height="16" rx="8" fill="${t.cuff}" stroke="#0c0b10" stroke-width="1.5"/>` +
    Array.from({ length: 15 }, (_, i) => `<path d="M${19 + i * 5.9} 33v10" stroke="#000" stroke-opacity=".25" stroke-width="2"/>`).join("") +
    `<circle cx="60" cy="-3" r="9.5" fill="${t.color}" stroke="#0c0b10" stroke-width="1.5"/><circle cx="57" cy="-6" r="3" fill="#fff" opacity=".35"/>`;
  const PRESET_OF = [14, 1, 19, 4, 22, 9, 13, 6, 20, 11, 16, 2];
  const COP_CAP = // a peaked cap in the figure's own head coordinates: navy crown, black band, gold badge, shiny visor
    `<g transform="translate(0 -9)"><path d="M8 33Q10 6 60 2Q110 6 112 33Q104 41 60 41Q16 41 8 33Z" fill="#1d2b4f" stroke="#070a12" stroke-width="1.6"/>` +
    `<path d="M22 18Q60 4 98 18" stroke="#fff" stroke-opacity=".16" stroke-width="3" fill="none" stroke-linecap="round"/>` +
    `<path d="M16 34Q60 44 104 34L104 46Q60 55 16 46Z" fill="#0b0f1a" stroke="#070a12" stroke-width="1.2"/><path d="M18 40Q60 49 102 40" stroke="#e8e4da" stroke-opacity=".55" stroke-width="1.6" fill="none" stroke-dasharray="4 3"/>` +
    `<path d="M60 14l8 4v8q0 7 -8 11q-8 -4 -8 -11v-8Z" fill="#e2b84a" stroke="#6b4c12" stroke-width="1.2"/><circle cx="60" cy="24" r="3.2" fill="#fff3c4"/>` +
    `<path d="M24 46Q60 60 96 46Q92 58 60 62Q28 58 24 46Z" fill="#05070c" stroke="#000"/><path d="M36 52Q60 58 84 52" stroke="#fff" stroke-opacity=".25" stroke-width="1.6" fill="none"/></g>`;
  const COPS = [[2, 1], [4, 3], [1, 0], [3, 2]].map(([sk, hr]) => AV.sprite({ s: sk, h: hr, c: 0, e: 1, m: 1, x: 0, o: 3, t: 0 }, null).replace(/<\/g><\/g><\/svg>$/, COP_CAP + "</g></g></svg>"));
