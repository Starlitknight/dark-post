"""Build the Heist practice page's script and styles into public/heist/.

The practice game is one script made of three parts (src_main.js holds the game and the screens; src_shared.js the
sound and the robber/police disguises; src_art.js the vault art), and one stylesheet. Art paths point at the files
the game already serves. Run from the repo root:  python3 tools/heist_practice/build.py
"""
import pathlib

here = pathlib.Path(__file__).parent
out = here.parent.parent / "public" / "heist"
main = (here / "src_main.js").read_text()
js = main.replace("/*@SHARED@*/", (here / "src_shared.js").read_text()).replace("  /*@ART@*/", (here / "src_art.js").read_text())
for local, served in [("art/coin.webp", "/art/props/coin.webp"), ("art/stamp-out.webp", "/art/night1/stamp-out.webp"), ("art/out-car.webp", "/art/night1/out-car.webp")]:
    js = js.replace(local, served)
assert "/*@" not in js and '"art/' not in js and "'art/" not in js
out.mkdir(exist_ok=True)
(out / "vault.js").write_text(js)
(out / "vault.css").write_text((here / "vault.css").read_text())
print("built", out / "vault.js", out / "vault.css")
