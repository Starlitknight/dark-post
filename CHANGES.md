# Dark Post

## Play Blackout from the console, 15 Dec 2026

- **A "Play Blackout" card in the GM console**, under Game 7, opens Blackout against seven bots (`/blackout.html?practice=1`). Game 5 is over, so practice is the playable mode; nothing is sent or counted.

## Abandon, easier to find, 15 Dec 2026

- **The abandon button is now a red "✕ Abandon" pill** beside the round label instead of a small ✕ among the round icons. On narrow screens with a big bank it drops to its own line.

## Abandon a practice game, 15 Dec 2026

- **An ✕ button on the practice board** asks "Abandon this game?" (Keep playing / Abandon). Abandoning shows the word, then Home or New game. It is hidden in the real run. The GM's console marks the game "abandoned".

## TREASURE leaves practice, 15 Dec 2026

- **TREASURE is no longer a practice word**, so the GM can use it as the final's password; HEDGEROW (part of a landscape) takes its place, keeping the pool at 500.

## 500 practice words, 15 Dec 2026

- **The practice pool grows from 229 to 500 words**, all 8 letters and all in the word list, each with a broad true clue and a family so Wick's practice lie is never secretly true (SKELETON is now also a sport). New clue kinds: a dance, a toy, music, gives light. The server refuses all 500 as the real password.

## Wick lies, and 229 practice words, 15 Dec 2026

- **The clue comes with a lie.** Buying the clue now turns over two: the GM's true clue and Wick's lie, in an order rolled once per run (`HX.start(key, rnd, clue, decoy)`; `HX.view` sends `clues`, never which is true). With few letters the clue is about half as useful; with more, the letters give the lie away. It still costs the level.
- **The GM writes the lie.** Set-up, changing the word and the tester's password each take Wick's lie (required, under 60 characters, not the clue itself). The final will not start without one, nor while its password is a practice word. The console shows the lie, the order each finalist saw, and which was true, and suggests a lie whose category holds a word sharing letters with the password.
- **229 practice words.** Up from 45, so nobody can learn the pool, each with a broad true clue. A practice lie is another practice word's category from a different family (so it is never secretly true), picked among the words sharing the most letters with the answer. The server refuses all 229 as the real password.
- **The page.** The clue card, the board's clue line ("One lies") and the door show both; Wick says so when it turns over; the rules sheet says so. Stand-ins open less often with a lie beside the clue (an estimate).
- **The manual.** The password page: "Spot the lie. One try.", with both clues. The levels page: the clue comes with Wick's lie.
- **Tests.** `tests/hundred_api.mjs`: the lie is required, sent to nobody before the clue is bought, sent with it, never marked, and seen by the GM (76 checks).

## The clue costs a level, 15 Dec 2026

