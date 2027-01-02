// Studio asset review (owner request 2027-01-01): isolate EVERY 3D
// asset on a neutral stage — turntable angles, scale ruler, label —
// and screenshot it individually so model/motion defects are judged
// close-up, not guessed from in-game distance.
//
//   node studio.mjs before     -> tests/artifacts/studio/before/
//   node studio.mjs after      -> tests/artifacts/studio/after/
//   python3 studio_sheet.py    -> labeled contact sheets per category
//
// The render loop is stopped and frames are rendered manually after
// staging, so poses (mouth open/closed, tail-beat phase) are exact.
// Fish are shot at unit length (1 m ruler) for shape; a true-scale
// lineup shot covers real sizes. SwiftShader limits as in visual.mjs.
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TESTS_DIR, '..');
const OUT = path.join(TESTS_DIR, 'artifacts', 'studio');
const label = process.argv[2] || 'before';
const only = process.argv[3] ? process.argv[3].split(',') : null;

const MIME = { '.html': 'text/html', '.js': 'text/javascript',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) ||
      fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'cache-control': 'public, max-age=3600',
    'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const outDir = path.join(OUT, label);
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  headless: !process.env.HEADFUL,
  args: ['--use-gl=angle', '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader', '--no-sandbox',
    '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
});
const ctx = await browser.newContext({ viewport: { width: 800, height: 500 } });
const page = await ctx.newPage();
page.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 200)));
await page.goto(`${base}/index.html?view=reef`,
  { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(2200);

// ---- install the studio stage in-page ----
await page.evaluate(() => {
  const S = window.__spearo, THREE = window.THREE;
  S.state.playing = true; S.state.phase = 'diving';
  document.querySelectorAll('#hud,#start,#err,.toast,#hint')
    .forEach(e => e.style.display = 'none');
  const lab = document.createElement('div');
  lab.id = 'studio-label';
  lab.style.cssText = 'position:fixed;left:10px;top:8px;z-index:99;' +
    'font:600 15px ui-monospace,monospace;color:#e8f2f2;' +
    'background:rgba(10,16,20,.72);padding:5px 10px;border-radius:6px';
  document.body.appendChild(lab);
  S.renderer.setAnimationLoop(null); // deterministic manual frames
  const scene = S.scene, camera = S.camera;
  scene.add(camera);
  camera.fov = 38; camera.near = 0.01; camera.far = 300;
  camera.updateProjectionMatrix();
  scene.fog = null;
  scene.background = new THREE.Color(0x232a30);
  // kill game lights, add neutral studio rig
  scene.traverse(o => { if (o.isLight) o.intensity = 0; });
  const hemi = new THREE.HemisphereLight(0xdfeaf2, 0x2c3438, 0.95);
  const key = new THREE.DirectionalLight(0xffffff, 2.0);
  key.position.set(2.2, 3.2, 3.4); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  const fill = new THREE.DirectionalLight(0xcfe2ee, 0.75);
  fill.position.set(-3.4, 0.8, 2.2);
  const rim = new THREE.DirectionalLight(0xfff0d8, 1.0);
  rim.position.set(-0.6, 2.0, -3.6);
  const stage = new THREE.Group();
  stage.add(hemi, key, fill, rim);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(30, 16),
    new THREE.MeshStandardMaterial({ color: 0x2b333a, roughness: 1 }));
  back.position.z = -2.6; back.receiveShadow = true; stage.add(back); stage.userData.back=back;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 16),
    new THREE.MeshStandardMaterial({ color: 0x313a41, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.78;
  floor.receiveShadow = true; stage.add(floor); stage.userData.floor=floor;
  const grid = new THREE.GridHelper(6, 60, 0x5a6a72, 0x3d474e);
  grid.position.y = -0.775; stage.add(grid); stage.userData.grid=grid;
  // 1 m ruler with 10 cm ticks, rides under the subject
  const ruler = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.012, 0.012),
    new THREE.MeshBasicMaterial({ color: 0xf2c21c }));
  ruler.add(bar);
  for (let i = 0; i <= 10; i++) {
    const tick = new THREE.Mesh(
      new THREE.BoxGeometry(0.006, i % 5 === 0 ? 0.07 : 0.04, 0.006),
      new THREE.MeshBasicMaterial({ color: 0xf2c21c }));
    tick.position.set(-0.5 + i * 0.1, 0.02, 0); ruler.add(tick);
  }
  ruler.position.set(0, -0.52, 0.25); stage.add(ruler);
  scene.add(stage);

  const hidden = [];
  window.__studio = {
    S, THREE, scene, camera, stage, ruler, lab,
    // hide every mesh/line/points in the scene except stage + keep[]
    isolate(keep) {
      const keepSet = new Set();
      (keep || []).forEach(k => k.traverse(o => keepSet.add(o)));
      stage.traverse(o => keepSet.add(o));
      scene.traverse(o => {
        if ((o.isMesh || o.isLine || o.isPoints || o.isSprite) &&
            !keepSet.has(o)) { o.visible = false; hidden.push(o); }
      });
      // only roots forced visible: hidden descendants (knife, grab
      // ring) must stay hidden or the studio invents defects
      (keep || []).forEach(k => { k.visible = true; });
    },
    showAll() { hidden.forEach(o => { o.visible = true; }); hidden.length = 0; },
    setStagePlanes(on) { [stage.userData.back, stage.userData.floor,
      stage.userData.grid].forEach(o => { o.visible = on; }); },
    shot(text, camPos, lookAt, up) {
      lab.textContent = text;
      camera.up.set(...(up || [0, 1, 0]));
      camera.position.set(...camPos);
      camera.lookAt(...lookAt);
      S.renderer.render(scene, camera);
    },
    fitDist(obj, margin) {
      const bb = new THREE.Box3().setFromObject(obj);
      const size = bb.getSize(new THREE.Vector3());
      const center = bb.getCenter(new THREE.Vector3());
      const r = Math.max(size.x, size.y, size.z) / 2;
      return { center, size,
        dist: r / Math.tan(camera.fov * Math.PI / 360) * (margin || 1.25) };
    },
  };
});

