// GLB side-by-side studio (owner 2027-01-01 pilot; 2027-01-02 adopt
// + hunt): for each pair, custom mesh (top) vs GLB mesh with our
// triplanar sheets (bottom) at the same total length — side / 3-4
// front / top / head mouth open+closed / tail-beat motion frames —
// plus the in-game ?view=glbpilot lineup and per-fish tri + draw
// counts. Species pairs spawn via makeFish with the GLB toggled;
// wildlife pairs clone the singleton group and toggle custom vs GLB
// children. Variant pairs swap the mesh file (setGlbFile) to compare
// two candidate sources for one roster slot.
//
//   node glb-pilot.mjs [pair ...]  -> tests/artifacts/glb-pilot/
//   python3 glb_pilot_sheet.py     -> labeled contact sheets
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

// pair: [label, kind, id, fileOverride?]
const PAIRS = [
  // adopted pilot five (before/after record)
  ['grouper', 'fish', 'grouper'], ['barracuda', 'fish', 'barracuda'],
  ['parrot', 'fish', 'parrot'], ['tuna', 'fish', 'tuna'],
  ['cero', 'fish', 'cero'],
  // hunt candidates / adopted hunt winners
  ['yellowtail', 'fish', 'yellowtail'], ['nurse', 'fish', 'nurse'],
  ['mahi', 'fish', 'mahi'], ['snapper', 'fish', 'snapper'],
  ['anchovy', 'fish', 'anchovy'],
  ['blackseabass', 'fish', 'blackseabass'],
  ['halibut', 'fish', 'halibut'],
  // alias reuse of adopted meshes with their own sheets
  ['ca_barracuda', 'fish', 'ca_barracuda'], ['king', 'fish', 'king'],
  ['gag', 'fish', 'gag'], ['redgrouper', 'fish', 'redgrouper'],
  // alias round 2 (owner-approved similar donors only; wahoo/jack/
  // permit/pompano/hogfish/mahi rejected, stay custom)
  ['mangrove', 'fish', 'mangrove'], ['cubera', 'fish', 'cubera'],
  ['tautog', 'fish', 'tautog'], ['calico', 'fish', 'calico'],
  // variant sources for one slot
  ['lionfish-vinish', 'fish', 'lionfish'],
  ['lionfish-polyy', 'fish', 'lionfish', 'lionfish_polyy'],
  ['tuna-mint', 'fish', 'tuna', 'tuna_mint'],
  // wildlife
  ['shark', 'wild', 'shark'], ['ray', 'wild', 'ray'],
  ['orca', 'wild', 'orca'], ['whale', 'wild', 'whale'],
  ['whale-sealife', 'wild', 'whale', 'whale_sealife'],
  ['turtle', 'wild', 'turtle'],
  ['turtle-sealife', 'wild', 'turtle', 'turtle_sealife'],
  ['dolphin', 'wild', 'dolphin'],
];
const only = process.argv.slice(2);
const pairs = only.length ? PAIRS.filter(p => only.includes(p[0])) : PAIRS;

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
await page.goto(`${base}/index.html?view=reef&glb=1`,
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

// spawn all pairs, await GLB loads + textures
await ev(async (pairs) => {
  const S = window.__spearo;
  S.clearFish();
  window.__pairs = {};
  const WILD_LEN = { dolphin: 1.10, orca: 1.10, whale: 1.10,
    shark: 1.20, turtle: 1.55, ray: 3.37 };
  for (const [label, kind, id, file] of pairs) {
    if (kind === 'fish') {
      S.setGlb(id, false);
      const custom = S.makeFish(id, [5, 6]);
      if (file) S.setGlbFile(id, file);
      S.setGlb(id, true);
      const glb = S.makeFish(id, [5, 6]);
      if (file) S.setGlbFile(id, null);
      custom.state = glb.state = 'posed';
      custom.group.visible = glb.group.visible = false;
      window.__pairs[label] = { custom, glb, kind, id,
        totalLen: custom.totalLen, name: S.SPECIES[id].name };
    } else {
      // wildlife singleton: GLB attached at startup (?glb=1); a file
      // variant needs a fresh attach, so swap via a manual reload:
      // hide the current model and re-attach through makeFish-free
      // path — simplest is a second group clone toggled per row.
      const w = S.wildlife.find(x => x.kind === id);
      window.__pairs[label] = { wild: w, kind, id, file: file || null,
        totalLen: WILD_LEN[id], name: w.name };
    }
  }
  S.wildlife.forEach(w => { w.group.visible = false; });
  await S.glbReady();
  for (let i = 0; i < 120; i++) {
    const fishOk = Object.values(window.__pairs)
      .filter(p => p.kind === 'fish').every(p => p.glb.glbReady);
    const wildOk = S.wildlife.every(w => w.glbReady || w.glbFailed);
    if (fishOk && wildOk) break;
    await new Promise(r => setTimeout(r, 100));
  }
  // build wildlife row clones now that GLB models exist; variant
  // files get their own attach onto a cloned group
  for (const [label, kind, id, file] of pairs) {
    if (kind !== 'wild') continue;
    const pair = window.__pairs[label], w = pair.wild;
    const mkRow = (showGlb) => {
      const g = w.group.clone(true);
      g.visible = false;
      S.scene.add(g);
      return g;
    };
    pair.customGroup = mkRow(false);
    pair.glbGroup = mkRow(true);
    // identify GLB model child in the original; clones mirror order
    const modelIdx = w.glb ? w.group.children.indexOf(w.glb.model) : -1;
    pair.modelIdx = modelIdx;
    const setRow = (g, showGlb) => {
      g.children.forEach((c, i) => { c.visible = showGlb
        ? i === modelIdx : i !== modelIdx; });
    };
    setRow(pair.customGroup, false);
    if (file) {
      // variant: fresh attach onto the glb row clone
      pair.glbGroup.children.forEach(c => { c.visible = false; });
      const fake = { id, kind: id, group: pair.glbGroup,
        bend: w.bend, sp: w.sp, bodyMat: null };
      pair.variantFake = fake;
      S.setGlbFile(id, file);
      // attachGlb is not exported; use the wildlife attach path
      S.attachWildlifeGlb([fake]);
      S.setGlbFile(id, null);
    } else setRow(pair.glbGroup, true);
  }
}, pairs);
await page.waitForTimeout(4500); // texture sheets

const counts = {};
for (const [label, kind, id] of pairs) {
  const meta = await ev((label) => {
    const st = window.__studio, S = st.S, pair = window.__pairs[label];
    Object.values(window.__pairs).forEach(p => {
      if (p.kind === 'fish') {
        p.custom.group.visible = false; p.glb.group.visible = false;
      } else {
        p.customGroup.visible = false; p.glbGroup.visible = false;
      }
    });
    // showAll() after earlier pairs restores every mesh isolate()
    // hid, including custom children inside the GLB row clone:
    // reapply row visibility before counting/shooting
    if (pair.kind === 'wild') {
      pair.customGroup.children.forEach((c, i) => {
        c.visible = i !== pair.modelIdx; });
      const vm = pair.variantFake && pair.variantFake.glb
        ? pair.variantFake.glb.model : null;
      pair.glbGroup.children.forEach((c, i) => {
        c.visible = vm ? c === vm : i === pair.modelIdx; });
    }
    const L = 1.15; // same total length for both rows
    const rows = pair.kind === 'fish'
      ? [[pair.custom.group, 0.34, pair.custom],
         [pair.glb.group, -0.34, pair.glb]]
      : [[pair.customGroup, 0.34, pair.wild],
         [pair.glbGroup, -0.34, pair.wild]];
    rows.forEach(([g, y, f]) => {
      g.visible = true;
      g.position.set(0, y, 0); g.rotation.set(0, 0, 0);
      g.scale.setScalar(L / pair.totalLen);
      if (f && f.bend) {
        f.bend.amp.value = 0.012; f.bend.phase.value = 0.6;
        f.bend.breath.value = 0.12; f.bend.gill.value = 0.1;
        f.bend.pecAngle.value = 0.15; f.bend.pecLift.value = 0.1;
      }
      if (f && f.tail) f.tail.rotation.y = 0.12;
      if (f && f.glb) {
        if (f.glb.tail1) f.glb.tail1.rotation.y = 0.07;
        if (f.glb.tail2) f.glb.tail2.rotation.y = 0.10;
      }
    });
    st.isolate(rows.map(r => r[0]));
    function count(g) {
      let tris = 0, draws = 0;
      g.traverse(o => {
        if (o.isMesh && o.visible !== false) {
          // count only visible-row meshes: walk ancestors
          let vis = true, n = o;
          while (n && n !== g) { if (!n.visible) vis = false; n = n.parent; }
          if (!vis) return;
          draws++;
          const geo = o.geometry;
          tris += (geo.index ? geo.index.count
            : geo.attributes.position.count) / 3;
        }
      });
      return { tris: Math.round(tris), draws };
    }
    return { name: pair.name, kind: pair.kind,
      custom: count(rows[0][0]), glb: count(rows[1][0]),
      glbReady: pair.kind === 'fish' ? !!pair.glb.glbReady
        : !!(pair.wild.glbReady || (pair.variantFake &&
             pair.variantFake.glbReady)) };
  }, label);
  counts[label] = meta;
  console.log(label, JSON.stringify(meta));
  const tag = `${label} · ${meta.name} · TOP custom / BOTTOM GLB`;
  await ev(t => window.__studio.shot(t + ' · SIDE', [0, 0, 2.05], [0, 0, 0]), tag);
  await snap(`${label}-side`);
  await ev(t => window.__studio.shot(t + ' · 3/4 FRONT',
    [1.35, 0.42, 1.55], [0.05, 0, 0]), tag);
  await snap(`${label}-front`);
  await ev(label => {
    const pair = window.__pairs[label];
    const rows = pair.kind === 'fish'
      ? [pair.custom.group, pair.glb.group]
      : [pair.customGroup, pair.glbGroup];
    rows[0].position.set(0, 0, -0.36);
    rows[1].position.set(0, 0, 0.36);
  }, label);
  const topDist = ['turtle', 'turtle-sealife'].includes(label) ? 3.4
    : ['ray', 'halibut'].includes(label) ? 2.7 : 2.15;
  await ev(([t, d]) => window.__studio.shot(
    t + ' · TOP (custom far / GLB near)', [0, d, 0.001], [0, 0, 0],
    [0, 0, 1]), [tag, topDist]);
  await snap(`${label}-top`);
  await ev(label => {
    const pair = window.__pairs[label];
    const rows = pair.kind === 'fish'
      ? [pair.custom.group, pair.glb.group]
      : [pair.customGroup, pair.glbGroup];
    rows[0].position.set(0, 0.34, 0);
    rows[1].position.set(0, -0.34, 0);
  }, label);
  for (const [suffix, breath] of [['head-closed', 0], ['head-open', 1]]) {
    await ev(([label, t, b]) => {
      const st = window.__studio, pair = window.__pairs[label];
      const fs = pair.kind === 'fish' ? [pair.custom, pair.glb]
        : [pair.wild];
      fs.forEach(f => {
        if (!f.bend) return;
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
    }, [label, tag, breath]);
    await snap(`${label}-${suffix}`);
  }
  for (const [suffix, phase] of [['motion-0', 0], ['motion-1', 1.57],
                                 ['motion-2', 3.14]]) {
    await ev(([label, t, ph]) => {
      const st = window.__studio, S = st.S, pair = window.__pairs[label];
      const fs = pair.kind === 'fish' ? [pair.custom, pair.glb]
        : [pair.wild];
      fs.forEach(f => {
        f.beatPhase = ph;
        if (f.vel) f.vel.set(1.2, 0, 0);
        if (f.bend) f.bend.breath.value = 0.12;
        S.updateFishAnim(f, 0.001, { speed: 1.2, stress: 0.2 });
        if (f.bend) f.bend.phase.value = ph;
      });
      // wildlife clones share bend but not node rotations: copy the
      // animated tail/fin rotations from the original model nodes
      if (pair.kind === 'wild' && pair.wild.glb) {
        const src = pair.wild.glb;
        const dst = pair.variantFake && pair.variantFake.glb
          ? pair.variantFake.glb : null;
        if (!dst && pair.modelIdx >= 0) {
          const cloneModel = pair.glbGroup.children[pair.modelIdx];
          const copy = (name) => {
            const a = src.model.getObjectByName(name);
            const b = cloneModel.getObjectByName(name);
            if (a && b) b.rotation.copy(a.rotation);
          };
          ['Tail_1', 'Tail_2', 'Fin_L', 'Fin_R',
           'Flipper_L', 'Flipper_R'].forEach(copy);
        }
      }
      st.shot(t + ' · SWIM phase ' + ph.toFixed(2), [0, 0, 2.05], [0, 0, 0]);
    }, [label, tag, phase]);
    await snap(`${label}-${suffix}`);
  }
  await ev(() => window.__studio.showAll());
}
fs.writeFileSync(path.join(OUT, 'counts.json'), JSON.stringify(counts, null, 2));

// in-game lineup (?view=glbpilot, reef environment) + pairs close
for (const [name, url] of [['ingame-lineup', 'index.html?view=glbpilot'],
                           ['ingame-yellowtail', 'index.html?view=glbpilot&sp=yellowtail'],
                           ['ingame-nurse', 'index.html?view=glbpilot&sp=nurse']]) {
  await page.goto(`${base}/${url}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(6000);
  await snap(name);
}

await browser.close();
server.close();
console.log('done ->', OUT);
