"""Proof that a subset font draws the store's own text exactly as the full font does (2026-12-24, store-speed thread).

For every Arabic, Urdu and English string in client/src and shared, each pair (full font, subset font) is shaped with HarfBuzz;
the glyph names, advances and offsets must be identical, and no glyph may be .notdef (a missing letter).
  python3 -I scripts/fonts/check_subset.py <full-fonts-dir> <subset-fonts-dir>
Needs fonttools, brotli and uharfbuzz (pip). Not run in CI: the subset files are committed, and this is the check made when they are made.
"""
import glob, io, re, sys
from pathlib import Path
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen

root = Path(__file__).resolve().parents[2]
full_dir, sub_dir = Path(sys.argv[1]), Path(sys.argv[2])

def strings():
    out = set()
    for f in glob.glob(str(root / "client/src/**/*.ts*"), recursive=True) + glob.glob(str(root / "shared/**/*.ts"), recursive=True):
        if ".test." in f: continue
        for s in re.findall(r'"((?:[^"\\\n]|\\.){2,})"|`([^`]{2,})`', open(f, encoding="utf8").read()):
            text = (s[0] or s[1]).replace("\\n", " ")
            text = re.sub(r"\$\{[^}]*\}", " 12 ", text)
            if text.strip(): out.add(text)
    return sorted(out)

def load(path, wght=None):
    t = TTFont(path); t.flavor = None; b = io.BytesIO(); t.save(b)
    font = hb.Font(hb.Face(b.getvalue()))
    if wght: font.set_variations({"wght": wght})
    # a glyph is named by its drawing, not its name: the subsetter may rename glyphs, and the same drawing is the same letter on screen
    glyphs = t.getGlyphSet(); order = t.getGlyphOrder(); drawn = []
    for name in order:
        pen = DecomposingRecordingPen(glyphs); glyphs[name].draw(pen); drawn.append("notdef" if name == ".notdef" else hash(tuple((op, tuple(map(tuple, args))) for op, args in pen.value)))
    return font, drawn, t.getBestCmap()

def shape(loaded, text):
    font, order, _ = loaded
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties(); hb.shape(font, buf, {})
    return [(order[i.codepoint], p.x_advance, p.x_offset, p.y_offset) for i, p in zip(buf.glyph_infos, buf.glyph_positions)]

texts = strings()
failures = 0; checked = 0
for sub in sorted(sub_dir.glob("*.woff2")):
    full = full_dir / sub.name
    if not full.exists(): continue   # a file this cut leaves whole (Noto Nastaliq Urdu)
    for wght in ([600, 800] if "alexandria" in sub.name else [None]):
        a, b = load(full, wght), load(sub, wght)
        sub_cmap = b[2]
        for text in texts:
            covered = "".join(ch for ch in text if ord(ch) in sub_cmap)   # the browser gives this file only the letters in its range
            if not covered.strip(): continue
            checked += 1
            x, y = shape(a, covered), shape(b, covered)
            if x != y or any(g[0] == "notdef" for g in y):
                failures += 1
                if failures <= 10: print("DIFFERS", sub.name, wght, repr(covered[:60]))
print(f"{len(texts)} strings, {checked} shapings compared, {failures} different")
sys.exit(1 if failures else 0)