let shotCount = 0;
async function snap(name) {
  if (only && !only.some(o => name.startsWith(o))) return;
  await page.screenshot({ path: path.join(outDir, name + '.png'),
    timeout: 60000 });
  shotCount++;
}
const ev = (fn, arg) => page.evaluate(fn, arg);

// ================= fish: all 42 species =================
const speciesIds = await ev(() => Object.keys(window.__spearo.SPECIES));
console.log('species', speciesIds.length);
// preload: spawn one of each so flank/top/bottom/head sheets stream in
await ev(ids => {
  const S = window.__spearo;
  S.clearFish();
  window.__studioFish = {};
  ids.forEach(id => {
    const f = S.makeFish(id, [5, 6]);
    f.state = 'posed'; f.group.visible = false;
    window.__studioFish[id] = f;
  });
  S.wildlife.forEach(w => { w.group.visible = false; });
}, speciesIds);
await page.waitForTimeout(4500); // texture sheets

for (const id of speciesIds) {
  const meta = await ev(id => {
    const st = window.__studio, S = st.S, f = window.__studioFish[id];
    Object.values(window.__studioFish).forEach(o => o.group.visible = false);
    f.group.visible = true;
    f.group.position.set(0, 0, 0); f.group.rotation.set(0, 0, 0);
    f.group.scale.setScalar(1); // unit length: shape vs 1 m ruler
    f.bend.amp.value = 0.012; f.bend.phase.value = 0.6;
    f.bend.breath.value = 0.12; f.bend.gill.value = 0.1;
    f.bend.pecAngle.value = 0.15; f.bend.pecLift.value = 0.1;
    if (f.tail) f.tail.rotation.y = 0.12;
    st.ruler.visible = true; st.ruler.position.set(0, -0.52, 0.25);
    st.ruler.scale.setScalar(1);
    st.isolate([f.group]);
    const sp = S.SPECIES[id];
    return { name: sp.name, lo: sp.lo, hi: sp.hi,
      type: S.SPECIES_TYPE[id] };
  }, id);
  const tag = `${id} · ${meta.name} · ${meta.lo}-${meta.hi}cm · ${meta.type}`;
  await ev(t => window.__studio.shot(t + ' · SIDE (unit length)',
    [0, 0.03, 1.62], [0, 0, 0]), tag);
  await snap(`fish-${id}-side`);
  await ev(t => window.__studio.shot(t + ' · 3/4 FRONT',
    [1.05, 0.34, 1.18], [0.05, 0, 0]), tag);
  await snap(`fish-${id}-front`);
  await ev(t => window.__studio.shot(t + ' · TOP',
    [0, 1.72, 0.001], [0, 0, 0], [0, 0, 1]), tag);
  await snap(`fish-${id}-top`);
  // head close-up, mouth closed then fully open (breathing jaw)
  for (const [suffix, breath] of [['head-closed', 0], ['head-open', 1]]) {
    await ev(([t, b]) => {
      const st = window.__studio, f = window.__studioFish[t.split(' ')[0]];
      f.bend.breath.value = b; f.bend.gill.value = b * 0.9;
      st.ruler.visible = false;
      st.shot(t + ' · HEAD mouth ' + (b ? 'OPEN' : 'closed'),
        [0.78, 0.07, 0.58], [0.36, -0.01, 0]);
    }, [tag, breath]);
    await snap(`fish-${id}-${suffix}`);
  }
  await ev(() => window.__studio.showAll());
}
console.log('fish done', shotCount);

