# Design decisions & owner playtest log

Chronological record of owner asks and verdicts. Newest at the bottom.
Code comments in `index.html` carry the invariants; this file carries
the *why* and the history so future agents don't re-litigate settled
decisions. Dates are the owner's playtest/feedback dates (Dec 2026).

## Foundations

- First-person freedive spearfishing for Quest 3 (WebXR), seated play
  always assumed; virtual eye height calibrated to the waterline so
  standing/sitting never moves the eyes.
- Realism bar: top-notch graphics and species behavior; researched
  per-species behavior/habitat/depth; solid rocks/structure block
  movement, caverns stay enterable.
- Settings only at start or via the VR menu — never on thumbsticks.
  No modes: breath duration (default 90 s, exertion-scaled), fish
  spookiness, water clarity, wildlife, weighting are individual
  controls. No money/economy. No fines (see legality below).
- Auto-reload ON by default (toggleable); gun starts loaded. Manual
  reload: reach left hand to the band, grip, pull to chest; or hold
  left trigger; or tap B/Y.
- Watch on the LEFT wrist (depth, dive time, surface interval, max
  depth, temp). Left hand tracks independently, never placed on the
  gun by the game; two-hand steadying is measured, not imposed.
- Control mapping: right stick swim fwd/back (gaze) + strafe slide;
  left stick turn + lift; A = equalize (more common than torch);
  right stick click = torch.

## Fish assets: triplanar, not UV atlas

- Multi-angle generated sheets per species (side/top/bottom/head) from
  `~/workspace/spearo-fish-assets/` (32 species + dolphin/orca/
  humpback/reef shark), blended triplanar-style in the body shader.
- A baked cylindrical UV-atlas conversion (1024 albedo/512 normal/256
  roughness) was tried and the owner verdict was: fish look WORSE,
  detail lost. Decision: keep generated assets, revert mapping to
  triplanar at full flank detail. `atlas_*.jpg` remain unused legacy.
- Roster grew 34 → 42 species (cero, gag, king mackerel, nurse shark,
  permit, red grouper, striped bass, tautog) with two Northeast spots
  so region packs never mix.

## Hands regressions and fixes

- Round 2: left hand invisible / on the gun, watch wrong side, reload
  gesture broken, torch/exit unclear, speargun graphics poor.
- UV-atlas round also broke hand tracking (hands ahead of face,
  fingers pointing at the diver). Root causes: orientation derived
  from grip-space axes, flipped fallback orientation, controller slots
  freezing at stale poses. Fixes: orientation from target-ray space,
  four controller slots, handedness re-derived from the live session
  every frame, controllers parented to the eye-offset group.
- Latest verdict: **arms removed entirely — hands only.** The forearm
  locked to the hand like a stick and obstructed the view. Jointed
  glove fingers (analog trigger/grip + Quest hand-tracking joints when
  exposed), generated camo/grip material scans, watch on the left cuff.

## Wildlife = fish system; legality, not fines

- Dolphins/orcas/whales/sharks/turtle/ray are shootable through the
  exact fish system: hit zones, stoning where anatomy allows, blood,
  fight/tear-out by size, dispatch, catch log. Big animals drag the
  diver and rip the gun away if he hangs on.
- Fines removed. Pointing at an animal shows species, estimated size,
  distance, and LEGAL/ILLEGAL *here* (MPA, region, season, size, bag).
- Spear typically passes through smaller fish: line through the fish,
  shaft hangs on the far side, flopper toggled, shaft weight drags
  small fish down / big fish drag the shaft. Big groupers and sharks
  steal catches (depredation).

## Latest playtest round (2026-12-31)

Owner feedback, all addressed in this pass:

1. **Some fish swam backwards.** Root cause: body-bend shader wave
   travelled tail→head (`sin(phase − x·wave)`), so undulation read as
   reverse thrust (worst on high-amplitude swim styles); heading also
   snapped with velocity. Fix: wave sign flipped head→tail, tail
   pivot phase matched, turn-rate-limited heading slerp. All flank/
   top/bottom sheets verified head-right; model head is +X.
2. **Fish teleported metres away the instant he shot** (orcas esp.),
   always missing. Root causes: `scareFish` set flee instantly at fire
   time; wildlife circuit radius jumped `+7·flee` metres with a fast
   position lerp (metres per frame); fish velocity lerped to burst in
   ~0.3 s. Fix: neural startle delay by size/wariness, flee ramps,
   acceleration-capped velocity, circuit radius/speed scale gently.
   Shaft arrival at spearfishing range now beats the reaction.
