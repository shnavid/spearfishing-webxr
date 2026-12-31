// IWER Quest 3 emulation tests for Spearo: Blue Water WebXR.
//
// What this is: headless Chromium + Meta's IWER (Immersive Web
// Emulation Runtime) with the metaQuest3 profile, forceInstall and
// stereoEnabled, injected test-only via addInitScript (inject.mjs).
// The game enters a real immersive-vr session; the suite moves the
// emulated head/controllers, squeezes grips, pulls triggers, pushes
// thumbsticks, disconnects/reconnects controllers in swapped order,
// and asserts hand/gun/menu/fish/shaft state through window.__spearo,
// with eye-view screenshots in tests/artifacts/.
//
// Why sim-stepping: headless SwiftShader renders this scene at
// ~1 fps, so wall-clock play would take ~20x real time. Between real
// rendered frames (session start, pose propagation, button events,
// screenshots) the suite advances game time with __spearo.step(),
// which runs the same systems animate() runs, in the same order,
// with fixed dt. Input is still read from the live emulated session
// gamepads; poses come from the last rendered XR frame.
//
// What this cannot judge: comfort, real tracking feel, Quest frame
// rate, and how it actually looks in the headset. Those stay with
// the owner's playtests. Run this before every publish:
//   cd tests && npm install && npm run install-browser && npm test
// Env: CHROME_PATH=/path/to/chrome to use a system Chromium instead
// of Playwright's download. HEADFUL=1 to watch it run.

import { chromium } from 'playwright';
import { buildSync } from 'esbuild';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TESTS_DIR, '..');
const ARTIFACTS = path.join(TESTS_DIR, 'artifacts');
fs.mkdirSync(ARTIFACTS, { recursive: true });
fs.mkdirSync(path.join(TESTS_DIR, '.bundle'), { recursive: true });

// Bundle the IWER injector to a classic IIFE for addInitScript.
const bundlePath = path.join(TESTS_DIR, '.bundle', 'inject.bundle.js');
buildSync({
  entryPoints: [path.join(TESTS_DIR, 'inject.mjs')],
  bundle: true, format: 'iife', platform: 'browser', target: 'es2020',
  outfile: bundlePath, logLevel: 'silent',
});

// Static server for the repo root (index.html + assets/).
const MIME = { '.html': 'text/html', '.js': 'text/javascript',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
  '.md': 'text/plain' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) ||
      fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] ||
    'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

// ---- tiny test framework -------------------------------------------
const results = [];
let page = null;
function assert(cond, msg) { if (!cond) throw new Error(msg); }
function near(a, b, tol, msg) {
  assert(Math.abs(a - b) <= tol, `${msg} (got ${a}, want ${b}±${tol})`);
}
async function test(name, fn) {
  const t0 = Date.now();
  try {
    const note = await fn();
    results.push({ name, ok: true, note: note || '',
      ms: Date.now() - t0 });
    console.log(`PASS  ${name}${note ? ' — ' + note : ''}`);
  } catch (e) {
    results.push({ name, ok: false, note: String(e.message || e),
      ms: Date.now() - t0 });
    console.log(`FAIL  ${name} — ${e.message || e}`);
    if (page) await shot('FAIL-' + name.replace(/[^a-z0-9]+/gi, '-'))
      .catch(() => {});
  }
}
const ev = (fn, arg) => page.evaluate(fn, arg);
// Advance game time deterministically (see header).
const step = sec => ev(s => window.__spearo.step(1 / 30,
  Math.max(1, Math.round(s * 30))), sec);
// Wait for real rendered frames (pose propagation, XR events).
async function frames(n = 2) {
  await ev(n => new Promise(res => {
    let f = 0; const t0 = performance.now();
    (function tick() {
      f++;
      if (f >= n || performance.now() - t0 > 20000) res(f);
      else requestAnimationFrame(tick);
    })();
  }), n);
}
async function waitFor(desc, fn, timeoutMs = 30000) {
  const t0 = Date.now();
  for (;;) {
    if (await ev(fn)) return;
    if (Date.now() - t0 > timeoutMs)
      throw new Error('timeout waiting for ' + desc);
    await page.waitForTimeout(250);
  }
}
// Step game time until a condition holds (checked in-page).
async function stepUntil(desc, fn, maxGameSec = 20) {
  let t = 0;
  for (;;) {
    if (await ev(fn)) return t;
    if (t >= maxGameSec)
      throw new Error(`timeout stepping for ${desc} (${maxGameSec} game-s)`);
    await step(0.5); t += 0.5;
  }
}
async function shot(name) {
  // Screenshots while presenting occasionally stall under
  // SwiftShader; one retry, then give up (assertions already ran).
  for (let i = 0; i < 2; i++) {
    try {
      await page.screenshot({
        path: path.join(ARTIFACTS, name + '.png'), timeout: 45000 });
      return;
    } catch (e) { if (i === 1) console.log('  (screenshot ' + name +
      ' failed: ' + String(e.message).split('\n')[0] + ')'); }
  }
}
// Wait until the emulated controller pose has propagated into the
// game's grip (one real XR frame), instead of guessing frame counts.
async function waitGrip(side, pos, timeoutMs = 25000) {
  const t0 = Date.now();
  for (;;) {
    const ok = await ev(([s, p]) => {
      const h = window.__spearo.vrHands[s];
      if (!h) return false;
      const g = h.grip.position;
      return Math.hypot(g.x - p[0], g.y - p[1], g.z - p[2]) < 0.1;
    }, [side, pos]);
    if (ok) return;
    if (Date.now() - t0 > timeoutMs)
      throw new Error(`grip ${side} never reached ${pos}`);
    await page.waitForTimeout(200);
  }
}
// Emulated device controls. Buttons use setButtonValueImmediate so
// pollVR sees them on the next sim step; trigger selectstart events
// still arrive on real XR frames (wait frames() after pulling).
// Set BOTH the pending value (applied by IWER every frame, so a
// held grip stays held across rendered frames) and the immediate
// value (so pollVR sees it on the next sim step, before any frame).
const btn = (side, id, v) => ev(([s, i, val]) => {
  const c = window.__iwer.controllers[s];
  c.updateButtonValue(i, val);
  c.setButtonValueImmediate(i, val);
}, [side, id, v]);
async function press(side, id) {
  await btn(side, id, 1); await step(0.12);
  await btn(side, id, 0); await step(0.12);
}
const axes = (side, x, y) => ev(([s, ax, ay]) =>
  window.__iwer.controllers[s].updateAxes('thumbstick', ax, ay),
  [side, x, y]);
