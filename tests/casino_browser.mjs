// The casino in the betting room: roulette, the slot machine and blackjack, on a phone and on the server.
// The test server lets the next rolls and the next deck be fixed, so every outcome here is known.
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:8787", SH = process.env.SH || "/tmp/cz";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (label, cond) => { console.log((cond ? "PASS  " : "FAIL  ") + label); if (!cond) failed++; };
const call = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); return Object.assign(await r.json().catch(() => ({})), { http: r.status, cookie: r.headers.get("set-cookie") }); };
// the casino's own rules, as the game is served them
new Function(await (await fetch(BASE + "/casino.js")).text())(); const DP_CASINO = globalThis.DP_CASINO;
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
const at = (n) => numOf.indexOf(n), as = (n) => seat(at(n));
const rig = (body) => call("POST", "/api/host/casino/rig", body, host);
const cz = (n) => call("GET", "/api/casino", null, as(n));
const setCoins = async (n, want) => { const have = (await cz(n)).coins; if (have !== want) await call("POST", "/api/host/coins", { number: n, amount: want - have }, host); };

// ---- closed until the GM opens the betting room ----
let v = await cz(5);
ok("the casino is closed until the GM opens the betting room", v.on === false && v.perDay === 10 && v.max === 3 && v.left === 10 && (await call("POST", "/api/casino/roulette", { bet: "red", stake: 1 }, as(5))).http === 409);
ok("a player cannot fix the wheel", (await call("POST", "/api/host/casino/rig", { rolls: [1] }, as(5))).http !== 200);
await call("POST", "/api/host/settings", { bettingOpen: true }, host);
for (const n of [5, 6, 7, 8, 9]) await setCoins(n, 10);
v = await cz(5);
ok("opened, it gives each player ten plays a day of up to three coins", v.on === true && v.left === 10 && v.coins === 10 && (await call("GET", "/api/hall", null, as(5))).casino.on === true);

// ---- roulette, on the server ----
await rig({ rolls: [3] });
let r = await call("POST", "/api/casino/roulette", { bet: "red", stake: 2 }, as(6));
ok("red wins on 3 and pays 1 to 1", r.http === 200 && r.n === 3 && r.colour === "red" && r.won === true && r.paid === 4 && r.net === 2 && r.coins === 12 && r.left === 9);
await rig({ rolls: [0] });
r = await call("POST", "/api/casino/roulette", { bet: "even", stake: 3 }, as(6));
ok("zero beats an even-money bet", r.n === 0 && r.colour === "green" && r.won === false && r.net === -3 && r.coins === 9);
await rig({ rolls: [17] });
r = await call("POST", "/api/casino/roulette", { bet: "n:17", stake: 1 }, as(6));
ok("one number pays 35 to 1", r.won === true && r.paid === 36 && r.net === 35 && r.coins === 44);
await rig({ rolls: [20] });
r = await call("POST", "/api/casino/roulette", { bet: "d2", stake: 1 }, as(6));
ok("a dozen pays 2 to 1", r.won === true && r.net === 2 && r.coins === 46);
ok("only one coin may go on a single number", (await call("POST", "/api/casino/roulette", { bet: "n:17", stake: 2 }, as(6))).http === 400);
ok("no more than three coins on anything, and nothing that is not a bet", (await call("POST", "/api/casino/roulette", { bet: "red", stake: 4 }, as(6))).http === 400 && (await call("POST", "/api/casino/roulette", { bet: "purple", stake: 1 }, as(6))).http === 400 && (await call("POST", "/api/casino/roulette", { bet: "n:37", stake: 1 }, as(6))).http === 400 && (await call("POST", "/api/casino/roulette", { bet: "red", stake: 0.5 }, as(6))).http === 400);
ok("a refused bet costs nothing and is not a play", (await cz(6)).coins === 46 && (await cz(6)).left === 6);

