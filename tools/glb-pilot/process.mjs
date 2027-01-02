// GLB mesh pipeline v2 (2027-01-02): downloaded CC0/CC-BY fish meshes
// -> assets/glb/<game-id>.glb in game unit space, re-skinned at
// runtime with our generated sheets through the triplanar shader.
//
//   GLB_SRC_DIR=~/glbhunt/src GLB_OUT_DIR=~/glbhunt/out \
//     node process.mjs [id ...]        (default: all configs)
//
// Per config: bake node world transforms (skinned premium models are
// baked at bind pose; skins/clips dropped — the game bend shader +
// beatPhase drive Tail_1/Tail_2/Fin_L/Fin_R), remap axes to game
// space (head +X, snout x=0.512, tail tip at the species totalLen so
// sizeCm and analytic hit zones are unchanged), optional Y/Z squash
// toward the species morph depth, strip embedded textures, rename
// materials to runtime classes (Skin/Fin/Eye/...), regenerate flank
// UVs from body position (their UVs would scramble our art), split
// the tail fin of single-mesh models into a Tail_1 node at the
// peduncle so the tail beat rotates it, decimate with meshoptimizer
// simplify to a Quest budget (~4.5k tris).
//
// Sources + licenses: CREDITS.md. Verdicts: GLB-PILOT.md.
import { NodeIO } from '@gltf-transform/core';
import { weld, simplify, prune, dedup } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import fs from 'node:fs';
import crypto from 'node:crypto';

