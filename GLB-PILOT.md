# GLB mesh pilot — side-by-side comparison (2027-01-01)

Owner ask: pilot downloaded GLB meshes for a few species, keep our
generated images for texture mapping, compare side by side before
committing. **Nothing is replaced in game.** The pilot sits behind a
default-off flag so the owner can A/B in-headset and decide per
species:

- `?glb=1` — all six pilot species use GLB meshes in normal play
  (or `?glb=grouper,tuna` for a subset)
- `?view=glbpilot` — comparison lineup in the reef (top row custom,
  bottom row GLB); `&sp=grouper` for one pair close

Default (no flag): zero GLB fetches, gameplay unchanged.

## Sources and licensing

Six models from the vinish.dev sea-fish pack, **CC BY 4.0**, no
login, each file carrying its credit in glTF `asset.copyright`
(kept in the processed files; full record + source SHA-256 in
`CREDITS.md`, credit also in the in-game menu):

| Game species | Model | Note |
|---|---|---|
| Black grouper | Grouper | direct match |
| Great barracuda | Barracuda | direct match |
| Lionfish | Lionfish | direct match |
| Rainbow parrotfish | Parrotfish | direct match |
| Yellowfin tuna | Bluefin Tuna | species mismatch (shape/finlets close; yellow 2nd dorsal/anal actually reads yellowfin) |
| Cero mackerel | Atlantic Mackerel | species mismatch (slimmer; our cero spots/stripe re-skin it) |

Polyy.AI CC0 itch packs were checked and not used for this pilot:
the free static pack is an 84 MB bundle of 85–170k-triangle meshes
(yellowtail snapper and great white included), i.e. 20–40× the
Quest budget before decimation, and only two roster overlaps. It
remains a candidate for yellowtail snapper if the owner wants a
second pilot. Sketchfab was not needed.

## Pipeline (`tools/glb-pilot/process.mjs`)

1. Download GLB (311–390 KB, 11.3–13.1k tris each).
2. Decimate with meshoptimizer simplify (ratio 0.30, error 0.004,
   lockBorder) → **4.1–4.6k tris**, in line with the custom fish
   (3.7–4.2k).
3. Normalize into game unit space: head +X, snout x = 0.512, tail
   tip at the species' `totalLen`, body axis y = 0. So `sizeCm`
   stays total length and the analytic hit zones / brain-spine
   stoning / spook / legality code sees the identical fish.
4. Strip embedded textures; regenerate flank UVs from body position
   (u tail→snout, v belly→back against the species depth profile).
   Runtime re-skins with **our** generated flank/top/bottom/head
   sheets through the same triplanar body shader as the custom
   fish — their original UVs would scramble our art.
5. Drop Swim/Idle clips; the game's bend/jaw/gill vertex shader and
   `beatPhase` drive the model, with Tail_1/Tail_2 sharing the tail
   beat and Fin_L/Fin_R sculling from the same pec phase as the
   custom fin shader. Fin membranes get the custom ray texture
   (planar UVs generated at load) and their flat model colours are
   pulled toward grey; eye/iris spheres are shrunk and seated.
6. Result: `assets/glb/<species>.glb`, 120–143 KB each, 776 KB
   total, fetched only when the flag is on; geometry shared across
   clones of a species.

Gotcha worth recording: gltf-transform `prune` deletes the
regenerated UVs as "unused" because the stripped file has no
material texture — first studio pass rendered washed-out fish
sampling one texel. Fixed with `prune({keepAttributes:true})` and
caught by screenshot, not by stats.

## Numbers

| Species | Source tris / KB | Pilot tris / KB | Custom tris / draws | GLB draws |
|---|---:|---:|---:|---:|
| grouper | 11,344 / 347 | 4,076 / 120 | 3,724 / 10 | 12 |
| barracuda | 11,912 / 359 | 4,560 / 131 | 4,018 / 22 | 12 |
| lionfish | 11,928 / 381 | 4,622 / 140 | 4,216 / 10 | 16 |
| parrot | 11,664 / 347 | 4,484 / 122 | 4,232 / 12 | 14 |
| tuna | 13,050 / 369 | 4,568 / 133 | 4,100 / 10 | 13 |
| cero | 11,920 / 355 | 4,492 / 123 | 4,218 / 22 | 12 |

