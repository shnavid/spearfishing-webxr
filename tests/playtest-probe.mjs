// Playtest-feedback probe (2027-01-02): surface spook, rock-solid
// fish, shaft speed, edge fish, menu triggers/chips. Flat page +
// __spearo.step deterministic simulation. node playtest-probe.mjs
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg',
  '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    res.writeHead(404); res.end(); return;
  }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
let failures = 0;
page.on('pageerror', e => { console.log('PAGEERROR', String(e).slice(0, 300)); failures++; });
await page.goto(base + '/index.html', { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__spearo, null, { timeout: 30000 });
await page.waitForTimeout(1800);
function check(name, cond, detail) {
  console.log((cond ? 'PASS' : 'FAIL') + ' ' + name + ' — ' + detail);
  if (!cond) failures++;
}
const ev = fn => page.evaluate(fn);

// 1. surface presence spooks shallow fish; occluded fish stays calm
let r = await ev(() => {
  const S = window.__spearo;
  S.state.playing = true; S.state.phase = 'surface'; S.state.breath = 1;
  S.rig.position.set(0, 0, 15); S.player.vel.set(0, 0, 0);
  S.player.exertion = 0.4;
  if (S.buddy) S.buddy.visible = false;
  const f = S.fishList.find(x => x.id === 'snapper') || S.fishList[0];
  window.__f = f;
  f.group.position.set(2.5, -2.5, 15); f.vel.set(0.5, 0, 0);
  f.target.set(10, -3, 10); f.flee = 0; f.fleeGoal = 0; f.spookMem = 0;
  f.losT = 0; f.retarget = 99;
  S.step(1 / 30, 60);
  return { flee: f.flee, id: f.id, pos: f.group.position.toArray() };
});
check('surface silhouette spooks', r.flee > 0.35, JSON.stringify(r));
r = await ev(() => {
  const S = window.__spearo, f = window.__f;
  // same geometry, solid rock between fish and floating diver
  S.rig.position.set(0, 0, 15); S.player.vel.set(0, 0, 0); S.player.exertion = 0;
  f.group.position.set(5, -4, 15); f.vel.set(0.4, 0, 0);
  f.target.set(12, -4, 15); f.flee = 0; f.fleeGoal = 0; f.spookMem = 0;
  f.losT = 0; f.retarget = 99;
  window.__rock = { ell: true, x: 2.5, y: -2, z: 15, rx: 1.8, ry: 2.2,
    rz: 1.8, rot: 0, r: 1.8, sharp: 0.65, label: 'rock' };
  S.structureColliders.push(window.__rock);
  const vis = S.losVisibility(f.group.position, new THREE.Vector3(0, 0.1, 15));
  S.step(1 / 30, 45);
  const out = { flee: f.flee, vis, losVis: f.losVis };
  S.structureColliders.splice(S.structureColliders.indexOf(window.__rock), 1);
  return out;
});
check('surface occluded by rock stays calm', r.vis < 0.2 && r.flee < 0.35,
  JSON.stringify(r));

// 2. no fish centre inside solid rock over time (all spots' colliders)
r = await ev(() => {
  const S = window.__spearo;
  S.state.phase = 'diving'; S.rig.position.set(0, -6, 15);
  let inside = 0, samples = 0, worst = null;
  for (let s = 0; s < 40; s++) {
    S.step(1 / 30, 15); // 20 game-seconds
    for (const f of S.fishList.concat(S.wildlife)) {
      if (f.dead || !f.group.visible) continue;
      samples++;
      const c = S.pointInSolid(f.group.position, -0.05);
      if (c) { inside++; if (!worst) worst = { id: f.id, label: c.label,
        pos: f.group.position.toArray().map(v => +v.toFixed(2)) }; }
    }
  }
  return { inside, samples, worst, colliders: S.structureColliders.length,
    ell: S.structureColliders.filter(c => c.ell).length };
});
check('no fish centre inside solid rock', r.inside === 0, JSON.stringify(r));

// 2b. fish aimed straight at a boulder slides around, never enters
r = await ev(() => {
  const S = window.__spearo;
  const rock = S.structureColliders.find(c => c.ell && c.rx > 1.2);
  const f = S.fishList.find(x => x.id === 'grouper') || S.fishList[0];
  f.group.position.set(rock.x - rock.rx - 3, rock.y, rock.z);
  f.vel.set(2.2, 0, 0); f.target.set(rock.x + 8, rock.y, rock.z);
  f.retarget = 99; f.flee = 0; f.fleeGoal = 0;
  let inside = 0, minD = 1e9;
  for (let s = 0; s < 150; s++) {
    S.step(1 / 30, 1);
    if (S.pointInSolid(f.group.position, -0.02)) inside++;
    minD = Math.min(minD, f.group.position.distanceTo(
      new THREE.Vector3(rock.x, rock.y, rock.z)));
  }
  return { inside, minD: +minD.toFixed(2), rx: +rock.rx.toFixed(2),
    end: f.group.position.toArray().map(v => +v.toFixed(1)),
    rock: [rock.x, rock.y, rock.z].map(v => +v.toFixed(1)) };
});
check('head-on fish slides around boulder', r.inside === 0, JSON.stringify(r));

// 3. shaft speed: default 2x, times to 4 m / speeds at distance
r = await ev(() => {
  const S = window.__spearo;
  const out = { power: S.SETTINGS.shaftPower, muzzle: S.shaftSpeed() };
  // integrate the same drag law shaftStep uses (0.050 + line term)
  function sim(v0) {
    let v = v0, x = 0, t = 0; const dt = 1 / 480, marks = {};
    while (x < 10 && t < 2) {
      const dragC = 0.050 + 0.0009 * x;
      v += -dragC * v * v * dt; x += v * dt; t += dt;
      for (const m of [2, 4, 6, 8, 10])
        if (x >= m && !marks[m]) marks[m] = { t: +t.toFixed(3), v: +v.toFixed(1) };
    }
    return marks;
  }
  out.at1x = sim(S.state.gear.speed);
  out.at2x = sim(S.state.gear.speed * 2);
  return out;
});
check('shaft default 2x / 60 m/s reef', r.power === 2 && r.muzzle === 60,
  JSON.stringify(r));
check('4 m inside startle delay at 2x', r.at2x[4].t < 0.09,
  't4=' + r.at2x[4].t + 's v4=' + r.at2x[4].v + ' (1x t4=' + r.at1x[4].t + ')');

// 4. edge fish keeps translating (no rotate-in-place at horizon)
r = await ev(() => {
  const S = window.__spearo;
  S.state.phase = 'diving'; S.rig.position.set(0, -6, 15);
  const f = S.fishList.find(x => x.id === 'barracuda') || S.fishList[0];
  f.group.position.set(66, -6, -4); f.vel.set(2.5, 0, 0);
  f.target.set(80, -6, -4); f.retarget = 99; f.flee = 0; f.fleeGoal = 0;
  const start = f.group.position.clone();
  let path = 0, prev = start.clone();
  for (let s = 0; s < 240; s++) {
    S.step(1 / 30, 1);
    path += f.group.position.distanceTo(prev); prev = f.group.position.clone();
  }
  return { path: +path.toFixed(1),
    disp: +f.group.position.distanceTo(start).toFixed(1),
    end: f.group.position.toArray().map(v => +v.toFixed(1)),
    spd: +f.vel.length().toFixed(2) };
});
check('edge fish keeps swimming', r.path > 8 && r.disp > 3, JSON.stringify(r));

// 4b. general: sampled fish translate over 6 s
r = await ev(() => {
  const S = window.__spearo;
  const starts = new Map(S.fishList.map(f => [f, f.group.position.clone()]));
  S.step(1 / 30, 180);
  let still = 0, n = 0;
  for (const f of S.fishList) {
    if (f.dead || f.sp.rests || f.sp.flat || f.sp.wedge) continue;
    n++;
    if (f.group.position.distanceTo(starts.get(f)) < 0.5) still++;
  }
  return { still, n };
});
check('fish translate (not parked)', r.still <= Math.max(1, r.n * 0.08),
  JSON.stringify(r));

// 5/6. menu: chips exist, set values directly, no grip trigger code
r = await ev(() => {
  const S = window.__spearo;
  S.openVRMenu();
  const rects = S.menuHitRects();
  const shaftChips = rects.filter(x => x.row === 'Shaft power' && !x.card);
  S.vrMenuSet('Shaft power', 1);
  const after1 = S.SETTINGS.shaftPower;
  S.vrMenuSet('Shaft power', 2);
  S.vrMenuSet('Breath', 120);
  const breath = S.SETTINGS.breathSec;
  S.vrMenuSet('Breath', 90);
  S.closeVRMenu();
  return { rects: rects.length, shaftChips: shaftChips.map(c => c.value),
    after1, breath, rows: S.VR_MENU_ROWS.length };
});
check('menu chips set values', r.shaftChips.length === 3 && r.after1 === 1 &&
  r.breath === 120, JSON.stringify(r));
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
check('grip/watch menu triggers removed',
  !html.includes('both grips double-squeeze */') &&
  !html.includes('look at the wrist watch + tap left trigger */') &&
  !html.includes('menuTrig.bothDownAt'), 'source scan');

// 2c. rock invariant on every spot (cave/wreck/rig/kelp included)
r = await ev(() => {
  const S = window.__spearo;
  const bad = [];
  for (const spot of S.SPOTS) {
    S.state.spot = spot; S.applySpot();
    S.state.phase = 'diving'; S.rig.position.set(0, -6, 15);
    let inside = 0;
    for (let s = 0; s < 12; s++) {
      S.step(1 / 30, 15);
      for (const f of S.fishList.concat(S.wildlife)) {
        if (f.dead || !f.group.visible) continue;
        if (S.pointInSolid(f.group.position, -0.05)) inside++;
      }
    }
    if (inside) bad.push(spot.id + ':' + inside);
  }
  return { bad, spots: S.SPOTS.length };
});
check('no fish in rock on any spot', r.bad.length === 0, JSON.stringify(r));

console.log(failures ? failures + ' FAILURES' : 'ALL PASS');
await browser.close(); server.close();
process.exit(failures ? 1 : 0);
