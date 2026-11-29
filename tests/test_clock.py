"""
The clock tower secret against a local server: the ledger answer, the 20 coins, the try limit, the GM view.
Start from an empty local database:  python3 tests/test_clock.py [base]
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
solve = lambda n, m, h: call("POST", "/api/clock/solve", {"m": m, "h": h}, seat(by[n]))

h = hall(1)
check("the hall says only whether the ledger is solved", h["clock"] == {"solved": False})
c0 = h["coins"]
s, b, _ = solve(1, 10, 277.5)        # counting only the big and the small holes, 9:10, is wrong
check("9:10 (the pair of holes left out) is wrong", s == 200 and b["right"] is False and b["left"] == 4)
s, b, _ = solve(1, 25, 300)
check("the right minute with the little hand on the X is wrong", b["right"] is False and b["left"] == 3)
s, b, _ = solve(1, 25, 282.5)
check("twenty-five past nine is right, and pays 20 coins", b["right"] is True and b["coins"] == c0 + 20)
check("the hall now says solved", hall(1)["clock"]["solved"] is True and hall(1)["coins"] == c0 + 20)
s, b, _ = solve(1, 25, 282.5)
check("solving again pays nothing more", b["right"] is True and hall(1)["coins"] == c0 + 20)
for k in range(5): solve(2, 0, 0)
s, b, _ = solve(2, 25, 282.5)
check("five wrong tries in an hour lock the clock until the next hour", b["right"] is False and b["left"] == 0 and hall(2)["clock"]["solved"] is False)
check("the answer never reaches a player", "9:25" not in json.dumps(hall(3)) and "clock_solved" not in json.dumps(hall(3)))
g = call("GET", "/api/host/activity", cookies=host)[1]["clock"]
check("the GM sees who solved it", g["solved"] == [1])

print("\n" + ("ALL PASSED" if not check.failed else f"{check.failed} FAILED"))
sys.exit(1 if check.failed else 0)
