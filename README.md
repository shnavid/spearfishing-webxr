# Spearo: Blue Water WebXR

Freedive spearfishing for Meta Quest 3 (WebXR) and desktop/mobile browsers.
Breathe up, duck-dive on one breath, stalk wary fish, shoot selectively
(size limits, bag limits, MPAs and protected species count), fight fish on
the reel, then grab, dispatch and string them.

## Play on Quest 3
1. Enable GitHub Pages for this repo (Settings -> Pages -> `main` branch, root).
   Note: this repo is private; Pages on a private repo needs a paid plan, or
   make the repo public.
2. Open the Pages URL in the Meta Quest Browser (WebXR needs HTTPS).
3. Tap **Enter VR**.

## Spots & modes
Spots: Tropical Reef, Bahamas Wall, Kelp Forest, Bluewater Kelp Paddy,
Cold Rocky Reef, The Wreck, Cave Mouth, Bridge Pilings (current), Night Dive.
Modes: Freedive, Chill, Hardcore, Real Breath, Night.

## Controls
- Quest: left stick swim, right stick turn/rise/sink, right trigger fire,
  grip reel/breathe-up, left trigger (hold) load bands / grab-dispatch-string,
  left trigger (tap, aiming at protected species) photograph, A/X dive/surface,
  B/Y reload (at surface: VR menu), stick clicks equalize/torch.
  Depth, breath and target are on your left wrist.
- Desktop: WASD + mouse drag, F/click fire, hold R reel, hold B breathe,
  V dive, hold L load bands, hold G dispatch, E equalize, H torch, P photo.
- Gamepad supported on desktop.

## Files
- `index.html` - the whole game (classic script, no build step)
- `assets/three.min.js` - three.js classic build (global `THREE`)
- `assets/*.jpg` - photographic CC0 PBR texture sets from Poly Haven
  (diffuse + OpenGL normal + roughness). CC0 1.0, no attribution required.

Dynamic resolution and a Best/Balanced quality switch keep Quest 3
standalone frame rate up; comfort options include snap/smooth turn,
vignette, seated offset and reduced bobbing.

## Graphics
- Photographic CC0 PBR textures from Poly Haven: `coast_sand_01` (seabed), `coral_ground_02` (reef rock), `teak_veneer` (speargun stock) — 2K diffuse, 1K normal/roughness, in `assets/`.
- Best quality is the default; dynamic resolution protects Quest 3 frame rate. Photo views for checking the scene up close: `?view=reef|fish|gun|surface|kelp|wreck|night`.
