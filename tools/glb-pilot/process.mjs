// GLB pilot pipeline: vinish.dev CC BY 4.0 fish (see CREDITS.md) ->
// assets/glb/<game-species>.glb, ready for the in-game pilot flag.
//
//   mkdir -p /tmp/glbpilot/out
//   # download the six source GLBs listed in CREDITS.md into /tmp/glbpilot/
//   cd tools/glb-pilot && npm install && node process.mjs
//   cp /tmp/glbpilot/out/{grouper,barracuda,lionfish,parrot,tuna,cero}.glb ../../assets/glb/
//
// What it does per species: decimate (meshoptimizer simplify, ratio
// RATIO / error ERR env) to a Quest budget, remap axes to game space
// (head +X, snout x=0.512, tail tip at the species totalLen so sizeCm
// and analytic hit zones are unchanged), strip embedded textures
// (runtime re-skins with our generated sheets via the triplanar body
// shader), regenerate flank UVs from body position, drop the Swim/
// Idle clips (the game beatPhase drives Tail_1/Tail_2/Fin_L/Fin_R).
// Node pivots are preserved in unit space for that animation.
import { NodeIO } from '@gltf-transform/core';
import { weld, simplify, prune, dedup } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import fs from 'node:fs';
import crypto from 'node:crypto';

// game species -> source file, morph depth, tail totalLen (0.512+0.47+tailExt*tailS from index.html)
const PILOT = {
  grouper:   { src:'vinish-grouper.glb',           depth:0.30, totalLen:0.512+0.47+0.17*0.80, preset:{peak:0.63,ped:0.15,head:0.85,snout:0.45,top:0.50} },
  barracuda: { src:'vinish-barracuda.glb',         depth:0.15, totalLen:0.512+0.47+0.185*0.95, preset:{peak:0.54,ped:0.12,head:0.56,snout:0.17,top:0.50} },
  lionfish:  { src:'vinish-lionfish.glb',          depth:0.38, totalLen:0.512+0.47+0.17*0.85, preset:{peak:0.66,ped:0.13,head:0.74,snout:0.30,top:0.52} },
  parrot:    { src:'vinish-parrotfish.glb',        depth:0.34, totalLen:0.512+0.47+0.18*0.90, preset:{peak:0.66,ped:0.13,head:0.74,snout:0.30,top:0.52} },
  tuna:      { src:'vinish-bluefin-tuna.glb',      depth:0.30, totalLen:0.512+0.47+0.18*1.08, preset:{peak:0.60,ped:0.10,head:0.60,snout:0.20,top:0.50} },
  cero:      { src:'vinish-atlantic-mackerel.glb', depth:0.19, totalLen:0.512+0.47+0.185*0.95, preset:{peak:0.60,ped:0.10,head:0.60,snout:0.20,top:0.50} },
};
const RATIO = parseFloat(process.env.RATIO || '0.30');
const ERR = parseFloat(process.env.ERR || '0.004');
const lerp=(a,b,t)=>a+(b-a)*t, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function profileAt(pts,t){ for(let i=1;i<pts.length;i++){ if(t<=pts[i][0]){ const a=pts[i-1],b=pts[i]; let u=(t-a[0])/(b[0]-a[0]); u=u*u*(3-2*u); return lerp(a[1],b[1],u);} } return pts[pts.length-1][1]; }
function heightAt(cfg,t){ const m=cfg.preset,a=m.peak;
  const pts=[[0,m.ped],[a*0.28,lerp(m.ped,0.58,0.6)],[a*0.58,0.84],[a*0.82,0.97],[a,1],[lerp(a,1,0.42),m.head],[0.93,lerp(m.head,m.snout,0.55)],[1,m.snout]];
  return profileAt(pts,clamp(t,0,1))*cfg.depth; }

