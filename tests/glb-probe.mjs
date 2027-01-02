// GLB functional probe (owner 2027-01-02: adopt by default, keep
// custom fallback). Desktop headless, no IWER: checks adopted
// species attach by default, ?glb=0 fetches nothing and keeps the
// custom mesh, a failed GLB fetch leaves a visible custom fish, hit
// zones classify the same on GLB and custom, and wildlife GLBs
// attach with tail nodes the swim animation drives.
//
//   node glb-probe.mjs
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TESTS_DIR, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.glb': 'model/gltf-binary' };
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
let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name +
    (detail ? ' — ' + detail : ''));
  if (!ok) failures++;
}
async function load(url, route) {
  const ctx = await browser.newContext(
    { viewport: { width: 800, height: 500 } });
  const page = await ctx.newPage();
  const glbFetches = [];
  page.on('request', r => {
    if (r.url().endsWith('.glb'))
      glbFetches.push(r.url().split('/').pop());
  });
  page.on('pageerror', e =>
    console.log('PAGEERROR', String(e).slice(0, 250)));
  if (route) await page.route('**/assets/glb/yellowtail.glb', route);
  await page.goto(`${base}/index.html${url}`,
    { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(1500);
  return { ctx, page, glbFetches };
}

// 1. default: adopted attach, candidates do not fetch
{
  const { ctx, page, glbFetches } = await load('?view=reef');
  const r = await page.evaluate(async () => {
    const S = window.__spearo;
    const spawned = {};
    for (const id of ['grouper', 'barracuda', 'parrot', 'tuna', 'cero',
        'yellowtail', 'snapper', 'blackseabass', 'halibut',
        'ca_barracuda', 'king', 'gag', 'redgrouper',
        'mangrove', 'cubera', 'tautog', 'calico', 'snapper',
        'lionfish', 'mahi', 'anchovy', 'nurse',
        // alias round 2 rejects: silhouette too different, custom
        'wahoo', 'jack', 'permit', 'pompano', 'hogfish'])
      spawned[id] = S.makeFish(id, [5, 6]);
    for (let i = 0; i < 100; i++) {
      if (Object.values(spawned).every(f =>
          f.glbReady || f.glbFailed || !S.GLB_ON[f.id])) break;
      await new Promise(res => setTimeout(res, 100));
    }
    const out = {};
    for (const [id, f] of Object.entries(spawned))
      out[id] = { on: !!S.GLB_ON[id], ready: !!f.glbReady,
        failed: !!f.glbFailed, customKept: !!f.customGroup,
        tailNodes: !!(f.glb && (f.glb.tail1 || f.glb.tail2)) };
    // alias morph: unit-space bounds (group scale reset to 1)
    out._morph = {};
    for (const id of ['snapper', 'mangrove', 'cubera', 'grouper',
        'tautog', 'calico']) {
      const f = spawned[id];
      f.group.scale.setScalar(1); f.group.position.set(0, 0, 0);
      f.group.rotation.set(0, 0, 0); f.group.updateMatrixWorld(true);
      const bb = new window.THREE.Box3().setFromObject(f.glb.model);
      out._morph[id] = { minX: bb.min.x, maxX: bb.max.x,
        spanX: bb.max.x - bb.min.x, height: bb.max.y - bb.min.y,
        topY: bb.max.y, totalLen: f.totalLen,
        scale: f.glb.model.scale.toArray() };
    }
    out._wild = S.wildlife.map(w => ({ kind: w.kind,
      ready: !!w.glbReady, failed: !!w.glbFailed,
      tail: !!(w.glb && (w.glb.tail1 || w.glb.tail2 ||
        w.glb.flipL || w.glb.finL)) }));
    return out;
  });
  for (const id of ['grouper', 'barracuda', 'parrot', 'tuna', 'cero',
      'yellowtail', 'snapper', 'blackseabass', 'halibut',
      'ca_barracuda', 'king', 'gag', 'redgrouper',
      'mangrove', 'cubera', 'tautog', 'calico'])
    check(`default GLB ${id}`, r[id].on && r[id].ready &&
      !r[id].customKept && r[id].tailNodes, JSON.stringify(r[id]));
  for (const id of ['lionfish', 'mahi', 'anchovy', 'nurse',
      'wahoo', 'jack', 'permit', 'pompano', 'hogfish'])
    check(`default custom ${id}`, !r[id].on && !r[id].ready &&
      r[id].customKept, JSON.stringify(r[id]));
  // morph: snout pinned, span ~= species totalLen, snapper aliases
  // slimmer + lower dorsal than the mutton donor, tautog deeper
  // than grouper, calico deeper+narrower (height check only here)
  const M = r._morph;
  for (const id of ['mangrove', 'cubera', 'tautog', 'calico'])
    check(`alias morph ${id} snout/span`,
      Math.abs(M[id].maxX - 0.512) < 0.02 &&
      Math.abs(M[id].spanX - M[id].totalLen) < 0.03,
      JSON.stringify(M[id]));
  check('mangrove/cubera lower dorsal than mutton donor',
    M.mangrove.topY < M.snapper.topY - 0.05 &&
    M.cubera.topY < M.snapper.topY - 0.03 &&
    M.mangrove.height < M.cubera.height &&
    M.cubera.height < M.snapper.height,
    JSON.stringify({ s: M.snapper, m: M.mangrove, c: M.cubera }));
  check('tautog/calico deeper than grouper donor',
    M.tautog.height > M.grouper.height + 0.03 &&
    M.calico.height > M.grouper.height + 0.02,
    JSON.stringify({ g: M.grouper, t: M.tautog, c: M.calico }));
  check('no candidate fetches by default',
    !glbFetches.some(f => ['lionfish_polyy.glb', 'mahi.glb',
      'anchovy.glb', 'nurse.glb', 'dolphin.glb'].includes(f)),
    glbFetches.join(','));
  for (const w of r._wild) {
    const adopted = ['shark', 'ray', 'orca', 'whale', 'turtle']
      .includes(w.kind);
    // premium turtle is one Body+Head mesh: no tail/flipper nodes,
    // bend shader only — ready is the bar there
    check(`wildlife ${w.kind} ${adopted ? 'GLB' : 'custom'}`,
      adopted ? (w.ready && (w.tail || w.kind === 'turtle'))
        : !w.ready, JSON.stringify(w));
  }
  // hit zones identical on GLB vs custom (analytic, mesh-independent)
  const hits = await page.evaluate(() => {
    const S = window.__spearo, THREE = window.THREE;
    S.setGlb('yellowtail', false);
    const custom = S.makeFish('yellowtail', [5, 6]);
    const glb = S.fishList.find(f => f.id === 'yellowtail' && f.glbReady);
    const probe = (f, x, y) => {
      const a = new THREE.Vector3(x, y, -0.6);
      const b = new THREE.Vector3(x, y, 0.6);
      const hit = S.classifyHit(f, a, b,
        new THREE.Vector3(0, 0, 1), 20);
      return hit ? hit.zone : null;
    };
    // core above lateral line; brain behind/above eye
    return { customCore: probe(custom, -0.05, 0.08),
      glbCore: probe(glb, -0.05, 0.08),
      customBrain: probe(custom, 0.21, 0.10),
      glbBrain: probe(glb, 0.21, 0.10) };
  });
  check('hit zones GLB == custom',
    hits.customCore === hits.glbCore &&
    hits.customBrain === hits.glbBrain && hits.glbCore !== null,
    JSON.stringify(hits));
  // cetacean fluke pitches, fish tail yaws
  const anim = await page.evaluate(() => {
    const S = window.__spearo;
    const orca = S.wildlife.find(w => w.kind === 'orca');
    const tuna = S.fishList.find(f => f.id === 'tuna' && f.glbReady);
    orca.beatPhase = 1.2; tuna.beatPhase = 1.2;
    if (orca.vel) orca.vel.set(1, 0, 0);
    if (tuna.vel) tuna.vel.set(1, 0, 0);
    S.updateFishAnim(orca, 0.001, { speed: 1, stress: 0 });
    S.updateFishAnim(tuna, 0.001, { speed: 1, stress: 0 });
    return { orcaTailZ: orca.glb.tail1.rotation.z,
      orcaTailY: orca.glb.tail1.rotation.y,
      tunaTailY: tuna.glb.tail1.rotation.y,
      tunaTailZ: tuna.glb.tail1.rotation.z };
  });
  check('orca fluke pitches, tuna tail yaws',
    Math.abs(anim.orcaTailZ) > 0.05 && anim.orcaTailY === 0 &&
    Math.abs(anim.tunaTailY) > 0.05 && anim.tunaTailZ === 0,
    JSON.stringify(anim));
  await ctx.close();
}

// 2. ?glb=0: zero fetches, custom everywhere
{
  const { ctx, page, glbFetches } = await load('?view=reef&glb=0');
  const r = await page.evaluate(async () => {
    const S = window.__spearo;
    const f = S.makeFish('grouper', [5, 6]);
    await new Promise(res => setTimeout(res, 600));
    return { on: Object.keys(S.GLB_ON).length, ready: !!f.glbReady,
      customKept: !!f.customGroup,
      wildReady: S.wildlife.some(w => w.glbReady) };
  });
  check('?glb=0 custom only, zero GLB fetches',
    r.on === 0 && !r.ready && r.customKept && !r.wildReady &&
    glbFetches.length === 0,
    JSON.stringify(r) + ' fetches=' + glbFetches.join(','));
  await ctx.close();
}

// 3. failed fetch: custom fallback stays visible and functional
{
  const { ctx, page } = await load('?view=reef',
    route => route.abort());
  const r = await page.evaluate(async () => {
    const S = window.__spearo;
    const f = S.makeFish('yellowtail', [5, 6]);
    for (let i = 0; i < 60 && !f.glbFailed; i++)
      await new Promise(res => setTimeout(res, 100));
    let visibleMeshes = 0;
    f.group.traverse(o => {
      if (o.isMesh && o.visible) visibleMeshes++; });
    return { failed: !!f.glbFailed, ready: !!f.glbReady,
      customKept: !!f.customGroup, visibleMeshes,
      inList: S.fishList.includes(f), tail: !!f.tail };
  });
  check('GLB fetch failure keeps custom fish',
    r.failed && !r.ready && r.customKept && r.visibleMeshes > 2 &&
    r.inList && r.tail, JSON.stringify(r));
  await ctx.close();
}

await browser.close();
server.close();
console.log(failures ? `${failures} FAILURES` : 'ALL PASS');
process.exit(failures ? 1 : 0);