// morph presets copied from index.html MORPH_PRESETS (UV v profile)
const PRESET = {
  reef:    {peak:0.66,ped:0.13,head:0.74,snout:0.30,top:0.52},
  pelagic: {peak:0.60,ped:0.10,head:0.60,snout:0.20,top:0.50},
  deep:    {peak:0.60,ped:0.11,head:0.80,snout:0.36,top:0.53},
  disc:    {peak:0.58,ped:0.10,head:0.87,snout:0.40,top:0.54},
  grouper: {peak:0.63,ped:0.15,head:0.85,snout:0.45,top:0.50},
  wrasse:  {peak:0.64,ped:0.12,head:0.68,snout:0.24,top:0.51},
  cuda:    {peak:0.54,ped:0.12,head:0.56,snout:0.17,top:0.50},
  mahi:    {peak:0.72,ped:0.10,head:0.96,snout:0.32,top:0.60},
  ling:    {peak:0.68,ped:0.11,head:0.82,snout:0.34,top:0.48},
  sharky:  {peak:0.62,ped:0.09,head:0.68,snout:0.28,top:0.48},
  flat:    {peak:0.55,ped:0.16,head:0.70,snout:0.30,top:0.62},
};
// totalLen = 0.512+0.47+tailExt*tailS from index.html morphs;
// wildlife: cetacean 1.10, shark 1.20 (custom group scale denominators)
const CONFIGS = {
  // --- 2027-01-01 pilot six (vinish.dev CC BY 4.0, axis z+) ---
  grouper:   { src:'vinish-grouper.glb',           axis:'z+', depth:0.30, preset:'grouper', totalLen:0.512+0.47+0.17*0.80, ratio:0.30, error:0.004 },
  barracuda: { src:'vinish-barracuda.glb',         axis:'z+', depth:0.15, preset:'cuda',    totalLen:0.512+0.47+0.185*0.95, ratio:0.30, error:0.004 },
  lionfish:  { src:'vinish-lionfish.glb',          axis:'z+', depth:0.38, preset:'reef',    totalLen:0.512+0.47+0.17*0.85, ratio:0.30, error:0.004 },
  parrot:    { src:'vinish-parrotfish.glb',        axis:'z+', depth:0.34, preset:'reef',    totalLen:0.512+0.47+0.18*0.90, ratio:0.30, error:0.004 },
  tuna:      { src:'vinish-bluefin-tuna.glb',      axis:'z+', depth:0.30, preset:'pelagic', totalLen:0.512+0.47+0.18*1.08, ratio:0.30, error:0.004 },
  cero:      { src:'vinish-atlantic-mackerel.glb', axis:'z+', depth:0.19, preset:'pelagic', totalLen:0.512+0.47+0.185*0.95, ratio:0.30, error:0.004 },
  // --- 2027-01-02 hunt candidates ---
  // Polyy.AI free static pack, CC0 (itch.io; head -X, single mesh)
  yellowtail:{ src:'polyy-yellowtail-snapper.glb', axis:'x-', depth:0.27, preset:'pelagic', totalLen:0.512+0.47+0.185*1.05, ratio:0.028, error:0.012, tailSplit:-0.44,
               copyright:'"Yellowtail Snapper" by Polyy.AI (https://polyyai.itch.io/50-animated-fish), CC0 1.0' },
  // Mint CC0 library (head +Z, single mesh)
  mahi:      { src:'mint-mahi-mahi-fish.glb', axis:'z+', depth:0.27, preset:'mahi',    totalLen:0.512+0.47+0.185*1.05, ratio:0.24, error:0.006, squashY:0.72, tailSplit:-0.44,
               copyright:'"Mahi-Mahi Fish" by Mint (https://mint.gg/free-3d-models/mahi-mahi-fish), CC0 1.0' },
  snapper:   { src:'mint-red-snapper.glb',    axis:'z+', depth:0.36, preset:'reef',    totalLen:0.512+0.47+0.185*1.05, ratio:0.23, error:0.006, squashY:0.85, tailSplit:-0.44,
               copyright:'"Red Snapper" by Mint (https://mint.gg/free-3d-models/red-snapper), CC0 1.0' },
  anchovy:   { src:'mint-atlantic-herring.glb',axis:'z+', depth:0.17, preset:'pelagic',totalLen:0.512+0.47+0.185*0.95, ratio:0.24, error:0.006, squashY:0.85, tailSplit:-0.44,
               copyright:'"Atlantic Herring" by Mint (https://mint.gg/free-3d-models/atlantic-herring), CC0 1.0' },
  blackseabass:{ src:'mint-giant-grouper.glb',axis:'z+', depth:0.34, preset:'grouper', totalLen:0.512+0.47+0.17*0.80, ratio:0.23, error:0.006, squashY:0.82, tailSplit:-0.44,
               copyright:'"Giant Grouper" by Mint (https://mint.gg/free-3d-models/giant-grouper), CC0 1.0' },
  tuna_mint: { src:'mint-yellowfin-tuna.glb', axis:'z+', depth:0.30, preset:'pelagic', totalLen:0.512+0.47+0.18*1.08, ratio:0.24, error:0.006, tailSplit:-0.44,
               copyright:'"Yellowfin Tuna" by Mint (https://mint.gg/free-3d-models/yellowfin-tuna), CC0 1.0' },
  // Polyy.AI 25-fish low-poly pack, CC0 (already ~4k tris)
  halibut:   { src:'polyy-flounder.glb', axis:'x+', depth:0.13, preset:'flat', totalLen:0.512+0.47+0.17*0.85, ratio:1, uvMode:'planar', squashZ:0.82, tailSplit:-0.42,
               copyright:'"Flounder" by Polyy.AI (https://polyyai.itch.io/3d-fish-pack), CC0 1.0' },
  lionfish_polyy:{ src:'polyy-lionfish.glb', axis:'z+', depth:0.38, preset:'reef', totalLen:0.512+0.47+0.17*0.85, ratio:1, tailSplit:-0.42,
               copyright:'"Lionfish" by Polyy.AI (https://polyyai.itch.io/3d-fish-pack), CC0 1.0' },
  // vinish.dev sharks-and-rays / sea-life, CC BY 4.0 (axis z+)
  nurse:     { src:'vinish-nurse-shark.glb', axis:'z+', depth:0.24, preset:'sharky', totalLen:0.512+0.47+0.24*1.12, ratio:0.31, error:0.004 },
  shark:     { src:'vinish-blacktip.glb',    axis:'z+', depth:0.21, preset:'sharky', totalLen:1.20, ratio:0.28, error:0.004 },
  ray:       { src:'vinish-stingray.glb',    axis:'z+', depth:0.15, preset:'flat',   totalLen:3.37, ratio:0.55, error:0.004, uvMode:'planar' },
  dolphin:   { src:'vinish-sealife-dolphin.glb', axis:'z+', depth:0.21, preset:'pelagic', totalLen:1.10, ratio:0.52, error:0.004 },
  whale_sealife:{ src:'vinish-sealife-whale.glb', axis:'z+', depth:0.26, preset:'pelagic', totalLen:1.10, ratio:0.36, error:0.004, dropNodes:['Spout'] },
  turtle_sealife:{ src:'vinish-sealife-sea-turtle.glb', axis:'z+', depth:0.40, preset:'flat', totalLen:1.55, ratio:0.70, error:0.004, uvMode:'planar' },
  // vinish.dev premium sea creatures, CC BY 4.0, skinned (bind-pose bake)
  orca:      { src:'vinish-orca.glb',     axis:'z+', depth:0.27, preset:'pelagic', totalLen:1.10, ratio:0.105, error:0.006, tailSplit:-0.34 },
  whale:     { src:'vinish-humpback.glb', axis:'z+', depth:0.26, preset:'pelagic', totalLen:1.10, ratio:0.096, error:0.006, tailSplit:-0.34 },
  turtle:    { src:'vinish-turtle.glb',   axis:'z+', depth:0.40, preset:'flat',    totalLen:1.55, ratio:0.105, error:0.006, uvMode:'planar' },
};
const AXIS = {
  'z+': p => [p[2], p[1], -p[0]],
  'z-': p => [-p[2], p[1], p[0]],
  'x-': p => [-p[0], p[1], -p[2]],
  'x+': p => [p[0], p[1], p[2]],
};
function matClass(name) {
  const n = name || '';
  if (/^Skin|_Skin$|^Body$|^Head$|^$/.test(n)) return 'Skin';
  if (/^Fin|_Fins$/.test(n)) return 'Fin';
  if (/^Eye/.test(n)) return 'Eye';
  if (/^Iris/.test(n)) return 'Iris';
  if (/Spine/.test(n)) return 'Spine';
  if (/Shell/.test(n)) return 'Shell';
  if (/Plastron/.test(n)) return 'Plastron';
  if (/Grey|Gray/.test(n)) return 'Grey';
  if (/Dark/.test(n)) return 'Dark';
  if (/Light/.test(n)) return 'Light';
  if (/Spot/.test(n)) return 'Spot';
  return n; // Mouth, Gill, Teeth, Beak, Barbel, Barb, ...
}
const lerp=(a,b,t)=>a+(b-a)*t, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function profileAt(pts,t){ for(let i=1;i<pts.length;i++){ if(t<=pts[i][0]){ const a=pts[i-1],b=pts[i]; let u=(t-a[0])/(b[0]-a[0]); u=u*u*(3-2*u); return lerp(a[1],b[1],u);} } return pts[pts.length-1][1]; }
function heightAt(cfg,t){ const m=PRESET[cfg.preset],a=m.peak;
  const pts=[[0,m.ped],[a*0.28,lerp(m.ped,0.58,0.6)],[a*0.58,0.84],[a*0.82,0.97],[a,1],[lerp(a,1,0.42),m.head],[0.93,lerp(m.head,m.snout,0.55)],[1,m.snout]];
  return profileAt(pts,clamp(t,0,1))*cfg.depth; }
