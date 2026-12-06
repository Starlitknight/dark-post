// A new game of Ten Doors on the local test server: whatever was there is taken back, and the GM starts it again.
//   node tests/doors_new.mjs
import fs from "fs";
const BASE = "http://127.0.0.1:8787", S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8")), host = { Cookie: S.host };
const call = async (method, path, body) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...host }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); j.http = r.status; return j; };
await call("POST", "/api/host/doors", { do: "reset" });
const s = await call("POST", "/api/host/doors", { do: "start" });
console.log("start:", s.http, "| players:", s.view ? s.view.roster.join(",") : s.error, "| rows:", s.view ? s.view.floors.map((r) => r.join(" ")).join(" / ") : "");
console.log("mystery:", s.view ? JSON.stringify(s.view.mys) : "", "| house ends with", s.view ? s.view.house.purse : "");