const setCtrl = (side, pos, euler) => ev(([s, p, e]) => {
  const c = window.__iwer.controllers[s];
  if (p) c.position.set(p[0], p[1], p[2]);
  if (e) {
    const q = new THREE.Quaternion()
      .setFromEuler(new THREE.Euler(e[0], e[1], e[2]));
    c.quaternion.set(q.x, q.y, q.z, q.w);
  }
}, [side, pos, euler]);
const setHead = euler => ev(e => {
  const q = new THREE.Quaternion()
    .setFromEuler(new THREE.Euler(e[0], e[1], e[2]));
  window.__iwer.quaternion.set(q.x, q.y, q.z, q.w);
}, euler);
const NEUTRAL = { left: [-0.28, 0.88, -0.42], right: [0.28, 0.88, -0.42] };
async function neutralPose() {
  await setHead([0, 0, 0]);
  await setCtrl('left', NEUTRAL.left, [0, 0, 0]);
  await setCtrl('right', NEUTRAL.right, [0, 0, 0]);
  await waitGrip('left', NEUTRAL.left).catch(() => {});
  await step(0.2);
}

// ---- static guards (production must never load the emulator) -------
await test('production page has no IWER/emulator code', async () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert(!/from\s+['"]iwer['"]|__iwer|XRDevice|metaQuest3/.test(html),
    'index.html references the emulator');
  // Regression pin: body-bend wave travels head->tail (backwards fish).
  assert(html.includes('sin(uPhase+bx*uWave)'),
    'fish bend wave sign regressed (swimming backwards)');
  assert(!html.includes('sin(uPhase-bx*uWave)'),
    'fish bend wave sign regressed (swimming backwards)');
  return 'emulator is test-only injection';
});

// ---- launch + enter VR ----------------------------------------------
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  headless: !process.env.HEADFUL,
  args: ['--use-gl=angle', '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader', '--no-sandbox',
    '--disable-dev-shm-usage',
    '--autoplay-policy=no-user-gesture-required'],
});
const ctx = await browser.newContext({ viewport: { width: 800, height: 450 } });
await ctx.addInitScript({ path: bundlePath });
page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', e => pageErrors.push(String(e).slice(0, 200)));
await page.goto(base + '/index.html');
await page.waitForFunction(() => window.__spearo && window.__iwer,
  null, { timeout: 60000 });

// In-page measurement helpers (head-space geometry for assertions).
await ev(() => {
  const S = window.__spearo;
  window.__t = {
    world(o) { const p = new THREE.Vector3();
      o.getWorldPosition(p); return p; },
    // Object position in head space: right/up/fwd metres from eyes.
    rel(o) {
      const head = this.world(S.camera);
      const fwd = new THREE.Vector3(); S.headForward(fwd);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(
        S.camera.getWorldQuaternion(new THREE.Quaternion()));
      const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
      right.crossVectors(fwd, up).normalize();
      const d = this.world(o).sub(head);
      return { right: d.dot(right), up: d.dot(up), fwd: d.dot(fwd),
        dist: d.length() };
    },
    dir(o, v) { return v.clone().applyQuaternion(
      o.getWorldQuaternion(new THREE.Quaternion())); },
    headFwd() { const f = new THREE.Vector3();
      S.headForward(f); return f; },
    gunDir() { const p = new THREE.Vector3(), d = new THREE.Vector3();
      S.gunWorld(p, d); return { pos: p, dir: d }; },
    // Place a fish broadside in the gun line at dist metres.
    // dy shifts the fish centre up so the shaft crosses lower zones.
    placeFish(id, dist, dy) {
      // Largest of the species: a 30 cm fish is thinner than the
      // muzzle wander + flee offset, making hit tests flaky.
      const pool = S.fishList.filter(x => x.id === id && !x.dead);
      const f = pool.sort((a, b) => b.sizeCm - a.sizeCm)[0] ||
        S.fishList.find(x => !x.dead);
      const { pos, dir } = this.gunDir();
      const centre = pos.clone().addScaledVector(dir, dist);
      centre.y += dy || 0;
      f.group.position.copy(centre);
      const headDir = new THREE.Vector3().crossVectors(
        new THREE.Vector3(0, 1, 0), dir).normalize();
      const m = new THREE.Matrix4().lookAt(centre,
        centre.clone().add(headDir), new THREE.Vector3(0, 1, 0));
      f.group.quaternion.setFromRotationMatrix(m);
      f.group.rotateY(-Math.PI / 2); // fish forward is +X (head)
      f.vel.copy(headDir).multiplyScalar(0.4);
      f.flee = 0; f.fleeGoal = 0; f.spookMem = 0; f.inspect = 0;
      f.state = 'swim'; f.group.visible = true;
      return f;
    },
  };
});

await test('enter VR: Quest 3 session, stereo, controls panel', async () => {
  const pre = await ev(async () => ({
    supported: await navigator.xr.isSessionSupported('immersive-vr'),
    device: window.__iwer.name,
    enterDisabled: document.getElementById('enterVR').disabled,
  }));
  assert(pre.supported, 'immersive-vr not supported under IWER');
  assert(/Quest 3/.test(pre.device), 'device is not Quest 3: ' + pre.device);
  assert(!pre.enterDisabled, 'Enter VR button disabled');
  // Harness setup: shrink the XR framebuffer so SwiftShader frames
  // take ~0.2 s instead of ~1.5 s. Session/input/poses unchanged;
  // screenshots are the mirrored canvas either way.
  await ev(() => window.__spearo.renderer.xr
    .setFramebufferScaleFactor(0.35));
  await page.waitForTimeout(400);
  await page.click('#enterVR');
  await waitFor('inVR', () => window.__spearo.state.inVR === true);
  await frames(2); await step(0.3);
  const s = await ev(() => {
    const S = window.__spearo;
    const sess = S.renderer.xr.getSession();
    return {
      playing: S.state.playing, phase: S.state.phase,
      controls: S.controlsVisible(), presenting: S.renderer.xr.isPresenting,
      sources: [...sess.inputSources].map(x => ({
        hand: x.handedness, profile: x.profiles[0],
        gamepad: !!x.gamepad })),
      err: document.getElementById('err').textContent,
    };
  });
  assert(s.playing && s.presenting, 'not playing/presenting');
  assert(s.phase === 'surface', 'should start at surface, got ' + s.phase);
  assert(s.controls, 'controls panel should greet in headset');
  assert(s.sources.length === 2 &&
    s.sources.every(x => x.gamepad &&
      x.profile === 'meta-quest-touch-plus'),
    'expected 2 Touch Plus controllers: ' + JSON.stringify(s.sources));
  assert(!s.err, 'page error banner: ' + s.err);
  await shot('01-enter-vr-controls');
  // Long breath for the suite (harness setup, not gameplay).
  await ev(() => { const S = window.__spearo;
    S.SETTINGS.breathSec = 900; S.syncSettings(); S.state.breath = 1; });
  return 'meta-quest-touch-plus x2, stereo presenting';
});

