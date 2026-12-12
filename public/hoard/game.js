// Dark Post · Game 6, Dragon Hoard: practice against bots. Everything runs in the player's browser and counts for nothing.
{
window.ROBBER=(function(){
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
  
return { disguise, ell };})();

// The thieves: Dark Post's own players, in the heist game's beanie and mask (same art as the live game).
const THIEF = (function () {
  const AV = window.DP_AVATAR;
  const TEAM = [
    { color: "#E0B040", hat: "#6b5214", cuff: "#8a6c22" }, { color: "#35C2B0", hat: "#155b53", cuff: "#1f7a70" },
    { color: "#A98BEA", hat: "#3e2d6b", cuff: "#55408f" }, { color: "#FF7A5C", hat: "#6b2a1c", cuff: "#8f3a28" },
    { color: "#6FA8FF", hat: "#1f3d6b", cuff: "#2a548f" }, { color: "#E46A9A", hat: "#6b1f3e", cuff: "#8f2a55" },
  ];
  const LOOK = [14, 1, 19, 4, 22, 9];
  const memo = {};
  const sprite = (i) => memo[i] || (memo[i] = AV.sprite(AV.PRESETS[LOOK[i % 6]], null).replace(/<\/g><\/g><\/svg>$/, ROBBER.disguise(TEAM[i % 6]) + "</g></g></svg>"));
  // a thief standing with feet at (x, y), h tall
  function at(i, x, y, h, o) {
    o = o || {};
    const w = (h * 72) / 124, f = (n) => Math.round(n * 10) / 10;
    const svg = sprite(i).replace('<svg viewBox="0 0 72 124" class="sprite" aria-hidden="true">', '<svg x="' + f(x - w / 2) + '" y="' + f(y - h * 0.955) + '" width="' + f(w) + '" height="' + f(h) + '" viewBox="0 0 72 124" overflow="visible">');
    const flip = o.flip ? ' transform="translate(' + f(2 * x) + ' 0) scale(-1 1)"' : "";
    return '<g class="th' + (o.cls ? " " + o.cls : "") + '"' + (o.id ? ' id="' + o.id + '"' : "") + "><g" + flip + ">" + svg + "</g>" + (o.extra || "") + "</g>";
  }
  // the player's own Dark Post figure, in the thieves' beanie and mask
  function mine(i, look) { try { memo[i] = AV.sprite(look, null).replace(/<\/g><\/g><\/svg>$/, ROBBER.disguise(TEAM[i % 6]) + "</g></g></svg>"); } catch (e) {} }
  return { at, TEAM, sprite, mine };
})();

// The painted pieces from the Ignis asset pack.
const ICON = (function () {
  const img = (src, s, alt, cls) => '<img src="art/' + src + '.webp" width="' + s + '" height="' + s + '" alt="' + (alt || "") + '"' + (cls ? ' class="' + cls + '"' : "") + ' draggable="false">';
  const heart = (full, s) => img(full ? "heart" : "heart-empty", s, full ? "heart" : "lost heart");
  const dbl = (on, s) => img("token2x", s, "Double");
  const coinI = (s) => img("coin", s, "");
  const sackFor = (n) => (n >= 28 ? "sack-bulging" : n >= 12 ? "sack-half-full" : "sack-nearly-empty");
  const sackI = (s, n) => img(n == null ? "sack-half-full" : sackFor(n), s, "sack");
  const stack = (s) => img("coins", s, "");
  const menu = '<svg width="18" height="18" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16" stroke="#FFE39A" stroke-width="2.4" stroke-linecap="round"/></svg>';
  const treasure = (k, s) => img("t-" + k, s, k);
  const perk = (id) => img("perk-" + id, 256, id);
  return { heart, dbl, coinI, sackI, sackFor, stack, menu, treasure, perk, img };
})();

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

window.ICON = ICON; window.SFX = SFX; window.THIEF = THIEF;
// Dragon Hoard: Three Dragons. Rob Ignis, Rimehorn and Vesperax in the fewest nights; five bot thieves race you.
(function () {
  "use strict";
  const X = window.DP_HOARD;
  const $ = (s) => document.querySelector(s);
  const app = $("#app");
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
  };
  const KEY = { save: "dh9-save", how: "dh9-how", best: "dh9-best" };
  const ov = (id, on) => $("#" + id).classList.toggle("on", !!on);
  const FULL = ["title", "intro", "robbed", "pick", "end", "menu", "how", "best", "prof"];
  const vib = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const pick1 = (a) => a[Math.floor(Math.random() * a.length)];
  let T = null, stage = "", busy = false, mood = "", look = "";
  // REAL: the scored run. The server rolls every die and sends only what a player may see: his face, the eclipse, a tingle.
  const Q = new URLSearchParams(location.search), TESTER = Q.get("tester") === "1";
  // PUB: the public page (/dragon). Anyone plays with just a name; runs are rolled on the server and go on the world board
  const PUB = Q.get("play") === "1", PKEY = "dh-pub";
  const pubMe = () => { try { const m = JSON.parse(localStorage.getItem(PKEY) || "null"); return m && m.token && m.name ? m : null; } catch (e) { return null; } };
  const pubSet = (m) => { try { if (m) localStorage.setItem(PKEY, JSON.stringify(m)); else localStorage.removeItem(PKEY); } catch (e) {} };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  let REAL = false, SEQ = 0, VIEW = null;
  const save = () => { if (T && !T.result && !REAL) store.set(KEY.save, { T, stage }); };
  async function api(method, path, body) {
    const h = { "Content-Type": "application/json" }; if (TESTER) h["X-Tester"] = "1";
    if (PUB) { const m = pubMe(); if (m) h["X-Pub-Token"] = m.token; }
    const r = await fetch(path, { method, headers: h, credentials: "same-origin", body: body ? JSON.stringify(body) : undefined });
    let j = null; try { j = await r.json(); } catch (e) {}
    if (!r.ok) { const e = new Error((j && j.error) || "Something went wrong. Try again."); e.data = j; throw e; }
    return j;
  }
  function useView(v) { VIEW = v; if (v && v.me) { T = v.me; SEQ = v.seq || 0; } }
  async function remote(a, extra) {
    try { const j = await api("POST", PUB ? "/api/pub/act" : "/api/hoard/act", Object.assign({ a, seq: SEQ }, extra || {})); useView(j.view); return j.r || {}; }
    catch (e) { if (e.data && e.data.view) useView(e.data.view); toast(e.message); throw e; }
  }
  // what the page may know of the dragon: in practice it asks the rules; in the real run it reads what the server sent
  const F = {
    face: (t) => (REAL ? (t.N ? t.N.face || 0 : 0) : X.face(t)),
    flare: (t) => (REAL ? !!(t.N && t.N.flare) : X.flare(t)),
    tingle: (t, m) => (REAL ? !!(t.N && t.N.tingle && t.N.tingle[m]) && X.canMove(t, m) : X.tingle(t, m)),
    offers: (t) => (REAL ? t.offers || [] : X.offers(t)),
  };
  // practice games are reported to the GameMaster (start, and how each one went); they count for nothing
  const report = (b) => { if (REAL || PUB) return; try { const h = { "Content-Type": "application/json" }; if (TESTER) h["X-Tester"] = "1"; fetch("/api/hoard/practice", { method: "POST", headers: h, credentials: "same-origin", body: JSON.stringify(b) }).catch(() => {}); } catch (e) {} };
  const PS = () => (T.ps || (T.ps = { grabs: 0, near: 0, wakes: 0, hums: 0, nl: [] }));
  const psNight = () => { const a = PS().nl; return a[a.length - 1]; };

  // ---------- the three dragons, as the page shows them ----------
  const YOU = 2;
  let FUN = false; // a player who is out of the game plays for fun
  try { const pr = JSON.parse(sessionStorage.getItem("dpHoardPractice") || "null"); if (pr && pr.avatar) THIEF.mine(YOU, pr.avatar); FUN = !!(pr && pr.fun); } catch (e) {}
  const RIVALS = [{ name: "P1", style: "careful", i: 0 }, { name: "P3", style: "bold", i: 1 }, { name: "P4", style: "jeweller", i: 3 }, { name: "P5", style: "steady", i: 4 }, { name: "P6", style: "sly", i: 5 }];
  const LOOKS = ["sleep", "stir", "restless", "growl"];
  const D = {
    ignis: { col: "#FF8A6A", glow: "#FF3A1A", flash: "#FF8A2A", doom: "fire", verb: "wakes", face: "50% 46%",
      sleep: ["He sleeps like a stone.", "Slow, heavy breaths.", "His ear twitches at the wind.", "Restless dreams. Tread softly."],
      tells: [["Snoring softly.", "A sleepy smile.", "Slow, heavy breaths."], ["His ear twitches.", "A frown in his sleep.", "He shifts on the gold."], ["He snorts.", "Puffs from his nose.", "One eye squeezes."], ["Smoke curls up.", "Teeth bared.", "A low growl."]],
      caught: "Your sack falls into the fire.", trait: ["The first dragon"], line: "The easiest of the three. Start here and get a feel for the game." },
    rimehorn: { col: "#8FE6FF", glow: "#7FE3FF", flash: "#CFF6FF", doom: "ice", verb: "wakes", face: "40% 44%",
      sleep: ["Snoring under the aurora.", "Slow, frozen breaths.", "Frost crackles on his whiskers.", "He tosses on the ice."],
      tells: [["Snoring under the aurora.", "Frost on his whiskers.", "Slow, frozen breaths."], ["A puff of frosty breath.", "His nose wrinkles.", "Ice creaks under him."], ["His ears flick.", "Frost creeps across the gold.", "Cold mist from his nose."], ["Ice spikes rise on his back.", "Fangs. Frost everywhere.", "The air turns bitter."]],
      caught: "Your sack freezes solid.", trait: ["Remembers"], line: "Twice the gold, and he wakes more easily. A loud night means he sleeps lightly the next night." },
    vesperax: { col: "#D9A6FF", glow: "#B266FF", flash: "#C48CFF", doom: "void", verb: "wakes", face: "42% 40%",
      sleep: ["Still as the ruins.", "A faint purple glow.", "His crest glints in the dark.", "The gold won't stay still."],
      tells: [["Still as the ruins.", "A faint purple glow.", "Silent. Too silent."], ["His eyes flicker under the lids.", "A coin drifts up, and falls.", "His crest glints."], ["Coins circle his horns.", "He hums in his sleep.", "The gold starts to float."], ["Gems rise around him.", "Teeth. The gold spins.", "The ruins hum."]],
      caught: "The void swallows your sack.", trait: ["The last dragon"], line: "4 times the gold, and he wakes the easiest of all. He has a trick of his own." },
  };
  const dragon = () => X.dragon(T);
  const DD = () => D[dragon().id];
  const artOf = (d, m) => "art/" + d.look + "-" + m + ".webp";
  const ord = (n) => n + (["th", "st", "nd", "rd"][(n % 100 - 20) % 10] || ["th", "st", "nd", "rd"][n % 100] || "th");
  const ROMAN = ["", "I", "II", "III"];

  // ---------- the lair ----------
  // two shapes of lair: the tall painting on phones, and on a computer the wide one, where the dragon is a layer of
  // his own (cut out against the empty lair) so he can breathe, twitch and flinch on a still background
  let IW = 1080, IH = 1920, FEET = 1356, TH = 230, MEX = 520, FLX = 550, WIDE = false, TWINKLES;
  const T_TALL = [[0.2, 0.55], [0.36, 0.62], [0.78, 0.5], [0.88, 0.6], [0.55, 0.64], [0.12, 0.64], [0.66, 0.58]];
  const T_WIDE = [[0.14, 0.62], [0.27, 0.66], [0.72, 0.58], [0.86, 0.64], [0.58, 0.7], [0.08, 0.68], [0.66, 0.66]];
  const WBOX = {"lair-sleep":[538,206,838,618],"lair-stir":[539,217,836,607],"lair-restless":[536,217,841,634],"lair-growl":[151,110,1544,714],"lair-awake":[194,136,1499,679],"rime-sleep":[551,148,885,621],"rime-stir":[551,146,879,621],"rime-restless":[457,148,979,618],"rime-growl":[17,90,1886,727],"rime-awake":[271,46,1393,747],"vesperax-sleep":[523,216,884,529],"vesperax-stir":[506,217,900,526],"vesperax-restless":[437,162,968,583],"vesperax-growl":[460,169,994,608],"vesperax-awake":[17,17,1886,781]};
  function useGeo() {
    WIDE = PUB && document.body.classList.contains("desk");
    [IW, IH, FEET, TH, MEX, FLX] = WIDE ? [1920, 1080, 905, 215, 205, 960] : [1080, 1920, 1356, 230, 520, 550];
    TWINKLES = WIDE ? T_WIDE : T_TALL;
  }
  useGeo();
  let twitchT = 0;
  function idleTwitch() {
    clearTimeout(twitchT);
    twitchT = setTimeout(() => {
      const t = $("#twitch");
      if (t && WIDE && ["sleep", "stir", "restless"].includes(mood)) { t.classList.remove("tw1", "tw2"); void t.offsetWidth; t.classList.add(Math.random() < 0.5 ? "tw1" : "tw2"); }
      idleTwitch();
    }, (mood === "restless" ? 1800 : mood === "stir" ? 3200 : 5200) * (0.6 + Math.random() * 0.8));
  }
  function buildScene() {
    const d = dragon();
    useGeo();
    look = d.look;
    const dd = D[d.id];
    app.style.setProperty("--dc", dd.col); app.style.setProperty("--glow", dd.glow); app.style.setProperty("--fl", dd.flash);
    const layer = (m) => { const b = WBOX[d.look + "-" + m]; return '<img class="m dl" data-m="' + m + '" src="art/w-' + d.look + "-" + m + '.webp" alt="" draggable="false" style="left:' + (b[0] / 19.2).toFixed(3) + "%;top:" + (b[1] / 10.8).toFixed(3) + "%;width:" + (b[2] / 19.2).toFixed(3) + "%;height:" + (b[3] / 10.8).toFixed(3) + '%">'; };
    let depth = "", front = "";
    if (WIDE) {
      // light and air: the sky's own light, a glow off the hoard, a shadow where he lies, drifting motes at two depths
      const b = WBOX[d.look + "-sleep"], cx = (b[0] + b[2] / 2) / 19.2, base = (b[1] + b[3]) / 10.8, top = b[1] / 10.8;
      const mote = (i, near) => '<i style="left:' + ((i * 61 + (near ? 13 : 29)) % 100) + "%;--d:" + (near ? 9 + (i % 5) * 2 : 14 + (i % 7) * 2) + "s;--w:-" + ((i * 2.3) % 14).toFixed(1) + "s;--s:" + (near ? 5 + (i % 3) * 3 : 2 + (i % 3)) + 'px"></i>';
      depth = '<div class="skylight ' + d.look + '"></div><div class="pool" style="left:' + (cx - 26) + "%;width:52%;top:" + (top + 4) + "%;height:" + (base - top + 6) + '%"></div>' +
        '<div class="motes far ' + d.look + '">' + Array.from({ length: 22 }, (_, i) => mote(i, false)).join("") + "</div>" +
        '<div class="lie" style="left:' + (cx - 24) + "%;width:48%;top:" + (base - 7) + '%;height:10%"></div>';
      front = '<div class="motes near ' + d.look + '">' + Array.from({ length: 9 }, (_, i) => mote(i, true)).join("") + '</div><div class="grade" id="grade"></div><div class="vig"></div>';
    }
    $("#scene").innerHTML = '<div class="frame" id="frame"><div class="imgbox' + (WIDE ? " wide" : "") + '" id="imgbox">' + (WIDE ? '<img class="bg" src="art/w-' + d.look + '-bg.jpg" alt="" draggable="false">' + depth : "") + '<div class="breath" id="breath"><div class="twitch" id="twitch">' +
      LOOKS.concat("awake").map((m) => (WIDE ? layer(m) : '<img class="m" data-m="' + m + '" src="' + artOf(d, m) + '" alt="" draggable="false">')).join("") +
      '</div><div class="redglow" id="redglow"></div></div>' + (WIDE ? '<div class="floor"></div>' + front : "") + TWINKLES.map(([x, y], i) => '<i class="tw" style="left:' + x * 100 + "%;top:" + y * 100 + "%;animation-delay:" + i * 0.45 + 's"></i>').join("") +
      '<svg class="over" id="over" viewBox="0 0 ' + IW + " " + IH + '" preserveAspectRatio="none"></svg></div></div><div class="flash" id="flash"></div>';
    mood = ""; idleTwitch();
  }
  // the eclipse in Vesperax's sky, which flares whenever he is truly growling
  const FLARE = () => { const [x, y, r, k] = WIDE ? [960, 117, 125, 50] : [550, 340, 150, 62]; return '<defs><radialGradient id="flg"><stop offset=".3" stop-color="#F3D9FF"/><stop offset=".55" stop-color="#B266FF" stop-opacity=".8"/><stop offset="1" stop-color="#B266FF" stop-opacity="0"/></radialGradient></defs><g class="flare" id="flare"><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="url(#flg)"/><circle cx="' + x + '" cy="' + y + '" r="' + k + '" fill="#05081a"/></g>'; };
  function crew(o) {
    o = o || {};
    let h = dragon().flavour === "liar" ? FLARE() : "";
    if (o.none) return h;
    if (WIDE) h += '<ellipse cx="' + MEX + '" cy="' + (FEET + 4) + '" rx="' + TH * 0.3 + '" ry="' + TH * 0.06 + '" fill="#000" opacity=".5" filter="url(#soft)"/><defs><filter id="soft" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="7"/></filter></defs>';
    h += THIEF.at(YOU, MEX, FEET, TH, { cls: "me" + (o.reach ? " reach" : ""), id: "me", extra: o.crown ? '<path d="M' + (MEX - 30) + " " + (FEET - 212) + "l-7 -34 21 18 16 -28 16 28 21 -18 -7 34z" + '" fill="#EDB93B" stroke="#1B1436" stroke-width="4" stroke-linejoin="round"/>' : "" });
    return h + '<g id="fx"></g>';
  }
  function scene(m, o) {
    if (!$("#imgbox") || look !== dragon().look) buildScene();
    $("#over").innerHTML = crew(o);
    showMood(m, o && o.fast);
    fit(); flare();
  }
  function showMood(m, fast, slow) {
    document.querySelectorAll("#breath img.m").forEach((im) => { im.classList.toggle("fast", !!fast); im.classList.toggle("slow", !!slow); im.classList.toggle("on", im.dataset.m === m); });
    const br = $("#breath"); br.style.setProperty("--br", { sleep: "4.6s", stir: "3.4s", restless: "2.4s", growl: "1.4s", awake: "1s" }[m] || "4s"); br.classList.toggle("shiver", m === "growl");
    $("#redglow").style.opacity = m === "growl" ? 0.3 : m === "restless" ? 0.12 : 0;
    const ib = $("#imgbox"); if (ib) ib.dataset.mood = m;
    mood = m;
  }
  const flare = () => { const f = $("#flare"); if (f) f.classList.toggle("on", !!(T && T.N && !T.N.ended && F.flare(T))); };
  let PANEL = 160;
  function fit() {
    const box = $("#imgbox"); if (!box) return;
    const fr = $("#frame"), W = app.clientWidth, H = app.clientHeight;
    if (WIDE) {
      // cover the window; if it is wider than the painting, crop more sky than floor so the thief keeps his feet
      const s = Math.max(W / IW, H / IH), bw = IW * s, bh = IH * s, top = Math.round((H - bh) * 0.6), left = Math.round((W - bw) / 2);
      Object.assign(fr.style, { left: "0px", top: "0px", width: W + "px", height: H + "px" });
      Object.assign(box.style, { left: left + "px", top: top + "px", width: bw + "px", height: bh + "px" });
      box.classList.remove("fadetop"); return;
    }
    if (app.classList.contains("titleon")) {
      const m = 12, room = app.classList.contains("pubnew") ? (PUB ? 252 : 316) : app.classList.contains("realoffer") ? (PUB ? 190 : 250) : 158, fh = H - m - room;
      const s = Math.min((W - m * 2) / IW, fh / 1440), fw = IW * s, fl = (W - fw) / 2, it = Math.max(0, fh - 1440 * s);
      Object.assign(fr.style, { left: fl + "px", top: m + "px", width: fw + "px", height: fh + "px" });
      Object.assign(box.style, { left: "0px", top: it + "px", width: fw + "px", height: IH * s + "px" });
      const t = $("#title"); t.style.setProperty("--room", room + "px"); t.style.setProperty("--fl", fl + "px"); t.style.setProperty("--fw", fw + "px"); t.style.setProperty("--ft", m + "px"); t.style.setProperty("--fh", fh + "px"); t.style.setProperty("--k", Math.min(1.25, fw / 366));
      box.classList.toggle("fadetop", it > 0); return;
    }
    // The painting fills the width. Its bottom edge (just under the thief's feet) sits on the hands; if there is
    // not room for all of it, empty sky is cropped from the top first (never above Vesperax's eclipse), and only
    // then does it shrink. Spare height becomes more night sky.
    const top = 58, bottom = PANEL + 8, m = 6, BOT = 1410, MINTOP = 230;
    const fh = H - top - bottom, s = Math.min((W - m * 2) / IW, fh / (BOT - MINTOP)), fw = IW * s, fl = (W - fw) / 2, it = fh - BOT * s;
    Object.assign(fr.style, { left: fl + "px", top: top + "px", width: fw + "px", height: fh + "px" });
    Object.assign(box.style, { left: "0px", top: it + "px", width: fw + "px", height: IH * s + "px" });
    box.classList.toggle("fadetop", it > 0);
  }
  window.addEventListener("resize", fit);
  function sizePanel() { PANEL = $("#panel").offsetHeight + 2; fit(); }
  function setMood(m, slow) {
    if (!$("#imgbox") || m === mood) return;
    const up = LOOKS.indexOf(m) > LOOKS.indexOf(mood);
    showMood(m, false, slow);
    if (up) { SFX.play("grumble"); jolt(); }
  }
  function jolt() {
    if (WIDE) { const t = $("#twitch"); if (t) { t.classList.remove("tw1", "tw2", "flinch"); void t.offsetWidth; t.classList.add("flinch"); } return; }
    const s = $("#scene"); s.classList.remove("jolt"); void s.offsetWidth; s.classList.add("jolt");
  }
  function shake() { const s = $("#scene"); s.classList.remove("shake"); void s.offsetWidth; s.classList.add("shake"); }
  const reach = (on) => { const me = $("#me"); if (me) me.classList.toggle("reach", on); };
  const flash = (ms) => $("#flash").animate([{ opacity: 0 }, { opacity: 0.9 }, { opacity: 0 }], { duration: ms || 900, easing: "ease-out" });

  // embers, snow or sparks around the thief
  function particles(kind, n) {
    const fx = $("#fx"); if (!fx) return;
    const c = { fire: ["#FFB02E", "#FF6A2A", "#FFE9A8"], ice: ["#FFFFFF", "#CFF6FF", "#8FE6FF"], void: ["#D9A6FF", "#B266FF", "#F3D9FF"] }[kind];
    let h = "";
    for (let i = 0; i < n; i++) {
      const x = MEX + (Math.random() - 0.5) * 150, y = FEET - Math.random() * 200, r = 4 + Math.random() * 7;
      const dx = kind === "void" ? (FLX - x) * 0.5 : (Math.random() - 0.5) * 80, dy = kind === "ice" ? 30 + Math.random() * 60 : -(120 + Math.random() * 200);
      h += '<circle class="pt" cx="' + x.toFixed(0) + '" cy="' + y.toFixed(0) + '" r="' + r.toFixed(1) + '" fill="' + pick1(c) + '" style="--dx:' + dx.toFixed(0) + "px;--dy:" + dy.toFixed(0) + "px;--d:" + (Math.random() * 1.2).toFixed(2) + "s;--t:" + (1.2 + Math.random()).toFixed(2) + 's"/>';
    }
    fx.innerHTML += h;
  }

  // ---------- feedback ----------
  function flyCoins(n, to) {
    if (!to) return;
    const st = app.getBoundingClientRect(), me = $("#me"), src = (me || $("#scene")).getBoundingClientRect(), dst = to.getBoundingClientRect();
    for (let i = 0; i < Math.min(9, Math.max(2, Math.round(n / 5))); i++) {
      const d = document.createElement("div"); d.className = "coinfly"; d.innerHTML = ICON.coinI(26);
      const x0 = src.left - st.left + src.width * (0.2 + Math.random() * 0.6), y0 = src.top - st.top + src.height * (0.1 + Math.random() * 0.3);
      d.style.left = x0 + "px"; d.style.top = y0 + "px"; app.appendChild(d);
      const dx = dst.left - st.left + dst.width / 2 - 13 - x0, dy = dst.top - st.top + dst.height / 2 - 13 - y0;
      setTimeout(() => { d.style.transform = "translate(" + dx + "px," + dy + "px) scale(.6)"; d.style.opacity = "0.3"; }, 20 + i * 50);
      setTimeout(() => d.remove(), 720 + i * 50);
    }
  }
  function pop(text, el) {
    if (!el) return;
    const st = app.getBoundingClientRect(), r = el.getBoundingClientRect(), p = document.createElement("div");
    p.className = "pop"; p.textContent = text; p.style.left = r.left - st.left + r.width / 2 + "px"; p.style.top = r.top - st.top - 40 + "px";
    app.appendChild(p); setTimeout(() => p.remove(), 1100);
  }
  function callout(big, small, color, stay) {
    document.querySelectorAll(".callout").forEach((c) => c.remove());
    const c = document.createElement("div"); c.className = "callout" + (stay ? " stay" : ""); c.style.color = color || "var(--ghi)";
    c.innerHTML = big + (small ? "<small>" + small + "</small>" : ""); app.appendChild(c);
    if (!stay) setTimeout(() => c.remove(), 1700);
  }
  const clearCallouts = () => document.querySelectorAll(".callout").forEach((c) => c.remove());
  function bump(el) { if (!el) return; el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); setTimeout(() => el.classList.remove("bump"), 220); }

  // ---------- the score bar ----------
  function hud() {
    if (!T) return;
    const d = dragon(), pct = Math.min(100, (T.bank / d.goal) * 100);
    let hs = ""; for (let i = 0; i < X.maxHearts(T); i++) hs += ICON.heart(i < T.hearts, 26);
    const cat = T.catLeft > 0 ? '<span class="catc" title="Cat\'s Luck">' + ICON.img("perk-cat", 26, "Cat's Luck") + (T.catLeft > 1 ? "×" + T.catLeft : "") + "</span>" : "";
    const SAVE = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h11l3 3v15H5z" fill="none" stroke="#FFE39A" stroke-width="2.2" stroke-linejoin="round"/><path d="M8 3v6h8V3M8 21v-7h8v7" fill="none" stroke="#FFE39A" stroke-width="2.2" stroke-linejoin="round"/></svg>';
    $("#hud").innerHTML = '<span class="dface" style="background-image:url(' + artOf(d, "sleep") + ");background-position:" + D[d.id].face + '"></span>' +
      '<div class="dn">' + d.name + "<small>" + d.title + " · rob " + d.goal + " gold</small></div>" +
      '<div class="prog"><div class="fill" style="width:' + pct + '%"></div>' + ICON.coinI(22) + '<span class="v" id="bankv">' + T.bank + "<small>/" + d.goal + "</small></span></div>" +
      '<div class="hearts">' + hs + "</div>" + cat + '<button class="ib" id="saveb" aria-label="Save progress">' + SAVE + '</button><button class="ib" id="menub" aria-label="Menu">' + ICON.menu + "</button>";
    $("#menub").onclick = openMenu;
    $("#saveb").onclick = saveNow;
  }
  function nightTitle() { $("#nightt").innerHTML = ""; }
  const nightLbl = () => (T.N && T.N.free && T.N.n === T.night ? "Free night · it doesn't count" : "Night " + X.counted(T) + " of " + X.NIGHT_CAP);
  const zs = (n) => '<span class="zs" aria-hidden="true">' + "<span>Z</span>".repeat(n) + "</span>";
  const owned = () => Object.keys(T.powers).map((id) => '<span title="' + X.POWERS[id].name + '">' + ICON.img(X.POWERS[id].art, 38, X.POWERS[id].name) + "<i>" + ROMAN[T.powers[id]] + "</i></span>").join("");

  // ---------- entering a dragon's lair: his painting, full bleed. Before each dragon the pick is made here ----------
  // a ragged cave mouth punched out of the dark; as you walk in, it rushes past
  function caveMouth() {
    let r = 11; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    const cx = 50, cy = 118, rx = 27, ry = 54, pts = [[cx - rx - 1, 152]], teeth = [6, 11, 17, 22, 28, 34];
    for (let i = 0; i <= 40; i++) {
      const t = Math.PI * (1 - i / 40), j = 1 + (rnd() - 0.5) * 0.08, x = cx + rx * Math.cos(t) * j, y = cy - ry * Math.sin(t) * j;
      pts.push([x, y]);
      if (teeth.includes(i)) { const k = 0.14 + rnd() * 0.12; pts.push([x + (cx - x) * k + 0.6, y + (cy - y) * k]); }
    }
    pts.push([cx + rx + 1, 152]);
    for (let x = cx + rx - 4; x > cx - rx; x -= 5) pts.push([x, 152 + (rnd() - 0.5) * 3]);
    const hole = "M" + pts.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L") + "Z";
    return '<svg class="lz-cave" viewBox="0 0 100 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><filter id="lzb" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6"/></filter><radialGradient id="lzr" cx="50%" cy="55%" r="65%"><stop offset=".35" stop-color="#17141f"/><stop offset="1" stop-color="#020206"/></radialGradient></defs>' +
      '<path d="M-400 -400H500V600H-400Z' + hole + '" fill="url(#lzr)" fill-rule="evenodd" filter="url(#lzb)"/></svg>';
  }
  const MOTES = { ignis: "up", rimehorn: "down", vesperax: "float" };
  function lair(pick) {
    stage = pick ? "pick" : "intro"; save();
    const d = dragon(), dd = D[d.id], o = $("#intro"), first = T.picks === 0;
    if (WIDE) scene("sleep", { none: true });
    app.style.setProperty("--dc", dd.col); app.style.setProperty("--glow", dd.glow);
    const ids = pick ? F.offers(T) : [], heal = pick && !first && X.canPick(T, "heal");
    let sel = null, hearts = "";
    for (let i = 0; i < X.maxHearts(T); i++) hearts += ICON.heart(i < T.hearts, 26);
    const tile = (id, i) => { const P = X.POWERS[id]; return '<button class="lz-c" data-id="' + id + '" style="--i:' + i + '">' + ICON.img(P.art, 96, P.name) + "<b>" + P.name + "</b><span>" + P.lv[X.lvl(T, id)] + "</span></button>"; };
    const motes = Array.from({ length: 18 }, (_, i) => '<i style="left:' + ((i * 37 + 7) % 100) + "%;--d:" + (6 + (i * 7) % 6) + "s;--w:-" + ((i * 1.7) % 9).toFixed(1) + "s;--s:" + (3 + (i % 3) * 2) + 'px"></i>').join("");
    o.innerHTML = '<div class="lz ' + MOTES[d.id] + '"><div class="lz-art"><div class="lz-zoom"><img src="' + artOf(d, "sleep") + '" alt="' + d.name + ' asleep on his hoard" draggable="false"></div></div><div class="lz-shade"></div><div class="lz-motes" aria-hidden="true">' + motes + "</div>" +
      '<div class="lz-ui"><div class="lz-top"><div class="lz-k">Entering the lair</div><h2>' + d.name + "<small>" + d.title + '</small></h2><div class="lz-g">Dragon ' + (T.d + 1) + " of 3 · steal " + d.goal + ICON.coinI(22) + '</div>' + (T.d ? '<p class="lz-l">' + dd.line + "</p>" : "") + "</div>" +
      '<div class="lz-sheet">' + (T.d > 0 || !pick ? '<div class="lz-me">' + hearts + (Object.keys(T.powers).length ? '<span class="lz-own">' + owned() + "</span>" : "") + "</div>" : "") +
      (pick ? '<div class="lz-ask">' + (heal ? "Take a power, or heal" : "Pick a power") + '</div><div class="lz-cs">' + ids.map(tile).join("") + "</div>" +
        (heal ? '<button class="lz-heal" data-id="heal">' + ICON.heart(true, 34) + "<b>Heal</b><span>Get 1 heart back</span></button>" : "") +
        '<button class="btn p w" id="ptake" disabled>Pick one</button>' : '<button class="btn p w" id="enter">Enter the lair</button>') +
      "</div></div>" + caveMouth() + "</div>";
    FULL.forEach((id) => ov(id, false)); ov("intro", true); SFX.play("creep");
    const z = o.querySelector(".lz"); lairFit();
    setTimeout(() => z.classList.add("ready"), 2600);
    // a tap during the walk in skips it
    z.addEventListener("pointerdown", () => { if (z.classList.contains("ready") || z.classList.contains("fast")) return; z.classList.add("fast"); setTimeout(() => z.classList.add("ready"), 300); });
    const go = () => { z.classList.add("walk"); SFX.play("creep"); setTimeout(() => { ov("intro", false); buildScene(); toDusk(); }, 950); };
    if (!pick) { $("#enter").onclick = () => { if (!z.classList.contains("walk")) go(); }; return; }
    const all = o.querySelectorAll(".lz-c,.lz-heal");
    all.forEach((b) => (b.onclick = () => {
      SFX.play("tap"); sel = b.dataset.id;
      all.forEach((c) => c.classList.toggle("sel", c === b));
      const t = $("#ptake"); t.disabled = false; t.textContent = sel === "heal" ? "Heal and go in" : "Take " + X.POWERS[sel].name;
    }));
    $("#ptake").onclick = async () => {
      if (!sel || busy || z.classList.contains("walk")) return;
      if (REAL) { busy = true; try { await remote("pick", { id: sel }); } catch (e) { busy = false; return; } busy = false; }
      else if (!X.takePick(T, sel)) return;
      SFX.play(sel === "heal" ? "bank" : "perk"); stage = "intro"; save(); go();
    };
  }
  // the painting covers the screen above the pick; its gold floor fades into the dark under the cards
  function lairFit() {
    const z = $("#intro .lz"); if (!z) return;
    const W = z.clientWidth, H = z.clientHeight, sh = z.querySelector(".lz-sheet").offsetHeight;
    // the whole painting always shows: it fits the width, or the height above the cards if that is less; never cropped
    const avail = Math.max(H * 0.52, H - sh + 70), s = Math.min(W / 1080, avail / 1410), w = 1080 * s;
    Object.assign(z.querySelector(".lz-art").style, { width: w + "px", left: (W - w) / 2 + "px", top: Math.max(0, avail - 1410 * s) + "px" });
    z.style.setProperty("--fa", avail - 190 + "px"); z.style.setProperty("--fz", avail - 15 + "px");
  }
  window.addEventListener("resize", lairFit);
  function intro() { lair(false); }
  function pickScreen() { lair(true); }

  // ---------- dusk ----------
  async function toDusk() {
    if (T.status === "dusk") {
      if (REAL) { try { await remote("dusk"); } catch (e) { return; } }
      else { X.dusk(T); PS().nl.push([T.d, T.N.si, 0, 0, 0]); }
    }
    stage = "dusk"; save(); duskPanel();
  }
  function duskPanel() {
    clearCallouts(); app.classList.remove("titleon");
    const N = T.N, d = dragon(), dd = D[d.id];
    scene(LOOKS[F.face(T)]); hud(); nightTitle();
    let mem = "";
    if (d.flavour === "memory" && N.dn > 1) mem = '<div class="mem">' + ICON.img("perk-step", 20, "") + (T.log.length && T.log[T.log.length - 1].type === "woke" ? "You woke him last night. He barely sleeps." : N.si <= 0 ? "Last night was quiet. He sleeps deep." : N.si === 1 ? "Last night was a little loud." : "Last night was loud. He sleeps lightly.") + "</div>";
    if (d.flavour === "memory" && N.dn === 1) mem = '<div class="mem">He hasn\'t heard you yet.</div>';
    $("#panel").innerHTML = '<div class="glass dusk"><div class="nl">' + nightLbl() + '</div><div class="sl">' + zs(4 - N.si) + "<b>" + X.SLEEP[N.si].name + "</b></div><div class=\"say\">" + dd.sleep[N.si] + "</div>" + mem + (Object.keys(T.powers).length ? '<div class="owned">' + owned() + "</div>" : "") + '</div><div class="btns"><button class="btn p w" id="go">Sneak in</button></div>';
    sizePanel();
    $("#go").onclick = () => { SFX.init(); SFX.play("creep"); stage = "night"; save(); controls(); };
  }

  // ---------- the hands ----------
  const WAVES = { small: 1, big: 2, gem: 3 };
  const w3 = (n) => '<span class="w3" aria-label="' + ["", "a little noise", "more noise", "a lot of noise"][n] + '">' + [5, 8, 12].map((h, i) => '<i style="height:' + h + 'px" class="' + (i < n ? "" : "off") + '"></i>').join("") + "</span>";
  function controls() {
    nightTitle();
    const hum = X.lvl(T, "lullaby") ? '<button class="btn q humb" id="humb"></button>' : "";
    $("#panel").innerHTML = '<div class="tell" id="tell"></div>' +
      '<div class="glass strip"><span class="sk" id="sackt"><img id="bigsack" src="art/sack-nearly-empty.webp" alt="sack" draggable="false"><b id="sackn">0</b></span>' +
      '<span class="nt"><small>' + nightLbl() + " · " + X.SLEEP[T.N.si].name + '</small><b id="tn"></b></span><span class="gemsl" id="gemsl"></span></div>' +
      '<div class="btns g3"><button class="btn p" id="m-small"></button><button class="btn p" id="m-big"></button><button class="btn p gem" id="m-gem"></button></div>' +
      '<div class="btns g2">' + hum + '<button class="btn s" id="bankb"></button></div>';
    ["small", "big", "gem"].forEach((m) => ($("#m-" + m).onclick = () => doMove(m)));
    $("#bankb").onclick = doBank;
    if (hum) $("#humb").onclick = doHum;
    tell(); refresh(); sizePanel();
  }
  function tell(extra) {
    const el = $("#tell"); if (!el || !T.N) return;
    const f = F.face(T), line = pick1(DD().tells[f]);
    el.innerHTML = F.flare(T) ? "The eclipse flares!" : line;
    el.classList.toggle("flash", F.flare(T));
    if (extra) el.innerHTML = extra;
  }
  function refresh() {
    if (!T || !T.N || !$("#sackn")) return;
    const N = T.N;
    $("#sackn").textContent = N.sack;
    const v = N.sack / dragon().mult, src = "art/" + (v >= 120 ? "sack-bulging" : v >= 40 ? "sack-half-full" : "sack-nearly-empty") + ".webp", im = $("#bigsack"); if (!im.src.endsWith(src)) im.src = src;
    $("#tn").textContent = N.moves ? N.moves + (N.moves === 1 ? " grab tonight" : " grabs tonight") : "No grabs yet";
    const ga = X.gemsAllowed(T); let g = ""; for (let i = 0; i < ga; i++) g += ICON.img("t-ruby", 24, "", i < N.gems ? "used" : "");
    $("#gemsl").innerHTML = g;
    const lbl = { small: ICON.coinI(22) + "Small", big: ICON.stack(24) + "Big", gem: ICON.treasure("ruby", 24) + "Gem" };
    ["small", "big", "gem"].forEach((m) => {
      const el = $("#m-" + m), can = X.canMove(T, m), ting = F.tingle(T, m);
      el.innerHTML = '<span class="gl">' + lbl[m] + '</span><span class="gb">+' + X.goldFor(T, m) + w3(WAVES[m]) + "</span>" + (ting ? ICON.img("perk-touch", 22, "Your fingers tingle", "tg") : "");
      el.classList.toggle("tingle", ting);
      el.disabled = busy || !can;
    });
    if ($("#humb")) { const left = X.humsAllowed(T) - N.hums; $("#humb").innerHTML = '<span class="gl">' + ICON.img("perk-lullaby", 24, "") + "Hum</span><span class=\"gb\">" + (left > 0 ? left + " left" : "used") + "</span>"; $("#humb").disabled = busy || left <= 0; }
    $("#bankb").innerHTML = '<span class="gl">' + ICON.sackI(28) + "Bank</span>" + (N.sack ? '<span class="gb">+' + N.sack + "</span>" : "");
    $("#bankb").disabled = busy || N.moves === 0;
  }

  // ---------- a move ----------
  async function doMove(m) {
    if (busy || !T || !X.canMove(T, m)) return;
    busy = true; refresh(); reach(true); SFX.play("creep");
    let ev;
    if (REAL) { try { ev = await remote("grab", { m }); } catch (e) { busy = false; reach(false); refresh(); return; } }
    else {
      ev = X.act(T, m); const ps = PS(), nt = psNight(); ps.grabs++; if (nt) nt[2]++;
      if (ev.near) { ps.near++; if (nt) nt[4]++; }
      if (ev.woke) { ps.wakes++; if (nt) nt[3] = -1; }
      save();
    }
    // the beat follows the face you see, never the dragon's hidden number
    const k = F.face(T) / 3;
    await wait(420);
    if (ev.woke) return doom(ev);
    if (ev.froze) { reach(false); callout("You froze", "Sixth Sense. He sleeps on. No gold.", "#B9D8FF"); SFX.play("grumble"); await wait(900); busy = false; refresh(); return; }
    if (ev.near) await scare(ev);
    reach(false);
    setMood(LOOKS[F.face(T)]); flare();
    SFX.play("beat", k); if (k > 0.6) setTimeout(() => SFX.play("beat", k), 420);
    if (m === "gem") { callout("A gem!", "+" + ev.gold, "#FF8E9A"); SFX.play("jackpot"); }
    SFX.play("coin", Math.ceil(ev.gold / (5 * dragon().mult)) + 1);
    flyCoins(ev.gold / dragon().mult, $("#bigsack"));
    setTimeout(() => { if (!$("#sackn")) return; refresh(); bump($("#sackn")); bump($("#bigsack")); pop("+" + ev.gold, $("#sackt")); }, 480);
    await wait(560);
    tell(); busy = false; refresh();
  }
  // a near miss: he jerks half awake (no breath, no burn), the lair shudders and goes dark, then he settles
  async function scare(ev) {
    reach(false);
    $("#panel").classList.add("off");
    showMood("growl", true); $("#imgbox").classList.add("rise"); shake(); SFX.play("grumble"); SFX.play("beat", 1); vib([90, 40, 160]);
    $("#scene").classList.add("dim");
    await wait(450); SFX.play("beat", 1);
    await wait(900);
    $("#imgbox").classList.remove("rise"); $("#scene").classList.remove("dim"); showMood(LOOKS[F.face(T)], false, true);
    $("#panel").classList.remove("off");
    if (ev.cat) callout("Cat's Luck!", "He woke up. The cat saved you." + (ev.dropped ? " Your sack is gone." : ""), "#FFE39A");
    else if (ev.charm) callout("Lucky Charm!", "He woke up, and fell straight back asleep.", "#FFE39A");
    else callout("Near miss!", ev.dare ? "Daredevil: +" + ev.dare + " gold." : ev.calm ? "Dragon Tamer: he's in deep sleep again." : "He's asleep again. Breathe.", "#FFE39A");
    if (ev.cat) hud();
    await wait(1100);
  }
  // he wakes: the slow, terrible version
  async function doom(ev) {
    const d = dragon(), dd = D[d.id], me = $("#me");
    $("#panel").classList.add("off"); reach(false);
    if (mood !== "growl") { showMood("growl"); jolt(); SFX.play("grumble"); await wait(450); }
    $("#imgbox").classList.add("rise"); showMood("awake", false, true); flash(1100); shake(); SFX.play("roar"); vib([150, 60, 250]);
    await wait(500);
    if (me) me.classList.add(dd.doom);
    particles(dd.doom, 26);
    await wait(1400); particles(dd.doom, 14); SFX.play("lose");
    await wait(1100);
    $("#imgbox").classList.remove("rise");
    let hs = ""; for (let i = 0; i < X.maxHearts(T); i++) hs += ICON.heart(i < T.hearts, 30);
    $("#panel").innerHTML = '<div class="glass dawnc"><div class="big bad">' + d.name + " " + dd.verb + '!</div><div class="sub">' + (ev.smoke ? "Smoke Bomb! You keep your heart." : ev.getaway ? "Getaway! You keep your heart, but lose " + ev.getaway + " nights." : dd.caught) + '</div><div class="loss2"><span>' + ICON.sackI(34) + "−" + ev.lost + (ev.kept ? " · kept " + ev.kept : "") + "</span><span>" + hs + '</span></div></div><div class="btns"><button class="btn r w" id="run">Run</button></div>';
    $("#panel").classList.remove("off"); hud(); sizePanel();
    busy = false;
    $("#run").onclick = () => { SFX.play("whoosh"); afterNight({ woke: true, d: T.d, ev }); };
  }
  async function doHum() {
    if (busy || !T || !T.N) return;
    if (REAL) { busy = true; try { await remote("hum"); } catch (e) { busy = false; return; } }
    else { if (!X.hum(T)) return; PS().hums++; }
    busy = true; refresh(); save(); SFX.play("hum");
    const st = app.getBoundingClientRect(), r = $("#me") ? $("#me").getBoundingClientRect() : $("#scene").getBoundingClientRect();
    for (let i = 0; i < 4; i++) { const n = document.createElement("div"); n.className = "note"; n.textContent = pick1(["♪", "♫"]); n.style.left = r.left - st.left + r.width * 0.6 + i * 14 + "px"; n.style.top = r.top - st.top + "px"; n.style.setProperty("--dx", 20 + i * 12 + "px"); n.style.animationDelay = i * 0.18 + "s"; app.appendChild(n); setTimeout(() => n.remove(), 2200); }
    await wait(700);
    showMood(LOOKS[F.face(T)], false, true); flare();
    tell(pick1(["He sighs and settles.", "A deep, slow breath. He sinks back down.", "The lullaby works. He's calmer."]));
    await wait(500); busy = false; refresh();
  }
  async function doBank() {
    if (busy || !T || !T.N || T.N.moves === 0) return;
    const d0 = T.d, gold = T.N.sack;
    if (REAL) { busy = true; try { await remote("bank"); } catch (e) { busy = false; return; } busy = false; }
    else { X.bank(T); const nt = psNight(); if (nt) nt[3] = gold; }
    if (T.N && T.N.ended && T.N.ended.bonus) toast("+" + T.N.ended.bonus + " gold for banking");
    SFX.play("bank"); vib(30); reach(false);
    flyCoins(gold / X.DRAGONS[d0].mult, $("#bankv") || $("#hud"));
    afterNight({ bank: gold, d: d0 });
  }

  // ---------- dawn ----------
  async function afterNight(r) {
    busy = true; clearCallouts(); save();
    await wait(r.bank != null ? 500 : 50);
    busy = false;
    if (T.status === "dead") return finale();
    if (T.status === "won") return robbed(r.d, true);
    if (T.status === "picking") return robbed(r.d);
    if (T.result) return finale();
    const d = dragon(), pct = Math.min(100, (T.bank / d.goal) * 100);
    scene(r.woke ? "awake" : LOOKS[0], r.woke ? { none: true } : {}); hud();
    const left = X.NIGHT_CAP - X.counted(T);
    $("#panel").innerHTML = '<div class="glass dawnc"><div class="nl">Dawn · after night ' + T.night + "</div>" + (r.woke ? '<div class="big bad">You got out alive</div><div class="sub">' + T.hearts + (T.hearts === 1 ? " heart" : " hearts") + " left. Your bank is safe.</div>" : '<div class="big">+' + r.bank + ' banked</div><div class="sub">Safe forever.</div>') +
      '<div class="goal"><i style="width:' + pct + '%"></i></div><div class="gn">' + d.name + ": " + T.bank + " / " + d.goal + (left <= 5 ? " · " + left + " nights left in all" : "") + '</div></div><div class="btns"><button class="btn p w" id="next">Night ' + (T.night + 1) + "</button></div>";
    sizePanel(); stage = "dawn"; save();
    $("#next").onclick = () => { SFX.play("tap"); toDusk(); };
  }
  // a dragon is robbed: the empty lair, then a reward
  function robbed(d0, last) {
    const d = X.DRAGONS[d0], dd = D[d.id], o = $("#robbed");
    app.style.setProperty("--dc", dd.col);
    o.innerHTML = '<div class="door"><div class="pic" role="img" aria-label="' + d.name + "'s empty lair\" style=\"background-image:url(" + (WIDE ? "art/w-" + d.look + "-bg.jpg" : artOf(d, "empty")) + ')"></div><div class="lbl2">Dragon ' + (d0 + 1) + ' of 3</div><h2>' + d.name + ' is robbed!</h2><div class="gl2">' + T.nights[d0] + (T.nights[d0] === 1 ? " night" : " nights") + "</div><p>" +
      (last ? "All three hoards. " + X.counted(T) + " nights in all." : "Next: " + X.DRAGONS[d0 + 1].name + " " + X.DRAGONS[d0 + 1].title + ", " + X.DRAGONS[d0 + 1].goal + " gold. Heal, or take a power.") + '</p></div><div class="bot"><button class="btn p w" id="rnext">' + (last ? "See the table" : "Onward") + "</button></div>";
    FULL.forEach((id) => ov(id, false)); ov("robbed", true); SFX.play("win");
    stage = last ? "end" : "pick"; save();
    $("#rnext").onclick = () => { ov("robbed", false); if (last) finale(); else pickScreen(); };
  }

  // ---------- the public page: pick a name, play, and see yourself on the world board ----------
  const SITE = location.origin + "/dragon";
  // arriving by a sign-in link (/dragon#k=...): take on that profile, then wipe the key from the address bar
  async function pubLinkIn() {
    const m = /[#&]k=([0-9a-f]{32})/.exec(location.hash || ""); if (!m) return;
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    const cur = pubMe();
    if (cur && cur.token === m[1]) return;
    try {
      const r = await fetch("/api/pub/me", { headers: { "X-Pub-Token": m[1] } }); if (!r.ok) throw new Error("bad");
      const v = await r.json();
      if (cur && !window.confirm("Switch this device to " + v.name + "? " + (cur.saved ? "You can log back in to " + cur.name + " with its password." : cur.name + " was never saved, so it will be lost here."))) return;
      pubSet({ token: m[1], name: v.name, saved: !!v.saved }); toTitle(); toast("Signed in as " + v.name + ".");
    } catch (e) { toast("That sign-in link doesn't work any more."); }
  }
  function pubTitle() {
    const t = $("#title"); if (!t) return;
    const chip = t.querySelector(".pracchip"); if (chip) chip.innerHTML = '<span class="m">World leaderboard</span><span class="d">Steal their gold while they sleep. Don\'t wake them.</span>';
    t.querySelectorAll('.links a[href="/"], .links a[href="rules.pdf"]').forEach((a) => a.remove()); // no Dark Post link, no long rule book
    const bb = $("#bestb"); if (bb) { bb.textContent = "Leaderboard"; bb.onclick = () => { SFX.init(); boardScreen(); }; }
    ["#startb", "#fresh"].forEach((q) => { const e = $(q); if (e) e.remove(); }); // no practice on the public page
    const me = pubMe(), bot = $("#title .bot"), box = document.createElement("div");
    box.className = "realbox pubbox";
    box.innerHTML = (me ? "" : '<input id="pubname" maxlength="16" placeholder="Your thief name" autocomplete="nickname" spellcheck="false">') +
      '<button class="btn p w" id="pubgo">Play</button><div class="realsub" id="pubmsg">' + (me ? "Playing as <b>" + esc(me.name) + "</b>. Your best heist counts on the world leaderboard." : "No sign-up. Pick a name and your best heist goes on the world leaderboard.") + "</div>";
    bot.insertBefore(box, bot.firstChild);
    app.classList.add("realoffer"); if (!me) app.classList.add("pubnew"); fit();
    const msg = (t2) => { const m = $("#pubmsg"); if (m) m.textContent = t2; };
    const links = t.querySelector(".links");
    if (links) { const b = document.createElement("button"); b.id = "pubprofb"; b.textContent = me ? "Profile" : "Log in"; b.onclick = () => { SFX.init(); me ? profScreen() : loginScreen(); }; links.appendChild(b); }
    if (me) api("GET", "/api/pub/me").then((v) => { const g = $("#pubgo"); if (g && v.me && !v.me.result && v.me.night) g.textContent = "Continue your heist · night " + v.me.night; if (v.saved !== !!me.saved) pubSet(Object.assign(me, { saved: !!v.saved })); })
      .catch((e) => { if (e.data && /Pick a name/.test(e.data.error || "")) { pubSet(null); toTitle(); } });
    let going = false;
    $("#pubgo").onclick = async () => {
      if (going) return; SFX.init(); going = true;
      try {
        if (!pubMe()) {
          const inp = $("#pubname"), name = inp ? inp.value.trim() : "";
          if (name.length < 2) { msg("Type a name first, 2 to 16 characters."); if (inp) inp.focus(); going = false; return; }
          const r = await api("POST", "/api/pub/hello", { name });
          localStorage.setItem(PKEY, JSON.stringify({ id: r.id, token: r.token, name: r.name }));
        }
        if (!store.get(KEY.how)) { ov("title", false); app.classList.remove("pubnew"); return howTo(() => pubPlay().catch((e) => { toast(e.message); toTitle(); })); }
        await pubPlay();
      } catch (e) { msg(e.message); if (e.data && e.data.taken && e.data.saved) { const b = $("#pubprofb"); if (b) b.classList.add("pulse"); } }
      going = false;
    };
    const inp = $("#pubname"); if (inp) inp.onkeydown = (e) => { if (e.key === "Enter") $("#pubgo").click(); };
  }
  async function pubPlay() {
    const j = await api("POST", "/api/pub/start", {});
    app.classList.remove("realoffer", "pubnew");
    startReal(j.view);
  }
  function pubLine(x) {
    return x.done ? "All 3 robbed · " + x.nights + " nights · " + x.hearts + (x.hearts === 1 ? " heart" : " hearts") : (x.why === "cap" ? "Out of nights at " : "Burned at ") + (X.DRAGONS[x.dragons || 0] || X.DRAGONS[0]).name;
  }
  function pubRowHTML(x) {
    return '<div class="brow' + (x.me ? " real" : "") + '"><span class="bn">' + x.rank + '</span><div class="bm"><div class="bt"><b>' + esc(x.name) + (x.me ? " (you)" : "") + '</b></div><div class="bd">' + pubLine(x) +
      '</div><div class="bp">' + (x.powers || []).filter((id) => X.POWERS[id]).map((id) => ICON.img(X.POWERS[id].art, 26, X.POWERS[id].name)).join("") + '</div></div><span class="bg">' + (x.total || 0) + ICON.coinI(20) + "</span></div>";
  }
  async function boardScreen() {
    const o = $("#best");
    o.innerHTML = '<div class="head"><div class="lbl">Dragon Hoard</div><div class="t">World leaderboard</div></div><div class="bests"><p class="bnone">Loading…</p></div><div class="bot"><button class="btn p w" id="bestx">Back</button></div>';
    ov("best", true); $("#bestx").onclick = () => ov("best", false);
    let b = null; try { b = await api("GET", "/api/pub/board"); } catch (e) {}
    const list = o.querySelector(".bests");
    if (!b) { list.innerHTML = '<p class="bnone">The leaderboard did not load. Try again in a moment.</p>'; return; }
    let h = '<p class="bnone">' + b.of + (b.of === 1 ? " thief" : " thieves") + " on the board. Finishers rank by fewest nights; everyone else by gold.</p>" + b.top.map(pubRowHTML).join("");
    if (b.me && !b.top.some((x) => x.me)) h += '<p class="bnone">…</p>' + pubRowHTML(b.me);
    if (!b.top.length) h += '<p class="bnone">Nobody yet. Be the first thief on the board.</p>';
    list.innerHTML = h;
  }
  async function pubEnd() {
    stage = "end"; busy = false;
    FULL.forEach((id) => ov(id, false)); clearCallouts();
    const R = T.result, o = $("#end"), bad = R && !R.done, me = pubMe();
    o.classList.add("pubend");
    o.innerHTML = '<div class="rcard-wrap"><div class="rcard-wait">Counting your gold…</div><img class="rcard" id="rcard" alt="Your Dragon Hoard result card" hidden></div>' +
      '<div class="bot"><div class="endhead"><div class="t">' + (R ? (R.done ? "Robbed all three." : R.why === "cap" ? "Dawn came." : X.DRAGONS[Math.min(R.dragons || 0, 2)].name + " caught you.") : "") + '</div><div class="s" id="endsub">' +
      (R ? (R.done ? R.nights + " nights · " + (R.hearts || 0) + (R.hearts === 1 ? " heart" : " hearts") + " left · " : R.nights + " nights · ") + (R.total || 0).toLocaleString("en-US") + " gold" : "") + '</div><div class="r" id="endrank"></div></div>' +
      '<div class="btns"><button class="btn p" id="pubshare" disabled>Share</button><button class="btn s" id="pubagain">Play again</button></div>' +
      (me && !me.saved ? '<button class="savenudge" id="pubnudge">Save your profile to keep your stats</button>' : "") +
      '<div class="links"><button id="pubboard">Leaderboard</button><button id="pubprof">Profile</button><button id="totitle">Title</button></div></div>';
    ov("end", true); SFX.play(bad ? "lose" : "win");
    $("#pubagain").onclick = async () => { o.classList.remove("pubend"); try { await pubPlay(); } catch (e) { toast(e.message); } };
    $("#pubboard").onclick = () => boardScreen();
    $("#pubprof").onclick = () => profScreen();
    if ($("#pubnudge")) $("#pubnudge").onclick = () => profScreen();
    $("#totitle").onclick = () => { ov("end", false); o.classList.remove("pubend"); T = null; toTitle(); };
    deskBoard();
    let P = null; try { P = await api("GET", "/api/pub/profile"); } catch (e) {}
    const last = P && P.last, isBest = !!(P && P.best && last && P.best.done === last.done && P.best.nights === last.nights && P.best.total === last.total && (P.best.hearts || 0) === (last.hearts || 0));
    const rank = last && P.of ? { n: last.rank, of: Math.max(P.of, last.rank), best: isBest } : null;
    if (rank && $("#endrank")) $("#endrank").textContent = (rank.best ? "New best · " : "") + "#" + rank.n + " of " + rank.of + " in the world";
    let cv = null; try { cv = await drawCard(R, me ? me.name : "Thief", { rank: rank && rank.n, best: rank && rank.best, world: P && P.world }); } catch (e) {}
    const wait = o.querySelector(".rcard-wait");
    if (!cv) { if (wait) wait.textContent = R ? (R.done ? "All three robbed in " + R.nights + " nights" : R.total + " gold") : ""; return; }
    const img = $("#rcard"); img.src = cv.toDataURL("image/png"); img.hidden = false; if (wait) wait.remove();
    const blob = await new Promise((r) => cv.toBlob(r, "image/png"));
    const g0 = R ? (R.total || 0).toLocaleString("en-US") : "0", dn = R ? X.DRAGONS[Math.min(R.dragons || 0, 2)].name : "";
    const text = !R ? "Rob three sleeping dragons." : R.done ? "I robbed all three dragons in " + R.nights + " nights" + (rank ? ", #" + rank.n + " in the world" : "") + ". Can you do it faster?"
      : R.why === "cap" ? "Dawn came with " + g0 + " gold in my bank and " + dn + " still asleep. Can you rob all three dragons?"
      : dn + " caught me with " + g0 + " gold banked. Can you rob all three dragons?";
    const sh = $("#pubshare"); sh.disabled = false;
    sh.onclick = () => shareCard(blob, text);
  }
  // share the card as a picture where the phone allows it; otherwise the link, or on a computer save the picture and copy the link
  async function shareCard(blob, text) {
    SFX.play("tap");
    const file = blob ? new File([blob], "dragon-hoard.png", { type: "image/png" }) : null;
    try {
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) return await navigator.share({ files: [file], text: text + " " + SITE });
      if (navigator.share && !document.body.classList.contains("desk")) return await navigator.share({ title: "Dragon Hoard", text, url: SITE });
    } catch (e) { if (e && e.name === "AbortError") return; }
    if (blob) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "dragon-hoard.png"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    try { await navigator.clipboard.writeText(text + " " + SITE); } catch (e) {}
    toast(blob ? "Card saved, and the link is copied." : "Link copied. Paste it anywhere.");
  }
  // ---------- the results card: 1080 x 1350, drawn here so it can be shared as a picture ----------
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const FACE = { lair: [30, 590, 660, 610], rime: [40, 540, 700, 684], vesperax: [60, 470, 720, 702] }; // head and paws in each 1080 x 1920 scene
  // the card tells a small story: who caught you, who you never even saw, how rare a full heist is, and a dare
  async function drawCard(R, name, info) {
    if (!R) return null;
    info = info || {};
    const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d");
    if (!g.roundRect) g.roundRect = function (x, y, w, h, r) { this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };
    await Promise.all(['800 40px "Alegreya Sans"', '700 40px "Alegreya Sans"', '500 40px "Alegreya Sans"', '700 100px "Grenze Gotisch"'].map((f) => document.fonts.load(f).catch(() => {})));
    const D = X.DRAGONS, at = Math.min(R.dragons || 0, 2), dg = D[at], won = !!R.done, cap = !won && R.why === "cap";
    const scene = won ? ["art/poster.jpg", 250] : cap ? ["art/" + dg.look + "-sleep.webp", 430] : ["art/" + dg.look + "-awake.webp", 110];
    const [bg, heart, heart0, ...faces] = await Promise.all([loadImg(scene[0]), loadImg("art/heart.webp"), loadImg("art/heart-empty.webp"), ...D.map((d) => loadImg("art/" + d.look + "-sleep.webp"))]);
    const GOLD = "#c9a85a", PALE = "#f7e3a0", RED = "#ff7a6a", INK = "#05081a", DCOL = ["#ff8a6a", "#8fe6ff", "#d9a6ff"];
    const font = (w, s, f) => (g.font = w + " " + s + "px " + (f === "d" ? '"Grenze Gotisch"' : '"Alegreya Sans"'));
    const spaced = (t, x, y, sp) => { g.textAlign = "left"; const cs = [...t], ws = cs.map((ch) => g.measureText(ch).width), tw = ws.reduce((p, q) => p + q, 0) + sp * (cs.length - 1); let cx = x - tw / 2; cs.forEach((ch, i) => { g.fillText(ch, cx, y); cx += ws[i] + sp; }); return tw; };
    const fit = (t, w0, max, f) => { let s2 = max; font(w0, s2, f); while (g.measureText(t).width > 960 && s2 > 40) { s2 -= 3; font(w0, s2, f); } return s2; };
    let seed = (R.total || 7) * 31 + (R.nights || 3); const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    g.fillStyle = INK; g.fillRect(0, 0, W, H);
    // the scene, full bleed, sinking into the night
    g.drawImage(bg, 0, scene[1], 1080, 860, 0, 0, W, 860);
    let gr = g.createLinearGradient(0, 430, 0, 860); gr.addColorStop(0, "rgba(5,8,26,0)"); gr.addColorStop(0.55, "rgba(5,8,26,.82)"); gr.addColorStop(1, INK); g.fillStyle = gr; g.fillRect(0, 430, W, 431);
    gr = g.createLinearGradient(0, 0, 0, 200); gr.addColorStop(0, "rgba(5,8,26,.7)"); gr.addColorStop(1, "rgba(5,8,26,0)"); g.fillStyle = gr; g.fillRect(0, 0, W, 200);
    gr = g.createRadialGradient(W / 2, 560, 40, W / 2, 560, 620); gr.addColorStop(0, won ? "rgba(237,185,59,.22)" : cap ? "rgba(143,166,255,.14)" : "rgba(255,96,48,.26)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, W, 900);
    // glints of gold (or embers) drifting over the hoard
    for (let i = 0; i < 46; i++) {
      const x = rnd() * W, y = 230 + rnd() * 560, r = 1.5 + rnd() * 4.5, a = 0.35 + rnd() * 0.6, col = won || cap ? [255, 226, 150] : [255, 150, 90];
      const sg = g.createRadialGradient(x, y, 0, x, y, r * 4); sg.addColorStop(0, "rgba(" + col + "," + a + ")"); sg.addColorStop(1, "rgba(" + col + ",0)"); g.fillStyle = sg; g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
      if (r > 4.6) { g.strokeStyle = "rgba(255,240,200," + a + ")"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - r * 3, y); g.lineTo(x + r * 3, y); g.moveTo(x, y - r * 3); g.lineTo(x, y + r * 3); g.stroke(); }
    }
    // the masthead, and where this heist stands in the world
    font(800, 26); g.fillStyle = PALE; spaced("DRAGON HOARD", W / 2, 66, 12);
    if (info.rank) {
      const t = (info.best ? "NEW BEST · " : "") + "#" + info.rank + " IN THE WORLD"; font(800, 24); const tw = [...t].reduce((p, ch) => p + g.measureText(ch).width + 5, -5) + 56;
      g.beginPath(); g.roundRect(W / 2 - tw / 2, 92, tw, 48, 24); g.fillStyle = "rgba(10,12,30,.72)"; g.fill(); g.lineWidth = 2; g.strokeStyle = GOLD; g.stroke(); g.fillStyle = PALE; spaced(t, W / 2, 125, 5);
    }
    // the story, in a line
    const line1 = won ? "Robbed all three." : cap ? "Dawn came." : ["Ignis woke up.", "Rimehorn remembered.", "The eclipse saw me."][at];
    const gold = (R.total || 0).toLocaleString("en-US"), nn = R.nights + (R.nights === 1 ? " night" : " nights");
    const line2 = won ? (R.hearts === 3 ? "Three dragons. " + nn + ". Not a scratch." : "Three dragons in " + nn + ".")
      : cap ? D[at].name + " still sleeps on his hoard."
      : at === 2 ? "One dragon from glory. " + gold + " gold banked." : "Caught on night " + R.nights + ", " + gold + " gold banked.";
    g.textAlign = "center"; let fs = fit(line1, 700, 118, "d");
    gr = g.createLinearGradient(0, 676 - fs, 0, 686); gr.addColorStop(0, won ? "#fff6d2" : cap ? "#e6ecff" : "#ffe0d6"); gr.addColorStop(1, won ? "#edb93b" : cap ? "#9fb2ff" : "#ff6a4a");
    g.shadowColor = "rgba(0,0,0,.75)"; g.shadowBlur = 28; g.shadowOffsetY = 6; g.fillStyle = gr; g.fillText(line1, W / 2, 686); g.shadowColor = "transparent";
    g.textAlign = "center"; fit(line2, 500, 38); g.fillStyle = "#e9e2cf"; g.fillText(line2, W / 2, 742);
    font(800, 24); g.fillStyle = GOLD; const nw = spaced(name.toUpperCase(), W / 2, 794, 8);
    g.strokeStyle = "rgba(201,168,90,.6)"; g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2 - nw / 2 - 90, 785); g.lineTo(W / 2 - nw / 2 - 24, 785); g.moveTo(W / 2 + nw / 2 + 24, 785); g.lineTo(W / 2 + nw / 2 + 90, 785); g.stroke();
    // the three dragons: robbed, the one that caught you, and the ones you never saw
    const xs = [250, 540, 830], cy = 926, r = 72, beaten = won ? 3 : R.dragons || 0;
    g.lineWidth = 5; g.setLineDash([2, 14]); g.lineCap = "round";
    [0, 1].forEach((i) => { g.strokeStyle = i < beaten ? GOLD : "#2b3360"; g.beginPath(); g.moveTo(xs[i] + r + 18, cy); g.lineTo(xs[i + 1] - r - 18, cy); g.stroke(); });
    g.setLineDash([]);
    D.forEach((d, i) => {
      const st = i < beaten ? "won" : i === beaten && !won ? (cap ? "dawn" : "lost") : "far", f = FACE[d.look];
      if (st === "won") { const hg = g.createRadialGradient(xs[i], cy, r * 0.6, xs[i], cy, r * 1.7); hg.addColorStop(0, "rgba(237,185,59,.35)"); hg.addColorStop(1, "rgba(237,185,59,0)"); g.fillStyle = hg; g.fillRect(xs[i] - r * 2, cy - r * 2, r * 4, r * 4); }
      g.save(); g.beginPath(); g.arc(xs[i], cy, r, 0, Math.PI * 2); g.clip();
      g.drawImage(faces[i], f[0], f[1], f[2], f[2], xs[i] - r, cy - r, r * 2, r * 2);
      if (st === "far") { g.fillStyle = "rgba(6,9,28,.93)"; g.fillRect(xs[i] - r, cy - r, r * 2, r * 2); }
      g.restore();
      g.lineWidth = 6; g.strokeStyle = st === "won" ? GOLD : st === "lost" ? RED : st === "dawn" ? "#9fb2ff" : "#2b3360"; g.beginPath(); g.arc(xs[i], cy, r + 3, 0, Math.PI * 2); g.stroke();
      if (st === "far") { font(700, 84, "d"); g.textAlign = "center"; g.fillStyle = "rgba(201,168,90,.55)"; g.fillText("?", xs[i], cy + 28); }
      if (st === "won" || st === "lost") {
        const bx = xs[i] + 54, by = cy - 54; g.beginPath(); g.arc(bx, by, 22, 0, Math.PI * 2); g.fillStyle = st === "won" ? "#1d1a0c" : "#2a0c12"; g.fill(); g.lineWidth = 4; g.strokeStyle = st === "won" ? GOLD : RED; g.stroke();
        g.beginPath(); g.lineWidth = 6; g.strokeStyle = st === "won" ? PALE : RED;
        if (st === "won") { g.moveTo(bx - 10, by + 1); g.lineTo(bx - 3, by + 9); g.lineTo(bx + 11, by - 8); } else { g.moveTo(bx - 8, by - 8); g.lineTo(bx + 8, by + 8); g.moveTo(bx + 8, by - 8); g.lineTo(bx - 8, by + 8); }
        g.stroke();
      }
      font(800, 24); g.fillStyle = st === "far" ? "#56608f" : DCOL[i]; spaced(st === "far" ? "? ? ?" : d.name.toUpperCase(), xs[i], cy + r + 40, 5);
      font(800, 18); g.fillStyle = st === "won" ? GOLD : st === "lost" ? RED : "#56608f"; spaced(st === "won" ? "ROBBED" : st === "lost" ? "CAUGHT ME" : st === "dawn" ? "STILL ASLEEP" : "NEVER SEEN", xs[i], cy + r + 66, 4);
    });
    // the numbers, quietly
    const cols = won ? [[String(R.nights), "NIGHTS"], ["hearts", "HEARTS LEFT"], [gold, "GOLD"]] : [[String(R.nights), "NIGHTS"], [gold, "GOLD BANKED"], [(R.dragons || 0) + " of 3", "DRAGONS"]];
    cols.forEach(([v, l], i) => {
      const x = [270, 540, 810][i];
      if (v === "hearts") [0, 1, 2].forEach((k) => g.drawImage(k < (R.hearts || 0) ? heart : heart0, x - 80 + k * 54, 1106, 50, 50));
      else { font(800, 56); g.textAlign = "center"; g.fillStyle = PALE; g.fillText(v, x, 1152); }
      font(800, 18); g.fillStyle = "#8a8fa6"; spaced(l, x, 1182, 4);
      if (i) { g.strokeStyle = "#263162"; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 135, 1108); g.lineTo(x - 135, 1184); g.stroke(); }
    });
    // how rare a full heist is: true numbers only, and only once there are enough of them
    const wd = info.world || {}, hz = wd.heists || 0, rb = wd.robbed || 0;
    const rare = rb === 0 && hz >= 5 ? "Nobody has robbed all three. Yet." : won && rb === 1 ? "The first thief ever to rob all three." : hz >= 10 && rb > 0 && hz / rb >= 2 ? "Only 1 heist in " + Math.round(hz / rb) + " robs all three." : "";
    if (rare) { font(500, 30); g.textAlign = "center"; g.fillStyle = "#c9c2ae"; g.fillText(rare, W / 2, 1228); }
    // the dare
    gr = g.createLinearGradient(0, 1254, 0, H); gr.addColorStop(0, "#fbe39a"); gr.addColorStop(1, "#e2a93e"); g.fillStyle = gr; g.fillRect(0, 1254, W, H - 1254);
    g.textAlign = "center"; font(700, 52, "d"); g.fillStyle = "#1b1406"; g.fillText(won ? "Can you do it faster?" : "Can you rob all three?", W / 2, 1310);
    const foot = (location.host.replace(/^www\./, "") + "/dragon").toUpperCase() + "  ·  FREE  ·  NO SIGN-UP";
    let ff = 22; font(800, ff); while ([...foot].reduce((p, ch) => p + g.measureText(ch).width + 3, 0) > 1000 && ff > 14) font(800, --ff);
    g.fillStyle = "#3a2a0a"; spaced(foot, W / 2, 1338, 3);
    return c;
  }
  // ---------- your profile: totals, best, last heists; save it with a password, or log in to one ----------
  const dayOf = (t) => (t ? new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "");
  async function profScreen() {
    const me = pubMe(); if (!me) return loginScreen();
    const o = $("#prof");
    o.innerHTML = '<div class="head"><div class="lbl">Your profile</div><div class="t">' + esc(me.name) + '</div></div><div class="prof"><p class="bnone">Loading…</p></div><div class="bot"><button class="btn p w" id="profx">Back</button><div class="links" id="proflinks"></div></div>';
    ov("prof", true); $("#profx").onclick = () => ov("prof", false);
    let P = null; try { P = await api("GET", "/api/pub/profile"); } catch (e) {}
    const box = o.querySelector(".prof");
    if (!P) { box.innerHTML = '<p class="bnone">Your profile did not load. Try again in a moment.</p>'; return; }
    if (P.saved !== !!me.saved) pubSet(Object.assign(me, { saved: !!P.saved }));
    const S = P.stats, b = P.best;
    const tileH = (v, l) => '<div class="ptile"><b>' + v + "</b><span>" + l + "</span></div>";
    let h = P.saved ? '<div class="psaved">Saved. Log in on any device with your name and password.</div>'
      : '<div class="psave pubbox"><b>Save your profile</b><span>Keep your stats on any phone or computer. No email needed.</span><input id="ppw" type="password" placeholder="Pick a password" autocomplete="new-password" maxlength="64"><button class="btn p w" id="psaveb">Save</button><div class="realsub" id="pmsg">At least 6 characters. There is no reset, so pick one you will remember.</div></div>';
    h += '<div class="ptiles">' + tileH(S.heists, "heists") + tileH(S.robbed, "all 3 robbed") + tileH(S.dragons, "dragons beaten") + tileH((S.gold || 0).toLocaleString("en-US") + ICON.coinI(18), "gold stolen") +
      tileH(b ? (b.done ? b.nights + " nights" : (b.total || 0).toLocaleString("en-US") + ICON.coinI(18)) : "–", "best heist") + tileH(b ? "#" + b.rank + '<small> of ' + P.of + "</small>" : "–", "world rank") + "</div>";
    h += P.recent.length ? '<div class="plbl">Last heists</div>' + P.recent.map((x, i) => '<div class="brow"><span class="bn">' + (i + 1) + '</span><div class="bm"><div class="bt"><b>' + pubLine(x) + "</b><small>" + dayOf(x.at) + '</small></div><div class="bp">' +
      (x.powers || []).filter((id) => X.POWERS[id]).map((id) => ICON.img(X.POWERS[id].art, 24, X.POWERS[id].name)).join("") + '</div></div><span class="bg">' + (x.total || 0) + ICON.coinI(20) + "</span></div>").join("")
      : '<p class="bnone">No finished heists yet.</p>';
    box.innerHTML = h;
    const mv = document.createElement("button"); mv.textContent = "Copy sign-in link";
    mv.onclick = async () => {
      const link = location.origin + "/dragon#k=" + me.token;
      try { await navigator.clipboard.writeText(link); toast("Link copied. Open it on your other device. Anyone with it can play as you, so keep it to yourself."); }
      catch (e) { window.prompt("Open this link on your other device. Anyone with it can play as you:", link); }
    };
    $("#proflinks").appendChild(mv);
    if (P.saved) { const out = document.createElement("button"); out.textContent = "Log out on this device"; out.onclick = () => { pubSet(null); ov("prof", false); $("#end").classList.remove("pubend"); T = null; toTitle(); toast("Logged out."); }; $("#proflinks").appendChild(out); }
    else {
      const go = async () => {
        const pw = $("#ppw").value; if (pw.length < 6) { $("#pmsg").textContent = "Use at least 6 characters."; return; }
        try { await api("POST", "/api/pub/save", { password: pw }); pubSet(Object.assign(pubMe(), { saved: true })); const n = $("#pubnudge"); if (n) n.remove(); toast("Saved. Log in anywhere as " + me.name + "."); profScreen(); }
        catch (e) { $("#pmsg").textContent = e.message; }
      };
      $("#psaveb").onclick = go; $("#ppw").onkeydown = (e) => { if (e.key === "Enter") go(); };
      const other = document.createElement("button"); other.textContent = "Log in to another profile"; other.onclick = () => loginScreen(); $("#proflinks").appendChild(other);
    }
  }
  function loginScreen() {
    const o = $("#prof"), cur = pubMe();
    o.innerHTML = '<div class="head"><div class="lbl">Dragon Hoard</div><div class="t">Log in</div></div><div class="prof"><div class="psave pubbox"><span>For profiles saved with a password.</span>' +
      '<input id="lname" placeholder="Your thief name" autocomplete="username" maxlength="16" spellcheck="false"><input id="lpw" type="password" placeholder="Password" autocomplete="current-password" maxlength="64">' +
      '<button class="btn p w" id="lgo">Log in</button><div class="realsub" id="lmsg"></div></div></div><div class="bot"><button class="btn q w" id="lx">Back</button></div>';
    ov("prof", true); $("#lx").onclick = () => ov("prof", false);
    const typed = $("#pubname"); if (typed && typed.value.trim()) $("#lname").value = typed.value.trim();
    let warned = false;
    const go = async () => {
      const name = $("#lname").value.trim(), pw = $("#lpw").value;
      if (!name || !pw) { $("#lmsg").textContent = "Type your name and password."; return; }
      if (cur && !cur.saved && cur.name.toLowerCase() !== name.toLowerCase() && !warned) { warned = true; $("#lmsg").textContent = "This device's unsaved profile “" + cur.name + "” will be lost. Tap Log in again to go ahead."; return; }
      try { const r = await api("POST", "/api/pub/login", { name, password: pw }); pubSet({ id: r.id, token: r.token, name: r.name, saved: true }); ov("prof", false); T = null; toTitle(); deskBoard(); toast("Welcome back, " + r.name + "."); }
      catch (e) { $("#lmsg").textContent = e.message; }
    };
    $("#lgo").onclick = go; $("#lpw").onkeydown = (e) => { if (e.key === "Enter") go(); };
  }

  // ---------- your best five: the real run and practice games against the bots, best first ----------
  const better = (a, b) => (a.done !== b.done ? (a.done ? -1 : 1) : a.done ? (a.nights || 0) - (b.nights || 0) || (b.hearts || 0) - (a.hearts || 0) || (b.total || 0) - (a.total || 0) : (b.total || 0) - (a.total || 0));
  async function bestScreen() {
    const o = $("#best");
    o.innerHTML = '<div class="head"><div class="lbl">Dragon Hoard</div><div class="t">Your best 5</div></div><div class="bests"><p class="bnone">Loading…</p></div><div class="bot"><button class="btn p w" id="bestx">Back</button></div>';
    ov("best", true); $("#bestx").onclick = () => ov("best", false);
    let list = null;
    try { list = (await api("GET", "/api/hoard/best")).best; } catch (e) {}
    if (!list) list = (store.get(KEY.best) || []).sort(better).slice(0, 5);
    const day = (t) => (t ? new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "");
    const row = (x, i) => '<div class="brow' + (x.kind === "real" ? " real" : "") + '"><span class="bn">' + (i + 1) + '</span><div class="bm"><div class="bt"><i class="bk">' + (x.kind === "real" ? "Real run" : "vs bots") + "</i>" +
      (x.place ? "<b>" + ord(x.place) + (x.of ? " of " + x.of : "") + "</b>" : x.kind === "real" ? "<b>Not counted yet</b>" : "") + '<small>' + day(x.at) + '</small></div><div class="bd">' +
      (x.done ? "All 3 robbed · " + x.nights + " nights" : (x.why === "cap" ? "Out of nights at " : "Burned at ") + (X.DRAGONS[x.dragons || 0] || X.DRAGONS[0]).name) + '</div><div class="bp">' +
      (x.powers || []).filter((id) => X.POWERS[id]).map((id) => ICON.img(X.POWERS[id].art, 28, X.POWERS[id].name)).join("") + '</div></div><span class="bg">' + (x.total || 0) + ICON.coinI(20) + "</span></div>";
    o.querySelector(".bests").innerHTML = list.length ? list.map(row).join("") : '<p class="bnone">No finished heists yet. Play one against the bots and it shows up here.</p>';
  }

  // ---------- the table ----------
  function finale() {
    if (REAL) return realEnd();
    store.del(KEY.save); stage = "end"; busy = false;
    FULL.forEach((id) => ov(id, false)); clearCallouts();
    const all = [Object.assign(T, { sprite: YOU, me: true })].concat(RIVALS.map((r) => Object.assign(X.playBot(r.name, r.style), { sprite: r.i })));
    const ranked = X.rank(all), n = ranked.length, myRank = ranked.indexOf(T);
    const isOut = myRank >= n - X.OUT;
    const ps = PS(), R = T.result;
    report({ e: "done", g: { done: !!R.done, why: R.why || null, nights: R.nights, hearts: T.hearts, total: R.total, dragons: R.dragons, place: myRank + 1, grabs: ps.grabs, near: ps.near, wakes: ps.wakes, hums: ps.hums, powers: Object.keys(T.powers), perDragon: T.nights, log: ps.nl } });
    store.set(KEY.best, (store.get(KEY.best) || []).concat([{ kind: "bots", at: Date.now(), done: !!R.done, why: R.why || null, nights: R.nights, hearts: T.hearts, total: R.total, place: myRank + 1, of: n, powers: Object.keys(T.powers), dragons: R.dragons }]).sort(better).slice(0, 10));
    const res = (P) => P.result.done ? { a: P.result.nights + " nights", b: "All 3 · " + P.result.hearts + (P.result.hearts === 1 ? " heart" : " hearts") + " left" } :
      { a: P.result.total + " gold", b: (P.result.why === "cap" ? "Out of nights at " : "Burned at ") + X.DRAGONS[P.result.dragons].name };
    const face = (i) => '<span class="face" style="width:40px;height:40px">' + THIEF.sprite(i).replace('class="sprite"', 'class="sprite" style="width:66px;height:113px;margin:-12px 0 0 -13px"') + "</span>";
    const rows = ranked.map((P, k) => {
      const r = res(P), out = k >= n - X.OUT;
      const pz = PUB ? '<span class="pz"></span>' : k < 3 ? '<span class="pz">+' + X.PRIZES[k] + ICON.coinI(20) + "</span>" : out ? '<span class="pz out">OUT</span>' : '<span class="pz"></span>';
      return '<div class="rrow2' + (P.me ? " me" : "") + (out ? " out" : "") + '"><span class="rk">' + (k + 1) + "</span>" + face(P.sprite) + "<b>" + (P.me ? "You" : P.name) + '</b><span class="rs">' + r.a + "<small>" + r.b + "</small></span>" + pz + "</div>";
    }).join("");
    const big = PUB ? ord(myRank + 1) + " of " + n : isOut ? "You're out" : myRank < 3 ? ord(myRank + 1) + " place" : "You survive";
    const sub = PUB ? "Practice against the bots. Play a real heist for the world leaderboard." : isOut ? "The last two thieves are eliminated." : myRank < 3 ? "+" + X.PRIZES[myRank] + " Dark Post coins" : "Not in the prizes, but still in the game.";
    const o = $("#end");
    o.innerHTML = '<div class="verdict"><div class="lbl2">' + (T.result.done ? "All three dragons robbed" : T.result.why === "cap" ? "Out of nights" : "Burned out") + '</div><div class="big' + (isOut ? " bad" : "") + '">' + big + '</div><div class="sub">' + sub + '</div></div><div class="ranks">' + rows + '</div><div class="bot"><div class="btns"><button class="btn q" id="totitle" style="flex:.6">Title</button><button class="btn p" id="again">Rob them again</button></div></div>';
    ov("end", true); SFX.play(isOut ? "lose" : "win");
    $("#again").onclick = () => { ov("end", false); start(); };
    $("#totitle").onclick = () => { ov("end", false); T = null; toTitle(); };
    if (!PUB) { const back = document.createElement("a"); back.href = "/"; back.className = "homelink"; back.textContent = "Back to Dark Post"; o.querySelector(".bot").appendChild(back); }
  }

  // ---------- save progress ----------
  function toast(text) {
    document.querySelectorAll(".toast").forEach((t) => t.remove());
    const t = document.createElement("div"); t.className = "toast"; t.textContent = text; app.appendChild(t);
    setTimeout(() => t.classList.add("on"), 10); setTimeout(() => { t.classList.remove("on"); setTimeout(() => t.remove(), 400); }, 2200);
  }
  function saveNow() { if (!T || T.result) return; save(); SFX.play("tap"); toast(REAL ? "Saved. Every move is kept on the game server." : "Progress saved on this phone"); }

  // ---------- menu and rules ----------
  function openMenu() {
    const o = $("#menu");
    o.innerHTML = '<h3>Menu</h3><div class="mrow2"><button class="btn p w" id="msave">Save and exit</button></div><div class="mrow2"><button class="btn s w" id="mhow">How to play</button></div>' +
      '<div class="mrow2"><button class="btn s w" id="msnd">Sound ' + (SFX.on ? "on" : "off") + "</button></div>" +
      '<div class="mrow2"><button class="btn r w" id="mquit">Abandon the heist</button></div><div class="mrow2"><button class="btn q w" id="mclose">Back to the lair</button></div>';
    ov("menu", true);
    $("#msave").onclick = () => { save(); ov("menu", false); toTitle(); toast("Progress saved. Continue any time."); };
    $("#mhow").onclick = () => { ov("menu", false); howTo(); };
    $("#msnd").onclick = () => { SFX.toggle(); $("#msnd").textContent = "Sound " + (SFX.on ? "on" : "off"); };
    $("#mquit").onclick = () => { store.del(KEY.save); ov("menu", false); T = null; toTitle(); };
    if (REAL) $("#mquit").parentNode.remove();
    $("#mclose").onclick = () => ov("menu", false);
  }
  // the season gets the full how-to; the public page gets a three-page quick start
  const PAGES = PUB ? ["quick-1", "quick-2", "quick-3"] : [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map((n) => "how-" + String(n).padStart(2, "0"));
  function howTo(then) {
    const o = $("#how");
    o.innerHTML = '<div class="rail" id="rail">' + PAGES.map((n, k) => '<div class="hpage"><img src="art/' + n + '.webp" alt="How to play, page ' + (k + 1) + '" loading="lazy" draggable="false"></div>').join("") +
      '</div><div class="bot" style="padding-top:8px"><div class="btns"><button class="btn q" id="hskip" style="flex:.6">' + (then ? "Skip" : "Close") + '</button><button class="btn p" id="hnext">Next</button></div></div>';
    ov("how", true);
    const rail = $("#rail"); let i = 0;
    const all = () => rail.scrollWidth <= rail.clientWidth + 4;
    const mark = () => { i = Math.round(rail.scrollLeft / rail.clientWidth); $("#hnext").textContent = all() || i === PAGES.length - 1 ? (then ? "Let's go" : "Got it") : "Next · " + (i + 1) + "/" + PAGES.length; };
    rail.onscroll = mark; mark(); requestAnimationFrame(mark);
    const done = () => { store.set(KEY.how, 1); ov("how", false); o.innerHTML = ""; if (then) then(); };
    $("#hnext").onclick = () => { SFX.play("tap"); if (all() || i >= PAGES.length - 1) return done(); rail.scrollTo({ left: (i + 1) * rail.clientWidth, behavior: "smooth" }); };
    $("#hskip").onclick = () => { SFX.play("tap"); done(); };
  }

  // ---------- title ----------
  function toTitle() {
    REAL = false; VIEW = null; app.classList.remove("realoffer", "pubnew");
    FULL.forEach((id) => ov(id, false)); clearCallouts();
    app.classList.add("titleon");
    const sv = store.get(KEY.save), ok = sv && sv.T && !sv.T.result;
    T = ok ? sv.T : X.newThief("You");
    PANEL = 150; buildScene(); scene("sleep", { none: true });
    const where = ok ? (sv.T.night ? X.DRAGONS[sv.T.d].name + " · night " + sv.T.night : "your first power") : "";
    const o = $("#title");
    // the title is the poster: the Eclipse asleep on his hoard, full bleed, the name in gold
    o.classList.add("poster");
    o.innerHTML = '<div class="logo"><div class="ptag">Three dragons · one heist</div><h1>Dragon Hoard</h1><div class="prule"></div><div class="pracchip">' + (FUN ? "Dark Post · just for fun" : "Dark Post · Game 6") + '</div></div><div class="bot">' +
      '<button class="btn p w" id="startb">' + (ok ? "Continue · " + where : FUN ? "Play for fun" : "Practice vs bots") + '</button><div class="links">' + (ok ? '<button id="fresh">New heist</button>' : "") + '<button id="howb">How to play</button><button id="bestb">Your best</button><a href="rules.pdf" target="_blank" rel="noopener">Rule book</a><a href="/">Dark Post</a></div></div>';
    ov("title", true);
    $("#startb").onclick = () => { SFX.init(); if (ok) { T = sv.T; stage = sv.stage; resume(); } else if (!store.get(KEY.how)) { ov("title", false); howTo(() => start()); } else start(); };
    if (ok) $("#fresh").onclick = () => { SFX.init(); store.del(KEY.save); start(); };
    $("#howb").onclick = () => { SFX.init(); howTo(); };
    $("#bestb").onclick = () => { SFX.init(); bestScreen(); };
    if (!ok) T = null;
    if (PUB) { pubTitle(); landVideo(); } else if (Q.get("practice") !== "1") realOffer();
  }
  // the real run: offered on the title when the game server has one for this player
  async function realOffer() {
    let v = null;
    try { v = await api("GET", "/api/hoard"); } catch (e) { return; }
    if (!v || v.status === "none" || !v.playing || !$("#title").classList.contains("on")) return;
    const me = v.me, bot = $("#title .bot");
    const box = document.createElement("div"); box.className = "realbox";
    let label = "", sub = "";
    if (v.status === "setup") { sub = "Game 6 begins soon. Practise against the bots until the GameMaster starts it."; }
    else if (v.status === "done") { label = "See the results"; sub = "Dragon Hoard is over."; }
    else if (me && me.result) { label = "Your run"; sub = "Your heist is over. The table is revealed when the GameMaster counts."; }
    else { label = me && me.night ? "Continue your real heist · night " + me.night : "Play your real heist"; sub = "This one counts. One run, no restarts."; }
    box.innerHTML = (label ? '<button class="btn p w" id="realb">' + label + "</button>" : "") + '<div class="realsub">' + sub + "</div>";
    bot.insertBefore(box, bot.firstChild);
    app.classList.add("realoffer"); fit();
    const sb = $("#startb"); if (label && sb) { sb.classList.remove("p"); sb.classList.add("s"); sb.textContent = "Practice vs bots"; }
    if (label) $("#realb").onclick = () => { SFX.init(); startReal(v); };
  }
  function startReal(v) {
    REAL = true; useView(v); stage = "";
    app.classList.remove("titleon"); FULL.forEach((id) => ov(id, false)); busy = false;
    if (T.result || v.status === "done") return realEnd();
    if (T.status === "picking") return pickScreen();
    if (T.status === "dusk") return T.nights[T.d] === 0 ? intro() : (buildScene(), toDusk());
    buildScene();
    if (T.N && T.N.moves === 0) return duskPanel();
    scene(LOOKS[F.face(T)]); hud(); controls();
  }
  // the end of the real run: what this player did, and the table once the GameMaster has counted
  function realEnd() {
    if (PUB) return pubEnd();
    stage = "end"; busy = false;
    FULL.forEach((id) => ov(id, false)); clearCallouts();
    const R = T.result, o = $("#end"), end = VIEW && VIEW.status === "done" && VIEW.end;
    const mine = R ? (R.done ? R.nights + " nights · " + R.hearts + (R.hearts === 1 ? " heart" : " hearts") + " left" : R.total + " gold · " + (R.why === "cap" ? "out of nights at " : "burned at ") + X.DRAGONS[R.dragons].name) : "";
    let rows = "", big = R ? (R.done ? "All three robbed" : "Burned out") : "Dragon Hoard", sub = mine, bad = R && !R.done;
    if (end) {
      const face = (n) => { const look = VIEW.faces && VIEW.faces[n]; if (look) THIEF.mine(100 + n, look); return '<span class="face" style="width:40px;height:40px">' + THIEF.sprite(look ? 100 + n : n % 6).replace('class="sprite"', 'class="sprite" style="width:66px;height:113px;margin:-12px 0 0 -13px"') + "</span>"; };
      rows = end.rank.map((r) => '<div class="rrow2' + (r.n === VIEW.n ? " me" : "") + (r.out ? " out" : "") + '"><span class="rk">' + r.place + "</span>" + face(r.n) + "<b>" + (r.n === VIEW.n ? "You" : "P" + r.n) + '</b><span class="rs">' + (r.done ? r.nights + " nights<small>All 3 · " + r.hearts + " hearts left</small>" : r.total + " gold<small>" + (r.why === "never" ? "Did not play" : "Did not finish") + "</small>") + "</span>" + (r.keep ? '<span class="pz">+' + r.keep + ICON.coinI(20) + "</span>" : r.out ? '<span class="pz out">OUT</span>' : '<span class="pz"></span>') + "</div>").join("");
      const me = end.rank.find((r) => r.n === VIEW.n);
      if (me) { big = me.out ? "You're out" : me.keep ? ord(me.place) + " place" : "You survive"; sub = me.keep ? "+" + me.keep + " Dark Post coins" : me.out ? "The last two thieves are eliminated." : mine; bad = !!me.out; }
    } else rows = '<div class="realsub" style="padding:10px 20px">The table is revealed when every thief has finished and the GameMaster counts.</div>';
    o.innerHTML = '<div class="verdict"><div class="lbl2">Dragon Hoard · the real run</div><div class="big' + (bad ? " bad" : "") + '">' + big + '</div><div class="sub">' + sub + '</div></div><div class="ranks">' + rows + '</div><div class="bot"><div class="btns"><button class="btn p" id="totitle">Title</button></div><a class="homelink" href="/">Back to Dark Post</a></div>';
    ov("end", true); SFX.play(bad ? "lose" : "win");
    $("#totitle").onclick = () => { ov("end", false); T = null; toTitle(); };
  }
  function start() { REAL = false; app.classList.remove("titleon"); FULL.forEach((id) => ov(id, false)); T = X.newThief("You"); PS(); report({ e: "start" }); pickScreen(); }
  function resume() {
    app.classList.remove("titleon"); FULL.forEach((id) => ov(id, false)); busy = false;
    if (T.result) return finale();
    if (T.status === "picking") return pickScreen();
    if (T.status === "dusk") return T.nights[T.d] === 0 || stage === "intro" ? intro() : (buildScene(), toDusk());
    buildScene();
    if (T.N && T.N.moves === 0) return duskPanel();
    scene(LOOKS[F.face(T)]); hud(); controls();
  }

  setInterval(() => {
    if (!T || !T.N || T.N.ended || busy || stage !== "night" || document.hidden) return;
    if (mood === "sleep") SFX.play("snore"); else if (mood === "stir") SFX.play("breath", 0.4); else if (mood !== "awake") SFX.play("grumble");
  }, 5200);
  document.addEventListener("pointerdown", () => SFX.init(), { once: true });
  // ---------- desktop: the public page on a wide screen. The game stays a phone-sized column in the middle, the poster
  // fills the window, the rules sit on the left and the world board on the right ----------
  function deskInit() {
    if (!PUB) return;
    const L = document.createElement("aside"); L.id = "deskL"; L.className = "desk-side";
    L.innerHTML = '<div class="dl-tag">Three dragons · one heist</div><div class="dl-name">Dragon Hoard</div><div class="dl-rule"></div><ol class="dl-how">' +
      [["Rob 3 dragons", "250 → 500 → 1000 gold"], ["Grab, then bank", "Banked gold is safe"], ["Don't wake him", "Fewest nights wins"]]
        .map((x) => "<li><b>" + x[0] + "</b><span>" + x[1] + "</span></li>").join("") +
      '</ol><div class="dl-keys"><kbd>1</kbd> small <kbd>2</kbd> big <kbd>3</kbd> gem <kbd>B</kbd> bank</div><div class="dl-free">Free · no sign-up</div>';
    const R = document.createElement("aside"); R.id = "deskR"; R.className = "desk-side";
    R.innerHTML = '<div class="dr-head">World leaderboard</div><div class="dr-list" id="drlist"><p class="dr-none">Loading…</p></div><div class="dr-me" id="drme"></div><button class="dr-share" id="drshare">Copy link to challenge a friend</button>';
    document.body.append(L, R);
    $("#drshare").onclick = async () => { try { await navigator.clipboard.writeText(SITE); $("#drshare").textContent = "Link copied"; setTimeout(() => ($("#drshare").textContent = "Copy link to challenge a friend"), 1800); } catch (e) {} };
    const sizeDesk = () => {
      document.body.classList.toggle("desk", innerWidth >= 760 && innerHeight >= 560);
      document.body.classList.toggle("deskwide", innerWidth >= 1140 && innerHeight >= 560);
      landVideo(); const was = WIDE; useGeo(); if (was !== WIDE && $("#imgbox") && T) { buildScene(); $("#over").innerHTML = crew(); showMood(LOOKS[T.N ? F.face(T) : 0] || "sleep"); }
      fit(); if ($("#intro .lz")) lairFit();
    };
    sizeDesk(); addEventListener("resize", sizeDesk);
    // on a computer the title is a full-window landing; the game itself keeps its portrait column
    const land = () => { const on = app.classList.contains("titleon"); if (document.body.classList.contains("landing") !== on) { document.body.classList.toggle("landing", on); requestAnimationFrame(fit); } landVideo(); };
    new MutationObserver(land).observe(app, { attributes: true, attributeFilter: ["class"] }); land();
    deskBoard(); setInterval(() => { if (!document.hidden) deskBoard(); }, 30000);
  }
  async function deskBoard() {
    if (!PUB || !document.body.classList.contains("deskwide")) return;
    let b = null; try { b = await api("GET", "/api/pub/board"); } catch (e) { return; }
    const list = $("#drlist"); if (!list) return;
    list.innerHTML = b.top.length ? b.top.slice(0, 10).map((x) => '<div class="dr-row' + (x.me ? " me" : "") + '"><span class="dr-rk">' + x.rank + '</span><span class="dr-nm">' + esc(x.name) + '</span><span class="dr-sc">' + (x.done ? x.nights + " nights" : x.total + " gold") + "</span></div>").join("") : '<p class="dr-none">Nobody yet. Be the first thief on the board.</p>';
    $("#drme").innerHTML = b.me ? "You: <b>#" + b.me.rank + "</b> of " + b.of + " · " + (b.me.done ? b.me.nights + " nights" : b.me.total + " gold") : b.of ? b.of + (b.of === 1 ? " thief" : " thieves") + " on the board" : "";
  }
  // the desktop landing breathes: the art team's loop of Vesperax asleep (he opens an eye now and then) behind the real
  // title and buttons. Computers only; the still stays for phones and for anyone who asks their system for less motion.
  let LANDV = null;
  function landVideo() {
    const want = PUB && document.body.classList.contains("desk") && app.classList.contains("titleon") && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = $("#title");
    if (!want) { if (LANDV) { LANDV.pause(); LANDV.remove(); } return; }
    if (!LANDV) {
      LANDV = document.createElement("video"); LANDV.id = "landv";
      Object.assign(LANDV, { muted: true, loop: true, autoplay: true, playsInline: true, preload: "auto", poster: "art/land.jpg" });
      LANDV.setAttribute("muted", ""); LANDV.setAttribute("playsinline", ""); LANDV.setAttribute("aria-hidden", "true"); LANDV.src = "art/land.mp4";
    }
    if (t && LANDV.parentNode !== t) t.insertBefore(LANDV, t.firstChild);
    LANDV.play().catch(() => {});
  }
  // keys on a desktop: 1 2 3 grab, B bank, H hum
  addEventListener("keydown", (e) => {
    if (!PUB || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA)$/.test((e.target && e.target.tagName) || "")) return;
    const id = { "1": "m-small", "2": "m-big", "3": "m-gem", b: "bankb", B: "bankb", h: "humb", H: "humb" }[e.key];
    const el = id && document.getElementById(id);
    if (el && !el.disabled && el.offsetParent) { e.preventDefault(); el.click(); }
  });
  window.__dh = { X, get T() { return T; }, move: (m) => doMove(m), bank: () => doBank(), hum: () => doHum(), start, toTitle, howTo, fit, pickScreen, finale, card: drawCard, real: (v) => startReal(v), get busy() { return busy; } };
  deskInit();
  toTitle();
  if (PUB) pubLinkIn();
})();

}