3. **Shaft range too short / disappeared.** Was cut off at gear range
   with weak constant drop. Now full ballistics: muzzle velocity by
   gun, quadratic hydrodynamic + line drag, planing-reduced gravity
   curving the shaft down as it slows, verlet line trailing/bending
   (including when the diver floats up), line-length tension, rest on
   the floor or hanging on the line, visible reel-back on reload.
   Aim guide integrates the identical physics.
4. **Duck dive redefined:** look down AND pull LEFT stick down,
   together — the only way under. Otherwise eyes float above the
   water; looking down to observe the floor never starts the breath.
5. **Notices covered the fish.** Now rationed: small, translucent,
   lower corners of the view (DOM and VR), duplicates suppressed,
   routine chatter dropped while aiming, no toast for the legality
   readout (it is already on screen at the periphery).
6. **Arms removed, hands improved** (see Hands above).

## 2026-12-31 — IWER Quest 3 emulation tests + playtest fixes

Owner asked how the Quest version can be verified without the
headset, since desktop checks kept passing while VR bugs shipped.
Answer: Meta's IWER emulates a Quest 3 in headless Chromium.
Suite lives in `tests/` (see README QA), injected test-only, run
before every publish. First runs caught real bugs desktop never
saw:

- **Controller slot closure bug (the swapped-hands root cause):**
  `var ctrl/grip` shared across the slot loop, so every `connected`
  handler wrote its source onto the last slot; hand mapping depended
  on event order and inverted/lost hands after controllers slept
  and woke in swapped order. Fixed by capturing per slot, deriving
  mapping from per-slot connected records verified against the live
  session (slot i is NOT `inputSources[i]` — three.js assigns first
  free slot by arrival), never clearing records mid-transition.
  Regression test disconnects both controllers and reconnects right
  first.
- **Watch dial upside down** on the left wrist (numbers inverted as
  if right hand): face basis rebuilt so text-up points toward the
  fingers, normal off the back of the hand.
- **Presenting-size warnings:** dynamic resolution tried to resize
  while presenting (three.js warns/ignores); framebuffer scale now
  fixed at session start, small under software GL for emulation.
- **Fish stationary/sideways + instant flip-to-face:** cruise floor
  raised (slow species visibly travel; only true resters capped),
  velocity direction turn-rate limited, heading true angular-rate
  cap (exponential slerp snapped when error was large), curiosity
  inspection is a continuous tangential orbit instead of a
  teleporting target across the diver.
- **Zero fish landed:** tear-out model far too harsh — tension
  always climbed to line-snap while reeling. Solid zones now hold
  mechanically (flopper through-and-open), tension equilibrates
  against fish power/tangle, snap needs sustained max tension,
  tear-out is mainly soft tissue/gut/tail. Core hits land reliably.
- **Big black eye dots:** separate eye spheres were 6% of body
  length, flat black, doubling the painted eye. Now 3.2%, flattened,
  clearcoat gloss, seated flush in the texture socket. No kill-spot
  markers were ever rendered.
- **Shaft range felt like a few metres:** drag cut to real band-gun
  numbers (reef 110: ~19 m/s at 4 m, ~16.5 at 6 m, travel 20 m+),
  shaft/streak more visible in flight.
- **Post-shot spooking:** tear-out wounded fish bolts/holes up with
  long spook memory; gunshot/hit/blood/struggle scatter neighbours
  and leave lasting wariness (no curiosity inspection, wider spook
  bubble) instead of everyone calming in two seconds.

## Standing rules for future passes

- Keep comments/docs accurate as code changes; record owner verdicts
  here chronologically.
- Run the IWER suite (`cd tests && npm test`) before every publish;
  fix failures in the same pass or report blockers honestly.
- Sync every accepted build to GitHub Pages and verify it is serving
  the new build; the Muse share link can lag.
- In-headset checks are the owner's; report simulated verification as
  such, never as a headset verdict.

## 2026-12-31 (later) — live playtest round: hands, gun, fish, menu

Owner played live and dictated feedback over ~20 messages. Root
causes found and fixed in one pass:

- **Hands a terrible model:** finger order was inverted (pinky next
  to thumb), bloated sphere palm, sausage fingers, 10 cm watch puck.
  Rebuilt lofted: anatomical proportions, tapered phalanges with
  knuckle bulges, opposed thumb + thenar mound, camo back / grip
  palm, 6.5 cm watch. New asymmetric reef-camo texture (the old one
  was a mirrored kaleidoscope).
