# The arena dressed for Game 3: The Heist. A vault door in a steel wall, lasers across the way, on the stage the cards stood on.
# Painted as one SVG over the empty arena, at the picture's own size (3000 x 2600), then flattened to webp
# (render art.html at 3000 x 2600 with a transparent background, lay it over public/art/rooms/arena.webp).
W, H = 3000, 2600
X0, X1, TOP, BASE = 960, 2040, 1150, 1524      # the wall
CX, CY, R = 1500, 1362, 128                     # the vault door

def rivets(x0, x1, y, step=40):
    return ''.join(f'<circle cx="{x}" cy="{y}" r="4.5" fill="#56676a"/><circle cx="{x - 1.2}" cy="{y - 1.2}" r="2" fill="#8fa3a5"/>' for x in range(x0, x1 + 1, step))

def bolts():
    import math
    o = ''
    for i in range(12):
        a = i * math.pi / 6
        x, y = CX + math.cos(a) * (R - 22), CY + math.sin(a) * (R - 22)
        o += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="9" fill="url(#brassV)" stroke="#4c3812" stroke-width="2"/>'
    return o

def wheel():
    import math
    o = ''
    for i in range(3):
        a = i * math.pi / 3
        dx, dy = math.cos(a) * 74, math.sin(a) * 74
        o += f'<line x1="{CX - dx:.1f}" y1="{CY - dy:.1f}" x2="{CX + dx:.1f}" y2="{CY + dy:.1f}" stroke="#4c3812" stroke-width="17" stroke-linecap="round"/>'
        o += f'<line x1="{CX - dx:.1f}" y1="{CY - dy:.1f}" x2="{CX + dx:.1f}" y2="{CY + dy:.1f}" stroke="url(#brassH)" stroke-width="11" stroke-linecap="round"/>'
    for i in range(6):
        a = i * math.pi / 3
        o += f'<circle cx="{CX + math.cos(a) * 80:.1f}" cy="{CY + math.sin(a) * 80:.1f}" r="11" fill="url(#brassV)" stroke="#4c3812" stroke-width="2.5"/>'
    return o + f'<circle cx="{CX}" cy="{CY}" r="30" fill="url(#brassV)" stroke="#4c3812" stroke-width="3"/><circle cx="{CX}" cy="{CY}" r="12" fill="#2a3a3c" stroke="#4c3812" stroke-width="2"/>'

def emitter(x, flip):
    s = -1 if flip else 1
    return (f'<rect x="{x - 9}" y="1392" width="18" height="{BASE - 1392}" fill="url(#steelH)" stroke="#11191a" stroke-width="2"/>'
            f'<rect x="{x - 18}" y="1380" width="36" height="34" rx="5" fill="#1d2829" stroke="#0b1112" stroke-width="2"/>'
            f'<rect x="{x - 18}" y="1442" width="36" height="34" rx="5" fill="#1d2829" stroke="#0b1112" stroke-width="2"/>'
            f'<circle cx="{x + s * 10}" cy="1397" r="6" fill="#ff5a4e"/><circle cx="{x + s * 10}" cy="1459" r="6" fill="#ff5a4e"/>'
            f'<rect x="{x - 22}" y="{BASE - 12}" width="44" height="12" rx="3" fill="url(#brassV)" stroke="#4c3812" stroke-width="2"/>')

