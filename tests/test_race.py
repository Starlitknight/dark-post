"""
Game 2, the race, against a local server: the GM opens it, the course is frozen, a runner is told only what their
lantern shows, every trap does what its card says, the clock runs zone by zone and stands still at a gate.
Start from an empty local database, with DP_TEST=1:  python3 tests/test_race.py [base]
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


# a zone known square by square, for players 1 and 2, with traps where the test will walk
Z = "100001" + "101101" + "000100" + "110110" + "100000" + "101101"
buy(1, ["glue", "pit", "decoy", "fog"])
buy(2, ["door", "spin"])
buy(5, ["pit"])
s1 = call("POST", "/api/maze", {"g": Z, "t": [{"r": 2, "c": 2, "k": "glue"}, {"r": 4, "c": 3, "k": "pit"}, {"r": 5, "c": 4, "k": "decoy"}, {"r": 1, "c": 1, "k": "fog"}]}, seat(by[1]))
s2 = call("POST", "/api/maze", {"g": Z + "@04", "t": [{"r": 0, "c": 3, "k": "door"}, {"r": 1, "c": 1, "k": "spin"}]}, seat(by[2]))
z5 = call("GET", "/api/maze", cookies=seat(by[5]))[1]
w5 = way(z5["g"])
s5 = call("POST", "/api/maze", {"g": z5["g"], "t": [{"r": w5[1][0], "c": w5[1][1], "k": "pit"}]}, seat(by[5]))
check("three zones are set up with traps on the way", s1[0] == 200 and s2[0] == 200 and s5[0] == 200 and s2[1]["g"] == Z + "@04")
big = gm()["maze"]["gm"]
check("the GM's zone starts as the designed one: ten squares by ten, the way out in the corner, twelve traps set", len(big["g"]) == 103 and big["g"].endswith("@90") and len(big["t"]) == 12)
s3 = call("POST", "/api/maze", {"g": big["g"], "t": []}, seat(by[3]))
check("a player's zone is still six squares a side: a ten is refused", s3[0] == 400 and len(call("GET", "/api/maze", cookies=seat(by[3]))[1]["g"]) in (36, 39))

# before the GM opens it there is no race
s, b, _ = race(5)
check("before the GM opens it, a player is told there is no race, and cannot set off", s == 200 and b == {"on": False} and enter(5)[0] == 409 and step(5, 2, 1)[0] == 409 and hall(5)["race"]["on"] is False)
r0 = gm()["race"]
check("the GM sees the race closed, no course, and sixteen runners waiting", r0["on"] is False and r0["zones"] == 0 and r0["frozen"] == 0 and len(r0["rows"]) == 16 and all(r["state"] == "ready" for r in r0["rows"]))

# the GM opens it: the course is frozen, the traps and the mazes are locked
s, b, _ = hostrace({"on": True})
check("the GM opens the race: seventeen zones, the players' in order and the GM's last", s == 200 and b["on"] is True and b["zones"] == 17 and b["frozen"] > 0 and b["started"] == 0)
act = gm()
check("opening it locks the traps and the mazes", act["maze"]["locked"] is True and act["traps"]["locked"] is True and call("POST", "/api/maze", {"g": Z, "t": []}, seat(by[3]))[0] == 409 and call("POST", "/api/traps/buy", {"kind": "glue"}, seat(by[1]))[0] != 200)
check("the GM's own zone cannot change once the course is set", call("POST", "/api/host/maze/zone/new", {}, host)[0] == 409)

# closed again before anyone has set off: the course is let go, and can be set again
s, b, _ = hostrace({"on": False})
check("closed before anyone sets off, the course is let go", b["on"] is False and b["zones"] == 0 and b["frozen"] == 0 and race(5)[1] == {"on": False})
gz = call("POST", "/api/host/maze/zone/new", {}, host)
check("so the GM can still change their zone: asked for, the designed zone is put back, ten squares by ten with its twelve traps", gz[0] == 200 and len(gz[1]["g"]) == 103 and gz[1]["g"].endswith("@90") and len(gz[1]["t"]) == 12 and sorted(t["k"] for t in gz[1]["t"]) == sorted(["glue", "pit", "fog", "spin", "decoy", "door"] * 2))
b = hostrace({"on": True})[1]
zones = {z["n"]: z["g"] for z in gm()["maze"]["zones"]}
zones[0] = gm()["maze"]["gm"]["g"]
check("opened again, the course is set from the zones as they are now", b["on"] is True and b["zones"] == 17 and zones[0] == gz[1]["g"])

# a runner: only what the lantern shows
s, b, _ = race(5)
check("a player sees the race is open: ready, seventeen zones, and which one is their own", s == 200 and b["state"] == "ready" and b["total"] == 17 and b["own"] == 5 and hall(5)["race"] == {"on": True, "state": "ready", "zone": 0, "total": 17})
s, b, _ = enter(5)
# a square is told as it is once any part of it is in the lantern's round patch of light
lit = lambda r, c, me, reach=1.9: (max(0, abs(r - me[0]) - 0.5) ** 2 + max(0, abs(c - me[1]) - 0.5) ** 2) ** 0.5 < reach
shown = "".join(Z[r * N + c] if lit(r, c, (2, 0)) else "1" for r in range(N) for c in range(N))
check("into zone 1: the clock starts, and the page is told only the squares the lantern lights", s == 200 and b["state"] == "zone" and b["i"] == 0 and b["owner"] == 1 and b["own"] is False and b["me"] == {"r": 2, "c": 0} and b["lit"] == 1.9 and b["g"] == shown and b["g"] != Z)
sq = lambda r, c: b["g"][r * N + c]
check("a path the light only touches is told as a path: two squares ahead, where the picture shows the edge of the light", Z[2 * N + 2] == "0" and sq(2, 2) == "0" and sq(2, 1) == "0")
check("so is a hedge the light only touches: the picture never shows a hedge where there is a path", Z[1 * N + 2] == "1" and sq(1, 2) == "1" and Z[2 * N + 3] == "1" and all(b["g"][i] == Z[i] for i in range(N * N) if lit(i // N, i % N, (2, 0))))
check("a path the light does not reach is still kept back, straight ahead and on the slant", Z[2 * N + 4] == "0" and sq(2, 4) == "1" and Z[4 * N + 2] == "0" and sq(4, 2) == "1")
check("seeing a square is not reaching it: the runner may walk only where the lantern reaches a square's middle", step(5, 2, 2)[0] == 400 and "lantern" in step(5, 2, 2)[1]["error"] and race(5)[1]["me"] == {"r": 2, "c": 0})
check("no way out and no trap is told before it is found", b["gates"] == [] and b["traps"] == [] and "decoy" not in json.dumps(b) and '"k"' not in json.dumps(b) and b["glue"] == 0 and b["stuck"] == 0)
check("a square beyond the lantern cannot be walked to, though it is open", step(5, 4, 4)[0] == 400 and "lantern" in step(5, 4, 4)[1]["error"])
check("nor a hedge", step(5, 1, 0)[0] == 400 and "hedge" in step(5, 1, 0)[1]["error"])
check("nor a square off the zone", step(5, 9, 0)[0] == 400 and step(5, -1, 0)[0] == 400)
s, b, _ = step(5, 2, 1)
check("one step: the server walks it and the lantern shows more", s == 200 and b["walk"] == [[2, 1]] and b["me"] == {"r": 2, "c": 1} and b["steps"] == 1 and b["trail"] == [[2, 0]] and b["g"].count("0") > shown.count("0") and b["sprung"] == "")

# glue: stuck until thirty taps, no faster than a hand
s, b, _ = step(5, 2, 2)
check("glue: stuck fast, thirty taps to pull free", s == 200 and b["sprung"] == "glue" and b["glue"] == 30 and "30 times" in b["said"] and b["traps"] == [{"r": 2, "c": 2, "k": "glue", "faint": True}])
check("stuck means stuck", step(5, 3, 2)[0] == 409 and "glue" in step(5, 3, 2)[1]["error"])
b = pull(5, 30)[1]
check("thirty taps cannot be claimed in one instant", 0 < b["glue"] < 30 or b["glue"] >= 28)
later(4000)
b = pull(5, 60)[1]
check("tapped at a hand's pace they are free", b["glue"] == 0 and "Free" in b["said"])

# a pitfall: twenty seconds
step(5, 3, 2); step(5, 4, 2)
s, b, _ = step(5, 4, 3)
check("a pitfall: held for twenty seconds", s == 200 and b["sprung"] == "pit" and 19000 < b["stuck"] <= 20000 and b["me"] == {"r": 4, "c": 3})
s, e, _ = step(5, 4, 4)
check("no step until it lets go", s == 409 and "pitfall" in e["error"])
later(20500)
s, b, _ = step(5, 4, 4)
check("after twenty seconds they walk on", s == 200 and b["me"] == {"r": 4, "c": 4} and b["stuck"] == 0)

# a decoy on the edge: told as a way out, like the real one
check("two ways out are in the light now, and nothing says which is false", sorted(b["gates"]) == [[3, 5], [5, 4]] and "decoy" not in json.dumps(b))
before = b["zoneMs"]
s, b, _ = step(5, 5, 4)
check("the false one costs thirty seconds, and is a way out no longer", s == 200 and b["sprung"] == "decoy" and b["state"] == "zone" and before + 30000 <= b["zoneMs"] < before + 32000 and "30 seconds" in b["said"] and b["gates"] == [[3, 5]] and {"r": 5, "c": 4, "k": "decoy", "faint": True} in b["traps"])
step(5, 4, 4); step(5, 4, 5)
s, b, _ = step(5, 3, 5)
check("the real way out: zone 1 is done, with its time and the traps that caught them", s == 200 and b["state"] == "gate" and b["i"] == 0 and b["done"]["n"] == 1 and b["done"]["hits"] == ["glue", "pit", "decoy"] and b["done"]["steps"] == 10 and b["done"]["ms"] >= 30000 + 20500 + 4000 and b["totalMs"] == b["done"]["ms"] and b["last"] is False)
gate = b["totalMs"]
later(100000)
s, b, _ = race(5)
check("at the gate the clock stands still, however long they wait", b["state"] == "gate" and b["totalMs"] == gate and "g" not in b and hall(5)["race"] == {"on": True, "state": "gate", "zone": 1, "total": 17})
check("and there is no zone to walk", step(5, 2, 1)[0] == 409 and pull(5, 1)[0] == 409)

# zone 2: its way out was moved to the top; a spinner, and a trapdoor just before the way out
s, b, _ = enter(5)
check("on to zone 2", s == 200 and b["state"] == "zone" and b["i"] == 1 and b["owner"] == 2 and b["me"] == {"r": 2, "c": 0} and b["zoneMs"] < 1000 and b["totalMs"] - gate < 1000)
step(5, 2, 1)
s, b, _ = step(5, 1, 1)
check("a spinner: upside down for twenty-five seconds", b["sprung"] == "spin" and 24000 < b["spin"] <= 25000 and b["lit"] == 1.9)
step(5, 0, 1); step(5, 0, 2)
s, b, _ = step(5, 0, 3)
check("a trapdoor: back to the start of the zone", b["sprung"] == "door" and b["me"] == {"r": 2, "c": 0} and b["trail"] == [] and b["state"] == "zone")
for sq in [(2, 1), (1, 1), (0, 1), (0, 2), (0, 3)]:
    s, b, _ = step(5, *sq)
check("each trap catches a runner only once: the second time through, nothing", b["sprung"] == "" and b["me"] == {"r": 0, "c": 3} and b["gates"] == [[0, 4]])
s, b, _ = step(5, 0, 4)
check("out by the top: zone 2 done", b["state"] == "gate" and b["i"] == 1 and b["done"]["hits"] == ["spin", "door"] and b["totalMs"] == gate + b["done"]["ms"])
later(60000)
s, b, _ = enter(5)
check("what a trap was still doing waits at the gate, and goes on in the next zone", b["i"] == 2 and 20000 < b["spin"] <= 25000)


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


b = run_zone(5)
b = enter(5)[1]; b = run_zone(5)
check("two more zones walked", b["state"] == "gate" and b["i"] == 3)

# their own zone: all of it in the light, and their own trap does nothing
s, b, _ = enter(5)
check("their own zone: the whole of it is shown, with the trap they set", b["owner"] == 5 and b["own"] is True and b["g"] == zones[5][:36] and b["lit"] == 99 and b["traps"] == [{"r": w5[1][0], "c": w5[1][1], "k": "pit"}] and len(b["gates"]) == 1)
step(5, *w5[0])
s, b, _ = step(5, *w5[1])
check("their own trap does not catch them", s == 200 and b["sprung"] == "" and b["stuck"] == 0 and b["me"] == {"r": w5[1][0], "c": w5[1][1]})
b = run_zone(5)
check("through their own zone with no trap sprung", b["state"] == "gate" and b["done"]["n"] == 5 and b["done"]["hits"] == [])

# to the last zone
while b["state"] == "gate" and not b["last"]:
    b = enter(5)[1]; b = run_zone(5)
last = b["last"]

# the GM's zone: ten squares by ten, and the same rules
GZ = zones[0][:100]
s, b, _ = enter(5)
shown = "".join(GZ[r * 10 + c] if lit(r, c, (4, 0)) else "1" for r in range(10) for c in range(10))
check("the GM's zone is ten squares a side: the runner starts at its way in, and is told only what the lantern lights", s == 200 and b["owner"] == 0 and b["me"] == {"r": 4, "c": 0} and len(b["g"]) == 100 and b["g"] == shown and b["gates"] == [] and b["traps"] == [])
check("a far square of it is beyond the lantern, not off the zone", step(5, 9, 9)[0] == 400 and "lantern" in step(5, 9, 9)[1]["error"] and step(5, 10, 0)[0] == 400 and "lantern" not in step(5, 10, 0)[1]["error"])
s, b, _ = step(5, 5, 0)
check("a wrong first turn walks into fog", s == 200 and b["sprung"] == "fog" and b["lit"] == 1 and b["fog"] > 30000)
step(5, 5, 1); step(5, 6, 1); step(5, 7, 1)
s, b, _ = step(5, 7, 0)
check("and at its end a trapdoor drops them back at the way in of this zone, row four", s == 200 and b["sprung"] == "door" and b["me"] == {"r": 4, "c": 0} and b["i"] == 16 and b["trail"] == [])
gway = way(zones[0])
check("the true way through it is 37 steps long, where a player's zone is a dozen or so", len(gway) == 37 and gway[-1] == (9, 0) and max(len(way(zones[n])) for n in range(1, 17)) < 30)
b = run_zone(5)
check("its true way has glue, a pitfall, fog and a spinner on it, which nobody escapes", b["state"] == "done" and b["log"][-1]["hits"] == ["fog", "door", "glue", "pit", "fog", "spin"] and b["log"][-1]["steps"] == 5 + 37)
check("the last zone is the GM's, and the gate before it said so", last is True and b["state"] == "done" and len(b["log"]) == 17 and b["log"][-1]["n"] == 0 and [l["n"] for l in b["log"][:16]] == list(range(1, 17)))
check("the whole time is the sum of the zones", b["totalMs"] == sum(l["ms"] for l in b["log"]) and race(5)[1]["state"] == "done" and hall(5)["race"]["state"] == "done")
check("a finished runner cannot run again", enter(5)[0] == 409 and step(5, 2, 1)[0] == 409)

# the clock is the server's
enter(8); later(7000)
b = run_zone(8)
check("a zone's time is counted by the server, from going in to coming out", b["state"] == "gate" and b["done"]["ms"] >= 7000)
enter(6)
r = gm()["race"]
order = [(x["n"], x["state"], x["zones"]) for x in r["rows"][:4]]
check("the GM sees every runner: the finished first, then the furthest through, then those yet to start", r["started"] == 3 and r["finished"] == 1 and order[0] == (5, "done", 17) and order[1] == (8, "gate", 1) and order[2] == (6, "zone", 0) and order[3][1] == "ready" and r["rows"][0]["ms"] == b["totalMs"] * 0 + race(5)[1]["totalMs"] and r["rows"][0]["hits"] == 11)
check("another player is told nothing of anyone's run", hall(9)["race"] == {"on": True, "state": "ready", "zone": 0, "total": 17} and "totalMs" not in json.dumps(hall(9)))

# the GM closes it: nobody goes into a zone, but a zone begun can be finished
s, b, _ = hostrace({"on": False})
check("closed with runners on the course, the course is kept", b["on"] is False and b["zones"] == 17)
check("at a gate, a runner cannot go on, and their place is kept", enter(8)[0] == 409 and race(8)[1]["state"] == "gate" and race(8)[1]["on"] is False)
check("a runner in a zone may still finish it", run_zone(6)["state"] == "gate")
check("a player who had not set off sees no race", race(9)[1] == {"on": False} and enter(9)[0] == 409)
check("the GM's zone still cannot change", call("POST", "/api/host/maze/zone/new", {}, host)[0] == 409)
hostrace({"on": True})
check("opened again, they go on from where they stopped", enter(8)[1]["i"] == 1 and gm()["race"]["zones"] == 17)

# the GM sends one runner back to the start
s, b, _ = hostrace({"reset": 6})
check("the GM can send one runner back to the start", race(6)[1]["state"] == "ready" and [x for x in b["rows"] if x["n"] == 6][0]["state"] == "ready" and race(8)[1]["state"] == "zone")

print("\n" + ("ALL PASSED" if not check.failed else f"{check.failed} FAILED"))
sys.exit(1 if check.failed else 0)
