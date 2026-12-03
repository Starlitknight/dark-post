// A local season brought to where the real one is: Game 1 over (one out), the Labyrinth over with its real top six.
import fs from "fs";
const BASE = "http://127.0.0.1:8787";
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); return Object.assign(await r.json().catch(() => ({})), { status: r.status, cookie: r.headers.get("set-cookie") }); };
const login = await call("POST", "/api/host/login", { passphrase: "lantern-walk-seven" });
const host = { Cookie: login.cookie.split(";")[0] };
await call("POST", "/api/host/invites", { names: Array.from({ length: 16 }, (_, i) => "Guest " + (i + 1)) }, host);
await call("POST", "/api/host/settings", { opensAt: new Date(Date.now() + 864e5).toISOString() }, host);
const tokens = (await call("GET", "/api/host/state", null, host)).invites.map((i) => i.token);
const seat = (i) => ({ "X-Seat": tokens[i] });
const numOf = [];
for (let i = 0; i < 16; i++) {
  numOf[i] = (await call("POST", "/api/respond", { accept: true }, seat(i))).number;
  await call("POST", "/api/enter", {}, seat(i));
  await call("POST", "/api/seal", { bag: i < 5 ? 2 : 1 }, seat(i));
  await call("POST", "/api/avatar", { avatar: { s: i % 6, h: (i * 3) % 20, c: i % 6, g: i % 3 === 0 ? 1 : 0, b: i % 5, m: 0, o: i % 9 } }, seat(i));
  await call("POST", "/api/commit", { play: true }, seat(i));
}
await call("POST", "/api/host/reveal", {}, host);
for (let i = 0; i < 16; i++) await call("POST", "/api/seen", {}, seat(i));
const at = (n) => numOf.indexOf(n);
// Game 1: Player 11 never plays, so is last and goes out
await call("POST", "/api/host/night/start", { game: "ladder" }, host);
for (let stage = 1; stage <= 5; stage++) {
  for (let i = 0; i < 16; i++) {
    if (numOf[i] === 11) continue;
    const v = await call("GET", "/api/night", null, seat(i));
    const hand = v.hand.slice().sort(() => Math.random() - 0.5);
    await call("POST", "/api/night/seal", { plays: v.opponents[stage - 1].map((opp, k) => ({ opp, card: hand[k] })) }, seat(i));
  }
  await call("POST", "/api/host/night/stage", {}, host);
}
const g1 = await call("GET", "/api/night", null, seat(0));
// every player has seen the end of Game 1
for (let i = 0; i < 16; i++) await call("POST", "/api/heard", { keys: ["finale1"] }, seat(i)).catch(() => {});
// Game 2: the Labyrinth's order as the real one ended (top six and the three out), the middle filled in
const m = (mm, ss) => Math.round((mm * 60 + ss) * 1000);
const result = [
  [3, m(13, 57.7)], [13, m(14, 2.8)], [6, m(14, 31.2)], [16, m(15, 56.8)], [8, m(16, 51.5)], [5, m(17, 20.4)],
  [1, m(17, 44.9)], [2, m(18, 2.3)], [7, m(18, 19.6)], [9, m(18, 31.0)], [15, m(18, 39.2)], [12, m(19, 50.1)],
].map(([n, ms]) => ({ n, state: "done", zones: 16, ms })).concat([{ n: 4, state: "zone", zones: 5, ms: m(41, 3) }, { n: 10, state: "ready" }, { n: 14, state: "ready" }]);
console.log("rig", (await call("POST", "/api/host/race/rig", { result, total: 16 }, host)).status);
const hall = await call("GET", "/api/hall", null, seat(at(12)));
console.log("game 1 out:", g1.result && g1.result.out, "| hall.heist:", JSON.stringify(hall.heist), "| race:", JSON.stringify(hall.race));
fs.writeFileSync("/tmp/hs/seats.json", JSON.stringify({ tokens, numOf, host: host.Cookie }));