// ================= wildlife =================
const wildKinds = await ev(() => {
  const seen = {};
  window.__spearo.wildlife.forEach(w => { if (!seen[w.kind]) seen[w.kind] = w; });
  window.__studioWild = seen;
  return Object.keys(seen).map(k => ({ kind: k, name: seen[k].name,
    cm: seen[k].sizeCm }));
});
for (const w of wildKinds) {
  await ev(kind => {
    const st = window.__studio, S = st.S, a = window.__studioWild[kind];
    S.wildlife.forEach(o => o.group.visible = false);
    Object.values(window.__studioFish).forEach(o => o.group.visible = false);
    a.group.visible = true;
    a.group.position.set(0, 0, 0); a.group.rotation.set(0, 0, 0);
    a.group.scale.setScalar(1);
    if (a.bend) { a.bend.amp.value = 0.01; a.bend.breath.value = 0;
      a.bend.gill.value = 0; }
    if (a.tail) a.tail.rotation.y = 0.1;
    if (a.group.userData.fluke) a.group.userData.fluke.rotation.z = 0.15;
    st.ruler.visible = true; st.ruler.position.set(0, -0.52, 0.25);
    st.isolate([a.group]);
  }, w.kind);
  const tag = `${w.kind} · ${w.name} · ${w.cm}cm`;
  await ev(t => window.__studio.shot(t + ' · SIDE (unit length)',
    [0, 0.03, 1.75], [0, 0, 0]), tag);
  await snap(`wild-${w.kind}-side`);
  await ev(t => window.__studio.shot(t + ' · 3/4 FRONT',
    [1.12, 0.36, 1.25], [0.05, 0, 0]), tag);
  await snap(`wild-${w.kind}-front`);
  await ev(t => window.__studio.shot(t + ' · TOP',
    [0, 1.85, 0.001], [0, 0, 0], [0, 0, 1]), tag);
  await snap(`wild-${w.kind}-top`);
  await ev(t => {
    window.__studio.ruler.visible = false;
    window.__studio.shot(t + ' · HEAD',
      [0.82, 0.08, 0.62], [0.38, -0.02, 0]);
  }, tag);
  await snap(`wild-${w.kind}-head`);
  await ev(() => window.__studio.showAll());
}
console.log('wildlife done', shotCount);

// ================= motion strips =================
const motionReps = ['grouper', 'snapper', 'mahi', 'barracuda', 'trigger',
  'lionfish', 'parrot', 'permit', 'hogfish', 'tuna'];
