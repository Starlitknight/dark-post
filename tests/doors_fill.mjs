// Plays Ten Doors to the end for every player who has not finished, through the API, with simple choices: so that
// a game played in the browser by one or two players can be counted. Players named on the command line are left alone.
//   node tests/doors_fill.mjs [skip skip ...]      env: COUNT=1 (the GM runs the count afterwards, forced if needed)
import fs from "fs";
const BASE = "http://127.0.0.1:8787", S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8")), host = { Cookie: S.host };
const skip = process.argv.slice(2).map(Number);
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); j.http = r.status; return j; };
const seat = (n) => ({ "X-Seat": S.tokens[S.numOf.indexOf(n)] });
function solve(st) {
  const two = /false/.test(st.rule), NUM = ["I", "II", "III"], ok3 = [];
  const parse = (line, i) => { let m; if ((m = /^The gold is (not )?in (this vault|vault (I+))\.$/.exec(line))) return { t: m[1] ? "not" : "in", j: m[2] === "this vault" ? i : NUM.indexOf(m[3]) }; m = /^The sign on vault (I+) is (true|false)\.$/.exec(line); return { t: m[2] === "false" ? "lie" : "true", j: NUM.indexOf(m[1]) }; };
  const s = st.lines.map(parse), holds = (x, g, t) => (x.t === "in" ? g === x.j : x.t === "not" ? g !== x.j : x.t === "lie" ? !t[x.j] : !!t[x.j]);
  for (let g = 0; g < 3; g++) for (let bits = 0; bits < 8; bits++) { const t = [bits & 1, (bits >> 1) & 1, (bits >> 2) & 1]; if (t[0] + t[1] + t[2] !== (two ? 2 : 1)) continue; if (s.every((x, i) => holds(x, g, t) === !!t[i]) && !ok3.includes(g)) ok3.push(g); }
  return ok3[0] || 0;
}
const hv = await call("GET", "/api/host/doors", null, host);
if (hv.status !== "open") { console.log("no open game:", hv.status); process.exit(1); }
const UP34 = [[0, 1], [1, 2], [2, 3]], UP43 = [[0, 1], [0, 1], [1, 2], [1, 2]];
for (const n of hv.roster) {
  if (skip.includes(n)) continue;
  const act = (body) => call("POST", "/api/doors/act", body, seat(n));
  let v = await call("GET", "/api/doors", null, seat(n)), guard = 0;
  while (v.me.stage !== "done" && guard++ < 400) {
    const me = v.me, rm = v.room, st = rm && rm.st, m = rm && rm.m, x2 = m && m.x2 ? 2 : 1;
    let b;
    if (me.stage === "new") b = { a: "begin" };
    else if (me.stage === "last") b = { a: "bid", v: Math.max(0, Math.min(me.purse, (n * 7) % 9)) };
    else if (me.stage === "corridor") {
      if (me.floor >= 9) b = { a: "open", d: 0 };
      else { const f = me.floor + 1, reach = f === 0 ? v.map.floors[0].map((_, i) => i) : (v.map.floors[f - 1].length === 3 ? UP34 : UP43)[me.at]; b = { a: "open", d: reach[(n + f) % reach.length] }; }
    } else if (rm.kind === "croupier") b = st.s === "bet" ? { a: "bet", v: Math.min(st.most, 2) } : st.s === "call" ? { a: "flip", call: "heads" } : { a: "stop" };
    else if (rm.kind === "hightable") {
      if (st.s === "sit") b = { a: st.off ? "leave" : "sit" };
      else if (st.wins >= 1) b = { a: "take" };
      else { const cur = st.cards[st.cards.length - 1]; let hi = 0, lo = 0; for (let c = 1; c <= 13; c++) if (!st.cards.includes(c)) { if (c > cur) hi++; else lo++; } b = { a: "guess", call: hi >= lo ? "hi" : "lo" }; }
    } else if (rm.kind === "gallery") b = st.k >= 2 ? { a: "stop" } : { a: "step", i: [0, 1, 2, 3, 4, 5].find((i) => !st.used.includes(i)) };
    else if (rm.kind === "ace") b = st.s === "pick" ? { a: "pick", i: n % 5 } : { a: "final", i: [0, 1, 2, 3, 4].find((i) => i !== st.mine && !st.out.includes(i)) };
    else if (rm.kind === "boxes") b = st.s === "pick" ? { a: "pick", i: n % 5 } : { a: "decide", call: st.said <= 1 };
    else if (rm.kind === "sticks") { const best = (st.n - 1) % 4; b = { a: "take", k: Math.min(st.n, n % 2 && best >= 1 ? best : 1) }; }
    else if (rm.kind === "locksmith") b = st.s === "bet" ? (me.purse >= 1 * x2 ? { a: "bet", w: me.purse >= 3 * x2 ? 3 : 1 } : { a: "leave" }) : { a: "answer", pick: n % 3 ? solve(st) : (solve(st) + 1) % 3 };
    else if (rm.kind === "count") b = st.s === "guess" ? { a: "guess", v: 1 + (n % 4) } : { a: "note", i: (n % 3) - 1 };
    else if (rm.kind === "broker") { const id = st.shelf.find((x) => !["iou", "slip"].includes(x) && !me.papers.includes(x) && !st.bought.includes(x) && me.purse >= 6); b = id && !st.bought.length ? { a: "buy", id } : { a: "leave" }; }
    else if (rm.kind === "parlour") b = { a: "rest", what: n % 2 && !me.x2 ? "double" : "coins" };
    else if (rm.kind === "mystery") b = rm.what === "guard" ? { a: "take", v: 2 + (n % 5) } : rm.what === "satchel" ? { a: "take", id: "coins" } : rm.what === "scale" && n % 2 ? { a: "step" } : { a: "leave" };
    const j = await act(b);
    if (j.http !== 200) { console.log("P" + n + " refused:", JSON.stringify(b), j.error); if (j.view) v = j.view; if (guard > 380) break; const lv = await act({ a: "leave" }); if (lv.view) v = lv.view; continue; }
    v = j.view;
  }
  console.log("P" + n + ": " + v.me.stage + ", " + v.me.purse + " coins, bid " + v.me.bid + ", items " + (v.me.papers.join("+") || "none"));
}
if (process.env.COUNT) {
  const c = await call("POST", "/api/host/doors", { do: "count", force: true }, host);
  console.log("count:", c.http, c.view ? c.view.end.rank.map((r) => "P" + r.n + ":" + r.total + (r.keep ? "(+" + r.keep + ")" : "") + (r.out ? "(out)" : "") + (r.unfinished ? "(unfinished)" : "")).join(" ") : c.error);
}
