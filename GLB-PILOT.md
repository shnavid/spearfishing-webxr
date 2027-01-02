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

---

# Adoption + species hunt (2027-01-02)

Owner: "Adopt the recommended GLBs and hunt for more species" —
barracuda, tuna, cero, parrot adopted by default, grouper (toss-up
leaning GLB) adopted too, custom lionfish kept. Hunt rules:
CC0/CC-BY only, licenses recorded, decimate to Quest budget, our
textures triplanar, same animation/hit systems, evaluate each
candidate in studio vs custom, adopt only if clearly better.

## What changed in game

- `GLB_ADOPTED` species use GLB meshes by default; `?glb=0` opts
  out (zero GLB fetches, all custom), `?glb=1` enables every
  candidate, `?glb=id,id` picks a set. `?view=glbpilot` lineup
  covers all GLB species (`&sp=<id>` one pair).
- The custom mesh is always built first and removed only when the
  GLB loads: a failed fetch leaves a visible, fully functional
  custom fish (the pilot left an invisible fish on load failure).
- Wildlife GLBs attach the same way (custom children hidden only
  on success). Cetacean flukes pitch (`rotation.z`), fish/shark/ray
  tails yaw, ray wings and turtle flippers flap from the pec phase.
- Alias reuse: California barracuda on the barracuda mesh, king
  mackerel on the Atlantic-mackerel mesh, gag/red grouper on the
  grouper mesh — own texture sheet + size per species.
- Pipeline v2 (`tools/glb-pilot/process.mjs`): axis maps for
  z+/x-/x+ sources, node-transform baking, skin/animation drop
  (premium models baked at bind pose), material-class renaming,
  optional squash toward morph proportions, planar UV mode for
  flatfish/ray/turtle, and a tail split that gives single-mesh
  models a `Tail_1` peduncle pivot. Two bugs found by screenshot:
  tail-node translation double-counted the parent pivot (detached
  tails with a gap), and orphan animation accessors bloated the
  premium files to 450–600 KB before manual cleanup (~120 KB now).

## Adopted (default)

| Slot | Source | License | Tris (custom → GLB) | Why |
|---|---|---|---|---|
| Black grouper | vinish Grouper | CC BY | — → 4,076 | pilot verdict; head/body/blotches/tail beat custom |
| Great barracuda | vinish Barracuda | CC BY | — → 4,560 | separated dorsals, forked tail, underbite |
| Rainbow parrotfish | vinish Parrotfish | CC BY | — → 4,484 | beak, lyre tail, body depth |
| Yellowfin tuna | vinish Bluefin Tuna | CC BY | — → 4,568 | torpedo body, crescent tail, finlets; beat Mint yellowfin (below) |
| Cero mackerel | vinish Atlantic Mackerel | CC BY | — → 4,492 | fin planforms/finlets, spots/stripe land |
| Yellowtail snapper | Polyy Yellowtail Snapper | CC0 | 3,798 → 4,636 (2 draws) | direct match; proper snapper head/fins vs custom sail fins; 165,598-tri source decimated clean |
| Mutton snapper | Mint Red Snapper | CC0 | 3,812 → 4,507 (2 draws) | snapper body/head/mouth clearly better; species mismatch noted, mutton sheet carries ID |
| Giant black seabass | Mint Giant Grouper | CC0 | 3,724 → 4,474 (2 draws) | deep grouper body/head vs custom blimp |
| California halibut | Polyy Flounder | CC0 | 3,704 → 4,185 (2 draws) | proper flatfish planform/fringe fins from above, the angle that matters on sand |
| California barracuda | vinish Barracuda (alias) | CC BY | — | same win as great barracuda, own sheet |
| King mackerel | vinish Atlantic Mackerel (alias) | CC BY | — | finlets/fork tail, own sheet |
| Gag grouper | vinish Grouper (alias) | CC BY | — | grouper body, own sheet |
| Red grouper | vinish Grouper (alias) | CC BY | — | grouper body, own sheet |
| Caribbean reef shark | vinish Blacktip Reef Shark | CC BY | 7,348 → 4,672 | reef-shark shape, gill slits, real tail/fins vs custom paddles |
| Southern stingray | vinish Southern Stingray | CC BY | 1,090 → 4,532 | proper disc + whip tail vs custom diamond |
| Orca | vinish premium Orca | CC BY | 4,736 → 5,144 (5 draws) | eye patch/saddle/teeth, slimmer body; fluke pitches |
| Humpback whale | vinish premium Humpback | CC BY | 5,848 → 5,131 (5 draws) | long pectorals, jaw/head; custom whale was a known residual |
| Green sea turtle | vinish premium Sea Turtle | CC BY | 4,272 → 5,138 (4 draws) | scute geometry, beak head, real flippers vs custom UFO shell |