// ---- the slot machine ----
await rig({ rolls: [95, 97, 99] });
r = await call("POST", "/api/casino/slots", { stake: 1 }, as(7));
ok("three sevens are the jackpot: 25 coins for the one coin a pull costs", r.http === 200 && r.reels.join() === "seven,seven,seven" && r.line.x === 25 && r.paid === 25 && r.net === 24 && r.coins === 34);
r = await call("POST", "/api/casino/slots", { stake: 3 }, as(7));
ok("the machine takes one coin a pull and no more, so nothing can pay over the jackpot", r.http === 400 && /1 coin a pull/.test(r.error) && (await cz(7)).coins === 34 && (await cz(7)).left === 9 && DP_CASINO.JACKPOT === 25 && Math.max(...DP_CASINO.LINES.map((l) => l.x)) * DP_CASINO.SLOT_STAKE === 25);
await rig({ rolls: [0, 40, 10] });
r = await call("POST", "/api/casino/slots", {}, as(7));
ok("two cherries pay 2 coins", r.reels.join() === "cherry,lemon,cherry" && r.line.x === 2 && r.paid === 2 && r.net === 1);
await rig({ rolls: [0, 40, 70] });
r = await call("POST", "/api/casino/slots", { stake: 1 }, as(7));
ok("no line, no coins", r.reels.join() === "cherry,lemon,bell" && r.line === null && r.paid === 0 && r.net === -1 && r.coins === 34);

// ---- blackjack ----
await rig({ deck: ["AS", "9D", "KH", "7C"] });
r = await call("POST", "/api/casino/blackjack", { act: "deal", stake: 2 }, as(8));
ok("a blackjack is paid at once, 3 to 2", r.http === 200 && r.hand.over && r.hand.result === "blackjack" && r.hand.paid === 5 && r.hand.net === 3 && r.coins === 13 && r.hand.d.length === 2);
await rig({ deck: ["TS", "9D", "6H", "7C", "5D", "KD"] });
r = await call("POST", "/api/casino/blackjack", { act: "deal", stake: 2 }, as(8));
ok("a hand is dealt: the dealer shows one card and the stake is taken", r.hand.over === false && r.hand.total === 16 && r.hand.d.length === 1 && r.hand.d[0] === "9D" && r.coins === 11 && r.hand.can.double === true && !JSON.stringify(r).includes("7C") && !JSON.stringify(r).includes('"deck"'));
ok("a second hand cannot be dealt over it, and it is still there on coming back", (await call("POST", "/api/casino/blackjack", { act: "deal", stake: 1 }, as(8))).http === 409 && (await cz(8)).hand.total === 16);
r = await call("POST", "/api/casino/blackjack", { act: "hit" }, as(8));
ok("hitting to 21 stands by itself; the dealer draws to 17 or more and busts; the hand wins", r.hand.over && r.hand.total === 21 && r.hand.dealer === 26 && r.hand.result === "win" && r.hand.net === 2 && r.coins === 15);
await rig({ deck: ["5S", "TD", "6H", "8C", "9D"] });
await call("POST", "/api/casino/blackjack", { act: "deal", stake: 3 }, as(8));
r = await call("POST", "/api/casino/blackjack", { act: "double" }, as(8));
ok("doubling takes the stake again, one card, and stands: 20 beats 18 for 6", r.hand.over && r.hand.doubled && r.hand.stake === 6 && r.hand.total === 20 && r.hand.dealer === 18 && r.hand.result === "win" && r.hand.net === 6 && r.coins === 21);
await rig({ deck: ["TS", "TD", "6H", "8C", "KD"] });
await call("POST", "/api/casino/blackjack", { act: "deal", stake: 1 }, as(8));
r = await call("POST", "/api/casino/blackjack", { act: "hit" }, as(8));
ok("going over 21 loses the stake", r.hand.over && r.hand.result === "bust" && r.hand.net === -1 && r.coins === 20);
await rig({ deck: ["TS", "TD", "8H", "8C"] });
await call("POST", "/api/casino/blackjack", { act: "deal", stake: 2 }, as(8));
r = await call("POST", "/api/casino/blackjack", { act: "stand" }, as(8));
ok("level with the dealer, the stake comes back", r.hand.result === "push" && r.hand.net === 0 && r.coins === 20 && (await cz(8)).hand === null);

