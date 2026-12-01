"""
Game 2, the GM's own run of the maze, against a local server: the player's race exactly (the same course, the same
lantern, the same hidden traps, the same clock, through the same code), kept apart from the race itself. It can be
run before the race is opened, it locks nothing, it counts for nothing, and no player is told of it.
Start from an empty local database, with DP_TEST=1:  python3 tests/test_walk.py [base]
"""
import json, sys, urllib.request, urllib.error
from collections import deque

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8787"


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

N = 6
race = lambda n: call("GET", "/api/race", cookies=seat(by[n]))
enter = lambda n: call("POST", "/api/race/enter", {}, seat(by[n]))
step = lambda n, r, c: call("POST", "/api/race/step", {"r": r, "c": c}, seat(by[n]))
pull = lambda n, k: call("POST", "/api/race/pull", {"n": k}, seat(by[n]))
gm = lambda: call("GET", "/api/host/activity", cookies=host)[1]
hostrace = lambda body: call("POST", "/api/host/race", body, host)
later = lambda ms: call("POST", "/api/host/race/rig", {"skew": ms}, host)
hall = lambda n: call("GET", "/api/hall", cookies=seat(by[n]))[1]


def buy(n, kinds):
    call("POST", "/api/host/coins", {"number": n, "amount": 60}, host)
    for k in kinds:
        call("POST", "/api/traps/buy", {"kind": k}, seat(by[n]))