- **Speargun vaguely a speargun, huge/wide:** 8 cm extruded plank +
  fat neon bands. Rebuilt slim (4 cm max width, real teak profile,
  new laminate texture): carbon track/rail, muzzle with band slots,
  twin 16 mm latex bands + wishbones to shark-fin tabs, 7 mm shaft
  + flopper, sculpted grip, trigger mech/guard/blade, reel with
  wound line, loading butt. Gun opacity slider in menu.
- **Fish backwards/stationary, hollow, thick fins, round mouths:**
  body loft winding was inverted in BOTH fish and cetacean lofts
  (near side culled, far skin visible through the body — orcas worst).
  Fixed winding; fins thinner/translucent-edged; species mouth lines
  (orca jawline smile + teeth, no round disc), smaller seated eyes,
  mammals don't pump gills. Heading now turns at least as fast as
  velocity, spawn heading aligned, cruise floors by swim style,
  pitch capped mostly-horizontal by species/state.
- **Speared fish snapped directly away:** fight/dragged/tear-out
  replaced heading instantly. Now C-start from current heading,
  turn-rate-limited steering, acceleration-capped run speed.
- **Shooting didn't spook; wildlife behaved differently:** discharge
  scare radius/power up, longer spook memory; the separate wildlife
  circuit loop was deleted — wildlife run the exact shared fish
  steering/spook/flee/collision system, species parameters only.
  Wildlife OFF by default (orcas were the most common animal);
  rare pelagic chance only unless wildlife mode is on.
- **Collision/aggression/grab:** fish resolve solid collision like
  the diver; diver movement substepped + head sphere (no tunneling);
  triggerfish charges to a standoff arc, never face-plants the
  camera, body deepened; either grip near fish/shaft/line secures
  (hand-over-hand haul), staged landing prompts, right-grip gun draw
  disabled while a fish is on so both hands can work the fish.
- **Line physics:** slack line exerts zero force; fish runs, line
  pays out against reel drag, drag on the diver only once taut and
  proportional to tension; hard end of reel locks. Hooked fish
  works loose over time; knife cut / double B-Y release / escape
  always resolve — no soft-lock.
- **Always seated:** eye height locked to the diver body; real-world
  vertical head translation ignored entirely (IWER ±0.5 m test).
- **Menu (redesigned 2027-01-02):** opens ONLY via menu button or
  hold Y/B — both-grips double-squeeze and watch-gaze+trigger were
  removed as accidental triggers (right grip is held for the gun, so
  a left double-squeeze fired it). Grouped categories (Attract /
  Dive / Gun / Weighting / Session), every choice a selectable chip
  hit-tested in canvas space, laser pointers from both controllers,
  hover highlight, trigger select (B/Y tap-close on release),
  world-anchored lazy-follow panel, breath frozen. Shaft power
  1×/1.5×/2× (default 2×) lives in the Gun category + start screen.
- **Playtest fixes 2027-01-02:** surface silhouette/shadow/splash
  spooking (depth-scaled, LOS-gated); form-shaped ellipsoid rock
  colliders (old 0.82×-scale sphere left most of each displaced
  boulder/ledge/pinnacle non-solid, coral heads skipped for fish)
  with slide-preserving contact, substepped fish movement, target
  sanitising — no fish centre inside rock on any spot; soft edge
  steering + stuck detector (boundary retarget churn pinned fish
  turning in place at the horizon). Probe: tests/playtest-probe.mjs.
- **Surface shooting** allowed at any depth incl. floating; shaft
  air/water drag transition. **Legality never blocks the trigger**
  (MPA/protected = warning + log readout only).
- **Kelp on face:** camera-attached snag fronds removed; vegetation
  fades within arm's reach of the eyes. Holdfasts/pneumatocysts
  rescaled to real anatomy (were metre-wide olive blobs).
- **Blackout:** slow tunnel-vision fade, hold, fade in at surface
  with breath fully restored.

## 2027-01-01 — autonomous visual QA + shaft ballistics correction

Owner: use screenshots to judge quality/correctness/realism and
iterate without his feedback; report fixes with before/after.
Process now standing (README "Visual QA"): `tests/visual.mjs`
staged matrix, preserve BEFORE, rubric in
`tests/artifacts/visual-qa/RUBRIC.md`, labeled contact sheets via
`tests/visual_sheet.py`, re-shoot same poses after fixes.

