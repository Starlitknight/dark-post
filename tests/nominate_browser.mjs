// Anyone nominates someone (or themselves) from the front page; the GM sees it in the console.
// Run against `wrangler dev` on :8787, from a folder with puppeteer-core.
import fs from "fs"; import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (l, c) => { console.log((c ? "PASS " : "FAIL ") + l); if (!c) failed++; };
const S = JSON.parse(fs.readFileSync("/tmp/hs/seats.json", "utf8")), host = { Cookie: S.host }, tok = (n) => S.tokens[S.numOf.indexOf(n)];
const shots = "/tmp/hs/nominate"; fs.mkdirSync(shots, { recursive: true });
const noms = async () => (await (await fetch(BASE + "/api/host/activity", { headers: host })).json()).nominations;
const before = (await noms()).length;
const run = String(Date.now() % 100000); // fresh addresses each run: the same person from the same place is kept once a day

const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errs = [];
const phone = async (seat) => {
  const p = await (await b.createBrowserContext()).newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  p.on("pageerror", (e) => errs.push(e.message));
  await p.setExtraHTTPHeaders({ "CF-Connecting-IP": "203.0." + (Number(run) % 250) + "." + (seat || 1) }); // each run comes from its own address (the daily cap is per address)
  if (seat) await p.setCookie({ name: "dp_seat", value: tok(seat), url: BASE });
  return p;
};
const text = (p) => p.$eval("#app", (el) => el.innerText);
const clear = (p, sel) => p.$eval(sel, (el) => { el.value = ""; });

// a stranger, someone else
const p = await phone();
await p.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(500);
ok("the front page is just the word, with a link to nominations", !!(await p.$("#word")) && !(await p.$("#nm-name")) && !!(await p.$('a.nom-link[href="/?nominate"]')));
await p.screenshot({ path: shots + "/0-front.png" });
await Promise.all([p.waitForNavigation({ waitUntil: "networkidle0" }), p.click("a.nom-link")]); await sleep(500);
ok("the nominations page has the letter", /who deserves a seat/i.test(await text(p)) && !!(await p.$("#nm-name")) && !(await p.$("#word")));
ok("the button reads Submit to GameMaster for review", /^Submit to GameMaster for review$/.test(await p.$eval("#nm-send", (el) => el.textContent)));
ok("and links back to the word", !!(await p.$('a.nom-back[href="/"]')));
await p.screenshot({ path: shots + "/1-home.png" });
await p.screenshot({ path: shots + "/1-home-full.png", fullPage: true });
const t0 = Date.now();
await p.click("#nm-send"); await sleep(200);
ok("an empty letter asks who it's for", /who are you nominating/i.test(await p.$eval("#nm-err", (el) => el.textContent)));
await p.type("#nm-name", "Maya"); await p.keyboard.press("Enter");
ok("Enter goes to the address", await p.evaluate(() => document.activeElement.id === "nm-contact"));
await p.type("#nm-contact", "maya@example");
await p.click("#nm-send"); await sleep(200);
ok("a bad address is caught", /their email or IG handle/i.test(await p.$eval("#nm-err", (el) => el.textContent)));
await clear(p, "#nm-contact"); await p.type("#nm-contact", "maya" + run + "@example.com");
await p.click("#nm-send"); await sleep(200);
ok("a reason is asked for", /why them/i.test(await p.$eval("#nm-err", (el) => el.textContent)));
await p.click('[data-tag="liar"]'); await sleep(100);
await p.type("#nm-from", "Ravi");
await p.screenshot({ path: shots + "/2-filled.png" });
const wait = 3200 - (Date.now() - t0); if (wait > 0) await sleep(wait);
await p.click("#nm-send"); await sleep(1500);
ok("sealed", /Sealed\./.test(await text(p)) && /nomination of Maya/.test(await text(p)));
await p.screenshot({ path: shots + "/3-sealed.png" });

// the same person, again, from the same place: no second copy
await p.click("#nm-again"); await sleep(300);
ok("Nominate someone else clears the letter", (await p.$eval("#nm-name", (el) => el.value)) === "" && !(await p.$(".nom-chip.on")));

// myself
await p.click('[data-who="self"]'); await sleep(150);
ok("Myself turns it around", /why you/i.test(await p.$eval("#nm-why-q", (el) => el.textContent)) && (await p.$eval("#nm-name-l", (el) => el.textContent)) === "Your name" && (await p.$eval("#nm-contact-l", (el) => el.textContent)) === "Your email or IG" && await p.$eval("#nm-from", (el) => el.hidden));
ok("the letter is addressed to the GameMaster", /To\s*The GameMaster/i.test(await p.$eval(".env-to", (el) => el.innerText)));
const t1 = Date.now();
await p.type("#nm-name", "Sam"); await p.type("#nm-contact", "sam" + run + "@example.com"); await p.type("#nm-why", "I have never lost a game of Mafia. Not once.");
await p.screenshot({ path: shots + "/4-self.png" });
const wait2 = 3200 - (Date.now() - t1); if (wait2 > 0) await sleep(wait2);
await p.click("#nm-send"); await sleep(1500);
ok("a self-nomination seals too", /Sealed\./.test(await text(p)) && /If you are chosen/.test(await text(p)));
await p.screenshot({ path: shots + "/5-self-sealed.png" });

