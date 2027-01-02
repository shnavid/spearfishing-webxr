# Credits

## GLB meshes (assets/glb/, adopted by default — `?glb=0` opts out)

Downloaded 2027-01-01 (pilot) and 2027-01-02 (adoption + species
hunt) from CC0/CC-BY sources only. Every model was modified the
same way: decimated to ~4.1–5.1k triangles for Quest, re-oriented
and scaled into game unit space (head +X, snout x=0.512, tail tip
at the species total length), embedded textures stripped, flank UVs
regenerated from body position, and re-skinned at runtime with our
own generated texture sheets through the triplanar body shader.
Each processed file keeps its credit in the glTF `asset.copyright`
field; credit is also in the in-game menu. Verdicts and the
adopted/rejected table: `GLB-PILOT.md`. Pipeline:
`tools/glb-pilot/process.mjs`.

### vinish.dev — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)

Sea-fish pack (https://vinish.dev/free-3d-models/sea-fish):

- "Grouper" by vinish.dev — black grouper; also gag, red
  grouper, tautog and calico bass (same mesh, their own sheets,
  per-species morph scale).
  Source: https://vinish-models.pages.dev/sea-fish/grouper.glb
  SHA-256 a85d54430c8ae2326119f7e24bf0d78ca2e94ce5bbad9820c44065706f57586c
- "Barracuda" by vinish.dev — great barracuda; also California
  barracuda (same mesh, its own sheet).
  Source: https://vinish-models.pages.dev/sea-fish/barracuda.glb
  SHA-256 c25160482989cdb7ab60122ed7e5818ee6a8945563591354df8639ebffe37bcb
- "Parrotfish" by vinish.dev — rainbow parrotfish.
  Source: https://vinish-models.pages.dev/sea-fish/parrotfish.glb
  SHA-256 94c62eed358d47c4dae62fc86bdedb429c4de05907eafc34d72393c957a38f1f
- "Bluefin Tuna" by vinish.dev — used for the yellowfin tuna
  roster slot (shape/finlets close; our yellowfin sheet on top).
  Source: https://vinish-models.pages.dev/sea-fish/bluefin-tuna.glb
  SHA-256 34e03b183986a90b30dcb942390820a9b2508737d2ceefd729ca8b8343275c45
- "Atlantic Mackerel" by vinish.dev — cero mackerel; also king
  mackerel (same mesh, its own sheet).
  Source: https://vinish-models.pages.dev/sea-fish/atlantic-mackerel.glb
  SHA-256 75b0dca4a98adfaebed123363291033356e1c32a528d0c7ecd9c9f8b31a22be6

Sharks-and-rays pack
(https://vinish.dev/free-3d-models/sharks-and-rays):

- "Blacktip Reef Shark" by vinish.dev — Caribbean reef shark slot.
  SHA-256 0b0012851e4e5f6eacd5867647e0ac0f8da57fd3fccf9511eb6f84dd4f34f34a
- "Southern Stingray" by vinish.dev — southern stingray.
  SHA-256 6052559fcba2239507f8b8e2923476ed3a3c971a60c65a4bfac9f2487e87c06f

Premium sea creatures pack
(https://vinish.dev/free-3d-models/premium-sea-creatures),
skinned/rigged sources baked at bind pose, skins/animations dropped:

- "Orca" by vinish.dev — orca (pod adults + calf share the mesh).
  SHA-256 df5625f4e5a6241058b5c7e09c2b48ef3ca6fbc4a10db8df954a6ffeb7af70f3
- "Humpback Whale" by vinish.dev — humpback whale.
  SHA-256 6aeb8e1cdb0281a598dd56dea900416cd6b308e5bec6115da4b3d6ad02b9140d
- "Sea Turtle" by vinish.dev — green sea turtle.
  SHA-256 3f6eff4cf0f5c5c532e2c23ecfef949e678007b1591dc78eeedb382bea1db518

### Polyy.AI — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/)

- "Yellowtail Snapper" by Polyy.AI
  (https://polyyai.itch.io/50-animated-fish, free static pack) —
  yellowtail snapper. Source mesh 165,598 tris before decimation.
  SHA-256 1b375eb0ebea13fcbd96ea406e5dd5342517daaf6eb263894902244ea46f6ae0
- "Flounder" by Polyy.AI (https://polyyai.itch.io/3d-fish-pack,
  low-poly pack) — California halibut slot.
  SHA-256 590263a9c88a2780b64adb1254f78a2a60d93983f94c5166d7bdc37547b204cb
- "Lionfish" by Polyy.AI (https://polyyai.itch.io/3d-fish-pack) —
  candidate only, behind `?glb=lionfish`; the custom lionfish
  stays the default per owner decision.
  SHA-256 cffee56274eaec7c3aaac8e8ed96398177fb88475ae97015c77f1256492bdf77

### Mint — CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/)

- "Red Snapper" by Mint
  (https://mint.gg/free-3d-models/red-snapper) — mutton snapper
  slot (generic snapper body plan, our mutton sheet on top); also
  mangrove and cubera snapper (same mesh, their own sheets, slim
  morph with the dorsal lowered).
  SHA-256 e8f5e1ee7dd1e79cee2c99385c58f26e24b39cc9947b593048616ad18591bf8f
- "Giant Grouper" by Mint
  (https://mint.gg/free-3d-models/giant-grouper) — giant black
  seabass slot.
  SHA-256 30779885204ab7326668b63f88d07614fc9ec1e57aae7c6521400dc4db116d0b

Rejected candidates (evaluated in studio, not shipped) are listed
with reasons in `GLB-PILOT.md`; no rejected mesh is in assets/.

## Everything else

Fish/wildlife texture sheets, environment PBR, and photo credits are
in the in-game menu ("Fish texture credits") and README.md: generated
multi-angle renders for most species, kelp perch (Steve Lonhart /
MBNMS, public domain) and yellowtail snapper (NOAA, public domain)
photo flanks, Poly Haven CC0 seabed/reef/teak PBR.