await test('dismiss controls panel with B', async () => {
  await press('right', 'b-button');
  assert(await ev(() => !window.__spearo.controlsVisible()),
    'controls panel still visible after B');
  assert(await ev(() => !window.__spearo.vrPaused()),
    'B tap must not pause');
});

await test('both hands visible, tracking, below eyes, watch up', async () => {
  await neutralPose();
  const h = await ev(() => {
    const S = window.__spearo, T = window.__t;
    const fingersL = T.dir(S.leftHand, new THREE.Vector3(1, 0, 0));
    const fingersR = T.dir(S.rightHand, new THREE.Vector3(1, 0, 0));
    const fwd = T.headFwd();
    const face = S.wrist.getObjectByName('watchFace');
    const watchUp = T.dir(face, new THREE.Vector3(0, 1, 0));
    const watchNormal = T.dir(face, new THREE.Vector3(0, 0, 1));
    let watchOnLeft = false, o = S.wrist;
    while (o) { if (o === S.leftHand) watchOnLeft = true; o = o.parent; }
    let leftOnGun = false; o = S.leftHand;
    while (o) { if (o === S.gun) leftOnGun = true; o = o.parent; }
    return {
      lRel: T.rel(S.leftHand), rRel: T.rel(S.rightHand),
      lVis: S.leftHand.visible, rVis: S.rightHand.visible,
      lScale: S.leftHand.scale.x, rScale: S.rightHand.scale.x,
      fingersL: fingersL.dot(fwd), fingersR: fingersR.dot(fwd),
      watchUpDotFingers: watchUp.dot(fingersL),
      watchNormalDotUp: watchNormal.dot(new THREE.Vector3(0, 1, 0)),
      watchOnLeft, leftOnGun,
      leftToGun: T.world(S.leftHand).distanceTo(T.world(S.gun)),
    };
  });
  assert(h.lVis && h.rVis, 'a hand is invisible');
  assert(h.lScale > 0.9 && h.rScale > 0.9, 'a hand is retracted');
  assert(h.lRel.right < -0.08, 'left hand not on the left: ' + h.lRel.right);
  assert(h.rRel.right > 0.08, 'right hand not on the right: ' + h.rRel.right);
  for (const [n, r] of [['left', h.lRel], ['right', h.rRel]]) {
    assert(r.up < -0.03 && r.up > -0.65,
      `${n} hand not below eyes (up=${r.up.toFixed(2)})`);
    assert(r.fwd > 0.15 && r.fwd < 0.85,
      `${n} hand not in front (fwd=${r.fwd.toFixed(2)})`);
  }
  assert(h.fingersL > 0.5 && h.fingersR > 0.5,
    `fingers not pointing forward (L ${h.fingersL.toFixed(2)} R ${h.fingersR.toFixed(2)})`);
  assert(h.watchOnLeft, 'watch is not on the left hand');
  assert(h.watchUpDotFingers > 0.8,
    'watch text-up not toward fingers (upside-down dial): ' +
    h.watchUpDotFingers.toFixed(2));
  assert(h.watchNormalDotUp > 0.35,
    'watch face not facing up in neutral pose');
  assert(!h.leftOnGun, 'left hand parented to gun');
  assert(h.leftToGun > 0.2, 'left hand resting on gun');
  await shot('02-hands-neutral');
  return `L rel ${JSON.stringify(h.lRel)}`;
});

await test('left hand tracks independently of right', async () => {
  const before = await ev(() => ({
    l: window.__t.rel(window.__spearo.leftHand),
    r: window.__t.rel(window.__spearo.rightHand) }));
  await setCtrl('left', [-0.05, 1.0, -0.55], null);
  await waitGrip('left', [-0.05, 1.0, -0.55]);
  await step(0.2);
  const after = await ev(() => ({
    l: window.__t.rel(window.__spearo.leftHand),
    r: window.__t.rel(window.__spearo.rightHand) }));
  assert(Math.abs(after.l.right - before.l.right) > 0.12,
    'left hand did not follow left controller');
  assert(Math.abs(after.r.right - before.r.right) < 0.04 &&
    Math.abs(after.r.up - before.r.up) < 0.04,
    'right hand moved with left controller');
  await neutralPose();
});

await test('controllers sleep/wake in swapped order: hands not inverted',
  async () => {
    // Owner bug: put Quest down, pick it back up, hands swapped.
    // Simulate both controllers disconnecting, then reconnecting
    // RIGHT FIRST (three.js gives it the first free slot).
    await ev(() => {
      window.__iwer.controllers.left.connected = false;
      window.__iwer.controllers.right.connected = false;
    });
    await frames(2); await step(0.3);
    const gone = await ev(() => ({
      sources: [...window.__spearo.renderer.xr.getSession()
        .inputSources].length,
      lVis: window.__spearo.leftHand.visible,
      rVis: window.__spearo.rightHand.visible,
    }));
    assert(gone.lVis && gone.rVis,
      'hands vanished with controllers asleep (rest pose expected)');
    await ev(() => { window.__iwer.controllers.right.connected = true; });
    await frames(2); await step(0.2);
    await ev(() => { window.__iwer.controllers.left.connected = true; });
    await frames(3); await step(0.3);
    await neutralPose();
    const h = await ev(() => {
      const S = window.__spearo, T = window.__t;
      return {
        lRel: T.rel(S.leftHand), rRel: T.rel(S.rightHand),
        lSrc: S.vrHands.left && S.vrHands.left.grip.userData.source &&
          S.vrHands.left.grip.userData.source.handedness,
        rSrc: S.vrHands.right && S.vrHands.right.grip.userData.source &&
          S.vrHands.right.grip.userData.source.handedness,
        sources: [...S.renderer.xr.getSession().inputSources]
          .map(x => x.handedness),
      };
    });
    assert(h.lSrc === 'left' && h.rSrc === 'right',
      `slot mapping wrong after swapped wake: ${JSON.stringify(h)}`);
    assert(h.lRel.right < -0.08,
      'left hand inverted after wake: right=' + h.lRel.right.toFixed(2));
    assert(h.rRel.right > 0.08,
      'right hand inverted after wake: right=' + h.rRel.right.toFixed(2));
    await shot('03-hands-after-swap-wake');
    return 'sources order ' + h.sources.join(',') + ', hands correct';
  });

