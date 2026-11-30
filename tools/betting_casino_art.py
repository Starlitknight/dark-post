# The betting room as a casino, painted in full over the room's own walls (2600 x 2000, twice the room's size):
# a crimson carpet with a gold lattice and a crest, a cashier's desk under a velvet curtain, a roulette table with its
# wheel and layout, a blackjack table with its chip tray and shoe, a bank of three slot machines, and a palm.
# One SVG, drawn by Chrome over the old picture and flattened to webp.
import math, random
W, H = 2600, 2000
random.seed(5)
REDS = {1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36}
ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26]
GOLD = "#c9a052"

def stack(x, y, n, col, rx=20, ry=7.5, t=6.5):
    side, top, edge = col
    o = f'<ellipse cx="{x}" cy="{y + 4}" rx="{rx + 5}" ry="{ry + 3}" fill="#000" opacity=".5" filter="url(#b4)"/>'
    for i in range(n):
        cy = y - i * t
        o += f'<path d="M{x - rx},{cy - t} v{t} a{rx},{ry} 0 0 0 {2 * rx},0 v{-t}Z" fill="{side}" stroke="{edge}" stroke-width="1"/>'
        o += f'<ellipse cx="{x}" cy="{cy - t}" rx="{rx}" ry="{ry}" fill="{top}" stroke="{edge}" stroke-width="1"/>'
    cy = y - n * t
    return o + f'<ellipse cx="{x}" cy="{cy}" rx="{rx * .62}" ry="{ry * .62}" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="4 4" opacity=".75"/>'
RED, BLK, GLD, BLU, GRN = ("#8e1f1a", "#c8372d", "#4a0f0c"), ("#15171a", "#30343b", "#000"), ("#b98c3c", "#f1d58c", "#5a431a"), ("#1d3f7a", "#3f6fc4", "#0f2244"), ("#1c6a43", "#37a76c", "#0d3a24")

# ---------- the house's bird: a crane, in gold ----------
def crane(cx, cy, k):
    g = f'<g transform="translate({cx - 56 * k:.1f} {cy - 53 * k:.1f}) scale({k})" fill="{GOLD}" stroke="none">'
    g += '<path d="M34 61C40 48 60 46 68 55C75 61 85 61 95 56C89 69 73 77 57 75C46 74 37 69 34 61Z"/>'                                  # the body and the tail
    g += '<path d="M67 54C78 47 89 47 97 42C93 53 83 59 74 59Z" opacity=".75"/>'                                                         # a wing feather
    g += f'<path d="M38 61C23 50 45 38 36 22C33 15 37 7.5 43 8.5" fill="none" stroke="{GOLD}" stroke-width="4.2" stroke-linecap="round"/>'  # the neck
    g += '<circle cx="44" cy="9.6" r="4.4"/><path d="M47 7.4L71 12.6L47 13.4Z"/><circle cx="43" cy="5.6" r="2.3" fill="#d8493f"/>'            # the head, the beak, the red crown
    g += f'<path d="M53 74L50 100M62 74L66 100M44 101h10M62 101h10" fill="none" stroke="{GOLD}" stroke-width="2.4" stroke-linecap="round"/>'  # the legs
    return g + '</g>'

# ---------- the carpet ----------
CX0, CY0, CX1, CY1 = 150, 376, 2446, 1826
def carpet():
    w, h = CX1 - CX0, CY1 - CY0
    o = f'<rect x="{CX0 - 8}" y="{CY0 - 4}" width="{w + 16}" height="{h + 18}" rx="34" fill="#000" opacity=".55" filter="url(#b8)"/>'
    o += f'<g filter="url(#weave)"><rect x="{CX0}" y="{CY0}" width="{w}" height="{h}" rx="26" fill="url(#carpet)"/>'
    o += f'<rect x="{CX0}" y="{CY0}" width="{w}" height="{h}" rx="26" fill="url(#lattice)"/>'
    # the border: a dark band between two gold lines, with a row of gold lozenges along it
    o += f'<rect x="{CX0 + 30}" y="{CY0 + 30}" width="{w - 60}" height="{h - 60}" rx="14" fill="none" stroke="#2c070a" stroke-width="44"/>'
    o += f'<rect x="{CX0 + 9}" y="{CY0 + 9}" width="{w - 18}" height="{h - 18}" rx="20" fill="none" stroke="{GOLD}" stroke-width="4" opacity=".85"/>'
    o += f'<rect x="{CX0 + 54}" y="{CY0 + 54}" width="{w - 108}" height="{h - 108}" rx="8" fill="none" stroke="{GOLD}" stroke-width="2.5" opacity=".8"/>'
    step = 62
    for x in range(CX0 + 96, CX1 - 90, step):
        for y in (CY0 + 31, CY1 - 31):
            o += f'<path d="M{x} {y - 9}l11 9 -11 9 -11 -9z" fill="{GOLD}" opacity=".7"/>'
    for y in range(CY0 + 96, CY1 - 90, step):
        for x in (CX0 + 31, CX1 - 31):
            o += f'<path d="M{x} {y - 11}l9 11 -9 11 -9 -11z" fill="{GOLD}" opacity=".7"/>'
    # a sunburst in each corner
    for (cx, cy, sx, sy) in [(CX0 + 54, CY0 + 54, 1, 1), (CX1 - 54, CY0 + 54, -1, 1), (CX0 + 54, CY1 - 54, 1, -1), (CX1 - 54, CY1 - 54, -1, -1)]:
        for i in range(7):
            a = math.radians(6 + i * 13)
            o += f'<path d="M{cx} {cy}L{cx + sx * 150 * math.cos(a):.0f} {cy + sy * 150 * math.sin(a):.0f}" stroke="{GOLD}" stroke-width="2.5" opacity=".55"/>'
        o += f'<path d="M{cx + sx * 150} {cy}A150 150 0 0 {1 if sx * sy > 0 else 0} {cx} {cy + sy * 150}" fill="none" stroke="{GOLD}" stroke-width="3" opacity=".7"/>'
        o += f'<path d="M{cx + sx * 96} {cy}A96 96 0 0 {1 if sx * sy > 0 else 0} {cx} {cy + sy * 96}" fill="none" stroke="{GOLD}" stroke-width="2" opacity=".55"/>'
    # the crest: the four suits in a ring of gold
    mx, my = 1300, 1500
    o += f'<circle cx="{mx}" cy="{my}" r="168" fill="#2c070a"/><circle cx="{mx}" cy="{my}" r="168" fill="none" stroke="{GOLD}" stroke-width="5"/>'
    o += f'<circle cx="{mx}" cy="{my}" r="150" fill="none" stroke="{GOLD}" stroke-width="2" opacity=".8"/><circle cx="{mx}" cy="{my}" r="60" fill="none" stroke="{GOLD}" stroke-width="2.5" opacity=".8"/>'
    for i in range(24):
        a = math.radians(i * 15)
        o += f'<path d="M{mx + 60 * math.cos(a):.1f} {my + 60 * math.sin(a):.1f}L{mx + 150 * math.cos(a):.1f} {my + 150 * math.sin(a):.1f}" stroke="{GOLD}" stroke-width="1.2" opacity=".3"/>'
    for ch, dx, dy, col in [("♠", 0, -80, "#e9d39a"), ("♥", 104, 24, "#d8493f"), ("♣", 0, 128, "#e9d39a"), ("♦", -104, 24, "#d8493f")]:
        o += f'<text x="{mx + dx}" y="{my + dy}" text-anchor="middle" font-family="DejaVu Sans,Arial,sans-serif" font-size="70" fill="{col}" opacity=".9">{ch}</text>'
    o += f'<circle cx="{mx}" cy="{my}" r="58" fill="#3a0a0e"/>' + crane(mx, my, 1.0)
    return o + '</g>'

