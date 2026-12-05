// Dark Post · Game 3 prototype: The Heist.
// Three giant vaults, three rounds. Each round your robber walks to the vault you pick (green is safe, blue is risky,
// red is dangerous), cracks it, and splits the take between the crew bag and their own pocket. Nobody sees anyone
// else's vault, haul, bag or pocket: all a crew has is what its members say in chat. At the end the bags are weighed.
// 1st gets away (its biggest givers earn 5, 3 and 1 coins) and 2nd gets away. 3rd and 4th are caught together: the
// richest pocket is arrested, the other five bribe their way out, and whoever pays the least is eliminated.
(function () {
  "use strict";
  const app = document.getElementById("app"), AV = window.DP_AVATAR;
  // LIVE: the real Heist inside Dark Post (heist.html). Everything is asked of the game; nothing is decided here.
  const LIVE = app.dataset.mode === "live";
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  let rand = Math.random;
  const SP = { v: 1 }; // animation speed; the tests run it fast
  const wait = (ms) => new Promise((r) => setTimeout(r, ms * SP.v));
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pickW = (w) => { const ks = Object.keys(w); let t = ks.reduce((a, k) => a + w[k], 0) * rand(); for (const k of ks) { t -= w[k]; if (t < 0) return k; } return ks[0]; };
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


  // ---------- the rules ----------
  const ROUNDS = 3;
  const VAULTS = {
    G: { name: "Green", faces: [0, 3, 3, 3, 3, 3, 3, 3, 3, 6], word: "Safe", x: 17.5, glow: "#5fd38a", ink: "#a8ecc4" },
    B: { name: "Blue", faces: [0, 2, 3, 4, 5, 6, 8, 10], word: "Balanced", x: 50, glow: "#62a6ff", ink: "#b5d2ff" },
    R: { name: "Red", faces: [0, 0, 0, 0, 0, 12, 15, 18], word: "Danger", x: 82.5, glow: "#ff5d4f", ink: "#ffb4aa" },
  };
  const COLS = ["G", "B", "R"];
  const MAXV = (c) => Math.max(...VAULTS[c].faces); // players only ever see the range: 0 to this
  const RATE = 3; // diamonds per coin when pockets are cashed out at the end (rounded down)
  const roll = (c) => VAULTS[c].faces[Math.floor(rand() * VAULTS[c].faces.length)];
  // Practice, opened from the arena in Dark Post: the game hands over the player's number, the four teams and their own
  // disguise. Nothing is sent back; every other player is a bot wearing a stock disguise.
  const PR = (() => { try {
    if ((document.getElementById("app") || {}).dataset?.mode === "live") return null; // the real game is never practice
    const q = new URLSearchParams(location.search), c = JSON.parse(sessionStorage.getItem("dpHeistPractice") || "null") || {};
    const n = +(c.n || q.get("n")) || 0, ok = (t) => Array.isArray(t) && t.length === 4 && t.every((x) => Array.isArray(x) && x.length === 3 && x.every((v) => Number.isInteger(v) && v > 0));
    let teams = ok(c.teams) ? c.teams : null;
    if (!teams && q.get("t")) { const t = q.get("t").split("-").map((x) => x.split(".").map(Number)); if (ok(t)) teams = t; }
    return n && teams && teams.some((t) => t.includes(n)) ? { n, teams, avatar: c.avatar && +c.n === n ? c.avatar : null } : null;
  } catch (e) { return null; } })();
  const TEAMS = [
    { name: "Team A", short: "A", color: "#E0B040", hat: "#6b5214", cuff: "#8a6c22", nums: [3, 5, 6] },
    { name: "Team B", short: "B", color: "#35C2B0", hat: "#155b53", cuff: "#1f7a70", nums: [16, 7, 13] },
    { name: "Team C", short: "C", color: "#A98BEA", hat: "#3e2d6b", cuff: "#55408f", nums: [15, 2, 12] },
    { name: "Team D", short: "D", color: "#FF7A5C", hat: "#6b2a1c", cuff: "#8f3a28", nums: [8, 9, 1] },
  ];
  if (PR) TEAMS.forEach((t, i) => { t.nums = PR.teams[i].slice(); });
  let FIG = null;
  const figsFor = (looks) => TEAMS.map((t, ti) => t.nums.map((n, si) => { const a = looks && looks[n] ? looks[n] : PR && PR.avatar && n === PR.n ? PR.avatar : AV.PRESETS[PRESET_OF[ti * 3 + si]];
    return { sprite: AV.sprite(a, n).replace(/<\/g><\/g><\/svg>$/, disguise(t) + "</g></g></svg>"), face: AV.draw(a, { label: "P" + n, ring: t.color }).replace("</g></g><circle", disguise(t) + "</g></g><circle") }; }));
  FIG = figsFor(null);
  // the bots: how much they give, which vaults they like, how often they tell the truth, how much they'll pay to escape
  const TYPES = {
    loyal: { give: [0.85, 1], cols: { G: 1, B: 2, R: 3 }, honest: 0.95, bribe: [0.85, 1] },
    hedger: { give: [0.4, 0.7], cols: { G: 3, B: 3, R: 1 }, honest: 0.65, bribe: [0.6, 0.95] },
    greedy: { give: [0, 0.3], cols: { G: 2, B: 2, R: 2 }, honest: 0.2, bribe: [0.4, 0.85] },
    gambler: { give: [0.3, 1], cols: { G: 0.4, B: 1, R: 4 }, honest: 0.5, bribe: [0.5, 0.95] },
  };
  const GEM = (cls) => `<svg viewBox="-14 -14 28 28" class="${cls || "vg-gemsvg"}" aria-hidden="true"><polygon points="-12,-4 -7,-11 7,-11 12,-4 0,12" fill="url(#vg-gem)" stroke="#1b5568" stroke-width="1"/><path d="M-12 -4H12M-7 -11L-4 -4L0 12L4 -4L7 -11M-4 -4L0 -11L4 -4" stroke="#1b5568" stroke-width=".8" fill="none" opacity=".7"/><path d="M-8 -9L-5 -5" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  const D = (n, cls) => `<span class="vg-d${cls ? " " + cls : ""}">${GEM("vg-di")}<b>${n}</b></span>`;
  const name = (p) => "P" + p.n;
  const who = (p) => PR && !p.me ? "P" + p.n + " · bot" : "P" + p.n; // in practice, bots are always called bots
  // the game's own server, with the player's seat cookie
  const api = (method, path, body) => fetch(path, { method, credentials: "same-origin", headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined })
    .then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error || "That did not go through. Try again."); e.http = r.status; throw e; } return j; });
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // ---------- state ----------
  let S = null, screen = "home";
  const choice = { team: 0, slot: 0 };
  if (PR) TEAMS.forEach((t, i) => { const k = t.nums.indexOf(PR.n); if (k >= 0) { choice.team = i; choice.slot = k; } });
  function newGame(ti, si) {
    const kinds = shuffle(["loyal", "loyal", "loyal", "hedger", "hedger", "hedger", "greedy", "greedy", "greedy", "gambler", "gambler"]);
    S = { round: 1, phase: "pick", players: [], chat: [], cur: null, busy: false, end: null, step: 0, gid: Math.random().toString(36).slice(2, 12) + Date.now().toString(36) };
    TEAMS.forEach((t, ti2) => t.nums.forEach((n, si2) => { const me = ti2 === ti && si2 === si;
      S.players.push({ ti: ti2, si: si2, n, me, type: me ? null : kinds.pop(), rounds: [], claims: [], gave: 0, pocket: 0, bonus: 0, kept: 0, coins: 0, wallet: 4 + Math.floor(rand() * 12), bribe: null, fate: "" }); }));
    S.me = S.players.find((p) => p.me);
    S.chat.push({ sys: true, text: "Round 1" });
  }
  const crew = (ti) => S.players.filter((p) => p.ti === ti);
  const mates = () => crew(S.me.ti).filter((p) => !p.me);

  // what a bot says about its round: honest, or one of two lies ("my red was empty", "it all went in the bag")
  function claimFor(p, r) {
    const T = TYPES[p.type];
    if (rand() < T.honest) return { col: r.col, found: r.found, gave: r.gave };
    if (r.found > 0 && r.gave < r.found && rand() < 0.5) return { col: "R", found: 0, gave: 0 };
    return { col: r.col, found: r.found, gave: Math.max(r.gave, r.found) };
  }
  function claimText(c, type) {
    const C = VAULTS[c.col].name;
    const pick = (arr) => arr[Math.floor(rand() * arr.length)];
    if (c.found === 0) return pick([`${C} came up empty.`, `Nothing in ${C}. Sorry crew.`, `${C}. Empty. Nothing to give.`]);
    if (c.gave >= c.found) return pick([`${C} paid ${c.found}. All ${c.gave} in the bag.`, `${c.found} from ${C}. Every one in the bag.`, type === "gambler" ? `Went ${C} and hit ${c.found}! All in.` : `${C}: ${c.found}. Bagged the lot.`]);
    if (c.gave === 0) return pick([`${C} paid ${c.found}. Holding onto it this round.`, `${C}: ${c.found}. Keeping it for now.`]);
    return pick([`${C} paid ${c.found}. Put ${c.gave} in.`, `Got ${c.found} from ${C}, bagged ${c.gave}.`]);
  }
  function botRound(p) {
    const T = TYPES[p.type], col = pickW(T.cols), found = roll(col);
    let frac = T.give[0] + rand() * (T.give[1] - T.give[0]);
    if (S.round === ROUNDS && p.type === "hedger") frac = Math.min(1, frac + 0.2); // hedgers get nervous in the last round
    const gave = Math.round(found * frac), r = { col, found, gave, kept: found - gave };
    p.rounds.push(r); p.gave += gave; p.pocket += r.kept;
    const c = claimFor(p, r); c.text = claimText(c, p.type); p.claims.push(c); // said in chat later, after you stash
  }
  // the crew's own banter: suspicion of repeated empty vaults, and worry about the bag
  function banter() {
    const out = [], cm = mates();
    crew(S.me.ti).forEach((p) => { const empties = p.claims.filter((c) => c && c.found === 0).length;
      if (empties >= 2 && !p.flagged) { const who = cm.find((m) => m !== p && (m.type === "loyal" || m.type === "hedger")); if (who) { p.flagged = true; out.push({ p: who, text: p.me ? `That's ${empties} empty vaults from you, ${name(p)}. Just saying.` : `${name(p)}, ${empties} empty vaults? Really?` }); } } });
    const claimed = crew(S.me.ti).reduce((a, p) => a + p.claims.reduce((b, c) => b + (c ? c.gave : 0), 0), 0);
    if (S.round === 2 && claimed < 14) { const w = cm.find((m) => m.type !== "greedy"); if (w) out.push({ p: w, text: "That's a light bag. Light bags get caught." }); }
    if (S.round === ROUNDS - 1) { const w = cm.find((m) => m.type === "loyal") || cm[0]; out.push({ p: w, text: "Last round next. Whatever you're holding, think about the bag." }); }
    return out;
  }
  const claimedBag = () => S.chat.reduce((a, m) => a + (m.claim ? m.claim.gave : 0), 0); // only what has actually been said in chat

  // ---------- the count ----------
  function settle() {
    const bags = TEAMS.map((t, ti) => crew(ti).reduce((a, p) => a + p.gave, 0));
    const order = [0, 1, 2, 3].map((ti) => ({ ti, j: rand() })).sort((a, b) => bags[b.ti] - bags[a.ti] || a.j - b.j).map((o) => o.ti);
    const first = crew(order[0]).map((p) => ({ p, j: rand() })).sort((a, b) => b.p.gave - a.p.gave || b.p.wallet - a.p.wallet || a.j - b.j).map((o) => o.p); // bonus ties: more coins first, as in the real game
    first.forEach((p, k) => { p.bonus = [5, 3, 1][k]; });
    const caught = [...crew(order[2]), ...crew(order[3])];
    const arrested = caught.map((p) => ({ p, j: rand() })).sort((a, b) => b.p.pocket - a.p.pocket || a.p.wallet - b.p.wallet || a.j - b.j)[0].p;
    arrested.fate = "arrested";
    S.players.forEach((p) => { if (order.indexOf(p.ti) < 2) p.fate = "away"; });
    // tied bags: a coin flip decides (the random order above). Remember which, so the weigh-in can show the flip.
    const flips = []; for (let k = 0; k < 3; k++) if (bags[order[k]] === bags[order[k + 1]]) flips.push([order[k], order[k + 1]]);
    S.end = { bags, order, first, caught, arrested, bribers: caught.filter((p) => p !== arrested), loser: null, flips };
  }
  function bribes(mine) {
    const E = S.end;
    E.bribers.forEach((p) => { if (p.me) p.bribe = Math.max(0, Math.min(p.pocket, mine)); else { const b = TYPES[p.type].bribe; p.bribe = Math.round(p.pocket * (b[0] + rand() * (b[1] - b[0]))); } });
    E.loser = E.bribers.map((p) => ({ p, j: rand() })).sort((a, b) => a.p.bribe - b.p.bribe || a.p.wallet - b.p.wallet || a.j - b.j)[0].p;
    E.loser.fate = "broke";
    E.bribers.forEach((p) => { if (p !== E.loser) p.fate = "bribed"; });
    cashOut();
    const me = S.me; // practice: tell the server how the game ended, for the GM's console
    if (me) prLog({ kind: "end", game: S.gid, fate: me.fate, rank: E.order.indexOf(me.ti) + 1, gave: me.gave, pocket: me.pocket, coins: me.coins });
  }
  // Practice inside Dark Post reports each round and each finished game to the server, under the player's own login,
  // so the Game Master can see who practises and how. Nothing is sent from the real game, and nothing comes back.
  function prLog(body) {
    if (!PR) return;
    try { fetch("/api/heist/practice", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true }).catch(() => {}); } catch (e) {}
  }
  // whoever walks out turns what's left in their pocket into coins; the arrested and the left-behind get nothing
  function cashOut() {
    S.players.forEach((p) => { p.kept = p.fate === "away" ? p.pocket : p.fate === "bribed" ? p.pocket - p.bribe : 0; p.coins = p.fate === "away" || p.fate === "bribed" ? p.bonus + Math.floor(p.kept / RATE) : 0; });
  }

  // ---------- the hall ----------
  // Positions are in a 1000 x 800 box: the stage keeps that shape and everything is placed in percentages of it.
  // The hall's wall and floor run on well past the box on every side, so the art fills the whole screen.
  const XY = { start: [500, 772], bag: [140, 712], drop: [232, 770], mates: [[300, 778], [366, 784]] };
  const vaultFeet = (c) => [VAULTS[c].x * 10 - 112, 604]; // beside the door, so the open vault stays in view
  const pct = ([x, y]) => `left:${x / 10}%;top:${y / 8}%`;
  function hallSVG(rug) {
    const beams = [190, 500, 810].map((x) => `<polygon points="${x - 26},0 ${x + 26},0 ${x + 175},560 ${x - 175},560" fill="url(#vg-beam)"/><ellipse cx="${x}" cy="452" rx="190" ry="34" fill="url(#vg-pool)"/>` +
      `<path d="M${x - 22} 4h44l-6 10h-32z" fill="url(#vg-brassV)"/><ellipse cx="${x}" cy="15" rx="12" ry="4" fill="#fff4c8" opacity=".9"/>`).join("");
    let persp = ""; for (let i = -24; i <= 24; i++) persp += `<line x1="${500 + i * 46}" y1="438" x2="${Math.round(500 + i * 46 + i * 104 * (1962 / 362))}" y2="2400"/>`;
    let rows = ""; [462, 494, 534, 586, 652, 736, 844, 982, 1158, 1382, 1667, 2030].forEach((y) => { rows += `<line x1="-2000" y1="${y}" x2="3000" y2="${y}"/>`; });
    let seams = ""; for (let x = -2000; x <= 3000; x += 125) seams += `<line x1="${x}" y1="-1600" x2="${x}" y2="436"/>`;
    return `<svg class="vg-hallsvg" viewBox="-2000 -1600 5000 4000" preserveAspectRatio="none" aria-hidden="true">
      <rect x="-2000" y="-1600" width="5000" height="2040" fill="url(#vg-wall)"/><g stroke="#000" stroke-opacity=".4" stroke-width="2">${seams}</g><g stroke="#fff" stroke-opacity=".035" stroke-width="1" transform="translate(3 0)">${seams}</g>
      <rect x="-2000" y="104" width="5000" height="5" fill="url(#vg-brassW)" opacity=".45"/><rect x="-2000" y="350" width="5000" height="4" fill="url(#vg-brassW)" opacity=".35"/>
      <rect x="-2000" y="438" width="5000" height="1962" fill="url(#vg-floor)"/><g stroke="#fff" stroke-opacity=".045" stroke-width="1.2">${persp}</g><g stroke="#000" stroke-opacity=".45" stroke-width="2">${rows}</g>
      <rect x="-2000" y="428" width="5000" height="12" fill="url(#vg-brassW)" opacity=".85"/><rect x="-2000" y="440" width="5000" height="10" fill="#000" opacity=".35"/>
      ${beams}
      ${rug === false ? "" : `<ellipse cx="190" cy="760" rx="175" ry="34" fill="#3a1f1d" opacity=".85"/><ellipse cx="190" cy="760" rx="160" ry="27" fill="none" stroke="#b8913f" stroke-opacity=".45" stroke-width="2"/>`}
      </svg>`;
  }
  const DEFS = () => `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${artDefs()}
    <radialGradient id="vg-sackB" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="#ddb177"/><stop offset=".55" stop-color="#a8733f"/><stop offset="1" stop-color="#5e3a1a"/></radialGradient>
    <linearGradient id="vg-sackT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6c08a"/><stop offset="1" stop-color="#93643a"/></linearGradient>
    <linearGradient id="vg-sackL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9c590"/><stop offset=".6" stop-color="#c0915a"/><stop offset="1" stop-color="#8a5c31"/></linearGradient>
    <symbol id="vg-sack" viewBox="0 0 200 200"><ellipse cx="100" cy="189" rx="80" ry="9" fill="#000" opacity=".45"/><path d="M64 68C48 88 24 116 24 148C24 176 58 189 100 189C142 189 176 176 176 148C176 116 152 88 136 68Z" fill="url(#vg-sackB)" stroke="#3a220e" stroke-width="3"/><g fill="none" stroke-linecap="round"><path d="M58 112C66 138 68 160 66 182" stroke="#5a3818" stroke-opacity=".45" stroke-width="2.4"/><path d="M142 110C134 138 132 160 134 182" stroke="#5a3818" stroke-opacity=".45" stroke-width="2.4"/><path d="M100 96C98 128 99 158 100 186" stroke="#5a3818" stroke-opacity=".22" stroke-width="2"/><path d="M44 140C46 116 58 100 72 92" stroke="#f3d29c" stroke-opacity=".38" stroke-width="6"/><path d="M40 160C60 176 140 178 160 160" stroke="#2e1a0a" stroke-opacity=".25" stroke-width="8"/></g><ellipse cx="100" cy="62" rx="50" ry="16" fill="url(#vg-sackT)" stroke="#3a220e" stroke-width="2.5"/><ellipse cx="100" cy="62" rx="42" ry="11" fill="#1e1108"/><g transform="translate(100 24) rotate(4) scale(1.05)"><polygon points="-12,-4 -7,-11 7,-11 12,-4 0,12" fill="url(#vg-gem)" stroke="#16495a" stroke-width="1.2"/><path d="M-12 -4H12M-7 -11L-4 -4L0 12L4 -4L7 -11M-4 -4L0 -11L4 -4" stroke="#16495a" stroke-width=".9" fill="none" opacity=".6"/><path d="M-8 -9L-5 -5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(88 36) rotate(-14) scale(1.0)"><polygon points="-12,-4 -7,-11 7,-11 12,-4 0,12" fill="url(#vg-gem)" stroke="#16495a" stroke-width="1.2"/><path d="M-12 -4H12M-7 -11L-4 -4L0 12L4 -4L7 -11M-4 -4L0 -11L4 -4" stroke="#16495a" stroke-width=".9" fill="none" opacity=".6"/><path d="M-8 -9L-5 -5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(112 35) rotate(12) scale(1.0)"><polygon points="-12,-4 -7,-11 7,-11 12,-4 0,12" fill="url(#vg-gem)" stroke="#16495a" stroke-width="1.2"/><path d="M-12 -4H12M-7 -11L-4 -4L0 12L4 -4L7 -11M-4 -4L0 -11L4 -4" stroke="#16495a" stroke-width=".9" fill="none" opacity=".6"/><path d="M-8 -9L-5 -5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(76 48) rotate(-20) scale(1.0)"><polygon points="-12,-4 -7,-11 7,-11 12,-4 0,12" fill="url(#vg-gem)" stroke="#16495a" stroke-width="1.2"/><path d="M-12 -4H12M-7 -11L-4 -4L0 12L4 -4L7 -11M-4 -4L0 -11L4 -4" stroke="#16495a" stroke-width=".9" fill="none" opacity=".6"/><path d="M-8 -9L-5 -5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(96 47) rotate(-4) scale(1.05)"><polygon points="-12,-4 -7,-11 7,-11 12,-4 0,12" fill="url(#vg-gem)" stroke="#16495a" stroke-width="1.2"/><path d="M-12 -4H12M-7 -11L-4 -4L0 12L4 -4L7 -11M-4 -4L0 -11L4 -4" stroke="#16495a" stroke-width=".9" fill="none" opacity=".6"/><path d="M-8 -9L-5 -5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(116 47) rotate(10) scale(1.05)"><polygon points="-12,-4 -7,-11 7,-11 12,-4 0,12" fill="url(#vg-gem)" stroke="#16495a" stroke-width="1.2"/><path d="M-12 -4H12M-7 -11L-4 -4L0 12L4 -4L7 -11M-4 -4L0 -11L4 -4" stroke="#16495a" stroke-width=".9" fill="none" opacity=".6"/><path d="M-8 -9L-5 -5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(128 52) rotate(22) scale(0.95)"><polygon points="-12,-4 -7,-11 7,-11 12,-4 0,12" fill="url(#vg-gem)" stroke="#16495a" stroke-width="1.2"/><path d="M-12 -4H12M-7 -11L-4 -4L0 12L4 -4L7 -11M-4 -4L0 -11L4 -4" stroke="#16495a" stroke-width=".9" fill="none" opacity=".6"/><path d="M-8 -9L-5 -5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(70 60) rotate(-26) scale(1.0)"><polygon points="-12,-4 -7,-11 7,-11 12,-4 0,12" fill="url(#vg-gem)" stroke="#16495a" stroke-width="1.2"/><path d="M-12 -4H12M-7 -11L-4 -4L0 12L4 -4L7 -11M-4 -4L0 -11L4 -4" stroke="#16495a" stroke-width=".9" fill="none" opacity=".6"/><path d="M-8 -9L-5 -5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(86 61) rotate(-8) scale(1.05)"><polygon points="-12,-4 -7,-11 7,-11 12,-4 0,12" fill="url(#vg-gem)" stroke="#16495a" stroke-width="1.2"/><path d="M-12 -4H12M-7 -11L-4 -4L0 12L4 -4L7 -11M-4 -4L0 -11L4 -4" stroke="#16495a" stroke-width=".9" fill="none" opacity=".6"/><path d="M-8 -9L-5 -5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(104 60) rotate(6) scale(1.1)"><polygon points="-12,-4 -7,-11 7,-11 12,-4 0,12" fill="url(#vg-gem)" stroke="#16495a" stroke-width="1.2"/><path d="M-12 -4H12M-7 -11L-4 -4L0 12L4 -4L7 -11M-4 -4L0 -11L4 -4" stroke="#16495a" stroke-width=".9" fill="none" opacity=".6"/><path d="M-8 -9L-5 -5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(121 61) rotate(16) scale(1.0)"><polygon points="-12,-4 -7,-11 7,-11 12,-4 0,12" fill="url(#vg-gem)" stroke="#16495a" stroke-width="1.2"/><path d="M-12 -4H12M-7 -11L-4 -4L0 12L4 -4L7 -11M-4 -4L0 -11L4 -4" stroke="#16495a" stroke-width=".9" fill="none" opacity=".6"/><path d="M-8 -9L-5 -5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(134 63) rotate(28) scale(0.9)"><polygon points="-12,-4 -7,-11 7,-11 12,-4 0,12" fill="url(#vg-gem)" stroke="#16495a" stroke-width="1.2"/><path d="M-12 -4H12M-7 -11L-4 -4L0 12L4 -4L7 -11M-4 -4L0 -11L4 -4" stroke="#16495a" stroke-width=".9" fill="none" opacity=".6"/><path d="M-8 -9L-5 -5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(100 52) rotate(0) scale(1.35)"><polygon points="-12,-4 -7,-11 7,-11 12,-4 0,12" fill="url(#vg-gem)" stroke="#16495a" stroke-width="1.2"/><path d="M-12 -4H12M-7 -11L-4 -4L0 12L4 -4L7 -11M-4 -4L0 -11L4 -4" stroke="#16495a" stroke-width=".9" fill="none" opacity=".6"/><path d="M-8 -9L-5 -5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g><ellipse cx="100" cy="64" rx="40" ry="6" fill="#000" opacity=".35"/><path d="M50 62A50 16 0 0 0 150 62L142 62A42 11 0 0 1 58 62Z" fill="url(#vg-sackL)" stroke="#3a220e" stroke-width="2.5" stroke-linejoin="round"/><path d="M64 70Q72 75 80 72M92 76Q100 79 108 76M120 72Q128 75 136 70" stroke="#6e4720" stroke-opacity=".55" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M60 84C80 93 120 93 140 84" stroke="#cfa868" stroke-width="7.5" fill="none" stroke-linecap="round"/><path d="M60 84C80 93 120 93 140 84" stroke="#6b4a1f" stroke-width="7.5" fill="none" stroke-dasharray="3 4" opacity=".5"/><path d="M72 89q-10 14-5 30" stroke="#cfa868" stroke-width="4.5" fill="none" stroke-linecap="round"/><path d="M79 90q-4 16 2 28" stroke="#b8904f" stroke-width="4" fill="none" stroke-linecap="round"/><g transform="translate(38 181) rotate(-22) scale(0.8)"><polygon points="-12,-4 -7,-11 7,-11 12,-4 0,12" fill="url(#vg-gem)" stroke="#16495a" stroke-width="1.2"/><path d="M-12 -4H12M-7 -11L-4 -4L0 12L4 -4L7 -11M-4 -4L0 -11L4 -4" stroke="#16495a" stroke-width=".9" fill="none" opacity=".6"/><path d="M-8 -9L-5 -5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(165 183) rotate(18) scale(0.7)"><polygon points="-12,-4 -7,-11 7,-11 12,-4 0,12" fill="url(#vg-gem)" stroke="#16495a" stroke-width="1.2"/><path d="M-12 -4H12M-7 -11L-4 -4L0 12L4 -4L7 -11M-4 -4L0 -11L4 -4" stroke="#16495a" stroke-width=".9" fill="none" opacity=".6"/><path d="M-8 -9L-5 -5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g><path d="M124 13L125.96 18.04L131 20L125.96 21.96L124 27L122.04 21.96L117 20L122.04 18.04Z" fill="#fff"/><path d="M76 29L77.4 32.6L81 34L77.4 35.4L76 39L74.6 35.4L71 34L74.6 32.6Z" fill="#fff"/><path d="M144 40L145.12 42.88L148 44L145.12 45.12L144 48L142.88 45.12L140 44L142.88 42.88Z" fill="#fff"/></symbol>
    <linearGradient id="vg-gem" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1fdff"/><stop offset=".45" stop-color="#9fe3f5"/><stop offset="1" stop-color="#3aa3c4"/></linearGradient>
    <linearGradient id="vg-wall" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="440"><stop offset="0" stop-color="#0c1113"/><stop offset=".6" stop-color="#1c2729"/><stop offset="1" stop-color="#162020"/></linearGradient>
    <linearGradient id="vg-floor" gradientUnits="userSpaceOnUse" x1="0" y1="438" x2="0" y2="1100"><stop offset="0" stop-color="#1a2223"/><stop offset="1" stop-color="#090c0d"/></linearGradient>
    <linearGradient id="vg-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e3a8" stop-opacity=".2"/><stop offset="1" stop-color="#f6e3a8" stop-opacity="0"/></linearGradient>
    <radialGradient id="vg-pool"><stop offset="0" stop-color="#f6e3a8" stop-opacity=".22"/><stop offset="1" stop-color="#f6e3a8" stop-opacity="0"/></radialGradient>
    <linearGradient id="vg-brass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d5c22"/><stop offset=".45" stop-color="#e9c97a"/><stop offset="1" stop-color="#6f511b"/></linearGradient>
    <linearGradient id="vg-brassW" gradientUnits="userSpaceOnUse" x1="-400" y1="0" x2="1400" y2="0"><stop offset="0" stop-color="#6f511b"/><stop offset=".5" stop-color="#e9c97a"/><stop offset="1" stop-color="#6f511b"/></linearGradient>
    <linearGradient id="vg-brassV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0d38a"/><stop offset=".5" stop-color="#b8913f"/><stop offset="1" stop-color="#6f511b"/></linearGradient>
  </defs></svg>`;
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

  function vaultHTML(c, still) {
    const V = VAULTS[c], tag = still ? "div" : "button";
    return `<${tag} ${still ? "" : 'type="button" '}class="vg-vault" data-v="${c}" style="left:${V.x - 15}%;--glow:${V.glow}" aria-label="${V.name} vault: ${V.word.toLowerCase()}">
      <svg class="vg-frame" viewBox="0 0 400 460" aria-hidden="true">${frameSVG(c)}</svg><div class="vg-loot"></div>
      <div class="vg-doorwrap"><svg viewBox="0 0 320 320" aria-hidden="true">${doorSVG(c)}</svg></div>
      <span class="vg-word">${V.word}</span><em class="vg-count"></em></${tag}>`;
  }
  const figHTML = (p, id, at, extra) => `<div class="vg-fig${extra ? " " + extra : ""}" id="${id}" style="${pct(at)};z-index:${Math.round(at[1])};--tc:${TEAMS[p.ti].color}"><i class="vg-shadow"></i><div class="vg-body">${FIG[p.ti][p.si].sprite}</div>${p.me ? `<span class="vg-you">You</span>` : ""}</div>`;
  function stageHTML(ti, si, still) {
    const t = TEAMS[ti], pl = (k) => ({ ti, si: k, me: k === si });
    return `<div class="vg-stage" id="vg-stage">${hallSVG()}${COLS.map((c) => vaultHTML(c, still)).join("")}
      <div class="vg-bag" style="${pct([XY.bag[0] - 70, XY.bag[1] - 140])}">${SACK("vg-bagart")}<span class="vg-tag" style="--tc:${t.color}">${t.short}</span><em class="vg-bagnote">Crew bag</em></div>
      ${[0, 1, 2].filter((k) => k !== si).map((k, i) => figHTML(pl(k), "fig-m" + i, XY.mates[i], "mate")).join("")}${figHTML(pl(si), "fig-me", XY.start)}
      <div class="vg-fx" id="vg-fx"></div></div>`;
  }
  // icons: the crew bag is the sack from the game; your pocket is a stitched jeans pocket
  const SACK = (cls) => `<svg class="${cls}" viewBox="0 0 200 200" aria-hidden="true"><use href="#vg-sack"/></svg>`;
  const BAGI = SACK("vg-bagico");
  const COIN = `<img class="vg-coinico" src="/art/props/coin.webp" alt="">`;
  const POCKET = `<svg viewBox="0 0 24 24" class="vg-pocketico" aria-hidden="true"><path d="M3.5 3.5h17v9.4c0 3.6-3.8 6.4-8.5 7.9-4.7-1.5-8.5-4.3-8.5-7.9z" fill="#3b2a10" stroke="#e0b040" stroke-width="1.7" stroke-linejoin="round"/><path d="M6.2 6.4h11.6v6.3c0 2.5-2.7 4.5-5.8 5.6-3.1-1.1-5.8-3.1-5.8-5.6z" fill="none" stroke="#f7e3a0" stroke-width="1" stroke-dasharray="1.6 1.3" opacity=".85"/></svg>`;
  const ARROW = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  // ---------- motion ----------
  const $ = (id) => document.getElementById(id);
  function place(el, at, ms) { // walk a figure to a spot (feet), with a step bob while moving
    const cur = [parseFloat(el.style.left) * 10, parseFloat(el.style.top) * 8], d = Math.hypot(at[0] - cur[0], at[1] - cur[1]);
    const t = ms != null ? ms : Math.max(250, d * 2.6);
    el.style.transition = `left ${t * SP.v}ms linear, top ${t * SP.v}ms linear`;
    el.classList.toggle("walking", t > 0 && d > 2); el.classList.toggle("left", at[0] < cur[0] - 2);
    requestAnimationFrame(() => { el.style.left = at[0] / 10 + "%"; el.style.top = at[1] / 8 + "%"; el.style.zIndex = Math.round(at[1]); });
    return wait(t + 30).then(() => { el.classList.remove("walking"); });
  }
  function fly(from, to, n, opt) { // diamonds arcing from one spot to another
    opt = opt || {}; const fx = $("vg-fx"); if (!fx) return Promise.resolve();
    const shown = Math.min(n, 14), gap = opt.gap || 55;
    for (let i = 0; i < shown; i++) {
      const g = document.createElement("i"); g.className = "vg-fly"; g.innerHTML = GEM();
      const jx = (rand() - 0.5) * (opt.spread || 40), jy = (rand() - 0.5) * 20;
      g.style.left = (from[0] + jx) / 10 + "%"; g.style.top = (from[1] + jy) / 8 + "%";
      fx.appendChild(g);
      setTimeout(() => { g.style.transition = `left ${520 * SP.v}ms cubic-bezier(.3,.6,.4,1), top ${520 * SP.v}ms cubic-bezier(.5,-.6,.6,1), transform ${520 * SP.v}ms ease-in, opacity ${200 * SP.v}ms ease ${380 * SP.v}ms`;
        g.style.left = (to[0] + (rand() - 0.5) * 16) / 10 + "%"; g.style.top = (to[1] + (rand() - 0.5) * 10) / 8 + "%"; g.style.transform = "translate(-50%,-50%) scale(.6)"; g.style.opacity = "0"; }, (i * gap + 20) * SP.v);
      setTimeout(() => g.remove(), (i * gap + 700) * SP.v);
    }
    if (n > 0) for (let i = 0; i < shown; i++) setTimeout(() => sfx("pick"), (i * gap + 380) * SP.v);
    return wait(shown * gap + 600);
  }
  function popNote(at, html, cls) { const fx = $("vg-fx"); if (!fx) return; const e = document.createElement("div"); e.className = "vg-note " + (cls || ""); e.style.left = at[0] / 10 + "%"; e.style.top = at[1] / 8 + "%"; e.innerHTML = html; fx.appendChild(e); setTimeout(() => e.remove(), 1900 * SP.v); }
  function lootPile(n) { // a pyramid of diamonds standing in the open vault
    const rows = [5, 4, 3, 2, 1], shown = Math.min(n, 15); let left = shown, html = "";
    for (const cap of rows) { if (left <= 0) break; const k = Math.min(cap, left); left -= k; html += `<div class="vg-row">${Array.from({ length: k }, (_, i) => `<i style="--d:${(shown - left - k + i) * 40}ms">${GEM()}</i>`).join("")}</div>`; }
    return html;
  }

  // ---------- one round ----------
  async function pickVault(c) {
    if (S.phase !== "pick" || S.busy) return;
    S.busy = true; S.phase = "open";
    if (LIVE) {
      panel();
      try { const r = await api("POST", "/api/heist/open", { col: c }); S.cur = { col: c, found: r.found }; }
      catch (e) { S.busy = false; toast(e.message); return liveLoad(true); }
    } else {
      S.cur = { col: c, found: roll(c) };
      mates().concat(S.players.filter((p) => p.ti !== S.me.ti)).forEach(botRound); // everyone else plays their round at the same time
    }
    panel(); sfx("step");
    const v = document.querySelector(`.vg-vault[data-v="${c}"]`), me = $("fig-me");
    document.querySelectorAll(".vg-vault").forEach((x) => x.classList.toggle("dim", x !== v));
    await place(me, vaultFeet(c));
    v.classList.add("spin"); tone(330, 0.6, "triangle", 0.04, 880); await wait(800);
    v.classList.add("unlock"); for (let i = 0; i < 3; i++) tone(140 - i * 20, 0.08, "square", 0.04, null, i * 0.07); await wait(450);
    v.classList.add("open"); noise(0.3, 0.08); tone(70, 0.6, "sine", 0.07, 40); await wait(900);
    const f = S.cur.found, V = VAULTS[c];
    v.querySelector(".vg-loot").innerHTML = lootPile(f); v.classList.add(f ? "rich" : "empty");
    const cnt = v.querySelector(".vg-count"); cnt.innerHTML = f ? `+${f}` : "Empty"; cnt.classList.add("on");
    if (f) { sfx("win"); } else tone(180, 0.5, "sawtooth", 0.04, 90);
    await wait(f ? 900 : 1100);
    if (f) { await fly([V.x * 10, 320], [vaultFeet(c)[0], 520], f, { gap: 45 }); v.querySelector(".vg-loot").innerHTML = ""; }
    S.phase = f ? "split" : "stash"; S.split = f ? Math.round(f / 2) : 0; S.busy = false; panel();
    if (!f) await stash(0);
  }
  async function stash(g) {
    if (S.busy && S.phase !== "stash") return;
    S.busy = true; S.phase = "stash";
    if (LIVE) {
      try { const r = await api("POST", "/api/heist/stash", { gave: g }); L.view = r.view; }
      catch (e) { S.busy = false; toast(e.message); return liveLoad(true); }
    }
    const f = S.cur.found, kept = f - g, me = $("fig-me");
    const r = { col: S.cur.col, found: f, gave: g, kept }; S.me.rounds.push(r); S.me.gave += g; S.me.pocket += kept;
    panel();
    await place(me, XY.drop);
    if (g) { await fly([XY.drop[0], XY.drop[1] - 70], [XY.bag[0], XY.bag[1] - 70], g, { gap: 50, spread: 20 }); const b = document.querySelector(".vg-bag"); b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); popNote([XY.bag[0], XY.bag[1] - 150], `+${g} in the bag`, "bag"); }
    if (kept) { popNote([XY.drop[0], XY.drop[1] - 150], `+${kept} in your pocket`, "pocket"); me.classList.remove("pat"); void me.offsetWidth; me.classList.add("pat"); tone(660, 0.12, "sine", 0.05); await wait(700); }
    document.querySelectorAll(".vg-vault").forEach((x) => { x.classList.remove("dim", "spin", "unlock", "open", "rich", "empty"); x.querySelector(".vg-count").classList.remove("on"); });
    S.phase = "talk"; S.busy = false; S.talked = false; panel();
    if (LIVE) return; // the crew is real: what they say comes through the team chat
    // the crew's reports come in one at a time
    for (const p of mates()) { S.typing = p; panel(); await wait(900 + rand() * 500); S.typing = null; const cl = p.claims[p.claims.length - 1]; S.chat.push({ p, text: cl.text, claim: cl, round: S.round }); tone(520, 0.08, "sine", 0.03); panel(); }
    for (const b of banter()) { S.typing = b.p; panel(); await wait(800); S.typing = null; S.chat.push({ p: b.p, text: b.text, round: S.round }); panel(); }
  }
  function sayClaim(c) {
    if (S.talked) return;
    if (LIVE) return liveSay(c);
    S.talked = true;
    if (c) { c.text = myText(c); S.me.claims.push(c); S.chat.push({ p: S.me, text: c.text, claim: c, round: S.round }); tone(700, 0.08, "sine", 0.03); }
    else S.me.claims.push(null);
    const rd = S.me.rounds[S.me.rounds.length - 1];
    if (rd) prLog({ kind: "round", game: S.gid, round: S.round, col: rd.col, found: rd.found, gave: rd.gave, claim: c ? { col: c.col, found: c.found, gave: c.gave } : null });
    panel();
  }
  function nextRound() {
    if (S.phase !== "talk" || S.busy) return;
    if (!S.talked) sayClaim(null);
    if (S.round >= ROUNDS) { settle(); S.step = 0; go("count"); return; }
    S.round++; S.phase = "pick"; S.cur = null; S.claimCol = S.claimGave = S.claimFound = null; const me = $("fig-me"); place(me, XY.start, 0); S.chat.push({ sys: true, text: `Round ${S.round}` });
    hud(); panel();
  }

  // ---------- what you see over the art ----------
  const faceOf = (p) => `<span class="vg-face">${FIG[p.ti][p.si].face}</span>`;
  function myText(c) { // your claim, word for word, so the draft you see is what gets sent
    const C = VAULTS[c.col].name;
    if (c.found === 0) return `${C} came up empty.`;
    if (c.gave >= c.found) return `${C} paid ${c.found}. All ${c.gave} in the bag.`;
    if (c.gave === 0) return `${C} paid ${c.found}. Keeping it this round.`;
    return `${C} paid ${c.found}. Put ${c.gave} in.`;
  }
  function draft() {
    const r = S.me.rounds[S.me.rounds.length - 1], col = S.claimCol || r.col;
    const found = Math.min(MAXV(col), S.claimFound != null ? S.claimFound : r.found), gave = Math.min(found, S.claimGave != null ? S.claimGave : r.gave);
    return { col, found, gave, lie: col !== r.col || found !== r.found || gave !== r.gave };
  }
  const bubble = (p, text, cls) => `<div class="vg-msg${p.me ? " mine" : ""}${cls ? " " + cls : ""}">${faceOf(p)}<p class="bubble${p.me ? " right" : ""}"><b>${who(p)}</b>${text}</p></div>`;
  function chatHTML() {
    let rows = S.chat.slice(-16).map((m) => m.sys ? `<p class="vg-sys">${esc(m.text)}</p>` : m.gm ? `<div class="vg-msg gm"><span class="vg-face vg-gmface">GM</span><p class="bubble"><b>Game Master</b>${esc(m.text)}</p></div>` : bubble(m.p, esc(m.text))).join("");
    if (S.typing) rows += bubble(S.typing, `<span class="vg-dots"><i></i><i></i><i></i></span>`);
    else if (S.phase === "talk" && !S.talked) { const d = draft(); rows += bubble(S.me, esc(myText(d)), "draft" + (d.lie ? " lie" : "")); }
    if (LIVE) return `<div class="vg-chathead"><b>${TEAMS[S.me.ti].name} · team chat</b><a class="vg-chatlink" href="/">Full chat in the estate</a></div><div class="vg-thread" id="vg-thread">${rows || '<p class="vg-sys">Nothing said yet</p>'}</div>`;
    return `<div class="vg-chathead"><b>${TEAMS[S.me.ti].name}</b><span class="vg-claimed" title="What your crew says is in the bag">${BAGI}<strong>${claimedBag()}</strong><small>claimed</small></span></div><div class="vg-thread" id="vg-thread">${rows}</div>`;
  }
  const oddsCol = (c) => { const V = VAULTS[c], m = MAXV(c);
    return `<button type="button" class="vg-pick" data-v="${c}" style="--glow:${V.glow};--reach:${(m / MAXV("R")) * 100}%" aria-label="${V.name}: 0 to ${m} diamonds"><b>${V.word}</b><span class="vg-range"><span>0</span><i></i><span>${m}</span></span><span class="vg-reach"><i></i></span></button>`; };
  function actionHTML() {
    const ph = S.phase, f = S.cur ? S.cur.found : 0;
    if (ph === "pick" && S.confirm) { const V = VAULTS[S.confirm];
      return `<div class="vg-confirm" style="--glow:${V.glow}"><h3>Open the <b>${V.name}</b> vault?</h3><p>${V.word} · 0 to ${MAXV(S.confirm)} · you can’t change it after</p></div>` +
        `<div class="vg-row2"><button type="button" class="btn" id="vg-yes">Yes, open ${V.name}</button><button type="button" class="vg-skip" id="vg-no">Back</button></div>`; }
    if (ph === "pick") return `<p class="vg-cue">${LIVE ? "Round " + S.round + " · " : ""}Pick a vault</p><div class="vg-odds">${COLS.map(oddsCol).join("")}</div>${LIVE ? `<a class="vg-skip vg-prlink" href="${practiceHref()}">Not sure? Practice vs bots first</a>` : ""}`;
    if (ph === "split") { const g = S.split;
      return `<div class="vg-split"><button type="button" class="vg-side sbag" data-q="all" aria-label="All in the bag">${BAGI}<strong id="vg-sb">${g}</strong><small>Bag</small></button>` +
        `<input type="range" id="vg-range" min="0" max="${f}" step="1" value="${g}" aria-label="Diamonds into the crew bag">` +
        `<button type="button" class="vg-side pocket" data-q="none" aria-label="Keep it all">${POCKET}<strong id="vg-sp">${f - g}</strong><small>Pocket</small></button></div>` +
        `<button type="button" class="btn" id="vg-stash">Stash</button>`; }
    if (ph === "wait") return liveWaitHTML();
    if (ph === "talk") {
      if (S.talked) return LIVE ? liveWaitHTML() : `<button type="button" class="btn" id="vg-next">${S.round >= ROUNDS ? "The count" : "Next round"}</button>`;
      const d = draft();
      return `<div class="vg-tell${d.lie ? " lie" : ""}"><div class="vg-tellrow"><span class="vg-lbl">${d.lie ? "Lie" : "Tell"}</span>` +
        `<div class="vg-cols">${COLS.map((c) => `<button type="button" class="vg-cc${d.col === c ? " on" : ""}" data-cc="${c}" style="--glow:${VAULTS[c].glow}" aria-label="${VAULTS[c].name}"></button>`).join("")}</div>` +
        `</div><div class="vg-tellrow two">` +
        `<div class="vg-step"><small>Found</small><button type="button" class="vg-st" data-sk="found" data-st="-1" aria-label="Found less">−</button><b>${D(d.found)}</b><button type="button" class="vg-st" data-sk="found" data-st="1" aria-label="Found more">+</button></div>` +
        `<div class="vg-step"><small>In bag</small><button type="button" class="vg-st" data-sk="gave" data-st="-1" aria-label="Put in less">−</button><b>${D(d.gave)}</b><button type="button" class="vg-st" data-sk="gave" data-st="1" aria-label="Put in more">+</button></div></div></div>` +
        `<div class="vg-row2"><button type="button" class="btn" id="vg-say">Send</button><button type="button" class="vg-skip" id="vg-quiet">Skip</button></div>`;
    }
    return ""; // opening and stashing: nothing to press, just watch
  }
  function hud() {
    const p = $("vg-pips"), h = $("vg-hud"); if (!h) return;
    p.innerHTML = Array.from({ length: ROUNDS }, (_, i) => `<i class="${i < S.round - (S.phase === "pick" ? 1 : 0) ? "done" : i === S.round - 1 ? "cur" : ""}"></i>`).join("") + `<b>${S.round}/${ROUNDS}</b>`;
    h.innerHTML = `${faceOf(S.me)}<span title="You put in the crew bag">${BAGI}<b>${S.me.gave}</b></span><span title="In your pocket">${POCKET}<b>${S.me.pocket}</b></span>`;
  }
  function panel() { const a = $("vg-action"), c = $("vg-chatbox"); if (!a) return;
    a.innerHTML = actionHTML(); c.innerHTML = chatHTML(); hud();
    const th = $("vg-thread"); if (th) th.scrollTop = th.scrollHeight;
    const rg = $("vg-range"); if (rg) rg.oninput = () => { S.split = +rg.value; $("vg-sb").textContent = S.split; $("vg-sp").textContent = S.cur.found - S.split; }; }

  // ---------- screens: the hall fills the screen; the top bar and the dock sit on it ----------
  const backBtn = `<button type="button" class="vg-iconbtn" id="vg-back" aria-label="Back">${ARROW}</button>`;
  function frame(cls, tc, top, stage, dock, over) {
    return `<section class="vg-screen ${cls}${PR ? " vg-practice" : ""}" style="--tc:${tc}"><div class="vg-stagebox">${stage}</div>${over != null ? `<div class="vg-over" id="vg-over">${over}</div>` : ""}<div class="vg-top">${top}</div>${PR ? `<span class="vg-prtag">Practice</span>` : LIVE ? `<span class="vg-prtag live">Game 3 · live</span>` : ""}<div class="vg-dock">${dock}</div></section>`;
  }
  function go(s) { screen = s; render(); }
  function render() { if (LIVE && !S) return liveLoad(); if (screen === "home") renderHome(); else if (screen === "play") renderPlay(); else renderCount(); }
  function renderHome() {
    const t = TEAMS[choice.team];
    const ladder = `<div class="vg-ladder">
      <div><span class="vg-lico">${SACK("")}<img class="vg-lcoin" src="/art/props/coin.webp" alt=""></span><b>1st</b><small>Escape. Top givers win bonus coins.</small></div>
      <div><span class="vg-lico">${SACK("")}</span><b>2nd</b><small>Escape.</small></div>
      <div class="bad"><span class="vg-lico cop">${COPS[0]}</span><b>3rd · 4th</b><small>Caught. Greediest player arrested, smallest bribe eliminated. Ties: more coins is safe.</small></div>
      <div class="cash"><span class="vg-lico">${POCKET}<img class="vg-lcoin" src="/art/props/coin.webp" alt=""></span><b>The end</b><small>Get out and your pocket turns into coins.</small></div></div>`;
    if (PR) {
      app.innerHTML = frame("vg-home", t.color, `${backBtn}<h1 class="vg-title">The Heist</h1><span class="vg-sp"></span>`, stageHTML(choice.team, choice.slot, true),
        `<div class="vg-action">${ladder}<div class="vg-meline">${FIG[choice.team][choice.slot].face}<b>You are P${PR.n}</b><span style="color:${t.color}">${t.name}</span></div>
          <button type="button" class="btn" id="vg-go">Start practice</button><small class="vg-foot">Against 11 bots. Nothing here counts.</small></div>`);
      return;
    }
    app.innerHTML = frame("vg-home", t.color, `<span class="vg-sp"></span><h1 class="vg-title">The Heist</h1><span class="vg-sp"></span>`, stageHTML(choice.team, choice.slot, true),
      `<div class="vg-action">${ladder}
        <div class="vg-teams">${TEAMS.map((tm, i) => `<button type="button" class="vg-team${i === choice.team ? " on" : ""}" data-t="${i}" style="--tc:${tm.color}" aria-label="${tm.name}">${tm.short}</button>`).join("")}</div>
        <div class="vg-who">${t.nums.map((n, si) => `<button type="button" class="vg-me${si === choice.slot ? " on" : ""}" data-s="${si}">${FIG[choice.team][si].face}<b>P${n}</b></button>`).join("")}</div>
        <button type="button" class="btn" id="vg-go">Start</button><small class="vg-foot">You vs 11 bots. Some of them lie.</small></div>`);
  }
  function renderPlay() {
    if (LIVE && !S.me) { // watching: the hall, and what is happening
      app.innerHTML = frame("vg-play", "#E0B040", `${backBtn}<span class="vg-sp"></span><span class="vg-sp"></span>`, `<div class="vg-stage" id="vg-stage">${hallSVG(false)}${COLS.map((c) => vaultHTML(c, true)).join("")}</div>`, `<div class="vg-action" id="vg-action">${liveWaitHTML()}</div>`);
      return;
    }
    app.innerHTML = frame("vg-play", TEAMS[S.me.ti].color, `${backBtn}<div class="vg-pips" id="vg-pips"></div><div class="vg-counters" id="vg-hud"></div>`, stageHTML(S.me.ti, S.me.si),
      `<div class="vg-chat" id="vg-chatbox"></div><div class="vg-action" id="vg-action"></div>`);
    panel();
  }

  // ---------- the count: five beats, one tap each ----------
  const STEPS = ["weigh", "away", "caught", "bribe", "cash", "truth"];
  const rankWord = ["1st", "2nd", "3rd", "4th"];
  const headline = (big, sub, cls) => `<div class="vg-headline ${cls || ""}"><h2>${big}</h2>${sub ? `<p>${sub}</p>` : ""}</div>`;
  const nextBtn = (label) => `<button type="button" class="btn" id="vg-beat">${label || "Next"}</button>`;
  function renderCount() {
    const st = STEPS[S.step], pips = STEPS.map((s, i) => `<i class="${i < S.step ? "done" : i === S.step ? "cur" : ""}"></i>`).join("");
    const stage = `<div class="vg-stage vg-countstage" id="vg-stage">${hallSVG(false)}${COLS.map((c) => `<div class="vg-bgvault" style="left:${VAULTS[c].x - 15}%">${vaultMini(c)}</div>`).join("")}<div class="vg-scene" id="vg-scene"></div><div class="vg-fx" id="vg-fx"></div></div>`;
    app.innerHTML = frame("vg-countscr" + (st === "truth" ? " vg-truth" : ""), S.me ? TEAMS[S.me.ti].color : "#E0B040", `${backBtn}<div class="vg-pips">${pips}</div><span class="vg-sp"></span>`, stage, `<div class="vg-action" id="vg-say"></div>`, st === "truth" ? "" : null);
    if (st === "truth") renderTruth(); else beat(st);
  }
  async function beat(st) {
    const E = S.end, sc = $("vg-scene"), say = $("vg-say"), myRank = S.me ? E.order.indexOf(S.me.ti) : -1, T = S.me ? TEAMS[S.me.ti] : TEAMS[0];
    S.busy = true;
    if (st === "weigh") {
      sc.innerHTML = E.order.slice().reverse().map((ti, k) => { const r = 3 - k, size = 60 + Math.min(1, E.bags[ti] / Math.max(...E.bags, 1)) * 60, t = TEAMS[ti];
        return `<div class="vg-sack${ti === S.me.ti ? " mine" : ""}" style="left:${12 + k * 25}%;--tc:${t.color};--sz:${size}%;--d:${k * 0.9}s"><div class="vg-sackimg">${SACK("vg-bagart")}<span class="vg-tag">${t.short}</span></div><strong>${E.bags[ti]}</strong><b>${rankWord[r]}</b><small>${t.name}${ti === S.me.ti ? " · you" : ""}</small></div>`; }).join("");
      await wait(4200);
      if (E.flips && E.flips.length) { // practice: tied bags are settled by a coin flip, shown here
        const fl = document.createElement("div"); fl.className = "vg-flip";
        fl.innerHTML = `<img src="/art/props/coin.webp" alt=""><b>Tied bags</b><span>${E.flips.map((f) => `${TEAMS[f[0]].name} wins the flip over ${TEAMS[f[1]].name}`).join("<br>")}</span>`;
        sc.appendChild(fl); tone(900, 0.08, "square", 0.03); await wait(2600); fl.remove();
      }
      if (myRank < 0) say.innerHTML = headline("The bags are weighed", `${TEAMS[E.order[0]].name} · ${TEAMS[E.order[1]].name} escape`, "") + nextBtn();
      else say.innerHTML = headline(`<span style="color:${T.color}">${T.name}</span> · ${rankWord[myRank]}`, myRank < 2 ? "Escapes" : "Caught", myRank < 2 ? "good" : "bad") + nextBtn();
    }
    if (st === "away") {
      const top = [E.order[0], E.order[1]];
      sc.innerHTML = top.map((ti, k) => crew(ti).map((p, i) => `<div class="vg-fig still away" style="${pct([170 + k * 380 + i * 110, 700])};z-index:700;--tc:${TEAMS[ti].color};--d:${(k * 3 + i) * 0.25}s"><i class="vg-shadow"></i><div class="vg-body">${FIG[p.ti][p.si].sprite}</div>${p.me ? `<span class="vg-you">You</span>` : ""}${p.bonus ? `<span class="vg-coin" style="--d:${1.6 + i * 0.4}s"><img src="/art/props/coin.webp" alt=""><b>+${p.bonus}</b></span>` : ""}<span class="vg-name">${name(p)}</span></div>`).join("")).join("") +
        `<div class="vg-banner" style="left:28%;--tc:${TEAMS[top[0]].color}">1st · ${TEAMS[top[0]].name}</div><div class="vg-banner" style="left:72%;--tc:${TEAMS[top[1]].color}">2nd · ${TEAMS[top[1]].name}</div>`;
      sfx("win"); await wait(2600);
      say.innerHTML = (myRank < 0 ? headline("They escape", "", "good") : myRank < 2 ? headline("You escaped", S.me.bonus ? `${COIN}+${S.me.bonus} bonus` : "", "good") : headline("They escape", "Not you", "bad")) + nextBtn();
    }
    if (st === "caught") {
      const C = E.caught;
      sc.innerHTML = `<div class="vg-cop" style="${pct([90, 720])}">${COPS[0].replace("<svg ", '<svg class="vg-copsvg" ')}</div>` + C.map((p, i) => `<div class="vg-fig still" id="cf-${i}" style="${pct([230 + i * 128, 720])};z-index:720;--tc:${TEAMS[p.ti].color}"><i class="vg-shadow"></i><div class="vg-body">${FIG[p.ti][p.si].sprite}</div>${p.me ? `<span class="vg-you">You</span>` : ""}<span class="vg-name">${name(p)}</span><span class="vg-pocket" id="cp-${i}"></span><img class="vg-stamp" id="cs-${i}" src="/art/night1/stamp-out.webp" alt="Out"></div>`).join("");
      const ord = C.map((p, i) => ({ p, i })).sort((a, b) => a.p.pocket - b.p.pocket);
      for (const { p, i } of ord) { await wait(650); const el = $("cp-" + i); el.innerHTML = `${POCKET}${p.pocket}`; el.classList.add("on"); tone(300 + p.pocket * 25, 0.12, "triangle", 0.05); }
      await wait(900); const ai = C.indexOf(E.arrested); $("cs-" + ai).classList.add("on"); $("cf-" + ai).classList.add("out"); sfx("caught");
      say.innerHTML = headline(`${E.arrested.me ? "You're" : name(E.arrested) + " is"} arrested`, (C.filter((p) => p.pocket === E.arrested.pocket).length > 1 ? `Tied at ${POCKET}${E.arrested.pocket} · ${E.arrestBy === "chance" ? "same coins, chance" : "fewer coins"}` : `Greediest · ${POCKET}${E.arrested.pocket}`), "bad") + nextBtn();
    }
    if (st === "bribe") {
      const C = E.caught, me = S.me, mine = !!me && E.bribers.includes(me);
      sc.innerHTML = C.map((p, i) => `<div class="vg-fig still${p === E.arrested ? " out gone" : ""}" id="cf-${i}" style="${pct([150 + i * 140, 720])};z-index:720;--tc:${TEAMS[p.ti].color}"><i class="vg-shadow"></i><div class="vg-body">${FIG[p.ti][p.si].sprite}</div>${p.me ? `<span class="vg-you">You</span>` : ""}<span class="vg-name">${name(p)}</span><span class="vg-pocket" id="cp-${i}"></span><img class="vg-stamp${p === E.arrested ? " on" : ""}" id="cs-${i}" src="/art/night1/stamp-out.webp" alt="Out"></div>`).join("");
      const reveal = async () => {
        say.innerHTML = ""; const ord = C.map((p, i) => ({ p, i })).filter((o) => o.p !== E.arrested).sort((a, b) => a.p.bribe - b.p.bribe);
        for (const { p, i } of ord.slice().reverse()) { await wait(650); const el = $("cp-" + i); el.innerHTML = `Paid ${D(p.bribe)}`; el.classList.add("on"); tone(260 + p.bribe * 20, 0.12, "triangle", 0.05); }
        await wait(900); const li = C.indexOf(E.loser); $("cs-" + li).classList.add("on"); $("cf-" + li).classList.add("out"); sfx("caught");
        say.innerHTML = headline(`${E.loser.me ? "You're" : name(E.loser) + " is"} eliminated`, (E.loserBy === "gm" ? `${E.loser.me ? "You had" : name(E.loser) + " had"} ${D(E.loser.bribe)} · the Game Master's call` : E.bribers.filter((p) => p.bribe === E.loser.bribe).length > 1 ? `Tied at ${D(E.loser.bribe)} · ${E.loserBy === "chance" ? "same coins, chance" : "fewer coins"}` : `Smallest bribe · ${D(E.loser.bribe)}`), "bad") + nextBtn("Cash out");
        S.busy = false;
      };
      if (LIVE && !E.done) {
        if (mine && E.myBribe == null) {
          say.innerHTML = `<div class="vg-split"><div class="vg-side pocket">${POCKET}<strong id="vg-bb">${me.pocket}</strong><small>Bribe</small></div><input type="range" id="vg-brange" min="0" max="${me.pocket}" value="${me.pocket}" aria-label="Your bribe"><div class="vg-side coins">${COIN}<strong id="vg-bk">0</strong><small>Coins</small></div></div>` +
            `<p class="vg-cue">Secret until everyone has paid · smallest bribe is eliminated</p><button type="button" class="btn" id="vg-pay">Pay</button>`;
          const r = $("vg-brange"); r.oninput = () => { $("vg-bb").textContent = r.value; $("vg-bk").textContent = Math.floor((me.pocket - r.value) / RATE); };
          $("vg-pay").onclick = async () => { $("vg-pay").disabled = true; try { await api("POST", "/api/heist/bribe", { amount: +r.value }); L.view = null; await liveLoad(false); S.step = STEPS.indexOf("bribe"); go("count"); } catch (e) { toast(e.message); $("vg-pay").disabled = false; } };
        } else say.innerHTML = headline(mine ? `You paid ${D(E.myBribe)}` : "Bribes are being paid", "The result comes when the Game Master closes the bribes", "") + `<a class="btn" href="/">Back to the estate</a>`;
        S.busy = false; return;
      }
      if (LIVE) { await reveal(); return; }
      if (mine) {
        say.innerHTML = `<div class="vg-split"><div class="vg-side pocket">${POCKET}<strong id="vg-bb">${me.pocket}</strong><small>Bribe</small></div><input type="range" id="vg-brange" min="0" max="${me.pocket}" value="${me.pocket}" aria-label="Your bribe"><div class="vg-side coins">${COIN}<strong id="vg-bk">0</strong><small>Coins</small></div></div>` +
          `<p class="vg-cue">Smallest bribe is eliminated</p><button type="button" class="btn" id="vg-pay">Pay</button>`;
        const r = $("vg-brange"); r.oninput = () => { $("vg-bb").textContent = r.value; $("vg-bk").textContent = Math.floor((me.pocket - r.value) / RATE); };
        $("vg-pay").onclick = () => { bribes(+r.value); reveal(); };
        S.busy = false; return;
      }
      bribes(0); await reveal(); return;
    }
    if (st === "cash") {
      const surv = E.order.flatMap((ti) => crew(ti)).filter((p) => p.fate === "away" || p.fate === "bribed"), gap = 1000 / (surv.length + 1), me = S.me;
      sc.innerHTML = surv.map((p, i) => `<div class="vg-fig still small" id="cf-${i}" style="${pct([gap * (i + 1), 720])};z-index:720;--tc:${TEAMS[p.ti].color}"><i class="vg-shadow"></i><div class="vg-body">${FIG[p.ti][p.si].sprite}</div>${p.me ? `<span class="vg-you">You</span>` : ""}<span class="vg-name">${name(p)}</span><span class="vg-pocket on" id="cp-${i}">${D(p.kept)}</span></div>`).join("");
      say.innerHTML = `<p class="vg-cue vg-rate">${D(RATE)} = ${COIN}1</p>`;
      for (let i = 0; i < surv.length; i++) { await wait(420); const el = $("cp-" + i), p = surv[i]; el.innerHTML = `${COIN}+${p.coins}`; el.classList.add("cashed"); tone(520 + p.coins * 18, 0.1, "sine", 0.05); }
      await wait(700); sfx("win");
      const mine = me && (me.fate === "away" || me.fate === "bribed");
      say.innerHTML = (!me ? headline("Paid out", "", "good") : mine ? headline(`${COIN}+${me.coins}`, `${POCKET}${me.kept} kept${me.bonus ? ` · +${me.bonus} bonus` : ""}`, "good") : headline("No coins", me.fate === "arrested" ? "Pocket seized" : "Eliminated", "bad")) + nextBtn("The truth");
    }
    S.busy = false;
  }
  // The end: one line per player (what happened to them, their bag, their pocket, the coins they won), in the order
  // the crews were weighed. A tap opens a player's three rounds. In practice a red "Lied" marks anyone who misled
  // their crew; in the real game the chat is free text, so nothing is marked.
  const FATE = { away: ["Escaped", "good"], bribed: ["Bribed out", "good"], arrested: ["Arrested", "bad"], broke: ["Eliminated", "bad"] };
  const liedAt = (p, k) => { const c = p.claims[k], rd = p.rounds[k]; return !LIVE && !!c && !!rd && !!rd.col && (c.col !== rd.col || c.found !== rd.found || c.gave !== rd.gave); };
  const lied = (p) => p.rounds.some((rd, k) => liedAt(p, k));
  const myStats = (p) => `<div class="vg-mystats"><span>${BAGI}<b>${p.gave}</b><small>Bag</small></span><span>${POCKET}<b>${p.pocket}</b><small>Pocket</small></span><span class="cn">${COIN}<b>+${p.coins}</b><small>Coins</small></span></div>`;
  function renderTruth() {
    const E = S.end, me = S.me || { fate: "", gave: 0, pocket: 0, coins: 0 }, out = me.fate === "arrested" || me.fate === "broke";
    const round = (p, rd, k) => {
      const dot = (col) => `<i class="vg-dot" style="--glow:${VAULTS[col].glow}"></i>`;
      if (!rd.col) return `<li><b>R${k + 1}</b><span class="vg-rmiss">Missed</span></li>`;
      const c = p.claims[k], lie = liedAt(p, k);
      return `<li class="${lie ? "lie" : ""}"><b>R${k + 1}</b>${dot(rd.col)}<span>Found <strong>${rd.found}</strong> · put <strong>${rd.gave}</strong> in</span>${lie ? `<em>said ${dot(c.col)}${c.found} · ${c.gave} in</em>` : ""}</li>`;
    };
    const extra = (p) => (p.bonus ? `<li class="plus"><b>+${p.bonus}</b><span>Bonus coins, a top giver</span></li>` : "") + (p.bribe != null && (p.fate === "bribed" || p.fate === "broke") ? `<li><b>${GEM("vg-gemico")}</b><span>Bribed <strong>${p.bribe}</strong></span></li>` : "");
    const row = (p) => { const f = FATE[p.fate] || ["", ""];
      return `<details class="vg-lp${p.me ? " mine" : ""}${f[1] === "bad" ? " gone" : ""}"><summary><span class="vg-lwho">${faceOf(p)}</span><span class="vg-lname"><b>${p.me ? "You" : "P" + p.n}</b>${p.fate === "away" ? "" : `<small class="${f[1]}">${f[0]}</small>`}</span>${lied(p) ? '<span class="vg-liar">Lied</span>' : "<span></span>"}<span class="vg-ln">${BAGI}<b>${p.gave}</b></span><span class="vg-ln pk">${POCKET}<b>${p.pocket}</b></span><span class="vg-ln cn">${COIN}<b>${p.coins ? "+" + p.coins : "0"}</b></span><i class="vg-chev" aria-hidden="true"></i></summary><ul class="vg-lrounds">${p.rounds.map((rd, k) => round(p, rd, k)).join("")}${extra(p)}</ul></details>`; };
    $("vg-over").innerHTML = `<div class="vg-ledger">${E.order.map((ti, r) => `<div class="vg-lcrew" style="--tc:${TEAMS[ti].color}"><h4><b>${rankWord[r]}</b>${TEAMS[ti].name}<em class="${r < 2 ? "good" : "bad"}">${r < 2 ? "Escaped" : "Caught"}</em><span>${BAGI}${E.bags[ti]}</span></h4>${crew(ti).map(row).join("")}</div>`).join("")}</div>`;
    const lies = S.players.filter((p) => !p.me && p.ti === me.ti && lied(p));
    const title = { away: "You escaped", bribed: "You bribed out", arrested: "Arrested", broke: "Eliminated" }[me.fate];
    if (LIVE) {
      $("vg-say").innerHTML = (S.me ? headline(title, "", out ? "bad" : "good") + myStats(me) : headline("Every round, by every player", "", "")) +
        `<div class="vg-row2"><a class="btn" href="/">Back to the estate</a></div>`;
      return;
    }
    $("vg-say").innerHTML = headline(title, "", out ? "bad" : "good") + myStats(me) +
      `<p class="vg-lies${lies.length ? "" : " ok"}">${lies.length ? `${lies.map((p) => "P" + p.n).join(" & ")} lied to you` : "Your crew never lied"}</p>` +
      `<div class="vg-row2"><button type="button" class="btn" id="vg-again">Play again</button><button type="button" class="vg-skip" id="${PR ? "vg-leave" : "vg-home"}">${PR ? "Leave" : "New crew"}</button></div>`;
  }

  // ---------- live: the real Heist ----------
  const L = { view: null, looks: null, lastId: 0, timer: 0, sig: "" };
  function toast(msg) { let t = $("vg-toast"); if (!t) { t = document.createElement("div"); t.id = "vg-toast"; t.className = "vg-toast"; t.setAttribute("role", "status"); document.body.appendChild(t); } t.textContent = msg; t.classList.add("on"); clearTimeout(t.tm); t.tm = setTimeout(() => t.classList.remove("on"), 3200); }
  const toldKey = () => "heistTold:" + (L.view ? L.view.round : 0);
  // load the game's view (and, once, every player's disguise); then put the right screen up
  async function liveLoad(force) {
    try {
      if (!L.looks) { const hall = await api("GET", "/api/hall"); L.looks = Object.fromEntries((hall.seats || []).filter((x) => x.avatar).map((x) => [x.number, x.avatar])); L.you = hall.you; L.review = hall.review || null; }
      L.view = await api("GET", "/api/heist");
    } catch (e) {
      app.innerHTML = `<section class="vg-screen vg-home"><div class="vg-dock" style="grid-row:1/-1;justify-content:center;text-align:center"><div class="vg-headline"><h2>${e.http === 403 ? "Open Dark Post first" : "The Heist is not open"}</h2><p>${esc(e.message)}</p></div><a class="btn" href="/">Go to the estate</a></div></section>`;
      return;
    }
    liveBuild(L.view);
    if (force || screen !== "count") { screen = "play"; renderPlay(); }
    if (!L.hashed) {
      L.hashed = true;
      const hsh = location.hash.slice(1), st = L.view.status;
      if (hsh) { try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {} }
      if ((hsh === "bribe" && st === "bribe" && S.me) || (hsh === "truth" && st === "done")) { S.step = STEPS.indexOf(hsh); go("count"); }
    }
    if (!L.timer) L.timer = setInterval(livePoll, 8000);
    liveChat();
  }
  function liveBuild(v) {
    TEAMS.forEach((t, i) => { t.nums = v.teams[i].slice(); });
    FIG = figsFor(L.looks);
    const keepChat = S && S.chat;
    S = { live: true, round: v.round || 1, phase: "wait", players: [], chat: keepChat || [], cur: null, busy: false, end: null, step: S ? S.step : 0, talked: true };
    TEAMS.forEach((t, ti) => t.nums.forEach((n, si) => S.players.push({ ti, si, n, me: n === v.you, rounds: [], claims: [], gave: 0, pocket: 0, bonus: 0, kept: 0, coins: 0, wallet: 0, bribe: null, fate: "" })));
    S.me = v.playing ? S.players.find((p) => p.me) : null;
    const m = v.me;
    if (S.me && m) {
      S.me.rounds = m.rounds.slice(); S.me.gave = m.gave; S.me.pocket = m.pocket;
      if (v.status === "open" && m.pending) { S.phase = "split"; S.cur = { col: m.pending.col, found: m.pending.found }; S.split = Math.round(m.pending.found / 2); }
      else if (v.status === "open" && !m.opened) S.phase = "pick";
      else if (v.status === "open" && m.done) { S.phase = "talk"; S.talked = sessionGet(toldKey()) === "1"; }
    }
    if (v.end) liveEnd(v);
  }
  // The count as a film (heist/reveal.js): the same one the estate shows once. Watching it here counts as having seen it.
  function liveFilm() {
    const R = window.DP_HEIST_REVEAL, v = L.view;
    if (!R || !v || !v.end) return;
    api("POST", "/api/heard", { keys: v.status === "done" ? ["heist3count", "heist3end"] : ["heist3count"] }).catch(() => {});
    R.play({ view: v, looks: L.looks || {}, act: v.status === "done" ? "both" : "count", now: true,
      onAction: (a) => { if (a === "bribe" && v.status === "bribe") { S.step = STEPS.indexOf("bribe"); go("count"); } else if (a === "truth" && v.status === "done") { S.step = STEPS.indexOf("truth"); go("count"); } } });
  }
  function sessionGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sessionSet(k, val) { try { sessionStorage.setItem(k, val); } catch (e) {} }
  // the count, as the game tells it
  function liveEnd(v) {
    const e = v.end, P = (n) => S.players.find((p) => p.n === n), done = v.status === "done";
    S.players.forEach((p) => { if (e.pockets[p.n] != null) p.pocket = e.pockets[p.n]; p.bonus = e.bonus[p.n] || 0; p.wallet = (e.coinsAt || {})[p.n] || 0; p.fate = e.order.indexOf(p.ti) < 2 ? "away" : ""; });
    if (e.truth) S.players.forEach((p) => { const rs = e.truth[p.n] || []; p.rounds = rs; p.gave = rs.reduce((a, r) => a + r.gave, 0); p.pocket = rs.reduce((a, r) => a + r.kept, 0); });
    const arrested = P(e.arrested); arrested.fate = "arrested";
    const bribers = e.bribers.map(P);
    if (done) {
      bribers.forEach((p) => { p.bribe = e.bribes[p.n]; p.fate = p.n === e.loser ? "broke" : "bribed"; });
      S.players.forEach((p) => { p.coins = (e.paid || {})[p.n] || 0; p.kept = p.fate === "away" ? p.pocket : p.fate === "bribed" ? p.pocket - p.bribe : 0; });
    }
    S.end = { bags: e.bags, order: e.order, caught: e.caught.map(P), arrested, bribers, loser: done ? P(e.loser) : null, arrestBy: e.arrestBy, loserBy: e.loserBy, done, myBribe: e.myBribe, flips: [] };
  }
  // "Enjoying Dark Post?": the same review the estate asks for, offered here the moment a player has played all three
  // rounds. "Not now" waits two days (on either page); one review per player, which they can change from the menu.
  const RV_WORDS = ["Tap a star", "Not for me", "It’s okay", "Good", "Really good", "Loving it"];
  const RV_STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9z"/></svg>';
  function rvLater() { try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf("dp_review_later_") === 0 && Date.now() < Number(localStorage.getItem(k) || 0)) return true; } } catch (e) {} return false; }
  function reviewMaybe() {
    if (!LIVE || L.review || L.asked || rvLater() || $("review")) return;
    L.asked = true;
    setTimeout(reviewOpen, 1600);
  }
  function reviewOpen() {
    if ($("review")) return;
    let pick = 0;
    let gm = ""; try { gm = typeof AV !== "undefined" && AV.executor ? AV.executor() : ""; } catch (e) {}
    const box = document.createElement("div"); box.id = "review"; box.className = "rv-back";
    box.innerHTML = `<div class="rv-card" role="dialog" aria-modal="true" aria-labelledby="rv-h"><span class="rv-gm">${gm}</span><h2 id="rv-h">Enjoying Dark Post?</h2><p>Tell the Game Master how it’s going. Only they read it.</p>` +
      `<div class="rv-stars" role="radiogroup" aria-label="Your rating, out of 5">${[1, 2, 3, 4, 5].map((k) => `<button type="button" class="rv-star" role="radio" aria-checked="false" aria-label="${k} ${k === 1 ? "star" : "stars"}" data-star="${k}">${RV_STAR}</button>`).join("")}</div>` +
      `<b class="rv-word" id="rv-word" aria-live="polite"></b><textarea id="rv-text" maxlength="800" rows="3" placeholder="Anything you’d like to tell the GM? (optional)"></textarea>` +
      `<div class="rv-row"><button type="button" class="btn" id="rv-send">Send</button><button type="button" class="btn ghost" id="rv-later">Not now</button></div></div>`;
    document.body.appendChild(box);
    const paint = () => { box.querySelectorAll(".rv-star").forEach((b) => { const k = +b.dataset.star; b.classList.toggle("on", k <= pick); b.setAttribute("aria-checked", k === pick ? "true" : "false"); }); box.querySelector("#rv-word").textContent = RV_WORDS[pick]; box.querySelector("#rv-send").disabled = !pick; };
    const close = (later) => { if (later) { try { localStorage.setItem("dp_review_later_heist", String(Date.now() + 2 * 86400000)); } catch (e) {} } box.classList.add("out"); setTimeout(() => box.remove(), 250); };
    box.addEventListener("click", async (e) => {
      const st = e.target.closest("[data-star]");
      if (st) { pick = +st.dataset.star; return paint(); }
      if (e.target.closest("#rv-later") || e.target === box) return close(true);
      if (e.target.closest("#rv-send") && pick) {
        const btn = box.querySelector("#rv-send"); btn.disabled = true; btn.textContent = "Sending";
        try {
          const r = await api("POST", "/api/review", { stars: pick, text: box.querySelector("#rv-text").value });
          L.review = r.review;
          box.querySelector(".rv-card").innerHTML = `<span class="rv-gm">${gm}</span><h2>Thank you</h2><p>The Game Master reads every one.</p><div class="rv-stars done">${[1, 2, 3, 4, 5].map((k) => `<span class="rv-star${k <= pick ? " on" : ""}">${RV_STAR}</span>`).join("")}</div>`;
          setTimeout(() => close(false), 2200);
        } catch (err) { btn.disabled = false; btn.textContent = "Send"; toast(err.message); }
      }
    });
    box.addEventListener("keydown", (e) => { if (e.key === "Escape") close(true); });
    paint();
    setTimeout(() => { const f = box.querySelector(".rv-star"); if (f) f.focus(); }, 60);
  }
  function liveWaitHTML() {
    const v = L.view; if (!v) return "";
    const practice = `<a class="vg-skip" href="${practiceHref()}" id="vg-practice">Practice vs bots</a>`;
    if (v.status === "bribe" || v.status === "done") {
      const due = v.status === "bribe" && !!S.me && v.end && v.end.bribers.includes(v.you) && v.end.myBribe == null;
      return headline(v.status === "done" ? "The count is in" : "The count has started", v.status === "done" ? "Who escaped, who was caught, and every round" : due ? "Your crew was caught. Pay your bribe." : "The caught are paying their bribes", due ? "bad" : "") +
        (due ? `<button type="button" class="btn" id="vg-paynow">Pay your bribe</button><div class="vg-row2"><button type="button" class="vg-skip" id="vg-film">Watch the count</button><button type="button" class="vg-skip" id="vg-count">Step by step</button></div>`
          : `<button type="button" class="btn" id="vg-film">Watch the count</button><div class="vg-row2"><button type="button" class="vg-skip" id="vg-count">${v.status === "done" ? "Every round" : "Step by step"}</button></div>`);
    }
    if (!S.me) return headline("You are not playing The Heist", "You can watch the count when it comes", "") + `<div class="vg-row2"><a class="btn" href="/">Back to the estate</a></div>`;
    if (v.status === "soon") return headline("The Heist begins soon", "Round 1 opens when the Game Master says", "") + `<div class="vg-row2"><a class="btn" href="${practiceHref()}">Practice vs bots</a><a class="vg-skip" href="/">Estate</a></div>`;
    if (v.status === "closed") return headline("All 3 rounds are done", "The count comes when the Game Master says", "") + `<div class="vg-row2"><a class="btn" href="/">Back to the estate</a>${practice}</div>`;
    reviewMaybe();
    return headline("Your 3 rounds are done", "Results come when all players have submitted their choices", "good") + `<div class="vg-row2"><a class="btn" href="/">Back to the estate</a>${practice}</div>`;
  }
  function practiceHref() {
    const v = L.view; if (!v) return "/heist-practice.html";
    try { sessionStorage.setItem("dpHeistPractice", JSON.stringify({ n: v.you, teams: v.teams, avatar: L.looks && L.looks[v.you] || null })); } catch (e) {}
    return "/heist-practice.html?n=" + v.you + "&t=" + v.teams.map((t) => t.join(".")).join("-") + "&from=heist";
  }
  // tell the crew: the message goes into the real team chat, in the player's own name
  async function liveSay(c) {
    if (c) { try { await api("POST", "/api/messages", { room: "team", body: myText(c) }); tone(700, 0.08, "sine", 0.03); } catch (e) { return toast(e.message); } }
    sessionSet(toldKey(), "1"); S.talked = true; S.phase = "wait"; panel(); liveChat();
    L.view = null; liveLoad(true); // rounds are self-paced: the next one opens at once
  }
  async function liveChat() {
    if (!S || !S.me) return;
    try {
      const r = await api("GET", "/api/messages?room=team&after=" + L.lastId);
      if (!r.messages.length) return;
      for (const m of r.messages) { L.lastId = Math.max(L.lastId, m.id); if (m.removed) continue; S.chat.push(m.from === 0 ? { gm: true, text: m.body } : { p: S.players.find((p) => p.n === m.from) || S.me, text: m.body }); }
      if (screen === "play" && !S.busy) { const c = $("vg-chatbox"); if (c) { c.innerHTML = chatHTML(); const th = $("vg-thread"); if (th) th.scrollTop = th.scrollHeight; } }
    } catch (e) {}
  }
  // every few seconds: has the Game Master moved the game on? If so, and nothing is mid-animation, show it.
  async function livePoll() {
    if (document.hidden || !S || S.busy) return;
    liveChat();
    try {
      const v = await api("GET", "/api/heist"), sig = [v.status, v.round, v.me && v.me.opened, v.me && v.me.done, v.end && v.end.paidBribes].join("|"), was = [L.view.status, L.view.round, L.view.me && L.view.me.opened, L.view.me && L.view.me.done, L.view.end && L.view.end.paidBribes].join("|");
      if (sig === was) return;
      L.view = v;
      // never while they are telling their crew about the round they just played
      if (screen === "play" && !(S.phase === "talk" && !S.talked) && !S.confirm && (S.phase === "wait" || (S.phase === "talk" && S.talked) || v.round !== S.round)) { liveBuild(v); renderPlay(); }
      else if (screen === "count" && v.status === "done" && !S.end.done) { liveBuild(v); }
    } catch (e) {}
  }

  // ---------- input ----------
  app.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b || b.disabled) return; ac();
    if (b.id === "vg-leave" || (b.id === "vg-back" && PR && screen === "home") || (b.id === "vg-back" && LIVE && screen === "play")) { location.href = PR && new URLSearchParams(location.search).get("from") === "heist" ? "/heist" : "/"; return; }
    if (LIVE && b.id === "vg-back" && screen === "count") { screen = "play"; return renderPlay(); }
    if (LIVE && b.id === "vg-count") { S.step = L.view && L.view.status === "done" && b.textContent === "Every round" ? STEPS.indexOf("truth") : 0; return go("count"); }
    if (LIVE && b.id === "vg-paynow") { S.step = STEPS.indexOf("bribe"); return go("count"); }
    if (LIVE && b.id === "vg-film") return liveFilm();
    if (b.id === "vg-back") return go("home");
    if (screen === "home") {
      if (b.dataset.t != null) { choice.team = +b.dataset.t; choice.slot = 0; return renderHome(); }
      if (b.dataset.s != null) { choice.slot = +b.dataset.s; return renderHome(); }
      if (b.id === "vg-go") { newGame(choice.team, choice.slot); return go("play"); }
      return;
    }
    if (screen === "play") {
      // ask first: a vault opened is opened for good (in practice too, so it plays the same)
      if (b.dataset.v) { if (S.phase === "pick" && !S.busy) { S.confirm = b.dataset.v; return panel(); } return pickVault(b.dataset.v); }
      if (b.id === "vg-yes" && S.confirm) { const c = S.confirm; S.confirm = null; return pickVault(c); }
      if (b.id === "vg-no") { S.confirm = null; return panel(); }
      if (b.dataset.q) { const f = S.cur.found; S.split = b.dataset.q === "all" ? f : b.dataset.q === "none" ? 0 : Math.round(f / 2); return panel(); }
      if (b.id === "vg-stash") return stash(S.split);
      if (b.dataset.cc) { S.claimCol = b.dataset.cc; return panel(); }
      if (b.dataset.st) { // found and in-bag move together: you can't say you put in more than you found
        const d = draft(), cap = MAXV(d.col), step = +b.dataset.st; let f = d.found, g = d.gave;
        if (b.dataset.sk === "found") { f = Math.max(0, Math.min(cap, f + step)); g = Math.min(g, f); } else { g = Math.max(0, Math.min(cap, g + step)); f = Math.max(f, g); }
        S.claimFound = f; S.claimGave = g; return panel(); }
      if (b.id === "vg-say") { const d = draft(); S.claimCol = S.claimGave = S.claimFound = null; return sayClaim({ col: d.col, found: d.found, gave: d.gave }); }
      if (b.id === "vg-quiet") { S.claimCol = S.claimGave = S.claimFound = null; return sayClaim(null); }
      if (b.id === "vg-next") return nextRound();
    }
    if (screen === "count") {
      if (b.id === "vg-beat" && !S.busy) { S.step++; return renderCount(); }
      if (b.id === "vg-again") { newGame(S.me.ti, S.me.si); return go("play"); }
      if (b.id === "vg-home") return go("home");
    }
  });
  window.VG_TEST = { get S() { return S; }, speed(v) { SP.v = v; }, seed(s) { let a = s >>> 0; rand = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
    settle, bribes, VAULTS, TEAMS, go, get screen() { return screen; }, live: L, LIVE,
    art: { FIG, COPS, vaultMini, vaultHTML, lootPile, SACK, POCKET, GEM, stageHTML, hallSVG } }; // for rendering the rule book's art
  document.body.insertAdjacentHTML("afterbegin", DEFS());
  render();
})();