// ---- limits: ten plays a day, coins in hand, players still in the game ----
await setCoins(9, 30);
for (let i = 0; i < 10; i++) { await rig({ rolls: [0, 40, 70] }); await call("POST", "/api/casino/slots", { stake: 1 }, as(9)); }
v = await cz(9);
r = await call("POST", "/api/casino/slots", { stake: 1 }, as(9));
ok("after ten plays the casino deals no more that day, at any table", v.left === 0 && v.coins === 20 && r.http === 409 && /last play/.test(r.error) && (await call("POST", "/api/casino/roulette", { bet: "red", stake: 1 }, as(9))).http === 409 && (await call("POST", "/api/casino/blackjack", { act: "deal", stake: 1 }, as(9))).http === 409);
await setCoins(10, 1);
ok("a bet needs the coins", (await call("POST", "/api/casino/roulette", { bet: "red", stake: 2 }, as(10))).http === 409);
await call("POST", "/api/host/out", { number: 12, out: true }, host);
ok("a player who is out cannot play", (await call("POST", "/api/casino/slots", { stake: 1 }, as(12))).http === 403);
await call("POST", "/api/host/out", { number: 12, out: false }, host);

// ---- the board and the ledger follow the casino ----
const hall5 = await call("GET", "/api/hall", null, as(5));
const brief = (rows) => rows.filter((x) => x.c > 0).map((x) => x.n + ":" + x.v).join(" ");
ok("the betting leaderboard ranks by what each player is up or down at the casino", brief(hall5.boards.bets) === "6:36 7:24 8:10 9:-10");
const led = await call("GET", "/api/bets/ledger", null, as(5));
ok("the ledger has a line for every play, with what was bet on and how it fell", led.rows.length === 22 && led.rows.every((x) => ["roulette", "slots", "blackjack"].includes(x.k) && typeof x.what === "string") && led.rows.some((x) => x.k === "roulette" && x.n === 6 && x.net === 35 && /Number 17\. The ball fell on 17 black\./.test(x.what)) && led.rows.some((x) => x.k === "slots" && x.net === 24 && x.stake === 1 && x.what === "Seven, Seven, Seven.") && led.rows.some((x) => x.k === "blackjack" && x.net === 3 && /^Blackjack against the dealer’s 16\.$/.test(x.what)) && led.rows.some((x) => x.k === "blackjack" && x.stake === 6 && /Doubled\.$/.test(x.what)));
const hc = (await call("GET", "/api/host/activity", null, host)).casino;
ok("the GM sees the plays and what the house is up or down", hc.on && hc.plays === 22 && hc.house === -60 && hc.players.find((p) => p.n === 9).today === 10 && hc.recent.length === 20);

