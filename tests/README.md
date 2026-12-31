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