const io = new NodeIO();
const stats = {};
for (const [id,cfg] of Object.entries(PILOT)) {
  const srcPath = `${process.env.GLB_SRC_DIR || '/tmp/glbpilot'}/${cfg.src}`;
  const origBytes = fs.statSync(srcPath).size;
  const sha = crypto.createHash('sha256').update(fs.readFileSync(srcPath)).digest('hex');
  const doc = await io.read(srcPath);
  const root = doc.getRoot();
  // world translations (no rotation/scale in these files; assert)
  const worldT = new Map();
  const walk = (node, parentT) => {
    const r=node.getRotation(), s=node.getScale();
    if (Math.abs(r[3]-1)>1e-6 || s.some(v=>Math.abs(v-1)>1e-6)) throw new Error(id+' unexpected node rot/scale '+node.getName());
    const t=node.getTranslation();
    const w=[parentT[0]+t[0],parentT[1]+t[1],parentT[2]+t[2]];
    worldT.set(node,w);
    node.listChildren().forEach(c=>walk(c,w));
  };
  root.listScenes()[0].listChildren().forEach(n=>walk(n,[0,0,0]));
  // bounds: all prims + skin-only, in original world space (z=head+)
  let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9],smn=[1e9,1e9,1e9],smx=[-1e9,-1e9,-1e9];
  let origTris=0;
  for (const node of root.listNodes()) {
    const mesh=node.getMesh(); if(!mesh) continue;
    const w=worldT.get(node);
    for (const prim of mesh.listPrimitives()) {
      origTris += prim.getIndices().getCount()/3;
      const pos=prim.getAttribute('POSITION'), isSkin=(prim.getMaterial()?.getName()||'').startsWith('Skin');
      const v=[0,0,0];
      for(let i=0;i<pos.getCount();i++){ pos.getElement(i,v);
        for(let a=0;a<3;a++){ const c=v[a]+w[a]; mn[a]=Math.min(mn[a],c); mx[a]=Math.max(mx[a],c);
          if(isSkin){ smn[a]=Math.min(smn[a],c); smx[a]=Math.max(smx[a],c);} } }
    }
  }
  const origLen = mx[2]-mn[2];                    // total incl tail fin, original z
  const scale = cfg.totalLen/origLen;
  const axisY = (smn[1]+smx[1])/2;                // body axis from skin bounds
  const snoutZ = smx[2];                          // skin snout -> game x=+0.512
  // game pos from original world pos: x=(z-snoutZ)*scale+0.512, y=(y-axisY)*scale, z=-x*scale
  const toGame = (p)=>[ (p[2]-snoutZ)*scale+0.512, (p[1]-axisY)*scale, -p[0]*scale ];
  const pivotGame = new Map();
  for (const [node,w] of worldT) pivotGame.set(node, node.getName()===root.listScenes()[0].listChildren()[0].getName() ? [0,0,0] : toGame(w));
  // root pivot forced origin; children pivots relative to parent pivot
  const parentOf=new Map();
  root.listNodes().forEach(n=>n.listChildren().forEach(c=>parentOf.set(c,n)));
  for (const node of root.listNodes()) {
    const mesh=node.getMesh();
    const pg=pivotGame.get(node), w=worldT.get(node);
    if (mesh) for (const prim of mesh.listPrimitives()) {
      const pos=prim.getAttribute('POSITION'), nor=prim.getAttribute('NORMAL');
      const isSkin=(prim.getMaterial()?.getName()||'').startsWith('Skin');
      const v=[0,0,0], nv=[0,0,0];
      const uvArr = isSkin ? new Float32Array(pos.getCount()*2) : null;
      for(let i=0;i<pos.getCount();i++){
        pos.getElement(i,v);
        const g=toGame([v[0]+w[0],v[1]+w[1],v[2]+w[2]]);
        pos.setElement(i,[g[0]-pg[0],g[1]-pg[1],g[2]-pg[2]]);
        if(nor){ nor.getElement(i,nv); const nn=[nv[2],nv[1],-nv[0]]; const l=Math.hypot(...nn)||1; nor.setElement(i,nn.map(x=>x/l)); }
        if(uvArr){ const t=clamp(g[0]+0.5,0,1); uvArr[i*2]=t; uvArr[i*2+1]=clamp(0.5+g[1]/Math.max(0.02,heightAt(cfg,t)),0.02,0.98); }
      }
      prim.setAttribute('TANGENT',null);
      if(isSkin){
        let uv=prim.getAttribute('TEXCOORD_0');
        if(!uv){ uv=doc.createAccessor().setType('VEC2'); prim.setAttribute('TEXCOORD_0',uv); }
        uv.setArray(uvArr);
      } else prim.setAttribute('TEXCOORD_0',null);
    }
    const parent=parentOf.get(node);
    const pp=parent?pivotGame.get(parent):[0,0,0];
    node.setTranslation([pg[0]-pp[0],pg[1]-pp[1],pg[2]-pp[2]]);
  }
  // strip embedded textures (runtime applies our triplanar sheets); skin -> white
  for (const mat of root.listMaterials()) {
    mat.setBaseColorTexture(null); mat.setNormalTexture(null);
    mat.setMetallicRoughnessTexture(null); mat.setEmissiveTexture(null); mat.setOcclusionTexture(null);
    if ((mat.getName()||'').startsWith('Skin')) mat.setBaseColorFactor([1,1,1,1]);
  }
  root.listAnimations().forEach(a=>a.dispose()); // driven by game beatPhase instead
  await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: RATIO, error: ERR, lockBorder: true }), dedup(), prune({ keepAttributes: true })) /* keep regenerated flank UVs: no material texture in file, runtime re-skins */;
  root.getAsset().generator = 'Spearo GLB pilot: decimated, axis/scale-normalized to game unit space, textures stripped for triplanar re-skin (modified from vinish.dev CC BY 4.0 original)';
  const out=`${process.env.GLB_OUT_DIR || '/tmp/glbpilot/out'}/${id}.glb`;
  await io.write(out, doc);
  // final stats
  let tris=0, prims=0; const bmn=[1e9,1e9,1e9],bmx=[-1e9,-1e9,-1e9];
  const doc2=await io.read(out); const r2=doc2.getRoot();
  const wT=new Map(); const walk2=(n,p)=>{const t=n.getTranslation();const w=[p[0]+t[0],p[1]+t[1],p[2]+t[2]];wT.set(n,w);n.listChildren().forEach(c=>walk2(c,w));};
  r2.listScenes()[0].listChildren().forEach(n=>walk2(n,[0,0,0]));
  for(const node of r2.listNodes()){ const mesh=node.getMesh(); if(!mesh)continue; const w=wT.get(node);
    for(const prim of mesh.listPrimitives()){ prims++; tris+=prim.getIndices().getCount()/3;
      const pos=prim.getAttribute('POSITION'); const v=[0,0,0];
      for(let i=0;i<pos.getCount();i++){pos.getElement(i,v); for(let a=0;a<3;a++){const c=v[a]+w[a]; bmn[a]=Math.min(bmn[a],c); bmx[a]=Math.max(bmx[a],c);}} } }
  stats[id]={src:cfg.src,sha256:sha,origBytes,origTris,origLenM:+origLen.toFixed(3),
    outBytes:fs.statSync(out).size,tris,prims,
    bounds:{min:bmn.map(x=>+x.toFixed(3)),max:bmx.map(x=>+x.toFixed(3))},
    depthOverLen:+((bmx[1]-bmn[1])/(bmx[0]-bmn[0])).toFixed(3),
    widthOverLen:+((bmx[2]-bmn[2])/(bmx[0]-bmn[0])).toFixed(3),
    nodes:r2.listNodes().map(n=>n.getName()),copyright:r2.getAsset().copyright};
  console.log(id, JSON.stringify(stats[id]));
}
fs.writeFileSync(`${process.env.GLB_OUT_DIR || '/tmp/glbpilot/out'}/stats.json`,JSON.stringify(stats,null,2));