- **A third choice at each level.** A level now buys a letter, a letter's place, or the clue (`claim(S, "clue")`, once). The clue is hidden until it is bought: `HX.view` sends it only then, with `hasClue` and `canClue`; the server no longer sends the clue in a player's view at all. Taking it costs the level, so one letter fewer.
- **On the page.** The level's fork has three cards (Letter, Place, Clue); the clue turns over like a letter, on a wide card. Until then the clue line reads "Spend a level to see it", and the door says "Not taken". The rules sheet says so.
- **The stand-ins.** Some take the clue (half at their first level, a third later on); without it they open far less often (the head-solver model's no-clue curve).
- **The GM.** The console shows who took the clue and in which round, in the card, the facts and the timeline, and in practice games.
- **The manual.** Levels: "Letter, place or clue". The password: "Buy the clue. One try." Goal: "Each level buys a letter, its place, or the clue."
- **Tests.** `tests/hundred_api.mjs`: the clue is sent to nobody before it is bought, costs the level, cannot be bought twice, and the GM sees it (73 checks).

## The tester plays on its own, and the console on a wide screen, 15 Dec 2026

- **The tester's sandbox.** The GM's tester no longer needs the final set up or started. It plays a final of its own (`hu_tester`): always open, on a test password and clue the GM sets in the Tester tab (the final's, until then; a practice word is allowed), never in the final's players, projection or count. Saving a new test password starts the test run afresh. Its own log shows in the Tester tab. The page calls it a test run.
- **The console on a wide screen.** The final's console uses the width: the next step beside the key numbers (with "if counted now" as the sixth number), the tabs pinned while scrolling, the four finalists in a row of cards with big boards, a run's two charts side by side. The phone layout is unchanged.
- **Tests.** `tests/hundred_api.mjs`: the tester's sandbox before any final, on a test password, and kept out of the final (67 checks).

## The final's console, the arena's set, films that stay retired, 15 Dec 2026

- **The console follows the final alone.** Games 1 to 6 are hidden and no longer polled; only the Game 7 panel and the estate tools drawer show. The tester seat can be made from the Game 7 panel.
- **Every aspect of a real run.** The server now keeps the time of every burn, every letter and place (`lv`), every refused guess (`no`), when the door was tried and when the bars were taken, and when each finalist (and the tester) opens the page, from what device (`g.seen`, written at most once a minute). The GM's view adds, for each run: every burn with that round's traps and Wick's nerve, the traps Wick has down for the round in play and how many per row, Wick's nerve and how much he trusts each habit, the order the password's letters are dealt in, and `HX.read` (what Wick learned). Players are sent none of it.
- **The panel.** Key numbers (began, finished, opened, online, practice games) and what the count would do now; Overview (a card per finalist with a live mini board); Runs (the board with Wick's traps now, the bank against the levels, the risk taken each round, every move in order with times and gaps, letters and deal order, the door, visits, Wick's read); Count; Practice; Log (by player and by kind); Tester. Works on a phone.
- **Practice in full.** The page reports each practice game as it is played (a moment after each move, at the end, and on leaving the page with `sendBeacon`): every burn with its traps and time, letters and places, refused guesses, the door, the bars, the stand-ins and the count, and Wick's read. The server keeps the last 30 games per player under `hu_pg:<n>`; the console sums them up per player and opens any game in full (`GET /api/host/hundred/practice?k=&id=`). Games left halfway show as such.
- **The arena's set.** `public/art/rooms/arena-hundred.webp`: the plain arena with The Hundred in its case (the board of a hundred, Wick's vault, Wick, a THE HUNDRED plaque). Shown once Dragon Hoard is over.
- **Practice clues are categories.** All 45 practice clues are a broad, true category ("A source of warmth" for SUNLIGHT, "A title" for CHAMPION, "A spice" for CINNAMON): a definition let a player open the vault without a single letter. None holds four letters in a row of its word. The console asks the GM for a category clue too.
- **Films stay retired.** "Later" on the card of a count film (Heist, Ten Doors, Blackout, Dragon Hoard) now marks it seen, as "Watch" does: it stopped coming back at every sign-in. Each is still one tap away in the menu.
- **Tests.** `tests/hundred_api.mjs` now also checks the practice records, the GM's new fields, and that players are sent none of them (59 checks).

## Game 7: The Hundred, the final, 15 Dec 2026

- **The game.** A hundred numbers, ten rows of ten. Each round a finalist burns one and banks its value, unless Wick (a machine that learns how they pick) set a trap on it: then they bank nothing and lose one of 4 hearts. Each row shows how many traps it holds, never where. Banked points reach levels (100, 220, 360, ...); each level buys a letter of Wick's 8-letter password (scrambled) or the place of one they hold. One clue, one try at the door. The password opens a vault of 100 gold bars: take any number. At the count, while the openers' total is over 100 the greediest goes out; most bars left wins Dark Post, ties to whoever opened in fewer rounds.
- **The server decides everything.** The rules are `public/hundred/engine.js` (`globalThis.HX`), shared with the page and imported by the worker with its word list `public/hundred/dict.js`. The real run is played on the server: `GET /api/hundred` (the player's view) and `POST /api/hundred/act { a: begin|pick|claim|solve|take, seq }`. `seq` refuses a move sent twice. The machine is deterministic from a seed rolled once per player with `crypto.getRandomValues`.
- **What a page may know.** Its own view only: the row counts for the round in play, the traps of rounds already over, the letters it holds. Never the password (until the count), a trap before it is sprung, the machine's seed or its model of the player. A refused guess (a held letter left out, a slip, an unknown word) costs nothing.
- **Practice vs bots.** The same page runs the machine in the browser with a random practice word, the player's own number and the other finalists as stand-ins who play like people. It counts for nothing; starts and results are noted for the GM (`POST /api/hundred/practice`).
- **The GM.** A Game 7 panel on top of the console: set the password and clue (8 letters, checked against the word list, "save it anyway" allowed), change them until the start, start, every finalist's run burn by burn (with where Wick's traps caught them), what the count would do now, the practice log, the game log, the tester seat (`/hundred/?tester=1`), and Run the count. The count sends everyone but the winner out (`out = 7`); on a tie the tied stay in for a tiebreaker.
- **The estate.** `hall.hundred` (this player's own stage). The arena attendant, the menu (the final, and The Hundred against bots) and the bell lead to `/hundred/`. A run left halfway is picked up where it was; after the count the page shows the real count to everyone.
- **Files.** The Game 7 section of `src/worker.js`; `public/hundred/` (`index.html`, `engine.js`, `dict.js`, `art.js`, `players.js`, `game.js`, `game.css`, `coin.webp`, `rules.pdf`); console and estate hooks in `public/host.*` and `public/app.js`.
- **Tests.** `tests/hundred_api.mjs` (four finalists by API: set-up checks, a greedy opener, a modest opener, a wrong guess, one who never begins, cheating at every step, every response audited for the password and the machine's insides, the tester seat, the count and the outs; 47 checks).

## Game 4: Ten Doors, 6 Dec 2026

- **The game.** Ten rows of doors (3, 4, 3, 4...), then the Last Door, where the GameMaster waits. Everyone starts with 10 game coins and plays alone, in their own time. Behind each door is a game; the colour says how risky it is (gold and green safe, blue a gamble, red high risk, grey a surprise). Coin Flip, High or Low, Trap Tiles, Find the Ace, Lock Puzzle, Last Stick, Crowd Guess, Five Boxes, Safe Room, two Shops, four Mystery doors. At the Last Door everyone bids in secret for a key worth 15 and pays half their bid. The three richest keep +5, +3 and +1 real coins; everyone else returns what they won; the two poorest are out.
- **The server decides everything.** The rules are in `src/doors.js`, which is not in `public/` and is never sent to a page. Every flip, card, tile, box, puzzle and Butler's move is rolled on the server (`crypto.getRandomValues`) at the moment it happens. A room is kept as `st` (what the player has seen so far: sent to their page) and `sec` (the trap, the cards still face down, the lock's answer: never sent, thrown away when the room is done). Each lock puzzle is made fresh for that player as the door opens, so nobody can learn it from a player who came before; its clock is the server's.
- **One move at a time.** `GET /api/doors` (the player's view) and `POST /api/doors/act { a, ..., q }`. `q` counts the moves the server has taken from that player: a move sent twice (a lost answer, a second tap, a second open page) is refused as out of step and the page is shown how things stand, so nothing is ever played twice. The page (`/doors.html`, `public/doors/`) only draws what the server answers and can be closed at any point: the room goes on from where it stood.
- **What a page may know.** `public/doors/rules.js` is the public part of the rules (the words on the doors, prices, pay tables). The Whisperer's secrets, how the Banker lies, how the Butler plays, the puzzle maker and the House are server-only; a secret is sent only to the player who paid for it.
- **Rivals and ghosts.** A player's rival is whoever began just before them (+3 for finishing richer); the first to begin has the House, a computer whose climb is played on the server at the start. In a corridor a player may see one earlier player walk through a door. Nobody's coins are shown before the count.
- **The GM.** A Game 4 panel on top of the console: Start (deals in everyone still in the game), every player's door, coins, items, path and bid, what the count would do right now, a reminder to copy, and Run the count. Whoever has not bid at the Last Door when the count runs ranks below everyone who has. Level on coins: the lower bid ranks higher, then more coins in the estate, then whoever finished first. A Start can be taken back only while nobody has begun.
- **The estate.** `hall.doors` (this player's own stage, nobody else's). The ribbon, the menu, the bell and the arena attendant all lead to Ten Doors. After the count a player who played is taken to the result once (heard key `doors4end`) before the estate tells them anything; a player who went out then leaves last words as usual (`out` = 4).
- **Files.** `src/doors.js`, the Game 4 section of `src/worker.js`, `public/doors.html`, `public/doors/` (`rules.js`, `art.js`, `play.js`, `doors.css`), `public/art/doors/`; console and estate hooks in `public/host.*` and `public/app.js`.
- **Tests.** `doors_rules.mjs` (the public rules match the server's, and no public file holds a secret), `doors_api.mjs` (ten players through every room by API, cheating tried at every step, the count, prizes and eliminations; every response audited for hidden data), `doors_browser.mjs` (a whole game through the page; `RELOAD=all` closes and reopens the page in every room), `doors_net.mjs` (two open pages, a lost answer, no connection), `doors_end_estate.mjs` (from the estate to the count and back), `doors_estate.mjs`, with `doors_setup.mjs`, `doors_new.mjs`, `doors_fill.mjs`, `doors_console_shot.mjs` as helpers.

## The Laser Vault: three vaults a day and a bonus, 5 Dec 2026

- **Three vaults, each bigger.** 5×5 with 3 mirrors, then 6×6 with 4, then 8×8 with 7. Played in order, one try each; a player moves on whether the crack was right or wrong. The same three vaults for every player all day, each dealt on the server from the puzzle's seed and per vault (`laserVault(day, lv)`), its mirrors kept back until that player's try at it is spent.
- **Bigger payouts.** 5×5: 3 coins at 5 shots or fewer, 2 at 7, then 1. 6×6: 5 at 7, 3 at 9, 2 at 11, then 1. 8×8: 8 at 11, 5 at 13, 3 at 15, then 1. Crack all three: +5. Best day 21 coins; firing every laser in all three and cracking them pays 8. Shot counts tuned by SAT solver (perfect play: about 5, 7 and 11; firing everything: 10, 12, 16).
- **On screen.** A strip along the top shows the three vaults (cracked with coins, missed, in play, locked) and the bonus, which greys out after a miss. Each vault ends with a button to the next. The last shows all three, the bonus and the day's total. A finished vault can be tapped to see its reveal again. Before the last try the sheet shows the bonus at stake.
- **How it works.** Two new film scenes: three vaults growing with their best pay and the "+5 crack all three" bonus, then the coin ladder of the vault about to be played. New heard key `laser-film3`, so every player sees the new film once.
- **Server.** State per player and day under `laser3:` (`{ at, runs, bonus }`); `/api/puzzle/laser` and `/api/puzzle/crack` take the vault number `lv` and refuse any vault but the one in play. The day counts as solved, with the "solved" notice to everyone, only when all three are cracked. The GM's table reads like "5×5 +3 in 4 · 6×6 ✗ after 9 · 8×8 +5 in 13".

## The Laser Vault replaces The Forger, 5 Dec 2026

- **The puzzle.** An 8 by 8 vault hides 7 mirrors ("/" or "\\") in smoke. Tap any of the 32 brass turrets round the edge: its laser goes into the smoke and comes out somewhere, and both ends are numbered. Tap tiles to place mirrors (tap again to turn, again to lift). Each shot chip shows ✓ when the player's mirrors explain it. With 7 down, one try to crack it. Right if the mirrors send every laser where the real ones do, so layouts nobody could tell apart both count.
- **The same vault for everyone, all day.** Dealt on the server from the puzzle's seed (`laserVault`) and never sent to a player until their try is spent. A laser already seen from either end is not charged again, so firing every turret costs exactly 16 shots.
- **Coins by shots, right answer only.** 11 or fewer: 5. 13: 3. 15: 2. 16: 1. Tuned with a SAT solver over random vaults: a perfect reasoner needs 10 to 13 shots (median 11). A wrong crack pays nothing.
- **Shown, not told.** The vault fills the screen edge to edge. A short film on a 4 by 4 vault plays once by itself (heard key `laser-film`) and again from "How it works". A tapping hand points to the first turret and the first tile.
- **The GM.** "Start The Laser Vault now" replaces "Start The Forger now". It rings every player's bell, and the notice now names the puzzle ("The Laser Vault has started"). The Rooms table shows each player's shots and result. The Forger's code stays for past days.
- **Files.** `public/laser.js` (rules, shared by the worker), `public/laserui.js`, `public/laser.css`, `public/art/laser/smoke.webp`; test `tests/laser_browser.mjs`.

## Game 3 verdicts: who lied, 5 Dec 2026

- **Who lied.** The four team chats were read against every round. Liars: P3 (said blue paid 4; it paid 8), P5 (said put 2 in; put 1), P6 (said red paid 10; it paid 15), P8 (understated both greens, then said red came up empty after opening blue, finding 4 and keeping all) and P1 (said blue paid 2; it paid 3). Everyone else's reports matched: P16, P7, P13, P9, P15, P2 and P12 told the truth.
- **How it's applied.** `HEIST_MARKS` in the worker fills these in once after the count (`end.marksSeeded`). Marks the GM has already made win, and the console's Lied / Told the truth buttons can still change any of them.

## Front page, ledger pop-up, liars named by the GM, 5 Dec 2026

- **The front page is the invite word again.** Nominations have their own page (`/?nominate`), linked by a quiet "Nominations are open · Nominate someone →" under the word box. That page links back to "Invited? Enter your word". Players' shared `/?nominate` links still work.
- **The ledger pops up.** Each player sees it once by itself: after the ending film, or on arrival if they have already seen the film. A "New" note at the top says it stays beside their messages. Until it is opened, its icon carries a "!".
- **The Heist chip is hidden once the game is over.** The ledger takes its place.
- **Only the GM names liars.** Team chat is free text, so the game cannot tell whether someone said they would keep some. The console's Game 3 panel lists every thief's rounds (found/in/kept) with "Lied" and "Told the truth" buttons; this works once the count has run. The ledger shows only those marks: Liar (told their crew one thing in the team chat and did another) or Told the truth (did what they said, even if that was keeping some). Until there are marks, it says the GM is still reading the chats. `POST /api/host/heist {do: "mark", n, mark: "liar" | "truth" | null}`.
- **The film's board makes no liar claims.** It is now "Who held back", tagged "Gave the most" and "Kept the most".
- **Tests:** `heist_ledger.mjs` (GM marks, pop-up once, chip gone), `heist_film.mjs` (ledger after the ending), `nominate_browser.mjs` (front page and nominations page; each run uses its own address).

## The Heist ledger, beside the messages, 5 Dec 2026

- **The ledger button.** Once The Heist is over, a ledger icon sits beside the messages icon for every player, spectators included. It opens the full ledger.
- **Liars and honest, up top.** "Liar" means kept diamonds from their crew in at least one round; "Honest" means put in everything they found. Both lists come first, liars ordered by how much they kept.
- **Every crew, then every thief.** Each crew shows its bag and how much was kept back. Each thief gets a Liar or Honest badge, their totals (found, put in, kept) and three round tiles (vault, found, a split of in against kept, and a stamp).
- **The money.** Got away, or caught and the bribe they paid, or arrested, or eliminated, plus the coins they took home and any bonus.
- **Filters.** All teams, one team, or "Liars only".
- **Tests:** `tests/heist_ledger.mjs` (17 checks; run after `tests/heist_film.mjs`).

## The Heist: the GM's call, and a clearer ending, 5 Dec 2026

- **The GM can make the call.** While bribes are open, the console lists every caught player (fewest diamonds first) with an "Eliminate P9 · pocket 0" button. One tap, after a confirmation, eliminates that player and pays out as "Close the bribes" does. Unpaid bribes count as 0. `POST /api/host/heist {do: "settle", loser}` accepts only one of the caught players who had to bribe; the result is recorded as `loserBy: "gm"`.
- **The ending film follows it.** Part 2 is titled "The Verdict" ("Who leaves with P8"). It turns out the player's pocket ("P9 had nothing left to bribe with"), drops the bars, stamps OUT, and names both players: "P8 and P9 are eliminated". The estate's card reads "The verdict is in", and The Heist page and the console say "the Game Master's call".
- **The verdict, drawn.** The player walks in under the lamp and turns out their pocket ("P9 had nothing left to bribe with"). Cell bars slam down over them and OUT is stamped.
- **Pay day.** Every survivor's coins are stacked under their face, and the bonus is named ("Bonus to Team A's top givers: P3 +5 · P5 +3 · P6 +1").
- **The truth, round by round.** Each crew gets its own case file: bag and "kept back" totals, then every thief's three rounds as tiles. A tile shows the vault (Safe, Balanced or Risky), what they found, a split bar of what went in the bag against what they kept, and a stamp: All in (green), Kept N (gold), Kept all (red), Empty or No-show. "Kept the most" closes each file.
- **Who told the truth.** A board ranks all twelve, from most honest to whoever kept the biggest share of what they found, with "Most honest" and "Kept the most" tagged. "Every round, in full" still opens every round.
- **Nobody misses part 1.** A part counts as seen only once it plays, so "Later" on its card brings it back next time. Anyone who hasn't watched part 1 when the game ends gets part 1 and then part 2, back to back.
- **Tests:** `tests/heist_film.mjs` (31 checks) pays out through the console button and covers Later and both parts together.

## The Heist's count, as a film, 4 Dec 2026

- **Part 1, "The Count"** plays when the GM runs the count. It opens with a lamp and three typed lines, then the title. Four sacks are weighed in four glass gauges that count up together, and the lightest stops first. A red flash marks where the line falls between escaping and caught. The two crews that escape get their bonus coins, climb into the car and drive off. Sirens follow: the other two crews go into a police lineup and their pockets are emptied, smallest first. The spotlight finds the richest pocket, and that thief is cuffed, stamped OUT and led away. It ends with "Bribe your way out", and a caught player gets a "Pay your bribe" button that opens their bribe on The Heist page.
- **Part 2, "The Bribes"** plays when the GM closes the bribes. A desk lamp clicks on over sealed envelopes, which are opened from the biggest bribe to the smallest. The last two face off to a heartbeat, and the smallest bribe goes behind bars. Next: the two players who leave the estate, then pockets turning into coins. "The truth" shows every thief's three rounds added up, as what went in the bag against what they kept, with "Kept the most" and "Gave the most" marked. It ends with how many players remain and "Every round, in full".
- **Who sees it and when.** In the estate each part opens once by itself on a "Watch" card (the tap also lets the sound play). A player who missed part 1 gets both parts together. Each part is remembered with the things a player has heard. The menu's Heist entry replays it, and The Heist page has "Watch the count". The GM console has "Watch the reveal, as players see it", which a GM can screen-record.
- **How it is built** (`public/heist/reveal.js`, `public/heist/reveal.css`): every picture is a function of one clock, and the sound is synthesised and scheduled on that same clock. That lets Skip jump between parts and lets the whole film be rendered frame by frame. It shows only what `/api/heist` has already told that player, so bribes, the loser, the payouts and every round appear only once the bribes are closed.
- **Tests:** `tests/heist_film.mjs` (24 checks). `tests/heist_live_count.mjs` now closes the rounds once, after all three, as self-paced rounds require.

## Nominations on the front page, 4 Dec 2026

- **The front page** now carries a letter anyone can send, addressed To: The GameMaster, The Crane Estate: "Who deserves a seat?", Someone else or Myself, their (or your) name and email or IG handle, one tap for why (Brilliant, Lies beautifully, Never loses, Reads everyone, Pure chaos, Dangerous) or a line in their own words, and, for someone else, the sender's name if they want. "Submit to GameMaster for review" stamps a wax seal on it. The word box for invited players sits under it, headed "Invited?" (`public/nominate.js`, `public/nominate.css`).
- **The share link** is `/?nominate`: it opens the front page with the letter even for a player who is signed in on that phone (without it, players still walk straight into the game). A player who nominates is credited by their number, with nothing to fill in.
- **The server** (`src/worker.js`): `POST /api/nominate` takes an email or an Instagram handle (a bare handle is stored as @handle) and stores letters in `nominations` (the sender's address only as a salted hash). Bots are dropped quietly (a hidden field filled in, or sealed in under 3 seconds). One address can send ten a day, and the same person only once a day; at most 300 an hour and 10,000 in all.
- **The console**: a Nominations panel under Reviews, with New / Shortlist / Passed / All, who nominated them (a player's number, a signed name, or themselves), "Nominated N times" when several people name the same contact, copy-the-contact, and Shortlist / Pass / Undo (`/api/host/nomination`). Only the host can read them.
- Test: `tests/nominate_browser.mjs`.

## Game 3, The Heist, goes live, 3 Dec 2026

- **The real game** is played at `/heist` (`public/heist.html`, `data-mode="live"`), drawn by the same code as practice (`tools/heist_practice/src_main.js`, built by `build.py` into `public/heist/vault.js`). Every find comes from the server (`/api/heist/open`, `/stash`, `/bribe`); "Tell your crew" posts into the real team chat; the page polls every 8 s and moves on by itself when the GM opens the next round. Before the count a player is only ever sent their own picks. Players who are not on a crew can watch the count. Practice is never switched on inside the live page.
- **The server** (`src/worker.js`): state is one settings record `heist` (`soon` → `open` → `closed` → `bribe` → `done`). The GM runs every step from the console: start, close each round (an unsplit find is kept whole, an unopened vault finds 0), the count (tied bags: the GM sets the order), close the bribes (unpaid = 0) and pay out 3 diamonds to a coin. Bonus and elimination ties go to the player with more coins, then chance. `tests/heist_game.mjs` plays it through.
- **Practice** settles tied bags with a coin flip, shown on the weigh-in; bonus ties follow coins as in the real game.
- **The estate** (`public/app.js`): the first walk into the arena plays a picture explainer once (`heistIntroPlay`, heard key `heist3intro`) that ends on "Practice first". The arena attendant, the Current/Next ribbon, the menu and the bell follow The Heist (`heistStep`). Beside the messages button a chip shows the player's own crew bag and pocket from the real game (and coins won at the end), with a "!" when a round or a bribe is waiting.
- **Retired from the estate**: the Labyrinth's end curtain and final-teams card (no longer played or offered), the race-zone button, the shop's race and trap lines, Game 1's results page behind Current/Next (it now opens The Heist), and Game 1's duel and bet news in the bell. Their tests are in `tests/retired/`.
- **The console** (`public/host.js`): a Game 3 panel on top with the one button for the next step, who has not played this round, every player's every round, the four bags with the projected weigh-in and who would be arrested, a tie resolver, the bribes, payouts, vault statistics and the rules. Game 2's panel is folded into "Archive: Game 2"; the puzzle room, casino, clock tower and treasury into "The rest of the estate".
- Tests: `tests/heist_live_browser.mjs`, `heist_live_count.mjs`, `heist_flip.mjs`, `estate_heist.mjs` (run after `heist_setup.mjs`, from a folder with `puppeteer-core`).

## Game 1 opening, NOT LIVE YET, 25 Nov 2026 (the GM's instructions, done outside this agent)

This is on the local branch `night1-start` and has not been pushed. The GM asked to see mock-ups first.

- **The art agent's Night 1 pictures are in**: `public/art/night1/` (rule pictures, vault states, clue cards, gloves, stamp, car), and `arena-vaults.webp`, `shop-open.webp` and a repainted `hall.webp` in `public/art/rooms/`. `plateOf` in `public/world.js` picks the arena and shop picture. The drawn vault set and the paint-over of the two closed hall doorways are no longer used.
- **A game is announced** (`gamecall` scene in `public/app.js`): when the GM starts it, every player sees an animated "Game 1 / Six Vaults" screen once, wherever they are (`nightCall`), and is sent to the arena.
- **The rules are given only in the arena, by the attendant.** On the first visit the attendant welcomes the player, the view moves to the vaults and they are ringed (`showVaults`), then the eight rule pictures play (`vbrief`, with no Skip the first time). Until then the vaults are not offered, and the game's page and the bell only say to walk to the arena (`briefed`).
- **The vaults are opened from the floor in front of them**: the arena's spot has a `zone` now.
- The play and result screens use the painted vaults, clue cards, glove throws, the OUT stamp and the car.
- On screen it is "Game 1", not "Night 1".
- Before this goes live: unhide the Night 1 panel in the console (it shows only at `/host?night=1`), and move the vault layout out of the repository (`GOLD` in `src/vaults.js`), because the repository can be read by anyone who has its address.

## Pictures for the six keys, GM notices kept, 25 Nov 2026 (the GM's instructions, done outside this agent)

- **The six keys puzzle is drawn, not written.** Each clue is a picture (`keyClueHTML` in `public/app.js`): a dashed arrow for "before", one frame around two keys for "side by side", the same frame struck through for "never side by side", empty circles for the places between two keys, and a strip of six places for first/last and the halves. A few words sit beside each picture. The server data did not change, so the puzzle in play is the same puzzle.
- **Keys are tapped into place** (`bindKeys`): tap a key to put it in the next place, tap a placed key to take it out. The answer box below stays and always matches the slots. The GM wants visual puzzles, not text: keep to that for any new kind.
- **GM notices are kept after they are read.** `hall()` sends `gm: { total, notes }` (the latest three notices and the count). The bell has a "From the GM" section that always shows them, with "All GM notices" opening the notice board. The Menu has a wide "GM notices" tile. Before this, a read notice could only be found through a small link at the foot of the Broadcast page.

## Six keys, who is online, no puzzle shortcut, 25 Nov 2026 (the GM's instructions, done outside this agent)

- **A new kind of puzzle, the six keys** (`keys` in `src/puzzles.js`): six numbered keys, five to seven clues about the order they are used in, exactly one order fits, and no clue is spare. The answer is the six numbers in order. `keyClueFits` and `keyClueText` are exported for the tests.
- **The plain arithmetic kinds are retired.** `TYPES` is now `["code", "keys", "cipher"]`. `sums` and `sequence` stay in the file but are not in the rotation. The GM found them too easy.
- **The second puzzle was replaced while in play**, quietly. A one-time rule in the constructor hands back tries spent on the old one. `no` in the puzzle view is now a mark of the puzzle's content (`puzzleMark`), so an answer from a page still showing a replaced puzzle is refused without spending a try. `day` carries the puzzle's day.
- A keys puzzle also carries `terms: []` and the full clues in `ask`. That is only so a page loaded before this kind existed still shows something. The game shows `data.ask` and `data.lines`.
- **The puzzle cannot be opened from the bell or the pop-up.** The to-do row says "Walk to the puzzle room to solve it." and has no button (`walk` in `todoList`).
- **Who is online**: a count in the top bar (`#top-online`, `drawOnline`), a list in the overlay (`onlineHTML`, with each player's room and a Message button), and a green dot on the Players and Messages pages. No server change: it uses the presence the game already had (`hall.online` and the live `on`/`off` messages). The overlay now holds three panels (`OPENERS`, `panelHTML`, `redrawMenu`).

## Holding the puzzle, 24 Nov 2026, late (the GM's instructions, done outside this agent)

- **The puzzle has its own day** (`puzzleDay` in `src/worker.js`), separate from the calendar day that deals use. While the GM holds it (`puzzle_hold` = "1", `puzzle_held_day`), it does not change at midnight EST. Released, it changes at each midnight from wherever it was (`puzzle_lag`), so the kinds still take turns in order.
- **`POST /api/host/puzzle`**: `{hold: true}`, `{hold: false}` or `{next: true}` (one puzzle forward, now). The console has the switch and the button at the top of Rooms.
- **A game that already had players when this code first ran starts held.** That is a one-time rule in the constructor, because the GM asked that the first puzzle stays until he says so. A new game starts with the daily change.
- Players see "Next puzzle: TBD" on the puzzle page while it is held (`held` and `resetAt: 0` in the puzzle view).
- An answer carries the number of the puzzle it was for (`no`). If the puzzle has changed under the page, the answer is refused without spending a try and the new puzzle is shown.

## The bell, 24 Nov 2026, night (the GM's instructions, done outside this agent)

- **A solved puzzle is news for every other player.** `puzzleAnswer` in `src/worker.js` writes a row to the new `notices` table. `hall()` sends the last thirty (`notices`, newest first, never the player's own), how far the player has read (`noticeMark`, kept in `reads` under the key `notices`) and the player's own standing on today's puzzle (`puzzle`). `POST /api/notices/seen` moves the mark. Removing or resetting a player deletes the news about them.
- **The bell** sits beside Menu in the hall (`#bell-btn`). It opens in the same overlay as the menu (`setMenu(true, "bell")`, `bellHTML` in `public/app.js`): "To do now" (`todoList`: tonight's match, today's puzzle, unread messages, GM notices, broadcasts, deals, each with a button that goes there) and "News". The number on the bell is the things to do plus the unread news.
- **A pop-up** (`showNotice`, `#note`) names the solver when the news arrives, and once for a player who arrives later. Players who can still solve today's puzzle are told "You haven't yet. Try it now." and a tap opens the puzzle. On pages other than the hall it is a plain line of text. It waits while the first-visit question, the narrator's line or a panel is on screen.
- These are notifications inside the game. Nothing is sent to a phone when the game is closed.
- Styles are at the end of `public/play.css`. In the preview, `DP_PREVIEW.solve()` makes another player solve.

## The wall board, 24 Nov 2026, night (the GM's instructions, done outside this agent)

- **The board on the hall's back wall says what is happening now** before the bags open: "Current / Player onboarding" (`drawStatus` in `public/app.js`, `.world-clock b.words` in `public/app.css`). After the bags open it goes back to "Next" and a countdown.
- **No countdown to the bag reveal unless the bags open by themselves.** `hall()` in `src/worker.js` now sends `autoOpen`. With it off, the GM opens the bags by hand, so players see "Next: Bag choice reveal, TBD" (`nowNext`). With it on, they see the countdown to the opening time.
- **The number on a figure's chest is mirrored back with an SVG attribute** (`setWalking`), not CSS. Safari on iPhone drew the CSS mirror of SVG text beside the figure when it faced left. Do not put `transform-box` or a CSS `transform` on `.sprite .num` again.
- The phone top bar has room under the clock.

## Play or resign, 24 Nov 2026, night (the GM's instructions, done outside this agent)

- **The first time a player stands in the hall they are asked once**: "Will you play?" with "Confirm. I'll play." and "Resign my spot and spectate instead" (`drawCommit` in `public/app.js`, `commit` in `src/worker.js`, `needsCommit` on the hall). Resigning asks once more before it is final.
- **A resigned player is a spectator**: `out` is -1. They keep their figure, greyed, and can walk and read; they cannot message players, broadcast, solve or play. They take no bag money and are left out of the Bag 2 split.
- The console marks each player Confirmed, Not confirmed yet, or Resigned. Removing a resigned invitation frees the place and the number.

## One address and a word for each player, 24 Nov 2026, night (the GM's instructions, done outside this agent)

- **Personal links are gone.** Everyone opens the same address. The front page (`none` scene) asks for the player's word: five random letters, made by the server (`newWord`, `claim` in `src/worker.js`). A right word sets the seat cookie on that device.
- `/i/<token>` now only redirects to the front page and sets nothing.
- **Guess limits**: five wrong words from one address lock that address for fifteen minutes; forty wrong words from everywhere in one hour shut the door for the rest of that hour. The console shows the count.
- **The console** lists each player's word, copies a ready invitation (address plus word), and can give a player a new word, which also signs them out everywhere.
- `/?switch=1` shows the front page on a device that already holds a seat. `/?demo=word` previews the front page.
- Existing invitations were each given a word when this version started.

## One puzzle for all, result screens, game clock, 24 Nov 2026, night (the GM's instructions, done outside this agent)

- **Every player gets the same puzzle each day.** The kinds take turns from the first day: code, sums, cipher, sequence (`puzzleFor` in `src/worker.js`). One puzzle a day, three tries; the server refuses anything more.
- **The game's day runs midnight to midnight EST** (`GAME_DAY_STARTS_UTC_MS`), no longer from the bag-opening time of day.
- **Puzzle solved / Puzzle failed** screens (`pzResult` in `public/app.js`, styles at the end of `app.css`). The coin is in the balance at once.
- **A game clock on Eastern time** sits at the top right of the room view (`#top-clock`, `gameTime`).
- **The status ribbon** reads Current / Next: "Player onboarding", then "Bag choice reveal" with a countdown, or TBD when no time is set.
- **The live board shows all sixteen places**: faces for players in the house (faded when away), silhouettes on the hall's marks for places not yet taken.

## Live board and hardening, 24 Nov 2026, night (done outside this agent)

- **The GM's live board** is the first panel of the host console: every room from above with each player's face where they stand, gold ring if connected. Data comes from `/api/host/activity` (`board`), host only. `host.html` now loads `world.js` for the room sizes.
- **Security headers**: a Content-Security-Policy that allows scripts only from the site itself, plus no-sniff, no-frame and no-referrer. In `public/_headers` for static files and `SECURITY_HEADERS` in `src/worker.js` for invitation links. **No inline `<script>` and no `on...=` attributes may be added to any page**: they will not run.
- **Wrong passphrases lock out the address they came from** for fifteen minutes after five tries, not the whole console.
- **The preview's vault contents and clues are sample data** and differ from the real ones. The real vault contents were in `public/app.js` as preview data before this change. Never put real answers in anything under `public/`.

## House staff and closed rooms, 24 Nov 2026, evening (the GM's instructions, done outside this agent)

- **House staff** stand in four rooms: a dealer (betting room), an attendant (puzzle room), an attendant (arena) and a shopkeeper (shop). Same avatar art as players, but no number, an ivory name plate, and they never move (`STAFF`, `staffHTML` in `public/app.js`). They speak in a card at the bottom of the screen when a player walks in, and again when tapped.
- **The arena, the shop and the betting room are closed.** No floor mark, no action button; the member of staff says why (`roomOpen`). The arena and shop open by themselves when a night is running. The betting room opens only when the GM ticks the box in the console (`bettingOpen` in `src/worker.js`; the server refuses deals while it is shut).
- **The puzzle attendant** says whether today's puzzle is done and offers it if not.
- **Night 1 is shelved while its art is redrawn.** Its panel in the host console is hidden; `/host?night=1` shows it. Nothing on the player's side names Night 1: the round after the bags is "The first game" until the GM names it.
- **The code puzzle says in words how close each guess was** ("1 digit is right and in the right place") in place of two numbered circles.
- **The preview's host moves left the player's menu.** `window.DP_PREVIEW.openBags()`, `.betting(true)`, `.startNight()` and `.endNight()` do them in preview mode. Real players never had these controls.

## Opening pictures, 24 Nov 2026, later (the GM's instructions, done outside this agent)

- **The number draw is the ring again**: sixteen numbered discs with one large number in the middle that runs with the light and lands on the player's number. The badge picture is no longer used.
- **The sixteen players are silhouettes again** (hatted figures in two rows). Yours turns gold, five fade for elimination, then only yours is left. The card-file picture and the door picture are no longer used.
- "Mr. Crane has set multiple tests" has its own picture: a card with a question mark and a clock, in bold gold line. The identity line shows a ring of sixteen around a question mark.
- **Every opening picture is larger**: `--brief-art` is raised, the envelope is drawn closer in, coin and bags take more of the width. The rules are at the end of `briefing.css`.
- `briefs/002-night1-assets.md` asks the art agent for Night 1 picture files.

## Opening rewrite, 24 Nov 2026 (the GM's instructions, done outside this agent)

- **An unopened envelope is the first screen.** A tap opens the letter (`envelope` scene, styles at the end of `briefing.css`).
- **New letter**: A. Crane's will, signed "—GM". It is the default in `src/worker.js` and `public/shared.js`; both earlier stock letters map to it.
- **The door screen after Accept is gone.** Accept goes straight to the welcome.
- New words: the identity line, the Crane tests after the number draw, "take" a bag (not "seal"), "disguise" (not "agent"), and "Welcome to the Crane Estate" before the tour.
- **Bag 2's slider is gone.** Two lines explain it.
- **The observatory and the dungeon are closed.** The hall has six doors. Their two doorways in the hall plate are painted over in `world.js` (`hallWall`). The rooms' code and the server's routes are still there, unreachable.
- **The now/next ribbon hides after three seconds** and comes back when the state changes. The menu always shows it.
- The preview has no sample messages, broadcasts or notices.
- **The bags open in order**: Bag 1 and its takers, then Bag 2 and its takers, then your coins, then a board of every player's face ranked from most coins to fewest (`takenHTML`, `payoutsHTML`).
- **Night 1 is explained in eight pictures** (`vbrief` scene, `vbTiles`). The Tonight page shows the clock and the clue first, the same pictures small below.
- **Messages and puzzle answers no longer use a form**, so they send inside a sandboxed frame. Send works by button and by Enter.
- The host console no longer shows the dungeon.
- `public/four-wings.html` is removed: it was a sample of the shelved match and players could have opened it on the live site.

## Merge, 24 Nov 2026 (done outside this agent)

This revision's `public/` was merged with the Night 1 work built in parallel. What was added on top of it:

- **Night 1 is Six Vaults, not Four Wings.** `src/vaults.js` holds the rules. `src/worker.js` runs the night: `/api/night`, `/api/night/buy`, `/api/night/open`, `/api/night/seen`, and the host's start, end and reset. Players can be eliminated (`out`).
- `public/app.js`: the `tonight` and `vreveal` scenes, the arena and shop pages for a match night, the match on top of the menu, the clock's night state, "Out" on cards, tiles, figures and stars, and the preview's Night 1 (`Preview: start Night 1`, `Preview: end the night` in the menu). Search for `Six Vaults`.
- `public/world.js`: `setArena(kind)` and `setShop(open)`. `vaultSet()` draws six placeholder doors over the stage. The shop's sign reads Open during a match.
- `public/app.css`: the Night 1 styles are one block at the end of the file.
- `public/host.html`, `public/host.js`, `public/host.css`: the Night 1 panel, the Rooms panel, the coin tool and the send-home button. The invitation editor keeps this revision's `displayLetter` and `briefing.css`.
- The server now sends `canEditFace` with the hall, so "Change my agent" works in the real game and not only in the preview. It is false once the bags open.
- Fixed: the "Sixteen people have a seat in the house" picture rendered as a speck at the left edge (it is also that way in `review/phone/07-sixteen-end.jpg`). `.crowd` was still an eight-column grid. One rule in `public/briefing.css` gives the picture the whole slot.
- `window.DP_PREVIEW = { go, enter }` exists in preview mode only, for review scripts.
- `review/` was left out of the merged folder. It shows Four Wings as Night 1 and predates the merge.

All 203 server checks, the vault and puzzle checks, and three browser walkthroughs (`tests/browser/`) pass on the merged folder.

## Play and review

Run `npm install` followed by `npx wrangler dev`. Open the local address printed by Wrangler. Private invitation links and the GM console at `/host` use the included multiplayer server. The hosted web preview runs the built-in simulation.

| Open | Experience |
| --- | --- |
| `/?demo=letter` | Accept the invitation, draw a number, choose a bag and agent, and tour the house. |
| `/?demo=hall` | Walk the house, open the six menu pages and play a daily puzzle. |
| `/?demo=reveal` | Open the bags, learn your payout and view the ledger. |
| `/?demo=hall&revealed=1` | Open the menu and choose "Preview: start Night 1" to play Six Vaults. |
| `review/index.html` | Browse the nine whole rooms, all agents and 135 paired screen states offline. |
| `art-reference/` | Reference images from the original project. |

## What changed in this revision

- A single ivory letter sits on a dark background. The new letter is addressed to the guest, explains the commitment and stakes, and is signed Gamemaster S. The response deadline and opening time sit beside a prominent gold Accept button. The paper can scroll independently when the GM writes a longer letter.
- The seven-part opening uses a matching set of illustrated spy props. A numbered field badge reveals your identity. A watch, a case file, two cloth bags and a brass coin explain play. The letter, briefing, room tour and rules use new, shorter copy.
- Each of the 24 agents has an original portrait and matching walking figure. All original appearance selections and saved characters work. Before the bags open, a player can change their agent from their own player card.
- The nine rooms have new 2× art with open floors, clear doorway signs and one central activity. All plates are below 150,000 bytes each. Each doorway and its sign identify the exit in the same coordinate system as the walkable ground. The three dungeon cells remain aligned with the server rectangles.
- The menu contains Messages, Ask the GM, Players, Broadcast, Standings and How to play, in that order. GM notices are available inside Broadcast. The Standings page respects the GM's decision about publishing other players' balances and gives tied totals the same rank.
- The HUD, menu and page headers show your balance. A solved puzzle counts immediately. The bag payout stays secret until the bags open. At reveal, the displayed balance combines it with the amount already earned.
- Click or tap the floor, or use arrow keys or WASD to walk. Crossing a door enters the adjoining room. A tap on a sign walks to that actual door. Scenes use a short opacity change, the camera starts already positioned, and adjacent room art begins loading as you approach. There is no destination ripple.
- Artwork, captions and action buttons occupy fixed slots during the briefing. The narrator lays out the whole line once and reveals its characters in place. A visible Continue button can finish a line early. Reduced-motion users receive the full line immediately.

## Files and integration

| Files | Scope |
| --- | --- |
| `public/app.js` | New opening art, action controls and copy, immediate scene mounting, fixed-width narration, the six-item menu, the Standings page, personal wallet and physical room travel. Menu travel, its automated routes and the walking ripple were removed. |
| `public/shared.js` | Invitation template and markup, localized times, and a per-field mapping from former stock defaults. The GM's custom text is retained. |
| `public/avatar.js` | Original modular spies, portraits, full-body walking art, vacant seats and GM mark. Existing part counts, palette values, preset mappings and public function signatures are preserved. |
| `public/art.js`, `public/art/` | Revised letter and briefing art, bags, coins, Four Wings pieces, room plates and local backgrounds. |
| `public/world.js` | Set illustrations, architectural signs and the side-by-side desktop room view, including Standings. Existing walk bounds, obstacles, doors, interactions and game-coordinate values are retained. |
| `public/index.html`, `public/app.css`, `public/briefing.css`, `public/play.css` | Typography, paper, art slots, six-item menu, coin chips, room layouts, focus states and motion. |
| `public/host.js`, `public/host.html` | The editable invitation and its preview use the updated default. |
| `public/card.png`, `public/favicon.svg` | Link-preview invitation and folded-bird mark. |

The Four Wings route uses a sample house, clues and outcomes. The artwork and interface accept match data through `DP_ART.fourWings`. The main game's original Cloudflare server, gameplay rules, stakes, scoring and invitation APIs are preserved.

## Verification

All 166 original multiplayer server checks passed against a fresh local season. All 640 generated puzzle cases passed. Interface regressions cover all eight exits in both directions by floor tap, physical sign tap and keyboard. They also cover the six menu destinations, live wallet updates, coin privacy, shared ranks, banked puzzle coins and delayed room art.

The invitation and the animated welcome and number draw were measured at 320 × 568, 390 × 844, 768 × 1024 and 1920 × 1080. Both invitation decisions fit at every size. Artwork, caption and action slots shifted by zero measured pixels across the welcome and draw. The downloadable gallery includes one 390 × 844 and one 1920 × 1080 browser capture for each of its 135 states.

## The Ladder, server and console (NOT LIVE YET)
- Game 1 is The Ladder: start, seal, close stage, prizes, elimination and undo on the server; console panel; arena shows four cards on a plinth; Ace marked High, 2 marked Low.
- Tests: tests/test_ladder_game.py (whole 16-player game), tests/browser/ladder.mjs (console + phone player).

## Betting room during The Ladder; rules additions (NOT LIVE YET)
- One bet per player on their own final score: 1 to 3 coins, a coin pays 5/4/3/2 in stages 1 to 4, closed in stage 5, exact score only, final. Deals are hidden while a game takes bets. Lit room picture and odds on the wall.
- Rules: "eliminated", walk to the yellow symbol, talk and strike deals.
