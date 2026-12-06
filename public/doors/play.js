// Dark Post · Game 4, Ten Doors, as the player lives it. The set fills the screen and the camera follows the player's
// own figure: down a corridor to a door, through it into a room of the house staff, and on. Words are typed over the
// foot of the set; choices are cards laid under them. A small map sits in the corner and opens up; the satchel shows
// the items carried. Nothing about the other players' coins is shown on the way: it is a secret until the count.
//
// This page decides nothing. Every flip, card, tile, box and puzzle is asked of the server, one move at a time, and
// the page draws what the server answers (the room "as far as this player has seen it"). The game is kept on the
// server after every move: closing the page in the middle of a room loses nothing, and the room goes on from where
// it stood. When the player has bid at the Last Door they wait for the GameMaster's count, and then see the result.
(function (root) {
  "use strict";
  var D = root.DP_DOORS, A = root.DP_DOORS_ART, AV = root.DP_AVATAR;
  var ME = 0, NUM = ["I", "II", "III"];
  var SHORT = { double: "Next door: win or loss ×2", cushion: "Next door: loss is halved", die: "Coin Flip: win 6 in 10", key: "1 wrong puzzle answer is free", interest: "End: +1 per 5 coins", insurance: "End with " + D.INSURE.at + " or fewer: +" + D.INSURE.pays, iou: "+8 now, −10 at the end", slip: "End with " + D.BET.at + "+: +" + D.BET.win + ". If not: −" + D.BET.lose };
  var TAGS = { double: "×2", cushion: "½", die: "6/10", key: "KEY", interest: "%", insurance: "INS", iou: "IOU", slip: D.BET.at + "+" };
  // V: what the server last said (the view). S: the page's own state (the set, the figures, the camera).
  var box, S = null, V = null, gen = 0, raf = 0, last = 0, typing = 0, skip = null, tapNext = null, bodyClick = null, audio = null, poll = 0, netTimer = 0;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var signed = function (n) { return (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n); };
  // a promise that never comes back once a new climb has begun, so an old climb simply stops where it was
  function P(fn) { var g = gen; return new Promise(function (res) { fn(function (v) { if (g === gen) res(v); }); }); }
  function wait(ms) { return P(function (res) { setTimeout(res, ms); }); }

  // ---------- the server ----------
  function api(method, path, body) {
    return fetch(path, { method: method, credentials: "same-origin", cache: "no-store", headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j.http = r.status; return j; }); });
  }
  // what the server says now: this player's coins, items and place, and the room as far as they have seen it
  function sync(v) {
    V = v;
    if (S && v.me) {
      S.me = v.me;
      var top = v.me.stage === "last" || v.me.stage === "done";
      S.floor = top ? D.FLOORS : v.me.floor; S.at = top ? 0 : v.me.at;
    }
    return v;
  }
  function net(on) { var el = $("sd-net"); if (el) el.hidden = !on; }
  function toast(text) {
    var el = $("sd-toast"); if (!el) return;
    el.textContent = text; el.hidden = false; el.classList.remove("on"); void el.offsetWidth; el.classList.add("on");
    clearTimeout(toast.t); toast.t = setTimeout(function () { el.hidden = true; }, 3200);
  }
  // One move. The server takes each move once: q counts the moves it has taken from this player, so a move that is
  // sent twice (an answer lost on the way, a second tap) is never played twice. Whatever comes back is how things
  // stand now, and the room is drawn from that. With no connection the same move is sent again until it arrives.
  function act(body) {
    body.q = V && V.me ? V.me.q : 0;
    return P(function (res) {
      var tries = 0;
      (function send() {
        api("POST", "/api/doors/act", body).then(function (j) {
          if (!j.view) {
            if (j.http === 403 || j.http === 409) { net(false); return gate("Ten Doors", j.error || "The game cannot go on from here."); }
            throw new Error("no answer");
          }
          net(false); sync(j.view);
          // the GameMaster counted while this player was still on the way: the game is over for everyone
          if (V.status === "done") return ending();
          if (j.http !== 200 && !j.stale && j.error) toast(j.error);
          res(j.view);
        }).catch(function () { net(true); clearTimeout(netTimer); netTimer = setTimeout(send, Math.min(8000, 1200 * ++tries)); });
      })();
    });
  }

  // ---------- sound ----------
  function sound(kind) {
    try {
      if (root.localStorage && root.localStorage.getItem("dp-sound") === "off") return;
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      if (!audio) audio = new AC();
      if (audio.state === "suspended" && audio.resume) audio.resume();
      var t = audio.currentTime;
      var tone = function (f0, f1, at, len, vol, type) {
        var o = audio.createOscillator(), g = audio.createGain();
        o.type = type || "sine"; o.frequency.setValueAtTime(f0, t + at); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + at + len);
        g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(vol, t + at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
        o.connect(g); g.connect(audio.destination); o.start(t + at); o.stop(t + at + len + 0.03);
      };
      if (kind === "step") tone(150, 90, 0, 0.05, 0.018, "triangle");
      if (kind === "tick") tone(1500, 1300, 0, 0.05, 0.03);
      if (kind === "door") { tone(90, 50, 0, 0.7, 0.1, "triangle"); tone(240, 150, 0.05, 0.5, 0.03, "sawtooth"); }
      if (kind === "coin") [1320, 1760, 2090].forEach(function (f, i) { tone(f, f, 0.07 * i, 0.22, 0.05); });
      if (kind === "loss") { tone(320, 180, 0, 0.3, 0.07, "triangle"); tone(210, 110, 0.14, 0.4, 0.06, "triangle"); }
      if (kind === "paper") { tone(2600, 900, 0, 0.09, 0.03, "sawtooth"); tone(1900, 700, 0.07, 0.1, 0.025, "sawtooth"); }
      if (kind === "stamp") { tone(120, 45, 0, 0.3, 0.16, "triangle"); tone(700, 300, 0, 0.06, 0.04, "square"); }
      if (kind === "flip") [0, 1, 2, 3, 4, 5, 6].forEach(function (i) { tone(1900 + i * 60, 1700, 0.17 * i, 0.05, 0.03); });
      if (kind === "win") [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, f, 0.08 * i, 0.42, 0.06, "triangle"); });
      if (kind === "low") tone(880, 860, 0, 0.07, 0.035, "square");
      if (kind === "drum") { tone(80, 40, 0, 0.5, 0.16, "triangle"); tone(60, 35, 0.3, 0.6, 0.12, "triangle"); }
    } catch (e) { /* no sound is fine */ }
  }

  // ---------- the set, the figures, the camera ----------
  function setWorld(def) {
    var w = $("sd-world");
    w.className = "sd-world arrive"; w.style.width = def.w + "px"; w.style.height = def.h + "px";
    w.innerHTML = (def.floor ? '<img class="sd-plate" alt="" src="' + def.floor.src + '" style="top:' + def.floor.y + "px;width:" + def.floor.w + "px;height:" + def.floor.h + 'px">' : "") +
      (def.plate ? '<img class="sd-plate" alt="" src="' + def.plate + '" style="top:0;width:' + def.w + "px;height:" + def.h + 'px">' : "") +
      def.svg + '<div class="sd-actors" id="sd-actors"></div><div class="sd-fx" id="sd-fx"></div>';
    S.world = def; S.actors = {}; S.focus = null; S.snap = true; S.sel = -1; S.free = false; S.frame = false; S.boost = 1; S.boostTo = 1;
    $("sd-mid").innerHTML = "";
    // dust in the light
    var motes = "";
    for (var i = 0; i < 14; i++) motes += '<i class="sd-mote" style="left:' + Math.round(30 + Math.random() * (def.w - 60)) + "px;top:" + Math.round(120 + Math.random() * (def.h - 240)) + "px;animation-duration:" + (7 + Math.random() * 8).toFixed(1) + "s;animation-delay:-" + (Math.random() * 12).toFixed(1) + 's"></i>';
    $("sd-fx").innerHTML = motes;
  }
  function actor(id, fig, at, cls, tag) {
    var el = document.createElement("div");
    el.className = "actor " + (cls || "");
    el.innerHTML = (tag ? '<span class="actor-tag">' + tag + "</span>" : "") + '<span class="actor-fig">' + fig + "</span>";
    $("sd-actors").appendChild(el);
    var a = { id: id, el: el, x: at[0], y: at[1], path: [], flip: false, done: null, beat: 0 };
    S.actors[id] = a; place(a);
    return a;
  }
  function place(a) { a.el.style.transform = "translate3d(" + (a.x - 32).toFixed(1) + "px," + (a.y - 104).toFixed(1) + "px,0)"; a.el.style.zIndex = Math.round(a.y); }
  function setWalking(a, on) {
    if (a.walking !== on) { a.walking = on; a.el.classList.toggle("walking", on); }
    if (a.flipped !== a.flip) {
      a.flipped = a.flip; a.el.classList.toggle("flip", !!a.flip);
      // the figure is mirrored to face the way it walks; the number on its chest is mirrored back (an SVG attribute, as in the estate)
      var num = a.el.querySelector(".sprite .num");
      if (num) { if (a.flip) num.setAttribute("transform", "translate(" + (2 * Number(num.getAttribute("x"))).toFixed(1) + " 0) scale(-1 1)"); else num.removeAttribute("transform"); }
    }
  }
  function go(a, pts) { return P(function (res) { a.path = pts.map(function (p) { return p.slice(); }); a.done = res; }); }
  function stepActor(a, dt) {
    var left = 235 * dt;
    while (left > 0 && a.path.length) {
      var p = a.path[0], dx = p[0] - a.x, dy = p[1] - a.y, d = Math.hypot(dx, dy);
      if (Math.abs(dx) > 0.6) a.flip = dx < 0;
      if (d <= left) { a.x = p[0]; a.y = p[1]; a.path.shift(); left -= d; }
      else { a.x += dx / d * left; a.y += dy / d * left; left = 0; }
    }
    var moving = a.path.length > 0;
    setWalking(a, moving); place(a);
    if (moving) { a.beat += dt; if (a.beat > 0.3) { a.beat = 0; if (a.id === "me") sound("step"); } }
    else if (a.done) { var f = a.done; a.done = null; f(); }
  }
  // What the camera looks at: a thing pointed out, or the player and the staff together while they do business,
  // or the player. A corridor is framed from its ceiling down, so every door and its plaque is on screen at once.
  function focusPoint() {
    var me = S.actors.me, st = S.actors.staff;
    if (S.focus) return S.focus;
    if (me && st && S.frame) return [(me.x + st.x) / 2, (me.y + st.y) / 2 - 50];
    return me ? [me.x, me.y - 50] : [S.world.w / 2, S.world.h / 2];
  }
  function camera(dt) {
    var W = S.world.w, H = S.world.h, st = $("sd-stage"), sw = st.clientWidth, sh = st.clientHeight;
    var base = Math.max(Math.max(0.78, Math.min(1.15, sw / 500)), Math.max(sw / W, sh / H));
    S.boost += ((S.boostTo || 1) - S.boost) * (S.snap ? 1 : 1 - Math.exp(-dt * 3.5));
    var z = base * S.boost, f = focusPoint(), top = 62, pinned = S.world.pin && !S.focus, bottom = pinned ? 0 : Math.min(S.pad || 0, sh * 0.58);
    var tx = pinned ? (W * z - sw) / 2 : Math.max(0, Math.min(W * z - sw, f[0] * z - sw / 2));
    var ty = pinned ? -top : Math.max(-top, Math.min(H * z - sh + bottom, f[1] * z - (sh + top - bottom) / 2));
    // whatever else is framed, the player is never behind the words or the top bar
    var me = S.actors.me;
    if (me && !pinned && !S.focus) { ty = Math.max(ty, me.y * z - (sh - bottom - 16)); ty = Math.min(ty, (me.y - 132) * z - top); }
    if (S.snap) { S.cam.x = tx; S.cam.y = ty; S.snap = false; }
    else { var k = 1 - Math.exp(-dt * 7); S.cam.x += (tx - S.cam.x) * k; S.cam.y += (ty - S.cam.y) * k; }
    S.cam.z = z;
    var w = $("sd-world");
    w.style.transform = "translate3d(" + (-S.cam.x).toFixed(1) + "px," + (-S.cam.y).toFixed(1) + "px,0) scale(" + z.toFixed(4) + ")";
    w.style.setProperty("--unzoom", (1 / z).toFixed(3));
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    var dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    if (!S || !S.world) return;
    for (var k in S.actors) stepActor(S.actors[k], dt);
    if (++S.tick % 12 === 0) S.pad = $("sd-panel").offsetHeight - 30;
    camera(dt);
  }
  function pop(delta, text) {
    var me = S.actors.me, fx = $("sd-fx");
    if (!me || !fx || (!delta && !text)) return;
    var el = document.createElement("div");
    el.className = "sd-pop" + (delta < 0 ? " bad" : "") + (Math.abs(delta) >= 6 ? " big" : ""); el.textContent = text || signed(delta);
    el.style.left = me.x + "px"; el.style.top = (me.y - 118) + "px";
    fx.appendChild(el); setTimeout(function () { el.remove(); }, 1600);
  }
  // the player's own figure feels it: a hop for coins won, a flinch for coins lost
  function emote(cls) {
    var me = S.actors.me; if (!me) return;
    me.el.classList.remove("hop", "flinch"); void me.el.offsetWidth; me.el.classList.add(cls);
    setTimeout(function () { me.el.classList.remove(cls); }, 800);
  }
  function hurt() { var st = $("sd-stage"); st.classList.remove("hurt"); void st.offsetWidth; st.classList.add("hurt"); }
  function shower(n) {
    var me = S.actors.me, fx = $("sd-fx"); if (!me || !fx) return;
    for (var i = 0; i < Math.min(9, n); i++) {
      var c = document.createElement("img");
      c.className = "sd-fly"; c.alt = ""; c.src = A.DIR + "props/coin.webp";
      c.style.left = me.x + "px"; c.style.top = (me.y - 60) + "px";
      c.style.setProperty("--dx", Math.round((Math.random() * 2 - 1) * 70) + "px"); c.style.setProperty("--dy", Math.round(-90 - Math.random() * 80) + "px"); c.style.animationDelay = (i * 0.05) + "s";
      fx.appendChild(c); (function (el) { setTimeout(function () { el.remove(); }, 1400); })(c);
    }
  }

  // ---------- the top of the screen ----------
  function purse(delta) {
    var el = $("sd-purse"), p = S.me.purse;
    el.querySelector("b").textContent = p;
    el.className = "sd-purse" + (p < 0 ? " neg" : "");
    if (delta) { void el.offsetWidth; el.classList.add(delta > 0 ? "up" : "down"); }
  }
  function gain(delta) {
    purse(delta); pop(delta);
    if (!delta) return;
    sound(delta > 0 ? (delta >= 6 ? "win" : "coin") : "loss");
    if (delta > 0) { emote("hop"); shower(delta); } else { emote("flinch"); hurt(); }
  }
  function satchel() {
    var out = "";
    for (var i = 0; i < D.SLOTS; i++) { var id = S.me.papers[i]; out += '<span class="sd-slot' + (id ? " full" : "") + '">' + (id ? TAGS[id] : "") + "</span>"; }
    $("sd-satchel").innerHTML = out;
  }
  // in a room: the items at work in it. Between rooms: a Double taken in a Safe Room, waiting for the next door.
  function armed(m) { $("sd-armed").innerHTML = m ? (m.x2 ? "<i>Double is on</i>" : "") + (m.half ? "<i>Half Loss is on</i>" : "") : S.me.x2 ? "<i>Double: your next door</i>" : ""; }
  function where(f) { $("sd-where").textContent = f >= D.FLOORS ? "Last Door" : "Door " + (f + 1) + " of " + D.FLOORS; }
  // ---------- the map: small in the top left corner, opened on a tap ----------
  function chartHTML(big) {
    return A.chart({ map: S.map, path: S.me.path, floor: S.floor, at: S.at, big: big, heads: null, token: big ? AV.draw(S.look, { label: "You" }) : null });
  }
  function mini() { $("sd-mini").innerHTML = chartHTML(false) + "<span>Map</span>"; }
  function sheet(html) { var s = $("sd-sheet"); s.innerHTML = html; s.hidden = !html; }
  function tint(kind) { return D.FAMILIES[D.KINDS[kind].family].color; }
  function coins(n) { return n + (n === 1 ? " coin" : " coins"); }
  // a pointer to the map button, the first time the player stands at the doors
  function coach(on) {
    var el = $("sd-coach");
    if (el) el.hidden = !on;
    $("sd-mini").classList.toggle("pulse", !!on);
    if (!on) S.coached = true;
  }
  function leadsTo(f, d) {
    if (f >= D.FLOORS) return "";
    var ups = f === D.FLOORS - 1 ? ["final"] : D.reach(S.map, f, d).map(function (u) { return S.map.floors[f + 1][u].kind; });
    return '<p class="sd-leads"><i>Then you can go to</i>' + ups.map(function (k) { return "<span>" + A.emblem(k) + esc(D.KINDS[k].name) + "</span>"; }).join("<em>or</em>") + "</p>";
  }
  // the card for a door: what the game is, what you can win, what you can lose, where it leads
  function kindCard(kind, extra, tail) {
    var K = D.KINDS[kind], fam = D.FAMILIES[K.family];
    return '<div class="sd-doorcard" style="--fam:' + fam.color + '"><header><span class="emb">' + A.emblem(kind) + "</span><div><b>" + esc(K.name) + "</b><small>" + esc(K.type) + "</small></div>" + (kind === "final" ? "" : '<span class="sd-fam">' + fam.chip.join("<br>") + "</span>") + "</header>" +
      "<p>" + esc(K.how) + (extra || "") + "</p>" +
      '<div class="sd-stakes"><span class="win"><i>You can win</i>' + esc(K.win) + '</span><span class="risk"><i>You can lose</i>' + esc(K.lose) + "</span></div>" + (tail || "") + "</div>";
  }
  function doorInfo(f, d) {
    return kindCard(f >= D.FLOORS ? "final" : S.map.floors[f][d].kind, "", leadsTo(f, d));
  }
  // under the map: what each colour means, then what is behind each kind of door (safest first)
  var TIERS = [
    { fams: ["gold", "green"], name: "Gold and green: safe", note: "You cannot lose coins. But you win less." },
    { fams: ["blue"], name: "Blue: a gamble", note: "Pick it if you feel lucky." },
    { fams: ["red"], name: "Red: high risk, high pay", note: "The biggest wins. But you can lose coins." },
    { fams: ["mystery"], name: "Grey: a surprise", note: "Nobody knows what is inside. It can be good or bad." },
  ], LEGEND = ["parlour", "broker", "boxes", "croupier", "locksmith", "sticks", "count", "ace", "gallery", "hightable", "mystery"];
  function openMap() {
    sound("paper"); coach(false);
    sheet('<header><h2>Map</h2><button type="button" class="sd-x" data-close="1" aria-label="Close">✕</button></header><div class="sd-sheet-body">' +
      '<ul class="sd-howmap"><li><b>1</b>YOU is where you are. NEXT marks the doors you can pick now.</li><li><b>2</b>Tap any door to see its rules and where it leads.</li><li><b>3</b>Faded doors are out of reach.</li></ul>' +
      '<div class="sd-scroll">' + chartHTML(true) + "</div>" +
      '<h3 class="sd-h3">Door colours</h3><ul class="sd-tiers">' + TIERS.map(function (t) { return "<li><span>" + t.fams.map(function (f) { return '<i style="background:' + A.ENAMEL[f] + '"></i>'; }).join("") + "</span><div><b>" + t.name + "</b>" + t.note + "</div></li>"; }).join("") + "</ul>" +
      '<h3 class="sd-h3">The games</h3><p class="sd-detail">Tap a game to find it on the map.</p><ul class="sd-kinds">' + LEGEND.map(function (k) {
        var K = D.KINDS[k];
        return '<li data-key="' + k + '">' + A.emblem(k) + "<div><b>" + esc(K.name) + " <small>" + esc(K.type) + "</small></b><span>" + esc(K.short) + '</span><em><i class="w">Win: ' + esc(K.win) + '</i><i class="l">Lose: ' + esc(K.lose) + "</i></em></div></li>";
      }).join("") + "</ul>" +
      '<button type="button" class="link" data-film="1">Watch the rules again</button></div><div class="sd-mapinfo" id="sd-mapinfo" hidden></div>');
    // the plan is tall: bring the row the player can go to next into view
    var here = document.querySelector("#sd-sheet .cn.nx") || document.querySelector("#sd-sheet .cn.cur");
    if (here && here.scrollIntoView) here.scrollIntoView({ block: "center" });
  }
  // light some doors on the map and fade the rest
  function mapLight(hot, edges) {
    var svg = document.querySelector("#sd-sheet .sd-chart"); if (!svg) return;
    svg.classList.toggle("plan", !!hot);
    Array.prototype.forEach.call(svg.querySelectorAll("[data-node]"), function (el) { el.classList.toggle("hot", !!hot && !!hot[el.getAttribute(hot.kind ? "data-kind" : "data-node")]); });
    Array.prototype.forEach.call(svg.querySelectorAll("[data-a]"), function (el) { el.classList.toggle("hot", !!hot && !!edges && !!hot[el.getAttribute("data-a")] && !!hot[el.getAttribute("data-b")]); });
  }
  // a door tapped on the map: its card, and every door that can still be reached after it
  function mapTap(f, d) {
    var i = -1, hot = {};
    if (S.onOpen && S.world && S.world.doors) S.world.doors.forEach(function (x, k) { if ((x.kind === "final" && f >= D.FLOORS) || (x.kind !== "final" && f === S.floorNext && x.d === d)) i = k; });
    (function walk(ff, dd) {
      hot[ff + "," + dd] = true;
      if (ff >= D.FLOORS) return;
      if (ff === D.FLOORS - 1) { hot[D.FLOORS + ",0"] = true; return; }
      D.reach(S.map, ff, dd).forEach(function (u) { walk(ff + 1, u); });
    })(f, d);
    // the card goes to the half of the screen the tapped door is not in
    var el = document.querySelector('#sd-sheet [data-node="' + f + "," + d + '"]'), r = el ? el.getBoundingClientRect() : null;
    mapCard(doorInfo(f, d) + (i >= 0 ? '<button type="button" class="btn" data-goto="' + i + '">Go to this door</button>' : ""), !!r && r.top + r.height / 2 > root.innerHeight / 2);
    mapLight(hot, true);
  }
  // a kind of door tapped in the list: show where those doors are
  function mapKind(kind) {
    var hot = { kind: true }; hot[kind] = true;
    mapCard(""); mapLight(hot, false); sound("tick");
    var sc = document.querySelector("#sd-sheet .sd-scroll"); if (sc && sc.scrollIntoView) sc.scrollIntoView({ block: "start", behavior: "smooth" });
  }
  function mapCard(html, top) {
    var el = $("sd-mapinfo"); if (!el) return;
    el.hidden = !html; el.className = "sd-mapinfo" + (top ? " top" : ""); el.innerHTML = html ? html + '<button type="button" class="sd-x" data-mapclose="1" aria-label="Close">✕</button>' : "";
    if (html) sound("tick"); else mapLight(null);
  }
  // In a room: how this room works, to read again at any time (nothing in the room is touched by reading it)
  var SURPRISE = {
    guard: "A guard is asleep beside a pile of coins. Take 1 to 10 coins. Each coin you take makes it more likely that he wakes: 8 in 100 for every coin. If he wakes, you drop them all and get nothing. You cannot lose coins here. You can also leave him asleep.",
    scale: "The scale weighs your coins against the coins the House had at this door (the House is the computer that played these doors before everyone). Lighter than the House: you get 6 coins. Heavier, or the same: you lose 3. You can also walk past.",
    whisper: "The Whisperer sells secrets. For 2 coins he tells you one true thing about a game of your choice. It can help you win there. You can also walk away.",
    satchel: "A lost satchel with 2 items and 3 coins in it. You may take one thing: one of the items, or the coins. Or nothing.",
  };
  function openRules() {
    var r = S.rules; if (!r) return;
    sound("paper");
    var extra = r.kind === "mystery" && SURPRISE[r.what] ? '<div class="sd-doorcard" style="--fam:#BDBDBD"><header><div><b>Behind this grey door</b></div></header><p>' + esc(SURPRISE[r.what]) + "</p></div>" : "";
    var more = r.kind === "sticks" ? " You go first. The player who is left with only 1 stick must take it, and loses." : r.kind === "hightable" ? " You see the first card when you tap Play. 2 is the lowest card, Ace the highest, and no card comes twice." : r.kind === "locksmith" ? " You see the puzzle only after you bet. You get 1 try." : "";
    sheet('<header><h2>How this room works</h2><button type="button" class="sd-x" data-close="1" aria-label="Close">✕</button></header><div class="sd-sheet-body">' + (extra || kindCard(r.kind, more, "")) +
      '<p class="sd-detail">Reading this changes nothing in the room. Close it to go on.</p><button type="button" class="btn" data-close="1">Back to the room</button></div>');
  }
  function rulesBtn(kind, what) { S.rules = kind ? { kind: kind, what: what || "" } : null; var b = $("sd-rules"); if (b) b.hidden = !kind; }
  function openSatchel() {
    sound("paper");
    var list = S.me.papers.map(function (id) { var p = D.PAPERS[id]; return '<div class="sd-paper"><b>' + esc(p.name) + "</b><p>" + esc(p.text) + "</p>" + (p.hold ? "" : '<button type="button" data-tear="' + id + '">Throw away</button>') + "</div>"; }).join("");
    sheet('<header><h2>Your items</h2><button type="button" class="sd-x" data-close="1" aria-label="Close">✕</button></header><div class="sd-sheet-body"><p class="sd-detail">You can carry 3 items. They work automatically.</p><div class="sd-papers">' + (list || '<p class="sd-empty">No items yet. The 2 shops are behind door 1 and door 6.</p>') + "</div>" +
      (S.me.tips.length ? '<h3 class="sd-h3">Secrets you bought</h3><div class="sd-papers">' + S.me.tips.map(function (x) { var tip = x.text.slice(x.text.indexOf(": ") + 2); return '<div class="sd-paper"><b>' + esc(D.KINDS[x.k].name) + "</b><p>" + esc(tip.charAt(0).toUpperCase() + tip.slice(1)) + "</p></div>"; }).join("") + "</div>" : "") + "</div>");
  }

  // ---------- words and choices ----------
  function body(html) { $("sd-body").innerHTML = html; bodyClick = null; S.pad = $("sd-panel").offsetHeight - 30; }
  function say(who, text, hold) {
    return P(function (res) {
      var whoEl = $("sd-who"), el = $("sd-say"), more = $("sd-more"), i = 0;
      whoEl.className = "sd-who" + (who ? " on" : ""); whoEl.innerHTML = who ? who.face + esc(who.name) : "";
      more.className = "sd-more"; clearInterval(typing); el.textContent = ""; tapNext = null;
      var fin = function () {
        clearInterval(typing); typing = 0; el.textContent = text; skip = null;
        if (hold) { more.className = "sd-more on"; tapNext = function () { tapNext = null; more.className = "sd-more"; sound("tick"); res(); }; }
        else setTimeout(res, 420);
      };
      if (!text) return fin();
      skip = fin;
      typing = setInterval(function () { i += 2; el.textContent = text.slice(0, i); if (i >= text.length) fin(); }, 30);
    });
  }
  var HOST = { Croupier: "Dealer", Dealer: "Card Dealer", Broker: "Shopkeeper", Notary: "Clerk" };  // Banker, Butler, Locksmith, Housekeeper keep their names
  function staff(name) { return { name: "The " + (HOST[name] || name), face: AV.draw(A.LOOKS[name], { ring: "#EFE8D6", ringWidth: 3, label: HOST[name] || name }) }; }
  var CARD_ICONS = {
    twice: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/></g></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    coin: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M9.5 9.5h4a1.8 1.8 0 0 1 0 3.6h-3a1.8 1.8 0 0 0 0 3.6h4" stroke-width="1.5"/></g></svg>',
    ace: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5.5" y="3" width="13" height="18" rx="2"/><path d="M9.5 15.5L12 8l2.5 7.5M10.4 13h3.2"/></g></svg>',
    hand: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13l4-3 4 2 4-3 4 3M8 10v6M16 9v6M4 13v4l8 3 8-3v-4"/></g></svg>',
    no: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M6.5 6.5l11 11"/></g></svg>',
  };
  function cardHTML(c) {
    var ic = c.paper ? "" : c.emblem ? A.emblem(c.emblem) : CARD_ICONS[c.icon] || A.icon(c.icon);
    return '<button type="button" class="sd-card' + (c.paper ? " paper" : "") + (c.off ? " off" : "") + '" data-card="' + esc(c.id) + '"' + (c.fam ? ' style="--fam:' + c.fam + '"' : "") + ">" + ic + "<b>" + esc(c.title) + "</b>" +
      (c.paper ? "<small>" + esc(c.sub) + "</small><em>" + (c.cost ? '<img src="' + A.DIR + 'props/coin.webp" alt="">' + c.cost : "Free") + "</em>" : (c.big ? "<em>" + esc(c.big) + "</em>" : "") + (c.sub ? "<small>" + esc(c.sub) + "</small>" : "")) + "</button>";
  }
  // o: { cards, pass, go(card) -> label, hint, top: html shown above the cards }
  function choose(o) {
    return P(function (res) {
      var sel = null;
      body((o.top || "") + '<div class="sd-cards sd-rise' + (o.cards.length === 2 || o.cards.length === 4 ? " two" : "") + '">' + o.cards.map(cardHTML).join("") + '</div><p class="sd-detail" id="sd-detail">' + (o.hint || "") + "</p>" +
        '<button type="button" class="btn" id="sd-go" disabled>Choose one</button>' + (o.pass ? '<button type="button" class="link" id="sd-pass">' + o.pass + "</button>" : ""));
      bodyClick = function (t) {
        var el = t.closest(".sd-card");
        if (el) {
          var c = o.cards.filter(function (x) { return String(x.id) === el.getAttribute("data-card"); })[0];
          Array.prototype.forEach.call(document.querySelectorAll(".sd-card"), function (x) { x.classList.toggle("on", x === el && !c.off); });
          $("sd-detail").innerHTML = c.off ? "<b>" + esc(c.off) + "</b>" : esc(c.detail || "");
          sel = c.off ? null : c; sound("tick");
          $("sd-go").disabled = !sel; $("sd-go").textContent = sel ? o.go(sel) : "Choose one";
        }
        if (t.closest("#sd-go") && sel) { bodyClick = null; res(sel.id); }
        if (t.closest("#sd-pass")) {
          // walking out of a room cannot be taken back: it is asked twice
          var pb = t.closest("#sd-pass");
          if (/^(Leave|Walk|Do not)/.test(o.pass) && !pb.getAttribute("data-sure")) { pb.setAttribute("data-sure", "1"); pb.textContent = "Tap again to leave. You cannot come back to this door."; sound("tick"); return; }
          bodyClick = null; res(null);
        }
      };
    });
  }
  // o: { min, max, value, unit(v), go(v), note, quick: [[label, v]] }
  function stepper(o) {
    return P(function (res) {
      var v = Math.max(o.min, Math.min(o.max, o.value));
      body('<div class="sd-step sd-rise"><button type="button" id="sd-minus" aria-label="Less">−</button><output><span id="sd-v"></span><small id="sd-u"></small></output><button type="button" id="sd-plus" aria-label="More">+</button></div>' +
        (o.quick ? '<div class="sd-row">' + o.quick.map(function (q) { return '<button type="button" class="btn ghost" data-quick="' + q[1] + '">' + q[0] + "</button>"; }).join("") + "</div>" : "") +
        (o.note ? '<p class="sd-detail">' + esc(o.note) + "</p>" : "") + '<button type="button" class="btn" id="sd-go"></button>' + (o.pass ? '<button type="button" class="link" id="sd-pass">' + o.pass + "</button>" : ""));
      var draw = function () { $("sd-v").textContent = v; $("sd-u").textContent = o.unit(v); $("sd-minus").disabled = v <= o.min; $("sd-plus").disabled = v >= o.max; $("sd-go").textContent = o.go(v); };
      draw();
      bodyClick = function (t) {
        if (t.closest("#sd-minus") && v > o.min) { v--; sound("tick"); draw(); }
        if (t.closest("#sd-plus") && v < o.max) { v++; sound("tick"); draw(); }
        var q = t.closest("[data-quick]"); if (q) { v = Math.max(o.min, Math.min(o.max, +q.getAttribute("data-quick"))); sound("tick"); draw(); }
        if (t.closest("#sd-go")) { bodyClick = null; res(v); }
        if (t.closest("#sd-pass")) {
          // walking out of a room cannot be taken back: it is asked twice
          var pb = t.closest("#sd-pass");
          if (/^(Leave|Walk|Do not)/.test(o.pass) && !pb.getAttribute("data-sure")) { pb.setAttribute("data-sure", "1"); pb.textContent = "Tap again to leave. You cannot come back to this door."; sound("tick"); return; }
          bodyClick = null; res(null);
        }
      };
    });
  }
  function button(label, hook) { return P(function (res) { body('<button type="button" class="btn sd-rise" id="sd-one">' + label + "</button>"); if (hook) S[hook] = res; bodyClick = function (t) { if (t.closest("#sd-one")) { bodyClick = null; res(); } }; }); }
  function curtain(kind, f) {
    var K = D.KINDS[kind], fam = D.FAMILIES[K.family], c = $("sd-curtain");
    c.innerHTML = "<i>" + (f >= D.FLOORS ? "The GameMaster is waiting" : "Door " + (f + 1) + " of " + D.FLOORS) + '</i><span class="emb"><i class="rays"></i>' + A.emblem(kind) + "</span><h2>" + esc(K.name) + "</h2>" + (kind === "final" ? "" : '<span class="sd-fam" style="--fam:' + fam.color + '">' + fam.chip.join(" · ") + "</span>") + "<p>" + esc(K.type) + "</p>";
    c.classList.add("on");
    return wait(1500);
  }
  function seal(label) {
    $("sd-mid").innerHTML = '<div class="sd-seal"><span>' + (label || "Choice saved") + "<small>result at the end</small></span></div>";
    sound("stamp");
    return wait(1300).then(function () { $("sd-mid").innerHTML = ""; });
  }

  // ---------- the page ----------
  function lookOf(n) { return n ? (S.cast[n] || AV.PRESETS[(n * 5 + 3) % AV.PRESETS.length]) : A.LOOKS.House; }
  function figOf(n) { return n ? AV.sprite(lookOf(n), n) : AV.sprite(A.LOOKS.House, null); }
  // the figures in the rules film are nobody: they carry no number
  function filmFig(k) { return AV.sprite(AV.PRESETS[(k * 5 + 3) % AV.PRESETS.length], null); }
  function meFig() { return AV.sprite(S.look, ME); }
  function home() { location.href = "/"; }
  function build(v) {
    gen++; clearInterval(typing); clearInterval(poll); skip = tapNext = bodyClick = null;
    ME = v.you;
    S = { map: v.map, n: v.n, cast: v.cast || {}, look: (v.cast && v.cast[v.you]) || AV.PRESETS[3], me: { purse: D.START, papers: [], path: [], tips: [], x2: false, stage: "", floor: -1, at: -1 },
      floor: -1, at: -1, actors: {}, cam: { x: 0, y: 0, z: 1 }, world: null, tick: 0, pad: 0, boost: 1, boostTo: 1, coached: false };
    sync(v);
    S.coached = S.me.path.length > 0;
    box.innerHTML =
      '<div class="sd-stage" id="sd-stage"><div class="sd-world" id="sd-world"></div><div class="sd-vig"></div></div>' +
      '<div class="sd-mid" id="sd-mid"></div>' +
      '<header class="sd-hud" id="sd-hud" hidden><button type="button" class="sd-mini" id="sd-mini" aria-label="Open the map"></button><div class="sd-coach" id="sd-coach" hidden><b>Your map</b>Tap it at any time to see all the paths.</div><div class="sd-where" id="sd-where"></div>' +
      '<div class="sd-side"><div class="sd-top"><button type="button" class="sd-satchel" id="sd-satchel" aria-label="Open your satchel"></button><div class="sd-purse" id="sd-purse"><img src="' + A.DIR + 'props/coin.webp" alt=""><b>10</b></div></div><div class="sd-armed" id="sd-armed"></div><button type="button" class="sd-rulesbtn" id="sd-rules" hidden>? How this room works</button></div></header>' +
      '<section class="sd-panel" id="sd-panel"><div class="sd-talk" id="sd-talk"><span class="sd-who" id="sd-who"></span><p class="sd-say" id="sd-say" aria-live="polite"></p><i class="sd-more" id="sd-more"></i></div><div class="sd-body" id="sd-body"></div></section>' +
      '<div class="sd-curtain" id="sd-curtain"></div><div class="sd-sheet" id="sd-sheet" hidden></div>' +
      '<div class="sd-net" id="sd-net" role="status" hidden>No connection. Trying again…</div><div class="sd-toast" id="sd-toast" role="status" hidden></div>';
    purse(); satchel(); mini(); armed(null); where(Math.max(0, S.floor + 1));
  }
  // a plain card over a dark page: the game has not started, or this visitor has no seat
  function gate(head, text) {
    gen++; clearInterval(typing); clearInterval(poll); skip = tapNext = bodyClick = null; S = null;
    box.innerHTML = '<div class="sd-gate"><div class="sd-title"><i>Dark Post · Game 4</i>' + doorsLogo() + "<h1>" + esc(head) + "</h1><p>" + esc(text) + '</p><a class="btn" href="/">Back to the estate</a></div></div>';
  }
  function boot() {
    api("GET", "/api/doors").then(function (v) {
      if (v.http === 403) return gate("Ten Doors", "Open Dark Post with your own invitation link first. Then come back here.");
      if (v.http !== 200) throw new Error("no answer");
      if (v.status === "none") return gate("Ten Doors", "Game 4 has not started yet. The GameMaster opens it.");
      build(v);
      title();
    }).catch(function () { gate("Ten Doors", "The game could not be reached. Check your connection and open this page again."); });
  }

  // ---------- the title ----------
  function corridorDef(f) {
    var grand = f >= D.FLOORS, reach = grand ? [] : D.reach(S.map, f - 1, S.at);
    var doors = reach.map(function (d, i) { return { d: d, kind: S.map.floors[f][d].kind, bay: reach.length === 3 ? i : i * 2 }; });
    var def = A.corridor(doors, grand ? 3 : Math.min(2, Math.floor(f * 3 / D.FLOORS)), grand);
    def.doors = grand ? [{ d: 0, kind: "final", bay: 1 }] : doors;
    return def;
  }
  function doorsLogo() {
    var cols = [A.ENAMEL.gold, A.ENAMEL.green, A.ENAMEL.blue, A.ENAMEL.red], o = "";
    for (var i = 0; i <= D.FLOORS; i++) {
      var last = i === D.FLOORS, w = last ? 14 : 10, x = 3 + i * 14.4, t = last ? 2 : 9, h = w / 2;
      o += '<path d="M' + x + " 31V" + (t + h) + "Q" + x + " " + t + " " + (x + h) + " " + t + "Q" + (x + w) + " " + t + " " + (x + w) + " " + (t + h) + 'V31Z" fill="' + (last ? "#e0b040" : cols[i % 4]) + '" stroke="#f6e2a4" stroke-width="1.2"/><path d="M' + (x + h) + " " + (t + 1) + 'V31" stroke="#000" stroke-opacity=".4" stroke-width="1"/>';
    }
    return '<svg class="sd-seven" viewBox="0 0 166 34" aria-hidden="true">' + o + '<path d="M2 32.4H164" stroke="#f6e2a4" stroke-opacity=".7" stroke-width="1.2"/></svg>';
  }
  function hereLine() {
    var me = S.me;
    if (me.stage === "last") return "At the Last Door";
    if (me.stage === "done") return "Bid saved";
    if (me.stage === "room") return "Behind door " + (me.floor + 1) + " of " + D.FLOORS;
    return me.floor + 1 >= D.FLOORS ? "Last Door" : "Door " + (me.floor + 2) + " of " + D.FLOORS;
  }
  function title() {
    var def = corridorDef(0), me = S.me, face = AV.draw(S.look, { ring: "#E0B040", ringWidth: 3, label: "Your character" });
    setWorld(def);
    actor("me", meFig(), [260, 392], "me", "You");
    var head = '<div class="sd-title sd-rise"><i>Dark Post · Game 4</i>' + doorsLogo() + "<h1>Ten Doors</h1>", back = '<button type="button" class="link" id="sd-home">Back to the estate</button></div>';
    if (V.status === "done")
      body(head + "<p>The GameMaster has counted the coins.</p>" + '<button type="button" class="btn" id="sd-continue">See the result</button>' + back);
    else if (!V.playing)
      body(head + "<p>" + S.n + " players are climbing the doors. You are not playing this game. You can see the result here when the GameMaster has counted.</p>" + back);
    else if (me.stage === "new")
      body(head + "<p>" + S.n + " players. 10 doors. Then the GameMaster.</p>" +
        '<div class="sd-look"><span>' + face + "Player " + ME + "</span></div>" +
        '<p class="sd-small">You play alone, in your own time. Your game is saved after every move.</p>' +
        '<button type="button" class="btn" id="sd-enter">Start</button>' + back);
    else
      body(head + "<p>Your game is saved.</p>" + '<div class="sd-saved">' + face + "<span><b>" + hereLine() + "</b>" + coins(me.purse) + "</span></div>" +
        '<button type="button" class="btn" id="sd-continue">Continue</button>' + back);
    bodyClick = function (t) {
      if (t.closest("#sd-home")) return home();
      if (t.closest("#sd-enter")) { bodyClick = null; sound("door"); intro(); }
      if (t.closest("#sd-continue")) { bodyClick = null; sound("door"); resume(); }
    };
  }
  // the rules film, then the first row of doors. The player's place in the order (and so their rival) is given by
  // the server at the moment they begin.
  function intro() {
    body(""); say(null, "");
    film(function () {
      act({ a: "begin" }).then(function () { $("sd-hud").hidden = false; S.focus = null; resume(); });
    });
  }
  // go on from wherever the server says this player stands
  function resume() {
    var me = S.me;
    body(""); say(null, "");
    if (V.status === "done") return ending();
    if (!V.playing || me.stage === "new") return title();
    $("sd-hud").hidden = false; purse(); satchel(); mini(); armed(null);
    if (me.stage === "corridor") return corridor(me.floor + 1, true);
    if (me.stage === "room" && V.room && !V.room.done) return room(V.room, true);
    if (me.stage === "last") return lastRoom(true);
    return lastRoom(true, true); // the bid is saved: wait for the count
  }

  // ---------- the rules, as a short film: before the first door, and again from the map ----------
  // Three scenes: the paths and the map, the coins and the door colours, the result. It plays by itself; a tap hurries it.
  var FILM = [
    { scene: "ways", step: 0, text: "10 doors stand between you and the GameMaster." },
    { scene: "ways", step: 1, text: "After each door, you pick the next one. There are many paths." },
    { scene: "ways", step: 2, text: "Your map is at the top left. Tap it any time to plan your path." },
    { scene: "coins", step: 0, text: "You start with 10 coins." },
    { scene: "coins", step: 1, text: "Every door is a game. Win, and you get coins." },
    { scene: "coins", step: 2, text: "Lose, and you lose coins." },
    { scene: "coins", step: 3, text: "Gold and green doors are safe, but pay less. Blue is a gamble. Red is high risk, high pay. Grey is a surprise." },
    { scene: "count", step: 0, text: "At the last door, all coins are counted." },
    { scene: "count", step: 1, text: "The 3 richest players win. 1st keeps +" + D.PRIZES[0] + " coins. 2nd keeps +" + D.PRIZES[1] + ". 3rd keeps +" + D.PRIZES[2] + "." },
    { scene: "count", step: 2, text: "Everyone else must return the coins they won." },
    { scene: "count", step: 3, text: "The 2 poorest players are out." },
  ];
  var SCENES = ["ways", "coins", "count"], CAST = [9, 0, 3, 1, 6, 2, 5, 8, 10, 4], PURSES = [31, 24, 22, 17, 15, 13, 11, 9, 4, 1], SHUFFLED = [6, 2, 9, 0, 4, 7, 1, 8, 3, 5], LIFT = [58, 40, 24];
  function filmScene(name) {
    if (name === "ways") {
      // three ways up: hard left, down the middle, hard right; and the map button, where it sits in the game
      var m = S.map, routes = [0, 1, 2].map(function (start) {
        var r = [start], at = start;
        for (var f = 0; f < D.FLOORS - 1; f++) { var up = D.reach(m, f, at); at = up[start === 0 ? 0 : start === 2 ? up.length - 1 : f % 2]; r.push(at); }
        return r;
      });
      return '<div class="sd-f sd-f-ways">' + A.chart({ map: m, path: [], floor: -1, at: -1, big: true, routes: routes }) +
        '<div class="sd-f-mapbtn"><span class="sd-mini">' + A.chart({ map: m, path: [], floor: -1, at: -1, big: false }) + "<span>Map</span></span><b>Your map is here. Tap it any time.</b></div></div>";
    }
    if (name === "coins") {
      var def = A.corridor([{ d: 0, kind: "boxes", bay: 0 }, { d: 1, kind: "croupier", bay: 1 }, { d: 2, kind: "gallery", bay: 2 }], 0, false);
      return '<div class="sd-f sd-f-coins"><div class="sd-f-crop"><div class="sd-f-set"><img class="sd-plate" alt="" src="' + def.floor.src + '" style="top:' + def.floor.y + "px;width:" + def.floor.w + "px;height:" + def.floor.h + 'px">' + def.svg +
        '<div class="sd-f-me">' + meFig() + '</div><b class="sd-f-pop p1">+5</b><b class="sd-f-pop p2">−7</b>' +
        '<b class="sd-f-tier t0">Safe<small>pays less</small></b><b class="sd-f-tier t1">Gamble<small>feel lucky?</small></b><b class="sd-f-tier t2">High risk<small>high pay</small></b></div></div>' +
        '<div class="sd-f-purse" id="sd-f-purse"><img src="' + A.DIR + 'props/coin.webp" alt=""><b>10</b><small>your coins</small></div></div>';
    }
    // the result: ten players in a row, most coins first; three steps for the winners, with what each one keeps;
    // the coins of everyone else are struck out (they are returned); OUT for the last two
    return '<div class="sd-f sd-f-count"><div class="sd-f-row">' + CAST.map(function (n, rank) {
      return '<div class="sd-f-fig' + (rank < 3 ? " win" : rank > 7 ? " out" : "") + (!n ? " me" : "") + '" style="--slot:' + SHUFFLED[rank] + ";--rank:" + rank + ";--lift:" + (LIFT[rank] || 0) + 'px">' +
        (rank < 3 ? '<em class="keep">+' + D.PRIZES[rank] + "</em>" : "") + "<b>" + PURSES[rank] + '</b><span class="fig">' + (!n ? meFig() : filmFig(n)) + "</span>" + (rank < 3 ? '<i class="step">' + (rank + 1) + "</i>" : "") + (rank > 7 ? '<img class="brand" alt="Out" src="' + A.DIR + 'props/out.webp">' : "") + "</div>";
    }).join("") + '</div><div class="sd-f-groups"><span class="g-win">Winners</span><span class="g-safe">Return coins</span><span class="g-out">Out</span></div></div>';
  }
  function film(done, label) {
    var el = document.createElement("div"), at = -1, timer = 0, typer = 0, alive = true, g = gen, scene = "", full = "", typed = null;
    el.className = "sd-film"; el.id = "sd-film";
    el.innerHTML = '<button type="button" class="link sd-film-skip" data-film-skip="1">Skip</button><div class="sd-film-stage" id="sd-film-stage"></div>' +
      '<div class="sd-film-words"><div class="sd-film-pips"><i></i><i></i><i></i></div><p class="sd-say" id="sd-film-say"></p><i class="sd-more" id="sd-film-more"></i><button type="button" class="btn" id="sd-film-go" hidden>' + (label || "Start the game") + "</button></div>";
    box.appendChild(el);
    var stage = el.querySelector("#sd-film-stage"), sayEl = el.querySelector("#sd-film-say"), more = el.querySelector("#sd-film-more"), goBtn = el.querySelector("#sd-film-go");
    var later = function (ms, fn) { setTimeout(function () { if (alive && g === gen) fn(); }, ms); };
    function end() {
      if (!alive) return;
      alive = false; clearTimeout(timer); clearInterval(typer);
      el.classList.add("out"); setTimeout(function () { el.remove(); }, 400);
      if (g === gen) done();
    }
    function act(b) {
      var root = stage.firstChild, q = function (s) { return root.querySelector(s); };
      if (b.scene === "ways") sound(b.step ? "tick" : "paper");
      if (b.scene === "coins") {
        var purse = q("#sd-f-purse"), set = function (v, cls) { purse.querySelector("b").textContent = v; purse.classList.remove("up", "down"); void purse.offsetWidth; purse.classList.add(cls); };
        if (b.step === 0) sound("coin");
        if (b.step === 1) { q('.sd-door[data-door="0"]').classList.add("open"); sound("door"); later(750, function () { set(15, "up"); sound("win"); }); }
        if (b.step === 2) { q('.sd-door[data-door="1"]').classList.add("open"); sound("door"); later(750, function () { set(8, "down"); sound("loss"); }); }
        if (b.step === 3) { q('.sd-door[data-door="0"]').classList.remove("open"); q('.sd-door[data-door="1"]').classList.remove("open"); sound("tick"); }
      }
      if (b.scene === "count") {
        if (b.step === 0) { sound("drum"); later(900, function () { if (stage.firstChild === root) root.classList.add("sorted"); }); }
        if (b.step === 1) { root.classList.add("sorted"); sound("win"); }
        if (b.step === 2) { root.classList.add("sorted"); sound("paper"); }
        if (b.step === 3) { root.classList.add("sorted"); sound("stamp"); later(380, function () { sound("stamp"); }); }
      }
    }
    function beat(i) {
      if (!alive) return;
      at = i; var b = FILM[i], lastBeat = i === FILM.length - 1, n = 0;
      clearTimeout(timer); clearInterval(typer);
      if (b.scene !== scene) {
        scene = b.scene; stage.innerHTML = filmScene(scene);
        var crop = stage.querySelector(".sd-f-crop"); if (crop) crop.style.setProperty("--k", (crop.clientWidth / 520).toFixed(4));
        Array.prototype.forEach.call(el.querySelectorAll(".sd-film-pips i"), function (p, k) { p.className = k <= SCENES.indexOf(scene) ? "on" : ""; });
      }
      var root = stage.firstChild, cls = "sd-f sd-f-" + scene + (root.classList.contains("sorted") ? " sorted" : "");
      for (var k = 0; k <= b.step; k++) cls += " s" + k;
      root.className = cls;
      act(b);
      full = b.text; sayEl.textContent = ""; more.className = "sd-more";
      typed = function () {
        clearInterval(typer); typer = 0; typed = null; sayEl.textContent = full;
        if (lastBeat) later(1300, function () { goBtn.hidden = false; });
        else { more.className = "sd-more on"; timer = setTimeout(function () { if (alive) beat(at + 1); }, 2600 + full.length * 34); }
      };
      typer = setInterval(function () { n += 2; sayEl.textContent = full.slice(0, n); if (n >= full.length && typed) typed(); }, 28);
    }
    el.onclick = function (ev) {
      ev.stopPropagation(); sound("");
      if (ev.target.closest("[data-film-skip]") || ev.target.closest("#sd-film-go")) return end();
      if (typed) return typed();
      if (at < FILM.length - 1) { sound("tick"); beat(at + 1); }
    };
    beat(0);
  }

  // ---------- the doors: walk to one, read it, open it ----------
  function landingLine(f) { return f >= D.FLOORS ? "This is the last door. Tap it to read about it." : "Door " + (f + 1) + " of " + D.FLOORS + ". Tap a door to read about it."; }
  function notesAt(d) { return (V.corridor && V.corridor.notes && V.corridor.notes[d]) || []; }
  // Nobody's coins are shown on the way: not the rival's, not the most or the fewest. They are a secret until the count.
  // One of the earlier players is still here as the player arrives, and walks through their door (the server says
  // who, and through which door). If the rival took a door in reach, it is the rival.
  function ghost(def) {
    var g = V.corridor && V.corridor.ghost, i = -1;
    if (!g) return;
    def.doors.forEach(function (x, k) { if (x.d === g.d) i = k; });
    if (i < 0) return;
    var x = def.bays[i], a = actor("ghost", figOf(g.n), [x + (x > 260 ? -70 : 70), 476], "ghost" + (g.rival ? " rival" : ""), g.rival ? "Your rival" : "Player " + g.n), el = document.querySelector('.sd-door[data-door="' + i + '"]');
    wait(350).then(function () { if (el) el.classList.add("ajar"); });
    go(a, [[x, 384], [x, 326]]).then(function () { a.el.classList.add("gone"); return wait(450); }).then(function () { if (el) el.classList.remove("ajar"); if (S.actors.ghost === a) delete S.actors.ghost; a.el.remove(); });
  }
  function selectDoor(i) {
    var def = S.world, door = def.doors[i], me = S.actors.me;
    if (S.sel === i) return;
    S.sel = i; sound("tick");
    Array.prototype.forEach.call(document.querySelectorAll(".sd-door"), function (el) { el.classList.toggle("sel", el.getAttribute("data-door") === String(i)); });
    go(me, [[def.bays[i], 378]]);
    var notes = door.kind === "final" ? [] : notesAt(door.d);
    clearInterval(typing); typing = 0; skip = null;
    $("sd-who").className = "sd-who"; $("sd-say").textContent = "";
    body('<div class="sd-rise sd-doorwrap">' + doorInfo(door.kind === "final" ? D.FLOORS : S.floorNext, door.d) +
      (notes.length ? '<ul class="sd-scratch"><li class="h">Messages from other players (they can lie)</li>' + notes.map(function (x) { return "<li>“" + esc(x.text) + "” <i>— " + (x.n === ME ? "you" : "Player " + x.n) + "</i></li>"; }).join("") + "</ul>" : "") +
      '<button type="button" class="btn" id="sd-open">Open this door</button></div>');
    bodyClick = function (t) { if (t.closest("#sd-open") && S.onOpen) { var f = S.onOpen; S.onOpen = null; bodyClick = null; f(i); } };
  }
  // a lock puzzle whose clock ran out while the page was closed: said once, at the doors
  function lateLock(f) {
    var rm = V.room, key = "dp-doors-late-" + ME + "-" + (rm ? rm.f : "");
    if (!rm || !rm.done || rm.kind !== "locksmith" || rm.st.pick !== -1 || rm.f !== f - 1) return "";
    try { if (root.localStorage.getItem(key)) return ""; root.localStorage.setItem(key, "1"); } catch (e) { /* said again next time */ }
    return "The clock of your Lock Puzzle ran out. " + (rm.st.forgiven ? "Your Second Chance item was used, so you lost nothing." : result(rm.st.delta));
  }
  async function corridor(f, back) {
    var def = corridorDef(f), grand = f >= D.FLOORS;
    setWorld(def); where(f); mini(); body(""); $("sd-curtain").classList.remove("on"); rulesBtn(null);
    var me = actor("me", meFig(), def.enter, "me", "You");
    S.floorNext = f; S.idle = null;
    say(null, "");
    if (!grand) ghost(def);
    await go(me, [def.start]);
    var late = back ? lateLock(f) : "";
    if (late) await say(null, late, true);
    if (f === 0) {
      if (!S.me.rival) {
        await say(null, "You are the first to begin. So your rival is the House: a computer that played these doors before you.", true);
        await say(null, "Finish with more coins than the House and you get " + D.RIVAL + " extra coins. Everyone’s coins are a secret until the end.", true);
      } else await say(null, "Your rival is Player " + S.me.rival + ": the player who began just before you. Finish with more coins than them and you get " + D.RIVAL + " extra coins. Everyone’s coins are a secret until the end.", true);
      if (!S.coached) coach(true);
    }
    S.free = true;
    S.idle = function () { body(""); };
    say(null, landingLine(f)); S.idle();
    var i = await P(function (res) { S.onOpen = res; });
    S.free = false; S.idle = null; body(""); say(null, ""); coach(false);
    var door = def.doors[i];
    // the server opens the door: from here the choice cannot be taken back
    await act({ a: "open", d: door.d });
    var through = grand ? S.me.stage === "last" : !!V.room && V.room.f === f;
    if (!through) return resume();
    var el = document.querySelector('.sd-door[data-door="' + i + '"]');
    el.classList.add("open"); sound("door");
    S.focus = [def.bays[i], 250]; S.boostTo = 1.5;
    await wait(520);
    await go(me, [[def.bays[i], 324]]);
    me.el.classList.add("gone");
    await curtain(door.kind, f);
    if (grand) return lastRoom(false);
    room(V.room, false);
  }

  // ---------- a room ----------
  // the set of a room, the staff in it, and the player walking in
  async function enterSet(def) {
    setWorld(def); mini();
    // Trap Tiles: every tile carries the same "?" until it has been stepped on
    if (def.tiles) def.tiles.forEach(function (t, i) {
      var el = document.createElement("b");
      el.className = "sd-pay"; el.id = "sd-pay" + i; el.textContent = "?"; el.style.left = t[0] + "px"; el.style.top = t[1] + "px";
      $("sd-actors").appendChild(el);
    });
    if (def.staff) actor("staff", def.staff.gm ? AV.executor("sprite") : AV.sprite(A.LOOKS[def.staff.name], null), def.staff.at, "npc", def.staff.gm ? "GameMaster" : (HOST[def.staff.name] || def.staff.name));
    if (def.staff && def.staff.mood) S.actors.staff.el.classList.add(def.staff.mood);
    // Five Boxes: every box carries the same "?" until it is opened
    if (def.cases) def.cases.forEach(function (cx, i) {
      var el = document.createElement("b");
      el.className = "sd-pay sd-casetag"; el.id = "sd-case" + i; el.textContent = "?"; el.style.left = cx + "px"; el.style.top = "541px";
      $("sd-actors").appendChild(el);
    });
    var me = actor("me", meFig(), def.enter, "me", "You");
    body(""); say(null, "");
    $("sd-curtain").classList.remove("on");
    await go(me, [def.stand]);
    return me;
  }
  // rm: the room as the server tells it ({ f, d, kind, what, m, st, done }). back: the player has come back to a
  // room they left half played (the page was closed), so it is drawn as it stood.
  async function room(rm, back) {
    var kind = rm.kind, f = rm.f, def = A.room(kind, kind === "sticks" ? rm.st.total : rm.what);
    where(f);
    var me = await enterSet(def), m = rm.m;
    rulesBtn(kind, rm.what);
    // Double and Half Loss were used up as this door was opened (if coins can be won or lost behind it)
    armed(m); satchel(); purse(); S.frame = kind !== "gallery";
    if (m && m.x2) await say(null, "Double is on. Whatever you win or lose in this room is doubled.", !back);
    if (kind === "croupier") await croupier(rm);
    else if (kind === "gallery") await gallery(rm, def);
    else if (kind === "hightable") await hightable(rm);
    else if (kind === "parlour") await parlourRoom(rm);
    else if (kind === "locksmith") await locksmith(rm);
    else if (kind === "broker") await broker(rm);
    else if (kind === "ace") await aceRoom(rm);
    else if (kind === "boxes") await boxesRoom(rm);
    else if (kind === "sticks") await sticksRoom(rm);
    else if (kind === "mystery") await mystery(rm);
    else await people(rm);
    armed(null); mini(); purse(); satchel(); rulesBtn(null);
    // The game is kept on the server after every move. The player goes on, or stops here and comes back later.
    $("sd-world").classList.add("leaving"); S.free = true; S.frame = false; S.focus = null;
    var next = await P(function (res) {
      body('<button type="button" class="btn sd-rise" id="sd-one">' + (f + 1 >= D.FLOORS ? "Go to the Last Door" : "Go to the next door") + '</button><button type="button" class="link sd-rise" id="sd-quit">Stop here for now (your game is saved)</button>');
      S.onExit = function () { res("go"); };
      bodyClick = function (t) { if (t.closest("#sd-one")) res("go"); if (t.closest("#sd-quit")) res("quit"); };
    });
    S.onExit = null; bodyClick = null; S.free = false;
    if (next === "quit") return home();
    body(""); say(null, "");
    var ex = def.exit, far = def.key === "gallery" ? document.querySelector(".sd-door") : null;
    if (far) far.classList.add("open");
    await go(me, far ? [[260, me.y], [260, 376], [260, 324]] : ex.top ? ex.top : [[A.W - 74, ex.y], [A.W - 14, ex.y]]);
    me.el.classList.add("gone"); sound("door");
    await wait(260);
    corridor(f + 1);
  }
  // one of two or three things, as buttons under the words
  function pickOne(html, attr) {
    return P(function (res) {
      body(html);
      bodyClick = function (t) { var b = t.closest("[" + attr + "]"); if (b && !b.disabled) { bodyClick = null; res(b.getAttribute(attr)); } };
    });
  }
  // "You win 4 coins." / "You lose 3 coins." / "You win or lose nothing."
  function result(delta) { return delta > 0 ? "You win " + coins(delta) + "." : delta < 0 ? "You lose " + coins(-delta) + "." : "You win or lose nothing."; }

  // Coin Flip: the only game in its room
  function coinFlip(call, won) {
    var shown = won ? call : call === "heads" ? "tails" : "heads";
    $("sd-mid").innerHTML = '<div class="sd-coinwrap' + (won ? "" : " lost") + '" id="sd-coinwrap"><img class="sd-coin spin" src="' + A.DIR + 'props/coin.webp" alt=""><b>' + shown + "</b></div>";
    sound("flip");
    return wait(1550).then(function () { $("sd-coinwrap").classList.add("done"); sound(won ? "coin" : "loss"); return wait(950); }).then(function () { $("sd-mid").innerHTML = ""; });
  }
  // the coins in play between flips
  function pile(n, stake) {
    var fx = $("sd-fx"), old = $("sd-pile");
    if (old) old.remove();
    if (!n || !fx) return;
    var el = document.createElement("div"), stack = "";
    for (var i = 0; i < Math.min(7, 1 + Math.round(Math.log(n / stake) / Math.LN2) * 2); i++) stack += '<img alt="" src="' + A.DIR + 'props/coin.webp" style="--i:' + i + '">';
    el.className = "sd-pile"; el.id = "sd-pile"; el.style.left = "366px"; el.style.top = "508px";
    el.innerHTML = '<span class="stack">' + stack + "</span><b>" + n + "</b><small>coins in play</small>";
    fx.appendChild(el);
  }
  async function croupier(rm) {
    var who = staff("Croupier"), c = tint("croupier"), m = rm.m, st = rm.st;
    if (st.broke) return say(who, "You have no coins to bet, so you cannot play here.");
    if (st.s === "bet") {
      say(who, "Bet coins and guess heads or tails. Right: your bet doubles. Then stop, or flip again." + (D.has(S.me, "die") ? " Your Lucky Coin wins 6 flips in 10." : "") + (m && m.x2 ? " With Double on, you can bet half your coins at most." : ""));
      var most = st.most, bet = await stepper({ min: 1, max: most, value: Math.min(4, most), unit: function () { return m && m.x2 ? "coins bet · win or lose double" : "coins bet"; }, go: function (v) { return "Bet " + coins(v); }, quick: [["Half", Math.max(1, Math.floor(most / 2))], [m && m.x2 ? "Most" : "All", most]], pass: "Leave without playing" });
      body("");
      rm = (await act(bet == null ? { a: "leave" } : { a: "bet", v: bet })).room; st = rm.st;
    }
    if (st.left) return say(who, "OK. You did not play.");
    while (!rm.done) {
      var stake = st.stake, on = D.croupier.pile(stake, st.wins);
      pile(on, stake);
      if (st.s === "more") {
        await say(who, "Right. Your " + coins(stake) + " became " + on + ".");
        var again = await choose({ go: function (x) { return x.id === "ride" ? "Flip again" : "Stop and take " + on; }, cards: [
          { id: "take", icon: "check", fam: c, title: "Stop", big: "+" + (on - stake), sub: "Keep what you won", detail: "You take the " + on + " coins: your bet of " + stake + ", plus " + (on - stake) + " that you won." },
          { id: "ride", icon: "coin", fam: c, title: "Flip again", big: on + " → " + on * 2, sub: "or lose your bet", detail: "Right: the " + on + " coins become " + on * 2 + ". Wrong: you lose all of it, and your bet of " + stake + " too." },
        ] });
        body("");
        rm = (await act({ a: again === "ride" ? "again" : "stop" })).room; st = rm.st;
        continue;
      }
      say(who, "Flip " + (st.wins + 1) + " of " + D.RIDES + ". Heads or tails?");
      var call = await pickOne('<div class="sd-row sd-rise"><button type="button" class="btn" data-call="heads">Heads</button><button type="button" class="btn" data-call="tails">Tails</button></div>', "data-call");
      body(""); say(null, "");
      var before = st.wins;
      rm = (await act({ a: "flip", call: call })).room; st = rm.st;
      // the coin lands as the server tossed it
      var won = st.last ? st.last.won : st.wins > before;
      await coinFlip(st.last ? st.last.call : call, won);
      if (won) {
        pile(D.croupier.pile(stake, st.wins), stake); emote("hop");
        if (rm.done) await say(who, "Right again. That was the last flip. Your " + coins(stake) + " became " + D.croupier.pile(stake, st.wins) + ".", true);
      }
    }
    pile(0);
    gain(st.delta);
    if (st.lost && S.actors.staff) S.actors.staff.el.classList.add("hop");
    return say(who, (st.lost ? "Wrong guess. " : "You stopped. ") + result(st.delta));
  }

  // Find the Ace: pick a card, see two wrong ones, then keep or switch
  function aceTable(st) {
    var html = "";
    st.seen = st.seen || {};
    for (var i = 0; i < D.ACE.cards; i++) {
      var out = !!st.out[i], up = st.ace >= 0, isAce = st.ace === i, still = st.seen[i] && (out || !up);
      if (out || up) st.seen[i] = true;
      html += '<button type="button" data-ace="' + i + '" class="' + (i === st.mine ? "mine " : "") + (out || up ? "up " : "") + (still ? "still " : "") + (isAce ? "ace " : "") + (out ? "outc" : "") + '"' + (out || up || !st.pick ? " disabled" : "") + ' aria-label="Card ' + (i + 1) + '">' +
        (up ? (isAce ? "A" : "·") : out ? "✕" : "") + (i === st.mine ? "<i>Yours</i>" : "") + "</button>";
    }
    $("sd-mid").innerHTML = '<div class="sd-five" id="sd-five">' + html + "</div>";
    $("sd-five").onclick = function (ev) { var b = ev.target.closest("[data-ace]"); if (b && !b.disabled && S.onAce) S.onAce(+b.getAttribute("data-ace")); };
  }
  async function aceRoom(rm) {
    var who = staff("Dealer"), C = D.ACE, m = rm.m, st = rm.st, t = { mine: -1, out: {}, ace: -1, pick: true };
    if (st.off) return say(who, "You need " + coins(D.need(C.cost, m)) + " to play here" + (m && m.x2 ? " with Double on." : "."));
    if (st.s === "pick") {
      await say(who, C.cards + " cards. 1 is the ace. Find it: you win " + coins(C.win) + ". Miss: you lose " + C.cost + ".", true);
      aceTable(t); say(who, "Tap a card to pick it.");
      var mine = await P(function (res) {
        S.onAce = res;
        body('<button type="button" class="link sd-rise" id="sd-pass">Leave without playing</button>');
        bodyClick = function (el) { if (el.closest("#sd-pass")) res(-1); };
      });
      S.onAce = null; bodyClick = null; body("");
      rm = (await act(mine < 0 ? { a: "leave" } : { a: "pick", i: mine })).room; st = rm.st;
      if (st.s === "final") { t.mine = st.mine; t.pick = false; aceTable(t); sound("tick"); await wait(600); }
    }
    if (st.left) { $("sd-mid").innerHTML = ""; return say(who, "OK. You did not play."); }
    if (st.s === "final") {
      // the dealer turns over two cards that are not the ace
      t.mine = st.mine; t.pick = false; st.out.forEach(function (i) { t.out[i] = true; });
      aceTable(t); sound("paper");
      await say(who, "These " + C.shown + " cards are not the ace. Keep your card, or switch?");
      t.pick = true; aceTable(t);
      var keep = st.mine, pick = await P(function (res) {
        S.onAce = res;
        body('<button type="button" class="btn sd-rise" id="sd-keep">Keep my card</button><p class="sd-detail">Or tap another card to switch to it.</p>');
        bodyClick = function (el) { if (el.closest("#sd-keep")) res(keep); };
      });
      S.onAce = null; bodyClick = null; body(""); say(null, "");
      rm = (await act({ a: "final", i: pick })).room; st = rm.st;
    }
    t.mine = st.pick; t.pick = false; st.out.forEach(function (i) { t.out[i] = true; });
    aceTable(t); sound("tick");
    await wait(700);
    t.ace = st.ace; aceTable(t); sound(st.found ? "win" : "stamp");
    await wait(1400);
    $("sd-mid").innerHTML = "";
    gain(st.delta);
    if (!st.found && S.actors.staff) S.actors.staff.el.classList.add("hop");
    return say(who, (st.found ? "You found the ace. " : "That was not the ace. ") + result(st.delta));
  }

  // Five Boxes: the Banker says what is in the player's box, and pays that for it. He may lie (the player is not
  // told which way). Believe him and take what he said, or call him a liar and open the box: all of it if he lied,
  // nothing if he told the truth. What the boxes hold is on the server: the page learns a box only when it is opened.
  function caseMark(i, cls, text) {
    var g = document.querySelector('.sd-case[data-case="' + i + '"]'), tag = $("sd-case" + i);
    if (g) g.classList.add(cls);
    if (tag) { tag.classList.add(cls); if (text != null) tag.textContent = text; }
  }
  // the five amounts, lowest first; the ones already seen are crossed out. Under them: what the Banker says is in the player's box
  function boxStrip(st) {
    var gone = {}; Object.keys(st.open).forEach(function (i) { gone[st.open[i]] = true; });
    return '<div class="sd-boxstrip"><span>Not seen yet</span>' + D.BOXES.values.map(function (v) { return '<i class="' + (gone[v] ? "gone" : "") + '">' + v + "</i>"; }).join("") + "</div>" +
      '<p class="sd-claim">He says your box holds <b>' + coins(st.said) + "</b>. He may be lying.</p>";
  }
  async function boxesRoom(rm) {
    var who = staff("Banker"), B = D.BOXES, c = tint("boxes"), m = rm.m, st = rm.st;
    var tag = function (text, cls) { var el = $("sd-case" + st.mine); if (el) { el.setAttribute("data-said", text); if (cls) el.classList.add(cls); } };
    S.focus = [260, 640];
    if (st.s === "pick") {
      await say(who, B.values.length + " boxes. They hold " + B.values.slice(0, -1).join(", ") + " and " + B.values[B.values.length - 1] + " coins. Pick one.", true);
      say(who, "Tap a box to pick it."); $("sd-world").classList.add("picking");
      var mine = await P(function (res) { S.onCase = res; });
      S.onCase = null; $("sd-world").classList.remove("picking");
      caseMark(mine, "mine"); sound("tick");
      body(""); say(who, "Let me look inside.");
      var asked = act({ a: "pick", i: mine });
      await wait(1300);
      rm = (await asked).room; st = rm.st;
      if (st.mine !== mine) caseMark(st.mine, "mine");
      tag("Banker: " + st.said); sound("paper");
      await say(who, "Your box holds " + coins(st.said) + ". I will pay you " + coins(st.said) + " for it. But I may be lying.", true);
      say(who, "Here are " + st.shown.length + " of the other boxes.");
      for (var k = 0; k < st.shown.length; k++) { await wait(700); caseMark(st.shown[k], "open", String(st.open[st.shown[k]])); sound("tick"); }
      await wait(600);
    } else if (st.s === "decide") {
      // back in a room left half played: the box is picked, he has spoken, two boxes are open
      caseMark(st.mine, "mine"); tag("Banker: " + st.said);
      st.shown.forEach(function (i) { caseMark(i, "open", String(st.open[i])); });
    }
    if (st.s === "decide") {
      say(who, "Believe me, or call me a liar.");
      var said = st.said, id = await choose({ top: '<div class="sd-rise">' + boxStrip(st) + "</div>", go: function (x) { return x.id === "sell" ? "Take " + coins(said) : "Call him a liar"; }, cards: [
        { id: "sell", icon: "check", fam: c, title: "Believe him", big: "+" + said, sub: "For sure", detail: "You get " + coins(said) + ". He keeps the box." },
        { id: "call", icon: "no", fam: c, title: "Call him a liar", big: "All or 0", sub: "The box is opened", detail: "He lied: you get all the coins in the box. He told the truth: you get nothing." },
      ] });
      body(""); say(null, "");
      rm = (await act({ a: "decide", call: id === "call" })).room; st = rm.st;
      await wait(400);
    }
    caseMark(st.mine, "open", String(st.all)); sound("paper");
    tag(st.lied ? "Banker lied" : "Told the truth", st.lied ? "caught" : "true");
    await wait(800);
    var d = st.delta;
    gain(d);
    // the Banker is pleased when the player chose wrong
    if (S.actors.staff && st.call !== st.lied) S.actors.staff.el.classList.add("hop");
    return say(who, (st.call
      ? "Your box holds " + coins(st.all) + ". " + (st.lied ? "I lied. It is all yours." : "I told you the truth. You get nothing.")
      : "You took my " + coins(st.said) + ". Your box held " + coins(st.all) + ". " + (st.lied ? "I lied, and I keep the rest." : "I told you the truth.")) +
      (m && m.x2 && d ? " Double: you get " + coins(d) + "." : ""));
  }
  // Last Stick: take 1, 2 or 3 in turn with the Butler; whoever takes the last stick loses. The Butler's moves are
  // the server's: the page is told what he took.
  async function sticksRoom(rm) {
    var who = staff("Butler"), st = rm.st, total = st.total, shown = 0, drawn = 0;
    var mark = function (k, cls) {
      for (var i = 0; i < k; i++) { var el = document.querySelector('.sd-stick[data-stick="' + (shown + i) + '"]'); if (el) el.classList.add("gone", cls); }
      shown += k; sound("tick");
    };
    S.focus = [260, 420];
    if (!st.moves.length) await say(who, total + " sticks. We take turns. Take 1, 2 or 3. Whoever takes the last stick loses.", true);
    // back in a game left half played: the sticks already taken are gone
    while (drawn < st.moves.length) { var old = st.moves[drawn++]; mark(old[1], old[0] === "me" ? "mine" : "his"); }
    while (!rm.done) {
      var n = st.n, first = !st.moves.length;
      say(who, n === 1 ? "1 stick left. You must take it." : n + " sticks left. Your turn.");
      var k = +(await pickOne('<div class="sd-row sd-rise">' + [1, 2, 3].map(function (v) { return '<button type="button" class="btn" data-take="' + v + '"' + (v > n ? " disabled" : "") + ">Take " + v + "</button>"; }).join("") + "</div>" +
        (first ? '<button type="button" class="link sd-rise" data-take="0">Leave without playing</button>' : ""), "data-take"));
      body("");
      rm = (await act(k ? { a: "take", k: k } : { a: "leave" })).room; st = rm.st;
      if (!k || drawn >= st.moves.length) continue;
      var mine = st.moves[drawn++]; mark(mine[1], "mine");
      if (total - shown === 0) break;
      say(who, "You took " + mine[1] + ". " + (total - shown === 1 ? "1 stick is left." : (total - shown) + " sticks are left."));
      await wait(1100);
      if (drawn < st.moves.length) {
        var his = st.moves[drawn++]; mark(his[1], "his");
        if (total - shown === 0) break;
        await say(who, "I take " + his[1] + ".");
        await wait(500);
      }
    }
    body("");
    if (st.left) return say(who, "OK. You did not play.");
    await wait(500);
    gain(st.delta);
    if (!st.won && S.actors.staff) S.actors.staff.el.classList.add("hop");
    return say(who, (st.won ? "I had to take the last stick. " : "You took the last stick. ") + result(st.delta));
  }
  // High or Low
  function highBoard(cards, turned, wins) {
    // the five cards (the page knows only the ones turned so far); what each right guess wins; and the thirteen
    // cards of the suit, with the ones already used crossed out
    var H = D.HIGH, seen = cards.slice(0, turned), cur = cards[turned - 1];
    for (var row = "", i = 0; i < H.cards; i++) row += i < turned ? '<span class="sd-pc' + (i === turned - 1 ? " now" : "") + '"><b>' + H.names[cards[i] - 1] + "</b><i>♠</i></span>" : '<span class="sd-pc back"></span>';
    var suit = H.names.map(function (nm, i) { var v = i + 1; return '<i class="' + (v === cur ? "cur" : seen.indexOf(v) >= 0 ? "gone" : "") + '">' + nm + "</i>"; }).join("");
    var ladder = H.ladder.map(function (x, i) { return '<i class="' + (i < wins ? "won" : i === wins ? "next" : "") + '">+' + x + "</i>"; }).join("");
    return '<div class="sd-high"><div class="sd-ladder"><span>Right guesses win</span>' + ladder + '</div><div class="sd-pcs">' + row + '</div><div class="sd-suit">' + suit + '</div><p class="sd-cap">Low ← 2 to Ace → high. Gold: the card now. Crossed out: used.</p></div>';
  }
  async function hightable(rm) {
    var who = staff("Dealer"), H = D.HIGH, c = tint("hightable"), top = H.ladder[H.ladder.length - 1], m = rm.m, st = rm.st;
    if (st.s === "sit") {
      await say(who, "I deal 5 cards and turn the first one over. They are all different. 2 is the lowest. Ace is the highest.", true);
      await say(who, "You see the first card when you tap Play. Then you guess: is the next card higher or lower? Right guesses win " + H.ladder.map(function (x) { return "+" + x; }).join(", ") + ". Stop any time. One wrong guess: you lose " + coins(H.buy) + ".");
      var id = await choose({ pass: "Leave without playing", go: function () { return "Play: show me the first card"; }, cards: [
        { id: "sit", icon: "ace", fam: c, title: "Play", big: "up to +" + top, sub: "Wrong guess: −" + H.buy, detail: "The first card is turned over. You guess if the next one is higher or lower. 4 right guesses in a row win " + top + " coins. Used cards are crossed out, so you can work out your chances.", off: st.off ? "You need " + coins(D.need(H.buy, m)) + " to play" + (m && m.x2 ? " with Double on." : ".") : "" },
      ] });
      body("");
      rm = (await act({ a: id === "sit" ? "sit" : "leave" })).room; st = rm.st;
    }
    if (st.left) return say(who, "OK. You did not play.");
    while (!rm.done) {
      var wins = st.wins;
      say(who, wins === 0 ? "Is the next card higher or lower than this one?" : "Right. You can stop and take +" + H.ladder[wins - 1] + ", or guess again to reach +" + H.ladder[wins] + ".");
      var call = await pickOne('<div class="sd-rise">' + highBoard(st.cards, st.cards.length, wins) + "</div>" +
        '<div class="sd-row sd-rise"><button type="button" class="btn" data-high="lo">▼ Lower</button><button type="button" class="btn" data-high="hi">▲ Higher</button></div>' +
        (wins ? '<button type="button" class="btn ghost sd-rise" data-high="take">Stop and take +' + H.ladder[wins - 1] + "</button>" : ""), "data-high");
      if (call === "take") { body(""); rm = (await act({ a: "take" })).room; st = rm.st; continue; }
      say(null, "");
      var had = st.cards.length;
      rm = (await act({ a: "guess", call: call })).room; st = rm.st;
      if (st.cards.length === had) continue;
      // the next card is turned as the server dealt it
      body(highBoard(st.cards, st.cards.length, wins)); sound("paper");
      await wait(1000);
      if (st.lost) break;
      sound("coin"); emote("hop");
      body(highBoard(st.cards, st.cards.length, st.wins));
      await wait(500);
    }
    body("");
    gain(st.delta);
    if (st.lost && S.actors.staff) S.actors.staff.el.classList.add("hop");
    return say(who, (st.lost ? "Wrong guess. " : st.wins >= H.ladder.length ? "All 4 guesses were right. " : "You stopped. ") + result(st.delta));
  }

  // Safe Room: nothing to lose. 2 coins, or a Double for the next door.
  async function parlourRoom(rm) {
    var who = staff("Housekeeper"), c = tint("parlour"), R = D.REST, f = rm.f, st = rm.st;
    var next = f < D.FLOORS - 1 ? D.reach(S.map, f, rm.d).map(function (u) { return D.KINDS[S.map.floors[f + 1][u].kind].name; }).join(" or ") : "";
    if (st.s === "rest") {
      await say(who, "You are safe here. Take " + coins(R.coins) + ". Or take a Double: at your next door, what you win or lose is doubled.");
      var id = await choose({ hint: next ? "Your next door: " + next + "." : "", go: function (x) { return x.id === "coins" ? "Take " + coins(R.coins) : "Take the Double"; }, cards: [
        { id: "coins", icon: "coin", fam: c, title: "Coins", big: "+" + R.coins, sub: "Yours now", detail: "You get " + coins(R.coins) + " now. No risk." },
        { id: "double", icon: "twice", fam: c, title: "Double", big: "×2", sub: "At your next door", detail: "At your next door, anything you win is doubled. Anything you lose is doubled too." + (next ? " Your next door: " + next + "." : ""), off: S.me.x2 ? "You already have a Double waiting for your next door." : "" },
      ] });
      body("");
      rm = (await act({ a: "rest", what: id })).room; st = rm.st;
    }
    var dbl = st.took === "double";
    if (dbl) { sound("paper"); armed(null); } else gain(st.delta);
    return say(who, dbl ? "Done. At your next door, what you win or lose is doubled." : "You got " + coins(R.coins) + ".");
  }
  // Trap Tiles: six tiles that all look the same; the player steps on whichever they like. Where the trap is, only
  // the server knows: the page is told when the player stands on it, or when they stop.
  function tile(i, cls, text) {
    var el = document.querySelector('.sd-brassplate[data-plate="' + i + '"]'), tag = $("sd-pay" + i);
    if (el) el.classList.add(cls);
    if (tag) { tag.classList.add(cls); if (text != null) tag.textContent = text; }
  }
  async function gallery(rm, def) {
    var who = staff("Butler"), a = S.actors.me, H = D.HALL, st = rm.st;
    // back in a room left half played: the tiles already stepped on are lit
    st.used.forEach(function (i, k) { tile(i, "lit", "+" + H.pays[k]); });
    if (!st.used.length) {
      await say(who, "6 tiles. 1 of them is a trap. Nobody knows which one.", true);
      await say(who, "Safe tiles pay " + H.pays.join(", ") + " coins. Stop any time. Hit the trap: you win nothing and lose " + coins(H.toll) + ".", true);
    }
    S.focus = [260, 648]; $("sd-world").classList.add("picking");
    while (!rm.done) {
      var k = st.k, got = D.hall.sum(k), used = st.used;
      say(who, k ? "Safe. Tap another tile, or stop." : "Tap a tile to step on it.");
      body('<div class="sd-hallbar sd-rise"><span><b>' + got + "</b>won so far</span><span><b>+" + H.pays[k] + "</b>next safe tile</span><span><b>1 in " + (H.plates - k) + "</b>trap chance</span></div>" +
        '<button type="button" class="btn ' + (k ? "" : "ghost ") + 'sd-rise" data-hall="back">' + (k ? "Stop · keep " + coins(got) : "Leave without playing") + "</button>");
      var i = await P(function (res) {
        S.onPlate = function (n) { if (used.indexOf(n) < 0) res(n); };
        bodyClick = function (el) { if (el.closest("[data-hall]")) res(-1); };
      });
      S.onPlate = null; bodyClick = null;
      body(""); say(null, "");
      if (i < 0) { rm = (await act({ a: "stop" })).room; st = rm.st; continue; }
      // the step is asked of the server as the figure walks: the tile answers when they stand on it
      var asked = act({ a: "step", i: i }), at = def.tiles[i];
      await go(a, [[260, a.y], [260, at[1] + 10], [at[0], at[1] + 10]]);
      sound("low"); await wait(700);
      rm = (await asked).room; st = rm.st;
      if (st.fell) break;
      if (st.k > k) { tile(i, "lit", "+" + H.pays[k]); sound("coin"); pop(H.pays[k]); emote("hop"); await wait(450); }
    }
    $("sd-world").classList.remove("picking"); body("");
    if (st.left) return say(who, "OK. You did not play.");
    if (st.fell) {
      tile(st.trap, "hollow", "Trap"); a.el.classList.add("fall"); hurt(); sound("loss");
      await wait(950);
      // back on their feet, in the aisle beside the trap
      a.x = 260; a.y = def.tiles[st.trap][1] + 10; place(a); a.el.classList.remove("fall");
      gain(st.delta);
      return say(who, "That tile was the trap. " + result(st.delta));
    }
    tile(st.trap, "hollow", "Trap");
    gain(st.delta);
    return say(who, (st.k === H.pays.length ? "5 safe tiles. The last one was the trap. " : "You stopped. ") + result(st.delta));
  }
  // Lock Puzzle: the bet first, then the puzzle. The puzzle, its answer and its clock are the server's: the page is
  // sent the three signs only after the bet, is told how long is left, and learns the answer when the room is over.
  async function locksmith(rm) {
    var who = staff("Locksmith"), c = tint("locksmith"), m = rm.m, st = rm.st;
    if (st.s === "bet") {
      await say(who, "Choose your bet first. Then you see the puzzle. Solve it: you win your bet. Fail: you lose it.");
      var w = await choose({ pass: "Leave without playing", go: function (x) { return "Bet " + coins(+x.id); }, cards: D.WAGERS.map(function (v) {
        return { id: String(v), icon: "locksmith", fam: c, title: "Bet " + v, big: "±" + v, sub: "Right +" + v + " · Wrong −" + v, detail: "Solve the puzzle: you win " + coins(v) + ". Wrong answer or out of time: you lose " + coins(v) + ".", off: S.me.purse < D.need(v, m) ? "You need " + coins(D.need(v, m)) + (m && m.x2 ? " with Double on." : ".") : "" };
      }) });
      body("");
      rm = (await act(w ? { a: "bet", w: +w } : { a: "leave" })).room; st = rm.st;
    }
    if (st.left) return say(who, "OK. You did not play.");
    if (st.s === "solve") {
      var ms = Math.max(0, rm.left || 0), secs = Math.ceil(ms / 1000), frac = Math.max(0, Math.min(1, ms / (st.secs * 1000)));
      say(who, "Find the vault with the gold. You have " + secs + " seconds and 1 try.");
      body('<p class="sd-rule sd-rise">' + esc(st.rule) + '</p><ul class="sd-lines sd-rise">' + st.lines.map(function (line, i) { return "<li><b>" + NUM[i] + "</b>" + esc(line) + "</li>"; }).join("") + '</ul><div class="sd-row sd-rise">' + NUM.map(function (nm, i) { return '<button type="button" class="btn ghost" data-v="' + i + '">Open ' + nm + "</button>"; }).join("") + "</div>" +
        '<div class="sd-timer" id="sd-timer"><i style="transform:scaleX(' + frac.toFixed(4) + ");transition:transform " + (ms / 1000).toFixed(2) + 's linear"></i></div>');
      $("sd-world").classList.add("picking"); S.focus = [260, 560];
      var pick = await P(function (res) {
        var t0 = Date.now();
        requestAnimationFrame(function () { requestAnimationFrame(function () { var bar = document.querySelector("#sd-timer i"); if (bar) bar.style.transform = "scaleX(0)"; }); });
        S.timer = setInterval(function () {
          if ((ms - (Date.now() - t0)) / 1000 <= 10) { var tm = $("sd-timer"); if (tm) tm.classList.add("low"); sound("low"); }
        }, 1000);
        // out of time: the page says so itself (the server's clock would say it anyway)
        S.timeUp = setTimeout(function () { res(-1); }, ms);
        S.onVault = res;
        bodyClick = function (el) { var b = el.closest("button[data-v]"); if (b) return res(+b.getAttribute("data-v")); };
      });
      clearInterval(S.timer); clearTimeout(S.timeUp); S.onVault = null; bodyClick = null;
      $("sd-world").classList.remove("picking");
      body("");
      rm = (await act({ a: "answer", pick: pick })).room; st = rm.st;
    }
    var right = st.right, shut = function (i, gold) {
      var g = document.querySelector('.sd-vault[data-vault="' + i + '"]'); if (!g) return;
      g.querySelector("image").setAttribute("href", A.DIR + "props/" + (gold ? "vault-gold" : "vault-empty") + ".webp");
      if (!gold) g.classList.add("wrong");
    };
    if (st.pick >= 0) shut(st.pick, right);
    if (!right) shut(st.answer, true);
    sound(right ? "win" : "stamp");
    body("");
    var was = "The gold was in vault " + NUM[st.answer] + ".", how = st.pick === -1 ? "Time is up. " : "Wrong. ";
    await wait(700); S.focus = null;
    if (st.forgiven) { satchel(); return say(who, how + was + " Your Second Chance item was used, so you lose nothing."); }
    gain(st.delta);
    return say(who, right ? "Correct. " + result(st.delta) : how + was + " " + result(st.delta));
  }

  // Shop: there are two, in the first row and the sixth. A player carries three items at most.
  async function broker(rm) {
    var who = staff("Broker"), f = rm.f, st = rm.st;
    var more = S.map.floors.map(function (doors, i) { return i > f && doors.some(function (x) { return x.kind === "broker"; }) ? i : -1; }).filter(function (i) { return i >= 0; })[0];
    say(who, (more != null ? "There is one more shop, behind door " + (more + 1) + ". " : "This is the last shop. ") + "You can carry " + D.SLOTS + " items. They help you later.");
    while (!rm.done) {
      var had = st.bought.length, before = S.me.purse;
      var id = await choose({ pass: had ? "Done" : "Buy nothing", go: function (x) { return x.cost ? "Buy for " + coins(x.cost) : "Take it (free)"; }, cards: st.shelf.map(function (pid) {
        var p = D.PAPERS[pid]; return { id: pid, paper: true, title: p.name, sub: SHORT[pid], cost: p.cost, detail: p.text, off: D.canBuy(S.me, pid) };
      }) });
      body("");
      rm = (await act(id ? { a: "buy", id: id } : { a: "leave" })).room; st = rm.st;
      if (st.bought.length > had) {
        sound("paper"); satchel(); mini();
        if (S.me.purse !== before) gain(S.me.purse - before);
        if (!rm.done) say(who, "You bought " + D.PAPERS[st.bought[st.bought.length - 1]].name + ". Anything else?");
      }
    }
    var n = st.bought.length;
    return say(who, n ? "You have " + (n === 1 ? "1 new item" : n + " new items") + ". Tap your items at the top to read them again." : "OK. You bought nothing.");
  }
  // Crowd Guess: the one door that depends on other players. The guess is saved; the result comes at the end.
  async function people(rm) {
    var who = staff("Notary"), st = rm.st;
    if (st.s === "guess") {
      await say(who, S.n + " players are in this game. How many will pick this door? Count yourself.");
      var guess = await stepper({ min: 1, max: S.n, value: Math.min(3, S.n), unit: function (v) { return v === 1 ? "only you" : "players"; }, go: function () { return "Save my guess"; }, note: "Exactly right: +8. One away: +3. Anything else: −1." });
      body(""); say(null, "");
      rm = (await act({ a: "guess", v: guess })).room; st = rm.st;
      await seal();
    }
    if (st.s === "note") {
      // a message for the players who come later: true, or not
      say(who, "Leave a message for the next players? It does not have to be true.");
      var note = +(await pickOne('<div class="sd-notes sd-rise">' + D.NOTES.count.map(function (x, k) { return '<button type="button" class="sd-note" data-note="' + k + '">“' + esc(x.text) + "”</button>"; }).join("") + '</div><button type="button" class="link" id="sd-pass" data-note="-1">Leave no message</button>', "data-note"));
      body("");
      rm = (await act({ a: "note", i: note })).room; st = rm.st;
      if (st.note) sound("paper");
    }
    return say(who, "Your guess is saved. You will see the result at the end.");
  }

  // Mystery: one of four surprises. The same one is behind the same grey door for every player. Which one it is,
  // the page learns when the server opens the door.
  async function mystery(rm) {
    var what = rm.what, m = rm.m, st = rm.st, c = tint("mystery"), id, asked;
    if (what === "guard") {
      // a guard asleep by a pile of coins: the more is taken, the likelier he wakes
      var G = D.GUARD, guard = S.actors.staff, hoard = document.querySelector(".sd-hoard");
      S.focus = [300, 680];
      if (st.s === "choose") {
        await say(null, "A guard is asleep beside a pile of coins.", true);
        say(null, "Take as many as you dare. The more you take, the more likely he wakes. If he wakes, you drop them all.");
        var take = await stepper({ min: 1, max: G.most, value: 4, unit: function (v) { return (v === 1 ? "coin" : "coins") + " · he wakes " + Math.round(100 * D.mystery.wakes(v)) + " times in 100"; }, go: function (v) { return "Take " + coins(v); }, pass: "Leave him asleep" });
        body("");
        if (take == null) rm = (await act({ a: "leave" })).room;
        else { say(null, "You reach for the coins…"); asked = act({ a: "take", v: take }); await wait(1200); rm = (await asked).room; }
        st = rm.st;
      }
      if (st.left) return say(null, "You tiptoe past. He sleeps on.");
      if (st.woke) {
        if (guard) { guard.el.classList.remove("asleep"); guard.el.classList.add("hop"); }
        sound("loss"); emote("flinch");
        return say(null, "He wakes! You drop the coins and run. You get nothing.");
      }
      if (hoard) hoard.classList.add("less");
      gain(st.delta);
      return say(null, "He sleeps on. You creep away with " + coins(st.delta) + ".");
    }
    if (what === "scale") {
      // a scale that weighs the player against the House at this point of its own game (the server does the weighing)
      var SC = D.SCALE;
      S.focus = [270, 650];
      if (st.s === "choose") {
        await say(null, "An old scale. On one side sits the House: the computer that played these doors before all of you.", true);
        await say(null, "It weighs your coins against the coins the House had at this door. Lighter than the House: you get " + coins(SC.light) + ". Heavier, or the same: you lose " + SC.heavy + ".");
        id = await choose({ go: function (x) { return x.id === "step" ? "Step on the scale" : "Walk past"; }, cards: [
          { id: "step", icon: "check", fam: c, title: "Step on", big: "+" + SC.light + " or −" + SC.heavy, sub: "Lighter wins", detail: "You have " + coins(S.me.purse) + ". If the House had more than that at this door, you get " + coins(SC.light) + ". If not, you lose " + SC.heavy + "." },
          { id: "no", icon: "no", fam: c, title: "Walk past", big: "0", sub: "No risk", detail: "You win or lose nothing." },
        ] });
        body(""); say(null, "");
        rm = (await act({ a: id === "step" ? "step" : "leave" })).room; st = rm.st;
      }
      if (st.left) return say(null, "You walk past the scale.");
      var beam = document.querySelector(".sd-scale");
      if (beam) beam.classList.add(st.light ? "light" : "heavy");
      sound("tick"); await wait(1300);
      gain(st.delta);
      return say(null, (st.light ? "Your side goes up. You are lighter than the House. " : "Your side goes down. You are not lighter than the House. ") + result(st.delta));
    }
    if (what === "whisper") {
      // secrets for sale: one true thing about a kind of door that is still ahead. The secret is sent only when paid for.
      var W = D.WHISPER, who = staff("Whisperer");
      S.focus = [330, 650];
      if (st.s === "choose") {
        await say(who, "Psst. I know how the games in this house are won. One secret costs " + coins(W.cost) + ".", true);
        say(who, "Which game do you want to know about?");
        var known = S.me.tips.map(function (x) { return x.k; });
        id = await choose({ pass: "Walk away", go: function () { return "Pay " + coins(W.cost) + " for this secret"; }, cards: st.topics.map(function (k) {
          return { id: k, emblem: k, fam: tint(k), title: D.KINDS[k].name, big: "−" + W.cost, sub: "1 secret", detail: "One true thing about " + D.KINDS[k].name + ". It can help you win there.",
            off: known.indexOf(k) >= 0 ? "You know this secret." : S.me.purse < W.cost ? "You need " + coins(W.cost) + "." : "" };
        }) });
        body("");
        rm = (await act(id ? { a: "buy", k: id } : { a: "leave" })).room; st = rm.st;
      }
      if (st.left || !st.tip) return say(who, "As you wish.");
      gain(st.delta);
      await say(who, st.tip, true);
      return say(who, "Remember it. You can read it again in your items, at the top.");
    }
    // a lost satchel: two items and a few coins, and only one thing may be taken
    var T = D.SATCHEL, items = st.items, lure = document.querySelector(".sd-lure");
    S.focus = [260, 690];
    if (st.s === "choose") {
      await say(null, "Someone has lost a satchel. Inside: " + items.map(function (x) { return D.PAPERS[x].name; }).join(", ") + " and " + coins(T.coins) + ".", true);
      say(null, "A note on it says: take one thing. Only one.");
      id = await choose({ pass: "Take nothing", go: function (x) { return x.id === "coins" ? "Take " + coins(T.coins) : "Take " + D.PAPERS[x.id].name; }, cards: items.map(function (x) {
        var p = D.PAPERS[x]; return { id: x, paper: true, title: p.name, sub: SHORT[x], cost: 0, detail: p.text, off: D.mystery.canTake(S.me, x) };
      }).concat([{ id: "coins", icon: "coin", fam: c, title: "Coins", big: "+" + T.coins, sub: "Yours now", detail: "You take the " + coins(T.coins) + "." }]) });
      body("");
      rm = (await act(id ? { a: "take", id: id } : { a: "leave" })).room; st = rm.st;
    }
    if (st.left || !st.took) return say(null, "You leave the satchel where it is.");
    if (lure) lure.classList.add("gone");
    if (st.took === "coins") gain(st.delta); else { sound("paper"); satchel(); }
    return say(null, st.took === "coins" ? "You take the " + coins(T.coins) + "." : "You take the " + D.PAPERS[st.took].name + ". It is in your items, at the top.");
  }
  // ---------- the Last Door: the GameMaster is waiting ----------
  // saved: the bid is already in (the page was opened again), so the player only waits here for the count
  async function lastRoom(back, saved) {
    var def = A.room("final", "");
    where(D.FLOORS);
    await enterSet(def);
    armed(null); satchel(); purse(); S.frame = true;
    rulesBtn(saved ? null : "final");
    if (!saved) await lastDoor(back);
    rulesBtn(null);
    waiting();
  }
  async function lastDoor(back) {
    var me = S.me, who = { name: "The GameMaster", face: AV.executor() }, n = me.purse, gm = S.actors.staff;
    if (gm) { S.focus = [gm.x - 70, gm.y - 70]; S.boostTo = 1.25; }
    sound("drum");
    if (!back) {
      await say(who, "I see you made it all the way through.", true);
      await say(who, "You came in with " + D.START + " coins. Now you have " + n + ". " + (n >= 35 ? "Impressive. But it is not over." : n >= 15 ? "Will it be enough? We will see." : "One door is left. Make it count."), true);
      await say(who, "Only the 3 richest players win. 1st keeps +" + D.PRIZES[0] + " coins, 2nd +" + D.PRIZES[1] + ", 3rd +" + D.PRIZES[2] + ". Everyone else must return the coins they won.", true);
    }
    S.focus = [280, 620]; S.boostTo = 1;
    await say(who, "This is the Last Door. One key, worth " + coins(D.KEY) + ". Everyone bids in secret. The highest bid wins it.", true);
    await say(who, "But everyone pays half of their own bid, even if they lose. How many coins do you bid?");
    var b = await stepper({ min: 0, max: Math.max(0, me.purse), value: Math.min(4, Math.max(0, me.purse)), unit: function (v) { return "you pay " + Math.ceil(v / 2) + ", even if you lose"; }, go: function (v) { return v ? "Save my bid" : "Bid 0"; }, note: "Level on coins at the end? The lower bid ranks higher." });
    body(""); say(null, "");
    await act({ a: "bid", v: b });
    if (S.me.stage !== "done") return lastDoor(true);
    await seal("Bid saved");
    await say(who, "Your bid is saved. When all " + S.n + " players have finished, I count the coins.", true);
  }
  // the bid is in: nothing more to do until the GameMaster has counted. The page asks now and then.
  function waiting() {
    var draw = function () {
      say(null, "");
      body('<div class="sd-title sd-rise"><i>Game 4 · Ten Doors</i><h1 class="sd-h1s">Your bid is saved</h1><p>The coins are counted when everyone has finished. So far ' + V.finished + " of " + V.n + " players have finished. Your coins and your bid stay secret until then.</p>" +
        '<button type="button" class="btn" id="sd-home">Back to the estate</button></div>');
      bodyClick = function (t) { if (t.closest("#sd-home")) home(); };
    };
    draw();
    clearInterval(poll);
    poll = setInterval(function () {
      if (document.hidden) return;
      api("GET", "/api/doors").then(function (v) {
        if (v.http !== 200 || !v.status) return;
        var was = V.finished; sync(v);
        if (v.status === "done") { clearInterval(poll); return ending(); }
        if (v.finished !== was) draw();
      }).catch(function () { /* asked again soon */ });
    }, 15000);
  }

  // ---------- the result, once the GameMaster has counted ----------
  function faceOf(n) { return n === ME ? AV.draw(S.look, { ring: "#E0B040", ringWidth: 3, label: "You" }) : AV.draw(lookOf(n), { label: nameOf(n) }); }
  function nameOf(n) { return n === ME ? "You" : n ? "Player " + n : "House"; }
  function netHTML(v) { return '<span class="net' + (v < 0 ? " bad" : v === 0 ? " nil" : "") + '">' + signed(v) + "</span>"; }
  function ending() {
    var e = V.end, old = $("sd-reveal");
    clearInterval(poll); body(""); say(null, "");
    if (old) old.remove();
    if (!e) return title();
    // the estate takes a player to the count once: it is told here that they have seen it
    api("POST", "/api/heard", { keys: ["doors4end"] }).catch(function () { /* the estate sends them once more */ });
    var pages = [], my = e.rank.filter(function (r) { return r.n === ME; })[0], left = e.rank.filter(function (r) { return r.unfinished; }).length;
    pages.push('<p class="sd-rv-kick">Results</p><h2>The game is over</h2><p class="sd-rv-note">The GameMaster has counted the coins of all ' + e.rank.length + " players." + (left ? " " + (left === 1 ? "1 player" : left + " players") + " did not finish in time." : "") +
      (e.doors && e.doors.length ? " First: the doors where other players decided your result." : "") + "</p>");
    (e.doors || []).forEach(function (rec) {
      var K = D.KINDS[rec.kind], rows = rec.who.map(function (w, i) {
        var ch = w.choice, did = "Guessed " + ch.guess;
        return '<div class="sd-who-row' + (w.n === ME ? " me" : "") + '" style="--i:' + i + '">' + faceOf(w.n) + '<span class="nm">' + nameOf(w.n) + '</span><span class="did">' + did + (w.note ? "<q>" + esc(w.note) + "</q>" : "") + "</span>" + netHTML(w.net) + "</div>";
      }).join("");
      pages.push('<p class="sd-rv-kick">Door ' + (rec.f + 1) + " · other players</p><h2>" + esc(K.name) + '</h2><p class="sd-rv-note">' + (rec.n === 1 ? "1 player" : rec.n + " players") + " picked this door.</p>" + rows);
    });
    var items = e.items || [];
    if (items.length) pages.push('<p class="sd-rv-kick">At the end</p><h2>Coins added or taken at the end</h2>' + items.map(function (it, i) {
      return '<div class="sd-who-row me" style="--i:' + i + '"><span class="did"><b style="color:#fff">' + esc(D.PAPERS[it.id].name) + "</b><br>" + esc(SHORT[it.id]) + "</span>" + netHTML(it.delta) + "</div>";
    }).join(""));
    var bids = e.key.bids.slice().sort(function (a, b) { return b.bid - a.bid || a.n - b.n; });
    pages.push('<p class="sd-rv-kick">Last door</p><h2>The bids for the key</h2><p class="sd-rv-note">' + (e.key.winners.length ? (e.key.winners.length > 1 ? "A tie for the highest bid. They share the key: +" + e.key.share + " each." : nameOf(e.key.winners[0]) + (e.key.winners[0] === ME ? " win" : " wins") + " the key: +" + e.key.share + ".") : "Nobody bid. Nobody gets the key.") + " Every player pays half of their own bid.</p>" + '<div class="sd-rank">' +
      bids.map(function (b, i) { var win = e.key.winners.indexOf(b.n) >= 0; return '<div class="sd-who-row' + (b.n === ME ? " me" : "") + (win ? " win" : "") + '" style="--i:' + i + '">' + faceOf(b.n) + '<span class="nm">' + nameOf(b.n) + '</span><span class="bar"><i style="width:' + (e.key.top ? Math.round(100 * b.bid / e.key.top) : 0) + '%"></i></span>' + '<span class="net' + (win ? "" : " nil") + '">' + b.bid + "</span></div>"; }).join("") + "</div>");
    var rv = e.rival;
    if (rv && my && !my.unfinished) {
      var rn = rv.n ? nameOf(rv.n) : "the House";
      pages.push('<p class="sd-rv-kick">Rival</p><h2>You against ' + (rv.n ? "your rival" : "the House") + '</h2><p class="sd-rv-note">' + (rv.won ? "You finished with more coins than " + rn + ". You get " + D.RIVAL + " extra coins." : rv.mine === rv.theirs ? "You and " + rn + " finished with the same coins. No extra coins." : (rv.n ? rn : "The House") + " finished with more coins than you. No extra coins.") + "</p>" +
        '<div class="sd-rank">' + [[rv.n, rv.theirs, !rv.won && rv.mine !== rv.theirs], [ME, rv.mine, rv.won]].sort(function (a, b) { return b[1] - a[1]; }).map(function (x, i) {
          return '<div class="sd-who-row' + (x[0] === ME ? " me" : "") + (x[2] ? " top" : "") + '" style="--i:' + i + '">' + faceOf(x[0]) + '<span class="nm">' + nameOf(x[0]) + '</span><span class="did"></span>' + (x[0] === ME && rv.won ? '<span class="prize">+' + D.RIVAL + "</span>" : "") + '<span class="net">' + x[1] + "</span></div>";
        }).join("") + "</div>");
    }
    // the three richest keep +5, +3 and +1; everyone else returns the coins they won; the last two are out
    pages.push('<p class="sd-rv-kick">Final result</p><h2>Coins at the end</h2><p class="sd-rv-note">1st keeps +' + D.PRIZES[0] + " coins, 2nd +" + D.PRIZES[1] + ", 3rd +" + D.PRIZES[2] + '. Everyone else must return the coins they won. The last 2 are out.</p><div class="sd-rank">' + e.rank.map(function (r, i) {
      var top = r.keep > 0, gone = r.out;
      return '<div class="sd-who-row' + (r.n === ME ? " me" : "") + (top ? " top" : "") + (gone ? " outrow" : "") + '" style="--i:' + i + '"><span class="pl">' + r.place + "</span>" + faceOf(r.n) + '<span class="nm">' + nameOf(r.n) + '</span><span class="did">' + (r.unfinished ? "Did not finish" : top || gone ? "" : "Returns coins") + "</span>" +
        (top ? '<span class="prize">Keeps +' + r.keep + "</span>" : "") + (gone ? '<img class="stamp" src="' + A.DIR + 'props/out.webp" alt="Out">' : "") + '<span class="net' + (top ? "" : " spent") + (r.total < 0 ? " bad" : "") + '">' + r.total + "</span></div>";
    }).join("") + "</div>");
    var at = 0, el = document.createElement("div");
    el.className = "sd-reveal"; el.id = "sd-reveal";
    box.appendChild(el);
    var verdict = !my ? "You did not play this game." : my.keep ? "You finished in place " + my.place + ". You win, and you keep +" + coins(my.keep) + "."
      : my.unfinished ? "You did not finish before the count. Place " + my.place + (my.out ? ": you are out of the game." : ": you are safe.")
      : my.out ? "You finished in place " + my.place + ". You are out of the game." : "You finished in place " + my.place + ". You are safe, but you must return the coins you won.";
    var draw = function () {
      var lastPage = at === pages.length - 1;
      el.innerHTML = '<div class="sd-rv">' + pages[at] + '</div><div class="sd-rv-foot">' + (lastPage
        ? '<p class="sd-rv-note">' + verdict + '</p><button type="button" class="btn" data-home="1">Back to the estate</button>' + (pages.length > 1 ? '<button type="button" class="link" data-first="1">See it again</button>' : "")
        : '<button type="button" class="btn" data-next="1">Next</button>') + "</div>";
      sound(lastPage ? (my && my.keep ? "win" : my && my.out ? "loss" : "drum") : "drum");
    };
    el.onclick = function (ev) {
      ev.stopPropagation();
      if (ev.target.closest("[data-next]")) { at++; draw(); }
      if (ev.target.closest("[data-first]")) { at = 0; draw(); }
      if (ev.target.closest("[data-home]")) home();
    };
    draw();
  }

  // ---------- taps ----------
  function onStage(ev) {
    if (!S || !S.world) return;
    sound(""); // wakes the sound on the first touch
    if (skip) { skip(); if (!S.onOpen) return; }
    if (tapNext) return tapNext();
    var t = ev.target, door = t.closest && t.closest(".sd-door");
    if (door && S.onOpen && !door.classList.contains("locked")) return selectDoor(+door.getAttribute("data-door"));
    if (t.closest && t.closest("[data-exit]") && S.onExit) return S.onExit();
    var v = t.closest && t.closest(".sd-vault"); if (v && S.onVault) return S.onVault(+v.getAttribute("data-vault"));
    var cs = t.closest && t.closest("[data-case]"); if (cs && S.onCase && !cs.classList.contains("open")) return S.onCase(+cs.getAttribute("data-case"));
    var pl = t.closest && t.closest("[data-plate]"); if (pl && S.onPlate) return S.onPlate(+pl.getAttribute("data-plate"));
    if (!S.free || !S.actors.me) return;
    // walk where the floor was tapped
    var r = $("sd-stage").getBoundingClientRect(), w = S.world.walk, x = (ev.clientX - r.left + S.cam.x) / S.cam.z, y = (ev.clientY - r.top + S.cam.y) / S.cam.z;
    if (S.sel >= 0) { S.sel = -1; Array.prototype.forEach.call(document.querySelectorAll(".sd-door.sel"), function (el) { el.classList.remove("sel"); }); if (S.idle) S.idle(); else body(""); }
    S.actors.me.path = [[Math.max(w[0], Math.min(w[2], x)), Math.max(w[1], Math.min(w[3], y))]]; S.actors.me.done = null;
  }
  function onBox(ev) {
    var t = ev.target;
    if (t.closest("#sd-stage")) return onStage(ev);
    if (t.closest("#sd-talk")) { if (skip) return skip(); if (tapNext) return tapNext(); return; }
    if (t.closest("#sd-mini") || t.closest("#sd-coach")) return openMap();
    if (t.closest("#sd-satchel")) return openSatchel();
    if (t.closest("#sd-rules")) return openRules();
    if (t.closest("[data-close]")) return sheet("");
    var node = t.closest("[data-node]");
    if (node) { var fd = node.getAttribute("data-node").split(","); return mapTap(+fd[0], +fd[1]); }
    var lk = t.closest("[data-key]");
    if (lk) return mapKind(lk.getAttribute("data-key"));
    if (t.closest("[data-mapclose]") || t.closest(".sd-scroll")) return mapCard("");
    var gt = t.closest("[data-goto]");
    if (gt) { sheet(""); return selectDoor(+gt.getAttribute("data-goto")); }
    if (t.closest("[data-film]")) { sheet(""); return film(function () {}, "Back to the game"); }
    var tear = t.closest("[data-tear]");
    if (tear) { act({ a: "tear", id: tear.getAttribute("data-tear") }).then(function () { satchel(); if (!$("sd-sheet").hidden) openSatchel(); }); return; }
    if (bodyClick && t.closest("#sd-body")) bodyClick(t);
  }

  function mount(el) {
    box = el; box.className = "sd";
    box.addEventListener("click", onBox);
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    boot();
  }
  root.DP_DOORSUI = { mount: mount };
  var host = document.getElementById("sd");
  if (host) mount(host);
})(window);
