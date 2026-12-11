// Every sound is synthesized: no files to load.
const SFX = (function () {
  let ctx = null, out = null, on = true, noiseBuf = null, snoreNode = null;
  try { on = localStorage.getItem("dh-sound") !== "off"; } catch (e) {}
  function init() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    out = ctx.createGain(); out.gain.value = on ? 0.9 : 0; out.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
  }
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function osc(type, f, d, peak, f2, delay, a) {
    if (!ctx) return; const t = ctx.currentTime + (delay || 0), o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + (a || 0.005) + d);
    env(g, t, a || 0.005, peak, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.1);
  }
  function hiss(d, peak, type, f, f2, q, delay, a) {
    if (!ctx) return; const t = ctx.currentTime + (delay || 0), s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; fl.type = type || "bandpass"; fl.frequency.setValueAtTime(f || 1000, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d); fl.Q.value = q || 0.8;
    env(g, t, a || 0.004, peak, d); s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + d + 0.1);
  }
  const P = {
    tap() { osc("triangle", 660, 0.05, 0.05); },
    coin(n) { n = Math.min(8, n || 3); for (let i = 0; i < n; i++) { const f = 1800 + Math.random() * 1400; osc("sine", f, 0.18, 0.08, null, i * 0.045); osc("sine", f * 2.76, 0.1, 0.025, null, i * 0.045); } },
    creep() { hiss(0.25, 0.05, "bandpass", 2500, 1200, 2); },
    beat(k) { const v = 0.25 + 0.4 * (k || 0); osc("sine", 90, 0.18, v, 40); osc("sine", 80, 0.2, v * 0.8, 36, 0.2); },
    snore() { hiss(1.6, 0.05, "lowpass", 300, 700, 1, 0, 0.8); osc("sawtooth", 55, 1.4, 0.015, 48, 0, 0.7); },
    grumble() { osc("sawtooth", 48, 0.7, 0.05, 40, 0, 0.1); hiss(0.6, 0.06, "lowpass", 200, 120, 1); },
    roar() { osc("sawtooth", 120, 1.4, 0.18, 45, 0, 0.08); osc("square", 82, 1.2, 0.08, 38, 0.05, 0.1); hiss(1.5, 0.35, "lowpass", 3000, 200, 0.7, 0.05, 0.1); hiss(1.2, 0.2, "bandpass", 900, 300, 1.2, 0.3, 0.2); },
    jackpot() { [523, 659, 784, 1047, 1319].forEach((f, i) => { osc("triangle", f, 0.5, 0.09, null, i * 0.09); osc("sine", f * 2, 0.3, 0.03, null, i * 0.09); }); },
    bank() { for (let i = 0; i < 14; i++) { const f = 1500 + Math.random() * 1800; osc("sine", f, 0.16, 0.06, null, i * 0.06 + Math.random() * 0.02); } osc("triangle", 392, 0.6, 0.07, null, 0.1); osc("triangle", 523, 0.8, 0.07, null, 0.3); },
    perk() { [392, 523, 659].forEach((f, i) => osc("triangle", f, 0.4, 0.08, null, i * 0.07)); },
    hum() { [392, 349, 330, 294].forEach((f, i) => osc("sine", f, 0.35, 0.07, null, i * 0.28, 0.05)); },
    win() { [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => osc("triangle", f, 0.45, 0.1, null, i * 0.14)); },
    lose() { [330, 294, 262, 196].forEach((f, i) => osc("triangle", f, 0.6, 0.08, null, i * 0.25)); },
    close() { osc("sawtooth", 70, 0.9, 0.12, 42, 0, 0.06); hiss(0.9, 0.16, "lowpass", 500, 150, 1, 0, 0.1); osc("sine", 55, 0.8, 0.2, 35, 0.05); },
    unlock() { [523, 659, 784, 1047].forEach((f, i) => { osc("triangle", f, 0.6, 0.09, null, i * 0.08); osc("sine", f * 1.5, 0.4, 0.03, null, i * 0.08 + 0.04); }); hiss(0.8, 0.05, "highpass", 4000, 8000, 0.7, 0.1, 0.2); },
    breath(k) { hiss(1.4, 0.03 + 0.05 * (k || 0), "lowpass", 260, 520, 1, 0, 0.7); },
    whoosh() { hiss(0.5, 0.12, "bandpass", 400, 2400, 1.2, 0, 0.15); },
  };
  return {
    init, play(n, a) { if (!on || !ctx) return; try { P[n](a); } catch (e) {} },
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem("dh-sound", on ? "on" : "off"); } catch (e) {} if (out) out.gain.value = on ? 0.9 : 0; return on; },
  };
})();