Draw calls are per fish (meshes in the group). FPS impact estimate:
per pilot fish roughly +400 tris (+10%) and −10…+6 draws vs custom.
Even with ~10 pilot fish on screen that is ~+4k tris/frame/eye —
negligible next to terrain/scatter; the real cost is the one-time
776 KB download + parse when the flag is on. Quest frame rate
remains an in-headset verdict, as always; SwiftShader timings are
not evidence.

## Sheets

`tests/glb-pilot.mjs` (studio stage, deterministic frames) +
`tests/glb_pilot_sheet.py` → `tests/artifacts/glb-pilot/`:
`sheet-overview.png` (side, all six), `sheet-<species>.png`
(side / 3-4 front / top / head mouth closed+open / three swim
phases), `sheet-motion.png`, `sheet-ingame.png` (reef lineup +
pairs). Every frame: **top = custom, bottom = GLB**, same total
length.

## Per-species verdict (recommendation, owner decides)

- **Barracuda — adopt GLB.** Clearly better: correct separated
  dorsals, forked tail, underbite head; custom fins are oversized
  sails. Our bars/spots land correctly.
- **Tuna — adopt GLB.** Torpedo body, crescent tail, finlets and
  keel read far better than the custom blimp + sail fins. Caveat:
  bluefin proportions (deeper, shorter pectorals than yellowfin);
  the yellow second dorsal/anal from the model happens to sell
  yellowfin. If species purity matters, keep custom.
- **Cero — adopt GLB, with the mismatch noted.** Fin planforms and
  finlets are right and our bronze spots/gold stripe land well;
  body is a touch deep/blunt-headed for cero. Still a clear win
  over the custom sail fins.
- **Parrot — adopt GLB.** Beak, lyre tail and body depth are
  right; scale pattern lands. Model dorsal/anal edge colour
  (pink) is muted by the grey pull + ray texture but still the
  weakest part.
- **Grouper — toss-up, lean GLB.** GLB head/body/blotches are
  better and the tail is properly rounded; fins are solid paddles
  (ray texture helps, still thick) and pectorals are tiny. Custom
  has better fin membranes but a boxy head and huge sails.
- **Lionfish — keep custom for now.** GLB dorsal spines and body
  stripes are excellent, but the pectoral fans and soft fins are
  large solid pale paddles — the exact "plastic sail" defect the
  studio review removed from custom fins. Revisit if fin material
  work (alpha-faded banded membrane) is done.

Common GLB residuals: faint chunk seams where Tail_1/Tail_2 meet
the body (normal discontinuity), mouth is a modelled slit rather
than our jawline+cavity (jaw shader still opens it), no operculum
flare geometry (gill prim + shader carry it), eyes still slightly
proud. None affect hit zones/spook/stoning, which are analytic.

## If adopted

Flip the default per species (one-line change in `GLB_PILOT_ON`
seeding), keep the flag as an opt-out, and extend the pipeline to
more species only where a CC0/CC-BY model actually overlaps the
roster — coverage will stay partial, so the custom loft remains
the fallback for the other ~36 species.

## Verification (2027-01-01)

- Studio matrix above: all six pairs, side/front/top/head/motion,
  plus in-game lineup — inspected frame by frame.
- Functional probe (desktop, `?glb=1`): all six GLB fish attach,
  Tail_2 rotates with the beat, Fin_L/Fin_R present, analytic hit
  zones classify core/paralysis and brain (stoning) on the GLB
  fish exactly as custom; default page makes **zero** `.glb`
  fetches; no page errors.
- IWER Quest 3 suite: three runs reached 37–39/45 with every
  executed assertion passing except one flaky discharge-spook
  count (1/1 fish in radius); the emulated browser was then
  killed by cell memory pressure during the long menu-triggers
  test each time (crash point varied: tests 38/43/43), so the
  final menu-laser/lazy-follow/opacity/illegal-trigger/exit
  tests did not execute in this environment. Those paths were
  verified by targeted desktop probe instead (menu opens paused
  with breath frozen, opacity row cycles 1 → 0.85, trigger fires
  from an illegal/MPA state). Menu code was not touched by this
  pilot; a clean 45/45 still needs a cell that can hold the
  SwiftShader browser for the full ~25 min.
