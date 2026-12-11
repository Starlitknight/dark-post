// The painted pieces from the Ignis asset pack.
const ICON = (function () {
  const img = (src, s, alt, cls) => '<img src="art/' + src + '.webp" width="' + s + '" height="' + s + '" alt="' + (alt || "") + '"' + (cls ? ' class="' + cls + '"' : "") + ' draggable="false">';
  const heart = (full, s) => img(full ? "heart" : "heart-empty", s, full ? "heart" : "lost heart");
  const dbl = (on, s) => img("token2x", s, "Double");
  const coinI = (s) => img("coin", s, "");
  const sackFor = (n) => (n >= 28 ? "sack-bulging" : n >= 12 ? "sack-half-full" : "sack-nearly-empty");
  const sackI = (s, n) => img(n == null ? "sack-half-full" : sackFor(n), s, "sack");
  const stack = (s) => img("coins", s, "");
  const menu = '<svg width="18" height="18" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16" stroke="#FFE39A" stroke-width="2.4" stroke-linecap="round"/></svg>';
  const treasure = (k, s) => img("t-" + k, s, k);
  const perk = (id) => img("perk-" + id, 256, id);
  return { heart, dbl, coinI, sackI, sackFor, stack, menu, treasure, perk, img };
})();
