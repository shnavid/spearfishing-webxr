// GLB pilot side-by-side studio (owner request 2027-01-01): for each
// pilot species, custom mesh (top) vs GLB mesh with our triplanar
// sheets (bottom) at the same total length — side / 3-4 front / top /
// head mouth open+closed / tail-beat motion frames — plus the in-game
// ?view=glbpilot lineup and per-fish tri + draw-call counts.
//
//   node glb-pilot.mjs            -> tests/artifacts/glb-pilot/
//   python3 glb_pilot_sheet.py    -> labeled contact sheets
//
// Deterministic manual frames like studio.mjs (animation loop stopped).
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TESTS_DIR, '..');
const OUT = path.join(TESTS_DIR, 'artifacts', 'glb-pilot');
fs.mkdirSync(OUT, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
  '.glb': 'model/gltf-binary' };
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

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  headless: !process.env.HEADFUL,
  args: ['--use-gl=angle', '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader', '--no-sandbox',
    '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
});
const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 } });
const page = await ctx.newPage();
page.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 300)));
page.on('console', m => { if (m.type() === 'warning' || m.type() === 'error')
  console.log('CONSOLE', m.type(), m.text().slice(0, 200)); });
await page.goto(`${base}/index.html?view=reef`,
  { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(2200);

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
  S.renderer.setAnimationLoop(null);
  const scene = S.scene, camera = S.camera;
  scene.add(camera);
  camera.fov = 38; camera.near = 0.01; camera.far = 300;
  camera.updateProjectionMatrix();
  scene.fog = null;
  scene.background = new THREE.Color(0x232a30);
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
  back.position.z = -2.6; back.receiveShadow = true; stage.add(back);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 16),
    new THREE.MeshStandardMaterial({ color: 0x313a41, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.95;
  floor.receiveShadow = true; stage.add(floor);
  const grid = new THREE.GridHelper(6, 60, 0x5a6a72, 0x3d474e);
  grid.position.y = -0.945; stage.add(grid);
  scene.add(stage);
  const hidden = [];
  window.__studio = {
    S, THREE, scene, camera, stage, lab,
    isolate(keep) {
      const keepSet = new Set();
      (keep || []).forEach(k => k.traverse(o => keepSet.add(o)));
      stage.traverse(o => keepSet.add(o));
      scene.traverse(o => {
        if ((o.isMesh || o.isLine || o.isPoints || o.isSprite) &&
            !keepSet.has(o)) { o.visible = false; hidden.push(o); }
      });
      (keep || []).forEach(k => { k.visible = true; });
    },
    showAll() { hidden.forEach(o => { o.visible = true; }); hidden.length = 0; },
    shot(text, camPos, lookAt, up) {
      lab.textContent = text;
      camera.up.set(...(up || [0, 1, 0]));
      camera.position.set(...camPos);
      camera.lookAt(...lookAt);
      S.renderer.render(scene, camera);
    },
  };
});

const ev = (fn, arg) => page.evaluate(fn, arg);
async function snap(name) {
  await page.screenshot({ path: path.join(OUT, name + '.png'), timeout: 60000 });
  console.log('shot', name);
}

// spawn custom + GLB pair per pilot species, await GLB loads + textures
const ids = await ev(async () => {
  const S = window.__spearo;
  S.clearFish();
  window.__pairs = {};
  for (const id of S.GLB_PILOT_IDS) {
    S.setGlbPilot(id, false);
    const custom = S.makeFish(id, [5, 6]);
    S.setGlbPilot(id, true);
    const glb = S.makeFish(id, [5, 6]);
    custom.state = glb.state = 'posed';
    custom.group.visible = glb.group.visible = false;
    window.__pairs[id] = { custom, glb };
  }
  S.wildlife.forEach(w => { w.group.visible = false; });
  await S.glbPilotReady();
  // wait for async attach
  for (let i = 0; i < 100; i++) {
    if (Object.values(window.__pairs).every(p => p.glb.glbReady)) break;
    await new Promise(r => setTimeout(r, 100));
  }
  return S.GLB_PILOT_IDS;
});
await page.waitForTimeout(4500); // texture sheets

const counts = {};
for (const id of ids) {
  const meta = await ev(id => {
    const st = window.__studio, S = st.S, pair = window.__pairs[id];
    Object.values(window.__pairs).forEach(p => {
      p.custom.group.visible = false; p.glb.group.visible = false;
    });
    // same total length for both: scale so snout->tail tip = 1.15 m
    const L = 1.15;
    [[pair.custom, 0.34], [pair.glb, -0.34]].forEach(([f, y]) => {
      f.group.visible = true;
      f.group.position.set(0, y, 0); f.group.rotation.set(0, 0, 0);
      f.group.scale.setScalar(L / f.totalLen);
      f.bend.amp.value = 0.012; f.bend.phase.value = 0.6;
      f.bend.breath.value = 0.12; f.bend.gill.value = 0.1;
      f.bend.pecAngle.value = 0.15; f.bend.pecLift.value = 0.1;
      if (f.tail) f.tail.rotation.y = 0.12;
      if (f.glb) {
        if (f.glb.tail1) f.glb.tail1.rotation.y = 0.07;
        if (f.glb.tail2) f.glb.tail2.rotation.y = 0.10;
      }
    });
    st.isolate([pair.custom.group, pair.glb.group]);
    function count(f) {
      let tris = 0, draws = 0;
      f.group.traverse(o => {
        if (o.isMesh) {
          draws++;
          const g = o.geometry;
          tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
        }
      });
      return { tris: Math.round(tris), draws };
    }
    return { name: S.SPECIES[id].name, custom: count(pair.custom),
      glb: count(pair.glb), glbReady: !!pair.glb.glbReady };
  }, id);
  counts[id] = meta;
  console.log(id, JSON.stringify(meta));
  const tag = `${id} · ${meta.name} · TOP custom / BOTTOM GLB`;
  await ev(t => window.__studio.shot(t + ' · SIDE', [0, 0, 2.05], [0, 0, 0]), tag);
  await snap(`${id}-side`);
  await ev(t => window.__studio.shot(t + ' · 3/4 FRONT',
    [1.35, 0.42, 1.55], [0.05, 0, 0]), tag);
  await snap(`${id}-front`);
  // top view: un-stack the pair sideways or they overlap exactly
  await ev(id => {
    const pair = window.__pairs[id];
    pair.custom.group.position.set(0, 0, -0.36);
    pair.glb.group.position.set(0, 0, 0.36);
  }, id);
  await ev(t => window.__studio.shot(t + ' · TOP (custom far / GLB near)',
    [0, 2.15, 0.001], [0, 0, 0], [0, 0, 1]), tag);
  await snap(`${id}-top`);
  await ev(id => {
    const pair = window.__pairs[id];
    pair.custom.group.position.set(0, 0.34, 0);
    pair.glb.group.position.set(0, -0.34, 0);
  }, id);
  // head close-up: pair stacked, mouth closed then open
  for (const [suffix, breath] of [['head-closed', 0], ['head-open', 1]]) {
    await ev(([t, b]) => {
      const st = window.__studio, pair = window.__pairs[t.split(' ')[0]];
      [pair.custom, pair.glb].forEach(f => {
        f.bend.breath.value = b; f.bend.gill.value = b * 0.9;
        if (f.mouthCavity) {
          f.mouthCavity.visible = b > 0.04;
          const cs = f.mouthCavity.userData.s || 0.8;
          f.mouthCavity.scale.set((0.7 + b * 0.5) * cs,
            Math.max(0.001, b) * cs, (0.45 + b * 0.55) * cs);
        }
      });
      st.shot(t + ' · HEAD mouth ' + (b ? 'OPEN' : 'closed'),
        [1.18, 0.05, 1.08], [0.30, 0, 0]);
    }, [tag, breath]);
    await snap(`${id}-${suffix}`);
  }
  // motion frames: drive the real updateFishAnim at three beat phases
  for (const [suffix, phase] of [['motion-0', 0], ['motion-1', 1.57],
                                 ['motion-2', 3.14]]) {
    await ev(([t, ph]) => {
      const st = window.__studio, S = st.S, pair = window.__pairs[t.split(' ')[0]];
      [pair.custom, pair.glb].forEach(f => {
        f.beatPhase = ph; f.vel.set(1.2, 0, 0);
        f.bend.breath.value = 0.12;
        S.updateFishAnim(f, 0.001, { speed: 1.2, stress: 0.2 });
        f.bend.phase.value = ph;
      });
      st.shot(t + ' · SWIM phase ' + ph.toFixed(2), [0, 0, 2.05], [0, 0, 0]);
    }, [tag, phase]);
    await snap(`${id}-${suffix}`);
  }
  await ev(() => window.__studio.showAll());
}
fs.writeFileSync(path.join(OUT, 'counts.json'), JSON.stringify(counts, null, 2));

// in-game lineup (?view=glbpilot, reef environment) + one pair close
for (const [name, url] of [['ingame-lineup', 'index.html?view=glbpilot'],
                           ['ingame-grouper', 'index.html?view=glbpilot&sp=grouper'],
                           ['ingame-tuna', 'index.html?view=glbpilot&sp=tuna']]) {
  await page.goto(`${base}/${url}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(6000);
  await snap(name);
}

await browser.close();
server.close();
console.log('done ->', OUT);
