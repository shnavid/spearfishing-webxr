# IWER Quest 3 emulation tests

Automated emulated-headset tests for Spearo: Blue Water WebXR.
Full rationale and coverage list: see "QA" in the repo README.

```sh
cd tests
npm install
npm run install-browser   # Playwright Chromium (once)
npm test
```

- `inject.mjs` — IWER `metaQuest3` profile, `forceInstall`,
  `stereoEnabled`; bundled and injected test-only via Playwright
  `addInitScript`. Never referenced by `index.html`.
- `run.mjs` — serves the repo root, enters VR in the emulated
  Quest 3, scripts head/controller/stick/button sequences, asserts
  through `window.__spearo`, writes eye-view screenshots +
  `results.json` to `tests/artifacts/` (gitignored).
- Env: `CHROME_PATH` for a system Chromium, `HEADFUL=1` to watch.

Run before every publish. Simulated green is not an in-headset
verdict — comfort, tracking feel, and Quest frame rate still need
the real headset.
- `SPEARO_TEST_RANGE=1-15` (then `16-30`, `31-45`) runs the suite
  in fresh-browser slices with bounded memory — the full run
  OOM-killed the emulated browser at 37–39/45 on this host
  (2027-01-01). Setup tests 2–3 always run; results land in
  `artifacts/results-<range>.json`.
- `glb-pilot.mjs` + `glb_pilot_sheet.py` — GLB custom-vs-GLB
  studio pairs and contact sheets (`artifacts/glb-pilot/`).
- `glb-probe.mjs` — GLB functional probe: adopted-by-default,
  `?glb=0` opt-out, load-failure custom fallback, hit zones,
  cetacean fluke pitch vs fish tail yaw.
