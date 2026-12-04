// Dark Post · nominations, on the front page. Anyone can nominate anyone for the next season, themselves included:
// a name, an email or IG handle, one tap for why, and a seal. The letter is addressed to the Gamemaster. About ten seconds. Only the GM reads them.
window.DP_NOMINATE = (function () {
  var TAGS = [["brilliant", "Brilliant"], ["liar", "Lies beautifully"], ["winner", "Never loses"],
    ["reader", "Reads everyone"], ["chaos", "Pure chaos"], ["dangerous", "Dangerous"]];
  var CONTACT = /^(?:[^\s@]+@[^\s@]+\.[^\s@]{2,}|@?[A-Za-z0-9._]{2,30})$/; // an email, or an Instagram handle with or without the @
  var st = { self: false, tag: "", busy: false, t0: 0 };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function q(box, sel) { return box.querySelector(sel); }

  var SEAL = '<svg class="nom-seal" viewBox="-60 -60 120 120" aria-hidden="true">' +
    '<path d="M-6-44C5-48 14-41 23-41c12 0 11 12 20 18 10 7 6 17 6 24 5 15-5 21-12 26-8 14-14 17-23 17-10 7-17 6-27 1-14 1-20-3-24-15-10-6-15-17-12-26-6-10-3-20 9-27 3-11 10-18 22-16z" fill="#5E0D14" transform="translate(2 5)"/>' +
    '<path d="M-6-44C5-48 14-41 23-41c12 0 11 12 20 18 10 7 6 17 6 24 5 15-5 21-12 26-8 14-14 17-23 17-10 7-17 6-27 1-14 1-20-3-24-15-10-6-15-17-12-26-6-10-3-20 9-27 3-11 10-18 22-16z" fill="#B3222D"/>' +
    '<circle r="31" fill="#A11F29" stroke="#6E141B" stroke-width="3"/>' +
    '<text y="11" text-anchor="middle" font-family="Bodoni Moda, Georgia, serif" font-weight="700" font-size="30" fill="#6E141B">DP</text>' +
    '<text x="-1" y="10" text-anchor="middle" font-family="Bodoni Moda, Georgia, serif" font-weight="700" font-size="30" fill="#E86A73" opacity=".5">DP</text></svg>';

  function html() {
    return '<div class="nom-card" id="nom">' +
      '<p class="nom-kicker">Nominations are open</p>' +
      '<h2 class="nom-title">Who deserves a seat?</h2>' +
      '<div class="nom-who" role="group" aria-label="Who is this letter for?">' +
      '<button type="button" class="nom-seg on" data-who="other" aria-pressed="true">Someone else</button>' +
      '<button type="button" class="nom-seg" data-who="self" aria-pressed="false">Myself</button></div>' +
      '<div class="nom-env">' +
      '<span class="env-postage" aria-hidden="true"><b>DP</b><i>1 seat</i></span>' +
      '<p class="env-to"><span class="env-label">To</span><b>The GameMaster</b><i>The Crane Estate</i></p>' +
      '<label class="env-label" for="nm-name" id="nm-name-l">Their name</label>' +
      '<input class="env-in" id="nm-name" maxlength="40" autocomplete="off" placeholder="First and last name">' +
      '<label class="env-label" for="nm-contact" id="nm-contact-l">Their email or IG</label>' +
      '<input class="env-in" id="nm-contact" maxlength="80" inputmode="email" autocapitalize="off" spellcheck="false" autocomplete="off" placeholder="name@email.com or @handle">' +
      SEAL + "</div>" +
      '<p class="nom-q" id="nm-why-q">Why them?</p>' +
      '<div class="nom-tags" role="group" aria-labelledby="nm-why-q">' + TAGS.map(function (t) {
        return '<button type="button" class="nom-chip" data-tag="' + t[0] + '" aria-pressed="false">' + esc(t[1]) + "</button>";
      }).join("") + "</div>" +
      '<input class="nom-line" id="nm-why" maxlength="120" autocomplete="off" aria-label="Or why, in your own words" placeholder="…or in your own words">' +
      '<input class="nom-line" id="nm-from" maxlength="40" autocomplete="off" aria-label="Your name, if you want them to know" placeholder="Your name (optional)">' +
      '<input class="nom-trap" id="nm-website" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<p class="nom-err" id="nm-err" role="alert"></p>' +
      '<button type="button" class="btn nom-btn" id="nm-send">Submit to GameMaster for review</button>' +
      '<div class="nom-done" id="nm-done" hidden></div></div>';
  }

  function setWho(box, self) {
    st.self = self;
    Array.prototype.forEach.call(box.querySelectorAll("[data-who]"), function (b) { var on = (b.getAttribute("data-who") === "self") === self; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    q(box, "#nm-name-l").textContent = self ? "Your name" : "Their name";
    q(box, "#nm-contact-l").textContent = self ? "Your email or IG" : "Their email or IG";
    q(box, "#nm-why-q").textContent = self ? "Why you?" : "Why them?";
    q(box, "#nm-from").hidden = self;
    q(box, "#nm-err").textContent = "";
  }

  function send(box) {
    if (st.busy) return;
    var name = q(box, "#nm-name").value.trim(), contact = q(box, "#nm-contact").value.trim(), why = q(box, "#nm-why").value.trim(), err = q(box, "#nm-err");
    if (!name) { err.textContent = st.self ? "Your name?" : "Who are you nominating?"; return q(box, "#nm-name").focus(); }
    if (!CONTACT.test(contact)) { err.textContent = st.self ? "Your email or IG handle?" : "Their email or IG handle?"; return q(box, "#nm-contact").focus(); }
    if (contact.indexOf("@") < 0) contact = "@" + contact;
    if (!st.tag && !why) { err.textContent = (st.self ? "Why you?" : "Why them?") + " One tap is enough."; return; }
    st.busy = true;
    var btn = q(box, "#nm-send");
    btn.disabled = true; btn.textContent = "Submitting…";
    fetch("/api/nominate", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name, contact: contact, tag: st.tag, why: why, self: st.self, from: st.self ? "" : q(box, "#nm-from").value.trim(),
        website: q(box, "#nm-website").value, secs: Math.round((Date.now() - (st.t0 || Date.now())) / 1000) }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.error || "That did not go through. Try again."); return d; }); })
      .then(function () {
        st.busy = false;
        box.classList.add("sealed"); // the seal comes down on the letter
        Array.prototype.forEach.call(box.querySelectorAll("input, .nom-chip, .nom-seg"), function (el) { el.disabled = true; });
        var done = q(box, "#nm-done");
        done.innerHTML = '<h3 class="nom-title small">Sealed.</h3><p class="nom-sub">The GameMaster will review your nomination' + (st.self ? "" : " of <b>" + esc(name) + "</b>") +
          ".<br>If " + (st.self ? "you are" : "they are") + " chosen, a letter will find " + (st.self ? "you" : "them") + ".</p>" +
          '<button type="button" class="nom-again" id="nm-again">Nominate someone else</button>';
        done.hidden = false;
        setTimeout(function () { done.classList.add("on"); }, 650);
      })
      .catch(function (e) { st.busy = false; btn.disabled = false; btn.textContent = "Submit to GameMaster for review"; err.textContent = e.message; });
  }

  function reset(box) {
    box.classList.remove("sealed");
    Array.prototype.forEach.call(box.querySelectorAll("input, .nom-chip, .nom-seg"), function (el) { el.disabled = false; });
    ["#nm-name", "#nm-contact", "#nm-why"].forEach(function (s) { q(box, s).value = ""; });
    Array.prototype.forEach.call(box.querySelectorAll("[data-tag]"), function (b) { b.classList.remove("on"); b.setAttribute("aria-pressed", false); });
    var btn = q(box, "#nm-send"); btn.disabled = false; btn.textContent = "Submit to GameMaster for review";
    var done = q(box, "#nm-done"); done.hidden = true; done.classList.remove("on"); done.innerHTML = "";
    st.tag = ""; st.t0 = 0;
    setWho(box, false);
    q(box, "#nm-name").focus();
  }

  function mount(box) {
    if (!box) return;
    st = { self: false, tag: "", busy: false, t0: 0 };
    var start = function () { if (!st.t0) st.t0 = Date.now(); };
    box.addEventListener("focusin", start);
    box.addEventListener("pointerdown", start);
    box.addEventListener("click", function (event) {
      event.stopPropagation(); // the front page's own taps do not apply inside the letter
      var w = event.target.closest("[data-who]");
      if (w && !w.disabled) return setWho(box, w.getAttribute("data-who") === "self");
      var t = event.target.closest("[data-tag]");
      if (t && !t.disabled) {
        st.tag = t.classList.contains("on") ? "" : t.getAttribute("data-tag");
        Array.prototype.forEach.call(t.parentNode.children, function (b) { var on = b.getAttribute("data-tag") === st.tag; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
        q(box, "#nm-err").textContent = "";
        return;
      }
      if (event.target.closest("#nm-send")) return send(box);
      if (event.target.closest("#nm-again")) return reset(box);
    });
    box.addEventListener("keydown", function (event) {
      if (event.key !== "Enter") return;
      if (event.target.matches("#nm-name")) { event.preventDefault(); q(box, "#nm-contact").focus(); }
      else if (event.target.matches("#nm-contact, #nm-why, #nm-from")) { event.preventDefault(); event.target.blur(); }
    });
  }

  return { html: html, mount: mount };
})();