# ---------- the cashier's desk, where the ledger lies ----------
def desk():
    x, y, w = 116, 332, 540
    o = f'<ellipse cx="{x + w / 2}" cy="{y + 280}" rx="{w / 2 + 20}" ry="34" fill="#000" opacity=".6" filter="url(#b8)"/>'
    o += f'<rect x="{x}" y="{y + 190}" width="{w}" height="74" rx="10" fill="url(#woodD)" stroke="#1c0f06" stroke-width="2.5"/>'            # the front
    for i in range(4):
        o += f'<rect x="{x + 18 + i * 130}" y="{y + 204}" width="114" height="46" rx="5" fill="none" stroke="#7a4f26" stroke-width="2" opacity=".7"/>'
    o += f'<rect x="{x + 6}" y="{y + 190}" width="{w - 12}" height="7" rx="3" fill="url(#brassV)"/>'
    o += f'<rect x="{x - 6}" y="{y}" width="{w + 12}" height="198" rx="16" fill="url(#woodT)" stroke="#1c0f06" stroke-width="2.5"/>'           # the top
    o += f'<rect x="{x + 16}" y="{y + 16}" width="{w - 32}" height="166" rx="8" fill="url(#leather)" stroke="{GOLD}" stroke-width="2"/>'
    o += f'<rect x="{x + 26}" y="{y + 26}" width="{w - 52}" height="146" rx="5" fill="none" stroke="{GOLD}" stroke-width="1" opacity=".5"/>'
    # a banker's lamp, and what it lights
    lx, ly = x + w - 66, y + 96
    o += f'<ellipse cx="{lx - 170}" cy="{ly + 12}" rx="250" ry="92" fill="url(#lampglow)"/>'
    o += f'<ellipse cx="{lx}" cy="{ly + 52}" rx="34" ry="12" fill="url(#brassV)" stroke="#4c3812" stroke-width="2"/><rect x="{lx - 5}" y="{ly - 4}" width="10" height="56" fill="url(#brassH)"/>'
    o += f'<path d="M{lx - 58} {ly}q0 -40 58 -40t58 40z" fill="url(#shade)" stroke="#0f3a2a" stroke-width="2.5"/><path d="M{lx - 58} {ly}h116" stroke="#f3d98f" stroke-width="5" stroke-linecap="round"/>'
    o += f'<path d="M{lx - 40} {ly - 22}q20 -14 44 -14" stroke="#bff0d6" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"/>'
    # a bell and a few coins
    o += f'<ellipse cx="{x + 60}" cy="{y + 150}" rx="26" ry="8" fill="#3a2a14"/><path d="M{x + 38} {y + 148}q0 -30 22 -30t22 30z" fill="url(#brassV)" stroke="#4c3812" stroke-width="2"/><circle cx="{x + 60}" cy="{y + 114}" r="5" fill="#f1d58c" stroke="#4c3812" stroke-width="1.5"/>'
    o += stack(x + 66, y + 74, 4, GLD, 17, 6, 5.5) + stack(x + 104, y + 82, 2, GLD, 17, 6, 5.5)
    return o