def beam(x1, y1, x2, y2):
    return (f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="#ff2a2a" stroke-width="16" opacity=".35" filter="url(#b6)"/>'
            f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="#ff5040" stroke-width="4"/>'
            f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="#ffd2c8" stroke-width="1.5"/>')

def pennant(x, col, foot=TOP):
    # a small flag: three of them, one short of the four teams
    return (f'<rect x="{x - 3}" y="{foot - 96}" width="6" height="96" fill="#d4ad55"/><rect x="{x - 3}" y="{foot - 96}" width="2" height="96" fill="#f6dc96"/>'
            f'<circle cx="{x}" cy="{foot - 100}" r="7" fill="#f1d58c" stroke="#4c3812" stroke-width="2"/>'
            f'<path d="M{x + 3} {foot - 92}l70 20 -70 20z" fill="{col}" stroke="#4c3812" stroke-width="2.5" stroke-linejoin="round"/>')
SIGN = TOP - 30

o = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
<defs>
<linearGradient id="inside" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1519"/><stop offset=".45" stop-color="#1a2025"/><stop offset=".72" stop-color="#23292d"/><stop offset=".9" stop-color="#3c3e3a"/><stop offset="1" stop-color="#524f45"/></linearGradient>
<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34474a"/><stop offset=".6" stop-color="#26363a"/><stop offset="1" stop-color="#172225"/></linearGradient>
<linearGradient id="wallside" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset=".1" stop-color="#000" stop-opacity="0"/><stop offset=".9" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>
<linearGradient id="steelH" x1="0" x2="1"><stop offset="0" stop-color="#2a3b3e"/><stop offset=".4" stop-color="#7d9598"/><stop offset=".7" stop-color="#4b6265"/><stop offset="1" stop-color="#1e2b2d"/></linearGradient>
<radialGradient id="door" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#6f8f90"/><stop offset=".55" stop-color="#3d5a5c"/><stop offset="1" stop-color="#1d2e30"/></radialGradient>
<radialGradient id="doorIn" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="#5d7d7e"/><stop offset="1" stop-color="#2a4143"/></radialGradient>
<linearGradient id="brassV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1d58c"/><stop offset=".4" stop-color="#c79a45"/><stop offset=".75" stop-color="#8d6626"/><stop offset="1" stop-color="#c9a052"/></linearGradient>
<linearGradient id="brassH" x1="0" x2="1"><stop offset="0" stop-color="#7d5a20"/><stop offset=".35" stop-color="#e9c877"/><stop offset=".7" stop-color="#b98c3c"/><stop offset="1" stop-color="#6e4f1c"/></linearGradient>
<radialGradient id="spot" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#fff0bf" stop-opacity=".34"/><stop offset=".6" stop-color="#ffd27a" stop-opacity=".08"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
<filter id="b6"><feGaussianBlur stdDeviation="7"/></filter><filter id="b18"><feGaussianBlur stdDeviation="18"/></filter>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .45  0 0 0 0 .35  0 0 0 .13 0"/><feComposite in2="SourceGraphic" operator="in"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode/></feMerge></filter>
<clipPath id="stage"><rect x="811" y="965" width="1377" height="609" rx="22"/></clipPath>
</defs>
<!-- the stage, emptied -->
<rect x="811" y="965" width="1377" height="609" rx="22" fill="url(#inside)"/>
<g clip-path="url(#stage)">
<g filter="url(#grain)">
<!-- shadow on the floor -->
<ellipse cx="1500" cy="{BASE + 34}" rx="600" ry="20" fill="#000" opacity=".55" filter="url(#b6)"/>
<!-- three flags on top of the wall -->
{pennant(1080, "#E0B040")}{pennant(1500, "#E0B040", SIGN)}{pennant(1920, "#E0B040")}
<!-- the steel wall: panels and rivets -->
<rect x="{X0}" y="{TOP}" width="{X1 - X0}" height="{BASE - TOP}" fill="url(#wall)"/>
<rect x="{X0}" y="{TOP}" width="{X1 - X0}" height="14" fill="#4b6265"/>
{''.join(f'<rect x="{X0}" y="{y}" width="{X1 - X0}" height="3" fill="#0f1819" opacity=".8"/><rect x="{X0}" y="{y + 3}" width="{X1 - X0}" height="2" fill="#56707a" opacity=".35"/>' for y in (1270, 1400))}
{''.join(f'<rect x="{x}" y="{TOP + 14}" width="3" height="{BASE - TOP - 14}" fill="#0f1819" opacity=".7"/>' for x in (1140, 1320, 1680, 1860))}
{rivets(X0 + 20, X1 - 20, TOP + 30)}{rivets(X0 + 20, X1 - 20, 1290)}{rivets(X0 + 20, X1 - 20, 1420)}
<rect x="{X0}" y="{TOP}" width="{X1 - X0}" height="{BASE - TOP}" fill="url(#wallside)"/>
<!-- light from above on the door -->
<path d="M{CX - 120} {TOP}L{CX - 330} {BASE}H{CX + 330}L{CX + 120} {TOP}Z" fill="url(#spot)"/>
<!-- the vault: a deep frame, the round door, its bolts and its wheel -->
<rect x="{CX - R - 46}" y="{CY - R - 46}" width="{2 * R + 92}" height="{BASE - CY + R + 46}" rx="18" fill="#141e20" stroke="#0a1011" stroke-width="3"/>
<rect x="{CX - R - 34}" y="{CY - R - 34}" width="{2 * R + 68}" height="{BASE - CY + R + 34}" rx="12" fill="url(#steelH)" opacity=".55"/>
<circle cx="{CX}" cy="{CY}" r="{R + 22}" fill="#0a1112"/>
<circle cx="{CX}" cy="{CY}" r="{R + 14}" fill="none" stroke="url(#brassV)" stroke-width="10"/>
<circle cx="{CX + 8}" cy="{CY + 10}" r="{R}" fill="#000" opacity=".45" filter="url(#b6)"/>
<circle cx="{CX}" cy="{CY}" r="{R}" fill="url(#door)" stroke="#142022" stroke-width="4"/>
<circle cx="{CX}" cy="{CY}" r="{R - 46}" fill="url(#doorIn)" stroke="#1a292b" stroke-width="3"/>
<circle cx="{CX}" cy="{CY}" r="{R - 52}" fill="none" stroke="#86a3a4" stroke-width="2" opacity=".35"/>
<path d="M{CX - R + 30} {CY - 60}a{R - 20} {R - 20} 0 0 1 {R - 10} -{R - 66}" stroke="#bfd6d4" stroke-width="5" fill="none" stroke-linecap="round" opacity=".28"/>
{bolts()}
{wheel()}
<!-- hinges -->
<rect x="{CX - R - 40}" y="{CY - 86}" width="34" height="46" rx="6" fill="url(#brassV)" stroke="#4c3812" stroke-width="2.5"/>
<rect x="{CX - R - 40}" y="{CY + 40}" width="34" height="46" rx="6" fill="url(#brassV)" stroke="#4c3812" stroke-width="2.5"/>
<!-- the name, in brass -->
<rect x="{CX - 190}" y="{SIGN}" width="380" height="58" rx="8" fill="url(#brassV)" stroke="#4c3812" stroke-width="3"/>
<rect x="{CX - 180}" y="{SIGN + 8}" width="360" height="42" rx="4" fill="#16302d" stroke="#0e201e" stroke-width="2"/>
<text x="{CX}" y="{SIGN + 40}" text-anchor="middle" font-family="DejaVu Serif,Georgia,serif" font-weight="700" font-size="29" letter-spacing="8" fill="#f1d58c">THE HEIST</text>
<!-- the plinth it stands on -->
<rect x="910" y="{BASE}" width="1180" height="16" fill="url(#brassV)" stroke="#4c3812" stroke-width="2"/>
<rect x="930" y="{BASE + 16}" width="1140" height="12" fill="#2f4a44"/>
<rect x="890" y="{BASE + 28}" width="1220" height="20" rx="3" fill="url(#brassV)" stroke="#4c3812" stroke-width="2"/>
<!-- lasers across the way in -->
{emitter(1250, False)}{emitter(1750, True)}
{beam(1260, 1397, 1740, 1459)}{beam(1260, 1459, 1740, 1397)}
<ellipse cx="1500" cy="{BASE + 4}" rx="300" ry="10" fill="#ff3a2e" opacity=".22" filter="url(#b18)"/>
</g>
</g>
</svg>'''
open('art.html', 'w').write('<body style="margin:0;background:transparent">' + o)
print(len(o))
