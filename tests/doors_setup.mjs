// A local season brought to where the real one is before Game 4: The Heist played to its end, ten players left.
// Run after tests/heist_setup.mjs on a fresh server (it leaves /tmp/hs/seats.json).
import fs from "fs";
const BASE = "http://127.0.0.1:8787";
const S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8"));
const host = { Cookie: S.host }, tok = (n) => S.tokens[S.numOf.indexOf(n)];
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); j.http = r.status; return j; };
await call("POST", "/api/host/heist", { do: "start" }, host);
const teams = (await call("GET", "/api/host/heist", null, host)).teams;
for (let r = 1; r <= 3; r++) for (const [ti, t] of teams.entries()) for (const n of t) {
  await call("POST", "/api/heist/open", { col: ["G", "B", "R", "B"][(ti + r) % 4] }, { "X-Seat": tok(n) });
  const v = await call("GET", "/api/heist", null, { "X-Seat": tok(n) }), f = v.me.pending.found;
  await call("POST", "/api/heist/stash", { gave: ti === 0 ? f : Math.floor(f / (1 + (n % 3))) }, { "X-Seat": tok(n) });
}
await call("POST", "/api/host/heist", { do: "next" }, host);
let c = await call("POST", "/api/host/heist", { do: "count" }, host);
if (c.http === 409) { const tv = await call("GET", "/api/host/heist", null, host); c = await call("POST", "/api/host/heist", { do: "count", order: tv.projection.order }, host); }
const s = await call("POST", "/api/host/heist", { do: "settle" }, host);
// everyone has seen the end of The Heist (its films would otherwise play over the estate)
for (const n of S.numOf) await call("POST", "/api/heard", { keys: ["heist3count", "heist3end", "heist3ledger", "heist3intro"] }, { "X-Seat": tok(n) }).catch(() => {});
const hv = await call("GET", "/api/host/doors", null, host);
console.log("heist:", c.http, s.http, "| still in:", hv.roster.join(","), "(" + hv.roster.length + ")", "| doors:", hv.status);
