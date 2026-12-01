// Dark Post, Game 2: The Labyrinth. The six traps a player can buy, and a picture of each.
// The prices here are for show; the server keeps its own list and charges from that.
(function (root) {
  var GLUE_TAPS = 30; // how many taps it takes to pull free of the glue
  var DECOY_SECS = 30; // what a decoy exit adds to a runner's time (the run itself goes by MAZE.RUN.DECOY)
  var LIST = [
    { k: "glue", name: "Glue", price: 3, what: "An opponent who steps in it is stuck fast. They must tap " + GLUE_TAPS + " times to pull free." },
    { k: "pit", name: "Pitfall", price: 4, what: "An opponent falls in and is stuck for 20 seconds." },
    { k: "fog", name: "Fog bomb", price: 5, what: "Shrinks an opponent’s lantern to 1 square for 40 seconds." },
    { k: "spin", name: "Spinner", price: 5, what: "Flips an opponent’s view upside down for 25 seconds." },
    { k: "decoy", name: "Decoy exit", price: 6, what: "Looks like the way out. Set on the outer edge, it cannot be told from the real one. An opponent who takes it loses " + DECOY_SECS + " seconds." },
    { k: "door", name: "Trapdoor", price: 8, what: "Drops an opponent back to the start of your zone." },
  ];
  var GLOW = { glue: "#f2b53a", pit: "#8d95a6", fog: "#a08ad8", spin: "#b48cff", decoy: "#ffd36a", door: "#c98a4a" };

  // each trap sits on a square of lantern-lit gravel, the way a runner will meet it in the maze
  function tile(k) {
    var s = '<defs><radialGradient id="tg-' + k + '" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="' + GLOW[k] + '" stop-opacity=".32"/><stop offset="1" stop-color="' + GLOW[k] + '" stop-opacity="0"/></radialGradient></defs>';
    s += '<rect width="120" height="120" rx="24" fill="#24221e"/><rect width="120" height="120" rx="24" fill="url(#tg-' + k + ')"/>';
    var dots = [[14, 20], [100, 16], [22, 104], [104, 100], [12, 62], [108, 58], [40, 110], [84, 108], [30, 12], [90, 30]];
    dots.forEach(function (d, i) { s += '<circle cx="' + d[0] + '" cy="' + d[1] + '" r="' + (1.2 + (i % 3) * 0.6) + '" fill="#3b372f"/>'; });
    return s;
  }

  var ART = {
    glue:
      '<ellipse cx="60" cy="80" rx="42" ry="11" fill="#000" opacity=".35"/>' +
      '<path d="M20 70q-5-14 12-18q8-15 27-11q16-8 29 4q15 2 12 17q8 10-5 16q-10 8-28 4q-13 6-29-2q-16 0-18-10z" fill="#c9861a"/>' +
      '<path d="M24 66q-3-11 11-14q8-12 24-8q14-6 25 4q12 2 10 13q6 8-5 12q-9 6-24 3q-11 5-25-2q-13-1-16-8z" fill="#efb43b"/>' +
      '<path d="M30 62q-1-8 10-10q8-9 20-6q10-4 18 3" stroke="#ffe39a" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="44" cy="58" rx="9" ry="3.2" fill="#fff7d8" opacity=".85" transform="rotate(-14 44 58)"/>' +
      '<circle cx="76" cy="62" r="5" fill="none" stroke="#fff1bf" stroke-width="2"/><circle cx="86" cy="70" r="3" fill="none" stroke="#fff1bf" stroke-width="1.8"/><circle cx="66" cy="72" r="2.2" fill="#fff1bf" opacity=".8"/>',
    pit:
      '<ellipse cx="60" cy="66" rx="46" ry="29" fill="#3d414b"/>' +
      '<ellipse cx="60" cy="66" rx="44" ry="27" fill="none" stroke="#6d7381" stroke-width="7" stroke-dasharray="13 5"/>' +
      '<defs><radialGradient id="pith" cx=".5" cy=".6" r=".6"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#16181d"/></radialGradient></defs>' +
      '<ellipse cx="60" cy="66" rx="35" ry="20" fill="url(#pith)"/>' +
      '<g><path d="M38 76l6-20 6 20z" fill="#d9dee8"/><path d="M44 56l6 20h-6z" fill="#9aa1b0"/>' +
      '<path d="M53 80l7-26 7 26z" fill="#eef1f6"/><path d="M60 54l7 26h-7z" fill="#a9b0bf"/>' +
      '<path d="M70 76l6-20 6 20z" fill="#d9dee8"/><path d="M76 56l6 20h-6z" fill="#9aa1b0"/></g>' +
      '<circle cx="20" cy="86" r="3.5" fill="#5a606d"/><circle cx="98" cy="48" r="3" fill="#5a606d"/>',
    fog:
      '<g fill="#9184bd" opacity=".9"><circle cx="28" cy="84" r="15"/><circle cx="48" cy="92" r="17"/><circle cx="74" cy="90" r="18"/><circle cx="94" cy="82" r="13"/><circle cx="62" cy="80" r="14"/></g>' +
      '<g fill="#b5aadb" opacity=".8"><circle cx="40" cy="82" r="9"/><circle cx="82" cy="84" r="10"/></g>' +
      '<circle cx="58" cy="58" r="23" fill="#1b1d24"/><path d="M42 50a18 18 0 0 1 14-12" stroke="#606678" stroke-width="5" fill="none" stroke-linecap="round"/>' +
      '<rect x="52" y="30" width="13" height="9" rx="2.5" fill="#3a3e4b"/>' +
      '<path d="M59 30q2-10 12-13" stroke="#c9a85a" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<g transform="translate(74 15)"><path d="M0-9L2.5-2.5 9 0 2.5 2.5 0 9-2.5 2.5-9 0-2.5-2.5z" fill="#ffcf4a"/><circle r="3" fill="#fff6c9"/></g>',
    spin:
      '<circle cx="60" cy="60" r="45" fill="#251c3b"/><circle cx="60" cy="60" r="45" fill="none" stroke="#4b3a7a" stroke-width="3"/>' +
      '<g stroke="#b48cff" stroke-width="7" fill="none" stroke-linecap="round">' +
      '<path d="M60 24a36 36 0 0 1 34 24"/><path d="M91 78a36 36 0 0 1-38 18"/><path d="M30 82a36 36 0 0 1-3-38"/></g>' +
      '<g fill="#b48cff"><path d="M98 44l-1 14-11-8z"/><path d="M48 101l-10-9 13-4z"/><path d="M22 41l14-3-4 13z"/></g>' +
      '<g stroke="#ece3ff" stroke-width="5" fill="none" stroke-linecap="round"><path d="M60 42a18 18 0 0 1 17 12"/><path d="M73 74a18 18 0 0 1-21 6"/><path d="M43 68a18 18 0 0 1 3-20"/></g>' +
      '<circle cx="60" cy="60" r="6" fill="#fff"/>',
    decoy:
      '<ellipse cx="60" cy="104" rx="40" ry="6" fill="#000" opacity=".4"/>' +
      '<defs><linearGradient id="dcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset="1" stop-color="#c99a3c"/></linearGradient></defs>' +
      '<path d="M30 104V56q0-34 30-34t30 34v48z" fill="url(#dcg)"/>' +
      '<path d="M39 104V58q0-26 21-26t21 26v46z" fill="#08090b"/>' +
      '<rect x="44" y="12" width="32" height="13" rx="3" fill="#2a2108"/><text x="60" y="22.5" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="11" letter-spacing="1.5" fill="#ffe08a">OUT</text>' +
      '<circle cx="52" cy="62" r="3.6" fill="#ff5a4d"/><circle cx="68" cy="62" r="3.6" fill="#ff5a4d"/><circle cx="52" cy="62" r="1.3" fill="#ffd9d4"/><circle cx="68" cy="62" r="1.3" fill="#ffd9d4"/>' +
      '<path d="M50 74q10 8 20 0" stroke="#ff5a4d" stroke-width="3" fill="none" stroke-linecap="round"/>',
    door:
      '<rect x="14" y="16" width="92" height="90" rx="8" fill="#5e3f1f"/>' +
      '<path d="M14 38h92M14 61h92M14 84h92" stroke="#4a3118" stroke-width="2.5"/><path d="M44 16v22M78 38v23M30 61v23M92 84v22" stroke="#4a3118" stroke-width="2"/>' +
      '<rect x="44" y="34" width="50" height="54" rx="3" fill="#040405"/><rect x="44" y="34" width="50" height="9" fill="#1a1308"/>' +
      '<path d="M69 50v22M60 64l9 9 9-9" stroke="#ffd36a" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M44 34L24 26v70l20-8z" fill="#a97338"/><path d="M44 34L24 26v70l20-8z" fill="none" stroke="#4a3118" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M34 30v62" stroke="#7d5428" stroke-width="2"/><circle cx="30" cy="61" r="5" fill="none" stroke="#c9ced8" stroke-width="2.5"/>' +
      '<rect x="41" y="40" width="6" height="9" rx="1.5" fill="#9aa0aa"/><rect x="41" y="73" width="6" height="9" rx="1.5" fill="#9aa0aa"/>',
  };

  function art(k, size) {
    var px = size || 120;
    return '<svg class="trap-art" viewBox="0 0 120 120" width="' + px + '" height="' + px + '" aria-hidden="true">' + tile(k) + (ART[k] || "") + "</svg>";
  }
  function find(k) { for (var i = 0; i < LIST.length; i++) if (LIST[i].k === k) return LIST[i]; return null; }

  root.DP_TRAPS = { LIST: LIST, art: art, find: find, GLUE_TAPS: GLUE_TAPS, DECOY_SECS: DECOY_SECS };
})(typeof window !== "undefined" ? window : globalThis);
