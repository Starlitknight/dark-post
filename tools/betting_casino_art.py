# The betting room as a casino: a roulette wheel on the left table, chips at the blackjack table in the middle,
# and a slot machine standing on the right one. Painted as one SVG over the room's own picture (2600 x 2000),
# then flattened to webp.
import math
W, H = 2600, 2000
T1, T2, T3, TY = 538, 1238, 1938, 923     # the three table tops: their centres

def stack(x, y, n, col, rx=22, ry=8, t=7):
    side, top, edge = col
    o = f'<ellipse cx="{x}" cy="{y + 4}" rx="{rx + 5}" ry="{ry + 3}" fill="#000" opacity=".45" filter="url(#b4)"/>'
    for i in range(n):
        cy = y - i * t
        o += f'<path d="M{x - rx},{cy - t} v{t} a{rx},{ry} 0 0 0 {2 * rx},0 v{-t}Z" fill="{side}" stroke="{edge}" stroke-width="1"/>'
        o += f'<ellipse cx="{x}" cy="{cy - t}" rx="{rx}" ry="{ry}" fill="{top}" stroke="{edge}" stroke-width="1"/>'
    cy = y - n * t
    o += f'<ellipse cx="{x}" cy="{cy}" rx="{rx * .6}" ry="{ry * .6}" fill="none" stroke="#fff" stroke-width="1.6" stroke-dasharray="5 4" opacity=".7"/>'
    return o
RED, BLK, GLD = ("#8e1f1a", "#c0352c", "#4a0f0c"), ("#15171a", "#2a2d33", "#000"), ("#b98c3c", "#f1d58c", "#5a431a")

# ---- the roulette wheel: drawn round, then laid flat on the table ----
ORDER = [0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26]
REDS = {1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36}
def wheel(cx, cy):
    n, R, r = len(ORDER), 132, 92
    o = f'<ellipse cx="{cx}" cy="{cy + 16}" rx="168" ry="70" fill="#000" opacity=".5" filter="url(#b8)"/>'
    o += f'<path d="M{cx - 158} {cy} v16 a158 67 0 0 0 316 0 v-16z" fill="#2a1a0c"/>'            # the bowl's side
    o += f'<g transform="translate({cx} {cy}) scale(1 .425)">'
    o += '<circle r="158" fill="url(#wood)"/><circle r="142" fill="url(#brassR)"/><circle r="136" fill="#1c1208"/>'
    for i, num in enumerate(ORDER):
        a0, a1 = (i - .5) * 2 * math.pi / n - math.pi / 2, (i + .5) * 2 * math.pi / n - math.pi / 2
        p = lambda rad, a: f'{rad * math.cos(a):.1f} {rad * math.sin(a):.1f}'
        col = '#1f8a4c' if num == 0 else '#b3261e' if num in REDS else '#16181b'
        o += f'<path d="M{p(R, a0)}A{R} {R} 0 0 1 {p(R, a1)}L{p(r, a1)}A{r} {r} 0 0 0 {p(r, a0)}Z" fill="{col}" stroke="#c9a052" stroke-width="1.2"/>'
    o += '<circle r="92" fill="url(#cone)"/>'
    for i in range(4):
        o += f'<rect x="-6" y="-80" width="12" height="62" rx="6" fill="url(#brassH)" transform="rotate({i * 90 + 30})"/>'
    o += '<circle r="26" fill="url(#brassR)" stroke="#5a431a" stroke-width="2"/><circle r="13" fill="#f7e7b0"/>'
    a = (7 - .0) * 2 * math.pi / n - math.pi / 2
    o += f'<circle cx="{112 * math.cos(a):.1f}" cy="{112 * math.sin(a):.1f}" r="9" fill="#fff" stroke="#888" stroke-width="1"/>'
    o += '</g>'
    o += f'<ellipse cx="{cx - 40}" cy="{cy - 30}" rx="70" ry="14" fill="#fff" opacity=".10"/>'   # a sheen across it
    return o