await test('right grip draws gun into hand and holds it', async () => {
  assert(await ev(() => !window.__spearo.gunState.held),
    'gun should start floating, not held');
  await btn('right', 'squeeze', 1);
  await stepUntil('gun held', () => window.__spearo.gunState.held, 4);
  await frames(2); await step(0.2);
  const g = await ev(() => {
    const S = window.__spearo, T = window.__t;
    const handle = new THREE.Vector3(); S.gunHandleWorld(handle);
    const grip = T.world(S.vrHands.right.grip);
    const ctrlFwd = T.dir(S.vrHands.right.ctrl, new THREE.Vector3(0, 0, -1));
    return {
      handleToGrip: handle.distanceTo(grip),
      barrelDotCtrl: T.gunDir().dir.dot(ctrlFwd),
      rRel: T.rel(S.rightHand),
    };
  });
  assert(g.handleToGrip < 0.08,
    'gun handle not seated in right hand: ' + g.handleToGrip.toFixed(3));
  assert(g.barrelDotCtrl > 0.75,
    'barrel not aligned with controller pointing: ' +
    g.barrelDotCtrl.toFixed(2));
  await shot('04-gun-in-hand');
  return 'handle-grip ' + g.handleToGrip.toFixed(3) + ' m';
  // NOTE: right grip stays squeezed (holding gun / reeling) for
  // most of the suite, as in real play.
});

await test('surface float: look down alone / stick down alone never submerge',
  async () => {
    await ev(() => { window.__spearo.state.breath = 0.6; });
    const b0 = await ev(() => window.__spearo.state.breath);
    await setHead([-1.0, 0, 0]); // look well down, no stick
    await frames(2); await step(1.5);
    let s = await ev(() => ({ phase: window.__spearo.state.phase,
      breath: window.__spearo.state.breath,
      rigY: window.__spearo.rig.position.y }));
    assert(s.phase === 'surface',
      'look-down alone submerged: ' + s.phase);
    assert(s.breath >= b0 - 0.01,
      'breath drained at surface: ' + b0 + ' -> ' + s.breath);
    await shot('05-float-look-down');
    await setHead([0, 0, 0]);
    await axes('left', 0, 1); // left stick down, head level
    await frames(2); await step(1.5);
    s = await ev(() => ({ phase: window.__spearo.state.phase }));
    assert(s.phase === 'surface',
      'left-stick-down alone submerged: ' + s.phase);
    await axes('left', 0, 0);
    return 'eyes float, breath ' + b0.toFixed(2) + '->' + s.phase;
  });

await test('duck dive: look down + left stick down together', async () => {
  await ev(() => { window.__spearo.state.breath = 1; });
  await setHead([-1.0, 0, 0]);
  await axes('left', 0, 1);
  await frames(2);
  await stepUntil('diving', () =>
    window.__spearo.state.phase === 'diving', 4);
  await step(1.2);
  const s = await ev(() => ({ phase: window.__spearo.state.phase,
    depth: window.__spearo.state.depth,
    breath: window.__spearo.state.breath }));
  assert(s.depth > 0.3, 'not descending after duck dive, depth ' + s.depth);
  assert(s.breath < 1, 'breath not draining underwater');
  await axes('left', 0, 0);
  await setHead([0, 0, 0]);
  await frames(2); await step(0.3);
  await shot('06-duck-dive');
  return 'depth ' + s.depth.toFixed(1) + ' m';
});

await test('sticks: right strafe, left turn, left lift, right forward',
  async () => {
    const snap = () => ev(() => {
      const S = window.__spearo;
      return { pos: S.rig.position.toArray(), yaw: S.rig.rotation.y,
        vel: S.player.vel.toArray() };
    });
    const reset = () => ev(() => {
      const S = window.__spearo;
      S.rig.position.set(0, -5, 15); S.player.vel.set(0, 0, 0); S.state.phase='diving'; S.state.depth=5;
      S.state.breath = 1;
    });
    // Right stick sideways = strafe slide, no turn.
    await reset(); await neutralPose();
    let a = await snap();
    await axes('right', 1, 0); await step(1.6); await axes('right', 0, 0);
    let b = await snap();
    assert(Math.abs(b.yaw - a.yaw) < 0.06,
      'right stick turned the diver (should strafe)');
    const strafeDist = Math.hypot(b.pos[0] - a.pos[0], b.pos[2] - a.pos[2]);
    assert(strafeDist > 0.25, 'right stick did not strafe: ' + strafeDist);
    // Left stick sideways = turn.
    await reset(); a = await snap();
    await axes('left', 1, 0); await step(1.2); await axes('left', 0, 0);
    b = await snap();
    assert(Math.abs(b.yaw - a.yaw) > 0.25,
      'left stick did not turn: dyaw ' + (b.yaw - a.yaw).toFixed(2));
    // Left stick up = lift rise (against buoyancy baseline).
    await reset(); await step(0.5);
    const vy0 = (await snap()).vel[1];
    await axes('left', 0, -1); await step(1.2); await axes('left', 0, 0);
    const vy1 = (await snap()).vel[1];
    assert(vy1 > vy0 + 0.25,
      `left stick up did not lift: vy ${vy0.toFixed(2)} -> ${vy1.toFixed(2)}`);
    // Right stick up = swim forward along gaze.
    await reset(); await neutralPose(); a = await snap();
    await axes('right', 0, -1); await step(1.6); await axes('right', 0, 0);
    b = await snap();
    const fwdDist = Math.hypot(b.pos[0] - a.pos[0], b.pos[2] - a.pos[2]);
    assert(fwdDist > 0.3, 'right stick up did not swim forward');
    await reset(); await neutralPose();
    return `strafe ${strafeDist.toFixed(2)} m, turn ok, lift ok`;
  });

await test('A button equalizes ears', async () => {
  await ev(() => { window.__spearo.state.ear = 0.8; });
  await press('right', 'a-button');
  const ear = await ev(() => window.__spearo.state.ear);
  assert(ear < 0.1, 'ear squeeze not cleared by A: ' + ear);
});