// a player, from their own phone, through the share link
const q = await phone(8);
await q.goto(BASE + "/?nominate", { waitUntil: "networkidle0" }); await sleep(600);
ok("?nominate shows the letter to a signed-in player", !!(await q.$("#nm-name")));
const t2 = Date.now();
await q.type("#nm-name", "Kenji"); await q.type("#nm-contact", "kenji" + run + "@example.com"); await q.click('[data-tag="dangerous"]');
const wait3 = 3200 - (Date.now() - t2); if (wait3 > 0) await sleep(wait3);
await q.click("#nm-send"); await sleep(1500);
ok("the player's letter seals", /Sealed\./.test(await text(q)));
const q2 = await phone(8);
await q2.goto(BASE + "/", { waitUntil: "networkidle0" }); await sleep(800);
ok("without the link the player still walks into the game", !(await q2.$("#nm-name")));

let list = await noms();
const by = (name) => list.find((r) => r.name === name && r.contact.indexOf(run) >= 0);
ok("the GM has all three", list.length === before + 3);
ok("Maya: lies beautifully, signed Ravi", by("Maya") && by("Maya").tag === "liar" && by("Maya").fromName === "Ravi" && !by("Maya").self && by("Maya").contact === "maya" + run + "@example.com");
ok("Sam nominated himself, in his own words", by("Sam") && by("Sam").self === 1 && /never lost/.test(by("Sam").why) && by("Sam").fromName === "");
ok("Kenji came from Player 8", by("Kenji") && by("Kenji").fromN === 8);

const post = (o, ip) => fetch(BASE + "/api/nominate", { method: "POST", headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip || "198.51.100.7" }, body: JSON.stringify(o) });
const good = { name: "Bot", contact: "bot@example.com", tag: "chaos", secs: 9 };
let r = await post({ ...good, website: "x" }); ok("a bot that fills the hidden field is dropped", r.ok && (await noms()).length === list.length);
r = await post({ ...good, secs: 1 }); ok("a letter sealed in a second is dropped", r.ok && (await noms()).length === list.length);
r = await post({ ...good, tag: "sneaky" }); ok("a reason that was never offered, with no words, is refused", r.status === 400);
r = await post({ ...good, name: "Handle", contact: "ig" + run + ".k" }, "198.51.100.3");
ok("an IG handle works, and a bare one is kept as @handle", r.ok && (await noms()).some((x) => x.name === "Handle" && x.contact === "@ig" + run + ".k"));
r = await post({ ...good, contact: "not a handle!" }); ok("something that is neither is refused", r.status === 400);
list = await noms();
r = await post({ name: "Maya", contact: "MAYA" + run + "@example.com", tag: "winner", secs: 8 }, "198.51.100." + (10 + Number(run) % 200));
list = await noms();
ok("someone else nominating Maya counts twice", by("Maya") && list.filter((x) => x.contact.toLowerCase() === "maya" + run + "@example.com").every((x) => x.times === 2));
let last = 0;
for (let i = 0; i < 11; i++) { r = await post({ ...good, name: "Flood " + i, contact: "flood" + i + "@example.com" }, "198.51.100.99"); last = r.status; }
ok("one place cannot send more than ten a day", last === 429);
r = await fetch(BASE + "/api/host/activity"); ok("a stranger cannot read them", r.status === 401);

// the console
const c = await (await b.createBrowserContext()).newPage(); await c.setViewport({ width: 1280, height: 1000 });
c.on("pageerror", (e) => errs.push("console: " + e.message)); let alerted = false; c.on("dialog", (d) => { alerted = true; d.dismiss(); });
await c.setCookie({ name: "dp_host", value: S.host.split("=")[1], url: BASE });
await c.goto(BASE + "/host", { waitUntil: "networkidle0" }); await sleep(3000);
const nt = await c.$eval("#noms-box", (el) => el.innerText);
ok("the console shows them", /Maya/.test(nt) && /Lies beautifully/.test(nt) && /Nominated by Ravi/.test(nt) && /Nominated themselves/.test(nt) && /Player 8/.test(nt) && /Nominated 2 times/.test(nt));
ok("it sits right under Reviews", await c.evaluate(() => document.getElementById("reviews-panel").nextElementSibling.id === "noms-panel"));
await c.evaluate(() => document.getElementById("noms-panel").scrollIntoView()); await sleep(300);
await c.screenshot({ path: shots + "/6-console.png" });
const sl = await c.$$('#noms-box [data-to="shortlist"]');
for (const s of sl) { const t = await s.evaluate((el) => el.closest(".nm-item").innerText); if (/Sam/.test(t)) { await s.click(); break; } }
await sleep(1500);
ok("Shortlist marks it", (await noms()).find((x) => x.name === "Sam").status === "shortlist");
ok("no alert ran, no page errors " + JSON.stringify(errs.slice(0, 3)), !alerted && errs.length === 0);
await b.close(); process.exit(failed ? 1 : 0);
