// Dark Post: game server.
// One Durable Object holds the whole season: invitations, player numbers,
// sealed bag choices, the opening-night reveal and the host's settings.

import { DurableObject } from "cloudflare:workers";

import { makePuzzle, sameAnswer, seedOf } from "./puzzles.js";
import "../public/ladder.js";
import "../public/maze.js";
import "../public/casino.js";
import "../public/forger.js";
import "../public/laser.js";
import "../public/hoard/engine.js";
import "../public/hundred/dict.js";
import "../public/hundred/engine.js";
import "./doors.js";
import { ZONES } from "./zones.js";
import * as TREASURY from "./treasury.js";
import { GOLD, RULES, clueText, dealClues, spareClue, shopClue, validThrows, settle } from "./vaults.js";

const SEATS = 16;
const BAG1_COINS = 5;
const BAG2_POT = 40;
const SEAT_COOKIE = "dp_seat";
const HOST_COOKIE = "dp_host";
const COOKIE_AGE = 60 * 60 * 24 * 120;
const MAX_LOGIN_FAILS = 5;
const RESIGNED = -1; // in the "out" column: gave up their place before playing, and watches
const WORD_LENGTH = 5;
const WORD_MAX_FAILS = 5; // wrong words from one address before that address waits
const WORD_WRONG_PER_HOUR = 40; // wrong words from everywhere before the door shuts for the hour
const WORD_AVOID = ["ASS", "FUC", "FUK", "SHI", "CUN", "DIC", "COC", "FAG", "NIG", "SEX", "TIT", "PIS", "CUM", "KKK", "NAZ", "RAP", "SLU", "WHO", "DAM", "HEL"];
const LOCK_MS = 15 * 60 * 1000;
// The same rules are in public/_headers for the files Cloudflare serves without the Worker.
const SECURITY_HEADERS = {
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' wss:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
};
const MESSAGE_MAX = 600;
// Nominations for the next season, from the front page: anyone can nominate anyone, themselves included.
const NOMINATE_TAGS = ["brilliant", "liar", "winner", "reader", "chaos", "dangerous"];
const NOMINATE_CONTACT = /^(?:[^\s@]+@[^\s@]+\.[^\s@]{2,}|@?[A-Za-z0-9._]{2,30})$/; // an email, or an Instagram handle with or without the @
const NOMINATE_PER_DAY = 10, NOMINATE_PER_HOUR = 300, NOMINATE_MAX = 10000;
const LAST_WORDS_MAX = 80; // a player who is out leaves one line, shown over their head for the rest of the game
const MESSAGE_GAP_MS = 700;
const AVATAR_LIMITS = { s: 6, h: 24, c: 9, g: 4, b: 5, m: 4, o: 9, t: 4, x: 9, e: 2, f: 2 };
const WORLD_ROOMS = ["hall", "arena", "puzzle", "betting", "studio", "sky", "dungeon", "gallery", "shop", "clock"];
// The three cells in the dungeon, as rectangles of its floor. public/world.js draws the same ones.
const CELLS = [[90, 162, 470, 462], [560, 162, 940, 462], [1030, 162, 1410, 462]];
const DAY_MS = 24 * 60 * 60 * 1000;
const LADDER = globalThis.LADDER;
const MAZE = globalThis.MAZE;
const CASINO = globalThis.DP_CASINO;
// Game 4, Ten Doors: the rules (src/doors.js; they are not in public/, and are never sent to a player's page).
// DOORS_GAME is the mark in a player's "out" column for going out here. DOORS_GRACE: seconds added to the lock
// puzzle's clock on the server, so that an answer sent in the last second is not lost to a slow network.
const DOORS = globalThis.DP_DOORS;
const DOORS_GAME = 4, DOORS_GRACE = 4;
// Game 5, Blackout: the mark for going out here, the map's side, what each player starts with, and what the count pays
const BO_GAME = 5, BO_SIZE = 10, BO_BEAMS = 10, BO_MIRRORS = 2, BO_PRIZES = [5, 3, 1], BO_OUT = 2;
// Game 6, Dragon Hoard: the rules live in public/hoard/engine.js, shared with the player's page
// names refused on the public board (matched inside the name, after undoing simple number-for-letter swaps)
const PUB_BLOCKED = ["fuck", "shit", "cunt", "nigg", "faggot", "whore", "hitler", "nazi", "porn", "pussy", "penis", "retard", "rapist", "gamemaster", "admin"];
// Dragon Hoard's order of merit: finishers by fewest nights (then hearts, then gold), everyone else by gold
const hdBetter = (a, b) => (a.done !== b.done ? (a.done ? -1 : 1) : a.done ? (a.nights || 0) - (b.nights || 0) || (b.hearts || 0) - (a.hearts || 0) || (b.total || 0) - (a.total || 0) : (b.total || 0) - (a.total || 0));
const HD_GAME = 6, HD_PRIZES = [5, 3, 1], HD_OUT = 2;
// Game 7, The Hundred, the final: the rules live in public/hundred/engine.js (globalThis.HX), shared with the player's page.
// The GM's password and clue, every trap and the machine's seed stay here; a player is sent only their own view.
const HU_GAME = 7;
// the practice words (public/hundred/game.js): every player may have seen them, so the real password may not be one of them
const HU_PRACTICE = new Set("MARIGOLD LANTERNS DIAMONDS HEDGEROW MIDNIGHT KEYSTONE BLACKOUT SAPPHIRE MOONBEAM FIREWORK GOLDFISH NOTEBOOK SUNLIGHT MOUNTAIN ELEPHANT CHAMPION UMBRELLA STARFISH SNOWBALL BIRTHDAY PAINTING DINOSAUR MAGNOLIA LAVENDER CINNAMON HORIZONS VELOCITY PASSPORT FOOTBALL SANDWICH WHISPERS CROSSBOW SKELETON HEADLINE KANGAROO MARATHON TERRACES PRISONER RAINDROP SEASHELL HAYSTACK BLUEBELL SPECTRUM TOMORROW CAMPFIRE ANTELOPE FLAMINGO SQUIRREL HEDGEHOG MONGOOSE REINDEER SEAHORSE MOSQUITO SCORPION TORTOISE PORPOISE BULLFROG STINGRAY BLUEBIRD PARAKEET STARLING WEREWOLF CHIPMUNK PLATYPUS DAFFODIL HYACINTH SYCAMORE HAWTHORN ROSEMARY TURMERIC MUSHROOM BROCCOLI CUCUMBER MEATBALL DOUGHNUT OMELETTE DUMPLING MEATLOAF LEMONADE ESPRESSO HONEYDEW TORTILLA MACARONI CARDAMOM GERANIUM HIBISCUS SNOWDROP SHAMROCK WETLANDS HILLSIDE FARMLAND WOODLAND VINEYARD HOSPITAL FORTRESS WINDMILL BUNGALOW BATHROOM BASEMENT DOORBELL CORRIDOR CUPBOARD BOOKCASE WARDROBE MATTRESS BARRACKS PHARMACY BOOKSHOP AQUARIUM BACKYARD SCISSORS TEASPOON ENVELOPE BACKPACK SUITCASE SLIPPERS SNEAKERS RAINCOAT OVERALLS MAGAZINE TEXTBOOK SHOELACE LIPSTICK CALENDAR TWEEZERS CHAINSAW CATAPULT CONFETTI BALLOONS POSTCARD LUNCHBOX BOOKMARK SWIMSUIT NECKLACE BRACELET EARRINGS AMETHYST PLATINUM TITANIUM CONCRETE CHARCOAL BLIZZARD SUNSHINE ASTEROID WILDFIRE DOWNPOUR RAINFALL TWILIGHT DAYBREAK FEBRUARY NOVEMBER THURSDAY FESTIVAL CARNIVAL VACATION LIFETIME CEREMONY BASEBALL SWIMMING HANDBALL LACROSSE SOFTBALL CHECKERS DOMINOES CHARADES CLARINET BAGPIPES MANDOLIN TROMBONE SYMPHONY PORTRAIT MUSICIAN MAGICIAN STRANGER TEENAGER GARDENER ENGINEER MECHANIC REPORTER CHILDREN DAUGHTER GRANDSON PRINCESS SPRINTER SORCERER DIPLOMAT INVENTOR COMEDIAN SHOULDER FOREHEAD BACKBONE KINDNESS PATIENCE STRENGTH JEALOUSY PLEASURE SYMPATHY SURPRISE LAUGHTER APPLAUSE FOOTSTEP BIRDSONG TRIANGLE CYLINDER PENTAGON FRACTION EQUATION GEOMETRY DIAMETER ADDITION THOUSAND FOURTEEN EIGHTEEN MOMENTUM FRICTION PRESSURE ELECTRON COMPUTER KEYBOARD INTERNET SOFTWARE DATABASE HARDWARE ELEVATOR AIRPLANE CARRIAGE MONORAIL SAILBOAT TRICYCLE AARDVARK ANTEATER DORMOUSE MARMOSET PANGOLIN STALLION TERRAPIN PALOMINO LONGHORN SHEEPDOG COCKATOO WOODCOCK SONGBIRD PHEASANT TERMITES HONEYBEE BLOWFISH BARNACLE MINOTAUR BOGEYMAN BASILISK FOXGLOVE GARDENIA LARKSPUR CLEMATIS CAMELLIA PRIMROSE WISTERIA MAHOGANY CHESTNUT MULBERRY PLANTAIN TARRAGON MARJORAM ALLSPICE ZUCCHINI EGGPLANT SCALLION PARSNIPS POTATOES BEETROOT SHALLOTS CHICKPEA PANCAKES BISCUITS SAUSAGES BAGUETTE FLAPJACK CROUTONS HAZELNUT BROWNIES CUPCAKES MARZIPAN LOLLIPOP LICORICE TRUFFLES SMOOTHIE COCKTAIL PARKLAND LOWLANDS HIGHLAND BADLANDS HEADLAND FOOTHILL CREVASSE PLATEAUS GLACIERS RIVERBED SEASHORE HILLTOPS BALLROOM PLAYROOM SHOWROOM STAIRWAY SKYLIGHT DUNGEONS DOORSTEP CHIMNEYS DRIVEWAY WORKSHOP PAVILION TEAHOUSE ARMCHAIR RECLINER BARSTOOL CABINETS BOUTIQUE PAWNSHOP PENKNIFE CLIPPERS COLANDER SAUCEPAN MATCHBOX CARDIGAN OVERCOAT PULLOVER TROUSERS JUMPSUIT LEGGINGS BATHROBE SOMBRERO MOCCASIN STILETTO SNOWSHOE TOMAHAWK BLOWPIPE SCIMITAR PAMPHLET BROCHURE HANDBOOK COOKBOOK YEARBOOK CONTRACT PETITION PINWHEEL DOORKNOB BLANKETS EMERALDS PENDANTS BROOCHES TUNGSTEN CHROMIUM CERAMICS CORDUROY CASHMERE CERULEAN BURGUNDY HEATWAVE OVERCAST GALAXIES SUNSPOTS FLOODING MUDSLIDE HEADLAMP LAMPPOST GASLIGHT SOLSTICE DECEMBER SATURDAY DAYLIGHT WEEKENDS YULETIDE HOLIDAYS CONCERTS REUNIONS BANQUETS PREMIERE JAMBOREE AUCTIONS KICKBALL CANOEING KAYAKING CLIMBING JOUSTING SCRABBLE LEAPFROG ROUNDERS SKITTLES TOBOGGAN DULCIMER RECORDER TAPESTRY FRESCOES ETCHINGS CONCERTO SERENADE MELODIES NOCTURNE OVERTURE RHAPSODY MADRIGAL FLAMENCO DIRECTOR FARMHAND MERCHANT NOVELIST OPTICIAN SALESMAN SCULPTOR SHEPHERD WATCHMAN COMPOSER SIBLINGS ANCESTOR ARCHDUKE SMUGGLER WANDERER EXPLORER NEWCOMER OPTIMIST BACHELOR CUSTOMER RESIDENT GUARDIAN INTRUDER EYEBROWS KNUCKLES NOSTRILS FOREARMS TOENAILS KNEECAPS EARLOBES FONDNESS CALMNESS GLADNESS SUSPENSE EUPHORIA FAIRNESS HUMILITY PRUDENCE GOODNESS BOLDNESS RUSTLING RUMBLING CHIRPING DRUMBEAT GIGGLING KNOCKING RINGTONE QUADRANT PARABOLA VARIABLE INTEGERS DIVISION MULTIPLY SUBTRACT CALCULUS EXPONENT CRESCENT POLYGONS PYRAMIDS THIRTEEN NINETEEN PARTICLE NEUTRONS PENDULUM NEUTRINO ROBOTICS FIREWALL JOYSTICK TURBINES ZEPPELIN JETLINER SEAPLANE UNICYCLE RICKSHAW LIFEBOAT LONGBOAT MOTORCAR AIRCRAFT CAPYBARA NUTHATCH SILKWORM LIONFISH BEGONIAS PETUNIAS ROSEBUDS SEEDLING BRAMBLES CONIFERS TAMARIND APRICOTS COCONUTS PORRIDGE PRETZELS PARMESAN BURRITOS TYPHOONS CYCLONES MONSOONS SANDBANK".split(" ")); // every practice word, so none can be the real password
const BO_DIRS = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
// the Blackout shop: what each item costs, and how many one player may buy
const BO_SHOP = { beam: { price: 5, max: 2 }, mirror: { price: 10, max: 1 }, range: { price: 10, max: 2 } };
// the GM's tester seat starts with these test coins, enough to buy the whole shop
const BO_TEST_COINS = 40;
// the number of the GM's own player seat: past every real seat, so it never takes one
const BO_TESTER_N = 99;
// a move the rules do not allow right now: the page is told why, and nothing changes
class DoorsRefusal extends Error {}
// the server's own dice: nothing a page could predict
function doorsRand() { const x = new Uint32Array(1); crypto.getRandomValues(x); return x[0] / 4294967296; }
function doorsHex(bytes) { const x = new Uint8Array(bytes); crypto.getRandomValues(x); return Array.from(x, (b) => b.toString(16).padStart(2, "0")).join(""); }
// A bet on your own score in The Ladder: what one coin pays when placed in stage 1, 2, 3 and 4, and the most a player may stake.
const BET_PAYS = [5, 4, 3, 2];
const BET_MAX = 3;
// A coin on someone else's duel: the stake, what a right pick returns, and how many such bets a player may place in a stage.
const DUEL_BET = { stake: 1, pays: 2, perStage: 3 };
// The treasury: what every seated player is paid when it opens, and how many times one player may try the passcode.
const TREASURY_PAY = 5;
const TREASURY_BUY = 3; // coins to have your own wiring puzzle solved for you
const TREASURY_TRIES = 3;
const GAME_DAY_STARTS_UTC_MS = 5 * 60 * 60 * 1000; // midnight EST is 05:00 UTC
const PUZZLE_TRIES = 3;
const PUZZLE_REWARD = 1;
// AI among us pays more than a daily puzzle; The Forger pays up to 5; The Laser Vault's three vaults and bonus up to 21
const PUZZLE_REWARDS = { truth: 5, forger: 5, laser: LASER.LEVELS.reduce((a, l) => a + l.tiers[0][1], 0) + LASER.BONUS };
const FORGER = globalThis.FORGER;
// Game 2, The Labyrinth: traps a player buys now and sets in their own zone of the maze later.
// The price list lives here so the shop cannot be talked into a cheaper trap.
const TRAPS = { glue: 3, pit: 4, fog: 5, spin: 5, decoy: 6, door: 8 };
const MAZE_DEALS = 12; // how many times a player may ask for a different layout for their zone
// The GM builds the last zone of the maze and buys nothing: two of every trap are there to set.
const GM_TRAPS = Object.keys(TRAPS).flatMap((k) => [k, k]);
// Game 2 ends when the GM says: the three fastest through the whole maze win these coins, and the last three in the
// order of the race are out of the game. RACE_GAME is the mark in a player's "out" column for going out here.
const RACE_PRIZES = [5, 3, 1], RACE_OUT = 3, RACE_GAME = 2;
// Game 3, The Heist, is played in four teams. They are dealt from the Labyrinth's order (see heistTeams).
const HEIST_TEAMS = 4;
// The GM's own pick for The Heist, Teams A to D. Used while all twelve are still in; otherwise the snake draft below.
const HEIST_TEAMS_GM = [[3, 5, 6], [16, 7, 13], [15, 2, 12], [8, 9, 1]];
const HEIST_TEAMS_GM_V = "gm-1";
// How The Heist is played. Three rounds; in each, every player opens one vault (the server rolls what is inside, one
// equally likely result from the vault's list) and splits the find between their crew's bag and their own pocket.
// Players are only ever shown each vault's range, never these lists. At the count the two heaviest bags escape and the
// first crew's three biggest givers win 5, 3 and 1 coins. The crews ranked 3rd and 4th are caught together: the fullest
// pocket is arrested, the other five pay a secret bribe from their pocket and the smallest bribe is eliminated. In a tie
// the player with more coins is safe. Everyone who gets out turns what is left in their pocket into coins, 3 for 1.
// HEIST_GAME is the mark in a player's "out" column for going out here.
const HEIST_ROUNDS = 3, HEIST_RATE = 3, HEIST_BONUS = [5, 3, 1], HEIST_GAME = 3;
// The GM's verdicts on Game 3, from reading the four team chats against every round (5 Dec 2026). "liar": told the crew
// one thing and did another; "truth": every report matched. Filled in once; the GM can change any of them in the console.
//   P3 said blue paid 4 (found 8) · P5 said put 2 in (put 1) · P6 said red paid 10 (found 15)
//   P8 said green paid 4 and 5 (found 6 and 6), and red empty (opened blue, found 4, kept all) · P1 said blue paid 2 (found 3)
const HEIST_MARKS = { 3: "liar", 5: "liar", 6: "liar", 8: "liar", 1: "liar", 16: "truth", 7: "truth", 13: "truth", 9: "truth", 15: "truth", 2: "truth", 12: "truth" };
const HEIST_VAULTS = { G: [0, 3, 3, 3, 3, 3, 3, 3, 3, 6], B: [0, 2, 3, 4, 5, 6, 8, 10], R: [0, 0, 0, 0, 0, 12, 15, 18] };
// the GM's first line in every team's group chat, written once when the chats open
const TEAM_CHAT_HELLO = "Group chat is now enabled for your team. Happy strategising!";
// The Game Master's zone as designed (tools/gm_zone.js): ten squares by ten where every player's is six, the way out
// in the corner below the way in, the true way 38 squares long, and all twelve traps set. The GM may change it.
const GM_ZONE = {
  g: "0000000010101010100010111011100000101000011010101100111110001001001101001110100011100011100000100000@90",
  t: [{ r: 5, c: 9, k: "decoy" }, { r: 0, c: 9, k: "decoy" }, { r: 1, c: 1, k: "glue" }, { r: 0, c: 7, k: "pit" }, { r: 4, c: 7, k: "fog" }, { r: 9, c: 8, k: "spin" },
    { r: 7, c: 0, k: "door" }, { r: 6, c: 5, k: "door" }, { r: 5, c: 0, k: "fog" }, { r: 1, c: 5, k: "pit" }, { r: 3, c: 2, k: "spin" }, { r: 7, c: 5, k: "glue" }],
};
const gmDesign = () => ({ g: GM_ZONE.g, first: GM_ZONE.g, t: GM_ZONE.t.map((t) => ({ r: t.r, c: t.c, k: t.k })), made: Date.now(), at: 0, deals: 0 });
const TRAPS_MAX = 40; // no real limit: coins are the limit. This only stops a runaway list.
const rewardOf = (p) => PUZZLE_REWARDS[p.type] || PUZZLE_REWARD;
// A deal: each player stakes this many coins and seals Cooperate (c) or Betray (b).
// The table gives what each one gains or loses, first player then second.
const DEAL_STAKE = 2;
const DEAL_PAY = { cc: [1, 1], cb: [-2, 2], bc: [2, -2], bb: [-1, -1] };
const WORLD_MAX = 2000;
const GM = 0; // the Gamemaster's number in messages
// what every player was told when the way out of a zone became the builder's to place
const WAY_OUT_NOTE = "New in the maze workshop: you can now move the way OUT of your zone. Open the workshop, tap WAY OUT, then tap any marked square on the edge. It no longer has to run left to right, so runners will not know which side to head for. Your zone keeps its way out on the right until you move it.";
const NEXT_NAME = "The first game"; // what the clock calls the round after the bags, until the GM names it

const DEFAULT_LETTER = {
  kicker: "Dark Post",
  headline: "You have been chosen.",
  body: [
    "Your name appears in the will of A. Crane, along with fifteen others. He left the line for his heir blank. Whoever passes his test will inherit his entire estate, valued at $100 million.",
    "I will send a car for you at dusk. If you accept, get in.",
    "Bring nothing. Tell no one.",
  ].join("\n\n"),
  closing: "Doors open {opens}. Reply by {reply}.",
  signature: "—GM",
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Personal links were how players came in at first. Now there is one address for everyone and each
    // player types their own word, so an old link only leads to the front page.
    if (url.pathname.startsWith("/i/")) {
      return new Response(null, { status: 302, headers: { Location: new URL("/", url).toString(), "Cache-Control": "no-store", ...SECURITY_HEADERS } });
    }

    // Dragon Hoard for everyone: a short address for the public page
    if (url.pathname === "/dragon" || url.pathname === "/dragon/") {
      return new Response(null, { status: 302, headers: { Location: new URL("/hoard/?play=1", url).toString(), "Cache-Control": "no-store", ...SECURITY_HEADERS } });
    }
    // The public game lives in its own game object, apart from the season, so strangers never reach the season's
    // data and a rush of them cannot slow the season down. Its admin route is only for the GM console, from inside.
    if (url.pathname === "/api/pub/admin") return new Response("Not found", { status: 404, headers: SECURITY_HEADERS });
    if (url.pathname.startsWith("/api/pub/")) {
      const stub = env.GAME.get(env.GAME.idFromName("public-hoard"));
      return stub.fetch(request);
    }

    if (url.pathname.startsWith("/api/")) {
      const stub = env.GAME.get(env.GAME.idFromName("season-1"));
      return stub.fetch(request);
    }

    return env.ASSETS.fetch(request);
  },
};

export class Game extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS invites (
      token TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'invited',
      number INTEGER,
      bag INTEGER,
      coins INTEGER,
      created_at INTEGER,
      opened_at INTEGER,
      responded_at INTEGER,
      entered_at INTEGER,
      sealed_at INTEGER,
      seen_reveal INTEGER NOT NULL DEFAULT 0
    )`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS host_sessions (id TEXT PRIMARY KEY, created_at INTEGER)`);
    // Added after the first release: a portrait for each player, and the rooms' messages.
    const columns = this.sql.exec(`PRAGMA table_info(invites)`).toArray().map((c) => c.name);
    if (!columns.includes("avatar")) this.sql.exec(`ALTER TABLE invites ADD COLUMN avatar TEXT`);
    // the tester column must exist before the first query below that reads it (a brand-new database, such as the
    // public game's, would otherwise fail on its first request)
    if (!columns.includes("tester")) { this.sql.exec(`ALTER TABLE invites ADD COLUMN tester INTEGER NOT NULL DEFAULT 0`); columns.push("tester"); }
    this.sql.exec(`CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room TEXT NOT NULL,
      from_n INTEGER NOT NULL,
      to_n INTEGER,
      parent INTEGER,
      body TEXT NOT NULL,
      at INTEGER NOT NULL,
      removed INTEGER NOT NULL DEFAULT 0
    )`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS messages_room ON messages (room, id)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS reads (
      who TEXT NOT NULL,
      key TEXT NOT NULL,
      last_id INTEGER NOT NULL,
      PRIMARY KEY (who, key)
    )`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS places (number INTEGER PRIMARY KEY, room TEXT NOT NULL, x REAL NOT NULL, y REAL NOT NULL, at INTEGER NOT NULL)`);
    // Coins won or lost after the bags (puzzles, deals), kept apart from the bag's own payout.
    if (!columns.includes("extra")) this.sql.exec(`ALTER TABLE invites ADD COLUMN extra INTEGER NOT NULL DEFAULT 0`);
    // Who was standing in the cell when a thing was said there. Only they may read it.
    const messageColumns = this.sql.exec(`PRAGMA table_info(messages)`).toArray().map((c) => c.name);
    if (!messageColumns.includes("heard")) this.sql.exec(`ALTER TABLE messages ADD COLUMN heard TEXT`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS puzzle_tries (number INTEGER NOT NULL, day INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0, solved INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (number, day))`);
    // News every player is told about, shown behind the bell. So far: a player solved the day's puzzle.
    this.sql.exec(`CREATE TABLE IF NOT EXISTS notices (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, n INTEGER NOT NULL, day INTEGER NOT NULL, at INTEGER NOT NULL)`);
    // what players think of Dark Post: one review each (stars out of 5, and a message), which they can change
    this.sql.exec(`CREATE TABLE IF NOT EXISTS reviews (n INTEGER PRIMARY KEY, stars INTEGER NOT NULL, body TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL, first INTEGER NOT NULL, edits INTEGER NOT NULL DEFAULT 0)`);
    // nominations for next season, sent from the front page by anyone. Only the GM reads them. The sender's address is
    // kept only as a salted hash, to stop one person flooding it; a player who nominates is known by their number.
    this.sql.exec(`CREATE TABLE IF NOT EXISTS nominations (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, name TEXT NOT NULL, contact TEXT NOT NULL, tag TEXT NOT NULL DEFAULT '', why TEXT NOT NULL DEFAULT '', self INTEGER NOT NULL DEFAULT 0, from_name TEXT NOT NULL DEFAULT '', from_n INTEGER, who TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'new')`);
    // The puzzle can be held: it then stays the same until the GM releases it, instead of changing at midnight.
    // Decided once, the first time this code runs. A game that already has players starts held, because the GM
    // asked on 24 Nov 2026 that the puzzle in play stays until he says so. A new game starts with the daily change.
    if (this.get("puzzle_hold", "") === "") {
      const playing = this.sql.exec(`SELECT COUNT(*) AS n FROM invites WHERE status = 'accepted' AND tester = 0`).one().n > 0;
      if (playing) this.set("puzzle_held_day", String(this.today()));
      this.set("puzzle_hold", playing ? "1" : "0");
    }
    // Decided once, 25 Nov 2026: the second puzzle (three sums) was replaced by the six keys while it was in
    // play and before anyone had solved it. Tries spent on the old one are handed back, so everyone starts
    // the new one with three. A player who had already solved it keeps that.
    if (this.get("puzzle_keys_swap", "") === "") {
      this.sql.exec(`DELETE FROM puzzle_tries WHERE day = ? AND solved = 0`, this.puzzleDay());
      this.set("puzzle_keys_swap", "1");
    }
    this.sql.exec(`CREATE TABLE IF NOT EXISTS deals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      day INTEGER NOT NULL,
      a INTEGER NOT NULL,
      b INTEGER NOT NULL,
      a_choice TEXT NOT NULL,
      b_choice TEXT,
      a_net INTEGER,
      b_net INTEGER,
      status TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      settled_at INTEGER
    )`);
    // The casino: every spin, pull and hand. A hand of blackjack is 'open' until it is played out.
    this.sql.exec(`CREATE TABLE IF NOT EXISTS casino_plays (id INTEGER PRIMARY KEY AUTOINCREMENT, number INTEGER NOT NULL, day INTEGER NOT NULL, game TEXT NOT NULL, stake INTEGER NOT NULL, paid INTEGER NOT NULL DEFAULT 0, what TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'done', at INTEGER NOT NULL)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS doorlog (id INTEGER PRIMARY KEY AUTOINCREMENT, number INTEGER NOT NULL, cell INTEGER NOT NULL, at INTEGER NOT NULL)`);
    // Night 1 and after: who is out, and what each player holds and did on the night being played.
    if (!columns.includes("out")) this.sql.exec(`ALTER TABLE invites ADD COLUMN out INTEGER NOT NULL DEFAULT 0`);
    // Decided once, 30 Nov 2026: the betting room became a casino. Its tables no longer take deals between two
    // players. An offer that was still waiting for an answer goes back to the player who made it.
    if (this.get("deals_closed", "") === "") {
      for (const d of this.sql.exec(`SELECT id, a FROM deals WHERE status = 'open'`).toArray()) {
        this.sql.exec(`UPDATE invites SET extra = extra + ? WHERE number = ? AND status = 'accepted'`, DEAL_STAKE, d.a);
        this.sql.exec(`UPDATE deals SET status = 'expired', settled_at = ? WHERE id = ?`, Date.now(), d.id);
      }
      this.set("deals_closed", "1");
    }
    // One address for everyone: each player signs in with a word of five letters instead of a personal link.
    if (!columns.includes("code")) this.sql.exec(`ALTER TABLE invites ADD COLUMN code TEXT`);
    // After the tour each player is asked once: play for the whole week, or give up the place and watch.
    if (!columns.includes("committed")) this.sql.exec(`ALTER TABLE invites ADD COLUMN committed INTEGER NOT NULL DEFAULT 0`);
    // the GM's own test seat: a real seat, left out of every list the players see
    if (!columns.includes("tester")) this.sql.exec(`ALTER TABLE invites ADD COLUMN tester INTEGER NOT NULL DEFAULT 0`);
    for (const row of this.sql.exec(`SELECT token FROM invites WHERE code IS NULL OR code = ''`).toArray()) {
      this.sql.exec(`UPDATE invites SET code = ? WHERE token = ?`, this.newWord(), row.token);
    }
    this.sql.exec(`CREATE TABLE IF NOT EXISTS night_plays (
      number INTEGER PRIMARY KEY,
      clue INTEGER NOT NULL,
      bought INTEGER,
      a INTEGER,
      b INTEGER,
      throws TEXT,
      opened_at INTEGER,
      seen INTEGER NOT NULL DEFAULT 0
    )`);
    // The Ladder: what each player has sealed for a stage, and what they have been shown.
    this.sql.exec(`CREATE TABLE IF NOT EXISTS ladder_seals (number INTEGER NOT NULL, stage INTEGER NOT NULL, plays TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (number, stage))`);
    // a piece of news can name a second player: the two who have dueled, or the one being waited on
    try { this.sql.exec(`ALTER TABLE notices ADD COLUMN m INTEGER NOT NULL DEFAULT 0`); } catch (e) {}
    // The treasury: which characters of the passcode a player has earned, their unfinished grids, and their tries at the door.
    this.sql.exec(`CREATE TABLE IF NOT EXISTS treasury_known (number INTEGER NOT NULL, slot INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (number, slot))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS treasury_work (number INTEGER NOT NULL, slot INTEGER NOT NULL, cells TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (number, slot))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS treasury_tries (id INTEGER PRIMARY KEY AUTOINCREMENT, number INTEGER NOT NULL, guess TEXT NOT NULL, at INTEGER NOT NULL)`);
    // A coin on a duel between two other players. status: open, won, lost, level.
    this.sql.exec(`CREATE TABLE IF NOT EXISTS duel_bets (id INTEGER PRIMARY KEY AUTOINCREMENT, number INTEGER NOT NULL, stage INTEGER NOT NULL, a INTEGER NOT NULL, b INTEGER NOT NULL, pick INTEGER NOT NULL, stake INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open', paid INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL)`);
    // A player's one bet on their own final score in The Ladder.
    this.sql.exec(`CREATE TABLE IF NOT EXISTS ladder_bets (number INTEGER PRIMARY KEY, score INTEGER NOT NULL, stake INTEGER NOT NULL, stage INTEGER NOT NULL, mult INTEGER NOT NULL, paid INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS ladder_players (number INTEGER PRIMARY KEY, seen_stage INTEGER NOT NULL DEFAULT 0, seen INTEGER NOT NULL DEFAULT 0)`);
    // Decided once, 25 Nov 2026: stage 1 of the first game of The Ladder, started with no closing time,
    // closes at 9 PM Eastern that evening. The GM can change or remove the time from the console.
    if (this.get("stage1_close_9pm", "") === "") {
      this.set("stage1_close_9pm", "1");
      const night = this.night();
      const at = Date.parse("2026-11-26T02:00:00.000Z");
      if (night && night.game === "ladder" && night.status === "open" && night.stage === 1 && !night.endsAt && Date.now() < at) {
        this.set("night", JSON.stringify({ ...night, endsAt: new Date(at).toISOString() }));
        ctx.storage.setAlarm(at + 2000);
      }
    }
    // Decided once, 30 Nov 2026: a builder may now move the way out of their zone, so that it is not always on the
    // right. The GM asked that every player be told. A notice from the GM goes on the board, which rings each
    // player's bell, if a game is being played and the mazes can still be changed. A new game is told nothing.
    if (this.get("note_way_out", "") === "") {
      this.set("note_way_out", "1");
      const playing = this.sql.exec(`SELECT COUNT(*) AS n FROM invites WHERE status = 'accepted' AND tester = 0`).one().n > 0;
      if (playing && this.mazeOpen() && !this.mazeLocked()) {
        this.sql.exec(`INSERT INTO messages (room, from_n, to_n, parent, body, at) VALUES ('board', ?, NULL, NULL, ?, ?)`, GM, WAY_OUT_NOTE, Date.now());
      }
    }
    // Decided once, 1 Dec 2026: the GM asked for his zone to be designed for him, larger and harder than the rest.
    // The designed zone takes the place of whatever stood there, which is kept aside (maze:0:before) and not thrown
    // away. If a race course is already set down, nothing is touched: runners may be on it.
    if (this.get("gm_zone_big", "") === "" && !this.raceCourse()) {
      this.set("gm_zone_big", "1");
      const old = this.get("maze:0", "");
      if (old) { this.set("maze:0:before", old); this.set("maze:0", JSON.stringify(gmDesign())); }
    }
    this.ctx = ctx;
    this.lastPost = new Map();
    this.lastTouch = new Map(); // when each player's last-active time was last written down
  }

  // Woken at a stage's closing time, so it closes on time even when nobody has the game open.
  async alarm() {
    this.maybeEndNight();
  }

  // ---------- small helpers ----------

  get(key, fallback = null) {
    const rows = this.sql.exec(`SELECT value FROM settings WHERE key = ?`, key).toArray();
    return rows.length ? rows[0].value : fallback;
  }

  set(key, value) {
    this.sql.exec(
      `INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      key,
      String(value),
    );
  }

  letter() {
    const saved = this.get("letter");
    if (!saved) return { ...DEFAULT_LETTER };
    try {
      return { ...DEFAULT_LETTER, ...JSON.parse(saved) };
    } catch {
      return { ...DEFAULT_LETTER };
    }
  }

  phase() {
    return this.get("phase", "open");
  }

  showChoices() {
    return this.get("show_choices", "1") === "1";
  }

  // Five random letters. Not a dictionary word: sixteen real words can be guessed, sixteen of these cannot.
  newWord() {
    for (;;) {
      let word = "";
      for (let i = 0; i < WORD_LENGTH; i++) word += "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[randomInt(26)];
      if (WORD_AVOID.some((bad) => word.includes(bad))) continue;
      if (!this.sql.exec(`SELECT 1 FROM invites WHERE code = ?`, word).toArray().length) return word;
    }
  }

  // Asked once, on first reaching the hall: play for the week, or resign the place and watch.
  async commit(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    if (inv.committed || inv.out) return json({ error: "You have already answered." }, 409);
    const body = await readJson(request);
    if (body.play !== true && body.play !== false) return json({ error: "Choose to play or to resign." }, 400);
    this.sql.exec(`UPDATE invites SET committed = 1, out = ? WHERE token = ?`, body.play ? 0 : RESIGNED, inv.token);
    this.broadcast({ t: "news" });
    return json({ ok: true, playing: body.play });
  }

  // A player types their word on the front page. A right word puts their seat on this device.
  async claim(request, url) {
    const body = await readJson(request);
    const word = String(body.word || "").toUpperCase().replace(/[^A-Z]/g, "");
    const who = (request.headers.get("CF-Connecting-IP") || "local").replace(/[^0-9A-Fa-f:.]/g, "").slice(0, 45) || "local";
    const failsKey = "word_fails:" + who, lockKey = "word_locked_until:" + who;
    const hourKey = "word_wrong:" + Math.floor(Date.now() / 3600000);
    if (Date.now() < Number(this.get(lockKey, "0"))) return json({ error: "Too many wrong words. Wait fifteen minutes and try again." }, 429);
    // Guessing from many addresses at once: stop taking words for the rest of the hour.
    if (Number(this.get(hourKey, "0")) >= WORD_WRONG_PER_HOUR) return json({ error: "The door is shut for a little while. Try again within the hour." }, 429);
    const rows = word.length === WORD_LENGTH ? this.sql.exec(`SELECT token FROM invites WHERE code = ?`, word).toArray() : [];
    if (!rows.length) {
      const fails = Number(this.get(failsKey, "0")) + 1;
      this.set(hourKey, Number(this.get(hourKey, "0")) + 1);
      if (fails >= WORD_MAX_FAILS) {
        this.set(failsKey, 0);
        this.set(lockKey, Date.now() + LOCK_MS);
      } else {
        this.set(failsKey, fails);
      }
      return json({ error: "That is not a word I gave anyone." }, 401);
    }
    this.set(failsKey, 0);
    return json({ ok: true }, 200, { "Set-Cookie": cookie(SEAT_COOKIE, rows[0].token, COOKIE_AGE, url) });
  }

  seat(request) {
    const token =
      cleanToken(request.headers.get("X-Seat") || "") ||
      cleanToken(new URL(request.url).searchParams.get("s") || "") ||
      cleanToken(readCookie(request, SEAT_COOKIE));
    if (!token) return null;
    const rows = this.sql.exec(`SELECT * FROM invites WHERE token = ?`, token).toArray();
    return rows.length ? rows[0] : null;
  }

  inviteByToken(token) {
    const rows = this.sql.exec(`SELECT * FROM invites WHERE token = ?`, cleanToken(token)).toArray();
    return rows.length ? rows[0] : null;
  }

  acceptedCount() {
    return this.sql.exec(`SELECT COUNT(*) AS n FROM invites WHERE status = 'accepted' AND tester = 0`).one().n;
  }

  hostAuthed(request) {
    const id = readCookie(request, HOST_COOKIE);
    if (!id) return false;
    return this.sql.exec(`SELECT id FROM host_sessions WHERE id = ?`, id).toArray().length > 0;
  }

  // If the host asked for it, the bags open by themselves at the opening time.
  maybeAutoReveal() {
    if (this.phase() !== "open" || this.get("auto_open", "0") !== "1") return;
    const at = Date.parse(this.get("opens_at", "") || "");
    if (!Number.isNaN(at) && Date.now() >= at) this.doReveal();
  }

  // ---------- routing ----------

  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;
    try {
      // Take the whole body in now, so a route that ignores it leaves nothing unread behind.
      if (method === "POST") {
        const text = await request.text();
        request = new Request(request.url, { method, headers: request.headers, body: text });
      }
      if (path.startsWith("/api/pub/")) return this.pubRoute(request, path, method);
      this.maybeAutoReveal();
      this.maybeEndNight();

      if (path === "/api/me" && method === "GET") return this.me(request);
      if (path === "/api/respond" && method === "POST") return this.respond(request);
      if (path === "/api/enter" && method === "POST") return this.enter(request);
      if (path === "/api/seal" && method === "POST") return this.seal(request);
      if (path === "/api/seen" && method === "POST") return this.seen(request);
      if (path === "/api/avatar" && method === "POST") return this.saveAvatar(request);
      if (path === "/api/hall" && method === "GET") return this.hall(request);
      if (path === "/api/live") return this.live(request);
      if (path === "/api/move" && method === "POST") return this.move(request);
      if (path === "/api/messages" && method === "GET") return this.readMessages(request, url);
      if (path === "/api/messages" && method === "POST") return this.postMessage(request);
      if (path === "/api/puzzle" && method === "GET") return this.puzzle(request);
      if (path === "/api/puzzle" && method === "POST") return this.puzzleAnswer(request);
      if (path === "/api/puzzle/weigh" && method === "POST") return this.forgerWeigh(request);
      if (path === "/api/puzzle/laser" && method === "POST") return this.laserFire(request);
      if (path === "/api/puzzle/crack" && method === "POST") return this.laserCrack(request);
      if (path === "/api/notices/seen" && method === "POST") return this.noticesSeen(request);
      if (path === "/api/review" && method === "POST") return this.saveReview(request);
      if (path === "/api/bell/seen" && method === "POST") return this.bellSeen(request);
      if (path === "/api/heard" && method === "POST") return this.heardSave(request);
      if (path === "/api/clock/solve" && method === "POST") return this.clockSolve(request);
      if (path === "/api/deals" && method === "GET") return this.deals(request);
      if (path === "/api/deal" && method === "POST") return this.dealOffer(request);
      if (path === "/api/deal/answer" && method === "POST") return this.dealAnswer(request);
      if (path === "/api/doorlog" && method === "GET") return this.doorLog(request);
      if (path === "/api/night" && method === "GET") return this.nightGet(request);
      if (path === "/api/night/buy" && method === "POST") return this.nightBuy(request);
      if (path === "/api/night/open" && method === "POST") return this.nightOpen(request);
      if (path === "/api/night/seen" && method === "POST") return this.nightSeen(request);
      if (path === "/api/night/seal" && method === "POST") return this.ladderSeal(request);
      if (path === "/api/bet" && method === "GET") return this.betGet(request);
      if (path === "/api/bet" && method === "POST") return this.betPlace(request);
      if (path === "/api/bet/duel" && method === "POST") return this.duelBetPlace(request);
      if (path === "/api/bets/ledger" && method === "GET") return this.betLedger(request);
      if (path === "/api/casino" && method === "GET") return this.casinoGet(request);
      if (path === "/api/casino/roulette" && method === "POST") return this.casinoRoulette(request);
      if (path === "/api/casino/slots" && method === "POST") return this.casinoSlots(request);
      if (path === "/api/casino/blackjack" && method === "POST") return this.casinoBlackjack(request);
      if (path === "/api/treasury" && method === "GET") return this.treasuryGet(request);
      if (path === "/api/treasury/puzzle" && method === "GET") return this.treasuryPuzzle(request, url);
      if (path === "/api/treasury/work" && method === "POST") return this.treasuryWork(request);
      if (path === "/api/treasury/solve" && method === "POST") return this.treasurySolve(request);
      if (path === "/api/treasury/help" && method === "POST") return this.treasuryHelp(request);
      if (path === "/api/treasury/buy" && method === "POST") return this.treasuryBuy(request);
      if (path === "/api/traps/buy" && method === "POST") return this.trapsBuy(request);
      if (path === "/api/traps/return" && method === "POST") return this.trapsReturn(request);
      if (path === "/api/lastwords" && method === "POST") return this.lastWordsSave(request);
      if (path === "/api/maze" && method === "GET") return this.mazeGet(request);
      if (path === "/api/maze" && method === "POST") return this.mazeSave(request);
      if (path === "/api/maze/new" && method === "POST") return this.mazeNew(request);
      if (path === "/api/race" && method === "GET") return this.raceGet(request);
      if (path === "/api/doors" && method === "GET") return this.doorsGet(request);
      if (path === "/api/doors/act" && method === "POST") return this.doorsAct(request);
      if (path === "/api/blackout" && method === "GET") return this.blackoutGet(request);
      if (path === "/api/blackout/act" && method === "POST") return this.blackoutAct(request);
      if (path === "/api/blackout/practice" && method === "POST") return this.blackoutPracticeNote(request);
      if (path === "/api/hoard" && method === "GET") return this.hoardGet(request);
      if (path === "/api/hoard/act" && method === "POST") return this.hoardAct(request);
      if (path === "/api/hoard/practice" && method === "POST") return this.hoardPracticeNote(request);
      if (path === "/api/hoard/best" && method === "GET") return this.hoardBest(request);
      if (path === "/api/hundred" && method === "GET") return this.hundredGet(request);
      if (path === "/api/hundred/act" && method === "POST") return this.hundredAct(request);
      if (path === "/api/hundred/practice" && method === "POST") return this.hundredPracticeNote(request);
      if (path === "/api/heist" && method === "GET") return this.heistGet(request);
      if (path === "/api/heist/open" && method === "POST") return this.heistOpen(request);
      if (path === "/api/heist/stash" && method === "POST") return this.heistStash(request);
      if (path === "/api/heist/bribe" && method === "POST") return this.heistBribe(request);
      if (path === "/api/heist/practice" && method === "POST") return this.heistPracticeLog(request);
      if (path === "/api/race/enter" && method === "POST") return this.raceEnter(request);
      if (path === "/api/race/step" && method === "POST") return this.raceStep(request);
      if (path === "/api/race/pull" && method === "POST") return this.racePull(request);
      if (path === "/api/treasury/saw" && method === "POST") return this.treasurySaw(request);
      if (path === "/api/treasury/open" && method === "POST") return this.treasuryOpen(request);
      if (path === "/api/night/stage-seen" && method === "POST") return this.ladderStageSeen(request);
      if (path === "/api/night/reveal-seen" && method === "POST") return this.ladderRevealSeen(request);

      if (path === "/api/claim" && method === "POST") return this.claim(request, url);
      if (path === "/api/nominate" && method === "POST") return this.nominate(request);
      if (path === "/api/commit" && method === "POST") return this.commit(request);
      if (path === "/api/host/login" && method === "POST") return this.hostLogin(request, url);
      if (path === "/api/host/logout" && method === "POST") return this.hostLogout(request, url);
      if (path === "/api/host/state" && method === "GET") return this.hostState(request);
      if (path.startsWith("/api/host/")) {
        if (!this.hostAuthed(request)) return json({ error: "Sign in as host first." }, 401);
        if (path === "/api/host/invites" && method === "POST") return this.hostCreateInvites(request);
        if (path === "/api/host/nomination" && method === "POST") return this.hostNominationMark(request);
        if (path === "/api/host/invite/update" && method === "POST") return this.hostUpdateInvite(request);
        if (path === "/api/host/invite/delete" && method === "POST") return this.hostDeleteInvite(request);
        if (path === "/api/host/invite/reset" && method === "POST") return this.hostResetInvite(request);
        if (path === "/api/host/invite/reword" && method === "POST") return this.hostRewordInvite(request);
        if (path === "/api/host/settings" && method === "POST") return this.hostSettings(request);
        if (path === "/api/host/reveal" && method === "POST") return this.hostReveal();
        if (path === "/api/host/unreveal" && method === "POST") return this.hostUnreveal();
        if (path === "/api/host/messages" && method === "GET") return this.hostReadMessages(url);
        if (path === "/api/host/messages" && method === "POST") return this.hostPostMessage(request);
        if (path === "/api/host/message/remove" && method === "POST") return this.hostRemoveMessage(request);
        if (path === "/api/host/activity" && method === "GET") return this.hostActivity();
        if (path === "/api/host/puzzle" && method === "POST") return this.hostPuzzle(request);
        if (path === "/api/host/coins" && method === "POST") return this.hostCoins(request);
        if (path === "/api/host/night/start" && method === "POST") return this.hostNightStart(request);
        if (path === "/api/host/night/end" && method === "POST") return this.hostNightEnd();
        if (path === "/api/host/night/stage" && method === "POST") return this.hostLadderStage();
        if (path === "/api/host/night/ends" && method === "POST") return this.hostLadderEnds(request);
        if (path === "/api/host/gm" && method === "GET") return json(this.hostGmView());
        if (path === "/api/host/gm" && method === "POST") return this.hostGmMove(request);
        if (path === "/api/host/gm/say" && method === "POST") return this.hostGmSay(request);
        if (path === "/api/host/treasury" && method === "POST") return this.hostTreasury(request);
        if (path === "/api/host/traps" && method === "POST") return this.hostTraps(request);
        if (path === "/api/host/maze" && method === "POST") return this.hostMaze(request);
        if (path === "/api/host/race" && method === "POST") return this.hostRace(request);
        if (path === "/api/host/race/rig" && method === "POST") return this.hostRaceRig(request);
        if (path === "/api/host/heist/deal" && method === "POST") return this.hostHeistDeal();
        if (path === "/api/host/heist" && method === "GET") return json(this.hostHeistView());
        if (path === "/api/host/heist" && method === "POST") return this.hostHeist(request);
        if (path === "/api/host/doors" && method === "GET") return json(this.hostDoorsView());
        if (path === "/api/host/doors" && method === "POST") return this.hostDoors(request);
        if (path === "/api/host/blackout" && method === "GET") return json(this.hostBlackoutView());
        if (path === "/api/host/blackout" && method === "POST") return this.hostBlackout(request);
        if (path === "/api/host/hoard" && method === "GET") return json(this.hostHoardView());
        if (path === "/api/host/hoard" && method === "POST") return this.hostHoard(request);
        if (path === "/api/host/hundred" && method === "GET") return json(this.hostHundredView());
        if (path === "/api/host/hundred" && method === "POST") return this.hostHundred(request);
        if (path === "/api/host/hundred/practice" && method === "GET") return this.hostHundredPracticeGame(url);
        if (path === "/api/host/pub" && (method === "GET" || method === "POST")) return this.hostPub(request, method);
        if (path === "/api/host/walk" && method === "GET") return this.hostWalk(request, "view");
        if (path === "/api/host/walk/enter" && method === "POST") return this.hostWalk(request, "enter");
        if (path === "/api/host/walk/step" && method === "POST") return this.hostWalk(request, "step");
        if (path === "/api/host/walk/pull" && method === "POST") return this.hostWalk(request, "pull");
        if (path === "/api/host/walk/reset" && method === "POST") return this.hostWalk(request, "reset");
        if (path === "/api/host/casino/rig" && method === "POST") return this.hostCasinoRig(request);
        if (path === "/api/host/maze/zone" && method === "POST") return this.hostZoneSave(request);
        if (path === "/api/host/maze/zone/new" && method === "POST") return this.hostZoneNew();
        if (path === "/api/host/night/reset" && method === "POST") return this.hostNightReset();
        if (path === "/api/host/out" && method === "POST") return this.hostOut(request);
        if (path === "/api/host/lastwords" && method === "POST") return this.hostLastWords(request);
      }
      return json({ error: "Not found." }, 404);
    } catch (err) {
      return json({ error: "Something went wrong on the server.", detail: String(err && err.message) }, 500);
    }
  }

  // ---------- guest ----------

  me(request) {
    const inv = this.seat(request);
    if (!inv) return json({ state: "none" });

    if (!inv.opened_at) {
      this.sql.exec(`UPDATE invites SET opened_at = ? WHERE token = ?`, Date.now(), inv.token);
    }

    const phase = this.phase();
    let state;
    if (inv.status === "accepted") {
      state = this.playerState(inv, phase);
    } else if (phase === "revealed") {
      state = "closed";
    } else if (inv.status === "declined") {
      state = "declined";
    } else if (this.acceptedCount() >= SEATS) {
      state = "full";
    } else {
      state = "letter";
    }

    const out = {
      state,
      phase,
      name: inv.name,
      number: inv.number,
      bag: inv.bag,
      coins: inv.coins,
      extra: inv.extra || 0,
      out: inv.out || 0,
      avatar: parseAvatar(inv.avatar),
      seats: SEATS,
      bag1Coins: BAG1_COINS,
      bag2Pot: BAG2_POT,
      opensAt: this.get("opens_at", ""),
      replyBy: this.get("reply_by", ""),
      letter: this.letter(),
    };
    if (inv.status === "accepted" && phase === "revealed") out.reveal = this.publicReveal();
    return json(out);
  }

  // Where an accepted player stands: door, bags, portrait, reveal, then the hall.
  playerState(inv, phase) {
    if (!inv.entered_at) return "number";
    if (phase !== "revealed" && inv.bag == null) return "choose";
    if (!inv.avatar) return "avatar";
    if (phase === "revealed" && !inv.seen_reveal) return "reveal";
    return "hall";
  }

  // A player who may walk the hall and use its rooms.
  inHall(request) {
    const inv = this.seat(request);
    if (!inv || inv.status !== "accepted" || !inv.avatar || !inv.entered_at) return null;
    if (this.phase() !== "revealed" && inv.bag == null) return null;
    this.touch(inv.number);
    return inv;
  }

  // When a player last did anything at all, for the GM. A player sent straight to the workshop by its link never
  // walks a step, so the place they last stood says nothing about when they were last here. Written down at most
  // once a minute for each player.
  touch(n) {
    const now = Date.now();
    if (now - (this.lastTouch.get(n) || 0) < 60000) return;
    this.lastTouch.set(n, now);
    this.set("active:" + n, String(now));
  }
  // every trap bought and every trap returned, oldest first: { n, kind, price (negative when returned), at }
  trapLog() { try { const v = JSON.parse(this.get("trap_log", "[]")); return Array.isArray(v) ? v : []; } catch (e) { return []; } }

  // What players are allowed to see once the bags are open.
  publicReveal() {
    const full = JSON.parse(this.get("reveal", "null"));
    if (!full) return null;
    const out = {
      at: full.at,
      pot: full.pot,
      bag1Coins: full.bag1Coins,
      bag1Count: full.bag1Count,
      bag2Count: full.bag2Count,
      bag2Share: full.bag2Share,
      leftover: full.leftover,
      unsealedCount: full.unsealed.length,
      showChoices: this.showChoices(),
    };
    if (out.showChoices) {
      out.order = full.order;
      out.unsealed = full.unsealed;
      out.results = full.results;
    }
    return out;
  }

  async respond(request) {
    const inv = this.seat(request);
    if (!inv) return json({ error: "This invitation was not recognised." }, 403);
    const body = await readJson(request);
    if (this.phase() === "revealed") return json({ error: "The game has already begun." }, 409);

    if (body.accept === false) {
      if (inv.status === "accepted") return json({ error: "You have already entered." }, 409);
      this.sql.exec(
        `UPDATE invites SET status = 'declined', responded_at = ? WHERE token = ?`,
        Date.now(),
        inv.token,
      );
      return json({ ok: true });
    }

    if (inv.status === "accepted") return json({ ok: true, number: inv.number });
    if (this.acceptedCount() >= SEATS) return json({ error: "Every seat has been taken." }, 409);

    // Draw a number at random from the ones nobody holds yet.
    const used = new Set(
      this.sql.exec(`SELECT number FROM invites WHERE number IS NOT NULL`).toArray().map((r) => r.number),
    );
    const free = [];
    for (let n = 1; n <= SEATS; n++) if (!used.has(n)) free.push(n);
    const number = free[randomInt(free.length)];
    this.sql.exec(
      `UPDATE invites SET status = 'accepted', number = ?, responded_at = ? WHERE token = ?`,
      number,
      Date.now(),
      inv.token,
    );
    return json({ ok: true, number });
  }

  enter(request) {
    const inv = this.seat(request);
    if (!inv || inv.status !== "accepted") return json({ error: "Accept the invitation first." }, 403);
    if (!inv.entered_at) {
      this.sql.exec(`UPDATE invites SET entered_at = ? WHERE token = ?`, Date.now(), inv.token);
    }
    return json({ ok: true });
  }

  async seal(request) {
    const inv = this.seat(request);
    if (!inv || inv.status !== "accepted") return json({ error: "Accept the invitation first." }, 403);
    if (this.phase() === "revealed") return json({ error: "The bags are already open." }, 409);
    if (inv.bag != null) return json({ error: "Your choice is already sealed." }, 409);
    const body = await readJson(request);
    const bag = Number(body.bag);
    if (bag !== 1 && bag !== 2) return json({ error: "Choose Bag 1 or Bag 2." }, 400);
    const now = Date.now();
    this.sql.exec(
      `UPDATE invites SET bag = ?, sealed_at = ?, entered_at = COALESCE(entered_at, ?) WHERE token = ?`,
      bag,
      now,
      now,
      inv.token,
    );
    return json({ ok: true });
  }

  seen(request) {
    const inv = this.seat(request);
    if (!inv) return json({ error: "This invitation was not recognised." }, 403);
    if (this.phase() === "revealed") {
      this.sql.exec(`UPDATE invites SET seen_reveal = 1 WHERE token = ?`, inv.token);
    }
    return json({ ok: true });
  }

  async saveAvatar(request) {
    const inv = this.seat(request);
    if (!inv || inv.status !== "accepted") return json({ error: "Accept the invitation first." }, 403);
    const phase = this.phase();
    if (phase !== "revealed" && inv.bag == null) return json({ error: "Take a bag first." }, 409);
    if (phase === "revealed" && inv.avatar) return json({ error: "Faces are fixed once the bags are open." }, 409);
    const body = await readJson(request);
    const avatar = cleanAvatar(body.avatar);
    if (!avatar) return json({ error: "That face could not be read." }, 400);
    this.sql.exec(`UPDATE invites SET avatar = ? WHERE token = ?`, JSON.stringify(avatar), inv.token);
    this.broadcast({ t: "news" });
    return json({ ok: true });
  }

  hall(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    if (this.heistTeams()) this.heistFreeOnce(this.heist()); // before the notices are read, so this visit carries the news
    const phase = this.phase();
    const reveal = phase === "revealed" ? this.publicReveal() : null;
    const showCoins = !!(reveal && reveal.showChoices);
    this.expireDeals();
    const players = this.sql
      .exec(`SELECT number, avatar, coins, extra, sealed_at, out FROM invites WHERE status = 'accepted' AND tester = 0 AND avatar IS NOT NULL`)
      .toArray();
    const byNumber = new Map(players.map((p) => [p.number, p]));
    const tally = (query) => new Map(this.sql.exec(query).toArray().map((r) => [r.n, r.c]));
    const solved = tally(`SELECT number AS n, COUNT(*) AS c FROM puzzle_tries WHERE solved = 1 GROUP BY number`);
    const dealsA = tally(`SELECT a AS n, COUNT(*) AS c FROM deals WHERE status = 'done' GROUP BY a`);
    const dealsB = tally(`SELECT b AS n, COUNT(*) AS c FROM deals WHERE status = 'done' GROUP BY b`);
    const lastSeen = tally(`SELECT number AS n, at AS c FROM places`);
    const seats = [];
    for (let n = 1; n <= SEATS; n++) {
      const p = byNumber.get(n);
      const seat = { number: n, avatar: p ? parseAvatar(p.avatar) : null };
      if (p) {
        // the card behind each portrait in the gallery
        seat.since = p.sealed_at;
        seat.seen = lastSeen.get(n) || p.sealed_at;
        seat.solved = solved.get(n) || 0;
        seat.deals = (dealsA.get(n) || 0) + (dealsB.get(n) || 0);
        if (p.out) seat.out = p.out;
        // a player who is out and has left their last words: every player reads them over that player's head
        if (p.out > 0) { const w = this.lastWordsOf(n); if (w) seat.words = w.text; }
        if ((showCoins || n === inv.number) && phase === "revealed") seat.coins = (p.coins || 0) + (p.extra || 0);
      }
      seats.push(seat);
    }
    // the GM's own seat sees itself: no other player's list has it
    if (inv.tester && inv.avatar) seats.push({ number: inv.number, avatar: parseAvatar(inv.avatar), since: inv.entered_at, seen: Date.now(), solved: 0, deals: 0, coins: phase === "revealed" ? (inv.coins || 0) + (inv.extra || 0) : undefined });
    const casts = this.sql.exec(`SELECT id, from_n, body, at FROM messages WHERE room = 'table' AND removed = 0 ORDER BY id DESC LIMIT 1`).toArray();

    const who = "p" + inv.number;
    const marks = new Map(
      this.sql.exec(`SELECT key, last_id FROM reads WHERE who = ?`, who).toArray().map((r) => [r.key, r.last_id]),
    );
    const mark = (key) => marks.get(key) || 0;
    const count = (query, ...args) => this.sql.exec(query, ...args).one().n;
    const unread = {
      table: count(`SELECT COUNT(*) AS n FROM messages WHERE room = 'table' AND id > ? AND from_n != ?`, mark("table"), inv.number),
      study: count(`SELECT COUNT(*) AS n FROM messages WHERE room = 'study' AND to_n = ? AND from_n = ? AND id > ?`, inv.number, GM, mark("study")),
      board: count(`SELECT COUNT(*) AS n FROM messages WHERE room = 'board' AND id > ? AND from_n != ?`, mark("board"), inv.number),
      whispers: 0,
      deals: count(`SELECT COUNT(*) AS n FROM deals WHERE status = 'open' AND b = ? AND day = ?`, inv.number, this.today()),
    };

    // One line per whisper thread: who it is with, the last words, and what is unread.
    const threads = new Map();
    const rows = this.sql
      .exec(`SELECT id, from_n, to_n, body, at, removed FROM messages WHERE room = 'whisper' AND (from_n = ? OR to_n = ?) ORDER BY id ASC`, inv.number, inv.number)
      .toArray();
    for (const m of rows) {
      const other = m.from_n === inv.number ? m.to_n : m.from_n;
      const t = threads.get(other) || { with: other, last: "", at: 0, unread: 0 };
      t.last = m.removed ? "" : m.body.slice(0, 80);
      t.at = m.at;
      if (m.from_n === other && m.id > mark("w:" + other)) t.unread += 1;
      threads.set(other, t);
    }
    const whispers = [...threads.values()].sort((a, b) => b.at - a.at);
    unread.whispers = whispers.reduce((sum, t) => sum + t.unread, 0);
    this.teamChatsSeed(); // the team chats open with the GM's line, the first time anyone asks after the teams are dealt
    const myTeam = this.teamOf(inv.number);
    const teamLast = myTeam ? this.sql.exec(`SELECT from_n, body FROM messages WHERE room = 'team' AND to_n = ? AND removed = 0 ORDER BY id DESC LIMIT 1`, myTeam).toArray()[0] : null;
    const teamChat = myTeam ? { team: myTeam, unread: count(`SELECT COUNT(*) AS n FROM messages WHERE room = 'team' AND to_n = ? AND from_n != ? AND id > ?`, myTeam, inv.number, mark("team")), last: teamLast ? { from: teamLast.from_n, body: teamLast.body.slice(0, 120) } : null } : null;

    return json({
      you: inv.number,
      phase,
      opensAt: this.get("opens_at", ""),
      // true only when the bags will open by themselves at that time; the game shows a countdown only then
      autoOpen: this.get("auto_open", "0") === "1",
      nextAt: this.get("next_at", ""),
      nextName: this.get("next_name", NEXT_NAME),
      canEditFace: phase !== "revealed",
      needsCommit: !inv.committed && !inv.out,
      // rooms the GM has opened. The betting room stays shut until the GM opens it.
      bettingOpen: this.bettingOpen(),
      // while The Ladder is played the betting room takes bets on a player's own score, and nothing else
      bets: this.betsBrief(inv),
      treasury: this.treasuryBrief(inv),
      // the trap shop for Game 2: only this player's own traps, never anyone else's
      traps: this.trapsBrief(inv),
      // the maze workshop for Game 2: only whether it is open. A player's zone is fetched by that player alone.
      maze: this.mazeBrief(inv),
      race: this.raceBrief(inv),
      // Game 3's four teams, once the Labyrinth is over: who is on which, and this player's own
      heist: this.heistBrief(inv),
      // Game 4, Ten Doors: whether it is open, and how far this player has come (nobody else's coins or doors)
      doors: this.doorsBrief(inv),
      // Game 5, Blackout: whether it is on, and how many beams this player has left (never where anyone is)
      blackout: this.blackoutBrief(inv),
      // Game 6, Dragon Hoard: whether it is on, and how far this player has come (nobody else's run)
      hoard: this.hoardBrief(inv),
      // Game 7, The Hundred: whether it is on, and how far this player has come (nobody else's run, never the password)
      hundred: this.hundredBrief(inv),
      // this player's team's group chat: how many unread, and its last line
      teamChat,
      // the two leaderboards, on the wall of the puzzle room and of the betting room
      boards: this.boards(),
      // the casino in the betting room: whether it is open, and how many plays this player has left today
      casino: { on: this.casinoOpen(), left: this.casinoLeft(inv.number), perDay: CASINO.PER_DAY },
      // behind the bell: news about the other players, newest first, and how far this player has read
      // what the GM has announced: the latest three and how many in all. They stay here after they are read.
      gm: {
        total: count(`SELECT COUNT(*) AS n FROM messages WHERE room = 'board' AND from_n = ? AND parent IS NULL AND removed = 0`, GM),
        notes: this.sql
          .exec(`SELECT id, body, at FROM messages WHERE room = 'board' AND from_n = ? AND parent IS NULL AND removed = 0 ORDER BY id DESC LIMIT 3`, GM)
          .toArray()
          .map((m) => ({ id: m.id, body: m.body.slice(0, 240), at: m.at, fresh: m.id > mark("board") })),
      },
      notices: this.noticesFor(inv),
      noticeMark: mark("notices"),
      review: this.sql.exec(`SELECT stars, body FROM reviews WHERE n = ?`, inv.number).toArray()[0] || null,
      // the bell's to-do rows this player has already seen: each is shown once, on any browser
      bellSeen: JSON.parse(this.get("bell_seen:" + inv.number, "[]")),
      // what this player has already been shown (the rules, the calls, the welcomes), on any browser
      heard: JSON.parse(this.get("heard:" + inv.number, "[]")),
      // the clock tower's secret: has this player answered Lily's ledger (never the answer itself)
      clock: { solved: this.get("clock_solved:" + inv.number, "") !== "" },
      // this player's own standing on today's puzzle, so the game can nudge only those who have not done it
      puzzle: this.puzzleStanding(inv),
      pos: this.positions(),
      online: this.onlineNumbers(),
      seats,
      unread,
      whispers,
      coins: this.balance(inv),
      banked: inv.extra || 0,
      lastCast: casts.length ? { id: casts[0].id, from: casts[0].from_n, body: casts[0].body.slice(0, 200), at: casts[0].at } : null,
      cell: this.cellOf(inv.number),
      // a player may change their character until the bags open
      canEditFace: this.phase() !== "revealed",
      out: inv.out || 0,
      // out of the game: one line of last words to leave (once), then silence
      lastWords: inv.out > 0 ? (() => { const w = this.lastWordsOf(inv.number); return { due: !w, text: w ? w.text : "", max: LAST_WORDS_MAX }; })() : null,
      night: this.nightBrief(inv),
    });
  }

  // The rows of one room or thread that this player may read.
  roomQuery(inv, room, withN) {
    if (room === "table") return { key: "table", where: `room = 'table'`, args: [] };
    if (room === "board") return { key: "board", where: `room = 'board'`, args: [] };
    if (room === "study") return { key: "study", where: `room = 'study' AND to_n = ?`, args: [inv.number] };
    if (room === "team") { const t = this.teamOf(inv.number); return t ? { key: "team", where: `room = 'team' AND to_n = ?`, args: [t] } : null; }
    if (room === "whisper") {
      if (!Number.isInteger(withN) || withN < 1 || withN > SEATS || withN === inv.number) return null;
      return {
        key: "w:" + withN,
        where: `room = 'whisper' AND ((from_n = ? AND to_n = ?) OR (from_n = ? AND to_n = ?))`,
        args: [inv.number, withN, withN, inv.number],
      };
    }
    return null;
  }

  readMessages(request, url) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const roomName = url.searchParams.get("room") || "";
    const cell = /^cell[1-9]$/.test(roomName) ? Number(roomName.slice(4)) : 0;
    if (cell && this.cellOf(inv.number) !== cell) return json({ error: "You are not standing in that cell." }, 403);
    // In a cell you can read only what was said while you were standing there.
    const q = cell
      ? { key: roomName, where: `room = ? AND (',' || heard || ',') LIKE ?`, args: [roomName, "%," + inv.number + ",%"] }
      : this.roomQuery(inv, roomName, Number(url.searchParams.get("with")));
    if (!q) return json({ error: "That room does not exist." }, 400);
    const after = Math.max(0, Number(url.searchParams.get("after")) || 0);
    const rows = this.sql
      .exec(`SELECT * FROM (SELECT * FROM messages WHERE ${q.where} AND id > ? ORDER BY id DESC LIMIT 200) ORDER BY id ASC`, ...q.args, after)
      .toArray();
    if (rows.length) {
      this.sql.exec(
        `INSERT INTO reads (who, key, last_id) VALUES (?, ?, ?) ON CONFLICT(who, key) DO UPDATE SET last_id = MAX(last_id, excluded.last_id)`,
        "p" + inv.number,
        q.key,
        rows[rows.length - 1].id,
      );
    }
    return json({ messages: rows.map(publicMessage) });
  }

  async postMessage(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    if (inv.tester) return json({ error: "This is the GameMaster's test seat: it cannot write where players read." }, 403);
    // A player who has been eliminated is a ghost: they walk and watch, and speak to nobody, the GM included.
    // (A player who resigned their spot to watch may still ask the GM.)
    if (inv.out > 0) return json({ error: "You are out of the game. A ghost cannot speak." }, 403);
    const body = await readJson(request);
    const text = String(body.body || "").replace(/\s+$/g, "").replace(/^\s+/g, "");
    if (!text) return json({ error: "Write something first." }, 400);
    if (text.length > MESSAGE_MAX) return json({ error: `Keep it under ${MESSAGE_MAX} characters.` }, 400);
    const now = Date.now();
    if (now - (this.lastPost.get(inv.number) || 0) < MESSAGE_GAP_MS) return json({ error: "Slow down a little." }, 429);

    const room = String(body.room || "");
    if (inv.out && room !== "study") return json({ error: "You are out of the game. You can still ask the GM." }, 403);
    let to = null;
    let heard = null;
    if (room === "whisper") {
      to = Number(body.with);
      const other = this.sql
        .exec(`SELECT number, out FROM invites WHERE status = 'accepted' AND tester = 0 AND avatar IS NOT NULL AND number = ?`, Number.isInteger(to) ? to : -1)
        .toArray();
      if (!other.length || to === inv.number) return json({ error: "That player has not arrived yet." }, 400);
      if (other[0].out) return json({ error: "That player is out of the game." }, 400);
    } else if (room === "study") {
      to = inv.number;
    } else if (room === "team") {
      to = this.teamOf(inv.number);
      if (!to) return json({ error: "You are not on a team." }, 403);
    } else if (room === "board") {
      return json({ error: "Only the GM posts on the notice board." }, 403);
    } else if (/^cell[1-9]$/.test(room)) {
      const cell = Number(room.slice(4));
      if (this.cellOf(inv.number) !== cell) return json({ error: "You are not standing in that cell." }, 403);
      heard = this.cellMates(cell).join(",");
    } else if (room !== "table") {
      return json({ error: "That room does not exist." }, 400);
    }
    this.lastPost.set(inv.number, now);
    this.sql.exec(`INSERT INTO messages (room, from_n, to_n, parent, body, at, heard) VALUES (?, ?, ?, NULL, ?, ?, ?)`, room, inv.number, to, text, now, heard);
    const id = this.sql.exec(`SELECT last_insert_rowid() AS id`).one().id;
    this.broadcast({ t: "news" });
    return json({ ok: true, id });
  }

  // ---------- days, coins, and where a player stands ----------

  // The game's day turns over at the hour the bags open, so "today" is the same for every time zone.
  // The game's day runs midnight to midnight, Eastern Standard Time (UTC-5): the same clock the players see.
  dayAnchor() {
    return GAME_DAY_STARTS_UTC_MS;
  }

  today() {
    return Math.floor((Date.now() - this.dayAnchor()) / DAY_MS);
  }

  dayEnds() {
    return (this.today() + 1) * DAY_MS + this.dayAnchor();
  }

  // ---------- which puzzle is in play ----------

  // The puzzle has its own day. While the GM holds it, that day does not move. Released, it moves on at
  // each midnight EST from wherever it was, so the kinds still take their turns in order.
  puzzleHeld() {
    return this.get("puzzle_hold", "0") === "1";
  }

  puzzleDay() {
    if (this.puzzleHeld()) {
      const held = Number(this.get("puzzle_held_day", ""));
      return Number.isFinite(held) && held > 0 ? held : this.today();
    }
    return this.today() - (Number(this.get("puzzle_lag", "0")) || 0);
  }

  // When the puzzle in play ends. Nobody knows while it is held.
  puzzleEnds() {
    return this.puzzleHeld() ? 0 : this.dayEnds();
  }

  // The GM holds the puzzle, releases it, or starts the next one now.
  async hostPuzzle(request) {
    const body = await readJson(request);
    const day = this.puzzleDay();
    if (body.next === true) {
      // one puzzle forward, whether held or not, of the kind the GM chose if they chose one
      if (body.kind === "truth" || body.kind === "forger" || body.kind === "laser") { const kinds = JSON.parse(this.get("puzzle_kinds", "{}")); kinds[day + 1] = body.kind; this.set("puzzle_kinds", JSON.stringify(kinds)); }
      if (this.puzzleHeld()) this.set("puzzle_held_day", String(day + 1));
      else this.set("puzzle_lag", String(this.today() - (day + 1)));
      // every player is told: it rings the bell and pops up for anyone in the game now
      this.sql.exec(`DELETE FROM notices WHERE kind = 'newpz'`);
      this.sql.exec(`INSERT INTO notices (kind, n, m, day, at) VALUES ('newpz', 0, 0, ?, ?)`, day + 1, Date.now());
    } else if (body.hold === true) {
      this.set("puzzle_held_day", String(day));
      this.set("puzzle_hold", "1");
    } else if (body.hold === false) {
      // the same puzzle stays until the next midnight EST, then the daily change carries on from here
      this.set("puzzle_lag", String(this.today() - day));
      this.set("puzzle_hold", "0");
    } else {
      return json({ error: "Say whether to hold the puzzle or start the next one." }, 400);
    }
    this.broadcast({ t: "news" });
    return json({ ok: true, held: this.puzzleHeld() });
  }

  // What a player holds: the bag's payout, plus everything won or lost since.
  balance(inv) {
    return this.phase() === "revealed" ? (inv.coins || 0) + (inv.extra || 0) : null;
  }

  addCoins(number, amount) {
    this.sql.exec(`UPDATE invites SET extra = extra + ? WHERE number = ? AND status = 'accepted'`, amount, number);
  }

  playerByNumber(n) {
    const rows = this.sql.exec(`SELECT * FROM invites WHERE status = 'accepted' AND avatar IS NOT NULL AND number = ?`, Number.isInteger(n) ? n : -1).toArray();
    return rows.length ? rows[0] : null;
  }

  // Which dungeon cell a player is standing in, if any.
  cellOf(number) {
    const rows = this.sql.exec(`SELECT room, x, y FROM places WHERE number = ?`, number).toArray();
    return rows.length ? cellAt(rows[0].room, rows[0].x, rows[0].y) : 0;
  }

  cellMates(cell) {
    return this.sql
      .exec(`SELECT number, room, x, y FROM places`)
      .toArray()
      .filter((p) => cellAt(p.room, p.x, p.y) === cell)
      .map((p) => p.number)
      .sort((a, b) => a - b);
  }

  // ---------- the puzzle room ----------

  // Every player gets the same puzzle each day, so nobody draws an easier one.
  // The kinds take turns from the first day a puzzle is asked for: code, sums, cipher, sequence.
  puzzleFor(number, day) {
    let salt = this.get("puzzle_salt", "");
    if (!salt) {
      salt = randomToken(12);
      this.set("puzzle_salt", salt);
    }
    const start = day * DAY_MS + this.dayAnchor();
    let first = Number(this.get("puzzle_first", ""));
    if (!first) {
      first = start;
      this.set("puzzle_first", first);
    }
    const turn = Math.max(0, Math.round((start - first) / DAY_MS));
    // the GM can choose the kind of a puzzle they start (Four liars); otherwise the kinds take turns
    const kind = JSON.parse(this.get("puzzle_kinds", "{}"))[day];
    return makePuzzle(salt + ":" + day, turn, kind);
  }

  puzzleRow(number, day) {
    const rows = this.sql.exec(`SELECT tries, solved FROM puzzle_tries WHERE number = ? AND day = ?`, number, day).toArray();
    return rows.length ? rows[0] : { tries: 0, solved: 0 };
  }

  // A number that changes whenever the puzzle on screen changes: a new day, a different kind, different clues.
  puzzleMark(p) {
    return seedOf(p.type + JSON.stringify(p.data));
  }

  puzzleView(inv) {
    const day = this.puzzleDay();
    const p = this.puzzleFor(inv.number, day);
    const row = this.puzzleRow(inv.number, day);
    if (p.type === "forger") return this.forgerView(inv, p, day, row);
    if (p.type === "laser") return this.laserView(inv, p, day);
    return {
      type: p.type,
      title: p.title,
      ask: p.ask,
      data: p.data,
      tries: row.tries,
      left: Math.max(0, PUZZLE_TRIES - row.tries),
      solved: !!row.solved,
      answer: row.solved || row.tries >= PUZZLE_TRIES ? p.answer : undefined,
      // which puzzle this is: sent back with an answer, so an answer to a puzzle that has been replaced is not counted
      no: this.puzzleMark(p),
      day,
      held: this.puzzleHeld(),
      resetAt: this.puzzleEnds(),
      reward: rewardOf(p),
      paid: this.phase() === "revealed",
      fun: !!inv.out,
    };
  }

  puzzle(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    return json(this.puzzleView(inv));
  }

  // ---------- The Forger: thirteen coins, a balance, and a forger who answers every weighing ----------
  // A player's weighings and their accusation, for one puzzle day: { w: [{ l, r, o }], end: null | { right, c, s, pay } }
  forgerState(n, day) {
    try { const v = JSON.parse(this.get("forger:" + day + ":" + n, "null")); if (v && Array.isArray(v.w)) return v; } catch (e) {}
    return { w: [], end: null };
  }
  // the forger breaks ties by this: fixed for one player and one puzzle, and unknown to anyone
  forgerSeed(n, day) { return this.get("puzzle_salt", "") + ":forger:" + day + ":" + n; }
  forgerView(inv, p, day, row) {
    const st = this.forgerState(inv.number, day), end = st.end;
    const said = (h) => FORGER.LETTERS.charAt(h.c) + (h.s > 0 ? ", heavier" : ", lighter");
    return {
      type: p.type, title: p.title, ask: p.ask, data: p.data,
      weighs: st.w, max: FORGER.MAX_WEIGHS, mine: inv.number,
      end: end ? { right: end.right, c: end.c, s: end.s, pay: end.pay } : null,
      tries: end ? 1 : 0, left: end ? 0 : 1, solved: !!(end && end.right),
      // what the fake turned out to be, once it is over
      answer: end ? said(end) : undefined,
      no: this.puzzleMark(p), day, held: this.puzzleHeld(), resetAt: this.puzzleEnds(),
      reward: end && end.right ? end.pay : rewardOf(p),
      paid: this.phase() === "revealed",
      fun: !!inv.out,
    };
  }
  async forgerWeigh(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const body = await readJson(request), day = this.puzzleDay(), p = this.puzzleFor(inv.number, day);
    if (p.type !== "forger" || (body.no != null && Number(body.no) !== this.puzzleMark(p))) return json({ error: "The puzzle has changed. Here it is." }, 409);
    const st = this.forgerState(inv.number, day);
    if (st.end) return json({ error: "You have already named the fake." }, 409);
    if (st.w.length >= FORGER.MAX_WEIGHS) return json({ error: "No weighings left. Name the fake." }, 409);
    const l = (body.l || []).map(Number), r = (body.r || []).map(Number);
    if (!FORGER.valid(l, r)) return json({ error: "Put the same number of coins on each pan." }, 400);
    st.w.push({ l, r, o: FORGER.weigh(st.w, l, r, this.forgerSeed(inv.number, day)) });
    this.set("forger:" + day + ":" + inv.number, JSON.stringify(st));
    return json(this.puzzleView(inv));
  }
  // The accusation: "F+" for coin F heavier, "F-" for lighter. One only.
  forgerAccuse(inv, day, p, answer) {
    const m = /^([A-M])\s*([+-])$/.exec(String(answer || "").toUpperCase().trim());
    if (!m) return json({ error: "Name a coin and say whether it is heavier or lighter." }, 400);
    const st = this.forgerState(inv.number, day);
    if (st.end) return json({ error: "You have already named the fake." }, 409);
    const res = FORGER.accuse(st.w, FORGER.LETTERS.indexOf(m[1]), m[2] === "+" ? 1 : -1, this.forgerSeed(inv.number, day));
    // a player who is out plays for fun: no coins, no news, not on the board (solved = 2)
    const fun = !!inv.out;
    st.end = { right: res.right, c: res.c, s: res.s, pay: res.right && !fun ? FORGER.pay(st.w.length) : 0 };
    this.set("forger:" + day + ":" + inv.number, JSON.stringify(st));
    // one try, spent: right or wrong, the puzzle is over for this player
    this.sql.exec(
      `INSERT INTO puzzle_tries (number, day, tries, solved) VALUES (?, ?, ?, ?)
       ON CONFLICT(number, day) DO UPDATE SET tries = excluded.tries, solved = excluded.solved`,
      inv.number, day, PUZZLE_TRIES, res.right ? (fun ? 2 : 1) : 0,
    );
    if (res.right && !fun) {
      if (st.end.pay) this.addCoins(inv.number, st.end.pay);
      this.sql.exec(`INSERT INTO notices (kind, n, day, at) VALUES ('solved', ?, ?, ?)`, inv.number, day, Date.now());
      this.broadcast({ t: "news" });
    }
    return json(Object.assign({ right: res.right }, this.puzzleView(inv)));
  }

  // ---------- The Laser Vault: three vaults a day (5x5, 6x6, 8x8), the same for everyone, seven mirrors at most ----------
  // Each vault is dealt from the puzzle's own seed and never leaves the server until that player's try at it is spent.
  // A player plays them in order, one try each, and moves on right or wrong. Coins by shots for each vault cracked;
  // a bonus for cracking all three. State: { at: the vault in play (3 when all are done), runs: [{ s: [{ p, out }], end }], bonus }
  laserVault(day, lv) { const L = LASER.LEVELS[lv]; return LASER.make(seedOf(this.get("puzzle_salt", "") + ":laser:" + day + ":" + lv), L.n, L.k); }
  laserState(n, day) {
    try { const v = JSON.parse(this.get("laser3:" + day + ":" + n, "null")); if (v && Array.isArray(v.runs)) return v; } catch (e) {}
    return { at: 0, runs: LASER.LEVELS.map(() => ({ s: [], end: null })), bonus: false };
  }
  laserView(inv, p, day) {
    const st = this.laserState(inv.number, day), last = st.at >= LASER.LEVELS.length;
    return {
      type: p.type, title: p.title, ask: p.ask, data: p.data,
      at: st.at,
      levels: LASER.LEVELS.map((L, i) => {
        const run = st.runs[i], end = run.end;
        return {
          n: L.n, k: L.k, tiers: L.tiers, shots: i <= st.at ? run.s : [],
          // the real mirrors of a vault only once this player's try at it is spent
          done: end ? { right: end.right, coins: end.coins, marks: end.marks, mirrors: this.laserVault(day, i).mirrors } : null,
        };
      }),
      bonus: { coins: LASER.BONUS, got: !!st.bonus },
      // out of the game: playing for fun, for no coins
      fun: !!inv.out,
      tries: last ? 1 : 0, left: last ? 0 : 1, solved: !!st.bonus || (last && st.runs.every((r) => r.end && r.end.right)), answer: undefined,
      no: this.puzzleMark(p), day, held: this.puzzleHeld(), resetAt: this.puzzleEnds(),
      reward: rewardOf(p),
      paid: this.phase() === "revealed",
    };
  }
  // for the GM's table: how far each player has got
  laserNote(n, day) {
    const st = this.laserState(n, day);
    if (!st.at && !st.runs[0].s.length) return "Not started";
    const parts = st.runs.slice(0, Math.min(st.at + 1, LASER.LEVELS.length)).map((run, i) => {
      const L = LASER.LEVELS[i], s = run.s.length;
      return L.n + "×" + L.n + " " + (run.end ? (run.end.right ? "+" + run.end.coins + " in " + s : "✗ after " + s) : s + " shots so far");
    });
    const fun = this.sql.exec(`SELECT out FROM invites WHERE number = ?`, n).toArray().some((r) => r.out);
    return parts.join(" · ") + (st.bonus ? " · bonus +" + LASER.BONUS : "") + (fun ? " (for fun)" : "");
  }
  laserCheck(inv, body) {
    const day = this.puzzleDay(), p = this.puzzleFor(inv.number, day);
    if (p.type !== "laser" || (body.no != null && Number(body.no) !== this.puzzleMark(p))) return { err: json({ error: "The puzzle has changed. Here it is." }, 409) };
    const st = this.laserState(inv.number, day);
    if (st.at >= LASER.LEVELS.length) return { err: json({ error: "You have played all three vaults today." }, 409) };
    if (Number(body.lv) !== st.at) return { err: json({ error: "That vault is not the one in play. Here it is." }, 409) };
    return { day, p, st, lv: st.at, v: this.laserVault(day, st.at) };
  }
  async laserFire(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const body = await readJson(request), c = this.laserCheck(inv, body);
    if (c.err) return c.err;
    const run = c.st.runs[c.lv], at = Number(body.p);
    if (!Number.isInteger(at) || at < 0 || at >= 4 * c.v.n) return json({ error: "Pick a turret." }, 400);
    // a laser already seen, from either end, is not fired again and not counted
    if (!run.s.some((x) => x.p === at || x.out === at)) {
      run.s.push({ p: at, out: LASER.fire(c.v.mirrors, at, c.v.n).out });
      this.set("laser3:" + c.day + ":" + inv.number, JSON.stringify(c.st));
    }
    return json(this.puzzleView(inv));
  }
  // The one try at the vault in play: exactly its number of mirrors. Right if they send every laser where the real ones do.
  async laserCrack(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const body = await readJson(request), c = this.laserCheck(inv, body);
    if (c.err) return c.err;
    const { day, st, lv, v } = c, run = st.runs[lv], L = LASER.LEVELS[lv];
    const seen = {}, marks = (Array.isArray(body.marks) ? body.marks : []).slice(0, 64).map((m) => ({ r: Number(m && m.r), c: Number(m && m.c), t: m && m.t === "/" ? "/" : m && m.t === "\\" ? "\\" : "" }));
    const ok = marks.length === v.k && marks.every((m) => {
      const key = m.r + "," + m.c, good = Number.isInteger(m.r) && Number.isInteger(m.c) && m.r >= 0 && m.c >= 0 && m.r < v.n && m.c < v.n && m.t && !seen[key];
      seen[key] = 1; return good;
    });
    if (!ok) return json({ error: "Place exactly " + v.k + " mirrors, one to a tile." }, 400);
    const right = LASER.same(marks, v.mirrors, v.n);
    // a player who is out plays for fun: no coins, no bonus, no news, not on the board (solved = 2)
    const fun = !!inv.out;
    run.end = { right, coins: right && !fun ? LASER.pay(run.s.length, L.tiers) : 0, marks };
    if (run.end.coins) this.addCoins(inv.number, run.end.coins);
    st.at = lv + 1;
    const over = st.at >= LASER.LEVELS.length, all = st.runs.every((r) => r.end && r.end.right);
    if (over && all && !fun) { st.bonus = true; this.addCoins(inv.number, LASER.BONUS); }
    this.set("laser3:" + day + ":" + inv.number, JSON.stringify(st));
    if (over) {
      // the day's puzzle is over for this player: solved if they cracked all three
      this.sql.exec(
        `INSERT INTO puzzle_tries (number, day, tries, solved) VALUES (?, ?, ?, ?)
         ON CONFLICT(number, day) DO UPDATE SET tries = excluded.tries, solved = excluded.solved`,
        inv.number, day, PUZZLE_TRIES, all ? (fun ? 2 : 1) : 0,
      );
      if (all && !fun) {
        this.sql.exec(`INSERT INTO notices (kind, n, day, at) VALUES ('solved', ?, ?, ?)`, inv.number, day, Date.now());
        this.broadcast({ t: "news" });
      }
    }
    return json(Object.assign({ right }, this.puzzleView(inv)));
  }

  async puzzleAnswer(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const body = await readJson(request);
    const day = this.puzzleDay();
    // the page was showing a puzzle that has since been replaced: do not spend a try on the new one
    if (body.no != null && Number(body.no) !== this.puzzleMark(this.puzzleFor(inv.number, day))) return json({ error: "The puzzle has changed. Here it is." }, 409);
    const row = this.puzzleRow(inv.number, day);
    if (row.solved) return json({ error: "You have already solved today's puzzle." }, 409);
    if (row.tries >= PUZZLE_TRIES) return json({ error: "No tries left today." }, 409);
    if (!String(body.answer || "").trim()) return json({ error: "Type an answer first." }, 400);
    const now = this.puzzleFor(inv.number, day);
    if (now.type === "forger") return this.forgerAccuse(inv, day, now, body.answer);
    if (now.type === "laser") return json({ error: "Crack the vault from the puzzle room." }, 400);
    const right = sameAnswer(body.answer, now.answer), fun = !!inv.out;
    this.sql.exec(
      `INSERT INTO puzzle_tries (number, day, tries, solved) VALUES (?, ?, 1, ?)
       ON CONFLICT(number, day) DO UPDATE SET tries = tries + 1, solved = excluded.solved`,
      inv.number,
      day,
      right ? (fun ? 2 : 1) : 0, // a player who is out plays for fun: no coins, no news, not on the board
    );
    if (right && !fun) {
      this.addCoins(inv.number, rewardOf(now));
      // every other player is told, so those who have not tried today are nudged to
      this.sql.exec(`INSERT INTO notices (kind, n, day, at) VALUES ('solved', ?, ?, ?)`, inv.number, day, Date.now());
      this.broadcast({ t: "news" });
    }
    return json(Object.assign({ right }, this.puzzleView(inv)));
  }

  // The latest news for one player. A player is not told that they solved the puzzle themselves.
  // A duel being decided is news for everyone, and "mine" marks it for the two who fought it.
  // "Player X is waiting for you" goes to the one player being waited on.
  noticesFor(inv) {
    const today = this.puzzleDay();
    const me = inv.number;
    return this.sql
      .exec(`SELECT id, kind, n, m, day, at FROM notices WHERE (kind IN ('solved', 'tfound', 'thelp', 'topen', 'newpz', 'heistfree') AND n != ?) OR kind = 'duel' OR (kind IN ('wait', 'betwon', 'betlost', 'betlevel', 'tsolved') AND m = ?) ORDER BY id DESC LIMIT 60`, me, me)
      .toArray()
      .map((r) => {
        const x = { id: r.id, kind: r.kind, n: r.n, at: r.at, today: r.day === today };
        if (r.kind === "duel") { x.m = r.m; x.mine = r.n === me || r.m === me; if (x.mine) x.n = r.n === me ? r.m : r.n; }
        return x;
      });
  }

  puzzleStanding(inv) {
    const row = this.puzzleRow(inv.number, this.puzzleDay());
    const p = this.puzzleFor(inv.number, this.puzzleDay());
    return { solved: !!row.solved, left: Math.max(0, PUZZLE_TRIES - row.tries), reward: rewardOf(p), no: this.puzzleMark(p), title: p.title };
  }

  // The player opened the bell: everything up to this piece of news has been read.
  // The bell was opened with these to-do rows on it: they are not shown again.
  async bellSeen(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const body = await readJson(request);
    const keys = (Array.isArray(body.keys) ? body.keys : []).map(String).filter((k) => /^[a-z0-9]{1,16}$/.test(k)).slice(0, 30);
    const had = JSON.parse(this.get("bell_seen:" + inv.number, "[]"));
    const all = had.filter((k) => !keys.includes(k)).concat(keys).slice(-200);
    this.set("bell_seen:" + inv.number, JSON.stringify(all));
    return json({ ok: true });
  }

  // What a player has already been shown: the rules of a game, a room's welcome, a call. Kept here as well as
  // on their phone, so a new browser, a private tab or an app's built-in browser never shows the rules again.
  async heardSave(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const body = await readJson(request);
    const keys = (Array.isArray(body.keys) ? body.keys : []).map(String).filter((k) => /^[A-Za-z0-9:_.-]{1,40}$/.test(k)).slice(0, 40);
    const had = JSON.parse(this.get("heard:" + inv.number, "[]"));
    const all = had.filter((k) => !keys.includes(k)).concat(keys).slice(-400);
    this.set("heard:" + inv.number, JSON.stringify(all));
    return json({ ok: true });
  }

  // The clock tower's secret. A player who finds the hidden stair and reads Lily's ledger can set the great clock to
  // the moment it first struck for her. Lily was blind and kept her ledger with a pin, one hole for every stroke the
  // clock sang: a deep stroke (a big hole) for each hour, a twin stroke (a pair) for each quarter past it, a bright stroke
  // (a small hole) for each minute after that. The last row has nine, one pair and ten: twenty-five past nine.
  // Twenty coins, once per player.
  // A few tries an hour, so the answer cannot simply be guessed by trying every time.
  async clockSolve(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    if (this.get("clock_solved:" + inv.number, "")) return json({ right: true, already: true, coins: this.balance(inv) });
    const body = await readJson(request);
    const m = Math.round(Number(body.m)), h = ((Number(body.h) % 360) + 360) % 360;
    const hour = Math.floor(Date.now() / 36e5), TRIES = 5;
    let t = {};
    try { t = JSON.parse(this.get("clock_tries:" + inv.number, "{}")); } catch (e) {}
    if (t.hour !== hour) t = { hour, used: 0 };
    if (t.used >= TRIES) return json({ right: false, left: 0 });
    const right = m === 25 && h >= 270 && h <= 297.5; // the little hand anywhere from the IX to just short of the X
    if (!right) {
      t.used += 1;
      this.set("clock_tries:" + inv.number, JSON.stringify(t));
      return json({ right: false, left: TRIES - t.used });
    }
    this.set("clock_solved:" + inv.number, String(Date.now()));
    this.addCoins(inv.number, 20);
    inv.extra = (inv.extra || 0) + 20;
    return json({ right: true, coins: this.balance(inv) });
  }

  // For the GM: who has found the clock tower, and who has answered Lily's ledger.
  hostClockView() {
    const players = this.sql.exec(`SELECT number FROM invites WHERE status = 'accepted' AND tester = 0 AND avatar IS NOT NULL ORDER BY number`).toArray();
    const found = [], solved = [];
    for (const p of players) {
      let heard = [];
      try { heard = JSON.parse(this.get("heard:" + p.number, "[]")); } catch (e) {}
      if (heard.includes("ck_found")) found.push(p.number);
      if (this.get("clock_solved:" + p.number, "")) solved.push(p.number);
    }
    return { found, solved };
  }

  // A player's review of Dark Post: 1 to 5 stars and an optional message. Sending again replaces it. Only the GM sees them.
  async saveReview(request) {
    const body = await readJson(request), inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const stars = Math.round(Number(body.stars)), text = String(body.text || "").replace(/\r/g, "").trim().slice(0, 800);
    if (!(stars >= 1 && stars <= 5)) return json({ error: "Choose from one to five stars." }, 400);
    const now = Date.now();
    this.sql.exec(`INSERT INTO reviews (n, stars, body, at, first) VALUES (?, ?, ?, ?, ?) ON CONFLICT(n) DO UPDATE SET stars = excluded.stars, body = excluded.body, at = excluded.at, edits = edits + 1`, inv.number, stars, text, now, now);
    return json({ ok: true, review: { stars, body: text } });
  }

  // ---------- nominations: anyone, from the front page, for the next season ----------
  async nominate(request) {
    const body = await readJson(request);
    const clean = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
    // a field no person can see, and a letter sealed faster than anyone can type: bots, thanked and forgotten
    if (clean(body.website, 50)) return json({ ok: true });
    if (Math.round(Number(body.secs) || 0) < 3) return json({ ok: true });
    const name = clean(body.name, 40), why = clean(body.why, 120), fromName = clean(body.from, 40);
    let contact = clean(body.contact, 80);
    const tag = NOMINATE_TAGS.includes(body.tag) ? body.tag : "", self = body.self === true ? 1 : 0;
    if (!name) return json({ error: self ? "Your name?" : "Who are you nominating?" }, 400);
    if (!NOMINATE_CONTACT.test(contact)) return json({ error: "An email or an IG handle, please." }, 400);
    if (!contact.includes("@")) contact = "@" + contact; // a bare handle is stored as @handle
    if (!tag && !why) return json({ error: self ? "Why you? One tap is enough." : "Why them? One tap is enough." }, 400);
    const ip = (request.headers.get("CF-Connecting-IP") || "local").replace(/[^0-9A-Fa-f:.]/g, "").slice(0, 45) || "local";
    let salt = this.get("nominate_salt", "");
    if (!salt) { salt = crypto.randomUUID(); this.set("nominate_salt", salt); }
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + ip)));
    const who = [...digest.slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
    const now = Date.now();
    const today = this.sql.exec(`SELECT contact FROM nominations WHERE who = ? AND at > ?`, who, now - 86400000).toArray();
    if (today.some((r) => r.contact.toLowerCase() === contact.toLowerCase())) return json({ ok: true, again: true });
    if (today.length >= NOMINATE_PER_DAY) return json({ error: "That is plenty of letters for one day. Come back tomorrow." }, 429);
    if (this.sql.exec(`SELECT COUNT(*) AS c FROM nominations WHERE at > ?`, now - 3600000).one().c >= NOMINATE_PER_HOUR ||
        this.sql.exec(`SELECT COUNT(*) AS c FROM nominations`).one().c >= NOMINATE_MAX)
      return json({ error: "The post is full for now. Try again later." }, 503);
    // a player who nominates from their own phone is known by their number, with nothing to fill in
    const seat = this.seat(request), fromN = seat && seat.status === "accepted" && seat.number != null ? seat.number : null;
    this.sql.exec(`INSERT INTO nominations (at, name, contact, tag, why, self, from_name, from_n, who) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      now, name, contact, tag, why, self, self ? "" : fromName, fromN, who);
    return json({ ok: true });
  }

  hostNominations() {
    const rows = this.sql.exec(`SELECT n.id, n.at, n.name, n.contact, n.tag, n.why, n.self, n.from_name AS fromName, n.from_n AS fromN, n.status, i.name AS playerName FROM nominations n LEFT JOIN invites i ON i.number = n.from_n AND i.status = 'accepted' ORDER BY n.id DESC LIMIT 500`).toArray();
    // the same person nominated more than once counts for something
    const count = {};
    rows.forEach((r) => { const k = r.contact.toLowerCase(); count[k] = (count[k] || 0) + 1; });
    return rows.map((r) => ({ ...r, times: count[r.contact.toLowerCase()] }));
  }

  async hostNominationMark(request) {
    const body = await readJson(request), id = Math.floor(Number(body.id)), status = String(body.status || "");
    if (!["new", "shortlist", "pass"].includes(status)) return json({ error: "Unknown status." }, 400);
    if (!this.sql.exec(`SELECT id FROM nominations WHERE id = ?`, id).toArray().length) return json({ error: "No such nomination." }, 404);
    this.sql.exec(`UPDATE nominations SET status = ? WHERE id = ?`, status, id);
    return json({ ok: true });
  }

  async noticesSeen(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const body = await readJson(request);
    const newest = this.sql.exec(`SELECT COALESCE(MAX(id), 0) AS m FROM notices`).one().m;
    const upTo = Math.min(newest, Math.max(0, Math.floor(Number(body.upTo) || 0)));
    if (upTo > 0) {
      this.sql.exec(
        `INSERT INTO reads (who, key, last_id) VALUES (?, 'notices', ?) ON CONFLICT(who, key) DO UPDATE SET last_id = MAX(last_id, excluded.last_id)`,
        "p" + inv.number,
        upTo,
      );
    }
    return json({ ok: true, noticeMark: upTo });
  }

  // ---------- the betting room: two players, two sealed choices ----------

  // Offers nobody answered by the end of their day are returned to the player who made them.
  expireDeals() {
    const today = this.today();
    for (const d of this.sql.exec(`SELECT id, a FROM deals WHERE status = 'open' AND day < ?`, today).toArray()) {
      this.addCoins(d.a, DEAL_STAKE);
      this.sql.exec(`UPDATE deals SET status = 'expired', settled_at = ? WHERE id = ?`, Date.now(), d.id);
    }
  }

  dealtToday(number) {
    return this.sql.exec(`SELECT COUNT(*) AS n FROM deals WHERE status = 'done' AND day = ? AND (a = ? OR b = ?)`, this.today(), number, number).one().n > 0;
  }

  dealsView(inv) {
    this.expireDeals();
    const me = this.sql.exec(`SELECT * FROM invites WHERE token = ?`, inv.token).one();
    const n = me.number;
    const today = this.today();
    const open = this.sql.exec(`SELECT id, b FROM deals WHERE status = 'open' AND a = ?`, n).toArray();
    const incoming = this.sql.exec(`SELECT id, a FROM deals WHERE status = 'open' AND b = ? AND day = ?`, n, today).toArray();
    const past = this.sql.exec(`SELECT * FROM deals WHERE status != 'open' AND (a = ? OR b = ?) ORDER BY id DESC LIMIT 12`, n, n).toArray();
    const others = this.sql.exec(`SELECT number FROM invites WHERE status = 'accepted' AND tester = 0 AND avatar IS NOT NULL AND out = 0 AND number != ? ORDER BY number`, n).toArray();
    return {
      open: (this.phase() === "revealed") && this.bettingOpen(),
      stake: DEAL_STAKE,
      pay: DEAL_PAY,
      balance: this.balance(me),
      doneToday: this.dealtToday(n),
      resetAt: this.dayEnds(),
      mine: open.length ? { id: open[0].id, with: open[0].b } : null,
      incoming: incoming.map((d) => ({ id: d.id, from: d.a })),
      players: others.map((p) => p.number),
      past: past.map((d) => {
        const first = d.a === n;
        return {
          id: d.id,
          with: first ? d.b : d.a,
          status: d.status,
          mine: first ? d.a_choice : d.b_choice,
          theirs: d.status === "done" ? (first ? d.b_choice : d.a_choice) : null,
          net: d.status === "done" ? (first ? d.a_net : d.b_net) : 0,
          at: d.settled_at || d.created_at,
        };
      }),
    };
  }

  // Only the GM opens the betting room.
  bettingOpen() {
    return this.get("betting_open", "0") === "1";
  }

  deals(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    return json(this.dealsView(inv));
  }

  async dealOffer(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    if (inv.tester) return json({ error: "This is the GameMaster's test seat: it cannot offer players deals." }, 403);
    if (this.get("deals_closed", "") === "1") return json({ error: "The tables no longer take deals. The betting room is a casino now." }, 410);
    const body = await readJson(request);
    this.expireDeals();
    if (inv.out) return json({ error: "You are out of the game." }, 403);
    if (!this.bettingOpen()) return json({ error: "The betting room is closed." }, 409);
    if (this.phase() !== "revealed") return json({ error: "The betting room opens when the bags open." }, 409);
    const choice = body.choice === "c" || body.choice === "b" ? body.choice : null;
    if (!choice) return json({ error: "Choose Cooperate or Betray." }, 400);
    const other = this.playerByNumber(Number(body.to));
    if (!other || other.number === inv.number || other.out) return json({ error: "Choose another player who is still in the game." }, 400);
    if (this.dealtToday(inv.number)) return json({ error: "You have already made your deal today." }, 409);
    if (this.sql.exec(`SELECT COUNT(*) AS n FROM deals WHERE status = 'open' AND a = ?`, inv.number).one().n) return json({ error: "You already have an offer waiting." }, 409);
    if (this.balance(inv) < DEAL_STAKE) return json({ error: `You need ${DEAL_STAKE} coins to make a deal.` }, 409);
    this.addCoins(inv.number, -DEAL_STAKE);
    this.sql.exec(`INSERT INTO deals (day, a, b, a_choice, status, created_at) VALUES (?, ?, ?, ?, 'open', ?)`, this.today(), inv.number, other.number, choice, Date.now());
    this.broadcast({ t: "news" });
    return json(this.dealsView(inv));
  }

  async dealAnswer(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    if (this.get("deals_closed", "") === "1") return json({ error: "The tables no longer take deals. The betting room is a casino now." }, 410);
    const body = await readJson(request);
    this.expireDeals();
    if (!this.bettingOpen()) return json({ error: "The betting room is closed." }, 409);
    const rows = this.sql.exec(`SELECT * FROM deals WHERE id = ? AND status = 'open'`, Number(body.id) || 0).toArray();
    if (!rows.length) return json({ error: "That offer is no longer open." }, 404);
    const d = rows[0];
    const now = Date.now();
    // the player who made the offer may take it back
    if (body.cancel) {
      if (d.a !== inv.number) return json({ error: "That is not your offer." }, 403);
      this.addCoins(d.a, DEAL_STAKE);
      this.sql.exec(`UPDATE deals SET status = 'cancelled', settled_at = ? WHERE id = ?`, now, d.id);
      return json(this.dealsView(inv));
    }
    if (d.b !== inv.number) return json({ error: "That offer is not for you." }, 403);
    if (body.decline) {
      this.addCoins(d.a, DEAL_STAKE);
      this.sql.exec(`UPDATE deals SET status = 'declined', settled_at = ? WHERE id = ?`, now, d.id);
      this.broadcast({ t: "news" });
      return json(this.dealsView(inv));
    }
    const choice = body.choice === "c" || body.choice === "b" ? body.choice : null;
    if (!choice) return json({ error: "Choose Cooperate or Betray." }, 400);
    if (inv.out) return json({ error: "You are out of the game." }, 403);
    if (this.dealtToday(inv.number)) return json({ error: "You have already made your deal today." }, 409);
    if (this.dealtToday(d.a)) return json({ error: "That player has already made a deal today." }, 409);
    if (this.balance(inv) < DEAL_STAKE) return json({ error: `You need ${DEAL_STAKE} coins to make a deal.` }, 409);
    const key = d.a_choice + choice;
    const aNet = DEAL_PAY[key][0];
    const bNet = DEAL_PAY[key][1];
    this.addCoins(d.a, DEAL_STAKE + aNet); // the first player's stake comes back, changed by the result
    this.addCoins(d.b, bNet);
    this.sql.exec(`UPDATE deals SET status = 'done', b_choice = ?, a_net = ?, b_net = ?, settled_at = ? WHERE id = ?`, choice, aNet, bNet, now, d.id);
    this.broadcast({ t: "news" });
    return json(Object.assign({ result: { with: d.a, mine: choice, theirs: d.a_choice, net: bNet } }, this.dealsView(inv)));
  }

  // ---------- the night's match: Six Vaults ----------

  night() {
    return JSON.parse(this.get("night", "null"));
  }

  nightResult() {
    return JSON.parse(this.get("night_result", "null"));
  }

  // Everyone still in the game, by number.
  activeNumbers() {
    return this.sql
      .exec(`SELECT number FROM invites WHERE status = 'accepted' AND tester = 0 AND avatar IS NOT NULL AND out = 0 ORDER BY number`)
      .toArray()
      .map((r) => r.number);
  }

  // A player's row for the night. Someone who walks in after it began is handed a clue nobody holds yet.
  nightRow(inv, night) {
    let rows = this.sql.exec(`SELECT * FROM night_plays WHERE number = ?`, inv.number).toArray();
    if (!rows.length && night && night.status === "open" && !inv.out) {
      const taken = this.sql.exec(`SELECT clue FROM night_plays`).toArray().map((r) => r.clue);
      const clue = spareClue(taken);
      if (!clue) return null;
      this.sql.exec(`INSERT INTO night_plays (number, clue) VALUES (?, ?)`, inv.number, clue);
      rows = this.sql.exec(`SELECT * FROM night_plays WHERE number = ?`, inv.number).toArray();
    }
    return rows.length ? rows[0] : null;
  }

  // The few lines every screen needs: is a night on, when does it end, has this player opened, is there a result to watch.
  nightBrief(inv) {
    const night = this.night();
    if (!night) return null;
    if (night.game === "ladder") return this.ladderBrief(inv, night);
    const row = this.nightRow(inv, night);
    return {
      n: night.n,
      game: night.game,
      status: night.status,
      endsAt: night.endsAt || "",
      opened: !!(row && row.a),
      unseen: night.status === "done" && !!row && !row.seen,
    };
  }

  // What is told to everyone once the night is over.
  publicResult() {
    const r = this.nightResult();
    if (!r) return null;
    return { layout: r.layout, plays: r.plays, gold: r.gold, rank: r.rank, prize: r.prize, last: r.last, duel: r.duel, out: r.out, undecided: r.undecided };
  }

  nightView(inv) {
    const night = this.night();
    if (!night) return { on: false, rules: RULES, coins: this.balance(inv), out: inv.out || 0 };
    if (night.game === "ladder") return this.ladderView(inv, night);
    const row = this.nightRow(inv, night);
    const coins = this.balance(inv);
    const view = {
      on: true,
      n: night.n,
      game: night.game,
      status: night.status,
      endsAt: night.endsAt || "",
      rules: RULES,
      you: inv.number,
      out: inv.out || 0,
      playing: !!row,
      clue: row ? clueText(row.clue) : "",
      bought: row && row.bought ? clueText(row.bought) : "",
      opened: row && row.a ? [row.a, row.b] : null,
      throws: row && row.throws ? row.throws.split("") : null,
      coins,
      canBuy: !!row && night.status === "open" && !row.bought && !row.a && (coins || 0) >= RULES.cluePrice,
    };
    if (night.status === "done") {
      view.result = this.publicResult();
      view.seen = row ? !!row.seen : true;
    }
    return view;
  }

  nightGet(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    return json(this.nightView(inv));
  }

  // The night's player, or the reason they cannot act.
  nightPlayer(request) {
    const inv = this.inHall(request);
    if (!inv) return { error: json({ error: "You are not in the hall yet." }, 403) };
    if (inv.out) return { error: json({ error: "You are out of the game." }, 403) };
    const night = this.night();
    if (!night || night.status !== "open" || night.game === "ladder") return { error: json({ error: "No match is being played right now." }, 409) };
    const row = this.nightRow(inv, night);
    if (!row) return { error: json({ error: "You are not in tonight's match." }, 409) };
    return { inv, night, row };
  }

  // The shop: one more true clue, for a coin.
  async nightBuy(request) {
    const p = this.nightPlayer(request);
    if (p.error) return p.error;
    if (p.row.a) return json({ error: "You have already opened your vaults." }, 409);
    if (p.row.bought) return json({ error: "The shop sells each player one clue." }, 409);
    if ((this.balance(p.inv) || 0) < RULES.cluePrice) return json({ error: "A clue costs " + RULES.cluePrice + " coin. You do not have it." }, 409);
    this.addCoins(p.inv.number, -RULES.cluePrice);
    this.sql.exec(`UPDATE night_plays SET bought = ? WHERE number = ?`, shopClue(p.row.clue), p.inv.number);
    this.broadcast({ t: "news" });
    return json(this.nightView(this.inHall(request)));
  }

  // Open two vaults. It is sealed and final, and nobody is shown what was inside until the night ends.
  async nightOpen(request) {
    const p = this.nightPlayer(request);
    if (p.error) return p.error;
    if (p.row.a) return json({ error: "You have already opened your vaults." }, 409);
    const body = await readJson(request);
    const picks = Array.isArray(body.vaults) ? body.vaults.map(Number) : [];
    if (picks.length !== RULES.open || picks.some((v) => !Number.isInteger(v) || v < 1 || v > RULES.vaults) || picks[0] === picks[1]) {
      return json({ error: "Choose two different vaults." }, 400);
    }
    if (!validThrows(body.throws)) return json({ error: "Seal five throws: rock, paper or scissors." }, 400);
    picks.sort((x, y) => x - y);
    this.sql.exec(`UPDATE night_plays SET a = ?, b = ?, throws = ?, opened_at = ? WHERE number = ?`, picks[0], picks[1], body.throws.join(""), Date.now(), p.inv.number);
    this.broadcast({ t: "news" });
    return json(this.nightView(this.inHall(request)));
  }

  nightSeen(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    this.sql.exec(`UPDATE night_plays SET seen = 1 WHERE number = ?`, inv.number);
    this.sql.exec(`UPDATE ladder_players SET seen = 1 WHERE number = ?`, inv.number);
    return json({ ok: true });
  }

  maybeEndNight() {
    const night = this.night();
    if (!night || night.status !== "open" || !night.endsAt) return;
    const at = Date.parse(night.endsAt);
    if (!Number.isNaN(at) && Date.now() >= at) night.game === "ladder" ? this.closeLadderStage() : this.endNight();
  }

  // Close the vaults: count the gold, pay the three highest amounts, and send one player home.
  endNight() {
    const night = this.night();
    if (!night || night.status !== "open" || night.game === "ladder") return null;
    const players = this.activeNumbers();
    const plays = {};
    const shown = {};
    for (const r of this.sql.exec(`SELECT * FROM night_plays WHERE a IS NOT NULL`).toArray()) {
      if (!players.includes(r.number)) continue;
      plays[r.number] = { a: r.a, b: r.b, throws: (r.throws || "").split("") };
      shown[r.number] = [r.a, r.b];
    }
    const coins = {};
    for (const p of this.sql.exec(`SELECT number, coins, extra FROM invites WHERE status = 'accepted' AND tester = 0 AND out = 0`).toArray()) coins[p.number] = (p.coins || 0) + (p.extra || 0);
    const result = settle(players, plays, coins);
    for (const n of players) if (result.prize[n]) this.addCoins(n, result.prize[n]);
    if (result.out != null) this.sql.exec(`UPDATE invites SET out = ? WHERE number = ?`, night.n, result.out);
    this.set("night_result", JSON.stringify({ ...result, plays: shown, players, endedAt: Date.now() }));
    this.set("night", JSON.stringify({ ...night, status: "done" }));
    this.broadcast({ t: "news" });
    return result;
  }

  async hostNightStart(request) {
    const body = await readJson(request);
    if (this.phase() !== "revealed") return json({ error: "Open the bags first. Players need coins for the shop." }, 409);
    const before = this.night();
    if (before && before.status === "open") return json({ error: "A match is already being played." }, 409);
    const players = this.activeNumbers();
    if (players.length < 2) return json({ error: "A match needs at least two players." }, 409);
    let endsAt = "";
    if (body.endsAt) {
      const at = Date.parse(String(body.endsAt));
      if (Number.isNaN(at)) return json({ error: "That date could not be read." }, 400);
      if (at <= Date.now()) return json({ error: "The vaults must close in the future." }, 400);
      endsAt = new Date(at).toISOString();
    }
    if (body.game === "ladder") return this.startLadder(before, players, endsAt, body);
    this.sql.exec(`DELETE FROM night_plays`);
    const hands = dealClues(players);
    for (const n of players) this.sql.exec(`INSERT INTO night_plays (number, clue) VALUES (?, ?)`, n, hands[n]);
    this.set("night", JSON.stringify({ n: (before ? before.n : 0) + 1, game: "vaults", status: "open", startedAt: Date.now(), endsAt }));
    this.set("night_result", "null");
    this.broadcast({ t: "news" });
    return json({ ok: true, players: players.length });
  }

  hostNightEnd() {
    const night = this.night();
    if (!night || night.status !== "open") return json({ error: "No match is being played." }, 409);
    if (night.game === "ladder") return json({ error: "The Ladder ends when its last stage is closed." }, 409);
    this.endNight();
    return json({ ok: true, result: this.publicResult() });
  }

  // Undo the night, for testing: prizes and clue money go back, and whoever it sent home returns.
  hostNightReset() {
    const night = this.night();
    if (!night) return json({ ok: true });
    if (night.game === "ladder") return this.resetLadder(night);
    const result = this.nightResult();
    if (result) for (const n of Object.keys(result.prize || {})) if (result.prize[n]) this.addCoins(Number(n), -result.prize[n]);
    for (const r of this.sql.exec(`SELECT number FROM night_plays WHERE bought IS NOT NULL`).toArray()) this.addCoins(r.number, RULES.cluePrice);
    this.sql.exec(`UPDATE invites SET out = 0 WHERE out = ?`, night.n);
    this.sql.exec(`DELETE FROM night_plays`);
    this.set("night", JSON.stringify(night.n > 1 ? { n: night.n - 1, game: night.game, status: "done" } : null));
    this.set("night_result", "null");
    this.broadcast({ t: "news" });
    return json({ ok: true });
  }

  // The GM sends a player home, or brings one back. Also settles a tie the throws and the coins could not.
  async hostOut(request) {
    const body = await readJson(request);
    const n = Number(body.number);
    const rows = this.sql.exec(`SELECT number, out FROM invites WHERE status = 'accepted' AND tester = 0 AND number = ?`, Number.isInteger(n) ? n : -1).toArray();
    if (!rows.length) return json({ error: "That player is not in the game." }, 400);
    const night = this.night();
    const mark = body.out === false ? 0 : Math.max(1, night ? night.n : 1);
    this.sql.exec(`UPDATE invites SET out = ? WHERE number = ?`, mark, n);
    if (!mark) this.set("last_words:" + n, "null"); // back in the game: no last words
    const result = this.nightResult();
    if (result && mark && result.out == null && (result.undecided || []).includes(n)) {
      result.out = n;
      result.undecided = [];
      this.set("night_result", JSON.stringify(result));
    }
    this.broadcast({ t: "news" });
    return json({ ok: true });
  }

  hostNightView() {
    const night = this.night();
    if (!night) return null;
    if (night.game === "ladder") return this.hostLadderView(night);
    const rows = this.sql.exec(`SELECT * FROM night_plays ORDER BY number`).toArray();
    return {
      ...night,
      layout: GOLD,
      players: rows.map((r) => ({
        n: r.number,
        clue: clueText(r.clue),
        bought: r.bought ? clueText(r.bought) : "",
        opened: r.a ? [r.a, r.b] : null,
        gold: r.a ? GOLD[r.a - 1] + GOLD[r.b - 1] : null,
        throws: r.throws || "",
      })),
      result: this.nightResult(),
    };
  }

  // ---------- Game: The Ladder ----------
  // The rules live in public/ladder.js, shared with the players' screens. Here: who has sealed what, and the closing of stages.

  ladderDuels() {
    return JSON.parse(this.get("ladder_duels", "[]"));
  }

  // The cards each player has already played, from the stages that are closed. Everyone may see these.
  ladderUsed(players, duels) {
    const used = {};
    for (const n of players) used[n] = [];
    for (const d of duels) {
      if (used[d.a]) used[d.a].push(d.ca);
      if (used[d.b]) used[d.b].push(d.cb);
    }
    return used;
  }

  ladderBoostsSpent(n, duels) {
    return duels.reduce((k, d) => k + (d.a === n && d.ba ? 1 : 0) + (d.b === n && d.bb ? 1 : 0), 0);
  }

  ladderSealOf(n, stage) {
    const rows = this.sql.exec(`SELECT plays FROM ladder_seals WHERE number = ? AND stage = ?`, n, stage).toArray();
    return rows.length ? JSON.parse(rows[0].plays) : null;
  }

  // The duels of the open stage that are already decided, because both players have submitted.
  // They count on the ladder at once. Their cards stay face down until the stage closes.
  ladderLive(night) {
    if (night.status !== "open") return [];
    const seals = new Map(this.sql.exec(`SELECT number, plays FROM ladder_seals WHERE stage = ?`, night.stage).toArray().map((r) => [r.number, JSON.parse(r.plays)]));
    const per = LADDER.RULES.perStage, out = [];
    for (const pairs of LADDER.rounds(night.players).slice((night.stage - 1) * per, night.stage * per)) {
      for (const [a, b] of pairs) {
        const pa = (seals.get(a) || []).find((p) => p.opp === b), pb = (seals.get(b) || []).find((p) => p.opp === a);
        if (pa && pb) out.push({ stage: night.stage, a, b, ca: pa.card, cb: pb.card, ba: pa.boost ? 1 : 0, bb: pb.boost ? 1 : 0 });
      }
    }
    return out;
  }

  // The talk of a closed stage. First choice, a true upset: a win where the winning card ranks below the losing
  // one (a 2 over a Joker, or a boosted card over a higher one), the wider the gap the better. A higher card nearly
  // always wins, so when there is no upset it is the strongest card that fell, by the narrowest margin.
  ladderUpset(duels, stage) {
    const rank = (c) => (LADDER.isJoker(c) ? 15 : LADDER.power(c));
    let upset = null, fall = null;
    for (const d of duels) {
      if (d.stage !== stage) continue;
      if (d.fa || d.fb) continue; // a forfeit is nobody's upset
      const r = LADDER.duel(d.ca, d.ba, d.cb, d.bb);
      if (!r) continue;
      const w = r > 0 ? [d.a, d.ca, d.ba] : [d.b, d.cb, d.bb], l = r > 0 ? [d.b, d.cb, d.bb] : [d.a, d.ca, d.ba];
      const x = { stage, w: w[0], cw: w[1], bw: w[2], l: l[0], cl: l[1], bl: l[2], gap: rank(l[1]) - rank(w[1]), high: rank(l[1]) };
      if (x.gap > 0 && (!upset || x.gap > upset.gap)) upset = x;
      if (!fall || x.high > fall.high || (x.high === fall.high && x.gap > fall.gap)) fall = x;
    }
    const pick = upset || fall;
    return pick ? { kind: upset ? "upset" : "fall", stage, w: pick.w, cw: pick.cw, bw: pick.bw, l: pick.l, cl: pick.cl, bl: pick.bl } : null;
  }

  ladderSubmitted(night) {
    const rows = this.sql.exec(`SELECT number FROM ladder_seals WHERE stage = ?`, night.stage).toArray().map((r) => r.number);
    return night.players.filter((n) => rows.includes(n));
  }

  ladderPlayer(n) {
    const rows = this.sql.exec(`SELECT * FROM ladder_players WHERE number = ?`, n).toArray();
    return rows.length ? rows[0] : null;
  }

  ladderBrief(inv, night) {
    const row = this.ladderPlayer(inv.number);
    return {
      n: night.n,
      game: "ladder",
      status: night.status,
      endsAt: night.endsAt || "",
      stage: night.stage,
      stages: night.stages,
      opened: night.status === "open" && !!row && !!this.ladderSealOf(inv.number, night.stage),
      // has this player ever submitted cards in this game? Then they have had the rules, whatever their phone
      // remembers: a private tab forgets, and must not send them back to the attendant.
      played: this.sql.exec(`SELECT COUNT(*) AS c FROM ladder_seals WHERE number = ?`, inv.number).one().c > 0,
      // how many have submitted this stage: the play screen redraws when it changes
      subs: night.status === "open" ? this.ladderSubmitted(night).length : 0,
      // how many stages have closed: every player is shown the reveal of the last one, once
      closed: night.status === "open" ? night.stage - 1 : night.stages,
      // has this player already been shown the reveal of that stage? Kept here, not only on their phone, so it
      // plays by itself once and never again, whatever browser they come back in. The reveal of the first stage
      // of Game 1 has had its day: it no longer plays by itself for anyone, and stays in the bell.
      revealSeen: (() => {
        const closed = night.status === "open" ? night.stage - 1 : night.stages;
        if (night.n === 1 && closed === 1) return true;
        return (JSON.parse(this.get("reveal_seen", "{}"))[night.n + ":" + inv.number] || 0) >= closed;
      })(),
      unseen: night.status === "done" && !!row && !row.seen,
    };
  }

  ladderView(inv, night) {
    const players = night.players;
    const you = inv.number;
    const row = this.ladderPlayer(you);
    const playing = !!row && players.includes(you);
    const duels = this.ladderDuels();
    const used = this.ladderUsed(players, duels);
    const results = [];
    for (let s = 1; s <= night.stages; s++) {
      const mine = duels.filter((d) => d.stage === s && (d.a === you || d.b === you));
      if (!mine.length) continue;
      results.push({
        stage: s,
        duels: mine.map((d) => {
          const am = d.a === you;
          const s = LADDER.score(d);
          return { opp: am ? d.b : d.a, mine: am ? d.ca : d.cb, theirs: am ? d.cb : d.ca, mb: am ? d.ba : d.bb, tb: am ? d.bb : d.ba, r: am ? s[0] : s[1], mf: (am ? d.fa : d.fb) ? 1 : 0, tf: (am ? d.fb : d.fa) ? 1 : 0 };
        }),
      });
    }
    const sealed = playing && night.status === "open" ? this.ladderSealOf(you, night.stage) : null;
    const liveDuels = this.ladderLive(night);
    const submitted = night.status === "open" ? this.ladderSubmitted(night) : [];
    // this stage's duels for this player. Once both have submitted the duel is over, and the two who fought it
    // are shown each other's card at once. Nobody else is shown those cards until the stage closes.
    const live = playing && night.status === "open" ? (LADDER.stagesFor(players, you)[night.stage - 1] || []).map((opp) => {
      const d = liveDuels.find((x) => (x.a === you && x.b === opp) || (x.b === you && x.a === opp));
      if (!d) return { opp, r: null, oppIn: submitted.includes(opp) };
      const r = LADDER.duel(d.ca, d.ba, d.cb, d.bb);
      return { opp, r: d.a === you ? r : -r, oppIn: true, theirs: d.a === you ? d.cb : d.ca, tb: d.a === you ? d.bb : d.ba };
    }) : [];
    const coins = this.balance(inv);
    const held = sealed ? sealed.filter((p) => p.boost).length * LADDER.RULES.boostPrice : 0;
    const result = night.status === "done" ? this.nightResult() : null;
    return {
      on: true,
      game: "ladder",
      n: night.n,
      status: night.status,
      you,
      playing,
      out: inv.out || 0,
      endsAt: night.endsAt || "",
      stage: night.stage,
      stages: night.stages,
      opponents: playing ? LADDER.stagesFor(players, you) : [],
      hand: playing ? LADDER.CARDS.filter((c) => !used[you].includes(c)) : [],
      sealed,
      boostsLeft: playing ? LADDER.RULES.boosts - this.ladderBoostsSpent(you, duels) : 0,
      coins,
      // what could be spent on boosts if this stage's cards were laid again: the coins held by the seal count
      purse: (coins || 0) + held,
      used,
      results,
      // who has submitted cards for this stage. Everyone may see who; nobody is shown which cards.
      submitted,
      upset: this.ladderUpset(duels, night.status === "open" ? night.stage - 1 : night.stages),
      live,
      liveCount: liveDuels.length,
      // the last closed stage, for the reveal every player is shown: every duel of it, and the ladder as it stood
      mega: (() => {
        const st = night.status === "open" ? night.stage - 1 : night.stages;
        if (st < 1) return null;
        const upto = duels.filter((d) => d.stage <= st);
        return {
          stage: st,
          duels: duels.filter((d) => d.stage === st).map((d) => { const sc = LADDER.score(d); return { a: d.a, b: d.b, ca: d.ca, cb: d.cb, ba: d.ba, bb: d.bb, fa: d.fa ? 1 : 0, fb: d.fb ? 1 : 0, pa: sc[0], pb: sc[1] }; }),
          table: LADDER.table(players, upto).map((r) => ({ n: r.n, pts: r.pts, w: r.w, l: r.l })),
          upset: this.ladderUpset(duels, st),
        };
      })(),
      seenStage: playing ? row.seen_stage : night.stage,
      table: LADDER.table(players, duels.concat(liveDuels)),
      rules: LADDER.RULES,
      result: result ? { out: result.out, last: result.last, prizes: result.prizes } : null,
      seen: row ? !!row.seen : true,
      bet: (() => { const b = this.betOf(you); const mine = LADDER.table(players, duels).find((r) => r.n === you); return b ? { score: b.score, stake: b.stake, mult: b.mult, pays: b.stake * b.mult, won: night.status === "done" && !!mine ? mine.pts === b.score : null } : null; })(),
    };
  }

  // Seal a card against each of this stage's opponents. It can be laid again until the stage closes.
  // A boost is paid for when it is sealed, and handed back if it is taken off.
  async ladderSeal(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    if (inv.out) return json({ error: "You are out of the game." }, 403);
    const night = this.night();
    if (!night || night.game !== "ladder" || night.status !== "open") return json({ error: "No stage is open right now." }, 409);
    const you = inv.number;
    if (!this.ladderPlayer(you) || !night.players.includes(you)) return json({ error: "You are not in this game." }, 409);
    const body = await readJson(request);
    const opps = LADDER.stagesFor(night.players, you)[night.stage - 1] || [];
    const duels = this.ladderDuels();
    const used = this.ladderUsed(night.players, duels)[you];
    const given = Array.isArray(body.plays) ? body.plays : [];
    const plays = [];
    for (const opp of opps) {
      const p = given.find((x) => x && Number(x.opp) === opp);
      if (!p || !LADDER.CARDS.includes(p.card)) return json({ error: "Play one card against each opponent." }, 400);
      if (used.includes(p.card)) return json({ error: "You have already played the " + LADDER.label(p.card) + "." }, 400);
      if (plays.some((x) => x.card === p.card)) return json({ error: "Each card can be played once." }, 400);
      if (p.boost && LADDER.isJoker(p.card)) return json({ error: "A Joker cannot be boosted. Take the +2 off it." }, 400);
      plays.push({ opp, card: p.card, boost: p.boost ? 1 : 0 });
    }
    if (this.ladderSealOf(you, night.stage)) return json({ error: "You have already submitted your cards for this stage. They cannot be changed." }, 409);
    const want = plays.filter((p) => p.boost).length;
    if (this.ladderBoostsSpent(you, duels) + want > LADDER.RULES.boosts) return json({ error: "You can boost " + LADDER.RULES.boosts + " cards in the whole game." }, 400);
    const cost = want * LADDER.RULES.boostPrice;
    if (cost > 0 && (this.balance(inv) || 0) < cost) return json({ error: "A boost costs " + LADDER.RULES.boostPrice + " coin. You do not have it." }, 409);
    if (cost) this.addCoins(you, -cost);
    this.sql.exec(`INSERT INTO ladder_seals (number, stage, plays, at) VALUES (?, ?, ?, ?)`, you, night.stage, JSON.stringify(plays), Date.now());
    // a duel is decided the moment both players have submitted: the two are told, and it is news for the rest.
    // An opponent who has not submitted is told that this player is waiting for them.
    const day = this.puzzleDay();
    for (const opp of opps) {
      const theirs = this.ladderSealOf(opp, night.stage);
      this.sql.exec(`INSERT INTO notices (kind, n, m, day, at) VALUES (?, ?, ?, ?, ?)`, theirs ? "duel" : "wait", you, opp, day, Date.now());
      if (theirs) {
        const mine = plays.find((p) => p.opp === opp), other = theirs.find((p) => p.opp === you);
        if (mine && other) this.settleDuelBets(night.stage, you, opp, LADDER.duel(mine.card, mine.boost, other.card, other.boost));
      }
    }
    // the moment every player still in the game has sealed, the cards are turned and the next stage opens
    const out = new Set(this.sql.exec(`SELECT number FROM invites WHERE out != 0`).toArray().map((r) => r.number));
    if (night.players.every((n) => out.has(n) || !!this.ladderSealOf(n, night.stage))) this.closeLadderStage();
    else this.broadcast({ t: "news" });
    return json(this.ladderView(this.inHall(request), this.night()));
  }

  // A player's page says it has played the reveal of a closed stage. Kept for the GM alone, to know who has seen it.
  async ladderRevealSeen(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const night = this.night();
    if (!night || night.game !== "ladder") return json({ error: "No game is being played." }, 409);
    const body = await readJson(request);
    const closed = night.status === "done" ? night.stages : night.stage - 1;
    const stage = Math.max(0, Math.min(closed, Number(body.stage) || 0));
    const seen = JSON.parse(this.get("reveal_seen", "{}"));
    const key = night.n + ":" + inv.number;
    if (stage > (seen[key] || 0)) { seen[key] = stage; this.set("reveal_seen", JSON.stringify(seen)); }
    return json({ ok: true });
  }

  ladderStageSeen(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const night = this.night();
    if (!night || night.game !== "ladder") return json({ error: "No game is being played." }, 409);
    const closed = night.status === "done" ? night.stages : night.stage - 1;
    this.sql.exec(`UPDATE ladder_players SET seen_stage = ? WHERE number = ?`, closed, inv.number);
    return json(this.ladderView(inv, night));
  }

  startLadder(before, players, endsAt, body) {
    const minutes = Number(body.stageMinutes);
    const stageMinutes = Number.isFinite(minutes) && minutes > 0 ? Math.min(minutes, 7 * 24 * 60) : 0;
    if (!endsAt && stageMinutes) endsAt = new Date(Date.now() + stageMinutes * 60000).toISOString();
    this.sql.exec(`DELETE FROM ladder_seals`);
    this.sql.exec(`DELETE FROM ladder_players`);
    this.sql.exec(`DELETE FROM ladder_bets`);
    this.sql.exec(`DELETE FROM duel_bets`);
    this.sql.exec(`DELETE FROM notices WHERE kind IN ('duel', 'wait', 'betwon', 'betlost', 'betlevel')`);
    for (const n of players) this.sql.exec(`INSERT INTO ladder_players (number) VALUES (?)`, n);
    this.set("ladder_duels", "[]");
    this.set("night", JSON.stringify({ n: (before ? before.n : 0) + 1, game: "ladder", status: "open", startedAt: Date.now(), endsAt, stage: 1, stages: LADDER.stageCount(players), players, stageMinutes }));
    this.set("night_result", "null");
    this.broadcast({ t: "news" });
    return json({ ok: true, players: players.length });
  }

  // Close the stage: every sealed card is turned. A player who sealed nothing forfeits: they lose all their duels of the stage and their lowest cards are burned.
  // After the last stage the ladder is final: the top three are paid and the bottom player goes home.
  closeLadderStage() {
    const night = this.night();
    if (!night || night.game !== "ladder" || night.status !== "open") return null;
    const players = night.players;
    const duels = this.ladderDuels();
    const used = this.ladderUsed(players, duels);
    const laid = {};
    for (const n of players) {
      const opps = LADDER.stagesFor(players, n)[night.stage - 1] || [];
      const hand = LADDER.CARDS.filter((c) => !used[n].includes(c));
      const seal = this.ladderSealOf(n, night.stage);
      const ok = seal && opps.every((o) => seal.some((p) => p.opp === o && hand.includes(p.card)));
      laid[n] = {};
      if (ok) for (const p of seal) laid[n][p.opp] = [p.card, p.boost ? 1 : 0];
      else LADDER.lowest(hand, opps.length).forEach((c, i) => { laid[n][opps[i]] = [c, 0, 1]; }); // forfeit: lowest cards burned
    }
    const per = LADDER.RULES.perStage;
    for (const pairs of LADDER.rounds(players).slice((night.stage - 1) * per, night.stage * per)) {
      for (const [a, b] of pairs) duels.push({ stage: night.stage, a, b, ca: laid[a][b][0], cb: laid[b][a][0], ba: laid[a][b][1], bb: laid[b][a][1], ...(laid[a][b][2] ? { fa: 1 } : {}), ...(laid[b][a][2] ? { fb: 1 } : {}) });
    }
    this.set("ladder_duels", JSON.stringify(duels));
    // any coin still riding on a duel of this stage is settled now (a duel a no-show was part of)
    for (const d of duels) if (d.stage === night.stage) this.settleDuelBets(d.stage, d.a, d.b, d.fa && d.fb ? 0 : LADDER.score(d)[0]);
    if (night.stage >= night.stages) {
      const table = LADDER.table(players, duels);
      const lp = LADDER.lastPlace(players, duels);
      const prizes = {};
      LADDER.RULES.prizes.forEach((coins, i) => { if (table[i]) prizes[table[i].n] = coins; });
      for (const n of Object.keys(prizes)) this.addCoins(Number(n), prizes[n]);
      this.settleBets(table);
      if (lp.out != null) this.sql.exec(`UPDATE invites SET out = ? WHERE number = ?`, night.n, lp.out);
      this.set("night_result", JSON.stringify({ game: "ladder", out: lp.out, last: lp.last, undecided: lp.out == null ? lp.level : [], prizes, prize: prizes, endedAt: Date.now() }));
      this.set("night", JSON.stringify({ ...night, status: "done", endsAt: "" }));
    } else {
      const endsAt = night.stageMinutes ? new Date(Date.now() + night.stageMinutes * 60000).toISOString() : "";
      // the treasury can be set to open the moment the first stage closes
      if (night.stage === 1) this.treasuryStartIfArmed();
      if (endsAt) this.ctx.storage.setAlarm(Date.parse(endsAt) + 2000);
      this.set("night", JSON.stringify({ ...night, stage: night.stage + 1, endsAt }));
    }
    this.broadcast({ t: "news" });
    return this.night();
  }

  // Set, change or remove the time the open stage closes by itself.
  async hostLadderEnds(request) {
    const night = this.night();
    if (!night || night.game !== "ladder" || night.status !== "open") return json({ error: "No stage is open." }, 409);
    const body = await readJson(request);
    let endsAt = "";
    if (body.endsAt) {
      const at = Date.parse(body.endsAt);
      if (Number.isNaN(at) || at <= Date.now()) return json({ error: "Choose a time that is still to come." }, 400);
      endsAt = new Date(at).toISOString();
      this.ctx.storage.setAlarm(at + 2000);
    }
    this.set("night", JSON.stringify({ ...night, endsAt }));
    this.broadcast({ t: "news" });
    return json({ ok: true, endsAt });
  }

  hostLadderStage() {
    const night = this.night();
    if (!night || night.game !== "ladder" || night.status !== "open") return json({ error: "No stage is open." }, 409);
    const after = this.closeLadderStage();
    return json({ ok: true, status: after.status, stage: after.stage });
  }

  // Undo the game, for testing: prizes and boost coins go back, and whoever it sent home returns.
  resetLadder(night) {
    const result = this.nightResult();
    if (result) for (const n of Object.keys(result.prizes || {})) this.addCoins(Number(n), -result.prizes[n]);
    const duels = this.ladderDuels();
    for (const n of night.players) {
      let spent = this.ladderBoostsSpent(n, duels);
      if (night.status === "open") spent += (this.ladderSealOf(n, night.stage) || []).filter((p) => p.boost).length;
      if (spent) this.addCoins(n, spent * LADDER.RULES.boostPrice);
    }
    for (const b of this.sql.exec(`SELECT * FROM ladder_bets`).toArray()) this.addCoins(b.number, b.stake - b.paid);
    this.sql.exec(`DELETE FROM notices WHERE kind IN ('duel', 'wait', 'betwon', 'betlost', 'betlevel')`);
    for (const b of this.sql.exec(`SELECT * FROM duel_bets`).toArray()) this.addCoins(b.number, b.stake - b.paid);
    this.sql.exec(`DELETE FROM duel_bets`);
    this.sql.exec(`DELETE FROM ladder_bets`);
    this.sql.exec(`UPDATE invites SET out = 0 WHERE out = ?`, night.n);
    this.sql.exec(`DELETE FROM ladder_seals`);
    this.sql.exec(`DELETE FROM ladder_players`);
    this.set("ladder_duels", "[]");
    this.set("night", JSON.stringify(night.n > 1 ? { n: night.n - 1, game: "vaults", status: "done" } : null));
    this.set("night_result", "null");
    this.broadcast({ t: "news" });
    return json({ ok: true });
  }

  hostLadderView(night) {
    const duels = this.ladderDuels();
    return {
      ...night,
      sealed: night.status === "open" ? night.players.filter((n) => !!this.ladderSealOf(n, night.stage)) : [],
      table: LADDER.table(night.players, duels.concat(this.ladderLive(night))),
      bets: this.sql.exec(`SELECT number, score, stake, stage, mult, paid FROM ladder_bets ORDER BY number`).toArray(),
      duelBets: this.sql.exec(`SELECT number, stage, a, b, pick, status, paid FROM duel_bets ORDER BY id`).toArray(),
      // for the GM alone: who has been shown the reveal of the last closed stage
      reveal: (() => {
        const closed = night.status === "done" ? night.stages : night.stage - 1;
        const seen = JSON.parse(this.get("reveal_seen", "{}"));
        return { stage: closed, seen: night.players.filter((n) => (seen[night.n + ":" + n] || 0) >= closed) };
      })(),
      // For the GM alone: every card each player has sealed or played, and when they were last in the estate.
      // This is sent only on the host's own routes, never to a player.
      choices: (() => {
        const seen = new Map(this.sql.exec(`SELECT number, at FROM places`).toArray().map((r) => [r.number, r.at]));
        return night.players.map((n) => ({
          n,
          seen: seen.get(n) || 0,
          sealed: night.status === "open" ? this.ladderSealOf(n, night.stage) : null,
          played: duels.filter((d) => d.a === n || d.b === n).map((d) => {
            const am = d.a === n;
            const s = LADDER.score(d);
            return { stage: d.stage, opp: am ? d.b : d.a, card: am ? d.ca : d.cb, boost: am ? d.ba : d.bb, r: am ? s[0] : s[1], forfeit: (am ? d.fa : d.fb) ? 1 : 0 };
          }),
        }));
      })(),
      result: this.nightResult(),
    };
  }

  // ---------- the betting room during The Ladder: a bet on your own final score ----------
  // One bet a player, final once placed. A right guess pays the stake times the stage's number:
  // the earlier the bet, the more it pays. No bets once the last stage has opened.

  betOf(n) {
    const rows = this.sql.exec(`SELECT * FROM ladder_bets WHERE number = ?`, n).toArray();
    return rows.length ? rows[0] : null;
  }

  // Are bets being taken on this game at all (even if this stage is too late)?
  // The betting room takes bets on The Ladder only while it is being played. Once it is over the room is the casino.
  betsOn() {
    const night = this.night();
    return !!night && night.game === "ladder" && night.status === "open" && this.bettingOpen();
  }
  // A player can still look up their own bet on a game of The Ladder that has ended.
  betsKept() {
    const night = this.night();
    return !!night && night.game === "ladder" && this.bettingOpen();
  }

  betsBrief(inv) {
    if (!this.betsOn()) return null;
    const night = this.night();
    const stage = night.status === "open" ? night.stage : night.stages;
    return { taking: night.status === "open" && stage <= BET_PAYS.length, stage, placed: !!this.betOf(inv.number) };
  }

  betView(inv) {
    const night = this.night();
    if (!this.betsKept()) return { on: false, coins: this.balance(inv) };
    const players = night.players;
    const duels = this.ladderDuels();
    const row = LADDER.table(players, duels.concat(this.ladderLive(night))).find((r) => r.n === inv.number);
    const playing = !!row && !!this.ladderPlayer(inv.number);
    const played = row ? row.w + row.l + row.t : 0;
    const left = playing ? players.length - 1 - played : 0;
    const stage = night.status === "open" ? night.stage : night.stages + 1;
    const bet = this.betOf(inv.number);
    const done = night.status === "done";
    return {
      on: true,
      n: night.n,
      you: inv.number,
      playing,
      out: inv.out || 0,
      done,
      stage,
      stages: night.stages,
      pays: BET_PAYS,
      mult: stage <= BET_PAYS.length ? BET_PAYS[stage - 1] : 0,
      taking: !done && stage <= BET_PAYS.length && playing && !inv.out && !bet,
      maxStake: BET_MAX,
      coins: this.balance(inv),
      pts: row ? row.pts : 0,
      left,
      low: row ? row.pts - left : 0,
      high: row ? row.pts + left : 0,
      bet: bet ? { score: bet.score, stake: bet.stake, stage: bet.stage, mult: bet.mult, pays: bet.stake * bet.mult, won: done ? row.pts === bet.score : null, paid: bet.paid } : null,
      duels: this.duelBetView(inv, night),
    };
  }

  betGet(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    return json(this.betView(inv));
  }

  async betPlace(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    if (inv.out) return json({ error: "You are out of the game." }, 403);
    const v = this.betView(inv);
    if (!v.on) return json({ error: "The betting room is closed." }, 409);
    if (v.bet) return json({ error: "You have already placed your bet. It cannot be changed." }, 409);
    if (!v.playing) return json({ error: "You are not in this game." }, 409);
    if (!v.taking) return json({ error: "Bets are closed for this game." }, 409);
    const body = await readJson(request);
    const score = Number(body.score);
    const stake = Number(body.stake);
    if (!Number.isInteger(score) || score < v.low || score > v.high) return json({ error: "Choose a score you can still finish on: from " + v.low + " to " + v.high + "." }, 400);
    if (!Number.isInteger(stake) || stake < 1 || stake > BET_MAX) return json({ error: "Bet 1, 2 or " + BET_MAX + " coins." }, 400);
    if ((v.coins || 0) < stake) return json({ error: "You do not have " + stake + " coins." }, 409);
    this.addCoins(inv.number, -stake);
    this.sql.exec(`INSERT INTO ladder_bets (number, score, stake, stage, mult, at) VALUES (?, ?, ?, ?, ?, ?)`, inv.number, score, stake, v.stage, v.mult, Date.now());
    this.broadcast({ t: "news" });
    return json(this.betView(this.inHall(request)));
  }

  // ----- a coin on someone else's duel -----
  // Open until both of the two have submitted. A right pick returns two coins, a level duel returns the coin, a wrong pick loses it.
  // r is the duel's result from a's side.
  settleDuelBets(stage, a, b, r) {
    const day = this.puzzleDay();
    for (const bet of this.sql.exec(`SELECT * FROM duel_bets WHERE status = 'open' AND stage = ? AND ((a = ? AND b = ?) OR (a = ? AND b = ?))`, stage, a, b, b, a).toArray()) {
      const winner = r > 0 ? a : r < 0 ? b : 0;
      const status = !winner ? "level" : winner === bet.pick ? "won" : "lost";
      const paid = status === "won" ? bet.stake * DUEL_BET.pays : status === "level" ? bet.stake : 0;
      if (paid) this.addCoins(bet.number, paid);
      this.sql.exec(`UPDATE duel_bets SET status = ?, paid = ? WHERE id = ?`, status, paid, bet.id);
      // n carries the picked player, so the line can name the duel without a lookup
      this.sql.exec(`INSERT INTO notices (kind, n, m, day, at) VALUES (?, ?, ?, ?, ?)`, "bet" + status, bet.pick, bet.number, day, Date.now());
    }
  }

  duelBetView(inv, night) {
    if (!night || night.game !== "ladder") return null;
    const me = inv.number;
    const mine = this.sql.exec(`SELECT a, b, pick, stake, status, paid, stage FROM duel_bets WHERE number = ? ORDER BY id DESC`, me).toArray();
    let open = [];
    if (night.status === "open") {
      const subs = this.ladderSubmitted(night);
      const per = LADDER.RULES.perStage;
      for (const pairs of LADDER.rounds(night.players).slice((night.stage - 1) * per, night.stage * per)) {
        for (const [a, b] of pairs) {
          if (a === me || b === me) continue; // never your own duel
          if (subs.includes(a) && subs.includes(b)) continue; // already decided
          if (mine.some((x) => x.stage === night.stage && ((x.a === a && x.b === b) || (x.a === b && x.b === a)))) continue;
          open.push({ a, b, aIn: subs.includes(a), bIn: subs.includes(b) });
        }
      }
    }
    const used = mine.filter((x) => x.stage === night.stage).length;
    return { stake: DUEL_BET.stake, pays: DUEL_BET.pays, perStage: DUEL_BET.perStage, left: Math.max(0, DUEL_BET.perStage - used), open, mine };
  }

  async duelBetPlace(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    if (inv.out) return json({ error: "You are out of the game." }, 403);
    const night = this.night();
    if (!this.betsOn() || night.status !== "open") return json({ error: "The betting room is closed." }, 409);
    const body = await readJson(request);
    const a = Number(body.a), b = Number(body.b), pick = Number(body.pick);
    const v = this.duelBetView(inv, night);
    const duel = v.open.find((d) => (d.a === a && d.b === b) || (d.a === b && d.b === a));
    if (!duel) return json({ error: "That duel is not open for bets. It may just have been decided." }, 409);
    if (pick !== duel.a && pick !== duel.b) return json({ error: "Pick one of the two players." }, 400);
    if (!v.left) return json({ error: "You can bet on " + DUEL_BET.perStage + " duels in a stage." }, 409);
    if ((this.balance(inv) || 0) < DUEL_BET.stake) return json({ error: "A bet costs " + DUEL_BET.stake + " coin. You do not have it." }, 409);
    this.addCoins(inv.number, -DUEL_BET.stake);
    this.sql.exec(`INSERT INTO duel_bets (number, stage, a, b, pick, stake, at) VALUES (?, ?, ?, ?, ?, ?, ?)`, inv.number, night.stage, duel.a, duel.b, pick, DUEL_BET.stake, Date.now());
    this.broadcast({ t: "news" });
    return json(this.betView(this.inHall(request)));
  }

  // The game is over: every bet on the right score is paid.
  settleBets(table) {
    for (const b of this.sql.exec(`SELECT * FROM ladder_bets WHERE paid = 0`).toArray()) {
      const row = table.find((r) => r.n === b.number);
      if (!row || row.pts !== b.score) continue;
      this.addCoins(b.number, b.stake * b.mult);
      this.sql.exec(`UPDATE ladder_bets SET paid = ? WHERE number = ?`, b.stake * b.mult, b.number);
    }
  }

  // ---------- the treasury: one passcode, sixteen puzzles ----------
  // The GM chooses a passcode of sixteen letters. Every player is given one place in it and a picture-logic
  // puzzle of their own; solving it tells them the letter in their place. They tell the others (or do not),
  // and anyone may try the whole passcode at the door. When it opens, every player is paid.
  // The passcode and the grids live only in this game's storage. They are not in the code.

  treasury() {
    return JSON.parse(this.get("treasury", "null"));
  }

  treasuryMake(code, players, said) {
    const order = players.slice();
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    // the boards follow from the passcode alone, so the GM can check all of them before opening the treasury
    let base = 2166136261;
    for (const ch of code) base = Math.imul(base ^ ch.charCodeAt(0), 16777619) >>> 0;
    base = (base % 1000000) + 1;
    const boards = code.split("").map((ch, i) => TREASURY.board(ch, base + i * 31));
    // order[slot] is the player who holds that place; a place nobody holds is open to everyone from the start
    return { on: true, startedAt: Date.now(), code, said: said || code, order: code.split("").map((_, i) => order[i] || 0), boards, help: code.split("").map((_, i) => (order[i] ? 0 : 1)), opened: null, reward: TREASURY_PAY };
  }

  treasuryStartIfArmed() {
    const armed = this.get("treasury_armed", "");
    if (!armed || this.treasury()) return;
    this.set("treasury_armed", "");
    this.treasuryBegin(TREASURY.letters(armed), armed);
  }

  treasuryBegin(code, said) {
    this.sql.exec(`DELETE FROM treasury_known`);
    this.sql.exec(`DELETE FROM treasury_work`);
    this.sql.exec(`DELETE FROM treasury_tries`);
    this.sql.exec(`DELETE FROM notices WHERE kind IN ('tfound', 'thelp', 'topen', 'tsolved')`);
    this.set("treasury", JSON.stringify(this.treasuryMake(code, this.activeNumbers(), said)));
    this.broadcast({ t: "news" });
  }

  treasuryBrief(inv) {
    const t = this.treasury();
    if (!t || !t.on) return null;
    const slot = t.order.indexOf(inv.number);
    const found = new Set(this.sql.exec(`SELECT k.number FROM treasury_known k`).toArray().map((r) => r.number));
    // openedBy and openSeen feed the bell: every player is offered the door opening there until they have watched it
    return { on: true, opened: !!t.opened, openedBy: t.opened ? t.opened.by : 0, openSeen: !!t.opened && (t.saw || []).includes(inv.number), slot, solved: slot >= 0 && this.treasuryKnows(inv.number, slot), found: t.order.filter((n) => n && this.treasuryKnows(n, t.order.indexOf(n))).length, of: t.order.length };
  }

  treasuryKnows(number, slot) {
    return this.sql.exec(`SELECT 1 FROM treasury_known WHERE number = ? AND slot = ?`, number, slot).toArray().length > 0;
  }

  treasuryTriesLeft(number) {
    return Math.max(0, TREASURY_TRIES - this.sql.exec(`SELECT COUNT(*) AS c FROM treasury_tries WHERE number = ?`, number).one().c);
  }

  treasuryView(inv) {
    const t = this.treasury();
    if (!t || !t.on) return { on: false };
    const me = inv.number;
    const known = this.sql.exec(`SELECT slot FROM treasury_known WHERE number = ?`, me).toArray().map((r) => r.slot);
    const owners = new Set(this.sql.exec(`SELECT number, slot FROM treasury_known`).toArray().filter((r) => t.order[r.slot] === r.number).map((r) => r.slot));
    return {
      on: true,
      you: me,
      length: t.code.length,
      reward: t.reward,
      // a player may pay to have their own puzzle solved
      buy: TREASURY_BUY, coins: this.balance(inv) || 0,
      pot: t.reward * this.treasurySeats().length,
      mine: t.order.indexOf(me),
      // each place: who holds it, whether they have found their character, and whether its puzzle is open to all
      slots: t.order.map((n, i) => ({ holder: n, found: owners.has(i), help: !!t.help[i] })),
      // the characters this player has earned, by solving their own puzzle or someone else's
      letters: known.map((slot) => ({ slot, letter: t.code[slot] })),
      triesLeft: this.treasuryTriesLeft(me),
      tries: TREASURY_TRIES,
      // seen: has this player already been shown the door opening? It plays once for each, then only on request.
      opened: t.opened ? { by: t.opened.by, at: t.opened.at, code: t.code, said: t.said || t.code, seen: (t.saw || []).includes(inv.number) } : null,
      out: inv.out || 0,
    };
  }

  treasurySeats() {
    return this.sql.exec(`SELECT number FROM invites WHERE status = 'accepted' AND tester = 0 AND avatar IS NOT NULL ORDER BY number`).toArray().map((r) => r.number);
  }

  treasuryActor(request) {
    const inv = this.inHall(request);
    if (!inv) return { error: json({ error: "You are not in the hall yet." }, 403) };
    const t = this.treasury();
    if (!t || !t.on) return { error: json({ error: "The treasury is not open for play." }, 409) };
    return { inv, t };
  }

  treasuryGet(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    return json(this.treasuryView(inv));
  }

  // May this player work on the puzzle of this place? Their own, or one whose holder asked for help.
  treasuryMay(t, number, slot) {
    return Number.isInteger(slot) && slot >= 0 && slot < t.code.length && (t.order[slot] === number || !!t.help[slot]);
  }

  treasuryPuzzle(request, url) {
    const a = this.treasuryActor(request);
    if (a.error) return a.error;
    const slot = Number(url.searchParams.get("slot"));
    if (!this.treasuryMay(a.t, a.inv.number, slot)) return json({ error: "That puzzle is not open to you." }, 403);
    const b = a.t.boards[slot];
    const work = this.sql.exec(`SELECT cells FROM treasury_work WHERE number = ? AND slot = ?`, a.inv.number, slot).toArray();
    const solved = this.treasuryKnows(a.inv.number, slot);
    // the dealt board is sent, never the finished one; the letter's squares only once it is solved
    return json({ slot, holder: a.t.order[slot], w: TREASURY.W, h: TREASURY.H, source: TREASURY.SOURCE, start: b.start, work: work.length ? work[0].cells : "", solved, letter: solved ? a.t.code[slot] : null, mask: solved ? b.mask : null, cells: solved ? b.sol : null });
  }

  // Is this the board of that place, with its pieces only turned?
  treasuryPieces(t, slot, cells) {
    if (!TREASURY.isBoard(cells)) return false;
    const got = TREASURY.unhex(cells), want = TREASURY.unhex(t.boards[slot].sol);
    return got.every((c, i) => TREASURY.samePiece(c, want[i]));
  }

  async treasuryWork(request) {
    const a = this.treasuryActor(request);
    if (a.error) return a.error;
    const body = await readJson(request);
    const slot = Number(body.slot), cells = String(body.cells || "");
    if (!this.treasuryMay(a.t, a.inv.number, slot)) return json({ error: "That puzzle is not open to you." }, 403);
    if (!this.treasuryPieces(a.t, slot, cells)) return json({ error: "That is not this board." }, 400);
    this.sql.exec(`INSERT INTO treasury_work (number, slot, cells, at) VALUES (?, ?, ?, ?) ON CONFLICT(number, slot) DO UPDATE SET cells = excluded.cells, at = excluded.at`, a.inv.number, slot, cells, Date.now());
    return json({ ok: true });
  }

  // A finished grid. Right: the player learns the letter of that place. The holder is told too, if someone else solved it.
  async treasurySolve(request) {
    const a = this.treasuryActor(request);
    if (a.error) return a.error;
    const body = await readJson(request);
    const slot = Number(body.slot), cells = String(body.cells || "");
    const me = a.inv.number, t = a.t;
    if (!this.treasuryMay(t, me, slot)) return json({ error: "That puzzle is not open to you." }, 403);
    if (!this.treasuryPieces(t, slot, cells)) return json({ error: "That is not this board." }, 400);
    // any arrangement that powers every piece with no loose end is a solution
    if (!TREASURY.powered(TREASURY.unhex(cells)).done) return json({ ok: false, error: "Not yet. Some pieces have no power, or a wire has a loose end." });
    const first = !this.treasuryKnows(me, slot);
    if (first) {
      const day = this.puzzleDay(), holder = t.order[slot];
      this.sql.exec(`INSERT OR IGNORE INTO treasury_known (number, slot, at) VALUES (?, ?, ?)`, me, slot, Date.now());
      if (holder === me) this.sql.exec(`INSERT INTO notices (kind, n, m, day, at) VALUES ('tfound', ?, 0, ?, ?)`, me, day, Date.now());
      else if (holder && !this.treasuryKnows(holder, slot)) {
        // the holder is given their character as well, and told who cracked it
        this.sql.exec(`INSERT OR IGNORE INTO treasury_known (number, slot, at) VALUES (?, ?, ?)`, holder, slot, Date.now());
        this.sql.exec(`INSERT INTO notices (kind, n, m, day, at) VALUES ('tsolved', ?, ?, ?, ?)`, me, holder, day, Date.now());
      }
      this.broadcast({ t: "news" });
    }
    return json({ ok: true, slot, letter: t.code[slot], place: slot + 1, mask: t.boards[slot].mask });
  }

  // A player's page says it has played the door opening. Remembered here, so no browser plays it twice by itself.
  treasurySaw(request) {
    const a = this.treasuryActor(request);
    if (a.error) return a.error;
    if (a.t.opened && !(a.t.saw || []).includes(a.inv.number)) { a.t.saw = (a.t.saw || []).concat([a.inv.number]); this.set("treasury", JSON.stringify(a.t)); }
    return json({ ok: true });
  }

  // A player pays coins and their own puzzle is solved for them: they are given the letter as if they had wired it.
  async treasuryBuy(request) {
    const a = this.treasuryActor(request);
    if (a.error) return a.error;
    const me = a.inv.number, t = a.t, slot = t.order.indexOf(me);
    if (slot < 0) return json({ error: "You hold no place in the passcode." }, 409);
    if (t.opened) return json({ error: "The treasury is already open." }, 409);
    if (this.treasuryKnows(me, slot)) return json({ error: "You already have your letter." }, 409);
    if (this.balance(a.inv) < TREASURY_BUY) return json({ error: `You need ${TREASURY_BUY} coins. You have ${this.balance(a.inv)}.` }, 409);
    this.addCoins(me, -TREASURY_BUY);
    a.inv.extra = (a.inv.extra || 0) - TREASURY_BUY; // the view below is drawn from this record
    this.sql.exec(`INSERT OR IGNORE INTO treasury_known (number, slot, at) VALUES (?, ?, ?)`, me, slot, Date.now());
    this.sql.exec(`INSERT INTO notices (kind, n, m, day, at) VALUES ('tfound', ?, 0, ?, ?)`, me, this.puzzleDay(), Date.now());
    t.bought = (t.bought || []).concat([me]);
    this.set("treasury", JSON.stringify(t));
    this.broadcast({ t: "news" });
    return json({ ok: true, slot, letter: t.code[slot], place: slot + 1, mask: t.boards[slot].mask, cells: t.boards[slot].sol, paid: TREASURY_BUY, view: this.treasuryView(a.inv) });
  }

  // The holder of a place opens their puzzle to everyone, or closes it again.
  async treasuryHelp(request) {
    const a = this.treasuryActor(request);
    if (a.error) return a.error;
    const body = await readJson(request);
    const slot = a.t.order.indexOf(a.inv.number);
    if (slot < 0) return json({ error: "You hold no place in the passcode." }, 409);
    const on = body.on ? 1 : 0;
    if (a.t.help[slot] !== on) {
      a.t.help[slot] = on;
      this.set("treasury", JSON.stringify(a.t));
      if (on) this.sql.exec(`INSERT INTO notices (kind, n, m, day, at) VALUES ('thelp', ?, 0, ?, ?)`, a.inv.number, this.puzzleDay(), Date.now());
      this.broadcast({ t: "news" });
    }
    return json(this.treasuryView(a.inv));
  }

  // Try the whole passcode at the door. A player has a few tries. Right: every seated player is paid.
  async treasuryOpen(request) {
    const a = this.treasuryActor(request);
    if (a.error) return a.error;
    const t = a.t, me = a.inv.number;
    if (a.inv.out) return json({ error: "You are out of the game." }, 403);
    if (t.opened) return json({ error: "The treasury is already open." }, 409);
    const body = await readJson(request);
    const guess = TREASURY.letters(body.code);
    if (guess.length !== t.code.length) return json({ error: "The passcode has " + t.code.length + " letters." }, 400);
    if (!this.treasuryTriesLeft(me)) return json({ error: "You have used your " + TREASURY_TRIES + " tries. Someone else must try." }, 409);
    this.sql.exec(`INSERT INTO treasury_tries (number, guess, at) VALUES (?, ?, ?)`, me, guess, Date.now());
    if (guess !== t.code) {
      const right = guess.split("").filter((ch, i) => ch === t.code[i]).length;
      return json({ ok: false, right, triesLeft: this.treasuryTriesLeft(me) });
    }
    t.opened = { by: me, at: Date.now() };
    this.set("treasury", JSON.stringify(t));
    for (const n of this.treasurySeats()) this.addCoins(n, t.reward);
    this.sql.exec(`INSERT INTO notices (kind, n, m, day, at) VALUES ('topen', ?, 0, ?, ?)`, me, this.puzzleDay(), Date.now());
    // the Gamemaster says the passcode out loud, wherever he stands, until the GM gives him another line
    this.set("gm_line", String(t.said || t.code).slice(0, 160));
    this.broadcast({ t: "gmsay", text: this.get("gm_line", "") });
    this.broadcast({ t: "news" });
    return json({ ok: true, view: this.treasuryView(this.inHall(request)) });
  }

  // The GM: open the treasury now, arm it to open when stage 1 closes, or take it away.
  async hostTreasury(request) {
    const body = await readJson(request);
    if (body.off) {
      const t = this.treasury();
      if (t && t.opened) for (const n of this.treasurySeats()) this.addCoins(n, -t.reward);
      if (t) for (const n of t.bought || []) this.addCoins(n, TREASURY_BUY); // coins paid for a solution come back
      this.set("treasury", "null");
      this.set("treasury_armed", "");
      this.broadcast({ t: "news" });
      return json({ ok: true });
    }
    const code = TREASURY.letters(body.code);
    if (code.length !== 16) return json({ error: "The passcode must be exactly 16 letters, A to Z. This one has " + code.length + "." }, 400);
    if (this.treasury()) return json({ error: "A treasury is already in play. Take it away first." }, 409);
    // what the GM typed, spaces and all, is what the door shows when it opens
    const said = String(body.code || "").toUpperCase().replace(/[^A-Z ,.'!?]/g, "").replace(/\s+/g, " ").trim();
    if (body.arm) { this.set("treasury_armed", said); return json({ ok: true, armed: true }); }
    this.set("treasury_armed", "");
    this.treasuryBegin(code, said);
    return json({ ok: true, started: true });
  }

  hostTreasuryView() {
    const t = this.treasury();
    const armed = this.get("treasury_armed", "");
    if (!t) return { on: false, armed: armed ? armed : "" };
    const known = this.sql.exec(`SELECT number, slot FROM treasury_known`).toArray();
    return {
      on: true, code: t.code, startedAt: t.startedAt, opened: t.opened, bought: t.bought || [], buy: TREASURY_BUY,
      slots: t.order.map((n, i) => ({ place: i + 1, letter: t.code[i], holder: n, found: known.some((k) => k.slot === i && k.number === n), help: !!t.help[i], also: known.filter((k) => k.slot === i && k.number !== n).map((k) => k.number) })),
      tries: this.sql.exec(`SELECT number, guess, at FROM treasury_tries ORDER BY id DESC LIMIT 40`).toArray(),
    };
  }

  // ---------- the Gamemaster's figure in the estate ----------
  // The GM can stand in a room as a figure of their own, steered from the console. It is kept with the players'
  // places under the number 0, so every page is told where it is the same way it is told about players.
  // It never goes down to the dungeon, where standing in a cell means something.

  gmPlace() {
    const r = this.sql.exec(`SELECT room, x, y FROM places WHERE number = 0`).toArray();
    return r.length ? [r[0].room, r[0].x, r[0].y] : null;
  }

  hostGmView() {
    return { gm: this.gmPlace(), line: this.get("gm_line", ""), pos: this.positions(), online: this.onlineNumbers() };
  }

  async hostGmMove(request) {
    const body = await readJson(request);
    if (!body.on) {
      this.sql.exec(`DELETE FROM places WHERE number = 0`);
      this.broadcast({ t: "gmoff" });
      return json(this.hostGmView());
    }
    const room = String(body.r || "");
    const x = Math.round(Number(body.x) * 10) / 10, y = Math.round(Number(body.y) * 10) / 10;
    if (!WORLD_ROOMS.includes(room) || room === "dungeon") return json({ error: "The Gamemaster cannot stand there." }, 400);
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > WORLD_MAX || y > WORLD_MAX) return json({ error: "That is outside the set." }, 400);
    this.sql.exec(
      `INSERT INTO places (number, room, x, y, at) VALUES (0, ?, ?, ?, ?) ON CONFLICT(number) DO UPDATE SET room = excluded.room, x = excluded.x, y = excluded.y, at = excluded.at`,
      room, x, y, Date.now(),
    );
    this.broadcast({ t: "m", n: 0, r: room, x, y });
    return json(this.hostGmView());
  }

  // The line over the Gamemaster's head. It is kept and stays there, in whatever room he stands,
  // until the GM writes another or clears it with an empty one.
  async hostGmSay(request) {
    const body = await readJson(request);
    const text = String(body.text || "").trim().slice(0, 160);
    this.set("gm_line", text);
    this.broadcast({ t: "gmsay", text });
    return json({ ok: true, line: text });
  }

  // ---------- the dungeon: who went down, and when ----------

  doorLog(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const entries = this.sql.exec(`SELECT number, cell, at FROM doorlog ORDER BY id DESC LIMIT 40`).toArray();
    const now = {};
    for (let c = 1; c <= CELLS.length; c++) now[c] = this.cellMates(c);
    return json({ entries: entries.map((e) => ({ n: e.number, cell: e.cell, at: e.at })), now, mine: this.cellOf(inv.number) });
  }

  // ---------- live: who is in the hall right now, and where they walk ----------

  positions() {
    const out = {};
    for (const p of this.sql.exec(`SELECT number, room, x, y FROM places WHERE number != ?`, BO_TESTER_N).toArray()) out[p.number] = [p.room, p.x, p.y];
    return out;
  }

  onlineNumbers() {
    const seen = new Set();
    for (const ws of this.ctx.getWebSockets()) {
      const tag = ws.deserializeAttachment();
      if (tag && tag.n && tag.n !== BO_TESTER_N) seen.add(tag.n); // the GM's seat is never online to anyone
    }
    return [...seen];
  }

  broadcast(message, except) {
    const text = JSON.stringify(message);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except) continue;
      try {
        ws.send(text);
      } catch {
        // a socket that has gone away is cleaned up when it closes
      }
    }
  }

  savePosition(number, room, x, y) {
    x = Number(x);
    y = Number(y);
    if (!WORLD_ROOMS.includes(room)) return null;
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > WORLD_MAX || y > WORLD_MAX) return null;
    x = Math.round(x * 10) / 10;
    y = Math.round(y * 10) / 10;
    const cell = cellAt(room, x, y);
    if (cell && cell !== this.cellOf(number)) this.sql.exec(`INSERT INTO doorlog (number, cell, at) VALUES (?, ?, ?)`, number, cell, Date.now());
    this.sql.exec(
      `INSERT INTO places (number, room, x, y, at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(number) DO UPDATE SET room = excluded.room, x = excluded.x, y = excluded.y, at = excluded.at`,
      number,
      room,
      x,
      y,
      Date.now(),
    );
    return [room, x, y];
  }

  live(request) {
    if (request.headers.get("Upgrade") !== "websocket") return json({ error: "Expected a live connection." }, 426);
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    const wasHere = this.onlineNumbers().includes(inv.number);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ n: inv.number, at: 0, count: 0 });
    server.send(JSON.stringify({ t: "hi", online: this.onlineNumbers(), pos: this.positions(), gmLine: this.get("gm_line", "") }));
    if (!wasHere && !inv.tester) this.broadcast({ t: "on", n: inv.number }, server);
    return new Response(null, { status: 101, webSocket: client });
  }

  async move(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const body = await readJson(request);
    const at = this.savePosition(inv.number, String(body.r || ""), body.x, body.y);
    if (!at) return json({ error: "That is outside the set." }, 400);
    if (!inv.tester) this.broadcast({ t: body.t === "r" ? "r" : "m", n: inv.number, r: at[0], x: at[1], y: at[2] });
    return json({ ok: true });
  }

  webSocketMessage(ws, raw) {
    const tag = ws.deserializeAttachment();
    if (!tag || !tag.n || typeof raw !== "string" || raw.length > 200) return;
    // At most 12 messages a second from one connection.
    const now = Date.now();
    if (now - tag.at > 1000) {
      tag.at = now;
      tag.count = 0;
    }
    tag.count += 1;
    ws.serializeAttachment(tag);
    if (tag.count > 12) return;
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (m.t !== "m" && m.t !== "p" && m.t !== "r") return;
    const at = this.savePosition(tag.n, String(m.r || ""), m.x, m.y);
    if (at && tag.n !== BO_TESTER_N) this.broadcast({ t: m.t, n: tag.n, r: at[0], x: at[1], y: at[2] }, ws);
  }

  webSocketClose(ws) {
    this.leftLive(ws);
  }

  webSocketError(ws) {
    this.leftLive(ws);
  }

  leftLive(ws) {
    const tag = ws.deserializeAttachment();
    try {
      ws.close(1000, "bye");
    } catch {
      // already closed
    }
    if (!tag || !tag.n) return;
    const others = this.ctx.getWebSockets().some((other) => {
      if (other === ws) return false;
      const t = other.deserializeAttachment();
      return t && t.n === tag.n;
    });
    if (!others && tag.n !== BO_TESTER_N) this.broadcast({ t: "off", n: tag.n }, ws);
  }

  // ---------- host ----------

  async hostLogin(request, url) {
    const body = await readJson(request);
    const pass = String(body.passphrase || "");
    const existing = this.get("host_hash");
    // Counted for each address, so a player guessing passphrases locks out themselves and not the GM.
    const who = (request.headers.get("CF-Connecting-IP") || "local").replace(/[^0-9A-Fa-f:.]/g, "").slice(0, 45) || "local";
    const failsKey = "login_fails:" + who, lockKey = "login_locked_until:" + who;

    if (!existing) {
      if (pass.length < 8) return json({ error: "Choose a passphrase of at least 8 characters." }, 400);
      const salt = randomToken(16);
      this.set("host_salt", salt);
      this.set("host_hash", await hashPass(pass, salt));
    } else {
      const lockedUntil = Number(this.get(lockKey, "0"));
      if (Date.now() < lockedUntil) {
        return json({ error: "Too many wrong attempts. Wait fifteen minutes and try again." }, 429);
      }
      const hash = await hashPass(pass, this.get("host_salt", ""));
      if (hash !== existing) {
        const fails = Number(this.get(failsKey, "0")) + 1;
        if (fails >= MAX_LOGIN_FAILS) {
          this.set(failsKey, 0);
          this.set(lockKey, Date.now() + LOCK_MS);
        } else {
          this.set(failsKey, fails);
        }
        return json({ error: "That passphrase is not correct." }, 401);
      }
      this.set(failsKey, 0);
    }

    const id = randomToken(24);
    this.sql.exec(`INSERT INTO host_sessions (id, created_at) VALUES (?, ?)`, id, Date.now());
    return json({ ok: true }, 200, { "Set-Cookie": cookie(HOST_COOKIE, id, COOKIE_AGE, url) });
  }

  hostLogout(request, url) {
    const id = readCookie(request, HOST_COOKIE);
    if (id) this.sql.exec(`DELETE FROM host_sessions WHERE id = ?`, id);
    return json({ ok: true }, 200, { "Set-Cookie": cookie(HOST_COOKIE, "", 0, url) });
  }

  hostState(request) {
    const hasHost = !!this.get("host_hash");
    if (!this.hostAuthed(request)) return json({ authed: false, hasHost });
    const invites = this.sql
      .exec(`SELECT * FROM invites ORDER BY created_at ASC, name ASC`)
      .toArray()
      .map((r) => ({
        token: r.token,
        name: r.name,
        note: r.note,
        status: r.status,
        number: r.number,
        bag: r.bag,
        coins: r.coins,
        opened: !!r.opened_at,
        entered: !!r.entered_at,
        sealed: r.bag != null,
        extra: r.extra || 0,
        out: r.out || 0,
        avatar: parseAvatar(r.avatar),
        committed: !!r.committed,
        word: r.code,
      }));
    const gmMark = (key) => {
      const rows = this.sql.exec(`SELECT last_id FROM reads WHERE who = 'gm' AND key = ?`, key).toArray();
      return rows.length ? rows[0].last_id : 0;
    };
    const study = {};
    for (const m of this.sql.exec(`SELECT id, to_n FROM messages WHERE room = 'study' AND from_n != ?`, GM).toArray()) {
      if (m.id > gmMark("study:" + m.to_n)) study[m.to_n] = (study[m.to_n] || 0) + 1;
    }
    const inbox = {
      study,
      board: this.sql.exec(`SELECT COUNT(*) AS n FROM messages WHERE room = 'board' AND from_n != ? AND id > ?`, GM, gmMark("board")).one().n,
      table: this.sql.exec(`SELECT COUNT(*) AS n FROM messages WHERE room = 'table' AND from_n != ? AND id > ?`, GM, gmMark("table")).one().n,
      whispers: this.sql.exec(`SELECT COUNT(*) AS n FROM messages WHERE room = 'whisper' AND id > ?`, gmMark("whispers")).one().n,
      cells: this.sql.exec(`SELECT COUNT(*) AS n FROM messages WHERE room LIKE 'cell%' AND id > ?`, gmMark("cells")).one().n,
      teams: this.sql.exec(`SELECT COUNT(*) AS n FROM messages WHERE room = 'team' AND from_n != ? AND id > ?`, GM, gmMark("teams")).one().n,
    };
    return json({
      authed: true,
      heist: this.heistTeams(),
      heistBy: this.get("heist_teams_by", "") ? "gm" : "draft",
      heistCoins: Object.fromEntries(this.sql.exec(`SELECT number, COALESCE(coins, 0) + COALESCE(extra, 0) AS c FROM invites WHERE status = 'accepted' AND tester = 0 AND number IS NOT NULL AND out = 0`).toArray().map((r) => [r.number, r.c])),
      hasHost,
      seats: SEATS,
      bag1Coins: BAG1_COINS,
      bag2Pot: BAG2_POT,
      phase: this.phase(),
      opensAt: this.get("opens_at", ""),
      replyBy: this.get("reply_by", ""),
      nextAt: this.get("next_at", ""),
      nextName: this.get("next_name", NEXT_NAME),
      autoOpen: this.get("auto_open", "0") === "1",
      wrongWords: Number(this.get("word_wrong:" + Math.floor(Date.now() / 3600000), "0")),
      bettingOpen: this.bettingOpen(),
      showChoices: this.showChoices(),
      letter: this.letter(),
      defaultLetter: DEFAULT_LETTER,
      invites,
      inbox,
      night: this.night(),
      reveal: JSON.parse(this.get("reveal", "null")),
    });
  }

  // Everything the rooms record: today's puzzle and every player's answer, every deal, and the door log.
  // For the GM alone: what each player has done, so the most and least active can be told apart.
  hostActive(players) {
    const count = (sql, ...args) => new Map(this.sql.exec(sql, ...args).toArray().map((r) => [r.n, r.c]));
    const seen = new Map(this.sql.exec(`SELECT number, at FROM places`).toArray().map((r) => [r.number, r.at]));
    // "last seen" is the latest sign of life anywhere: walking the estate, a message, a Heist move, a practice round
    const bump = (n, at) => { if (at && at > (seen.get(n) || 0)) seen.set(n, at); };
    for (const r of this.sql.exec(`SELECT from_n AS n, MAX(at) AS at FROM messages WHERE from_n != 0 GROUP BY from_n`).toArray()) bump(r.n, r.at);
    const hz = this.heist();
    for (const [n, list] of Object.entries(hz.picks || {})) for (const r of list) bump(Number(n), r.at);
    for (const [n, p] of Object.entries(hz.pending || {})) bump(Number(n), p.at);
    for (const [n, x] of Object.entries(this.heistPracticeAll())) bump(Number(n), x.last);
    const online = this.onlineNumbers();
    const whispers = count(`SELECT from_n AS n, COUNT(*) AS c FROM messages WHERE room = 'whisper' AND removed = 0 GROUP BY from_n`);
    const partners = count(`SELECT from_n AS n, COUNT(DISTINCT to_n) AS c FROM messages WHERE room = 'whisper' AND removed = 0 GROUP BY from_n`);
    const casts = count(`SELECT from_n AS n, COUNT(*) AS c FROM messages WHERE room = 'table' AND removed = 0 GROUP BY from_n`);
    const asks = count(`SELECT from_n AS n, COUNT(*) AS c FROM messages WHERE room = 'study' AND removed = 0 AND from_n != 0 GROUP BY from_n`);
    const solved = count(`SELECT number AS n, COUNT(*) AS c FROM puzzle_tries WHERE solved = 1 GROUP BY number`);
    const tried = count(`SELECT number AS n, COUNT(*) AS c FROM puzzle_tries WHERE tries > 0 GROUP BY number`);
    const deals = count(`SELECT a AS n, COUNT(*) AS c FROM deals GROUP BY a`);
    const stages = count(`SELECT number AS n, COUNT(*) AS c FROM ladder_seals GROUP BY number`);
    const bets = count(`SELECT number AS n, COUNT(*) AS c FROM ladder_bets GROUP BY number`);
    const now = Date.now();
    return players.map((p) => {
      const n = p.number, at = seen.get(n) || 0, hours = at ? (now - at) / 3600000 : Infinity;
      const x = {
        n, seen: at, online: online.includes(n),
        whispers: whispers.get(n) || 0, partners: partners.get(n) || 0, casts: casts.get(n) || 0, asks: asks.get(n) || 0,
        solved: solved.get(n) || 0, tried: tried.get(n) || 0, deals: deals.get(n) || 0, stages: stages.get(n) || 0, bet: bets.get(n) || 0,
      };
      // one number to sort by: playing counts most, then talking, then simply being around
      x.score = x.stages * 4 + x.bet * 2 + x.solved * 3 + Math.max(0, x.tried - x.solved) + x.deals * 2 +
        Math.min(10, x.whispers) + x.partners * 2 + x.casts * 2 + x.asks +
        (x.online ? 5 : hours < 1 ? 4 : hours < 6 ? 3 : hours < 24 ? 1 : 0);
      return x;
    }).sort((a, b) => b.score - a.score || b.seen - a.seen);
  }

  hostActivity() {
    this.expireDeals();
    const day = this.puzzleDay();
    const players = this.sql.exec(`SELECT number, name FROM invites WHERE status = 'accepted' AND tester = 0 AND avatar IS NOT NULL ORDER BY number`).toArray();
    const solvedEver = new Map(this.sql.exec(`SELECT number AS n, COUNT(*) AS c FROM puzzle_tries WHERE solved = 1 GROUP BY number`).toArray().map((r) => [r.n, r.c]));
    const sample = players.length ? this.puzzleFor(players[0].number, day) : null;
    const cells = {};
    for (let c = 1; c <= CELLS.length; c++) cells[c] = this.cellMates(c);
    return json({
      resetAt: this.dayEnds(),
      puzzle: {
        held: this.puzzleHeld(),
        endsAt: this.puzzleEnds(),
        title: sample ? sample.title : "",
        players: players.map((p) => {
          const row = this.puzzleRow(p.number, day);
          const pz = this.puzzleFor(p.number, day);
          return { n: p.number, tries: row.tries, solved: !!row.solved, answer: pz.type === "laser" ? this.laserNote(p.number, day) : pz.answer, total: solvedEver.get(p.number) || 0 };
        }),
      },
      deals: this.sql
        .exec(`SELECT * FROM deals ORDER BY id DESC LIMIT 80`)
        .toArray()
        .map((d) => ({ id: d.id, a: d.a, b: d.b, aChoice: d.a_choice, bChoice: d.b_choice, aNet: d.a_net, bNet: d.b_net, status: d.status, at: d.settled_at || d.created_at })),
      doors: this.sql.exec(`SELECT number, cell, at FROM doorlog ORDER BY id DESC LIMIT 80`).toArray().map((e) => ({ n: e.number, cell: e.cell, at: e.at })),
      cells,
      board: {
        pos: this.positions(),
        online: this.onlineNumbers(),
        players: this.sql.exec(`SELECT number, name, avatar, out FROM invites WHERE status = 'accepted' AND tester = 0 AND avatar IS NOT NULL ORDER BY number`).toArray()
          .map((r) => ({ n: r.number, name: r.name, avatar: parseAvatar(r.avatar), out: r.out || 0 })),
        // accepted and numbered, but still in the opening
        arriving: this.sql.exec(`SELECT number, name FROM invites WHERE status = 'accepted' AND tester = 0 AND avatar IS NULL AND number IS NOT NULL ORDER BY number`).toArray()
          .map((r) => ({ n: r.number, name: r.name })),
        seats: SEATS,
      },
      night: this.hostNightView(),
      active: this.hostActive(players),
      reviews: this.sql.exec(`SELECT n, stars, body, at, first, edits FROM reviews ORDER BY at DESC`).toArray(),
      nominations: this.hostNominations(),
      treasury: this.hostTreasuryView(),
      traps: this.hostTrapsView(),
      maze: this.hostMazeView(),
      ready: this.hostReadyView(),
      race: this.hostRaceView(),
      heist: this.heistTeams(),
      heistBy: this.get("heist_teams_by", "") ? "gm" : "draft",
      heistCoins: Object.fromEntries(this.sql.exec(`SELECT number, COALESCE(coins, 0) + COALESCE(extra, 0) AS c FROM invites WHERE status = 'accepted' AND tester = 0 AND number IS NOT NULL AND out = 0`).toArray().map((r) => [r.number, r.c])),
      walk: this.walkBrief(),
      casino: this.hostCasinoView(),
      ghosts: this.hostLastWordsView(),
      clock: this.hostClockView(),
    });
  }

  // ---------- the casino ----------
  // Three games in the betting room: roulette, the slot machine and blackjack. Their rules and odds are in
  // public/casino.js, shared with the game. Every spin, pull and card is decided here and nowhere else; the game is
  // only shown what happened. A player may make CASINO.PER_DAY plays a day, of up to CASINO.MAX_STAKE coins
  // (one coin on a single number at roulette, and CASINO.SLOT_STAKE a pull at the slot machine).
  // The casino is open when the GM has opened the betting room, the bags are open, and The Ladder is not taking bets.

  casinoOpen() { return this.phase() === "revealed" && this.bettingOpen() && !this.betsOn(); }
  casinoLeft(n) { return Math.max(0, CASINO.PER_DAY - this.sql.exec(`SELECT COUNT(*) AS c FROM casino_plays WHERE number = ? AND day = ?`, n, this.today()).one().c); }
  coinsOf(n) { const p = this.playerByNumber(n); return p ? this.balance(p) || 0 : 0; }

  // A whole number from 0 to n - 1, each as likely as the next.
  roll(n) {
    if (this.rig && this.rig.length) return this.rig.shift() % n; // only ever filled by a test, on a test server
    const limit = Math.floor(0x100000000 / n) * n, buf = new Uint32Array(1);
    do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
    return buf[0] % n;
  }
  // For tests alone: the next rolls, or the top of the next deck. Refused unless the server was started as a test server.
  async hostCasinoRig(request) {
    if (!this.env || this.env.DP_TEST !== "1") return json({ error: "Not here." }, 404);
    const body = await readJson(request);
    this.rig = Array.isArray(body.rolls) ? body.rolls.map(Number).filter(Number.isInteger) : [];
    this.rigDeck = Array.isArray(body.deck) ? body.deck.map(String) : null;
    // the old deals between two players, so the tests of that code (and of the records it left) still run
    if (body.deals !== undefined) this.set("deals_closed", body.deals ? "0" : "1");
    return json({ ok: true });
  }

  casinoView(inv) {
    const hand = this.bjHand(inv.number);
    return { on: this.casinoOpen(), coins: this.coinsOf(inv.number), left: this.casinoLeft(inv.number), perDay: CASINO.PER_DAY, max: CASINO.MAX_STAKE, resetAt: this.dayEnds(), hand: hand ? this.bjView(hand) : null };
  }
  casinoGet(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    return json(this.casinoView(inv));
  }
  // who may play, or why not
  casinoActor(request) {
    const inv = this.inHall(request);
    if (!inv) return { error: json({ error: "You are not in the hall yet." }, 403) };
    if (inv.out) return { error: json({ error: "You are out of the game. The casino is for players still in it." }, 403) };
    if (!this.casinoOpen()) return { error: json({ error: "The casino is closed." }, 409) };
    return { inv };
  }
  // is this stake allowed for this player right now? Null if it is, or the refusal.
  casinoStake(inv, stake, max) {
    if (!Number.isInteger(stake) || stake < 1 || stake > max) return json({ error: max === 1 ? "One coin only on a single number." : "Bet from 1 to " + max + " coins." }, 400);
    if (!this.casinoLeft(inv.number)) return json({ error: "That was your last play for today. The casino deals you " + CASINO.PER_DAY + " a day." }, 409);
    const coins = this.coinsOf(inv.number);
    if (coins < stake) return json({ error: "You hold " + coins + (coins === 1 ? " coin." : " coins.") + " That bet needs " + stake + "." }, 409);
    return null;
  }
  casinoRecord(n, game, stake, paid, what, status) {
    return this.sql.exec(`INSERT INTO casino_plays (number, day, game, stake, paid, what, status, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`, n, this.today(), game, stake, paid, what, status || "done", Date.now()).one().id;
  }

  async casinoRoulette(request) {
    const a = this.casinoActor(request);
    if (a.error) return a.error;
    const body = await readJson(request);
    const b = CASINO.bet(body.bet);
    if (!b) return json({ error: "Choose what to bet on first." }, 400);
    const stake = Number(body.stake), me = a.inv.number;
    const wrong = this.casinoStake(a.inv, stake, b.max);
    if (wrong) return wrong;
    const n = this.roll(37), colour = CASINO.colour(n), won = CASINO.wins(b, n), paid = won ? stake * (b.pays + 1) : 0;
    this.addCoins(me, paid - stake);
    this.casinoRecord(me, "roulette", stake, paid, b.name + ". The ball fell on " + n + (n ? " " + colour : "") + ".");
    return json({ n, colour, won, paid, net: paid - stake, ...this.casinoView(a.inv) });
  }

  async casinoSlots(request) {
    const a = this.casinoActor(request);
    if (a.error) return a.error;
    const body = await readJson(request);
    // one coin a pull, never more: the jackpot is the most the machine can pay
    const stake = CASINO.SLOT_STAKE, me = a.inv.number;
    if (body.stake != null && Number(body.stake) !== stake) return json({ error: "The slot machine takes " + stake + " coin a pull." }, 400);
    const wrong = this.casinoStake(a.inv, stake, stake);
    if (wrong) return wrong;
    const reels = [0, 1, 2].map(() => CASINO.symbolAt(this.roll(100)));
    const line = CASINO.line(reels), paid = line ? stake * line.x : 0;
    this.addCoins(me, paid - stake);
    const names = reels.map((k) => CASINO.SYMBOLS.find((sym) => sym.k === k).name);
    this.casinoRecord(me, "slots", stake, paid, names.join(", ") + ".");
    return json({ reels, line: line ? { name: line.name, x: line.x } : null, paid, net: paid - stake, ...this.casinoView(a.inv) });
  }

  // Blackjack. One deck, shuffled for each hand. The hand is kept here from the deal until it is played out, and the
  // player is never sent the dealer's second card, or the deck, before then.
  bjHand(n) { try { const h = JSON.parse(this.get("bj:" + n, "null")); return h && Array.isArray(h.p) ? h : null; } catch (e) { return null; } }
  bjView(h, result, paid) {
    const over = !!result, P = CASINO.total(h.p);
    return {
      p: h.p, d: over ? h.d : [h.d[0]], total: P.total, soft: P.soft && P.total < 21, dealer: over ? CASINO.total(h.d).total : null, stake: h.stake, doubled: !!h.doubled,
      can: over ? null : { hit: true, stand: true, double: h.p.length === 2 && !h.doubled },
      over, result: result || null, paid: over ? paid : null, net: over ? paid - h.stake : null,
    };
  }
  bjSettle(inv, h) {
    const me = inv.number, result = CASINO.bjResult(h.p, h.d), paid = CASINO.bjPaid(result, h.stake);
    if (paid) this.addCoins(me, paid);
    const what = (result === "blackjack" ? "Blackjack" : CASINO.total(h.p).total + (result === "bust" ? ", bust" : "")) + " against the dealer\u2019s " + CASINO.total(h.d).total + (h.doubled ? ". Doubled." : ".");
    this.sql.exec(`UPDATE casino_plays SET stake = ?, paid = ?, what = ?, status = 'done' WHERE id = ?`, h.stake, paid, what, h.id);
    this.set("bj:" + me, "null");
    return json({ ...this.casinoView(inv), hand: this.bjView(h, result, paid) });
  }
  bjStand(inv, h) {
    while (CASINO.total(h.d).total < 17) h.d.push(h.deck.shift()); // the dealer draws to 17 and stands
    return this.bjSettle(inv, h);
  }
  async casinoBlackjack(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const body = await readJson(request), act = String(body.act || ""), me = inv.number;
    let h = this.bjHand(me);
    if (act === "deal") {
      const a = this.casinoActor(request);
      if (a.error) return a.error;
      if (h) return json({ error: "Finish the hand you are playing first.", ...this.casinoView(inv) }, 409);
      const stake = Number(body.stake);
      const wrong = this.casinoStake(inv, stake, CASINO.MAX_STAKE);
      if (wrong) return wrong;
      let deck = CASINO.deck();
      for (let i = deck.length - 1; i > 0; i--) { const j = this.roll(i + 1); const t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
      if (this.rigDeck) { const top = this.rigDeck; this.rigDeck = null; deck = top.concat(deck.filter((c) => top.indexOf(c) < 0)); }
      this.addCoins(me, -stake);
      // one to the player, one to the dealer, and again
      h = { id: this.casinoRecord(me, "blackjack", stake, 0, "", "open"), p: [deck[0], deck[2]], d: [deck[1], deck[3]], deck: deck.slice(4), stake, doubled: false };
      if (CASINO.natural(h.p) || CASINO.natural(h.d)) return this.bjSettle(inv, h);
      this.set("bj:" + me, JSON.stringify(h));
      return json(this.casinoView(inv));
    }
    // a hand already dealt can always be played out, even if the casino has closed since
    if (!h) return json({ error: "No hand is being played. Deal one first.", ...this.casinoView(inv) }, 409);
    if (act === "stand") return this.bjStand(inv, h);
    if (act === "hit" || act === "double") {
      if (act === "double") {
        if (h.p.length !== 2 || h.doubled) return json({ error: "You can only double on your first two cards." }, 409);
        if (this.coinsOf(me) < h.stake) return json({ error: "Doubling needs " + h.stake + (h.stake === 1 ? " more coin." : " more coins.") }, 409);
        this.addCoins(me, -h.stake);
        h.stake *= 2; h.doubled = true;
      }
      h.p.push(h.deck.shift());
      const t = CASINO.total(h.p).total;
      if (t > 21) return this.bjSettle(inv, h);
      if (t === 21 || h.doubled) return this.bjStand(inv, h); // 21 stands by itself; a double takes one card and stands
      this.set("bj:" + me, JSON.stringify(h));
      return json(this.casinoView(inv));
    }
    return json({ error: "Deal, hit, stand or double." }, 400);
  }

  // for the GM: what the casino has taken and paid, by player and in all, and the latest plays
  hostCasinoView() {
    const today = this.today();
    const rows = this.sql.exec(`SELECT number AS n, COUNT(*) AS plays, SUM(stake) AS staked, SUM(paid) AS paid, SUM(CASE WHEN day = ? THEN 1 ELSE 0 END) AS today FROM casino_plays WHERE status = 'done' GROUP BY number ORDER BY number`, today).toArray();
    return {
      on: this.casinoOpen(), room: this.bettingOpen(), perDay: CASINO.PER_DAY, max: CASINO.MAX_STAKE,
      players: rows.map((r) => ({ n: r.n, plays: r.plays, today: r.today, net: r.paid - r.staked })),
      house: rows.reduce((sum, r) => sum + r.staked - r.paid, 0),
      plays: rows.reduce((sum, r) => sum + r.plays, 0),
      recent: this.sql.exec(`SELECT number, game, stake, paid, what, at FROM casino_plays WHERE status = 'done' ORDER BY id DESC LIMIT 20`).toArray().map((c) => ({ n: c.number, k: c.game, stake: c.stake, net: c.paid - c.stake, what: c.what, at: c.at })),
    };
  }

  // ---------- leaderboards ----------
  // One hangs in the puzzle room and one in the betting room, and every player may read both.
  // Puzzles: how many daily puzzles each player has solved, the number already on their card in the gallery.
  // Bets: what each player has won or lost in the betting room, in coins: the bet on their own score, their bets on
  // duels and their deals. Only what is settled counts, so nothing is given away about a bet that is still open.
  // Never a balance, a stake, a pick or who dealt with whom.
  boards() {
    const players = this.sql.exec(`SELECT number, out FROM invites WHERE status = 'accepted' AND tester = 0 AND avatar IS NOT NULL ORDER BY number`).toArray();
    const solved = new Map(this.sql.exec(`SELECT number AS n, COUNT(*) AS c FROM puzzle_tries WHERE solved = 1 GROUP BY number`).toArray().map((r) => [r.n, r.c]));
    const net = new Map(), plays = new Map();
    const add = (n, coins) => { net.set(n, (net.get(n) || 0) + coins); plays.set(n, (plays.get(n) || 0) + 1); };
    const night = this.night();
    // the bet on one's own score is settled when The Ladder ends
    if (!(night && night.game === "ladder" && night.status === "open")) for (const b of this.sql.exec(`SELECT number, stake, paid FROM ladder_bets`).toArray()) add(b.number, b.paid - b.stake);
    for (const b of this.sql.exec(`SELECT number, stake, paid FROM duel_bets WHERE status != 'open'`).toArray()) add(b.number, b.paid - b.stake);
    for (const d of this.sql.exec(`SELECT a, b, a_net, b_net FROM deals WHERE status = 'done'`).toArray()) { add(d.a, d.a_net || 0); add(d.b, d.b_net || 0); }
    for (const c of this.sql.exec(`SELECT number, stake, paid FROM casino_plays WHERE status = 'done'`).toArray()) add(c.number, c.paid - c.stake);
    const ranked = (rows) => rows.sort((x, y) => y.v - x.v || x.n - y.n);
    // o: this player is out of the game (eliminated or resigned). They keep their numbers but hold no place.
    const row = (p, v, c) => (p.out ? { n: p.number, v, c, o: 1 } : { n: p.number, v, c });
    return {
      puzzle: ranked(players.map((p) => row(p, solved.get(p.number) || 0, solved.get(p.number) || 0))),
      bets: ranked(players.map((p) => row(p, net.get(p.number) || 0, plays.get(p.number) || 0))),
    };
  }

  // The ledger in the betting room: every bet and deal that is settled, newest first. Who, what kind, what was at
  // stake, what it came to, and when it was made. Never a guess, a pick, a choice, or who a deal was with, and
  // nothing about a bet that is still open.
  betLedger(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const rows = [];
    const night = this.night();
    if (!(night && night.game === "ladder" && night.status === "open")) {
      for (const b of this.sql.exec(`SELECT number, stake, paid, stage, mult, at FROM ladder_bets`).toArray()) rows.push({ n: b.number, k: "score", stake: b.stake, net: b.paid - b.stake, at: b.at, stage: b.stage, mult: b.mult });
    }
    for (const b of this.sql.exec(`SELECT number, stake, paid, stage, status, at FROM duel_bets WHERE status != 'open'`).toArray()) rows.push({ n: b.number, k: "duel", stake: b.stake, net: b.paid - b.stake, at: b.at, stage: b.stage });
    for (const d of this.sql.exec(`SELECT a, b, a_net, b_net, created_at, settled_at FROM deals WHERE status = 'done'`).toArray()) {
      rows.push({ n: d.a, k: "deal", stake: DEAL_STAKE, net: d.a_net || 0, at: d.settled_at || d.created_at });
      rows.push({ n: d.b, k: "deal", stake: DEAL_STAKE, net: d.b_net || 0, at: d.settled_at || d.created_at });
    }
    // the casino: what was played, what went on it, and how it fell
    for (const c of this.sql.exec(`SELECT number, game, stake, paid, what, at FROM casino_plays WHERE status = 'done'`).toArray()) rows.push({ n: c.number, k: c.game, stake: c.stake, net: c.paid - c.stake, at: c.at, what: c.what });
    rows.sort((x, y) => y.at - x.at || x.n - y.n);
    return json({ rows: rows.slice(0, 600), total: rows.length });
  }

  // ---------- the trap shop (Game 2: The Labyrinth) ----------
  // A player buys as many traps as their coins allow now and sets them in their own zone of the maze after stage 4.
  // What a player bought is theirs alone: no other player is ever told.

  trapsOpen() { return this.get("traps_on", "1") === "1"; }
  trapsLocked() { return this.get("traps_locked", "0") === "1"; }
  trapsOf(n) { try { const v = JSON.parse(this.get("traps:" + n, "[]")); return Array.isArray(v) ? v.filter((k) => TRAPS[k]) : []; } catch (e) { return []; } }

  trapsBrief(inv) {
    return { on: this.trapsOpen(), locked: this.trapsLocked(), owned: this.trapsOf(inv.number), prices: TRAPS };
  }

  trapsActor(request) {
    const inv = this.inHall(request);
    if (!inv) return { error: json({ error: "You are not in the hall yet." }, 403) };
    if (inv.out) return { error: json({ error: "You are out of the game." }, 403) };
    if (!this.trapsOpen()) return { error: json({ error: "The trap shop is closed." }, 409) };
    if (this.trapsLocked()) return { error: json({ error: "Traps can no longer be bought or returned." }, 409) };
    return { inv };
  }

  async trapsBuy(request) {
    const a = this.trapsActor(request);
    if (a.error) return a.error;
    const body = await readJson(request);
    const kind = String(body.kind || "");
    const price = TRAPS[kind];
    if (!price) return json({ error: "There is no such trap." }, 400);
    const me = a.inv.number, owned = this.trapsOf(me);
    if (owned.length >= TRAPS_MAX) return json({ error: `You already have ${TRAPS_MAX} traps, more than a zone can hold.` }, 409);
    const coins = this.balance(a.inv) || 0;
    if (coins < price) return json({ error: `You need ${price} coins. You have ${coins}.` }, 409);
    this.addCoins(me, -price);
    a.inv.extra = (a.inv.extra || 0) - price;
    owned.push(kind);
    this.set("traps:" + me, JSON.stringify(owned));
    this.set("trap_log", JSON.stringify(JSON.parse(this.get("trap_log", "[]")).concat([{ n: me, kind, price, at: Date.now() }]).slice(-400)));
    return json({ ok: true, traps: this.trapsBrief(a.inv), coins: this.balance(a.inv) });
  }

  // Changed your mind: a trap goes back to the shop for every coin it cost, until traps are locked.
  async trapsReturn(request) {
    const a = this.trapsActor(request);
    if (a.error) return a.error;
    const body = await readJson(request);
    const me = a.inv.number, owned = this.trapsOf(me), i = Number(body.i);
    if (!Number.isInteger(i) || i < 0 || i >= owned.length) return json({ error: "You do not have that trap." }, 400);
    const kind = owned.splice(i, 1)[0], price = TRAPS[kind];
    this.addCoins(me, price);
    a.inv.extra = (a.inv.extra || 0) + price;
    this.set("traps:" + me, JSON.stringify(owned));
    this.set("trap_log", JSON.stringify(JSON.parse(this.get("trap_log", "[]")).concat([{ n: me, kind, price: -price, at: Date.now() }]).slice(-400)));
    return json({ ok: true, traps: this.trapsBrief(a.inv), coins: this.balance(a.inv) });
  }

  hostTrapsView() {
    const players = this.sql.exec(`SELECT number FROM invites WHERE status = 'accepted' AND tester = 0 AND avatar IS NOT NULL ORDER BY number`).toArray();
    return {
      on: this.trapsOpen(),
      locked: this.trapsLocked(),
      prices: TRAPS,
      owned: players.map((p) => ({ n: p.number, traps: this.trapsOf(p.number) })).filter((p) => p.traps.length),
      // the shop's log, latest first: who bought or returned what, and when
      log: this.trapLog().slice(-60).reverse().map((e) => ({ n: e.n, kind: e.kind, back: e.price < 0, coins: Math.abs(e.price), at: e.at })),
    };
  }

  // The GM opens or closes the shop, or locks every player's traps in for the maze.
  async hostTraps(request) {
    const body = await readJson(request);
    if (body.on !== undefined) this.set("traps_on", body.on ? "1" : "0");
    if (body.locked !== undefined) this.set("traps_locked", body.locked ? "1" : "0");
    this.broadcast({ t: "news" });
    return json(this.hostTrapsView());
  }

  // ---------- last words ----------
  // A player who is eliminated leaves one line. It is theirs to write once and cannot be changed; every player
  // reads it over their head for the rest of the game. After it they are a ghost: they may walk the estate and
  // watch, and they speak to nobody. The GM can erase a line, which lets its player write another.

  lastWordsOf(n) {
    try { const w = JSON.parse(this.get("last_words:" + n, "null")); return w && typeof w.text === "string" && w.text ? w : null; } catch (e) { return null; }
  }

  async lastWordsSave(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    if (!(inv.out > 0)) return json({ error: "Only a player who is out of the game leaves last words." }, 403);
    if (this.lastWordsOf(inv.number)) return json({ error: "Your last words are already carved. They cannot be changed." }, 409);
    const body = await readJson(request);
    const text = String(body.text || "").replace(/\s+/g, " ").trim();
    if (!text) return json({ error: "Write your last words first." }, 400);
    if (text.length > LAST_WORDS_MAX) return json({ error: `Keep it under ${LAST_WORDS_MAX} characters.` }, 400);
    this.set("last_words:" + inv.number, JSON.stringify({ text, at: Date.now() }));
    this.broadcast({ t: "news" });
    return json({ ok: true, text });
  }

  hostLastWordsView() {
    return this.sql.exec(`SELECT number, out FROM invites WHERE status = 'accepted' AND tester = 0 AND out > 0 ORDER BY number`).toArray()
      .map((p) => { const w = this.lastWordsOf(p.number); return { n: p.number, game: p.out, text: w ? w.text : "", at: w ? w.at : 0 }; });
  }

  // The GM erases a player's last words. That player may then write them again.
  async hostLastWords(request) {
    const body = await readJson(request);
    const n = Number(body.number);
    if (!Number.isInteger(n)) return json({ error: "Which player?" }, 400);
    this.set("last_words:" + n, "null");
    this.broadcast({ t: "news" });
    return json({ ok: true });
  }

  // ---------- the maze workshop (Game 2: The Labyrinth) ----------
  // Every player builds one zone of the maze: a six by six square of hedge and path that every other player will
  // have to run through. Each is handed a layout of their own to start from, different from everyone else's, and
  // may change the hedges and set the traps they bought. The rules of a zone live in public/maze.js.
  // The layouts come from a stock of hard ones (src/zones.js): every one of them fools a runner who heads for the way
  // out, a runner who follows a hedge, and a runner who wanders. No layout is ever dealt twice.
  // A player's zone is theirs alone: no other player is ever sent it. Only the GM sees them all.

  mazeOpen() { return this.get("maze_on", "1") === "1"; }
  mazeLocked() { return this.get("maze_locked", "0") === "1"; }
  mazeRaw(n) {
    try { const z = JSON.parse(this.get("maze:" + n, "null")); return z && MAZE.parse(z.g) ? z : null; } catch (e) { return null; }
  }

  // A hard layout nobody has been dealt before: as unlike the other players' as the stock allows, and of those,
  // one of the hardest. Traps already set (`keep`) stay on open path if any layout left allows it.
  mazeDeal(n, keep) {
    let dealt;
    try { dealt = new Set(JSON.parse(this.get("maze_dealt", "[]"))); } catch (e) { dealt = new Set(); }
    const others = [];
    for (const p of this.sql.exec(`SELECT number FROM invites WHERE number IS NOT NULL`).toArray()) {
      const other = p.number === n ? null : this.mazeRaw(p.number);
      if (other) others.push(other.first || other.g);
    }
    const apart = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++; return d; };
    let stock = ZONES.map((z, i) => ({ g: z[0], hard: z[1], i })).filter((z) => !dealt.has(z.i));
    if (keep && keep.length) {
      const fits = stock.filter((z) => keep.every((t) => z.g[t.r * MAZE.N + t.c] === "0"));
      if (fits.length) stock = fits;
    }
    if (!stock.length) { const G = MAZE.generate(Math.random, keep, 600); return G ? MAZE.str(G) : ""; }
    for (const z of stock) z.far = others.length ? Math.min(...others.map((o) => apart(z.g, o))) : 36;
    const bar = Math.min(8, Math.max(...stock.map((z) => z.far)));
    const pick = stock.filter((z) => z.far >= bar).sort((a, b) => b.hard - a.hard).slice(0, 6);
    const z = pick[Math.floor(Math.random() * pick.length)];
    dealt.add(z.i);
    this.set("maze_dealt", JSON.stringify([...dealt]));
    return z.g;
  }

  // This player's zone. The first time it is asked for, one is dealt that nobody else has.
  mazeOf(n) {
    let z = this.mazeRaw(n);
    if (!z) {
      const g = this.mazeDeal(n, []);
      if (!g) return null;
      z = { g, first: g, t: [], made: Date.now(), at: 0, deals: 0 };
      this.set("maze:" + n, JSON.stringify(z));
    }
    // a trap that went back to the shop comes out of the zone
    const left = this.trapsOf(n);
    const kept = (z.t || []).filter((x) => { const i = left.indexOf(x.k); if (i < 0) return false; left.splice(i, 1); return true; });
    if (kept.length !== (z.t || []).length) { z.t = kept; this.set("maze:" + n, JSON.stringify(z)); }
    return z;
  }

  // for the hall: whether the workshop is open, and whether this player has changed their zone yet. Never the zone.
  mazeBrief(inv) {
    const z = this.mazeRaw(inv.number);
    // once the race course is set: that there is a report of this player's zone, and how many runners have come
    // through it so far (so the bell can say when there is news)
    const course = this.raceCourse(), mine = !!course && course.some((c) => c.n === inv.number);
    let ran = 0;
    if (mine) for (const p of this.raceRunners()) { if (p.number === inv.number) continue; const run = this.raceRun(p.number); if (run && run.log.some((l) => l.n === inv.number)) ran++; }
    return { on: this.mazeOpen(), locked: this.mazeLocked(), touched: !!(z && z.at), report: mine, ran };
  }

  mazeView(inv) {
    const on = this.mazeOpen(), z = on ? this.mazeOf(inv.number) : null;
    if (!z) return { on: false, locked: this.mazeLocked() };
    return { on: true, locked: this.mazeLocked(), g: z.g, t: z.t, owned: this.trapsOf(inv.number), shop: this.trapsOpen() && !this.trapsLocked() };
  }

  mazeGet(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    if (inv.out) { const gone = this.mazeReport(inv); return json(Object.assign({ on: false, out: true, locked: this.mazeLocked() }, gone ? { report: gone } : {})); } // a runner the race put out may still see how their zone did
    const v = this.mazeView(inv), report = this.mazeReport(inv);
    if (report) v.report = report; // once the race course is set: how this player's zone is doing in it
    return json(v);
  }

  async mazeSave(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    if (inv.out) return json({ error: "You are out of the game." }, 403);
    if (!this.mazeOpen()) return json({ error: "The maze workshop is closed." }, 409);
    if (this.mazeLocked()) return json({ error: "The mazes are locked. Yours is kept as it was." }, 409);
    const body = await readJson(request);
    const z = this.mazeOf(inv.number);
    if (!z) return json({ error: "Your zone could not be made. Try again." }, 500);
    const traps = (Array.isArray(body.t) ? body.t : []).slice(0, 40).map((x) => ({ r: Number(x && x.r), c: Number(x && x.c), k: String((x && x.k) || "") }));
    const wrong = MAZE.check(body.g, traps, this.trapsOf(inv.number), MAZE.N); // a player's zone is six squares a side
    if (wrong) return json({ error: wrong }, 400);
    z.g = MAZE.str(MAZE.parse(body.g)); z.t = traps; z.at = Date.now(); // kept in one spelling, the way out included if it was moved
    this.set("maze:" + inv.number, JSON.stringify(z));
    return json(this.mazeView(inv));
  }

  // "Deal me a new one": another hard layout from the stock, in place of this one. The traps that still sit on open
  // path stay set; the rest go back to the player's hand. A dozen at most, so one player cannot empty the stock.
  async mazeNew(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    if (inv.out) return json({ error: "You are out of the game." }, 403);
    if (!this.mazeOpen()) return json({ error: "The maze workshop is closed." }, 409);
    if (this.mazeLocked()) return json({ error: "The mazes are locked. Yours is kept as it was." }, 409);
    const z = this.mazeOf(inv.number);
    if (!z) return json({ error: "Your zone could not be made. Try again." }, 500);
    if ((z.deals || 0) >= MAZE_DEALS) return json({ error: "That was the last new layout for you. Shape this one by hand." }, 409);
    const g = this.mazeDeal(inv.number, z.t || []);
    const G = MAZE.parse(g);
    if (!G) return json({ error: "No new layout could be made. Try again." }, 500);
    // a new layout has its way out on the right again, and no trap may sit on it
    z.t = (z.t || []).filter((t) => !G[t.r][t.c] && !MAZE.isOut(t.r, t.c, G));
    z.g = g; z.first = g; z.at = Date.now(); z.deals = (z.deals || 0) + 1;
    this.set("maze:" + inv.number, JSON.stringify(z));
    return json(this.mazeView(inv));
  }

  hostMazeView() {
    const on = this.mazeOpen();
    const players = this.sql.exec(`SELECT number, out FROM invites WHERE status = 'accepted' AND tester = 0 AND avatar IS NOT NULL ORDER BY number`).toArray();
    return {
      on,
      locked: this.mazeLocked(),
      // Every player still in the game has a zone waiting from the moment the workshop is open. The maze is run
      // through the zones of the players still in the game, then one last zone the GM builds. A player who has gone
      // out is still listed with the zone they left (marked out, and not part of the maze), and is never dealt one.
      zones: on ? players.map((p) => { const z = p.out ? this.mazeRaw(p.number) : this.mazeOf(p.number); return z ? { n: p.number, g: z.g, t: z.t, changed: z.g !== z.first, at: z.at || 0, out: !!p.out } : null; }).filter(Boolean) : [],
      // the last zone of the maze is the GM's own, and the traps the GM may set in it
      gm: (() => { const z = this.gmZone(); return z ? { g: z.g, t: z.t || [], changed: z.g !== z.first, at: z.at || 0, supply: GM_TRAPS } : null; })(),
    };
  }

  // The GM's zone: the sixteenth, which every runner meets last. It is kept under number 0, which no player has.
  // The first time it is asked for, a hard layout is dealt, as for a player. The GM buys nothing: there are two of
  // every trap to set. No player is ever sent it.
  gmZone() {
    let z = this.mazeRaw(0);
    if (!z) { z = gmDesign(); this.set("maze:0", JSON.stringify(z)); } // it starts as the designed zone
    return z;
  }
  async hostZoneSave(request) {
    const body = await readJson(request);
    const z = this.gmZone();
    if (!z) return json({ error: "The zone could not be made. Try again." }, 500);
    const traps = (Array.isArray(body.t) ? body.t : []).slice(0, 40).map((x) => ({ r: Number(x && x.r), c: Number(x && x.c), k: String((x && x.k) || "") }));
    const wrong = MAZE.check(body.g, traps, GM_TRAPS);
    if (wrong) return json({ error: wrong.replace("You do not have that trap.", "There are only two of each trap.") }, 400);
    if (this.raceCourse()) return json({ error: "The race course is set. Close the race before anyone starts, and your zone can be changed again." }, 409);
    z.g = MAZE.str(MAZE.parse(body.g)); z.t = traps; z.at = Date.now();
    this.set("maze:0", JSON.stringify(z));
    return json({ g: z.g, t: z.t, owned: GM_TRAPS, locked: false });
  }
  // another hard layout from the stock; traps that still sit on open path stay set
  // the GM asks for the designed zone back: its hedges, its way out and its twelve traps
  hostZoneNew() {
    if (this.raceCourse()) return json({ error: "The race course is set. Close the race before anyone starts, and your zone can be changed again." }, 409);
    const was = this.gmZone(), z = gmDesign();
    z.made = was.made || z.made; z.at = Date.now(); z.deals = (was.deals || 0) + 1;
    this.set("maze:0", JSON.stringify(z));
    return json({ g: z.g, t: z.t, owned: GM_TRAPS, locked: false });
  }

  // Game 2, for the GM: for each player still in the game, the traps they bought, the ones that sit in their zone,
  // whether they reshaped the hedges, the coins they hold, and when they were last here. Only the console is sent this.
  // ----- Game 2, the race: The Labyrinth, run by the players -----
  // The GM opens the race, and not before. At that moment the course is frozen: the zone of every player still in
  // the game, in the order of their numbers, then the GM's own, the last. Traps and mazes are locked with it.
  //
  // A runner's own page is told only what their lantern has shown them. The server walks every step, springs every
  // trap and keeps every clock, so nobody can read a zone, a trap or a way out before they find it, and nobody can
  // tell the server what their time was.
  //
  // The clock runs zone by zone. It starts when a zone is entered and stops when its way out is reached; between
  // two zones, at the gate, it stands still, and a runner may leave there and come back. Inside a zone there is no
  // stopping it: leave the page and it runs on.
  raceOn() { return this.get("race_on", "0") === "1"; }
  // the time, for the race's clocks. A test may push it on (see hostRaceRig); nothing else can.
  raceNow() { return Date.now() + (this.raceSkew || 0); }
  // for tests only: push the race's clock on by so many milliseconds
  async hostRaceRig(request) {
    if (this.env.DP_TEST !== "1") return json({ error: "Not found." }, 404);
    const body = await readJson(request);
    // a whole finished race at once: [{ n, state, zones, ms }] in order. Paid and put out as raceEnd would.
    if (Array.isArray(body.result)) {
      const order = body.result.map((r) => ({ n: Number(r.n), state: String(r.state || "done"), zones: Number(r.zones) || 0, ms: Number(r.ms) || 0 })), v = this.raceVerdict(order);
      const rows = order.map((r, i) => ({ n: r.n, place: i + 1, state: r.state, zones: r.zones, ms: r.ms, hits: 0, prize: v.prizes[r.n] || 0, out: v.out.includes(r.n) }));
      this.set("race_result", JSON.stringify({ endedAt: Date.now(), total: Number(body.total) || 17, rows, tied: v.tied }));
      this.set("race_on", "0");
      for (const n of Object.keys(v.prizes)) this.addCoins(Number(n), v.prizes[n]);
      for (const n of v.out) this.sql.exec(`UPDATE invites SET out = ? WHERE number = ? AND status = 'accepted'`, RACE_GAME, n);
      return json({ ok: true });
    }
    this.raceSkew = (this.raceSkew || 0) + (Number(body.skew) || 0);
    return json({ ok: true, skew: this.raceSkew });
  }
  raceCourse() { try { const v = JSON.parse(this.get("race_course", "null")); return Array.isArray(v) && v.length ? v : null; } catch (e) { return null; } }
  raceRun(n) { try { const v = JSON.parse(this.get("race:" + n, "null")); return v && v.state ? v : null; } catch (e) { return null; } }
  raceKeep(n, run) { this.set("race:" + n, JSON.stringify(run)); }
  // the runners: the players still in the game, and, once the race is over, those it put out (they ran it)
  raceRunners() {
    const res = this.raceResult(), gone = new Set(res ? res.rows.filter((r) => r.out).map((r) => r.n) : []);
    return this.sql.exec(`SELECT * FROM invites WHERE status = 'accepted' AND tester = 0 AND avatar IS NOT NULL ORDER BY number`).toArray().filter((p) => !p.out || gone.has(p.number));
  }
  // ----- Game 3, The Heist: four teams -----
  // Dealt once the Labyrinth is over, from its order, like a playground pick that snakes back: the 1st to the 4th
  // go to teams 1 to 4, the 5th to the 8th to teams 4 to 1, the 9th to the 12th to teams 1 to 4 again. So every
  // team has one of the fastest and one of the slowest. Only players still in the game are dealt. Written down the
  // first time they are asked for, so they never shift after; the GM can deal them again from the console.
  heistTeams() {
    // the GM's pick replaces any team dealt before it, once
    if (this.get("heist_teams_by", "") !== HEIST_TEAMS_GM_V && this.raceResult()) {
      const alive = new Set(this.sql.exec(`SELECT number FROM invites WHERE status = 'accepted' AND tester = 0 AND number IS NOT NULL AND out = 0`).toArray().map((r) => r.number));
      if (HEIST_TEAMS_GM.flat().every((n) => alive.has(n))) {
        this.set("heist_teams", JSON.stringify(HEIST_TEAMS_GM));
        this.set("heist_teams_by", HEIST_TEAMS_GM_V);
      }
    }
    try { const v = JSON.parse(this.get("heist_teams", "null")); if (Array.isArray(v) && v.length === HEIST_TEAMS) return v; } catch (e) {}
    const res = this.raceResult();
    if (!res) return null;
    const alive = new Set(this.sql.exec(`SELECT number FROM invites WHERE status = 'accepted' AND tester = 0 AND number IS NOT NULL AND out = 0`).toArray().map((r) => r.number));
    const order = res.rows.filter((r) => !r.out && alive.has(r.n)).map((r) => r.n);
    const teams = Array.from({ length: HEIST_TEAMS }, () => []);
    order.forEach((n, i) => { const round = Math.floor(i / HEIST_TEAMS), pos = i % HEIST_TEAMS; teams[round % 2 ? HEIST_TEAMS - 1 - pos : pos].push(n); });
    this.set("heist_teams", JSON.stringify(teams));
    return teams;
  }
  // the GM deals the teams again from the Labyrinth's order (after putting a player back in, say)
  hostHeistDeal() {
    if (!this.raceResult()) return json({ error: "The Labyrinth is not over, so there is nothing to deal from." }, 409);
    this.sql.exec(`DELETE FROM settings WHERE key IN ('heist_teams', 'heist_teams_by')`);
    return json({ ok: true, teams: this.heistTeams() });
  }
  // a player's team for Game 3: 1 to 4, or 0 for none
  teamOf(n) { const teams = this.heistTeams(); if (!teams) return 0; const i = teams.findIndex((t) => t.includes(n)); return i + 1; }
  // Each team's group chat opens with a line from the GM. Written once, for all four teams together.
  teamChatsSeed() {
    if (this.get("team_chats_seeded", "0") === "1" || !this.heistTeams()) return;
    const now = Date.now();
    for (let t = 1; t <= HEIST_TEAMS; t++) this.sql.exec(`INSERT INTO messages (room, from_n, to_n, parent, body, at) VALUES ('team', ?, ?, NULL, ?, ?)`, GM, t, TEAM_CHAT_HELLO, now);
    this.set("team_chats_seeded", "1");
    this.broadcast({ t: "news" });
  }
  heistBrief(inv) {
    const teams = this.heistTeams();
    if (!teams) return null;
    this.teamChatsSeed();
    const mine = teams.findIndex((t) => t.includes(inv.number)), h = this.heist(), me = this.heistMine(h, inv.number);
    this.heistFreeOnce(h);
    return {
      name: "The Heist", game: 3, teams, mine,
      status: h.status, round: me ? me.round : h.round, rounds: HEIST_ROUNDS,
      // this player's own part only: whether they have opened and split this round, and their own totals so far
      opened: !!(me && me.opened), done: !!(me && me.done), gave: me ? me.gave : 0, pocket: me ? me.pocket : 0,
      bribeDue: !!(h.end && h.status === "bribe" && h.end.bribers.includes(inv.number) && h.end.bribes[inv.number] == null),
      out: !!(h.end && (h.end.arrested === inv.number || h.end.loser === inv.number)),
      coins: h.status === "done" && h.end && h.end.paid ? h.end.paid[inv.number] || 0 : null,
    };
  }

  // ---------- Game 3, The Heist ----------
  // Its whole state is one record: { status, round, picks: { n: [round...] }, pending: { n: {col, found} }, end }.
  //   status: "soon" (teams dealt, not started), "open" (a round is being played), "closed" (round 3 is over, the count
  //   not yet run), "bribe" (counted; the caught pay their bribes), "done" (paid out).
  heist() {
    let h = null;
    try { h = JSON.parse(this.get("heist", "null")); } catch (e) {}
    if (!h || typeof h !== "object") h = { status: "soon", round: 0, picks: {}, pending: {}, end: null };
    h.picks = h.picks || {}; h.pending = h.pending || {};
    // the GM's verdicts from the team chats (5 Dec 2026), filled in once after the count; marks the GM has made win
    if (h.end && !h.end.marksSeeded) {
      h.end.marks = Object.assign({}, HEIST_MARKS, h.end.marks || {});
      h.end.marksSeeded = true;
      this.heistSave(h);
    }
    return h;
  }
  heistSave(h) { this.set("heist", JSON.stringify(h)); }
  // the players of The Heist: every member of the four teams who is still in the game, with their team (0 to 3)
  heistPlayers() {
    const teams = this.heistTeams();
    if (!teams) return [];
    const out = new Map(this.sql.exec(`SELECT number, out FROM invites WHERE status = 'accepted' AND tester = 0 AND number IS NOT NULL`).toArray().map((r) => [r.number, r.out]));
    const list = [];
    teams.forEach((t, ti) => t.forEach((n) => list.push({ n, ti, gone: !!out.get(n) && out.get(n) !== HEIST_GAME })));
    return list;
  }
  // one player's rounds and totals; opened/done refer to the round being played now
  heistMine(h, n) {
    if (!this.heistPlayers().some((p) => p.n === n && !p.gone)) return null;
    const rounds = (h.picks[n] || []).slice(), pending = h.pending[n] || null;
    const gave = rounds.reduce((a, r) => a + (r.gave || 0), 0), pocket = rounds.reduce((a, r) => a + (r.kept || 0), 0);
    const open = h.status === "open", finished = rounds.length >= HEIST_ROUNDS, round = Math.min(HEIST_ROUNDS, rounds.length + 1);
    return { rounds, pending, gave, pocket, round, opened: open && (!!pending || finished), done: open && finished && !pending };
  }
  heistBalance(n) { const r = this.playerByNumber(n); return r ? (r.coins || 0) + (r.extra || 0) : 0; }
  heistRoll(col) {
    const faces = HEIST_VAULTS[col], x = new Uint32Array(1);
    crypto.getRandomValues(x);
    return faces[x[0] % faces.length];
  }
  heistActor(request) {
    const inv = this.inHall(request);
    if (!inv) return { error: json({ error: "You are not in the hall yet." }, 403) };
    const h = this.heist(), me = this.heistMine(h, inv.number);
    return { inv, h, me };
  }
  // What a player may see. Before the count: their own rounds only. At the count: every bag, the caught, their pockets
  // and who is arrested. Once paid out: every bribe, who is eliminated, what everyone was paid, and every round played.
  heistView(inv, h) {
    const teams = this.heistTeams(), me = this.heistMine(h, inv.number);
    this.heistFreeOnce(h);
    const v = { status: h.status, round: me ? me.round : h.round, rounds: HEIST_ROUNDS, rate: HEIST_RATE, teams, mine: teams ? teams.findIndex((t) => t.includes(inv.number)) : -1, you: inv.number, playing: !!me, me };
    const e = h.end;
    if (e && (h.status === "bribe" || h.status === "done")) {
      v.end = { bags: e.bags, order: e.order, bonus: e.bonus, caught: e.caught, pockets: e.pockets, arrested: e.arrested, bribers: e.bribers, paidBribes: Object.keys(e.bribes).length, myBribe: e.bribes[inv.number] == null ? null : e.bribes[inv.number], tie: e.tie || null };
      if (h.status === "done") {
        Object.assign(v.end, { bribes: e.bribes, loser: e.loser, paid: e.paid, coinsAt: e.coinsAt, arrestBy: e.arrestBy, loserBy: e.loserBy, marks: e.marks || {} });
        v.end.truth = Object.fromEntries(this.heistPlayers().map((p) => [p.n, h.picks[p.n] || []]));
      }
    }
    return v;
  }
  heistGet(request) {
    const a = this.heistActor(request);
    if (a.error) return a.error;
    if (!this.heistTeams()) return json({ error: "The Heist has not been set up yet." }, 409);
    return json(this.heistView(a.inv, a.h));
  }
  // Open a vault: the server rolls what is inside. One vault a round, and it cannot be changed.
  async heistOpen(request) {
    const a = this.heistActor(request);
    if (a.error) return a.error;
    const body = await readJson(request), col = String(body.col || ""), h = a.h, n = a.inv.number;
    if (!HEIST_VAULTS[col]) return json({ error: "There is no such vault." }, 400);
    if (h.status !== "open") return json({ error: "No round is open right now." }, 409);
    if (!a.me) return json({ error: "You are not playing The Heist." }, 403);
    if (a.me.opened) return json({ error: "You have already opened a vault this round." }, 409);
    h.pending[n] = { col, found: this.heistRoll(col), at: Date.now() };
    this.heistSave(h);
    return json({ ok: true, col, found: h.pending[n].found, view: this.heistView(a.inv, h) });
  }
  // Split the find: so many into the crew's bag, the rest into the player's own pocket. Final.
  async heistStash(request) {
    const a = this.heistActor(request);
    if (a.error) return a.error;
    const body = await readJson(request), h = a.h, n = a.inv.number, p = h.pending[n];
    if (h.status !== "open" || !p) return json({ error: "There is nothing to split right now." }, 409);
    const gave = Math.round(Number(body.gave));
    if (!Number.isFinite(gave) || gave < 0 || gave > p.found) return json({ error: "Put between 0 and " + p.found + " in the bag." }, 400);
    (h.picks[n] = h.picks[n] || []).push({ col: p.col, found: p.found, gave, kept: p.found - gave, at: Date.now() });
    delete h.pending[n];
    this.heistSave(h);
    return json({ ok: true, view: this.heistView(a.inv, h) });
  }
  // A caught player's bribe, from their own pocket. Secret until the GM closes the bribes. Final.
  async heistBribe(request) {
    const a = this.heistActor(request);
    if (a.error) return a.error;
    const body = await readJson(request), h = a.h, n = a.inv.number, e = h.end;
    if (h.status !== "bribe" || !e || !e.bribers.includes(n)) return json({ error: "You have no bribe to pay." }, 409);
    if (e.bribes[n] != null) return json({ error: "Your bribe is already paid." }, 409);
    const amt = Math.round(Number(body.amount)), max = e.pockets[n] || 0;
    if (!Number.isFinite(amt) || amt < 0 || amt > max) return json({ error: "Pay between 0 and " + max + "." }, 400);
    e.bribes[n] = amt;
    this.heistSave(h);
    return json({ ok: true, view: this.heistView(a.inv, h) });
  }
  // Practice against bots runs in the player's browser and reports here, so the GM can see who practises and how they
  // play: each round (vault, find, split, and whether what they told the crew was true) and each finished game.
  // Only the GM's console shows it. Values are checked against the vaults, and each round of a game counts once.
  async heistPracticeLog(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const b = await readJson(request), n = inv.number, gid = String(b.game || "");
    if (!/^[a-z0-9]{6,32}$/.test(gid)) return json({ error: "Bad game." }, 400);
    const int = (x) => Math.round(Number(x)), all = this.heistPracticeAll();
    const me = all[n] || (all[n] = { games: 0, done: 0, rounds: 0, picks: { G: 0, B: 0, R: 0 }, found: 0, gave: 0, claims: 0, lies: 0, fates: {}, coins: 0, first: Date.now(), last: 0, seen: [], recent: [] });
    const once = (key) => { if (me.seen.includes(key)) return false; me.seen.push(key); if (me.seen.length > 80) me.seen.splice(0, me.seen.length - 80); return true; };
    if (b.kind === "round") {
      const r = int(b.round), col = b.col, found = int(b.found), gave = int(b.gave), top = HEIST_VAULTS[col] ? Math.max(...HEIST_VAULTS[col]) : -1;
      if (!(r >= 1 && r <= HEIST_ROUNDS) || top < 0 || !(found >= 0 && found <= top) || !(gave >= 0 && gave <= found)) return json({ error: "Bad round." }, 400);
      if (!once(gid + ":" + r)) return json({ ok: true });
      if (r === 1) me.games++;
      me.rounds++; me.picks[col]++; me.found += found; me.gave += gave;
      const c = b.claim;
      if (c && typeof c === "object") { me.claims++; if (c.col !== col || int(c.found) !== found || int(c.gave) !== gave) me.lies++; }
    } else if (b.kind === "end") {
      const fate = String(b.fate || "");
      if (!["away", "bribed", "arrested", "broke"].includes(fate)) return json({ error: "Bad end." }, 400);
      if (!once(gid + ":end")) return json({ ok: true });
      const cap = (x, m) => Math.max(0, Math.min(m, int(x) || 0)), rank = int(b.rank);
      me.done++; me.fates[fate] = (me.fates[fate] || 0) + 1; me.coins += cap(b.coins, 60);
      me.recent.unshift({ at: Date.now(), fate, rank: rank >= 1 && rank <= 4 ? rank : null, gave: cap(b.gave, 60), pocket: cap(b.pocket, 60), coins: cap(b.coins, 60) });
      me.recent = me.recent.slice(0, 5);
    } else return json({ error: "Bad report." }, 400);
    me.last = Date.now();
    this.set("heistPractice", JSON.stringify(all));
    return json({ ok: true });
  }
  // Once, when self-paced rounds arrive in a Heist already being played: every round opens for everyone, and every
  // player is told (the bell rings, and it pops up for anyone in the game now).
  heistFreeOnce(h) {
    if (h.status !== "open" || h.free) return;
    h.free = true; h.round = HEIST_ROUNDS; h.freeAt = Date.now();
    this.heistSave(h);
    this.sql.exec(`DELETE FROM notices WHERE kind = 'heistfree'`);
    this.sql.exec(`INSERT INTO notices (kind, n, m, day, at) VALUES ('heistfree', 0, 0, ?, ?)`, this.today(), Date.now());
    this.broadcast({ t: "news" });
  }
  heistPracticeAll() {
    try { const v = JSON.parse(this.get("heistPractice") || "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch (e) { return {}; }
  }
  // Close the round being played. A player who opened a vault but never split it keeps the whole find; a player who
  // opened nothing finds nothing.
  heistCloseRound(h) {
    for (const p of this.heistPlayers()) {
      if (p.gone) continue;
      const rows = (h.picks[p.n] = h.picks[p.n] || []);
      while (rows.length < HEIST_ROUNDS) {
        const pend = h.pending[p.n];
        rows.push(pend ? { col: pend.col, found: pend.found, gave: 0, kept: pend.found, at: Date.now(), auto: "kept" } : { col: null, found: 0, gave: 0, kept: 0, at: Date.now(), auto: "missed" });
        delete h.pending[p.n];
      }
    }
  }
  // Where the bags stand, and who would be caught, arrested and eliminated if the count ran with the rounds played so
  // far. Ties in the bags are listed for the GM, who decides them; ties between players go to whoever has fewer coins.
  heistTally(h) {
    const players = this.heistPlayers().filter((p) => !p.gone), teams = this.heistTeams() || [];
    const tot = (n) => { const rows = h.picks[n] || []; return { gave: rows.reduce((a, r) => a + r.gave, 0), pocket: rows.reduce((a, r) => a + r.kept, 0) }; };
    const bags = teams.map((t, ti) => players.filter((p) => p.ti === ti).reduce((a, p) => a + tot(p.n).gave, 0));
    const order = [0, 1, 2, 3].slice(0, teams.length).sort((a, b) => bags[b] - bags[a] || a - b);
    // a tie matters where it decides the bonus (1st against 2nd) or who escapes (2nd against 3rd)
    const ties = [];
    for (const k of [0, 1]) if (order[k + 1] != null && bags[order[k]] === bags[order[k + 1]]) ties.push(bags[order[k]]);
    const tied = ties.length ? [...new Set(order.filter((t) => ties.includes(bags[t])))] : [];
    return { bags, order, tied, tot, players };
  }
  // the player whose number comes first when ranked by value (most first, or least first), the fewer coins losing a tie
  heistPick(ns, val, most, coins) {
    const ranked = ns.slice().sort((a, b) => (most ? val[b] - val[a] : val[a] - val[b]) || coins[a] - coins[b]);
    const top = ranked[0], tiedVal = ranked.filter((k) => val[k] === val[top]);
    if (tiedVal.length === 1) return { n: top, by: null };
    const fewest = Math.min(...tiedVal.map((k) => coins[k])), stillTied = tiedVal.filter((k) => coins[k] === fewest);
    if (stillTied.length === 1) return { n: stillTied[0], by: "coins" };
    const x = new Uint32Array(1); crypto.getRandomValues(x);
    return { n: stillTied[x[0] % stillTied.length], by: "chance" };
  }
  async hostHeist(request) {
    const body = await readJson(request), what = String(body.do || ""), h = this.heist();
    const teams = this.heistTeams();
    if (!teams) return json({ error: "The teams have not been dealt." }, 409);
    if (what === "start") {
      if (h.status !== "soon") return json({ error: "The Heist has already started." }, 409);
      Object.assign(h, { status: "open", round: HEIST_ROUNDS, free: true, startedAt: Date.now(), roundAt: Date.now() });
    } else if (what === "next") {
      // close the rounds: whatever is still unplayed is settled, and the count can run
      if (h.status !== "open") return json({ error: "No round is open." }, 409);
      this.heistCloseRound(h);
      h.round = HEIST_ROUNDS; h.status = "closed"; h.closedAt = Date.now();
    } else if (what === "count") {
      if (h.status !== "closed") return json({ error: "Close round " + HEIST_ROUNDS + " before the count." }, 409);
      const t = this.heistTally(h);
      let order = t.order;
      if (t.tied.length) {
        // the GM decides a tie between bags: the order must be a full order of the four teams that keeps the weights
        const o = Array.isArray(body.order) ? body.order.map(Number) : null;
        const valid = o && o.length === teams.length && new Set(o).size === o.length && o.every((x) => x >= 0 && x < teams.length) && o.every((x, i) => i === 0 || t.bags[o[i - 1]] >= t.bags[x]);
        if (!valid) return json({ error: "Two bags weigh the same. Choose the order of the tied teams first.", tie: { teams: t.tied, bags: t.bags } }, 409);
        order = o;
      }
      const coins = Object.fromEntries(t.players.map((p) => [p.n, this.heistBalance(p.n)]));
      const tot = Object.fromEntries(t.players.map((p) => [p.n, t.tot(p.n)]));
      const gave = Object.fromEntries(t.players.map((p) => [p.n, tot[p.n].gave])), pockets = Object.fromEntries(t.players.map((p) => [p.n, tot[p.n].pocket]));
      // the first crew's three biggest givers: 5, 3 and 1 coins. Equal givers: the one with more coins ranks higher.
      const first = t.players.filter((p) => p.ti === order[0]).map((p) => p.n).sort((a, b) => gave[b] - gave[a] || coins[b] - coins[a] || a - b);
      const bonus = {}; first.forEach((n, i) => { if (HEIST_BONUS[i]) bonus[n] = HEIST_BONUS[i]; });
      const caught = t.players.filter((p) => p.ti === order[2] || p.ti === order[3]).map((p) => p.n);
      const arr = this.heistPick(caught, pockets, true, coins);
      h.end = { bags: t.bags, order, tie: t.tied.length ? { teams: t.tied, by: "gm" } : null, first, bonus, caught, pockets, coinsAt: coins, arrested: arr.n, arrestBy: arr.by, bribers: caught.filter((n) => n !== arr.n), bribes: {}, countedAt: Date.now() };
      h.status = "bribe";
      this.sql.exec(`UPDATE invites SET out = ? WHERE number = ? AND status = 'accepted'`, HEIST_GAME, arr.n);
    } else if (what === "settle") {
      if (h.status !== "bribe" || !h.end) return json({ error: "Run the count first." }, 409);
      const e = h.end;
      // the GM may make the call (a caught player with nothing left to bribe with): that player is eliminated
      const call = body.loser == null ? null : Number(body.loser);
      if (call != null && !e.bribers.includes(call)) return json({ error: "Only one of the caught players who had to bribe can be eliminated." }, 400);
      for (const n of e.bribers) if (e.bribes[n] == null) { e.bribes[n] = 0; (e.autoBribe = e.autoBribe || []).push(n); }
      const lo = call != null ? { n: call, by: "gm" } : this.heistPick(e.bribers, e.bribes, false, e.coinsAt);
      e.loser = lo.n; e.loserBy = lo.by;
      this.sql.exec(`UPDATE invites SET out = ? WHERE number = ? AND status = 'accepted'`, HEIST_GAME, lo.n);
      // everyone who got out turns what is left in their pocket into coins, 3 for 1, plus any bonus
      e.paid = {};
      for (const p of this.heistPlayers()) {
        if (p.gone || p.n === e.arrested || p.n === e.loser) continue;
        const kept = (e.pockets[p.n] || 0) - (e.bribes[p.n] || 0), pay = (e.bonus[p.n] || 0) + Math.floor(Math.max(0, kept) / HEIST_RATE);
        e.paid[p.n] = pay;
        if (pay) this.addCoins(p.n, pay);
      }
      e.settledAt = Date.now();
      h.status = "done";
    } else if (what === "mark") {
      // the GM's verdict on a thief, from reading the team chats: "liar" (said one thing, did another), "truth", or cleared
      if (!h.end) return json({ error: "Run the count first." }, 409);
      const n = Number(body.n), m = body.mark == null ? null : String(body.mark);
      if (!this.heistPlayers().some((p) => p.n === n)) return json({ error: "That player was not in The Heist." }, 400);
      if (m != null && m !== "liar" && m !== "truth") return json({ error: "Mark a liar or the truth." }, 400);
      h.end.marks = h.end.marks || {};
      if (m) h.end.marks[n] = m; else delete h.end.marks[n];
    } else if (what === "reset" && this.env.DP_TEST === "1") {
      this.sql.exec(`UPDATE invites SET out = 0 WHERE out = ?`, HEIST_GAME);
      this.sql.exec(`DELETE FROM settings WHERE key = 'heist'`);
      // the count's film is shown again, as for the first time
      for (const r of this.sql.exec(`SELECT key, value FROM settings WHERE key LIKE 'heard:%'`).toArray()) {
        let v = []; try { v = JSON.parse(r.value || "[]"); } catch (e) {}
        this.set(r.key, JSON.stringify(v.filter((k) => k !== "heist3count" && k !== "heist3end" && k !== "heist3ledger")));
      }
      this.broadcast({ t: "news" });
      return json({ ok: true });
    } else return json({ error: "Unknown step." }, 400);
    this.heistSave(h);
    this.broadcast({ t: "news" });
    return json({ ok: true, view: this.hostHeistView() });
  }
  // For the GM: every round of every player, every bag, the coins each holds, and what the count would do right now.
  hostHeistView() {
    const teams = this.heistTeams();
    if (!teams) return { teams: null };
    const h = this.heist();
    this.heistFreeOnce(h);
    const t = this.heistTally(h), online = new Set(this.onlineNumbers());
    const seen = new Map(this.sql.exec(`SELECT number AS n, at FROM places`).toArray().map((r) => [r.n, r.at]));
    const players = this.heistPlayers().map((p) => ({
      n: p.n, team: p.ti, gone: p.gone, coins: this.heistBalance(p.n), online: online.has(p.n), seen: seen.get(p.n) || 0,
      rounds: h.picks[p.n] || [], pending: h.pending[p.n] || null, gave: t.tot(p.n).gave, pocket: t.tot(p.n).pocket,
    }));
    let projection = null;
    if (h.status === "open" || h.status === "closed") {
      const coins = Object.fromEntries(players.map((p) => [p.n, p.coins])), pockets = Object.fromEntries(players.map((p) => [p.n, p.pocket]));
      const caught = players.filter((p) => !p.gone && (p.team === t.order[2] || p.team === t.order[3])).map((p) => p.n);
      projection = { order: t.order, tied: t.tied, caught, greediest: caught.length ? this.heistPick(caught, pockets, true, coins).n : null };
    }
    return { teams, status: h.status, round: h.round, rounds: HEIST_ROUNDS, rate: HEIST_RATE, bonus: HEIST_BONUS, vaults: HEIST_VAULTS, startedAt: h.startedAt || null, roundAt: h.roundAt || null, bags: t.bags, players, projection, end: h.end || null,
      practice: Object.fromEntries(Object.entries(this.heistPracticeAll()).map(([k, v]) => [k, { ...v, seen: undefined }])) };
  }
  // ---------- Game 4, Ten Doors ----------
  // The rules are in src/doors.js and never leave the server. The whole game is one record:
  //   { status: "open" | "done", seed, look, startedAt, roster: [n], order: [n], players: { n: P }, ctx: { heads, notes },
  //     map, house: { purse, trail, path }, end }
  //   order: the players in the order they began; a player's rival is whoever began just before them (the House for
  //   the first). P is a player of the rules (coins, items, path, the guesses that settle at the count) and where
  //   they stand: stage "new" (has not begun), "corridor" (choosing a door), "room" (behind one), "last" (at the Last
  //   Door, bid not saved yet), "done" (bid saved). room: { f, d, kind, what, m, was, st, sec, done }.
  //   st is what the player has seen of the room so far, and it is sent to their page. sec is what they have not
  //   seen (where the trap is, the cards still face down, the answer to the lock): it is never sent to anyone, and
  //   it is thrown away when the room is done.
  // Every result is decided here, with the server's own dice, at the moment it happens. A page can only ask.
  doors() {
    let g = null;
    try { g = JSON.parse(this.get("doors", "null")); } catch (e) {}
    return g && typeof g === "object" && g.status ? g : null;
  }
  doorsSave(g) { this.set("doors", JSON.stringify(g)); }
  // who would be dealt in if the game started now: every player still in the game
  doorsRoster() { return this.sql.exec(`SELECT number FROM invites WHERE status = 'accepted' AND tester = 0 AND number IS NOT NULL AND out = 0 ORDER BY number`).toArray().map((r) => r.number); }
  doorsFinished(g) { return g.roster.filter((n) => g.players[n].stage === "done").length; }
  // for the estate: where the game stands, and this player's own place in it (never anyone else's)
  doorsBrief(inv) {
    const g = this.doors();
    if (!g) return null;
    const p = g.players[inv.number] || null;
    const b = { name: "Ten Doors", game: DOORS_GAME, status: g.status, playing: !!p, of: g.roster.length, finished: this.doorsFinished(g) };
    if (p) { b.stage = p.stage; b.floor = p.floor; }
    if (p && g.status === "done" && g.end) {
      const r = g.end.rank.find((x) => x.n === inv.number);
      if (r) { b.place = r.place; b.keep = r.keep; b.out = !!r.out; }
    }
    return b;
  }
  // one room, as its player may see it
  doorsRoomView(room) {
    const v = { f: room.f, d: room.d, kind: room.kind, what: room.what, m: room.m, st: room.st, done: !!room.done };
    // the lock's clock is the server's: the page is told how long is left, never when it started
    if (room.kind === "locksmith" && room.st.s === "solve" && room.sec) v.left = Math.max(0, room.sec.t0 + room.st.secs * 1000 - Date.now());
    return v;
  }
  // At the doors: the messages left on the doors in reach, and one earlier player who is seen walking through a
  // door (the rival, if the rival took a door in reach; at the first row, only the rival). Never anyone's coins.
  doorsCorridor(g, p) {
    const f = p.floor + 1, reach = DOORS.reach(g.map, p.floor, p.at), notes = {};
    for (const d of reach) {
      const list = (g.ctx.notes[f + "," + d] || []).slice(0, 2);
      if (list.length) notes[d] = list.map((x) => ({ n: x.n, text: x.text }));
    }
    const i = g.order.indexOf(p.n);
    const before = i === 0 ? [{ n: 0, path: g.house.path }] : g.order.slice(0, Math.max(0, i)).map((k) => g.players[k]).filter((q) => q.path.length > f);
    const cands = before.filter((q) => reach.includes(q.path[f])), rv = cands.find((q) => q.n === p.rival);
    let ghost = null;
    if (cands.length && (f > 0 || rv)) {
      const q = rv || cands[DOORS.hash("ghost:" + g.seed + ":" + p.n + ":" + f) % cands.length];
      ghost = { n: q.n, d: q.path[f], rival: !!rv };
    }
    return { ghost, notes };
  }
  // What a player's page may know: the map (it is the same for everyone), their own coins, items and path, the room
  // they are in as far as they have seen it, and, once the GM has counted, the result.
  doorsView(inv, g) {
    const n = inv.number;
    if (!g) return { status: "none", you: n };
    const p = g.players[n] || null, faces = {};
    for (const r of this.sql.exec(`SELECT number, avatar FROM invites WHERE status = 'accepted' AND tester = 0 AND number IS NOT NULL`).toArray()) if (g.roster.includes(r.number) || r.number === n) faces[r.number] = parseAvatar(r.avatar);
    const v = {
      status: g.status, you: n, playing: !!p, n: g.roster.length, roster: g.roster, cast: faces, finished: this.doorsFinished(g),
      map: { seed: g.look, floors: g.map.floors.map((row) => row.map((x) => ({ kind: x.kind }))) },
    };
    if (p) {
      v.me = { n, q: p.q || 0, purse: p.purse, papers: p.papers, x2: !!p.x2, tips: p.tips.map((k) => ({ k, text: DOORS.TIPS[k] })), path: p.path, floor: p.floor, at: p.at, stage: p.stage, rival: p.rival, bid: p.stage === "done" ? p.bid : null };
      if (p.room) v.room = this.doorsRoomView(p.room);
      if (p.stage === "corridor" && p.floor < DOORS.FLOORS - 1) v.corridor = this.doorsCorridor(g, p);
    }
    if (g.status === "done" && g.end) {
      const e = g.end;
      v.end = { at: e.at, key: e.key, rank: e.rank };
      if (p) Object.assign(v.end, { doors: e.doors.filter((rec) => p.rooms.some((r) => r.f === rec.f && r.d === rec.d)), items: e.papers[n] || [], rival: e.rivals[n] || null });
    }
    return v;
  }
  // a lock nobody answered in time is lost when its clock runs out, whether or not the page is still open
  doorsTick(p) {
    const room = p.room;
    if (p.stage !== "room" || !room || room.kind !== "locksmith" || room.st.s !== "solve" || !room.sec) return false;
    if (Date.now() <= room.sec.t0 + (room.st.secs + DOORS_GRACE) * 1000) return false;
    this.doorsLock(p, -1);
    p.q = (p.q || 0) + 1;
    return true;
  }
  doorsLock(p, pick) {
    const room = p.room, st = room.st, r = room.sec.r, right = pick === r.answer, out = DOORS.locksmith(p, st.w, right, room.m);
    Object.assign(st, { pick, right, answer: r.answer, forgiven: out.forgiven, delta: out.delta });
    this.doorsDone(p);
  }
  // the room is over: what the player had after it is written down, and what was hidden in it is thrown away
  doorsDone(p) {
    const room = p.room;
    room.st.s = "end"; room.done = true;
    delete room.sec;
    p.trail.push(p.purse);
    p.story.push({ f: room.f, d: room.d, kind: room.kind, delta: p.purse - room.was });
    p.stage = "corridor";
  }
  doorsGet(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const g = this.doors(), p = g && g.players[inv.number];
    if (p && g.status === "open" && this.doorsTick(p)) this.doorsSave(g);
    return json(this.doorsView(inv, g));
  }
  // One move by one player. Whatever is asked, the server checks that it is this player's turn to ask it.
  async doorsAct(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const body = await readJson(request);
    const g = this.doors();
    if (!g) return json({ error: "Ten Doors has not started." }, 409);
    const p = g.players[inv.number];
    if (!p) return json({ error: "You are not playing Ten Doors." }, 403);
    if (g.status !== "open") return json({ error: "Ten Doors is over.", view: this.doorsView(inv, g) }, 409);
    const ticked = this.doorsTick(p);
    // an answer that arrives after the lock's clock ran out: the room is already lost, and the page is shown that
    if (ticked && body && body.a === "answer") { this.doorsSave(g); return json({ ok: true, r: { late: true }, view: this.doorsView(inv, g) }); }
    // Each move is taken once. A page says how many of its moves it believes were taken (q); if that is not the
    // server's own count, the page is behind (its last answer was lost, or the game is open twice): nothing is
    // played, and the page is shown how things stand.
    if (body && typeof body.q === "number" && body.q !== (p.q || 0)) {
      if (ticked) this.doorsSave(g);
      return json({ error: "Out of step.", stale: true, view: this.doorsView(inv, g) }, 409);
    }
    let r;
    try { r = this.doorsMove(g, p, String(body.a || ""), body || {}); }
    catch (e) {
      if (!(e instanceof DoorsRefusal)) throw e;
      if (ticked) this.doorsSave(g);
      return json({ error: e.message, view: this.doorsView(inv, g) }, 409);
    }
    p.q = (p.q || 0) + 1;
    // for the GM only: every move this player made, in order (never part of a player's view)
    {
      const { a: _a, q: _q, ...params } = body, rm = p.room, inRoom = rm && !["begin", "bid", "tear"].includes(String(body.a));
      (p.acts = p.acts || []).push({ at: Date.now(), a: String(body.a || ""), p: params, r: r || {}, f: inRoom ? rm.f : null, kind: inRoom ? rm.kind : null, what: inRoom ? rm.what || "" : "", d: inRoom && rm.done && rm.st.delta != null ? rm.st.delta : null, c: p.purse,
        // the room as it stood after this move, and what was still hidden in it: so the GM can relive the game
        st: inRoom ? JSON.parse(JSON.stringify(rm.st)) : null, hid: inRoom && rm.sec ? JSON.parse(JSON.stringify(rm.sec)) : null, m: inRoom ? rm.m : null });
      if (p.acts.length > 300) p.acts.shift();
    }
    this.doorsSave(g);
    // someone finishing is news for the estate (the count of finished players) and for the GM
    if (p.stage === "done" && r && r.finished) this.broadcast({ t: "news" });
    return json({ ok: true, r: r || {}, view: this.doorsView(inv, g) });
  }
  doorsMove(g, p, a, body) {
    const D = DOORS, map = g.map, no = (msg) => { throw new DoorsRefusal(msg); };
    // a whole number in a range, sent as a number: anything else is refused
    const int = (v, lo, hi) => (typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi ? v : no("That is not a choice here."));
    if (a === "begin") {
      if (p.stage !== "new") no("You have already begun.");
      p.stage = "corridor"; p.begunAt = Date.now();
      p.rival = g.order.length ? g.order[g.order.length - 1] : 0;
      g.order.push(p.n);
      return {};
    }
    if (p.stage === "new") no("Begin the game first.");
    if (p.stage === "done") no("Your bid is saved. Wait for the count.");
    if (a === "tear") {
      if (!D.tear(p, String(body.id || ""))) no("You cannot throw that away.");
      return {};
    }
    if (a === "open") {
      if (p.stage !== "corridor") no("You are not standing at the doors.");
      if (p.floor >= D.FLOORS - 1) { p.stage = "last"; return { last: true }; }
      const f = p.floor + 1, d = int(body.d, 0, 9);
      if (!D.reach(map, p.floor, p.at).includes(d)) no("That door is out of reach.");
      this.doorsEnter(g, p, f, d);
      return {};
    }
    if (a === "bid") {
      if (p.stage !== "last") no("You are not at the Last Door.");
      D.bid(p, int(body.v, 0, Math.max(0, p.purse)));
      p.stage = "done"; p.doneAt = Date.now();
      return { finished: true };
    }
    const room = p.room;
    if (p.stage !== "room" || !room || room.done) no("You are not in a room.");
    const st = room.st, sec = room.sec, m = room.m, kind = room.kind, at = (s) => { if (st.s !== s) no("That is not a choice here."); };
    const leave = () => { st.left = true; this.doorsDone(p); return {}; };

    if (kind === "croupier") {
      if (a === "leave") { at("bet"); return leave(); }
      if (a === "bet") { at("bet"); st.stake = D.croupier.stake(p, int(body.v, 1, D.croupier.most(p, m)), m); st.wins = 0; st.s = "call"; return {}; }
      if (a === "again") { at("more"); st.s = "call"; return {}; }
      if (a === "stop") { at("more"); st.delta = D.croupier.bank(p, st.stake, st.wins, false, m); this.doorsDone(p); return {}; }
      if (a === "flip") {
        at("call");
        const call = body.call === "tails" ? "tails" : body.call === "heads" ? "heads" : no("Heads or tails."), won = D.croupier.toss(p, doorsRand);
        st.last = { call, won };
        if (!won) { st.lost = true; st.delta = D.croupier.bank(p, st.stake, st.wins, true, m); this.doorsDone(p); }
        else if (++st.wins >= D.RIDES) { st.delta = D.croupier.bank(p, st.stake, st.wins, false, m); this.doorsDone(p); }
        else st.s = "more";
        return { won };
      }
    }
    if (kind === "hightable") {
      if (a === "leave") { at("sit"); return leave(); }
      if (a === "sit") {
        at("sit");
        if (p.purse < D.need(D.HIGH.buy, m)) no("You do not have the coins to play here.");
        sec.cards = D.high.deal(doorsRand); st.cards = [sec.cards[0]]; st.wins = 0; st.s = "guess";
        return {};
      }
      if (a === "take") { at("guess"); if (!st.wins) no("Guess first."); st.delta = D.high.settle(p, st.wins, false, m); this.doorsDone(p); return {}; }
      if (a === "guess") {
        at("guess");
        const call = body.call === "hi" ? "hi" : body.call === "lo" ? "lo" : no("Higher or lower."), right = D.high.right(sec.cards, st.wins + 1, call);
        st.cards.push(sec.cards[st.wins + 1]);
        if (!right) { st.lost = true; st.delta = D.high.settle(p, st.wins, true, m); this.doorsDone(p); }
        else if (++st.wins >= D.HIGH.ladder.length) { st.delta = D.high.settle(p, st.wins, false, m); this.doorsDone(p); }
        return { right };
      }
    }
    if (kind === "gallery") {
      if (a === "stop") {
        at("play");
        if (!st.k) return leave();
        st.trap = sec.trap; st.delta = D.hall.settle(p, st.k, false, m); this.doorsDone(p);
        return {};
      }
      if (a === "step") {
        at("play");
        const i = int(body.i, 0, D.HALL.plates - 1);
        if (st.used.includes(i)) no("You have stepped on that tile.");
        if (i === sec.trap) { st.fell = true; st.trap = i; st.delta = D.hall.settle(p, st.k, true, m); this.doorsDone(p); return { fell: true }; }
        st.used.push(i); st.k++;
        if (st.k >= D.HALL.pays.length) { st.trap = sec.trap; st.delta = D.hall.settle(p, st.k, false, m); this.doorsDone(p); }
        return { fell: false };
      }
    }
    if (kind === "ace") {
      if (a === "leave") { at("pick"); return leave(); }
      if (a === "pick") { at("pick"); st.mine = int(body.i, 0, D.ACE.cards - 1); st.out = D.ace.show(sec.ace, st.mine, doorsRand); st.s = "final"; return {}; }
      if (a === "final") {
        at("final");
        const i = int(body.i, 0, D.ACE.cards - 1);
        if (st.out.includes(i)) no("That card is turned over.");
        st.pick = i; st.found = i === sec.ace; st.ace = sec.ace; st.delta = D.ace.settle(p, st.found, m);
        this.doorsDone(p);
        return {};
      }
    }
    if (kind === "boxes") {
      if (a === "pick") {
        at("pick");
        const i = int(body.i, 0, D.BOXES.values.length - 1), deal = sec.deal;
        st.mine = i; st.said = D.boxes.claim(deal, i, doorsRand);
        st.shown = D.boxes.show(deal, i, st.said, doorsRand);
        st.open = {}; st.shown.forEach((k) => { st.open[k] = deal[k]; });
        st.s = "decide";
        return {};
      }
      if (a === "decide") {
        at("decide");
        if (typeof body.call !== "boolean") no("Believe him, or call him a liar.");
        const deal = sec.deal;
        st.call = body.call; st.all = deal[st.mine]; st.lied = st.all > st.said;
        st.delta = D.boxes.settle(p, D.boxes.pays(deal, st.mine, st.said, st.call), m);
        this.doorsDone(p);
        return {};
      }
    }
    if (kind === "sticks") {
      if (a === "leave") { at("play"); if (st.moves.length) no("The game has begun."); return leave(); }
      if (a === "take") {
        at("play");
        const k = int(body.k, 1, Math.min(D.STICKS.take, st.n));
        st.moves.push(["me", k]); st.n -= k;
        if (st.n === 0) { st.won = false; st.delta = D.sticks.settle(p, false, m); this.doorsDone(p); return { his: 0 }; }
        const b = D.sticks.butler(st.n, doorsRand);
        st.moves.push(["him", b]); st.n -= b;
        if (st.n === 0) { st.won = true; st.delta = D.sticks.settle(p, true, m); this.doorsDone(p); }
        return { his: b };
      }
    }
    if (kind === "locksmith") {
      if (a === "leave") { at("bet"); return leave(); }
      if (a === "bet") {
        at("bet");
        const w = int(body.w, 1, 9);
        if (!D.WAGERS.includes(w)) no("Bet 1, 3 or 5.");
        if (p.purse < D.need(w, m)) no("You do not have the coins for that bet.");
        st.w = w; st.rule = sec.r.rule; st.lines = sec.r.lines; sec.t0 = Date.now(); st.s = "solve";
        return {};
      }
      if (a === "answer") { at("solve"); this.doorsLock(p, int(body.pick, -1, 2)); return {}; }
    }
    if (kind === "count") {
      const key = room.f + "," + room.d;
      if (a === "guess") {
        at("guess");
        st.guess = int(body.v, 1, g.roster.length);
        D.enter(p, room.f, room.d, kind, { guess: st.guess }, m);
        g.ctx.heads[key] = (g.ctx.heads[key] || 0) + 1;
        st.s = "note";
        return {};
      }
      if (a === "note") {
        at("note");
        const i = int(body.i, -1, D.NOTES.count.length - 1), entry = p.rooms.find((x) => x.f === room.f && x.d === room.d);
        if (i >= 0) { const cut = D.scratch(g.ctx, key, p.n, kind, i); st.note = cut.text; if (entry) { entry.note = cut.text; entry.choice.note = cut.text; entry.choice.lied = cut.lied; } }
        this.doorsDone(p);
        return {};
      }
    }
    if (kind === "broker") {
      if (a === "leave") { at("shop"); return leave(); }
      if (a === "buy") {
        at("shop");
        const id = String(body.id || "");
        if (!st.shelf.includes(id)) no("That is not on the shelf.");
        const why = D.canBuy(p, id);
        if (why) no(why);
        D.buy(p, id); st.bought.push(id);
        if (st.bought.length >= D.SLOTS) this.doorsDone(p);
        return {};
      }
    }
    if (kind === "parlour") {
      if (a === "rest") {
        at("rest");
        const what = body.what === "double" ? "double" : body.what === "coins" ? "coins" : no("Coins, or a Double.");
        if (what === "double" && p.x2) no("You already have a Double waiting for your next door.");
        const r = D.parlour(p, what);
        st.took = what; st.delta = r.delta;
        this.doorsDone(p);
        return {};
      }
    }
    if (kind === "mystery") {
      const what = room.what;
      if (a === "leave") { at("choose"); return leave(); }
      at("choose");
      if (what === "guard" && a === "take") {
        const take = int(body.v, 1, D.GUARD.most), r = D.mystery.guard(p, take, doorsRand, m);
        Object.assign(st, { took: take, woke: r.woke, delta: r.delta });
        this.doorsDone(p);
        return {};
      }
      if (what === "scale" && a === "step") {
        const r = D.mystery.scale(p, true, D.houseAt(g.house, room.f), m);
        Object.assign(st, { stepped: true, light: r.light, delta: r.delta });
        this.doorsDone(p);
        return {};
      }
      if (what === "whisper" && a === "buy") {
        const k = String(body.k || "");
        if (!st.topics.includes(k)) no("He will not talk about that.");
        if (p.tips.includes(k)) no("You know this secret.");
        if (p.purse < D.WHISPER.cost) no("You do not have the coins.");
        const r = D.mystery.whisper(p, k);
        Object.assign(st, { bought: k, tip: r.tip, delta: r.delta });
        this.doorsDone(p);
        return {};
      }
      if (what === "satchel" && a === "take") {
        const id = String(body.id || "");
        if (id !== "coins" && !st.items.includes(id)) no("That is not in the satchel.");
        if (id !== "coins" && D.mystery.canTake(p, id)) no(D.mystery.canTake(p, id));
        const r = D.mystery.satchel(p, id);
        Object.assign(st, { took: id, delta: r.delta });
        this.doorsDone(p);
        return {};
      }
    }
    return no("That is not a choice here.");
  }
  // Through a door. What is hidden in the room is decided now and kept in sec.
  doorsEnter(g, p, f, d) {
    const D = DOORS, kind = g.map.floors[f][d].kind, what = kind === "mystery" ? D.mysteryAt(g.map, f) : "";
    p.floor = f; p.at = d; p.path.push(d);
    // Double and Half Loss are used up at the next door where coins can be won or lost
    const m = D.pays(kind, what) ? D.arm(p) : null;
    const st = { s: "" }, sec = {}, room = { f, d, kind, what, m, was: p.purse, st, sec, done: false };
    p.stage = "room"; p.room = room;
    if (kind === "croupier") { if (p.purse < 1) { st.broke = true; this.doorsDone(p); } else { st.s = "bet"; st.most = D.croupier.most(p, m); } }
    else if (kind === "hightable") { st.s = "sit"; st.off = p.purse < D.need(D.HIGH.buy, m); }
    else if (kind === "gallery") { st.s = "play"; st.k = 0; st.used = []; sec.trap = D.hall.lay(doorsRand); }
    else if (kind === "ace") { if (p.purse < D.need(D.ACE.cost, m)) { st.off = true; this.doorsDone(p); } else { st.s = "pick"; sec.ace = D.ace.deal(doorsRand); } }
    else if (kind === "boxes") { st.s = "pick"; sec.deal = D.boxes.deal(doorsRand); }
    else if (kind === "sticks") { st.s = "play"; st.total = st.n = D.STICKS.counts[Math.floor(doorsRand() * D.STICKS.counts.length)]; st.moves = []; }
    // every lock is its own puzzle, made now from fresh dice: nobody can learn it from a player who came before
    else if (kind === "locksmith") { st.s = "bet"; sec.r = D.puzzle(doorsHex(16), f); st.secs = D.SECONDS(sec.r); }
    else if (kind === "count") st.s = "guess";
    else if (kind === "broker") { st.s = "shop"; st.shelf = D.shelf(doorsHex(16), p.n, f, d); st.bought = []; }
    else if (kind === "parlour") st.s = "rest";
    else if (kind === "mystery") {
      st.s = "choose";
      if (what === "whisper") st.topics = D.mystery.topics(g.map, f);
      if (what === "satchel") st.items = D.mystery.items(g.map, f);
    }
  }
  // The count as it would be if it ran now. Nothing is changed: the players are copied first.
  // Whoever has not saved a bid is unfinished: no bid, no prize, and below everyone who finished.
  // Level on coins and on the bid: the player with more coins in the estate ranks higher, then whoever finished first.
  doorsCount(g) {
    const order = g.order.concat(g.roster.filter((n) => !g.order.includes(n)));
    const players = order.map((n) => {
      const p = JSON.parse(JSON.stringify(g.players[n]));
      if (p.stage !== "done") { p.unfinished = true; p.bid = 0; }
      return p;
    });
    const coins = Object.fromEntries(order.map((n) => [n, this.heistBalance(n)]));
    const out = DOORS.settle(g.map, players, g.house, (a, b) => (coins[b.n] - coins[a.n]) || ((a.doneAt || 0) - (b.doneAt || 0)));
    out.coinsAt = coins;
    return out;
  }
  // For the GM: every player's doors, coins, items and bid, and what the count would do right now.
  hostDoorsView() {
    const g = this.doors();
    if (!g) return { status: "none", roster: this.doorsRoster(), game: DOORS_GAME };
    const online = new Set(this.onlineNumbers());
    const seen = new Map(this.sql.exec(`SELECT number AS n, at FROM places`).toArray().map((r) => [r.n, r.at]));
    const players = g.roster.map((n) => {
      const p = g.players[n];
      return {
        n, stage: p.stage, floor: p.floor, purse: p.purse, papers: p.papers, x2: !!p.x2, tips: p.tips, rival: p.rival,
        kinds: p.path.map((d, f) => g.map.floors[f][d].kind), story: p.story, bid: p.stage === "done" ? p.bid : null,
        room: p.stage === "room" && p.room ? { kind: p.room.kind, what: p.room.what, s: p.room.st.s } : null,
        guesses: p.rooms.map((r) => ({ f: r.f, guess: r.choice.guess, note: r.note || "" })),
        acts: p.acts || [],
        redo: g.status === "open" && p.stage === "corridor" && !!p.room && !!p.room.done && !!p.room.st.left && p.room.f === p.floor,
        begunAt: p.begunAt || 0, doneAt: p.doneAt || 0, coins: this.heistBalance(n), online: online.has(n),
        seen: Math.max(seen.get(n) || 0, Number(this.get("active:" + n, "0")) || 0),
      };
    });
    const mys = {};
    g.map.floors.forEach((row, f) => { if (row.some((x) => x.kind === "mystery")) mys[f] = DOORS.mysteryAt(g.map, f); });
    return {
      game: DOORS_GAME, status: g.status, startedAt: g.startedAt, roster: g.roster, order: g.order, players, finished: this.doorsFinished(g),
      floors: g.map.floors.map((row) => row.map((x) => x.kind)), mys, house: g.house, prizes: DOORS.PRIZES,
      projection: g.status === "open" ? this.doorsCount(g) : null, end: g.end,
    };
  }
  async hostDoors(request) {
    const body = await readJson(request), what = String(body.do || "");
    let g = this.doors();
    if (what === "start") {
      if (g) return json({ error: "Ten Doors has already started." }, 409);
      const roster = this.doorsRoster();
      if (roster.length < 5) return json({ error: "Ten Doors needs at least 5 players still in the game." }, 409);
      const seed = doorsHex(16), map = DOORS.makeMap(seed), house = DOORS.house(map, seed);
      g = { status: "open", seed, look: doorsHex(4), startedAt: Date.now(), roster, order: [], players: {}, ctx: { heads: {}, notes: {} }, map, house: { purse: house.purse, trail: house.trail, path: house.path }, end: null };
      for (const n of roster) g.players[n] = Object.assign(DOORS.newPlayer(n), { stage: "new", floor: -1, at: -1, room: null, rival: null, begunAt: 0, doneAt: 0, q: 0 });
    } else if (what === "count") {
      if (!g || g.status !== "open") return json({ error: g ? "Ten Doors has been counted." : "Ten Doors has not started." }, 409);
      const left = g.roster.filter((n) => g.players[n].stage !== "done");
      // counting while someone is still playing puts them below everyone who finished: the GM must say so
      if (left.length && body.force !== true) return json({ error: (left.length === 1 ? "Player " + left[0] + " has" : left.length + " players have") + " not finished.", left }, 409);
      const out = this.doorsCount(g);
      g.end = { at: Date.now(), doors: out.doors, papers: out.papers, key: out.key, rivals: out.rivals, rank: out.rank, coinsAt: out.coinsAt, left };
      g.status = "done";
      // the three richest keep 5, 3 and 1 coins; the two poorest are out. Nothing else of the game's coins is real.
      for (const r of out.rank) {
        if (r.keep) this.addCoins(r.n, r.keep);
        if (r.out) this.sql.exec(`UPDATE invites SET out = ? WHERE number = ? AND status = 'accepted' AND out = 0`, DOORS_GAME, r.n);
      }
    } else if (what === "redo") {
      // A player walked out of a room without playing it (a slip of the finger) and has not opened another door:
      // the GM puts them back behind that door. The room is dealt afresh; a Double or Half Loss used there comes back.
      const p = g && g.status === "open" ? g.players[Number(body.n)] : null, room = p && p.room;
      if (!p || p.stage !== "corridor" || !room || !room.done || !room.st.left || room.f !== p.floor) return json({ error: "That player has not just walked out of a door without playing." }, 409);
      p.trail.pop(); p.story.pop(); p.path.pop();
      p.floor = room.f - 1; p.at = p.path.length ? p.path[p.path.length - 1] : -1;
      if (room.m && room.m.x2) p.x2 = true;
      if (room.m && room.m.half && !p.papers.includes("cushion")) p.papers.push("cushion");
      p.room = null;
      this.doorsEnter(g, p, room.f, room.d);
      p.q = (p.q || 0) + 1;
    } else if (what === "reset") {
      // Taking a Start back: only while nobody has begun (a slip of the finger), or on a test server
      if (!g) return json({ error: "Ten Doors has not started." }, 409);
      const test = this.env.DP_TEST === "1";
      if (!test && (g.status !== "open" || g.order.length)) return json({ error: "Players have begun. Ten Doors cannot be taken back now." }, 409);
      if (g.status === "done" && g.end) {
        for (const r of g.end.rank) if (r.keep) this.addCoins(r.n, -r.keep);
        this.sql.exec(`UPDATE invites SET out = 0 WHERE out = ?`, DOORS_GAME);
      }
      this.sql.exec(`DELETE FROM settings WHERE key = 'doors'`);
      // the count is shown again, as for the first time
      for (const r of this.sql.exec(`SELECT key, value FROM settings WHERE key LIKE 'heard:%'`).toArray()) {
        let v = []; try { v = JSON.parse(r.value || "[]"); } catch (e) {}
        if (v.includes("doors4end")) this.set(r.key, JSON.stringify(v.filter((k) => k !== "doors4end")));
      }
      this.broadcast({ t: "news" });
      return json({ ok: true, view: this.hostDoorsView() });
    } else return json({ error: "Unknown step." }, 400);
    this.doorsSave(g);
    this.broadcast({ t: "news" });
    return json({ ok: true, view: this.hostDoorsView() });
  }
  // ---------- Game 5, Blackout ----------
  // Everyone hides on one square of a dark map and fires beams from that square. A beam runs straight, turns at the
  // shooter's own mirrors, passes through everyone and stops at the wall. The shooter is told who it hit, never where.
  // The whole game is one record:
  //   { status: "setup" | "open" | "done", size, roster: [n], players: { n: P }, shade, startedAt, end }
  //   P: { sq: [c, r] | null, beams, mirrors, vest (0, 1 or 2 finds forgiven), shots: [{ d, m: [[c, r, k]], hits: [n], at }],
  //        guesses: { n: [c, r] } }
  // A player's page is sent that player's own square, shots and guesses, and nothing of anyone else's until the count.
  blackout() {
    let g = null;
    try { g = JSON.parse(this.get("blackout", "null")); } catch (e) {}
    return g && typeof g === "object" && g.status ? g : null;
  }
  blackoutSave(g) { this.set("blackout", JSON.stringify(g)); }
  // the game log, for the GM only: every move of every player and of the GM, in words, with the time. n is 0 for the GM.
  blackoutLog(g, n, kind, text) { g.log = g.log || []; g.log.push({ at: Date.now(), n, k: kind, t: text }); if (g.log.length > 4000) g.log.splice(0, g.log.length - 4000); }
  blackoutSqName(sq) { return sq ? "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[sq[0]] + (sq[1] + 1) : "?"; }
  // the squares a beam crosses, in order, not counting the square it starts from
  blackoutTrace(size, sq, d, mirrors) {
    let [x, y] = sq, [dx, dy] = BO_DIRS[d];
    const at = new Map(mirrors.map((m) => [m[0] + "," + m[1], m[2]])), cells = [];
    x += dx; y += dy;
    while (x >= 0 && y >= 0 && x < size && y < size && cells.length < size * size * 4) {
      cells.push([x, y]);
      const k = at.get(x + "," + y);
      if (k === "/") [dx, dy] = [-dy, -dx];
      else if (k === "\\") [dx, dy] = [dy, dx];
      x += dx; y += dy;
    }
    return cells;
  }
  blackoutSq(size, v) {
    return Array.isArray(v) && v.length === 2 && Number.isInteger(v[0]) && Number.isInteger(v[1]) && v[0] >= 0 && v[1] >= 0 && v[0] < size && v[1] < size ? [v[0], v[1]] : null;
  }
  // "C7" as the GM types it
  blackoutParse(size, text) {
    const m = /^\s*([A-Za-z])\s*(\d{1,2})\s*$/.exec(String(text || ""));
    if (!m) return null;
    return this.blackoutSq(size, [m[1].toUpperCase().charCodeAt(0) - 65, Number(m[2]) - 1]);
  }
  // beams a player had fired when they made the last of the guesses they still stand on (beams fired after it don't count)
  blackoutUsedAtLastGuess(g, n) {
    const p = g.players[n], held = g.roster.filter((m) => m !== n && p.guesses[m]);
    if (!held.length) return p.shots.length;
    let last = 0;
    for (const m of held) {
      let at = p.gat && p.gat[m] != null ? p.gat[m] : null;
      if (at == null) {
        let fired = 0;
        const head = "guessed P" + m + " is on ";
        for (const e of g.log || []) {
          if (e.n !== n) continue;
          if (e.k === "fire") fired++;
          else if (e.k === "guess" && e.t.startsWith(head)) at = fired;
        }
      }
      last = Math.max(last, at == null ? p.shots.length : at);
    }
    return last;
  }
  // the score as it stands: +2 a find, -1 each time found (a vest forgives the first one or two), -1 a wrong guess
  blackoutCount(g) {
    const same = (a, b) => !!a && !!b && a[0] === b[0] && a[1] === b[1];
    const rows = g.roster.map((n) => {
      const p = g.players[n], finds = [], wrong = [];
      for (const m of g.roster) { if (m === n || !p.guesses[m]) continue; (same(p.guesses[m], g.players[m].sq) ? finds : wrong).push(m); }
      return { n, finds, wrong, foundBy: [], used: this.blackoutUsedAtLastGuess(g, n), fired: p.shots.length, vest: p.vest || 0, coins: this.heistBalance(n) };
    });
    const by = Object.fromEntries(rows.map((r) => [r.n, r]));
    for (const r of rows) for (const m of r.finds) by[m].foundBy.push(r.n);
    for (const r of rows) { r.forgiven = Math.min(r.vest, r.foundBy.length); r.score = 2 * r.finds.length - (r.foundBy.length - r.forgiven) - r.wrong.length; }
    // ties: more finds, then fewer beams fired before the last guess, then more coins, then the lower number
    rows.sort((a, b) => b.score - a.score || b.finds.length - a.finds.length || a.used - b.used || b.coins - a.coins || a.n - b.n);
    rows.forEach((r, i) => { r.place = i + 1; r.keep = BO_PRIZES[i] || 0; r.out = i >= rows.length - BO_OUT; });
    return rows;
  }
  // The GM's tester seat: the GM plays the real game from a player's page, on a square of their own, with free test
  // coins in the shop. Nobody else's beams ever hit the tester, the tester is in no one's guesses, and the count leaves
  // the tester out. The tester's beams do cross the real players: the GM knows where they are anyway.
  blackoutTesterSeat(request) { return request.headers.get("X-Tester") === "1" && this.hostAuthed(request) ? { number: "T", tester: true } : null; }
  blackoutWho(request) {
    const t = this.blackoutTesterSeat(request); if (t) return t;
    const inv = this.inHall(request);
    return inv && inv.tester ? { number: "T", tester: true, avatar: inv.avatar, seat: inv.number } : inv;
  }
  // the GM's own player seat: made once, signed into with its word like any player's
  blackoutTesterInvite() { const r = this.sql.exec(`SELECT * FROM invites WHERE tester = 1 LIMIT 1`).toArray(); return r.length ? r[0] : null; }
  blackoutTesterOf(g) {
    if (!g.tester) g.tester = { sq: null, beams: BO_BEAMS, mirrors: BO_MIRRORS, vest: 0, range: 0, bought: {}, spent: 0, shots: [], guesses: {}, coins: BO_TEST_COINS };
    return g.tester;
  }
  // practice against the bots runs on the player's own page; the page says when a practice starts and how it ended
  blackoutPractice() { try { return JSON.parse(this.get("bo_practice", "{}")) || {}; } catch (e) { return {}; } }
  async blackoutPracticeNote(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const body = await readJson(request), all = this.blackoutPractice(), n = String(inv.number);
    const r = all[n] || (all[n] = { starts: 0, games: 0, best: null, last: null, at: 0 });
    if (body.e === "start") r.starts = Math.min(9999, r.starts + 1);
    else if (body.e === "done") {
      const num = (x, a, b) => (Number.isInteger(x) && x >= a && x <= b ? x : null);
      const game = { place: num(body.place, 1, 8), score: num(body.score, -50, 50), finds: num(body.finds, 0, 7), foundBy: num(body.foundBy, 0, 7), at: Date.now() };
      r.games = Math.min(9999, r.games + 1); r.last = game;
      if (game.place && (!r.best || game.place < r.best.place || (game.place === r.best.place && game.score > r.best.score))) r.best = game;
    } else return json({ error: "Start or done." }, 400);
    r.at = Date.now();
    this.set("bo_practice", JSON.stringify(all));
    return json({ ok: true });
  }
  blackoutBrief(inv) {
    const g = this.blackout();
    if (!g) return null;
    const p = inv.tester ? this.blackoutTesterOf(g) : g.players[inv.number] || null;
    const b = { name: "Blackout", game: BO_GAME, status: g.status, playing: !!p };
    if (inv.tester) b.tester = true;
    if (p) { b.left = p.beams - p.shots.length; b.hidden = !!p.sq; }
    if (p && g.status === "done" && g.end) { const r = g.end.rank.find((x) => x.n === inv.number); if (r) { b.place = r.place; b.keep = r.keep; b.out = !!r.out; b.score = r.score; } }
    return b;
  }
  blackoutView(inv, g) {
    if (!g) return { status: "none" };
    const p = inv.tester ? this.blackoutTesterOf(g) : g.players[inv.number] || null;
    const v = { status: g.status, size: g.size, roster: g.roster, playing: !!p, n: inv.number, faces: {} };
    // how each player looks: the same faces the gallery shows
    for (const r of this.sql.exec(`SELECT number, avatar FROM invites WHERE status = 'accepted' AND tester = 0 AND number IS NOT NULL`).toArray()) if (g.roster.includes(r.number) || r.number === inv.number) v.faces[r.number] = parseAvatar(r.avatar);
    if (p && g.status !== "done") {
      v.me = { sq: p.sq, beams: p.beams, left: p.beams - p.shots.length, mirrors: p.mirrors, vest: p.vest || 0, guesses: p.guesses,
        shots: p.shots.map((s) => ({ d: s.d, m: s.m, hits: s.hits, r: !!s.r, dist: s.dist || null })), range: p.range || 0, bought: p.bought || {}, coins: inv.tester ? p.coins : this.heistBalance(inv.number) };
      if (inv.tester) v.tester = true;
      if (inv.tester && inv.avatar) v.faces.T = parseAvatar(inv.avatar);
      v.shop = BO_SHOP;
      v.shade = !!g.shade;
    }
    if (g.status === "done" && g.end) {
      // the count: every square, every beam and every guess, for everyone
      v.end = g.end;
      v.all = Object.fromEntries(g.roster.map((n) => [n, { sq: g.players[n].sq, guesses: g.players[n].guesses, shots: g.players[n].shots.map((s) => ({ d: s.d, m: s.m, hits: s.hits, r: !!s.r, dist: s.dist || null })) }]));
    }
    return v;
  }
  blackoutGet(request) {
    const inv = this.blackoutWho(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    return json(this.blackoutView(inv, this.blackout()));
  }
  async blackoutAct(request) {
    const inv = this.blackoutWho(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const body = await readJson(request), g = this.blackout();
    if (!g) return json({ error: "Blackout has not started." }, 409);
    const p = inv.tester ? this.blackoutTesterOf(g) : g.players[inv.number];
    if (!p) return json({ error: "You are not playing Blackout." }, 403);
    if (inv.tester && !p.sq && String((body && body.a) || "") !== "buy") return json({ error: "Give the tester a square in the console first.", view: this.blackoutView(inv, g) }, 409);
    const a = String((body && body.a) || "");
    // the shop: open while players hide and while the game is on. The coins come off here, on the server.
    if (a === "buy") {
      if (g.status === "done") return json({ error: "Blackout is over.", view: this.blackoutView(inv, g) }, 409);
      const id = String(body.item || ""), item = BO_SHOP[id];
      if (!item) return json({ error: "That is not in the shop." }, 400);
      p.bought = p.bought || {};
      const have = p.bought[id] || 0;
      // a page says how many it believes it has: a purchase that is sent twice is made once
      if (typeof body.have === "number" && body.have !== have) return json({ error: "Out of step.", stale: true, view: this.blackoutView(inv, g) }, 409);
      if (have >= item.max) return json({ error: "You can buy " + item.max + " of those at most.", view: this.blackoutView(inv, g) }, 409);
      const coins = inv.tester ? p.coins : this.heistBalance(inv.number);
      if (coins < item.price) return json({ error: "That costs " + item.price + " coins. You have " + coins + ".", view: this.blackoutView(inv, g) }, 409);
      if (inv.tester) p.coins -= item.price; else this.addCoins(inv.number, -item.price);
      p.bought[id] = have + 1; p.spent = (p.spent || 0) + item.price;
      if (id === "beam") p.beams += 1; else if (id === "mirror") p.mirrors += 1; else if (id === "range") p.range = (p.range || 0) + 1;
      this.blackoutLog(g, inv.number, "buy", "bought " + ({ beam: "an extra beam", mirror: "an extra mirror", range: "a rangefinder" })[id] + " for " + item.price + " coins (" + coins + " → " + (coins - item.price) + "). Now " + p.beams + " beams, " + p.mirrors + " mirrors, " + (p.range || 0) + " rangefinder" + (p.range === 1 ? "" : "s") + ".");
      this.blackoutSave(g);
      return json({ ok: true, r: { bought: id }, view: this.blackoutView(inv, g) });
    }
    if (g.status !== "open") return json({ error: g.status === "done" ? "Blackout is over." : "Blackout has not begun yet.", view: this.blackoutView(inv, g) }, 409);
    let r = null;
    if (a === "fire") {
      // a page says how many beams it believes it has fired: a beam that is sent twice is fired once
      if (typeof body.q === "number" && body.q !== p.shots.length) return json({ error: "Out of step.", stale: true, view: this.blackoutView(inv, g) }, 409);
      if (p.shots.length >= p.beams) return json({ error: "You have no beams left.", view: this.blackoutView(inv, g) }, 409);
      const d = String(body.d || "");
      if (!BO_DIRS[d]) return json({ error: "Choose a direction." }, 400);
      if (body.m != null && !Array.isArray(body.m)) return json({ error: "That mirror cannot go there." }, 400);
      const raw = body.m || [], mirrors = [], seen = new Set();
      if (raw.length > p.mirrors) return json({ error: "You have " + p.mirrors + " mirrors." }, 400);
      for (const m of raw) {
        const sq = Array.isArray(m) ? this.blackoutSq(g.size, [m[0], m[1]]) : null, k = Array.isArray(m) ? m[2] : null;
        if (!sq || (k !== "/" && k !== "\\")) return json({ error: "That mirror cannot go there." }, 400);
        if (sq[0] === p.sq[0] && sq[1] === p.sq[1]) return json({ error: "A mirror cannot stand on your own square." }, 400);
        if (seen.has(sq[0] + "," + sq[1])) return json({ error: "Two mirrors cannot share a square." }, 400);
        seen.add(sq[0] + "," + sq[1]); mirrors.push([sq[0], sq[1], k]);
      }
      const cells = this.blackoutTrace(g.size, p.sq, d, mirrors), on = new Set(cells.map((c) => c[0] + "," + c[1]));
      // who, by number: never where along the beam, and never in the order the beam met them
      const hits = g.roster.filter((n) => n !== inv.number && g.players[n].sq && on.has(g.players[n].sq[0] + "," + g.players[n].sq[1]));
      const shot = { d, m: mirrors, hits, at: Date.now() };
      // a rangefinder beam is the one exception: it also says how many squares along the beam each player stands
      // a rangefinder is never wasted: once a player has as many rangefinders left as beams, every beam is one
      const forced = (p.range || 0) > 0 && p.range >= p.beams - p.shots.length;
      if (body.r || forced) {
        if (!(p.range > 0)) return json({ error: "You have no rangefinder left.", view: this.blackoutView(inv, g) }, 409);
        p.range -= 1; shot.r = true; shot.dist = {};
        for (const n of hits) { const sq = g.players[n].sq, i = cells.findIndex((c) => c[0] === sq[0] && c[1] === sq[1]); shot.dist[n] = i + 1; }
      }
      p.shots.push(shot);
      r = { hits, dist: shot.dist || null };
      const ms = mirrors.length ? "mirrors " + mirrors.map((m) => this.blackoutSqName(m) + " " + m[2]).join(", ") : "no mirrors";
      this.blackoutLog(g, inv.number, "fire", "fired beam " + p.shots.length + " of " + p.beams + (shot.r ? " (RANGEFINDER)" : "") + ": " + ({ u: "up", d: "down", l: "left", r: "right" })[d] + ", " + ms + " → " +
        (hits.length ? "hit " + hits.map((n) => "P" + n + (shot.dist ? " at " + shot.dist[n] + " squares (" + this.blackoutSqName(g.players[n].sq) + ")" : "")).join(", ") : "hit nobody") + ".");
    } else if (a === "guess") {
      const n = Number(body.n);
      if (!g.roster.includes(n) || n === inv.number) return json({ error: "That is not a player you can guess." }, 400);
      const was = p.guesses[n] || null, truth = g.players[n].sq;
      if (body.sq == null) { delete p.guesses[n]; if (p.gat) delete p.gat[n]; if (was) this.blackoutLog(g, inv.number, "guess", "took back the guess on P" + n + " (was " + this.blackoutSqName(was) + ")."); }
      else {
        const sq = this.blackoutSq(g.size, body.sq);
        if (!sq) return json({ error: "That is not a square." }, 400);
        p.guesses[n] = sq;
        p.gat = p.gat || {}; p.gat[n] = p.shots.length;
        const right = truth && sq[0] === truth[0] && sq[1] === truth[1];
        this.blackoutLog(g, inv.number, "guess", "guessed P" + n + " is on " + this.blackoutSqName(sq) + (was ? " (was " + this.blackoutSqName(was) + ")" : "") + ": " + (right ? "RIGHT" : "wrong, P" + n + " is on " + this.blackoutSqName(truth)) + ".");
      }
      r = { saved: true };
    } else return json({ error: "Unknown move." }, 400);
    this.blackoutSave(g);
    return json({ ok: true, r, view: this.blackoutView(inv, g) });
  }
  // ---------- Game 6, Dragon Hoard: three sleeping dragons, robbed in order, in the fewest nights ----------
  // Every roll is made here. A player is only ever sent the dragon's face, never his number; the GM sees everything.
  hoard() {
    let g = null;
    try { g = JSON.parse(this.get("hoard", "null")); } catch (e) {}
    return g && typeof g === "object" && g.status ? g : null;
  }
  hoardSave(g) { this.set("hoard", JSON.stringify(g)); }
  // the game log, for the GM only. n is 0 for the GM, "T" for the GM's tester seat.
  hoardLog(g, n, kind, text) { g.log = g.log || []; g.log.push({ at: Date.now(), n, k: kind, t: text }); if (g.log.length > 3000) g.log.splice(0, g.log.length - 3000); }
  hoardRand() { return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296; }
  hoardIn(g, inv) { return !!inv && (inv.tester || g.roster.includes(inv.number)); }
  hoardSeat(g, inv) {
    const H = globalThis.DP_HOARD, k = inv.tester ? "T" : String(inv.number);
    if (!g.players[k]) {
      H.setRandom(() => this.hoardRand());
      // every player is offered the same powers in the same order: the deck is dealt once for the whole game
      const T = H.newThief(inv.tester ? "Tester" : "P" + inv.number); T.deck = g.deck.slice();
      g.players[k] = { T, hist: [], seq: 0, at: 0, stats: { grabs: 0, small: 0, big: 0, gem: 0, near: 0, wakes: 0, cats: 0, hums: 0, banks: 0, banked: 0, lost: 0 } };
    }
    return g.players[k];
  }
  // what the player may see of their own run: the face he shows, the eclipse, a tingle; never his number or the deck
  hoardMine(p) {
    const H = globalThis.DP_HOARD, T = p.T, me = JSON.parse(JSON.stringify(T));
    delete me.deck; delete me.lastNoise;
    if (T.N) {
      const N = T.N;
      me.N = { n: N.n, dn: N.dn, si: N.si, moves: N.moves, sack: N.sack, gems: N.gems, hums: N.hums, ended: N.ended, beat: N.beat || null, free: !!N.free,
        face: H.face(T), flare: H.flare(T), tingle: { small: H.tingle(T, "small"), big: H.tingle(T, "big"), gem: H.tingle(T, "gem") } };
    }
    if (T.status === "picking") me.offers = H.offers(T);
    me.stats = p.stats;
    return me;
  }
  hoardView(inv, g) {
    if (!g) return { status: "none" };
    const playing = this.hoardIn(g, inv), p = playing ? g.players[inv.tester ? "T" : String(inv.number)] : null;
    const v = { status: g.status, playing, n: inv.number, seq: p ? p.seq : 0, me: p ? this.hoardMine(p) : null, players: g.roster.length };
    if (playing && !p) {
      // not begun yet: a fresh thief, with the powers on offer
      const H = globalThis.DP_HOARD, T = H.newThief("You"); T.deck = g.deck.slice();
      v.me = this.hoardMine({ T, stats: {} });
    }
    if (inv.tester) v.tester = true;
    if (g.status === "done" && g.end) {
      v.end = g.end;
      // once counted the table is public: each thief's road (nights per dragon), powers and nerve, for the count's film
      const H = globalThis.DP_HOARD;
      v.runs = {};
      for (const n of g.roster) {
        const p = g.players[String(n)], T = p && p.T, st = (p && p.stats) || {};
        v.runs[n] = { nights: T ? T.nights.slice(0, 3) : [0, 0, 0], powers: T ? Object.keys(T.powers || {}).filter((k) => H.POWERS[k]).map((k) => ({ id: k, name: H.POWERS[k].name, art: H.POWERS[k].art })) : [],
          grabs: st.grabs || 0, gems: st.gem || 0, near: st.near || 0, wakes: st.wakes || 0, banked: st.banked || 0 };
      }
      v.faces = {};
      for (const r of this.sql.exec(`SELECT number, avatar FROM invites WHERE status = 'accepted' AND tester = 0 AND number IS NOT NULL`).toArray()) if (g.roster.includes(r.number)) v.faces[r.number] = parseAvatar(r.avatar);
    }
    return v;
  }
  hoardGet(request) {
    const inv = this.blackoutWho(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    return json(this.hoardView(inv, this.hoard()));
  }
  async hoardAct(request) {
    const inv = this.blackoutWho(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const body = (await readJson(request)) || {}, g = this.hoard();
    if (!g) return json({ error: "Dragon Hoard has not started." }, 409);
    if (!this.hoardIn(g, inv)) return json({ error: "You are not in Dragon Hoard. You can still practise against the bots." }, 403);
    const back = (error, extra) => json(Object.assign({ error, view: this.hoardView(inv, g) }, extra || {}), 409);
    if (g.status !== "open") return back(g.status === "done" ? "Dragon Hoard is over." : "Dragon Hoard has not begun yet.");
    const H = globalThis.DP_HOARD, p = this.hoardSeat(g, inv), T = p.T, who = inv.tester ? "T" : inv.number, st = p.stats;
    if (T.result) return back("Your heist is over.");
    if (typeof body.seq === "number" && body.seq !== p.seq) return back("Out of step.", { stale: true });
    H.setRandom(() => this.hoardRand());
    const a = String(body.a || ""), now = Date.now(), dn = () => H.DRAGONS[T.d].name;
    const night = () => p.hist[p.hist.length - 1];
    let r = {};
    if (a === "pick") {
      const id = String(body.id || "");
      if (T.status !== "picking" || !H.canTake(T, id)) return back("You can't take that now.");
      const offered = id === "heal" ? [] : H.offers(T);
      H.takePick(T, id);
      this.hoardLog(g, who, "pick", (id === "heal" ? "healed (now " + T.hearts + " hearts)" : "took " + H.POWERS[id].name + (offered.length ? " (offered " + offered.map((x) => H.POWERS[x].name).join(", ") + ")" : "")) + ", before " + dn() + ".");
    } else if (a === "dusk") {
      if (T.status !== "dusk") return back("Not now.");
      const N = H.dusk(T);
      p.hist.push({ night: T.night, d: T.d, dn: N.dn, si: N.si, base: N.rage, at: now, ev: [], end: null });
      this.hoardLog(g, who, "dusk", "night " + T.night + ", " + dn() + " night " + N.dn + ": " + H.SLEEP[N.si].name.toLowerCase() + " (starts at " + N.rage + "%).");
    } else if (a === "grab") {
      const m = String(body.m || "");
      if (T.status !== "night" || !H.MOVE[m] || !H.canMove(T, m)) return back("You can't do that now.");
      const from = T.N.rage, ev = H.act(T, m), h = night();
      const row = { m, at: now, from: Math.round(from * 10) / 10, to: Math.round((T.N ? T.N.rage : from) * 10) / 10, face: H.face(T), shown: T.N ? T.N.shown : null, flare: H.flare(T), gold: ev.gold || 0 };
      st.grabs++; st[m]++;
      if (ev.near) { row.near = 1; st.near++; }
      if (ev.cat) { row.cat = 1; st.cats++; if (ev.dropped) row.dropped = ev.dropped; }
      ["froze", "charm", "dare", "calm", "smoke", "getaway"].forEach((k) => { if (ev[k]) row[k] = ev[k] === true ? 1 : ev[k]; });
      if (ev.woke) { row.woke = 1; row.lost = ev.lost; row.kept = ev.kept; st.wakes++; st.lost += ev.lost || 0; if (h) h.end = { type: "woke", lost: ev.lost, kept: ev.kept, at: now }; }
      if (h) h.ev.push(row);
      r = { m, gold: ev.gold || 0, near: !!ev.near, cat: !!ev.cat, dropped: ev.dropped || 0, woke: !!ev.woke, lost: ev.lost || 0, kept: ev.kept || 0,
        froze: !!ev.froze, charm: !!ev.charm, dare: ev.dare || 0, calm: !!ev.calm, smoke: !!ev.smoke, getaway: ev.getaway || 0 };
      if (ev.woke) this.hoardLog(g, who, "woke", dn() + " WOKE on a " + m + " grab at " + row.to + "%: lost " + (ev.lost || 0) + (ev.kept ? ", kept " + ev.kept : "") + (ev.smoke ? ", Smoke Bomb kept the heart" : ev.getaway ? ", Getaway kept the heart for " + ev.getaway + " nights" : "") + ". " + T.hearts + " hearts left.");
      else if (ev.cat) this.hoardLog(g, who, "near", "Cat's Luck turned a wake into a near miss at " + row.to + "%" + (ev.dropped ? ", dropping a sack of " + ev.dropped : "") + ".");
      else if (ev.froze) this.hoardLog(g, who, "near", "Sixth Sense: froze before a wake at " + row.from + "%.");
      else if (ev.charm) this.hoardLog(g, who, "near", "Lucky Charm stopped a wake at " + row.to + "%.");
      else if (ev.near) this.hoardLog(g, who, "near", "near miss on a " + m + " grab at " + row.to + "%.");
    } else if (a === "hum") {
      const from = T.N ? T.N.rage : 0;
      if (T.status !== "night" || !H.hum(T)) return back("You can't hum now.");
      st.hums++;
      const h = night(); if (h) h.ev.push({ m: "hum", at: now, from: Math.round(from * 10) / 10, to: Math.round(T.N.rage * 10) / 10, face: H.face(T) });
    } else if (a === "bank") {
      if (T.status !== "night" || !T.N || T.N.ended || T.N.moves === 0) return back("Nothing to bank.");
      const gold = T.N.sack, rage = T.N.rage, d0 = T.d, h = night();
      H.bank(T);
      st.banks++; st.banked += gold;
      if (h) h.end = { type: "bank", gold, rage: Math.round(rage * 10) / 10, at: now, beat: T.d !== d0 || !!T.result };
      this.hoardLog(g, who, "bank", "banked " + gold + " after " + (h ? h.ev.filter((x) => x.m !== "hum").length : "?") + " grabs (he was at " + Math.round(rage * 10) / 10 + "%)." + (T.d !== d0 || (T.result && T.result.done) ? " ROBBED " + H.DRAGONS[d0].name + " in " + T.nights[d0] + " nights." : ""));
    } else return json({ error: "Unknown move." }, 400);
    p.seq += 1; p.at = now;
    if (T.result) this.hoardLog(g, who, "end", T.result.done ? "ROBBED ALL THREE in " + T.result.nights + " nights, " + T.result.hearts + " hearts left, " + T.result.total + " gold." : (T.result.why === "cap" ? "ran out of nights" : "BURNED OUT") + " at " + H.DRAGONS[T.result.dragons].name + " with " + T.result.total + " gold, after " + T.result.nights + " nights.");
    this.hoardSave(g);
    return json({ ok: true, r, view: this.hoardView(inv, g) });
  }
  // ---------- Dragon Hoard for everyone: the public page at /dragon. No accounts: a player picks a name and is given a
  // secret key that stays on their phone. Every roll is made here, exactly as in the season's real run, so the world
  // board can be trusted. This runs in its own game object ("public-hoard"), never the season's. ----------
  pubInit() {
    if (this._pubReady) return;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS pub_players (id TEXT PRIMARY KEY, token TEXT NOT NULL UNIQUE, name TEXT NOT NULL, lname TEXT NOT NULL UNIQUE,
      created INTEGER NOT NULL, runs INTEGER NOT NULL DEFAULT 0, finished INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0,
      run TEXT, seq INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL DEFAULT 0,
      b_done INTEGER, b_nights INTEGER, b_hearts INTEGER, b_total INTEGER, b_dragons INTEGER, b_why TEXT, b_powers TEXT, b_at INTEGER, pw TEXT)`);
    if (!this.sql.exec(`PRAGMA table_info(pub_players)`).toArray().some((c) => c.name === "pw")) this.sql.exec(`ALTER TABLE pub_players ADD COLUMN pw TEXT`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS pub_limits (k TEXT PRIMARY KEY, n INTEGER NOT NULL)`);
    // every finished heist, so a thief can see their stats and history
    this.sql.exec(`CREATE TABLE IF NOT EXISTS pub_runs (n INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT NOT NULL, done INTEGER NOT NULL, nights INTEGER, hearts INTEGER,
      total INTEGER, dragons INTEGER, why TEXT, powers TEXT, at INTEGER NOT NULL)`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS pub_runs_pid ON pub_runs (pid, n)`);
    this._pubReady = true;
  }
  async pubRoute(request, path, method) {
    this.pubInit();
    if (path === "/api/pub/hello" && method === "POST") return this.pubHello(request);
    if (path === "/api/pub/me" && method === "GET") { const p = this.pubWho(request); return p ? json(this.pubView(p)) : json({ error: "Pick a name first." }, 401); }
    if (path === "/api/pub/start" && method === "POST") return this.pubStart(request);
    if (path === "/api/pub/act" && method === "POST") return this.pubAct(request);
    if (path === "/api/pub/board" && method === "GET") return json(this.pubBoard(this.pubWho(request)));
    if (path === "/api/pub/profile" && method === "GET") { const p = this.pubWho(request); return p ? json(this.pubProfile(p)) : json({ error: "Pick a name first." }, 401); }
    if (path === "/api/pub/save" && method === "POST") return this.pubSave(request);
    if (path === "/api/pub/login" && method === "POST") return this.pubLogin(request);
    if (path === "/api/pub/admin" && method === "POST") return this.pubAdmin(request);
    return json({ error: "Not found." }, 404);
  }
  pubWho(request) {
    const t = String(request.headers.get("X-Pub-Token") || "");
    if (!/^[0-9a-f]{32}$/.test(t)) return null;
    return this.sql.exec(`SELECT * FROM pub_players WHERE token = ?`, t).toArray()[0] || null;
  }
  pubHex(bytes) { return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join(""); }
  // names: 2 to 16 letters, numbers, spaces and - _ . '; nothing obviously hateful or crude, and not the GM's titles
  pubName(raw) {
    const name = String(raw || "").normalize("NFKC").replace(/\s+/g, " ").trim();
    if (name.length < 2 || name.length > 16) return { error: "Pick a name of 2 to 16 characters." };
    if (!/^[\p{L}\p{N} _.'-]+$/u.test(name)) return { error: "Use letters, numbers, spaces and - _ . ' only." };
    const flat = name.toLowerCase().replace(/[0]/g, "o").replace(/[1|]/g, "i").replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s").replace(/7/g, "t").replace(/[^\p{L}]/gu, "");
    if (PUB_BLOCKED.some((w) => flat.includes(w))) return { error: "Pick another name." };
    return { name, lname: name.toLowerCase() };
  }
  async pubHello(request) {
    const body = (await readJson(request)) || {}, nm = this.pubName(body.name);
    if (nm.error) return json({ error: nm.error }, 400);
    // at most 12 new names a day from one address, so nobody floods the board
    const ip = String(request.headers.get("CF-Connecting-IP") || "?"), day = Math.floor(Date.now() / 864e5);
    const key = "n:" + day + ":" + Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + ":" + this.pubSalt())))).slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
    const used = (this.sql.exec(`SELECT n FROM pub_limits WHERE k = ?`, key).toArray()[0] || { n: 0 }).n;
    if (used >= 12) return json({ error: "Too many new names from here today. Try again tomorrow." }, 429);
    const holder = this.sql.exec(`SELECT * FROM pub_players WHERE lname = ?`, nm.lname).toArray()[0];
    if (holder) {
      // a name nobody saved, never finished with and nobody has touched for a week goes back to the pool
      const idle = Date.now() - Math.max(holder.created || 0, holder.at || 0) > 7 * 864e5;
      if (!holder.pw && !holder.finished && idle) this.pubRename(holder);
      else if (holder.pw) return json({ error: "That name is taken. If it's yours, log in.", taken: true, saved: true }, 409);
      else return json({ error: "That name is taken. It was never saved with a password, so nobody can log in to it. Pick another name.", taken: true, saved: false }, 409);
    }
    const id = this.pubHex(6), token = this.pubHex(16);
    this.sql.exec(`INSERT INTO pub_players (id, token, name, lname, created) VALUES (?, ?, ?, ?, ?)`, id, token, nm.name, nm.lname, Date.now());
    this.sql.exec(`INSERT INTO pub_limits (k, n) VALUES (?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1`, key);
    this.sql.exec(`DELETE FROM pub_limits WHERE k < ?`, "n:" + (day - 2));
    return json({ ok: true, id, token, name: nm.name });
  }
  pubSalt() { let s = this.get("pub_salt", ""); if (!s) { s = this.pubHex(16); this.set("pub_salt", s); } return s; }
  // frees a name: the old holder keeps everything (runs, board place, key) under "name-old", "name-old2", ...
  pubRename(p) {
    for (let i = 1; i < 999; i++) {
      const name = p.name + "-old" + (i > 1 ? i : ""), lname = name.toLowerCase();
      if (!this.sql.exec(`SELECT 1 FROM pub_players WHERE lname = ?`, lname).toArray().length) { this.sql.exec(`UPDATE pub_players SET name = ?, lname = ? WHERE id = ?`, name, lname, p.id); return name; }
    }
    return null;
  }
  pubRun(p) { try { return p.run ? JSON.parse(p.run) : null; } catch (e) { return null; } }
  pubView(p) {
    const run = this.pubRun(p), v = { status: "open", playing: true, public: true, seq: p.seq, name: p.name, runs: p.runs, saved: !!p.pw, me: null };
    if (run) v.me = this.hoardMine(run);
    if (p.b_done !== null && p.b_done !== undefined) v.best = this.pubRow(p);
    return v;
  }
  pubRow(p) {
    let powers = []; try { powers = JSON.parse(p.b_powers || "[]"); } catch (e) {}
    return { name: p.name, done: !!p.b_done, nights: p.b_nights, hearts: p.b_hearts, total: p.b_total, dragons: p.b_dragons, why: p.b_why, powers, at: p.b_at };
  }
  pubStart(request) {
    const p = this.pubWho(request);
    if (!p) return json({ error: "Pick a name first." }, 401);
    const run = this.pubRun(p);
    if (run && !run.T.result) return json({ ok: true, view: this.pubView(p) });
    const H = globalThis.DP_HOARD;
    H.setRandom(() => this.hoardRand());
    const T = H.newThief(p.name);
    const fresh = { T, stats: { grabs: 0, small: 0, big: 0, gem: 0, near: 0, wakes: 0, cats: 0, hums: 0, banks: 0, banked: 0, lost: 0 } };
    this.sql.exec(`UPDATE pub_players SET run = ?, seq = 0, runs = runs + 1, at = ? WHERE id = ?`, JSON.stringify(fresh), Date.now(), p.id);
    return json({ ok: true, view: this.pubView(this.sql.exec(`SELECT * FROM pub_players WHERE id = ?`, p.id).one()) });
  }
  async pubAct(request) {
    const p = this.pubWho(request);
    if (!p) return json({ error: "Pick a name first." }, 401);
    const body = (await readJson(request)) || {}, run = this.pubRun(p);
    const back = (error, extra) => json(Object.assign({ error, view: this.pubView(p) }, extra || {}), 409);
    if (!run) return back("Start a heist first.");
    const H = globalThis.DP_HOARD, T = run.T, st = run.stats;
    if (T.result) return back("This heist is over.");
    if (typeof body.seq === "number" && body.seq !== p.seq) return back("Out of step.", { stale: true });
    H.setRandom(() => this.hoardRand());
    const a = String(body.a || "");
    let r = {};
    if (a === "pick") {
      const id = String(body.id || "");
      if (T.status !== "picking" || !H.canTake(T, id)) return back("You can't take that now.");
      H.takePick(T, id);
    } else if (a === "dusk") {
      if (T.status !== "dusk") return back("Not now.");
      H.dusk(T);
    } else if (a === "grab") {
      const m = String(body.m || "");
      if (T.status !== "night" || !H.MOVE[m] || !H.canMove(T, m)) return back("You can't do that now.");
      const ev = H.act(T, m);
      st.grabs++; st[m]++;
      if (ev.near) st.near++;
      if (ev.cat) st.cats++;
      if (ev.woke) { st.wakes++; st.lost += ev.lost || 0; }
      r = { m, gold: ev.gold || 0, near: !!ev.near, cat: !!ev.cat, dropped: ev.dropped || 0, woke: !!ev.woke, lost: ev.lost || 0, kept: ev.kept || 0,
        froze: !!ev.froze, charm: !!ev.charm, dare: ev.dare || 0, calm: !!ev.calm, smoke: !!ev.smoke, getaway: ev.getaway || 0 };
    } else if (a === "hum") {
      if (T.status !== "night" || !H.hum(T)) return back("You can't hum now.");
      st.hums++;
    } else if (a === "bank") {
      if (T.status !== "night" || !T.N || T.N.ended || T.N.moves === 0) return back("Nothing to bank.");
      st.banks++; st.banked += T.N.sack;
      H.bank(T);
    } else return json({ error: "Unknown move." }, 400);
    const now = Date.now();
    this.sql.exec(`UPDATE pub_players SET run = ?, seq = seq + 1, at = ? WHERE id = ?`, JSON.stringify(run), now, p.id);
    if (T.result) {
      // a finished heist goes on the board if it beats this thief's best
      const R = T.result, mine = { done: !!R.done, nights: R.nights, hearts: R.hearts || 0, total: R.total };
      const best = p.b_done === null || p.b_done === undefined ? null : { done: !!p.b_done, nights: p.b_nights, hearts: p.b_hearts, total: p.b_total };
      if (!best || hdBetter(mine, best) < 0)
        this.sql.exec(`UPDATE pub_players SET b_done = ?, b_nights = ?, b_hearts = ?, b_total = ?, b_dragons = ?, b_why = ?, b_powers = ?, b_at = ? WHERE id = ?`,
          R.done ? 1 : 0, R.nights, R.hearts || 0, R.total, R.dragons, R.why || null, JSON.stringify(Object.keys(T.powers)), now, p.id);
      this.sql.exec(`UPDATE pub_players SET finished = finished + 1 WHERE id = ?`, p.id);
      this.sql.exec(`INSERT INTO pub_runs (pid, done, nights, hearts, total, dragons, why, powers, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        p.id, R.done ? 1 : 0, R.nights, R.hearts || 0, R.total, R.dragons, R.why || null, JSON.stringify(Object.keys(T.powers)), now);
    }
    return json({ ok: true, r, view: this.pubView(this.sql.exec(`SELECT * FROM pub_players WHERE id = ?`, p.id).one()) });
  }
  // the world board: everyone's best run. Finishers first, by fewest nights, then hearts, then gold; then everyone else by gold
  pubBoard(me) {
    const order = `b_done DESC, CASE WHEN b_done = 1 THEN b_nights ELSE 0 END ASC, CASE WHEN b_done = 1 THEN b_hearts ELSE 0 END DESC, b_total DESC, b_at ASC`;
    const rows = this.sql.exec(`SELECT * FROM pub_players WHERE b_done IS NOT NULL AND hidden = 0 ORDER BY ${order} LIMIT 50`).toArray();
    const of = this.sql.exec(`SELECT COUNT(*) AS n FROM pub_players WHERE b_done IS NOT NULL AND hidden = 0`).one().n;
    const top = rows.map((p, i) => Object.assign(this.pubRow(p), { rank: i + 1, me: !!me && p.id === me.id }));
    const out = { top, of };
    if (me && me.b_done !== null && me.b_done !== undefined) {
      const d = me.b_done, n = me.b_nights, h = me.b_hearts, t = me.b_total;
      const ahead = d
        ? this.sql.exec(`SELECT COUNT(*) AS n FROM pub_players WHERE hidden = 0 AND b_done = 1 AND (b_nights < ? OR (b_nights = ? AND (b_hearts > ? OR (b_hearts = ? AND b_total > ?))))`, n, n, h, h, t).one().n
        : this.sql.exec(`SELECT COUNT(*) AS n FROM pub_players WHERE hidden = 0 AND b_done IS NOT NULL AND (b_done = 1 OR b_total > ?)`, t).one().n;
      out.me = Object.assign(this.pubRow(me), { rank: ahead + 1, me: true, hidden: !!me.hidden });
    }
    return out;
  }
  // how many other thieves' best heists beat this result (hidden thieves and this thief left out)
  pubAhead(x, pid) {
    return x.done
      ? this.sql.exec(`SELECT COUNT(*) AS n FROM pub_players WHERE hidden = 0 AND id != ? AND b_done = 1 AND (b_nights < ? OR (b_nights = ? AND (b_hearts > ? OR (b_hearts = ? AND b_total > ?))))`, pid, x.nights, x.nights, x.hearts, x.hearts, x.total).one().n
      : this.sql.exec(`SELECT COUNT(*) AS n FROM pub_players WHERE hidden = 0 AND id != ? AND b_done IS NOT NULL AND (b_done = 1 OR b_total > ?)`, pid, x.total).one().n;
  }
  // a thief's own page: totals, best, where the last heist would place, and the last ten heists
  pubProfile(p) {
    const runs = this.sql.exec(`SELECT * FROM pub_runs WHERE pid = ? ORDER BY n DESC LIMIT 10`, p.id).toArray().map((r) => {
      let powers = []; try { powers = JSON.parse(r.powers || "[]"); } catch (e) {}
      return { done: !!r.done, nights: r.nights, hearts: r.hearts, total: r.total, dragons: r.dragons, why: r.why, powers, at: r.at };
    });
    const t = this.sql.exec(`SELECT COUNT(*) AS heists, COALESCE(SUM(done), 0) AS robbed, COALESCE(SUM(dragons), 0) AS dragons, COALESCE(SUM(total), 0) AS gold FROM pub_runs WHERE pid = ?`, p.id).one();
    const of = this.sql.exec(`SELECT COUNT(*) AS n FROM pub_players WHERE b_done IS NOT NULL AND hidden = 0`).one().n;
    const w = this.sql.exec(`SELECT COUNT(*) AS heists, COALESCE(SUM(done), 0) AS robbed FROM pub_runs`).one();
    const out = { name: p.name, saved: !!p.pw, since: p.created, stats: { heists: t.heists, robbed: t.robbed, dragons: t.dragons, gold: t.gold }, recent: runs, of, world: { heists: w.heists, robbed: w.robbed } };
    if (p.b_done !== null && p.b_done !== undefined) out.best = Object.assign(this.pubRow(p), { rank: this.pubAhead({ done: !!p.b_done, nights: p.b_nights, hearts: p.b_hearts, total: p.b_total }, p.id) + 1 });
    if (runs[0]) out.last = Object.assign({}, runs[0], { rank: this.pubAhead(runs[0], p.id) + 1 });
    return out;
  }
  // passwords: PBKDF2-SHA256 with a salt of its own, never stored or logged as typed
  async pubHash(pw, salt) {
    salt = salt || this.pubHex(16);
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256);
    return "p1$" + salt + "$" + [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  async pubSave(request) {
    const p = this.pubWho(request);
    if (!p) return json({ error: "Pick a name first." }, 401);
    if (p.pw) return json({ error: "This profile is already saved." }, 409);
    const body = (await readJson(request)) || {}, pw = String(body.password || "");
    if (pw.length < 6 || pw.length > 64) return json({ error: "Use 6 to 64 characters." }, 400);
    this.sql.exec(`UPDATE pub_players SET pw = ? WHERE id = ?`, await this.pubHash(pw), p.id);
    return json({ ok: true, saved: true });
  }
  async pubLogin(request) {
    const body = (await readJson(request)) || {}, pw = String(body.password || "");
    const lname = String(body.name || "").normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 32);
    // at most 20 wrong tries an hour from one address, and 10 an hour on one name (x: and y: sort after the n: name keys)
    const ip = String(request.headers.get("CF-Connecting-IP") || "?"), hour = Math.floor(Date.now() / 36e5);
    const ih = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + ":" + this.pubSalt())))).slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
    const kIp = "x:" + hour + ":" + ih, kName = "y:" + hour + ":" + lname;
    const tries = (k) => (this.sql.exec(`SELECT n FROM pub_limits WHERE k = ?`, k).toArray()[0] || { n: 0 }).n;
    if (tries(kIp) >= 20 || tries(kName) >= 10) return json({ error: "Too many tries. Wait an hour and try again." }, 429);
    const p = lname ? this.sql.exec(`SELECT * FROM pub_players WHERE lname = ?`, lname).toArray()[0] : null;
    let ok = false;
    if (p && p.pw && pw) {
      const [, salt, want] = p.pw.split("$"), got = (await this.pubHash(pw, salt)).split("$")[2];
      let diff = got.length ^ want.length;
      for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ (got.charCodeAt(i) || 0);
      ok = diff === 0;
    }
    if (!ok) {
      for (const k of [kIp, kName]) this.sql.exec(`INSERT INTO pub_limits (k, n) VALUES (?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1`, k);
      this.sql.exec(`DELETE FROM pub_limits WHERE (k >= 'x:' AND k < ?) OR (k >= 'y:' AND k < ?)`, "x:" + (hour - 2), "y:" + (hour - 2));
      return json({ error: "Wrong name or password." }, 401);
    }
    return json({ ok: true, id: p.id, token: p.token, name: p.name });
  }
  // for the GM console only: reached from the season's object, never from outside (the router refuses this path)
  async pubAdmin(request) {
    const body = (await readJson(request)) || {};
    if ((body.do === "hide" || body.do === "unhide") && typeof body.id === "string") this.sql.exec(`UPDATE pub_players SET hidden = ? WHERE id = ?`, body.do === "hide" ? 1 : 0, body.id);
    let note = null, found = null;
    const one = typeof body.id === "string" ? this.sql.exec(`SELECT * FROM pub_players WHERE id = ?`, body.id).toArray()[0] : null;
    // free a name so someone can take it (the old holder keeps their runs as "name-old")
    if (body.do === "free" && one) note = "Freed " + one.name + ". The old profile is now " + this.pubRename(one) + ".";
    // give a player a new password (for one who forgot theirs, or never set one but still has their device)
    if (body.do === "setpw" && one) {
      const pw = String(body.password || "");
      note = pw.length < 6 || pw.length > 64 ? "Use 6 to 64 characters." : (this.sql.exec(`UPDATE pub_players SET pw = ? WHERE id = ?`, await this.pubHash(pw), one.id), "New password set for " + one.name + ".");
    }
    if (typeof body.find === "string" && body.find.trim()) {
      const q = "%" + body.find.trim().toLowerCase().replace(/[%_]/g, "") + "%";
      found = this.sql.exec(`SELECT id, name, created, at, runs, finished, hidden, pw FROM pub_players WHERE lname LIKE ? ORDER BY created DESC LIMIT 20`, q).toArray()
        .map((x) => ({ id: x.id, name: x.name, created: x.created, at: x.at, runs: x.runs, finished: x.finished, hidden: !!x.hidden, saved: !!x.pw }));
    }
    const order = `b_done DESC, CASE WHEN b_done = 1 THEN b_nights ELSE 0 END ASC, CASE WHEN b_done = 1 THEN b_hearts ELSE 0 END DESC, b_total DESC`;
    const c = this.sql.exec(`SELECT COUNT(*) AS players, COALESCE(SUM(runs), 0) AS runs, COALESCE(SUM(finished), 0) AS finished, COALESCE(SUM(CASE WHEN at > ? THEN 1 ELSE 0 END), 0) AS today, COALESCE(SUM(CASE WHEN pw IS NOT NULL THEN 1 ELSE 0 END), 0) AS saved FROM pub_players`, Date.now() - 864e5).one();
    const top = this.sql.exec(`SELECT * FROM pub_players WHERE b_done IS NOT NULL ORDER BY ${order} LIMIT 100`).toArray().map((p) => Object.assign(this.pubRow(p), { id: p.id, hidden: !!p.hidden, runs: p.runs }));
    const fresh = this.sql.exec(`SELECT id, name, created, runs, hidden FROM pub_players ORDER BY created DESC LIMIT 30`).toArray();
    return json({ counts: c, top, fresh, found, note });
  }
  async hostPub(request, method) {
    const body = method === "POST" ? (await readJson(request)) || {} : {};
    const stub = this.env.GAME.get(this.env.GAME.idFromName("public-hoard"));
    const r = await stub.fetch(new Request("https://pub.internal/api/pub/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
    return new Response(await r.text(), { status: r.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  // practice against the bots runs on the player's own page; the page reports each game it starts and how it went
  hoardPractice() { try { return JSON.parse(this.get("hd_practice", "{}")) || {}; } catch (e) { return {}; } }
  async hoardPracticeNote(request) {
    const inv = this.blackoutWho(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const body = (await readJson(request)) || {}, all = this.hoardPractice(), k = inv.tester ? "T" : String(inv.number);
    const r = all[k] || (all[k] = { starts: 0, done: 0, games: [], at: 0 });
    const num = (x, a, b) => (typeof x === "number" && isFinite(x) && x >= a && x <= b ? Math.round(x) : null);
    if (body.e === "start") r.starts = Math.min(99999, r.starts + 1);
    else if (body.e === "done") {
      const s = body.g || {};
      const game = { at: Date.now(), done: s.done === true, why: s.why === "burned" || s.why === "cap" ? s.why : null, nights: num(s.nights, 0, 99), hearts: num(s.hearts, 0, 9), total: num(s.total, 0, 100000),
        dragons: num(s.dragons, 0, 3), place: num(s.place, 1, 6), grabs: num(s.grabs, 0, 99999), near: num(s.near, 0, 9999), wakes: num(s.wakes, 0, 99), hums: num(s.hums, 0, 9999),
        powers: Array.isArray(s.powers) ? s.powers.filter((x) => typeof x === "string" && /^[a-z]{2,10}$/.test(x)).slice(0, 4) : [],
        perDragon: Array.isArray(s.perDragon) ? s.perDragon.slice(0, 3).map((x) => num(x, 0, 99)) : [],
        // one line a night: dragon, sleep depth, grabs, gold banked (or -1 if he woke), near misses
        log: Array.isArray(s.log) ? s.log.slice(0, 60).filter(Array.isArray).map((x) => x.slice(0, 5).map((y) => num(y, -1, 100000))) : [] };
      r.done += 1; r.games.push(game);
      if (r.games.length > 40) r.games.splice(0, r.games.length - 40);
      // each player's best practice runs, kept for good (the last 40 games roll over)
      r.best = (r.best || []).concat([game]).sort(hdBetter).slice(0, 10);
    } else return json({ error: "Start or done." }, 400);
    r.at = Date.now();
    this.set("hd_practice", JSON.stringify(all));
    return json({ ok: true });
  }
  // a player's own best five runs: their real run and their practice games against the bots, best first
  hoardBest(request) {
    const inv = this.blackoutWho(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const k = inv.tester ? "T" : String(inv.number), r = this.hoardPractice()[k] || {}, seen = new Set(), list = [];
    (r.best || []).concat(r.games || []).forEach((x) => {
      if (!x || seen.has(x.at)) return; seen.add(x.at);
      list.push({ kind: "bots", at: x.at, done: !!x.done, why: x.why, nights: x.nights, hearts: x.hearts, total: x.total, place: x.place, of: 6, powers: x.powers || [], dragons: x.dragons });
    });
    const g = this.hoard(), p = g && g.players && g.players[k], T = p && p.T;
    if (T && T.result) {
      const end = g.status === "done" && g.end ? g.end.rank.find((x) => x.n === inv.number) : null;
      list.push({ kind: "real", at: p.at || 0, done: !!T.result.done, why: T.result.why || null, nights: T.result.nights, hearts: T.result.hearts, total: T.result.total,
        place: end ? end.place : null, of: end ? g.end.rank.length : null, powers: Object.keys(T.powers), dragons: T.result.dragons });
    }
    return json({ best: list.sort(hdBetter).slice(0, 5) });
  }
  hoardBrief(inv) {
    const g = this.hoard();
    if (!g) return null;
    const k = inv.tester ? "T" : String(inv.number), p = g.players[k], T = p && p.T;
    const b = { name: "Dragon Hoard", game: HD_GAME, status: g.status, playing: this.hoardIn(g, inv) };
    if (T) { b.night = T.night; b.dragon = T.d; b.over = !!T.result; }
    if (g.status === "done" && g.end) { const r = g.end.rank.find((x) => x.n === inv.number); if (r) { b.place = r.place; b.keep = r.keep; b.out = !!r.out; } }
    return b;
  }
  // the ranking: everyone who robbed all three by fewest nights (then hearts left, then gold), then everyone else by gold
  hoardCount(g) {
    const H = globalThis.DP_HOARD;
    const list = g.roster.map((n) => {
      const p = g.players[String(n)], T = p && p.T;
      const result = T && T.result ? T.result : { done: false, why: T && T.night ? "unfinished" : "never", total: T ? T.total : 0, nights: T ? T.night : 0, dragons: T ? T.d : 0 };
      return { n, result, hearts: T ? T.hearts : 0 };
    });
    const ranked = H.rank(list);
    return ranked.map((x, i) => ({ n: x.n, place: i + 1, done: !!x.result.done, nights: x.result.nights || 0, hearts: x.result.done ? x.result.hearts : x.hearts, total: x.result.total || 0,
      dragons: x.result.dragons || 0, why: x.result.why || null, keep: HD_PRIZES[i] || 0, out: i >= ranked.length - HD_OUT }));
  }
  hostHoardView() {
    const g = this.hoard(), H = globalThis.DP_HOARD;
    const ts = this.blackoutTesterInvite(), seat = ts ? { code: ts.code, avatar: !!ts.avatar, entered: !!ts.entered_at, number: ts.number } : null;
    const base = { game: HD_GAME, prizes: HD_PRIZES, outs: HD_OUT, nightCap: H.NIGHT_CAP, dragons: H.DRAGONS.map((d) => ({ name: d.name, goal: d.goal })), sleep: H.SLEEP.map((s) => s.name),
      powers: Object.fromEntries(Object.entries(H.POWERS).map(([k, v]) => [k, v.name])), practice: this.hoardPractice(), testerSeat: seat };
    if (!g) return Object.assign(base, { status: "none", roster: this.blackoutRoster() });
    const online = new Set(this.onlineNumbers()), pl = (k) => g.players[k] || null;
    return Object.assign(base, {
      status: g.status, roster: g.roster, deck: g.deck, startedAt: g.startedAt || 0, end: g.end || null, log: g.log || [],
      players: g.roster.map((n) => { const p = pl(String(n)); return { n, online: online.has(n), coins: this.heistBalance(n), T: p ? p.T : null, hist: p ? p.hist : [], stats: p ? p.stats : null, at: p ? p.at : 0 }; }),
      tester: pl("T") ? { T: pl("T").T, hist: pl("T").hist, stats: pl("T").stats, at: pl("T").at } : null,
      projection: g.status === "open" ? this.hoardCount(g) : null,
    });
  }
  async hostHoard(request) {
    const body = (await readJson(request)) || {}, what = String(body.do || ""), H = globalThis.DP_HOARD;
    let g = this.hoard();
    if (what === "setup") {
      if (g) return json({ error: "Dragon Hoard is already set up." }, 409);
      const roster = this.blackoutRoster(), deck = Object.keys(H.POWERS);
      for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(this.hoardRand() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
      g = { status: "setup", roster, deck, players: {}, log: [], createdAt: Date.now() };
      this.hoardLog(g, 0, "gm", "set up Dragon Hoard for " + roster.length + " players: " + roster.map((n) => "P" + n).join(", ") + ". Power deck: " + deck.map((x) => H.POWERS[x].name).join(", ") + ".");
    } else if (what === "start") {
      if (!g || g.status !== "setup") return json({ error: g ? "Dragon Hoard has already begun." : "Set it up first." }, 409);
      g.status = "open"; g.startedAt = Date.now();
      this.hoardLog(g, 0, "gm", "started Dragon Hoard.");
    } else if (what === "count") {
      if (!g || g.status !== "open") return json({ error: g ? (g.status === "done" ? "Dragon Hoard has been counted." : "Dragon Hoard has not begun.") : "Dragon Hoard has not started." }, 409);
      const rank = this.hoardCount(g);
      g.end = { at: Date.now(), rank };
      g.status = "done";
      this.hoardLog(g, 0, "gm", "ran the count. " + rank.map((r) => r.place + ". P" + r.n + " " + (r.done ? r.nights + " nights" : r.total + " gold") + (r.keep ? " +" + r.keep : r.out ? " OUT" : "")).join(" · "));
      for (const r of rank) {
        if (r.keep) this.addCoins(r.n, r.keep);
        if (r.out) this.sql.exec(`UPDATE invites SET out = ? WHERE number = ? AND status = 'accepted' AND out = 0`, HD_GAME, r.n);
      }
    } else if (what === "freshtester") {
      if (!g) return json({ error: "Dragon Hoard has not started." }, 409);
      delete g.players.T;
      this.hoardLog(g, "T", "gm", "started the tester afresh.");
    } else if (what === "testerseat") {
      if (!this.blackoutTesterInvite()) return json({ error: "Make the tester seat in the Blackout panel first." }, 409);
    } else if (what === "reset") {
      if (!g) return json({ error: "Dragon Hoard has not started." }, 409);
      const test = this.env.DP_TEST === "1", played = g.roster.some((n) => { const p = g.players[String(n)]; return p && p.T && p.T.night > 0; });
      if (!test && (g.status === "done" || played)) return json({ error: "Players have played. Dragon Hoard cannot be taken back now." }, 409);
      if (g.status === "done" && g.end) {
        for (const r of g.end.rank) if (r.keep) this.addCoins(r.n, -r.keep);
        this.sql.exec(`UPDATE invites SET out = 0 WHERE out = ?`, HD_GAME);
        // on a test server, the count's film can be watched afresh
        if (test) for (const n of g.roster) { const had = JSON.parse(this.get("heard:" + n, "[]")); if (had.includes("hoard6film")) this.set("heard:" + n, JSON.stringify(had.filter((k) => k !== "hoard6film"))); }
      }
      this.sql.exec(`DELETE FROM settings WHERE key = 'hoard'`);
      this.broadcast({ t: "news" });
      return json({ ok: true, view: this.hostHoardView() });
    } else return json({ error: "Unknown step." }, 400);
    if (g) this.hoardSave(g);
    this.broadcast({ t: "news" });
    return json({ ok: true, view: this.hostHoardView() });
  }
  // ---------- Game 7, The Hundred: the final. One run each against Wick, on the server; the count decides the winner ----------
  // g = { status: setup|open|done, roster, key, clue, decoy, players: { n|"T": { S, seq, at, began, line } }, log, end }
  // decoy: Wick's lie. A player who buys the clue is shown it beside the true clue, in an order rolled for their run.
  // Every move is checked and made here. A player is sent their own view only: never the password, a trap before it is
  // sprung, or the machine's seed. Once counted, everyone sees every opener's bars and the password.
  hundred() {
    let g = null;
    try { g = JSON.parse(this.get("hundred", "null")); } catch (e) {}
    return g && typeof g === "object" && g.status ? g : null;
  }
  hundredSave(g) { this.set(g.sandbox ? "hu_tester" : "hundred", JSON.stringify(g)); }
  // The GM's tester plays in a sandbox of its own (settings key hu_tester), shaped like the final so the same code runs it:
  // always open, the GM's test password and clue (the final's, until the GM sets others), nobody else in it, never counted.
  // It does not wait for the final to be set up or started, and the final's count never sees it.
  hundredTesterBox() {
    let t = null;
    try { t = JSON.parse(this.get("hu_tester", "null")); } catch (e) {}
    if (!t || typeof t !== "object" || !t.players) {
      const g = this.hundred();
      t = { sandbox: true, status: "open", key: g ? g.key : "SNOWFALL", clue: g ? g.clue : "Winter weather", decoy: g && g.decoy ? g.decoy : "A sport", players: {}, log: [], seen: {}, roster: [] };
    }
    if (!t.decoy) { const g = this.hundred(); t.decoy = g && g.decoy && g.key === t.key ? g.decoy : "A sport"; }
    t.sandbox = true; t.status = "open"; t.roster = (this.hundred() || {}).roster || this.blackoutRoster();
    return t;
  }
  hundredFor(inv) { return inv && inv.tester ? this.hundredTesterBox() : this.hundred(); }
  hundredLog(g, n, kind, text) { g.log = g.log || []; g.log.push({ at: Date.now(), n, k: kind, t: text }); if (g.log.length > 4000) g.log.splice(0, g.log.length - 4000); }
  hundredRand() { return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296; }
  hundredIn(g, inv) { return !!inv && (inv.tester || g.roster.includes(inv.number)); }
  hundredKey(inv) { return inv.tester ? "T" : String(inv.number); }
  // what a player may see of their own run: HX.view (row counts, past traps, letters held), the round notes the page's
  // machine talks about, and nothing that would let a page work out a trap before it is sprung or the password before the count
  hundredMine(p, g) {
    const HX = globalThis.HX, S = p.S, v = HX.view(S);
    v.key = g.status === "done" ? S.key : null;
    v.hist = S.hist.map((e) => ({ round: e.round, x: e.x, traps: e.traps.slice(), caught: e.caught, gain: e.gain, inRow: e.inRow, free: e.free }));
    v.bars = S.bars; v.lineSeed = p.line; v.begun = true;
    return v;
  }
  hundredView(inv, g) {
    if (!g) return { status: "none", n: inv.number, roster: this.blackoutRoster(), out: !!inv.out };
    const playing = this.hundredIn(g, inv), p = playing ? g.players[this.hundredKey(inv)] : null;
    const v = { status: g.status, playing, n: inv.number, roster: g.roster.slice(), out: !!inv.out, seq: p ? p.seq : 0, me: p ? this.hundredMine(p, g) : null }; // the clue reaches a player only inside their own run, once bought
    if (inv.tester) v.tester = true;
    if (g.sandbox) v.sandbox = true;
    if (g.status === "done" && g.end) v.end = { at: g.end.at, key: g.key, all: g.end.all, res: g.end.res };
    return v;
  }
  hundredGet(request) {
    const inv = this.blackoutWho(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const g = this.hundredFor(inv);
    if (g && this.hundredIn(g, inv)) this.hundredSeen(g, inv, request, true);
    return json(this.hundredView(inv, g));
  }
  // when each finalist (and the tester) opens the final's page, and from what: the first and last time, how many times,
  // the device. Written at most once a minute per player, so polling never floods the store.
  hundredSeen(g, inv, request, save) {
    const k = this.hundredKey(inv), now = Date.now(), seen = g.seen || (g.seen = {}), s0 = seen[k] || (seen[k] = { first: now, last: 0, n: 0, ua: "" });
    if (now - s0.last < 60000) return;
    s0.last = now; s0.n++;
    const ua = String(request.headers.get("User-Agent") || ""), dev = /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Macintosh/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : ua ? "Other" : "";
    const br = /CriOS|Chrome\//.test(ua) && !/Edg\//.test(ua) ? "Chrome" : /Edg\//.test(ua) ? "Edge" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
    s0.ua = [dev, br].filter(Boolean).join(" · ");
    if (save) this.hundredSave(g);
  }
  async hundredAct(request) {
    const inv = this.blackoutWho(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const body = (await readJson(request)) || {}, g = this.hundredFor(inv), HX = globalThis.HX;
    if (!g) return json({ error: "The Hundred has not been set up." }, 409);
    if (!this.hundredIn(g, inv)) return json({ error: "You are not in the final. You can still practise against the bots." }, 403);
    const back = (error, extra) => json(Object.assign({ error, view: this.hundredView(inv, g) }, extra || {}), 409);
    if (g.status !== "open") return back(g.status === "done" ? "The final has been counted." : "The final has not begun yet.");
    const k = this.hundredKey(inv), who = inv.tester ? "T" : inv.number, a = String(body.a || "");
    let p = g.players[k];
    if (a === "begin") {
      if (p) return back("Your run has already begun.");
      // the order the password's letters are dealt in, and the machine's seed, are rolled here, once, for this player
      const S = HX.start(g.key, () => this.hundredRand(), g.clue, g.decoy);
      p = g.players[k] = { S, seq: 1, at: Date.now(), began: Date.now(), line: 1 + Math.floor(this.hundredRand() * 9e8), tm: [], lv: [], no: [], doorAt: 0, takeAt: 0 };
      this.hundredLog(g, who, "begin", "began the real run.");
      this.hundredSave(g); this.broadcast({ t: "news" });
      return json({ ok: true, r: true, view: this.hundredView(inv, g) });
    }
    if (!p) return back("Begin your run first.");
    this.hundredSeen(g, inv, request, false);
    if (body.seq !== p.seq) return back("That was out of step. Here is where your run is.", { stale: true });
    p.tm = p.tm || []; p.lv = p.lv || []; p.no = p.no || [];
    const S = p.S;
    let r = null;
    if (a === "pick") {
      const x = Number(body.x);
      const ev = Number.isInteger(x) ? HX.pick(S, x) : null;
      if (!ev) return back("That number cannot be burned.");
      r = { round: ev.round, x: ev.x, traps: ev.traps.slice(), rows: ev.rows, caught: ev.caught, gain: ev.gain, inRow: ev.inRow, free: ev.free, vault: ev.vault, cp: ev.cp, lives: ev.lives, score: ev.score, over: ev.over };
      p.tm.push(Date.now());
      this.hundredLog(g, who, ev.caught ? "trap" : "safe", "round " + ev.round + ": " + (ev.caught ? "CAUGHT on " + ev.x + " (" + ev.inRow + " of " + ev.free + " in the row). " + S.lives + " hearts left." : "burned " + ev.x + " (" + ev.inRow + " of " + ev.free + " in the row). Banked " + S.score + ".") + (ev.cp ? " Reached level " + S.earned + "." : "") + (S.dead ? " OUT OF HEARTS." : ""));
    } else if (a === "claim") {
      const what = String(body.what || "");
      if (!HX.claim(S, what)) return back("That cannot be taken now.");
      r = true;
      p.lv.push(what === "letter" ? [Date.now(), S.round, "L", S.got[S.got.length - 1]] : what === "clue" ? [Date.now(), S.round, "C", ""] : [Date.now(), S.round, "P", what.slice(6), S.lastPlaced]);
      this.hundredLog(g, who, "level", what === "letter" ? "took a letter: " + S.got[S.got.length - 1] + " (holds " + S.got.join("") + ")." : what === "clue" ? "took THE CLUE (holds " + (S.got.join("") || "no letters") + ")." : "placed " + what.slice(6) + " as letter " + (S.lastPlaced + 1) + ".");
    } else if (a === "solve") {
      const t = String(body.t || "").slice(0, 40);
      const res = HX.solve(S, t, !!body.anyway);
      if (!res) return back("That does not fit the door.");
      if (res.missing) r = { missing: res.missing };
      else if (res.misplaced) r = { misplaced: true };
      else if (res.notWord) r = { notWord: true };
      else {
        r = { ok: !!res.ok, left: res.left, over: !!res.over };
        p.doorAt = Date.now();
        this.hundredLog(g, who, res.ok ? "open" : "wrong", (res.ok ? "OPENED the vault with " : "tried ") + HX.norm(t) + (res.ok ? " after " + S.hist.length + " rounds." : ". The door stays shut."));
      }
      // a refused guess (a letter left out, a slip, an unknown word) costs nothing and changes nothing in the run,
      // but the GM sees it: what was typed, why it was refused, and when
      if (!("ok" in r)) {
        p.no.push([Date.now(), HX.norm(t), res.missing ? "left out " + res.missing.join(", ") : res.misplaced ? "moved a placed letter" : "not in the word list"]);
        if (p.no.length > 60) p.no.splice(0, p.no.length - 60);
        this.hundredLog(g, who, "refused", "typed " + HX.norm(t) + " at the door: refused (" + p.no[p.no.length - 1][2] + "). No try used.");
        this.hundredSave(g);
        return json({ ok: true, r, view: this.hundredView(inv, g) });
      }
    } else if (a === "take") {
      const n = Number(body.n);
      if (!HX.take(S, n)) return back("Take a whole number of bars from 0 to 100, once.");
      r = true; p.takeAt = Date.now();
      this.hundredLog(g, who, "take", "TOOK " + n + " bars.");
    } else return back("Unknown move.");
    p.seq++; p.at = Date.now();
    this.hundredSave(g);
    return json({ ok: true, r, view: this.hundredView(inv, g) });
  }
  // practice against the bots: each player's games, reported by their page while they play (a tick every few moves and at
  // the end, and once more if the page is closed), kept in full: the last 30 games per player under hu_pg:<n>, plus counts
  hundredPractice() { try { return JSON.parse(this.get("hu_practice", "{}")) || {}; } catch (e) { return {}; } }
  hundredPracticeGames(k) { try { const v = JSON.parse(this.get("hu_pg:" + k, "null")); return v && Array.isArray(v.games) ? v : { games: [] }; } catch (e) { return { games: [] }; } }
  hundredPracticeClean(q) {
    const num = (x, a, b) => (typeof x === "number" && isFinite(x) && x >= a && x <= b ? Math.round(x) : null);
    const word = (x, n) => String(x || "").toUpperCase().replace(/[^A-Z·]/g, "").slice(0, n);
    const arr = (x, n) => (Array.isArray(x) ? x.slice(0, n) : []);
    const t = (x) => num(x, 1.7e12, 4.1e12);
    const id = String(q.id || "");
    if (!/^[a-z0-9]{4,16}$/i.test(id)) return null;
    return {
      id, t0: t(q.t0) || Date.now(), word: word(q.word, 8), clue: String(q.clue || "").slice(0, 60), decoy: String(q.decoy || "").slice(0, 60), end: q.end === true, abandoned: q.abandoned === true,
      hist: arr(q.hist, 100).filter(Array.isArray).map((e) => [num(e[0], 1, 100), e[1] ? 1 : 0, num(e[2], 0, 10), num(e[3], 0, 10), num(e[4], 0, 100), arr(e[5], 100).map((x) => num(x, 1, 100)).filter((x) => x != null), num(e[6], 0, 100000), t(e[7])]),
      lv: arr(q.lv, 20).filter(Array.isArray).map((e) => [t(e[0]), num(e[1], 0, 101), e[2] === "P" ? "P" : e[2] === "C" ? "C" : "L", word(e[3], 1), num(e[4], 0, 7)]),
      no: arr(q.no, 30).filter(Array.isArray).map((e) => [t(e[0]), word(e[1], 12), String(e[2] || "").slice(0, 40)]),
      guesses: arr(q.guesses, 3).map((g) => word(g, 8)), got: word(q.got, 8), placed: word(q.placed, 8),
      lives: num(q.lives, 0, 9), score: num(q.score, 0, 5050), earned: num(q.earned, 0, 40), spent: num(q.spent, 0, 40), tries: num(q.tries, 0, 9),
      solved: q.solved === true, openAt: num(q.openAt, 0, 100), bars: num(q.bars, 0, 100), dead: q.dead === true, over: q.over === true, nerve: num(q.nerve, 0, 100000),
      stand: arr(q.stand, 4).map((o) => ({ id: num(o && o.id, 0, 999), open: !!(o && o.open), bars: num(o && o.bars, 0, 100), at: num(o && o.at, 0, 100), me: !!(o && o.me) })),
      res: q.res && typeof q.res === "object" ? { winners: arr(q.res.winners, 4).map((x) => num(x, 0, 999)), tie: !!q.res.tie, solo: !!q.res.solo, early: !!q.res.early, steps: arr(q.res.steps, 4).map((st) => ({ sum: num(st && st.sum, 0, 400), out: arr(st && st.out, 4).map((x) => num(x, 0, 999)) })) } : null,
      won: q.won === true, read: arr(q.read, 4).map((r) => ({ k: String((r && r.k) || "").slice(0, 10), text: String((r && r.text) || "").slice(0, 300) })),
    };
  }
  async hundredPracticeNote(request) {
    const inv = this.blackoutWho(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    const body = (await readJson(request)) || {}, all = this.hundredPractice(), k = this.hundredKey(inv);
    const r = all[k] || (all[k] = { starts: 0, done: 0, at: 0 });
    if (!["start", "tick", "done"].includes(body.e)) return json({ error: "Start, tick or done." }, 400);
    const rec = body.g ? this.hundredPracticeClean(body.g) : null;
    if (body.e === "start") r.starts = Math.min(99999, r.starts + 1);
    if (rec) {
      const pg = this.hundredPracticeGames(k), i = pg.games.findIndex((x) => x.id === rec.id), was = i >= 0 ? pg.games[i] : null;
      if (body.e === "done" && !(was && was.end)) r.done += 1;
      if (body.e === "done") rec.end = true;
      rec.at = Date.now();
      if (was && was.end && !rec.end) return json({ ok: true }); // a late tick never undoes a finished game
      if (i >= 0) pg.games[i] = rec; else pg.games.push(rec);
      pg.games.sort((a, b) => a.t0 - b.t0); if (pg.games.length > 30) pg.games.splice(0, pg.games.length - 30);
      this.set("hu_pg:" + k, JSON.stringify(pg));
    }
    r.at = Date.now();
    this.set("hu_practice", JSON.stringify(all));
    return json({ ok: true });
  }
  // for the console: each player's practice, counted and summed up, and every game in one line (the full game is fetched on its own)
  hundredPracticeAll() {
    const all = this.hundredPractice(), out = {};
    for (const k of Object.keys(all)) {
      const r = all[k], G = this.hundredPracticeGames(k).games;
      out[k] = { starts: r.starts || 0, done: r.done || 0, at: r.at || 0,
        games: G.map((x) => ({ id: x.id, t0: x.t0, at: x.at, word: x.word, end: !!x.end, solved: x.solved, letters: (x.got || "").length, placed: (x.placed || "").replace(/·/g, "").length,
          rounds: x.hist.length, caught: x.hist.filter((e) => e[1]).length, score: x.score, lives: x.lives, bars: x.bars, won: x.won, dead: x.dead, guesses: x.guesses, openAt: x.openAt, abandoned: !!x.abandoned })) };
    }
    return out;
  }
  hostHundredPracticeGame(url) {
    const k = String(url.searchParams.get("k") || ""), id = String(url.searchParams.get("id") || "");
    const g = this.hundredPracticeGames(k).games.find((x) => x.id === id);
    return g ? json({ game: g }) : json({ error: "That practice game is not kept." }, 404);
  }
  hundredBrief(inv) {
    const g = this.hundredFor(inv);
    if (!g) return null;
    const p = g.players[this.hundredKey(inv)], S = p && p.S;
    const b = { name: "The Hundred", game: HU_GAME, status: g.status, playing: this.hundredIn(g, inv) };
    if (S) { b.begun = true; b.round = S.round; b.over = !!S.over && !(S.solved && S.bars == null); b.opened = !!S.solved; }
    if (g.status === "done" && g.end) { b.winners = g.end.res ? g.end.res.winners : []; b.tie = !!(g.end.res && g.end.res.tie); b.won = b.winners.includes(inv.number) && !b.tie; }
    return b;
  }
  // the count: every finalist who opened the vault and took bars, by the rules in HX.resolve
  hundredCount(g) {
    const HX = globalThis.HX;
    const all = g.roster.map((n) => { const p = g.players[String(n)], S = p && p.S, open = !!(S && S.solved && S.bars != null); return { id: n, open, bars: open ? S.bars : 0, at: open ? S.openAt : null }; });
    const openers = all.filter((o) => o.open).map((o) => ({ id: o.id, bars: o.bars, at: o.at }));
    return { all, res: openers.length ? HX.resolve(openers) : null };
  }
  hundredWordCheck(word, clue, force, test, decoy) {
    const HX = globalThis.HX, w = HX.norm(word), c = String(clue || "").replace(/\s+/g, " ").trim(), d = String(decoy || "").replace(/\s+/g, " ").trim();
    if (w.length !== 8) return { error: "The password must be 8 letters, A to Z." };
    if (!test && HU_PRACTICE.has(w)) return { error: w + " is a practice word, so the finalists may have seen it already. Pick another." };
    if (!force && !HX.isWord(w)) return { error: w + " is not in the word list. Pick another, or save it anyway.", unknown: true };
    if (!c) return { error: "Write the clue." };
    if (c.length > 60) return { error: "Keep the clue under 60 characters." };
    if (!d) return { error: "Write Wick's lie: a false clue, shown beside the true one." };
    if (d.length > 60) return { error: "Keep Wick's lie under 60 characters." };
    if (d.toLowerCase() === c.toLowerCase()) return { error: "Wick's lie must differ from the true clue." };
    return { w, c, d };
  }
  hostHundredView() {
    const g = this.hundred(), HX = globalThis.HX;
    const ts = this.blackoutTesterInvite(), seat = ts ? { code: ts.code, avatar: !!ts.avatar, entered: !!ts.entered_at, number: ts.number } : null;
    const run = (p) => {
      if (!p) return null;
      const S = p.S, tm = p.tm || [];
      return { began: p.began, at: p.at, round: S.round, rounds: S.hist.length, lives: S.lives, score: S.score, earned: S.earned, spent: S.spent,
        cpPrev: S.earned ? HX.cpAt(S.earned) : 0, cpNext: HX.cpAt(S.earned + 1), got: S.got.join(""), placed: S.placed.map((c) => c || "·").join(""),
        // the order the password's letters are dealt in: what this player would get next
        deal: S.order.map((i) => S.key[i]).join(""), clueOn: !!S.clueOn, clues: HX.cluesOf(S), lie: !!S.decoy, clueAt: S.clueAt == null ? null : S.clueAt, dead: S.dead, solved: S.solved, openAt: S.openAt == null ? null : S.openAt, tries: S.tries,
        guesses: S.guesses.map((x) => x.g), bars: S.bars, over: S.over, vault: S.vault,
        // every burn: number, caught, traps in its row, numbers left in the row, banked, all of that round's traps, Wick's nerve, when
        hist: S.hist.map((e, i) => [e.x, e.caught ? 1 : 0, e.inRow, e.free, e.gain, e.traps.slice(), e.nerve == null ? null : e.nerve, tm[i] || null]),
        // the round in play: where Wick's traps are right now (players never see this), how many per row, and how bold he thinks they are
        next: S.next ? S.next.slice() : null, rows: S.next ? HX.rowCounts(S.next) : null, nerve: Math.round(S.M.nerve), trust: S.M.trust.map((x) => Math.round(x * 100) / 100),
        read: HX.read(S), levels: p.lv || [], refused: p.no || [], doorAt: p.doorAt || 0, takeAt: p.takeAt || 0 };
    };
    const tb = this.hundredTesterBox();
    const base = { game: HU_GAME, lives: HX.LIVES, tries: HX.TRIES, levels: [1, 2, 3, 4, 5, 6, 7, 8].map((k) => HX.cpAt(k)), practice: this.hundredPracticeAll(), testerSeat: seat,
      tester: run(tb.players.T), testerSeen: (tb.seen || {}).T || null, testerKey: tb.key, testerClue: tb.clue, testerDecoy: tb.decoy || "", testerLog: (tb.log || []).slice(-300) };
    if (!g) return Object.assign(base, { status: "none", roster: this.blackoutRoster() });
    const online = new Set(this.onlineNumbers());
    return Object.assign(base, {
      status: g.status, roster: g.roster, key: g.key, clue: g.clue, decoy: g.decoy || "", keyPractice: HU_PRACTICE.has(g.key), startedAt: g.startedAt || 0, end: g.end || null, log: g.log || [],
      players: g.roster.map((n) => ({ n, online: online.has(n), run: run(g.players[String(n)]), seen: (g.seen || {})[String(n)] || null })),
      projection: g.status === "open" ? this.hundredCount(g) : null,
    });
  }
  async hostHundred(request) {
    const body = (await readJson(request)) || {}, what = String(body.do || "");
    let g = this.hundred();
    if (what === "setup") {
      if (g) return json({ error: "The Hundred is already set up." }, 409);
      const ck = this.hundredWordCheck(body.word, body.clue, !!body.force, false, body.decoy);
      if (ck.error) return json(ck, 400);
      const roster = this.blackoutRoster();
      if (roster.length < 1) return json({ error: "Nobody is left in the game to play the final." }, 409);
      g = { status: "setup", roster, key: ck.w, clue: ck.c, decoy: ck.d, players: {}, log: [], createdAt: Date.now() };
      this.hundredLog(g, 0, "gm", "set up The Hundred for " + roster.map((n) => "P" + n).join(", ") + ". Password " + ck.w + ", clue: " + ck.c + ", Wick's lie: " + ck.d + ".");
    } else if (what === "word") {
      if (!g || g.status !== "setup") return json({ error: g ? "The password is fixed once the final has begun." : "Set it up first." }, 409);
      const ck = this.hundredWordCheck(body.word, body.clue, !!body.force, false, body.decoy);
      if (ck.error) return json(ck, 400);
      g.key = ck.w; g.clue = ck.c; g.decoy = ck.d;
      this.hundredLog(g, 0, "gm", "changed the password to " + ck.w + ", clue: " + ck.c + ", Wick's lie: " + ck.d + ".");
    } else if (what === "start") {
      if (!g || g.status !== "setup") return json({ error: g ? "The Hundred has already begun." : "Set it up first." }, 409);
      if (HU_PRACTICE.has(g.key)) return json({ error: g.key + " is now one of the practice words. Change the password first." }, 409);
      if (!g.decoy) return json({ error: "Write Wick's lie first: a false clue, shown beside the true one." }, 409);
      g.status = "open"; g.startedAt = Date.now();
      this.hundredLog(g, 0, "gm", "started the final.");
    } else if (what === "count") {
      if (!g || g.status !== "open") return json({ error: g ? (g.status === "done" ? "The final has been counted." : "The final has not begun.") : "The Hundred has not been set up." }, 409);
      const c = this.hundredCount(g), res = c.res, win = res ? res.winners : [];
      g.end = { at: Date.now(), all: c.all, res };
      g.status = "done";
      this.hundredLog(g, 0, "gm", "ran the count. " + c.all.map((o) => "P" + o.id + (o.open ? " " + o.bars + " bars (" + o.at + " rounds)" : " shut")).join(" · ") + ". " + (!res ? "Nobody opened the vault." : res.tie ? "TIE between " + win.map((n) => "P" + n).join(" and ") + ": a tiebreaker." : win.length ? "P" + win[0] + " WINS DARK POST." : "Nobody survived the count."));
      // everyone who is not a winner goes out here; on a tie the tied players stay in for the tiebreaker
      for (const n of g.roster) if (!win.includes(n)) this.sql.exec(`UPDATE invites SET out = ? WHERE number = ? AND status = 'accepted' AND out = 0`, HU_GAME, n);
    } else if (what === "freshtester" || what === "testerword") {
      const t = this.hundredTesterBox();
      if (what === "testerword") {
        const ck = this.hundredWordCheck(body.word, body.clue, !!body.force, true, body.decoy);
        if (ck.error) return json(ck, 400);
        t.key = ck.w; t.clue = ck.c; t.decoy = ck.d;
        this.hundredLog(t, 0, "gm", "set the test password to " + ck.w + ", clue: " + ck.c + ", Wick's lie: " + ck.d + ".");
      }
      delete t.players.T;
      this.hundredLog(t, "T", "gm", "started the tester afresh.");
      this.hundredSave(t);
      return json({ ok: true, view: this.hostHundredView() });
    } else if (what === "reset") {
      if (!g) return json({ error: "The Hundred has not been set up." }, 409);
      const test = this.env.DP_TEST === "1", played = g.roster.some((n) => !!g.players[String(n)]);
      if (!test && (g.status === "done" || played)) return json({ error: "Finalists have played. The Hundred cannot be taken back now." }, 409);
      if (g.status === "done") this.sql.exec(`UPDATE invites SET out = 0 WHERE out = ?`, HU_GAME);
      this.sql.exec(`DELETE FROM settings WHERE key = 'hundred'`);
      this.broadcast({ t: "news" });
      return json({ ok: true, view: this.hostHundredView() });
    } else return json({ error: "Unknown step." }, 400);
    if (g) this.hundredSave(g);
    this.broadcast({ t: "news" });
    return json({ ok: true, view: this.hostHundredView() });
  }
  blackoutRoster() { return this.sql.exec(`SELECT number FROM invites WHERE status = 'accepted' AND tester = 0 AND number IS NOT NULL AND out = 0 ORDER BY number`).toArray().map((r) => r.number); }
  hostBlackoutView() {
    const g = this.blackout();
    const ts = this.blackoutTesterInvite(), seat = ts ? { code: ts.code, avatar: !!ts.avatar, entered: !!ts.entered_at, number: ts.number } : null;
    if (!g) return { status: "none", roster: this.blackoutRoster(), game: BO_GAME, practice: this.blackoutPractice(), testerSeat: seat };
    const online = new Set(this.onlineNumbers());
    return {
      game: BO_GAME, status: g.status, size: g.size, roster: g.roster, shade: !!g.shade, startedAt: g.startedAt || 0, prizes: BO_PRIZES, outs: BO_OUT,
      players: g.roster.map((n) => { const p = g.players[n]; return { n, random: !!p.random, sq: p.sq, beams: p.beams, mirrors: p.mirrors, vest: p.vest || 0, range: p.range || 0, bought: p.bought || {}, spent: p.spent || 0, shots: p.shots, guesses: p.guesses, coins: this.heistBalance(n), online: online.has(n) }; }),
      projection: g.status === "open" ? this.blackoutCount(g) : null, end: g.end || null, log: g.log || [],
      tester: g.tester || null, testCoins: BO_TEST_COINS, practice: this.blackoutPractice(), testerSeat: seat,
    };
  }
  async hostBlackout(request) {
    const body = await readJson(request), what = String(body.do || "");
    let g = this.blackout();
    if (what === "setup") {
      if (g) return json({ error: "Blackout is already set up." }, 409);
      const roster = this.blackoutRoster();
      if (roster.length < 4) return json({ error: "Blackout needs at least 4 players still in the game." }, 409);
      g = { status: "setup", size: BO_SIZE, roster, players: {}, shade: false, startedAt: 0, end: null };
      for (const n of roster) g.players[n] = { sq: null, beams: BO_BEAMS, mirrors: BO_MIRRORS, vest: 0, range: 0, bought: {}, spent: 0, shots: [], guesses: {} };
      this.blackoutLog(g, 0, "gm", "set up Blackout for " + roster.length + " players: " + roster.map((n) => "P" + n).join(", ") + ".");
    } else if (what === "player") {
      // one player's square and kit, as the GM sets them: the square only before the start, the kit until the count
      const p = g && g.status !== "done" ? g.players[Number(body.n)] : null;
      if (!p) return json({ error: "That player is not in Blackout." }, 409);
      if (body.sq !== undefined) {
        if (g.status !== "setup") return json({ error: "Squares are fixed once the game has begun." }, 409);
        if (body.sq === null || body.sq === "") { if (p.sq) this.blackoutLog(g, 0, "gm", "cleared P" + body.n + "'s square (was " + this.blackoutSqName(p.sq) + ")."); p.sq = null; }
        else {
          const sq = this.blackoutParse(g.size, body.sq);
          if (!sq) return json({ error: "Write the square as a letter and a number, like C7." }, 400);
          const clash = g.roster.find((m) => m !== Number(body.n) && g.players[m].sq && g.players[m].sq[0] === sq[0] && g.players[m].sq[1] === sq[1]);
          if (clash) return json({ error: "Player " + clash + " is already on that square." }, 409);
          if (!p.sq || p.sq[0] !== sq[0] || p.sq[1] !== sq[1]) this.blackoutLog(g, 0, "gm", (p.sq ? "moved P" + body.n + " from " + this.blackoutSqName(p.sq) + " to " : "hid P" + body.n + " on ") + this.blackoutSqName(sq) + ".");
          p.sq = sq;
        }
      }
      const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
      const kit0 = [p.beams, p.mirrors, p.vest || 0];
      if (body.beams !== undefined) { if (!int(body.beams, Math.max(1, p.shots.length), 30)) return json({ error: "Beams: a whole number, not fewer than already fired." }, 400); p.beams = body.beams; }
      if (body.mirrors !== undefined) { if (!int(body.mirrors, 0, 6)) return json({ error: "Mirrors: 0 to 6." }, 400); p.mirrors = body.mirrors; }
      if (body.vest !== undefined) { if (!int(body.vest, 0, 2)) return json({ error: "Vest: 0, 1 or 2." }, 400); p.vest = body.vest; }
      const ch = [];
      if (kit0[0] !== p.beams) ch.push("beams " + kit0[0] + " → " + p.beams);
      if (kit0[1] !== p.mirrors) ch.push("mirrors " + kit0[1] + " → " + p.mirrors);
      if (kit0[2] !== (p.vest || 0)) ch.push("vest " + kit0[2] + " → " + p.vest);
      if (ch.length) this.blackoutLog(g, 0, "gm", "changed P" + body.n + ": " + ch.join(", ") + ".");
    } else if (what === "start") {
      if (!g || g.status !== "setup") return json({ error: g ? "Blackout has already begun." : "Set Blackout up first." }, 409);
      const missing = g.roster.filter((n) => !g.players[n].sq);
      if (missing.length && body.random !== true) return json({ error: "No square yet for: " + missing.map((n) => "Player " + n).join(", ") + ".", missing }, 409);
      // a player who sent no square is hidden on a free one, by the server's own dice
      for (const n of missing) {
        const taken = new Set(g.roster.filter((m) => g.players[m].sq).map((m) => g.players[m].sq.join(",")));
        let sq = null;
        while (!sq || taken.has(sq.join(","))) { const a = new Uint32Array(2); crypto.getRandomValues(a); sq = [a[0] % g.size, a[1] % g.size]; }
        g.players[n].sq = sq; g.players[n].random = true;
      }
      g.status = "open"; g.startedAt = Date.now();
      this.blackoutLog(g, 0, "gm", "started Blackout." + (missing.length ? " Hid at random: " + missing.map((n) => "P" + n + " on " + this.blackoutSqName(g.players[n].sq)).join(", ") + "." : ""));
    } else if (what === "testerseat") {
      // the GM's own player seat, number 99: made once; the GM signs in with its word at the front door
      if (!this.blackoutTesterInvite()) {
        this.sql.exec(`INSERT INTO invites (token, name, created_at, code, status, number, responded_at, tester, seen_reveal, committed) VALUES (?, ?, ?, ?, 'accepted', ?, ?, 1, 1, 1)`, randomToken(16), "Tester (GM)", Date.now(), this.newWord(), BO_TESTER_N, Date.now());
      }
      // the seat skips the bag reveal of Game 1, which it never played
      this.sql.exec(`UPDATE invites SET seen_reveal = 1, committed = 1 WHERE tester = 1`);
      if (g) this.blackoutLog(g, "T", "gm", "made the GM's own tester seat.");
      if (!g) return json({ ok: true, view: this.hostBlackoutView() });
    } else if (what === "tester") {
      // the GM's own test seat: a square (changed only before the tester has fired), or a fresh start
      if (!g || g.status === "done") return json({ error: g ? "Blackout is over." : "Set Blackout up first." }, 409);
      if (body.fresh === true) { delete g.tester; this.blackoutTesterOf(g); this.blackoutLog(g, "T", "gm", "started the tester afresh (" + BO_TEST_COINS + " test coins)."); }
      else {
        const t = this.blackoutTesterOf(g);
        if (t.shots.length) return json({ error: "The tester has fired already. Start the tester afresh to move." }, 409);
        const sq = body.sq === "" || body.sq == null ? null : this.blackoutParse(g.size, body.sq);
        if (body.sq && !sq) return json({ error: "Write the square as a letter and a number, like C7." }, 400);
        t.sq = sq;
        this.blackoutLog(g, "T", "gm", sq ? "put the tester on " + this.blackoutSqName(sq) + "." : "cleared the tester's square.");
      }
    } else if (what === "shade") {
      if (!g || g.status === "done") return json({ error: "Blackout is not being played." }, 409);
      g.shade = body.on === true;
      this.blackoutLog(g, 0, "gm", "turned the helper " + (g.shade ? "on" : "off") + ".");
    } else if (what === "count") {
      if (!g || g.status !== "open") return json({ error: g ? (g.status === "done" ? "Blackout has been counted." : "Blackout has not begun.") : "Blackout has not started." }, 409);
      const rank = this.blackoutCount(g);
      g.end = { at: Date.now(), rank };
      g.status = "done";
      this.blackoutLog(g, 0, "gm", "ran the count. " + rank.map((r) => r.place + ". P" + r.n + " " + r.score + " pts" + (r.keep ? " +" + r.keep : r.out ? " OUT" : "")).join(" · "));
      for (const r of rank) {
        if (r.keep) this.addCoins(r.n, r.keep);
        if (r.out) this.sql.exec(`UPDATE invites SET out = ? WHERE number = ? AND status = 'accepted' AND out = 0`, BO_GAME, r.n);
      }
    } else if (what === "reset") {
      // taking it all back: before anyone has fired, or on a test server
      if (!g) return json({ error: "Blackout has not started." }, 409);
      const test = this.env.DP_TEST === "1", fired = g.roster.some((n) => g.players[n].shots.length);
      if (!test && (g.status === "done" || fired)) return json({ error: "Beams have been fired. Blackout cannot be taken back now." }, 409);
      if (g.status === "done" && g.end) {
        for (const r of g.end.rank) if (r.keep) this.addCoins(r.n, -r.keep);
        this.sql.exec(`UPDATE invites SET out = 0 WHERE out = ?`, BO_GAME);
        // on a test server, the count's film can be watched afresh
        if (test) for (const n of g.roster) { const had = JSON.parse(this.get("heard:" + n, "[]")); if (had.includes("blackout5film")) this.set("heard:" + n, JSON.stringify(had.filter((k) => k !== "blackout5film"))); }
      }
      // and whatever anyone paid in the shop goes back to them
      for (const n of g.roster) if (g.players[n].spent) this.addCoins(n, g.players[n].spent);
      this.sql.exec(`DELETE FROM settings WHERE key = 'blackout'`);
      this.broadcast({ t: "news" });
      return json({ ok: true, view: this.hostBlackoutView() });
    } else return json({ error: "Unknown step." }, 400);
    this.blackoutSave(g);
    this.broadcast({ t: "news" });
    return json({ ok: true, view: this.hostBlackoutView() });
  }
  raceResult() { try { const v = JSON.parse(this.get("race_result", "null")); return v && v.endedAt && Array.isArray(v.rows) ? v : null; } catch (e) { return null; } }

  // every zone as it stands now, in the order it is run: the players still in the game by number, then the GM's
  raceDraft() {
    const course = [];
    if (this.mazeOpen()) for (const p of this.raceRunners()) { const z = this.mazeOf(p.number); if (z) course.push({ n: p.number, g: z.g, t: (z.t || []).map((t) => ({ r: t.r, c: t.c, k: t.k })) }); }
    const gm = this.gmZone();
    if (gm) course.push({ n: 0, g: gm.g, t: (gm.t || []).map((t) => ({ r: t.r, c: t.c, k: t.k })) });
    return course;
  }
  // the course, set down once
  raceFreeze() {
    const course = this.raceDraft();
    this.set("race_course", JSON.stringify(course));
    this.set("race_frozen", String(this.raceNow()));
    return course;
  }

  // how far the runner's lantern reaches right now. In their own zone they see all of it.
  raceLit(z, own, now) { return own ? 99 : now < z.fog ? MAZE.RUN.FOG_LIT : MAZE.RUN.LIT; }
  // the lantern shows every square within its reach of where the runner stands; what it has shown stays known
  // The lantern lights a round patch of ground, and the picture shows that patch: so part of a square is in the
  // light before its middle is. A square is seen as soon as any of it is in the patch. What the picture shows at the
  // edge of the light is then what is there, and never a hedge standing in for a path the runner has not reached.
  // (Walking is another matter: a runner may walk only to a square whose middle the lantern reaches.)
  raceSee(z, lit) {
    const N = Math.round(Math.sqrt(z.seen.length)), seen = z.seen.split(""); // six squares a side, or ten
    const near = (r, c) => Math.hypot(Math.max(0, Math.abs(r - z.pos[0]) - 0.5), Math.max(0, Math.abs(c - z.pos[1]) - 0.5)); // from the runner to the nearest part of the square
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (near(r, c) < lit) seen[r * N + c] = "1";
    const next = seen.join(""), more = next !== z.seen;
    z.seen = next;
    return more;
  }
  raceZoneStart(me, cz, carry, now) {
    const G = MAZE.parse(cz.g), start = MAZE.entry(G);
    const z = { from: now, pen: 0, in: start, pos: [start, 0], trail: [], seen: "0".repeat(G.length * G.length), hit: [], glue: 0, glueAt: 0, pulled: 0, stuck: 0, fog: carry && carry.fog ? now + carry.fog : 0, spin: carry && carry.spin ? now + carry.spin : 0, steps: 0 };
    this.raceSee(z, this.raceLit(z, cz.n === me, now));
    return z;
  }

  // What a runner's page may know. Of the zone they are in: the squares their lantern has shown (the rest is sent
  // as hedge), the ways out they have found (the real one and any decoy still standing, with nothing to tell them
  // apart), and the traps that have caught them. In their own zone: everything.
  raceView(inv) {
    const res = this.raceResult();
    if (res) return { on: false, state: "result", you: inv.number, total: res.total, endedAt: res.endedAt, rows: res.rows }; // over: the result, for everyone in the hall
    if (inv.out) return { on: false, out: true };
    const course = this.raceCourse(), me = inv.number;
    return this.raceViewOf({ me, key: me, course, run: course ? this.raceRun(me) : null, on: this.raceOn() });
  }
  // The same, for whoever is running: `me` is whose zone counts as their own, `key` is where their run is kept.
  raceViewOf(a) {
    const on = a.on, course = a.course, me = a.me, run = a.run;
    if (!course || (!on && !run)) return { on: false };
    const total = course.length, base = { on, total };
    if (!run) return Object.assign(base, { state: "ready", own: course.findIndex((c) => c.n === me) + 1 });
    if (run.state === "done") return Object.assign(base, { state: "done", totalMs: run.bank, log: run.log });
    if (run.state === "gate") return Object.assign(base, { state: "gate", i: run.i, done: run.log[run.log.length - 1], totalMs: run.bank, last: run.i + 1 === total - 1 && course[total - 1].n === 0 });
    const now = this.raceNow(), cz = course[run.i], z = run.z, G = MAZE.parse(cz.g), N = G.length, own = cz.n === me, lit = this.raceLit(z, own, now);
    if (this.raceSee(z, lit)) this.raceKeep(a.key, run); // the fog has lifted since they last asked
    const seen = (r, c) => own || z.seen[r * N + c] === "1";
    let g = "";
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) g += seen(r, c) ? String(G[r][c]) : "1";
    const o = MAZE.out(G), gates = [];
    if (seen(o[0], o[1])) gates.push([o[0], o[1]]);
    if (!own) cz.t.forEach((t, k) => { if (t.k === "decoy" && !z.hit.includes(k) && seen(t.r, t.c)) gates.push([t.r, t.c]); });
    const traps = own ? cz.t.map((t) => ({ r: t.r, c: t.c, k: t.k })) : z.hit.map((k) => ({ r: cz.t[k].r, c: cz.t[k].c, k: cz.t[k].k, faint: true }));
    const ms = now - z.from + z.pen;
    return Object.assign(base, {
      state: "zone", i: run.i, owner: cz.n, own, g, gates, traps, me: { r: z.pos[0], c: z.pos[1] }, trail: z.trail, lit,
      glue: z.glue, stuck: Math.max(0, z.stuck - now), fog: own ? 0 : Math.max(0, z.fog - now), spin: own ? 0 : Math.max(0, z.spin - now),
      zoneMs: ms, totalMs: run.bank + ms, steps: z.steps,
    });
  }
  // for the hall: is there a race to run, and where does this player stand in it
  raceBrief(inv) {
    const res = this.raceResult();
    if (res) { const mine = res.rows.find((r) => r.n === inv.number); return { on: false, state: "result", ended: true, zone: 0, total: res.total, place: mine ? mine.place : 0, prize: mine ? mine.prize : 0, out: !!(mine && mine.out) }; }
    if (inv.out) return { on: false };
    const course = this.raceCourse(), run = course ? this.raceRun(inv.number) : null, on = this.raceOn() && !!course;
    return { on, state: run ? run.state : on ? "ready" : "", zone: run ? run.log.length + (run.state === "zone" ? 1 : 0) : 0, total: course ? course.length : 0 };
  }

  raceActor(request) {
    const inv = this.inHall(request);
    if (!inv) return { error: json({ error: "You are not in the hall yet." }, 403) };
    if (inv.out) return { error: json({ error: "You are out of the game." }, 403) };
    if (this.raceResult()) return { error: json({ error: "The race is over." }, 409) };
    const course = this.raceCourse();
    if (!course) return { error: json({ error: "The race has not begun. The Game Master will say when." }, 409) };
    return { inv, me: inv.number, key: inv.number, course, run: this.raceRun(inv.number), on: this.raceOn() };
  }

  raceGet(request) {
    const inv = this.inHall(request);
    if (!inv) return json({ error: "You are not in the hall yet." }, 403);
    return json(this.raceView(inv));
  }

  // Into a zone: the first, or the next one from the gate. Its clock starts now.
  async raceEnter(request) {
    const a = this.raceActor(request);
    return a.error || this.raceEnterAs(a);
  }
  raceEnterAs(a) {
    let run = a.run;
    if (run && run.state === "zone") return json(this.raceViewOf(a)); // already in it
    if (run && run.state === "done") return json({ error: "You have run the whole maze." }, 409);
    if (!a.on) return json({ error: "The race is closed right now. Your place is kept." }, 409);
    const now = this.raceNow();
    if (!run) run = { state: "zone", i: 0, bank: 0, log: [], carry: { fog: 0, spin: 0 }, startedAt: now };
    else { run.i += 1; run.state = "zone"; }
    run.z = this.raceZoneStart(a.me, a.course[run.i], run.carry, now);
    run.carry = { fog: 0, spin: 0 };
    run.at = now;
    this.raceKeep(a.key, run);
    a.run = run;
    return json(this.raceViewOf(a));
  }

  // A trap goes off, once for this runner. What it does, and what they are told.
  raceSpring(z, kind, now) {
    const R = MAZE.RUN;
    if (kind === "glue") { z.glue = R.GLUE; z.glueAt = now; z.pulled = 0; return "Glue! Stuck fast. Tap " + R.GLUE + " times to pull free."; }
    if (kind === "pit") { z.stuck = now + R.PIT; return "A pitfall. Stuck for " + R.PIT / 1000 + " seconds."; }
    if (kind === "fog") { z.fog = now + R.FOG; return "A fog bomb. Your lantern shrinks for " + R.FOG / 1000 + " seconds."; }
    if (kind === "spin") { z.spin = now + R.SPIN; return "A spinner. Everything is upside down for " + R.SPIN / 1000 + " seconds."; }
    if (kind === "decoy") { z.pen += R.DECOY; return "A decoy exit. " + R.DECOY / 1000 + " seconds are added to your time."; }
    if (kind === "door") { z.pos = [z.in == null ? MAZE.ENTRY : z.in, 0]; z.trail = []; return "A trapdoor. Back to the start of this zone."; }
    return "";
  }

  // Walk to a square the lantern lights. The server finds the way, takes each step, and stops at a trap or at the
  // way out. The answer is the new view, the squares walked (for the page to walk them too), and what was sprung.
  async raceStep(request) {
    const a = this.raceActor(request);
    return a.error || this.raceStepAs(a, await readJson(request));
  }
  raceStepAs(a, body) {
    const run = a.run;
    if (!run || run.state !== "zone") return json({ error: "You are not in a zone." }, 409);
    const tr = Number(body.r), tc = Number(body.c);
    const now = this.raceNow(), cz = a.course[run.i], z = run.z, G = MAZE.parse(cz.g), N = G.length, own = cz.n === a.me;
    if (!Number.isInteger(tr) || !Number.isInteger(tc) || tr < 0 || tc < 0 || tr >= N || tc >= N) return json({ error: "That is not a square." }, 400);
    if (z.glue > 0) return json({ error: "You are stuck in glue. Tap to pull free." }, 409);
    if (now < z.stuck) return json({ error: "Stuck in the pitfall for " + Math.ceil((z.stuck - now) / 1000) + " more seconds." }, 409);
    // the way there, only through open squares the lantern lights from where they stand
    const lit = this.raceLit(z, own, now), from = z.pos;
    const ok = (r, c) => MAZE.open(G, r, c) && Math.hypot(r - from[0], c - from[1]) <= lit;
    let path = null;
    if (ok(tr, tc) && !(tr === from[0] && tc === from[1])) {
      const key = (r, c) => r * N + c, prev = new Map(), q = [from], seen = new Set([key(from[0], from[1])]);
      while (q.length && !path) {
        const [r, c] = q.shift();
        if (r === tr && c === tc) { path = []; let k = key(r, c); while (k !== key(from[0], from[1])) { path.unshift([Math.floor(k / N), k % N]); k = prev.get(k); } break; }
        for (const d of MAZE.DIRS) { const R = r + d[0], C = c + d[1]; if (ok(R, C) && !seen.has(key(R, C))) { seen.add(key(R, C)); prev.set(key(R, C), key(r, c)); q.push([R, C]); } }
      }
    }
    if (!path) return json({ error: tr === from[0] && tc === from[1] ? "You are standing there." : MAZE.open(G, tr, tc) || z.seen[tr * N + tc] !== "1" ? "You can only walk where your lantern shines." : "That is a hedge." }, 400);
    const walk = [];
    let said = "", sprung = "";
    for (const sq of path) {
      z.trail.push([z.pos[0], z.pos[1]]);
      if (z.trail.length > 90) z.trail.shift();
      z.pos = sq; z.steps++; walk.push(sq);
      this.raceSee(z, this.raceLit(z, own, now));
      const k = own ? -1 : cz.t.findIndex((t, i) => t.r === sq[0] && t.c === sq[1] && !z.hit.includes(i));
      if (k >= 0) {
        z.hit.push(k); sprung = cz.t[k].k;
        said = this.raceSpring(z, sprung, now);
        this.raceSee(z, this.raceLit(z, own, now)); // the fog closes in, or the trapdoor has dropped them at the start
        break;
      }
      if (MAZE.isOut(sq[0], sq[1], G)) {
        // through the gate: the zone's time is written down, and the clock stops
        const ms = now - z.from + z.pen;
        run.log.push({ n: cz.n, ms, steps: z.steps, hits: z.hit.map((i) => cz.t[i].k), at: z.hit.slice() }); // at: which traps of the zone, by their place in its list
        run.bank += ms;
        run.carry = { fog: Math.max(0, z.fog - now), spin: Math.max(0, z.spin - now) };
        delete run.z;
        if (run.i + 1 >= a.course.length) { run.state = "done"; run.doneAt = now; } else run.state = "gate";
        break;
      }
    }
    run.at = now;
    this.raceKeep(a.key, run);
    if (run.state === "done" && !a.gm) this.broadcast({ t: "news" });
    return json(Object.assign(this.raceViewOf(a), { walk, said, sprung }));
  }

  // Pulling free of the glue: so many taps since the last time the page said. No faster than a hand can tap.
  async racePull(request) {
    const a = this.raceActor(request);
    return a.error || this.racePullAs(a, await readJson(request));
  }
  racePullAs(a, body) {
    const run = a.run;
    if (!run || run.state !== "zone") return json({ error: "You are not in a zone." }, 409);
    const z = run.z, now = this.raceNow();
    let said = "";
    if (z.glue > 0) {
      const asked = Math.max(1, Math.min(60, Math.floor(Number(body.n)) || 1));
      const may = Math.max(0, Math.floor((now - z.glueAt) / 70) + 1 - z.pulled), take = Math.min(asked, may, z.glue);
      z.pulled += take; z.glue -= take;
      if (!z.glue) said = "Free of the glue.";
      run.at = now;
      this.raceKeep(a.key, run);
    }
    return json(Object.assign(this.raceViewOf(a), { said }));
  }

  // ---- The GM's own run of the maze: the player's experience, exactly, before the race is opened or beside it ----
  // It goes through the very code a runner's does (raceViewOf, raceEnterAs, raceStepAs, racePullAs): the same
  // course in the same order, the same lantern, the same hidden traps, the same clock kept here on the server.
  // The GM runs as someone who built none of the zones, so every one is dark and every trap is live, the GM's own
  // included. It is kept apart from the race: it is in no ranking, it locks nothing, it springs no trap for anyone
  // else, and no player's page is told of it.
  //   ?zone=n   one zone alone (a player's number, or 0 for the GM's); without it, the whole course
  // The course walked is the race's own once that is set down. Before then it is the zones as they stood when the
  // GM set off, kept until the GM starts again; `stale` says they have changed since.
  walkActor(request, moving) {
    const zone = new URL(request.url).searchParams.get("zone"), one = zone !== null && zone !== "", key = one ? "gm1" : "gm";
    let kept = null;
    try { kept = JSON.parse(this.get("walk_course:" + key, "null")); } catch (e) { kept = null; }
    if (!Array.isArray(kept) || !kept.length || (one && kept[0].n !== Number(zone))) kept = null; // nothing begun, or another zone was being tried
    // the zones as they stand are read only when they are needed: not at every step of a run under way
    let draft = null;
    if (!kept || !moving) { const whole = this.raceCourse() || this.raceDraft(); draft = one ? whole.filter((c) => c.n === Number(zone)) : whole; }
    const course = kept || (draft.length ? draft : null);
    return { me: "gm", key, gm: true, on: true, course, run: kept ? this.raceRun(key) : null, kept: !!kept, stale: !!kept && !!draft && JSON.stringify(kept) !== JSON.stringify(draft) };
  }
  walkView(a) { return Object.assign(this.raceViewOf(a), { stale: a.stale }); }
  async hostWalk(request, what) {
    const a = this.walkActor(request, what === "step" || what === "pull");
    if (what === "reset") { this.set("race:" + a.key, "null"); this.set("walk_course:" + a.key, "null"); return json(this.walkView(this.walkActor(request))); }
    if (!a.course) return json({ error: "There is no zone to run yet." }, 409);
    if (what === "view") return json(this.walkView(a));
    if (what === "enter") {
      if (!a.kept) { this.set("walk_course:" + a.key, JSON.stringify(a.course)); this.set("race:" + a.key, "null"); a.run = null; a.kept = true; } // setting off: this is the course until the GM starts again
      return this.raceEnterAs(a);
    }
    const body = await readJson(request);
    return what === "step" ? this.raceStepAs(a, body) : this.racePullAs(a, body);
  }
  // for the console: where the GM's run of the whole maze stands
  walkBrief() {
    let kept = null;
    try { kept = JSON.parse(this.get("walk_course:gm", "null")); } catch (e) { kept = null; }
    const run = Array.isArray(kept) && kept.length ? this.raceRun("gm") : null;
    if (!run) return { state: "" };
    const z = run.z, now = this.raceNow(), whole = this.raceCourse() || this.raceDraft();
    return { state: run.state, zone: run.log.length + (run.state === "zone" ? 1 : 0), total: kept.length, ms: run.bank + (z ? now - z.from + z.pen : 0), stale: JSON.stringify(kept) !== JSON.stringify(whole) };
  }

  // ---- The race, seen from the zones ----
  // Every zone a runner has finished is in that runner's log: whose zone, the time, the steps, the traps sprung.
  // Turned round, that is every zone's record: who has come through it and what it cost them. A runner's own zone
  // is left out of its record (they see all of it, and its traps do nothing to them). The GM's test run is no
  // runner, so it is in no record.
  raceZoneStats() {
    const course = this.raceCourse();
    if (!course) return null;
    const where = new Map(course.map((c, i) => [c.n, i]));
    const zones = course.map((c) => ({ n: c.n, runs: [], inside: 0, avg: 0, sprung: 0 }));
    let runners = 0;
    for (const p of this.raceRunners()) {
      runners++;
      const run = this.raceRun(p.number);
      if (!run) continue;
      for (const l of run.log) { const i = where.get(l.n); if (i !== undefined && l.n !== p.number) zones[i].runs.push({ n: p.number, ms: l.ms, steps: l.steps, hits: l.hits, at: Array.isArray(l.at) ? l.at : null }); }
      if (run.state === "zone" && course[run.i] && course[run.i].n !== p.number) zones[run.i].inside++;
    }
    for (const z of zones) if (z.runs.length) { z.avg = Math.round(z.runs.reduce((s, r) => s + r.ms, 0) / z.runs.length); z.sprung = z.runs.reduce((s, r) => s + r.hits.length, 0); }
    return { zones, runners };
  }
  // What a builder may know of their own zone once the course is set: who has come through it, how long each took
  // there, which of the builder's traps caught them, and how the zone stands against the others. "Harder" means a
  // longer average time through. Every builder is also shown the table of every zone that has been run: its
  // average time and nothing more (never another zone's hedges, traps or runners). The GM chose to open that to
  // all, runners still in the maze included.
  mazeReport(inv) {
    const course = this.raceCourse(), i = course ? course.findIndex((c) => c.n === inv.number) : -1;
    if (i < 0) return null; // no zone of theirs is in the course
    const all = this.raceZoneStats(), cz = course[i], mine = all.zones[i];
    const myRun = this.raceRun(inv.number), own = new Map(myRun ? myRun.log.map((l) => [l.n, l.ms]) : []); // the zones this player has run, and their time in each
    const built = all.zones.filter((z) => z.n !== 0 && z.runs.length); // the zones players built that someone has run
    const ranked = built.slice().sort((a, b) => b.avg - a.avg || a.n - b.n);
    const others = built.filter((z) => z.n !== inv.number);
    return {
      i, total: course.length, runners: Math.max(0, all.runners - 1), inside: mine.inside,
      g: cz.g, t: cz.t.map((t, k) => ({ r: t.r, c: t.c, k: t.k, caught: mine.runs.filter((r) => (r.at ? r.at.includes(k) : r.hits.includes(t.k))).length })),
      rows: mine.runs.slice().sort((a, b) => b.ms - a.ms || a.n - b.n).map((r) => ({ n: r.n, ms: r.ms, steps: r.steps, hits: r.hits })),
      avg: mine.avg, sprung: mine.sprung,
      rank: mine.runs.length ? ranked.findIndex((z) => z.n === inv.number) + 1 : 0, of: ranked.length,
      othersAvg: others.length ? Math.round(others.reduce((s, z) => s + z.avg, 0) / others.length) : 0,
      // the race as it stands this minute, for everyone to follow: the GM asked for live standings. After the end, the order written down.
      over: !!this.raceResult(),
      standings: (this.raceResult() ? this.raceResult().rows : this.raceOrder(this.raceNow())).map((r, k) => ({ n: r.n, place: k + 1, state: r.state, zones: r.zones, ms: r.ms })),
      table: all.zones.filter((z) => z.runs.length).sort((a, b) => b.avg - a.avg || a.n - b.n).map((z) => ({ n: z.n, runs: z.runs.length, avg: z.avg, sprung: z.sprung, mine: own.has(z.n) && z.n !== inv.number ? own.get(z.n) : null })), // mine: this player's own time through that zone, to set beside the average
    };
  }

  // ---- The order of the race, and its end ----
  // Where every runner stands at this moment: those who have run the whole maze by their time, the fastest first;
  // then those still in it, the furthest through first and of those the quicker; then those who never set off.
  raceOrder(now) {
    const course = this.raceCourse();
    const rows = this.raceRunners().map((p) => {
      const run = course ? this.raceRun(p.number) : null, z = run && run.z;
      return {
        n: p.number, state: run ? run.state : "ready", zones: run ? run.log.length : 0,
        ms: run ? run.bank + (z ? Math.max(0, now - z.from + z.pen) : 0) : 0, at: run ? run.at || run.startedAt || 0 : 0,
        hits: run ? run.log.reduce((k, l) => k + l.hits.length, 0) : 0, doneAt: run ? run.doneAt || 0 : 0,
      };
    });
    const rank = (r) => (r.state === "done" ? 0 : r.state === "ready" ? 2 : 1);
    rows.sort((x, y) => rank(x) - rank(y) || (rank(x) === 1 ? y.zones - x.zones : 0) || x.ms - y.ms || x.doneAt - y.doneAt || x.n - y.n);
    return rows;
  }
  // What ending the race now would do. The coins go only to runners who finished. The last three in the order go
  // out. `tied` names runners the race cannot tell apart across that cut (in practice: more than three who never
  // set off): between them the order is by player number, which is no judgement, and the GM is told so first.
  raceVerdict(rows) {
    const prizes = {};
    RACE_PRIZES.forEach((coins, i) => { if (rows[i] && rows[i].state === "done") prizes[rows[i].n] = coins; });
    const cut = rows.length - RACE_OUT, out = cut > 0 ? rows.slice(cut).map((r) => r.n) : [];
    const same = (a, b) => (a.state === "ready" && b.state === "ready") || (a.state === b.state && a.state !== "done" && a.zones === b.zones && a.ms === b.ms) || (a.state === "done" && b.state === "done" && a.ms === b.ms);
    const tied = cut > 0 && same(rows[cut - 1], rows[cut]) ? rows.filter((r) => same(r, rows[cut])).map((r) => r.n) : [];
    return { prizes, out, tied };
  }
  // The GM ends the race. Every run stops where it stands; the order is written down for good; the three fastest
  // finishers are paid; the last three are out of the game. Nothing can be run after this.
  raceEnd() {
    const course = this.raceCourse();
    if (this.raceResult()) return { error: "The race is already over." };
    if (!course) return { error: "The race has not been opened, so there is nothing to end." };
    const now = this.raceNow(), order = this.raceOrder(now), v = this.raceVerdict(order);
    const rows = order.map((r, i) => ({ n: r.n, place: i + 1, state: r.state, zones: r.zones, ms: r.ms, hits: r.hits, prize: v.prizes[r.n] || 0, out: v.out.includes(r.n) }));
    this.set("race_result", JSON.stringify({ endedAt: now, total: course.length, rows, tied: v.tied }));
    this.set("race_on", "0");
    for (const n of Object.keys(v.prizes)) this.addCoins(Number(n), v.prizes[n]);
    for (const n of v.out) this.sql.exec(`UPDATE invites SET out = ? WHERE number = ? AND status = 'accepted'`, RACE_GAME, n);
    return { ok: true };
  }

  // For the GM: is the race open, the course, and where every runner stands, the fastest first.
  hostRaceView() {
    const course = this.raceCourse(), on = this.raceOn(), now = this.raceNow(), total = course ? course.length : 0, res = this.raceResult();
    // once it is over, the order is the one written down at the end
    const rows = res ? res.rows.map((r) => ({ n: r.n, state: r.state, zones: r.zones, ms: r.ms, at: res.endedAt, hits: r.hits || 0, place: r.place, prize: r.prize, out: r.out })) : this.raceOrder(now);
    return {
      on, zones: total, frozen: course ? Number(this.get("race_frozen", "0")) || 0 : 0, started: rows.filter((r) => r.state !== "ready").length, finished: rows.filter((r) => r.state === "done").length, rows,
      ended: res ? res.endedAt : 0, tied: res ? res.tied || [] : [],
      // what ending it now would do, for the GM to read before deciding
      verdict: !res && course ? this.raceVerdict(rows) : null,
      byZone: course ? this.raceZoneStats().zones.map((z) => ({ n: z.n, runs: z.runs.length, inside: z.inside, avg: z.avg, sprung: z.sprung })) : [],
      gmTraps: (() => { const z = this.gmZone(); return z ? (z.t || []).length : 0; })(),
    };
  }

  // The GM opens the race or closes it, or sends one runner back to the start.
  //   open   the course is frozen if it is not yet, and the traps and the mazes are locked
  //   close  nobody may enter a zone; a runner inside one may still finish it. If nobody has set off yet the
  //          course is let go, so the zones can still be changed before the race is opened again.
  //   end    the race is over for good: see raceEnd
  async hostRace(request) {
    const body = await readJson(request);
    if (this.raceResult()) return json({ error: "The race is over. Its result stands." }, 409);
    if (body.end === true) {
      const done = this.raceEnd();
      if (done.error) return json({ error: done.error }, 409);
      this.broadcast({ t: "news" });
      return json(this.hostRaceView());
    }
    if (body.on === true) {
      if (!this.mazeOpen()) return json({ error: "Open the maze workshop first: the race is run through its zones." }, 409);
      if (!this.raceCourse()) this.raceFreeze();
      if (!this.raceCourse()) return json({ error: "There is no zone to run yet." }, 409);
      this.set("race_on", "1"); this.set("traps_locked", "1"); this.set("maze_locked", "1");
    } else if (body.on === false) {
      this.set("race_on", "0");
      const course = this.raceCourse();
      if (course && !this.raceRunners().some((p) => this.raceRun(p.number))) { this.set("race_course", "null"); this.set("race_frozen", "0"); }
    }
    if (Number.isInteger(body.reset) && body.reset > 0) this.set("race:" + body.reset, "null");
    this.broadcast({ t: "news" });
    return json(this.hostRaceView());
  }

  hostReadyView() {
    const players = this.sql.exec(`SELECT * FROM invites WHERE status = 'accepted' AND tester = 0 AND avatar IS NOT NULL ORDER BY number`).toArray();
    const online = this.onlineNumbers();
    const seen = new Map(this.sql.exec(`SELECT number, at FROM places`).toArray().map((r) => [r.number, r.at]));
    // the last thing each player did at the trap shop
    const shop = new Map();
    for (const e of this.trapLog()) if (e && e.n) shop.set(e.n, { kind: e.kind, back: e.price < 0, at: e.at });
    return players.filter((p) => !p.out).map((p) => {
      const bought = this.trapsOf(p.number), z = this.mazeRaw(p.number), left = bought.slice();
      // a trap that went back to the shop no longer counts as set
      const set = ((z && z.t) || []).filter((x) => { const i = left.indexOf(x.k); if (i < 0) return false; left.splice(i, 1); return true; }).map((x) => x.k);
      const at = (z && z.at) || 0, did = shop.get(p.number) || null;
      // last active: the latest of a step walked, a zone saved, a trap bought or returned, or anything asked from their seat
      const active = Math.max(seen.get(p.number) || 0, at, did ? did.at : 0, Number(this.get("active:" + p.number, "0")) || 0);
      return { n: p.number, bought, set, changed: !!(z && z.g !== z.first), at, shop: did, coins: this.balance(p) || 0, online: online.includes(p.number), seen: active };
    });
  }

  // The GM opens or closes the workshop, locks every zone as it stands, or hands one player a fresh layout.
  async hostMaze(request) {
    const body = await readJson(request);
    if (body.on !== undefined) this.set("maze_on", body.on ? "1" : "0");
    if (body.locked !== undefined) this.set("maze_locked", body.locked ? "1" : "0");
    if (Number.isInteger(body.remake)) this.set("maze:" + body.remake, "null");
    this.broadcast({ t: "news" });
    return json(this.hostMazeView());
  }

  // The GM gives or takes coins by hand: a prize, a penalty, or the result of a night played off the site.
  async hostCoins(request) {
    const body = await readJson(request);
    if (this.phase() !== "revealed") return json({ error: "Nobody holds coins until the bags open." }, 409);
    const amount = Number(body.amount);
    if (!Number.isInteger(amount) || amount === 0 || Math.abs(amount) > 999) return json({ error: "Give a whole number of coins, like 3 or -2." }, 400);
    const player = this.playerByNumber(Number(body.number));
    if (!player) return json({ error: "That player has not arrived." }, 400);
    if (this.balance(player) + amount < 0) return json({ error: `Player ${player.number} only holds ${this.balance(player)}.` }, 409);
    this.addCoins(player.number, amount);
    this.broadcast({ t: "news" });
    return json({ ok: true, coins: this.balance(player) + amount });
  }

  async hostCreateInvites(request) {
    const body = await readJson(request);
    const names = (Array.isArray(body.names) ? body.names : [])
      .map((n) => String(n).trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 40);
    if (!names.length) return json({ error: "Enter at least one name." }, 400);
    let t = Date.now();
    for (const name of names) {
      this.sql.exec(
        `INSERT INTO invites (token, name, created_at, code) VALUES (?, ?, ?, ?)`,
        randomToken(16),
        name,
        t++,
        this.newWord(),
      );
    }
    return json({ ok: true, created: names.length });
  }

  async hostUpdateInvite(request) {
    const body = await readJson(request);
    const inv = this.inviteByToken(String(body.token || ""));
    if (!inv) return json({ error: "That invitation no longer exists." }, 404);
    const name = body.name != null ? String(body.name).trim().slice(0, 60) || inv.name : inv.name;
    const note = body.note != null ? String(body.note).trim().slice(0, 280) : inv.note;
    this.sql.exec(`UPDATE invites SET name = ?, note = ? WHERE token = ?`, name, note, inv.token);
    return json({ ok: true });
  }

  // A new word for one player. It also signs that player out everywhere, in case the old word got out.
  async hostRewordInvite(request) {
    const body = await readJson(request);
    const inv = this.inviteByToken(String(body.token || ""));
    if (!inv) return json({ error: "That invitation no longer exists." }, 404);
    const word = this.newWord();
    this.sql.exec(`UPDATE invites SET code = ?, token = ? WHERE token = ?`, word, randomToken(16), inv.token);
    return json({ ok: true, word });
  }

  async hostDeleteInvite(request) {
    const body = await readJson(request);
    const inv = this.inviteByToken(String(body.token || ""));
    if (!inv) return json({ ok: true });
    if (this.phase() === "revealed" && inv.status === "accepted") {
      return json({ error: "Undo the reveal before removing a player." }, 409);
    }
    this.forgetPlayer(inv.number);
    this.sql.exec(`DELETE FROM invites WHERE token = ?`, inv.token);
    return json({ ok: true });
  }

  // A seat that is freed must not leave its old messages for the next player who draws that number.
  forgetPlayer(number) {
    if (number == null) return;
    this.sql.exec(`DELETE FROM messages WHERE from_n = ? OR to_n = ?`, number, number);
    this.sql.exec(`DELETE FROM reads WHERE who = ? OR key = ? OR key = ?`, "p" + number, "w:" + number, "study:" + number);
    this.sql.exec(`DELETE FROM places WHERE number = ?`, number);
    this.sql.exec(`DELETE FROM puzzle_tries WHERE number = ?`, number);
    this.sql.exec(`DELETE FROM notices WHERE n = ?`, number);
    this.sql.exec(`DELETE FROM doorlog WHERE number = ?`, number);
    this.sql.exec(`DELETE FROM night_plays WHERE number = ?`, number);
    for (const d of this.sql.exec(`SELECT id, a FROM deals WHERE status = 'open' AND b = ?`, number).toArray()) this.addCoins(d.a, DEAL_STAKE);
    this.sql.exec(`DELETE FROM deals WHERE a = ? OR b = ?`, number, number);
  }

  async hostResetInvite(request) {
    const body = await readJson(request);
    if (this.phase() === "revealed") return json({ error: "Undo the reveal before resetting a seat." }, 409);
    const inv = this.inviteByToken(String(body.token || ""));
    if (!inv) return json({ ok: true });
    this.forgetPlayer(inv.number);
    this.sql.exec(
      `UPDATE invites SET status = 'invited', number = NULL, bag = NULL, coins = NULL, extra = 0, out = 0, committed = 0, avatar = NULL,
       responded_at = NULL, entered_at = NULL, sealed_at = NULL, seen_reveal = 0 WHERE token = ?`,
      inv.token,
    );
    return json({ ok: true });
  }

  async hostSettings(request) {
    const body = await readJson(request);
    if (body.letter && typeof body.letter === "object") {
      const clean = {};
      for (const key of Object.keys(DEFAULT_LETTER)) {
        if (body.letter[key] != null) clean[key] = String(body.letter[key]).slice(0, 4000);
      }
      this.set("letter", JSON.stringify({ ...this.letter(), ...clean }));
    }
    if (body.nextName != null) this.set("next_name", String(body.nextName).trim().slice(0, 40) || NEXT_NAME);
    for (const [field, key] of [["opensAt", "opens_at"], ["replyBy", "reply_by"], ["nextAt", "next_at"]]) {
      if (body[field] != null) {
        const value = String(body[field]);
        if (value && Number.isNaN(Date.parse(value))) return json({ error: "That date could not be read." }, 400);
        this.set(key, value ? new Date(value).toISOString() : "");
      }
    }
    if (body.autoOpen != null) this.set("auto_open", body.autoOpen ? "1" : "0");
    if (body.bettingOpen != null) this.set("betting_open", body.bettingOpen ? "1" : "0");
    if (body.showChoices != null) this.set("show_choices", body.showChoices ? "1" : "0");
    return json({ ok: true });
  }

  hostReadMessages(url) {
    const room = url.searchParams.get("room");
    const withN = Number(url.searchParams.get("with"));
    let rows;
    let key = room;
    if (room === "table" || room === "board") {
      rows = this.sql.exec(`SELECT * FROM messages WHERE room = ? ORDER BY id ASC`, room).toArray();
    } else if (room === "whispers") {
      rows = this.sql.exec(`SELECT * FROM messages WHERE room = 'whisper' ORDER BY id ASC`).toArray();
    } else if (room === "cells") {
      rows = this.sql.exec(`SELECT * FROM messages WHERE room LIKE 'cell%' ORDER BY id ASC`).toArray();
    } else if (room === "teams") {
      this.teamChatsSeed();
      rows = this.sql.exec(`SELECT * FROM messages WHERE room = 'team' ORDER BY id ASC`).toArray();
    } else if (room === "study" && Number.isInteger(withN) && withN >= 1 && withN <= SEATS) {
      rows = this.sql.exec(`SELECT * FROM messages WHERE room = 'study' AND to_n = ? ORDER BY id ASC`, withN).toArray();
      key = "study:" + withN;
    } else {
      return json({ error: "That room does not exist." }, 400);
    }
    rows = rows.slice(-500);
    if (rows.length) {
      this.sql.exec(
        `INSERT INTO reads (who, key, last_id) VALUES ('gm', ?, ?) ON CONFLICT(who, key) DO UPDATE SET last_id = MAX(last_id, excluded.last_id)`,
        key,
        rows[rows.length - 1].id,
      );
    }
    return json({ messages: rows.map(publicMessage) });
  }

  async hostPostMessage(request) {
    const body = await readJson(request);
    const text = String(body.body || "").trim();
    if (!text) return json({ error: "Write something first." }, 400);
    if (text.length > MESSAGE_MAX * 3) return json({ error: "That is too long." }, 400);
    const room = String(body.room || "");
    let to = null;
    let parent = null;
    if (room === "study") {
      to = Number(body.to);
      if (!Number.isInteger(to) || to < 1 || to > SEATS) return json({ error: "Choose a player." }, 400);
    } else if (room === "board") {
      if (body.parent != null) {
        parent = Number(body.parent);
        const found = this.sql.exec(`SELECT id FROM messages WHERE room = 'board' AND parent IS NULL AND id = ?`, parent).toArray();
        if (!found.length) return json({ error: "That question no longer exists." }, 404);
      }
    } else if (room === "team") {
      to = Number(body.to);
      if (!Number.isInteger(to) || to < 1 || to > HEIST_TEAMS) return json({ error: "Choose a team." }, 400);
    } else if (room !== "table") {
      return json({ error: "That room does not exist." }, 400);
    }
    this.sql.exec(`INSERT INTO messages (room, from_n, to_n, parent, body, at) VALUES (?, ?, ?, ?, ?, ?)`, room, GM, to, parent, text, Date.now());
    this.broadcast({ t: "news" });
    return json({ ok: true });
  }

  async hostRemoveMessage(request) {
    const body = await readJson(request);
    this.sql.exec(`UPDATE messages SET removed = 1 WHERE id = ?`, Number(body.id) || 0);
    return json({ ok: true });
  }

  doReveal() {
    const players = this.sql
      .exec(`SELECT token, number, bag FROM invites WHERE status = 'accepted' AND tester = 0 AND out >= 0 ORDER BY number ASC`)
      .toArray();
    if (!players.length) return false;

    const inBag2 = players.filter((p) => p.bag === 2);
    const share = inBag2.length ? Math.floor(BAG2_POT / inBag2.length) : 0;
    const payout = (p) => (p.bag === 1 ? BAG1_COINS : p.bag === 2 ? share : 0);
    for (const p of players) {
      this.sql.exec(`UPDATE invites SET coins = ?, seen_reveal = 0 WHERE token = ?`, payout(p), p.token);
    }

    // The order in which the Bag 2 players are read out, fixed once for everyone.
    const order = inBag2.map((p) => p.number);
    for (let i = order.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }

    this.set(
      "reveal",
      JSON.stringify({
        at: new Date().toISOString(),
        pot: BAG2_POT,
        bag1Coins: BAG1_COINS,
        bag1Count: players.filter((p) => p.bag === 1).length,
        bag2Count: inBag2.length,
        bag2Share: share,
        leftover: inBag2.length ? BAG2_POT - share * inBag2.length : BAG2_POT,
        unsealed: players.filter((p) => p.bag == null).map((p) => p.number),
        order,
        results: players.map((p) => ({ number: p.number, bag: p.bag, coins: payout(p) })),
      }),
    );
    this.set("phase", "revealed");
    this.broadcast({ t: "news" });
    return true;
  }

  hostReveal() {
    if (this.phase() === "revealed") return json({ ok: true });
    if (!this.doReveal()) return json({ error: "Nobody has entered yet." }, 409);
    return json({ ok: true });
  }

  hostUnreveal() {
    this.set("phase", "open");
    this.set("reveal", "null");
    this.set("auto_open", "0");
    this.sql.exec(`UPDATE invites SET coins = NULL, seen_reveal = 0`);
    return json({ ok: true });
  }
}

// ---------- shared utilities ----------

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...extraHeaders },
  });
}

async function readJson(request) {
  try {
    return (await request.json()) || {};
  } catch {
    return {};
  }
}

function parseAvatar(value) {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

// A portrait is seven small whole numbers. Anything else is refused.
function cleanAvatar(value) {
  if (!value || typeof value !== "object") return null;
  const out = {};
  for (const [key, max] of Object.entries(AVATAR_LIMITS)) {
    const n = value[key] == null ? 0 : Number(value[key]);
    if (!Number.isInteger(n) || n < 0 || n >= max) return null;
    out[key] = n;
  }
  return out;
}

function publicMessage(m) {
  return {
    id: m.id,
    room: m.room,
    from: m.from_n,
    to: m.to_n,
    parent: m.parent,
    body: m.removed ? "" : m.body,
    removed: !!m.removed,
    at: m.at,
    heard: m.heard || undefined,
  };
}

// Which dungeon cell a point is in: 1, 2 or 3, or 0 for none.
function cellAt(room, x, y) {
  if (room !== "dungeon") return 0;
  for (let i = 0; i < CELLS.length; i++) {
    const c = CELLS[i];
    if (x >= c[0] && x <= c[2] && y >= c[1] && y <= c[3]) return i + 1;
  }
  return 0;
}

function cleanToken(value) {
  return String(value || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
}

function cookie(name, value, maxAge, url) {
  const secure = url && url.protocol === "https:" ? "; Secure" : "";
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly${secure}; SameSite=Lax`;
}

function readCookie(request, name) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return rest.join("=");
  }
  return "";
}

function randomToken(bytes) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  let s = "";
  for (const b of buf) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomInt(max) {
  // Uniform integer in [0, max) without modulo bias.
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do {
    crypto.getRandomValues(buf);
  } while (buf[0] >= limit);
  return buf[0] % max;
}

async function hashPass(pass, salt) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(salt), iterations: 10000, hash: "SHA-256" },
    key,
    256,
  );
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
