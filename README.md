# Spearo: Blue Water WebXR

Quest 3 freedive spearfishing in one self-contained `index.html` plus
`assets/`. No build step, no modules, no server: three.js classic build
(`assets/three.min.js`, global `THREE`), generated fish/wildlife texture
sheets, PBR environment textures. Desktop mouse/keyboard and touch run
the full game as a fallback.

Live: https://shnavid.github.io/spearfishing-webxr/

## Deploy

GitHub Pages from `shnavid/spearfishing-webxr`: push to `main` and the
Pages Actions workflow publishes the repo root automatically. Verify by
fetching the Pages URL and checking for a marker string from the new
build (the Muse share link can lag older versions). The same
`index.html` + `assets/` is mirrored as a Muse web artifact; edit there
through the artifact builder, then sync the identical files to GitHub.

## Controls (owner-specified mapping)

- **Duck dive: look well down AND pull the LEFT stick down, together.**
  Nothing else submerges the eyes; at the surface you float with eyes
  ~10 cm above the water, can look down to read the floor, and the
  breath-hold starts only once you are actually under.
- Right stick: swim forward/back in the gaze direction (pitch included
  underwater, horizontal at the surface); left/right slides sideways.
- Left stick: turn (smooth; snap 30° comfort option) + lift rise/sink.
- Right trigger fire; A/X equalize; right stick click torch.
- B/Y tap full reload (auto-reload ON by default). Pause menu opens
  ONLY via the menu (≡) button or hold Y / hold B (~0.9 s) — grips
  and triggers never open it (double-squeeze/watch-gaze triggers
  removed 2027-01-02 as accidental). Grouped categories (Attract /
  Dive / Gun / Weighting / Session) with every choice shown as a
  selectable chip: point the laser at the option, pull the trigger
  (X next row, A cycles, B/Y tap closes). Includes shaft power
  (1×/1.5×/2×, default 2× — reef muzzle 60 m/s, 4 m in ~0.075 s).
  Breath frozen while open. Thumbsticks never change settings.
- Fish spook from a floating diver too (silhouette/shadow/splash,
  depth-scaled; rock LOS occlusion still applies). Rocks are
  form-shaped ellipsoid colliders matching the visual extents —
  no fish centre inside solid rock on any spot (probed); fish slide
  around structure and soft-steer off the world edge instead of
  turning in place at the horizon.
- Shooting works at the surface and any depth; legality (MPA/
  protected/undersize) is warning + catch-log readout only, never
  blocks the trigger. Slack line exerts no force until taut.
- Right grip squeeze holds the gun (it draws into the hand); release
  floats it beside you. Left grip + pull to chest loads bands (or hold
  left trigger / tap B/Y). Left hand to hip + grip draws the knife.
- Grip solid rock/coral/wreck/rig to hold/pull/push; open-palm push
  shoves off. Sand/seagrass hold nothing. Rocks are solid; caverns are
  enterable.
- Seated play always: eye height locked to the diver body, real-world
  vertical head movement ignored.

## Architecture

Single classic script; find systems by their `/* ===== name ===== */`
banners: data (SPOTS/GEARS/SPECIES/WILDLIFE_SP/SETTINGS), weighting/
buoyancy, renderer/scene, terrain & reef (analytic `terrainH` +
instanced scatter; the same analytic colliders drive hold/push-off/
body collision), fish, speargun + hands, shaft/fight, player & input,
WebXR, menu/HUD, simulation (`updateFish`, `updateShot`,
`updateTargeting`, `legality`, band loading, `animate`).

Key invariants are documented in the header comment of `index.html`
and in DESIGN.md. The expensive ones:

- Fish forward is **+X (head)**; orient `lookAt(dir)` + `rotateY(-PI/2)`.
  Texture sheets are head-right (u: tail→snout). The body-bend shader
  wave travels head→tail: `sin(uPhase + x*uWave)` — the minus sign
  reads as swimming backwards.
- WebXR needs **four controller slots** and per-frame re-derivation of
  handedness from the live session, or a controller loses its slot and
  a hand freezes/vanishes. Hand orientation comes from target-ray
  space, never grip space. Controllers are parented to `camOffset`.
- Wildlife runs through the exact fish system (hit zones, blood,
  fight, tear-out, dispatch, legality); size drives consequences.
- No modes, money, or fines: individual settings only; legality is a
  pre-shot warning in the peripheral readout.

## Assets

