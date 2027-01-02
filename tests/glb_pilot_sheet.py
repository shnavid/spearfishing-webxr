#!/usr/bin/env python3
"""Labeled contact sheets for the GLB studio (tests/glb-pilot.mjs).

  python3 glb_pilot_sheet.py
  -> tests/artifacts/glb-pilot/sheet-<species>.png  (all angles/motion)
  -> tests/artifacts/glb-pilot/sheet-overview.png   (side views, all six)
  -> tests/artifacts/glb-pilot/sheet-ingame.png
Each frame already carries its in-page label (TOP custom / BOTTOM GLB);
the sheet adds the filename under each cell.
"""
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "artifacts", "glb-pilot")
GROUPS = {
    "adopted": ["grouper", "barracuda", "parrot", "tuna", "cero",
                "yellowtail", "nurse"],
    "hunt": ["mahi", "snapper", "anchovy", "blackseabass", "halibut"],
    "alias": ["ca_barracuda", "king", "gag", "redgrouper",
              "mangrove", "cubera", "tautog", "calico"],
    "variants": ["lionfish-vinish", "lionfish-polyy", "tuna-mint"],
    "wildlife": ["shark", "ray", "orca", "whale", "whale-sealife",
                 "turtle", "turtle-sealife", "dolphin"],
}
PAIRS = [p for g in GROUPS.values() for p in g]
VIEWS = ["side", "front", "top", "head-closed", "head-open",
         "motion-0", "motion-1", "motion-2"]


def sheet(cells, cols, out_name, cell_w=640):
    imgs = []
    for name in cells:
        p = os.path.join(OUT, name + ".png")
        if not os.path.exists(p):
            print("missing", p)
            continue
        im = Image.open(p).convert("RGB")
        h = int(im.height * cell_w / im.width)
        imgs.append((name, im.resize((cell_w, h))))
    if not imgs:
        return
    rows = (len(imgs) + cols - 1) // cols
    cell_h = max(im.height for _, im in imgs) + 22
    canvas = Image.new("RGB", (cols * cell_w, rows * cell_h), (18, 22, 26))
    d = ImageDraw.Draw(canvas)
    for i, (name, im) in enumerate(imgs):
        x, y = (i % cols) * cell_w, (i // cols) * cell_h
        canvas.paste(im, (x, y))
        d.text((x + 8, y + im.height + 4), name, fill=(220, 235, 240))
    canvas.save(os.path.join(OUT, out_name))
    print(out_name, canvas.size)


for pair in PAIRS:
    sheet([f"{pair}-{v}" for v in VIEWS], 2, f"sheet-{pair}.png")
for group, pairs in GROUPS.items():
    sheet([f"{p}-side" for p in pairs], 2, f"sheet-{group}.png")
    sheet([f"{p}-motion-1" for p in pairs], 2, f"sheet-{group}-motion.png")
sheet(["ingame-lineup", "ingame-yellowtail", "ingame-nurse"], 1,
      "sheet-ingame.png", cell_w=900)
