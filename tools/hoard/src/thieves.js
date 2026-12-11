// The thieves: Dark Post's own players, in the heist game's beanie and mask (same art as the live game).
const THIEF = (function () {
  const AV = window.DP_AVATAR;
  const TEAM = [
    { color: "#E0B040", hat: "#6b5214", cuff: "#8a6c22" }, { color: "#35C2B0", hat: "#155b53", cuff: "#1f7a70" },
    { color: "#A98BEA", hat: "#3e2d6b", cuff: "#55408f" }, { color: "#FF7A5C", hat: "#6b2a1c", cuff: "#8f3a28" },
    { color: "#6FA8FF", hat: "#1f3d6b", cuff: "#2a548f" }, { color: "#E46A9A", hat: "#6b1f3e", cuff: "#8f2a55" },
  ];
  const LOOK = [14, 1, 19, 4, 22, 9];
  const memo = {};
  const sprite = (i) => memo[i] || (memo[i] = AV.sprite(AV.PRESETS[LOOK[i % 6]], null).replace(/<\/g><\/g><\/svg>$/, ROBBER.disguise(TEAM[i % 6]) + "</g></g></svg>"));
  // a thief standing with feet at (x, y), h tall
  function at(i, x, y, h, o) {
    o = o || {};
    const w = (h * 72) / 124, f = (n) => Math.round(n * 10) / 10;
    const svg = sprite(i).replace('<svg viewBox="0 0 72 124" class="sprite" aria-hidden="true">', '<svg x="' + f(x - w / 2) + '" y="' + f(y - h * 0.955) + '" width="' + f(w) + '" height="' + f(h) + '" viewBox="0 0 72 124" overflow="visible">');
    const flip = o.flip ? ' transform="translate(' + f(2 * x) + ' 0) scale(-1 1)"' : "";
    return '<g class="th' + (o.cls ? " " + o.cls : "") + '"' + (o.id ? ' id="' + o.id + '"' : "") + "><g" + flip + ">" + svg + "</g>" + (o.extra || "") + "</g>";
  }
  // the player's own Dark Post figure, in the thieves' beanie and mask
  function mine(i, look) { try { memo[i] = AV.sprite(look, null).replace(/<\/g><\/g><\/svg>$/, ROBBER.disguise(TEAM[i % 6]) + "</g></g></svg>"); } catch (e) {} }
  return { at, TEAM, sprite, mine };
})();
