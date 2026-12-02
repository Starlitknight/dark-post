// Renders the Forger art (public/art/forger) with three.js in headless Chrome. Serve tools/ with three installed, then run this.
import puppeteer from "puppeteer-core";
import fs from "fs";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"], protocolTimeout: 600000 });
const p = await b.newPage();
p.on("console", (m) => console.log("page:", m.text())); p.on("pageerror", (e) => console.log("ERR", e.message));
await p.goto("http://127.0.0.1:8898/render.html", { waitUntil: "networkidle0" });
await p.waitForFunction("window.ready", { timeout: 30000 });
const out = await p.evaluate(() => window.go());
fs.mkdirSync("out", { recursive: true });
for (const k of ["base", "beam", "pan", "panFront", "all", "coins"]) fs.writeFileSync("out/" + k + ".png", Buffer.from(out[k].split(",")[1], "base64"));
fs.writeFileSync("out/anchors.json", JSON.stringify(out.anchors, null, 1));
console.log(JSON.stringify(out.anchors));
await b.close();