for (const id of motionReps) {
  for (let frame = 0; frame < 4; frame++) {
    await ev(([id, frame]) => {
      const st = window.__studio, S = st.S, f = window.__studioFish[id];
      Object.values(window.__studioFish).forEach(o => o.group.visible = false);
      S.wildlife.forEach(o => o.group.visible = false);
      f.group.visible = true;
      f.group.position.set(0, 0, 0); f.group.rotation.set(0, 0, 0);
      f.group.scale.setScalar(1);
      const ph = frame * Math.PI / 2;
      f.beatPhase = ph; f.breathPhase = ph; f.pecPhase = ph;
      f.bend.amp.value = 0.045;
      S.updateFishAnim(f, 0.0001, { speed: 1.6, stress: 0.3 });
      st.ruler.visible = false;
      st.isolate([f.group]);
      st.shot(`${id} MOTION frame ${frame + 1}/4 (cruise, mouth+tail+pecs)`,
        [0.72, 0.62, 1.38], [0, 0, 0]);
    }, [id, frame]);
    await snap(`motion-${id}-${frame}`);
    await ev(() => window.__studio.showAll());
  }
}
for (const kind of ['dolphin', 'orca', 'whale', 'shark', 'turtle', 'ray']) {
  for (let frame = 0; frame < 4; frame++) {
    await ev(([kind, frame]) => {
      const st = window.__studio, S = st.S, a = window.__studioWild[kind];
      Object.values(window.__studioFish).forEach(o => o.group.visible = false);
      S.wildlife.forEach(o => o.group.visible = false);
      a.group.visible = true;
      a.group.position.set(0, 0, 0); a.group.rotation.set(0, 0, 0);
      a.group.scale.setScalar(1);
      const ph = frame * Math.PI / 2;
      a.beatPhase = ph; a.breathPhase = ph; a.pecPhase = ph;
      if (a.bend) a.bend.amp.value = 0.03;
      S.updateFishAnim(a, 0.0001, { speed: 2.2, stress: 0.2 });
      st.ruler.visible = false;
      st.isolate([a.group]);
      st.shot(`${kind} MOTION frame ${frame + 1}/4`,
        [0.8, 0.68, 1.5], [0, 0, 0]);
    }, [kind, frame]);
    await snap(`motion-${kind}-${frame}`);
    await ev(() => window.__studio.showAll());
  }
}
console.log('motion done', shotCount);

// ================= true-scale lineup =================
await ev(() => {
  const st = window.__studio, S = st.S, THREE = st.THREE;
  S.wildlife.forEach(o => o.group.visible = false);
  const ids = Object.keys(window.__studioFish).sort(); st.setStagePlanes(false);
  ids.forEach((id, i) => {
    const f = window.__studioFish[id], sp = S.SPECIES[id];
    const mid = (sp.lo + sp.hi) / 200; // metres
    f.group.visible = true;
    f.group.scale.setScalar(mid);
    f.group.position.set(-7.5 + (i % 7) * 2.5, 3.1 - Math.floor(i / 7) * 1.12, 0);
    f.group.rotation.set(0, 0, 0);
    f.bend.amp.value = 0.01; f.bend.breath.value = 0.1;
    if (f.tail) f.tail.rotation.y = 0;
  });
  // 1.8 m diver reference (buddy) at the right end
  S.buddy.visible = true;
  S.buddy.position.set(8.6, 2.6, 0); S.buddy.rotation.set(0, 0, 0);
  st.ruler.visible = true; st.ruler.scale.setScalar(1);
  st.ruler.position.set(-7.5, -3.4, 0.25);
  const keep = ids.map(id => window.__studioFish[id].group);
  keep.push(S.buddy);
  st.isolate(keep);
  st.shot('ALL 42 SPECIES at true mid size (rows L-R alpha) + 1.8m diver, 1m ruler',
    [0, 0.1, 14.5], [0, 0.1, 0]);
});
await snap('scale-species-true');
await ev(() => {
  const st = window.__studio, S = st.S;
  Object.values(window.__studioFish).forEach(o => o.group.visible = false);
  const kinds = Object.keys(window.__studioWild); st.setStagePlanes(false);
  kinds.forEach((k, i) => {
    const a = window.__studioWild[k];
    a.group.visible = true;
    a.group.scale.setScalar(a.sizeCm / 100);
    a.group.position.set(0, 3.4 - i * 1.7, 0);
    a.group.rotation.set(0, 0, 0);
  });
  S.buddy.visible = true;
  S.buddy.position.set(0, -6.4, 0);
  st.ruler.visible = true; st.ruler.position.set(-4, -6.9, 0.25);
  st.isolate([...kinds.map(k => window.__studioWild[k].group), S.buddy]);
  st.shot('WILDLIFE at true size vs 1.8m diver + 1m ruler',
    [0, -1.4, 17], [0, -1.4, 0]);
});
await snap('scale-wildlife-true');
await ev(() => { window.__studio.showAll(); window.__studio.setStagePlanes(true); });
console.log('scale done', shotCount);