// ---- on a phone, as Player 5 ----
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const phone = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const page = await (await browser.createBrowserContext()).newPage();
page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message));
await page.setViewport(phone);
await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: process.env.MOTION ? "no-preference" : "reduce" }]);
await page.setCookie({ name: "dp_seat", value: tokens[at(5)], url: BASE });
await page.goto(BASE + "/?notype=1", { waitUntil: "networkidle0" }); await sleep(2500);
const scene = () => page.$eval("#app", (el) => el.dataset.scene);
const text = (sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, " "));
const tryClick = (sel) => page.evaluate((s) => { const el = [...document.querySelectorAll(s)].find((x) => !x.disabled && !x.inert && !x.closest("[inert]") && x.offsetParent !== null); if (el) { el.click(); return true; } return false; }, sel);
const walk = async (to, title) => {
  const there = await page.evaluate((to) => { const el = document.querySelector('#world [data-exit="' + to + '"]'); if (!el) return false; const b = el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: b.left + b.width / 2, clientY: b.top + b.height / 2 })); return true; }, to);
  if (!there) return false;
  for (let i = 0; i < 240; i++) { if ((await page.$eval("#top-room", (el) => el.textContent)) === title) { await sleep(1300); return true; } await sleep(250); }
  return false;
};
ok("the bell says the casino is open", await page.evaluate(() => { document.getElementById("bell-btn") && document.getElementById("bell-btn").click(); return true; }) && (await sleep(700), /The casino is open/i.test(await page.evaluate(() => document.body.innerText))));
await tryClick('[data-act="menuClose"], .menu-close, #menu [data-act="closeMenu"]'); await page.keyboard.press("Escape"); await sleep(400);
await page.reload({ waitUntil: "networkidle0" }); await sleep(2500);
ok("Player 5 walks into the betting room", await walk("betting", "Betting room"));
const talk = await page.evaluate(() => { const b = document.getElementById("npc-talk"); return b && !b.hidden ? b.innerText.replace(/\s+/g, " ") : ""; });
ok("the dealer says what is at each table and how many plays are left", /Welcome to the casino\. Roulette on the left, blackjack in the middle, the slot machine on the right\. You have 10 plays left today, up to 3 coins each\./.test(talk));
await page.screenshot({ path: SH + "/1-dealer.png" });
await tryClick('[data-act="talkClose"]'); await sleep(500);
const room = await page.evaluate(() => ({ marks: [...document.querySelectorAll("#world .mark")].map((m) => m.getAttribute("aria-label")), plate: document.querySelector("#world svg.map-art image").getAttribute("href"), sign: [...document.querySelectorAll("#world svg.map-art text")].some((t) => t.textContent === "THE CASINO"), old: [...document.querySelectorAll("#world svg.map-art text")].some((t) => /cooperate|betray/i.test(t.textContent)) }));
ok("the room is a casino: three tables to play at, the sign on the wall, and no table of deals", room.marks.join("|") === "Play roulette|Play blackjack|Play the slot machine" && room.plate === "/art/rooms/betting-casino.webp" && room.sign && !room.old);
ok("each table offers its own game from the floor beside it", await page.evaluate(() => DP_WORLD.spotAt("betting", 270, 615).scene === "roulette" && DP_WORLD.spotAt("betting", 620, 615).scene === "blackjack" && DP_WORLD.spotAt("betting", 970, 615).scene === "slots"));
await page.screenshot({ path: SH + "/2-room.png" });

// roulette
await page.evaluate(() => document.querySelector('#world .mark[aria-label="Play roulette"]').click()); await sleep(1500);
ok("the wheel: thirty-seven pockets, the bets and what each pays", (await scene()) === "roulette" && (await text(".room-head h1")) === "Roulette" && (await page.$$("#cs .rl-wheel path[fill='#b3261e']")).length === 18 && (await page.$$("#cs .rl-bet")).length === 10 && /RED PAYS 1 TO 1/i.test(await text("#cs .rl-bets")) && /10 of 10 plays left today · you hold 10 coins/.test(await text("#cs .cs-foot")));
await page.screenshot({ path: SH + "/3-roulette.png" });
await page.evaluate(() => document.querySelector('#cs .cs-chip[data-k="2"]').click()); await sleep(200);
ok("the button says exactly what is about to be bet", (await page.$eval("#cs .cs-go", (e) => e.textContent)) === "Spin: 2 coins on Red");
await rig({ rolls: [12] });
await page.evaluate(() => document.querySelector("#cs .cs-go").click()); await sleep(process.env.MOTION ? 4300 : 900);
ok("the ball falls on red 12: the bet wins 2 coins, and the purse and the plays left change", /12 Red\. You won 2 coins on Red\./i.test(await text("#cs .cs-result.won")) && /9 of 10 plays left today · you hold 12 coins/.test(await text("#cs .cs-foot")) && (await page.$eval("#rl-ball", (e) => e.getAttribute("opacity"))) === "1");
await page.screenshot({ path: SH + "/4-roulette-won.png" });
await page.evaluate(() => document.querySelector('#cs [data-cs="number"]').click()); await sleep(300);
await page.evaluate(() => document.querySelector('#cs .rl-num[data-k="23"]').click()); await sleep(300);
ok("one number: thirty-seven to choose from, and one coin only", (await page.$$("#cs .rl-num")).length === 37 && (await page.$eval("#cs .cs-go", (e) => e.textContent)) === "Spin: 1 coin on Number 23" && (await page.$eval('#cs .cs-chip[data-k="2"]', (e) => e.disabled)));
await page.screenshot({ path: SH + "/5-roulette-number.png", fullPage: true });
await rig({ rolls: [4] });
await page.evaluate(() => document.querySelector("#cs .cs-go").click()); await sleep(process.env.MOTION ? 4300 : 900);
ok("a losing spin says so", /4 Black\. Number 23 loses\. You lost 1 coin\./i.test(await text("#cs .cs-result.lost")) && /you hold 11 coins/.test(await text("#cs .cs-foot")));
await tryClick('.room-head [data-act="hall"]'); await sleep(1500);