First pass defects (all screenshot-evidenced): hands black paddles
with yellow skeletal stripes — root causes were loft UV v folded
(`0.5+cos/2`, flanks sampled one texel line) AND raised metacarpal
ridge meshes, and loft winding inward (near side culled, far-side
grip interior on the hand back, gun stock inside-out); fingers
long/thin. Gun reel oversized, red grip
panels, saturated bands, orange stock. Fish symmetric blimp
profile, thick peduncle, small dorsal. MPA ring read as a floating
UFO ellipse (removed; can buoys with topmarks), hard dark horizon
band (dome bottom now from spot water), oval streak clouds,
plastic-saturated sponges/fans, shiny potato rocks, white caustic
blotches, marine-snow scratches, wreck/artificial props floating
(built at initial habitat terrain height — now re-grounded on spot
change), boat a grey slab (windshield/T-top/outboard added), aim
guide dangling in photo views.

Shaft speed/distance felt short — verified against published data
and he was right: old reef 110 v0 24 m/s, drag 0.062 gave
21.1/18.6/16.2/14.1 m/s at 2/4/6/8 m (single-band numbers).
Beuchat catalogue: single-18mm 28–31 m/s, twin-16mm 105/115
40/42 m/s idealised; Demka tank peak ~25 m/s smaller setup;
Andre 110 effective 5.3 m, Evolve roller 110 6–6.5 m. Now reef
v0 30, drag 0.050 → 27.1/24.4/21.9/19.5 at 2/4/6/8 m, drop 5 cm
at 6 m, effective 6–7 m; bluewater 140 v0 37 → 27.0 at 6 m;
pole v0 18. IWER shaft assertions tightened to match.

## 2027-01-01 — asset-by-asset studio model review + surface view

Owner: isolate every 3D object (42 fish/wildlife, gear, rocks,
corals, kelp parts, props), inspect individually, improve static
models AND motion (mouth open/close, fins, dolphin nose, weird
sizes). Harness: `tests/studio.mjs` (neutral stage, turntable
angles, 1 m ruler, 375 shots/pass) + `tests/studio_sheet.py`
before/after contact sheets; grades/defects/fixes per asset in
`tests/artifacts/studio/ASSET-REPORT.md`.

Root causes found by isolation: (1) all species shared one
height/width profile scaled by type bucket — now per-species
`SPECIES_MORPH` (real depth/width, head/snout shape, tail/dorsal/
pec planforms, eye/mouth placement, beak/barbels/teeth/spines);
(2) zero-thickness sail fins — now extruded membranes with species
dorsal styles and base→edge ray texture; (3) jaw translated the
lower head while the lip tube stayed — jaw now rotates about its
joint, lip line + operculum slit carry the shader, mouth cavity
opens with breath; (4) every fish ~22% longer than its stated cm
(orca 8 m) — sizeCm is total length incl. tail; (5) wildlife fin
planform was an oval paddle, fluke span 2× real, dolphin beak a
cone — swept planforms, real depths/fluke spans, rostrum in the
loft. Env/gear: rock displacement+UVs, brain-coral grooves, table
coral scale/rim, staghorn branching, sea-rod clusters, fan lattice
texture, sponge clusters, kelp frond texture + haptera holdfast,
critter anatomy, wreck hull plates, piling bracing, artificial-reef
hole rims, mangrove clusters, boat detail+draft, torpedo float +
dive flag on pole, physical stringer under the float (did not
exist), distinct pickups, knife detail. Motion amplitudes calmed
(tail −32%, pec scull −24%, dorsal undulation −45%).

Surface view (same-day addendum): looking ahead/up the waterline
below the eyes is fine; looking down past a threshold must read
clear to the bottom with no surface plane/waves crossing the eyes.
Swell geometry damped near the eye (crests were 13 cm vs 10 cm eye
height), gaze-pitch look-down state with hysteresis
(enter fwd.y<−0.30, exit >−0.12) clips a surface disc around the
eye (radius eases 1.2 m → 15 m), above/below blend CPU-smoothed
with hysteresis so bobbing never flickers, full Snell surface
returns once duck-dived. Probe: `surfaceState`, `surfaceMat`.

## 2027-01-01 — line-of-sight occlusion (ambush from cover)

