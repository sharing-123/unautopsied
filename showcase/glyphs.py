"""Turns the digits of Marcellus into outlines that the page can extrude. Needs fonttools and the TTF."""

import json
import sys
from itertools import pairwise
from pathlib import Path

from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont

font = TTFont(sys.argv[1])
glyphs, names, scale = font.getGlyphSet(), font.getBestCmap(), 1 / font["head"].unitsPerEm
out = {}
for char in "0123456789.,%x×":
    pen = DecomposingRecordingPen(glyphs)
    glyphs[names[ord(char)]].draw(pen)
    value = []
    for op, args in pen.value:  # a TrueType curve may leave out the points between its handles
        if op == "qCurveTo" and len(args) > 2:
            for a, b in pairwise(args[:-1]):
                value.append((op, (a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2))))
            args = args[-2:]
        value.append((op, args))
    steps = [[op[0], *[round(v * scale, 4) for p in args if p for v in p]] for op, args in value if op != "endPath"]
    out[char] = {"w": round(glyphs[names[ord(char)]].width * scale, 4), "d": steps}
Path("docs/glyphs.json").write_text(json.dumps(out, separators=(",", ":")), encoding="utf8")
print({op[0] for g in out.values() for op in g["d"]}, len(out))