// ================= gear: gun / shaft / knife / hands / watch / float =================
const gearShots = [
  ['gun-side', `const g=S.gun;scene.add(g);g.position.set(0,0,0);
     g.rotation.set(0,0,0);g.scale.setScalar(1);
     S.leftHand.visible=false;S.rightHand.visible=false;
     S.setBandProgress(1,true);st.isolate([g]);
     st.shot('SPEARGUN 110 side, bands loaded (1m ruler)',[0.1,0.02,1.55],[0.1,0,0]);`],
  ['gun-top', `const g=S.gun;st.isolate([g]);
     st.shot('SPEARGUN top (width check)',[0.1,1.55,0.001],[0.1,0,0],[0,0,1]);`],
  ['gun-front34', `const g=S.gun;g.rotation.set(0,-0.5,0.06);st.isolate([g]);
     st.shot('SPEARGUN 3/4 muzzle',[1.15,0.42,1.25],[0.25,0,0]);`],
  ['gun-slack', `const g=S.gun;g.rotation.set(0,0,0);
     S.setBandProgress(0.12,true);st.isolate([g]);
     st.shot('SPEARGUN bands slack (reload state)',[0.1,0.02,1.55],[0.1,0,0]);
     S.setBandProgress(1,true);`],
  ['gun-grip-close', `const g=S.gun;st.ruler.visible=false;st.isolate([g]);
     st.shot('SPEARGUN grip/trigger/reel close',[-0.02,0.14,0.62],[-0.08,-0.07,0]);`],
  ['shaft', `const sh=S.gunParts.shaft;scene.add(sh);
     sh.position.set(0,0,0);sh.rotation.set(0,0,0);sh.scale.setScalar(1);
     st.ruler.visible=true;st.ruler.position.set(0,-0.18,0.1);
     st.isolate([sh]);
     st.shot('SHAFT 7mm + flopper + shark-fin tabs',[0.05,0.06,1.35],[0.05,0,0]);`],
  ['knife', `const k=S.knife;scene.add(k);k.visible=true;
     k.position.set(0,0,0);k.rotation.set(0,0,0);k.scale.setScalar(1);
     st.ruler.visible=true;st.ruler.scale.setScalar(0.25);
     st.ruler.position.set(0.05,-0.14,0.05);st.isolate([k]);
     st.shot('KNIFE side (25cm ruler)',[0.05,0.03,0.52],[0.05,0,0]);`],
  ['float', `const grp=new THREE.Group();scene.add(grp);
     grp.add(S.floatBall);grp.add(S.floatFlag);
     S.floatBall.position.set(0,0,0);S.floatFlag.position.set(0,0.42,0);
     S.floatFlag.rotation.set(0,0.4,0);
     st.ruler.visible=true;st.ruler.scale.setScalar(1);
     st.ruler.position.set(0,-0.5,0.1);st.isolate([grp]);
     st.shot('FLOAT + flag (1m ruler)',[0,0.12,1.7],[0,0.1,0]);`],
  ['buddy', `const b=S.buddy;scene.add(b);b.position.set(0,0,0);
     b.rotation.set(0,0,0);st.ruler.visible=true;
     st.ruler.position.set(0,-0.62,0.2);st.isolate([b]);
     st.shot('BUDDY DIVER side (1m ruler)',[0,0.05,2.7],[0,0,0]);`],
  ['boat', `const b=S.boat;scene.add(b);b.position.set(0,0,0);
     b.rotation.set(0,0.35,0);st.ruler.visible=false;st.isolate([b]);
     st.shot('BOAT 3/4',[6.5,3.4,8.5],[0,0.7,0]);`],
];
for (const [name, code] of gearShots) {
  await ev(code => {
    const st = window.__studio, S = st.S, THREE = st.THREE, scene = st.scene;
    Object.values(window.__studioFish).forEach(o => o.group.visible = false);
    S.wildlife.forEach(o => o.group.visible = false);
    st.ruler.visible = true; st.ruler.scale.setScalar(1);
    st.ruler.position.set(0, -0.52, 0.25);
    eval(code);
  }, code);
  await snap('gear-' + name);
  await ev(() => window.__studio.showAll());
}
// hands: open / palm / grip, both hands + watch
for (const [name, curl, rotL, rotR, text] of [
  ['hands-open', 0.1, [0.9, 0.3, 0.2], [0.9, -0.3, -0.2], 'HANDS open, backs'],
  ['hands-palm', 0.15, [-0.9, 2.85, 0], [-0.9, -2.85, 0], 'HANDS palms'],
  ['hands-grip', 0.92, [0.7, 0.4, 0.1], [0.7, -0.4, -0.1], 'HANDS full grip'],
  ['hands-relaxed', 0.45, [0.8, 0.5, 0.3], [0.8, -0.5, -0.3], 'HANDS relaxed curl'],
]) {
  await ev(([curl, rotL, rotR, text]) => {
    const st = window.__studio, S = st.S, scene = st.scene;
    Object.values(window.__studioFish).forEach(o => o.group.visible = false);
    S.wildlife.forEach(o => o.group.visible = false);
    scene.add(S.leftHand); scene.add(S.rightHand);
    S.leftHand.visible = S.rightHand.visible = true;
    S.leftHand.position.set(-0.17, 0, 0); S.leftHand.rotation.set(...rotL);
    S.rightHand.position.set(0.17, 0, 0); S.rightHand.rotation.set(...rotR);
    for (let i = 0; i < 14; i++) {
      S.setHandCurl(S.leftHand, curl); S.setHandCurl(S.rightHand, curl);
    }
    st.ruler.visible = true; st.ruler.scale.setScalar(0.25);
    st.ruler.position.set(0, -0.24, 0.05);
    st.isolate([S.leftHand, S.rightHand]);
    st.shot(text + ' (25cm ruler)', [0, 0.03, 0.62], [0, 0, 0]);
  }, [curl, rotL, rotR, text]);
  await snap('gear-' + name);
  await ev(() => window.__studio.showAll());
}
await ev(() => {
  const st = window.__studio, S = st.S, scene = st.scene;
  scene.add(S.leftHand); S.leftHand.visible = true;
  S.leftHand.position.set(0, 0, 0);
  S.leftHand.rotation.set(0.55, Math.PI / 2, 0.15);
  for (let i = 0; i < 14; i++) S.setHandCurl(S.leftHand, 0.35);
  st.ruler.visible = true; st.ruler.scale.setScalar(0.25);
  st.ruler.position.set(0, -0.2, 0.05);
  st.isolate([S.leftHand]);
  st.shot('WATCH on left wrist (25cm ruler)', [0.05, 0.16, 0.42], [-0.03, 0, 0]);
});
await snap('gear-watch');
await ev(() => window.__studio.showAll());
// pickups
const pickupNames = await ev(() =>
  window.__spearo.pickups.map(p => p.name));
