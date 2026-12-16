// Dark Post: host console.
(function () {
  "use strict";

  var DP = window.DP;
  var esc = DP.esc;
  var $ = function (id) { return document.getElementById(id); };
  var state = null;
  var formsFilled = false;
  var showBags = false;
  var confirmOpen = false;
  var confirmUndo = false;
  var refresher = null;

  function ORDN(k) { return k % 10 === 1 && k !== 11 ? "st" : k % 10 === 2 && k !== 12 ? "nd" : k % 10 === 3 && k !== 13 ? "rd" : "th"; }
  function api(method, path, body) {
    return fetch(path, {
      method: method,
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    }).then(
      function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
          return data;
        });
      },
      function () { throw new Error("Could not reach the server. Check your connection and try again."); }
    );
  }

  function toast(message) {
    var old = document.querySelector(".toast");
    if (old) old.remove();
    var el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    el.textContent = message;
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 3500);
  }

  function copy(text, done) {
    function ok() { toast(done); }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(ok, fallback);
    } else fallback();
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); ok(); } catch (e) { window.prompt("Copy this:", text); }
      ta.remove();
    }
  }

  function toLocalInput(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    function p(n) { return String(n).padStart(2, "0"); }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  function fromLocalInput(value) {
    if (!value) return "";
    var d = new Date(value);
    return isNaN(d.getTime()) ? "" : d.toISOString();
  }

  // ---------- loading ----------

  function refresh() {
    return api("GET", "/api/host/state").then(function (data) {
      state = data;
      if (!data.authed) {
        $("console").hidden = true;
        $("gate").hidden = false;
        $("gate-title").textContent = data.hasHost ? "Host console" : "Set your host passphrase";
        $("gate-help").textContent = data.hasHost
          ? "Enter your passphrase."
          : "Nobody has claimed this console yet. Choose a passphrase of at least 8 characters. You will need it every time, and it cannot be recovered.";
        $("gate-go").textContent = data.hasHost ? "Sign in" : "Set passphrase and enter";
        $("pass").setAttribute("autocomplete", data.hasHost ? "current-password" : "new-password");
        return;
      }
      $("gate").hidden = true;
      $("console").hidden = false;
      if (!formsFilled) fillForms();
      draw();
      loadView(false);
      loadActivity();
      if (!refresher) {
        refresher = setInterval(function () { if (!document.hidden) refresh().catch(function () {}); }, 15000);
        setInterval(function () { if (!document.hidden && $("board")) api("GET", "/api/host/activity").then(function (a) { drawBoard(a.board); }).catch(function () {}); }, 4000);
      }
    });
  }

  function fillForms() {
    formsFilled = true;
    $("opens").value = toLocalInput(state.opensAt);
    $("reply").value = toLocalInput(state.replyBy);
    $("next-name").value = state.nextName || "";
    $("next-at").value = toLocalInput(state.nextAt);
    $("auto").checked = !!state.autoOpen;
    $("show-choices").checked = !!state.showChoices;
    $("betting-open").checked = !!state.bettingOpen;
    $("door-address").textContent = location.origin;
    var wrong = $("wrong-words");
    wrong.hidden = !state.wrongWords;
    wrong.textContent = state.wrongWords ? state.wrongWords + (state.wrongWords === 1 ? " wrong word has" : " wrong words have") + " been typed at the door in the last hour. A few are typos. Dozens mean someone is guessing; the door shuts itself for the hour at 40." : "";
    fillLetter(state.letter);
  }

  function fillLetter(L) {
    L = DP.displayLetter(L);
    $("l-kicker").value = L.kicker || "";
    $("l-headline").value = L.headline || "";
    $("l-body").value = L.body || "";
    $("l-closing").value = L.closing || "";
    $("l-signature").value = L.signature || "";
    drawPreview();
  }

  function readLetter() {
    return {
      kicker: $("l-kicker").value,
      headline: $("l-headline").value,
      body: $("l-body").value,
      closing: $("l-closing").value,
      signature: $("l-signature").value,
    };
  }

  function drawPreview() {
    $("preview").innerHTML = DP.letterHTML({
      letter: readLetter(),
      name: "Maya",
      opensAt: fromLocalInput($("opens").value),
      replyBy: fromLocalInput($("reply").value),
    });
  }

  // ---------- drawing ----------

  function statusChip(inv) {
    if (inv.status === "declined") return '<span class="chip red">Declined</span>';
    if (inv.status === "accepted") {
      if (inv.sealed) return '<span class="chip solid">Sealed</span>';
      if (inv.entered) return '<span class="chip gold">Choosing</span>';
      return '<span class="chip gold">Accepted</span>';
    }
    return inv.opened ? '<span class="chip">Read, no answer</span>' : '<span class="chip">Not opened</span>';
  }

  function draw() {
    var list = state.invites;
    var accepted = list.filter(function (i) { return i.status === "accepted"; });
    var sealed = accepted.filter(function (i) { return i.sealed; });
    var declined = list.filter(function (i) { return i.status === "declined"; });
    var pending = list.filter(function (i) { return i.status === "invited"; });

    if (g1done === false) $("summary").className = "summary", $("summary").innerHTML =
      "<div><b>" + list.length + "</b><span>Invited</span></div>" +
      "<div><b>" + accepted.length + "/" + state.seats + "</b><span>Seats taken</span></div>" +
      "<div><b>" + sealed.length + "</b><span>Choices sealed</span></div>" +
      "<div><b>" + pending.length + "</b><span>No answer yet</span></div>" +
      "<div><b>" + declined.length + "</b><span>Declined</span></div>";

    if (!list.length) {
      $("invites").innerHTML = '<p class="table-empty">No invitations yet. Add names above. Each one gets a word.</p>';
    } else {
      var rows = list.map(function (inv) {
        var bag = "";
        if (inv.status === "accepted") {
          bag = !inv.sealed ? "Not sealed" : showBags ? "Bag " + inv.bag : "Hidden";
          if (state.phase === "revealed") {
            var extra = inv.extra || 0;
            bag = (inv.bag ? "Bag " + inv.bag : "None") + " · " + ((inv.coins || 0) + extra) + " coins" + (extra ? " (" + (inv.coins || 0) + " from the bag, " + (extra > 0 ? "+" : "−") + Math.abs(extra) + " since)" : "");
          }
        }
        return (
          '<tr data-token="' + esc(inv.token) + '">' +
          '<td class="name">' + (inv.avatar ? '<span class="name-face">' + window.DP_AVATAR.draw(inv.avatar) + "</span>" : "") + esc(inv.name) + "</td>" +
          "<td>" + statusChip(inv) + (inv.out < 0 ? ' <span class="chip red">Resigned</span>' : inv.out ? ' <span class="chip red">Out</span>' : inv.committed ? ' <span class="chip gold">Confirmed</span>' : inv.avatar ? ' <span class="chip">Not confirmed yet</span>' : "") + "</td>" +
          '<td class="num">' + (inv.number != null ? inv.number : "") + "</td>" +
          "<td>" + esc(bag) + "</td>" +
          '<td class="word">' + esc(inv.word || "") + "</td>" +
          '<td class="actions">' +
          '<button type="button" class="link" data-do="copy">Copy invitation</button>' +
          '<button type="button" class="link quiet" data-do="reword">New word</button>' +
          '<button type="button" class="link quiet" data-do="rename">Rename</button>' +
          (inv.status !== "invited" && state.phase !== "revealed" ? '<button type="button" class="link quiet" data-do="reset">Reset</button>' : "") +
          '<button type="button" class="link quiet" data-do="remove">Remove</button>' +
          "</td></tr>"
        );
      });
      $("invites").innerHTML =
        '<table class="table"><thead><tr><th>Name</th><th>Status</th><th>Player</th><th>Bag</th><th>Word</th><th></th></tr></thead><tbody>' +
        rows.join("") + "</tbody></table>";
    }

    drawNight(accepted, sealed);
  }

  function drawNight(accepted, sealed) {
    var out = '<div class="night-box">';
    if (state.phase === "revealed" && state.reveal) {
      var r = state.reveal;
      out +=
        '<p class="sum">The bags are open.</p>' +
        "<p>" + r.bag2Count + " took Bag 2 and received " + r.bag2Share + " each" +
        (r.bag2Count ? " (" + r.pot + " ÷ " + r.bag2Count + ", rounded down; " + r.leftover + " left in the bag)" : "") + ". " +
        r.bag1Count + " took Bag 1 and received " + r.bag1Coins + " each. " +
        r.unsealed.length + " sealed nothing." + "</p>" +
        "<p>Every player now sees the result the next time they open their link.</p>";
      out += confirmUndo
        ? '<p><b>Undo the reveal?</b> Players go back to the waiting screen and all coins are cleared. Only do this while testing.</p>' +
          '<div class="row"><button type="button" class="btn" id="undo-yes">Yes, undo it</button><button type="button" class="btn ghost" id="undo-no">Keep it</button></div>'
        : '<button type="button" class="link quiet" id="undo-ask">Undo the reveal (testing only)</button>';
    } else {
      var missing = accepted.length - sealed.length;
      out +=
        "<p>" + accepted.length + " of " + state.seats + " seats are taken, and " + sealed.length + " of those players have sealed a choice." +
        (missing > 0 ? " <b>" + missing + " have not sealed. If you open the bags now, they receive nothing.</b>" : "") +
        (accepted.length < state.seats ? " The rules on screen tell players there are " + state.seats + " of them." : "") + "</p>";
      if (state.autoOpen && state.opensAt) {
        out += "<p>The bags will open by themselves on " + esc(DP.when(state.opensAt, true)) + ", your time.</p>";
      }
      out += confirmOpen
        ? "<p><b>Open the bags now?</b> Choices lock for good and every player sees the result.</p>" +
          '<div class="row"><button type="button" class="btn" id="open-yes">Yes, open the bags</button><button type="button" class="btn ghost" id="open-no">Not yet</button></div>'
        : '<button type="button" class="btn" id="open-ask"' + (accepted.length ? "" : " disabled") + ">Open the bags now</button>";
    }
    out += "</div>";
    $("night").innerHTML = out;
  }

  // ---------- actions ----------

  function run(promise, done) {
    return promise
      .then(function () { if (done) toast(done); return refresh(); })
      .catch(function (err) { toast(err.message); });
  }

  $("gate-form").addEventListener("submit", function (e) {
    e.preventDefault();
    $("gate-error").textContent = "";
    api("POST", "/api/host/login", { passphrase: $("pass").value })
      .then(function () { $("pass").value = ""; return refresh(); })
      .catch(function (err) { $("gate-error").textContent = err.message; });
  });

  $("signout").addEventListener("click", function () {
    api("POST", "/api/host/logout", {}).then(function () { location.reload(); });
  });

  $("add-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var names = $("names").value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
    if (!names.length) { toast("Enter at least one name."); return; }
    run(api("POST", "/api/host/invites", { names: names }), names.length === 1 ? "Invitation created." : names.length + " invitations created.")
      .then(function () { $("names").value = ""; });
  });

  $("show-bags").addEventListener("change", function () { showBags = this.checked; draw(); });

  // What to send a player: the one address, and their word.
  function inviteText(inv) {
    return "Dark Post is a game. Go to " + location.origin + " and enter your word: " + inv.word;
  }
  $("copy-address").addEventListener("click", function () { copy(location.origin, "Address copied."); });

  $("copy-all").addEventListener("click", function () {
    var lines = state.invites
      .filter(function (i) { return i.status === "invited"; })
      .map(function (i) { return i.name + ": " + inviteText(i); });
    if (!lines.length) { toast("There are no unanswered invitations."); return; }
    copy(lines.join("\n"), lines.length + " invitations copied.");
  });

  $("invites").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-do]");
    if (!btn) return;
    var token = btn.closest("tr").getAttribute("data-token");
    var inv = state.invites.filter(function (i) { return i.token === token; })[0];
    if (!inv) return;
    var what = btn.getAttribute("data-do");
    if (what === "copy") copy(inviteText(inv), "Invitation for " + inv.name + " copied.");
    else if (what === "reword") {
      if (window.confirm("Give " + inv.name + " a new word? The old word stops working and they are signed out everywhere until they type the new one."))
        run(api("POST", "/api/host/invite/reword", { token: token }), "New word made.");
    }
    else if (what === "rename") {
      var name = window.prompt("Name printed on the letter:", inv.name);
      if (name && name.trim()) run(api("POST", "/api/host/invite/update", { token: token, name: name.trim() }), "Renamed.");
    } else if (what === "reset") {
      if (window.confirm("Reset " + inv.name + "? Their answer, number and sealed choice are erased and they see the letter again."))
        run(api("POST", "/api/host/invite/reset", { token: token }), "Reset.");
    } else if (what === "remove") {
      if (window.confirm("Remove " + inv.name + "? Their word stops working."))
        run(api("POST", "/api/host/invite/delete", { token: token }), "Removed.");
    }
  });

  $("dates-form").addEventListener("submit", function (e) {
    e.preventDefault();
    run(
      api("POST", "/api/host/settings", {
        opensAt: fromLocalInput($("opens").value),
        replyBy: fromLocalInput($("reply").value),
        nextName: $("next-name").value,
        nextAt: fromLocalInput($("next-at").value),
        autoOpen: $("auto").checked,
      }),
      "Dates saved."
    );
  });

  ["opens", "reply", "l-kicker", "l-headline", "l-body", "l-closing", "l-signature"].forEach(function (id) {
    $(id).addEventListener("input", drawPreview);
  });

  $("letter-form").addEventListener("submit", function (e) {
    e.preventDefault();
    run(api("POST", "/api/host/settings", { letter: readLetter() }), "Letter saved.");
  });

  $("letter-reset").addEventListener("click", function () {
    fillLetter(state.defaultLetter);
    toast("Original text restored. Save the letter to keep it.");
  });

  $("show-choices").addEventListener("change", function () {
    run(api("POST", "/api/host/settings", { showChoices: this.checked }), "Saved.");
  });

  // The daily puzzle: hold it in play, release it to the daily change, or move on now.
  $("puzzle-hold").addEventListener("change", function () {
    run(api("POST", "/api/host/puzzle", { hold: this.checked }), this.checked ? "The puzzle is held. It will not change until you release it." : "Released. This puzzle stays until midnight EST, then changes every day.");
  });
  $("puzzle-next").addEventListener("click", function () {
    if (!window.confirm("Start the next puzzle now? The puzzle in play ends for everyone, and players who have not solved it lose the chance.")) return;
    run(api("POST", "/api/host/puzzle", { next: true }), "The next puzzle has started.");
  });
  $("puzzle-liars").addEventListener("click", function () {
    if (!window.confirm("Start AI among us now? The puzzle in play ends for everyone, and players who have not solved it lose the chance.")) return;
    run(api("POST", "/api/host/puzzle", { next: true, kind: "truth" }), "AI among us has started.");
  });
  $("puzzle-laser").addEventListener("click", function () {
    if (!window.confirm("Start The Laser Vault now? The puzzle in play ends for everyone, and players who have not solved it lose the chance. Every player is told.")) return;
    run(api("POST", "/api/host/puzzle", { next: true, kind: "laser" }), "The Laser Vault has started. Every player has been told.");
  });
  $("betting-open").addEventListener("change", function () {
    run(api("POST", "/api/host/settings", { bettingOpen: this.checked }), this.checked ? "The casino is open." : "The casino is closed.");
  });

  $("night").addEventListener("click", function (e) {
    var id = e.target.id;
    if (id === "open-ask") { confirmOpen = true; draw(); }
    else if (id === "open-no") { confirmOpen = false; draw(); }
    else if (id === "open-yes") { confirmOpen = false; run(api("POST", "/api/host/reveal", {}), "The bags are open."); }
    else if (id === "undo-ask") { confirmUndo = true; draw(); }
    else if (id === "undo-no") { confirmUndo = false; draw(); }
    else if (id === "undo-yes") {
      confirmUndo = false;
      run(api("POST", "/api/host/unreveal", {}), "Reveal undone.").then(function () { $("auto").checked = false; });
    }
  });


  // ---------- messages ----------

  var AV = window.DP_AVATAR;
  var mtab = "study";
  var studyWith = 0;

  function byNumber(n) {
    var list = (state && state.invites) || [];
    for (var i = 0; i < list.length; i++) if (list[i].number === n) return list[i];
    return null;
  }

  function hface(n) {
    if (n === 0) return AV.gm();
    var p = byNumber(n);
    return p && p.avatar ? AV.draw(p.avatar) : AV.silhouette();
  }

  function hwho(n) {
    if (n === 0) return "GM (you)";
    var p = byNumber(n);
    return "Player " + n + (p ? " · " + p.name : "");
  }

  function htime(at) {
    return new Date(at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  function hmsg(m) {
    return (
      '<div class="hmsg' + (m.from === 0 ? " from-gm" : "") + '"><span class="hface">' + hface(m.from) + "</span>" +
      '<div class="hmsg-main"><div class="hwho"><b>' + esc(hwho(m.from)) + "</b><time>" + esc(htime(m.at)) + "</time>" +
      (m.removed ? "" : '<button type="button" class="link quiet" data-remove="' + m.id + '">Remove</button>') + "</div>" +
      '<div class="hbody">' + (m.removed ? "<i>Removed.</i>" : esc(m.body)) + "</div></div></div>"
    );
  }

  function mform(kind, placeholder, extra) {
    return (
      '<form class="mform" data-kind="' + kind + '"' + (extra || "") + '><input type="text" maxlength="1800" autocomplete="off" placeholder="' + esc(placeholder) + '" aria-label="' + esc(placeholder) + '">' +
      '<button type="submit" class="btn">Send</button></form>'
    );
  }

  function drawTabs() {
    var inbox = state.inbox || { study: {}, board: 0, table: 0, whispers: 0, cells: 0, teams: 0 };
    var studyN = 0;
    Object.keys(inbox.study).forEach(function (k) { studyN += inbox.study[k]; });
    var tabs = [["study", "Ask the GM", studyN], ["board", "Notice board", 0], ["table", "Broadcasts", inbox.table], ["whispers", "Messages", inbox.whispers]].concat(state.heist ? [["teams", "Team chats", inbox.teams]] : []);
    $("mtabs").innerHTML = tabs.map(function (t) {
      return '<button type="button" class="' + (mtab === t[0] ? "on" : "") + '" data-mtab="' + t[0] + '">' + t[1] + (t[2] ? '<span class="n">' + t[2] + "</span>" : "") + "</button>";
    }).join("");
    document.title = (studyN ? "(" + studyN + ") " : "") + "Dark Post: host console";
  }

  function typing() {
    var fields = $("mview").querySelectorAll("input");
    for (var i = 0; i < fields.length; i++) if (fields[i].value || fields[i] === document.activeElement) return true;
    return false;
  }

  function loadView(force) {
    if (!state || !state.authed) return;
    drawTabs();
    if (!force && typing()) return;
    var view = $("mview");
    var players = state.invites.filter(function (i) { return i.status === "accepted" && i.number != null; }).sort(function (a, b) { return a.number - b.number; });

    if (mtab === "study") {
      if (!players.length) { view.innerHTML = '<p class="mview-empty">Nobody has entered yet.</p>'; return; }
      if (!studyWith || !byNumber(studyWith)) {
        var waiting = players.filter(function (p) { return (state.inbox.study || {})[p.number]; });
        studyWith = (waiting[0] || players[0]).number;
      }
      return api("GET", "/api/host/messages?room=study&with=" + studyWith).then(function (data) {
        if (state.inbox.study) delete state.inbox.study[studyWith];
        drawTabs();
        var list = players.map(function (p) {
          var n = (state.inbox.study || {})[p.number];
          return '<button type="button" class="' + (p.number === studyWith ? "on" : "") + '" data-study="' + p.number + '"><span class="hface">' + hface(p.number) + "</span>" +
            esc("Player " + p.number + " · " + p.name) + (n ? '<span class="n">' + n + "</span>" : "") + "</button>";
        }).join("");
        view.innerHTML =
          '<div class="study"><div class="study-list">' + list + '</div><div><div class="hmsgs" id="hmsgs">' +
          (data.messages.length ? data.messages.map(hmsg).join("") : '<p class="mview-empty">Player ' + studyWith + " has not asked anything.</p>") +
          "</div>" + mform("study", "Reply privately to Player " + studyWith) + "</div></div>";
        var box = $("hmsgs");
        box.scrollTop = box.scrollHeight;
      }).catch(function (err) { toast(err.message); });
    }

    if (mtab === "board") {
      return api("GET", "/api/host/messages?room=board").then(function (data) {
        state.inbox.board = 0;
        drawTabs();
        var out = data.messages.map(hmsg).join("");
        view.innerHTML = '<div class="hmsgs" id="hmsgs">' + (out || '<p class="mview-empty">Nothing on the notice board yet.</p>') + "</div>" + mform("notice", "Post a notice to every player");
        var box = $("hmsgs");
        box.scrollTop = box.scrollHeight;
      }).catch(function (err) { toast(err.message); });
    }

    if (mtab === "table") {
      return api("GET", "/api/host/messages?room=table").then(function (data) {
        state.inbox.table = 0;
        drawTabs();
        view.innerHTML = '<div class="hmsgs" id="hmsgs">' + (data.messages.length ? data.messages.map(hmsg).join("") : '<p class="mview-empty">No one has broadcast yet.</p>') + "</div>" + mform("table", "Broadcast to everyone, as the GM");
        var box = $("hmsgs");
        box.scrollTop = box.scrollHeight;
      }).catch(function (err) { toast(err.message); });
    }

    // Game 3's four team chats: what each team says, and a line to post as the GM into one of them
    if (mtab === "teams") {
      return api("GET", "/api/host/messages?room=teams").then(function (data) {
        state.inbox.teams = 0;
        drawTabs();
        var teams = state.heist || [], COL = ["#E0B040", "#35C2B0", "#A98BEA", "#FF7A5C"];
        view.innerHTML = '<div class="hmsgs">' + teams.map(function (t, i) {
          var mine = data.messages.filter(function (m) { return m.to === i + 1; });
          return '<div class="pair-box"><p class="pair" style="color:' + COL[i % 4] + '">Team ' + "ABCD".charAt(i) + " \u00b7 " + t.map(function (k) { return esc(hwho(k)); }).join(", ") + "</p>" +
            (mine.length ? mine.map(hmsg).join("") : '<p class="mview-empty">Nothing yet.</p>') + mform("team", "Write to Team " + "ABCD".charAt(i) + " as the GM", ' data-team="' + (i + 1) + '"') + "</div>";
        }).join("") + "</div>";
      }).catch(function (err) { toast(err.message); });
    }

    if (mtab === "cells") {
      return api("GET", "/api/host/messages?room=cells").then(function (data) {
        state.inbox.cells = 0;
        drawTabs();
        var byCell = {};
        data.messages.forEach(function (m) { (byCell[m.room] || (byCell[m.room] = [])).push(m); });
        var keys = Object.keys(byCell).sort();
        view.innerHTML = keys.length
          ? '<div class="hmsgs">' + keys.map(function (key) {
              return '<div class="pair-box"><p class="pair">Cell ' + esc(key.slice(4)) + "</p>" + byCell[key].map(function (m) {
                var heard = String(m.heard || "").split(",").filter(function (n) { return n && Number(n) !== m.from; });
                return hmsg(m) + '<p class="heard">' + (heard.length ? "Heard by " + heard.map(function (n) { return "Player " + esc(n); }).join(", ") : "Nobody else was in the cell") + "</p>";
              }).join("") + "</div>";
            }).join("") + "</div>"
          : '<p class="mview-empty">Nothing has been said in the dungeon yet.</p>';
      }).catch(function (err) { toast(err.message); });
    }

    return api("GET", "/api/host/messages?room=whispers").then(function (data) {
      state.inbox.whispers = 0;
      drawTabs();
      var pairs = {};
      var order = [];
      data.messages.forEach(function (m) {
        var key = Math.min(m.from, m.to) + "-" + Math.max(m.from, m.to);
        if (!pairs[key]) { pairs[key] = []; order.push(key); }
        pairs[key].push(m);
      });
      order.sort(function (a, b) { return pairs[b][pairs[b].length - 1].at - pairs[a][pairs[a].length - 1].at; });
      view.innerHTML = order.length
        ? '<div class="hmsgs">' + order.map(function (key) {
            var ab = key.split("-");
            return '<div class="pair-box"><p class="pair">Player ' + ab[0] + " and Player " + ab[1] + "</p>" + pairs[key].map(hmsg).join("") + "</div>";
          }).join("") + "</div>"
        : '<p class="mview-empty">No private messages between players yet.</p>';
    }).catch(function (err) { toast(err.message); });
  }

  // ---------- rooms: the puzzle, the deals, the dungeon ----------

  var WORD = { c: "cooperated", b: "betrayed" };

  function signed(v) {
    return (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v);
  }

  function loadActivity() {
    if (!state || !state.authed) return;
    var pick = $("coins-n");
    var players = state.invites.filter(function (i) { return i.status === "accepted" && i.number != null && i.avatar; }).sort(function (a, b) { return a.number - b.number; });
    if (document.activeElement !== pick) {
      var keep = pick.value;
      pick.innerHTML = players.map(function (p) { return '<option value="' + p.number + '">Player ' + p.number + " · " + esc(p.name) + "</option>"; }).join("");
      if (keep) pick.value = keep;
    }
    return api("GET", "/api/host/activity").then(function (a) {
      var out = "<h3>Today’s puzzle" + (a.puzzle.title ? ": " + esc(a.puzzle.title) : "") + "</h3>";
      if (!a.puzzle.players.length) out += '<p class="table-empty">Nobody has entered yet.</p>';
      else {
        out += '<table class="table"><thead><tr><th>Player</th><th>Today</th><th>The answer is</th><th>Solved in all</th></tr></thead><tbody>' +
          a.puzzle.players.map(function (p) {
            return "<tr><td>" + esc(hwho(p.n)) + "</td><td>" + (p.solved ? '<span class="chip gold">Solved</span>' : p.tries >= 3 ? '<span class="chip red">Out of tries</span>' : p.tries ? p.tries + " of 3 tries used" : "Not tried") +
              '</td><td class="num">' + esc(p.answer) + '</td><td class="num">' + p.total + "</td></tr>";
          }).join("") + "</tbody></table>" +
          '<p class="help">' + (a.puzzle.held
            ? "<b>This puzzle is held.</b> It stays in play until you release it or start the next one. "
            : "A new puzzle arrives " + esc(htime(a.puzzle.endsAt)) + ", your time (midnight EST). ") +
          "Every player gets the same puzzle, so the answer is the same for all of them. Three tries each.</p>";
      }
      if (document.activeElement !== $("puzzle-hold")) $("puzzle-hold").checked = !!a.puzzle.held;
      // the casino in the betting room: what the house has taken, by player, and the latest plays
      var cz = a.casino, GAME = { roulette: "Roulette", slots: "Slot machine", blackjack: "Blackjack" };
      if (cz) {
        out += "<h3>The casino</h3>" + '<div class="night-box"><p><b>' + (cz.on ? "The casino is open." : cz.room ? "The casino is shut while The Ladder takes bets." : "The casino is closed.") + "</b> Roulette, blackjack and a slot machine, at a casino\u2019s odds. Each player may make " + cz.perDay + " plays a day, of up to " + cz.max + " coins (1 coin on a single number at roulette, and 1 coin a pull at the slot machine, whose jackpot is 25 coins). " +
          (cz.plays ? cz.plays + (cz.plays === 1 ? " play" : " plays") + " so far. The house is " + (cz.house >= 0 ? "up " + cz.house : "down " + -cz.house) + (Math.abs(cz.house) === 1 ? " coin." : " coins.") : "Nobody has played yet.") + "</p>" +
          '<button type="button" class="link" data-casino="' + (cz.room ? "close" : "open") + '">' + (cz.room ? "Close the casino" : "Open the casino") + "</button></div>";
        if (cz.players.length) {
          out += '<table class="table"><thead><tr><th>Player</th><th>Plays</th><th>Today</th><th>Won or lost</th></tr></thead><tbody>' + cz.players.map(function (p) {
            return "<tr><td>" + esc(hwho(p.n)) + "</td><td>" + p.plays + "</td><td>" + p.today + " of " + cz.perDay + '</td><td class="num">' + signed(p.net) + "</td></tr>";
          }).join("") + "</tbody></table>" +
            '<details class="archive" data-k="casino"><summary>The latest ' + cz.recent.length + (cz.recent.length === 1 ? " play" : " plays") + "</summary>" + cz.recent.map(function (c) {
              return "<div>" + esc(htime(c.at)) + " \u00b7 <b>" + esc(hwho(c.n)) + "</b> \u00b7 " + esc(GAME[c.k] || c.k) + ", " + c.stake + (c.stake === 1 ? " coin" : " coins") + ". " + esc(c.what) + " <b>" + signed(c.net) + "</b></div>";
            }).join("") + "</details>";
        }
      }
      // deals between two players were the room's game before it became a casino: kept as a record
      if (a.deals.length) {
        out += '<details class="archive" data-k="deals"><summary>Archive: the ' + a.deals.length + ' deals made before the casino</summary><table class="table"><thead><tr><th>When</th><th>Offered by</th><th>To</th><th>Result</th></tr></thead><tbody>' +
          a.deals.map(function (d) {
            var result = d.status === "done"
              ? "Player " + d.a + " " + WORD[d.aChoice] + " (" + signed(d.aNet) + "). Player " + d.b + " " + WORD[d.bChoice] + " (" + signed(d.bNet) + ")."
              : d.status === "cancelled" ? "Taken back." : d.status === "declined" ? "Declined." : "Ran out of time.";
            return "<tr><td>" + esc(htime(d.at)) + "</td><td>" + esc(hwho(d.a)) + "</td><td>" + esc(hwho(d.b)) + "</td><td>" + esc(result) + "</td></tr>";
          }).join("") + "</tbody></table></details>";
      }
      setKeepingOpen($("activity"), out);
      drawBoard(a.board);
      var was = g1done;
      g3on = !!(a.race && a.race.ended && a.heist);
      arrange(!!(a.night && a.night.game === "ladder" && a.night.status === "done"));
      // the final is the only game left: the console follows The Hundred alone (Games 1 to 6 are over and hidden)
      g7Load();
      drawNight1(a.night); gmInit(); drawActive(a.active, a.ghosts); drawReviews(a.reviews); drawNominations(a.nominations); drawTreasury(a.treasury); drawGame2(a); drawGhosts(a.ghosts); drawClockTower(a.clock);
      if (was !== g1done && !g1done) draw(); // the strip at the top goes back to the invitations
    }).catch(function () {});
  }

  // ---------- the live board: every room from above, with each player where they stand ----------

  var BOARD_ROOMS = ["hall", "arena", "puzzle", "betting", "studio", "gallery", "shop"];
  function drawBoard(b) {
    var box = $("board");
    if (!box || !b || !window.DP_WORLD) return;
    var W = window.DP_WORLD, online = {}, inRoom = {};
    b.online.forEach(function (n) { online[n] = true; });
    b.players.forEach(function (p) {
      var at = b.pos[p.n] || ["hall"].concat(W.marker(p.n));
      if (BOARD_ROOMS.indexOf(at[0]) < 0) at = ["hall"].concat(W.marker(p.n));
      (inRoom[at[0]] = inRoom[at[0]] || []).push({ p: p, x: at[1], y: at[2] });
    });
    // every place is shown: a face for a player in the house (faded when away), a silhouette for a place nobody stands in yet
    var taken = {}, arriving = {};
    b.players.forEach(function (p) { taken[p.n] = true; });
    (b.arriving || []).forEach(function (p) { arriving[p.n] = p.name; });
    var ghosts = [];
    for (var n = 1; n <= (b.seats || 16); n++) if (!taken[n]) ghosts.push(n);
    var here = b.players.length, live = b.players.filter(function (p) { return online[p.n]; }).length;
    var out = '<p class="board-sum"><b>' + here + "</b> in the house · <b>" + live + "</b> connected now · <b>" + ghosts.length + '</b> not here yet</p><div class="board-grid">';
    BOARD_ROOMS.forEach(function (id) {
      var R = W.ROOMS[id], list = inRoom[id] || [];
      out += '<div class="board-room' + (id === "hall" ? " wide" : "") + '"><div class="board-map" style="aspect-ratio: ' + R.w + " / " + R.h + "; background-image: url(/art/rooms/" + (id === "betting" ? "betting-casino" : id) + '.webp)">' +
        (id !== "hall" ? "" : ghosts.map(function (n) {
          var m = W.marker(n);
          return '<span class="board-pin ghost" style="left: ' + (m[0] / R.w * 100).toFixed(1) + "%; top: " + (m[1] / R.h * 100).toFixed(1) + '%" title="' + (arriving[n] ? esc(arriving[n]) + ", still in the opening" : "Nobody has this place yet") + '">' +
            window.DP_AVATAR.silhouette() + "<b>" + n + "</b></span>";
        }).join("")) +
        list.map(function (e) {
          return '<span class="board-pin' + (online[e.p.n] ? " on" : "") + (e.p.out ? " out" : "") + '" style="left: ' + (e.x / R.w * 100).toFixed(1) + "%; top: " + (e.y / R.h * 100).toFixed(1) + '%" title="' + esc(e.p.name) + '">' +
            window.DP_AVATAR.draw(e.p.avatar) + "<b>" + e.p.n + "</b></span>";
        }).join("") +
        '</div><p class="board-name"><b>' + esc(R.name) + "</b>" + (list.length ? list.map(function (e) { return "Player " + e.p.n + " (" + esc(e.p.name) + ")" + (online[e.p.n] ? "" : ", away"); }).join(" · ") : "Nobody") + "</p></div>";
    });
    box.innerHTML = out + "</div>";
  }

  // ---------- Night 1: Six Vaults ----------

  var THROWS = { r: "Rock", p: "Paper", s: "Scissors" };

  // ----- the Gamemaster's figure: steered from a map of the room -----
  var GMV = null, gmRoom = "hall", gmTimer = null;
  var GM_ROOMS = ["hall", "arena", "puzzle", "betting", "studio", "sky", "gallery", "shop"].filter(function (r) { return window.DP_WORLD && DP_WORLD.ROOMS[r]; });

  function gmDraw() {
    if (!GMV || !window.DP_WORLD) return;
    var on = !!GMV.gm;
    $("gm-face").innerHTML = AV.executor();
    $("gm-status").textContent = on ? "In " + DP_WORLD.ROOMS[GMV.gm[0]].name.replace(/^The /, "the ") : "Not in the estate";
    $("gm-enter").hidden = on;
    $("gm-leave").hidden = !on;
    $("gm-walk").hidden = !on;
    if (!on) return;
    var sel = $("gm-room");
    if (!sel.options.length) sel.innerHTML = GM_ROOMS.map(function (r) { return '<option value="' + r + '">' + esc(DP_WORLD.ROOMS[r].name) + "</option>"; }).join("");
    if (document.activeElement !== sel) { gmRoom = sel.value = gmRoom; }
    var room = DP_WORLD.ROOMS[gmRoom], here = [];
    var dots = Object.keys(GMV.pos).map(function (k) {
      var p = GMV.pos[k], n = Number(k);
      if (p[0] !== gmRoom || n === 0) return "";
      var live = GMV.online.indexOf(n) >= 0;
      here.push("Player " + n + (live ? "" : " (away)"));
      return '<span class="gm-dot' + (live ? "" : " away") + '" style="left:' + (p[1] / room.w * 100) + "%;top:" + (p[2] / room.h * 100) + '%">' + n + "</span>";
    }).join("");
    var me = GMV.gm[0] === gmRoom ? '<span class="gm-dot me" style="left:' + (GMV.gm[1] / room.w * 100) + "%;top:" + (GMV.gm[2] / room.h * 100) + '%">GM</span>' : "";
    var map = $("gm-map");
    if (map.getAttribute("data-room") !== gmRoom) { map.setAttribute("data-room", gmRoom); map.innerHTML = '<div class="gm-art">' + DP_WORLD.svg(gmRoom).replace(/ width="\d+" height="\d+" class/, ' class') + '</div><div class="gm-dots"></div>'; map.style.aspectRatio = room.w + " / " + room.h; }
    map.querySelector(".gm-dots").innerHTML = dots + me;
    var lineBox = $("gm-line"), lineHTML = GMV.line ? "Over his head now: <b>\u201c" + esc(GMV.line) + '\u201d</b> <button type="button" class="link quiet" data-clear>Clear the line</button>' : "Nothing is written over his head.";
    if (lineBox.getAttribute("data-h") !== lineHTML) { lineBox.setAttribute("data-h", lineHTML); lineBox.innerHTML = lineHTML; }
    $("gm-here").textContent = (GMV.gm[0] === gmRoom ? "You are in this room. " : "You are in another room: tap the map to walk in here. ") + (here.length ? "Here now: " + here.join(", ") + "." : "No players are in this room.");
  }
  function gmLoad() { return api("GET", "/api/host/gm").then(function (v) { GMV = v; if (v.gm && !gmLoad.once) { gmLoad.once = true; gmRoom = v.gm[0]; } gmDraw(); }).catch(function () {}); }
  function gmGo(room, x, y) { return api("POST", "/api/host/gm", { on: true, r: room, x: x, y: y }).then(function (v) { GMV = v; gmDraw(); }).catch(function (err) { toast(err.message); }); }
  function gmInit() {
    if (gmInit.done || !$("gm-panel") || !window.DP_WORLD || !AV.executor) return;
    gmInit.done = true;
    $("gm-enter").addEventListener("click", function () { var m = DP_WORLD.nearest("hall", DP_WORLD.CX, DP_WORLD.CY + 260); gmRoom = "hall"; gmGo("hall", m[0], m[1]); });
    $("gm-leave").addEventListener("click", function () { api("POST", "/api/host/gm", { on: false }).then(function (v) { GMV = v; gmDraw(); }).catch(function (err) { toast(err.message); }); });
    $("gm-room").addEventListener("change", function () { gmRoom = $("gm-room").value; gmDraw(); });
    $("gm-map").addEventListener("click", function (e) {
      var box = $("gm-map").getBoundingClientRect(), room = DP_WORLD.ROOMS[gmRoom];
      var p = DP_WORLD.nearest(gmRoom, (e.clientX - box.left) / box.width * room.w, (e.clientY - box.top) / box.height * room.h);
      gmGo(gmRoom, p[0], p[1]);
    });
    $("gm-say-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var text = $("gm-say").value.trim();
      if (!text) return toast("Write the line first. To remove it, press Clear the line.");
      api("POST", "/api/host/gm/say", { text: text }).then(function (r) { $("gm-say").value = ""; GMV.line = r.line; gmDraw(); toast("It is over his head now."); }).catch(function (err) { toast(err.message); });
    });
    $("gm-line").addEventListener("click", function (e) {
      if (!e.target.closest("[data-clear]")) return;
      api("POST", "/api/host/gm/say", { text: "" }).then(function (r) { GMV.line = r.line; gmDraw(); toast("The line is cleared."); }).catch(function (err) { toast(err.message); });
    });
    gmLoad();
    gmTimer = setInterval(function () { if (!document.hidden) gmLoad(); }, 5000);
  }

  function localInput(at) { var d = new Date(at - new Date(at).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); }

  function drawLadder1(n) {
    var box = $("night-box");
    if (document.activeElement && document.activeElement.id === "stage-ends") return; // do not redraw under the GM's fingers
    $("night-form").hidden = !!n;
    if (!n) { box.innerHTML = state.phase === "revealed" ? "" : '<p class="table-empty">Open the bags first. Players need coins for the +2 boost.</p>'; return; }
    var out = '<div class="night-box">';
    if (n.status === "open") {
      var waiting = n.players.filter(function (k) { return n.sealed.indexOf(k) < 0; });
      out += "<p><b>Game " + n.n + ": The Ladder. Stage " + n.stage + " of " + n.stages + " is open.</b> " + n.sealed.length + " of " + n.players.length + " players have sealed their cards. " +
        (waiting.length ? "Not yet: " + waiting.map(function (k) { return "Player " + k; }).join(", ") + ". " : "Everyone has sealed. ") +
        (n.endsAt ? "This stage closes by itself " + esc(htime(Date.parse(n.endsAt))) + ", your time." : "It closes when you press the button.") + "</p>" +
        (n.reveal && n.reveal.stage > 0 ? "<p><b>Stage " + n.reveal.stage + " reveal:</b> seen by " + n.reveal.seen.length + " of " + n.players.length + ". " + (n.reveal.seen.length < n.players.length ? "Not yet: " + n.players.filter(function (k) { return n.reveal.seen.indexOf(k) < 0; }).map(function (k) { return "Player " + k; }).join(", ") + "." : "Everyone has seen it.") + "</p>" : "") +
        '<button type="button" class="btn" data-night="stage" data-waiting="' + waiting.length + '">Close stage ' + n.stage + (n.stage === n.stages ? " and end the game" : " and turn the cards") + '</button> <button type="button" class="link quiet" data-night="reset">Cancel the game</button>' +
        '<div class="row ends-row"><div><label for="stage-ends">This stage closes by itself at (your time)</label><input type="datetime-local" id="stage-ends" value="' + (n.endsAt ? localInput(Date.parse(n.endsAt)) : "") + '"></div><button type="button" class="btn" data-night="ends">Set the time</button>' + (n.endsAt ? ' <button type="button" class="link quiet" data-night="noends">Remove the time</button>' : "") + "</div>";
    } else {
      var r = n.result || {};
      out += "<p><b>Game " + n.n + ": The Ladder is over.</b> " + (r.out != null ? esc(hwho(r.out)) + " is out." : "Nobody is out yet.") + "</p>";
      if (r.out == null && (r.undecided || []).length) {
        out += "<p>These players are level at the bottom, and neither the duels between them nor their wins could separate them. Choose who leaves.</p>" +
          r.undecided.map(function (k) { return '<button type="button" class="btn" data-out="' + k + '">Send Player ' + k + " home</button>"; }).join(" ");
      }
      out += '<p><button type="button" class="link quiet" data-night="reset">Undo the game (testing only)</button></p>';
    }
    out += "</div>";
    var prizes = (n.result && n.result.prizes) || {};
    out += '<table class="table"><thead><tr><th>Place</th><th>Player</th><th>Points</th><th>Won</th><th>Lost</th><th>Level</th><th>' + (n.status === "open" ? "This stage" : "Prize") + "</th><th>Bet</th></tr></thead><tbody>" +
      n.table.map(function (row, i) {
        return "<tr><td>" + (i + 1) + "</td><td>" + esc(hwho(row.n)) + '</td><td class="num">' + (row.pts > 0 ? "+" : "") + row.pts + '</td><td class="num">' + row.w + '</td><td class="num">' + row.l + '</td><td class="num">' + row.t + "</td><td>" +
          (n.status === "open" ? (n.sealed.indexOf(row.n) >= 0 ? "Sealed" : "Not yet") : prizes[row.n] ? "+" + prizes[row.n] + " coins" : "") + "</td><td>" +
          (function () { var b = (n.bets || []).filter(function (x) { return x.number === row.n; })[0]; return b ? b.stake + " on " + (b.score > 0 ? "+" : "") + b.score + " (×" + b.mult + ")" + (n.status === "open" ? "" : b.paid ? ": paid " + b.paid : ": lost") : ""; })() + "</td></tr>";
      }).join("") + "</tbody></table>";
    // every player's choices, and when they were last in the estate (Eastern time). Only this console is sent these.
    var lab = function (c) { return c === "X1" || c === "X2" ? "Joker" : c; };
    var et = function (at) { return at ? new Date(at).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " ET" : "Never"; };
    var bets = {};
    (n.bets || []).forEach(function (b) { bets[b.number] = b; });
    var archive = [];
    out += '<h3 class="choices-h">' + (n.status === "open" ? "Stage " + n.stage + ": every player\u2019s choices (only you see this)" : "Every player (only you see this)") + "</h3>" + (n.choices || []).map(function (c) {
      var b = bets[c.n];
      var now = n.status !== "open" ? "" : c.sealed
        ? c.sealed.map(function (p) { return lab(p.card) + (p.boost ? " +2" : "") + " vs P" + p.opp; }).join(" \u00b7 ")
        : "Nothing submitted yet";
      var byStage = {};
      c.played.forEach(function (d) { (byStage[d.stage] = byStage[d.stage] || []).push(lab(d.card) + (d.boost ? " +2" : "") + " vs P" + d.opp + " (" + (d.r > 0 ? "won" : d.r < 0 ? "lost" : "level") + ")"); });
      var past = Object.keys(byStage).map(function (st) { return "<div><b>Stage " + st + ":</b> " + esc(byStage[st].join(" \u00b7 ")) + "</div>"; }).join("");
      if (past) archive.push('<div class="choice"><div class="choice-top"><b>' + esc(hwho(c.n)) + "</b></div>" + past + "</div>");
      return '<div class="choice"><div class="choice-top"><b>' + esc(hwho(c.n)) + "</b><span>Last online: " + esc(et(c.seen)) + "</span></div>" +
        (n.status === "open" ? "<div><b>Stage " + n.stage + " (submitted, not yet turned):</b> " + esc(now) + "</div>" : "<div>The game is over. Every card is in the archive below.</div>") +
        "<div><b>Bet:</b> " + (b ? b.stake + (b.stake === 1 ? " coin" : " coins") + " on finishing " + (b.score > 0 ? "+" : "") + b.score + ", placed in stage " + b.stage + " (pays " + b.stake * b.mult + ")" + (n.status === "open" ? "" : b.paid ? ": paid " + b.paid : ": lost") : "None") + "</div>" +
        (function () { var ds = (n.duelBets || []).filter(function (x) { return x.number === c.n && (n.status !== "open" || x.stage === n.stage); }); return ds.length ? "<div><b>Duel bets:</b> " + esc(ds.map(function (x) { return "P" + x.pick + " to beat P" + (x.pick === x.a ? x.b : x.a) + " (" + (x.status === "open" ? "waiting" : x.status === "won" ? "won " + x.paid : x.status === "level" ? "level" : "lost") + ")"; }).join(" \u00b7 ")) + "</div>" : ""; })() + "</div>";
    }).join("");
    // the stages that are over: kept, but folded away
    if (archive.length) out += '<details class="archive" data-k="stages"><summary>Archive: the cards of earlier stages</summary>' + archive.join("") + "</details>";
    setKeepingOpen(box, out);
  }

  // Who is around: everyone, most recently online first, in plain groups (online now, the last hour, the last day,
  // longer ago, never). Each line: face, number and name, crew, when last seen, and where they stand in The Heist.
  var actLast = null, actGhosts = null;
  function drawActive(list, ghosts) {
    if (list) actLast = list; if (ghosts) actGhosts = ghosts;
    list = actLast;
    var box = $("active-box");
    if (!box || !list) return;
    if (!list.length) { box.innerHTML = '<p class="table-empty">No players yet.</p>'; return; }
    var out = {}; (actGhosts || []).forEach(function (g) { out[g.n] = g.game; });
    var v = g3Last, team = {}, hp = {};
    if (v && v.teams) { v.teams.forEach(function (t, i) { t.forEach(function (n) { team[n] = i; }); }); (v.players || []).forEach(function (p) { hp[p.n] = p; }); }
    var now = Date.now(), at = function (t) { return new Date(t).toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit" }) + " ET"; };
    var group = function (p) { if (p.online) return 0; if (!p.seen) return 4; var h = (now - p.seen) / 3600000; return h < 1 ? 1 : h < 24 ? 2 : 3; };
    var NAMES = ["Online now", "In the last hour", "In the last 24 hours", "More than a day ago", "Never came in"];
    var rows = list.slice().sort(function (a, b) { return group(a) - group(b) || (b.seen || 0) - (a.seen || 0) || a.n - b.n; });
    // where they stand in The Heist, in a word or two
    var heist = function (n) {
      if (out[n] && !(n in team)) return '<span class="ac-tag grey">Out · Game ' + out[n] + "</span>";
      var p = hp[n]; if (!v || !p) return "";
      if (p.gone) return '<span class="ac-tag grey">Out</span>';
      var e = v.end;
      if (v.status === "open") return p.pending ? '<span class="ac-tag amber">Round ' + (p.rounds.length + 1) + ": opened, not split</span>" : p.rounds.length >= v.rounds ? '<span class="ac-tag green">All 3 played</span>' : '<span class="ac-tag ' + (p.rounds.length ? "amber" : "red") + '">Played ' + p.rounds.length + " of 3</span>";
      if (v.status === "bribe" && e) { if (e.arrested === n) return '<span class="ac-tag grey">Arrested</span>'; if (e.bribers.indexOf(n) >= 0) return e.bribes[n] == null ? '<span class="ac-tag amber">Bribe not paid</span>' : '<span class="ac-tag green">Bribe paid</span>'; return '<span class="ac-tag green">Escaped</span>'; }
      if (v.status === "done" && e) return e.arrested === n ? '<span class="ac-tag grey">Arrested</span>' : e.loser === n ? '<span class="ac-tag grey">Eliminated</span>' : "";
      return "";
    };
    var html = "", last = -1, counts = [0, 0, 0, 0, 0];
    rows.forEach(function (p) { counts[group(p)]++; });
    rows.forEach(function (p) {
      var g = group(p);
      if (g !== last) { html += '<h3 class="ac-group g' + g + '">' + NAMES[g] + " <span>" + counts[g] + "</span></h3>"; last = g; }
      var ti = team[p.n], name = (byNumber(p.n) || {}).name || "", gone = out[p.n] && !(p.n in team);
      html += '<div class="ac-row' + (p.online ? " on" : "") + (gone ? " gone" : "") + '"><span class="ac-face">' + hface(p.n) + "</span>" +
        '<div class="ac-who"><b>P' + p.n + "</b>" + (name ? "<span>" + esc(name) + "</span>" : "") + (ti != null ? '<em style="--tc:' + G3_TEAM[ti] + '">Team ' + "ABCD".charAt(ti) + "</em>" : "") + "</div>" +
        '<div class="ac-when">' + (p.online ? '<b class="ac-now">Online now</b>' : p.seen ? "<b>" + g3Ago(p.seen) + "</b><small>" + esc(at(p.seen)) + "</small>" : "<b>Never</b>") + "</div>" +
        '<div class="ac-heist">' + heist(p.n) + "</div></div>";
    });
    box.innerHTML = html;
  }

  // ----- reviews: what players think of Dark Post -----
  function drawReviews(list) {
    var box = $("reviews-box");
    if (!box || !list) return;
    if (!list.length) { box.innerHTML = '<p class="table-empty">No reviews yet. Players are asked once, after a minute in the estate, and can leave one from the menu any time.</p>'; return; }
    var star = function (k, on) { return '<i class="rvs' + (on ? " on" : "") + '">★</i>'; };
    var stars = function (n) { var o = ""; for (var k = 1; k <= 5; k++) o += star(k, k <= n); return o; };
    var avg = list.reduce(function (t, r) { return t + r.stars; }, 0) / list.length, by = [0, 0, 0, 0, 0, 0];
    list.forEach(function (r) { by[r.stars]++; });
    var top = Math.max.apply(null, by);
    var head = '<div class="rv-sum"><div class="rv-avg"><b>' + avg.toFixed(1) + "</b><span>" + stars(Math.round(avg)) + "</span><small>" + list.length + (list.length === 1 ? " review" : " reviews") + "</small></div>" +
      '<div class="rv-dist">' + [5, 4, 3, 2, 1].map(function (k) { return '<div><span>' + k + " ★</span><i><em style=\"width:" + (top ? Math.round((100 * by[k]) / top) : 0) + '%"></em></i><b>' + by[k] + "</b></div>"; }).join("") + "</div></div>";
    box.innerHTML = head + list.map(function (r) {
      return '<div class="rv-item"><span class="g3-face">' + hface(r.n) + '</span><div class="rv-body"><div class="rv-top"><b>' + esc(hwho(r.n)) + '</b><span class="rv-st">' + stars(r.stars) + '</span><small>' + esc(g3Ago(r.at)) + (r.edits ? " · changed " + r.edits + (r.edits === 1 ? " time" : " times") : "") + "</small></div>" +
        (r.body ? '<p class="rv-msg">' + esc(r.body).replace(/\n/g, "<br>") + "</p>" : '<p class="rv-msg none">No message</p>') + "</div></div>";
    }).join("");
  }

  // ----- nominations: who people want at the table next season -----
  var nomFilter = "new", nomList = [];
  var NOM_TAG = { brilliant: "Brilliant", liar: "Lies beautifully", winner: "Never loses", reader: "Reads everyone", chaos: "Pure chaos", dangerous: "Dangerous" };
  function drawNominations(list) {
    var box = $("noms-box");
    if (!box || !list) return;
    nomList = list;
    if (!list.length) { box.innerHTML = '<p class="table-empty">No nominations yet. Anyone who opens the front page can send one.</p>'; return; }
    var count = { all: list.length, new: 0, shortlist: 0, pass: 0 };
    list.forEach(function (r) { count[r.status] = (count[r.status] || 0) + 1; });
    var shown = list.filter(function (r) { return nomFilter === "all" || r.status === nomFilter; });
    var tabs = [["new", "New"], ["shortlist", "Shortlist"], ["pass", "Passed"], ["all", "All"]].map(function (t) {
      return '<button type="button" class="nm-tab' + (nomFilter === t[0] ? " on" : "") + '" data-nom-filter="' + t[0] + '">' + t[1] + " <b>" + (count[t[0]] || 0) + "</b></button>";
    }).join("");
    box.innerHTML = '<div class="nm-tabs">' + tabs + "</div>" + (shown.length ? shown.map(function (r) {
      var by = r.self ? '<span class="nm-badge self">Nominated themselves</span>' :
        '<span class="nm-by">Nominated by ' + (r.fromN ? "<b>Player " + r.fromN + (r.playerName ? " · " + esc(r.playerName) : "") + "</b>" + (r.fromName ? " (signed " + esc(r.fromName) + ")" : "") : r.fromName ? "<b>" + esc(r.fromName) + "</b>" : "someone who didn\u2019t sign") + "</span>";
      return '<div class="nm-item s-' + r.status + '">' +
        '<div class="nm-head"><b>' + esc(r.name) + '</b><button type="button" class="nm-contact" data-nom-copy="' + r.id + '" title="Copy">' + esc(r.contact) + "</button>" +
        (r.times > 1 ? '<span class="nm-badge many">Nominated ' + r.times + " times</span>" : "") + "<small>" + esc(g3Ago(r.at)) + "</small></div>" +
        '<div class="nm-line">' + by + "</div>" +
        '<div class="nm-why">' + (r.tag ? '<span class="nm-tag">' + esc(NOM_TAG[r.tag] || r.tag) + "</span>" : "") + (r.why ? "<span>\u201C" + esc(r.why) + "\u201D</span>" : "") + "</div>" +
        '<div class="nm-acts">' +
        (r.status !== "shortlist" ? '<button type="button" class="btn small" data-nom-mark="' + r.id + '" data-to="shortlist">Shortlist</button>' : '<span class="nm-state good">Shortlisted</span>') +
        (r.status !== "pass" ? '<button type="button" class="btn small ghost" data-nom-mark="' + r.id + '" data-to="pass">Pass</button>' : '<span class="nm-state">Passed</span>') +
        (r.status !== "new" ? '<button type="button" class="link quiet" data-nom-mark="' + r.id + '" data-to="new">Undo</button>' : "") +
        "</div></div>";
    }).join("") : '<p class="table-empty">None here.</p>');
    box.onclick = function (e) {
      var f = e.target.closest("[data-nom-filter]");
      if (f) { nomFilter = f.getAttribute("data-nom-filter"); return drawNominations(nomList); }
      var c = e.target.closest("[data-nom-copy]");
      if (c) {
        var r = nomList.filter(function (x) { return x.id === Number(c.getAttribute("data-nom-copy")); })[0];
        if (r && navigator.clipboard) navigator.clipboard.writeText(r.contact).then(function () { toast("Copied " + r.contact); }, function () { toast(r.contact); });
        else if (r) toast(r.contact);
        return;
      }
      var m = e.target.closest("[data-nom-mark]");
      if (!m) return;
      m.disabled = true;
      api("POST", "/api/host/nomination", { id: Number(m.getAttribute("data-nom-mark")), status: m.getAttribute("data-to") })
        .then(function () { return refresh(); }).catch(function (err) { m.disabled = false; toast(err.message); });
    };
  }

  // ----- the clock tower (secret) -----
  function drawClockTower(c) {
    var box = $("clock-box");
    if (!box || !c) return;
    var names = function (l) { return l.length ? l.map(function (n) { return esc(hwho(n)); }).join(", ") : "nobody yet"; };
    box.innerHTML = '<div class="night-box"><p><b>Found the stair:</b> ' + names(c.found) + "</p><p><b>Solved the ledger (+20 coins):</b> " + names(c.solved) + "</p></div>";
  }

  // ----- ghosts: the last words of players who are out -----
  function drawGhosts(list) {
    var box = $("ghosts-box");
    if (!box || !list) return;
    box.innerHTML = !list.length ? '<p class="empty">Nobody is out yet.</p>' : '<table class="table"><tbody>' + list.map(function (g) {
      return "<tr><td><b>" + esc(hwho(g.n)) + "</b><small>Out in Game " + g.game + "</small></td><td>" + (g.text ? "\u201C" + esc(g.text) + "\u201D<small>" + esc(new Date(g.at).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " ET") + "</small>" : "<small>No last words yet</small>") + "</td><td>" +
        (g.text ? '<button type="button" class="link quiet" data-ghost="' + g.n + '">Erase</button>' : "") + "</td></tr>";
    }).join("") + "</tbody></table>";
    box.onclick = function (e) {
      var b = e.target.closest("[data-ghost]");
      if (!b) return;
      var n = Number(b.getAttribute("data-ghost"));
      if (!window.confirm("Erase " + hwho(n) + "\u2019s last words? They disappear for everyone, and that player can write them again.")) return;
      api("POST", "/api/host/lastwords", { number: n }).then(function () { toast("Erased."); return refresh(); }).catch(function (err) { toast(err.message); });
    };
  }

  // ----- Game 3: The Heist. Every round of every player, the bags, the count, the bribes, and the GM's buttons -----
  var G3_TEAM = ["#E0B040", "#35C2B0", "#A98BEA", "#FF7A5C"], G3_VAULT = { G: ["Safe", "#57d98a"], B: ["Balanced", "#6aa8ff"], R: ["Danger", "#ff6a5c"] };
  var g3Last = null, g3Timer = null, g3Order = null, g3OrderSig = "", g3Busy = false;
  function g3Load() {
    if (g3Busy) return;
    g3Busy = true;
    return api("GET", "/api/host/heist").then(function (v) { g3Busy = false; drawG3(v); }).catch(function (err) { g3Busy = false; toast(err.message); });
  }
  // while a round or the bribes are open, the panel follows the players every few seconds
  function g3Tick() {
    clearInterval(g3Timer);
    g3Timer = setInterval(function () { if (!document.hidden && g3Last && (g3Last.status === "open" || g3Last.status === "bribe")) g3Load(); }, 5000);
  }
  function g3Team(i) { return "Team " + "ABCD".charAt(i); }
  function g3Ago(at) { if (!at) return ""; var m = Math.max(0, Math.round((Date.now() - at) / 60000)), hh = Math.floor(m / 60); return m < 1 ? "just now" : m < 60 ? m + " min ago" : hh < 24 ? hh + " h " + (m % 60) + " min ago" : Math.round(hh / 24) + " d ago"; }
  function g3Dot(col) { return col ? '<i class="g3-dot" style="--vc:' + G3_VAULT[col][1] + '" title="' + G3_VAULT[col][0] + '"></i>' : '<i class="g3-dot none"></i>'; }
  // one round of one player, as a cell: the vault, what they found, and how it was split
  function g3Cell(v, p, k) {
    var r = p.rounds[k], cur = v.status === "open" && k === p.rounds.length; // self-paced: their own next round
    if (r) {
      if (r.auto === "missed") return '<td class="g3-c miss" title="Did not open a vault: found nothing">' + g3Dot(null) + "<b>–</b><small>missed</small></td>";
      return '<td class="g3-c' + (r.auto ? " auto" : "") + '" title="' + G3_VAULT[r.col][0] + ": found " + r.found + ", " + r.gave + " to the bag, " + r.kept + " kept" + (r.auto ? " (never split: all kept)" : "") + '">' + g3Dot(r.col) + "<b>" + r.found + '</b><small><span class="g3b">' + r.gave + '</span> · <span class="g3p">' + r.kept + "</span>" + (r.auto ? " auto" : "") + "</small></td>";
    }
    if (cur && p.pending) return '<td class="g3-c pend" title="Opened ' + G3_VAULT[p.pending.col][0] + ", found " + p.pending.found + ', not split yet">' + g3Dot(p.pending.col) + "<b>" + p.pending.found + "</b><small>not split</small></td>";
    if (cur) return '<td class="g3-c wait"><i class="g3-dot none"></i><b>…</b><small>not opened</small></td>';
    return '<td class="g3-c empty"></td>';
  }
  function drawG3(v) {
    g3Last = v;
    var box = $("g3-box");
    if (!box || !v || !v.teams) return;
    g3Tick();
    var P = {}; v.players.forEach(function (p) { P[p.n] = p; });
    var live = v.players.filter(function (p) { return !p.gone; });
    // rounds are self-paced: "done" is all three played, "idle" is anyone with a round left and nothing open
    var doneNow = v.status === "open" ? live.filter(function (p) { return p.rounds.length >= v.rounds; }) : [];
    var opened = v.status === "open" ? live.filter(function (p) { return p.pending; }) : [];
    var idle = v.status === "open" ? live.filter(function (p) { return !p.pending && p.rounds.length < v.rounds; }) : [];
    var perRound = [1, 2, 3].map(function (r) { return live.filter(function (p) { return p.rounds.length >= r; }).length; });
    var e = v.end, pr = v.projection, sum = function (k) { return live.reduce(function (s, p) { return s + p[k]; }, 0); };
    var order = e ? e.order : pr ? pr.order : [0, 1, 2, 3];
    var STATUS = { soon: "Not started", open: "Rounds open", closed: "Rounds done", bribe: "Bribes open", done: "Finished" };

    // the strip at the top of the console: The Heist at a glance (once Ten Doors is on, the strip is Game 4's)
    if (!g4On()) $("summary").className = "summary g3";
    if (!g4On()) $("summary").innerHTML = '<div class="st"><b>' + STATUS[v.status] + "</b><span>The Heist</span></div>" +
      "<div><b>" + (v.status === "soon" ? 0 : Math.min(v.round, v.rounds)) + "/" + v.rounds + "</b><span>Rounds</span></div>" +
      (v.status === "open" ? '<div class="' + (idle.length || opened.length ? "warn" : "ok") + '"><b>' + doneNow.length + "/" + live.length + "</b><span>Played all 3</span></div>"
        : v.status === "bribe" ? '<div><b>' + Object.keys(e.bribes).length + "/" + e.bribers.length + "</b><span>Bribes paid</span></div>"
        : "<div><b>" + live.filter(function (p) { return p.online; }).length + "</b><span>Online now</span></div>") +
      '<div class="g3b"><b>' + sum("gave") + "</b><span>In the bags</span></div>" +
      '<div class="g3p"><b>' + sum("pocket") + "</b><span>In pockets</span></div>";

    // what happens next, and the one button that does it
    var ctl = "";
    if (v.status === "soon") ctl = "<p><b>The Heist has not started.</b> The four crews are dealt and every player can practise against bots. Starting opens round 1 for all twelve at once: each picks a vault, then splits what they found.</p>" +
      '<div class="row"><button type="button" class="btn" data-g3="start">Start The Heist: open round 1</button></div>' +
      '<p class="g3-small"><button type="button" class="link quiet" data-heist="deal">Set the teams again</button> (only if you have sent a player home or brought one back)</p>';
    else if (v.status === "open") {
      ctl = "<p><b>All three rounds are open.</b> Each player plays them at their own pace: the next round opens as soon as they split the last one. " +
        "Round 1: " + perRound[0] + " of " + live.length + " \u00b7 Round 2: " + perRound[1] + " \u00b7 Round 3: " + perRound[2] + ". " + doneNow.length + " have played all three.</p>" +
        (opened.length ? '<p class="g3-warn"><b>Opened, not split (' + opened.length + "):</b> " + opened.map(function (p) { return esc(hwho(p.n)) + " (round " + (p.rounds.length + 1) + ", found " + p.pending.found + ")"; }).join(", ") + ". If you close now they keep all of it.</p>" : "") +
        (idle.length ? '<p class="g3-warn"><b>Rounds still to play (' + idle.length + "):</b> " + idle.map(function (p) { return esc(hwho(p.n)) + " (" + (v.rounds - p.rounds.length) + " left)" + (p.online ? " ●" : ""); }).join(", ") + ". If you close now, every round they have not played finds nothing.</p>" : opened.length ? "" : '<p class="g3-ok">Everyone has played all three rounds.</p>') +
        '<div class="row"><button type="button" class="btn" data-g3="next">Close the rounds</button>' +
        (idle.length ? '<button type="button" class="btn ghost" data-g3="nudge">Copy a reminder for the ' + idle.length + "</button>" : "") + "</div>";
    } else if (v.status === "closed") {
      var tiedNow = pr && pr.tied && pr.tied.length;
      var osig = order.join() + "|" + v.bags.join(); // a new weigh-in starts from the server's order again
      if (g3OrderSig !== osig) { g3OrderSig = osig; g3Order = order.slice(); }
      ctl = "<p><b>All " + v.rounds + " rounds are done.</b> The count weighs the four bags: the two heaviest escape, the two lightest are caught. The first crew’s three biggest givers get +5, +3, +1 coins. The greediest of the caught is arrested at once; the other five pay bribes, and the smallest bribe is eliminated when you close the bribes.</p>" +
        (tiedNow ? '<div class="g3-tie"><p><b>Bags tied.</b> Two bags weigh the same, so you choose which ranks higher. Swap them, then run the count.</p><ol>' + g3Order.map(function (ti, k) {
          var swap = k < 3 && v.bags[g3Order[k]] === v.bags[g3Order[k + 1]] ? ' <button type="button" class="link" data-g3swap="' + k + '">⇅ swap with ' + g3Team(g3Order[k + 1]) + "</button>" : "";
          return '<li><b style="color:' + G3_TEAM[ti] + '">' + g3Team(ti) + "</b> · " + v.bags[ti] + " in the bag · " + (k < 2 ? "escapes" : "caught") + swap + "</li>";
        }).join("") + "</ol></div>" : "") +
        '<div class="row"><button type="button" class="btn" data-g3="count">Run the count</button></div>';
    } else if (v.status === "bribe") {
      var unpaid = e.bribers.filter(function (n) { return e.bribes[n] == null; });
      ctl = "<p><b>The count is done; the bribes are open.</b> " + esc(hwho(e.arrested)) + " was arrested (greediest pocket, " + e.pockets[e.arrested] + "). " + (e.bribers.length - unpaid.length) + " of " + e.bribers.length + " bribes are in. Players see only their own bribe until you close.</p>" +
        (unpaid.length ? '<p class="g3-warn"><b>Not paid yet:</b> ' + unpaid.map(function (n) { return esc(hwho(n)) + (P[n] && P[n].online ? " ●" : ""); }).join(", ") + ". If you close now their bribe counts as 0.</p>" : '<p class="g3-ok">Every bribe is in.</p>') +
        '<div class="row"><button type="button" class="btn" data-g3="settle">Close the bribes and pay out</button>' + (unpaid.length ? '<button type="button" class="btn ghost" data-g3="nudgeb">Copy a reminder for the ' + unpaid.length + "</button>" : "") + "</div>" +
        '<p class="g3-small"><button type="button" class="link" data-g3="film">Watch the count, as players see it</button> (part 1: the bags, the getaway, the arrest)</p>' +
        '<div class="g3-call"><p><b>Or make the call yourself.</b> Eliminate one of the caught and pay out now, for example a player with nothing left to bribe with. Players are told it was your call.</p><div class="row">' +
        e.bribers.slice().sort(function (a, b) { return (e.pockets[a] || 0) - (e.pockets[b] || 0) || a - b; }).map(function (n) {
          return '<button type="button" class="btn ghost" data-g3="settleAs" data-n="' + n + '">Eliminate ' + esc(hwho(n)) + " · pocket " + (e.pockets[n] || 0) + "</button>";
        }).join("") + "</div></div>";
    } else ctl = "<p><b>The Heist is over.</b> Counted " + esc(htime(e.countedAt)) + ", paid out " + esc(htime(e.settledAt)) + ". " + esc(hwho(e.arrested)) + " was arrested and " + esc(hwho(e.loser)) + " was eliminated (" + (e.loserBy === "gm" ? "your call" : "smallest bribe" + (e.loserBy ? ", tie decided by " + (e.loserBy === "coins" ? "fewer coins" : "chance") : "")) + "). Every player can now see every round.</p>" +
      '<div class="row"><button type="button" class="btn ghost" data-g3="film">Watch the reveal, as players see it</button></div>';

    // the four bags, in the order they would be (or were) weighed
    var bags = '<div class="g3-bags">' + order.map(function (ti, k) {
      var tied = ((e ? e.tie && e.tie.teams : pr && pr.tied) || []).indexOf(ti) >= 0;
      return '<div class="g3-bag ' + (k < 2 ? "up" : "down") + '" style="--tc:' + G3_TEAM[ti] + '"><span class="g3-rank">' + (k + 1) + ORDN(k + 1) + "</span><b>" + g3Team(ti) + '</b><strong>' + v.bags[ti] + "</strong><em>" + (v.status === "soon" ? "" : k < 2 ? (e ? "Escaped" : "Would escape") : (e ? "Caught" : "Would be caught")) + (tied ? " · tied" : "") + "</em></div>";
    }).join("") + "</div>" + (pr && pr.greediest && !e ? '<p class="g3-small">If counted now, <b>' + esc(hwho(pr.greediest)) + "</b> would be arrested (greediest pocket among the caught: " + P[pr.greediest].pocket + ").</p>" : "");

    // every crew, every player, every round
    var roles = function (n) {
      var out = [];
      if (e) {
        if (e.bonus[n]) out.push('<span class="g3-tag gold">+' + e.bonus[n] + " bonus</span>");
        if (e.arrested === n) out.push('<span class="g3-tag red">Arrested</span>');
        if (e.loser === n) out.push('<span class="g3-tag red">Eliminated</span>');
        if (e.bribers.indexOf(n) >= 0 && e.loser !== n) out.push('<span class="g3-tag">' + (e.bribes[n] == null ? "Bribe not paid" : "Bribe " + e.bribes[n] + ((e.autoBribe || []).indexOf(n) >= 0 ? " (unpaid)" : "")) + "</span>");
        if (e.paid && e.paid[n] != null) out.push('<span class="g3-tag green">Paid ' + e.paid[n] + "</span>");
      } else if (pr && pr.greediest === n) out.push('<span class="g3-tag red">Greediest if counted now</span>');
      return out.join("");
    };
    var heads = "<tr><th>Player</th>" + [1, 2, 3].map(function (r) { return "<th>R" + r + "</th>"; }).join("") + '<th class="g3b">Bag</th><th class="g3p">Pocket</th><th>Coins</th></tr>';
    var crews = '<div class="g3-crews">' + v.teams.map(function (t, ti) {
      var k = order.indexOf(ti);
      return '<div class="g3-crew" style="--tc:' + G3_TEAM[ti] + '"><div class="g3-crewh"><b>' + g3Team(ti) + '</b><span>' + (v.status === "soon" ? "" : (k + 1) + ORDN(k + 1) + " · ") + "bag " + v.bags[ti] + "</span></div>" +
        '<table class="g3-t"><thead>' + heads + "</thead><tbody>" + t.map(function (n) {
          var p = P[n] || { n: n, rounds: [], gave: 0, pocket: 0, coins: 0, gone: true };
          return '<tr class="' + (p.gone ? "gone" : "") + '"><td class="g3-who"><span class="g3-face' + (p.online ? " on" : "") + '">' + hface(n) + "</span><span><b>P" + n + "</b><small>" + esc((byNumber(n) || {}).name || "") + "</small>" + roles(n) + "</span></td>" +
            [0, 1, 2].map(function (k2) { return g3Cell(v, p, k2); }).join("") + '<td class="num g3b">' + p.gave + '</td><td class="num g3p">' + p.pocket + '</td><td class="num">' + p.coins + "</td></tr>";
        }).join("") + "</tbody></table></div>";
    }).join("") + "</div>";

    // practice against bots: who has practised, how much, and how they play there (reported by each player's browser)
    var PX = v.practice || {}, tOf = function (n) { for (var i = 0; i < v.teams.length; i++) if (v.teams[i].indexOf(n) >= 0) return i; return -1; };
    var prRows = v.players.slice().sort(function (a, b) { return (((PX[b.n] || {}).rounds) || 0) - (((PX[a.n] || {}).rounds) || 0) || a.n - b.n; });
    var practised = v.players.filter(function (p) { return PX[p.n] && PX[p.n].rounds; }), prGames = practised.reduce(function (t, p) { return t + PX[p.n].games; }, 0);
    var pct = function (a, b) { return b ? Math.round((100 * a) / b) + "%" : "\u2013"; };
    var prWho = function (p) { var ti = tOf(p.n); return '<td class="g3-who"><span class="g3-face' + (p.online ? " on" : "") + '">' + hface(p.n) + '</span><span><b>P' + p.n + '</b><small style="color:' + (G3_TEAM[ti] || "#999") + '">' + (ti >= 0 ? g3Team(ti) : "") + "</small></span></td>"; };
    var practice = '<div class="g3-pr"><h3>Practice vs bots <small>' + practised.length + " of " + v.players.length + " have practised \u00b7 " + prGames + (prGames === 1 ? " game" : " games") + '</small></h3><div class="g3-prwrap"><table class="g3-t g3-prt"><thead><tr><th>Player</th><th>Games</th><th>Vaults picked</th><th>Into bag</th><th>Lied</th><th>Results</th><th>Last</th></tr></thead><tbody>' +
      prRows.map(function (p) {
        var x = PX[p.n];
        if (!x || !x.rounds) return '<tr class="none">' + prWho(p) + '<td colspan="6" class="g3-prnone">Not yet</td></tr>';
        var bar = '<span class="g3-mix">' + ["G", "B", "R"].map(function (c) { return x.picks[c] ? '<i style="flex:' + x.picks[c] + ";background:" + G3_VAULT[c][1] + '"></i>' : ""; }).join("") + "</span>";
        var nums = ["G", "B", "R"].map(function (c) { return '<span style="color:' + G3_VAULT[c][1] + '">' + x.picks[c] + "</span>"; }).join(" \u00b7 ");
        var safe = (x.fates.away || 0) + (x.fates.bribed || 0), out = (x.fates.arrested || 0) + (x.fates.broke || 0), open = x.games - x.done;
        return "<tr>" + prWho(p) +
          '<td class="num">' + x.done + (open > 0 ? '<small class="g3-prsub">+' + open + " unfinished</small>" : "") + "</td>" +
          "<td>" + bar + '<small class="g3-prsub">' + nums + "</small></td>" +
          '<td class="num g3b">' + pct(x.gave, x.found) + '<small class="g3-prsub">' + x.gave + " of " + x.found + "</small></td>" +
          '<td class="num' + (x.lies ? " g3-prlie" : "") + '">' + x.lies + '<small class="g3-prsub">of ' + x.claims + " told</small></td>" +
          "<td>" + (x.done ? '<span class="g3-prsafe">' + safe + " safe</span> \u00b7 " + '<span class="g3-prout">' + out + " out</span>" + (x.coins ? '<small class="g3-prsub">' + x.coins + " coins won</small>" : "") : "\u2013") + "</td>" +
          '<td><small class="g3-prsub" style="margin:0">' + g3Ago(x.last) + "</small></td></tr>";
      }).join("") + "</tbody></table></div></div>";

    // the vaults: how often each was opened, and what it gave, round by round
    var vstats = "";
    var all = []; v.players.forEach(function (p) { p.rounds.forEach(function (r, k) { if (r.col) all.push({ k: k, col: r.col, found: r.found, gave: r.gave }); }); });
    if (all.length) {
      vstats = '<details class="archive" data-k="g3vaults"><summary>The vaults: what was opened and what it gave</summary><table class="table g3-vt"><thead><tr><th>Vault</th>' + [1, 2, 3].map(function (r) { return "<th>Round " + r + "</th>"; }).join("") + "<th>In all</th></tr></thead><tbody>" +
        ["G", "B", "R"].map(function (c) {
          var cell = function (xs) { if (!xs.length) return "<td>–</td>"; var f = xs.reduce(function (s, x) { return s + x.found; }, 0), z = xs.filter(function (x) { return !x.found; }).length; return "<td>" + xs.length + (xs.length === 1 ? " open" : " opens") + "<br><small>found " + f + " · avg " + (f / xs.length).toFixed(1) + (z ? " · " + z + " empty" : "") + "</small></td>"; };
          return "<tr><td>" + g3Dot(c) + " " + G3_VAULT[c][0] + " <small>(0–" + Math.max.apply(null, v.vaults[c]) + ")</small></td>" + [0, 1, 2].map(function (k) { return cell(all.filter(function (x) { return x.col === c && x.k === k; })); }).join("") + cell(all.filter(function (x) { return x.col === c; })) + "</tr>";
        }).join("") + "</tbody></table></details>";
    }
    // the rules, as the server plays them, for reference
    var rules = '<details class="archive" data-k="g3rules"><summary>The rules as the game plays them</summary><ul class="g3-rules">' +
      "<li>3 rounds. Each round a player opens one vault and splits the find between the crew bag and their pocket. Players see only the range: Safe 0–6, Balanced 0–10, Danger 0–18.</li>" +
      "<li>Real odds: Safe " + v.vaults.G.join(", ") + "; Balanced " + v.vaults.B.join(", ") + "; Danger " + v.vaults.R.join(", ") + " (one picked at random).</li>" +
      "<li>Rounds are self-paced: a player\u2019s next round opens as soon as they split the last one. When you close the rounds, a find that was never split is kept whole, and every round not played finds nothing.</li>" +
      "<li>The count: the two heaviest bags escape; the first crew’s three biggest givers get +" + v.bonus.join(", +") + " coins (equal givers: more coins first). Tied bags: you choose the order.</li>" +
      "<li>The caught: the greediest pocket is arrested and out. The other five pay a secret bribe from their pocket; the smallest bribe is eliminated. Ties: the player with more coins is safe; still tied, chance.</li>" +
      "<li>Everyone still standing turns pocket minus bribe into coins, " + v.rate + " diamonds to a coin, rounded down.</li></ul></details>";
    var times = '<p class="g3-small">' + [v.startedAt ? "Started " + htime(v.startedAt) : "", e && e.countedAt ? "Counted " + htime(e.countedAt) : "", e && e.settledAt ? "Paid out " + htime(e.settledAt) : ""].filter(Boolean).map(esc).join(" · ") +
      ' · <button type="button" class="link" data-g3="chats">Read the team chats</button> · <button type="button" class="link quiet" data-g3="reload">Refresh now</button></p>';

    if (e && (v.status === "bribe" || v.status === "done")) ctl += g3Marks(v);
    setKeepingOpen(box, '<div class="night-box g3-ctl">' + ctl + "</div>" + bags + times + crews + practice + vstats + rules);
    box.onclick = g3Click;
    drawActive();
  }
  function g3Do(body, done) {
    return api("POST", "/api/host/heist", body).then(function (r) { toast(done); if (r && r.view) drawG3(r.view); refresh().catch(function () {}); }).catch(function (err) { toast(err.message); g3Load(); });
  }
  // The reveal film players are shown, played here as a spectator would see it: part 1 once counted, both parts once paid
  // out. Nothing here is sent to players; it is drawn from the console's own view.
  function g3Film(v) {
    var R = window.DP_HEIST_REVEAL, e = v.end;
    if (!R || !e) return toast("Run the count first.");
    var done = v.status === "done", looks = {};
    (state && state.invites || []).forEach(function (i) { if (i.number != null && i.avatar) looks[i.number] = i.avatar; });
    var end = { bags: e.bags, order: e.order, bonus: e.bonus, caught: e.caught, pockets: e.pockets, arrested: e.arrested, bribers: e.bribers, tie: e.tie || null, myBribe: null };
    if (done) {
      var truth = {}; v.players.forEach(function (p) { truth[p.n] = p.rounds; });
      end.bribes = e.bribes; end.loser = e.loser; end.paid = e.paid; end.arrestBy = e.arrestBy; end.loserBy = e.loserBy; end.truth = truth;
    }
    R.play({ view: { status: v.status, rounds: v.rounds, rate: v.rate, teams: v.teams, you: 0, mine: -1, playing: false, end: end }, looks: looks, act: done ? "both" : "count", now: true });
  }
  // Who lied: only the GM can say, from the team chats. Each thief's three rounds (found / in / kept) beside the marks.
  // Players see the marks in the ledger once The Heist is over; "Liar" only where you marked it.
  function g3Marks(v) {
    var e = v.end, marks = e.marks || {}, nm = Object.keys(marks).length;
    return '<div class="g3-marks"><p><b>Who lied?</b> Read each team chat (Messages → Teams), then mark anyone who told their crew one thing and did another. ' +
      "Someone who said what they would keep is not a liar. Players see only your marks, in the ledger" + (v.status === "done" ? " (it updates as you mark)" : ", once the Heist is over") + ". " + nm + " marked.</p>" +
      v.teams.map(function (t, ti) {
        return '<div class="g3-mteam"><b style="color:' + G3_TEAM[ti] + '">' + g3Team(ti) + "</b>" + t.map(function (n) {
          var p = v.players.filter(function (x) { return x.n === n; })[0] || { rounds: [] }, m = marks[n] || "";
          var rs = p.rounds.map(function (r, i) { return "R" + (i + 1) + " " + (r.col || "–") + " " + (r.found || 0) + "/" + (r.gave || 0) + "/" + (r.kept || 0); }).join(" · ");
          return '<div class="g3-mrow"><span><b>' + esc(hwho(n)) + "</b><small>" + esc(rs || "no rounds") + " (found/in/kept)</small></span>" +
            '<button type="button" class="link' + (m === "liar" ? " on bad" : "") + '" data-g3="mark" data-n="' + n + '" data-m="liar">Lied</button>' +
            '<button type="button" class="link' + (m === "truth" ? " on good" : "") + '" data-g3="mark" data-n="' + n + '" data-m="truth">Told the truth</button>' +
            (m ? '<button type="button" class="link" data-g3="mark" data-n="' + n + '" data-m="">Clear</button>' : "") + "</div>";
        }).join("") + "</div>";
      }).join("") + "</div>";
  }
  function g3Click(ev) {
    var v = g3Last; if (!v) return;
    var sw = ev.target.closest("[data-g3swap]");
    if (sw) { var k = Number(sw.getAttribute("data-g3swap")), t = g3Order[k]; g3Order[k] = g3Order[k + 1]; g3Order[k + 1] = t; return drawG3(v); }
    if (ev.target.closest("[data-heist]")) {
      if (!window.confirm("Deal the four teams again among the players still in the game? Players see the new teams at once.")) return;
      return api("POST", "/api/host/heist/deal", {}).then(function () { toast("Dealt."); g3Load(); }).catch(function (err) { toast(err.message); });
    }
    var b = ev.target.closest("[data-g3]"); if (!b) return;
    var what = b.getAttribute("data-g3"), live = v.players.filter(function (p) { return !p.gone; });
    if (what === "reload") return g3Load();
    if (what === "film") return g3Film(v);
    if (what === "mark") return g3Do({ do: "mark", n: Number(b.getAttribute("data-n")), mark: b.getAttribute("data-m") || null }, b.getAttribute("data-m") === "liar" ? "Marked a liar." : b.getAttribute("data-m") ? "Marked truthful." : "Cleared.");
    if (what === "chats") { var tab = document.querySelector('#mtabs [data-mtab="teams"]'); if (tab) tab.click(); $("messages-panel").scrollIntoView({ behavior: "smooth" }); return; }
    if (what === "nudge") { var idle = live.filter(function (p) { return !p.pending && p.rounds.length < v.rounds; }).map(function (p) { return "Player " + p.n; }); return copy("All three rounds of The Heist are open, and you can play them right now, one after another. Still to play: " + idle.join(", ") + ". Play here: " + location.origin + "/heist", "Reminder copied."); }
    if (what === "nudgeb") { var up = v.end.bribers.filter(function (n) { return v.end.bribes[n] == null; }).map(function (n) { return "Player " + n; }); return copy("The Heist: " + up.join(", ") + (up.length === 1 ? " has" : " have") + " not paid a bribe yet. An unpaid bribe counts as 0. Pay it here: " + location.origin + "/heist", "Reminder copied."); }
    if (what === "start") { if (!window.confirm("Start The Heist now? Round 1 opens for all twelve players at once.")) return; return g3Do({ do: "start" }, "Round 1 is open."); }
    if (what === "next") {
      var left = live.reduce(function (t, p) { return t + Math.max(0, v.rounds - p.rounds.length - (p.pending ? 1 : 0)); }, 0), half = live.filter(function (p) { return p.pending; }).length;
      if (!window.confirm("Close the rounds for everyone?" + (left ? "\n\n" + left + (left === 1 ? " round has" : " rounds have") + " not been played: each finds nothing." : "") + (half ? "\n" + half + (half === 1 ? " player opened but has" : " players opened but have") + " not split: they keep all of it." : "") + "\n\nThen you can run the count. It cannot be undone.")) return;
      return g3Do({ do: "next" }, "The rounds are closed.");
    }
    if (what === "count") {
      var tied = v.projection && v.projection.tied && v.projection.tied.length, ord = tied ? g3Order : v.projection.order;
      if (!window.confirm("Run the count?\n\nEscape: " + g3Team(ord[0]) + " and " + g3Team(ord[1]) + ".\nCaught: " + g3Team(ord[2]) + " and " + g3Team(ord[3]) + ".\n\nThe greediest of the caught is arrested and out at once. Every player is shown the weigh-in. It cannot be undone.")) return;
      return g3Do(tied ? { do: "count", order: ord } : { do: "count" }, "Counted. The bribes are open.");
    }
    if (what === "settle") {
      var unpaid = v.end.bribers.filter(function (n) { return v.end.bribes[n] == null; }).length;
      if (!window.confirm("Close the bribes and pay out?" + (unpaid ? "\n\n" + unpaid + (unpaid === 1 ? " bribe is" : " bribes are") + " unpaid and count as 0." : "") + "\n\nThe smallest bribe is eliminated, everyone still standing is paid in coins, and every player sees every round. It cannot be undone.")) return;
      return g3Do({ do: "settle" }, "Paid out. The Heist is over.");
    }
    if (what === "settleAs") {
      var who = Number(b.getAttribute("data-n"));
      if (!window.confirm("Eliminate " + hwho(who) + " and pay out?\n\n" + hwho(v.end.arrested) + " (arrested) and " + hwho(who) + " leave the game. Any bribe not paid counts as 0. Everyone else's pocket turns into coins, and every player sees the ending film.")) return;
      return g3Do({ do: "settle", loser: who }, "Paid out. " + hwho(who) + " is eliminated.");
    }
  }


  // ----- Game 5: Blackout. The whole console for this game: every player's board as they see it, every beam with its
  // mirrors, what each bought, every guess against the truth, what the count would do, and a log of every move. -----
  var g5Last = null, g5Timer = null, g5Busy = false, G5C = "ABCDEFGHIJKLMNOPQRSTUVWXYZ", G5D = { u: "↑ up", d: "↓ down", l: "← left", r: "→ right" };
  var G5DIR = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }, G5ITEM = { beam: "extra beam", mirror: "extra mirror", range: "rangefinder" };
  // what the GM is looking at: a tab, a player, one of that player's beams, whether the true squares are drawn, the log filter
  var g5UI = { tab: null, sel: null, shot: null, truth: true, log: "all" };
  function g5Sq(sq) { return sq ? G5C[sq[0]] + (sq[1] + 1) : "–"; }
  function g5T(at) { return at ? new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", second: "2-digit" }) : ""; }
  function g5Who(n) { return n === 0 ? "You (GM)" : n === "T" ? "Tester" : "P" + n; }
  // practice against the bots, as each player's page reports it
  function g5Prac(v, n) {
    var r = v.practice && v.practice[n];
    if (!r || !(r.starts || r.games)) return "none yet";
    return r.games + " finished" + (r.starts > r.games ? ", " + (r.starts - r.games) + " left unfinished" : "") + (r.best ? " · best: place " + r.best.place + " of 8 (" + r.best.score + " pts)" : "") + (r.at ? ' <span class="g3-small">· last ' + esc(htime(r.at)) + "</span>" : "");
  }
  function g5PracTable(v) {
    var nums = v.roster;
    return '<div class="g3-prwrap"><table class="g3-t g4-t"><thead><tr><th>Player</th><th>Started</th><th>Finished</th><th>Best place</th><th>Last game</th><th>When</th></tr></thead><tbody>' + nums.map(function (n) {
      var r = (v.practice && v.practice[n]) || {};
      return '<tr><td class="g4-l">' + esc(hwho(n)) + "</td><td>" + (r.starts || 0) + "</td><td>" + (r.games || 0) + "</td><td>" + (r.best ? r.best.place + " (" + r.best.score + " pts)" : "–") + "</td><td>" + (r.last ? "place " + r.last.place + ", " + r.last.finds + " found, found by " + r.last.foundBy : "–") + '</td><td class="g4-l">' + (r.at ? esc(htime(r.at)) : "–") + "</td></tr>";
    }).join("") + '</tbody></table></div><p class="g3-small">Practice runs on each player\'s own phone against seven bots and counts for nothing. Their page reports each practice it starts and how it ended.</p>';
  }
  function g5Name(n) { var p = byNumber(n); return p && p.name ? p.name : ""; }
  // the path of a beam, exactly as the game draws it: from the shooter's square, turned by that beam's own mirrors
  function g5Trace(size, sq, d, mirrors) {
    var m = {}; (mirrors || []).forEach(function (x) { m[x[0] + "," + x[1]] = x[2]; });
    var dx = G5DIR[d][0], dy = G5DIR[d][1], x = sq[0], y = sq[1], cells = [], turns = [];
    for (var guard = 0; guard < 400; guard++) {
      x += dx; y += dy;
      if (x < 0 || y < 0 || x >= size || y >= size) break;
      cells.push([x, y]);
      var k = m[x + "," + y];
      if (k === "/") { var t = dx; dx = -dy; dy = -t; turns.push([x, y]); } else if (k === "\\") { var t2 = dx; dx = dy; dy = t2; turns.push([x, y]); }
    }
    return { cells: cells, turns: turns, end: [x, y] };
  }
  function g5Bought(p) {
    var b = p.bought || {}, parts = [];
    if (b.beam) parts.push("+" + b.beam + (b.beam === 1 ? " beam" : " beams"));
    if (b.mirror) parts.push("+" + b.mirror + " mirror");
    if (b.range) parts.push(b.range + (b.range === 1 ? " rangefinder" : " rangefinders") + " (" + (p.range || 0) + " left)");
    return parts.length ? parts.join(", ") + " · paid " + (p.spent || 0) : "nothing";
  }
  // the console shows Blackout alone; the estate's everyday tools go in one drawer under it. Run again after the old
  // layout code moves panels around, so they always end up back in the drawer.
  function g5Only() {
    var con = $("console"); if (!con) return;
    con.classList.add("bo-only");
    var more = $("bo-more");
    if (!more) {
      more = document.createElement("details"); more.className = "archive bo-more"; more.id = "bo-more";
      more.innerHTML = "<summary>Estate tools: messages, who is around, reviews, nominations, coins and rooms</summary>";
      var g5 = $("g5-panel"); if (g5 && g5.parentNode) g5.parentNode.insertBefore(more, g5.nextSibling);
    }
    ["messages-panel", "active-panel", "reviews-panel", "noms-panel", "rooms-panel"].forEach(function (id) { var el = $(id); if (el && el.parentNode !== more) { more.appendChild(el); el.hidden = false; } });
  }
  g5Only();
  function g5Load() {
    if (g5Busy) return;
    g5Busy = true;
    return api("GET", "/api/host/blackout").then(function (v) { g5Busy = false; drawG5(v); }).catch(function () { g5Busy = false; });
  }
  function g5Do(body, done) {
    return api("POST", "/api/host/blackout", body).then(function (r) { if (done) toast(done); if (r && r.view) drawG5(r.view, true); }).catch(function (err) { toast(err.message); });
  }
  function g5Rank(rank, done) {
    return '<div class="g3-prwrap"><table class="g3-t g4-t"><thead><tr><th>Place</th><th>Player</th><th>Points</th><th>Found</th><th>Found by</th><th>Wrong</th><th title="Beams fired by their last guess (the tiebreak), and in total">Beams to last guess</th><th>' + (done ? "Result" : "Would be") + "</th></tr></thead><tbody>" + rank.map(function (r) {
      return '<tr class="' + (r.keep ? "g4-win" : r.out ? "g4-out" : "") + '"><td>' + r.place + '</td><td class="g4-l"><button type="button" class="link" data-g5="pick" data-n="' + r.n + '">' + esc(hwho(r.n)) + "</button></td><td><b>" + r.score + "</b></td><td>" + (r.finds.length ? r.finds.map(g5Who).join(", ") : "–") + "</td><td>" + (r.foundBy.length ? r.foundBy.map(g5Who).join(", ") : "–") + (r.forgiven ? " (vest −" + r.forgiven + ")" : "") + "</td><td>" + (r.wrong.length ? r.wrong.map(g5Who).join(", ") : "–") + "</td><td>" + r.used + (r.fired != null && r.fired !== r.used ? ' <span class="g3-small">(' + r.fired + " fired)</span>" : "") + '</td><td class="g4-l">' + (r.keep ? "Keeps +" + r.keep + (done ? " (paid)" : "") : r.out ? "OUT" : "Safe") + "</td></tr>";
    }).join("") + "</tbody></table></div>";
  }
  function g5Map(v) {
    var at = {}; v.players.forEach(function (p) { if (p.sq) at[p.sq[0] + "," + p.sq[1]] = p.n; });
    var out = '<table class="g5-map"><tr><th></th>', c, r;
    for (c = 0; c < v.size; c++) out += "<th>" + G5C[c] + "</th>";
    out += "</tr>";
    for (r = 0; r < v.size; r++) { out += "<tr><th>" + (r + 1) + "</th>"; for (c = 0; c < v.size; c++) out += at[c + "," + r] != null ? '<td class="on"><button type="button" data-g5="pick" data-n="' + at[c + "," + r] + '">' + at[c + "," + r] + "</button></td>" : "<td></td>"; out += "</tr>"; }
    return out + "</table>";
  }
  // one player's board, drawn as their own page draws it: their square, every beam they fired (numbered where it met the
  // wall), the mirrors of the chosen beam, their guesses. On top, if asked, where everyone really is.
  function g5Board(v, p) {
    var S = 34, M = 24, W = M * 2 + S * v.size, out = ['<svg class="g5-board" viewBox="0 0 ' + W + " " + W + '" role="img" aria-label="' + esc(g5Who(p.n)) + "'s board\">"], c, r;
    var cx = function (c) { return M + c * S + S / 2; };
    out.push('<rect x="' + (M - 3) + '" y="' + (M - 3) + '" width="' + (S * v.size + 6) + '" height="' + (S * v.size + 6) + '" rx="6" class="g5b-frame"/>');
    for (r = 0; r < v.size; r++) for (c = 0; c < v.size; c++) out.push('<rect x="' + (M + c * S + 1) + '" y="' + (M + r * S + 1) + '" width="' + (S - 2) + '" height="' + (S - 2) + '" rx="3" class="g5b-t"/>');
    for (c = 0; c < v.size; c++) { out.push('<text x="' + cx(c) + '" y="' + (M - 8) + '" class="g5b-l">' + G5C[c] + "</text>"); out.push('<text x="' + (M - 12) + '" y="' + (cx(c) + 4) + '" class="g5b-l">' + (c + 1) + "</text>"); }
    // the squares every beam crossed: what this player has swept so far
    var swept = {};
    p.shots.forEach(function (s) { g5Trace(v.size, p.sq, s.d, s.m).cells.forEach(function (q) { swept[q[0] + "," + q[1]] = true; }); });
    Object.keys(swept).forEach(function (k) { var q = k.split(","); out.push('<rect x="' + (M + q[0] * S + 2) + '" y="' + (M + q[1] * S + 2) + '" width="' + (S - 4) + '" height="' + (S - 4) + '" rx="3" class="g5b-sw"/>'); });
    var line = function (s) {
      var tr = g5Trace(v.size, p.sq, s.d, s.m), pts = [[cx(p.sq[0]), cx(p.sq[1])]];
      tr.turns.forEach(function (q) { pts.push([cx(q[0]), cx(q[1])]); });
      var e = tr.end, ex = e[0] < 0 ? M : e[0] >= v.size ? M + S * v.size : cx(e[0]), ey = e[1] < 0 ? M : e[1] >= v.size ? M + S * v.size : cx(e[1]);
      pts.push([ex, ey]);
      return { d: "M" + pts.map(function (q) { return q[0].toFixed(1) + " " + q[1].toFixed(1); }).join(" L"), end: [ex, ey] };
    };
    var sel = g5UI.shot != null ? p.shots[g5UI.shot] : null;
    p.shots.forEach(function (s, k) {
      var L = line(s), on = sel === s, ex = Math.max(M + 9, Math.min(W - M - 9, L.end[0])), ey = Math.max(M + 9, Math.min(W - M - 9, L.end[1]));
      out.push('<path d="' + L.d + '" class="g5b-beam' + (on ? " on" : sel ? " dim" : "") + (s.r ? " rf" : "") + '"/>');
      out.push('<g class="g5b-num' + (on ? " on" : "") + '" data-g5="shot" data-k="' + k + '" transform="translate(' + ex + " " + ey + ')"><circle r="9"/><text y="4">' + (k + 1) + "</text></g>");
    });
    if (sel) sel.m.forEach(function (m) {
      var x = cx(m[0]), y = cx(m[1]), a = m[2] === "/" ? [x + 12, y - 12, x - 12, y + 12] : [x - 12, y - 12, x + 12, y + 12];
      out.push('<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + a[2] + '" y2="' + a[3] + '" class="g5b-mir"/>');
    });
    // where the others really are, only for the GM
    if (g5UI.truth) v.players.forEach(function (o) { if (o.n !== p.n && o.sq) out.push('<g class="g5b-real" transform="translate(' + cx(o.sq[0]) + " " + cx(o.sq[1]) + ')"><circle r="12"/><text y="4">' + o.n + "</text></g>"); });
    // this player's guesses
    Object.keys(p.guesses || {}).forEach(function (n) {
      var q = p.guesses[n], o = v.players.filter(function (x) { return String(x.n) === n; })[0], right = o && o.sq && o.sq[0] === q[0] && o.sq[1] === q[1];
      out.push('<g class="g5b-guess ' + (right ? "ok" : "no") + '" transform="translate(' + (cx(q[0]) + 9) + " " + (cx(q[1]) - 9) + ')"><rect x="-13" y="-8" width="26" height="15" rx="4"/><text y="4">' + n + "?</text></g>");
    });
    out.push('<g class="g5b-me" transform="translate(' + cx(p.sq[0]) + " " + cx(p.sq[1]) + ')"><circle r="14"/><text y="4">' + p.n + "</text></g>");
    return out.join("") + "</svg>";
  }
  function g5Shots(v, p) {
    if (!p.shots.length) return '<p class="g3-small">No beams fired yet.</p>';
    return '<ol class="g5-shots">' + p.shots.map(function (s, k) {
      var hits = s.hits.length ? s.hits.map(function (n) { var o = v.players.filter(function (x) { return x.n === n; })[0]; return "<b>P" + n + "</b>" + (s.dist && s.dist[n] ? " at " + s.dist[n] + " (" + g5Sq(o && o.sq) + ")" : ""); }).join(", ") : '<span class="g3-small">nobody</span>';
      return '<li class="' + (g5UI.shot === k ? "on" : "") + '"><button type="button" data-g5="shot" data-k="' + k + '"><span class="n">' + (k + 1) + '</span><span class="d">' + G5D[s.d] + (s.r ? ' <i class="rf">RANGEFINDER</i>' : "") + "<small>" + (s.m.length ? "mirrors " + s.m.map(function (m) { return g5Sq(m) + " " + m[2]; }).join(", ") : "no mirrors") + '</small></span><span class="h">' + hits + '</span><span class="t">' + g5T(s.at) + "</span></button></li>";
    }).join("") + "</ol>";
  }
  function g5Guesses(v, p) {
    var others = v.roster.filter(function (n) { return n !== p.n; });
    return '<div class="g5-gs">' + others.map(function (n) {
      var q = p.guesses[n], o = v.players.filter(function (x) { return x.n === n; })[0], right = q && o.sq && o.sq[0] === q[0] && o.sq[1] === q[1];
      return '<span class="' + (!q ? "none" : right ? "ok" : "no") + '"><b>P' + n + "</b> " + (q ? g5Sq(q) + (right ? " ✓" : " ✗ (on " + g5Sq(o.sq) + ")") : "no guess") + "</span>";
    }).join("") + "</div>";
  }
  function g5LogHtml(v, only) {
    var list = (v.log || []).filter(function (e) { return only === "all" || String(e.n) === String(only); }).slice().reverse();
    if (!list.length) return '<p class="g3-small">Nothing yet.' + ((v.log || []).length ? "" : " The log records every move from now on.") + "</p>";
    return '<ol class="g5-log">' + list.map(function (e) {
      return '<li class="k-' + e.k + '"><span class="t">' + g5T(e.at) + '</span><span class="w">' + (e.n === "T" ? '<button type="button" class="link" data-g5="tab" data-v="tester">Tester</button>' : e.n ? '<button type="button" class="link" data-g5="pick" data-n="' + e.n + '">P' + e.n + "</button>" : "GM") + '</span><span class="x">' + esc(e.t) + "</span></li>";
    }).join("") + "</ol>";
  }
  // one player, everything: their board, their beams, their guesses, what they bought, their own log
  function g5Player(v, p, open) {
    var r = (open ? v.projection : v.end ? v.end.rank : []).filter(function (x) { return x.n === p.n; })[0], mine = (v.log || []).filter(function (e) { return e.n === p.n && e.k === "buy"; });
    var facts = [
      ["Square", "<b>" + g5Sq(p.sq) + "</b>" + (p.random ? " (hidden at random)" : "")],
      ["Beams", p.shots.length + " fired of " + p.beams],
      ["Mirrors", p.mirrors + " per beam"],
      ["Rangefinders", (p.bought && p.bought.range ? (p.range || 0) + " left of " + p.bought.range : "none")],
      ["Shop", g5Bought(p) + (mine.length ? '<div class="g3-small">' + mine.map(function (e) { return g5T(e.at) + ": " + esc(e.t.replace(/^bought /, "").replace(/\. Now.*$/, "")); }).join("<br>") + "</div>" : "")],
      ["Coins now", String(p.coins)],
      ["Guesses", Object.keys(p.guesses || {}).length + " of " + (v.roster.length - 1)],
      ["Points now", r ? "<b>" + r.score + "</b> · place " + r.place + (r.keep ? " (keeps +" + r.keep + ")" : r.out ? " (OUT)" : "") : "–"],
      ["Online", p.online ? '<span class="g5-ok">● on the site now</span>' : "not now"],
      ["Practice", g5Prac(v, p.n)]
    ];
    if (p.n === "T") facts = facts.filter(function (f) { return ["Points now", "Online", "Practice"].indexOf(f[0]) < 0; }).map(function (f) { return f[0] === "Coins now" ? ["Test coins", String(p.coins)] : f; });
    var kit = p.n !== "T" && (open || v.status === "setup") ? '<details class="g3-pr" data-k="g5kit' + p.n + '"><summary><b>Change by hand</b></summary><p class="g3-small">Beams and mirrors already include what they bought. Use this only to fix something.</p><div class="row">' +
      '<label>Beams <input class="g5-in" id="g5b-' + p.n + '" type="number" min="1" max="30" value="' + p.beams + '"></label> <label>Mirrors <input class="g5-in" id="g5m-' + p.n + '" type="number" min="0" max="6" value="' + p.mirrors + '"></label> ' +
      '<button type="button" class="btn ghost" data-g5="save" data-n="' + p.n + '">Save</button></div></details>' : "";
    return '<div class="g5-pl"><div class="g5-pl-board"><div class="g5-pl-h"><h3>' + esc(p.n === "T" ? "You, as the tester" : hwho(p.n)) + '</h3><label class="g5-tog"><input type="checkbox" data-g5="truth"' + (g5UI.truth ? " checked" : "") + "> Show where everyone really is</label></div>" + g5Board(v, p) +
      '<p class="g3-small g5-key"><i class="me"></i> their square <i class="sw"></i> squares their beams crossed <i class="gs"></i> their guess (green right, red wrong) <i class="rl"></i> where others really are. Tap a beam number to see its mirrors.</p></div>' +
      '<div class="g5-pl-info"><dl class="g5-facts">' + facts.map(function (f) { return "<dt>" + f[0] + "</dt><dd>" + f[1] + "</dd>"; }).join("") + "</dl>" +
      "<h4>Beams" + (g5UI.shot != null ? ' <button type="button" class="link" data-g5="shot" data-k="-1">show all</button>' : "") + "</h4>" + g5Shots(v, p) +
      "<h4>Guesses</h4>" + g5Guesses(v, p) + kit +
      "<h4>Their log</h4>" + g5LogHtml(v, p.n) + "</div></div>";
  }
  function drawG5(v, force) {
    g5Last = v;
    var box = $("g5-box"); if (!box) return;
    // while the GM is typing in the panel, a refresh does not wipe what is being typed
    if (!force && box.contains(document.activeElement) && /^(INPUT|SELECT)$/.test(document.activeElement.tagName) && document.activeElement.type !== "checkbox") return;
    clearInterval(g5Timer);
    g5Timer = setInterval(function () { if (!document.hidden && g5Last && g5Last.status !== "none" && g5Last.status !== "done") g5Load(); }, 5000);
    var html, st = v.status;
    var steps = [["none", "Set up"], ["setup", "Players hide"], ["open", "Live"], ["done", "Counted"]], at = steps.map(function (x) { return x[0]; }).indexOf(st);
    var stepper = '<ol class="g5-steps">' + steps.map(function (x, i) { return '<li class="' + (i < at ? "past" : i === at ? "cur" : "") + '"><span>' + (i + 1) + "</span>" + x[1] + "</li>"; }).join("") + "</ol>";
    if (st === "none") {
      html = stepper + '<div class="g5-next"><p><b>Blackout is not set up.</b> Setting it up deals in the ' + v.roster.length + " players still in the game: " + esc(v.roster.map(function (n) { return "P" + n; }).join(", ")) + ". From then on they can visit the shop. The game itself shows nothing until you start it.</p>" +
        '<button type="button" class="btn" data-g5="setup">Set up Blackout</button></div>' +
        '<div class="g5-next g5-tester" style="margin-top:14px"><p><b>Your own player seat.</b> ' + (v.testerSeat ? "Sign in with the word <b class=\"g5-word\">" + esc(v.testerSeat.code) + "</b> at the front door to walk the estate as a player." : "A real seat (number 99) to walk the estate as a player, left out of every list the players see.") + "</p>" + (v.testerSeat ? "" : '<button type="button" class="btn ghost" data-g5="testerseat">Make my player seat</button>') + "</div>" +
        '<h3 class="g5-h">Practice against the bots, so far</h3>' + g5PracTable(v);
    } else {
      var P = v.players, open = st === "open", done = st === "done";
      var fired = P.reduce(function (t, p) { return t + p.shots.length; }, 0), total = P.reduce(function (t, p) { return t + p.beams; }, 0);
      var items = P.reduce(function (t, p) { var b = p.bought || {}; return t + (b.beam || 0) + (b.mirror || 0) + (b.range || 0); }, 0), spent = P.reduce(function (t, p) { return t + (p.spent || 0); }, 0);
      var guesses = P.reduce(function (t, p) { return t + Object.keys(p.guesses || {}).length; }, 0);
      var right = P.reduce(function (t, p) { return t + Object.keys(p.guesses || {}).filter(function (n) { var o = P.filter(function (x) { return String(x.n) === n; })[0], q = p.guesses[n]; return o && o.sq && o.sq[0] === q[0] && o.sq[1] === q[1]; }).length; }, 0);
      var hidden = P.filter(function (p) { return p.sq; }).length, online = P.filter(function (p) { return p.online; }).map(function (p) { return "P" + p.n; });
      var stat = function (b, s) { return "<div><b>" + b + "</b><small>" + s + "</small></div>"; };
      var stats = '<div class="g5-stats">' + stat(hidden + "/" + P.length, "hidden") + stat(fired + "/" + total, "beams fired") + stat(items, "items bought · " + spent + " coins") + stat(guesses, "guesses · " + right + " right") + stat(online.length, online.length ? "online: " + online.join(", ") : "online now") + "</div>";
      var next;
      if (st === "setup") {
        var missing = P.filter(function (p) { return !p.sq; });
        next = '<div class="g5-next"><p><b>Players are hiding.</b> Type each square as it comes in, and save. ' + (missing.length ? "Still waiting for " + missing.map(function (p) { return "P" + p.n; }).join(", ") + "." : "Everyone has a square.") + " Players can buy in the shop now. The game shows nothing until you start it.</p>" +
          '<div class="row"><button type="button" class="btn" data-g5="start"' + (missing.length ? " disabled" : "") + ">Start Blackout</button>" + (missing.length ? '<button type="button" class="btn ghost" data-g5="startrandom">Start, hiding the ' + missing.length + " without a square at random</button>" : "") + "</div></div>";
      } else if (open) {
        next = '<div class="g5-next"><p><b>Blackout is live</b> since ' + esc(htime(v.startedAt)) + ". Players fire and guess in their own time and can change guesses until you count. The count pays +" + v.prizes.join(", +") + " to the top three and sends the last " + v.outs + " out.</p>" +
          '<div class="row"><button type="button" class="btn" data-g5="count">Run the count</button><button type="button" class="btn ghost" data-g5="shade">' + (v.shade ? "Helper ON · turn off" : "Helper OFF · turn on") + "</button></div></div>";
      } else next = '<div class="g5-next"><p><b>Blackout is over.</b> Counted ' + esc(htime(v.end.at)) + ". The winners are paid and the last " + v.outs + " are out.</p></div>";
      var tabs = (st === "setup" ? [["squares", "Squares"]] : []).concat([["players", "Players"], ["count", done ? "The count" : "Count now"], ["map", "Map"], ["log", "Game log · " + (v.log || []).length], ["practice", "Practice"]], done ? [] : [["tester", "You · tester"]]);
      if (!g5UI.tab || !tabs.some(function (t) { return t[0] === g5UI.tab; })) g5UI.tab = st === "setup" ? "squares" : "players";
      var tabbar = '<div class="g5-tabs">' + tabs.map(function (t) { return '<button type="button" data-g5="tab" data-v="' + t[0] + '" class="' + (g5UI.tab === t[0] ? "on" : "") + '">' + t[1] + "</button>"; }).join("") + "</div>";
      var body = "";
      if (g5UI.tab === "squares") {
        body = '<div class="g3-prwrap"><table class="g3-t g4-t"><thead><tr><th>Player</th><th>Square</th><th></th><th>Shop</th><th>Coins</th><th>Practice</th></tr></thead><tbody>' + P.map(function (p) {
          return '<tr><td class="g4-l">' + esc(hwho(p.n)) + '</td><td><input class="g5-in g5-sq" id="g5s-' + p.n + '" type="text" maxlength="3" value="' + (p.sq ? g5Sq(p.sq) : "") + '" placeholder="C7" aria-label="Square for Player ' + p.n + '"></td><td><button type="button" class="btn ghost" data-g5="savesq" data-n="' + p.n + '">Save</button></td><td class="g4-l">' + g5Bought(p) + "</td><td>" + p.coins + '</td><td class="g4-l">' + g5Prac(v, p.n) + "</td></tr>";
        }).join("") + '</tbody></table></div><p class="g3-small">A letter A to ' + G5C[v.size - 1] + " and a number 1 to " + v.size + ", like C7. Two players cannot share a square. Squares are fixed once you start.</p>" + g5Map(v);
      } else if (g5UI.tab === "players") {
        if (g5UI.sel == null || !P.some(function (p) { return p.n === g5UI.sel; })) g5UI.sel = P[0].n;
        var chips = '<div class="g5-chips">' + P.map(function (p) {
          return '<button type="button" data-g5="pick" data-n="' + p.n + '" class="' + (g5UI.sel === p.n ? "on" : "") + '"><b>P' + p.n + (p.online ? ' <i class="g5-ok">●</i>' : "") + "</b><small>" + g5Sq(p.sq) + " · " + p.shots.length + "/" + p.beams + "</small></button>";
        }).join("") + "</div>";
        var sp = P.filter(function (p) { return p.n === g5UI.sel; })[0];
        body = chips + (sp.sq ? g5Player(v, sp, open) : '<p class="g3-small">' + esc(hwho(sp.n)) + " has no square yet. Type it in under Squares.</p>" + '<h4>Shop</h4><p>' + g5Bought(sp) + "</p><h4>Their log</h4>" + g5LogHtml(v, sp.n));
      } else if (g5UI.tab === "count") {
        body = '<p class="g3-small">' + (done ? "The count as it was run." : "What the count would do if you ran it now. It changes as players guess.") + "</p>" + g5Rank(done ? v.end.rank : v.projection || [], done) + (open ? '<div class="row"><button type="button" class="btn" data-g5="count">Run the count</button></div>' : "");
      } else if (g5UI.tab === "practice") {
        body = g5PracTable(v);
      } else if (g5UI.tab === "tester") {
        var T = v.tester || { sq: null, beams: 10, mirrors: 2, range: 0, bought: {}, spent: 0, shots: [], guesses: {}, coins: v.testCoins };
        var TS = v.testerSeat;
        var seatCard = '<div class="g5-next g5-tester"><p><b>Your own player seat.</b> A real seat, number 99, with an avatar you choose: walk the estate, visit the shop and play Blackout exactly as a player does. It is left out of every list and line-up the players see. In Blackout it is this tester.</p>' +
          (TS ? '<p>Sign in with the word <b class="g5-word">' + esc(TS.code) + "</b> at the front door, in a browser or private window where you are not signed in as a player. " + (TS.entered ? "The seat is in the estate." : TS.avatar ? "It has its avatar; it has not entered yet." : "It has no avatar yet: choose one when you sign in.") + "</p>"
            : '<div class="row"><button type="button" class="btn" data-g5="testerseat">Make my player seat</button></div>') + "</div>";
        body = seatCard + '<div class="g5-next g5-tester"><p><b>Your tester seat.</b> Play the real game exactly as players see it, on a square of your own, with ' + v.testCoins + " free test coins for the shop. Nobody else's beams hit the tester, no one can guess it, and the count leaves it out. Your beams do cross the real players.</p>" +
          '<div class="row"><label>Tester\'s square <input class="g5-in g5-sq" id="g5s-T" type="text" maxlength="3" value="' + (T.sq ? g5Sq(T.sq) : "") + '" placeholder="E5"' + (T.shots.length ? " disabled" : "") + '></label> <button type="button" class="btn ghost" data-g5="savetester"' + (T.shots.length ? " disabled" : "") + ">Save</button></div>" +
          '<div class="row"><a class="btn" href="/blackout.html?tester=1" target="_blank" rel="noopener">Open the tester\'s game</a> <a class="btn ghost" href="/blackout.html?tester=1&shop=1" target="_blank" rel="noopener">Open the tester\'s shop</a> <button type="button" class="btn ghost" data-g5="freshtester">Start the tester afresh</button></div>' +
          '<p class="g3-small">' + (T.shots.length ? "The square is fixed now that the tester has fired. Start afresh to move it. " : "") + "Starting afresh clears the tester's beams, guesses and purchases and gives back the test coins.</p></div>" +
          (T.sq ? g5Player(v, Object.assign({}, T, { n: "T" }), open) : "");
      } else if (g5UI.tab === "map") {
        body = '<p class="g3-small">Where everyone really is. Tap a number to open that player.</p>' + g5Map(v);
      } else {
        var opt = function (val, label) { return '<option value="' + val + '"' + (g5UI.log === String(val) ? " selected" : "") + ">" + label + "</option>"; };
        body = '<div class="row"><label>Show <select id="g5-logf" data-g5="logf">' + opt("all", "everyone") + opt("0", "you (GM)") + opt("T", "the tester") + P.map(function (p) { return opt(p.n, "P" + p.n); }).join("") + "</select></label></div>" + g5LogHtml(v, g5UI.log);
      }
      html = stepper + next + stats + tabbar + '<div class="g5-body">' + body + "</div>" + (st !== "done" ? '<details class="g3-pr g5-danger" data-k="g5danger"><summary>Take it all back</summary><p class="g3-small">Deletes Blackout and gives back every coin spent in its shop. Only possible before anyone has fired.</p><button type="button" class="btn ghost" data-g5="reset">Take Blackout back</button></details>' : "");
    }
    if (force || html !== drawG5.last) { drawG5.last = html; setKeepingOpen(box, html); }
    box.onclick = g5Click;
    box.onchange = function (e) {
      if (e.target.matches('[data-g5="truth"]')) { g5UI.truth = e.target.checked; drawG5(g5Last, true); }
      if (e.target.matches('[data-g5="logf"]')) { g5UI.log = e.target.value; drawG5(g5Last, true); }
    };
  }
  function g5Click(ev) {
    var v = g5Last, b = ev.target.closest("[data-g5]"); if (!v || !b) return;
    var what = b.getAttribute("data-g5"), n = Number(b.getAttribute("data-n"));
    if (what === "truth" || what === "logf") return;
    if (what === "tab") { g5UI.tab = b.getAttribute("data-v"); return drawG5(v, true); }
    if (what === "pick") { g5UI.tab = "players"; g5UI.sel = n; g5UI.shot = null; drawG5(v, true); var t = $("g5-box"); if (t && t.scrollIntoView) t.scrollIntoView({ block: "start", behavior: "smooth" }); return; }
    if (what === "shot") { var k = Number(b.getAttribute("data-k")); g5UI.shot = k < 0 || g5UI.shot === k ? null : k; return drawG5(v, true); }
    if (what === "setup") {
      if (!window.confirm("Set up Blackout for these " + v.roster.length + " players?\n\nThey can visit the shop from now on. The game shows nothing until you start it.")) return;
      return g5Do({ do: "setup" }, "Blackout is set up. Type in the squares.");
    }
    if (what === "savesq") return g5Do({ do: "player", n: n, sq: $("g5s-" + n).value.trim() }, "P" + n + " saved.");
    if (what === "save") return g5Do({ do: "player", n: n, beams: Number($("g5b-" + n).value), mirrors: Number($("g5m-" + n).value) }, "P" + n + " changed.");
    if (what === "start" || what === "startrandom") {
      if (!window.confirm("Start Blackout now?\n\nSquares are fixed from here. Players can fire at once.")) return;
      return g5Do({ do: "start", random: what === "startrandom" }, "Blackout has begun.");
    }
    if (what === "testerseat") return g5Do({ do: "testerseat" }, "Your seat is made. Sign in with its word.");
    if (what === "savetester") return g5Do({ do: "tester", sq: $("g5s-T").value.trim() }, "The tester's square is saved.");
    if (what === "freshtester") {
      if (!window.confirm("Start the tester afresh? Its beams, guesses and purchases are cleared.")) return;
      return g5Do({ do: "tester", fresh: true }, "The tester starts afresh.");
    }
    if (what === "shade") return g5Do({ do: "shade", on: !v.shade }, v.shade ? "The helper is off." : "The helper is on.");
    if (what === "count") {
      var idle = v.players.filter(function (p) { return !p.shots.length; });
      if (!window.confirm("Run the count now?\n\n" + (idle.length ? idle.length + " player" + (idle.length === 1 ? " has" : "s have") + " not fired a single beam.\n\n" : "") + "The top three are paid, the last " + v.outs + " go out, and everything is shown to everyone. It cannot be undone.")) return;
      return g5Do({ do: "count" }, "Counted.");
    }
    if (what === "reset") {
      if (!window.confirm("Take Blackout back? Every square typed in is lost, and every coin spent in its shop goes back.")) return;
      return g5Do({ do: "reset" }, "Taken back.");
    }
  }
  // ----- Game 7: The Hundred, the final. The only game on the console now. Every finalist's run move by move (where Wick's
  // traps were and are right now, his nerve, every letter, place and guess, refused ones too, every bar), when they come and
  // from what; the count it would run; every practice game against the bots in full; the tester; a log of every move. -----
  var g7Last = null, g7Timer = null, g7Busy = false, g7UI = { tab: null, sel: null, log: "all", logk: "all", pk: null, pg: null, pgData: null, pgBusy: false };
  function g7CP(k) { return 10 * k * (k + 9); }
  function g7Load() {
    if (g7Busy) return;
    g7Busy = true;
    return api("GET", "/api/host/hundred").then(function (v) { g7Busy = false; drawG7(v); g7PgRefresh(); }).catch(function () { g7Busy = false; });
  }
  function g7Do(body, done) {
    return api("POST", "/api/host/hundred", body).then(function (r) { if (done) toast(done); if (r && r.view) drawG7(r.view, true); return r; }).catch(function (err) {
      if (!body.force && /not in the word list/.test(err.message) && window.confirm(err.message + "\n\nSave it anyway?")) return g7Do(Object.assign({}, body, { force: true }), done);
      toast(err.message); });
  }
  // one practice game in full, fetched when it is opened (and again while it is still being played)
  function g7PgLoad() {
    if (!g7UI.pk || !g7UI.pg || g7UI.pgBusy) return;
    g7UI.pgBusy = true;
    api("GET", "/api/host/hundred/practice?k=" + encodeURIComponent(g7UI.pk) + "&id=" + encodeURIComponent(g7UI.pg)).then(function (r) { g7UI.pgBusy = false; g7UI.pgData = r.game; if (g7Last) drawG7(g7Last, true); }).catch(function (e) { g7UI.pgBusy = false; toast(e.message); });
  }
  function g7PgRefresh() { if (g7UI.tab === "practice" && g7UI.pg && (!g7UI.pgData || g7UI.pgData.id !== g7UI.pg || !g7UI.pgData.end)) g7PgLoad(); }
  function g7Ago(t) { if (!t) return "never"; var s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? s + "s ago" : s < 3600 ? Math.floor(s / 60) + "m ago" : s < 86400 ? Math.floor(s / 3600) + "h " + Math.floor((s % 3600) / 60) + "m ago" : htime(t); }
  function g7Dur(ms) { if (ms == null || ms < 0) return "–"; var s = Math.round(ms / 1000); return s < 60 ? s + "s" : s < 3600 ? Math.floor(s / 60) + "m " + (s % 60) + "s" : Math.floor(s / 3600) + "h " + Math.floor((s % 3600) / 60) + "m"; }
  function g7Clock(t) { return t ? new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" }) : "–"; }
  function g7Who(k) { return k === "T" ? "Tester" : k === 0 || k === "0" ? "You (GM)" : "P" + k; }
  function g7Pct(a, b) { return b ? Math.round((a / b) * 100) + "%" : "–"; }
  // where a run stands: a word for the chip, and its colour
  function g7State(R) {
    if (!R) return ["Not begun", "idle"];
    if (R.solved) return R.bars != null ? ["Opened · took " + R.bars, "gold"] : ["Opened · at the gold", "gold"];
    if (R.over) return ["Shut out", "red"];
    if (R.dead) return ["No hearts · at the door", "amber"];
    if (R.end === true) return ["Finished", "red"];
    return ["Playing · round " + (R.hist ? R.hist.length + 1 : 1), "blue"];
  }
  function g7Chip(R) { var s = g7State(R); return '<span class="g7-chip ' + s[1] + '">' + esc(s[0]) + "</span>"; }
  function g7Hearts(n, max) { var h = ""; for (var i = 0; i < (max || 4); i++) h += '<i class="g7-h' + (i < n ? "" : " off") + '">♥</i>'; return '<span class="g7-hs">' + h + "</span>"; }
  function g7Tiles(got, placed) {
    var pl = (placed || "").split(""), free = (got || "").split(""), out = "";
    pl.forEach(function (c, i) { if (c && c !== "·") { var j = free.indexOf(c); if (j >= 0) free.splice(j, 1); out += '<span class="g7-t on">' + esc(c) + "<sub>" + (i + 1) + "</sub></span>"; } });
    free.forEach(function (c) { out += '<span class="g7-t">' + esc(c) + "</span>"; });
    return out ? '<span class="g7-ts">' + out + "</span>" : '<span class="g7-none">none yet</span>';
  }
  // the board: what was burned (gold safe, red caught), where Wick's traps sit right now (GM only), and last round's traps
  function g7Board(R, big) {
    var H = R.hist || [], burnt = {}, now = {}, ghost = {}, last = H.length ? H[H.length - 1] : null, lastX = last ? last[0] : 0;
    H.forEach(function (e) { burnt[e[0]] = e[1] ? "h" : "s"; });
    (R.next || []).forEach(function (x) { now[x] = 1; });
    if (last && !R.over && last[5]) last[5].forEach(function (x) { if (!burnt[x] && !now[x]) ghost[x] = 1; });
    var c = big ? 36 : 14, side = big ? 46 : 0, W = 10 * c + side, Hh = 10 * c, o = '<svg class="g7-board' + (big ? " big" : "") + '" viewBox="0 0 ' + W + " " + Hh + '" role="img" aria-label="The board">';
    for (var x = 1; x <= 100; x++) {
      var r = Math.floor((x - 1) / 10), col = (x - 1) % 10, cx = col * c + c / 2, cy = r * c + c / 2, k = burnt[x] || (now[x] ? "t" : ghost[x] ? "g" : "");
      o += '<circle class="g7c ' + k + (x === lastX ? " l" : "") + '" cx="' + cx + '" cy="' + cy + '" r="' + (c * 0.4).toFixed(1) + '"><title>' + x + (burnt[x] === "h" ? ": caught" : burnt[x] === "s" ? ": burned, safe" : now[x] ? ": a trap right now" : ghost[x] ? ": a trap last round" : "") + "</title></circle>";
      if (big) o += '<text class="g7n ' + k + '" x="' + cx + '" y="' + (cy + 4) + '">' + x + "</text>";
    }
    if (big && R.rows) for (var rr = 0; rr < 10; rr++) { var left = 0; for (var q = rr * 10 + 1; q <= rr * 10 + 10; q++) if (!burnt[q]) left++; o += '<text class="g7rc' + (R.rows[rr] ? " on" : "") + '" x="' + (10 * c + side - 4) + '" y="' + (rr * c + c / 2 + 4) + '">' + R.rows[rr] + "/" + left + "</text>"; }
    return o + "</svg>";
  }
  // the bank, round by round, against the levels it climbs through; a red mark wherever Wick caught them
  function g7BankChart(R) {
    var H = R.hist || []; if (!H.length) return "";
    var tot = 0, pts = [[0, 0]], hits = [];
    H.forEach(function (e, i) { tot += e[4] || 0; pts.push([i + 1, tot]); if (e[1]) hits.push([i + 1, tot]); });
    var top = Math.max(g7CP(1), tot) * 1.1, W = 560, Hh = 170, L = 40, B = 22, sx = function (i) { return L + (i / Math.max(1, H.length)) * (W - L - 10); }, sy = function (v) { return Hh - B - (v / top) * (Hh - B - 10); };
    var o = '<svg class="g7-chart" viewBox="0 0 ' + W + " " + Hh + '" role="img" aria-label="Bank by round">';
    for (var k = 1; g7CP(k) <= top; k++) o += '<line class="lv" x1="' + L + '" x2="' + (W - 10) + '" y1="' + sy(g7CP(k)) + '" y2="' + sy(g7CP(k)) + '"/><text class="lvt" x="' + (L - 4) + '" y="' + (sy(g7CP(k)) + 4) + '">L' + k + "</text>";
    o += '<polyline class="bank" points="' + pts.map(function (p) { return sx(p[0]).toFixed(1) + "," + sy(p[1]).toFixed(1); }).join(" ") + '"/>';
    hits.forEach(function (p) { o += '<circle class="hit" cx="' + sx(p[0]) + '" cy="' + sy(p[1]) + '" r="4"/>'; });
    o += '<text class="ax" x="' + L + '" y="' + (Hh - 4) + '">round 1</text><text class="ax e" x="' + (W - 10) + '" y="' + (Hh - 4) + '">round ' + H.length + " · " + tot.toLocaleString() + " banked</text>";
    return o + "</svg>";
  }
  // how risky each burn was (traps in its row over numbers left in it); red where it was a trap
  function g7RiskChart(R) {
    var H = R.hist || []; if (!H.length) return "";
    var W = 560, Hh = 170, L = 40, B = 18, bw = (W - L - 10) / H.length;
    var o = '<svg class="g7-chart" viewBox="0 0 ' + W + " " + Hh + '" role="img" aria-label="Risk taken each round">';
    [0.25, 0.5].forEach(function (v) { var y = Hh - B - v * (Hh - B - 8); o += '<line class="lv" x1="' + L + '" x2="' + (W - 10) + '" y1="' + y + '" y2="' + y + '"/><text class="lvt" x="' + (L - 4) + '" y="' + (y + 4) + '">' + v * 100 + "%</text>"; });
    H.forEach(function (e, i) { var f = e[3] ? e[2] / e[3] : 0, h = Math.max(1.5, f * (Hh - B - 8)); o += '<rect class="rb' + (e[1] ? " hit" : "") + '" x="' + (L + i * bw + bw * 0.15).toFixed(1) + '" y="' + (Hh - B - h).toFixed(1) + '" width="' + Math.max(1, bw * 0.7).toFixed(1) + '" height="' + h.toFixed(1) + '"><title>Round ' + (i + 1) + ": " + e[0] + ", " + e[2] + " traps among " + e[3] + (e[1] ? ", caught" : "") + "</title></rect>"; });
    o += '<text class="ax" x="' + L + '" y="' + (Hh - 3) + '">chance of a trap under each pick</text>';
    return o + "</svg>";
  }
  // every move in order: burns, levels, refused guesses, the door, the bars
  function g7Timeline(R) {
    var H = R.hist || [], ev = [], tot = 0, hearts = 4, prev = R.began || R.t0 || 0, seq = 0;
    H.forEach(function (e, i) { tot += e[4] || 0; if (e[1]) hearts--; ev.push({ t: e[7], o: seq++, r: i + 1, html: "<td>" + (i + 1) + "</td><td><b>" + e[0] + "</b></td><td>" + e[2] + " of " + e[3] + " <small>(" + g7Pct(e[2], e[3]) + ")</small></td><td>" + (e[1] ? '<span class="g5-no">Caught</span>' : '<span class="g5-ok">+' + e[4] + "</span>") + "</td><td>" + tot.toLocaleString() + "</td><td>" + hearts + "</td><td>" + (e[6] == null ? "–" : e[6]) + "</td>" }); });
    (R.levels || R.lv || []).forEach(function (l) { ev.push({ t: l[0], o: seq++, r: (l[1] || 1) - 0.5, html: '<td colspan="7" class="g7-ev lv">Level · ' + (l[2] === "L" ? "took a letter: <b>" + esc(l[3]) + "</b>" : l[2] === "C" ? "<b>took the clue</b>" : "placed <b>" + esc(l[3]) + "</b> as letter " + ((l[4] == null ? 0 : l[4]) + 1)) + "</td>" }); });
    (R.refused || R.no || []).forEach(function (n) { ev.push({ t: n[0], o: seq++, r: 999, html: '<td colspan="7" class="g7-ev no">Door · typed <b>' + esc(n[1]) + "</b>, refused (" + esc(n[2]) + "). No try used.</td>" }); });
    (R.guesses || []).forEach(function (gs, i) { var ok = R.solved && i === R.guesses.length - 1; ev.push({ t: i === R.guesses.length - 1 ? R.doorAt || null : null, o: seq++, r: 1000, html: '<td colspan="7" class="g7-ev ' + (ok ? "ok" : "bad") + '">Door · tried <b>' + esc(gs) + "</b>: " + (ok ? "the vault opens" + (R.openAt != null ? " after " + R.openAt + " rounds" : "") : "wrong, the door stays shut") + "</td>" }); });
    if (R.bars != null) ev.push({ t: R.takeAt || null, o: seq++, r: 1001, html: '<td colspan="7" class="g7-ev ok">Vault · took <b>' + R.bars + "</b> bars</td>" });
    ev.sort(function (a, b) { return a.t && b.t ? a.t - b.t || a.o - b.o : a.r - b.r || a.o - b.o; });
    if (!ev.length) return '<p class="g3-small">No moves yet.</p>';
    return '<div class="g3-prwrap"><table class="g3-t g4-t g7-tl"><thead><tr><th>Round</th><th>Burned</th><th>Traps in its row</th><th>Result</th><th>Bank</th><th>♥</th><th>Wick\'s nerve</th><th>When</th><th>Gap</th></tr></thead><tbody>' +
      ev.map(function (e) { var gap = e.t && prev ? g7Dur(e.t - prev) : "–"; if (e.t) prev = e.t; return "<tr>" + e.html + "<td>" + g7Clock(e.t) + "</td><td>" + gap + "</td></tr>"; }).join("") + "</tbody></table></div>";
  }
  // a run in full: real (from the server) or a practice game (as its page reported it)
  function g7RunDetail(R, label, opts) {
    opts = opts || {};
    if (!R) return "<h3>" + esc(label) + '</h3><p class="g3-small">' + (opts.empty || "Has not begun the real run.") + "</p>";
    var H = R.hist || [], caught = H.filter(function (e) { return e[1]; }).length, start = R.began || R.t0, played = (R.at || 0) - (start || 0), pl = (R.placed || "").replace(/·/g, "").length;
    var lvlNext = R.cpNext || g7CP((R.earned || 0) + 1);
    var facts = [
      ["Where", g7Chip(R)],
      ["Began", esc(htime(start)) + " · last move " + esc(g7Ago(R.at)) + " · " + g7Dur(played) + " in all"],
      ["Rounds", H.length + " burned · " + caught + " caught · " + (H.length - caught) + " safe"],
      ["Hearts", g7Hearts(R.lives, 4)],
      ["Banked", "<b>" + (R.score || 0).toLocaleString() + "</b> · level " + (R.earned || 0) + " · " + Math.max(0, lvlNext - (R.score || 0)) + " to level " + ((R.earned || 0) + 1) + ((R.earned || 0) > (R.spent || 0) ? ' · <span class="g5-no">' + ((R.earned || 0) - (R.spent || 0)) + " unspent</span>" : "")],
      ["Letters", g7Tiles(R.got, R.placed) + ' <small class="g7-sub">' + (R.got || "").length + " held, " + pl + " placed</small>"],
    ];
    if (R.deal) facts.push(["Deal order", '<span class="g7-ts">' + R.deal.split("").map(function (c, i) { return '<span class="g7-t' + (i < (R.got || "").length ? " on" : i === (R.got || "").length ? " nx" : " dim") + '">' + esc(c) + "</span>"; }).join("") + '</span> <small class="g7-sub">gold: held · ringed: the next letter a level gives</small>']);
    var tookClue = R.clueOn || (R.lv || R.levels || []).some(function (l) { return l[2] === "C"; });
    var shown = R.clues && R.clues.length ? R.clues : null, trueC = opts.trueClue || "", lieC = opts.lieClue || "";
    var clueSeen = shown ? " · shown " + shown.map(function (x) { return "“" + esc(x) + "”" + (lieC && x === lieC ? ' <small class="g5-no">lie</small>' : trueC && x === trueC ? ' <small class="g5-ok">true</small>' : ""); }).join(" then ") : "";
    facts.push(["Clue", tookClue ? '<span class="g5-ok">taken</span>' + (R.clueAt ? " at round " + R.clueAt : "") + clueSeen : '<span class="g7-sub">not taken</span>']);
    facts.push(["Door", (R.guesses && R.guesses.length ? R.guesses.map(function (gs, i) { var ok = R.solved && i === R.guesses.length - 1; return "<b>" + esc(gs) + "</b> " + (ok ? '<span class="g5-ok">✓</span>' : '<span class="g5-no">✕</span>'); }).join(", ") : "not tried") + ((R.refused || R.no || []).length ? " · " + (R.refused || R.no).length + " refused" : "")]);
    facts.push(["Bars", R.bars != null ? "<b>" + R.bars + "</b>" + (R.takeAt ? " · " + esc(g7Clock(R.takeAt)) : "") : "–"]);
    if (opts.seen !== undefined) facts.push(["Visits", opts.seen ? opts.seen.n + " · first " + esc(htime(opts.seen.first)) + " · last " + esc(g7Ago(opts.seen.last)) + (opts.seen.ua ? " · " + esc(opts.seen.ua) : "") : "never opened the page"]);
    if (R.next) facts.push(["Wick now", R.next.length + " traps down for round " + (H.length + 1) + ' (red rings) · nerve <b>' + R.nerve + "</b>" + (R.trust ? ' · trusts the digit habit ×' + R.trust[0] + ", the same spot ×" + R.trust[1] + ", going back ×" + R.trust[2] : "")]);
    else if (R.nerve != null) facts.push(["Wick's nerve", "<b>" + R.nerve + "</b> (what he thinks one of their hearts is worth to them, in points)"]);
    var read = (R.read || []).length ? '<h4>' + esc(opts.readLabel || "What Wick learned about " + label) + '</h4><ul class="g7-read">' + R.read.map(function (q) { return "<li>" + esc(q.text) + "</li>"; }).join("") + "</ul>" : "";
    return '<div class="g7-run"><div class="g7-run-l"><h3>' + esc(label) + "</h3>" + g7Board(R, true) +
      '<p class="g5-key g7-key"><i class="s"></i>burned, safe <i class="h"></i>caught' + (R.next ? ' <i class="t"></i>Wick\'s traps now' : "") + ' <i class="g"></i>last round\'s traps</p></div>' +
      '<div class="g7-run-r"><dl class="g5-facts">' + facts.map(function (f) { return "<dt>" + f[0] + "</dt><dd>" + f[1] + "</dd>"; }).join("") + "</dl></div></div>" +
      (H.length ? '<div class="g7-charts"><div><h4>The bank, round by round</h4>' + g7BankChart(R) + '</div><div><h4>Risk taken each round</h4>' + g7RiskChart(R) + "</div></div>" : "") + read +
      (opts.extra || "") + "<h4>Every move</h4>" + g7Timeline(R);
  }
  // the count: every finalist, who opened and took what, and what follows
  function g7Count(v, c, done) {
    if (!c) return '<p class="g3-small">Nothing to count yet.</p>';
    var res = c.res, P = v.players || [];
    var rows = c.all.map(function (o) { var p = P.filter(function (q) { return q.n === o.id; })[0], R = p && p.run, still = R && !R.over && !(R.solved && R.bars != null); return "<tr><td>" + esc(hwho(o.id)) + "</td><td>" + (o.open ? "<b>" + o.bars + "</b> bars" : still && !done ? '<span class="g7-chip blue">still playing</span>' : "did not open") + "</td><td>" + (o.open ? o.at + " rounds" : "–") + "</td><td>" + (res && res.winners.indexOf(o.id) >= 0 ? (res.tie ? "tied" : "<b class=\"g5-ok\">wins</b>") : res && res.steps && res.steps.some(function (st) { return st.out.indexOf(o.id) >= 0; }) ? '<span class="g5-no">out: greediest</span>' : o.open ? "" : "–") + "</td></tr>"; }).join("");
    var steps = res && res.steps ? res.steps.map(function (st) { return "<li>Total " + st.sum + " is over 100: " + esc(st.out.map(function (n) { return "P" + n; }).join(" and ")) + " out (the greediest).</li>"; }).join("") : "";
    var total = c.all.reduce(function (a, o) { return a + (o.open ? o.bars : 0); }, 0);
    var verdict = !res ? "Nobody has opened the vault." : res.solo ? "Only P" + res.winners[0] + " opened: P" + res.winners[0] + " wins Dark Post." : !res.winners.length ? "Nobody survives the count." : res.tie ? "A tie between " + esc(res.winners.map(function (n) { return "P" + n; }).join(" and ")) + ": run a tiebreaker." : "P" + res.winners[0] + " wins Dark Post" + (res.early ? " (tied on bars, opened in fewer rounds)" : "") + ".";
    return (done ? "" : '<p class="g3-small">What the count would do if you ran it now. Runs still going count as not opened.</p>') +
      '<div class="g5-stats g7-mini"><div><b>' + total + '</b><small>bars taken in all</small></div><div><b>' + c.all.filter(function (o) { return o.open; }).length + "</b><small>opened the vault</small></div><div><b>" + (total > 100 ? '<span class="g5-no">over</span>' : "fits") + "</b><small>" + (total > 100 ? "the greediest go" : "nobody goes out") + "</small></div></div>" +
      '<div class="g3-prwrap"><table class="g3-t g4-t"><thead><tr><th>Finalist</th><th>Took</th><th>Opened after</th><th>' + (done ? "Result" : "Would be") + "</th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
      (steps ? "<ol>" + steps + "</ol>" : "") + '<p class="g7-verdict">' + verdict + "</p>";
  }
  // practice: everyone's games against the bots, summed up; one player's games; one game in full
  function g7PracSum(G) {
    var fin = G.filter(function (x) { return x.end; }), op = fin.filter(function (x) { return x.solved; }), won = fin.filter(function (x) { return x.won; });
    var avg = function (a, f) { return a.length ? Math.round(a.reduce(function (s, x) { return s + (f(x) || 0); }, 0) / a.length * 10) / 10 : "–"; };
    var time = G.reduce(function (s, x) { return s + Math.max(0, (x.at || 0) - (x.t0 || 0)); }, 0);
    return { n: G.length, fin: fin.length, left: G.filter(function (x) { return !x.end; }).length, op: op.length, won: won.length, rounds: avg(fin, function (x) { return x.rounds; }), letters: avg(fin, function (x) { return x.letters; }), bars: avg(op.filter(function (x) { return x.bars != null; }), function (x) { return x.bars; }), best: G.reduce(function (m, x) { return Math.max(m, x.score || 0); }, 0), time: time };
  }
  function g7PracResult(x) { return x.abandoned ? '<span class="g7-chip idle">abandoned</span>' : !x.end ? (Date.now() - (x.at || 0) < 120000 ? '<span class="g7-chip blue">playing now</span>' : '<span class="g7-chip idle">left halfway</span>') : x.won ? '<span class="g7-chip gold">won vs bots</span>' : x.solved ? '<span class="g7-chip amber">opened · ' + (x.bars != null ? x.bars + " bars" : "no bars") + "</span>" : '<span class="g7-chip red">shut out</span>'; }
  function g7Prac(v) {
    var P = v.practice || {}, ks = Object.keys(P).sort(function (a, b) { return (P[b].at || 0) - (P[a].at || 0); });
    if (!ks.length) return '<p class="g3-small">Nobody has practised yet. Every practice game against the bots shows up here as it is played: every burn, letter, guess and bar.</p>';
    var all = [], h;
    ks.forEach(function (k) { all = all.concat(P[k].games || []); });
    var tot = g7PracSum(all);
    h = '<div class="g5-stats"><div><b>' + tot.n + "</b><small>practice games kept</small></div><div><b>" + tot.fin + "</b><small>finished · " + tot.left + " left halfway</small></div><div><b>" + g7Pct(tot.op, tot.fin) + "</b><small>opened the vault</small></div><div><b>" + g7Pct(tot.won, tot.fin) + "</b><small>won against the bots</small></div><div><b>" + g7Dur(tot.time) + "</b><small>spent practising</small></div></div>";
    h += '<div class="g3-prwrap"><table class="g3-t g4-t g7-click"><thead><tr><th>Player</th><th>Games</th><th>Finished</th><th>Left</th><th>Opened</th><th>Won</th><th>Avg rounds</th><th>Avg letters</th><th>Avg bars</th><th>Best bank</th><th>Time</th><th>Last</th></tr></thead><tbody>' + ks.map(function (k) {
      var s = g7PracSum(P[k].games || []);
      return '<tr data-g7="pk" data-k="' + esc(k) + '" class="' + (g7UI.pk === k ? "on" : "") + '"><td><b>' + esc(k === "T" ? "Tester" : hwho(Number(k))) + "</b></td><td>" + s.n + "</td><td>" + s.fin + "</td><td>" + s.left + "</td><td>" + s.op + " <small>(" + g7Pct(s.op, s.fin) + ")</small></td><td>" + s.won + "</td><td>" + s.rounds + "</td><td>" + s.letters + "</td><td>" + s.bars + "</td><td>" + s.best.toLocaleString() + "</td><td>" + g7Dur(s.time) + "</td><td>" + esc(g7Ago(P[k].at)) + "</td></tr>";
    }).join("") + "</tbody></table></div>";
    var k = g7UI.pk && P[g7UI.pk] ? g7UI.pk : null;
    if (k) {
      var G = (P[k].games || []).slice().sort(function (a, b) { return b.t0 - a.t0; });
      h += "<h3>" + esc(k === "T" ? "Tester" : hwho(Number(k))) + " · every practice game</h3>" + '<div class="g3-prwrap"><table class="g3-t g4-t g7-click"><thead><tr><th>Began</th><th>Word</th><th>Result</th><th>Rounds</th><th>Caught</th><th>Letters</th><th>Bank</th><th>Guess</th><th>Length</th></tr></thead><tbody>' + G.map(function (x) {
        return '<tr data-g7="pg" data-id="' + esc(x.id) + '" class="' + (g7UI.pg === x.id ? "on" : "") + '"><td>' + esc(htime(x.t0)) + "</td><td><b>" + esc(x.word) + "</b></td><td>" + g7PracResult(x) + "</td><td>" + x.rounds + "</td><td>" + x.caught + "</td><td>" + x.letters + (x.placed ? " <small>(" + x.placed + " placed)</small>" : "") + "</td><td>" + (x.score || 0).toLocaleString() + "</td><td>" + esc((x.guesses || []).join(", ") || "–") + "</td><td>" + g7Dur((x.at || 0) - (x.t0 || 0)) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
      var d = g7UI.pgData && g7UI.pgData.id === g7UI.pg ? g7UI.pgData : null;
      if (g7UI.pg && !d) h += '<p class="g3-small">Loading the game.</p>';
      if (d) {
        var stand = (d.stand || []).length ? '<h4>The stand-ins and the count</h4><div class="g3-prwrap"><table class="g3-t g4-t"><thead><tr><th>Seat</th><th>Opened</th><th>Bars</th><th>After</th></tr></thead><tbody>' + d.stand.map(function (o) { return "<tr><td>" + (o.me ? "<b>Them</b>" : "P" + o.id + " (bot)") + "</td><td>" + (o.open ? "yes" : "no") + "</td><td>" + (o.open ? o.bars : "–") + "</td><td>" + (o.open ? o.at + " rounds" : "–") + "</td></tr>"; }).join("") + "</tbody></table></div>" +
          (d.res ? '<p class="g7-verdict">' + (d.won ? "They won the practice count." : d.res.tie ? "A tie." : d.res.winners.length ? "P" + d.res.winners[0] + " won it." : "Nobody survived the count.") + (d.res.steps && d.res.steps.length ? " " + d.res.steps.map(function (st) { return "Total " + st.sum + ": " + st.out.map(function (n) { return n === 0 ? "them" : "P" + n; }).join(", ") + " out."; }).join(" ") : "") + "</p>" : "") : "";
        h += g7RunDetail(d, "Practice · " + d.word + " · “" + d.clue + "”" + (d.decoy ? " · lie “" + d.decoy + "”" : ""), { extra: stand, readLabel: "What Wick learned in this game" });
      }
    }
    return h;
  }
  function g7Log(v) {
    var L = (v.log || []).slice().reverse(), who = g7UI.log, kind = g7UI.logk;
    var KINDS = [["all", "Everything"], ["burn", "Burns"], ["trap", "Caught on a trap"], ["level", "Letters and places"], ["door", "The door"], ["take", "Bars"], ["gm", "The GM"]];
    var match = function (x) { if (kind === "all") return true; if (kind === "burn") return x.k === "safe" || x.k === "trap"; if (kind === "door") return x.k === "open" || x.k === "wrong" || x.k === "refused"; if (kind === "take") return x.k === "take"; if (kind === "gm") return x.n === 0; return x.k === kind; };
    var opts = '<option value="all">Everyone</option>' + (v.roster || []).map(function (n) { return '<option value="' + n + '"' + (String(who) === String(n) ? " selected" : "") + ">P" + n + "</option>"; }).join("") + '<option value="T"' + (who === "T" ? " selected" : "") + ">Tester</option>";
    var rows = L.filter(function (x) { return (who === "all" || String(x.n) === String(who)) && match(x); }).slice(0, 800).map(function (x) {
      return '<li class="g6-log g7-l ' + esc(x.k) + '"><time>' + esc(htime(x.at)) + "</time><b>" + esc(g7Who(x.n)) + "</b> " + esc(x.t) + "</li>";
    }).join("");
    return '<div class="row g7-filters"><label class="g5-tog">Who <select data-g7="logf">' + opts + '</select></label><label class="g5-tog">What <select data-g7="logk">' + KINDS.map(function (k) { return '<option value="' + k[0] + '"' + (kind === k[0] ? " selected" : "") + ">" + k[1] + "</option>"; }).join("") + "</select></label></div>" + '<ul class="g6-logs">' + (rows || '<li class="g3-small">Nothing yet.</li>') + "</ul>";
  }
  // the overview: every finalist at a glance
  function g7Card(v, p) {
    var R = p.run, pr = (v.practice || {})[String(p.n)], ps = pr ? g7PracSum(pr.games || []) : null;
    return '<button type="button" class="g7-card" data-g7="pick" data-n="' + p.n + '"><div class="g7-card-h"><b>' + esc(hwho(p.n)) + "</b>" + (p.online ? ' <i class="g5-ok">● online</i>' : "") + "</div>" + g7Chip(R) +
      '<div class="g7-card-b">' + (R ? g7Board(R, false) : '<div class="g7-empty">' + (p.seen ? "Opened the page " + esc(g7Ago(p.seen.last)) : "Has not opened the page") + "</div>") +
      '<div class="g7-card-f">' + (R ? '<div>' + g7Hearts(R.lives, 4) + '</div><div><b>' + (R.score || 0).toLocaleString() + "</b> banked · level " + R.earned + "</div><div>" + g7Tiles(R.got, R.placed) + (R.clueOn ? ' <span class="g7-chip gold">clue</span>' : "") + "</div>" +
        (R.guesses.length ? "<div>Door: " + esc(R.guesses.join(", ")) + "</div>" : "") + (R.bars != null ? "<div>Took <b>" + R.bars + "</b> bars</div>" : "") + "<div><small>Last move " + esc(g7Ago(R.at)) + "</small></div>" : "") +
        "<div><small>Practice: " + (ps ? ps.n + " games · opened " + ps.op + " · won " + ps.won + " · " + esc(g7Ago(pr.at)) : "none") + "</small></div></div></div></button>";
  }
  function drawG7(v, force) {
    g7Last = v;
    var box = $("g7-box"); if (!box) return;
    if (!force && box.contains(document.activeElement) && /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
    clearInterval(g7Timer);
    g7Timer = setInterval(function () { if (!document.hidden && g7Last) g7Load(); }, g7Last.status === "open" ? 5000 : 12000);
    var st = v.status, steps = [["none", "Set up"], ["setup", "Word set"], ["open", "Live"], ["done", "Counted"]], at = steps.map(function (x) { return x[0]; }).indexOf(st);
    var stepper = '<ol class="g5-steps">' + steps.map(function (x, i) { return '<li class="' + (i < at ? "past" : i === at ? "cur" : "") + '"><span>' + (i + 1) + "</span>" + x[1] + "</li>"; }).join("") + "</ol>";
    var form = function (btn, label) { return '<div class="row g7-form"><input id="g7-word" maxlength="8" placeholder="PASSWORD (8 letters)" value="' + esc(v.key || "") + '" autocomplete="off" autocapitalize="characters"> <input id="g7-clue" maxlength="60" placeholder="The clue: a broad category, e.g. A flower" value="' + esc(v.clue || "") + '" autocomplete="off"> <input id="g7-decoy" maxlength="60" placeholder="Wick\'s lie: a false category, e.g. A spice" value="' + esc(v.decoy || "") + '" autocomplete="off"> <button type="button" class="btn" data-g7="' + btn + '">' + label + "</button></div>"; };
    var P = v.players || [], runs = P.map(function (p) { return p.run; }).filter(Boolean), next;
    if (st === "none") next = '<div class="g5-next"><p><b>The final is not set up.</b> Setting it up puts in the ' + v.roster.length + " players still in the game: " + esc(v.roster.map(function (n) { return "P" + n; }).join(", ")) + ". All of them get the same password and clue. The password cannot be one of the practice words. Make the clue a broad category (“A flower”, “A spice”, “Weather”), not a definition: a definition lets them open the vault without a single letter. Wick's lie is a second, false category shown beside the true one when a finalist buys the clue; they must tell which is true from their letters. The lie works best when its category holds a word sharing many letters with the password (DOWNPOUR, “Weather”: lie “A flower”, for SNOWDROP). Practice against bots is open to every player all along.</p>" + form("setup", "Set up the final") + "</div>";
    else if (st === "setup") next = '<div class="g5-next"><p><b>Set.</b> Password <b>' + esc(v.key) + "</b>, clue “" + esc(v.clue) + "”, Wick's lie " + (v.decoy ? "“" + esc(v.decoy) + "”" : '<b class="g5-no">not written: write it before you start</b>') + ". Finalists: " + esc(v.roster.map(function (n) { return "P" + n; }).join(", ")) + ". They see that the final begins soon. Nobody ever sees the password; a finalist sees the clue only by spending a level on it, and then sees it beside the lie, in an order rolled for their run. You can still change all three.</p>" + (v.keyPractice ? '<p class="g5-no"><b>' + esc(v.key) + " is now one of the practice words, so finalists may have seen it. Change the password before you start.</b></p>" : "") + form("word", "Change it") + '<div class="row"><button type="button" class="btn" data-g7="start">Start the final</button></div></div>';
    else if (st === "open") next = '<div class="g5-next"><p><b>The final is live</b> since ' + esc(htime(v.startedAt)) + " (" + esc(g7Ago(v.startedAt)) + "). Password <b>" + esc(v.key) + "</b>, clue “" + esc(v.clue) + "”" + (v.decoy ? ", Wick's lie “" + esc(v.decoy) + "”" : "") + ". One run each, " + v.lives + " hearts, " + v.tries + " try at the door; the clue costs a level and comes with Wick's lie. Run the count when all have finished: everyone sees it, and everyone but the winner goes out.</p>" + '<button type="button" class="btn" data-g7="count">Run the count</button></div>';
    else next = '<div class="g5-next"><p><b>The final is counted</b> ' + esc(htime(v.end.at)) + ". Password <b>" + esc(v.key) + "</b>.</p></div>";
    var nowOn = P.filter(function (p) { return p.online; }).length, practiceN = 0, practiceToday = 0, day = Date.now() - 864e5;
    Object.keys(v.practice || {}).forEach(function (k) { (v.practice[k].games || []).forEach(function (x) { practiceN++; if (x.t0 > day) practiceToday++; }); });
    var proj = st === "done" ? v.end : v.projection, res = proj && proj.res;
    var kpis = '<div class="g5-stats">' +
      "<div><b>" + runs.length + "/" + P.length + "</b><small>began their run</small></div>" +
      "<div><b>" + runs.filter(function (R) { return R.over && !(R.solved && R.bars == null); }).length + "</b><small>finished · " + runs.filter(function (R) { return !R.over || (R.solved && R.bars == null); }).length + " playing now</small></div>" +
      "<div><b>" + runs.filter(function (R) { return R.solved; }).length + "</b><small>opened the vault · " + runs.reduce(function (a, R) { return a + (R.bars || 0); }, 0) + " bars taken</small></div>" +
      "<div><b>" + nowOn + "</b><small>finalists online now</small></div>" +
      "<div><b>" + practiceN + "</b><small>practice games · " + practiceToday + " in the last day</small></div>" +
      // the sixth tile: what the count would do now, or what it did
      '<div class="g7-ptile"><b>' + (st === "open" || st === "done" ? (!res ? "Nobody" : res.tie ? "Tie" : res.winners.length ? "P" + res.winners[0] : "Nobody") : "–") + "</b><small>" + (st === "done" ? "won the final" : st === "open" ? (!res ? "has opened the vault yet" : res.solo ? "wins if counted now (the only opener)" : res.tie ? "if counted now: " + res.winners.map(function (n) { return "P" + n; }).join(" and ") : res.winners.length ? "wins if counted now" + (res.steps && res.steps.length ? " (" + res.steps.map(function (s) { return s.out.map(function (n) { return "P" + n; }).join(" and "); }).join(", then ") + " out for greed)" : "") : "survives if counted now") : "the count, once the final is live") + "</small></div></div>";
    var tabs = [["overview", "Overview"], ["runs", "Runs"], ["count", st === "done" ? "The count" : "Count now"], ["practice", "Practice · " + practiceN], ["log", "Log · " + (v.log || []).length], ["tester", "Tester"]];
    if (st === "none") tabs = [["practice", "Practice · " + practiceN], ["tester", "Tester"]];
    if (!g7UI.tab || !tabs.some(function (t) { return t[0] === g7UI.tab; })) g7UI.tab = tabs[0][0];
    var tabbar = '<div class="g5-tabs">' + tabs.map(function (t) { return '<button type="button" data-g7="tab" data-v="' + t[0] + '" class="' + (g7UI.tab === t[0] ? "on" : "") + '">' + t[1] + "</button>"; }).join("") + "</div>";
    var body = "";
    if (g7UI.tab === "overview") body = P.length ? '<div class="g7-cards">' + P.map(function (p) { return g7Card(v, p); }).join("") + "</div>" : '<p class="g3-small">No finalists.</p>';
    else if (g7UI.tab === "runs") {
      var chips = P.map(function (p) { return { k: p.n, label: "P" + p.n, R: p.run, on: p.online, seen: p.seen }; }).concat([{ k: "T", label: "Tester", R: v.tester, seen: v.testerSeen }]);
      if (g7UI.sel == null || !chips.some(function (c) { return c.k === g7UI.sel; })) g7UI.sel = chips[0].k;
      var cur = chips.filter(function (c) { return c.k === g7UI.sel; })[0];
      body = '<div class="g5-chips">' + chips.map(function (c) { return '<button type="button" data-g7="pick" data-n="' + c.k + '" class="' + (g7UI.sel === c.k ? "on" : "") + '"><b>' + c.label + (c.on ? ' <i class="g5-ok">●</i>' : "") + "</b><small>" + esc(g7State(c.R)[0]) + "</small></button>"; }).join("") + "</div>" +
        g7RunDetail(cur.R, cur.k === "T" ? "Tester" : hwho(cur.k), { seen: cur.seen || null, empty: cur.k === "T" ? "The tester has not begun a run." : "Has not begun the real run.", trueClue: cur.k === "T" ? v.testerClue : v.clue, lieClue: cur.k === "T" ? v.testerDecoy : v.decoy });
    } else if (g7UI.tab === "count") body = g7Count(v, proj, st === "done");
    else if (g7UI.tab === "log") body = g7Log(v);
    else if (g7UI.tab === "practice") body = g7Prac(v);
    else if (g7UI.tab === "tester") {
      var TS = v.testerSeat, tl = (v.testerLog || []).slice().reverse();
      body = '<div class="g5-next g5-tester"><p><b>Your test run.</b> ' + (TS ? "Play The Hundred exactly as a finalist does, on the server, whenever you like: it does not wait for the final to be set up or started, and it is never counted. It uses its own test password, below (it may be a practice word). Saving a new one starts your test run afresh." : "Make your seat first: a real seat (number 99) left out of every list the players see.") + "</p>" +
        (TS ? '<div class="row g7-form"><input id="g7-tword" maxlength="8" placeholder="TEST PASSWORD" value="' + esc(v.testerKey || "") + '" autocomplete="off" autocapitalize="characters"> <input id="g7-tclue" maxlength="60" placeholder="Its clue" value="' + esc(v.testerClue || "") + '" autocomplete="off"> <input id="g7-tdecoy" maxlength="60" placeholder="Wick\'s lie" value="' + esc(v.testerDecoy || "") + '" autocomplete="off"> <button type="button" class="btn ghost" data-g7="testerword">Save and start afresh</button></div>' +
          '<div class="row"><a class="btn" href="/hundred/?tester=1" target="_blank" rel="noopener">Open my test run</a> <button type="button" class="btn ghost" data-g7="freshtester">Start afresh</button> <span class="g3-small">Seat word: <b class="g5-word">' + esc(TS.code) + "</b></span></div>"
          : '<div class="row"><button type="button" class="btn" data-g7="testerseat">Make my player seat</button></div>') + "</div>" +
        g7RunDetail(v.tester, "Tester · " + (v.testerKey || ""), { seen: v.testerSeen || null, empty: "No test run yet. Open it to begin.", trueClue: v.testerClue, lieClue: v.testerDecoy }) +
        (tl.length ? '<h4>The test run\'s log</h4><ul class="g6-logs">' + tl.map(function (x) { return '<li class="g6-log g7-l ' + esc(x.k) + '"><time>' + esc(htime(x.at)) + "</time><b>" + esc(g7Who(x.n)) + "</b> " + esc(x.t) + "</li>"; }).join("") + "</ul>" : "");
    }
    var html = '<div class="g7-top"><div class="g7-top-l">' + stepper + next + '</div><div class="g7-top-r">' + kpis + "</div></div>" + '<div class="g7-tabbar">' + tabbar + "</div>" + '<div class="g5-body">' + body + "</div>" +
      (st !== "none" && st !== "done" ? '<details class="g3-pr g5-danger" data-k="g7danger"><summary>Take it all back</summary><p class="g3-small">Deletes the final. Only possible before any finalist has begun a run.</p><button type="button" class="btn ghost" data-g7="reset">Take the final back</button></details>' : "");
    if (force || html !== drawG7.last) { drawG7.last = html; setKeepingOpen(box, html); }
    box.onclick = g7Click;
    box.onchange = function (e) {
      if (e.target.matches('[data-g7="logf"]')) { g7UI.log = e.target.value; drawG7(g7Last, true); }
      if (e.target.matches('[data-g7="logk"]')) { g7UI.logk = e.target.value; drawG7(g7Last, true); }
    };
  }
  function g7Click(ev) {
    var v = g7Last, b = ev.target.closest("[data-g7]"); if (!v || !b) return;
    var what = b.getAttribute("data-g7"), word = $("g7-word"), clue = $("g7-clue");
    if (what === "logf" || what === "logk") return;
    if (what === "tab") { g7UI.tab = b.getAttribute("data-v"); drawG7(v, true); return g7PgRefresh(); }
    if (what === "pick") { var n = b.getAttribute("data-n"); g7UI.tab = "runs"; g7UI.sel = n === "T" ? "T" : Number(n); return drawG7(v, true); }
    if (what === "pk") { var k = b.getAttribute("data-k"); g7UI.pk = g7UI.pk === k ? null : k; g7UI.pg = null; g7UI.pgData = null; return drawG7(v, true); }
    if (what === "pg") { var id = b.getAttribute("data-id"); if (g7UI.pg === id) { g7UI.pg = null; g7UI.pgData = null; return drawG7(v, true); } g7UI.pg = id; g7UI.pgData = null; drawG7(v, true); return g7PgLoad(); }
    if (what === "setup" || what === "word") {
      var w = (word ? word.value : "").toUpperCase().replace(/[^A-Z]/g, ""), c = clue ? clue.value.trim() : "", dc = $("g7-decoy") ? $("g7-decoy").value.trim() : "";
      if (what === "setup" && !window.confirm("Set up the final with the password " + w + ", the clue “" + c + "” and Wick's lie “" + dc + "”?\n\nThe " + v.roster.length + " finalists will see that it begins soon. Nothing can be played until you start it.")) return;
      return g7Do({ do: what, word: w, clue: c, decoy: dc }, what === "setup" ? "The final is set up." : "Saved.");
    }
    if (what === "start") { if (!window.confirm("Start the final now?\n\nPassword " + v.key + ", clue “" + v.clue + "”, Wick's lie “" + (v.decoy || "") + "”. Every finalist can play their one run from now on, and the password cannot be changed.")) return; return g7Do({ do: "start" }, "The final has begun."); }
    if (what === "count") {
      var going = (v.players || []).filter(function (p) { return !(p.run && p.run.over && !(p.run.solved && p.run.bars == null)); });
      if (!window.confirm("Run the count now?\n\n" + (going.length ? going.length + " finalist" + (going.length === 1 ? " has" : "s have") + " not finished; they count as not opened.\n\n" : "") + "Everyone sees the count, and everyone but the winner goes out.")) return;
      return g7Do({ do: "count" }, "Counted.");
    }
    if (what === "testerseat") return api("POST", "/api/host/blackout", { do: "testerseat" }).then(function () { toast("Your seat is made."); g7Load(); }).catch(function (err) { toast(err.message); });
    if (what === "freshtester") { if (!window.confirm("Start your test run afresh?")) return; return g7Do({ do: "freshtester" }, "Your test run starts afresh."); }
    if (what === "testerword") { var tw = ($("g7-tword") ? $("g7-tword").value : "").toUpperCase().replace(/[^A-Z]/g, ""), tc = $("g7-tclue") ? $("g7-tclue").value.trim() : "", td = $("g7-tdecoy") ? $("g7-tdecoy").value.trim() : ""; return g7Do({ do: "testerword", word: tw, clue: tc, decoy: td }, "Test password saved. Your test run starts afresh."); }
    if (what === "reset") { if (!window.confirm("Take the final back? It is deleted.")) return; return g7Do({ do: "reset" }, "Taken back."); }
  }
  // ----- Game 6: Dragon Hoard. Every player's real run grab by grab, with the dragon's true chance of waking at every
  // grab (players never see it), the face he showed, near misses and wake-ups; what the count would do; every practice
  // game each player has played against the bots; and a log of every pick, night, bank and wake. -----
  var g6Last = null, g6Timer = null, g6Busy = false;
  var g6UI = { tab: null, sel: null, log: "all", prac: null };
  var G6M = { small: ["S", "Small grab"], big: ["B", "Big grab"], gem: ["G", "Gem"], hum: ["♪", "Hum"] };
  var G6FACE = ["Asleep", "Stirring", "Restless", "Growling"];
  function g6Load() {
    if (g6Busy) return;
    g6Busy = true;
    return api("GET", "/api/host/hoard").then(function (v) { g6Busy = false; drawG6(v); }).catch(function () { g6Busy = false; });
  }
  function g6Do(body, done) {
    return api("POST", "/api/host/hoard", body).then(function (r) { if (done) toast(done); if (r && r.view) drawG6(r.view, true); }).catch(function (err) { toast(err.message); });
  }
  function g6Who(n) { return n === 0 ? "You (GM)" : n === "T" ? "Tester" : "P" + n; }
  function g6Pct(x) { return x == null ? "–" : (Math.round(x * 10) / 10) + "%"; }
  // where a run stands, in a few words
  function g6Where(v, T) {
    if (!T) return "Not started";
    if (T.result) return T.result.done ? "Robbed all 3 · " + T.result.nights + " nights" : (T.result.why === "cap" ? "Out of nights" : "Burned out") + " at " + v.dragons[T.result.dragons].name;
    if (T.status === "picking") return T.night ? "Choosing, before " + v.dragons[T.d].name : "Choosing a first power";
    return v.dragons[T.d].name + " · night " + T.night + (T.status === "night" ? " (inside)" : "");
  }
  function g6Powers(v, T) { var ks = T ? Object.keys(T.powers || {}) : []; return ks.length ? ks.map(function (k) { return esc(v.powers[k] || k); }).join(", ") : "none"; }
  function g6Stats(v) {
    var P = v.players || [], started = 0, done = 0, burned = 0, cap = 0, going = 0, near = 0, wakes = 0, grabs = 0, nights = [];
    P.forEach(function (p) {
      var T = p.T, s = p.stats || {};
      if (T && T.night) started++;
      if (T && T.result) { if (T.result.done) { done++; nights.push(T.result.nights); } else if (T.result.why === "cap") cap++; else burned++; } else if (T && T.night) going++;
      near += s.near || 0; wakes += s.wakes || 0; grabs += s.grabs || 0;
    });
    nights.sort(function (a, b) { return a - b; });
    var cell = function (b, s) { return "<div><b>" + b + "</b><small>" + s + "</small></div>"; };
    return '<div class="g5-stats">' + cell(started + "/" + P.length, "have started") + cell(going, "still going") + cell(done, "robbed all three" + (nights.length ? " · fastest " + nights[0] + " nights" : "")) +
      cell(burned + cap, "burned out" + (cap ? " (" + cap + " out of nights)" : "")) + cell(grabs, "grabs · " + wakes + " wake-ups · " + near + " near misses") + "</div>";
  }
  // one row a night: the sleep he started in, every grab with his true chance after it, how the night ended
  function g6Nights(v, hist) {
    if (!hist || !hist.length) return '<p class="g3-small">No nights yet.</p>';
    return '<div class="g3-prwrap"><table class="g3-t g4-t g6-nights"><thead><tr><th>Night</th><th>Dragon</th><th>Sleep</th><th>Start</th><th>Grabs: his true chance of waking on each (face shown after)</th><th>End</th></tr></thead><tbody>' + hist.slice().reverse().map(function (h) {
      var ev = (h.ev || []).map(function (e) {
        var k = G6M[e.m] || [e.m, e.m], cls = e.woke ? "woke" : e.cat ? "cat" : e.near ? "near" : e.m === "hum" ? "hum" : "";
        var tip = k[1] + ": " + g6Pct(e.from) + " → " + g6Pct(e.to) + " · face " + (G6FACE[e.face] || "?") + (e.flare ? " · eclipse glowing" : "") + (e.gold ? " · +" + e.gold : "") + (e.near ? " · NEAR MISS" : "") + (e.cat ? " (Cat's Luck)" : "") + (e.woke ? " · WOKE, lost " + e.lost : "");
        return '<span class="g6-g ' + cls + '" title="' + esc(tip) + '"><b>' + k[0] + "</b>" + g6Pct(e.to) + "<i>" + (G6FACE[e.face] || "").slice(0, 2) + (e.flare ? "✦" : "") + "</i></span>";
      }).join("");
      var end = !h.end ? '<span class="g3-small">inside now</span>' : h.end.type === "bank" ? "<b>+" + h.end.gold + "</b> banked" + (h.end.beat ? ' <span class="g6-beat">ROBBED</span>' : "") : '<b class="g6-bad">WOKE</b> −' + (h.end.lost || 0) + (h.end.kept ? " (kept " + h.end.kept + ")" : "");
      return "<tr><td>" + h.night + "</td><td>" + esc(v.dragons[h.d].name) + " " + h.dn + "</td><td>" + esc(v.sleep[h.si] || "") + "</td><td>" + g6Pct(h.base) + '</td><td class="g4-l"><div class="g6-gs">' + (ev || '<span class="g3-small">no grabs</span>') + '</div></td><td class="g4-l">' + end + "</td></tr>";
    }).join("") + '</tbody></table></div><p class="g3-small">S small, B big, G gem, ♪ hum. Each grab shows his true chance of waking on that grab (players never see it), and the first letters of the face he showed after it (Vesperax can show a calmer face; ✦ is the eclipse glowing). Gold: near miss, red: woke, purple: Cat\'s Luck. Hover a grab for everything.</p>';
  }
  function g6Player(v, p, label) {
    var T = p.T, s = p.stats || {};
    if (!T) return "<h3>" + esc(label) + '</h3><p class="g3-small">Has not opened Dragon Hoard yet.</p>';
    var N = T.N, d = v.dragons[Math.min(T.d, 2)], facts = [
      ["Where", esc(g6Where(v, T))],
      ["Bank", T.result && T.result.done ? "all three robbed" : T.bank + " of " + d.goal + " on " + esc(d.name)],
      ["Gold in all", T.total],
      ["Hearts", T.hearts + (T.powers && T.powers.shield ? " (max " + (3 + T.powers.shield) + ")" : "") + (T.catLeft ? " · Cat's Luck saves left: " + T.catLeft : "")],
      ["Nights", T.night + " of " + v.nightCap + " · " + v.dragons.map(function (x, i) { return esc(x.name) + " " + (T.nights[i] || 0); }).join(", ")],
      ["Powers", g6Powers(v, T)],
      ["Grabs", (s.grabs || 0) + " (" + (s.small || 0) + " small, " + (s.big || 0) + " big, " + (s.gem || 0) + " gems) · " + (s.hums || 0) + " hums"],
      ["Scares", (s.near || 0) + " near misses · " + (s.wakes || 0) + " wake-ups" + (s.cats ? " · Cat's Luck used " + s.cats : "")],
      ["Banked", (s.banks || 0) + (s.banks === 1 ? " time, " : " times, ") + (s.banked || 0) + " gold · lost to wake-ups " + (s.lost || 0)],
    ];
    if (p.coins != null) facts.push(["Coins", p.coins]);
    if (p.at) facts.push(["Last move", esc(htime(p.at))]);
    var now = "";
    if (N && !N.ended && T.status === "night") now = '<div class="g5-next g6-now"><p><b>Inside now:</b> ' + esc(d.name) + " night " + N.dn + ", " + esc(v.sleep[N.si]) + ". His true chance of waking on the next grab: <b>" + g6Pct(N.rage) + "</b>. The face he shows: <b>" + G6FACE[T.d === 2 && !(T.powers && T.powers.touch >= 2) ? N.shown : N.rage >= 15 ? 3 : N.rage >= 10 ? 2 : N.rage >= 5 ? 1 : 0] + "</b>. " + N.moves + " grabs, " + N.sack + " in the sack.</p></div>";
    return "<h3>" + esc(label) + '</h3><dl class="g5-facts">' + facts.map(function (f) { return "<dt>" + f[0] + "</dt><dd>" + f[1] + "</dd>"; }).join("") + "</dl>" + now + "<h4>Every night</h4>" + g6Nights(v, p.hist);
  }
  function g6Rank(v, rank, done) {
    return '<div class="g3-prwrap"><table class="g3-t g4-t"><thead><tr><th>Place</th><th>Player</th><th>Result</th><th>Nights</th><th>Hearts</th><th>Gold</th><th>' + (done ? "Result" : "Would be") + "</th></tr></thead><tbody>" + rank.map(function (r) {
      return '<tr class="' + (r.keep ? "g4-win" : r.out ? "g4-out" : "") + '"><td>' + r.place + '</td><td class="g4-l"><button type="button" class="link" data-g6="pick" data-n="' + r.n + '">' + esc(hwho(r.n)) + '</button></td><td class="g4-l">' + (r.done ? "Robbed all 3" : r.why === "never" ? "Never played" : r.why === "unfinished" ? "Still going, at " + esc(v.dragons[r.dragons].name) : r.why === "cap" ? "Out of nights" : "Burned out at " + esc(v.dragons[r.dragons].name)) + "</td><td>" + (r.nights || 0) + "</td><td>" + (r.hearts || 0) + "</td><td>" + (r.total || 0) + '</td><td class="g4-l">' + (r.keep ? "Keeps +" + r.keep + (done ? " (paid)" : "") : r.out ? "OUT" : "Safe") + "</td></tr>";
    }).join("") + '</tbody></table></div><p class="g3-small">Everyone who robbed all three ranks first, by fewest nights, then more hearts left, then more gold. Everyone else ranks after them by gold stolen. A run still going at the count counts as unfinished.</p>';
  }
  // practice against the bots: every game each player has reported, newest first
  function g6PracGame(v, g) {
    var res = g.done ? "Robbed all 3 · " + g.nights + " nights · " + g.hearts + " hearts" : (g.why === "cap" ? "Out of nights" : "Burned out") + " at " + esc(v.dragons[Math.min(g.dragons || 0, 2)].name) + " · " + (g.total || 0) + " gold";
    var nl = (g.log || []).map(function (x) { return '<span class="g6-g ' + (x[3] === -1 ? "woke" : x[4] ? "near" : "") + '" title="' + esc(v.dragons[x[0]] ? v.dragons[x[0]].name : "") + ", " + esc(v.sleep[x[1]] || "") + ", " + x[2] + " grabs, " + (x[3] === -1 ? "woke" : "banked " + x[3]) + (x[4] ? ", " + x[4] + " near misses" : "") + '"><b>' + (v.dragons[x[0]] ? v.dragons[x[0]].name[0] : "?") + "</b>" + x[2] + "g " + (x[3] === -1 ? "✕" : "+" + x[3]) + "</span>"; }).join("");
    return "<tr><td class=\"g4-l\">" + esc(htime(g.at)) + '</td><td class="g4-l">' + res + "</td><td>" + (g.place ? g.place + " of 6" : "–") + "</td><td>" + (g.grabs || 0) + "</td><td>" + (g.near || 0) + "</td><td>" + (g.wakes || 0) + '</td><td class="g4-l">' + (g.powers || []).map(function (k) { return esc(v.powers[k] || k); }).join(", ") + '</td><td class="g4-l">' + (g.perDragon || []).join(" / ") + '</td></tr><tr class="g6-sub"><td colspan="8"><div class="g6-gs">' + (nl || '<span class="g3-small">no nights</span>') + "</div></td></tr>";
  }
  function g6Prac(v) {
    var pr = v.practice || {}, keys = (v.roster || []).map(String).concat(Object.keys(pr).filter(function (k) { return (v.roster || []).map(String).indexOf(k) < 0; }));
    var rows = keys.map(function (k) {
      var r = pr[k] || { starts: 0, done: 0, games: [] }, gs = r.games || [], fin = gs.filter(function (g) { return g.done; });
      var best = fin.length ? fin.slice().sort(function (a, b) { return a.nights - b.nights || b.hearts - a.hearts; })[0] : null;
      var lab = k === "T" ? "Tester" : hwho(Number(k));
      return '<tr><td class="g4-l"><button type="button" class="link" data-g6="prac" data-k="' + esc(k) + '">' + esc(lab) + "</button></td><td>" + (r.starts || 0) + "</td><td>" + (r.done || 0) + "</td><td>" + fin.length + "</td><td>" + (best ? best.nights + " nights" : "–") +
        "</td><td>" + (gs.length ? Math.round(gs.reduce(function (a, g) { return a + (g.near || 0); }, 0) / gs.length * 10) / 10 : "–") + '</td><td class="g4-l">' + (r.at ? esc(htime(r.at)) : "–") + "</td></tr>";
    }).join("");
    var sel = g6UI.prac && pr[g6UI.prac], detail = "";
    if (sel) detail = "<h4>" + esc(g6UI.prac === "T" ? "Tester" : hwho(Number(g6UI.prac))) + " · every practice game, newest first</h4>" + '<div class="g3-prwrap"><table class="g3-t g4-t"><thead><tr><th>When</th><th>Result</th><th>Place vs bots</th><th>Grabs</th><th>Near misses</th><th>Wake-ups</th><th>Powers</th><th>Nights per dragon</th></tr></thead><tbody>' + (sel.games || []).slice().reverse().map(function (g) { return g6PracGame(v, g); }).join("") + "</tbody></table></div>";
    return '<div class="g3-prwrap"><table class="g3-t g4-t"><thead><tr><th>Player</th><th>Started</th><th>Finished</th><th>Robbed all 3</th><th>Best</th><th>Near misses a game</th><th>Last played</th></tr></thead><tbody>' + rows + "</tbody></table></div>" +
      '<p class="g3-small">Practice runs on each player\'s own phone against five bots and counts for nothing. Their page reports each game it starts and how it went, night by night (the last 40 games a player has finished). Click a player to see every game.</p>' + detail;
  }
  function g6Log(v) {
    var L = (v.log || []).slice().reverse(), who = g6UI.log;
    var opts = '<option value="all">Everyone</option><option value="0">You (GM)</option>' + (v.roster || []).map(function (n) { return '<option value="' + n + '"' + (String(who) === String(n) ? " selected" : "") + ">P" + n + "</option>"; }).join("") + '<option value="T"' + (who === "T" ? " selected" : "") + ">Tester</option>";
    var rows = L.filter(function (x) { return who === "all" || String(x.n) === String(who); }).slice(0, 600).map(function (x) {
      return '<li class="g6-log ' + x.k + '"><time>' + esc(htime(x.at)) + "</time><b>" + esc(g6Who(x.n)) + "</b> " + esc(x.t) + "</li>";
    }).join("");
    return '<label class="g5-tog">Show <select data-g6="logf">' + opts.replace('value="all"', 'value="all"' + (who === "all" ? " selected" : "")) + "</select></label>" + '<ul class="g6-logs">' + (rows || '<li class="g3-small">Nothing yet.</li>') + "</ul>";
  }
  // the public page (/dragon): anyone plays with a name; the GM sees the board and can hide a name from it
  var g6PubData = null, g6PubBusy = false;
  var g6PubFind = "";
  document.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target && e.target.id === "g6-find") { e.preventDefault(); var fb = document.querySelector('[data-g6="pubfind"]'); if (fb) fb.click(); } });
  function g6PubLoad(body) {
    if (g6PubBusy && !body) return;
    g6PubBusy = true;
    body = body || {};
    if (g6PubFind && body.find === undefined) body.find = g6PubFind;
    return api("POST", "/api/host/pub", body).then(function (r) { g6PubBusy = false; g6PubData = r; if (r && r.note) toast(r.note); if (g6Last) drawG6(g6Last, true); }).catch(function (err) { g6PubBusy = false; toast(err.message); });
  }
  function g6Pub() {
    var d = g6PubData;
    if (!d) { g6PubLoad(); return '<p class="g3-small">Loading the public game…</p>'; }
    var c = d.counts || {};
    var link = location.origin + "/dragon";
    var btn = function (x) { return x.hidden ? '<button type="button" class="link" data-g6="pubshow" data-id="' + esc(x.id) + '" data-name="' + esc(x.name) + '">Show</button>' : '<button type="button" class="link" data-g6="pubhide" data-id="' + esc(x.id) + '" data-name="' + esc(x.name) + '">Hide</button>'; };
    var head = '<div class="g5-next"><p><b>Public Dragon Hoard</b> at <a href="' + esc(link) + '" target="_blank" rel="noopener">' + esc(link) + "</a>. Anyone plays with just a name; every roll is made on the server. " +
      (c.players || 0) + " names · " + (c.runs || 0) + " heists started · " + (c.finished || 0) + " finished · " + (c.today || 0) + " played in the last day · " + (c.saved || 0) + " saved with a password.</p>" +
      '<div class="row"><button type="button" class="btn ghost" data-g6="pubload">Refresh</button></div></div>' +
      '<h4>Find a thief</h4><p class="g3-small">For a player who can\'t get their name back: free it so they can take it again, or give them a new password.</p>' +
      '<div class="row"><input id="g6-find" type="search" placeholder="Part of a name" value="' + esc(g6PubFind) + '" autocomplete="off"><button type="button" class="btn ghost" data-g6="pubfind">Find</button></div>' +
      (d.found ? (d.found.length ? '<ul>' + d.found.map(function (x) {
        return "<li><b>" + esc(x.name) + "</b>" + (x.hidden ? " (hidden)" : "") + ' <small class="g3-small">' + (x.saved ? "saved with a password" : "never saved") + " · " + x.runs + " heists, " + x.finished + " finished · joined " + esc(htime(x.created)) + (x.at ? " · last played " + esc(htime(x.at)) : "") + "</small> " +
          '<button type="button" class="link" data-g6="pubfree" data-id="' + esc(x.id) + '" data-name="' + esc(x.name) + '">Free name</button> ' +
          '<button type="button" class="link" data-g6="pubsetpw" data-id="' + esc(x.id) + '" data-name="' + esc(x.name) + '">Set password</button> ' + btn(x) + "</li>";
      }).join("") + "</ul>" : '<p class="g3-small">No names match.</p>') : "");
    var rows = (d.top || []).map(function (x, i) {
      return "<tr" + (x.hidden ? ' style="opacity:.45"' : "") + "><td>" + (i + 1) + "</td><td>" + esc(x.name) + "</td><td>" + (x.done ? "All 3 · " + x.nights + " nights · " + x.hearts + " ♥" : (x.why === "cap" ? "Out of nights" : "Burned") + " · " + x.total + " gold") + "</td><td>" + x.runs + "</td><td>" + btn(x) + "</td></tr>";
    }).join("");
    var fresh = (d.fresh || []).map(function (x) { return "<li>" + esc(x.name) + (x.hidden ? " (hidden)" : "") + ' <small class="g3-small">' + esc(htime(x.created)) + " · " + x.runs + " heists</small> " + btn(x) + "</li>"; }).join("");
    return head + "<h4>The board (best run each)</h4>" + (rows ? '<table class="g3-table"><thead><tr><th>#</th><th>Name</th><th>Best</th><th>Heists</th><th></th></tr></thead><tbody>' + rows + "</tbody></table>" : '<p class="g3-small">Nobody has finished a heist yet.</p>') +
      "<h4>Newest names</h4>" + (fresh ? "<ul>" + fresh + "</ul>" : '<p class="g3-small">No names yet.</p>');
  }
  function drawG6(v, force) {
    g6Last = v;
    var box = $("g6-box"); if (!box) return;
    if (!force && box.contains(document.activeElement) && /^(INPUT|SELECT)$/.test(document.activeElement.tagName)) return;
    clearInterval(g6Timer);
    g6Timer = setInterval(function () { if (!document.hidden && g6Last && g6Last.status !== "done") g6Load(); }, 5000);
    var st = v.status, steps = [["none", "Set up"], ["setup", "Dealt in"], ["open", "Live"], ["done", "Counted"]], at = steps.map(function (x) { return x[0]; }).indexOf(st);
    var stepper = '<ol class="g5-steps">' + steps.map(function (x, i) { return '<li class="' + (i < at ? "past" : i === at ? "cur" : "") + '"><span>' + (i + 1) + "</span>" + x[1] + "</li>"; }).join("") + "</ol>";
    var next, html;
    if (st === "none") next = '<div class="g5-next"><p><b>Dragon Hoard is not set up.</b> Setting it up deals in the ' + v.roster.length + " players still in the game: " + esc(v.roster.map(function (n) { return "P" + n; }).join(", ")) + ". They see that it begins soon. Practice against bots is open to every player all along.</p>" + '<button type="button" class="btn" data-g6="setup">Set up Dragon Hoard</button></div>';
    else if (st === "setup") next = '<div class="g5-next"><p><b>Dealt in.</b> ' + v.roster.length + " players. The power deck, the same for everyone, in order: " + esc((v.deck || []).map(function (k) { return v.powers[k]; }).join(", ")) + ". Each pick offers the first 3 a player does not have.</p>" + '<button type="button" class="btn" data-g6="start">Start Dragon Hoard</button></div>';
    else if (st === "open") next = '<div class="g5-next"><p><b>Dragon Hoard is live</b> since ' + esc(htime(v.startedAt)) + ". Each player plays one run in their own time; every roll is made on the server. The count pays +" + v.prizes.join(", +") + " to the top three and sends the last " + v.outs + " out. Nobody sees anyone else's run before the count.</p>" + '<button type="button" class="btn" data-g6="count">Run the count</button></div>';
    else next = '<div class="g5-next"><p><b>Dragon Hoard is over.</b> Counted ' + esc(htime(v.end.at)) + ". The winners are paid and the last " + v.outs + " are out.</p></div>";
    var tabs = [["players", "Players"], ["count", st === "done" ? "The count" : "Count now"], ["log", "Game log · " + (v.log || []).length], ["practice", "Practice"], ["tester", "You · tester"], ["public", "Public"]];
    if (st === "none") tabs = [["practice", "Practice"], ["public", "Public"]];
    if (!g6UI.tab || !tabs.some(function (t) { return t[0] === g6UI.tab; })) g6UI.tab = tabs[0][0];
    var tabbar = '<div class="g5-tabs">' + tabs.map(function (t) { return '<button type="button" data-g6="tab" data-v="' + t[0] + '" class="' + (g6UI.tab === t[0] ? "on" : "") + '">' + t[1] + "</button>"; }).join("") + "</div>";
    var body = "", P = v.players || [];
    if (g6UI.tab === "players" && P.length) {
      if (g6UI.sel == null || !P.some(function (p) { return p.n === g6UI.sel; })) g6UI.sel = P[0].n;
      body = '<div class="g5-chips">' + P.map(function (p) {
        return '<button type="button" data-g6="pick" data-n="' + p.n + '" class="' + (g6UI.sel === p.n ? "on" : "") + '"><b>P' + p.n + (p.online ? ' <i class="g5-ok">●</i>' : "") + "</b><small>" + esc(g6Where(v, p.T)) + "</small></button>";
      }).join("") + "</div>" + g6Player(v, P.filter(function (p) { return p.n === g6UI.sel; })[0], hwho(g6UI.sel));
    } else if (g6UI.tab === "count") body = g6Rank(v, st === "done" ? v.end.rank : v.projection || [], st === "done");
    else if (g6UI.tab === "log") body = g6Log(v);
    else if (g6UI.tab === "practice") body = g6Prac(v);
    else if (g6UI.tab === "public") body = g6Pub();
    else if (g6UI.tab === "tester") {
      var TS = v.testerSeat;
      body = '<div class="g5-next g5-tester"><p><b>Your own player seat.</b> ' + (TS ? "Play Dragon Hoard exactly as a player does, on the real server rolls, left out of the count." : "Make the tester seat in the Blackout panel first.") + "</p>" +
        (TS ? '<div class="row"><a class="btn" href="/hoard/?tester=1" target="_blank" rel="noopener">Open the tester\'s game</a> <button type="button" class="btn ghost" data-g6="freshtester">Start the tester afresh</button></div>' : "") + "</div>" +
        (v.tester ? g6Player(v, v.tester, "Tester") : "");
    }
    html = stepper + next + (st !== "none" ? g6Stats(v) : "") + tabbar + '<div class="g5-body">' + body + "</div>" +
      (st !== "none" && st !== "done" ? '<details class="g3-pr g5-danger" data-k="g6danger"><summary>Take it all back</summary><p class="g3-small">Deletes Dragon Hoard. Only possible before anyone has played a night.</p><button type="button" class="btn ghost" data-g6="reset">Take Dragon Hoard back</button></details>' : "");
    if (force || html !== drawG6.last) { drawG6.last = html; setKeepingOpen(box, html); }
    box.onclick = g6Click;
    box.onchange = function (e) { if (e.target.matches('[data-g6="logf"]')) { g6UI.log = e.target.value; drawG6(g6Last, true); } };
  }
  function g6Click(ev) {
    var v = g6Last, b = ev.target.closest("[data-g6]"); if (!v || !b) return;
    var what = b.getAttribute("data-g6");
    if (what === "logf") return;
    if (what === "tab") { g6UI.tab = b.getAttribute("data-v"); return drawG6(v, true); }
    if (what === "pick") { g6UI.tab = "players"; g6UI.sel = Number(b.getAttribute("data-n")); return drawG6(v, true); }
    if (what === "prac") { var k = b.getAttribute("data-k"); g6UI.prac = g6UI.prac === k ? null : k; return drawG6(v, true); }
    if (what === "setup") { if (!window.confirm("Set up Dragon Hoard for these " + v.roster.length + " players?\n\nThey will see that it begins soon. Nothing can be played until you start it.")) return; return g6Do({ do: "setup" }, "Dragon Hoard is set up."); }
    if (what === "start") { if (!window.confirm("Start Dragon Hoard now?\n\nEvery player can play their one run from now on.")) return; return g6Do({ do: "start" }, "Dragon Hoard has begun."); }
    if (what === "count") {
      var going = (v.players || []).filter(function (p) { return !(p.T && p.T.result); });
      if (!window.confirm("Run the count now?\n\n" + (going.length ? going.length + " player" + (going.length === 1 ? " has" : "s have") + " not finished; they count as unfinished.\n\n" : "") + "The top three are paid, the last " + v.outs + " go out, and everyone sees the table.")) return;
      return g6Do({ do: "count" }, "Counted.");
    }
    if (what === "pubhide" || what === "pubshow") {
      var pid = b.getAttribute("data-id"), pn = b.getAttribute("data-name");
      if (what === "pubhide" && !window.confirm("Hide " + pn + " from the public leaderboard?")) return;
      return g6PubLoad({ do: what === "pubhide" ? "hide" : "unhide", id: pid });
    }
    if (what === "pubload") return g6PubLoad();
    if (what === "pubfind") { var fi = $("g6-find"); g6PubFind = fi ? fi.value.trim() : ""; return g6PubLoad({ find: g6PubFind }); }
    if (what === "pubfree") {
      var fn = b.getAttribute("data-name");
      if (!window.confirm("Free the name " + fn + "? Their profile keeps its runs and board place as " + fn + "-old, and anyone can take " + fn + " again.")) return;
      return g6PubLoad({ do: "free", id: b.getAttribute("data-id") });
    }
    if (what === "pubsetpw") {
      var pw = window.prompt("New password for " + b.getAttribute("data-name") + " (6 to 64 characters). Tell them privately; they log in with their name and this password.");
      if (!pw) return;
      return g6PubLoad({ do: "setpw", id: b.getAttribute("data-id"), password: pw });
    }
    if (what === "freshtester") { if (!window.confirm("Start the tester afresh?")) return; return g6Do({ do: "freshtester" }, "The tester starts afresh."); }
    if (what === "reset") { if (!window.confirm("Take Dragon Hoard back? It is deleted.")) return; return g6Do({ do: "reset" }, "Taken back."); }
  }
  // ----- Game 4: Ten Doors. Who is where, with how many coins, and what the count would do right now -----
  var G4_KIND = { croupier: ["Coin Flip", "#6EA8FF"], hightable: ["High or Low", "#F0564B"], gallery: ["Trap Tiles", "#F0564B"], ace: ["Find the Ace", "#F0564B"], locksmith: ["Lock Puzzle", "#6EA8FF"], sticks: ["Last Stick", "#6EA8FF"], count: ["Crowd Guess", "#6EA8FF"], broker: ["Shop", "#7FCB6A"], parlour: ["Safe Room", "#7FCB6A"], mystery: ["Mystery", "#BDBDBD"], boxes: ["Five Boxes", "#F2C230"] };
  var G4_ITEM = { double: "Double", cushion: "Half Loss", die: "Lucky Coin", key: "Second Chance", interest: "Interest", insurance: "Insurance", iou: "Loan", slip: "30 Coin Bet" };
  var G4_WHAT = { guard: "a sleeping guard", scale: "the scale", whisper: "the Whisperer", satchel: "a lost satchel" };
  var g4Last = null, g4Timer = null, g4Busy = false;
  function g4Load() {
    if (g4Busy) return;
    g4Busy = true;
    return api("GET", "/api/host/doors").then(function (v) { g4Busy = false; drawG4(v); }).catch(function () { g4Busy = false; });
  }
  // while the game is open, the panel follows the players every few seconds
  function g4Tick() {
    clearInterval(g4Timer);
    g4Timer = setInterval(function () { if (!document.hidden && g4Last && g4Last.status === "open") g4Load(); }, 6000);
  }
  function g4On() { return !!(g4Last && g4Last.status && g4Last.status !== "none"); }
  function g4Where(p) {
    if (p.stage === "new") return "Not begun";
    if (p.stage === "done") return "Finished";
    if (p.stage === "last") return "At the Last Door";
    if (p.stage === "room") return "Behind door " + (p.floor + 1) + ": " + (p.room ? G4_KIND[p.room.kind][0] + (p.room.what ? " (" + G4_WHAT[p.room.what] + ")" : "") : "");
    return p.floor >= 9 ? "Before the Last Door" : "Choosing door " + (p.floor + 2);
  }
  // the doors a player has been through: one mark each, in the door's colour, with what it did to their coins
  function g4Doors(p) {
    return p.kinds.map(function (k, i) {
      var s = p.story[i], d = s ? s.delta : null;
      return '<i class="g4-d' + (d == null ? " g4-live" : d < 0 ? " g4-neg" : "") + '" style="--kc:' + G4_KIND[k][1] + '" title="Door ' + (i + 1) + ": " + G4_KIND[k][0] + (d == null ? ", being played" : ", " + (d > 0 ? "+" : "") + d) + '">' + (d == null ? "…" : (d > 0 ? "+" : "") + d) + "</i>";
    }).join("") || '<span class="g3-small">–</span>';
  }
  function g4Rank(rank, done) {
    return '<div class="g3-prwrap"><table class="g3-t g4-t"><thead><tr><th>Place</th><th>Player</th><th>Coins at the count</th><th>Bid</th><th>' + (done ? "Result" : "Would be") + "</th></tr></thead><tbody>" + rank.map(function (r) {
      return '<tr class="' + (r.keep ? "g4-win" : r.out ? "g4-out" : "") + '"><td>' + r.place + "</td><td class=\"g4-l\">" + esc(hwho(r.n)) + "</td><td><b>" + r.total + "</b></td><td>" + (r.unfinished ? "–" : r.bid) + "</td><td class=\"g4-l\">" +
        (r.keep ? "Keeps +" + r.keep + (done ? " (paid)" : "") : r.out ? "OUT" : "Safe, returns coins") + (r.unfinished ? " · did not finish (" + r.doors + " of 10 doors)" : "") + "</td></tr>";
    }).join("") + "</tbody></table></div>";
  }
  function drawG4(v) {
    g4Last = v;
    var box = $("g4-box"), panel = $("g4-panel");
    if (!box || !v || !v.status) return;
    panel.hidden = false;
    g4Tick();
    var names = function (ns) { return ns.map(function (n) { return "Player " + n; }).join(", "); };
    if (v.status === "none") {
      setKeepingOpen(box, '<div class="night-box g3-ctl"><p><b>Ten Doors has not started.</b> Starting it deals in the ' + v.roster.length + " players still in the game: " + esc(names(v.roster)) + ". Each plays alone, in their own time: ten doors, then a secret bid at the Last Door. Every result is decided on the server. Nothing is paid and nobody goes out until you run the count.</p>" +
        '<div class="row"><button type="button" class="btn" data-g4="start">Start Game 4: Ten Doors</button></div>' +
        '<p class="g3-small">Players find it on the bell, in the menu and in the arena. The three richest keep +5, +3 and +1 coins; everyone else returns what they won; the two poorest are out.</p></div>');
      box.onclick = g4Click;
      return;
    }
    var P = v.players, begun = P.filter(function (p) { return p.stage !== "new"; }), fin = P.filter(function (p) { return p.stage === "done"; }), left = P.filter(function (p) { return p.stage !== "done"; });
    var rank = v.end ? v.end.rank : v.projection ? v.projection.rank : [], key = v.end ? v.end.key : v.projection ? v.projection.key : null;
    // the strip at the top of the console: Ten Doors at a glance
    $("summary").className = "summary g3";
    $("summary").innerHTML = '<div class="st"><b>' + (v.status === "open" ? "Open" : "Finished") + "</b><span>Ten Doors</span></div>" +
      '<div class="' + (v.status === "open" && left.length ? "warn" : "ok") + '"><b>' + fin.length + "/" + P.length + "</b><span>Finished</span></div>" +
      "<div><b>" + begun.length + "/" + P.length + "</b><span>Begun</span></div>" +
      "<div><b>" + P.filter(function (p) { return p.online; }).length + "</b><span>Online now</span></div>" +
      '<div class="g3p"><b>' + (rank.length ? rank[0].total : 0) + "</b><span>Most coins</span></div>";
    var ctl;
    if (v.status === "open") {
      ctl = "<p><b>Ten Doors is open.</b> Started " + esc(htime(v.startedAt)) + ". " + fin.length + " of " + P.length + " have finished" + (left.length ? "; still on the way: " + esc(names(left.map(function (p) { return p.n; }))) + "." : ". Everyone is in: you can run the count.") + "</p>" +
        '<div class="row"><button type="button" class="btn' + (left.length ? " ghost" : "") + '" data-g4="count">Run the count</button>' +
        (left.length ? '<button type="button" class="btn ghost" data-g4="nudge">Copy a reminder for those still playing</button>' : "") + "</div>" +
        '<p class="g3-small">The count pays +5, +3 and +1 real coins to the three richest and sends the last 2 out. Anyone who has not bid at the Last Door when you count ranks below everyone who has. Level on coins: the lower bid ranks higher, then the player with more coins in the estate, then whoever finished first.' +
        (v.order.length ? "" : ' <button type="button" class="link quiet" data-g4="reset">Take the start back</button> (only possible while nobody has begun)') + "</p>";
    } else {
      var outs = rank.filter(function (r) { return r.out; }).map(function (r) { return r.n; }), wins = rank.filter(function (r) { return r.keep; });
      ctl = "<p><b>Ten Doors is over.</b> Counted " + esc(htime(v.end.at)) + ". " + wins.map(function (r) { return esc(hwho(r.n)) + " keeps +" + r.keep; }).join(", ") + ". Out: " + esc(names(outs)) + ".</p>";
    }
    var keyLine = key ? '<p class="g3-small">The key (worth 15): ' + (key.winners.length ? esc(names(key.winners)) + " " + (key.winners.length > 1 ? "share it with bids of " : "wins it with a bid of ") + key.top + " (+" + key.share + (key.winners.length > 1 ? " each" : "") + ")" : "nobody has bid") + ". Everyone pays half of their own bid.</p>" : "";
    var count = '<div class="g3-pr"><b>' + (v.status === "open" ? "If you ran the count now" : "The result") + "</b>" + g4Rank(rank, v.status === "done") + keyLine +
      '<p class="g3-small">Coins at the count: what they hold, plus or minus their Crowd Guess doors, their items (Loan, 30 Coin Bet, Interest, Insurance), half of their bid, the key, and +3 for beating their rival.</p></div>';
    var players = '<div class="g3-pr"><b>The players, as they stand</b><div class="g3-prwrap"><table class="g3-t g4-t"><thead><tr><th>Player</th><th>Where</th><th>Coins</th><th>Items</th><th>Doors so far</th><th>Bid</th><th>Rival</th><th>Estate coins</th><th>Last seen</th></tr></thead><tbody>' +
      P.map(function (p) {
        return '<tr class="' + (p.stage === "done" ? "g4-fin" : p.stage === "new" ? "g4-new" : "") + '"><td class="g4-l">' + esc(hwho(p.n)) + '</td><td class="g4-l">' + esc(g4Where(p)) + (p.redo ? ' <button type="button" class="link quiet" data-g4="redo" data-n="' + p.n + '">Walked out of door ' + (p.floor + 1) + " unplayed: put back</button>" : "") + "</td><td><b>" + p.purse + "</b></td><td class=\"g4-l\">" +
          (p.papers.map(function (id) { return G4_ITEM[id]; }).concat(p.x2 ? ["Double (Safe Room)"] : []).join(", ") || "–") + "</td><td class=\"g4-l\">" + g4Doors(p) + "</td><td>" + (p.bid == null ? "–" : p.bid) + "</td><td>" + (p.rival == null ? "–" : p.rival ? "P" + p.rival : "House") + "</td><td>" + p.coins + "</td><td>" + (p.online ? '<span class="g3-ok">online</span>' : esc(g3Ago(p.seen) || "–")) + "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      '<p class="g3-small">Coins here are the game’s own coins (everyone began with 10): only the three prizes become estate coins. The marks under Doors so far are what each door did to that player’s coins; hover for the door.</p></div>';
    // every move of every player, oldest first (recorded from 6 Dec, 3:45 pm: moves before that are not listed)
    var WORD = { begin: "Began the game", open: "Opened the door", leave: "Left without playing", bid: "Bid at the Last Door", tear: "Threw an item away", bet: "Bet", flip: "Called the coin", stop: "Stopped and took the coins", again: "Chose to flip again", sit: "Sat down to play", guess: "Guessed", take: "Took", step: "Stepped on a tile", pick: "Picked", final: "Final choice", decide: "Answered the Banker", answer: "Answered the lock", note: "Left a message", buy: "Bought", rest: "Rested", };
    var moves = '<details class="g3-pr" data-k="g4moves"><summary><b>Every move of every player</b></summary>' + P.map(function (p) {
      var rows = (p.acts || []).map(function (x) {
        var par = Object.keys(x.p || {}).map(function (k) { return k + " " + (k === "id" && G4_ITEM[x.p[k]] ? G4_ITEM[x.p[k]] : k === "call" && typeof x.p[k] === "boolean" ? (x.p[k] ? "liar" : "believe") : x.p[k]); }).join(", ");
        var res = Object.keys(x.r || {}).map(function (k) { return k + ": " + x.r[k]; }).join(", ");
        return "<tr><td>" + esc(new Date(x.at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", second: "2-digit" })) + "</td><td class=\"g4-l\">" + (x.f == null ? "–" : "Door " + (x.f + 1) + " · " + G4_KIND[x.kind][0] + (x.what ? " (" + G4_WHAT[x.what] + ")" : "")) + "</td><td class=\"g4-l\">" + esc((WORD[x.a] || x.a) + (par ? " (" + par + ")" : "") + (res ? " → " + res : "")) + "</td><td>" + (x.d == null ? "" : (x.d > 0 ? "+" : "") + x.d) + "</td><td><b>" + x.c + "</b></td></tr>";
      }).join("");
      return '<details class="g4-moves" data-k="g4mv' + p.n + '"><summary>' + esc(hwho(p.n)) + " · " + (p.acts || []).length + " moves</summary>" + (rows ? '<div class="g3-prwrap"><table class="g3-t g4-t"><thead><tr><th>Time</th><th>Where</th><th>What they did</th><th>Door paid</th><th>Coins after</th></tr></thead><tbody>' + rows + "</tbody></table></div>" : '<p class="g3-small">No moves recorded.</p>') + "</details>";
    }).join("") + '<p class="g3-small">Moves made before this list was added are not here; the marks under Doors so far still show what each earlier door paid.</p></details>';
    // each player's game, door by door: which door they picked, what they did behind it, what it paid
    var NUMS = ["I", "II", "III"];
    var tale = function (kind, what, acts) {
      var out = [];
      acts.forEach(function (x) {
        var a = x.a, q = x.p || {}, r = x.r || {};
        if (a === "open") return;
        if (a === "leave") out.push(kind === "broker" ? (out.length ? "done" : "bought nothing") : "left without playing");
        else if (a === "bet") out.push("bet " + (q.v != null ? q.v : q.w));
        else if (a === "flip") out.push("called " + q.call + ": " + (r.won ? "right" : "wrong"));
        else if (a === "again") out.push("flipped again");
        else if (a === "stop") out.push(kind === "gallery" ? "stopped" : "stopped and took it");
        else if (a === "sit") out.push("sat down");
        else if (a === "guess") out.push(kind === "count" ? "guessed " + q.v + " players" : (q.call === "hi" ? "higher" : "lower") + ": " + (r.right ? "right" : "wrong"));
        else if (a === "take") out.push(kind === "hightable" ? "stopped and took the win" : kind === "sticks" ? "took " + q.k + (r.his ? ", Butler took " + r.his : "") : what === "guard" ? "reached for " + q.v + " coins" : "took " + (q.id === "coins" ? "the coins" : G4_ITEM[q.id] || q.id));
        else if (a === "step") out.push(kind === "gallery" ? "tile " + (q.i + 1) + ": " + (r.fell ? "TRAP" : "safe") : "stepped on the scale");
        else if (a === "pick") out.push("picked " + (kind === "ace" ? "card " : "box ") + (q.i + 1));
        else if (a === "final") out.push("ended on card " + (q.i + 1));
        else if (a === "decide") out.push(q.call ? "called him a liar" : "believed him");
        else if (a === "answer") out.push(q.pick < 0 ? "ran out of time" : "opened vault " + NUMS[q.pick]);
        else if (a === "note") out.push(q.i >= 0 ? "left a message" : "left no message");
        else if (a === "buy") out.push("bought " + (q.id ? G4_ITEM[q.id] || q.id : "the secret of " + (G4_KIND[q.k] ? G4_KIND[q.k][0] : q.k)));
        else if (a === "rest") out.push(q.what === "double" ? "took the Double" : "took 2 coins");
        else out.push(a);
      });
      return out.join(" · ");
    };
    // the fine print of a door: what was dealt, shown, said and hidden (from the room as the server kept it)
    var CARDN = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
    var fine = function (kind, what, acts, f) {
      var withSt = acts.filter(function (x) { return x.st; }), last = withSt[withSt.length - 1], out = [];
      if (!last) return "";
      var st = last.st, hid = acts.reduce(function (h, x) { for (var k in x.hid || {}) h[k] = x.hid[k]; return h; }, {}), m = last.m, it = function (id) { return G4_ITEM[id] || id; };
      if (m && (m.x2 || m.half)) out.push((m.x2 ? "Double was on" : "") + (m.x2 && m.half ? ", " : "") + (m.half ? "Half Loss was on" : ""));
      if (kind === "croupier") { if (st.broke) out.push("had no coins to bet"); else out.push("could bet up to " + st.most + (st.stake ? "; " + st.stake + " became " + (st.lost ? 0 : st.stake * Math.pow(2, st.wins || 0)) : "")); }
      if (kind === "hightable") { var cs = st.cards || hid.cards; if (st.off) out.push("did not have the 4 coins to play"); if (cs) out.push("cards turned: " + cs.map(function (c) { return CARDN[c - 1]; }).join(" → ") + (st.lost ? " (wrong on the last)" : "")); if (hid.cards && st.cards && hid.cards.length > st.cards.length) out.push("still face down: " + hid.cards.slice(st.cards.length).map(function (c) { return CARDN[c - 1]; }).join(", ")); }
      if (kind === "gallery") { var tr = st.trap != null ? st.trap : hid.trap; if (tr != null) out.push("the trap was tile " + (tr + 1)); }
      if (kind === "ace") { if (st.off) out.push("did not have the coins to play"); if (st.out) out.push("dealer turned over cards " + st.out.map(function (i) { return i + 1; }).join(" and ")); var ace = st.ace != null ? st.ace : hid.ace; if (ace != null) out.push("the ace was card " + (ace + 1) + (st.pick != null ? (st.pick === st.mine ? " (kept their card)" : " (switched)") : "")); }
      if (kind === "boxes") { if (hid.deal) out.push("boxes held " + hid.deal.join(", ")); if (st.said != null) out.push("Banker said " + st.said); if (st.open) out.push("he opened " + Object.keys(st.open).map(function (i) { return "box " + (+i + 1) + " (" + st.open[i] + ")"; }).join(", ")); if (st.all != null) out.push("their box held " + st.all + ": he " + (st.lied ? "LIED" : "told the truth")); }
      if (kind === "sticks") out.push(st.total + " sticks at the start" + (st.won != null ? "; " + (st.won ? "the Butler took the last one" : "they took the last one") : ""));
      if (kind === "locksmith") { var r = hid.r, lines = st.lines || (r && r.lines); if (lines) out.push((st.rule || r.rule) + " Signs: I “" + lines[0] + "” II “" + lines[1] + "” III “" + lines[2] + "”"); var ans = st.answer != null ? st.answer : r ? r.answer : null; if (ans != null) out.push("the gold was in vault " + NUMS[ans]); if (st.forgiven) out.push("Second Chance forgave the miss"); }
      if (kind === "broker" && st.shelf) out.push("on the shelf: " + st.shelf.map(it).join(", "));
      if (kind === "mystery") {
        if (what === "guard" && st.took) out.push(st.woke ? "the guard WOKE: nothing" : "the guard slept on");
        if (what === "scale") out.push("the House had " + (f > 0 ? v.house.trail[f - 1] : 10) + " here" + (st.stepped ? ": they were " + (st.light ? "lighter" : "not lighter") : ""));
        if (what === "whisper") { out.push("he offered: " + (st.topics || []).map(function (k) { return G4_KIND[k][0]; }).join(", ")); if (st.tip) out.push("he said: “" + st.tip + "”"); }
        if (what === "satchel") out.push("in the satchel: " + (st.items || []).map(it).join(", ") + " and 3 coins");
      }
      return out.join(". ");
    };
    var games = '<div class="g3-pr"><b>Each player’s game, door by door</b>' + P.map(function (p) {
      var coins = 10, rows = p.kinds.map(function (k, f) {
        var st = p.story[f], acts = (p.acts || []).filter(function (x) { return x.f === f; }), what = k === "mystery" ? v.mys[f] : "", g = p.guesses.filter(function (x) { return x.f === f; })[0];
        var said = tale(k, what, acts) || (g ? "guessed " + g.guess + " players" + (g.note ? " · left a message" : "") : st ? "(played before moves were recorded)" : "");
        if (st) coins += st.delta;
        return "<tr><td>" + (f + 1) + '</td><td class="g4-l"><span style="color:' + G4_KIND[k][1] + '">' + G4_KIND[k][0] + "</span>" + (what ? " <small>(" + G4_WHAT[what] + ")</small>" : "") + '</td><td class="g4-l">' + esc(said || "in the room now") + (fine(k, what, acts, f) ? '<small class="g4-fine">' + esc(fine(k, what, acts, f)) + "</small>" : "") + "</td><td>" + (st ? (st.delta > 0 ? "+" : "") + st.delta : "…") + "</td><td><b>" + (st ? coins : p.purse) + "</b></td></tr>";
      }).join("");
      var sum = p.stage === "new" ? "not begun" : p.kinds.length + " of 10 doors · " + p.purse + " coins" + (p.bid != null ? " · bid " + p.bid : "");
      return '<details class="g4-moves" data-k="g4gm' + p.n + '"><summary>' + esc(hwho(p.n)) + " · " + sum + "</summary>" + (rows ? '<div class="g3-prwrap"><table class="g3-t g4-t"><thead><tr><th>Door</th><th>Picked</th><th>What they did</th><th>Paid</th><th>Coins after</th></tr></thead><tbody>' + rows + "</tbody></table></div>" : '<p class="g3-small">Nothing yet.</p>') + "</details>";
    }).join("") + '<p class="g3-small">Tap a player to open their game. Coins after may differ by an item bought or a Loan taken between doors; Crowd Guess pays at the count.</p></div>';
    // how many players picked each door of each row, and how each game has paid so far
    var tally = {}, paid = {};
    P.forEach(function (p) { p.kinds.forEach(function (k, f) { tally[f + ":" + k] = (tally[f + ":" + k] || 0) + 1; var st = p.story[f]; if (st) { (paid[k] = paid[k] || { n: 0, sum: 0, up: 0, down: 0 }); paid[k].n++; paid[k].sum += st.delta; if (st.delta > 0) paid[k].up++; if (st.delta < 0) paid[k].down++; } }); });
    var picks = '<div class="g3-pr"><b>Which doors were picked</b><div class="g4-rows">' + v.floors.map(function (row, f) {
      var through = row.reduce(function (a, k) { return a + (tally[f + ":" + k] || 0); }, 0);
      return '<div class="g4-row"><i>Door ' + (f + 1) + "</i>" + row.map(function (k) {
        var n = tally[f + ":" + k] || 0;
        return '<span class="g4-pick' + (n ? "" : " none") + '" style="--kc:' + G4_KIND[k][1] + '"><b>' + n + "</b>" + G4_KIND[k][0] + (k === "mystery" && v.mys[f] ? " <small>(" + G4_WHAT[v.mys[f]] + ")</small>" : "") + "</span>";
      }).join("") + "<em>" + through + " through</em></div>";
    }).join("") + '</div><div class="g3-prwrap g4-moves"><table class="g3-t g4-t" style="margin-top:12px"><thead><tr><th>Game</th><th>Played</th><th>Up</th><th>Down</th><th>Avg</th></tr></thead><tbody>' +
      Object.keys(paid).sort(function (a, b) { return paid[b].n - paid[a].n; }).map(function (k) { var x = paid[k], avg = x.sum / x.n; return '<tr><td class="g4-l"><span style="color:' + G4_KIND[k][1] + '">' + G4_KIND[k][0] + "</span></td><td>" + x.n + "</td><td>" + x.up + "</td><td>" + x.down + "</td><td><b>" + (avg > 0 ? "+" : "") + avg.toFixed(1) + "</b></td></tr>"; }).join("") +
      '</tbody></table></div><p class="g3-small">The number on a door is how many players opened it. Played counts finished rooms (one left unplayed counts, and paid 0). Up and Down: how many came out with more or fewer coins; Avg is the average change. Shop is Down because items cost coins. Crowd Guess shows 0 until the count.</p></div>';
    var map = '<details class="g3-pr" data-k="g4map"><summary><b>The map, and what is behind the grey doors</b></summary><ol class="g4-map">' + v.floors.map(function (row, f) {
      return "<li>" + row.map(function (k) { return '<span style="color:' + G4_KIND[k][1] + '">' + G4_KIND[k][0] + (k === "mystery" && v.mys[f] ? " (" + G4_WHAT[v.mys[f]] + ")" : "") + "</span>"; }).join(" · ") + "</li>";
    }).join("") + '</ol><p class="g3-small">The same map for everyone. From a door, two doors of the next row are in reach. The House (the first player’s rival, a computer) ended its own climb with ' + v.house.purse + " coins: " + v.house.trail.join(", ") + ".</p></details>";
    // drawn again only when something has changed, and whatever was open stays open: nothing shuts while it is read
    var g4html = '<div class="night-box g3-ctl">' + ctl + "</div>" + count + players + picks + games + moves + map;
    if (g4html !== drawG4.last) { drawG4.last = g4html; setKeepingOpen(box, g4html); }
    box.onclick = g4Click;
  }
  function g4Do(body, done) {
    return api("POST", "/api/host/doors", body).then(function (r) { toast(done); if (r && r.view) drawG4(r.view); refresh().catch(function () {}); }).catch(function (err) { toast(err.message); g4Load(); });
  }
  function g4Click(ev) {
    var v = g4Last, b = ev.target.closest("[data-g4]"); if (!v || !b) return;
    var what = b.getAttribute("data-g4");
    if (what === "start") {
      if (!window.confirm("Start Ten Doors now for these " + v.roster.length + " players?\n\nThey can begin at once. Once someone has begun it cannot be taken back.")) return;
      return g4Do({ do: "start" }, "Ten Doors is open.");
    }
    if (what === "reset") {
      if (!window.confirm("Take the start of Ten Doors back? Nobody has begun yet.")) return;
      return g4Do({ do: "reset" }, "Taken back. Ten Doors has not started.");
    }
    if (what === "redo") {
      var rn = Number(b.getAttribute("data-n"));
      if (!window.confirm("Put Player " + rn + " back behind the door they walked out of without playing? The room is dealt afresh. They must reload the page.")) return;
      return g4Do({ do: "redo", n: rn }, "Player " + rn + " is back behind that door.");
    }
    var left = v.players.filter(function (p) { return p.stage !== "done"; });
    if (what === "nudge") return copy("Game 4, Ten Doors, is open. You play alone, in your own time: ten doors, then the Last Door. Still to finish: " + left.map(function (p) { return "Player " + p.n; }).join(", ") + ". The coins are counted when everyone has finished.", "Copied. Paste it wherever you talk to the players.");
    if (what === "count") {
      var pr = v.projection ? v.projection.rank : [], outs = pr.filter(function (r) { return r.out; }).map(function (r) { return "Player " + r.n; }).join(" and ");
      var msg = left.length
        ? left.length + (left.length === 1 ? " player has" : " players have") + " NOT finished: " + left.map(function (p) { return "Player " + p.n + " (" + g4Where(p).toLowerCase() + ")"; }).join(", ") + ".\n\nIf you count now they rank below everyone who finished, with no bid and no prize.\n\n"
        : "Everyone has finished.\n\n";
      if (!window.confirm(msg + "Run the count now? The three richest get +5, +3 and +1 real coins. Out of the game: " + outs + ".\n\nThis cannot be undone.")) return;
      return g4Do({ do: "count", force: left.length > 0 }, "Counted. Ten Doors is over.");
    }
  }

  // ----- Game 2: The Labyrinth. Who has set their traps, the shop and the workshop, and every zone -----
  var TRAP_NAMES = { glue: "Glue", pit: "Pitfall", fog: "Fog bomb", spin: "Spinner", decoy: "Decoy exit", door: "Trapdoor" };
  var g1done = null; // is The Ladder over? Not known until the first news arrives
  var g3on = false;   // is The Heist the game now? Then it is on top, and Game 2 is folded away
  // The game being played sits on top. When Game 1 is over its panels fold into an archive at the foot of the page.
  function arrange(done) {
    g1done = done;
    var arch = $("g1-archive"), rooms = $("rooms-panel"), g2 = $("g2-panel"), slot = $(done ? "g2-top" : "g2-mid");
    ["night-panel"].forEach(function (id) {
      var el = $(id);
      if (done && el.parentNode !== arch) arch.appendChild(el);
      else if (!done && el.parentNode === arch) rooms.parentNode.insertBefore(el, rooms);
    });
    // who is around is never archived: under The Heist while it is on
    var act = $("active-panel");
    if (g3on) { var g3p = $("g3-panel"); if (g3p.nextElementSibling !== act) g3p.parentNode.insertBefore(act, g3p.nextSibling); }
    var rv = $("reviews-panel"); if (rv && act.nextElementSibling !== rv) act.parentNode.insertBefore(rv, act.nextSibling);
    var np = $("noms-panel"); if (np && rv && rv.nextElementSibling !== np) rv.parentNode.insertBefore(np, rv.nextSibling);
    else if (act.parentNode === arch) rooms.parentNode.insertBefore(act, rooms);
    arch.hidden = !done;
    if (g3on) {
      // Game 3 is the game: Game 2's panel into its archive, the side rooms into a fold of their own
      var a2 = $("g2-archive"), est = $("estate-archive");
      if (g2.parentNode !== a2) a2.appendChild(g2);
      ["rooms-panel", "clock-panel", "treasury-panel"].forEach(function (id) { var el = $(id); if (el && el.parentNode !== est) est.appendChild(el); });
      a2.hidden = false; est.hidden = false; $("g3-panel").hidden = false;
    } else if (g2.previousElementSibling !== slot) slot.parentNode.insertBefore(g2, slot.nextSibling);
    if ($("treasury-arm")) $("treasury-arm").hidden = done; // "when stage 1 closes" means nothing once the stages are over
    g5Only();
  }
  // about how many steps a runner needs who cannot see past their lantern
  function mazeSteps(g) {
    var d = window.MAZE && window.MAZE.difficulty(window.MAZE.parse(g));
    return d ? "About " + Math.round((d.greedy + d.wander) / 2) + " steps in the dark" : "";
  }
  // ----- the GM's own zone, and the test run: both open over the console -----
  var g2Last = null, mzView = null;
  function mzOpen(build) {
    var over = $("mz-over");
    if (!over) {
      over = document.createElement("div");
      over.id = "mz-over"; over.className = "mz-over";
      over.innerHTML = '<div class="mz-sheet"><button type="button" class="link" id="mz-close">\u2190 Back to the console</button><div id="mz-mount"></div></div>';
      document.body.appendChild(over);
      over.addEventListener("click", function (e) { if (e.target.closest("#mz-close")) mzClose(); });
    }
    if (mzView) mzView.destroy();
    over.hidden = false; over.scrollTop = 0;
    document.body.classList.add("mz-open");
    mzView = build($("mz-mount"));
    window.DP_MZVIEW = mzView; // so a test can ask the run where it stands
  }
  function mzClose() {
    if (mzView) mzView.destroy();
    mzView = null;
    if ($("mz-over")) $("mz-over").hidden = true;
    document.body.classList.remove("mz-open");
    refresh().catch(function () {});
  }
  // The GM's test run is the player's race itself: the same screens, drawn by the same code (DP_MAZEUI.race), and
  // walked on the server by the same rules and the same clock. Only the address differs: the GM's run is kept apart
  // from the race, and no player is told of it.
  //   which: "all" for the whole maze in order, a player's number for their zone alone, or 0 for the GM's.
  function testTime(ms) { var t = ms / 1000; return Math.floor(t / 60) + ":" + (t % 60).toFixed(1).padStart(4, "0"); }
  function testRun(which, again) {
    if (!g2Last || !window.DP_MAZEUI || !window.DP_MAZEUI.race) return;
    var one = which !== "all", q = one ? "?zone=" + Number(which) : "";
    var wapi = function (method, path, body) { return api(method, path.replace("/api/race", "/api/host/walk") + q, body); };
    var open = function () {
      mzOpen(function (box) {
        box.innerHTML = '<p class="ts-flag"><b>Test run</b> · exactly what a player sees · not counted</p><div id="walk-box"></div>';
        var ui = window.DP_MAZEUI.race(box.querySelector("#walk-box"), {
          api: wapi, hero: AV.executor("sprite"), toast: toast,
          who: function (n) { return n ? "Player " + n + "’s zone" : "The Game Master’s zone, the last"; },
          name: function (n) { return n ? "Player " + n : "the Game Master"; },
          leave: mzClose,
        });
        window.DP_RACEVIEW = ui; // so a test can ask the run where it stands
        var over = box.closest(".mz-over");
        if (over) over.classList.add("as-player"); // the player page's ground, for as long as the run is open
        return { destroy: function () { ui.destroy(); box.innerHTML = ""; if (over) over.classList.remove("as-player"); } };
      });
    };
    var failed = function (e) { toast((e && e.message) || "That did not go through. Try again."); };
    // one zone on its own always starts afresh, with the runner at its way in and its clock at nought
    if (one) return api("POST", "/api/host/walk/reset" + q, {}).then(function () { return api("POST", "/api/host/walk/enter" + q, {}); }).then(open, failed);
    if (again) return api("POST", "/api/host/walk/reset", {}).then(open, failed);
    open();
  }
  function gmBuild() {
    if (!g2Last || !g2Last.gm || !window.DP_MAZEUI) return;
    var gm = g2Last.gm;
    mzOpen(function (box) {
      return window.DP_MAZEUI.mount(box, {
        zone: { g: gm.g, t: gm.t, owned: gm.supply, locked: false, shop: false },
        hero: AV.executor("sprite"), toast: toast,
        save: function (g, t) { return api("POST", "/api/host/maze/zone", { g: g, t: t }); },
        fresh: function () { return api("POST", "/api/host/maze/zone/new", {}); },
        words: {
          title: "Build the last zone",
          intro: "This is the last zone, the one every runner meets after all the others. It is ten squares by ten where every player's is six, and it is already designed and trapped. Change anything you like: hedges, the way out, and the traps (two of each, and they cost nothing). No player is shown this.",
          auto: "Put the designed zone back",
          dealt: "The designed zone is back, with its twelve traps.",
          saved: "Saved. This is the zone runners will meet last.",
        },
      });
    });
  }

  function trapNames(list) { return list.map(function (k) { return TRAP_NAMES[k] || k; }).join(", "); }
  function g2State(p) { return !p.bought.length ? "none" : p.set.length < p.bought.length ? "part" : "done"; }
  var G2_GROUPS = [["part", "Bought, not placed", "Not placed"], ["none", "No traps bought", "No traps"], ["done", "Traps set", "Traps set"]];
  function drawGame2(a) {
    var box = $("g2-box"), t = a.traps, m = a.maze, ready = a.ready || [];
    if (!box || !t || !m) return;
    var link = location.origin + "/?go=maze";
    var ago = function (at) { var m = Math.max(0, Math.round((Date.now() - at) / 60000)), h = Math.round(m / 60), d = Math.round(m / 1440); return m < 1 ? "just now" : m < 60 ? m + " min ago" : h < 24 ? h + " h ago" : d + (d === 1 ? " day ago" : " days ago"); };
    var cheapest = Math.min.apply(null, Object.keys(t.prices).map(function (k) { return t.prices[k]; }));
    var by = { part: [], none: [], done: [] };
    ready.forEach(function (p) { by[g2State(p)].push(p); });

    if (g1done && !g3on) {
      $("summary").className = "summary g2";
      $("summary").innerHTML = "<div><b>" + ready.length + "</b><span>Players in Game 2</span></div>" +
        '<div class="done"><b>' + by.done.length + "</b><span>Traps set</span></div>" +
        '<div class="part"><b>' + by.part.length + "</b><span>Bought, not placed</span></div>" +
        '<div class="none"><b>' + by.none.length + "</b><span>No traps bought</span></div>";
    }

    // a time the GM can read at a glance, in Eastern time: "today 7:42 PM", "yesterday 11:05 PM", "Nov 27, 3:10 PM"
    var g2When = function (at) {
      var day = function (x) { return new Date(x).toLocaleDateString("en-US", { timeZone: "America/New_York" }); };
      var time = new Date(at).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });
      if (day(at) === day(Date.now())) return "today " + time;
      if (day(at) === day(Date.now() - 864e5)) return "yesterday " + time;
      return new Date(at).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric" }) + ", " + time;
    };
    var row = function (p) {
      var st = g2State(p), inHand = p.bought.slice();
      p.set.forEach(function (k) { var i = inHand.indexOf(k); if (i >= 0) inHand.splice(i, 1); });
      var did = st === "none" ? "No traps bought. Holds " + p.coins + (p.coins === 1 ? " coin" : " coins") + (p.coins < cheapest ? ", not enough for any trap" : "") + "."
        : st === "done" ? (p.set.length === 1 ? "Their 1 trap is placed: " : "All " + p.set.length + " traps placed: ") + trapNames(p.set) + "."
        : p.set.length + " of " + p.bought.length + " placed. Still in hand: " + trapNames(inHand) + ".";
      var meta = [p.changed ? "Hedges changed" : "Hedges as dealt", p.online ? "Online now" : p.seen ? "Last active " + ago(p.seen) : "Never been in"];
      // when their zone was last saved, and the last thing they did at the shop: what changed, and when
      var when = [p.at ? "Zone last saved " + g2When(p.at) : "Zone never changed"];
      if (p.shop) when.push("Shop: " + (p.shop.back ? "returned " : "bought ") + trapNames([p.shop.kind]) + ", " + g2When(p.shop.at));
      return '<div class="g2-row ' + st + '"><span class="g2-face' + (p.online ? " on" : "") + '">' + hface(p.n) + '</span><div class="g2-main"><div class="g2-top"><b>' + esc(hwho(p.n)) + '</b><span class="g2-chip">' + G2_GROUPS.filter(function (g) { return g[0] === st; })[0][2] + "</span></div>" +
        '<div class="g2-did">' + esc(did) + '</div><div class="g2-meta">' + esc(meta.join(" · ")) + '</div><div class="g2-meta g2-when">' + esc(when.join(" · ")) + "</div></div></div>";
    };
    var groups = G2_GROUPS.map(function (g) {
      return by[g[0]].length ? '<h3 class="g2-h ' + g[0] + '">' + g[1] + " (" + by[g[0]].length + ")</h3>" + by[g[0]].map(row).join("") : "";
    }).join("");

    var zones = m.zones.map(function (z) {
      var traps = z.t.map(function (x) { return esc(TRAP_NAMES[x.k] || x.k); });
      return '<div class="mz-card' + (z.out ? " out" : "") + '">' + (window.DP_MAZEUI ? window.DP_MAZEUI.thumb(z.g, z.t, 92) : "") + "<b>" + esc(hwho(z.n)) + "</b><small>" + (z.out ? "Out of the game: this zone is not in the maze<br>" : "") + (z.changed ? "Changed the hedges" : "Layout as dealt") + "<br>" + mazeSteps(z.g) + "<br>" +
        (traps.length ? traps.length + (traps.length === 1 ? " trap: " : " traps: ") + traps.join(", ") : "No traps set") + "</small>" +
        (z.out ? "" : '<button type="button" class="link" data-test="' + z.n + '">Try it</button>') +
        (m.locked || z.out ? "" : '<button type="button" class="link quiet" data-maze="remake" data-n="' + z.n + '">New layout</button>') + "</div>";
    }).join("");
    var inMaze = m.zones.filter(function (z) { return !z.out; }).length;
    // the last zone is the GM's own
    var gm = m.gm, gmTraps = gm ? gm.t.map(function (x) { return esc(TRAP_NAMES[x.k] || x.k); }) : [];
    if (gm) zones += '<div class="mz-card gm">' + (window.DP_MAZEUI ? window.DP_MAZEUI.thumb(gm.g, gm.t, 92) : "") + "<b>The last zone \u00b7 yours</b><small>" + (gm.changed ? "You changed the hedges" : "Layout as dealt") + "<br>" + mazeSteps(gm.g) + "<br>" +
      (gmTraps.length ? gmTraps.length + (gmTraps.length === 1 ? " trap: " : " traps: ") + gmTraps.join(", ") : "No traps set") + '</small><button type="button" class="link" data-gm="edit">Build it</button><button type="button" class="link" data-test="0">Try it</button></div>';
    g2Last = { zones: m.zones, gm: gm };

    // the race itself: closed until the GM opens it; then where every runner stands, the fastest first
    var r = a.race || { on: false, zones: 0, rows: [], started: 0, finished: 0 }, raceLink = location.origin + "/?go=race";
    var w = a.walk || { state: "" }; // the GM's own run of the maze
    var raceRow = function (x, i) {
      var what = x.state === "done" ? "Finished" : x.state === "zone" ? (r.ended ? "Stopped in zone " + (x.zones + 1) + " of " + r.zones : "In zone " + (x.zones + 1) + " of " + r.zones + ", its clock running") : x.state === "gate" ? "At the gate after zone " + x.zones + " of " + r.zones : r.ended ? "Never set off" : "Not set off yet";
      if (r.ended) return '<div class="g2-rrow ' + x.state + (x.out ? " gone" : x.prize ? " won" : "") + '"><b class="g2-rank">' + x.place + '</b><div class="g2-rmain"><b>' + esc(hwho(x.n)) + "</b><span>" + what +
        (x.prize ? ' \u00b7 <em class="g2-won">won ' + x.prize + (x.prize === 1 ? " coin" : " coins") + "</em>" : "") + (x.out ? ' \u00b7 <em class="g2-gone">out of the game</em>' : "") + "</span></div>" +
        '<i class="g2-rtime">' + (x.state === "ready" ? "" : testTime(x.ms)) + "</i></div>";
      return '<div class="g2-rrow ' + x.state + '"><b class="g2-rank">' + (x.state === "ready" ? "\u2013" : i + 1) + '</b><div class="g2-rmain"><b>' + esc(hwho(x.n)) + "</b><span>" + what +
        (x.state !== "ready" ? " \u00b7 " + x.hits + (x.hits === 1 ? " trap" : " traps") + " caught them \u00b7 " + esc(g2When(x.at)) + ' \u00b7 <button type="button" class="link quiet" data-race="reset" data-n="' + x.n + '">Send back to the start</button>' : "") + "</span></div>" +
        '<i class="g2-rtime">' + (x.state === "ready" ? "" : testTime(x.ms)) + "</i></div>";
    };
    var zoneRows = (r.byZone || []).filter(function (z) { return z.runs; }).sort(function (x, y) { return y.avg - x.avg || x.n - y.n; });
    // every zone's record so far, the hardest (the longest average time through) first. Each builder is shown theirs.
    var zoneFold = !zoneRows.length ? "" : '<details class="archive" data-k="zonestats"><summary>How each zone is running (' + zoneRows.length + " run so far)</summary>" +
      '<div class="g2-zstats"><div class="g2-zrow head"><span>Zone</span><span>Ran it</span><span>Average</span><span>Traps</span></div>' + zoneRows.map(function (z) {
        return '<div class="g2-zrow' + (z.n === 0 ? " own" : "") + '"><b>' + esc(z.n ? hwho(z.n) : "The last zone \u00b7 yours") + "</b><span>" + z.runs + (z.inside ? " (+" + z.inside + " inside)" : "") + "</span><span>" + testTime(z.avg) + "</span><span>" + z.sprung + "</span></div>";
      }).join("") + "</div></details>";
    // Game 3, The Heist: the four teams the server dealt from the Labyrinth's order (1-4, 8-5, 9-12)
    var TCOL = ["#E0B040", "#35C2B0", "#A98BEA", "#FF7A5C"], hz = a.heist;
    var heistBox = !r.ended || !hz || g3on ? "" : '<div class="night-box g2-ctl" id="g3-teams"><p><b>Game 3 \u00b7 The Heist: the four teams.</b> ' + (a.heistBy === "gm" ? "The teams you picked." : "Dealt from the Labyrinth\u2019s order like a snake: places 1\u20134 to Teams A\u2013D, 5\u20138 back from D to A, 9\u201312 A\u2013D again.") + " Every player has been shown their team.</p>" +
      '<div class="g3-teams">' + hz.map(function (t, i) { return '<div class="g3-team" style="border-top:4px solid ' + TCOL[i % 4] + '"><b style="color:' + TCOL[i % 4] + '">Team ' + "ABCD".charAt(i) + "</b><span>" + t.map(function (k) { var row = r.rows.filter(function (x) { return x.n === k; })[0], c = (a.heistCoins || {})[k]; return esc(hwho(k)) + (row ? " <i>(" + row.place + ORDN(row.place) + ")</i>" : "") + (c != null ? " \u00b7 " + c : ""); }).join("<br>") + (a.heistCoins ? "<br><b>" + t.reduce(function (s, k) { return s + ((a.heistCoins || {})[k] || 0); }, 0) + " coins in all</b>" : "") + "</span></div>"; }).join("") + "</div>" +
      '<p><button type="button" class="link quiet" data-heist="deal">Set the teams again</button> <small>(only if you have sent a player home or brought one back since: your pick if all twelve are still in, otherwise dealt from the Labyrinth\u2019s order)</small></p></div>';
    var endedBox = !r.ended ? "" : heistBox + '<div class="night-box g2-ctl g2-race" id="g2-race"><p><b>The race is over.</b> It ended ' + esc(g2When(r.ended)) + ". " + r.finished + " of " + r.rows.length + " ran the whole maze. The three fastest have their coins, and the last three are out of the game. Every player can see this order.</p>" +
      ((r.tied || []).length ? '<p class="g2-walk warn">The race could not tell ' + r.tied.length + " runners apart at the cut (" + esc(r.tied.map(hwho).join(", ")) + "): between them it went by player number. If you judge it otherwise, send home or bring back by hand.</p>" : "") +
      '<div class="g2-rlist">' + r.rows.map(raceRow).join("") + "</div>" + zoneFold + "</div>";
    var raceBox = !gm ? "" : r.ended ? endedBox : '<div class="night-box g2-ctl g2-race" id="g2-race"><p><b>' + (r.on ? "The race is open." : "The race is closed.") + "</b> " +
      (r.on ? r.started + " of " + r.rows.length + " have set off, and " + r.finished + (r.finished === 1 ? " has" : " have") + " finished."
        : r.zones ? "Nobody can go into a zone until you open it again. " + r.started + " of " + r.rows.length + " have set off, and their places are kept."
        : "No player can run the maze until you open it. Build and test your own zone first.") + "</p><p>" +
      (r.zones ? "The course was set " + esc(g2When(r.frozen)) + ": " + r.zones + " zones, yours the last. No zone can change now."
        : "Opening it sets the course from the zones as they stand then: " + inMaze + " players\u2019 zones and yours, which has " + (gmTraps.length ? gmTraps.length + (gmTraps.length === 1 ? " trap" : " traps") : "<b>no traps yet</b>") + ". The traps and the mazes are locked with it.") + "</p>" +
      (r.on ? '<p>The link for every player: <b>' + esc(raceLink) + '</b><br><button type="button" class="link" data-race="copy">Copy the link</button> \u00b7 <button type="button" class="link" data-race="msg">Copy a message to send</button> \u00b7 <button type="button" class="link quiet" data-race="close">Close the race</button></p>'
        : '<div class="row"><button type="button" class="btn" data-race="open">' + (r.zones ? "Open the race again" : "Open the race to players") + "</button></div>") +
      (r.zones ? '<div class="g2-rlist">' + r.rows.map(raceRow).join("") + "</div>" : "") +
      // the end: for good. The button says first exactly who is paid and who goes out.
      (r.zones ? '<div class="g2-end"><p><b>When the running is done, end the race.</b> The three fastest finishers win 5, 3 and 1 coins, the last three in this order are out of the game, and every player is shown the result. It cannot be undone.</p><div class="row"><button type="button" class="btn stop" data-race="end">End the race</button></div></div>' : "") +
      zoneFold + "</div>";

    var missing = by.part.concat(by.none);
    var out = (ready.length ? '<div class="g2-list">' + groups + "</div>" : '<p class="table-empty">No players yet.</p>') +
      '<div class="night-box g2-ctl"><p><b>' + (t.on ? "The shop is open." : "The shop is closed.") + "</b> " + (t.locked ? "Traps are locked in: no buying or returning." : "Players can buy and return traps.") +
      " <b>" + (m.on ? "The workshop is open." : "The workshop is closed.") + "</b> " + (!m.on ? "Players cannot see their zones." : m.locked ? "The mazes are locked: nobody can change their zone." : "Players can change their zones.") + "</p>" +
      '<p><button type="button" class="link" data-traps="lock">' + (t.locked ? "Unlock the traps" : "Lock the traps in") + "</button>" +
      (m.on ? ' · <button type="button" class="link" data-maze="lock">' + (m.locked ? "Unlock the mazes" : "Lock the mazes") + "</button>" : "") +
      ' · <button type="button" class="link quiet" data-traps="on">' + (t.on ? "Close the shop" : "Open the shop") + "</button>" +
      ' · <button type="button" class="link quiet" data-maze="on">' + (m.on ? "Close the workshop" : "Open the workshop") + "</button></p>" +
      (m.on ? '<p>The link for every player: <b>' + esc(link) + '</b><br><button type="button" class="link" data-maze="copy">Copy the link</button> · <button type="button" class="link" data-maze="msg">Copy a message to send</button>' +
        (missing.length ? ' · <button type="button" class="link" data-maze="who">Copy who is still missing</button>' : "") + "</p>" : "") + "</div>" +
      // the GM's own tools: build the last zone, and walk the maze before any player does
      (gm ? '<div class="night-box g2-ctl g2-test"><p><b>Run the maze exactly as a player will.</b> The same screens, the same dark, the same hidden traps, and the same clock, kept on the server: it runs inside a zone even if you close this page, and stands still at every gate. Every zone is dark to you, your own included. No player is told, and nothing here counts.</p>' +
        (w.state && w.state !== "done" ? '<p class="g2-walk"><b>Your run:</b> ' + (w.state === "zone" ? "in zone " + w.zone + " of " + w.total + ", and the clock is running" : w.zone + " of " + w.total + " zones done, resting at a gate") + " \u00b7 " + testTime(w.ms) + "</p>" : "") +
        (w.state === "done" ? '<p class="g2-walk"><b>Your run:</b> all ' + w.total + " zones done in " + testTime(w.ms) + "</p>" : "") +
        (w.stale ? '<p class="g2-walk warn">A zone has changed since you set off. Start again to run the maze as it stands now.</p>' : "") +
        '<div class="row"><button type="button" class="btn" data-test="all">' + (!w.state ? "Run the maze as a player (" + (inMaze + 1) + " zones)" : w.state === "done" ? "See your times" : "Go back to your run") + "</button>" +
        (w.state ? '<button type="button" class="btn ghost" data-test="again">Start again from zone 1</button>' : "") + '<button type="button" class="btn ghost" data-gm="edit">Build your zone</button></div>' +
        "<p>Your zone is the last one every runner meets. It has " + (gmTraps.length ? gmTraps.length + (gmTraps.length === 1 ? " trap" : " traps") + " set" : "no traps set yet") + ". To run one zone on its own, open the list below and press Try it.</p></div>" : "") +
      raceBox +
      (zones ? '<details class="archive" data-k="zones"><summary>See every zone (' + inMaze + " in the maze" + (gm ? ", and yours" : "") + ")</summary>" + '<div class="mz-cards">' + zones + "</div></details>" : "") +
      // every trap bought and returned, latest first
      ((t.log || []).length ? '<details class="archive" data-k="shoplog"><summary>Trap shop log (latest ' + t.log.length + ")</summary>" + '<div class="g2-log">' + t.log.map(function (e) {
        return '<div class="g2-logrow' + (e.back ? " back" : "") + '"><span>' + esc(g2When(e.at)) + "</span><b>" + esc(hwho(e.n)) + "</b><i>" + (e.back ? "returned " : "bought ") + esc(trapNames([e.kind])) + " (" + (e.back ? "+" : "\u2212") + e.coins + ")</i></div>";
      }).join("") + "</div></details>" : "");
    setKeepingOpen(box, out);

    box.onclick = function (e) {
      var b = e.target.closest("[data-traps]"), body;
      var tb = e.target.closest("[data-test]");
      if (tb && tb.getAttribute("data-test") === "again") { if (window.confirm("Start your run again from zone 1? The time so far is thrown away.")) testRun("all", true); return; }
      if (tb) return testRun(tb.getAttribute("data-test"));
      if (e.target.closest("[data-gm]")) return gmBuild();
      if (b) {
        body = b.getAttribute("data-traps") === "on" ? { on: !t.on } : { locked: !t.locked };
        if (!window.confirm(body.on !== undefined ? (body.on ? "Open the trap shop to players?" : "Close the trap shop? Players keep what they bought.") : (body.locked ? "Lock every player's traps in? Nobody can buy or return after this." : "Unlock the traps so players can buy and return again?"))) return;
        api("POST", "/api/host/traps", body).then(function () { toast("Done."); return refresh(); }).catch(function (err) { toast(err.message); });
        return;
      }
      if (e.target.closest("[data-heist]")) {
        if (!window.confirm("Deal the four teams again from the Labyrinth\u2019s order, among the players still in the game? Players see the new teams at once.")) return;
        api("POST", "/api/host/heist/deal", {}).then(function () { toast("Dealt."); return refresh(); }).catch(function (err) { toast(err.message); });
        return;
      }
      b = e.target.closest("[data-race]");
      if (b) {
        var rw = b.getAttribute("data-race"), rn = Number(b.getAttribute("data-n"));
        if (rw === "copy") return copy(raceLink, "Link copied.");
        if (rw === "msg") return copy("Dark Post, Game 2: The Labyrinth is open. " + (r.zones || inMaze + 1) + " zones in the dark, against the clock. Run it here: " + raceLink + " (enter your word if it asks).", "Message copied.");
        if (rw === "open") { if (!window.confirm(r.zones ? "Open the race again? Runners go on from where they stopped." : "Open the race to every player now?\n\nThe course is set from the zones as they stand: " + inMaze + " players\u2019 zones and yours. The traps and the mazes are locked. Players can start running at once.")) return; body = { on: true }; }
        else if (rw === "close") { if (!window.confirm("Close the race? Nobody can go into a zone until you open it again. A runner who is inside a zone can still finish it." + (r.started ? "" : " Nobody has set off yet, so the course is let go and the zones can still be changed."))) return; body = { on: false }; }
        else if (rw === "reset") { if (!window.confirm("Send " + hwho(rn) + " back to the start? Their run so far is wiped: every zone, and their time.")) return; body = { reset: rn }; }
        else if (rw === "end") {
          // say exactly what it will do, from what the server says the order is right now
          var vd = r.verdict || { prizes: {}, out: [], tied: [] }, running = r.rows.filter(function (x) { return x.state === "zone" || x.state === "gate"; }).length, idle = r.rows.filter(function (x) { return x.state === "ready"; }).length;
          var winners = r.rows.filter(function (x) { return vd.prizes[x.n]; }).map(function (x) { return hwho(x.n) + " +" + vd.prizes[x.n]; });
          var msg = "End the race now? This cannot be undone.\n\nWin coins: " + (winners.length ? winners.join(", ") : "nobody: no runner has finished") +
            "\nOut of the game: " + (vd.out.length ? vd.out.map(hwho).join(", ") : "nobody") +
            (running || idle ? "\n\n" + (running ? running + (running === 1 ? " runner is" : " runners are") + " still in the maze and will be stopped where they stand. " : "") + (idle ? idle + (idle === 1 ? " player has" : " players have") + " not set off. " : "") + "They are placed below everyone who finished, by how far they got." : "") +
            (vd.tied.length ? "\n\nCareful: the race cannot tell " + vd.tied.length + " of them apart (" + vd.tied.map(hwho).join(", ") + "). Between them it goes by player number, which is no judgement." : "");
          if (!window.confirm(msg)) return;
          body = { end: true };
        }
        else return;
        api("POST", "/api/host/race", body).then(function () { toast("Done."); return refresh(); }).catch(function (err) { toast(err.message); });
        return;
      }
      b = e.target.closest("[data-maze]");
      if (!b) return;
      var what = b.getAttribute("data-maze");
      if (what === "copy") return copy(link, "Link copied.");
      if (what === "msg") return copy("Dark Post, Game 2: The Labyrinth. Your zone of the maze is ready. Shape the hedges and set your traps here: " + link + " (enter your word if it asks).", "Message copied.");
      if (what === "who") {
        var names = function (l) { return l.map(function (p) { return hwho(p.n).replace(" · ", " (") + (byNumber(p.n) ? ")" : ""); }).join(", "); };
        return copy((by.part.length ? "Bought traps but have not placed them all: " + names(by.part) + ". " : "") + (by.none.length ? "No traps bought yet: " + names(by.none) + "." : ""), "Names copied.");
      }
      if (what === "on") { body = { on: !m.on }; if (!window.confirm(m.on ? "Close the workshop? Zones are kept, but players cannot see or change them." : "Open the maze workshop to players? Each is handed a zone of their own.")) return; }
      else if (what === "lock") { body = { locked: !m.locked }; if (!window.confirm(m.locked ? "Unlock the mazes so players can change their zones again?" : "Lock every zone as it stands now? Nobody can change theirs after this.")) return; }
      else if (what === "remake") { body = { remake: Number(b.getAttribute("data-n")) }; if (!window.confirm("Give " + hwho(body.remake) + " a brand new layout? Their hedges and the traps they set are cleared (they keep the traps they bought).")) return; }
      else return;
      api("POST", "/api/host/maze", body).then(function () { toast("Done."); return refresh(); }).catch(function (err) { toast(err.message); });
    };
  }

  // ----- the treasury -----
  function drawTreasury(t) {
    var box = $("treasury-box");
    if (!box || !t) return;
    $("treasury-form").hidden = !!t.on;
    if (!t.on) {
      box.innerHTML = t.armed ? "<p><b>Armed.</b> The treasury opens by itself when stage 1 closes, with the passcode <b>" + esc(t.armed) + '</b>. <button type="button" class="link quiet" data-treasury="off">Disarm</button></p>' : "";
      return;
    }
    var found = t.slots.filter(function (s) { return s.found; }).length;
    var out = '<div class="night-box"><p><b>' + (t.opened ? "The treasury was opened by " + esc(hwho(t.opened.by)) + ". Every player was paid 5 coins." : "The treasury is in play.") + "</b> Passcode: <b>" + esc(t.code) + "</b>. " + found + " of " + t.slots.length + ' holders have their letter. ' + (t.bought && t.bought.length ? "Paid " + t.buy + " coins for the answer: " + t.bought.map(function (k) { return esc(hwho(k)); }).join(", ") + "." : "Nobody has paid for an answer.") + ' </p><button type="button" class="link quiet" data-treasury="off">Take the treasury away' + (t.opened ? " and take the coins back" : "") + "</button></div>";
    out += '<table class="table"><thead><tr><th>Place</th><th>Letter</th><th>Held by</th><th>Their puzzle</th><th>Also solved by</th></tr></thead><tbody>' + t.slots.map(function (s) {
      return "<tr><td>" + s.place + "</td><td><b>" + esc(s.letter) + "</b></td><td>" + (s.holder ? esc(hwho(s.holder)) : "Nobody") + "</td><td>" + (s.found ? "Solved" : s.help ? "Open to everyone" : "Not yet") + "</td><td>" + (s.also.length ? s.also.map(function (k) { return "P" + k; }).join(", ") : "") + "</td></tr>";
    }).join("") + "</tbody></table>";
    if (t.tries.length) out += '<details class="archive" data-k="ttries"><summary>Tries at the door (' + t.tries.length + ")</summary>" + t.tries.map(function (x) { return "<div>" + esc(hwho(x.number)) + ": <b>" + esc(x.guess) + "</b> \u00b7 " + esc(htime(x.at)) + "</div>"; }).join("") + "</details>";
    setKeepingOpen(box, out);
  }
  function treasurySend(arm) {
    var code = $("treasury-code").value;
    var letters = code.toUpperCase().replace(/[^A-Z]/g, "");
    if (letters.length !== 16) return toast("The passcode must be exactly 16 letters. This one has " + letters.length + ".");
    if (!window.confirm(arm ? "Arm the treasury? It will open by itself when stage 1 closes, with the passcode " + letters + "." : "Open the treasury for play now, with the passcode " + letters + "? Every player gets a puzzle at once.")) return;
    api("POST", "/api/host/treasury", { code: code, arm: !!arm }).then(function () { $("treasury-code").value = ""; toast(arm ? "Armed for the end of stage 1." : "The treasury is in play."); return refresh(); }).catch(function (err) { toast(err.message); });
  }
  if ($("treasury-form")) {
    $("treasury-form").addEventListener("submit", function (e) { e.preventDefault(); treasurySend(false); });
    $("treasury-arm").addEventListener("click", function () { treasurySend(true); });
    $("treasury-box").addEventListener("click", function (e) {
      if (!e.target.closest("[data-treasury]")) return;
      if (!window.confirm("Take the treasury away? Puzzles and letters are lost, and any coins it paid are taken back.")) return;
      api("POST", "/api/host/treasury", { off: true }).then(function () { toast("The treasury is gone."); return refresh(); }).catch(function (err) { toast(err.message); });
    });
  }

  // Redrawing a box must not fold an archive the GM has opened.
  function setKeepingOpen(box, html) {
    var open = {};
    Array.prototype.forEach.call(box.querySelectorAll("details[data-k]"), function (d) { if (d.open) open[d.getAttribute("data-k")] = true; });
    box.innerHTML = html;
    Array.prototype.forEach.call(box.querySelectorAll("details[data-k]"), function (d) { if (open[d.getAttribute("data-k")]) d.open = true; });
  }

  function drawNight1(n) {
    if (!n || n.game === "ladder") return drawLadder1(n);
    var box = $("night-box");
    $("night-form").hidden = !!(n && n.status === "open");
    if (!n || !n.players) { box.innerHTML = state.phase === "revealed" ? "" : '<p class="table-empty">Open the bags first. Players need coins for the shop.</p>'; return; }
    var out = '<div class="night-box">';
    var vaults = n.layout.map(function (g, i) { return "Vault " + (i + 1) + ": " + (g ? g + " gold" : "empty"); }).join(" · ");
    if (n.status === "open") {
      var opened = n.players.filter(function (p) { return p.opened; }).length;
      out += "<p><b>Night " + n.n + " is being played.</b> " + opened + " of " + n.players.length + " players have opened their vaults. " +
        (n.endsAt ? "The vaults close " + esc(htime(Date.parse(n.endsAt))) + ", your time." : "No closing time is set: they close when you press the button.") + "</p>" +
        '<button type="button" class="btn" data-night="end">Close the vaults now</button> <button type="button" class="link quiet" data-night="reset">Cancel the night</button>';
    } else {
      var r = n.result || {};
      var top = Object.keys(r.prize || {}).filter(function (k) { return r.prize[k] === 5; }).length;
      out += "<p><b>Night " + n.n + " is over.</b> " + (r.out != null ? esc(hwho(r.out)) + " is out." : "Nobody is out yet.") + " " + top + " players were paid 5 coins.</p>";
      if (r.out == null && (r.undecided || []).length) {
        out += "<p>These players tied for last, and neither the throws nor their coins could separate them. Choose who leaves.</p>" +
          r.undecided.map(function (k) { return '<button type="button" class="btn" data-out="' + k + '">Send Player ' + k + " home</button>"; }).join(" ");
      }
      out += '<p><button type="button" class="link quiet" data-night="reset">Undo the night (testing only)</button></p>';
    }
    out += '<p class="help">' + esc(vaults) + ".</p></div>";
    out += '<table class="table"><thead><tr><th>Player</th><th>Dealt clue</th><th>Bought</th><th>Opened</th><th>Gold</th><th>Throws</th></tr></thead><tbody>' +
      n.players.map(function (p) {
        return "<tr><td>" + esc(hwho(p.n)) + "</td><td>" + esc(p.clue) + "</td><td>" + esc(p.bought || "") + "</td><td>" + (p.opened ? p.opened.join(" and ") : "Not yet") +
          '</td><td class="num">' + (p.gold != null ? p.gold : "") + "</td><td>" + esc(p.throws.split("").map(function (t) { return THROWS[t]; }).join(", ")) + "</td></tr>";
      }).join("") + "</tbody></table>";
    box.innerHTML = out;
  }

  $("night-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var hours = Number($("night-hours").value);
    if (!window.confirm(hours > 0 ? "Start Game 1: The Ladder? Each stage will close by itself after " + hours + " hours. You can still close one early." : "Start Game 1: The Ladder? You will close each of the stages yourself.")) return;
    api("POST", "/api/host/night/start", { game: "ladder", stageMinutes: hours > 0 ? Math.round(hours * 60) : 0 })
      .then(function (res) { toast("Game 1 has begun for " + res.players + " players."); return refresh(); })
      .catch(function (err) { toast(err.message); });
  });

  $("night-box").addEventListener("click", function (e) {
    var act = e.target.closest("[data-night]");
    var send = e.target.closest("[data-out]");
    if (send) {
      var k = Number(send.getAttribute("data-out"));
      if (!window.confirm("Send Player " + k + " home? This ends the tie.")) return;
      api("POST", "/api/host/out", { number: k }).then(refresh).catch(function (err) { toast(err.message); });
      return;
    }
    if (!act) return;
    var what = act.getAttribute("data-night");
    if (what === "ends" || what === "noends") {
      var val = what === "ends" ? $("stage-ends").value : "";
      if (what === "ends" && !val) return toast("Choose a time first.");
      api("POST", "/api/host/night/ends", { endsAt: val ? new Date(val).toISOString() : "" }).then(function () { toast(val ? "The closing time is set." : "The closing time is removed."); if (document.activeElement) document.activeElement.blur(); return refresh(); }).catch(function (err) { toast(err.message); });
      return;
    }
    if (what === "stage") {
      var late = Number(act.getAttribute("data-waiting"));
      if (!window.confirm(late ? late + " players have not sealed. If you close now they forfeit: they lose all three duels and their three lowest cards are burned. Close the stage?" : "Close the stage and turn the cards?")) return;
      api("POST", "/api/host/night/stage", {}).then(function (res) { toast(res.status === "done" ? "The game is over." : "The cards are turned. Stage " + res.stage + " is open."); return refresh(); }).catch(function (err) { toast(err.message); });
      return;
    }
    if (what === "end" && !window.confirm("Close the vaults now? Players who have not opened get no gold.")) return;
    if (what === "reset" && !window.confirm("Undo this night? Prizes and clue money go back, and the player who left returns.")) return;
    api("POST", "/api/host/night/" + what, {})
      .then(function () { toast(what === "end" ? "The vaults are closed." : "The night was undone."); return refresh(); })
      .catch(function (err) { toast(err.message); });
  });

  $("activity").addEventListener("click", function (e) {
    var b = e.target.closest("[data-casino]");
    if (!b) return;
    var open = b.getAttribute("data-casino") === "open";
    if (!window.confirm(open ? "Open the casino? Players can bet their coins at roulette, blackjack and the slot machine." : "Close the casino? A hand of blackjack already dealt can still be played out.")) return;
    run(api("POST", "/api/host/settings", { bettingOpen: open }), open ? "The casino is open." : "The casino is closed.").then(function () { $("betting-open").checked = open; });
  });

  $("coins-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var n = Number($("coins-n").value);
    var amount = Number($("coins-amt").value);
    if (!n || !amount) { toast("Choose a player and a number of coins."); return; }
    if (!window.confirm((amount > 0 ? "Give " + amount + " coins to" : "Take " + Math.abs(amount) + " coins from") + " Player " + n + "?")) return;
    api("POST", "/api/host/coins", { number: n, amount: amount })
      .then(function (res) { $("coins-amt").value = ""; toast("Player " + n + " now holds " + res.coins + "."); return refresh(); })
      .catch(function (err) { toast(err.message); });
  });

  $("mtabs").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-mtab]");
    if (!btn) return;
    mtab = btn.getAttribute("data-mtab");
    loadView(true);
  });

  $("mview").addEventListener("click", function (e) {
    var pick = e.target.closest("[data-study]");
    if (pick) { studyWith = Number(pick.getAttribute("data-study")); loadView(true); return; }
    var rm = e.target.closest("[data-remove]");
    if (rm && window.confirm("Remove this message for everyone?")) {
      api("POST", "/api/host/message/remove", { id: Number(rm.getAttribute("data-remove")) })
        .then(function () { toast("Removed."); loadView(true); })
        .catch(function (err) { toast(err.message); });
    }
  });

  $("mview").addEventListener("submit", function (e) {
    e.preventDefault();
    var form = e.target;
    var input = form.querySelector("input");
    var text = input.value.trim();
    if (!text) return;
    var kind = form.getAttribute("data-kind");
    var body = { body: text };
    if (kind === "study") { body.room = "study"; body.to = studyWith; }
    else if (kind === "notice") body.room = "board";
    else if (kind === "team") { body.room = "team"; body.to = Number(form.getAttribute("data-team")); }
    else body.room = "table";
    api("POST", "/api/host/messages", body)
      .then(function () { input.value = ""; input.blur(); toast("Sent."); loadView(true); })
      .catch(function (err) { toast(err.message); });
  });

  refresh().catch(function (err) {
    $("gate").hidden = false;
    $("gate-error").textContent = err.message;
  });
})();
