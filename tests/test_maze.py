"""
The maze workshop for Game 2 against a local server: a zone of one's own for every player, saving, the rules of a
zone, traps from the shop, privacy, the GM console.
Start from an empty local database:  python3 tests/test_maze.py [base]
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
zone = lambda n: call("GET", "/api/maze", cookies=seat(by[n]))
save = lambda n, g, t: call("POST", "/api/maze", {"g": g, "t": t}, seat(by[n]))
gm = lambda: call("GET", "/api/host/activity", cookies=host)[1]["maze"]
hostmaze = lambda body: call("POST", "/api/host/maze", body, host)


def through(g):
    """Is there a way from the way in (row 3, left) to the way out (row 4, right)?"""
    if len(g) != 36 or g[2 * N] != "0" or g[3 * N + 5] != "0":
        return False
    seen, q = {(2, 0)}, deque([(2, 0)])
    while q:
        r, c = q.popleft()
        if (r, c) == (3, 5):
            return True
        for dr, dc in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            R, C = r + dr, c + dc
            if 0 <= R < N and 0 <= C < N and g[R * N + C] == "0" and (R, C) not in seen:
                seen.add((R, C)); q.append((R, C))
    return False


def flip(g, r, c):
    i = r * N + c
    return g[:i] + ("0" if g[i] == "1" else "1") + g[i + 1:]


check("the hall says the workshop is open, and nothing about anyone's zone", call("GET", "/api/hall", cookies=seat(by[1]))[1]["maze"] == {"on": True, "locked": False, "touched": False, "report": False, "ran": 0})
zones = {n: zone(n)[1] for n in range(1, 17)}
check("every player is handed a zone", all(z.get("on") and len(z.get("g", "")) == 36 for z in zones.values()))
check("all sixteen zones are different", len({z["g"] for z in zones.values()}) == 16)
apart = lambda a, b: sum(1 for x, y in zip(a, b) if x != y)
closest = min(apart(zones[a]["g"], zones[b]["g"]) for a in zones for b in zones if a < b)
check(f"and no two are near copies: the two most alike differ by {closest} squares", closest >= 6)
check("every zone has a way through", all(through(z["g"]) for z in zones.values()))
check("a zone starts with no traps set", all(z["t"] == [] for z in zones.values()))
check("asking again gives the same zone", zone(3)[1]["g"] == zones[3]["g"])

g1 = zones[1]["g"]
# clear one hedge: still a way through
hedge = next(i for i, ch in enumerate(g1) if ch == "1")
g1b = flip(g1, hedge // N, hedge % N)
s, b, _ = save(1, g1b, [])
check("a player can clear a hedge, and it is kept", s == 200 and b["g"] == g1b and zone(1)[1]["g"] == g1b)
check("the hall now knows this player has changed their zone", call("GET", "/api/hall", cookies=seat(by[1]))[1]["maze"]["touched"] is True and call("GET", "/api/hall", cookies=seat(by[2]))[1]["maze"]["touched"] is False)
s, b, _ = save(1, "1" * 36, [])
check("a zone with no way through is refused", s == 400 and zone(1)[1]["g"] == g1b)
s, b, _ = save(1, flip(g1b, 2, 0), [])
check("the way in cannot be hedged", s == 400)
s, b, _ = save(1, g1b[:30], [])
check("a broken zone is refused", s == 400)
check("nobody else's zone moved", zone(2)[1]["g"] == zones[2]["g"])

# traps: only what you bought, on open path, one to a square, never on the way in or out
opens = [(i // N, i % N) for i, ch in enumerate(g1b) if ch == "0" and i not in (2 * N, 3 * N + 5)]
s, b, _ = save(1, g1b, [{"r": opens[0][0], "c": opens[0][1], "k": "glue"}])
check("a trap you do not own cannot be set", s == 400)
call("POST", "/api/host/coins", {"number": 1, "amount": 30}, host)
call("POST", "/api/traps/buy", {"kind": "glue"}, seat(by[1]))
call("POST", "/api/traps/buy", {"kind": "door"}, seat(by[1]))
check("the workshop shows the traps you bought", sorted(zone(1)[1]["owned"]) == ["door", "glue"])
two = [{"r": opens[0][0], "c": opens[0][1], "k": "glue"}, {"r": opens[1][0], "c": opens[1][1], "k": "door"}]
s, b, _ = save(1, g1b, two)
check("two bought traps can be set", s == 200 and len(b["t"]) == 2)
s, b, _ = save(1, g1b, two + [{"r": opens[2][0], "c": opens[2][1], "k": "glue"}])
check("but not a second glue when only one was bought", s == 400)
s, b, _ = save(1, g1b, [{"r": opens[0][0], "c": opens[0][1], "k": "glue"}, {"r": opens[0][0], "c": opens[0][1], "k": "door"}])
check("one trap to a square", s == 400)
s, b, _ = save(1, g1b, [{"r": 2, "c": 0, "k": "glue"}])
check("no trap on the way in", s == 400)
s, b, _ = save(1, g1b, [{"r": hedge // N if g1b[hedge] == "1" else 0, "c": 0, "k": "glue"}]) if False else save(1, g1b, [{"r": next(i for i, ch in enumerate(g1b) if ch == "1") // N, "c": next(i for i, ch in enumerate(g1b) if ch == "1") % N, "k": "glue"}])
check("no trap in a hedge", s == 400)
check("the two traps are still set after the refusals", len(zone(1)[1]["t"]) == 2)
# a trap that goes back to the shop comes out of the zone
owned = call("GET", "/api/hall", cookies=seat(by[1]))[1]["traps"]["owned"]
call("POST", "/api/traps/return", {"i": owned.index("door")}, seat(by[1]))
z = zone(1)[1]
check("returning a trap to the shop takes it out of the zone", [t["k"] for t in z["t"]] == ["glue"] and z["owned"] == ["glue"])

# privacy: a player is only ever sent their own zone
h2 = json.dumps(call("GET", "/api/hall", cookies=seat(by[2]))[1])
check("another player's zone is never in the hall", g1b not in h2 and zones[5]["g"] not in h2)
check("without a seat there is no zone", call("GET", "/api/maze")[0] == 403 and call("POST", "/api/maze", {"g": g1b, "t": []})[0] == 403)
check("a player cannot use the GM's maze controls", call("POST", "/api/host/maze", {"locked": True}, seat(by[2]))[0] in (401, 403))

# the GM sees every zone
m = gm()
mine = next(z for z in m["zones"] if z["n"] == 1)
check("the GM sees all sixteen zones", m["on"] and len(m["zones"]) == 16)
check("the GM sees player 1's changed hedges and trap", mine["g"] == g1b and mine["changed"] is True and [t["k"] for t in mine["t"]] == ["glue"])
check("the GM sees who has not touched theirs", next(z for z in m["zones"] if z["n"] == 2)["changed"] is False)

# lock, then nothing changes
hostmaze({"locked": True})
s, b, _ = save(1, zones[1]["g"], [])
check("once the mazes are locked a zone cannot be changed", s == 409 and zone(1)[1]["g"] == g1b and zone(1)[1]["locked"] is True)
hostmaze({"locked": False})
s, b, _ = save(1, g1b, [])
check("unlocked, it can be changed again", s == 200)

# a fresh layout from the GM
hostmaze({"remake": 2})
z2 = zone(2)[1]
check("the GM can hand a player a brand new layout", z2["g"] != zones[2]["g"] and through(z2["g"]) and z2["g"] not in {zones[n]["g"] for n in zones if n != 2})

# "deal me a new one": another layout from the stock, never one already dealt
new = lambda n: call("POST", "/api/maze/new", {}, seat(by[n]))
before = zone(3)[1]["g"]
dealt = {zone(n)[1]["g"] for n in range(1, 17)} | {zones[n]["g"] for n in zones}
s, b, _ = new(3)
check("a player can be dealt a new layout", s == 200 and b["g"] != before and through(b["g"]) and b["g"] not in dealt)
check("the hall counts that as having touched the zone", call("GET", "/api/hall", cookies=seat(by[3]))[1]["maze"]["touched"] is True)
# a set trap stays if it still sits on open path, and never ends up in a hedge
z1 = zone(1)[1]
s, b, _ = new(1)
check("a set trap is kept on open path or handed back, never left in a hedge", s == 200 and all(b["g"][t["r"] * N + t["c"]] == "0" for t in b["t"]) and len(b["t"]) <= len(z1["t"]) and b["owned"] == z1["owned"])
g1b = b["g"]
seen = {b["g"]}
for i in range(11):
    s, b, _ = new(3)
    seen.add(b.get("g"))
check("eleven more new layouts, all different", s == 200 and len(seen) == 12)
s, b, _ = new(3)
check("after a dozen, there are no more for that player", s == 409 and "last" in b["error"])
check("without a seat nobody is dealt anything", call("POST", "/api/maze/new", {})[0] == 403)
hostmaze({"locked": True})
check("and not once the mazes are locked", new(5)[0] == 409)
hostmaze({"locked": False})

# the way out: on the right until the builder moves it, then on any square of the outer edge but the way in
def reach(g, r, c):
    seen, q = {(2, 0)}, deque([(2, 0)])
    while q:
        y, x = q.popleft()
        if (y, x) == (r, c):
            return True
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            Y, X = y + dy, x + dx
            if 0 <= Y < N and 0 <= X < N and g[Y * N + X] == "0" and (Y, X) not in seen:
                seen.add((Y, X)); q.append((Y, X))
    return False

z6 = zone(6)[1]["g"]
edge = [(r, c) for r in range(N) for c in range(N) if (r in (0, N - 1) or c in (0, N - 1)) and (r, c) not in ((2, 0), (3, 5))]
on_path = [(r, c) for r, c in edge if z6[r * N + c] == "0" and reach(z6, r, c) and c != N - 1]
in_hedge = [(r, c) for r, c in edge if z6[r * N + c] == "1"]
er, ec = on_path[0]
moved = z6 + "@%d%d" % (er, ec)
s, b, _ = save(6, moved, [])
check("the way out can be moved to another square on the outer edge", len(z6) == 36 and s == 200 and b["g"] == moved and zone(6)[1]["g"] == moved)
check("not into the middle of the zone", save(6, z6 + "@22", [])[0] == 400)
check("not onto the way in", save(6, z6 + "@20", [])[0] == 400)
check("not off the zone, and not half written", save(6, z6 + "@66", [])[0] == 400 and save(6, z6 + "@0", [])[0] == 400 and save(6, z6 + "@", [])[0] == 400)
check("not into a hedge", save(6, z6 + "@%d%d" % in_hedge[0], [])[0] == 400 if in_hedge else True)
check("after the refusals the way out is where it was put", zone(6)[1]["g"] == moved)
call("POST", "/api/host/coins", {"number": 6, "amount": 30}, host)
call("POST", "/api/traps/buy", {"kind": "glue"}, seat(by[6]))
check("no trap on the way out, wherever it is", save(6, moved, [{"r": er, "c": ec, "k": "glue"}])[0] == 400)
s, b, _ = save(6, moved, [{"r": 3, "c": 5, "k": "glue"}])
check("the square it left is ordinary path now, and takes a trap", s == 200 and len(b["t"]) == 1)
seen6 = next(z for z in gm()["zones"] if z["n"] == 6)
check("the GM sees the zone with its way out moved", seen6["g"] == moved and seen6["changed"] is True)
check("another player is told nothing of it", moved not in json.dumps(call("GET", "/api/hall", cookies=seat(by[7]))[1]) and zone(7)[1]["g"] != moved)
s, b, _ = save(6, z6 + "@35", [])
check("moved back to the right, the zone is spelled as it was dealt", s == 200 and b["g"] == z6)
save(6, moved, [{"r": 3, "c": 5, "k": "glue"}])
s, b, _ = new(6)
check("a new layout has its way out on the right again, with no trap left on it", s == 200 and len(b["g"]) == 36 and all((t["r"], t["c"]) != (3, 5) for t in b["t"]) and b["owned"] == ["glue"])

# closed: nobody sees a zone, but it is kept
hostmaze({"on": False})
check("closed, a player sees no zone and cannot save", zone(1)[1] == {"on": False, "locked": False} and save(1, g1b, [])[0] == 409)
hostmaze({"on": True})
check("reopened, the zone is as it was left", zone(1)[1]["g"] == g1b)

# a player who is out has no zone to build
call("POST", "/api/host/out", {"number": 16, "out": True}, host)
z16 = zone(16)[1]
check("a player who is out can no longer change a zone", z16.get("on") is False and save(16, zones[16]["g"], [])[0] == 403)
kept = [z for z in gm()["zones"] if z["n"] == 16]
check("but the zone they built stays, and the GM still sees it, marked out", len(kept) == 1 and kept[0]["out"] is True and kept[0]["g"] == zones[16]["g"])

print("\nALL PASSED" if not check.failed else f"\n{check.failed} FAILED")
sys.exit(1 if check.failed else 0)
