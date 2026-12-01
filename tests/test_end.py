"""
Game 2, the end of the race, against a local server: the GM ends it, every run stops where it stands, the order is
written down for good, the three fastest finishers win 5, 3 and 1 coins, the last three are out of the game, and
everyone in the hall is shown the result.
Start from an empty local database, with DP_TEST=1:  python3 tests/test_end.py [base]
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



coins = lambda n: hall(n)["coins"]
rep = lambda n: call("GET", "/api/maze", cookies=seat(by[n]))[1].get("report")

act = gm()
zones = {z["n"]: z["g"] for z in act["maze"]["zones"]}
zones[0] = act["maze"]["gm"]["g"]

def run_zone(n, expect_own=False):
    """Walk the zone this runner is in by its true way, pulling free of glue and waiting out pits."""
    v = race(n)[1]
    path = way(zones[v["owner"]])
    k = 0
    while k < len(path):
        s, b, _ = step(n, *path[k])
        if s == 409 and "glue" in b["error"]:
            later(4000); pull(n, 60); continue
        if s == 409 and "pitfall" in b["error"]:
            later(21000); continue
        if s != 200:
            return b
        if b.get("sprung") == "door":
            k = 0; continue
        k += 1
    return b



def whole(n, dawdle):
    """A runner runs the whole maze, losing `dawdle` milliseconds in every zone."""
    b = race(n)[1]
    while b.get("state") != "done":
        b = enter(n)[1]; later(dawdle); b = run_zone(n)
    return b


# ---- there is nothing to end before the race is opened ----
check("before the race is opened it cannot be ended", hostrace({"end": True})[0] == 409 and gm()["race"]["ended"] == 0 and gm()["race"]["verdict"] is None)
hostrace({"on": True})
check("a player cannot end the race", call("POST", "/api/host/race", {"end": True}, seat(by[5]))[0] in (401, 403) and gm()["race"]["ended"] == 0)

# ---- the console says what ending it now would do ----
v = gm()["race"]["verdict"]
check("with nobody set off: no coins to win, and the race cannot tell the sixteen apart", v["prizes"] == {} and v["out"] == [14, 15, 16] and v["tied"] == list(range(1, 17)))
a = whole(5, 1000)
b = whole(8, 3000)
c = whole(9, 2000)
d = whole(3, 5000)
check("four run the whole maze, each in their own time", a["totalMs"] < c["totalMs"] < b["totalMs"] < d["totalMs"])
v = gm()["race"]["verdict"]
check("the three fastest finishers would win 5, 3 and 1: the fourth nothing", v["prizes"] == {"5": 5, "9": 3, "8": 1} and v["tied"] == [n for n in range(1, 17) if n not in (3, 5, 8, 9)])
# everyone else but 15 and 16 sets off: 12 gets five zones in, 2 gets one, the rest are inside zone 1
for _ in range(5):
    enter(12); later(500); run_zone(12)
enter(2); later(800); run_zone(2)
for n in (1, 4, 6, 7, 10, 11, 13, 14):
    enter(n); later(100)
r = gm()["race"]
order = [x["n"] for x in r["rows"]]
check("the order: the finishers by time, then the furthest through, then those in zone 1 by their clocks, then those who never set off", order[:6] == [5, 9, 8, 3, 12, 2] and order[-2:] == [15, 16] and set(order[6:14]) == {1, 4, 6, 7, 10, 11, 13, 14} and order[6] == 14)
last = order[13]
check("ending it now would put out the slowest of those in zone 1 and the two who never set off, and nothing is tied", r["verdict"]["out"] == [last, 15, 16] and r["verdict"]["tied"] == [] and last == 1)
before = {n: coins(n) for n in range(1, 17)}
mid = race(last)[1]["totalMs"]

# ---- the end ----
s, b, _ = hostrace({"end": True})
rows = {x["n"]: x for x in b["rows"]}
check("the GM ends the race: it is over, and closed", s == 200 and b["ended"] > 0 and b["on"] is False and b["verdict"] is None and b["tied"] == [] and len(b["rows"]) == 16)
check("the order is written down with every place", [x["place"] for x in b["rows"]] == list(range(1, 17)) and [x["n"] for x in b["rows"]] == order)
check("the three fastest have their coins, and nobody else has any", [coins(n) - before[n] for n in (5, 9, 8)] == [5, 3, 1] and all(coins(n) == before[n] for n in range(1, 17) if n not in (5, 9, 8)) and [rows[n]["prize"] for n in (5, 9, 8, 3)] == [5, 3, 1, 0])
check("the last three are out of the game, and nobody else is", sorted(n for n in rows if rows[n]["out"]) == sorted([last, 15, 16]) and all(hall(n)["out"] for n in (last, 15, 16)) and not any(hall(n)["out"] for n in (5, 3, 12, 2, 14)))
check("each of the three is asked for their last words, as anyone who goes out is", all(hall(n)["lastWords"]["due"] is True for n in (last, 15, 16)) and hall(5)["lastWords"] is None)
check("a runner who was inside a zone is stopped there: their time is the time at the end", rows[last]["state"] == "zone" and rows[last]["zones"] == 0 and rows[last]["ms"] >= mid)
later(60000)
check("and no clock runs on after the end", gm()["race"]["rows"][13]["ms"] == rows[last]["ms"] and gm()["race"]["rows"][0]["ms"] == a["totalMs"])

# ---- nothing can be run, opened or ended after it ----
check("nobody can go into a zone or take a step: the race is over", enter(14)[0] == 409 and "over" in enter(14)[1]["error"] and step(14, 2, 1)[0] == 409 and enter(12)[0] == 409 and pull(14, 5)[0] == 409)
check("it cannot be opened again, ended again, or a runner sent back", hostrace({"on": True})[0] == 409 and hostrace({"end": True})[0] == 409 and hostrace({"reset": 5})[0] == 409 and coins(5) == before[5] + 5)

# ---- everyone is shown the result ----
s, v5, _ = race(5)
check("a runner is shown the result: the whole order, with times, coins and who is out", s == 200 and v5["state"] == "result" and v5["you"] == 5 and v5["total"] == 17 and [x["n"] for x in v5["rows"]] == order and v5["rows"][0] == {"n": 5, "place": 1, "state": "done", "zones": 17, "ms": a["totalMs"], "hits": v5["rows"][0]["hits"], "prize": 5, "out": False})
check("so is a player the race put out", race(15)[1]["state"] == "result" and race(15)[1]["you"] == 15 and race(15)[1]["rows"][-2]["out"] is True)
check("the hall tells each player where they came, what they won, and whether they are out", hall(5)["race"] == {"on": False, "state": "result", "ended": True, "zone": 0, "total": 17, "place": 1, "prize": 5, "out": False} and hall(16)["race"]["out"] is True and hall(16)["race"]["place"] == 16 and hall(3)["race"]["prize"] == 0 and hall(3)["race"]["place"] == 4)
check("someone not in the hall is shown nothing", call("GET", "/api/race")[0] == 403)

# ---- the zones' records still count the runners who went out ----
r5 = rep(5)
check("a zone's report still lists a runner the race put out", r5 is not None and 12 in [x["n"] for x in r5["rows"]] and rep(2) is not None and last in (1,) and rep(last) is not None)
check("the GM's own test run still works after the end", call("POST", "/api/host/walk/reset", {}, host)[0] == 200 and call("POST", "/api/host/walk/enter", {}, host)[1]["state"] == "zone")

print("\nALL PASSED" if not check.failed else f"\n{check.failed} FAILED")
sys.exit(1 if check.failed else 0)
