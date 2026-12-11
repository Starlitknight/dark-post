# Dark Post · Game 6, Dragon Hoard: builds public/hoard/ from tools/hoard/src. Run from the repo root: python3 tools/hoard/build.py
# The art, fonts and rules.pdf in public/hoard/ are kept as they are. No inline script: the site's CSP is script-src 'self'.
# src/three.js is the rules, shared by the page (practice against bots) and the server (src/worker.js imports public/hoard/engine.js).
import pathlib, shutil
S = pathlib.Path("tools/hoard/src"); OUT = pathlib.Path("public/hoard")
fonts = "".join('@font-face{font-family:"%s";font-weight:%d;font-display:block;src:url(fonts/%s-latin-%d-normal.woff2)}' % (fam, w, slug, w)
                for fam, slug, ws in [("Alegreya Sans", "alegreya-sans", [500, 700, 800]), ("Grenze Gotisch", "grenze-gotisch", [700])] for w in ws)
(OUT / "game.css").write_text(fonts + "\n" + (S / "style.css").read_text() + "\n" + (S / "three.css").read_text())
js = "\n".join((S / f).read_text() for f in ["robber.js", "thieves.js", "icons.js", "sound.js"])
(OUT / "game.js").write_text("// Dark Post · Game 6, Dragon Hoard: the page. Practice runs here against bots; the real run asks the server for every roll.\n{\n"
    + js + "\nwindow.ICON = ICON; window.SFX = SFX; window.THIEF = THIEF;\n" + (S / "ui.js").read_text() + "\n}\n")
shutil.copy(S / "three.js", OUT / "engine.js")
print("built", OUT)