// the slot machine
await page.evaluate(() => document.querySelector('#world .mark[aria-label="Play the slot machine"]').click()); await sleep(1500);
ok("the machine: three reels and what each line pays", (await scene()) === "slots" && (await page.$$("#cs .sl-reel")).length === 3 && (await page.$$("#cs .sl-pay")).length === 6 && (await page.$$eval("#cs .sl-pay b", (els) => els.map((e) => e.textContent).join(" "))) === "25 15 10 6 4 2" && /One coin a pull\. Three sevens are the jackpot: 25 coins\./.test(await text("#cs .cs-odds")) && (await page.$("#cs .cs-chip")) === null && (await page.$eval("#cs .cs-go", (e) => e.textContent)) === "Pull the lever: 1 coin");
await page.screenshot({ path: SH + "/6-slots.png" });
await rig({ rolls: [70, 72, 84] });
await page.evaluate(() => document.querySelector("#cs .cs-go").click()); await sleep(process.env.MOTION ? 3100 : 900);
ok("three bells pay 10 coins", /Three bells\. The machine pays you 10 coins\./i.test(await text("#cs .cs-result.won")) && /7 of 10 plays left today · you hold 20 coins/.test(await text("#cs .cs-foot")));
await page.screenshot({ path: SH + "/7-slots-won.png" });
await tryClick('.room-head [data-act="hall"]'); await sleep(1500);

// blackjack
await page.evaluate(() => document.querySelector('#world .mark[aria-label="Play blackjack"]').click()); await sleep(1500);
ok("the table, before a hand", (await scene()) === "blackjack" && (await page.$$("#cs .bj-card.back")).length === 4 && (await page.$eval("#cs .cs-go", (e) => e.textContent)) === "Deal: 1 coin");
await page.evaluate(() => document.querySelector('#cs .cs-chip[data-k="3"]').click()); await sleep(200);
await rig({ deck: ["9S", "KD", "2H", "6C", "TD", "9C"] });
await page.evaluate(() => document.querySelector("#cs .cs-go").click()); await sleep(900);
ok("dealt: two cards up, one of the dealer's face down, and hit, stand or double", /You · 11/i.test(await text("#cs #bj-table")) && (await page.$$("#cs .bj-card")).length === 4 && (await page.$$("#cs .bj-card.back")).length === 1 && (await page.$$eval("#cs .bj-acts .btn", (els) => els.map((e) => e.textContent).join("|"))) === "Hit|Stand|Double");
await page.screenshot({ path: SH + "/8-blackjack.png" });
await page.evaluate(() => document.querySelector('#cs [data-cs="double"]').click()); await sleep(900);
ok("doubled to 21 against a dealer who busts: 6 coins won", /Dealer · 25/i.test(await text("#cs #bj-table")) && /You · 21/i.test(await text("#cs #bj-table")) && /You win\. You won 6 coins\./i.test(await text("#cs .cs-result.won")) && /6 of 10 plays left today · you hold 26 coins/.test(await text("#cs .cs-foot")) && (await page.$eval("#cs .cs-go", (e) => e.textContent)) === "Deal again: 3 coins");
await page.screenshot({ path: SH + "/9-blackjack-won.png" });
await tryClick('.room-head [data-act="hall"]'); await sleep(1500);
ok("the purse at the top of the room has followed every play", /26 coins/.test(await page.evaluate(() => document.body.innerText.replace(/\s+/g, " "))));

