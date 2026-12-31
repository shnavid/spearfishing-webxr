# Spearo: Blue Water WebXR

Freedive spearfishing for Meta Quest 3 (WebXR) and desktop/mobile browsers.
Play it at https://shnavid.github.io/spearfishing-webxr/ — open in the
Meta Quest Browser and tap **Enter VR** (WebXR needs HTTPS; Pages provides it).

## Controls (Quest)
- Eyes ~10 cm above the water at the surface. Look where you want to go and
  push the left stick up to swim there (pitch included). Right stick
  smooth-turns by default (snap 30° comfort option) and trims rise/sink.
  Movement has water inertia: thrust vs quadratic drag, glide on release.
- Weighting & buoyancy: select body weight, lead and wetsuit thickness on
  the start screen (or re-weight in the VR surface menu: left stick up/down
  lead, right stick up/down body, left grip cycles suit). Total weight and
  neutral-buoyancy depth are shown live. Full lungs + neoprene float you at
  the surface/shallows; pressure compresses both, you pass neutral
  (~10.7 m at the default 75 kg body + 4.5 kg lead + 5 mm suit), then sink
  in freefall. Overweighting moves neutral dangerously shallow and can sink
  you at the surface; underweighting makes duck-diving/aspetto a fight.
  Breath/lung fullness shifts neutral too.
- Right trigger fire. A/X duck-dive/surface. B/Y tap reload shaft / surface
  menu. B/Y hold pause. Left stick click equalize, right stick click torch.
- Load bands: reach left hand forward, squeeze left grip on the glowing
  band ring, pull to chest; or hold left trigger.
- Attract fish: underwater away from rock, hold left grip, point left stick
  (up call/grunt, right flasher, down sanding, left chum), release to use.
- Current + hold/pull/push: per-spot current (bridge/wall strongest)
  pushes/rocks you, sways aim, burns breath. Squeeze a grip on a solid
  object only — rock, coral head, wreck rib/entrance border, rig leg/brace,
  piling, reef module, cave wall — to hold on; sand, seagrass and kelp will
  not hold you. While holding, pull your hand to your chest to drag in,
  push away to shove out, drag sideways/up — smooth, with inertia, and
  release keeps momentum. Holding beats current and shallow positive
  buoyancy for aspetto. Push-off without grabbing: either free hand opens
  flat near a solid surface; push and your body glides backward (right hand
  once the gun is released, left once the knife is sheathed).
- Left wrist: freedive watch over reef/kelp-camo wetsuit — depth, dive time,
  surface interval, max depth, water temp, breath, current/anchored state.
- Desktop: WASD + mouse, F fire, R reel, B breathe, V dive, L load bands,
  G hold solid rock/pick up (WASD+Space/C drags while holding), Y push off,
  Q attraction menu, 1-4 attraction, E equalize, H torch, P photo, Esc menu.

## Habitats & species (depth-gated, region packs never mixed)
- Tropical Patch Reef (patch_reef+seagrass/sand_flat, 6-18 m): hogfish,
  mutton, black grouper, parrotfish, grunt, yellowtail, triggerfish,
  barracuda, lionfish.
- Bahamas Wall (reef_wall, top 12 m to 60 m+): grouper, mutton, amberjack,
  hogfish, yellowtail, triggerfish, barracuda, wahoo, lionfish.
- Kelp Forest (kelp_forest+rocky_boulders, 8-16 m): calico, white seabass,
  kelp perch, sheephead, lingcod, cabezon. Cold Rocky Reef:
  rocky_boulders+cold_rocky, no caves.
- Bluewater Kelp Paddy (bluewater+kelp_paddy, no floor): mahi, yellowfin,
  wahoo, amberjack.
- Wreck / Artificial Reef (14-28 m): snapper, grouper, grunt, amberjack,
  triggerfish, mangrove, barracuda, lionfish.
- Swim-through Cave (cave+rocky_caves, enterable interior): grouper, mutton,
  grunt, hogfish, triggerfish, mangrove, lionfish + nurse shark inside.
- Bridge Pilings, Reef Flat & Seagrass, Mangrove Edge, Night Reef as in game.

