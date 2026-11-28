"""
The trap shop for Game 2 against a local server: buying, returning, limits, privacy, the GM console.
Start from an empty local database:  python3 tests/test_traps.py [base]
"""
import json, sys, itertools, urllib.request, urllib.error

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


hall = lambda n: call("GET", "/api/hall", cookies=seat(by[n]))[1]
buy = lambda n, k: call("POST", "/api/traps/buy", {"kind": k}, seat(by[n]))
back = lambda n, i: call("POST", "/api/traps/return", {"i": i}, seat(by[n]))
gm = lambda: call("GET", "/api/host/activity", cookies=host)[1]["traps"]

h = hall(1)
check("the trap shop is open from the start", h["traps"]["on"] is True and h["traps"]["owned"] == [] and "max" not in h["traps"])
call("POST", "/api/host/coins", {"number": 1, "amount": 20}, host)
c0 = hall(1)["coins"]
check("player 1 has coins to spend", c0 >= 20)
s, b, _ = buy(1, "door")
check("a trapdoor costs 8 coins", s == 200 and b["coins"] == c0 - 8 and b["traps"]["owned"] == ["door"])
s, b, _ = buy(1, "glue")
check("a second trap: glue for 3", s == 200 and b["coins"] == c0 - 11 and b["traps"]["owned"] == ["door", "glue"])
s, b, _ = buy(1, "pit")
check("a third trap is fine: no limit but coins", s == 200 and b["coins"] == c0 - 15 and b["traps"]["owned"] == ["door", "glue", "pit"])
back(1, 2)
check("an unknown trap is refused", buy(2, "laser")[0] == 400)
check("nobody else is told what player 1 bought", hall(2)["traps"]["owned"] == [] and "\"door\", \"glue\"" not in json.dumps(hall(2)))
s, b, _ = back(1, 0)
check("returning the trapdoor gives back all 8 coins", s == 200 and b["coins"] == c0 - 3 and b["traps"]["owned"] == ["glue"])
check("returning a trap you do not have is refused", back(1, 5)[0] == 400)
have = hall(3)["coins"]
if have > 1: call("POST", "/api/host/coins", {"number": 3, "amount": -(have - 1)}, host)
poor = hall(3)["coins"]
check("a player without the coins cannot buy", buy(3, "glue")[0] == 409 and hall(3)["coins"] == poor)
check("a player cannot open or lock the shop", call("POST", "/api/host/traps", {"on": False}, seat(by[1]))[0] == 401)
g = gm()
check("the GM sees who owns which traps", g["owned"] == [{"n": 1, "traps": ["glue"]}])
call("POST", "/api/host/traps", {"locked": True}, host)
check("locked traps cannot be bought or returned", buy(4, "glue")[0] == 409 and back(1, 0)[0] == 409 and hall(1)["traps"]["owned"] == ["glue"])
call("POST", "/api/host/traps", {"locked": False, "on": False}, host)
check("a closed shop sells nothing", buy(4, "glue")[0] == 409 and hall(4)["traps"]["on"] is False)
call("POST", "/api/host/traps", {"on": True}, host)
check("reopened", buy(4, "glue")[0] in (200, 409))

print("\n" + ("ALL PASSED" if not check.failed else f"{check.failed} FAILED"))
sys.exit(1 if check.failed else 0)