Draw calls drop sharply where the GLB is single-mesh (2 draws vs
9–10 custom) and for premium wildlife (4–5 vs 12–26).

## Rejected (custom kept; files not shipped unless noted)

| Candidate | Source | Reason |
|---|---|---|
| Lionfish (vinish) | CC BY | pilot verdict: solid pale paddle fans; replaced as candidate by Polyy |
| Lionfish (Polyy) | CC0 | silhouette/spines clearly best of the three, but owner decision is keep custom; ships behind `?glb=lionfish` for A/B — flip `GLB_ADOPTED` to adopt |
| Mahi | Mint CC0 | too deep/disc-like even squashed (depth/len 0.61), huge dorsal sail, long pelvics; reads permit, custom sleeker |
| Anchovy (Atlantic herring) | Mint CC0 | herring body too deep, shark-like dorsal, blunt head; custom slim anchovy better |
| Nurse shark | vinish CC BY | paddle tail, tiny dorsals, slim body; custom chunkier with real barbels — not clearly better |
| Dolphin | vinish sea-life CC BY | deep body, short thin rostrum, pale paddle pecs; custom dolphin sleeker |
| Yellowfin tuna (Mint) | CC0 | true sickle fins but deep/short body, huge pec, single-mesh tail; vinish bluefin sleeker with articulated tail/pecs |
| Whale (sea-life) | vinish CC BY | thin tail stock/fluke; premium humpback better |
| Turtle (sea-life) | vinish CC BY | shell material strips to white; premium turtle better |
| Halibut (Mint), triggerfish (Mint titan), sardine (Mint), coral grouper (Mint), Atlantic cod (Mint) | CC0 | blobby/wrong-species silhouettes at raw inspection |
| Blue marlin for wahoo | vinish CC BY | bill + sail dorsal wrong for wahoo |
| Great white (Polyy, both packs) | CC0 | superb but species mismatch + 169k tris; blacktip fits reef slot |
| Amberjacks (Sketchfab CC0) | CC0 | download endpoint auth-walled without OAuth; no lawful direct route |
| Polyfork models | — | not CC0/CC-BY (no raw-asset resale terms); outside owner rule |
| Striped bass (Sketchfab) | CC BY-NC | NC outside owner rule |

## Verification (2027-01-02)

- Studio: 25 custom-vs-GLB pairs (side/front/top/head open+closed/
  swim phases) in `tests/artifacts/glb-pilot/`, contact sheets
  `sheet-adopted/hunt/alias/variants/wildlife(-motion).png` plus
  per-pair sheets; inspected frame by frame. Two harness bugs
  found and fixed en route (custom group self-add hiding every
  custom fish; showAll restoring wildlife custom children into the
  GLB row) — both would have hidden real defects.
- Functional probe `tests/glb-probe.mjs`: adopted attach by
  default with tail nodes, candidates/custom species fetch
  nothing, `?glb=0` zero fetches, aborted GLB fetch keeps visible
  custom fish, hit zones identical GLB vs custom, orca fluke
  pitches while tuna tail yaws. ALL PASS.
- IWER Quest 3 suite: **45/45 covered** in fresh-process ranges
  (`SPEARO_TEST_RANGE=1-15/16-30/31-45`, smaller viewport +
  framebuffer, gun-draw range setup) after the 2027-01-01 OOM
  kills at 37–39/45. Slice 1: 15/15. Slice 2: 12/15 first pass —
  hold-B flake, discharge-spook flake (both pass on rerun), and
  the normals test needed a signed-volume winding check because
  single-mesh GLB Skin prims carry fins (fixed, passes). Slice 3:
  C-start hook aim made robust like the solid-core test (passes),
  32–45 pass including wildlife-on-same-fish-system with GLB
  wildlife and the menu tests that OOM-killed before. Results in
  `tests/artifacts/results-*.json`.
- Residuals: GLB mouths are modelled slits (jaw shader still
  moves them), no operculum flare geometry, faint tail-split
  seams on single-mesh models, premium turtle flippers are static
  (bend shader only, no flipper nodes), orca/whale flukes small.
  Quest frame rate/comfort still need the owner's headset verdict;
  SwiftShader timings are not evidence.

