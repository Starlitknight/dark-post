// The tiebreak counts the beams a player had fired by their last guess, not beams fired after it.
// Run on a test server (DP_TEST=1).   node tests/blackout_tiebreak.mjs
import fs from "fs";
const BASE = "http://127.0.0.1:8787";
const S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8"));
const host = { Cookie: S.host }, tok = (n) => S.tokens[S.numOf.indexOf(n)], seat = (n) => ({ "X-Seat": tok(n) });
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); const raw = await r.text(); let j = {}; try { j = JSON.parse(raw); } catch (e) {} j.http = r.status; return j; };
let failed = 0, passed = 0; const ok = (l, c) => { if (c) passed++; else { failed++; console.log("FAIL " + l); } };
const H = (body) => call("POST", "/api/host/blackout", body, host), HV = () => call("GET", "/api/host/blackout", null, host);
const act = (n, body) => call("POST", "/api/blackout/act", body, seat(n));
await H({ do: "reset" });
const dv = await call("GET", "/api/host/doors", null, host);
if (dv.status === "open") await call("POST", "/api/host/doors", { do: "count", force: true }, host);
let hv = await HV(); const R = hv.roster, [A, B, C] = R;
await H({ do: "setup" });
const spots = ["C7", "H7", "F3", "I9", "A1", "J1", "E10", "B4"];
for (let i = 0; i < R.length; i++) await H({ do: "player", n: R[i], sq: spots[i] });
await H({ do: "start" });
// A: two beams, the guess, then a third beam that changes nothing
await act(A, { a: "fire", d: "r", m: [] }); await act(A, { a: "fire", d: "u", m: [] });
await act(A, { a: "guess", n: B, sq: [7, 6] });
await act(A, { a: "fire", d: "d", m: [] });
// B: one beam, a guess, a second beam, a guess on someone else
await act(B, { a: "fire", d: "l", m: [] }); await act(B, { a: "guess", n: A, sq: [2, 6] });
await act(B, { a: "fire", d: "u", m: [] }); await act(B, { a: "guess", n: C, sq: [5, 2] });
await act(B, { a: "fire", d: "d", m: [] });
// C: a guess after one beam, taken back, nothing else
await act(C, { a: "fire", d: "l", m: [] }); await act(C, { a: "guess", n: A, sq: [2, 6] }); await act(C, { a: "guess", n: A, sq: null });
await act(C, { a: "fire", d: "u", m: [] });
hv = await HV();
const row = (n) => hv.projection.find((r) => r.n === n);
ok("A: 2 beams by the last guess, 3 fired", row(A).used === 2 && row(A).fired === 3);
ok("B: 2 beams by the last guess, 3 fired", row(B).used === 2 && row(B).fired === 3);
ok("C: no guess standing, so every beam counts", row(C).used === 2 && row(C).fired === 2);
await H({ do: "reset" });
console.log(passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