for (let i = 0; i < pickupNames.length; i++) {
  await ev(i => {
    const st = window.__studio, S = st.S, scene = st.scene;
    const p = S.pickups[i];
    scene.add(p.group); p.group.visible = true;
    p.group.position.set(0, 0, 0); p.group.rotation.set(0, 0.5, 0);
    st.ruler.visible = true; st.ruler.scale.setScalar(0.25);
    st.ruler.position.set(0, -0.16, 0.05);
    st.isolate([p.group]);
    st.shot('PICKUP ' + p.name + ' (25cm ruler)', [0.1, 0.14, 0.55], [0, 0, 0]);
  }, i);
  await snap('gear-pickup-' + i);
  await ev(() => window.__studio.showAll());
}
console.log('gear done', shotCount);

// ================= environment instanced assets =================
// registry order = creation order in index.html
const envNames = [
  'rock-boulder-granite', 'rock-boulder-limestone', 'rock-boulder-coral',
  'rock-ledge', 'rock-pinnacle', 'rock-slab', 'rock-bommie-big',
  'coral-brain-head', 'coral-table-plate', 'coral-staghorn',
  'coral-sea-rod', 'sea-fan', 'sponge-tube', 'rubble', 'seagrass',
  'urchin', 'starfish',
  'kelp-blades', 'kelp-stipes', 'kelp-holdfast', 'kelp-understory',
  'kelp-barren-urchins'];