// column-major mat4 * point / direction
function xform(m,p){ return [
  m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],
  m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],
  m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]]; }
function xformDir(m,p){ return [
  m[0]*p[0]+m[4]*p[1]+m[8]*p[2],
  m[1]*p[0]+m[5]*p[1]+m[9]*p[2],
  m[2]*p[0]+m[6]*p[1]+m[10]*p[2]]; }

const SRC_DIR = process.env.GLB_SRC_DIR || '/tmp/glbpilot';
const OUT_DIR = process.env.GLB_OUT_DIR || '/tmp/glbpilot/out';
fs.mkdirSync(OUT_DIR, { recursive: true });
const ids = process.argv.slice(2).length ? process.argv.slice(2)
  : Object.keys(CONFIGS);
const io = new NodeIO();
const stats = {};
for (const id of ids) {
  const cfg = CONFIGS[id];
  if (!cfg) throw new Error('unknown id ' + id);
  const srcPath = `${SRC_DIR}/${cfg.src}`;
  const origBytes = fs.statSync(srcPath).size;
  const sha = crypto.createHash('sha256')
    .update(fs.readFileSync(srcPath)).digest('hex');
  const doc = await io.read(srcPath);
  const root = doc.getRoot();
  root.listAnimations().forEach(a => a.dispose());
  const drop = new Set(cfg.dropNodes || []);
  const meshNodes = [];
  for (const node of root.listNodes()) {
    node.setSkin(null);
    if (node.getMesh() && !drop.has(node.getName())) meshNodes.push(node);
    else if (drop.has(node.getName()) && node.getMesh()) node.getMesh().dispose();
  }
  // world matrices before any reparenting
  const worldM = new Map(meshNodes.map(n => [n, n.getWorldMatrix()]));
  const parentOf = new Map();
  root.listNodes().forEach(n => n.listChildren()
    .forEach(c => parentOf.set(c, n)));
  const axisFn = AXIS[cfg.axis];
  // pass 1: game-space bounds (pre-scale), skin bounds for snout/axis
  let mn=[1e9,1e9,1e9], mx=[-1e9,-1e9,-1e9];
  let smn=[1e9,1e9,1e9], smx=[-1e9,-1e9,-1e9], origTris=0;
  const primGame = new Map(); // prim -> {pos:Float32Array game, nor}
  for (const node of meshNodes) {
    const W = worldM.get(node);
    for (const prim of node.getMesh().listPrimitives()) {
      origTris += (prim.getIndices()
        ? prim.getIndices().getCount()
        : prim.getAttribute('POSITION').getCount()) / 3;
      const pos = prim.getAttribute('POSITION');
      const nor = prim.getAttribute('NORMAL');
      const isSkin = matClass(prim.getMaterial()?.getName()) === 'Skin';
      const gp = new Float32Array(pos.getCount()*3);
      const gn = nor ? new Float32Array(pos.getCount()*3) : null;
      const v=[0,0,0], nv=[0,0,0];
      for (let i=0;i<pos.getCount();i++) {
        pos.getElement(i,v);
        const g = axisFn(xform(W,v));
        gp.set(g, i*3);
        for (let a=0;a<3;a++) {
          mn[a]=Math.min(mn[a],g[a]); mx[a]=Math.max(mx[a],g[a]);
          if (isSkin) { smn[a]=Math.min(smn[a],g[a]);
                        smx[a]=Math.max(smx[a],g[a]); }
        }
        if (nor) { nor.getElement(i,nv);
          const d = axisFn(xformDir(W,nv));
          const l = Math.hypot(...d)||1;
          gn.set([d[0]/l,d[1]/l,d[2]/l], i*3); }
      }
      primGame.set(prim, { gp, gn, isSkin });
    }
  }
  const origLen = mx[0]-mn[0];
  const scale = cfg.totalLen/origLen;
  const snoutX = smx[0], axisY = (smn[1]+smx[1])/2;
  const toGame = g => [ (g[0]-snoutX)*scale+0.512,
                        (g[1]-axisY)*scale*(cfg.squashY||1),
                        g[2]*scale*(cfg.squashZ||1) ];
  // pivots in game space (node world translation through same map)
  const pivotGame = new Map();
  for (const node of meshNodes) {
    const W = worldM.get(node);
    pivotGame.set(node, toGame(axisFn([W[12],W[13],W[14]])));
  }
  // pass 2: write geometry pivot-local, UVs, material classes
  for (const node of meshNodes) {
    const pg = pivotGame.get(node);
    for (const prim of node.getMesh().listPrimitives()) {
      const { gp, gn, isSkin } = primGame.get(prim);
      const pos = prim.getAttribute('POSITION');
      const uvArr = isSkin ? new Float32Array(pos.getCount()*2) : null;
      for (let i=0;i<pos.getCount();i++) {
        const g = toGame([gp[i*3],gp[i*3+1],gp[i*3+2]]);
        pos.setElement(i,[g[0]-pg[0],g[1]-pg[1],g[2]-pg[2]]);
        if (uvArr) {
          if (cfg.uvMode === 'planar') {
            uvArr[i*2] = clamp(g[0]+0.5,0.02,0.98);
            uvArr[i*2+1] = clamp(0.5+g[2]/(cfg.depth*2.2),0.02,0.98);
          } else {
            const t = clamp(g[0]+0.5,0,1);
            uvArr[i*2] = t;
            uvArr[i*2+1] = clamp(0.5+g[1]/Math.max(0.02,heightAt(cfg,t)),0.02,0.98);
          }
        }
      }
      if (gn) { const nor = prim.getAttribute('NORMAL');
        for (let i=0;i<pos.getCount();i++)
          nor.setElement(i,[gn[i*3],gn[i*3+1],gn[i*3+2]]); }
      prim.setAttribute('TANGENT', null);
      prim.setAttribute('JOINTS_0', null);
      prim.setAttribute('WEIGHTS_0', null);
      if (isSkin) {
        let uv = prim.getAttribute('TEXCOORD_0');
        if (!uv) { uv = doc.createAccessor().setType('VEC2');
                   prim.setAttribute('TEXCOORD_0', uv); }
        uv.setArray(uvArr);
      } else prim.setAttribute('TEXCOORD_0', null);
    }
  }
  // tail split: single-mesh models get a Tail_1 node at the peduncle
  if (cfg.tailSplit !== undefined) {
    const thr = cfg.tailSplit;
    for (const node of [...meshNodes]) {
      if (/^Tail/.test(node.getName())) continue;
      const pg = pivotGame.get(node);
      const tailPrims = [];
      for (const prim of [...node.getMesh().listPrimitives()]) {
        if (matClass(prim.getMaterial()?.getName()) !== 'Skin') continue;
        const idx = prim.getIndices(), pos = prim.getAttribute('POSITION');
        if (!idx) continue;
        const ia = idx.getArray(), bodyIdx = [], tailIdx = [];
        const v=[0,0,0];
        for (let t=0;t<ia.length;t+=3) {
          let cx=0;
          for (let k=0;k<3;k++) { pos.getElement(ia[t+k],v); cx+=v[0]+pg[0]; }
          (cx/3 < thr ? tailIdx : bodyIdx).push(ia[t],ia[t+1],ia[t+2]);
        }
        if (!tailIdx.length || !bodyIdx.length) continue;
        idx.setArray(new (ia.constructor)(bodyIdx));
        const tp = prim.clone();
        const tIdx = doc.createAccessor().setType('SCALAR')
          .setArray(new (ia.constructor)(tailIdx));
        tp.setIndices(tIdx);
        // shift tail geometry to Tail_1 pivot (thr,0,0)
        const tPos = tp.getAttribute('POSITION').clone();
        tp.setAttribute('POSITION', tPos);
        for (let i=0;i<tPos.getCount();i++) {
          tPos.getElement(i,v);
          tPos.setElement(i,[v[0]+pg[0]-thr, v[1]+pg[1], v[2]+pg[2]]);
        }
        tailPrims.push(tp);
      }
      if (tailPrims.length) {
        const tailMesh = doc.createMesh('Tail_1');
        tailPrims.forEach(p => tailMesh.addPrimitive(p));
        const tailNode = doc.createNode('Tail_1').setMesh(tailMesh)
          .setTranslation([thr-pg[0], -pg[1], -pg[2]]);
        node.addChild(tailNode);
        meshNodes.push(tailNode);
        pivotGame.set(tailNode, [thr,0,0]);
      }
    }
  }
  // hierarchy: keep mesh-node parents, drop the rest; identity rot/scale
  const meshSet = new Set(meshNodes);
  for (const node of meshNodes) {
    // Tail_1 nodes created by the split aren't in parentOf; their
    // live parent is the body node they were attached to
    let p = parentOf.get(node) || node.getParentNode();
    while (p && !meshSet.has(p)) p = parentOf.get(p);
    const pg = pivotGame.get(node);
    const pp = p ? pivotGame.get(p) : [0,0,0];
    if (p && parentOf.get(node) !== p) p.addChild(node);
    if (!p && parentOf.get(node)) root.listScenes()[0].addChild(node);
    node.setTranslation([pg[0]-pp[0], pg[1]-pp[1], pg[2]-pp[2]]);
    node.setRotation([0,0,0,1]); node.setScale([1,1,1]);
  }
  // remove non-mesh nodes (joints, armature, dropped)
  for (const node of [...root.listNodes()])
    if (!meshSet.has(node)) node.dispose();
  root.listSkins().forEach(s => s.dispose());
  // materials: strip textures, rename to runtime classes
  for (const mat of root.listMaterials()) {
    mat.setBaseColorTexture(null); mat.setNormalTexture(null);
    mat.setMetallicRoughnessTexture(null); mat.setEmissiveTexture(null);
    mat.setOcclusionTexture(null);
    const cls = matClass(mat.getName());
    mat.setName(cls);
    if (cls === 'Skin') mat.setBaseColorFactor([1,1,1,1]);
  }
  const transforms = [weld()];
  if ((cfg.ratio ?? 1) < 1)
    transforms.push(simplify({ simplifier: MeshoptSimplifier,
      ratio: cfg.ratio, error: cfg.error ?? 0.004, lockBorder: true }));
  transforms.push(dedup(), prune({ keepAttributes: true }));
  await doc.transform(...transforms);
  // orphaned animation-sampler accessors survive prune(keepAttributes)
  // on the skinned premium models (~500 accessors, 300+ KB): drop any
  // accessor no primitive references.
  const used = new Set();
  for (const mesh of root.listMeshes())
    for (const prim of mesh.listPrimitives()) {
      if (prim.getIndices()) used.add(prim.getIndices());
      for (const sem of prim.listSemantics())
        used.add(prim.getAttribute(sem));
    }
  for (const acc of [...root.listAccessors()])
    if (!used.has(acc)) acc.dispose();
  const asset = root.getAsset();
  if (cfg.copyright) asset.copyright = cfg.copyright;
  asset.generator = 'Spearo GLB pipeline: decimated, axis/scale-normalized ' +
    'to game unit space, textures stripped for triplanar re-skin (modified)';
  const out = `${OUT_DIR}/${id}.glb`;
  await io.write(out, doc);
  // final stats
  let tris=0, prims=0; const bmn=[1e9,1e9,1e9], bmx=[-1e9,-1e9,-1e9];
  const doc2 = await io.read(out), r2 = doc2.getRoot();
  const wT = new Map();
  const walk2 = (n,p) => { const t=n.getTranslation();
    const w=[p[0]+t[0],p[1]+t[1],p[2]+t[2]]; wT.set(n,w);
    n.listChildren().forEach(c=>walk2(c,w)); };
  r2.listScenes()[0].listChildren().forEach(n=>walk2(n,[0,0,0]));
  for (const node of r2.listNodes()) { const mesh=node.getMesh();
    if (!mesh) continue; const w=wT.get(node);
    for (const prim of mesh.listPrimitives()) { prims++;
      tris += (prim.getIndices() ? prim.getIndices().getCount()
        : prim.getAttribute('POSITION').getCount())/3;
      const pos=prim.getAttribute('POSITION'); const v=[0,0,0];
      for (let i=0;i<pos.getCount();i++) { pos.getElement(i,v);
        for (let a=0;a<3;a++) { const c=v[a]+w[a];
          bmn[a]=Math.min(bmn[a],c); bmx[a]=Math.max(bmx[a],c); } } } }
  stats[id] = { src:cfg.src, sha256:sha, origBytes, origTris,
    outBytes:fs.statSync(out).size, tris, prims,
    bounds:{ min:bmn.map(x=>+x.toFixed(3)), max:bmx.map(x=>+x.toFixed(3)) },
    depthOverLen:+((bmx[1]-bmn[1])/(bmx[0]-bmn[0])).toFixed(3),
    widthOverLen:+((bmx[2]-bmn[2])/(bmx[0]-bmn[0])).toFixed(3),
    nodes:r2.listNodes().map(n=>n.getName()),
    materials:[...new Set(r2.listMaterials().map(m=>m.getName()))],
    copyright:r2.getAsset().copyright };
  console.log(id, JSON.stringify(stats[id]));
}
fs.writeFileSync(`${OUT_DIR}/stats.json`, JSON.stringify(stats,null,2));