- Fish/wildlife multi-view sheets: `assets/fish_<id>.jpg` (flank) +
  `_top/_bottom/_head`, `assets/wild_<kind>*.jpg`, blended triplanar-
  style in the body shader (flank sides, dorsal top, belly bottom,
  head front). Source set: `~/workspace/spearo-fish-assets/` (32
  species + dolphin/orca/humpback/reef shark, generated turnaround
  views, bbox-trimmed and edge-smeared). `atlas_*.jpg` are the legacy
  UV-atlas experiment — unused; owner verdict was triplanar looks
  better in-headset.
- Painted-only kelp species (garibaldi, halfmoon, opaleye, senorita,
  anchovy, rockfish, vermilion, halibut, black seabass, horn shark)
  use the procedural `fishTex()` canvas flank.
- GLB meshes (adopted 2027-01-02, **on by default**): CC0/CC-BY
  models (vinish.dev CC BY 4.0, Polyy.AI CC0, Mint CC0) for
  grouper, barracuda, parrot, tuna, cero, yellowtail, mutton
  snapper, black seabass, halibut, California barracuda, king
  mackerel, gag, red grouper, mangrove snapper, cubera snapper,
  tautog, calico bass, reef shark, stingray, orca, humpback
  and sea turtle (22 of 42 roster slots; alias slots reuse a
  similar donor mesh with a per-species morph — snapper aliases
  slimmed with the dorsal lowered, tautog/calico deepened from
  the grouper donor; wahoo/amberjack/permit/pompano/hogfish/mahi
  were compared and rejected, custom kept) — decimated to ~4.1–5.1k tris, normalized into
  game unit space, embedded textures stripped and re-skinned with
  our sheets through the same triplanar shader; same bend/jaw
  shader and beatPhase drive the tail/fin nodes, so hit zones,
  spook, stoning and legality are unchanged. Custom mesh is built
  first and kept as the load-failure fallback. `?glb=0` opts out,
  `?glb=1` enables every candidate (incl. Polyy lionfish; custom
  lionfish stays default), `?view=glbpilot` (`&sp=grouper` for one
  pair) is the custom-vs-GLB lineup. Pipeline
  `tools/glb-pilot/process.mjs`, credits `CREDITS.md`,
  adopted/rejected table `GLB-PILOT.md`, studio harness
  `tests/glb-pilot.mjs` + `tests/glb_pilot_sheet.py`, functional
  probe `tests/glb-probe.mjs`.
- Hands: generated seamless material scans `glove_camo_tex.jpg`
  (reef-camo neoprene) and `glove_grip_tex.jpg` (stippled grip) on a
  jointed glove mesh — hands only, no arms; watch on the left cuff.
- Environment PBR (sand/reef/rock/teak) under `assets/*_diff/nor/
  rough.jpg` with procedural canvas fallbacks.

## Data locations

- `SPECIES` (42 species: size, depth, burst/spook/curiosity/flasher/
  aggression/schooling/holeUp/bottom, legality fields), `SPOTS`
  (15 spots, habitat/region/species tables), `GEARS` (pole/110/140:
  range, muzzle speed, line length), `WILDLIFE_SP`, `SETTINGS`.
- Behavior research notes: `~/workspace/spearo-fish-behavior-research.md`.

## Tuning constants worth knowing

- Shaft ballistics `shaftStep()`: quadratic drag `0.050 + 0.0009·lineOut`
  per metre, net gravity 8.6 m/s² reduced by planing while fast; line
  tension past `gear.line` metres. Aim guide integrates the same.
  Calibrated 2027-01-01 against published data (Beuchat catalogue:
  single-18mm 28–31 m/s, twin-16mm 105/115 40/42 m/s idealised; Demka
  tank tests peak ~25 m/s on a smaller setup; Andre 110 twin-5/8"
  effective 5.3 m, Evolve roller 110 6–6.5 m from tip). Model:
  reef 110 twin-16mm v0 30 → 27.1/24.4/21.9/19.5 m/s at 2/4/6/8 m,
  drop 5 cm at 6 m, travel ~24 m, effective 6–7 m. Bluewater 140
  v0 37 → 27.0 at 6 m, 21.4 at 10 m. Pole spear v0 18, 3–4 m tool.
  (Old v0 24 / drag 0.062 gave 16.2 m/s at 6 m — single-band numbers
  on a twin-band gun; owner correctly felt it short.)
- Fish startle `scareFish()`: neural delay ~0.09–0.40 s by size/wariness,
  `fleeRampRate()` + acceleration caps in `updateFish()` — no teleports.
- Breath: `SETTINGS.breathSec` (default 90) scaled by exertion/depth.
- Spookiness: `SETTINGS.spook` → `state.mode.wary`.

## QA

### IWER Quest 3 emulation tests — run before every publish

