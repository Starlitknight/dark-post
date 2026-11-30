# The arena dressed for Game 2: The Labyrinth. A hedge gate stands on the stage where the cards stood.
# Painted as one SVG over the empty arena, at the picture's own size (3000 x 2600), then flattened to webp.
import random
W, H = 3000, 2600
random.seed(11)

def leaf_pattern(pid, size, base, blobs, specks, count):
    o = f'<pattern id="{pid}" width="{size}" height="{size}" patternUnits="userSpaceOnUse"><rect width="{size}" height="{size}" fill="{base}"/>'
    for _ in range(count):
        x, y, r, col = random.random() * size, random.random() * size, 7 + random.random() * 11, random.choice(blobs)
        for dx in (-size, 0, size):
            for dy in (-size, 0, size):
                if -r < x + dx < size + r and -r < y + dy < size + r:
                    o += f'<circle cx="{x + dx:.1f}" cy="{y + dy:.1f}" r="{r:.1f}" fill="{col}"/>'
    for _ in range(count // 7):
        o += f'<circle cx="{random.random() * size:.1f}" cy="{random.random() * size:.1f}" r="{1.4 + random.random() * 2.0:.1f}" fill="{specks}" opacity=".7"/>'
    return o + '</pattern>'

# the top of the hedge: a row of soft clipped mounds
def hedge_path(x0, x1, top, bottom, bump=64):
    d = f'M{x0} {bottom}V{top + 26}'
    x = x0
    while x < x1 - 1:
        w = min(bump, x1 - x)
        d += f'q{w / 2} {-34 - random.random() * 10:.0f} {w} 0'
        x += w
    return d + f'V{bottom}Z'

X0, X1, TOP, BASE = 960, 2040, 1168, 1524          # the wall
AX, AW, SPRING = 1500, 236, 1352                    # the arch: centre, width, where the curve starts
arch = f'M{AX - AW / 2} {BASE}V{SPRING}a{AW / 2} {AW / 2} 0 0 1 {AW} 0V{BASE}Z'
HEDGE = hedge_path(X0, X1, TOP, BASE)

def lantern(x):
    return (f'<circle cx="{x}" cy="1338" r="150" fill="url(#lamp)"/>'
            f'<rect x="{x - 7}" y="1366" width="14" height="{BASE - 1366}" fill="url(#brassH)" stroke="#4c3812" stroke-width="2"/>'
            f'<rect x="{x - 20}" y="{BASE - 14}" width="40" height="14" rx="3" fill="url(#brassV)" stroke="#4c3812" stroke-width="2"/>'
            f'<path d="M{x - 24} 1366h48l-8 -62h-32z" fill="#ffe7a8" stroke="#6b4f1c" stroke-width="3" stroke-linejoin="round"/>'
            f'<path d="M{x - 30} 1304h60l-12 -20h-36z" fill="url(#brassV)" stroke="#4c3812" stroke-width="2.5" stroke-linejoin="round"/>'
            f'<circle cx="{x}" cy="1278" r="6" fill="#d9b565" stroke="#4c3812" stroke-width="2"/>'
            f'<path d="M{x} 1310v52" stroke="#6b4f1c" stroke-width="2.5"/><ellipse cx="{x}" cy="1340" rx="9" ry="15" fill="#fff6d2"/>')

def ball(x):
    return (f'<rect x="{x - 9}" y="1108" width="18" height="70" fill="#3a2a18"/>'
            f'<circle cx="{x}" cy="1076" r="62" fill="url(#leaf)"/><circle cx="{x}" cy="1076" r="62" fill="url(#ballshade)"/>'
            f'<path d="M{x - 44} 1046a52 52 0 0 1 64 -24" stroke="#a9dba0" stroke-width="5" fill="none" stroke-linecap="round" opacity=".5"/>')

o = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
<defs>
{leaf_pattern("leaf", 128, "#234e2e", ["#2b6238", "#1d4527", "#34703f", "#285a33", "#2f6739", "#3c7a45"], "#7fbf7a", 150)}
{leaf_pattern("leafD", 128, "#102417", ["#17321f", "#0b1a10", "#1d3d27"], "#284a30", 110)}
<linearGradient id="inside" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1519"/><stop offset=".45" stop-color="#1a2025"/><stop offset=".72" stop-color="#23292d"/><stop offset=".9" stop-color="#3c3e3a"/><stop offset="1" stop-color="#524f45"/></linearGradient>
<linearGradient id="wallshade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".55" stop-color="#000" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity=".62"/></linearGradient>
<linearGradient id="wallside" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".08" stop-color="#000" stop-opacity="0"/><stop offset=".92" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>
<radialGradient id="ballshade" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#d8ffd0" stop-opacity=".2"/><stop offset=".5" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient>
<linearGradient id="brassV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1d58c"/><stop offset=".4" stop-color="#c79a45"/><stop offset=".75" stop-color="#8d6626"/><stop offset="1" stop-color="#c9a052"/></linearGradient>
<linearGradient id="brassH" x1="0" x2="1"><stop offset="0" stop-color="#7d5a20"/><stop offset=".35" stop-color="#e9c877"/><stop offset=".7" stop-color="#b98c3c"/><stop offset="1" stop-color="#6e4f1c"/></linearGradient>
<radialGradient id="lamp"><stop offset="0" stop-color="#fff0bf" stop-opacity=".8"/><stop offset=".3" stop-color="#ffd27a" stop-opacity=".38"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
<radialGradient id="far"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".95"/><stop offset=".4" stop-color="#ffc864" stop-opacity=".35"/><stop offset="1" stop-color="#ffc864" stop-opacity="0"/></radialGradient>
<linearGradient id="path" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1a16"/><stop offset="1" stop-color="#5a5143"/></linearGradient>
<linearGradient id="moon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8f0ff" stop-opacity=".30"/><stop offset=".2" stop-color="#d8f0ff" stop-opacity="0"/></linearGradient>
<filter id="b6"><feGaussianBlur stdDeviation="7"/></filter><filter id="b18"><feGaussianBlur stdDeviation="18"/></filter>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .45  0 0 0 0 .35  0 0 0 .13 0"/><feComposite in2="SourceGraphic" operator="in"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode/></feMerge></filter>
<clipPath id="archclip"><path d="{arch}"/></clipPath>
<clipPath id="hedgeclip"><path d="{HEDGE}"/></clipPath>
<clipPath id="stage"><rect x="811" y="965" width="1377" height="609" rx="22"/></clipPath>
</defs>
<!-- the stage, emptied -->
<rect x="811" y="965" width="1377" height="609" rx="22" fill="url(#inside)"/>
<g clip-path="url(#stage)">
<ellipse cx="1500" cy="1560" rx="620" ry="70" fill="#ffd98a" opacity=".10" filter="url(#b18)"/>
<g filter="url(#grain)">
<!-- shadow on the floor -->
<ellipse cx="1500" cy="{BASE + 34}" rx="600" ry="20" fill="#000" opacity=".55" filter="url(#b6)"/>
<!-- the topiary balls at each end -->
{ball(1014)}{ball(1986)}
<!-- the hedge wall -->
<path d="{HEDGE}" fill="url(#leaf)"/>
<g clip-path="url(#hedgeclip)">
<rect x="{X0}" y="{TOP - 40}" width="{X1 - X0}" height="{BASE - TOP + 40}" fill="url(#wallshade)"/>
<rect x="{X0}" y="{TOP - 40}" width="{X1 - X0}" height="{BASE - TOP + 40}" fill="url(#wallside)"/>
<rect x="{X0}" y="{TOP - 40}" width="{X1 - X0}" height="{BASE - TOP + 40}" fill="url(#moon)"/>
</g>
<!-- the way in: an arch cut through the hedge, a path running into the dark, a light far inside -->
<path d="{arch}" fill="#04080a"/>
<g clip-path="url(#archclip)">
  <path d="M{AX - AW / 2} {BASE}L{AX - 26} 1398h52L{AX + AW / 2} {BASE}Z" fill="url(#path)"/>
  <path d="M{AX - AW / 2} {BASE}L{AX - 26} 1398V1300L{AX - AW / 2} 1210Z" fill="url(#leafD)"/>
  <path d="M{AX + AW / 2} {BASE}L{AX + 26} 1398V1300L{AX + AW / 2} 1210Z" fill="url(#leafD)"/>
  <path d="M{AX - AW / 2} {BASE}L{AX - 26} 1398V1300L{AX - AW / 2} 1210Z" fill="#000" opacity=".35"/>
  <rect x="{AX - 26}" y="1300" width="52" height="98" fill="#060b0c"/>
  <circle cx="{AX}" cy="1372" r="74" fill="url(#far)"/>
  <rect x="{AX - 5}" y="1362" width="10" height="14" rx="2" fill="#fff2c4"/>
</g>
<path d="{arch}" fill="none" stroke="#0a1a10" stroke-width="10" opacity=".8"/>
<path d="M{AX - AW / 2 - 4} {SPRING}a{AW / 2 + 4} {AW / 2 + 4} 0 0 1 {AW + 8} 0" fill="none" stroke="#a9dba0" stroke-width="4" opacity=".35"/>
<!-- the name, in brass -->
<rect x="{AX - 214}" y="1172" width="428" height="58" rx="8" fill="url(#brassV)" stroke="#4c3812" stroke-width="3"/>
<rect x="{AX - 204}" y="1180" width="408" height="42" rx="4" fill="#16302d" stroke="#0e201e" stroke-width="2"/>
<text x="{AX}" y="1212" text-anchor="middle" font-family="DejaVu Serif,Georgia,serif" font-weight="700" font-size="29" letter-spacing="7" fill="#f1d58c">THE LABYRINTH</text>
<!-- the plinth it stands on -->
<rect x="910" y="{BASE}" width="1180" height="16" fill="url(#brassV)" stroke="#4c3812" stroke-width="2"/>
<rect x="930" y="{BASE + 16}" width="1140" height="12" fill="#2f4a44"/>
<rect x="890" y="{BASE + 28}" width="1220" height="20" rx="3" fill="url(#brassV)" stroke="#4c3812" stroke-width="2"/>
<!-- a lantern either side of the way in -->
{lantern(1318)}{lantern(1682)}
</g>
</g>
</svg>'''
open('art.html', 'w').write('<body style="margin:0;background:transparent">' + o)
print(len(o))