Owner: fish cannot sense a diver hidden behind rock/structure.
`losVisibility(from,to)` raycasts analytically against the same
colliders that make structure solid (rock spheres, piling/rig-leg
cylinders, wreck hull — both-endpoints-inside stays clear so the
wreck interior works, reef modules, mangrove roots) plus terrain
ridge sampling; kelp density attenuates partially. Per-fish
staggered ~5 Hz cached raycast gates the vision threat, eye
contact, buddy spook and nest defence; hearing/vibration only
registers close (1.6 m + exertion), so finning hard behind a rock
at 2 m still alerts, but a still diver behind cover at 4–5 m is
invisible and ambush works. Spook memory decays 2.2× faster while
LOS is broken. IWER test: snapper calm at 5 m behind a boulder
(flee < 0.35, vis < 0.15), spooks on emerging (flee > 0.55).

## 2027-01-01 — GLB mesh pilot (side-by-side, not committed)

Owner: download GLB meshes instead of custom where available, keep
our images for texture mapping; then: pilot a few species and compare
side by side before committing. Six vinish.dev CC BY 4.0 models
overlapping the roster (grouper, barracuda, lionfish, parrot, tuna
via bluefin mesh, cero via Atlantic mackerel mesh) were decimated
~12k → ~4.5k tris, normalized into game unit space (snout x=0.512,
tail tip at species totalLen — sizeCm, analytic hit zones, stoning,
spook, legality untouched), embedded textures stripped, flank UVs
regenerated from body position, and our generated sheets re-applied
through the same triplanar body shader. Same bend/jaw/gill shader +
beatPhase drive Tail_1/Tail_2/Fin_L/Fin_R nodes; Swim/Idle clips
dropped. Behind a default-off flag (`?glb=1`, lineup
`?view=glbpilot`): no fetches and no gameplay change unless enabled,
so the owner can A/B in-headset and decide per species. Polyy CC0
pack was not used: 84 MB itch bundle, 85–170k-tri static meshes, no
yellowtail/great-white need beyond this pilot's six. Full numbers,
sheets and per-species recommendations: GLB-PILOT.md; license record
CREDITS.md; pipeline tools/glb-pilot/process.mjs. Gotcha found by
screenshot: gltf-transform `prune` strips regenerated UVs as
"unused" when the file has no material texture — keepAttributes.

## 2027-01-02 — GLB adoption + species hunt

Owner adopted the pilot recommendations by default (barracuda,
tuna, cero, parrot, grouper too; custom lionfish kept) and asked
for a wider hunt. Sources CC0/CC-BY only: vinish.dev remaining
packs, Polyy.AI CC0 itch packs, Mint CC0 library; Sketchfab CC
downloads are auth-walled and Polyfork is not CC0/CC-BY, both
rejected on that basis. 25 custom-vs-GLB studio pairs evaluated;
adopted only if clearly better. New defaults: yellowtail snapper
(Polyy), mutton snapper (Mint red snapper), black seabass (Mint
giant grouper), halibut (Polyy flounder), reef shark / stingray /
orca / humpback / sea turtle (vinish), plus alias reuse
(California barracuda, king, gag, red grouper on adopted meshes
with their own sheets). Rejected: mahi, anchovy, nurse, dolphin,
Mint tuna, sea-life whale/turtle variants — reasons in
GLB-PILOT.md. Polyy lionfish is the best lionfish silhouette of
the three but stays behind `?glb=lionfish` per the keep-custom
decision. Runtime: custom mesh always built first, removed only
on GLB load success (pilot left invisible fish on fetch failure);
`?glb=0` opt-out with zero fetches. Pipeline v2 handles axis
maps, bind-pose bake for skinned premium models, tail split for
single-mesh models. IWER suite split into fresh-process ranges
(SPEARO_TEST_RANGE) with smaller framebuffer after repeated OOM
kills at 37-39/45; full-suite result in GLB-PILOT.md.

## 2027-01-02 — Alias round 2 (similar donors only)

Owner reviewed donor-vs-target side-by-sides and approved four more
alias slots: mangrove + cubera snapper on the mutton (Mint red
snapper) mesh with a slim morph and the tall spiny dorsal lowered
(vertex compression of midline fin excess on a cached geometry
clone; donor geometry untouched), tautog + calico bass on the
grouper mesh deepened/narrowed by model scale. Model x-scale
corrects donor→alias total length and the snout stays pinned at
x=0.512 so hit zones/stoning are unchanged. Rejected and left
custom: wahoo, amberjack, permit, African pompano, hogfish, mahi
(silhouettes too different for a texture swap) and everything else
without a close donor. 22 of 42 roster slots now GLB; no new
downloads or licenses. Table + morph numbers: GLB-PILOT.md.
