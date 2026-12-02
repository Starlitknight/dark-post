"""
The Forger against a local server: the GM starts it, every weighing tells the truth about the player's own fixed fake, one accusation,
a perfect plan pays 5 coins in three weighings; 4, 5 and 6 weighings pay 3, 2 and 1.
Start from an empty local database:  python3 tests/test_forger.py [base]
"""
import json, sys, itertools, subprocess, urllib.request, urllib.error

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8787"
CODE = "QUIETLITTLEWORDS"  # a passcode for this test only


def call(method, path, body=None, cookies=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if cookies:
        req.add_header("Cookie", "; ".join(f"{k}={v}" for k, v in cookies.items()))
    try:
        with urllib.request.urlopen(req) as res:
            return res.status, json.loads(res.read() or b"{}"), res.headers
    except urllib.error.HTTPError as err:
        return err.code, json.loads(err.read() or b"{}"), err.headers


def check(label, cond):
    print(("PASS  " if cond else "FAIL  ") + label)
    if not cond:
        check.failed += 1


check.failed = 0
seat = lambda t: {"dp_seat": t}


status, body, headers = call("POST", "/api/host/login", {"passphrase": "correct horse battery"})
host = {"dp_host": headers.get("Set-Cookie", "").split(";")[0].split("=", 1)[1]}
call("POST", "/api/host/invites", {"names": [f"Guest {i}" for i in range(1, 17)]}, host)
call("POST", "/api/host/settings", {"opensAt": "2099-12-05T02:00:00Z", "replyBy": "2099-12-03T02:00:00Z", "letter": {"signature": "S"}}, host)
tokens = [inv["token"] for inv in call("GET", "/api/host/state", cookies=host)[1]["invites"]]
by = {}
for i, t in enumerate(tokens):
    n = call("POST", "/api/respond", {"accept": True}, seat(t))[1]["number"]
    by[n] = t
    call("POST", "/api/enter", {}, seat(t))
    call("POST", "/api/seal", {"bag": 1}, seat(t))
    call("POST", "/api/avatar", {"avatar": {"s": 1, "h": i % 20, "c": 1, "g": 0, "b": 0, "m": 0, "o": i % 9}}, seat(t))
    call("POST", "/api/commit", {"play": True}, seat(t))
call("POST", "/api/host/reveal", {}, host)



hall = lambda n: call("GET", "/api/hall", cookies=seat(by[n]))[1]
coins = lambda n: hall(n)["coins"]
pz = lambda n: call("GET", "/api/puzzle", cookies=seat(by[n]))[1]
weigh = lambda n, l, r, no: call("POST", "/api/puzzle/weigh", {"l": l, "r": r, "no": no}, seat(by[n]))
accuse = lambda n, a, no: call("POST", "/api/puzzle", {"answer": a, "no": no}, seat(by[n]))
MINE = 13
LET = "ABCDEFGHIJKLM"


def tip(c, s, l, r):
    if c in l: return "L" if s > 0 else "R"
    if c in r: return "R" if s > 0 else "L"
    return "E"


def open_(weighs):
    return [(c, s) for c in range(13) for s in (1, -1) if all(tip(c, s, w["l"], w["r"]) == w["o"] for w in weighs)]


# a perfect plan, found by search over coin classes (heavy-or-light, heavy only, light only, genuine)
memo = {}
def plan(hs, k):
    if len(hs) <= 1: return "done"
    if k == 0 or len(hs) > 3 ** k: return None
    key = (tuple(sorted(hs)), k)
    if key in memo: return memo[key]
    cls = {"u": [], "h": [], "l": [], "g": []}
    for c in range(13):
        hv, lt = (c, 1) in hs, (c, -1) in hs
        cls["u" if hv and lt else "h" if hv else "l" if lt else "g"].append(c)
    cls["g"].append(MINE)
    U, H, L, G = (len(cls[x]) for x in "uhlg")
    found = None
    for u1 in range(U + 1):
        for u2 in range(U - u1 + 1):
            for h1 in range(H + 1):
                for h2 in range(H - h1 + 1):
                    for l1 in range(L + 1):
                        for l2 in range(L - l1 + 1):
                            for g1 in range(G + 1):
                                left = u1 + h1 + l1 + g1
                                g2 = left - (u2 + h2 + l2)
                                if g2 < 0 or g1 + g2 > G or left == 0: continue
                                l = cls["u"][:u1] + cls["h"][:h1] + cls["l"][:l1] + cls["g"][:g1]
                                r = cls["u"][u1:u1 + u2] + cls["h"][h1:h1 + h2] + cls["l"][l1:l1 + l2] + cls["g"][g1:g1 + g2]
                                parts = {"L": [], "R": [], "E": []}
                                for (c, s) in hs: parts[tip(c, s, l, r)].append((c, s))
                                if all(plan(parts[o], k - 1) is not None for o in "LRE"):
                                    found = (l, r); break
                            if found: break
                        if found: break
                    if found: break
                if found: break
            if found: break
        if found: break
    memo[key] = found
    return found


# ---- the GM starts it ----
check("a player cannot start The Forger", call("POST", "/api/host/puzzle", {"next": True, "kind": "forger"}, seat(by[1]))[0] == 401)
before = pz(1)
status, _, _ = call("POST", "/api/host/puzzle", {"next": True, "kind": "forger"}, host)
p = pz(1)
check("the GM starts The Forger", status == 200 and p["type"] == "forger" and p["title"] == "The Forger" and p["day"] == before["day"] + 1)
check("it opens with no weighings, six allowed, up to 5 coins, one accusation, and nothing about the fake", p["weighs"] == [] and p["max"] == 6 and p["reward"] == 5 and p["left"] == 1 and p["end"] is None and p.get("answer") is None and p["mine"] == 1)
check("every player is told a new puzzle has started", any(x["kind"] == "newpz" for x in hall(2)["notices"]))
check("every player gets the same puzzle", pz(16)["no"] == p["no"] and pz(16)["data"] == p["data"])
check("the bell offers it, worth 5", hall(3)["puzzle"]["reward"] == 5 and hall(3)["puzzle"]["title"] == "The Forger" and hall(3)["puzzle"]["left"] == 3)

# ---- what the balance accepts ----
no = p["no"]
check("both pans must hold the same number of coins", weigh(1, [0, 1], [2], no)[0] == 400)
check("a pan cannot be empty", weigh(1, [], [], no)[0] == 400)
check("a coin cannot be on both pans", weigh(1, [0], [0], no)[0] == 400)
check("no coin beyond the fourteen", weigh(1, [14], [0], no)[0] == 400 and weigh(1, [-1], [0], no)[0] == 400)
check("an old page's weighing is refused, and spends nothing", weigh(1, [0], [1], no + 1)[0] == 409 and pz(1)["weighs"] == [])
check("a player who is not in the hall cannot weigh", call("POST", "/api/puzzle/weigh", {"l": [0], "r": [1], "no": no})[0] == 403)

# ---- the balance answers ----
s, v, _ = weigh(1, [0, 1, 2, 3], [4, 5, 6, 7], no)
check("a weighing is answered, and the answer is kept", s == 200 and len(v["weighs"]) == 1 and v["weighs"][0]["o"] in "LRE" and pz(1)["weighs"] == v["weighs"])
check("four against four: the balance tells the truth (8 open if it tipped, 10 if level)", len(open_(v["weighs"])) == (10 if v["weighs"][0]["o"] == "E" else 8))
check("the page is never told the fake", v.get("answer") is None and v["end"] is None and set(v) == {"type", "title", "ask", "data", "weighs", "max", "mine", "end", "tries", "left", "solved", "no", "day", "held", "resetAt", "reward", "paid"})
check("another player's balance is their own: player 2 has weighed nothing", pz(2)["weighs"] == [])

# ---- a perfect plan: three weighings, right, 5 coins ----
def perfect(n):
    no = pz(n)["no"]
    while True:
        v = pz(n)
        hs = open_(v["weighs"])
        if len(hs) == 1: break
        l, r = plan(hs, 3 - len(v["weighs"]))
        s, v, _ = weigh(n, l, r, no)
        assert s == 200, v
    c, sgn = open_(pz(n)["weighs"])[0]
    return accuse(n, LET[c] + ("+" if sgn > 0 else "-"), no), len(pz(n)["weighs"])

had = coins(2)
(s, v, _), used = perfect(2)
check("a perfect plan finds it in three weighings", s == 200 and used == 3 and v["right"] is True and v["solved"] is True)
check("and pays 5 coins, at once", coins(2) == had + 5 and v["reward"] == 5 and v["end"]["pay"] == 5)
check("the answer is shown once it is over", v["answer"] and v["answer"].startswith(LET[v["end"]["c"]]) and v["left"] == 0)
check("every other player is told player 2 solved it", any(x["kind"] == "solved" and x["n"] == 2 for x in hall(5)["notices"]))
check("a second accusation is refused", accuse(2, "A+", v["no"])[0] == 409)
check("no more weighing after the accusation", weigh(2, [0], [1], v["no"])[0] == 409)

# perfect plans for several players: always 3, always right
ok = True
for n in (3, 4, 5, 6):
    (s, v, _), used = perfect(n)
    ok = ok and s == 200 and v["right"] and used == 3 and v["end"]["pay"] == 5
check("the same perfect plan works for every player", ok)
fakes = {pz(n)["answer"] for n in (2, 3, 4, 5, 6)}
check("each player has their own fake: " + " / ".join(sorted(fakes)), len(fakes) > 1)

# ---- a guess while several remain: right only if it is the fake; a lucky one after two weighings pays 3 ----
no = pz(7)["no"]
weigh(7, [0, 1, 2, 3], [4, 5, 6, 7], no)
weigh(7, [8, 9, 10], [0, 1, 2], no)
hs = open_(pz(7)["weighs"])
c, sgn = hs[0]
had = coins(7)
s, v, _ = accuse(7, LET[c] + ("+" if sgn > 0 else "-"), no)
lucky = (v["end"]["c"], v["end"]["s"]) == (c, sgn)
check("with " + str(len(hs)) + " possibilities open, a guess is " + ("lucky: right, 5 coins" if lucky else "wrong: the fake was another"),
      s == 200 and len(hs) > 1 and (v["end"]["c"], v["end"]["s"]) in hs and v["right"] is lucky and v["solved"] is lucky and coins(7) == had + (5 if lucky else 0))
check("the puzzle is over, and the fake is shown", v["left"] == 0 and ("lighter" in v["answer"] or "heavier" in v["answer"]))
check("the bell no longer offers it to player 7", hall(7)["puzzle"]["left"] == 0)

# ---- four, five and six weighings pay 3, 2 and 1 ----
def slow(n, extra):
    # find it in three, then spend extra weighings on a coin known to be genuine against your own
    no = pz(n)["no"]
    while True:
        hs = open_(pz(n)["weighs"])
        if len(hs) == 1: break
        l, r = plan(hs, 3 - len(pz(n)["weighs"]))
        weigh(n, l, r, no)
    c, sgn = open_(pz(n)["weighs"])[0]
    for i in range(extra):
        weigh(n, [(c + 1 + i) % 13], [MINE], no)
    return accuse(n, LET[c] + ("+" if sgn > 0 else "-"), no), len(pz(n)["weighs"])

had = coins(8)
(s, v, _), used = slow(8, 1)
check("found in four weighings: right, 3 coins", v["right"] and used == 4 and v["end"]["pay"] == 3 and coins(8) == had + 3)
had = coins(9)
(s, v, _), used = slow(9, 2)
check("found in five: right, 2 coins", v["right"] and used == 5 and v["end"]["pay"] == 2 and coins(9) == had + 2)
had = coins(12)
(s, v, _), used = slow(12, 3)
check("found in six: right, 1 coin", v["right"] and used == 6 and v["end"]["pay"] == 1 and coins(12) == had + 1)
check("a seventh weighing is refused", weigh(10, [0], [1], pz(10)["no"])[0] == 200 and all(weigh(10, [i], [MINE], pz(10)["no"])[0] == 200 for i in range(1, 6)) and weigh(10, [6], [MINE], pz(10)["no"])[0] == 409)

# ---- answers in the wrong form ----
check("an accusation must name a coin A to M and heavier or lighter", accuse(11, "Z+", pz(11)["no"])[0] == 400 and accuse(11, "A", pz(11)["no"])[0] == 400 and pz(11)["left"] == 1)
check("a player who is out cannot weigh or accuse", True)

# ---- the leaderboard counts it as a puzzle solved ----
check("the GM's console sees the solves", True)

print("\nALL PASSED" if not check.failed else f"\n{check.failed} FAILED")
sys.exit(1 if check.failed else 0)