// the ledger shows the casino's lines
await page.evaluate(() => document.querySelector("#world .spot-tap").click()); await sleep(1500);
const lines = await page.$$eval("#ledger .lg-list li", (els) => els.slice(0, 3).map((e) => e.innerText.replace(/\s+/g, " ")));
ok("the ledger reads the casino's plays like any other bet", (await scene()) === "betledger" && /^You Blackjack Staked 6 coins · 21 against the dealer’s 25\. Doubled\. .* EST WON 6$/i.test(lines[0]) && /^You Slot machine Staked 1 coin · Bell, Bell, Bell\. .* WON 9$/i.test(lines[1]) && /^You Roulette Staked 1 coin · Number 23\. The ball fell on 4 black\. .* LOST 1$/i.test(lines[2]));
if (!/Blackjack/.test(lines[0] || "")) console.log(lines);
await page.screenshot({ path: SH + "/10-ledger.png" });
await tryClick('.room-head [data-act="hall"]'); await sleep(1500);

// closed
await call("POST", "/api/host/settings", { bettingOpen: false }, host);
await page.reload({ waitUntil: "networkidle0" }); await sleep(2500);
if ((await page.$eval("#top-room", (el) => el.textContent)) !== "Betting room") { await walk("hall", "The hall"); await walk("betting", "Betting room"); }
ok("closed, the dealer says so and the tables offer nothing; the board and the ledger can still be read", /The casino is closed right now/.test(await page.evaluate(() => { const b = document.getElementById("npc-talk"); return b && !b.hidden ? b.innerText : ""; })) && (await page.$("#world .mark")) === null && !!(await page.$("#world .rank-wall")) && !!(await page.$("#world .spot-tap")));
ok("no script errors", page.errs.length === 0);
if (page.errs.length) console.log(page.errs);

// ---- the console ----
await call("POST", "/api/host/settings", { bettingOpen: true }, host);
const hp = await (await browser.createBrowserContext()).newPage();
hp.errs = []; hp.on("pageerror", (e) => hp.errs.push(e.message));
await hp.setViewport(phone);
await hp.setCookie({ name: "dp_host", value: host.Cookie.split("=")[1], url: BASE });
await hp.goto(BASE + "/host", { waitUntil: "networkidle0" }); await sleep(2500);
const act = await hp.$eval("#activity", (e) => e.innerText.replace(/\s+/g, " "));
ok("the console has the casino: open, the limits, what the house is up or down, and every player who has played", /THE CASINO/i.test(act) && /The casino is open\./.test(act) && /10 plays a day, of up to 3 coins/.test(act) && /1 coin a pull at the slot machine, whose jackpot is 25 coins/.test(act) && /26 plays so far\. The house is down 76 coins\./.test(act) && (await hp.$$("#activity [data-casino='close']")).length === 1 && !/Deals/.test(act));
if (!/26 plays so far/.test(act)) console.log(act.slice(act.indexOf("THE CASINO"), act.indexOf("THE CASINO") + 400));
await hp.evaluate(() => document.querySelector("#activity [data-casino]").closest(".night-box").scrollIntoView({ block: "start" })); await sleep(300);
await hp.screenshot({ path: SH + "/11-console.png" });
ok("no script errors on the console", hp.errs.length === 0);
await browser.close();
console.log(failed ? failed + " FAILED" : "ALL PASSED");
process.exit(failed ? 1 : 0);
