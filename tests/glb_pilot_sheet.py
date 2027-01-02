#!/usr/bin/env python3
"""Labeled contact sheets for the GLB pilot (tests/glb-pilot.mjs output).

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
SPECIES = ["grouper", "barracuda", "lionfish", "parrot", "tuna", "cero"]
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


for sp in SPECIES:
    sheet([f"{sp}-{v}" for v in VIEWS], 2, f"sheet-{sp}.png")
sheet([f"{sp}-side" for sp in SPECIES], 2, "sheet-overview.png")
sheet([f"{sp}-motion-1" for sp in SPECIES], 2, "sheet-motion.png")
sheet(["ingame-lineup", "ingame-grouper", "ingame-tuna"], 1,
      "sheet-ingame.png", cell_w=900)
