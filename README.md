# Spearo: Blue Water WebXR

Freedive spearfishing for Meta Quest 3 (WebXR) and desktop/mobile browsers.
Play it at https://shnavid.github.io/spearfishing-webxr/ — open in the
Meta Quest Browser and tap **Enter VR** (WebXR needs HTTPS; Pages provides it).

## Controls (Quest)
- Eyes ~10 cm above the water at the surface. Look where you want to go and
  push the left stick up to swim there (pitch included). Right stick
  smooth-turns by default (snap 30° comfort option) and trims rise/sink.
  Movement has water inertia: thrust vs quadratic drag, glide on release,
  buoyancy positive shallow / neutral mid-depth / negative deeper.
- Right trigger fire. A/X duck-dive/surface. B/Y tap reload shaft / surface
  menu. B/Y hold pause. Left stick click equalize, right stick click torch.
- Load bands: reach left hand forward, squeeze left grip on the glowing
  band ring, pull to chest; or hold left trigger.
- Attract fish: underwater away from rock, hold left grip, point left stick
  (up call/grunt, right flasher, down sanding, left chum), release to use.
- Current + grab: per-spot current (bridge/wall strongest) pushes/rocks you,
  sways aim, burns breath. Squeeze left grip near rock/structure to anchor;
  release to let go. Same grip picks up shells/gear.
- Left wrist: freedive watch over reef/kelp-camo wetsuit — depth, dive time,
  surface interval, max depth, water temp, breath, current/anchored state.
- Desktop: WASD + mouse, F fire, R reel, B breathe, V dive, L load bands,
  G grab rock/pick up, Q attraction menu, 1-4 attraction, E equalize,
  H torch, P photo, Esc menu.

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
Fish flanks cropped/mapped from verified CC0/PD/CC-BY photos (Wikimedia
Commons): barracuda Joao D'Andretta CC BY 4.0; black grouper R Vasconcellos
CC BY 4.0; French grunt Brian Gratwicke CC BY 2.0; lingcod Will Sides
CC BY 4.0; mangrove snapper Clinton & Charles Robertson CC BY 2.0; rainbow
parrotfish Williams et al. CC BY 2.5; wahoo Bommerer CC BY 4.0; calico bass
and kelp perch Steve Lonhart/MBNMS PD; mutton and yellowtail snapper NOAA PD.
Hogfish, mahi, yellowfin, amberjack, white seabass, sheephead, lionfish,
cabezon, queen triggerfish: generated lateral renders. Reef/kelp-camo
wetsuit, glove back/palm, watch strap: generated reference renders.
Seabed/reef/teak PBR: Poly Haven CC0.

## Files
- `index.html` — the whole game (classic script, no build step)
- `assets/three.min.js` — three.js classic build
- `assets/fish_*.jpg`, `assets/camo_wetsuit.jpg`, `assets/glove_*.jpg`,
  `assets/watch_camo.jpg`, `assets/*_diff/nor/rough.jpg`
