#!/usr/bin/env python3
"""Labeled before/after contact sheets from studio.mjs output.

Usage: python3 studio_sheet.py [before] [after]
Reads tests/artifacts/studio/<label>/*.png, writes sheet-*.png next
to them (in artifacts/studio/). Each cell: BEFORE left, AFTER right
(when both exist), filename label under the pair.
"""
import os, sys
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
STUDIO = os.path.join(HERE, 'artifacts', 'studio')
BEFORE = sys.argv[1] if len(sys.argv) > 1 else 'before'
AFTER = sys.argv[2] if len(sys.argv) > 2 else 'after'

CATEGORIES = [
    ('fish-side', lambda n: n.startswith('fish-') and n.endswith('-side.png'), 4),
    ('fish-front', lambda n: n.startswith('fish-') and n.endswith('-front.png'), 4),
    ('fish-top', lambda n: n.startswith('fish-') and n.endswith('-top.png'), 4),
    ('fish-head', lambda n: n.startswith('fish-') and '-head-' in n, 4),
    ('wildlife', lambda n: n.startswith('wild-'), 3),
    ('motion', lambda n: n.startswith('motion-'), 4),
    ('gear', lambda n: n.startswith('gear-'), 3),
    ('env', lambda n: n.startswith('env-'), 4),
    ('props-scale', lambda n: n.startswith('prop-') or n.startswith('scale-'), 2),
]

def load(label, name, w):
    p = os.path.join(STUDIO, label, name)
    if not os.path.exists(p):
        return None
    im = Image.open(p).convert('RGB')
    return im.resize((w, int(im.height * w / im.width)))

for cat, pred, cols in CATEGORIES:
    bdir = os.path.join(STUDIO, BEFORE)
    adir = os.path.join(STUDIO, AFTER)
    names = sorted(n for n in os.listdir(bdir) if pred(n)) if os.path.isdir(bdir) else []
    if os.path.isdir(adir):
        names = sorted(set(names) | {n for n in os.listdir(adir) if pred(n)})
    if not names:
        continue
    cell_w = 460
    pair = os.path.isdir(adir)
    cell_w_pair = cell_w * 2 + 6 if pair else cell_w
    thumb_h = int(500 * cell_w / 800)
    label_h = 22
    rows = (len(names) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * cell_w_pair + (cols + 1) * 8,
                              rows * (thumb_h + label_h) + (rows + 1) * 8),
                      (18, 22, 26))
    d = ImageDraw.Draw(sheet)
    for i, name in enumerate(names):
        cx = 8 + (i % cols) * (cell_w_pair + 8)
        cy = 8 + (i // cols) * (thumb_h + label_h + 8)
        b = load(BEFORE, name, cell_w)
        if b:
            sheet.paste(b, (cx, cy))
            d.text((cx + 4, cy + 3), 'BEFORE', fill=(255, 210, 90))
        if pair:
            a = load(AFTER, name, cell_w)
            if a:
                sheet.paste(a, (cx + cell_w + 6, cy))
                d.text((cx + cell_w + 10, cy + 3), 'AFTER', fill=(120, 255, 170))
        d.text((cx + 2, cy + thumb_h + 4), name[:-4], fill=(220, 232, 232))
    out = os.path.join(STUDIO, f'sheet-{cat}.png')
    sheet.save(out)
    print(out, sheet.size, len(names), 'assets')