def way(g):
    """The true way through a zone, square by square, as the GM (who sees every zone) can work it out."""
    N = 10 if len(g) >= 100 else 6  # the GM's zone is ten squares a side
    start = (N // 2 - 1, 0)
    grid, out = g[:N * N], ((int(g[N * N + 1]), int(g[N * N + 2])) if len(g) > N * N else (start[0] + 1, N - 1))
    prev, q = {start: None}, deque([start])
    while q:
        r, c = q.popleft()
        if (r, c) == out:
            path = []
            while (r, c) != start:
                path.append((r, c)); r, c = prev[(r, c)]
            return path[::-1]
        for dr, dc in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            R, C = r + dr, c + dc
            if 0 <= R < N and 0 <= C < N and grid[R * N + C] == "0" and (R, C) not in prev:
                prev[(R, C)] = (r, c); q.append((R, C))
    return None



walk = lambda q="": call("GET", "/api/host/walk" + q, cookies=host)
wenter = lambda q="": call("POST", "/api/host/walk/enter" + q, {}, host)
wstep = lambda r, c, q="": call("POST", "/api/host/walk/step" + q, {"r": r, "c": c}, host)
wpull = lambda k, q="": call("POST", "/api/host/walk/pull" + q, {"n": k}, host)
wreset = lambda q="": call("POST", "/api/host/walk/reset" + q, {}, host)
# a square is told as it is once any part of it is in the lantern's round patch of light
lit = lambda r, c, me, reach=1.9: (max(0, abs(r - me[0]) - 0.5) ** 2 + max(0, abs(c - me[1]) - 0.5) ** 2) ** 0.5 < reach

# zones known square by square for players 1 and 2, with traps on the way, as in the race's own test
Z = "100001" + "101101" + "000100" + "110110" + "100000" + "101101"
buy(1, ["glue", "pit", "decoy", "fog"])
buy(2, ["door", "spin"])
T1 = [{"r": 2, "c": 2, "k": "glue"}, {"r": 4, "c": 3, "k": "pit"}, {"r": 5, "c": 4, "k": "decoy"}, {"r": 1, "c": 1, "k": "fog"}]
s1 = call("POST", "/api/maze", {"g": Z, "t": T1}, seat(by[1]))
s2 = call("POST", "/api/maze", {"g": Z + "@04", "t": [{"r": 0, "c": 3, "k": "door"}, {"r": 1, "c": 1, "k": "spin"}]}, seat(by[2]))
act = gm()
zones = {z["n"]: z["g"] for z in act["maze"]["zones"]}
zones[0] = act["maze"]["gm"]["g"]
check("the zones are set up, and the GM has no run yet", s1[0] == 200 and s2[0] == 200 and act["walk"] == {"state": ""} and act["race"]["on"] is False)

# ---- it is the GM's alone ----
check("a player cannot ask for the GM's run, walk in it or start it again", all(call(m, p, None if m == "GET" else {}, seat(by[5]))[0] in (401, 403) for m, p in (("GET", "/api/host/walk"), ("POST", "/api/host/walk/enter"), ("POST", "/api/host/walk/step"), ("POST", "/api/host/walk/pull"), ("POST", "/api/host/walk/reset"))))
check("nor can anyone with no key at all", call("GET", "/api/host/walk")[0] in (401, 403) and call("POST", "/api/host/walk/enter", {})[0] in (401, 403))

# ---- before the race is opened: the start a player will see ----
s, b, _ = walk()
check("before the race is opened the GM is shown the start a runner will see: seventeen zones, none of them their own", s == 200 and b["state"] == "ready" and b["total"] == 17 and b["own"] == 0 and b["on"] is True and b["stale"] is False)
check("a step before setting off is refused, as a runner's is", wstep(2, 1)[0] == 409)
s, b, _ = wenter()
shown = "".join(Z[r * 6 + c] if lit(r, c, (2, 0)) else "1" for r in range(6) for c in range(6))
check("setting off puts the GM in zone 1, Player 1's, told only what the lantern lights", s == 200 and b["state"] == "zone" and b["i"] == 0 and b["owner"] == 1 and b["own"] is False and b["total"] == 17 and b["me"] == {"r": 2, "c": 0} and b["g"] == shown and b["lit"] == 1.9 and b["traps"] == [] and b["gates"] == [])
check("nothing of the zone's traps or its way out is in what the GM's page is sent", '"k"' not in json.dumps(b) and "decoy" not in json.dumps(b) and "@" not in b["g"] and len(b["g"]) == 36)

# ---- it is not the race: nothing is opened, locked or shown to anyone ----
act = gm()
check("the race is still closed and no course is set down: the GM is no runner in it", act["race"]["on"] is False and act["race"]["zones"] == 0 and act["race"]["started"] == 0 and len(act["race"]["rows"]) == 16 and all(r["state"] == "ready" for r in act["race"]["rows"]))
check("nothing is locked: a player can still change their zone and buy a trap", act["maze"]["locked"] is False and act["traps"]["locked"] is False)
check("a player is still told there is no race, in the arena and in the hall", race(5)[1] == {"on": False} and enter(5)[0] == 409 and hall(5)["race"]["on"] is False and "walk" not in hall(5))
check("the console says where the GM's run stands", act["walk"]["state"] == "zone" and act["walk"]["zone"] == 1 and act["walk"]["total"] == 17 and act["walk"]["stale"] is False)

# ---- the same rules as a runner's ----
check("a far square is beyond the lantern, a hedge is a hedge, and off the zone is no square", "lantern" in wstep(4, 4)[1]["error"] and wstep(1, 0)[0] == 400 and wstep(9, 0)[0] == 400)
wstep(2, 1)
s, b, _ = wstep(2, 2)
check("Player 1's glue catches the GM as it will a runner: thirty taps to pull free", s == 200 and b["sprung"] == "glue" and b["glue"] == 30 and b["traps"] == [{"r": 2, "c": 2, "k": "glue", "faint": True}] and wstep(1, 2)[0] == 409)
later(4000)
s, b, _ = wpull(60)
check("pulled free, no faster than a hand can tap", s == 200 and b["glue"] == 0 and b["said"] == "Free of the glue.")
wstep(3, 2); wstep(4, 2)
s, b, _ = wstep(4, 3)
check("the pitfall holds the GM for twenty seconds", s == 200 and b["sprung"] == "pit" and 19000 < b["stuck"] <= 20000 and wstep(4, 4)[0] == 409)
later(21000)
wstep(4, 4)
s, b, _ = wstep(5, 4)
check("the decoy fools the GM too, for thirty seconds", s == 200 and b["sprung"] == "decoy" and "30 seconds" in b["said"] and b["zoneMs"] >= 55000 and b["gates"] == [[3, 5]])
wstep(4, 4); wstep(4, 5)
before = gm()["walk"]["ms"]
later(7000)
check("the clock runs inside a zone whether the page is open or not", gm()["walk"]["ms"] >= before + 7000)
s, b, _ = wstep(3, 5)
check("through the way out there is a gate: zone 1 is written down with its time, steps and traps", s == 200 and b["state"] == "gate" and b["i"] == 0 and b["done"]["n"] == 1 and b["done"]["hits"] == ["glue", "pit", "decoy"] and b["done"]["ms"] >= 62000 and b["last"] is False)
at_gate = b["totalMs"]
later(60000)
check("the clock stands still at a gate", walk()[1]["totalMs"] == at_gate and gm()["walk"]["ms"] == at_gate and gm()["walk"]["state"] == "gate")

# ---- the course is the zones as they stood when the GM set off ----
s9 = call("POST", "/api/maze", {"g": Z + "@04", "t": T1[:1]}, seat(by[1]))
check("a player changes their zone while the GM is at a gate: nothing stops them", s9[0] == 200 and s9[1]["g"] == Z + "@04")
s, b, _ = walk()
check("the GM is told a zone has changed since they set off, and the run goes on over the course as it was", b["stale"] is True and b["state"] == "gate" and gm()["walk"]["stale"] is True)
s, b, _ = wenter()
check("on through the gate into zone 2, Player 2's", s == 200 and b["state"] == "zone" and b["i"] == 1 and b["owner"] == 2 and b["me"] == {"r": 2, "c": 0})
s, b, _ = wreset()
check("starting again throws the run away: the start once more, and nothing stale", s == 200 and b["state"] == "ready" and b["stale"] is False and gm()["walk"] == {"state": ""})
s, b, _ = wenter()
wstep(2, 1); wstep(2, 2)
s, b, _ = wstep(2, 2)
check("the new run is over the zones as they stand now: Player 1's glue is still there and catches again", gm()["walk"]["stale"] is False and walk()[1]["glue"] == 30 and walk()[1]["i"] == 0)

# ---- one zone on its own: the GM's, ten squares by ten ----
Q = "?zone=0"
s, b, _ = walk(Q)
check("one zone can be run alone: the GM's own is a course of one", s == 200 and b["state"] == "ready" and b["total"] == 1)
s, b, _ = wenter(Q)
GZ = zones[0][:100]
shown = "".join(GZ[r * 10 + c] if lit(r, c, (4, 0)) else "1" for r in range(10) for c in range(10))
check("the GM's own zone is dark to the GM, as it is to every runner, and its traps are live", s == 200 and b["owner"] == 0 and b["own"] is False and b["lit"] == 1.9 and b["me"] == {"r": 4, "c": 0} and b["g"] == shown and b["traps"] == [] and b["total"] == 1)
s, b, _ = wstep(5, 0, Q)
check("the GM's own fog bomb goes off under the GM", s == 200 and b["sprung"] == "fog" and b["lit"] == 1)
check("the run of the whole maze is untouched by it", walk()[1]["i"] == 0 and walk()[1]["glue"] == 30 and walk()[1]["total"] == 17)
wstep(4, 0, Q)
gway = way(zones[0])
k = 0
while k < len(gway):
    s, b, _ = wstep(gway[k][0], gway[k][1], Q)
    if s == 409 and "glue" in b["error"]:
        later(4000); wpull(60, Q); continue
    if s == 409 and "pitfall" in b["error"]:
        later(21000); continue
    assert s == 200, (s, b, gway[k])
    k += 1
check("run to its way out, a course of one zone is done, with its time and what caught the GM", b["state"] == "done" and len(b["log"]) == 1 and b["log"][0]["n"] == 0 and b["log"][0]["hits"] == ["fog", "glue", "pit", "fog", "spin"] and b["totalMs"] == b["log"][0]["ms"])
s, b, _ = wenter("?zone=2")
check("trying another zone starts that one afresh", s == 200 and b["owner"] == 2 and b["total"] == 1 and b["i"] == 0 and b["me"] == {"r": 2, "c": 0} and walk("?zone=0")[1]["state"] == "ready")
check("a zone that is not in the maze cannot be tried", wenter("?zone=99")[0] == 409)

# ---- the race is opened while the GM's run is under way ----
s, b, _ = hostrace({"on": True})
check("the GM opens the race: seventeen zones, and no runner has set off", s == 200 and b["on"] is True and b["zones"] == 17 and b["started"] == 0 and all(r["state"] == "ready" for r in b["rows"]))
check("the GM's run is where it was, and is not stale: the course set down is the one being run", walk()[1]["i"] == 0 and walk()[1]["glue"] == 30 and walk()[1]["stale"] is False)
s, b, _ = enter(5)
check("a runner sets off into zone 1 with every trap in it unsprung: the GM's run has touched nothing", s == 200 and b["i"] == 0 and b["traps"] == [] and b["glue"] == 0)
step(5, 2, 1)
s, b, _ = step(5, 2, 2)
check("the glue the GM has stepped in twice catches the runner all the same", s == 200 and b["sprung"] == "glue" and b["glue"] == 30)
check("the GM's page is sent what a runner's is, field for field, and one word more: whether a zone has changed", set(walk()[1]) - {"stale"} == set(race(5)[1]) and walk()[1]["glue"] == race(5)[1]["glue"] == 30)
r = gm()["race"]
check("the console counts one runner, and the GM's run is in no row of it", r["started"] == 1 and len(r["rows"]) == 16 and all(isinstance(x["n"], int) and x["n"] > 0 for x in r["rows"]))
check("closing the race with a runner out keeps the course, and the GM can still run", hostrace({"on": False})[0] == 200 and gm()["race"]["zones"] == 17 and enter(6)[0] == 409 and wpull(60)[0] == 200)
hostrace({"reset": 5})
check("sending the runner back does not send the GM back", race(5)[1].get("state") in (None, "ready") and walk()[1]["state"] == "zone")
check("a player's page is told nothing of the GM's run", "walk" not in hall(5) and "walk_course" not in json.dumps(hall(5)) and "stale" not in race(5)[1])

print("\nALL PASSED" if not check.failed else f"\n{check.failed} FAILED")
sys.exit(1 if check.failed else 0)