## Texture credits
Fish flanks: kelp perch (Steve Lonhart / MBNMS, public domain) and
yellowtail snapper (NOAA, public domain) are cropped from verified
photographs. All other species are clean generated lateral renders, whole
head-to-tail with margin — photo cutout masking failed on camouflaged/
reflective species (barracuda, grouper, parrotfish, wahoo, calico, grunt,
mangrove, mutton sheets were regenerated; hogfish cleaned). Reef/kelp-camo
wetsuit, glove back/palm, watch strap: generated reference renders.
Seabed/reef/teak PBR: Poly Haven CC0.

## Files
- `index.html` — the whole game (classic script, no build step)
- `assets/three.min.js` — three.js classic build
- `assets/fish_*.jpg`, `assets/camo_wetsuit.jpg`, `assets/glove_*.jpg`,
  `assets/watch_camo.jpg`, `assets/*_diff/nor/rough.jpg`


## Latest: oil rig, rocks, line physics, gun + knife
- **Oil Rig spot** (`oil_rig` habitat, 18-38 m): four encrusted legs with cross-bracing, platform/derrick above, shadow pool and current. Amberjack, cubera, mangrove snapper, barracuda, triggerfish and lionfish hold on the legs; African pompano, yellowtail and wahoo orbit outside.
- **Rocks**: boulders, ledges, pinnacles, slabs and bommies in generated granite / limestone / coral-encrusted textures (`assets/rock_*.jpg`, `assets/sand_ripple.jpg`, mirror-tiled seamless), noise-displaced with caustics. Cubera, African pompano and lingcod flanks are generated lateral renders.
- **Shot fish + line**: big tuna/amberjack/cubera/wahoo run hard and far and drag diver and float. The soft nylon shooting line is a verlet rope with sag and current drift that wraps around rocks, rig legs, pilings, wreck and modules; tension and cutting risk rise with fish power and tangle. The spear is visible in flight with a motion streak and bubble wake.
- **Gun + knife**: keep the right grip squeezed to hold the speargun; release and it floats/dangles neutrally buoyant on its float line (both hands free) — a live fish can drag it away or snag it. Reach + squeeze to grab it back (desktop X). Left hand to left hip + left grip draws/sheaths the knife (desktop K); it brains fish faster and cuts tangled line.

## Latest: weighting/buoyancy, hold-pull-push, fish animation + textures
- **Weighting**: body + lead + wetsuit selection with live total and
  neutral depth; Boyle-compressed lungs/neoprene, seawater density, lead
  91% effective in water, integrated with inertia/quadratic drag and
  surface float height. Auto-weight button targets neutral at ~10 m.
- **Hands**: solid-only holding (no sand/seagrass/kelp), arm-spring
  pull/push/drag with inertia and momentum on release, open-palm push-off
  with either free hand, hand opens flat on approach to a solid surface.
- **Fish animation**: breathing mouth + operculum pumping (rate/depth by
  species, stress, speed, fighting, feeding), speed-driven tail beat and
  body bend, pectoral sculling/folding, dorsal/anal undulation, per-species
  swim styles (carangiform pelagics with burst-and-glide, labriform reef
  fish, anguilliform lingcod/cabezon, lionfish hover) — all in the vertex
  shader, no extra draw calls.
- **Fish textures**: every flank sheet QA'd; barracuda, grouper, parrotfish,
  mutton snapper, wahoo, calico, French grunt and mangrove snapper
  regenerated as clean lateral renders; hogfish stray fin removed.

## Latest: shot placement + wildlife
- **Hit zones**: brain sphere behind/above the eye and anterior spine
  stone the fish (rigid flex, colour flash, quiver, limp roll/sink, +50%
  pay bonus; shallow spine hits can revive). Mid-spine paralysis, core
  above the lateral line (best hold), gill/heart bleed-out, soft-tissue
  tear-out with wound shredding, escaped wounded fish, dropped sinking
  shaft on slack line (reel to recover), peduncle bony-wrist hold,
  penetration/angle gating, grouper skull deflection, tuna pass-through
  gate, soft-flesh species tear fast.
- **Wildlife mode** (pre-game selectable): guaranteed porpoising dolphins
  with echolocation clicks, orca pod with calf, humpback whale, reef
  shark; rare/natural on pelagic spots otherwise. Shooting a whale/orca/
  big shark drags you and rips the gun away unless you let go instantly,
  plus heavy fine. Shark depredation: threat display, then snatch —
  lose the fish and possibly the spear.
- **Individual variation**: 3 tint variants per species plus per-fish
  tint/roughness/fin colour, juvenile vs adult proportions/coloration.