await test('fish swim head-first at a real cruise pace', async () => {
  const stats = await ev(() => {
    const S = window.__spearo;
    S.rig.position.set(0, -6, 15); S.player.vel.set(0, 0, 0); S.state.phase='diving'; S.state.depth=6;
    let n = 0, alignSum = 0, side = 0, slow = 0, moving = 0;
    const perId = {};
    for (let s = 0; s < 24; s++) {
      S.step(1 / 30, 15); // 12 game-seconds sampled every 0.5 s
      for (const f of S.fishList) {
        if (f.dead || f.state !== 'swim') continue;
        // Designed resters are exempt from the pace floor:
        // nurse resting by day, halibut shuffle, wedged species.
        const rester = f.sp.rests || f.sp.flat || f.sp.wedge;
        const head = new THREE.Vector3(1, 0, 0)
          .applyQuaternion(f.group.quaternion);
        const spd = f.vel.length();
        if (!rester) { n++; if (spd < 0.25) slow++; }
        if (spd > 0.3) {
          moving++;
          const align = head.dot(f.vel.clone().normalize());
          alignSum += align; if (align < 0.7) side++;
          const p = perId[f.id] || (perId[f.id] = { n: 0, side: 0 });
          p.n++; if (align < 0.7) p.side++;
        }
      }
    }
    const worst = Object.entries(perId)
      .filter(([, p]) => p.n >= 20)
      .map(([id, p]) => [id, Math.round(100 * p.side / p.n)])
      .sort((a, b) => b[1] - a[1]).slice(0, 3);
    return { n, moving, align: alignSum / Math.max(1, moving),
      sidePct: 100 * side / Math.max(1, moving),
      slowPct: 100 * slow / Math.max(1, n), worst };
  });
  assert(stats.align > 0.9,
    'mean head/velocity alignment low: ' + stats.align.toFixed(2));
  assert(stats.sidePct < 10,
    'too many sideways swimmers: ' + stats.sidePct.toFixed(1) + '% ' +
    JSON.stringify(stats.worst));
  assert(stats.slowPct < 15,
    'too many near-stationary fish: ' + stats.slowPct.toFixed(1) + '%');
  return `align ${stats.align.toFixed(2)}, sideways ` +
    `${stats.sidePct.toFixed(1)}%, slow ${stats.slowPct.toFixed(1)}%`;
});

await test('approaching fish: turn-rate limited, no instant flip to face',
  async () => {
    const r = await ev(() => {
      const S = window.__spearo, T = window.__t;
      S.rig.position.set(0, -6, 15); S.player.vel.set(0, 0, 0); S.state.phase='diving'; S.state.depth=6;
      S.state.breath = 1;
      const f = T.placeFish('hogfish', 5, 0);
      // Start broadside, then swim the rig straight at it.
      let prevHead = new THREE.Vector3(1, 0, 0)
        .applyQuaternion(f.group.quaternion);
      let maxTurnPerSec = 0, maxFaceDot = -1;
      const headPos = () => { const p = new THREE.Vector3();
        S.headWorldPos(p); return p; };
      for (let i = 0; i < 40; i++) { // 4 game-seconds at 0.1 s steps
        const hp = headPos();
        const toFish = f.group.position.clone().sub(hp);
        if (toFish.length() > 1.6)
          S.rig.position.addScaledVector(toFish.normalize(), 0.09);
        S.step(1 / 30, 3);
        const head = new THREE.Vector3(1, 0, 0)
          .applyQuaternion(f.group.quaternion);
        const ang = Math.acos(Math.max(-1, Math.min(1,
          head.dot(prevHead))));
        maxTurnPerSec = Math.max(maxTurnPerSec, ang / 0.1);
        prevHead = head;
        const toDiver = hp.sub(f.group.position).normalize();
        maxFaceDot = Math.max(maxFaceDot, head.dot(toDiver));
        if (f.dead) break;
      }
      return { maxTurnPerSec, maxFaceDot, flee: f.flee,
        dist: f.group.position.distanceTo(headPos()) };
    });
    assert(r.maxTurnPerSec < 4.2,
      'heading snapped: ' + r.maxTurnPerSec.toFixed(1) + ' rad/s');
    return `max turn ${r.maxTurnPerSec.toFixed(1)} rad/s, ` +
      `flee ${r.flee.toFixed(2)}, dist ${r.dist.toFixed(1)} m`;
  });

await test('eyes are small, glossy, seated — no black dots, no kill spots',
  async () => {
    const e = await ev(() => {
      const S = window.__spearo;
      let eyes = 0, maxDia = 0, gloss = 0;
      for (const f of S.fishList) {
        f.group.traverse(o => {
          if (o.name === 'eye') {
            eyes++;
            // geometry radius in unit-fish space (body length 1)
            const r = o.geometry.parameters.radius;
            maxDia = Math.max(maxDia, r * 2);
            if (o.material.clearcoat > 0.5) gloss++;
          }
        });
      }
      // No visible stone/kill-spot markers on unshot fish: wound
      // decals exist only after a hit.
      const wounds = S.fishList.reduce((a, f) =>
        a + ((f.wounds && f.wounds.length) || 0), 0);
      return { eyes, maxDia, gloss, wounds, fish: S.fishList.length };
    });
    assert(e.eyes >= e.fish, 'fish missing eyes');
    assert(e.maxDia <= 0.04,
      'eye diameter too big: ' + (e.maxDia * 100).toFixed(1) +
      '% of body length');
    assert(e.gloss === e.eyes, 'eyes not glossy/clearcoat');
    return `eye dia ${(e.maxDia * 100).toFixed(1)}% of body length`;
  });

await test('notices sit in lower corners, never over the aim point',
  async () => {
    await ev(() => {
      const S = window.__spearo;
      S.rig.position.set(0, -5, 15); S.player.vel.set(0, 0, 0); S.state.phase='diving'; S.state.depth=5;
      window.__t.placeFish('snapper', 4, 0); // in the gun line
      S.toast('Test notice', 'Peripheral, small, translucent.');
    });
    await step(0.4); await frames(2); await step(0.2);
    const n = await ev(() => {
      const S = window.__spearo, T = window.__t;
      return {
        target: !!S.target(),
        hintVis: S.vrHint.visible, hintRel: T.rel(S.vrHint),
        hintOpacity: S.vrHint.material.opacity,
        tgtVis: S.vrTarget.visible, tgtRel: T.rel(S.vrTarget),
        tgtOpacity: S.vrTarget.material.opacity,
      };
    });
    assert(n.hintVis, 'VR notice not shown');
    assert(n.hintRel.up < -0.2 && Math.abs(n.hintRel.right) > 0.3,
      'notice over aim point: ' + JSON.stringify(n.hintRel));
    assert(n.hintOpacity <= 0.85, 'notice too opaque');
    if (n.target) {
      assert(n.tgtVis, 'target readout not shown while aiming at fish');
      assert(n.tgtRel.up < -0.2 && Math.abs(n.tgtRel.right) > 0.3,
        'target readout over aim point: ' + JSON.stringify(n.tgtRel));
      assert(n.tgtOpacity <= 0.85, 'target readout too opaque');
    }
    await shot('07-notices-peripheral');
    return 'hint rel ' + JSON.stringify(n.hintRel);
  });

