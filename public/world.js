// Dark Post: nine miniature sets with fitted signs and live scenery, with the
// walkable floor, the route finder, the doors between rooms, and the things a player can use.
//   hall     where everyone gathers: the two bags and the clock
//   arena    where each night's match is played; its set changes every night
//   puzzle   one puzzle a day, worth a coin
//   betting  two players, two sealed choices
//   studio   the broadcast room: speak to everyone at once
//   sky      the observatory, upstairs: sixteen stars
//   dungeon  downstairs: three cells for secret meetings, and the door log
//   gallery  sixteen portraits
//   shop     where coins are spent
//   clock    the clock tower: the great clock that runs the game, one gear for each player
window.DP_WORLD = (function () {
  var GOLD = "#E0B040", TEAL = "#35C2B0", RED = "#E5544B", BLUE = "#6C9BF2", GREEN = "#4FBF7A", VIOLET = "#A98BEA", AMBER = "#E0893C", ROSE = "#E9A3B4";
  var CX = 900, CY = 800; // the vault in the middle of the hall
  // The dungeon's three cells. src/worker.js holds the same rectangles.
  var CELLS = [[90, 162, 470, 462], [560, 162, 940, 462], [1030, 162, 1410, 462]];

  // ---------- rooms ----------
  // floor: where feet may stand. blocks: things standing on the floor.
  // doors: zone = step here to leave; center = walk here to leave; arrive = where you appear coming from there.
  // spots: things to use. The first is the room's main one. A spot with a zone is offered only while you stand in it.
  var ROOMS = {
    hall: {
      id: "hall", w: 1800, h: 1500, name: "The hall", color: "#FFFFFF",
      floor: [[58, 162, 1742, 1440], [800, 100, 1000, 170], [800, 1430, 1000, 1490], [1250, 1430, 1450, 1490], [10, 540, 70, 740], [10, 880, 70, 1080], [1730, 540, 1790, 740], [1730, 880, 1790, 1080]],
      blocks: [{ c: [CX, CY, 176] }, [316, 330, 404, 446], [1396, 330, 1484, 446], [316, 1090, 404, 1206], [1396, 1090, 1484, 1206], [60, 1270, 300, 1440], [1500, 160, 1742, 330]],
      doors: [
        { to: "arena", zone: [800, 96, 1000, 126], center: [900, 110], arrive: [900, 240] },
        { to: "puzzle", zone: [6, 540, 34, 740], center: [18, 640], arrive: [140, 640] },
        { to: "betting", zone: [6, 880, 34, 1080], center: [18, 980], arrive: [140, 980] },
        { to: "studio", zone: [1766, 540, 1794, 740], center: [1782, 640], arrive: [1660, 640] },
        { to: "gallery", zone: [1766, 880, 1794, 1080], center: [1782, 980], arrive: [1660, 980] },
        { to: "shop", zone: [800, 1464, 1000, 1494], center: [900, 1480], arrive: [900, 1360] },
      ],
      spots: [],
    },
    arena: {
      id: "arena", w: 1500, h: 1300, name: "The arena", color: GOLD,
      floor: [[58, 162, 1442, 1240], [650, 1230, 850, 1290]],
      blocks: [[390, 470, 1110, 866], [70, 430, 240, 1010], [1260, 430, 1430, 1010]],
      doors: [{ to: "hall", zone: [650, 1264, 850, 1294], center: [750, 1280], arrive: [750, 1150] }],
      // the vaults are used from the floor in front of them, not from anywhere in the room
      spots: [{ at: [750, 940], zone: [470, 866, 1030, 1040], mark: [750, 836], label: "See tonight's game", scene: "arena" }],
    },
    puzzle: {
      id: "puzzle", w: 1300, h: 1000, name: "Puzzle room", color: VIOLET,
      floor: [[58, 162, 1242, 940], [1230, 420, 1290, 620]],
      blocks: [[540, 162, 760, 290], [80, 400, 340, 560], [940, 162, 1242, 262], [980, 720, 1180, 850]],
      doors: [{ to: "hall", zone: [1266, 420, 1294, 620], center: [1282, 520], arrive: [1160, 520] }],
      // the leaderboard hangs on the back wall, left of the terminal; it can be read from the floor in front of it
      spots: [{ at: [650, 330], mark: [650, 176], label: "Open today's puzzle", scene: "puzzle" },
        { at: [255, 280], zone: [100, 162, 410, 340], wall: [110, 16, 290, 118], label: "See the leaderboard", scene: "pzrank", rank: "puzzle", always: true }],
    },
    betting: {
      id: "betting", w: 1300, h: 1000, name: "Betting room", color: GREEN,
      floor: [[58, 162, 1242, 940], [1230, 680, 1290, 880]],
      // the roulette table, the blackjack table, the bank of slot machines under its sign, the cashier's desk with the
      // ledger, the palm, and the two velvet ropes by the door
      blocks: [[130, 408, 410, 560], [487, 411, 753, 560], [850, 310, 1090, 560], [60, 162, 330, 290], [80, 780, 230, 930], [1136, 644, 1230, 670], [1136, 894, 1230, 920]],
      doors: [{ to: "hall", zone: [1266, 680, 1294, 880], center: [1282, 780], arrive: [1160, 780] }],
      // the leaderboard hangs on the back wall, right of the odds; it can be read whether or not the room takes bets
      spots: [
        // while The Ladder is played, the whole room is for the bet on it
        { at: [620, 620], mark: [620, 396], label: "Place a bet", scene: "deal", when: "bets" },
        // the rest of the time it is a casino, with one game at each table
        { at: [270, 615], zone: [110, 380, 430, 670], mark: [270, 384], label: "Play roulette", scene: "roulette", when: "casino" },
        { at: [620, 615], zone: [460, 380, 780, 670], mark: [620, 388], label: "Play blackjack", scene: "blackjack", when: "casino" },
        { at: [970, 615], zone: [810, 380, 1130, 670], mark: [970, 292], label: "Play the slot machine", scene: "slots", when: "casino" },
        { at: [1095, 280], zone: [940, 162, 1242, 340], wall: [950, 16, 290, 118], label: "See the leaderboard", scene: "betrank", rank: "bets", always: true },
        // the ledger lies open on the counter in the corner: every bet and deal that is settled
        { at: [195, 345], zone: [60, 290, 350, 430], tap: [118, 178, 156, 100], label: "Read the ledger", scene: "betledger", ledger: true, always: true }],
    },
    studio: {
      id: "studio", w: 1300, h: 1000, name: "Broadcast room", color: RED,
      floor: [[58, 162, 1242, 940], [10, 420, 70, 620]],
      blocks: [[470, 290, 830, 404], [1060, 380, 1242, 780], { c: [650, 700, 46] }, { c: [330, 560, 30] }, { c: [970, 560, 30] }],
      doors: [{ to: "hall", zone: [6, 420, 34, 620], center: [18, 520], arrive: [140, 520] }],
      spots: [{ at: [650, 452], mark: [650, 286], label: "Go on air", scene: "onair" }],
    },
    sky: {
      id: "sky", w: 1300, h: 1000, name: "Observatory", color: BLUE,
      floor: [[58, 162, 1242, 940], [550, 930, 750, 990]],
      blocks: [[560, 400, 740, 560], [90, 290, 350, 430], [940, 640, 1210, 770], [1150, 200, 1242, 520]],
      doors: [{ to: "hall", zone: [550, 964, 750, 994], center: [650, 980], arrive: [650, 860] }],
      spots: [{ at: [650, 610], mark: [650, 380], label: "Look at the sky", scene: "sky" }],
    },
    dungeon: {
      id: "dungeon", w: 1500, h: 1000, name: "Dungeon", color: AMBER,
      floor: [[58, 162, 1442, 940], [1430, 620, 1490, 820]],
      blocks: [
        [58, 162, 90, 492], [470, 162, 560, 492], [940, 162, 1030, 492], [1410, 162, 1442, 492],
        [90, 462, 220, 492], [340, 462, 470, 492], [560, 462, 690, 492], [810, 462, 940, 492], [1030, 462, 1160, 492], [1280, 462, 1410, 492],
        [690, 640, 810, 716], [70, 790, 270, 940],
      ],
      doors: [{ to: "hall", zone: [1466, 620, 1494, 820], center: [1482, 720], arrive: [1360, 720] }],
      spots: [
        { at: [750, 760], mark: [750, 630], label: "Read the door log", scene: "doorlog" },
        { zone: CELLS[0], at: [280, 330], label: "Talk in cell 1", scene: "cell", cell: 1 },
        { zone: CELLS[1], at: [750, 330], label: "Talk in cell 2", scene: "cell", cell: 2 },
        { zone: CELLS[2], at: [1220, 330], label: "Talk in cell 3", scene: "cell", cell: 3 },
      ],
    },
    gallery: {
      id: "gallery", w: 1300, h: 1000, name: "Gallery", color: ROSE,
      floor: [[58, 162, 1242, 940], [10, 280, 70, 480]],
      blocks: [[150, 540, 570, 690], [730, 540, 1150, 690], [200, 850, 420, 904], [880, 850, 1100, 904]],
      doors: [{ to: "hall", zone: [6, 280, 34, 480], center: [18, 380], arrive: [140, 380] }],
      spots: [{ at: [650, 300], mark: [650, 176], label: "Look at the portraits", scene: "players" }],
      frames: [],
    },
    shop: {
      id: "shop", w: 1300, h: 1000, name: "The shop", color: TEAL,
      floor: [[58, 162, 1242, 940], [990, 100, 1190, 170]],
      blocks: [[200, 290, 860, 394], [80, 600, 330, 706], [930, 700, 1200, 900]],
      doors: [{ to: "hall", zone: [990, 96, 1190, 126], center: [1090, 110], arrive: [1090, 240] }],
      spots: [{ at: [530, 450], mark: [530, 292], label: "See what is for sale", scene: "shop" }],
    },
    // The clock tower: the inside of the great clock. Its dial is the back wall, seen from behind; the mechanism turns
    // in a pit in the middle of the floor, one small gear for each player; a pendulum swings far below a glass well.
    clock: {
      id: "clock", w: 1300, h: 1000, name: "Clock tower", color: "#E3A857",
      floor: [[58, 190, 1242, 935], [550, 930, 750, 990]],
      blocks: [{ c: [650, 545, 284] }, { c: [222, 805, 102] }, [40, 196, 278, 440], [1140, 184, 1252, 492], [930, 706, 1230, 894], [306, 476, 384, 552]],
      doors: [{ to: "hall", zone: [550, 964, 750, 994], center: [650, 980], arrive: [650, 880] }],
      spots: [
        { at: [400, 640], mark: [352, 590], label: "Hear Lily’s story", scene: "clock", cell: "story" },
        { at: [180, 470], mark: [214, 440], label: "Pull the bell cord", act: "bell" },
        { at: [360, 820], mark: [300, 808], label: "Drop a pebble", act: "pebble" },
        { at: [900, 920], mark: [1000, 880], label: "Read Lily’s ledger", scene: "clock", cell: "ledger" },
      ],
    },
  };
  // Where each portrait hangs in the gallery: eight on the back wall, four on each standing panel.
  (function () {
    for (var i = 0; i < 8; i++) ROOMS.gallery.frames.push([172 + i * 136.6, 74, 60]);
    for (i = 0; i < 4; i++) ROOMS.gallery.frames.push([213 + i * 98, 618, 54]);
    for (i = 0; i < 4; i++) ROOMS.gallery.frames.push([793 + i * 98, 618, 54]);
  })();

  // The thing a player standing here would use: the spot whose zone they are in, or the room's main one.
  function spotAt(id, x, y) {
    var spots = ROOMS[id].spots;
    for (var i = 0; i < spots.length; i++) {
      var z = spots[i].zone;
      if (z && x >= z[0] && x <= z[2] && y >= z[1] && y <= z[3]) return spots[i];
    }
    return spots.length && !spots[0].zone ? spots[0] : null;
  }

  function marker(n) {
    // Turned a little so no mark sits on a lane to a door.
    var a = (-78.75 + (n - 1) * 22.5) * Math.PI / 180;
    return [Math.round(CX + Math.cos(a) * 430), Math.round(CY + Math.sin(a) * 430)];
  }

  function walkable(id, x, y) {
    var R = ROOMS[id];
    if (!R) return false;
    var ok = false, i;
    for (i = 0; i < R.floor.length; i++) {
      var f = R.floor[i];
      if (x >= f[0] && x <= f[2] && y >= f[1] && y <= f[3]) { ok = true; break; }
    }
    if (!ok) return false;
    for (i = 0; i < R.blocks.length; i++) {
      var b = R.blocks[i];
      if (b.c) {
        var dx = x - b.c[0], dy = y - b.c[1];
        if (dx * dx + dy * dy < b.c[2] * b.c[2]) return false;
      } else if (x > b[0] && x < b[2] && y > b[1] && y < b[3]) return false;
    }
    return true;
  }

  function doorAt(id, x, y) {
    var doors = ROOMS[id].doors;
    for (var i = 0; i < doors.length; i++) {
      var z = doors[i].zone;
      if (x >= z[0] && x <= z[2] && y >= z[1] && y <= z[3]) return doors[i];
    }
    return null;
  }

  function doorTo(id, to) {
    var doors = ROOMS[id].doors;
    for (var i = 0; i < doors.length; i++) if (doors[i].to === to) return doors[i];
    return null;
  }

  // ---------- route finding on a coarse grid, one grid per room ----------

  var CELL = 16;
  var grids = {};

  function gridOf(id) {
    if (grids[id]) return grids[id];
    var R = ROOMS[id];
    var cols = Math.ceil(R.w / CELL), rows = Math.ceil(R.h / CELL);
    var cells = new Uint8Array(cols * rows);
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) cells[r * cols + c] = walkable(id, c * CELL + CELL / 2, r * CELL + CELL / 2) ? 1 : 0;
    grids[id] = { cols: cols, rows: rows, cells: cells };
    return grids[id];
  }

  function nearest(id, x, y) {
    if (walkable(id, x, y)) return [x, y];
    var g = gridOf(id);
    var c0 = Math.max(0, Math.min(g.cols - 1, Math.floor(x / CELL))), r0 = Math.max(0, Math.min(g.rows - 1, Math.floor(y / CELL)));
    var best = null, bestD = 1e12;
    for (var rad = 1; rad < 60 && !best; rad++) {
      for (var dr = -rad; dr <= rad; dr++) for (var dc = -rad; dc <= rad; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== rad) continue;
        var c = c0 + dc, r = r0 + dr;
        if (c < 0 || r < 0 || c >= g.cols || r >= g.rows || !g.cells[r * g.cols + c]) continue;
        var px = c * CELL + CELL / 2, py = r * CELL + CELL / 2;
        var d = (px - x) * (px - x) + (py - y) * (py - y);
        if (d < bestD) { bestD = d; best = [px, py]; }
      }
    }
    return best || [ROOMS[id].w / 2, ROOMS[id].h / 2];
  }

  function clear(id, ax, ay, bx, by) {
    var steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 7);
    for (var i = 1; i < steps; i++) if (!walkable(id, ax + (bx - ax) * i / steps, ay + (by - ay) * i / steps)) return false;
    return true;
  }

  // A* over the grid, then pulled tight so the walk looks natural.
  function findPath(id, from, to) {
    var g = gridOf(id);
    var a = nearest(id, from[0], from[1]);
    var b = nearest(id, to[0], to[1]);
    if (clear(id, a[0], a[1], b[0], b[1])) return [b];
    var cols = g.cols, rows = g.rows;
    var sc = Math.floor(a[0] / CELL), sr = Math.floor(a[1] / CELL), gc = Math.floor(b[0] / CELL), gr = Math.floor(b[1] / CELL);
    var start = sr * cols + sc, goal = gr * cols + gc;
    var open = [start];
    var came = new Int32Array(cols * rows).fill(-1);
    var cost = new Float32Array(cols * rows).fill(1e9);
    var est = new Float32Array(cols * rows).fill(1e9);
    cost[start] = 0;
    est[start] = 0;
    var found = false, guard = 0;
    while (open.length && guard++ < 40000) {
      var bi = 0;
      for (var i = 1; i < open.length; i++) if (est[open[i]] < est[open[bi]]) bi = i;
      var cur = open.splice(bi, 1)[0];
      if (cur === goal) { found = true; break; }
      var cc = cur % cols, cr = (cur - cc) / cols;
      for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        var nc = cc + dc, nr = cr + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        var ni = nr * cols + nc;
        if (!g.cells[ni]) continue;
        if (dr && dc && (!g.cells[cr * cols + nc] || !g.cells[nr * cols + cc])) continue;
        var step = cost[cur] + (dr && dc ? 1.414 : 1);
        if (step < cost[ni]) {
          cost[ni] = step;
          came[ni] = cur;
          est[ni] = step + Math.hypot(nc - gc, nr - gr);
          if (open.indexOf(ni) < 0) open.push(ni);
        }
      }
    }
    if (!found) return [];
    var pts = [];
    for (var n = goal; n !== -1 && n !== start; n = came[n]) pts.push([(n % cols) * CELL + CELL / 2, Math.floor(n / cols) * CELL + CELL / 2]);
    pts.reverse();
    pts[pts.length - 1] = b;
    var out = [], at = a, k = 0;
    while (k < pts.length) {
      var far = k;
      for (var j = pts.length - 1; j > k; j--) if (clear(id, at[0], at[1], pts[j][0], pts[j][1])) { far = j; break; }
      out.push(pts[far]);
      at = pts[far];
      k = far + 1;
    }
    return out;
  }

  // Each room is a locally bundled miniature set. Lettering and wayfinding stay
  // in world coordinates so they stay clear at the camera's different scales.
  function panel(x, y, width, height, radius, fill, detail) {
    return '<rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + height +
      '" rx="' + radius + '" fill="' + fill + '"' + (detail || '') + '/>';
  }

  function line(d, color, width, opacity) {
    return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + width +
      '" stroke-linecap="round" stroke-linejoin="round" opacity="' + (opacity == null ? 1 : opacity) + '"/>';
  }

  function lettering(x, y, value, size, color, anchor, spacing) {
    return '<text x="' + x + '" y="' + y + '" text-anchor="' + (anchor || 'middle') +
      '" font-family="Manrope, Arial, sans-serif" font-weight="600" font-size="' + size +
      '" letter-spacing="' + (spacing == null ? '.1' : spacing) + '" fill="' + color + '">' + value + '</text>';
  }

  var exits = {
    hall: 'Hall', arena: 'Arena', puzzle: 'Puzzle room', betting: 'Betting room', studio: 'Broadcast',
    gallery: 'Gallery', dungeon: 'Dungeon', shop: 'Shop', sky: 'Observatory', clock: 'Clock tower'
  };
  var signColors = {
    hall: '#e0d4b7', arena: '#ddc188', puzzle: '#c6b6de', betting: '#abceb5', studio: '#deb0a3',
    gallery: '#d3b0ba', dungeon: '#d3ae83', shop: '#a9c8be', sky: '#b5cce0', clock: '#e8c48e'
  };

  // Tapping a label and tapping the visible passage lead to the same threshold.
  // This group is part of the world, so a character still walks the entire path.
  function exitSign(room, door) {
    var cx = door.center[0], cy = door.center[1], label = exits[door.to], tint = signColors[door.to];
    var direction = cy < 135 ? 'north' : cy > room.h - 45 ? 'south' : cx < 45 ? 'west' : 'east';
    var width = Math.max(83, label.length * 10 + 47);
    var x = cx, y = cy;
    var near = null;
    if (direction === 'north') {
      y = 83;
      near = [cx - 100, 21, 200, 145];
    } else if (direction === 'south') {
      y = room.h - 90;
      near = [cx - 99, room.h - 110, 198, 110];
    } else if (direction === 'west') {
      x = 58 + width / 2;
      near = [0, cy - 91, 68, 182];
    } else {
      x = room.w - 58 - width / 2;
      near = [room.w - 68, cy - 91, 68, 182];
    }
    var forward = direction === 'east';
    var iconX = forward ? width / 2 - 19 : 19 - width / 2;
    var angle = {north:0, east:90, south:180, west:270}[direction];
    return '<g class="room-exit" data-exit="' + door.to + '">' +
      panel(near[0], near[1], near[2], near[3], 0, '#000', ' fill-opacity="0" pointer-events="all"') +
      '<g transform="translate(' + x + ' ' + y + ')">' +
      panel(-width / 2, -18, width, 36, 8, '#182428', ' fill-opacity=".93" stroke="#74807a" stroke-opacity=".72" stroke-width="1.2"') +
      '<g transform="translate(' + iconX + ' 0) rotate(' + angle + ')">' +
      line('M-5 2 0 -3l5 5', tint, 2.2) + '</g>' +
      lettering(forward ? -11 : 11, 6, label, 17.5, '#f1efe4') + '</g></g>';
  }

  function positions() {
    var out = '';
    for (var n = 1; n <= 16; n++) {
      var p = marker(n);
      out += '<g transform="translate(' + p[0] + ' ' + p[1] + ')">' +
        '<ellipse rx="27" ry="22" fill="#344447" fill-opacity=".48" stroke="#c1c1ab" stroke-opacity=".49" stroke-width="1.5"/>' +
        lettering(0, 7, n, 20, '#e0ddc9') + '</g>';
    }
    return out;
  }

  // The sign on the wall of the casino: its name in neon, a suit either side, and the most each game pays.
  // (The slot machine's jackpot is DP_CASINO.JACKPOT; the sign is drawn before that file is sure to be there.)
  function casinoBoard() {
    var gold = '#f3d98f', cx = 663;
    var neon = function (x, y, text, size, tube, glow, spacing, family) {
      var at = 'x="' + x + '" y="' + y + '" text-anchor="middle" font-family="' + (family || "'Bodoni Moda', Georgia, serif") + '" font-weight="700" font-size="' + size + '" letter-spacing="' + (spacing || 0) + '"';
      return '<text ' + at + ' fill="none" stroke="' + glow + '" stroke-width="7" stroke-linejoin="round" opacity=".55" filter="url(#cs-neon)">' + text + '</text>' +
        '<text ' + at + ' fill="' + tube + '" stroke="' + glow + '" stroke-width="1.2" filter="url(#cs-neon)">' + text + '</text>';
    };
    return '<defs><filter id="cs-neon" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      '<radialGradient id="cs-wash" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#ff5a6e" stop-opacity=".22"/><stop offset="1" stop-color="#ff5a6e" stop-opacity="0"/></radialGradient></defs>' +
      '<rect x="412" y="20" width="502" height="112" rx="10" fill="url(#cs-wash)"/>' +
      neon(cx + 3, 75, 'THE CASINO', 40, '#fff0f2', '#ff4d67', 6) +
      neon(cx - 222, 72, '\u2660', 27, '#fff6dc', '#f3b53a', 0, 'Arial, sans-serif') + neon(cx - 190, 72, '\u2665', 27, '#ffe3e6', '#ff4d67', 0, 'Arial, sans-serif') +
      neon(cx + 190, 72, '\u2666', 27, '#ffe3e6', '#ff4d67', 0, 'Arial, sans-serif') + neon(cx + 222, 72, '\u2663', 27, '#fff6dc', '#f3b53a', 0, 'Arial, sans-serif') +
      line('M470 92h386', '#f3b53a', 1.6, .7) +
      lettering(cx, 117, 'ROULETTE 35 TO 1  \u00b7  BLACKJACK 3 TO 2  \u00b7  SLOTS JACKPOT 25', 13.5, gold, 'middle', '1.6');
  }

  // A leaderboard: a dark slate in a brass frame, with three round sockets. The game sets the leaders' faces in
  // them: first in the middle, second on the left, third on the right.
  var RANK_METAL = ['#f3d98f', '#d5dade', '#d39a6a'];
  function rankSockets(b) {
    var cx = b[0] + b[2] / 2, cy = b[1] + 66;
    return [[cx, cy - 2, 60], [cx - 92, cy + 2, 50], [cx + 92, cy + 2, 50]];
  }
  function rankBoard(b) {
    var x = b[0], y = b[1], w = b[2], h = b[3];
    var out = panel(x - 5, y - 5, w + 10, h + 10, 10, '#0c0f11') + panel(x - 3, y - 3, w + 6, h + 6, 8, '#9a7a3e') +
      panel(x, y, w, h, 6, '#141a1e') + lettering(x + w / 2, y + 21, 'LEADERBOARD', 12.5, '#f3d98f', 'middle', '3.2');
    rankSockets(b).forEach(function (k, i) {
      out += '<circle cx="' + k[0] + '" cy="' + k[1] + '" r="' + (k[2] / 2 + 3) + '" fill="#0a0d0f" stroke="' + RANK_METAL[i] + '" stroke-width="2.4"/>' +
        '<circle cx="' + (k[0] + k[2] / 2 - 3) + '" cy="' + (k[1] + k[2] / 2 - 3) + '" r="9" fill="' + RANK_METAL[i] + '"/>' +
        '<text x="' + (k[0] + k[2] / 2 - 3) + '" y="' + (k[1] + k[2] / 2 + 1.5) + '" text-anchor="middle" font-family="Manrope, Arial, sans-serif" font-weight="700" font-size="12.5" fill="#14110a">' + (i + 1) + '</text>';
    });
    return out;
  }
  // The ledger: a big book lying open on the counter, a ribbon across it and a lamp's light on its pages.
  function ledgerBook(b) {
    var x = b[0] + 12, y = b[1] + 16, w = b[2] - 24, h = b[3] - 30, mx = x + w / 2;
    var out = '<ellipse cx="' + mx + '" cy="' + (y + h / 2 + 2) + '" rx="' + (w * .72) + '" ry="' + (h * .9) + '" fill="#ffd98a" opacity=".12"/>' +
      '<ellipse cx="' + mx + '" cy="' + (y + h + 6) + '" rx="' + (w / 2 + 6) + '" ry="7" fill="#000" opacity=".5"/>' +
      panel(x - 5, y - 4, w + 10, h + 9, 5, '#4a2c18', ' stroke="#2a180c" stroke-width="1.5"') +
      '<path d="M' + x + ' ' + (y + 3) + 'q' + (w / 4) + ' -7 ' + (w / 2) + ' 0v' + (h - 3) + 'q' + (-w / 4) + ' -7 ' + (-w / 2) + ' 0z" fill="#efe6cd"/>' +
      '<path d="M' + mx + ' ' + (y + 3) + 'q' + (w / 4) + ' -7 ' + (w / 2) + ' 0v' + (h - 3) + 'q' + (-w / 4) + ' -7 ' + (-w / 2) + ' 0z" fill="#e6dcc0"/>' +
      line('M' + mx + ' ' + (y + 2) + 'v' + (h - 2), '#9a8a66', 1.6, .9);
    for (var i = 0; i < 4; i++) {
      var ly = y + 13 + i * ((h - 20) / 3.4);
      out += line('M' + (x + 8) + ' ' + ly + 'h' + (w / 2 - 18), '#6b5c40', 1.4, .55) + line('M' + (mx + 10) + ' ' + ly + 'h' + (w / 2 - 18), '#6b5c40', 1.4, .55) +
        '<circle cx="' + (mx - 8) + '" cy="' + ly + '" r="1.6" fill="' + (i % 2 ? '#b8493c' : '#3f8a58') + '"/><circle cx="' + (x + w - 8) + '" cy="' + ly + '" r="1.6" fill="' + (i % 2 ? '#3f8a58' : '#b8493c') + '"/>';
    }
    out += '<path d="M' + (mx + w * .2) + ' ' + (y - 2) + 'v' + (h + 12) + 'l5 -5 5 5v' + (-h - 12) + 'z" fill="#a8323a"/>' +
      lettering(mx, y + h + 22, 'LEDGER', 11, '#e4e7dc', 'middle', '3');
    return out;
  }
  function roomLedger(id) {
    var spot = ROOMS[id].spots.filter(function (sp) { return sp.ledger; })[0];
    return spot ? ledgerBook(spot.tap) : '';
  }
  function rankWall(id) {
    var spot = ROOMS[id].spots.filter(function (sp) { return sp.rank; })[0];
    return spot ? rankBoard(spot.wall) : '';
  }

  // The wall board while bets are open: what one coin pays, stage by stage. The stage being played is lit.
  function oddsBoard() {
    var ink = '#e4e7dc', gold = '#f3d98f', dim = '#6f8078';
    var out = lettering(663, 36, 'Game 1 · Bet on your own score · 1 coin pays', 16, ink) + line('M419 50h485', '#677970', 1.4, .90);
    [5, 4, 3, 2].forEach(function (pay, i) {
      var x = 470 + i * 104, now = betStage === i + 1, past = betStage > i + 1;
      if (now) out += '<rect x="' + (x - 46) + '" y="56" width="92" height="70" rx="6" fill="#f3d98f" fill-opacity=".14" stroke="#f3d98f" stroke-width="1.6"/>';
      out += lettering(x, 76, 'Stage ' + (i + 1), 14, past ? dim : now ? gold : ink) + lettering(x, 112, '×' + pay, 32, past ? dim : now ? gold : ink);
      if (past) out += line('M' + (x - 30) + ' 100h60', dim, 2, .9);
    });
    out += lettering(866, 76, 'Stage 5', 14, dim) + lettering(866, 108, 'Closed', 17, betStage > 4 ? '#e1baa9' : dim);
    return out;
  }

  function dungeonRails() {
    var out = '';
    CELLS.forEach(function (cell) {
      var mid = (cell[0] + cell[2]) / 2;
      [[cell[0], mid - 60], [mid + 60, cell[2]]].forEach(function (span) {
        var left = span[0], right = span[1];
        out += panel(left, 479, right - left, 12, 2, '#242d2e');
        for (var x = left + 8; x < right - 4; x += 23) {
          out += panel(x, 400, 7, 85, 2, '#253337') +
            panel(x + 1, 402, 2.2, 80, 1, '#88918a');
        }
        out += panel(left, 393, right - left, 8, 2, '#64706b') +
          line('M' + (left+3) + ' 394h' + (right-left-6), '#b0ac92', 1.8) +
          line('M' + left + ' 476H' + right, '#8b9288', 2);
        [left, right - 8].forEach(function (edge) {
          out += panel(edge, 389, 8, 101, 3, '#3e4a49') + panel(edge+1, 391, 2, 95, 1, '#9ba397');
        });
      });
    });
    return out;
  }

  function portraits() {
    var out = '';
    ROOMS.gallery.frames.forEach(function (frame, index) {
      var x = frame[0], y = frame[1], size = frame[2], width = size + 16;
      out += '<g transform="translate(' + x + ' ' + y + ')">' +
        panel(-width / 2 + 2, -size / 2 - 5, width, size + 18, 8, '#142025') +
        panel(-width / 2, -size / 2 - 7, width, size + 17, 8, '#343f41', ' stroke="#a99c87" stroke-width="2.2"') +
        '<circle r="' + (size / 2 + .2) + '" fill="#18272b" stroke="#a6a590" stroke-width="1.2"/>' +
        '<path d="M-16 16q2-9 11-12q-5-4-5-10a10 10 0 0 1 20 0q0 6-5 10q9 4 11 12Z" fill="#596663"/>' +
        panel(-13, size/2+4, 26, 14, 4, '#d4c7aa') + lettering(0,size/2+15,index+1,12,'#233032') + '</g>';
    });
    return out;
  }

  // The arena's set changes with the night's match. "" leaves the covered set that is painted into the room.
  // "vaults" is Night 1: six numbered vault doors along the stage.
  var arenaSet = '';
  function setArena(kind) {
    arenaSet = kind || '';
  }

  // The shop's sign. It is open only while a match is being played.
  // The betting room while bets are taken on a game: coins on the tables, and the odds on the wall. 0 = not taking bets.
  var betStage = 0;
  function setBets(on, stage) { betStage = on ? Math.max(1, stage || 1) : 0; }
  var shopOpen = false;
  function setShop(open) {
    shopOpen = !!open;
  }

  // ---------- the hidden stair: the clock tower is a secret ----------
  // There is no sign and no door until a player finds it. A crack in the hall's south wall glows faintly;
  // whoever stands against it long enough finds the wall gives way. From then on, for that player, the stair is there.
  var CLOCK_DOOR = { to: "clock", zone: [1250, 1464, 1450, 1494], center: [1350, 1480], arrive: [1350, 1370] };
  var clockFound = false;
  function setClockFound(f) {
    f = !!f;
    if (f === clockFound) return;
    clockFound = f;
    var ds = ROOMS.hall.doors, i = ds.indexOf(CLOCK_DOOR);
    if (f && i < 0) ds.push(CLOCK_DOOR);
    if (!f && i >= 0) ds.splice(i, 1);
  }
  function hallCrack() {
    var crack = 'M1338 1440 l6 14 -5 9 7 12 -3 13 M1344 1454 l14 4 9 -6 M1336 1468 l-12 6 -6 10 M1351 1476 l11 9';
    var o = '<path d="' + crack + '" stroke="#0a0f10" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="' + crack + '" stroke="#ffcf7a" stroke-width="1.1" fill="none" stroke-linecap="round" stroke-linejoin="round" style="animation:dp-glow 7s ease-in-out infinite"/>';
    return o;
  }

  // ---------- the clock tower: a curiosity of its own ----------
  // The estate's great clock, built by Edmund Crane in 1888. It keeps real Eastern time, shows tonight's real moon,
  // and on every hour six carved figures walk once round the mechanism. It has nothing to do with the games.
  function clockKey() { return Math.floor(Date.now() / 60000); }
  function gearPath(r, teeth, depth) {
    var d = "", n = teeth * 4;
    for (var i = 0; i < n; i++) {
      var a = 2 * Math.PI * i / n, rr = r + ((i % 4 === 1 || i % 4 === 2) ? depth : 0);
      d += (i ? "L" : "M") + (rr * Math.cos(a)).toFixed(1) + " " + (rr * Math.sin(a)).toFixed(1);
    }
    return d + "Z";
  }
  function spin(cx, cy, secs, reverse, inner, steps) {
    return '<g style="transform-origin:' + cx + 'px ' + cy + 'px;animation:' + (reverse ? 'dp-ccw ' : 'dp-cw ') + secs + 's ' + (steps ? 'steps(' + steps + ') ' : 'linear ') + 'infinite">' + inner + '</g>';
  }
  function estateTime() {
    var t = new Date(new Date().toLocaleString("en-US", { timeZone: "America/New_York" }));
    return { h: t.getHours() % 12, m: t.getMinutes(), s: t.getSeconds() };
  }
  // how full tonight's moon is: 0 new, 0.5 full, back to 1
  function moonAge() {
    var syn = 29.530588853, known = Date.UTC(2000, 0, 6, 18, 14) / 864e5;
    var x = ((Date.now() / 864e5 - known) / syn) % 1;
    return x < 0 ? x + 1 : x;
  }
  function moonSVG(cx, cy, r) {
    var p = moonAge(), lit = '#f3ead0', dark = '#1a1f29';
    var k = Math.cos(2 * Math.PI * p) * r; // the terminator's half-width, signed
    var wax = p < 0.5;
    // the lit half, then the terminator ellipse either adds to it or eats into it
    var half = 'M' + cx + ' ' + (cy - r) + ' A' + r + ' ' + r + ' 0 0 ' + (wax ? 1 : 0) + ' ' + cx + ' ' + (cy + r) +
      ' A' + Math.abs(k).toFixed(2) + ' ' + r + ' 0 0 ' + ((wax ? k > 0 : k < 0) ? 0 : 1) + ' ' + cx + ' ' + (cy - r) + 'Z';
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r + 5) + '" fill="#0c0f14" stroke="url(#ck-brass)" stroke-width="3"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + dark + '"/>' + '<path d="' + half + '" fill="' + lit + '"/>' +
      '<circle cx="' + (cx - r * 0.3) + '" cy="' + (cy - r * 0.2) + '" r="' + (r * 0.14) + '" fill="#000" fill-opacity=".09"/><circle cx="' + (cx + r * 0.25) + '" cy="' + (cy + r * 0.3) + '" r="' + (r * 0.1) + '" fill="#000" fill-opacity=".08"/>';
  }

  // Six carved figures, about forty units tall, standing on (0, 0).
  var FIGURES = ["maker", "bride", "knight", "fool", "raven", "death"];
  function figure(k) {
    var base = '<ellipse cx="0" cy="0" rx="13" ry="5" fill="#000" fill-opacity=".45"/><ellipse cx="0" cy="-2" rx="12" ry="4.5" fill="#6b4a2a"/>';
    var wood = function (body, head) { return '<path d="M-9 -4 Q-11 -22 -7 -26 H7 Q11 -22 9 -4Z" fill="' + body + '"/><circle cx="0" cy="-32" r="8" fill="' + head + '"/>'; };
    var face = '<circle cx="-2.6" cy="-33" r="1.1" fill="#2a1a10"/><circle cx="2.6" cy="-33" r="1.1" fill="#2a1a10"/>';
    switch (k) {
      case "maker": return base + wood("#7a5232", "#e3c59a") + face + '<path d="M-8 -38h16v-3q0-6-8-6t-8 6z" fill="#3a2a1c"/><path d="M-10 -38h20" stroke="#3a2a1c" stroke-width="2.4"/><path d="M8 -20l8 -12" stroke="#5a3d26" stroke-width="2.4"/><rect x="12" y="-36" width="8" height="5" rx="1" fill="#9aa0aa" transform="rotate(-34 16 -34)"/><path d="M-6 -22h12v14h-12z" fill="#c9b48a" fill-opacity=".8"/>';
      case "bride": return base + '<path d="M-12 -4 Q-10 -24 -6 -27 H6 Q10 -24 12 -4Z" fill="#f2ede2"/><circle cx="0" cy="-32" r="8" fill="#e8cda6"/>' + face + '<path d="M-9 -34 Q0 -46 9 -34 L12 -14 Q0 -10 -12 -14Z" fill="#fff" fill-opacity=".55"/><circle cx="0" cy="-41" r="2.2" fill="#e8c873"/>';
      case "knight": return base + wood("#8d969a", "#b9c1c4") + '<path d="M-8 -34h16" stroke="#2a2f31" stroke-width="2"/><path d="M-3 -40q8 -12 14 -4" stroke="#c4473d" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M11 -2V-44" stroke="#6b4a2a" stroke-width="2"/><path d="M11 -48l-3 6h6z" fill="#c9d0d2"/><path d="M-7 -22h14" stroke="#5f686c" stroke-width="1.5"/>';
      case "fool": return base + '<path d="M-9 -4 Q-11 -22 -7 -26 H0 V-4Z" fill="#c4473d"/><path d="M0 -4 V-26 H7 Q11 -22 9 -4Z" fill="#e3b341"/><circle cx="0" cy="-32" r="8" fill="#ecd0a8"/>' + face + '<path d="M-1 -36 Q6 -34 2 -31" stroke="#2a1a10" stroke-width="1" fill="none"/><path d="M-8 -37 Q-14 -50 -16 -42 M8 -37 Q14 -50 16 -42 M-4 -39 Q0 -52 4 -39" stroke="#7b2e8a" stroke-width="3.5" fill="none" stroke-linecap="round"/><circle cx="-16" cy="-41" r="2.4" fill="#e8c873"/><circle cx="16" cy="-41" r="2.4" fill="#e8c873"/><circle cx="0" cy="-50" r="2.4" fill="#e8c873"/>';
      case "raven": return base + '<path d="M-10 -6 Q-12 -22 -2 -28 Q8 -30 10 -18 Q10 -8 4 -4Z" fill="#16181d"/><circle cx="2" cy="-31" r="7" fill="#1d2027"/><path d="M-4 -31 l-9 3 9 1z" fill="#3a3f48"/><circle cx="0" cy="-33" r="1.4" fill="#e8c873"/><path d="M8 -14 l8 8" stroke="#16181d" stroke-width="4" stroke-linecap="round"/>';
      case "death": return base + '<path d="M-11 -4 Q-12 -28 -6 -34 Q0 -40 6 -34 Q12 -28 11 -4Z" fill="#1d1f24"/><circle cx="0" cy="-31" r="6.5" fill="#e9e3d2"/><circle cx="-2.4" cy="-32" r="1.6" fill="#1d1f24"/><circle cx="2.4" cy="-32" r="1.6" fill="#1d1f24"/><path d="M-2 -27h4" stroke="#1d1f24" stroke-width="1"/><path d="M-11 -24 Q-18 -22 -18 -14" stroke="#1d1f24" stroke-width="3" fill="none"/><path d="M-22 -14 q4 -8 8 0z" fill="#e8c873"/><circle cx="-18" cy="-12" r="1.4" fill="#e8c873"/>';
    }
    return base;
  }

  function clockFixtures() {
    var o = '', i;
    // the hands, dark iron against the glowing glass; from inside the tower they turn the other way
    var t = estateTime(), mAng = (t.m + t.s / 60) * 6, hAng = (t.h + t.m / 60) * 30;
    var hand = function (len, w, ang, secs) {
      return '<g transform="rotate(' + (-ang).toFixed(2) + ' 650 -70)">' + spin(650, -70, secs, true,
        '<path d="M' + (650 - w) + ' -70 L650 ' + (-70 + len) + ' L' + (650 + w) + ' -70Z" fill="#1c140b"/><path d="M650 -70 L650 ' + (-70 + len - 18) + '" stroke="#5a4528" stroke-width="2"/>' +
        '<circle cx="650" cy="' + (-70 + len - 34) + '" r="' + (w + 3) + '" fill="#1c140b"/>') + '</g>';
    };
    o += '<clipPath id="ck-dial"><circle cx="650" cy="-70" r="248"/></clipPath><g clip-path="url(#ck-dial)">' + hand(150, 9, hAng + 180, 43200) + hand(232, 6, mAng + 180, 3600) + '</g>';
    // the gear train: the great wheel and five others of every size, each turning at its own speed
    var g = function (cx, cy, r, teeth, secs, rev, deep) {
      var inner = '<path d="' + gearPath(r, teeth, Math.max(4, r * 0.09)) + '" transform="translate(' + cx + ' ' + cy + ')" fill="' + (deep ? '#8a6a34' : 'url(#ck-brass)') + '" stroke="#6e4f22" stroke-width="1.5"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r * 0.78).toFixed(1) + '" fill="none" stroke="#6e4f22" stroke-width="' + Math.max(2, r * 0.05).toFixed(1) + '"/>';
      var spokes = r > 40 ? 6 : 4;
      for (var s = 0; s < spokes; s++) inner += '<path d="M' + cx + ' ' + cy + 'L' + (cx + r * 0.76 * Math.cos(s * 2 * Math.PI / spokes)).toFixed(1) + ' ' + (cy + r * 0.76 * Math.sin(s * 2 * Math.PI / spokes)).toFixed(1) + '" stroke="url(#ck-brass)" stroke-width="' + Math.max(3, r * 0.08).toFixed(1) + '" stroke-linecap="round"/>';
      inner += '<circle cx="' + cx + '" cy="' + cy + '" r="' + Math.max(5, r * 0.16).toFixed(1) + '" fill="#3a2a14"/>';
      return '<circle cx="' + (cx + 4) + '" cy="' + (cy + 7) + '" r="' + (r + 6) + '" fill="#000" fill-opacity=".45"/>' + spin(cx, cy, secs, rev, inner);
    };
    o += '<g opacity=".55">' + g(790, 680, 72, 28, 115, true, true) + g(500, 420, 64, 24, 102, true, true) + '</g>' + g(650, 545, 150, 72, 240, false, false) + g(489, 657, 44, 18, 70, true, false) + g(797, 422, 40, 16, 64, true, false) + g(575, 384, 26, 12, 41.6, true, false);
    // in the hub of the great wheel, a window onto tonight's real moon
    o += '<circle cx="650" cy="545" r="58" fill="url(#ck-brass)" stroke="#6e4f22" stroke-width="3"/>' + moonSVG(650, 545, 40) +
      '<path id="ck-ring" d="M650 491 a54 54 0 1 1 -0.1 0" fill="none"/><text font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="9" letter-spacing="3" fill="#4a3415"><textPath href="#ck-ring">EDMUND CRANE · MDCCCLXXXVIII · TEMPUS FUGIT ·</textPath></text>';
    // the escape wheel and its anchor, ticking at the top of the pit
    var esc = '<path d="' + gearPath(19, 15, 6) + '" transform="translate(650 334)" fill="url(#ck-brass)" stroke="#6e4f22" stroke-width="1.5"/><circle cx="650" cy="334" r="6" fill="#3a2a14"/>';
    o += spin(650, 334, 30, false, esc, 30);
    o += '<g style="transform-origin:650px 300px;animation:dp-rock 1s ease-in-out infinite alternate"><path d="M650 300 L632 322 M650 300 L668 322" stroke="#2a2016" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M650 300 L632 322 M650 300 L668 322" stroke="#c9a14a" stroke-width="2.6" stroke-linecap="round" fill="none"/><circle cx="650" cy="300" r="5.5" fill="#c9a14a"/></g>';
    // the pendulum, far below the glass well, and a pebble that falls when someone drops one
    o += '<clipPath id="ck-well"><circle cx="222" cy="805" r="82"/></clipPath><g clip-path="url(#ck-well)">' +
      '<path d="M222 805h1" stroke="#c9a14a" stroke-width="3" style="transform-origin:222px 805px;animation:dp-rod 1.6s ease-in-out infinite alternate"/>' +
      '<g style="animation:dp-swing 1.6s ease-in-out infinite alternate"><circle cx="222" cy="805" r="20" fill="#ffd36a" fill-opacity=".18"/><circle cx="222" cy="805" r="14" fill="url(#ck-brass)" stroke="#6e4f22" stroke-width="1.5"/><circle cx="218" cy="801" r="4" fill="#fff2c4" fill-opacity=".8"/></g>' +
      '<circle cx="222" cy="805" r="4" fill="#c9a14a"/><circle class="ck-pebble" cx="250" cy="782" r="7" fill="#9aa0a6" stroke="#5a6066" stroke-width="1.5"/></g>';
    // the six figures: they wait in their house by the track, and walk once round on the hour
    var figs = '';
    FIGURES.forEach(function (k, n) {
      figs += '<g class="ck-fig" style="--n:' + n + '"><g transform="scale(1.45)">' + figure(k) + '</g></g>';
    });
    o += '<g class="ck-figs">' + figs + '</g>';
    // their house: a little carved wooden house on the track, west of the pit
    o += '<g transform="translate(344 545)"><path d="M-36 -40 L0 -66 L36 -40Z" fill="#5a3a22" stroke="#2c1d10" stroke-width="2"/><path d="M-30 -40 L0 -60 L30 -40" fill="none" stroke="#8a5e38" stroke-width="2"/>' +
      '<rect x="-32" y="-40" width="64" height="40" fill="#6b4a2a" stroke="#2c1d10" stroke-width="2"/><path d="M-12 0 V-22 Q0 -34 12 -22 V0Z" fill="#120d09"/>' +
      '<circle cx="0" cy="-50" r="6" fill="#e8c873"/><path d="M0 -50 l0 -4 M0 -50 l3 2" stroke="#3a2a14" stroke-width="1.4"/>' +
      '<rect x="-36" y="-2" width="72" height="5" fill="#2c1d10"/></g>';
    // dust in the light
    for (i = 0; i < 14; i++) {
      var dx = 470 + ((i * 97) % 360), dy = 220 + ((i * 53) % 600);
      o += '<circle cx="' + dx + '" cy="' + dy + '" r="' + (1.2 + (i % 3) * 0.6) + '" fill="#ffe7b0" style="animation:dp-mote ' + (9 + i % 5) + 's ease-in-out ' + (-i * 1.3) + 's infinite alternate"/>';
    }
    // two plaques on the wall
    o += plaque(56, 60, 'FOR LILY', '1888') + plaque(1112, 60, 'TEMPUS', 'FUGIT');
    return '<defs><linearGradient id="ck-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6df9c"/><stop offset=".5" stop-color="#d0a85c"/><stop offset="1" stop-color="#8a6230"/></linearGradient></defs>' + o;
  }
  function plaque(x, y, top, big) {
    return panel(x, y, 132, 78, 6, '#1d160c', ' stroke="#c9a14a" stroke-width="2.5"') +
      panel(x + 6, y + 6, 120, 66, 4, 'none', ' stroke="#c9a14a" stroke-opacity=".35" stroke-width="1"') +
      lettering(x + 66, y + 30, top, 13, '#c9a14a', 'middle', '2') + lettering(x + 66, y + 58, big, big.length > 8 ? 15 : 22, '#f3d98f', 'middle', '1');
  }

  // the stairs up to the clock tower, in the hall's bottom wall
  function hallClockDoor() {
    return '<defs><linearGradient id="ck-st" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14232a"/><stop offset="1" stop-color="#3c4e4e"/></linearGradient></defs>' +
      panel(1244, 1438, 212, 62, 0, '#11191b') + panel(1256, 1438, 188, 62, 0, 'url(#ck-st)') +
      panel(1244, 1438, 12, 62, 0, '#a8b4ad') + panel(1444, 1438, 12, 62, 0, '#2b393a') +
      line('M1262 1443h176', '#e3c79a', 3) + line('M1262 1460h176M1262 1474h176M1262 1488h176', '#6b7d74', 2);
  }

  function vaultSet() {
    var out = panel(404, 480, 692, 314, 6, '#10171b', ' stroke="#2c3940" stroke-width="2"') +
      line('M404 794H1096', '#d4b471', 3, 0.7);
    for (var i = 0; i < 6; i++) {
      var x = 425 + i * 110;
      var cx = x + 50;
      out += panel(x, 502, 100, 270, 9, '#27323a', ' stroke="#0b1114" stroke-width="3"') +
        panel(x + 7, 509, 86, 256, 6, '#46535b', ' stroke="#8f7c4e" stroke-width="2"') +
        panel(x + 7, 509, 86, 30, 6, '#5a6870', ' opacity=".55"') +
        panel(x + 26, 522, 48, 44, 5, '#11181c', ' stroke="#d4b471" stroke-width="2"') +
        lettering(cx, 556, String(i + 1), 34, '#ecd9a4', 'middle', '0') +
        '<circle cx="' + cx + '" cy="650" r="30" fill="#1b252b" stroke="#0b1114" stroke-width="3"/>' +
        '<circle cx="' + cx + '" cy="650" r="21" fill="none" stroke="#d4b471" stroke-width="3"/>' +
        line('M' + cx + ' 624v52M' + (cx - 26) + ' 650h52M' + (cx - 18) + ' 632l36 36M' + (cx + 18) + ' 632l-36 36', '#d4b471', 3, 0.9) +
        '<circle cx="' + cx + '" cy="650" r="6" fill="#ecd9a4"/>' +
        panel(x + 16, 728, 9, 24, 2, '#11181c') + panel(x + 75, 728, 9, 24, 2, '#11181c');
    }
    return out;
  }

  // The hall was painted with two more doorways, to a dungeon and an observatory. Those rooms are closed
  // for good, so the two openings in the bottom wall are painted over to match the wall beside them.
  function hallWall() {
    var out = '<defs><linearGradient id="hall-wall" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#1f2c2f"/><stop offset=".82" stop-color="#3b4e4e"/><stop offset=".93" stop-color="#344345"/><stop offset="1" stop-color="#1e2b30"/></linearGradient></defs>';
    [[304, 528], [1264, 1496]].forEach(function (x) {
      out += panel(x[0], 1440, x[1] - x[0], 60, 0, 'url(#hall-wall)') +
        panel(x[0], 1434, x[1] - x[0], 6, 0, '#223235') + line('M' + x[0] + ' 1438H' + x[1], '#404d4d', 2, 1);
    });
    return out;
  }

  function fixtures(id) {
    if (id === 'hall') return positions() + (clockFound ? hallClockDoor() : hallCrack()); // six doors in the picture; the seventh is a secret
    if (id === 'clock') return clockFixtures();
    if (id === 'arena') return ''; // Night 1's vaults are painted into their own picture of the arena
    if (id === 'betting') return (betStage ? oddsBoard() : casinoBoard()) + rankWall(id) + roomLedger(id);
    if (id === 'puzzle') return rankWall(id);
    if (id === 'studio') return '<circle cx="581" cy="82" r="6" fill="#e0a099"/>' + lettering(663, 93, 'ON AIR', 30, '#f0d3c6', 'middle', '3');
    if (id === 'gallery') return portraits();
    if (id === 'shop') {
      // open: the shutter is up and a sign hangs in the picture, so only the word is added
      if (shopOpen) return lettering(532, 80, 'Open', 26, '#ecd9a4');
      return line('M484 27l-7 24m103-24 8 24','#b8b8a0',2) +
        panel(450, 48, 165, 53, 6, '#1a2a2c', ' stroke="#96b0a7" stroke-width="2"') +
        lettering(532,83,'Closed',28,'#d8e8da');
    }
    if (id === 'dungeon') {
      var cells = CELLS.map(function (c, i) {
        return lettering((c[0] + c[2]) / 2, 103, 'Cell ' + (i+1), 27, '#e1cdb2');
      }).join('');
      return cells + dungeonRails();
    }
    return '';
  }

  // Some rooms have a second picture: the arena with the night's set in it, the shop with its shutter up.
  function plateOf(id) {
    if (id === 'arena' && arenaSet === 'vaults') return 'arena-vaults';
    if (id === 'arena' && arenaSet === 'ladder') return 'arena-ladder';
    if (id === 'arena' && arenaSet === 'maze') return 'arena-maze';
    if (id === 'arena' && arenaSet === 'heist') return 'arena-heist';
    if (id === 'arena' && arenaSet === 'doors') return 'arena-doors';
    if (id === 'arena' && arenaSet === 'blackout') return 'arena-blackout';
    if (id === 'arena' && arenaSet === 'hoard') return 'arena-hoard';
    if (id === 'arena' && arenaSet === 'hundred') return 'arena-hundred';
    if (id === 'shop' && shopOpen) return 'shop-open';
    if (id === 'betting') return betStage ? 'betting-open' : 'betting-casino';
    return id;
  }

  var roomsDrawn = {};
  function svg(id) {
    var drawn = id === 'arena' ? id + ':' + arenaSet : id === 'shop' ? id + ':' + shopOpen : id === 'betting' ? id + ':' + betStage : id === 'clock' ? id + ':' + clockKey() : id === 'hall' ? id + ':' + clockFound : id;
    if (!roomsDrawn[drawn]) {
      var room = ROOMS[id];
      roomsDrawn[drawn] = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + room.w + ' ' + room.h +
        '" width="' + room.w + '" height="' + room.h + '" class="map-art" data-room="' + id + '" aria-hidden="true">' +
        '<image href="/art/rooms/' + plateOf(id) + '.webp" width="' + room.w + '" height="' + room.h + '" preserveAspectRatio="none"/>' +
        fixtures(id) + room.doors.map(function (d) { return exitSign(room,d); }).join('') + '</svg>';
    }
    return roomsDrawn[drawn];
  }

  function overlays(id) {
    if (id !== 'dungeon') return [];
    var room = ROOMS.dungeon;
    return [{ z: 492, svg: '<svg xmlns="http://www.w3.org/2000/svg" class="map-over" aria-hidden="true" width="' +
      room.w + '" height="' + room.h + '" viewBox="0 0 ' + room.w + ' ' + room.h + '">' + dungeonRails() + '</svg>' }];
  }

  function lightSVG(id) {
    var room = ROOMS[id];
    // The light is baked into the set. A very slight falloff also sits over the
    // characters, so their faces stay visible near the walls.
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + room.w + ' ' + room.h +
      '" width="' + room.w + '" height="' + room.h + '" class="map-light" aria-hidden="true">' +
      '<defs><radialGradient id="dp-field-' + id + '" cx="49%" cy="48%" r="76%">' +
      '<stop offset=".58" stop-color="#0c151c" stop-opacity="0"/><stop offset="1" stop-color="#0c151c" stop-opacity=".16"/></radialGradient></defs>' +
      panel(0, 0, room.w, room.h, 0, 'url(#dp-field-' + id + ')') + '</svg>';
  }

  // Keep the room the player just left on the desk while they read a page.
  // It is inert artwork. The existing Back action restores the moving stage.
  var lastSet = null;
  var viewSize = null;
  function framePage(root, markup, scene, occupiedRoom) {
    var oldWorld = root.querySelector('.stage > .world');
    if (oldWorld && oldWorld.querySelector('.map-art')) {
      var plate = oldWorld.querySelector('.map-art');
      var id = plate.getAttribute('data-room') || 'hall';
      lastSet = { id: id, art: window.matchMedia('(min-width:900px)').matches ? oldWorld : null };
    }
    if (lastSet && occupiedRoom && occupiedRoom !== lastSet.id) lastSet = null;
    if (viewSize) viewSize.disconnect();
    viewSize = null;
    root.innerHTML = markup;
    var page = root.firstElementChild;
    if (!page || !page.classList.contains('room')) {
      if (scene === 'hall') lastSet = null;
      return;
    }
    var scenes = { standings: 'hall', arena: 'arena', puzzle: 'puzzle', pzrank: 'puzzle', deal: 'betting', roulette: 'betting', blackjack: 'betting', slots: 'betting', betrank: 'betting', betledger: 'betting', onair: 'studio', sky: 'sky', cell: 'dungeon', doorlog: 'dungeon', shop: 'shop' };
    var roomId = ROOMS[occupiedRoom] ? occupiedRoom : (lastSet ? lastSet.id : scenes[scene] || 'hall');
    var set = ROOMS[roomId];
    var side = document.createElement('aside');
    side.className = 'set-side';
    var mount = document.createElement('div');
    mount.className = 'set-picture';
    mount.inert = true;
    mount.setAttribute('aria-hidden', 'true');
    side.appendChild(mount);
    var back = document.createElement('button');
    back.className = 'set-back';
    back.type = 'button';
    back.dataset.act = 'hall';
    back.setAttribute('aria-label', 'Back · ' + set.name);
    back.innerHTML = '<span class="set-back-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 20h18M5 19V5h14v14M8 18V7l7-2v14z"/></svg></span><span>' + set.name + '</span>';
    side.appendChild(back);
    root.appendChild(side);

    function fit() {
      var width = side.clientWidth, height = side.clientHeight;
      if (!width || !height) return;
      if (!mount.firstChild) {
        var art;
        if (lastSet && lastSet.art) {
          // Scope the detached world as a picture, leaving each active game hook unique.
          art = lastSet.art;
          art.removeAttribute('id');
          art.querySelectorAll('[id]').forEach(function (node) {
            if (node.namespaceURI === 'http://www.w3.org/1999/xhtml') node.removeAttribute('id');
          });
          art.querySelectorAll('.walking').forEach(function (node) { node.classList.remove('walking'); });
        } else {
          art = document.createElement('div');
          art.innerHTML = svg(roomId);
          if (roomId === 'hall') {
            art.insertAdjacentHTML('beforeend', '<div class="dais"><span class="dais-1">' + window.DP_ART.bag(1) + '</span><span class="dais-2">' + window.DP_ART.bag(2) + '</span></div>');
          }
        }
        art.className = 'set-still';
        art.style.width = set.w + 'px';
        art.style.height = set.h + 'px';
        mount.appendChild(art);
      }
      var scale = Math.max(width / set.w, height / set.h);
      mount.firstChild.style.transform = 'translate(-50%, -50%) scale(' + scale + ')';
    }
    if (typeof ResizeObserver !== 'undefined') {
      viewSize = new ResizeObserver(fit);
      viewSize.observe(side);
    }
    fit();
  }

  return {
    ROOMS: ROOMS, CELLS: CELLS, CX: CX, CY: CY, HUB: "hall",
    framePage: framePage, svg: svg, setArena: setArena, setShop: setShop, figure: figure, FIGURES: FIGURES, setClockFound: setClockFound, setBets: setBets, lightSVG: lightSVG, overlays: overlays, walkable: walkable, nearest: nearest, findPath: findPath, marker: marker, doorAt: doorAt, doorTo: doorTo, spotAt: spotAt, rankSockets: rankSockets,
  };
})();
