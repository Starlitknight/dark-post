window.ROBBER=(function(){
const ell = (x, y, rx, ry) => "M" + (x - rx) + " " + y + "a" + rx + " " + ry + " 0 1 0 " + 2 * rx + " 0a" + rx + " " + ry + " 0 1 0 " + -2 * rx + " 0Z";
  const disguise = (t) =>
    '<path d="M99 50q10 -1 15 -8q2 8 -6 12q9 2 11 11q-9 -1 -18 -8z" fill="#17151c" stroke="#050507" stroke-width="1.3"/>' +
    '<path d="M18 47Q60 37 102 45L103 66Q60 59 17 69Z' + ell(44, 57.6, 9, 8) + ell(77.5, 56.2, 9, 8) + '" fill="#17151c" fill-rule="evenodd" stroke="#050507" stroke-width="1.5"/>' +
    '<path d="M25 49Q60 41 96 47" stroke="#4a4654" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
    '<path d="M16 41Q13 2 60 -1Q107 2 104 41Z" fill="' + t.hat + '" stroke="#0c0b10" stroke-width="1.6"/>' +
    [-30, -18, -6, 6, 18, 30].map((d) => '<path d="M' + (60 + d * 1.25) + " 36Q" + (60 + d * 1.1) + " 16 " + (60 + d * 0.55) + ' 2" stroke="#000" stroke-opacity=".22" stroke-width="2.2" fill="none"/>').join("") +
    '<path d="M28 12Q44 2 60 2" stroke="#fff" stroke-opacity=".18" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
    '<rect x="12" y="30" width="96" height="16" rx="8" fill="' + t.cuff + '" stroke="#0c0b10" stroke-width="1.5"/>' +
    Array.from({ length: 15 }, (_, i) => '<path d="M' + (19 + i * 5.9) + ' 33v10" stroke="#000" stroke-opacity=".25" stroke-width="2"/>').join("") +
    '<circle cx="60" cy="-3" r="9.5" fill="' + t.color + '" stroke="#0c0b10" stroke-width="1.5"/><circle cx="57" cy="-6" r="3" fill="#fff" opacity=".35"/>';
  
return { disguise, ell };})();