# ---- the slot machine: a cabinet seen from the front ----
def reel(x, y, kind):
    o = f'<rect x="{x}" y="{y}" width="50" height="62" rx="5" fill="url(#reel)" stroke="#8a7a52" stroke-width="1.5"/>'
    cx, cy = x + 25, y + 31
    if kind == '7':
        o += f'<path d="M{cx - 13} {cy - 19}h28v7l-13 31h-11l12 -27h-16z" fill="#d2262b" stroke="#7a1216" stroke-width="1.5" stroke-linejoin="round"/>'
    elif kind == 'bell':
        o += f'<path d="M{cx} {cy - 20}a4 4 0 0 1 4 4q10 4 10 15v7l4 5h-36l4 -5v-7q0 -11 10 -15a4 4 0 0 1 4 -4z" fill="#e3b341" stroke="#8d6626" stroke-width="1.5"/><circle cx="{cx}" cy="{cy + 18}" r="4" fill="#8d6626"/>'
    else:
        o += f'<path d="M{cx - 8} {cy + 6}q2 -18 14 -24M{cx + 6} {cy + 6}q-1 -15 0 -24" stroke="#3f8a3a" stroke-width="2.6" fill="none"/><circle cx="{cx - 9}" cy="{cy + 9}" r="9" fill="#d2262b"/><circle cx="{cx + 7}" cy="{cy + 10}" r="9" fill="#b81f24"/>'
    return o
def machine(cx, base):
    w, h = 236, 336
    x, y = cx - w / 2, base - h
    o = f'<ellipse cx="{cx}" cy="{base + 4}" rx="150" ry="26" fill="#000" opacity=".6" filter="url(#b8)"/>'
    o += f'<rect x="{x - 10}" y="{base - 40}" width="{w + 20}" height="46" rx="10" fill="url(#brassV)" stroke="#4c3812" stroke-width="2.5"/>'                # the foot
    o += f'<rect x="{x}" y="{y + 40}" width="{w}" height="{h - 70}" rx="16" fill="url(#cab)" stroke="#3a0d0a" stroke-width="3"/>'                              # the body
    o += f'<path d="M{x + 6} {y + 56}a{w / 2 - 6} 64 0 0 1 {w - 12} 0z" fill="url(#cab)" stroke="#3a0d0a" stroke-width="3"/>'                                  # the arched head
    o += f'<path d="M{x + 22} {y + 52}a{w / 2 - 22} 46 0 0 1 {w - 44} 0z" fill="#14181c" stroke="#c9a052" stroke-width="3"/>'
    o += f'<text x="{cx}" y="{y + 42}" text-anchor="middle" font-family="DejaVu Sans,Arial,sans-serif" font-weight="700" font-size="30" letter-spacing="9" fill="#f3d98f">SLOTS</text>'
    o += f'<rect x="{x + 18}" y="{y + 72}" width="{w - 36}" height="92" rx="10" fill="#0a0b0d" stroke="#c9a052" stroke-width="3.5"/>'                          # the window
    for i, k in enumerate(['7', '7', '7']):
        o += reel(x + 32 + i * 60, y + 87, k)
    o += f'<path d="M{x + 24} {y + 118}h{w - 48}" stroke="#d2262b" stroke-width="2.5" opacity=".7"/>'
    o += f'<rect x="{x + 30}" y="{y + 182}" width="{w - 60}" height="44" rx="6" fill="#14181c" stroke="#c9a052" stroke-width="2"/>'                            # the pay strip
    o += f'<text x="{cx}" y="{y + 211}" text-anchor="middle" font-family="DejaVu Sans,Arial,sans-serif" font-weight="700" font-size="19" letter-spacing="3" fill="#f3d98f">7 7 7 · ×50</text>'
    o += f'<rect x="{x + 78}" y="{y + 244}" width="{w - 156}" height="12" rx="6" fill="#0a0b0d" stroke="#c9a052" stroke-width="2"/>'                           # the coin slot
    o += f'<rect x="{x + 40}" y="{y + 268}" width="{w - 80}" height="26" rx="8" fill="#0a0b0d" stroke="#c9a052" stroke-width="2.5"/>'                          # the tray
    o += f'<ellipse cx="{cx - 20}" cy="{y + 284}" rx="13" ry="5" fill="#f1d58c" stroke="#5a431a" stroke-width="1"/><ellipse cx="{cx + 12}" cy="{y + 282}" rx="13" ry="5" fill="#e3c06a" stroke="#5a431a" stroke-width="1"/>'
    # the lever
    o += f'<rect x="{x + w - 4}" y="{y + 150}" width="26" height="40" rx="8" fill="url(#brassV)" stroke="#4c3812" stroke-width="2"/>'
    o += f'<rect x="{x + w + 4}" y="{y + 62}" width="10" height="100" rx="5" fill="url(#brassH)" stroke="#4c3812" stroke-width="1.5"/>'
    o += f'<circle cx="{x + w + 9}" cy="{y + 52}" r="19" fill="url(#knob)" stroke="#5a0f0c" stroke-width="2"/><circle cx="{x + w + 3}" cy="{y + 46}" r="5" fill="#fff" opacity=".55"/>'
    o += f'<rect x="{x + 6}" y="{y + 46}" width="14" height="{h - 84}" rx="7" fill="#fff" opacity=".07"/>'
    o += f'<circle cx="{cx}" cy="{y + 118}" r="170" fill="url(#glow)"/>'
    return o

o = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
<defs>
<radialGradient id="wood" cx=".4" cy=".35"><stop offset="0" stop-color="#7a4a22"/><stop offset=".7" stop-color="#4a2a12"/><stop offset="1" stop-color="#2a180a"/></radialGradient>
<radialGradient id="brassR" cx=".35" cy=".3"><stop offset="0" stop-color="#f7e09a"/><stop offset=".6" stop-color="#c79a45"/><stop offset="1" stop-color="#8d6626"/></radialGradient>
<radialGradient id="cone" cx=".42" cy=".38"><stop offset="0" stop-color="#8a5a2a"/><stop offset="1" stop-color="#3a2210"/></radialGradient>
<linearGradient id="brassV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1d58c"/><stop offset=".4" stop-color="#c79a45"/><stop offset=".75" stop-color="#8d6626"/><stop offset="1" stop-color="#c9a052"/></linearGradient>
<linearGradient id="brassH" x1="0" x2="1"><stop offset="0" stop-color="#7d5a20"/><stop offset=".35" stop-color="#e9c877"/><stop offset=".7" stop-color="#b98c3c"/><stop offset="1" stop-color="#6e4f1c"/></linearGradient>
<linearGradient id="cab" x1="0" x2="1"><stop offset="0" stop-color="#5a1612"/><stop offset=".25" stop-color="#a02c24"/><stop offset=".7" stop-color="#7c1f19"/><stop offset="1" stop-color="#48100d"/></linearGradient>
<linearGradient id="reel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfc8b2"/><stop offset=".3" stop-color="#f6f1e2"/><stop offset=".7" stop-color="#f6f1e2"/><stop offset="1" stop-color="#cfc8b2"/></linearGradient>
<radialGradient id="knob" cx=".35" cy=".3"><stop offset="0" stop-color="#ff6a5c"/><stop offset="1" stop-color="#9a1712"/></radialGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffd98a" stop-opacity=".16"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
<radialGradient id="warm"><stop offset="0" stop-color="#ffd98a" stop-opacity=".22"/><stop offset=".6" stop-color="#ffcf73" stop-opacity=".07"/><stop offset="1" stop-color="#ffcf73" stop-opacity="0"/></radialGradient>
<filter id="b4"><feGaussianBlur stdDeviation="5"/></filter><filter id="b8"><feGaussianBlur stdDeviation="10"/></filter>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .45  0 0 0 0 .35  0 0 0 .12 0"/><feComposite in2="SourceGraphic" operator="in"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode/></feMerge></filter>
</defs>
<ellipse cx="{T1}" cy="{TY + 20}" rx="330" ry="210" fill="url(#warm)"/><ellipse cx="{T2}" cy="{TY + 20}" rx="330" ry="210" fill="url(#warm)"/>
<g filter="url(#grain)">
{wheel(T1, TY - 6)}
{stack(T2 + 78, TY + 30, 5, RED)}{stack(T2 + 118, TY + 8, 3, BLK)}{stack(T2 + 44, TY + 44, 2, GLD)}{stack(T2 - 112, TY + 22, 4, GLD)}{stack(T2 - 76, TY + 40, 2, RED)}
{machine(T3, TY + 46)}
</g>
</svg>'''
open('art.html', 'w').write('<body style="margin:0;background:transparent">' + o)
print(len(o))
