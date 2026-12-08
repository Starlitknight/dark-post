// Dark Post · Game 5, Blackout, as the player sees it. The vault fills the screen: a dark floor of squares, the
// player's own figure standing on their square, the mirrors they lay down and the beams they fire. Firing is a small
// show: the emitter charges, the beam runs across the floor, flashes off each mirror and bursts on the wall.
//
// This page decides nothing about anyone else. It asks the server to fire and is told who the beam hit, never
// where. The path of a beam is the player's own business (their own square, their own mirrors), so the page may
// draw it; where the other players stand is never sent until the count.
(function (root) {
  "use strict";
  var AV = root.DP_AVATAR, T = 80, FR = 50, COLS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ", DIRS = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
  var ARROW = { u: "↑", d: "↓", l: "←", r: "→" }, WORD = { u: "up", d: "down", l: "left", r: "right" };
  var box, V = null, S = { shop: /[?&]shop\b/.test(root.location.search) && !/[?&]practice\b/.test(root.location.search), pick: null, sure: false, mode: "fire", dir: null, mirrors: [], show: null, sel: null, arm: false, busy: false, view: null, how: false, fresh: false }, poll = 0, toastT = 0, audio = null;
  var PRAC = /[?&]practice\b/.test(root.location.search);
  // the GM's tester seat: the real game, as a player sees it, from the GM's own console sign-in
  var TESTER = !PRAC && /[?&]tester\b/.test(root.location.search), Q = TESTER ? "?tester=1" : "";
  var still = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var sqName = function (sq) { return sq ? COLS[sq[0]] + (sq[1] + 1) : "–"; };
  var same = function (a, b) { return !!a && !!b && a[0] === b[0] && a[1] === b[1]; };
  var who = function (n) { return PRAC ? (n === 0 ? "You" : "Bot " + n) : "Player " + n; };
  var tag = function (n) { return PRAC ? (n === 0 ? "You" : "Bot " + n) : "P" + n; };
  var cx = function (c) { return FR + c * T + T / 2; }, cy = function (r) { return FR + r * T + T / 2; };
  var lookOf = function (n) { return (V && V.faces && V.faces[n]) || AV.PRESETS[n === "T" ? 0 : (n * 5 + 3) % AV.PRESETS.length]; };
  var face = function (n, ring) { return AV.draw(lookOf(n), { ring: ring || "#c9a85a", ringWidth: 3, label: n === (V && V.n) ? "You" : who(n) }); };

  function api(method, path, body) {
    return fetch(path, { method: method, credentials: "same-origin", cache: "no-store", headers: Object.assign(body ? { "Content-Type": "application/json" } : {}, TESTER ? { "X-Tester": "1" } : {}), body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j.http = r.status; return j; }); });
  }
  function toast(text) {
    var el = $("bo-toast");
    if (!el) { el = document.createElement("div"); el.id = "bo-toast"; el.className = "bo-toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.textContent = text; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { el.hidden = true; }, 3200);
  }

  // ---------- sound: a charge, a zap, a ping for each player hit ----------
  function tone(type, f0, f1, at, dur, vol) {
    try {
      if (root.localStorage && root.localStorage.getItem("dp-sound") === "off") return;
      var AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
      if (!audio) audio = new AC();
      if (audio.state === "suspended") audio.resume();
      var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + dur + 0.05);
    } catch (e) {}
  }
  var sfx = {
    arm: function () { tone("sine", 180, 420, 0, 0.22, 0.05); },
    fire: function (ms) { tone("sawtooth", 240, 1400, 0, 0.2, 0.06); tone("sawtooth", 1500, 120, 0.2, Math.max(0.3, ms / 1000), 0.07); tone("square", 90, 40, 0.2 + ms / 1000, 0.25, 0.06); },
    hit: function (i) { tone("triangle", 880, 1320, 0.12 * i, 0.3, 0.08); },
    miss: function () { tone("sine", 300, 140, 0, 0.35, 0.05); },
    tick: function () { tone("triangle", 620, 700, 0, 0.06, 0.03); }
  };

  // ---------- the beam: the squares it crosses, the corners of its line, and which corner is which mirror ----------
  function trace(size, sq, d, mirrors) {
    var x = sq[0], y = sq[1], dx = DIRS[d][0], dy = DIRS[d][1], cells = [], pts = [[cx(x), cy(y)]], at = {}, turns = [], t, guard = 0;
    mirrors.forEach(function (m, i) { at[m[0] + "," + m[1]] = i; });
    x += dx; y += dy;
    while (x >= 0 && y >= 0 && x < size && y < size && guard++ < size * size * 4) {
      cells.push([x, y]);
      var i = at[x + "," + y];
      if (i != null) { var k = mirrors[i][2]; pts.push([cx(x), cy(y)]); turns.push({ at: cells.length, i: i }); if (k === "/") { t = dx; dx = -dy; dy = -t; } else { t = dx; dx = dy; dy = t; } }
      x += dx; y += dy;
    }
    var end = cells.length ? cells[cells.length - 1] : sq;
    pts.push([cx(end[0]) + dx * T / 2, cy(end[1]) + dy * T / 2]);
    return { cells: cells, pts: pts, turns: turns };
  }
  var dOf = function (pts) { return "M" + pts.map(function (p) { return p[0].toFixed(1) + " " + p[1].toFixed(1); }).join("L"); };
  function beamSvg(pts, cls) { var d = dOf(pts); return '<g class="bo-beamg ' + (cls || "") + '"><path class="bo-beam-glow" d="' + d + '"/><path class="bo-beam" d="' + d + '"/><path class="bo-beam-core" d="' + d + '"/></g>'; }
  function mirrorSvg(m, i) {
    var h = T * 0.34, x = cx(m[0]), y = cy(m[1]), s = m[2] === "/" ? -1 : 1;
    return '<g class="bo-mir" data-m="' + i + '" transform="translate(' + x + " " + y + ')"><ellipse cx="0" cy="' + T * 0.36 + '" rx="' + T * 0.3 + '" ry="5" fill="#000" opacity=".45"/>' +
      '<line class="bo-mirror-b" x1="' + -h + '" y1="' + -h * s + '" x2="' + h + '" y2="' + h * s + '"/><line class="bo-mirror" x1="' + -h + '" y1="' + -h * s + '" x2="' + h + '" y2="' + h * s + '"/>' +
      '<line class="bo-mirror-s" x1="' + -h * 0.7 + '" y1="' + (-h * 0.7 * s - 3) + '" x2="' + -h * 0.1 + '" y2="' + (-h * 0.1 * s - 3) + '"/></g>';
  }
  // a standing figure on a square, feet on the square's lower half
  function figure(n, sq, cls, tag) {
    var h = T * 1.5, w = h * 72 / 124, x = cx(sq[0]) - w / 2, y = cy(sq[1]) + T * 0.34 - h * 118 / 124;
    return '<g class="bo-fig ' + cls + '"><ellipse class="bo-ring" cx="' + cx(sq[0]) + '" cy="' + (cy(sq[1]) + T * 0.3) + '" rx="' + T * 0.4 + '" ry="' + T * 0.16 + '"/>' +
      AV.sprite(lookOf(n), PRAC ? (n === 0 ? G.bib : null) : n === "T" ? null : n).replace("<svg ", '<svg x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" ') +
      (tag ? '<g transform="translate(' + cx(sq[0]) + " " + (y - 6) + ')"><rect x="' + (tag.length > 3 ? -38 : -30) + '" y="-15" width="' + (tag.length > 3 ? 76 : 60) + '" height="26" rx="13" class="bo-tagbg"/><text class="bo-tagtx" y="4">' + tag + "</text></g>" : "") + "</g>";
  }
  // a guess: the player's portrait in a ring on the square
  function pin(n, sq, cls) {
    var r = T * 0.4;
    return '<g class="bo-pin ' + cls + '"><circle cx="' + cx(sq[0]) + '" cy="' + cy(sq[1]) + '" r="' + (r + 4) + '" class="bo-pinring"/>' +
      face(n).replace("<svg ", '<svg x="' + (cx(sq[0]) - r) + '" y="' + (cy(sq[1]) - r) + '" width="' + r * 2 + '" height="' + r * 2 + '" ') +
      '<g transform="translate(' + (cx(sq[0]) + r * 0.75) + " " + (cy(sq[1]) + r * 0.75) + ')"><circle r="13" class="bo-pinn"/><text class="bo-pinnt" y="5">' + n + "</text></g></g>";
  }
  // where a player can still be, from this player's own beams: on every beam that hit them, on no beam that missed
  function possible(n) {
    var me = V.me, size = V.size, ok = {}, x, y;
    for (x = 0; x < size; x++) for (y = 0; y < size; y++) if (!(x === me.sq[0] && y === me.sq[1])) ok[x + "," + y] = true;
    me.shots.forEach(function (s) {
      var on = {}; trace(size, me.sq, s.d, s.m).cells.forEach(function (c) { on[c[0] + "," + c[1]] = true; });
      var hit = s.hits.indexOf(n) >= 0, cells = trace(size, me.sq, s.d, s.m).cells;
      if (hit && s.dist && s.dist[n]) { var c = cells[s.dist[n] - 1], key = c[0] + "," + c[1]; Object.keys(ok).forEach(function (k) { if (k !== key) delete ok[k]; }); return; }
      Object.keys(ok).forEach(function (k) { if (hit ? !on[k] : on[k]) delete ok[k]; });
    });
    return ok;
  }

  // ---------- practice: the same game against seven bots, played entirely on this page. Nothing is sent, nothing counts ----------
  var G = null, PKEY = "dp-bo-practice";
  function pSave() { try { root.localStorage.setItem(PKEY, JSON.stringify(G)); } catch (e) {} }
  function pLoad() { try { var g = JSON.parse(root.localStorage.getItem(PKEY) || "null"); if (g && g.v === 2 && g.faces && g.bots) return g; } catch (e) {} return null; }
  function pNew(look, bib) {
    var skill = [2, 2, 1, 1, 1, 0, 0], k, j, t;
    for (k = skill.length - 1; k > 0; k--) { j = Math.floor(Math.random() * (k + 1)); t = skill[k]; skill[k] = skill[j]; skill[j] = t; }
    G = { v: 2, status: "shop", items: {}, range: 0, size: 10, bib: bib || null, faces: { 0: look || AV.random() }, sq: null, beams: 10, mirrors: 2, shots: [], guesses: {}, bots: {}, end: null, all: null };
    for (k = 1; k <= 7; k++) { G.faces[k] = AV.random(); G.bots[k] = { sq: null, skill: skill[k - 1], beams: skill[k - 1] ? 11 : 10, mirrors: 2 }; }
    pSave();
  }
  function pView() {
    var v = { practice: true, status: G.status, size: G.size, roster: [0, 1, 2, 3, 4, 5, 6, 7], playing: true, n: 0, faces: G.faces, shade: true };
    if (G.status !== "done") v.me = { sq: G.sq, beams: G.beams, left: G.beams - G.shots.length, mirrors: G.mirrors, vest: 0, guesses: G.guesses, shots: G.shots, range: G.range || 0 };
    else { v.end = G.end; v.all = G.all; }
    return v;
  }
  function pNote(body) { try { api("POST", "/api/blackout/practice", body).catch(function () {}); } catch (e) {} }
  function pHide(sq) {
    pNote({ e: "start" });
    var used = {}, k, c; used[sq[0] + "," + sq[1]] = true; G.sq = sq;
    for (k = 1; k <= 7; k++) { do { c = [Math.floor(Math.random() * G.size), Math.floor(Math.random() * G.size)]; } while (used[c[0] + "," + c[1]]); used[c[0] + "," + c[1]] = true; G.bots[k].sq = c; }
    G.status = "open"; pSave();
  }
  var pSq = function (n) { return n === 0 ? G.sq : G.bots[n].sq; };
  // one bot's whole game: ten beams, each chosen to split what it still does not know, then its guesses
  function pBot(k) {
    var b = G.bots[k], size = G.size, others = [0, 1, 2, 3, 4, 5, 6, 7].filter(function (n) { return n !== k; }), cand = {}, shots = [], guesses = {}, x, y;
    others.forEach(function (n) { cand[n] = []; for (x = 0; x < size; x++) for (y = 0; y < size; y++) if (!(x === b.sq[0] && y === b.sq[1])) cand[n].push(x + "," + y); });
    var tries = [3, 28, 150][b.skill], H = function (p) { return p <= 0 || p >= 1 ? 0 : -(p * Math.log(p) + (1 - p) * Math.log(1 - p)); };
    var pickOn = function (cells, from) { var list = cells.slice(from); return list.length ? list[Math.floor(Math.random() * list.length)] : null; };
    for (var s = 0; s < (b.beams || G.beams); s++) {
      var best = null;
      for (var t = 0; t < tries; t++) {
        var d = "udlr"[Math.floor(Math.random() * 4)], m = [], want = b.skill ? Math.floor(Math.random() * ((b.mirrors || 2) + 1)) : Math.floor(Math.random() * 2), tr = trace(size, b.sq, d, m);
        // a mirror only matters on the beam's own path: the first goes on the straight run, the second on the run after it
        for (var q = 0; q < want; q++) {
          var from = tr.turns.length ? tr.turns[tr.turns.length - 1].at : 0, c = pickOn(tr.cells, from);
          if (!c || m.some(function (o) { return o[0] === c[0] && o[1] === c[1]; })) break;
          m.push([c[0], c[1], Math.random() < 0.5 ? "/" : "\\"]); tr = trace(size, b.sq, d, m);
        }
        var on = {}, score = 0; tr.cells.forEach(function (c2) { on[c2[0] + "," + c2[1]] = true; });
        others.forEach(function (n) { if (cand[n].length > 1) score += H(cand[n].filter(function (key) { return on[key]; }).length / cand[n].length); });
        if (!best || score > best.score) best = { score: score, d: d, m: m, on: on };
      }
      var hits = others.filter(function (n) { var p = pSq(n); return best.on[p[0] + "," + p[1]]; });
      others.forEach(function (n) { var hit = hits.indexOf(n) >= 0; cand[n] = cand[n].filter(function (key) { return hit ? best.on[key] : !best.on[key]; }); });
      shots.push({ d: best.d, m: best.m, hits: hits });
    }
    // a sure square is always named; the sharper bots also take a coin flip between two squares, which pays on average
    others.forEach(function (n) {
      var list = cand[n], pick = list.length === 1 ? list[0] : list.length === 2 && b.skill === 2 ? list[Math.floor(Math.random() * 2)] : null;
      if (pick) guesses[n] = pick.split(",").map(Number);
    });
    return { sq: b.sq, shots: shots, guesses: guesses };
  }
  function pCount() {
    var all = { 0: { sq: G.sq, shots: G.shots, guesses: G.guesses } }, k;
    for (k = 1; k <= 7; k++) all[k] = pBot(k);
    var rows = [0, 1, 2, 3, 4, 5, 6, 7].map(function (n) {
      var finds = [], wrong = [];
      for (var m = 0; m <= 7; m++) { if (m === n || !all[n].guesses[m]) continue; (same(all[n].guesses[m], all[m].sq) ? finds : wrong).push(m); }
      return { n: n, finds: finds, wrong: wrong, foundBy: [], used: all[n].shots.length, forgiven: 0 };
    });
    rows.forEach(function (r) { r.finds.forEach(function (m) { rows[m].foundBy.push(r.n); }); });
    rows.forEach(function (r) { r.score = 2 * r.finds.length - r.foundBy.length - r.wrong.length; });
    // ties as in the real count: more finds, then fewer beams used. There are no coins here, so a tie after that goes against you
    rows.sort(function (a, b) { return b.score - a.score || b.finds.length - a.finds.length || a.used - b.used || (b.n || 99) - (a.n || 99) || 0; });
    rows.forEach(function (r, i) { r.place = i + 1; r.keep = [5, 3, 1][i] || 0; r.out = i >= rows.length - 2; });
    G.end = { at: Date.now(), rank: rows }; G.all = all; G.status = "done"; pSave();
    var mine = rows.filter(function (r) { return r.n === 0; })[0];
    if (mine) pNote({ e: "done", place: mine.place, score: mine.score, finds: mine.finds.length, foundBy: mine.foundBy.length });
  }
  // the same answers the server gives, made here
  function pAct(body) {
    if (body.a === "fire" && G.status === "open" && G.shots.length < G.beams) {
      var on = {}; trace(G.size, G.sq, body.d, body.m).cells.forEach(function (c) { on[c[0] + "," + c[1]] = true; });
      var shot = { d: body.d, m: body.m, hits: [1, 2, 3, 4, 5, 6, 7].filter(function (n) { var p = G.bots[n].sq; return on[p[0] + "," + p[1]]; }) };
      // the rangefinder: how many squares along the beam each player it hit stands
      if ((body.r || (G.range > 0 && G.range >= G.beams - G.shots.length)) && G.range > 0) { G.range--; shot.r = true; shot.dist = {}; var cells = trace(G.size, G.sq, body.d, body.m).cells; shot.hits.forEach(function (n) { var p = G.bots[n].sq; cells.forEach(function (c, i) { if (!shot.dist[n] && c[0] === p[0] && c[1] === p[1]) shot.dist[n] = i + 1; }); }); }
      G.shots.push(shot);
    } else if (body.a === "guess" && G.status === "open") { if (body.sq) G.guesses[body.n] = body.sq; else delete G.guesses[body.n]; }
    pSave();
    return Promise.resolve({ http: 200, ok: true, view: pView() });
  }
  function act(body) { return PRAC ? pAct(body) : api("POST", "/api/blackout/act", body); }
  // the shop: the same three items, at the same prices, in practice and in the real game (where the server decides)
  var SHOP = [
    { id: "beam", name: "Extra beam", price: 5, max: 2, what: "One more beam to fire. Up to 2." },
    { id: "mirror", name: "Extra mirror", price: 10, max: 1, what: "A third mirror for every shot." },
    { id: "range", name: "Rangefinder", price: 10, max: 2, what: "Turns one beam into a rangefinder: it also tells you how far along the beam each player it hits stands. One shot, one exact square. Up to 2." }
  ];
  var ICON = {
    beam: '<svg viewBox="0 0 48 48"><path d="M6 24h30" stroke="#ff4a3a" stroke-width="6" stroke-linecap="round"/><path d="M6 24h30" stroke="#fff1ec" stroke-width="2" stroke-linecap="round"/><circle cx="40" cy="24" r="5" fill="#ffd9d2"/><path d="M8 10v8M4 14h8" stroke="#f7e3a0" stroke-width="3" stroke-linecap="round"/></svg>',
    mirror: '<svg viewBox="0 0 48 48"><line x1="12" y1="38" x2="36" y2="10" stroke="#05090a" stroke-width="10" stroke-linecap="round"/><line x1="12" y1="38" x2="36" y2="10" stroke="#9fd8e0" stroke-width="6" stroke-linecap="round"/><path d="M8 10v8M4 14h8" stroke="#f7e3a0" stroke-width="3" stroke-linecap="round"/></svg>',
    range: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="15" fill="none" stroke="#f7e3a0" stroke-width="3"/><circle cx="24" cy="24" r="4" fill="#ff4a3a"/><path d="M24 3v10M24 35v10M3 24h10M35 24h10" stroke="#f7e3a0" stroke-width="3" stroke-linecap="round"/></svg>'
  };
  function shopScreen() {
    var real = !PRAC, me = real ? V.me : null, have = real ? me.bought || {} : G.items || {}, coins = real ? me.coins : null;
    var prices = real && V.shop ? V.shop : null, sum = 0;
    var rows = SHOP.map(function (x) {
      var price = prices && prices[x.id] ? prices[x.id].price : x.price, max = prices && prices[x.id] ? prices[x.id].max : x.max, n = have[x.id] || 0, ctl;
      sum += n * price;
      if (!real) ctl = '<span class="bo-step"><button type="button" data-a="pitem" data-v="' + x.id + '" data-d="-1"' + (n ? "" : " disabled") + '>−</button><b>' + n + '</b><button type="button" data-a="pitem" data-v="' + x.id + '" data-d="1"' + (n < max ? "" : " disabled") + ">+</button></span>";
      else if (n >= max) ctl = '<span class="bo-own">' + n + " of " + max + "</span>";
      else if (coins < price) ctl = '<span class="bo-own dim">' + (n ? n + " of " + max + " · " : "") + "need " + price + "</span>";
      else ctl = '<button type="button" class="bo-buy' + (S.buyArm === x.id ? " armed" : "") + '" data-a="buy" data-v="' + x.id + '">' + (S.buyArm === x.id ? "TAP TO PAY " + price : "BUY") + "</button>" + (n ? '<small class="bo-own">' + n + " of " + max + "</small>" : "");
      return '<div class="bo-item' + (n ? " on" : "") + '"><i>' + ICON[x.id] + "</i><span><b>" + x.name + "</b><small>" + x.what + "</small></span><em>" + price + '<img src="/art/props/coin.webp" alt=""></em><div class="bo-ctl">' + ctl + "</div></div>";
    }).join("");
    var head = real ? '<p class="bo-tip">' + (TESTER || V.tester ? "Tester: these are <b>test coins</b>, not real ones. " : "") + 'You have <b>' + coins + " coins</b>. What you buy is yours at once, and nobody else sees it. No refunds.</p>"
      : '<p class="bo-tip">Buy before you hide. <b>Practice is free.</b> In the real game they come out of your coins.</p>';
    var foot = real ? (TESTER ? '<a class="bo-go bo-a" href="/blackout.html?tester=1">TO THE TESTER\'S VAULT</a><a class="bo-link" href="/host">Back to the console</a>' : '<a class="bo-go bo-a" href="/">BACK TO THE ESTATE</a>' + (V.status === "open" ? '<a class="bo-link" href="/blackout.html">To the vault</a>' : ""))
      : '<p class="bo-tip">' + (sum ? "In the real game: <b>" + sum + " coins</b>" : "Nothing bought") + '</p><button type="button" class="bo-go" data-a="pshop">' + (sum ? "DONE · CHOOSE WHERE TO HIDE" : "SKIP THE SHOP · CHOOSE WHERE TO HIDE") + "</button>";
    box.className = "gate";
    box.innerHTML = top() + '<div class="bo-shop"><h1>The shop</h1>' + head + rows + foot + "</div>" + howHtml();
  }
  function pickScreen() {
    var o = { things: [], old: [] };
    if (S.pick) { o.lamp = S.pick; o.things.push({ sq: S.pick, svg: figure(0, S.pick, "me", "YOU") }); }
    box.className = "play";
    box.innerHTML = '<div class="bo-main">' + top() + mapSvg(o) + '</div><div class="bo-side"><div class="bo-panel"><p class="bo-tip"><b>Practice against seven bots.</b> Nothing here counts and nobody sees it. First, tap a square to hide on.</p>' +
      '<button type="button" class="bo-go" data-a="phide"' + (S.pick ? "" : " disabled") + ">" + (S.pick ? "HIDE ON " + sqName(S.pick) : "TAP A SQUARE") + '</button><button type="button" class="bo-link" data-a="prand">Hide me somewhere at random</button></div></div>' + howHtml();
  }

  // ---------- the vault, from above ----------
  function mapSvg(o) {
    var size = V.size, W = FR * 2 + size * T, out = ['<svg viewBox="0 0 ' + W + " " + W + '" role="img" aria-label="The vault from above">'], c, r, i;
    out.push('<defs><linearGradient id="bo-steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34424a"/><stop offset=".5" stop-color="#1b2428"/><stop offset="1" stop-color="#2a363c"/></linearGradient>' +
      '<linearGradient id="bo-tile" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#18262a"/><stop offset="1" stop-color="#0a1215"/></linearGradient>' +
      '<linearGradient id="bo-tile2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#142024"/><stop offset="1" stop-color="#080f12"/></linearGradient>' +
      '<radialGradient id="bo-vig" cx="50%" cy="50%" r="72%"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".62"/></radialGradient>' +
      '<radialGradient id="bo-lamp" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#8fd6c8" stop-opacity=".34"/><stop offset="1" stop-color="#8fd6c8" stop-opacity="0"/></radialGradient>' +
      '<filter id="bo-blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7"/></filter><filter id="bo-blur2" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="14"/></filter></defs>');
    // the steel wall, its brass inlay and rivets
    out.push('<rect x="0" y="0" width="' + W + '" height="' + W + '" fill="url(#bo-steel)"/><rect x="' + (FR - 8) + '" y="' + (FR - 8) + '" width="' + (size * T + 16) + '" height="' + (size * T + 16) + '" rx="10" fill="#04080a" stroke="#c9a85a" stroke-width="2.5"/>');
    for (i = 0; i <= size; i++) { var q = FR + i * T; [[q, 12], [q, W - 12], [12, q], [W - 12, q]].forEach(function (p) { out.push('<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4" fill="#0e1417" stroke="#5a6a70" stroke-width="1.5"/>'); }); }
    for (r = 0; r < size; r++) for (c = 0; c < size; c++) out.push('<rect class="bo-tile" id="bo-t-' + c + "-" + r + '" x="' + (FR + c * T + 2) + '" y="' + (FR + r * T + 2) + '" width="' + (T - 4) + '" height="' + (T - 4) + '" rx="7" fill="url(#bo-tile' + ((c + r) % 2 ? "2" : "") + ')"/>');
    for (c = 0; c < size; c++) {
      out.push('<text class="bo-lab" x="' + cx(c) + '" y="' + (FR - 17) + '">' + COLS[c] + '</text><text class="bo-lab" x="' + cx(c) + '" y="' + (W - FR + 34) + '">' + COLS[c] + "</text>");
      out.push('<text class="bo-lab" x="' + (FR - 27) + '" y="' + (cy(c) + 8) + '">' + (c + 1) + '</text><text class="bo-lab" x="' + (W - FR + 27) + '" y="' + (cy(c) + 8) + '">' + (c + 1) + "</text>");
    }
    if (o.shade) for (r = 0; r < size; r++) for (c = 0; c < size; c++) out.push(o.shade[c + "," + r] ? '<rect class="bo-shade" x="' + (FR + c * T + 4) + '" y="' + (FR + r * T + 4) + '" width="' + (T - 8) + '" height="' + (T - 8) + '" rx="7"/>' : '<rect class="bo-dark" x="' + (FR + c * T) + '" y="' + (FR + r * T) + '" width="' + T + '" height="' + T + '"/>');
    if (o.swept) for (r = 0; r < size; r++) for (c = 0; c < size; c++) if (o.swept[c + "," + r]) out.push('<rect class="bo-swept" x="' + (FR + c * T + 2) + '" y="' + (FR + r * T + 2) + '" width="' + (T - 4) + '" height="' + (T - 4) + '" rx="7"/>');
    if (o.lamp) out.push('<circle cx="' + cx(o.lamp[0]) + '" cy="' + cy(o.lamp[1]) + '" r="' + T * 2.4 + '" fill="url(#bo-lamp)"/>');
    (o.old || []).forEach(function (p) { out.push('<path class="bo-old' + (o.nums ? " strong" : "") + '" d="' + dOf(p) + '"/>'); });
    if (o.aim) out.push('<path class="bo-aim" d="' + dOf(o.aim) + '"/>');
    out.push('<g id="bo-fx">' + (o.beam ? beamSvg(o.beam, o.fresh ? "" : "rest") : "") + "</g>");
    (o.mirrors || []).forEach(function (m, k) { out.push(mirrorSvg(m, k)); });
    // figures and pins, the ones nearer the foot of the map drawn last
    (o.things || []).sort(function (a, b) { return a.sq[1] - b.sq[1]; }).forEach(function (t) { out.push(t.svg); });
    // in the log every beam carries its number where it met the wall
    if (o.nums) (o.old || []).forEach(function (p, k) { var e = p[p.length - 1], x = Math.max(FR + 16, Math.min(W - FR - 16, e[0])), y = Math.max(FR + 16, Math.min(W - FR - 16, e[1])); out.push('<g class="bo-num' + (o.numOn === k ? " on" : "") + '" transform="translate(' + x + " " + y + ')"><circle r="15"/><text y="6">' + (k + 1) + "</text></g>"); });
    out.push('<g id="bo-sparks"></g><rect x="0" y="0" width="' + W + '" height="' + W + '" fill="url(#bo-vig)" pointer-events="none"/>');
    // one sheet of squares on top takes every tap
    for (r = 0; r < size; r++) for (c = 0; c < size; c++) out.push('<rect class="bo-hit" data-c="' + c + '" data-r="' + r + '" x="' + (FR + c * T) + '" y="' + (FR + r * T) + '" width="' + T + '" height="' + T + '"/>');
    out.push("</svg>");
    return '<div class="bo-map" id="bo-map">' + out.join("") + "</div>";
  }
  function top(sub) {
    return '<div class="bo-top"><a href="/" aria-label="Back to the estate">‹ ESTATE</a><div class="bo-title"><small>' + (sub || (PRAC ? "PRACTICE" : TESTER || (V && V.tester) ? "GAME 5 · TESTER" : "GAME 5")) + '</small><b>Blackout</b></div><button type="button" class="bo-how" data-a="how">? RULES</button></div>';
  }
  function gate(title, text) {
    var mine = V && V.n ? '<div class="bo-gateface">' + face(V.n, "#8fd6c8") + "</div>" : "";
    var shopBtn = !PRAC && V && V.me && V.status === "setup" && V.shop ? '<p class="bo-tip"><b>The shop is in the estate.</b> Walk to it to buy extra beams, a mirror or rangefinders. You have ' + V.me.coins + " coins.</p>" : "";
    box.className = "gate"; box.innerHTML = top() + '<div class="bo-gate">' + mine + "<h1>" + esc(title) + "</h1><p>" + text + "</p>" + shopBtn + '<a class="bo-go bo-a" href="/blackout.html?practice=1">PRACTISE AGAINST BOTS</a><p><a href="/">Back to the estate</a></p></div>' + howHtml();
  }
  function howHtml() {
    if (!S.how) return "";
    return '<div class="bo-over" data-a="how"><div><h2>How Blackout works</h2>' +
      "<p><b>Fire.</b> A beam leaves your own square, up, down, left or right, and runs to the wall. It tells you who it hit, never where.</p>" +
      "<p><b>Mirrors.</b> Tap a square to lay a mirror, tap again to turn it, once more to lift it. Your beam turns at each one. They are lifted after every shot, so each beam starts clean.</p>" +
      "<p><b>Find people.</b> Cut a beam short with a mirror to see which half someone is in. Cross two beams on one square to pin them down.</p>" +
      "<p><b>Guess.</b> Name one square for each player you think you have found. Skip anyone you are unsure of. You can change guesses until the game ends.</p>" +
      "<p><b>Points.</b> +2 for each player you find. −1 each time someone finds you. −1 for each wrong guess.</p>" +
      "<p><b>The shop</b>, in the estate. Up to 2 extra beams (5 coins each), 1 extra mirror (10 coins), up to 2 rangefinders (10 coins each). A rangefinder beam also tells you how far along it each player stands.</p>" +
      "<p><b>The end.</b> The top three keep 5, 3 and 1 coins. The last two are eliminated.</p>" +
      (PRAC ? "<p><b>Practice.</b> The seven others are bots. They fire and guess when you end the practice. Nothing here counts.</p>" : "") +
      '<button type="button" class="bo-go" data-a="how">BACK TO THE VAULT</button>' + (PRAC ? "" : '<a class="bo-link" href="/blackout.html?practice=1">Practise against bots</a>') + "</div></div>";
  }
  function faces(list, cls, dist) { return list.map(function (n, i) { return '<span class="bo-face ' + (cls || "") + '" style="animation-delay:' + (i * 0.12) + 's">' + face(n, "#ff7a6a") + "<b>" + tag(n) + "</b>" + (dist && dist[n] ? '<small class="bo-dist">' + dist[n] + (dist[n] === 1 ? " square" : " squares") + "</small>" : "") + "</span>"; }).join(""); }
  function shotText(s) {
    var m = s.m.length ? s.m.map(function (x) { return sqName(x) + (x[2] === "/" ? " ／" : " ＼"); }).join(", ") : "no mirrors";
    return "<em>" + ARROW[s.d] + "</em> <u>" + m + (s.r ? " · rangefinder" : "") + "</u>";
  }

  function draw() {
    if (!V) return;
    if (PRAC && V.status === "shop") return shopScreen();
    if (PRAC && V.status === "pick") return pickScreen();
    if (V.status === "none") return gate("Not yet", "Blackout has not begun. Send the GameMaster your hiding square in a private message, for example C7.");
    if (!V.playing) return V.status === "done" ? ending() : gate("Blackout", "You are not playing this game.");
    if (V.status === "done") return ending();
    var me = V.me;
    if (S.shop && !PRAC && (V.status === "setup" || V.status === "open")) return shopScreen();
    if ((TESTER || V.tester) && !me.sq) return gate("The tester has no square", "Give the tester a square in your console, then come back. Only you see this seat: nobody else's beams hit it, and the count leaves it out.");
    if (V.status === "setup") return gate(me.sq ? "You are hidden" : "Choose a square", me.sq ? "Your square is <b>" + sqName(me.sq) + "</b>. The lights go out when the GameMaster starts the game." : "Send the GameMaster your hiding square in a private message, for example C7. The lights go out when everyone is hidden.");
    var others = V.roster.filter(function (n) { return n !== V.n; }), o = { things: [], mirrors: [], old: [], lamp: me.sq }, shown = S.show != null ? me.shots[S.show] : null;
    // the squares some beam of theirs has already crossed: what is swept, and what is still dark
    var swept = {}, sweptN = 0; me.shots.forEach(function (s) { trace(V.size, me.sq, s.d, s.m).cells.forEach(function (c) { var k = c[0] + "," + c[1]; if (!swept[k]) { swept[k] = true; sweptN++; } }); });
    var darkN = V.size * V.size - 1 - sweptN;
    if (S.mode !== "guess") o.swept = swept;
    if (S.mode === "fire") {
      if (shown) { o.mirrors = shown.m; o.beam = trace(V.size, me.sq, shown.d, shown.m).pts; o.fresh = S.fresh; }
      else { o.mirrors = S.mirrors; if (S.dir) o.aim = trace(V.size, me.sq, S.dir, S.mirrors).pts; }
    } else if (S.mode === "log") {
      me.shots.forEach(function (s) { o.old.push(trace(V.size, me.sq, s.d, s.m).pts); });
      o.nums = true; o.numOn = S.show;
      if (shown) { o.mirrors = shown.m; o.beam = trace(V.size, me.sq, shown.d, shown.m).pts; o.fresh = S.fresh; }
    } else {
      me.shots.forEach(function (s) { o.old.push(trace(V.size, me.sq, s.d, s.m).pts); });
      if (V.shade && S.sel) o.shade = possible(S.sel);
    }
    others.forEach(function (n) { if (me.guesses[n]) o.things.push({ sq: me.guesses[n], svg: pin(n, me.guesses[n], S.mode === "guess" && S.sel === n ? "sel" : "") }); });
    o.things.push({ sq: me.sq, svg: figure(V.n, me.sq, "me" + (S.arm ? " armed" : ""), "YOU") });
    var made = others.filter(function (n) { return me.guesses[n]; }).length, pips = "";
    for (var i = 0; i < me.beams; i++) pips += '<i class="' + (i < me.left ? "on" : "") + '"></i>';
    var hud = '<div class="bo-hud"><div class="bo-pips" aria-label="' + me.left + ' beams left">' + pips + "</div><span><b>" + me.left + "</b> beams · <b>" + me.mirrors + "</b> mirrors · <b>" + made + "/" + others.length + "</b> guessed</span></div>";
    var tabs = '<div class="bo-tabs"><button type="button" data-a="mode" data-v="fire" class="' + (S.mode === "fire" ? "on" : "") + '">FIRE</button><button type="button" data-a="mode" data-v="guess" class="' + (S.mode === "guess" ? "on" : "") + '">GUESS</button><button type="button" data-a="mode" data-v="log" class="' + (S.mode === "log" ? "on" : "") + '">LOG<sup>' + me.shots.length + "</sup></button></div>";
    // as many rangefinders left as beams: every beam left is one, so none goes to waste
    var rngForced = me.range > 0 && me.range >= me.left;
    var shopRow = !PRAC && V.shop ? (TESTER ? '<p class="bo-tip bo-shopnote">Tester: <a href="/blackout.html?tester=1&shop=1">open the tester\'s shop</a>. ' + me.coins + " test coins.</p>" : '<p class="bo-tip bo-shopnote">More beams, a mirror or rangefinders: walk to the shop in the estate. You have ' + me.coins + " coins.</p>") : "";
    var endBtn = PRAC ? '<button type="button" class="bo-go ' + (S.sure ? "warn" : "ghost") + '" data-a="pcount">' + (S.sure ? "TAP AGAIN TO END" : "END PRACTICE · SEE THE COUNT") + "</button>" : "";
    var panel;
    if (S.mode === "fire") {
      if (shown) {
        panel = '<div class="bo-res' + (shown.hits.length ? " hit" : "") + (S.fresh ? " fresh" : "") + '"><small>BEAM ' + (S.show + 1) + "</small>" + (shown.hits.length ? "<strong>HIT</strong><div class=\"bo-faces\">" + faces(shown.hits, "big", shown.dist) + "</div>" : "<strong>NOBODY THERE</strong><span>The beam crossed empty squares.</span>") + "</div>" +
          '<button type="button" class="bo-go" data-a="aim">' + (me.left ? "AIM THE NEXT BEAM" : "BACK") + "</button>";
      } else if (!me.left) panel = '<p class="bo-tip">Every beam is spent. Set your guesses.</p><button type="button" class="bo-go" data-a="mode" data-v="guess">GO TO GUESSES</button>';
      else {
        var dbtn = function (d) { return '<button type="button" data-a="dir" data-v="' + d + '" class="bo-d bo-d-' + d + (S.dir === d ? " on" : "") + '" aria-label="Aim ' + WORD[d] + '">' + ARROW[d] + "</button>"; };
        // the mirrors: how many are down, and one big button to lift them all
        var mbar = '<div class="bo-mbar"><span><b>' + S.mirrors.length + " of " + me.mirrors + "</b> mirrors down<small>Tap a square to lay one, again to turn it, again to lift it</small></span>" +
          '<button type="button" class="bo-lift" data-a="lift"' + (S.mirrors.length ? "" : " disabled") + '><svg viewBox="0 0 24 24" aria-hidden="true"><line x1="5" y1="19" x2="19" y2="5" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M15 15l5 5M20 15l-5 5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>LIFT ALL</button></div>';
        panel = mbar +
          (me.shots.length ? '<p class="bo-tip sweep"><i></i> Squares your beams have crossed. <b>' + darkN + "</b> still dark.</p>" : "") +
          '<div class="bo-pad">' + dbtn("l") + dbtn("u") + '<button type="button" class="bo-fire' + (S.arm ? " armed" : "") + '" data-a="fire"' + (S.dir && !S.busy ? "" : " disabled") + ">" + (S.arm ? "FIRE!" : S.dir ? "ARM" : "AIM") + "</button>" + dbtn("d") + dbtn("r") + "</div>" +
          (me.range ? '<button type="button" class="bo-rng' + (S.rng || rngForced ? " on" : "") + (rngForced ? " locked" : "") + '" data-a="rng"><i>' + ICON.range + "</i><span><b>RANGEFINDER " + (S.rng || rngForced ? "ON" : "OFF") + "</b><small>" + (rngForced ? (me.left === 1 ? "Your last beam is a rangefinder, so it does not go to waste." : "Your last " + me.left + " beams are rangefinders, so none goes to waste.") : S.rng ? "This beam tells you how far away each player is." : me.range + " left. Tap to use one on this beam.") + "</small></span></button>" : "") +
          (S.arm ? '<p class="bo-tip warn">Armed. Tap FIRE! to spend a beam, or change your aim to stand down.</p>' : "");
      }
    } else if (S.mode === "log") {
      // every beam so far, and for each player which beams hit them and which missed
      var card = shown ? '<div class="bo-res' + (shown.hits.length ? " hit" : "") + '"><small>BEAM ' + (S.show + 1) + " · " + WORD[shown.d].toUpperCase() + " · " + (shown.m.length ? "MIRRORS " + shown.m.map(function (x) { return sqName(x); }).join(", ") : "NO MIRRORS") + "</small>" + (shown.hits.length ? '<strong>HIT</strong><div class="bo-faces">' + faces(shown.hits, "big") + "</div>" : "<strong>NOBODY THERE</strong>") + "</div>" : "";
      var nums = function (list) { return list.map(function (k) { return "<i>" + (k + 1) + "</i>"; }).join(""); };
      var per = others.map(function (n) {
        var hit = [], miss = []; me.shots.forEach(function (s, k) { (s.hits.indexOf(n) >= 0 ? hit : miss).push(k); });
        return '<div class="bo-per' + (hit.length ? " hit" : "") + '">' + face(n) + "<b>" + tag(n) + '</b><span class="h">' + (hit.length ? "hit by " + nums(hit) : "never hit") + '</span><span class="m">' + (miss.length ? "missed by " + nums(miss) : "") + "</span></div>";
      }).join("");
      panel = (me.shots.length ? card + '<p class="bo-tip">' + (shown ? "Beam " + (S.show + 1) + " is lit on the map. Tap it again to see them all." : "Every beam you have fired, numbered where it met the wall. Tap one below to run it again.") + "</p>" + '<p class="bo-tip sweep"><i></i> Squares your beams have crossed. <b>' + darkN + "</b> still dark.</p>" + '<div class="bo-pers">' + per + "</div>" : '<p class="bo-tip">You have not fired a beam yet. Each one you fire is kept here: its path, its mirrors and who it hit.</p>');
    } else {
      panel = '<p class="bo-tip">Choose a player, then tap the square you think they are on. Right <b>+2</b>, wrong <b>−1</b>, no guess costs nothing.</p>' +
        '<div class="bo-chips">' + others.map(function (n) { return '<button type="button" class="bo-chip' + (me.guesses[n] ? " set" : "") + (S.sel === n ? " on" : "") + '" data-a="sel" data-v="' + n + '">' + face(n) + "<b>" + tag(n) + "</b><small>" + sqName(me.guesses[n]) + "</small></button>"; }).join("") + "</div>" +
        (S.sel && me.guesses[S.sel] ? '<button type="button" class="bo-link" data-a="clear">Clear the guess for ' + who(S.sel) + "</button>" : "") +
        (V.shade && S.sel ? '<p class="bo-tip">Gold squares: where ' + who(S.sel) + " can still be, going by your own beams.</p>" : "");
    }
    var log = S.mode === "log" && me.shots.length ? '<div class="bo-log"><h3>YOUR BEAMS · TAP TO REPLAY</h3>' + me.shots.map(function (s, k) { return '<button type="button" class="bo-shot' + (S.show === k ? " on" : "") + '" data-a="show" data-v="' + k + '"><i>' + (k + 1) + "</i><span>" + shotText(s) + '</span><span class="bo-mini">' + (s.hits.length ? faces(s.hits) : "<s>nobody</s>") + "</span></button>"; }).join("") + "</div>" : "";
    box.className = "play";
    box.innerHTML = '<div class="bo-main">' + top() + mapSvg(o) + hud + '</div><div class="bo-side">' + tabs + (S.mode === "fire" && !shown ? shopRow : "") + '<div class="bo-panel">' + panel + "</div>" + log + (S.mode !== "log" ? endBtn : "") + (PRAC ? '<button type="button" class="bo-link" data-a="pagain">Start a new practice</button>' : "") + "</div>" + howHtml();
    S.fresh = false;
  }

  function ending() {
    var end = V.end, all = V.all, mine = end.rank.filter(function (r) { return r.n === V.n; })[0], view = S.view, o = { things: [], old: [] };
    V.roster.forEach(function (n) { if (all[n].sq) o.things.push({ sq: all[n].sq, svg: figure(n, all[n].sq, n === V.n ? "me" : "them", n === V.n ? "YOU" : tag(n).toUpperCase()) }); });
    if (view && all[view]) { all[view].shots.forEach(function (s) { o.old.push(trace(V.size, all[view].sq, s.d, s.m).pts); }); o.lamp = all[view].sq; }
    var sum = mine ? '<div class="bo-sum' + (mine.out ? " gone" : mine.keep ? " win" : "") + '">' + face(V.n, mine.out ? "#ff7a6a" : "#f7e3a0") + "<div><b>" + (PRAC ? (mine.out ? "You would be eliminated" : mine.keep ? "You would keep +" + mine.keep + " coins" : "You would be safe") : mine.out ? "You are eliminated" : mine.keep ? "You keep +" + mine.keep + " coins" : "You are safe") + "</b><span>Place " + mine.place + " of " + end.rank.length + " · " + mine.score + " points · found " + mine.finds.length + ", found by " + mine.foundBy.length + ", wrong " + mine.wrong.length + "</span></div></div>" : "";
    var rows = end.rank.map(function (r) {
      return '<button type="button" class="bo-row' + (r.n === V.n ? " me" : "") + (r.keep ? " win" : r.out ? " gone" : "") + (view === r.n ? " on" : "") + '" data-a="view" data-v="' + r.n + '"><i>' + r.place + "</i>" + face(r.n) + "<span><b>" + who(r.n) + " · " + sqName(all[r.n].sq) + "</b><small>found " + (r.finds.length ? r.finds.map(function (m) { return tag(m); }).join(", ") : "nobody") + " · found by " + (r.foundBy.length ? r.foundBy.map(function (m) { return tag(m); }).join(", ") : "nobody") + (r.forgiven ? " (vest −" + r.forgiven + ")" : "") + (r.wrong.length ? " · wrong on " + r.wrong.map(function (m) { return tag(m); }).join(", ") : "") + "</small></span><em>" + r.score + "</em><u>" + (r.keep ? "+" + r.keep : r.out ? "OUT" : "") + "</u></button>";
    }).join("");
    box.className = "play";
    box.innerHTML = '<div class="bo-main">' + top("THE COUNT") + mapSvg(o) + '</div><div class="bo-side">' + sum + (PRAC ? '<p class="bo-tip">Practice only. The bots are a mixed field: two sharp, three steady, two careless. Real players can also lie to you.</p><button type="button" class="bo-go" data-a="pagain">PRACTISE AGAIN</button>' : "") + '<div class="bo-log"><h3>' + (view ? "SHOWING " + who(view).toUpperCase() + "’S BEAMS" : "TAP A PLAYER TO SEE THEIR BEAMS") + "</h3>" + rows + "</div></div>" + howHtml();
  }

  // ---------- firing: charge, run, flash on each mirror, burst on the wall ----------
  function spark(x, y, big) {
    var g = $("bo-sparks"); if (!g) return;
    var n = big ? 12 : 8, s = "";
    for (var i = 0; i < n; i++) { var a = (Math.PI * 2 * i) / n + Math.random() * 0.5, len = (big ? 34 : 20) * (0.6 + Math.random() * 0.8); s += '<line x1="' + Math.cos(a) * 8 + '" y1="' + Math.sin(a) * 8 + '" x2="' + Math.cos(a) * len + '" y2="' + Math.sin(a) * len + '"/>'; }
    var el = document.createElementNS("http://www.w3.org/2000/svg", "g");
    el.setAttribute("class", "bo-spark" + (big ? " big" : "")); el.setAttribute("transform", "translate(" + x + " " + y + ")");
    el.innerHTML = '<circle r="' + (big ? 22 : 14) + '"/>' + s;
    g.appendChild(el); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 700);
  }
  // draws the beam running along its path on the page as it stands; calls back when it has reached the wall
  function runBeam(tr, done) {
    var fx = $("bo-fx"), map = $("bo-map");
    if (!fx || still) return done();
    var ms = Math.min(1150, 260 + tr.cells.length * 42), charge = 260;
    fx.innerHTML = '<circle class="bo-charge" cx="' + tr.pts[0][0] + '" cy="' + tr.pts[0][1] + '" r="10"/>' + beamSvg(tr.pts, "live") + '<circle class="bo-head-g" r="26"/><circle class="bo-head" r="9"/>';
    var paths = fx.querySelectorAll("path"), hg = fx.querySelector(".bo-head-g"), hd = fx.querySelector(".bo-head"), total = paths[0].getTotalLength(), i;
    for (i = 0; i < paths.length; i++) { paths[i].style.strokeDasharray = total + " " + total; paths[i].style.strokeDashoffset = total; }
    hg.style.opacity = hd.style.opacity = 0;
    sfx.fire(ms);
    var t0 = 0, lit = 0, turn = 0;
    function frame(now) {
      if (!document.body.contains(fx)) return done();
      if (!t0) t0 = now + charge;
      var k = Math.max(0, Math.min(1, (now - t0) / ms)), e = 1 - Math.pow(1 - k, 2.2), len = total * e, p = paths[0].getPointAtLength(len);
      if (now >= t0) {
        for (i = 0; i < paths.length; i++) paths[i].style.strokeDashoffset = total - len;
        hg.style.opacity = hd.style.opacity = 1;
        hg.setAttribute("cx", p.x); hg.setAttribute("cy", p.y); hd.setAttribute("cx", p.x); hd.setAttribute("cy", p.y);
        // each square lights as the beam crosses it; each mirror flashes as the beam turns on it
        while (lit < tr.cells.length && len >= (lit + 0.5) * T) { var c = tr.cells[lit], tile = $("bo-t-" + c[0] + "-" + c[1]); if (tile) { tile.classList.remove("lit"); void tile.getBoundingClientRect(); tile.classList.add("lit"); } lit++; }
        while (turn < tr.turns.length && len >= tr.turns[turn].at * T) { var m = map.querySelector('.bo-mir[data-m="' + tr.turns[turn].i + '"]'); if (m) m.classList.add("flash"); spark(tr.pts[turn + 1][0], tr.pts[turn + 1][1], false); sfx.tick(); turn++; }
      }
      if (k < 1) return root.requestAnimationFrame(frame);
      hg.style.opacity = hd.style.opacity = 0;
      var end = tr.pts[tr.pts.length - 1]; spark(end[0], end[1], true);
      map.classList.remove("shake"); void map.offsetWidth; map.classList.add("shake");
      setTimeout(done, 380);
    }
    root.requestAnimationFrame(frame);
  }
  function fire() {
    if (!S.dir || S.busy || !V || !V.me || !V.me.left) return;
    if (!S.arm) { S.arm = true; sfx.arm(); return draw(); }
    S.busy = true; S.arm = false;
    var me = V.me, mirrors = S.mirrors.map(function (m) { return m.slice(); }), d = S.dir, tr = trace(V.size, me.sq, d, mirrors), answer = null, ran = false;
    draw();
    var aim = box.querySelector(".bo-aim"); if (aim) aim.parentNode.removeChild(aim);
    function settle() {
      if (!ran || !answer) return;
      S.busy = false;
      var j = answer;
      if (j.fail) { draw(); return toast("No connection. The beam was not fired. Try again."); }
      if (j.view) V = j.view;
      if (j.http === 200 && V.me) { S.rng = false; S.show = V.me.shots.length - 1; S.dir = null; S.mirrors = []; S.fresh = true; var hits = V.me.shots[S.show].hits; if (hits.length) hits.forEach(function (n, i) { sfx.hit(i); }); else sfx.miss(); }
      else if (j.error && !j.stale) toast(j.error);
      sync(V);
    }
    act({ a: "fire", d: d, m: mirrors, q: me.shots.length, r: !!((S.rng || me.range >= me.left) && me.range) }).then(function (j) { answer = j; settle(); }).catch(function () { answer = { fail: true }; settle(); });
    runBeam(tr, function () { ran = true; settle(); });
  }
  // a beam from the log, run again
  function replay(k) {
    var s = V.me.shots[k]; if (!s) return;
    if (S.mode !== "log") S.mode = "fire";
    S.show = k; S.arm = false; draw();
    var fx = $("bo-fx"); if (!fx || still) return;
    S.busy = true; fx.innerHTML = "";
    runBeam(trace(V.size, V.me.sq, s.d, s.m), function () { S.busy = false; S.fresh = true; draw(); });
  }

  function sync(v) {
    var was = V && V.status;
    V = v;
    if (v.me) {
      S.mirrors = S.mirrors.filter(function (m) { return !same(m, v.me.sq); }).slice(0, v.me.mirrors);
      if (S.show != null && S.show >= v.me.shots.length) S.show = null;
    }
    if (was && was !== v.status) { S.show = null; S.arm = false; }
    draw();
  }
  function load() { return api("GET", "/api/blackout").then(function (j) { if (j.http === 403) { box.className = "gate"; box.innerHTML = top() + '<div class="bo-gate"><h1>Blackout</h1><p>Open the estate first, then come back.</p><a class="bo-go bo-a" href="/blackout.html?practice=1">PRACTISE AGAINST BOTS</a><p><a href="/">To the estate</a></p></div>'; return; } if (j.status && !S.busy) sync(j); }).catch(function () {}); }

  function tapCell(c, r) {
    if (S.busy) return;
    if (PRAC && V && V.status === "pick") { S.pick = [c, r]; sfx.tick(); return draw(); }
    if (S.mode === "log") { if (S.show != null) { S.show = null; draw(); } return; }
    if (!V || !V.me || V.status !== "open" || S.busy) return;
    var me = V.me;
    if (S.mode === "fire") {
      if (S.show != null) { S.show = null; return draw(); }
      if (!me.left) return;
      if (c === me.sq[0] && r === me.sq[1]) return toast("That is your own square.");
      var i = -1; S.mirrors.forEach(function (m, k) { if (m[0] === c && m[1] === r) i = k; });
      if (i >= 0) { if (S.mirrors[i][2] === "/") S.mirrors[i][2] = "\\"; else S.mirrors.splice(i, 1); }
      else if (S.mirrors.length >= me.mirrors) return toast("You have " + me.mirrors + " mirrors. Tap one to turn or lift it.");
      else S.mirrors.push([c, r, "/"]);
      S.arm = false; sfx.tick(); draw();
    } else {
      if (!S.sel) return toast("Choose a player first.");
      if (c === me.sq[0] && r === me.sq[1]) return toast("That is your own square.");
      act({ a: "guess", n: S.sel, sq: [c, r] }).then(function (j) { if (j.view) sync(j.view); if (j.http !== 200 && j.error) toast(j.error); else sfx.tick(); }).catch(function () { toast("No connection. Try again."); });
    }
  }
  function click(ev) {
    var cell = ev.target.closest("[data-c]");
    if (cell) return tapCell(Number(cell.getAttribute("data-c")), Number(cell.getAttribute("data-r")));
    var b = ev.target.closest("[data-a]"); if (!b) return;
    var a = b.getAttribute("data-a"), v = b.getAttribute("data-v");
    if (a === "how") { S.how = !S.how; return V ? draw() : null; }
    if (S.busy) return;
    if (PRAC && a === "pitem" && G.status === "shop") {
      G.items = G.items || {}; var item = SHOP.filter(function (x) { return x.id === v; })[0], n = (Number(G.items[v]) || 0) + Number(b.getAttribute("data-d"));
      G.items[v] = Math.max(0, Math.min(item.max, n)); sfx.tick(); pSave(); return draw();
    }
    if (PRAC && a === "pshop" && G.status === "shop") {
      var it = G.items || {};
      G.beams = 10 + (Number(it.beam) || 0); G.mirrors = 2 + (Number(it.mirror) || 0); G.range = Number(it.range) || 0; G.status = "pick"; pSave(); return sync(pView());
    }
    if (!PRAC && a === "buy" && V && V.me) {
      // spending real coins: the first tap arms, the second pays
      if (S.buyArm !== v) { S.buyArm = v; sfx.arm(); return draw(); }
      S.buyArm = null; S.busy = true;
      return api("POST", "/api/blackout/act", { a: "buy", item: v, have: (V.me.bought || {})[v] || 0 }).then(function (j) {
        S.busy = false; if (j.view) sync(j.view); if (j.http === 200) { sfx.hit(0); toast("Bought: " + SHOP.filter(function (x) { return x.id === v; })[0].name + "."); } else if (j.error && !j.stale) toast(j.error);
      }).catch(function () { S.busy = false; draw(); toast("No connection. Nothing was bought."); });
    }
    if (a === "rng") {
      if (V && V.me && V.me.range > 0 && V.me.range >= V.me.left) return toast("Your last beams are rangefinders, so none goes to waste.");
      S.rng = !S.rng; S.arm = false; sfx.tick(); return draw();
    }
    if (PRAC && (a === "phide" || a === "prand")) {
      if (!V || V.status !== "pick") return;
      if (a === "prand") S.pick = [Math.floor(Math.random() * G.size), Math.floor(Math.random() * G.size)];
      if (!S.pick) return;
      pHide(S.pick); S.pick = null; S.mode = "fire"; return sync(pView());
    }
    if (PRAC && a === "pagain") {
      if (G.status === "open" && G.shots.length && !S.sure2) { S.sure2 = true; return toast("Tap again to throw this practice away and start a new one."); }
      S = { rng: false, pick: null, sure: false, mode: "fire", dir: null, mirrors: [], show: null, sel: null, arm: false, busy: false, view: null, how: false, fresh: false };
      pNew(G.faces[0], G.bib); return sync(pView());
    }
    if (PRAC && a === "pcount") {
      if (!V || V.status !== "open") return;
      if (!S.sure) { S.sure = true; return draw(); }
      S.sure = false; pCount(); S.view = null; return sync(pView());
    }
    S.sure = false; if (a !== "buy") S.buyArm = null;
    if (a === "view") { S.view = S.view === Number(v) ? null : Number(v); return draw(); }
    if (!V || !V.me) return;
    if (a === "mode") { S.mode = v; S.arm = false; S.show = null; }
    else if (a === "dir") { S.dir = S.dir === v ? null : v; S.arm = false; sfx.tick(); }
    else if (a === "fire") return fire();
    else if (a === "lift") { S.mirrors = []; S.arm = false; }
    else if (a === "aim") { S.show = null; }
    else if (a === "show") { if (S.show === Number(v)) S.show = null; else return replay(Number(v)); }
    else if (a === "sel") { S.sel = S.sel === Number(v) ? null : Number(v); }
    else if (a === "clear") return act({ a: "guess", n: S.sel, sq: null }).then(function (j) { if (j.view) sync(j.view); }).catch(function () { toast("No connection. Try again."); });
    draw();
  }
  function boot() {
    box = $("bo");
    box.addEventListener("click", click);
    if (PRAC) {
      // the player's own face and number if the estate knows them; the practice itself never leaves this page
      G = pLoad();
      var begin = function (j) { if (!G) pNew(j && j.faces && j.n ? j.faces[j.n] : null, j && j.n); sync(pView()); };
      return api("GET", "/api/blackout").then(begin).catch(function () { begin(null); });
    }
    load();
    // the GameMaster starts and ends the game: the page looks again now and then, and whenever it is shown again
    poll = setInterval(function () { if (!document.hidden && !S.busy && (!V || V.status !== "done")) api("GET", "/api/blackout").then(function (j) { if (!S.busy && j.status && (!V || j.status !== V.status || (j.me && V.me && (j.me.beams !== V.me.beams || j.me.mirrors !== V.me.mirrors || !!j.shade !== !!V.shade || !same(j.me.sq, V.me.sq))))) sync(j); }).catch(function () {}); }, 12000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden && V && V.status !== "done" && !S.busy) load(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})(window);
