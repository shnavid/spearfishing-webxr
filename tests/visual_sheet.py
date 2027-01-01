#!/usr/bin/env python3
"""Labeled before/after contact sheets from visual-qa captures.

Usage: python3 tests/visual_sheet.py
Reads tests/artifacts/visual-qa/{before,after}/*.png (same staged
poses from tests/visual.mjs), writes sheet-<group>.png pairs with
BEFORE/AFTER labels per view into tests/artifacts/visual-qa/.
"""
import os
from PIL import Image, ImageDraw

QA = os.path.join(os.path.dirname(__file__), "artifacts", "visual-qa")
GROUPS = {
    "hands-gun": ["hands-open", "hands-palm", "hands-grip", "gun-side",
                  "gun-aim", "watch"],
    "fish-wildlife": ["fish-close", "fish-hero", "fish-lineup",
                      "wildlife-close", "wildlife"],
    "environments": ["reef", "kelp", "wreck", "cave", "night",
                     "surface", "waterline"],
}
W = 640  # per-frame width in sheet


def frame(path, label):
    if not os.path.exists(path):
        img = Image.new("RGB", (W, W * 9 // 16), (30, 30, 30))
    else:
        img = Image.open(path).convert("RGB")
        img = img.resize((W, int(W * img.height / img.width)))
    bar = Image.new("RGB", (W, 26), (12, 18, 22))
    d = ImageDraw.Draw(bar)
    d.text((8, 6), label, fill=(235, 245, 248))
    out = Image.new("RGB", (W, img.height + 26))
    out.paste(bar, (0, 0)); out.paste(img, (0, 26))
    return out


for group, names in GROUPS.items():
    rows = []
    for name in names:
        b = frame(os.path.join(QA, "before", name + ".png"),
                  f"BEFORE  {name}")
        a = frame(os.path.join(QA, "after", name + ".png"),
                  f"AFTER   {name}")
        row = Image.new("RGB", (W * 2 + 8, b.height), (0, 0, 0))
        row.paste(b, (0, 0)); row.paste(a, (W + 8, 0))
        rows.append(row)
    sheet = Image.new("RGB", (W * 2 + 8, sum(r.height + 6 for r in rows)))
    y = 0
    for r in rows:
        sheet.paste(r, (0, y)); y += r.height + 6
    out = os.path.join(QA, f"sheet-{group}.png")
    sheet.save(out)
    print(out, sheet.size)