---

# Alias round 2 — similar donors only (2027-01-02)

Owner compared GLB donor renders against target species images and
approved alias reuse only where the silhouette genuinely matches;
the rest stay on the custom loft. Adopted by default (own generated
sheets triplanar, same bend/jaw/hit systems, custom fallback):

| Slot | Donor mesh | Morph |
|---|---|---|
| Mangrove snapper | Mint Red Snapper (mutton donor) | slim (y×0.87, z×0.90), dorsal excess compressed ×0.50, anal ×0.70 |
| Cubera snapper | Mint Red Snapper (mutton donor) | heavier (y×0.94, z×1.04), dorsal ×0.62, anal ×0.80 |
| Tautog | vinish Grouper | deepened y×1.14, z×1.02 (blunt heavy body, rounded tail reads close) |
| Calico bass | vinish Grouper | deepened y×1.10, narrowed z×0.90 |

Morph mechanics (`GLB_ALIAS_MORPH` in index.html): model scale per
alias, with x correcting donor→alias total length (mutton deepfork
1.182 → mangrove/cubera truncate 1.118; grouper 1.118 → tautog
round 1.127) and the model shifted so the snout stays at x=0.512
for the analytic hit zones. The snapper donor is a single Skin mesh
with fins baked in, so lowering the dorsal is a vertex morph:
midline fin vertices beyond the body top/bottom line are compressed
toward it, on a geometry clone cached per alias — the shared donor
geometry is never mutated, so mutton keeps its tall spiny dorsal.
Grouper-donor aliases need scale only (articulated Tail/Fin nodes
ride along; tautog/calico pecs scull from the same beatPhase).

Explicitly rejected after side-by-side comparison (custom kept,
owner decision): wahoo (much longer, beaked jaw — stretched cero
still reads mackerel), amberjack (tuna donor too deep, crescent
tail/finlets), permit + African pompano (deep silver discs with
scythe fins; parrot donor is a beaked torpedo), hogfish (long
pointed snout + dorsal streamers absent from snapper donor), mahi
(blunt forehead + long low dorsal vs tuna torpedo). Also unchanged:
triggerfish, lionfish (custom by owner call), garibaldi/halfmoon/
opaleye, lingcod/cabezon, sheephead, white seabass, striped bass,
rockfish, grunts/perch/señorita/anchovy, horn/nurse shark, dolphin
and the remaining custom species.

Coverage after this round: 22 of 42 roster slots on GLB meshes
(14 donor files; 8 alias slots), plus reef shark/stingray/orca/
humpback/sea turtle wildlife. No new downloads, no new licenses —
donors already credited in CREDITS.md.

## Verification (alias round 2, 2027-01-02)

- Studio before/after: `tests/glb-pilot.mjs mangrove cubera tautog
  calico` — side / 3-4 front / top / head closed+open / three swim
  phases per pair (top custom, bottom GLB), sheets
  `sheet-{mangrove,cubera,tautog,calico,alias,alias-motion}.png` in
  `tests/artifacts/glb-pilot/`, inspected frame by frame. Mangrove/
  cubera dorsal visibly lower than the mutton donor's tall spiny
  dorsal and bodies slimmer; tautog deep/blunt with rounded tail;
  calico deepened and narrowed. Residuals: snapper-donor fin
  membranes carry striped sheet texture (same as mutton), grouper-
  donor dorsal/anal membranes are grey ray-textured sails, mouths
  are modelled slits moved by the jaw shader.
- Functional probe `tests/glb-probe.mjs` ALL PASS: the four aliases
  attach by default with tail nodes; wahoo/amberjack/permit/
  pompano/hogfish/mahi stay custom and fetch nothing; morph bounds
  — snout pinned at x=0.512, span within 0.01 of species totalLen,
  mangrove topY 0.227 / cubera 0.259 vs mutton donor 0.322,
  tautog height 0.436 / calico 0.420 vs grouper donor 0.382;
  `?glb=0` zero fetches; failed fetch keeps visible custom fish;
  hit zones identical GLB vs custom.
- IWER Quest 3 suite **45/45** in fresh-process ranges
  (1-15, 16-30, 31-45; setup tests 2-3 rerun per slice), including
  outward-winding/normals 65/65 with the morphed geometry live.
  Quest frame rate/comfort still need the owner's headset verdict.