# ---------- velvet on the wall behind the desk ----------
def curtain():
    x0, x1, y0, y1 = 112, 782, 36, 272
    o = f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" fill="url(#velvet)"/>'
    n = 15
    fw = (x1 - x0) / n
    for i in range(n):
        fx = x0 + i * fw
        o += f'<rect x="{fx:.1f}" y="{y0}" width="{fw:.1f}" height="{y1 - y0}" fill="url(#fold)"/>'
    o += f'<rect x="{x0}" y="{y1 - 14}" width="{x1 - x0}" height="14" fill="url(#brassV)" opacity=".9"/>'
    for i in range(int((x1 - x0) / 9)):
        o += f'<path d="M{x0 + 4 + i * 9} {y1 - 14}v13" stroke="#5a431a" stroke-width="1.6" opacity=".7"/>'
    # three swags above, each deeper in the middle, and the rod they hang from
    sw = (x1 - x0) / 3
    for i in range(3):
        sx = x0 + i * sw
        o += f'<path d="M{sx:.0f} {y0}h{sw:.0f}v26q{-sw / 2:.0f} 86 {-sw:.0f} 0z" fill="url(#swag)" stroke="#2a060a" stroke-width="2"/>'
        o += f'<path d="M{sx:.0f} {y0 + 26}q{sw / 2:.0f} 86 {sw:.0f} 0" fill="none" stroke="{GOLD}" stroke-width="4"/>'
        for k in (1, 2, 3):
            o += f'<path d="M{sx + 6:.0f} {y0 + 8 + k * 2}q{sw / 2 - 6:.0f} {k * 24} {sw - 12:.0f} 0" fill="none" stroke="#2a060a" stroke-width="1.5" opacity=".5"/>'
    o += f'<rect x="{x0 - 8}" y="{y0 - 10}" width="{x1 - x0 + 16}" height="14" rx="7" fill="url(#brassV)" stroke="#4c3812" stroke-width="2"/>'
    for fx in (x0 - 10, x1 + 10):
        o += f'<circle cx="{fx}" cy="{y0 - 3}" r="12" fill="url(#brassR)" stroke="#4c3812" stroke-width="2"/>'
    return o

# ---------- the roulette table ----------
def wheel(cx, cy, R=84, squash=.72):
    n, r = len(ORDER), R * .66
    o = f'<g transform="translate({cx} {cy}) scale(1 {squash})">'
    o += f'<circle r="{R + 16}" fill="url(#woodR)" stroke="#1c0f06" stroke-width="2"/><circle r="{R + 5}" fill="url(#brassR)"/><circle r="{R}" fill="#1c1208"/>'
    for i, num in enumerate(ORDER):
        a0, a1 = (i - .5) * 2 * math.pi / n - math.pi / 2, (i + .5) * 2 * math.pi / n - math.pi / 2
        p = lambda rad, a: f'{rad * math.cos(a):.1f} {rad * math.sin(a):.1f}'
        col = '#1f8a4c' if num == 0 else '#b3261e' if num in REDS else '#16181b'
        o += f'<path d="M{p(R - 3, a0)}A{R - 3} {R - 3} 0 0 1 {p(R - 3, a1)}L{p(r, a1)}A{r} {r} 0 0 0 {p(r, a0)}Z" fill="{col}" stroke="{GOLD}" stroke-width=".9"/>'
    o += f'<circle r="{r}" fill="url(#cone)"/>'
    for i in range(4):
        o += f'<rect x="-4" y="-{r * .86:.0f}" width="8" height="{r * .7:.0f}" rx="4" fill="url(#brassH)" transform="rotate({i * 90 + 30})"/>'
    o += f'<circle r="{R * .2:.0f}" fill="url(#brassR)" stroke="#5a431a" stroke-width="1.5"/><circle r="{R * .1:.0f}" fill="#f7e7b0"/>'
    a = 5 * 2 * math.pi / n - math.pi / 2
    o += f'<circle cx="{(R * .84) * math.cos(a):.1f}" cy="{(R * .84) * math.sin(a):.1f}" r="6" fill="#fff" stroke="#888" stroke-width="1"/></g>'
    return o + f'<ellipse cx="{cx - 20}" cy="{cy - R * squash * .5:.0f}" rx="{R * .5:.0f}" ry="9" fill="#fff" opacity=".10"/>'
def roulette():
    x, y, w, h, d = 296, 850, 488, 196, 46
    o = f'<ellipse cx="{x + w / 2}" cy="{y + h + d + 14}" rx="{w / 2 + 30}" ry="46" fill="#000" opacity=".6" filter="url(#b8)"/>'
    o += f'<rect x="{x}" y="{y + d}" width="{w}" height="{h}" rx="64" fill="url(#woodD)" stroke="#1c0f06" stroke-width="2.5"/>'                # the side you see
    o += f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="64" fill="url(#woodT)" stroke="#1c0f06" stroke-width="2.5"/>'                    # the rail
    o += f'<rect x="{x + 6}" y="{y + 6}" width="{w - 12}" height="{h - 12}" rx="58" fill="none" stroke="#a9773a" stroke-width="2" opacity=".6"/>'
    o += f'<rect x="{x + 20}" y="{y + 20}" width="{w - 40}" height="{h - 40}" rx="46" fill="url(#felt)" stroke="#0c2a1f" stroke-width="2.5"/>'
    o += wheel(x + 116, y + h / 2 + 2)
    # the layout: zero, then thirty-six numbers in three rows, then the dozens
    gx, gy, cw, ch = x + 228, y + 44, 17.5, 24
    o += f'<path d="M{gx} {gy}h-8q-16 {1.5 * ch} 0 {3 * ch}h8z" fill="#1f8a4c" stroke="{GOLD}" stroke-width="1.2"/>'
    for c in range(12):
        for r in range(3):
            n = 3 * c + (3 - r)
            col = '#b3261e' if n in REDS else '#16181b'
            o += f'<rect x="{gx + c * cw:.1f}" y="{gy + r * ch}" width="{cw}" height="{ch}" fill="{col}" stroke="{GOLD}" stroke-width="1.1"/>'
    for k in range(3):
        o += f'<rect x="{gx + k * 4 * cw:.1f}" y="{gy + 3 * ch}" width="{4 * cw}" height="20" fill="none" stroke="{GOLD}" stroke-width="1.2"/>'
    o += f'<rect x="{gx}" y="{gy + 3 * ch + 20}" width="{12 * cw}" height="22" fill="none" stroke="{GOLD}" stroke-width="1.2"/>'
    for k, col in enumerate(['#b3261e', '#16181b']):
        o += f'<path d="M{gx + (4.4 + k * 3.2) * cw:.1f} {gy + 3 * ch + 24}l11 7 -11 7 -11 -7z" fill="{col}" stroke="{GOLD}" stroke-width="1"/>'
    o += stack(gx + 5 * cw + 9, gy + ch + 14, 3, RED, 13, 5, 4.5) + stack(gx + 9 * cw + 9, gy + 2 * ch + 14, 2, BLU, 13, 5, 4.5) + stack(gx + 2 * cw, gy + 3 * ch + 14, 4, GLD, 13, 5, 4.5) + stack(gx - 8, gy + 1.5 * ch + 5, 1, GRN, 11, 4.5, 4.5)
    return o

# ---------- the blackjack table ----------
def cardfront(x, y, rank, suit, rot=0, w=34, h=48):
    col = "#c0262b" if suit in "♥♦" else "#16181b"
    return (f'<g transform="translate({x:.0f} {y:.0f}) rotate({rot})"><rect x="{-w / 2}" y="{-h / 2}" width="{w}" height="{h}" rx="4" fill="#fbf8ee" stroke="#8a8370" stroke-width="1"/>'
            f'<text x="{-w / 2 + 4}" y="{-h / 2 + 15}" font-family="DejaVu Sans,Arial,sans-serif" font-weight="700" font-size="14" fill="{col}">{rank}</text>'
            f'<text x="0" y="{h / 2 - 8}" text-anchor="middle" font-family="DejaVu Sans,Arial,sans-serif" font-size="22" fill="{col}">{suit}</text></g>')
def cardback(x, y, rot=0, w=34, h=48):
    return (f'<g transform="translate({x:.0f} {y:.0f}) rotate({rot})"><rect x="{-w / 2}" y="{-h / 2}" width="{w}" height="{h}" rx="4" fill="#fbf8ee" stroke="#8a8370" stroke-width="1"/>'
            f'<rect x="{-w / 2 + 3}" y="{-h / 2 + 3}" width="{w - 6}" height="{h - 6}" rx="2" fill="url(#back)"/></g>')
def blackjack():
    cx, top, rx, ry, d = 1240, 858, 232, 200, 46
    shape = lambda dy, sx=rx, sy=ry: f'M{cx - sx} {top + dy}h{2 * sx}a{sx} {sy} 0 0 1 {-2 * sx} 0z'
    o = f'<ellipse cx="{cx}" cy="{top + ry + d + 6}" rx="{rx + 10}" ry="44" fill="#000" opacity=".6" filter="url(#b8)"/>'
    o += f'<path d="{shape(d)}" fill="url(#woodD)" stroke="#1c0f06" stroke-width="2.5"/>'
    o += f'<path d="{shape(0)}" fill="url(#pad)" stroke="#1c0f06" stroke-width="2.5"/>'                                                         # the padded rail
    o += f'<path d="M{cx - rx + 8} {top + 6}a{rx - 8} {ry - 8} 0 0 0 {2 * rx - 16} 0" fill="none" stroke="#b98a55" stroke-width="2" opacity=".5"/>'
    o += f'<path d="M{cx - rx + 26} {top + 4}h{2 * rx - 52}a{rx - 26} {ry - 26} 0 0 1 {-2 * rx + 52} 0z" fill="url(#felt)" stroke="#0c2a1f" stroke-width="2.5"/>'
    # the words on the felt, and a circle for each player's bet
    o += f'<path id="arcA" d="M{cx - 172} {top + 94}Q{cx} {top + 158} {cx + 172} {top + 94}" fill="none"/><path id="arcB" d="M{cx - 118} {top + 128}Q{cx} {top + 172} {cx + 118} {top + 128}" fill="none"/>'
    o += '<text font-family="DejaVu Serif,Georgia,serif" font-weight="700" font-size="16" letter-spacing="3" fill="#f1d58c"><textPath href="#arcA" startOffset="50%" text-anchor="middle">BLACKJACK PAYS 3 TO 2</textPath></text>'
    o += '<text font-family="DejaVu Sans,Arial,sans-serif" font-weight="700" font-size="10.5" letter-spacing="2.5" fill="#bfe3d0" opacity=".85"><textPath href="#arcB" startOffset="50%" text-anchor="middle">DEALER STANDS ON 17</textPath></text>'
    spots = []
    for i in range(5):
        a = math.radians(24 + i * 33)
        sx, sy = cx - 188 * math.cos(a), top + 6 + 166 * math.sin(a)
        spots.append((sx, sy))
        o += f'<ellipse cx="{sx:.0f}" cy="{sy:.0f}" rx="19" ry="14" fill="none" stroke="#f1d58c" stroke-width="2" opacity=".8"/>'
    # the chip tray and the shoe at the dealer's edge
    o += f'<rect x="{cx - 96}" y="{top + 8}" width="192" height="34" rx="6" fill="#2a1c0c" stroke="{GOLD}" stroke-width="2"/>'
    for i, col in enumerate([RED, GRN, BLK, BLU, GLD, RED, BLK]):
        tx = cx - 78 + i * 26
        o += f'<rect x="{tx - 10}" y="{top + 12}" width="20" height="26" rx="3" fill="{col[0]}" stroke="{col[2]}" stroke-width="1"/>'
        for k in range(4):
            o += f'<path d="M{tx - 10} {top + 17 + k * 6}h20" stroke="#fff" stroke-width="1" opacity=".35"/>'
    o += f'<path d="M{cx + 132} {top + 10}h58v30h-70z" fill="#16181b" stroke="#000" stroke-width="2"/><rect x="{cx + 128}" y="{top + 30}" width="30" height="12" rx="2" fill="#fbf8ee" stroke="#8a8370" stroke-width="1"/>'
    # a hand in play
    o += cardfront(cx - 20, top + 72, "K", "♠", -4) + cardback(cx + 18, top + 72, 5)
    o += stack(round(spots[1][0]), round(spots[1][1]) + 3, 3, RED, 13, 5, 4.5) + stack(round(spots[3][0]), round(spots[3][1]) + 3, 4, GLD, 13, 5, 4.5) + stack(round(spots[2][0]), round(spots[2][1]) + 3, 2, BLK, 13, 5, 4.5)
    return o

def grown(inner, cx, by, k):
    return f'<g transform="translate({cx} {by}) scale({k}) translate({-cx} {-by})">{inner}</g>'

# ---------- the sign over the machines ----------
def marquee():
    cx, top, w, h = 1940, 630, 456, 116
    x = cx - w / 2
    q = lambda t: ((1 - t) ** 2 * x + 2 * t * (1 - t) * cx + t * t * (x + w), (1 - t) ** 2 * (top + 36) + 2 * t * (1 - t) * (top - 24) + t * t * (top + 36))
    o = f'<ellipse cx="{cx}" cy="{top + 60}" rx="330" ry="130" fill="url(#signglow)"/>'
    for px in (x + 22, x + w - 22):
        o += f'<rect x="{px - 6}" y="{top + h - 4}" width="12" height="340" fill="url(#brassH)" stroke="#4c3812" stroke-width="1.5"/>'
    shape = f'M{x} {top + h}V{top + 36}Q{cx} {top - 24} {x + w} {top + 36}V{top + h}Z'
    o += f'<path d="{shape}" fill="url(#brassV)" stroke="#4c3812" stroke-width="2.5"/>'
    o += f'<path d="M{x + 12} {top + h - 12}V{top + 42}Q{cx} {top - 8} {x + w - 12} {top + 42}V{top + h - 12}Z" fill="#190709" stroke="#5a431a" stroke-width="2"/>'
    o += f'<text x="{cx + 4}" y="{top + 88}" text-anchor="middle" font-family="DejaVu Serif,Georgia,serif" font-weight="700" font-size="50" letter-spacing="8" fill="#ffb347" opacity=".55" filter="url(#b4)">JACKPOT</text>'
    o += f'<text x="{cx + 4}" y="{top + 88}" text-anchor="middle" font-family="DejaVu Serif,Georgia,serif" font-weight="700" font-size="50" letter-spacing="8" fill="url(#lit)" stroke="#7a3a08" stroke-width="1.5">JACKPOT</text>'
    for sx in (x + 42, x + w - 42):
        pts = []
        for i in range(10):
            a = -math.pi / 2 + i * math.pi / 5
            r = 15 if i % 2 == 0 else 6
            pts.append(f'{sx + r * math.cos(a):.1f} {top + 70 + r * math.sin(a):.1f}')
        o += f'<path d="M{" L".join(pts)}Z" fill="url(#lit)" stroke="#7a3a08" stroke-width="1.2"/>'
    n = 21
    for i in range(n):
        bx, by = q((i + .5) / n)
        on = i % 2 == 0
        if on: o += f'<circle cx="{bx:.1f}" cy="{by + 3:.1f}" r="15" fill="url(#bulbglow)"/>'
        o += f'<circle cx="{bx:.1f}" cy="{by + 3:.1f}" r="5.5" fill="{"#fff3b8" if on else "#a37a2c"}" stroke="#4c3812" stroke-width="1"/>'
    for i in range(3):
        for px in (x + 6, x + w - 6):
            by = top + 56 + i * 24
            on = i % 2 == 1
            if on: o += f'<circle cx="{px}" cy="{by}" r="15" fill="url(#bulbglow)"/>'
            o += f'<circle cx="{px}" cy="{by}" r="5.5" fill="{"#fff3b8" if on else "#a37a2c"}" stroke="#4c3812" stroke-width="1"/>'
    return o

# ---------- three slot machines ----------
def sym(cx, cy, kind):
    if kind == '7':
        return f'<path d="M{cx - 10} {cy - 14}h21v5l-10 23h-8l9 -20h-12z" fill="#d2262b" stroke="#7a1216" stroke-width="1.2" stroke-linejoin="round"/>'
    if kind == 'bell':
        return f'<path d="M{cx} {cy - 15}a3 3 0 0 1 3 3q8 3 8 11v5l3 4h-28l3 -4v-5q0 -8 8 -11a3 3 0 0 1 3 -3z" fill="#e3b341" stroke="#8d6626" stroke-width="1.2"/><circle cx="{cx}" cy="{cy + 13}" r="3" fill="#8d6626"/>'
    if kind == 'bar':
        return f'<rect x="{cx - 13}" y="{cy - 7}" width="26" height="14" rx="3" fill="#16181b" stroke="{GOLD}" stroke-width="1.2"/><text x="{cx}" y="{cy + 4}" text-anchor="middle" font-family="DejaVu Sans,Arial,sans-serif" font-weight="700" font-size="9" fill="#f3d98f">BAR</text>'
    return f'<path d="M{cx - 6} {cy + 4}q2 -14 11 -18M{cx + 5} {cy + 4}q-1 -11 0 -18" stroke="#3f8a3a" stroke-width="2" fill="none"/><circle cx="{cx - 7}" cy="{cy + 7}" r="7" fill="#d2262b"/><circle cx="{cx + 6}" cy="{cy + 8}" r="7" fill="#b81f24"/>'
def machine(cx, base, grad, name, reels, lit):
    w, h = 142, 330
    x, y = cx - w / 2, base - h
    o = f'<rect x="{x - 5}" y="{base - 30}" width="{w + 10}" height="34" rx="7" fill="url(#brassV)" stroke="#4c3812" stroke-width="2"/>'
    o += f'<rect x="{x}" y="{y + 46}" width="{w}" height="{h - 70}" rx="12" fill="url(#{grad})" stroke="#0c0a0a" stroke-width="2.5"/>'
    o += f'<path d="M{x + 3} {y + 58}a{w / 2 - 3} 56 0 0 1 {w - 6} 0z" fill="url(#{grad})" stroke="#0c0a0a" stroke-width="2.5"/>'
    o += f'<path d="M{x + 14} {y + 54}a{w / 2 - 14} 40 0 0 1 {w - 28} 0z" fill="#101317" stroke="{GOLD}" stroke-width="2.5"/>'
    o += f'<text x="{cx}" y="{y + 44}" text-anchor="middle" font-family="DejaVu Sans,Arial,sans-serif" font-weight="700" font-size="16" letter-spacing="2.5" fill="#f3d98f">{name}</text>'
    for i in range(9):                                                                                                                           # a ring of bulbs
        a = math.pi + (i + .5) * math.pi / 9
        bx, by = cx + (w / 2 + 2) * math.cos(a), y + 58 + 60 * math.sin(a)
        on = (i + lit) % 2 == 0
        if on: o += f'<circle cx="{bx:.1f}" cy="{by:.1f}" r="13" fill="url(#bulbglow)"/>'
        o += f'<circle cx="{bx:.1f}" cy="{by:.1f}" r="5" fill="{"#fff3b8" if on else "#8a6a2a"}" stroke="#4c3812" stroke-width="1"/>'
    o += f'<rect x="{x + 12}" y="{y + 72}" width="{w - 24}" height="74" rx="8" fill="#0a0b0d" stroke="{GOLD}" stroke-width="3"/>'               # the window
    for i, k in enumerate(reels):
        rx = x + 20 + i * 35
        o += f'<rect x="{rx}" y="{y + 80}" width="32" height="58" rx="4" fill="url(#reel)" stroke="#8a7a52" stroke-width="1"/>' + sym(rx + 16, y + 109, k)
    o += f'<path d="M{x + 16} {y + 109}h{w - 32}" stroke="#d2262b" stroke-width="2" opacity=".7"/>'
    o += f'<rect x="{x + 18}" y="{y + 160}" width="{w - 36}" height="50" rx="6" fill="#101317" stroke="{GOLD}" stroke-width="1.5"/>'              # the pay card
    for r in range(3):
        o += f'<path d="M{x + 26} {y + 172 + r * 13}h{w - 82}" stroke="#f3d98f" stroke-width="2" opacity=".5"/><path d="M{x + w - 48} {y + 172 + r * 13}h22" stroke="#7fdca3" stroke-width="2" opacity=".7"/>'
    o += f'<circle cx="{cx}" cy="{y + 232}" r="13" fill="url(#knob)" stroke="#5a0f0c" stroke-width="2"/><circle cx="{cx - 4}" cy="{y + 228}" r="4" fill="#fff" opacity=".5"/>'    # the button
    o += f'<rect x="{x + 22}" y="{y + 258}" width="{w - 44}" height="24" rx="7" fill="#0a0b0d" stroke="{GOLD}" stroke-width="2"/>'                # the tray
    o += f'<ellipse cx="{cx - 14}" cy="{y + 272}" rx="10" ry="4" fill="#f1d58c" stroke="#5a431a" stroke-width="1"/><ellipse cx="{cx + 10}" cy="{y + 270}" rx="10" ry="4" fill="#e3c06a" stroke="#5a431a" stroke-width="1"/>'
    o += f'<rect x="{x + w - 2}" y="{y + 150}" width="16" height="30" rx="6" fill="url(#brassV)" stroke="#4c3812" stroke-width="1.5"/><rect x="{x + w + 3}" y="{y + 84}" width="7" height="74" rx="3.5" fill="url(#brassH)"/>'
    o += f'<circle cx="{x + w + 6.5}" cy="{y + 78}" r="12" fill="url(#knob)" stroke="#5a0f0c" stroke-width="1.5"/><circle cx="{x + w + 3}" cy="{y + 74}" r="3.5" fill="#fff" opacity=".55"/>'
    o += f'<rect x="{x + 5}" y="{y + 52}" width="9" height="{h - 84}" rx="4.5" fill="#fff" opacity=".09"/>'
    return o
def slots():
    base = 1092
    o = f'<ellipse cx="1940" cy="{base + 26}" rx="290" ry="46" fill="#000" opacity=".65" filter="url(#b8)"/>'
    o += f'<ellipse cx="1940" cy="{base - 150}" rx="330" ry="240" fill="url(#slotglow)"/>'
    o += f'<rect x="1700" y="{base - 6}" width="480" height="32" rx="8" fill="url(#woodD)" stroke="#1c0f06" stroke-width="2.5"/><rect x="1700" y="{base - 12}" width="480" height="12" rx="5" fill="url(#brassV)" stroke="#4c3812" stroke-width="1.5"/>'
    o += machine(1786, base - 8, "cabRed", "LUCKY 7", ['7', '7', '7'], 0)
    o += machine(1940, base - 8, "cabBlue", "CRANE", ['bell', 'bar', 'bell'], 1)
    o += machine(2094, base - 8, "cabGreen", "FORTUNE", ['cherry', 'cherry', '7'], 0)
    return o

# ---------- a velvet rope either side of the door ----------
def post(x, y):
    return (f'<ellipse cx="{x}" cy="{y + 4}" rx="24" ry="9" fill="#000" opacity=".5" filter="url(#b4)"/><ellipse cx="{x}" cy="{y}" rx="20" ry="7" fill="url(#brassV)" stroke="#4c3812" stroke-width="2"/>'
            f'<rect x="{x - 5}" y="{y - 92}" width="10" height="92" fill="url(#brassH)" stroke="#4c3812" stroke-width="1.5"/><circle cx="{x}" cy="{y - 100}" r="13" fill="url(#brassR)" stroke="#4c3812" stroke-width="2"/>')
def ropes():
    o = ''
    for (x0, y0, x1, y1) in [(2290, 1330, 2440, 1300), (2290, 1880 - 50, 2440, 1880 - 80)]:
        o += f'<path d="M{x0} {y0 - 84}Q{(x0 + x1) / 2} {min(y0, y1) - 30} {x1} {y1 - 84}" fill="none" stroke="#3a0810" stroke-width="13" stroke-linecap="round"/>'
        o += f'<path d="M{x0} {y0 - 84}Q{(x0 + x1) / 2} {min(y0, y1) - 30} {x1} {y1 - 84}" fill="none" stroke="#a8323a" stroke-width="8" stroke-linecap="round"/>'
        o += post(x0, y0) + post(x1, y1)
    return o

# ---------- a palm in a brass urn ----------
def palm():
    cx, cy = 310, 1716
    o = f'<ellipse cx="{cx + 10}" cy="{cy + 96}" rx="150" ry="40" fill="#000" opacity=".6" filter="url(#b8)"/>'
    o += f'<path d="M{cx - 74} {cy - 6}q4 86 30 112h88q26 -26 30 -112z" fill="url(#brassH)" stroke="#4c3812" stroke-width="2.5"/>'
    o += f'<ellipse cx="{cx}" cy="{cy - 6}" rx="76" ry="24" fill="url(#brassV)" stroke="#4c3812" stroke-width="2.5"/><ellipse cx="{cx}" cy="{cy - 6}" rx="62" ry="17" fill="#1c1208"/>'
    o += f'<path d="M{cx - 64} {cy + 40}q64 20 128 0" fill="none" stroke="#f7e09a" stroke-width="3" opacity=".6"/>'
    for i, (ang, ln) in enumerate([(-168, 190), (-142, 230), (-116, 250), (-92, 262), (-66, 250), (-40, 228), (-14, 190), (-128, 170), (-54, 170), (-98, 200)]):
        a = math.radians(ang)
        ex, ey = cx + ln * math.cos(a), cy - 20 + ln * math.sin(a) * .9
        mx_, my_ = cx + ln * .5 * math.cos(a), cy - 20 + ln * .62 * math.sin(a) - 46
        nx, ny = -math.sin(a) * 26, math.cos(a) * 26
        g = "leafA" if i % 2 else "leafB"
        o += f'<path d="M{cx} {cy - 14}Q{mx_ + nx:.0f} {my_ + ny:.0f} {ex:.0f} {ey:.0f}Q{mx_ - nx:.0f} {my_ - ny:.0f} {cx} {cy - 14}z" fill="url(#{g})" stroke="#0f2a18" stroke-width="1.5"/>'
        o += f'<path d="M{cx} {cy - 14}Q{mx_:.0f} {my_:.0f} {ex:.0f} {ey:.0f}" fill="none" stroke="#9fd39a" stroke-width="1.6" opacity=".55"/>'
    return o

defs = f'''
<radialGradient id="carpet" cx=".5" cy=".46" r=".75"><stop offset="0" stop-color="#7a1c22"/><stop offset=".55" stop-color="#561218"/><stop offset="1" stop-color="#2f080c"/></radialGradient>
<pattern id="lattice" width="96" height="96" patternUnits="userSpaceOnUse"><path d="M48 0L96 48 48 96 0 48z" fill="none" stroke="{GOLD}" stroke-width="1.6" opacity=".2"/><path d="M48 22L74 48 48 74 22 48z" fill="none" stroke="{GOLD}" stroke-width="1" opacity=".14"/><circle cx="48" cy="48" r="4" fill="{GOLD}" opacity=".3"/><circle cx="0" cy="0" r="5" fill="{GOLD}" opacity=".3"/><circle cx="96" cy="0" r="5" fill="{GOLD}" opacity=".3"/><circle cx="0" cy="96" r="5" fill="{GOLD}" opacity=".3"/><circle cx="96" cy="96" r="5" fill="{GOLD}" opacity=".3"/></pattern>
<linearGradient id="woodT" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a5628"/><stop offset=".5" stop-color="#6a3e1a"/><stop offset="1" stop-color="#4a2a10"/></linearGradient>
<linearGradient id="woodD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3e230e"/><stop offset="1" stop-color="#1c0f06"/></linearGradient>
<radialGradient id="woodR" cx=".4" cy=".35"><stop offset="0" stop-color="#8a5628"/><stop offset=".7" stop-color="#4a2a12"/><stop offset="1" stop-color="#2a180a"/></radialGradient>
<linearGradient id="pad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3018"/><stop offset=".5" stop-color="#3a1e0e"/><stop offset="1" stop-color="#241208"/></linearGradient>
<radialGradient id="felt" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="#2a8a63"/><stop offset=".6" stop-color="#1b6a4b"/><stop offset="1" stop-color="#0f4631"/></radialGradient>
<linearGradient id="leather" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f5a45"/><stop offset="1" stop-color="#123a2d"/></linearGradient>
<radialGradient id="brassR" cx=".35" cy=".3"><stop offset="0" stop-color="#f7e09a"/><stop offset=".6" stop-color="#c79a45"/><stop offset="1" stop-color="#8d6626"/></radialGradient>
<radialGradient id="cone" cx=".42" cy=".38"><stop offset="0" stop-color="#8a5a2a"/><stop offset="1" stop-color="#3a2210"/></radialGradient>
<linearGradient id="brassV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1d58c"/><stop offset=".4" stop-color="#c79a45"/><stop offset=".75" stop-color="#8d6626"/><stop offset="1" stop-color="#c9a052"/></linearGradient>
<linearGradient id="brassH" x1="0" x2="1"><stop offset="0" stop-color="#7d5a20"/><stop offset=".35" stop-color="#e9c877"/><stop offset=".7" stop-color="#b98c3c"/><stop offset="1" stop-color="#6e4f1c"/></linearGradient>
<linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2fa37a"/><stop offset="1" stop-color="#136a4c"/></linearGradient>
<radialGradient id="lampglow"><stop offset="0" stop-color="#ffe7a8" stop-opacity=".42"/><stop offset=".6" stop-color="#ffd98a" stop-opacity=".12"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
<linearGradient id="velvet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a0f16"/><stop offset=".7" stop-color="#8a1a24"/><stop offset="1" stop-color="#4a0c12"/></linearGradient>
<linearGradient id="fold" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset=".3" stop-color="#ff9a9a" stop-opacity=".12"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>
<linearGradient id="swag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a141d"/><stop offset="1" stop-color="#4a0a10"/></linearGradient>
<pattern id="back" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#7a2a22"/><rect width="4" height="8" fill="#9a3a30"/></pattern>
<linearGradient id="cabRed" x1="0" x2="1"><stop offset="0" stop-color="#5a1612"/><stop offset=".25" stop-color="#b03328"/><stop offset=".7" stop-color="#7c1f19"/><stop offset="1" stop-color="#48100d"/></linearGradient>
<linearGradient id="cabBlue" x1="0" x2="1"><stop offset="0" stop-color="#12264a"/><stop offset=".25" stop-color="#2f5fb0"/><stop offset=".7" stop-color="#1d3f7a"/><stop offset="1" stop-color="#0f1f3c"/></linearGradient>
<linearGradient id="cabGreen" x1="0" x2="1"><stop offset="0" stop-color="#0f3a26"/><stop offset=".25" stop-color="#2a9a63"/><stop offset=".7" stop-color="#1c6a43"/><stop offset="1" stop-color="#0c2e1e"/></linearGradient>
<linearGradient id="reel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bdb6a0"/><stop offset=".3" stop-color="#f6f1e2"/><stop offset=".7" stop-color="#f6f1e2"/><stop offset="1" stop-color="#bdb6a0"/></linearGradient>
<radialGradient id="knob" cx=".35" cy=".3"><stop offset="0" stop-color="#ff6a5c"/><stop offset="1" stop-color="#9a1712"/></radialGradient>
<radialGradient id="bulbglow"><stop offset="0" stop-color="#fff3b8" stop-opacity=".9"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
<radialGradient id="signglow"><stop offset="0" stop-color="#ffb347" stop-opacity=".28"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
<linearGradient id="lit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe0"/><stop offset=".5" stop-color="#ffd768"/><stop offset="1" stop-color="#f08a1c"/></linearGradient>
<radialGradient id="slotglow"><stop offset="0" stop-color="#ffd98a" stop-opacity=".2"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
<radialGradient id="pool"><stop offset="0" stop-color="#ffe2a8" stop-opacity=".36"/><stop offset=".55" stop-color="#ffcf73" stop-opacity=".12"/><stop offset="1" stop-color="#ffcf73" stop-opacity="0"/></radialGradient>
<radialGradient id="vig" cx=".5" cy=".5" r=".75"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>
<linearGradient id="leafA" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#1c5a33"/><stop offset="1" stop-color="#3f9a55"/></linearGradient>
<linearGradient id="leafB" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#154a29"/><stop offset="1" stop-color="#2f7f45"/></linearGradient>
<filter id="b4"><feGaussianBlur stdDeviation="5"/></filter><filter id="b8"><feGaussianBlur stdDeviation="12"/></filter>
<filter id="weave" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .15  0 0 0 0 .05  0 0 0 0 .05  0 0 0 .22 0"/><feComposite in2="SourceGraphic" operator="in"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode/></feMerge></filter>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .45  0 0 0 0 .35  0 0 0 .11 0"/><feComposite in2="SourceGraphic" operator="in"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode/></feMerge></filter>
'''
o = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><defs>{defs}</defs>'
o += carpet()
o += '<ellipse cx="540" cy="1000" rx="470" ry="330" fill="url(#pool)"/><ellipse cx="1240" cy="1010" rx="470" ry="340" fill="url(#pool)"/><ellipse cx="1940" cy="1010" rx="470" ry="340" fill="url(#pool)" opacity=".8"/><ellipse cx="1300" cy="1500" rx="560" ry="320" fill="url(#pool)" opacity=".75"/>'
o += '<rect x="100" y="324" width="2398" height="1552" fill="url(#vig)"/>'
o += '<g filter="url(#grain)">' + curtain() + desk() + grown(roulette(), 540, 1092, 1.13) + grown(blackjack(), 1240, 1104, 1.13) + marquee() + slots() + ropes() + palm() + '</g>'
o += '</svg>'
open('/tmp/casinoart/art.html', 'w').write('<body style="margin:0;background:transparent">' + o)
print(len(o))
