// Visual QA screenshot matrix (owner request 2027-01-01): capture the
// SAME staged views before and after a visual fix, then eyeball every
// frame (hands anatomy, gun profile, fish solidity, environments,
// menu/HUD) instead of trusting state assertions. Desktop photo views
// (?view=) stage deterministic poses; IWER eye-views come from run.mjs.
//
//   node visual.mjs before     -> tests/artifacts/visual-qa/before/
//   node visual.mjs after      -> tests/artifacts/visual-qa/after/
//   node visual.mjs sheet      -> labeled before/after contact sheets
//
// Rubric + scores live in tests/artifacts/visual-qa/RUBRIC.md and the
// standing process in README "Visual QA". Emulation limits: SwiftShader
// lighting/AA and desktop FOV differ from Quest optics; judge shape,
// anatomy, placement and readability here, comfort/frame-rate in-headset.
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TESTS_DIR, '..');
const QA = path.join(TESTS_DIR, 'artifacts', 'visual-qa');
const label = process.argv[2] || 'before';
const only = process.argv[3] ? process.argv[3].split(',') : null;

// name -> staging. `view` loads ?view=; `stage` runs in-page after load
// (state.playing=false freezes the sim so poses hold for the frame).
const VIEWS = [
  ['hands-open', 'hands', `S.state.playing=false;
    S.camera.add(S.leftHand);S.leftHand.visible=true;
    S.leftHand.position.set(-0.22,-0.10,-0.52);
    S.leftHand.rotation.set(0.9,0.35,0.2);
    S.camera.add(S.rightHand);S.rightHand.visible=true;
    S.rightHand.position.set(0.22,-0.10,-0.52);
    S.rightHand.rotation.set(0.9,-0.35,-0.2);
    S.gun.visible=false;S.gunState.held=false;
    S.setHandCurl(S.leftHand,0.12);S.setHandCurl(S.rightHand,0.12);`],
  ['hands-palm', 'hands', `S.state.playing=false;S.gun.visible=false;
    S.camera.add(S.leftHand);S.leftHand.visible=true;
    S.leftHand.position.set(-0.20,-0.08,-0.50);
    S.leftHand.rotation.set(-0.9,2.8,0);
    S.camera.add(S.rightHand);S.rightHand.visible=true;
    S.rightHand.position.set(0.20,-0.08,-0.50);
    S.rightHand.rotation.set(-0.9,-2.8,0);S.gunState.held=false;
    S.setHandCurl(S.leftHand,0.15);S.setHandCurl(S.rightHand,0.15);`],
  ['gun-side', 'gun', `S.state.playing=false;
    S.camera.add(S.gun);S.gun.visible=true;
    S.gun.position.set(0,-0.06,-0.95);S.gun.rotation.set(0,0.0,0.06);
    S.leftHand.visible=false;S.gunState.held=false;
    S.setHandCurl(S.rightHand,0.9);`],
  ['gun-aim', 'gun', null],
  ['watch', 'watch', null],
  ['fish-hero', 'fish', null],
  ['fish-lineup', 'newfish', null],
  ['fish-top', 'newfish_top', null],
  ['wildlife', 'wildlife', null],
  ['surface', 'surface', null],
  ['waterline', 'waterline', null],
  ['reef', 'reef', null],
  ['kelp', 'kelp', null],
  ['cave', 'cave', null],
  ['wreck', 'wreck', null],
  ['night', 'night', null],
  ['bridge', 'bridge', null],
  ['mangrove', 'mangrove', null],
  ['artificial', 'artificial', null],
  ['reefflat', 'reefflat', null],
  ['rig', 'rig', null],
  ['rocks', 'rocks', null],
  ['fish-close', 'fish', `S.state.playing=true;S.state.phase='diving';S.player.vel.set(0,0,0);S.gun.visible=false;
    S.leftHand.visible=false;S.rightHand.visible=false;
    S.rig.position.set(0,-6,6);S.player.yaw=0;S.player.pitch=0;
    S.rig.rotation.y=0;
    const want=['snapper','hogfish','grouper','parrot','jack','mahi'];
    let slot=0;const seen={};
    S.fishList.forEach(f=>{const i=want.indexOf(f.id);
      if(i<0||seen[f.id]){f.group.visible=false;return}
      seen[f.id]=1;f.group.visible=true;f.state='posed';
      f.group.position.set(-2.4+slot*1.6,-5.7-(slot%2)*0.85,3.4);
      f.group.rotation.set(0,0,0);slot++;});
    S.wildlife.forEach(w=>w.group.visible=false);`],
  ['wildlife-close', 'wildlife', `S.state.playing=true;S.state.phase='diving';S.player.vel.set(0,0,0);
    S.rig.position.set(0,-6,7);S.player.yaw=0;S.player.pitch=0;
    S.rig.rotation.y=0;`],
  ['menu', 'reef', `S.state.playing=true;S.openVRMenu&&S.openVRMenu();`],
  ['hands-grip', 'gun', `S.state.playing=false;S.gunState.held=false;
    S.camera.add(S.gun);S.gun.visible=true;
    S.gun.position.set(0.05,-0.10,-0.72);S.gun.rotation.set(0,0.5,0.05);
    S.leftHand.visible=false;S.setHandCurl(S.rightHand,0.92);`],
  ['bands', 'bands', null],
  ['blood', 'blood', null],
];

if (label === 'sheet') {
  console.log('Use: python3 tests/visual_sheet.py');
  process.exit(0);
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) ||
      fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'cache-control': 'public, max-age=3600', 'content-type': MIME[path.extname(f)] ||
    'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const outDir = path.join(QA, label);
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  headless: !process.env.HEADFUL,
  args: ['--use-gl=angle', '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader', '--no-sandbox',
    '--disable-dev-shm-usage',
    '--autoplay-policy=no-user-gesture-required'],
});
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
const page = await ctx.newPage();
page.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 200)));

for (const [name, view, stage] of VIEWS) {
  if (only && !only.includes(name)) continue;
  const t0 = Date.now();
  await page.goto(`${base}/index.html?view=${view}`,
    { waitUntil: 'load', timeout: 60000 });
  // photo-view staging fires at 720ms; textures stream after that
  await page.waitForTimeout(1700);
  if (stage) {
    await page.evaluate(code => {
      const S = window.__spearo;
      const apply = () => { eval(code); };
      apply();
      window.__qaTimer = setInterval(apply, 40);
    }, stage).catch(e => console.log(name, 'stage err', String(e).slice(0, 160)));
    await page.waitForTimeout(450);
  }
  await page.screenshot({ path: path.join(outDir, name + '.png'),
    timeout: 60000 });
  console.log(label, name, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
await browser.close();
server.close();
console.log('done ->', outDir);
