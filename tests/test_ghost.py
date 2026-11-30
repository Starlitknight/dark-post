"""
Last words and ghosts against a local server: a player who is out leaves one line, once; everyone reads it;
after it they speak to nobody. The GM can erase it.
Start from an empty local database:  python3 tests/test_ghost.py [base]
"""
import json, sys, time, urllib.request, urllib.error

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
words = lambda n, text: call("POST", "/api/lastwords", {"text": text}, seat(by[n]))
say = lambda n, room, text, w=None: call("POST", "/api/messages", {"room": room, "with": w, "body": text}, seat(by[n]))
seatOf = lambda viewer, n: next(s for s in hall(viewer)["seats"] if s["number"] == n)
ghosts = lambda: call("GET", "/api/host/activity", cookies=host)[1]["ghosts"]

check("a player in the game has no last words to leave", hall(11)["lastWords"] is None and words(11, "Not yet")[0] == 403)
check("and can speak", say(11, "table", "Still here")[0] == 200)
check("nobody is a ghost yet", ghosts() == [])

call("POST", "/api/host/out", {"number": 11, "out": True}, host)
h = hall(11)
check("once out, last words are due", h["out"] > 0 and h["lastWords"] == {"due": True, "text": "", "max": 80})
check("empty last words are refused", words(11, "   ")[0] == 400)
check("so are words that are too long", words(11, "x" * 81)[0] == 400)
check("nothing shows over their head yet", "words" not in seatOf(3, 11))
s, b, _ = words(11, "  I trusted   the wrong Ace.  ")
check("the last words are carved, tidied", s == 200 and b["text"] == "I trusted the wrong Ace.")
check("they cannot be changed", words(11, "Something else")[0] == 409 and hall(11)["lastWords"] == {"due": False, "text": "I trusted the wrong Ace.", "max": 80})
check("every player reads them over that player's head", seatOf(3, 11).get("words") == "I trusted the wrong Ace." and seatOf(3, 11)["out"] > 0)
check("another player cannot write last words", words(3, "Not mine")[0] == 403 and "words" not in seatOf(11, 3))

# silence: a ghost speaks to nobody, the GM included, and nobody can message a ghost
check("a ghost cannot speak in the broadcast room", say(11, "table", "Boo")[0] == 403)
check("a ghost cannot message a player", say(11, "whisper", "Boo", 3)[0] == 403)
check("a ghost cannot message the GM", say(11, "study", "Help")[0] == 403)
check("a player cannot message a ghost", say(3, "whisper", "Are you there?", 11)[0] == 400)
check("a ghost can still read: the hall loads", hall(11)["you"] == 11)
check("players still in the game speak as before", say(3, "table", "Carry on")[0] == 200)

# the GM
g = ghosts()
check("the GM sees the ghost and the line", len(g) == 1 and g[0]["n"] == 11 and g[0]["text"] == "I trusted the wrong Ace.")
check("a player cannot erase last words", call("POST", "/api/host/lastwords", {"number": 11}, seat(by[3]))[0] in (401, 403))
call("POST", "/api/host/lastwords", {"number": 11}, host)
check("the GM can erase them: gone for everyone, and due again", "words" not in seatOf(3, 11) and hall(11)["lastWords"]["due"] is True)
check("the player writes them again", words(11, "Second thoughts.")[0] == 200 and seatOf(5, 11)["words"] == "Second thoughts.")
call("POST", "/api/host/out", {"number": 11, "out": False}, host)
time.sleep(0.9)
h = hall(11)
check("put back in the game, the words are gone and they can speak", h["out"] == 0 and h["lastWords"] is None and "words" not in seatOf(3, 11) and say(11, "table", "Back")[0] == 200)

print("\nALL PASSED" if not check.failed else f"\n{check.failed} FAILED")
sys.exit(1 if check.failed else 0)