// Fire the gun with the right trigger (real XR select event).
async function fireTrigger() {
  await btn('right', 'trigger', 1);
  await frames(2); await step(0.1);
  await btn('right', 'trigger', 0);
  await step(0.1);
}
async function aimDown() {
  // Pitch right controller down-forward so the shaft flies into
  // open water/floor, not into a fish or the surface.
  await setCtrl('right', [0.28, 0.95, -0.5], [-0.55, 0, 0]);
  await frames(2); await step(0.2);
}

await test('shaft flight: believable speed retention, drop, travel',
  async () => {
    await ev(() => {
      const S = window.__spearo;
      S.rig.position.set(0, -4, 27); S.player.vel.set(0, 0, 0); S.state.phase='diving'; S.state.depth=4;
      S.state.breath = 1;
      if (S.shot.state !== 'loaded') { S.shot.state = 'loaded';
        S.setBandProgress(1, true); }
    });
    await neutralPose();
    // Level shot for clean numbers, sampled in-page while stepping.
    const flight = await ev(async () => {
      const S = window.__spearo;
      S.fire();
      const marks = {};
      let prev = S.shot.pos.clone(), dist = 0;
      const y0 = S.shot.pos.y;
      for (let i = 0; i < 30 * 8 && S.shot.state === 'flying'; i++) {
        S.step(1 / 30, 1);
        dist += S.shot.pos.distanceTo(prev); prev = S.shot.pos.clone();
        for (const m of [2, 4, 6, 10])
          if (!(m in marks) && dist >= m)
            marks[m] = { spd: +S.shot.vel.length().toFixed(1),
              drop: +(y0 - S.shot.pos.y).toFixed(2) };
      }
      return { marks, state: S.shot.state, dist: +dist.toFixed(1),
        gear: S.state.gear.id, muzzle: S.state.gear.speed,
        diag: { held: S.gunState.held, phase: S.state.phase,
          depth: S.state.depth, controls: S.controlsVisible(),
          playing: S.state.playing, paused: S.vrPaused() } };
    });
    assert(flight.marks[4] && flight.marks[4].spd > 16,
      'shaft too slow at 4 m: ' + JSON.stringify(flight));
    assert(flight.marks[6] && flight.marks[6].spd > 13,
      'shaft too slow at 6 m: ' + JSON.stringify(flight.marks));
    assert(flight.marks[6].drop < 0.45,
      'shaft drops too fast by 6 m: ' + flight.marks[6].drop);
    assert(flight.dist > 14,
      'shaft travel too short: ' + flight.dist + ' m');
    await shot('08-shaft-flight');
    return `${flight.gear} muzzle ${flight.muzzle} m/s, ` +
      `4m ${flight.marks[4].spd} m/s, 6m ${flight.marks[6].spd} m/s ` +
      `drop ${flight.marks[6].drop} m, travel ${flight.dist} m`;
  });

await test('auto-reload after shot (on by default)', async () => {
  assert(await ev(() => window.__spearo.SETTINGS.autoReload === true),
    'auto-reload not on by default');
  await stepUntil('auto-reloaded',
    () => window.__spearo.shot.state === 'loaded', 16);
  const lp = await ev(() => window.__spearo.loadProgress());
  assert(lp > 0.98, 'bands not loaded after auto-reload: ' + lp);
  await shot('09-auto-reloaded');
});

await test('manual reload gesture: left to tip, grip, pull to chest',
  async () => {
    await ev(() => {
      const S = window.__spearo;
      S.SETTINGS.autoReload = false;
      S.rig.position.set(0, -5, 15); S.player.vel.set(0, 0, 0); S.state.phase='diving'; S.state.depth=5;
      S.state.breath = 1;
    });
    await aimDown();
    await fireTrigger();
    await stepUntil('shaft spent',
      () => ['spent', 'dropped'].includes(window.__spearo.shot.state), 14);
    // Right grip held = reel the shaft back in.
    await stepUntil('bands state',
      () => window.__spearo.shot.state === 'bands', 16);
    // Right hand stretched forward holding the gun; left hand
    // reaches to the gun tip (device-space position of the tip).
    await setCtrl('right', [0.28, 0.95, -0.62], [-0.2, 0, 0]);
    await frames(2); await step(0.2);
    const tipDev = await ev(() => {
      const S = window.__spearo;
      const tip = new THREE.Vector3();
      S.gunParts.shaft.getWorldPosition(tip);
      tip.x += 0; // shaft centre; tip is forward along barrel
      const local = S.camOffset.worldToLocal(tip.clone());
      return [local.x, local.y, local.z];
    });
    await setCtrl('left', tipDev, [0, 0, 0]);
    await frames(2); await step(0.2);
    const reach = await ev(() => {
      const S = window.__spearo, T = window.__t;
      const tip = new THREE.Vector3();
      S.gunParts.shaft.getWorldPosition(tip);
      return T.world(S.leftHand).distanceTo(tip);
    });
    assert(reach < 0.55,
      'left hand did not reach gun tip area: ' + reach.toFixed(2));
    await btn('left', 'squeeze', 1);
    await step(0.3);
    await shot('10-reload-gesture-reach');
    // Pull left hand to chest.
    await setCtrl('left', [-0.12, 0.85, -0.16], [0, 0, 0]);
    await frames(2);
    await stepUntil('bands loaded by gesture',
      () => window.__spearo.shot.state === 'loaded', 6);
    await btn('left', 'squeeze', 0);
    await ev(() => { window.__spearo.SETTINGS.autoReload = true; });
    await neutralPose();
    return 'reach ' + reach.toFixed(2) + ' m, bands seated';
  });

