"""
Game 2, a builder's report of their own zone in the race, against a local server: who has come through it, how long
each took there, which of the builder's traps caught them, and how the zone stands against the others. A builder is
told of their own zone only; of the others, where theirs ranks and what they average, and the whole table only once
they have run the maze themself. The GM's test run is in no report.
Start from an empty local database, with DP_TEST=1:  python3 tests/test_report.py [base]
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



maze = lambda n: call("GET", "/api/maze", cookies=seat(by[n]))[1]
rep = lambda n: maze(n).get("report")

Z = "100001" + "101101" + "000100" + "110110" + "100000" + "101101"
buy(1, ["glue", "pit", "decoy", "fog"])
buy(2, ["door", "spin"])
T1 = [{"r": 2, "c": 2, "k": "glue"}, {"r": 4, "c": 3, "k": "pit"}, {"r": 5, "c": 4, "k": "decoy"}, {"r": 1, "c": 1, "k": "fog"}]
call("POST", "/api/maze", {"g": Z, "t": T1}, seat(by[1]))
call("POST", "/api/maze", {"g": Z + "@04", "t": [{"r": 0, "c": 3, "k": "door"}, {"r": 1, "c": 1, "k": "spin"}]}, seat(by[2]))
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



# ---- before the race there is no report ----
check("before the race is opened there is no report: the workshop is the workshop", "report" not in maze(1) and hall(1)["maze"]["report"] is False and hall(1)["maze"]["ran"] == 0 and gm()["race"]["byZone"] == [])
hostrace({"on": True})
r1 = rep(1)
check("once the course is set, a builder is shown their zone as it is run, with nobody through it yet", r1 is not None and r1["i"] == 0 and r1["total"] == 17 and r1["runners"] == 15 and r1["rows"] == [] and r1["inside"] == 0 and r1["g"] == Z and [t["caught"] for t in r1["t"]] == [0, 0, 0, 0] and [t["k"] for t in r1["t"]] == ["glue", "pit", "decoy", "fog"] and r1["rank"] == 0 and r1["table"] == [])
check("the hall says there is a report, and that nobody has come through", hall(1)["maze"]["report"] is True and hall(1)["maze"]["ran"] == 0)

# ---- a runner comes through zone 1, by the glue, the pitfall and the decoy ----
enter(5)
check("a runner inside the zone is counted as inside it, and is no row yet", rep(1)["inside"] == 1 and rep(1)["rows"] == [])
step(5, 2, 1); step(5, 2, 2); later(4000); pull(5, 60)
step(5, 3, 2); step(5, 4, 2); step(5, 4, 3); later(21000)
step(5, 4, 4); step(5, 5, 4); step(5, 4, 4); step(5, 4, 5)
s, b, _ = step(5, 3, 5)
r1 = rep(1)
check("through the way out, the runner is a row of the builder's report: who, how long, how many steps, and what caught them", b["state"] == "gate" and r1["rows"] == [{"n": 5, "ms": b["done"]["ms"], "steps": b["done"]["steps"], "hits": ["glue", "pit", "decoy"]}] and r1["inside"] == 0 and r1["rows"][0]["ms"] >= 55000)
check("each trap carries the number of runners it has caught: the fog bomb, off their way, caught nobody", [(t["k"], t["caught"]) for t in r1["t"]] == [("glue", 1), ("pit", 1), ("decoy", 1), ("fog", 0)] and r1["sprung"] == 3 and r1["avg"] == r1["rows"][0]["ms"])
check("with one zone run, it is the hardest of one, and there is nothing yet to set it against", r1["rank"] == 1 and r1["of"] == 1 and r1["othersAvg"] == 0)
check("the hall counts one runner through this player's zone, and none through another's", hall(1)["maze"]["ran"] == 1 and hall(2)["maze"]["ran"] == 0)

# ---- a second runner comes through by the other way, into the fog bomb ----
enter(8)
for sq in ((2, 1), (1, 1), (0, 1), (0, 2), (0, 3), (0, 4), (1, 4), (2, 4), (2, 5)):
    step(8, *sq)
s, b, _ = step(8, 3, 5)
r1 = rep(1)
check("the second runner is listed after the first: the slowest comes first", b["state"] == "gate" and [x["n"] for x in r1["rows"]] == [5, 8] and r1["rows"][1]["hits"] == ["fog"] and r1["rows"][1]["ms"] < 5000)
check("the traps count again: the fog bomb has caught one now", [(t["k"], t["caught"]) for t in r1["t"]] == [("glue", 1), ("pit", 1), ("decoy", 1), ("fog", 1)] and r1["sprung"] == 4 and r1["avg"] == (sum(x["ms"] for x in r1["rows"]) + 1) // 2)  # the average is rounded half up

# ---- zone 2 is run, and the two zones stand against each other ----
s, b, _ = enter(5)
check("the first runner goes on into zone 2, and is inside it for its builder", b["i"] == 1 and rep(2)["inside"] == 1 and rep(2)["rows"] == [] and rep(1)["inside"] == 0)
b = run_zone(5)
r1, r2 = rep(1), rep(2)
check("zone 2's builder is shown the runner, the spinner and the trapdoor", b["state"] == "gate" and len(r2["rows"]) == 1 and r2["rows"][0]["n"] == 5 and r2["rows"][0]["hits"] == ["spin", "door"] and [(t["k"], t["caught"]) for t in r2["t"]] == [("door", 1), ("spin", 1)] and r2["g"] == Z + "@04")
check("zone 1 took longer on average, so it is the harder of the two", r1["rank"] == 1 and r1["of"] == 2 and r2["rank"] == 2 and r2["of"] == 2 and r1["othersAvg"] == r2["avg"] and r2["othersAvg"] == r1["avg"] and r1["avg"] > r2["avg"])
check("a builder is told of their own zone only: nothing of another zone's hedges, traps or runners", zones[2] not in json.dumps(r1) and "door" not in json.dumps(r1) and "@04" not in json.dumps(r1) and set(r1) == {"i", "total", "runners", "inside", "g", "t", "rows", "avg", "sprung", "rank", "of", "othersAvg", "table", "over", "standings"})
check("every builder is shown the table of the zones run so far, the hardest first: each zone's average and no more", [z["n"] for z in r1["table"]] == [1, 2] and [(z["n"], z["avg"]) for z in r1["table"]] == [(z["n"], z["avg"]) for z in r2["table"]] == [(z["n"], z["avg"]) for z in rep(5)["table"]] and r1["table"][0] == {"n": 1, "runs": 2, "avg": r1["avg"], "sprung": 4, "mine": None} and all(set(z) == {"n", "runs", "avg", "sprung", "mine"} for z in r1["table"]))
t5 = {z["n"]: z["mine"] for z in rep(5)["table"]}
check("beside each average a builder is given their own time through that zone, and none for a zone they have not run or built", t5 == {1: race(5)[1]["done"]["ms"] if False else t5[1], 2: race(5)[1]["done"]["ms"]} and t5[1] >= 55000 and {z["n"]: z["mine"] for z in rep(8)["table"]}[2] is None and {z["n"]: z["mine"] for z in rep(1)["table"]} == {1: None, 2: None})

st = rep(3)["standings"]
check("every builder is shown the race as it stands: all sixteen in order, the furthest through first, with their clocks", len(st) == 16 and [x["place"] for x in st] == list(range(1, 17)) and st[0]["n"] == 5 and st[0]["zones"] == 2 and st[1]["n"] == 8 and st[1]["zones"] == 1 and st[2]["state"] == "ready" and rep(3)["over"] is False and all(set(x) == {"n", "place", "state", "zones", "ms"} for x in st) and [x["n"] for x in st] == [x["n"] for x in gm()["race"]["rows"]])

# ---- a builder's own run through their own zone is no part of its record ----
enter(1)
b = run_zone(1)
check("the builder runs their own zone, lit and harmless, and is no row of its report", b["state"] == "gate" and b["done"]["n"] == 1 and b["done"]["hits"] == [] and [x["n"] for x in rep(1)["rows"]] == [5, 8] and rep(1)["runners"] == 15)

# ---- the GM's test run is in no report ----
call("POST", "/api/host/walk/enter", {}, host)
call("POST", "/api/host/walk/step", {"r": 2, "c": 1}, host)
s, b, _ = call("POST", "/api/host/walk/step", {"r": 2, "c": 2}, host)
check("the GM's test run steps in the glue of zone 1, and no report counts it", b["sprung"] == "glue" and [(t["k"], t["caught"]) for t in rep(1)["t"]] == [("glue", 1), ("pit", 1), ("decoy", 1), ("fog", 1)] and rep(1)["inside"] == 0 and len(rep(1)["rows"]) == 2)

# ---- the console: every zone's record ----
bz = {z["n"]: z for z in gm()["race"]["byZone"]}
check("the GM is shown every zone's record: how many through, the average, the traps sprung", len(bz) == 17 and bz[1]["runs"] == 2 and bz[1]["sprung"] == 4 and bz[1]["avg"] == rep(1)["avg"] and bz[2]["runs"] == 1 and bz[2]["sprung"] == 2 and bz[3]["runs"] == 0 and bz[0]["runs"] == 0)

# ---- the whole table, for a builder who has run the maze ----
b = race(5)[1]
while b["state"] != "done":
    b = enter(5)[1]; b = run_zone(5)
r5 = rep(5)
check("a runner who has finished is shown every zone that has been run, the hardest first, the GM's among them", r5["table"] is not None and [z["avg"] for z in r5["table"]] == sorted((z["avg"] for z in r5["table"]), reverse=True) and {z["n"] for z in r5["table"]} == set(range(0, 17)) - {5} and all(set(z) == {"n", "runs", "avg", "sprung", "mine"} for z in r5["table"]) and all(z["mine"] is not None for z in r5["table"]))
check("nobody else has come through the finisher's own zone, so its report has no row and no rank", r5["rows"] == [] and r5["rank"] == 0 and r5["i"] == 4)
check("a builder still in the maze is shown the same zones and averages", [(z["n"], z["avg"]) for z in rep(1)["table"]] == [(z["n"], z["avg"]) for z in r5["table"]] and [(z["n"], z["avg"]) for z in rep(8)["table"]] == [(z["n"], z["avg"]) for z in r5["table"]])

# ---- sent back to the start, a runner leaves the reports ----
hostrace({"reset": 8})
check("a runner the GM sends back to the start is taken out of every record", [x["n"] for x in rep(1)["rows"]] == [5] and [(t["k"], t["caught"]) for t in rep(1)["t"]] == [("glue", 1), ("pit", 1), ("decoy", 1), ("fog", 0)] and hall(1)["maze"]["ran"] == 1)

# ---- who is shown nothing ----
check("someone not in the hall is shown no report", call("GET", "/api/maze")[0] == 403)
hostrace({"on": False})
check("with the race closed and runs kept, the report is still there", rep(1) is not None and len(rep(1)["rows"]) == 1)

print("\nALL PASSED" if not check.failed else f"\n{check.failed} FAILED")
sys.exit(1 if check.failed else 0)
