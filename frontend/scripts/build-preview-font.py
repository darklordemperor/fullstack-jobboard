"""Builds assets/NotoSansThai-Preview-*.ttf for the share picture (src/app/jobs/[id]/opengraph-image.tsx).

The picture tool cannot place Thai marks above each other. This adds one ready-made shape
per combination, positioned by HarfBuzz, under a private character code, and lists the codes
in assets/thaiPreviewShapes.json. Only needed again if the font changes:

    pip install fonttools brotli uharfbuzz
    python scripts/build-preview-font.py <thai.woff2> <latin.woff2>

Both inputs are the Noto Sans Thai files that `next build` puts in .next/static/media.
"""
import io
import json
import sys
from itertools import product

import uharfbuzz as hb
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

VOWELS = "\u0e31\u0e34\u0e35\u0e36\u0e37\u0e47"
TONES = "\u0e48\u0e49\u0e4a\u0e4b\u0e4c"
SARA_AM = "\u0e33"
PRIVATE_CODES = 0xE000
PLAIN, TALL = "\u0e01", "\u0e1b\u0e1d\u0e1f\u0e2c"


def bold(source):
    font = instantiateVariableFont(TTFont(source), {"wght": 700})
    font.flavor = None
    return font


def add_thai_marks(font):
    data = io.BytesIO()
    font.save(data)
    shaper = hb.Font(hb.Face(data.getvalue()))
    names, cmap = font.getGlyphOrder()[:], font.getBestCmap()
    glyphs, metrics = font["glyf"], font["hmtx"]

    marks = [a + b for a, b in product(VOWELS, TONES)] + [a + SARA_AM for a in TONES[:4]]
    single = [*VOWELS, *TONES]
    clusters = [(PLAIN, mark) for mark in marks] + [(base, mark) for base in TALL for mark in marks + single]
    shapes = {}
    for number, (base, mark) in enumerate(clusters):
        buffer = hb.Buffer()
        buffer.add_str(base + mark)
        buffer.guess_segment_properties()
        hb.shape(shaper, buffer)
        # Marks on ordinary letters are shared; tall letters need their own shape.
        shared, start, x, pen = base == PLAIN, metrics[cmap[ord(base)]][0], 0, TTGlyphPen(glyphs)
        origin = start if shared else 0
        for info, place in zip(buffer.glyph_infos, buffer.glyph_positions):
            name = names[info.codepoint]
            if not (shared and name == cmap[ord(base)]):
                pen.addComponent(name, (1, 0, 0, 1, x + place.x_offset - origin, place.y_offset))
            x += place.x_advance
        added = f"cluster{number}"
        glyphs[added] = pen.glyph()
        glyphs[added].recalcBounds(glyphs)
        metrics[added] = (x - origin, glyphs[added].xMin)
        shapes[mark if shared else base + mark] = chr(PRIVATE_CODES + number)
    font.setGlyphOrder(names + [f"cluster{number}" for number in range(len(clusters))])
    for table in font["cmap"].tables:
        table.cmap.update({ord(code): f"cluster{number}" for number, code in enumerate(shapes.values())})

    # HarfBuzz placed everything, so the original layout tables are no longer needed.
    for table in ("GSUB", "GPOS", "GDEF"):
        del font[table]
    return shapes


thai, latin = bold(sys.argv[1]), bold(sys.argv[2])
shapes = add_thai_marks(thai)
with open("assets/thaiPreviewShapes.json", "w", encoding="ascii", newline="\n") as file:
    json.dump(shapes, file, indent=2)
    file.write("\n")
thai.save("assets/NotoSansThai-Preview-Thai.ttf")
latin.save("assets/NotoSansThai-Preview-Latin.ttf")
