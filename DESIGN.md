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

## Standing rules for future passes

- Keep comments/docs accurate as code changes; record owner verdicts
  here chronologically.
- Sync every accepted build to GitHub Pages and verify it is serving
  the new build; the Muse share link can lag.
- In-headset checks are the owner's; report simulated verification as
  such, never as a headset verdict.