const regCount = await ev(() => window.__spearo.scatterRegistry.length);
console.log('scatter registry', regCount);
for (let i = 0; i < regCount; i++) {
  const name = envNames[i] || ('env-' + i);
  await ev(([i, name]) => {
    const st = window.__studio, S = st.S, THREE = st.THREE, scene = st.scene;
    Object.values(window.__studioFish).forEach(o => o.group.visible = false);
    S.wildlife.forEach(o => o.group.visible = false);
    if (window.__envClone) scene.remove(window.__envClone);
    const entry = S.scatterRegistry[i];
    let mat = entry.im.material;
    if (entry.im.instanceColor) { // studio clone loses instance tint
      mat = mat.clone();
      const c = new THREE.Color().fromBufferAttribute(entry.im.instanceColor, 0);
      if (mat.color) mat.color.multiply(c);
    }
    const m = new THREE.Mesh(entry.im.geometry, mat);
    m.castShadow = true; m.receiveShadow = true;
    // normalize: centre at origin, max dim ~1.35 m on stage
    const bb = new THREE.Box3().setFromObject(m);
    const size = bb.getSize(new THREE.Vector3());
    const center = bb.getCenter(new THREE.Vector3());
    const s = 1.35 / Math.max(size.x, size.y, size.z);
    const wrap = new THREE.Group();
    m.position.set(-center.x, -center.y, -center.z);
    wrap.add(m); wrap.scale.setScalar(s); wrap.rotation.y = 0.6;
    scene.add(wrap); window.__envClone = wrap;
    st.ruler.visible = true; st.ruler.scale.setScalar(1);
    st.ruler.position.set(0, -0.82, 0.3);
    st.isolate([wrap]);
    st.shot('ENV ' + name + ' (normalized; real size in report)',
      [0.55, 0.42, 2.15], [0, 0, 0]);
  }, [i, name]);
  await snap('env-' + name);
  await ev(() => window.__studio.showAll());
}
// kelp extras: canopy mat, pneumatocyst bulbs, critters, barren disc
const kelpKids = await ev(() =>
  window.__spearo.kelpGroup.children.length);
console.log('kelp children', kelpKids);
for (let i = 0; i < kelpKids; i++) {
  await ev(i => {
    const st = window.__studio, S = st.S, THREE = st.THREE, scene = st.scene;
    Object.values(window.__studioFish).forEach(o => o.group.visible = false);
    S.wildlife.forEach(o => o.group.visible = false);
    if (window.__envClone) scene.remove(window.__envClone);
    const child = S.kelpGroup.children[i];
    // clone instanced/regular child into a normalized wrap
    let m;
    if (child.isInstancedMesh) {
      m = new THREE.Mesh(child.geometry, child.material);
    } else {
      m = child.clone(true);
    }
    const bb = new THREE.Box3().setFromObject(m);
    const size = bb.getSize(new THREE.Vector3());
    const center = bb.getCenter(new THREE.Vector3());
    const s = 1.5 / Math.max(0.001, size.x, size.y, size.z);
    const wrap = new THREE.Group();
    m.position.sub(center); wrap.add(m);
    wrap.scale.setScalar(Math.min(s, 2.2)); wrap.rotation.y = 0.6;
    scene.add(wrap); window.__envClone = wrap;
    st.ruler.visible = true; st.ruler.scale.setScalar(1);
    st.ruler.position.set(0, -0.9, 0.3);
    st.isolate([wrap]);
    st.shot('KELP child ' + i + ' (' +
      (child.isInstancedMesh ? 'instanced x' + child.count : child.type) + ')',
      [0.6, 0.45, 2.3], [0, 0, 0]);
  }, i);
  await snap('env-kelp-child-' + i);
  await ev(() => window.__studio.showAll());
}
// MPA buoy
await ev(() => {
  const st = window.__studio, S = st.S, scene = st.scene;
  const buoy = S.mpaGroup.children[0];
  scene.add(buoy); buoy.position.set(0, 0, 0);
  st.ruler.visible = true; st.ruler.position.set(0, -0.55, 0.15);
  st.isolate([buoy]);
  st.shot('MPA BUOY (1m ruler)', [0.5, 0.35, 1.6], [0, 0, 0]);
});
await snap('env-mpa-buoy');
await ev(() => window.__studio.showAll());
console.log('env done', shotCount);

// ================= spot props (whole structures) =================
const propNames = await ev(() => Object.keys(window.__spearo.propGroups));
for (const name of propNames) {
  await ev(name => {
    const st = window.__studio, S = st.S, THREE = st.THREE;
    Object.values(window.__studioFish).forEach(o => o.group.visible = false);
    S.wildlife.forEach(o => o.group.visible = false);
    const g = S.propGroups[name];
    g.visible = true; st.setStagePlanes(false);
    const fit = st.fitDist(g, 1.15);
    const c = fit.center, d = fit.dist;
    st.ruler.visible = false;
    st.isolate([g]);
    st.shot('PROP ' + name + ' (whole structure)',
      [c.x + d * 0.55, c.y + d * 0.38, c.z + d * 0.75],
      [c.x, c.y, c.z]);
  }, name);
  await snap('prop-' + name);
  await ev(name => {
    window.__spearo.propGroups[name].visible = false;
    window.__studio.showAll(); window.__studio.setStagePlanes(true);
  }, name);
}
console.log('props done', shotCount, '->', outDir);
await browser.close();
server.close();