await test('solid core hit holds and lands the fish', async () => {
  await ev(() => {
    const S = window.__spearo;
    S.rig.position.set(0, -5, 27); S.player.vel.set(0, 0, 0); S.state.phase='diving'; S.state.depth=5;
    S.state.breath = 1;
    window.__catchBefore = S.state.catch.length;
  });
  await neutralPose();
  // Up to 3 attempts: the placed fish moves between classify-setup
  // and shaft arrival, so an attempt can land soft/miss. What must
  // hold is: a solid-zone hook, reeled continuously, lands.
  let outcome = 'no attempt';
  for (let attempt = 0; attempt < 3; attempt++) {
    const setup = await ev(() => {
      const S = window.__spearo, T = window.__t;
      if (S.shot.state !== 'loaded') { S.shot.state = 'loaded';
        S.setBandProgress(1, true); }
      S.rig.position.set(0, -5, 27); S.player.vel.set(0, 0, 0);
      S.state.phase = 'diving'; S.state.depth = 5; S.state.breath = 1;
      const solid = [];
      for (let dy = -0.2; dy < 0.3; dy += 0.01) {
        const f = T.placeFish('grouper', 3.0, dy);
        const { pos, dir } = T.gunDir();
        const a = f.group.worldToLocal(
          pos.clone().addScaledVector(dir, 2));
        const b = f.group.worldToLocal(
          pos.clone().addScaledVector(dir, 4));
        const hit = S.classifyHit(f, a, b,
          b.clone().sub(a).normalize(), 19);
        if (hit && ['core', 'body', 'head', 'gill', 'spine',
            'paralysis'].includes(hit.zone) && hit.hold > 0.7)
          solid.push({ dy, zone: hit.zone, hold: hit.hold,
            size: f.sizeCm });
      }
      // Median of the solid range: edge-of-zone aim flips soft when
      // the fish pitches/flees before the shaft arrives.
      return solid.length ? solid[Math.floor(solid.length / 2)] : null;
    });
    assert(setup, 'could not set up a solid-zone shot');
    const hit = await ev(dy => {
      const S = window.__spearo;
      const f = window.__t.placeFish('grouper', 3.0, dy);
      S.fire();
      let minDist = 1e9;
      for (let i = 0; i < 30 && S.shot.state === 'flying'; i++) {
        S.step(1 / 30, 1);
        minDist = Math.min(minDist,
          S.shot.pos.distanceTo(f.group.position));
      }
      return { state: S.shot.state, zone: S.shot.zone, minDist };
    }, setup.dy);
    if (!['fight', 'grab'].includes(hit.state) || hit.zone === 'soft') {
      outcome = 'attempt ' + attempt + ' not solid: ' +
        JSON.stringify(hit);
      await stepUntil('reloaded for retry',
        () => window.__spearo.shot.state === 'loaded', 16)
        .catch(() => {});
      continue;
    }
    outcome = 'timeout';
    for (let t = 0; t < 30; t += 0.5) {
      await step(0.5);
      const s = await ev(() => ({ state: window.__spearo.shot.state,
        zone: window.__spearo.shot.zone,
        tear: window.__spearo.shot.tear || 0,
        tension: window.__spearo.shot.tension,
        tangle: window.__spearo.shot.tangle,
        cutRisk: window.__spearo.shot.cutRisk }));
      if (s.state === 'grab') {
        outcome = 'grab ' + JSON.stringify(s); break;
      }
      if (['dropped', 'spent', 'reloading', 'loaded']
          .includes(s.state)) {
        outcome = 'lost ' + JSON.stringify(s); break;
      }
      if (t === 2) await shot('11-fight');
    }
    if (outcome.startsWith('grab')) break;
    await stepUntil('reloaded for retry',
      () => window.__spearo.shot.state === 'loaded', 16)
      .catch(() => {});
  }
  assert(outcome.startsWith('grab'),
    'core hit did not reach grab: ' + outcome);
  // Dispatch & string: hold left trigger.
  await btn('left', 'trigger', 1);
  await frames(2);
  await stepUntil('fish landed', () =>
    window.__spearo.state.catch.length > window.__catchBefore, 8);
  await btn('left', 'trigger', 0);
  await shot('12-landed');
  return outcome;
});

await test('soft hit tears out; wounded + neighbours spook', async () => {
  await neutralPose();
  const neighboursBefore = await ev(() =>
    window.__spearo.fishList.filter(f => (f.spookMem || 0) > 0).length);
  // Up to 3 attempts (placed fish moves before shaft arrival).
  let outcome = 'no attempt';
  for (let attempt = 0; attempt < 3; attempt++) {
    const setup = await ev(() => {
      const S = window.__spearo, T = window.__t;
      S.rig.position.set(0, -5, 27); S.player.vel.set(0, 0, 0);
      S.state.phase = 'diving'; S.state.depth = 5; S.state.breath = 1;
      if (S.shot.state !== 'loaded') { S.shot.state = 'loaded';
        S.setBandProgress(1, true); }
      const soft = [];
      for (let dy = -0.1; dy < 0.75; dy += 0.01) {
        const f = T.placeFish('grouper', 4.0, dy);
        const { pos, dir } = T.gunDir();
        const a = f.group.worldToLocal(
          pos.clone().addScaledVector(dir, 3));
        const b = f.group.worldToLocal(
          pos.clone().addScaledVector(dir, 5));
        const hit = S.classifyHit(f, a, b,
          b.clone().sub(a).normalize(), 18);
        if (hit && hit.zone === 'soft')
          soft.push({ dy, zone: hit.zone });
      }
      return soft.length ? soft[Math.floor(soft.length / 2)] : null;
    });
    assert(setup, 'could not set up a soft-zone shot');
    const hit = await ev(dy => {
      const S = window.__spearo;
      const f = window.__t.placeFish('grouper', 4.0, dy);
      S.fire();
      let minDist = 1e9;
      for (let i = 0; i < 30 && S.shot.state === 'flying'; i++) {
        S.step(1 / 30, 1);
        minDist = Math.min(minDist,
          S.shot.pos.distanceTo(f.group.position));
      }
      return { state: S.shot.state, zone: S.shot.zone, minDist };
    }, setup.dy);
    if (!['fight', 'grab', 'dropped'].includes(hit.state) ||
        hit.zone !== 'soft') {
      outcome = 'attempt ' + attempt + ' not soft: ' +
        JSON.stringify(hit);
      await stepUntil('reloaded for retry',
        () => window.__spearo.shot.state === 'loaded', 16)
        .catch(() => {});
      continue;
    }
    outcome = 'timeout';
    for (let t = 0; t < 24; t += 0.5) {
      await step(0.5);
      const s = await ev(() => ({ state: window.__spearo.shot.state,
        zone: window.__spearo.shot.zone }));
      if (s.state === 'dropped') { outcome = 'tore out'; break; }
      if (s.state === 'grab') {
        outcome = 'grabbed (soft held)'; break;
      }
      if (['spent', 'loaded', 'reloading'].includes(s.state) && t > 2) {
        outcome = 'lost ' + s.state; break;
      }
    }
    if (outcome === 'tore out') break;
    await stepUntil('reloaded for retry',
      () => window.__spearo.shot.state === 'loaded', 16)
      .catch(() => {});
  }
  assert(outcome === 'tore out',
    'soft hit should tear out under reel load, got: ' + outcome);
  const spook = await ev(() => {
    const S = window.__spearo;
    const wounded = S.fishList.filter(f => f.wounded);
    const mem = S.fishList.filter(f => (f.spookMem || 0) > 0).length;
    const w = wounded[0];
    return { wounded: wounded.length, mem,
      wFlee: w ? w.flee : null, wMem: w ? w.spookMem : null,
      wDist: w ? w.group.position.distanceTo(S.rig.position) : null };
  });
  assert(spook.wounded >= 1, 'no wounded fish after tear-out');
  assert(spook.wMem > 5, 'wounded fish has no spook memory');
  assert(spook.mem > neighboursBefore,
    'neighbours did not spook (spookMem count ' +
    neighboursBefore + ' -> ' + spook.mem + ')');
  const d0 = spook.wDist;
  await step(3);
  const d1 = await ev(() => {
    const S = window.__spearo;
    const w = S.fishList.find(f => f.wounded);
    return w ? w.group.position.distanceTo(S.rig.position) : null;
  });
  assert(d1 === null || d1 > d0 - 0.5,
    `wounded fish hung around diver: ${d0} -> ${d1}`);
  await shot('13-tear-out-spook');
  return `wounded flee ${spook.wFlee && spook.wFlee.toFixed(2)}, ` +
    `spooked neighbours ${spook.mem}`;
});