Desktop verification kept missing VR-only bugs (hand slots, reload
gesture, duck dive), so the game has an automated emulated-headset
suite in `tests/`: headless Chromium + Meta's IWER
(`metaQuest3` profile, `forceInstall`, `stereoEnabled`), injected
test-only via Playwright `addInitScript` — the emulator never loads
in production or on a real headset (a static test asserts
`index.html` contains no IWER code).

```sh
cd tests
npm install
npm run install-browser   # Playwright Chromium (once)
npm test                  # ~10-15 min under SwiftShader
```

`CHROME_PATH=/path/to/chrome npm test` uses a system Chromium
instead; `HEADFUL=1` watches it run. Results print per test;
eye-view screenshots and `results.json` land in `tests/artifacts/`
(gitignored).

Coverage: enter VR/stereo/controls panel, both hands tracking
independently (left never on gun, watch upright on left wrist),
controllers sleeping/waking in swapped order (hands must not
invert), right-grip gun draw, float vs duck dive (look-down +
left-stick-down only), strafe/turn/lift/equalize, fish head-first
cruise + turn-rate-limited approach (no flip-to-face), eye size,
notices off the aim point, shaft ballistics numbers, auto-reload,
manual reload gesture (left to tip, grip, pull to chest), solid
core hit lands, soft hit tears out and spooks wounded + neighbours,
menu/pause, hand-tracking mode switch, exit dive.

Headless SwiftShader renders ~1 fps, so between real rendered
frames (session, poses, button events, screenshots) the suite
advances game time with `__spearo.step(dt, n)`, which runs the same
systems `animate()` runs in the same order. Input still comes from
the live emulated session. What it cannot judge: comfort, real
tracking feel, Quest frame rate, in-headset looks — those remain
the owner's playtest verdicts. Simulated green ≠ headset verdict.

- Photo views: `?view=fish|newfish|newfish_top|wildlife|gun|hands|
  watch|surface|waterline|bands|blood|kelp|cave|bridge|mangrove|
  artificial|reefflat|wreck|night|attract|knife|rocks`.

### Visual QA — screenshot rubric, run before every publish

Owner directive (2027-01-01): judge the rendered game from screenshots
ourselves — quality, correctness (finger positioning!), realism —
and iterate without waiting for playtest feedback.

```sh
cd tests
node visual.mjs before            # staged matrix -> artifacts/visual-qa/before/
# ... fix defects ...
node visual.mjs after             # SAME poses -> artifacts/visual-qa/after/
python3 visual_sheet.py           # labeled before/after contact sheets
```

Matrix: hands open/palm/grip, gun side/aim, watch, fish close/hero/
lineup, wildlife close, reef/kelp/wreck/cave/night/surface/waterline
(~40 s/view under SwiftShader; pass a comma list to subset). Inspect
EVERY frame against the rubric — hands (anatomy, finger order/length,
thumb side, curl poses, watch upright, no clipping), gun (slim
profile, bands/wishbones/shaft/reel/handle, seated in hand), fish/
wildlife (solid, head-first, thin fins, eyes/mouths, species read,
scale), environments (lighting/fog/scale, no floating geometry),
menu/HUD (readability, laser, notices off aim). Score pass/fail per
item with the evidence screenshot in
`tests/artifacts/visual-qa/RUBRIC.md`; fix, re-shoot the same views,
repeat until pass or an honest residual list. Preserve BEFORE frames
before any fix; contact sheets are the owner-facing before/after.
Emulation limits: SwiftShader lighting/AA and desktop FOV differ from
Quest optics — shape/anatomy/placement/readability judge here;
comfort, tracking feel and frame rate remain in-headset verdicts.
### Studio asset review — every model isolated

```sh
cd tests
node studio.mjs before            # 375 isolated shots -> artifacts/studio/before/
# ... fix defects ...
node studio.mjs after
python3 studio_sheet.py before after   # per-category before/after sheets
```

Every asset on a neutral stage with turntable angles and a 1 m
ruler: all 42 species (side/3-4/top/head mouth closed+open),
wildlife, motion strips, true-scale lineups vs the buddy diver,
gear (hands/gun/shaft/knife/watch/float/boat/pickups), 22 instanced
env assets, kelp parts + critters, whole props. Grades and defect
lists per asset: `tests/artifacts/studio/ASSET-REPORT.md`. Fish
morphology lives in `SPECIES_MORPH` (real depth/width, fin
planforms, eye/mouth, extras); `sizeCm` is total length incl. tail.
- Probe API: `window.__spearo` exposes fishList, wildlife, shot, state,
  fire, scareFish, updateFish/updateShot/updateTargeting, legality,
  classifyHit, step, etc. for automated playtests.
- In-headset verdicts are the owner's; simulated checks do not replace
  them.