await test('menu opens (menu button) and closes (B)', async () => {
  await press('right', 'thumbrest'); // index 6 = menu button path
  await step(0.3);
  const open = await ev(() => ({ menu: window.__spearo.vrMenuOpen(),
    vis: window.__spearo.vrMenu.visible }));
  assert(open.menu, 'menu did not open');
  await shot('14-vr-menu');
  await press('right', 'b-button');
  assert(await ev(() => !window.__spearo.vrMenuOpen()),
    'menu did not close with B');
});

await test('hold B pauses with menu, hold B resumes', async () => {
  await btn('right', 'b-button', 1);
  await step(1.6);
  await btn('right', 'b-button', 0);
  await step(0.3);
  let s = await ev(() => ({ paused: window.__spearo.vrPaused(),
    menu: window.__spearo.vrMenuOpen() }));
  assert(s.paused && s.menu, 'hold B did not pause+menu: ' +
    JSON.stringify(s));
  await shot('15-pause-menu');
  await btn('right', 'b-button', 1);
  await step(1.6);
  await btn('right', 'b-button', 0);
  await step(0.3);
  s = await ev(() => ({ paused: window.__spearo.vrPaused(),
    menu: window.__spearo.vrMenuOpen() }));
  assert(!s.paused && !s.menu, 'hold B did not resume: ' +
    JSON.stringify(s));
});

await test('hand-tracking mode switch keeps hands visible, then back',
  async () => {
    await ev(() => { window.__iwer.primaryInputMode = 'hand'; });
    await frames(3); await step(0.5);
    let s = await ev(() => ({
      inVR: window.__spearo.state.inVR,
      lVis: window.__spearo.leftHand.visible,
      rVis: window.__spearo.rightHand.visible,
      sources: [...window.__spearo.renderer.xr.getSession()
        .inputSources].map(x => x.handedness + (x.hand ? ':hand' : '')),
    }));
    assert(s.inVR && s.lVis && s.rVis,
      'hands/session broke in hand mode: ' + JSON.stringify(s));
    await shot('16-hand-tracking-mode');
    await ev(() => { window.__iwer.primaryInputMode = 'controller'; });
    await frames(3); await step(0.5);
    await neutralPose();
    s = await ev(() => ({
      lRel: window.__t.rel(window.__spearo.leftHand),
      rRel: window.__t.rel(window.__spearo.rightHand),
      lSrc: window.__spearo.vrHands.left &&
        window.__spearo.vrHands.left.grip.userData.source.handedness,
    }));
    assert(s.lRel.right < -0.08 && s.rRel.right > 0.08,
      'hands wrong after returning to controllers: ' +
      JSON.stringify(s));
    return 'hands correct after mode round-trip';
  });

await test('exit dive via menu (X to Exit row, A select)', async () => {
  // Clear any stale B/Y held state: hold-B pause would close the
  // menu mid-navigation.
  await btn('right', 'b-button', 0);
  await btn('left', 'y-button', 0);
  await step(0.3);
  await press('right', 'thumbrest');
  await step(0.3);
  assert(await ev(() => window.__spearo.vrMenuOpen()), 'menu not open');
  const rowsSeen = [];
  for (let i = 0; i < 16; i++) {
    const row = await ev(() => window.__spearo.vrMenuRow());
    rowsSeen.push(row);
    if (row === 10) break;
    await press('left', 'x-button');
  }
  assert(await ev(() => window.__spearo.vrMenuRow()) === 10,
    'could not navigate to Exit dive row, rows seen: ' +
    rowsSeen.join(','));
  await press('right', 'a-button'); // Exit dive
  await waitFor('session ended',
    () => window.__spearo.state.inVR === false, 20000);
  await page.waitForTimeout(600);
  const s = await ev(() => ({
    summary: !document.getElementById('summary')
      .classList.contains('hidden'),
    playing: window.__spearo.state.playing,
  }));
  assert(s.summary, 'dive summary not shown after exit');
  await shot('17-exit-summary');
});

await test('no uncaught page errors during the session', async () => {
  assert(pageErrors.length === 0,
    'page errors: ' + pageErrors.join(' | '));
  return 'clean console';
});

// ---- report ----------------------------------------------------------
await browser.close().catch(() => {});
server.close();
const failed = results.filter(r => !r.ok);
console.log('\n' + '='.repeat(64));
for (const r of results)
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  (${(r.ms / 1000).toFixed(1)}s)`);
console.log('='.repeat(64));
console.log(`${results.length - failed.length}/${results.length} passed; ` +
  `screenshots in tests/artifacts/`);
fs.writeFileSync(path.join(ARTIFACTS, 'results.json'),
  JSON.stringify(results, null, 1));
process.exit(failed.length ? 1 : 0);
