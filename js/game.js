/* TypeDrive City v1.0 — main game */
import * as C from './config.js';
import { unlock, updateEngine, sfx, setEnabled, setVolume, isEnabled, getVolume } from './audio.js';

let THREE;
try { THREE = await import('https://unpkg.com/three@0.169.0/build/three.module.js'); }
catch (e1) {
  try { THREE = await import('https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js'); }
  catch (e2) { window.showErr('Could not load the 3D engine. Check your connection and refresh.'); throw e2; }
}
const loadingEl = document.getElementById('loading');
if (loadingEl) loadingEl.classList.add('hidden');

const STUB = { textContent:'', innerHTML:'', value:'', style:{}, dataset:{},
  classList:{ add(){}, remove(){}, toggle(){}, contains(){ return false; } },
  addEventListener(){}, focus(){}, getContext(){ return null; }, closest(){ return null; } };
const $ = id => document.getElementById(id) || STUB;
$('ver').textContent = 'TypeDrive City ' + C.VERSION;

const { LS, LANES, ROAD_HALF, SPACING, INT_HALF, BLOCK_LEN, SIDE_LIMIT, POOL,
        ACTIONS, LABEL, ALPHA, TIERS, RACE_DIST, DRIVE } = C;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const mod = (n, m) => ((n % m) + m) % m;

/* cached DOM writes — no per-frame churn */
const txt = {};
function setText(id, v){ v = String(v); if (txt[id] === v) return; txt[id] = v; $(id).textContent = v; }
function setHTML(id, v){ const k = 'h:'+id; if (txt[k] === v) return; txt[k] = v; $(id).innerHTML = v; }
function setW(id, v){ const k = 'w:'+id; if (txt[k] === v) return; txt[k] = v; $(id).style.width = v; }

/* ===== quality ===== */
const isMobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || innerWidth < 760;
let qualityMode = LS.get('tdcQuality', 'auto');
let qLevel = qualityMode === 'auto' ? (isMobile ? 'medium' : 'high') : qualityMode;
let Q = C.QUALITY[qLevel];

const renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:'high-performance' });
renderer.domElement.id = 'gl';
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pr));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = Q.shadows;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fc1e8);
scene.fog = new THREE.Fog(0x9fc1e8, 90, 330);
const BASE_FOV = 62;
const camera = new THREE.PerspectiveCamera(BASE_FOV, innerWidth / innerHeight, 0.1, 900);

const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x30343c, 1.2); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d8, 2.6);
sun.castShadow = Q.shadows; sun.shadow.mapSize.set(Q.shadow, Q.shadow);
sun.shadow.camera.left = -42; sun.shadow.camera.right = 42;
sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -28;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 210;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
const HAS_SHADOW_INTENSITY = ('intensity' in sun.shadow);
scene.add(sun); scene.add(sun.target);

function applyQuality(level){
  qLevel = level; Q = C.QUALITY[level];
  renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pr));
  renderer.shadowMap.enabled = Q.shadows;
  sun.castShadow = Q.shadows;
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
}

/* ===== procedural textures ===== */
function canvasTex(w, h, draw, repeat, srgb = true){
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = Q.aniso;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  return t;
}
const asphaltTex = canvasTex(256, 256, (x, w, h) => {
  x.fillStyle = '#2b2f33'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 2400; i++) {
    const v = 30 + Math.random() * 40;
    x.fillStyle = `rgba(${v},${v+3},${v+6},${0.3 + Math.random() * 0.4})`;
    x.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
  }
}, [2, 180]);
const pavementTex = canvasTex(128, 128, (x, w, h) => {
  x.fillStyle = '#8f8f8f'; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(0,0,0,.24)'; x.lineWidth = 2;
  for (let i = 0; i <= w; i += 32) {
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke();
    x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke();
  }
}, [1, 24]);
const grassTex = canvasTex(128, 128, (x, w, h) => {
  x.fillStyle = '#4b6b45'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 850; i++) {
    x.fillStyle = Math.random() < 0.5 ? 'rgba(92,132,82,.5)' : 'rgba(50,80,45,.5)';
    x.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
}, [40, 90]);
const blobTex = canvasTex(128, 128, (x, w, h) => {
  const g = x.createRadialGradient(w/2, h/2, 2, w/2, h/2, w/2);
  g.addColorStop(0, 'rgba(0,0,0,.72)'); g.addColorStop(0.55, 'rgba(0,0,0,.34)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
}, null, false);
const beamTex = (() => {
  const s = 256, cv = document.createElement('canvas'); cv.width = s; cv.height = s;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(s, s);
  for (let y = 0; y < s; y++) {
    const along = y / (s - 1), spread = 0.045 + along * 0.44;
    for (let xp = 0; xp < s; xp++) {
      const u = xp / (s - 1) - 0.5, d = Math.abs(u) / spread;
      let a = Math.max(0, 1 - d * d);
      a *= Math.max(0, 1 - Math.pow(along, 1.5));
      a *= Math.min(1, along * 7);
      const i = (y * s + xp) * 4;
      img.data[i] = 255; img.data[i+1] = 243; img.data[i+2] = 206; img.data[i+3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
})();
function facadeTex(baseHex){
  return canvasTex(128, 256, (x, w, h) => {
    const c = new THREE.Color(baseHex);
    x.fillStyle = `rgb(${(c.r*255)|0},${(c.g*255)|0},${(c.b*255)|0})`;
    x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,255,255,.045)';
    for (let i = 0; i < 30; i++) x.fillRect(0, i*8, w, 1);
    x.fillStyle = 'rgba(0,0,0,.08)';
    for (let i = 0; i < 360; i++) x.fillRect(Math.random()*w, Math.random()*h, 2.5, 1);
    for (let r = 0; r < 8; r++) for (let col = 0; col < 4; col++) {
      x.fillStyle = 'rgba(18,28,45,.86)'; x.fillRect(10 + col*28, 12 + r*30, 16, 18);
      x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(10 + col*28, 12 + r*30, 16, 3);
    }
  }, [1, 1]);
}
const winTex = canvasTex(64, 64, (x) => {
  x.clearRect(0, 0, 64, 64);
  for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) {
    if (Math.random() < 0.38) continue;
    x.fillStyle = Math.random() < 0.25 ? 'rgba(173,216,255,.95)' : 'rgba(255,224,160,.95)';
    x.fillRect(5 + c*12, 5 + r*10, 7, 6);
  }
});

/* ===== materials and shared geometry ===== */
const M = {
  road: new THREE.MeshStandardMaterial({ map:asphaltTex, roughness:0.92, metalness:0.02 }),
  cross: new THREE.MeshStandardMaterial({ color:0x33373c, roughness:0.9 }),
  grass: new THREE.MeshStandardMaterial({ map:grassTex, roughness:1 }),
  walk: new THREE.MeshStandardMaterial({ map:pavementTex, roughness:0.95 }),
  paint: new THREE.MeshStandardMaterial({ color:0xf2f2f2, roughness:0.58, emissive:0x1a1a1a }),
  pole: new THREE.MeshStandardMaterial({ color:0x44474d, roughness:0.52, metalness:0.55 }),
  dark: new THREE.MeshStandardMaterial({ color:0x151820, roughness:0.85 }),
  tyre: new THREE.MeshStandardMaterial({ color:0x111317, roughness:0.94 }),
  chrome: new THREE.MeshStandardMaterial({ color:0xd8dde3, roughness:0.24, metalness:0.86 }),
  glass: new THREE.MeshStandardMaterial({ color:0x142236, roughness:0.12, metalness:0.3, transparent:true, opacity:0.86 }),
  trunk: new THREE.MeshStandardMaterial({ color:0x6b4a2f, roughness:0.96 }),
  roof: new THREE.MeshStandardMaterial({ color:0x3a3f47, roughness:0.9 }),
  blue: new THREE.MeshBasicMaterial({ color:0x38bdf8, transparent:true, opacity:.8 }),
  yellow: new THREE.MeshBasicMaterial({ color:0xfacc15, transparent:true, opacity:.4 }),
  green: new THREE.MeshBasicMaterial({ color:0x4ade80, transparent:true, opacity:.45 }),
  finish: new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true, opacity:.85 }),
  signFrame: new THREE.MeshStandardMaterial({ color:0x202733, roughness:0.42, metalness:0.48 }),
  signBack: new THREE.MeshStandardMaterial({ color:0x0f141c, roughness:0.65 }),
  blob: new THREE.MeshBasicMaterial({ map:blobTex, transparent:true, opacity:0.35, depthWrite:false }),
  beam: new THREE.MeshBasicMaterial({ map:beamTex, color:0xfff1c8, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false })
};
const lampMats = [];
function makeLampMat(hex){ const m = new THREE.MeshBasicMaterial({ color:hex }); m.userData.base = hex; lampMats.push(m); return m; }
M.lampOn = makeLampMat(0xffe9a8);
M.head = makeLampMat(0xfff4d0);
const facadeCache = C.BUILD_COLORS.map(h => new THREE.MeshStandardMaterial({ map:facadeTex(h), roughness:0.86 }));
const leafMats = C.LEAF_COLORS.map(h => new THREE.MeshStandardMaterial({ color:h, roughness:0.9 }));

const G = {
  carBody: new THREE.BoxGeometry(2.1, 0.62, 4.25),
  carCabin: new THREE.BoxGeometry(1.62, 0.55, 1.85),
  carHood: new THREE.BoxGeometry(1.82, 0.16, 1.25),
  carTrunk: new THREE.BoxGeometry(1.82, 0.16, 1.05),
  carGlass: new THREE.BoxGeometry(1.66, 0.38, 1.92),
  grill: new THREE.BoxGeometry(1.65, 0.22, 0.08),
  bumper: new THREE.BoxGeometry(2.18, 0.2, 0.16),
  wheel: new THREE.CylinderGeometry(0.45, 0.45, 0.34, 16),
  cap: new THREE.CylinderGeometry(0.24, 0.24, 0.36, 12),
  lightBox: new THREE.BoxGeometry(0.42, 0.2, 0.08),
  blob: new THREE.PlaneGeometry(3.4, 6.1),
  treeTrunk: new THREE.CylinderGeometry(0.22, 0.32, 2.8, 8),
  treeCrownA: new THREE.SphereGeometry(1.25, 12, 9),
  treeCrownB: new THREE.SphereGeometry(0.9, 10, 8),
  pole: new THREE.CylinderGeometry(0.16, 0.16, 7, 8),
  lampHalo: new THREE.PlaneGeometry(3.7, 3.7),
  glowQuad: new THREE.PlaneGeometry(1.15, 1.15),
  beamQuad: new THREE.PlaneGeometry(12, 34),
  bin: new THREE.CylinderGeometry(0.4, 0.35, 1.1, 8)
};

const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 1600), M.grass);
ground.rotation.x = -Math.PI/2; ground.position.y = -0.03; ground.receiveShadow = true; scene.add(ground);
const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF*2, 1600), M.road);
road.rotation.x = -Math.PI/2; road.receiveShadow = true; scene.add(road);

/* ===== stars ===== */
const starMat = new THREE.PointsMaterial({ color:0xffffff, size:1.7, sizeAttenuation:false, transparent:true, opacity:0, depthWrite:false, fog:false });
let stars;
{
  const n = 420, pos = new Float32Array(n*3);
  for (let i = 0; i < n; i++) {
    const th = Math.random()*Math.PI*2, ph = Math.random()*0.42+0.04, r = 460;
    pos[i*3] = Math.cos(th)*Math.sin(ph+0.25)*r;
    pos[i*3+1] = Math.cos(ph)*r*0.75+90;
    pos[i*3+2] = Math.sin(th)*Math.sin(ph+0.25)*r;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  stars = new THREE.Points(g, starMat); stars.frustumCulled = false; scene.add(stars);
}

/* ===== models ===== */
function makeBlobShadow(sx = 1, sz = 1, opacity = 0.35){
  const m = M.blob.clone(); m.opacity = opacity;
  const p = new THREE.Mesh(G.blob, m);
  p.rotation.x = -Math.PI/2; p.scale.set(sx, sz, 1); p.position.y = 0.025;
  return p;
}
function buildTree(){
  const g = new THREE.Group();
  const tr = new THREE.Mesh(G.treeTrunk, M.trunk); tr.position.y = 1.4; tr.castShadow = true; g.add(tr);
  const mat = leafMats[(Math.random()*leafMats.length)|0];
  const a = new THREE.Mesh(G.treeCrownA, mat); a.position.set(0, 3.35, 0); a.castShadow = true; g.add(a);
  const b = new THREE.Mesh(G.treeCrownB, mat); b.position.set(0.72, 3.72, 0.25); b.castShadow = true; g.add(b);
  const c = new THREE.Mesh(G.treeCrownB, mat); c.position.set(-0.62, 3.85, -0.18); c.castShadow = true; g.add(c);
  const d = new THREE.Mesh(G.treeCrownB, mat); d.position.set(0.08, 4.35, 0.05); d.castShadow = true; g.add(d);
  g.add(makeBlobShadow(0.95, 0.75, 0.2));
  return g;
}
function buildCar(color, isPlayer = false){
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness:0.28, metalness:0.48 });
  const body = new THREE.Mesh(G.carBody, paint); body.position.y = 0.72; body.castShadow = true; g.add(body);
  const hood = new THREE.Mesh(G.carHood, paint); hood.position.set(0, 1.07, 1.24); hood.castShadow = true; g.add(hood);
  const trunk = new THREE.Mesh(G.carTrunk, paint); trunk.position.set(0, 1.05, -1.42); trunk.castShadow = true; g.add(trunk);
  const cabin = new THREE.Mesh(G.carCabin, paint); cabin.position.set(0, 1.38, -0.28); cabin.castShadow = true; g.add(cabin);
  const glass = new THREE.Mesh(G.carGlass, M.glass); glass.position.set(0, 1.43, -0.28); g.add(glass);
  const grill = new THREE.Mesh(G.grill, M.dark); grill.position.set(0, 0.77, 2.18); g.add(grill);
  const bF = new THREE.Mesh(G.bumper, M.chrome); bF.position.set(0, 0.48, 2.24); g.add(bF);
  const bR = new THREE.Mesh(G.bumper, M.chrome); bR.position.set(0, 0.48, -2.24); g.add(bR);

  const wheels = [];
  for (const [x, z] of [[-1.04,1.38],[1.04,1.38],[-1.04,-1.36],[1.04,-1.36]]) {
    const w = new THREE.Mesh(G.wheel, M.tyre);
    w.rotation.z = Math.PI/2; w.position.set(x, 0.43, z); w.castShadow = true; g.add(w);
    const cap = new THREE.Mesh(G.cap, M.chrome); cap.rotation.z = Math.PI/2; w.add(cap);
    wheels.push(w);
  }
  const tailMat = new THREE.MeshBasicMaterial({ color:0x7a1a1a });
  for (const x of [-0.62, 0.62]) {
    const l = new THREE.Mesh(G.lightBox, M.head); l.position.set(x, 0.84, 2.19); g.add(l);
    const r = new THREE.Mesh(G.lightBox, tailMat); r.position.set(x, 0.84, -2.19); g.add(r);
  }
  const blob = makeBlobShadow(0.9, 1.0, 0.32); g.add(blob);
  g.userData.wheels = wheels; g.userData.tail = tailMat; g.userData.blob = blob;

  if (isPlayer) {
    const lights = [];
    for (const x of[-0.62, 0.62]) {
      const s = new THREE.SpotLight(0xfff1c8, 0, 70, 0.53, 0.82, 1.25);
      s.castShadow = false;
      s.position.set(x, 0.9, 2.08);
      s.target.position.set(x*1.65, -0.2, 31);
      g.add(s); g.add(s.target); lights.push(s);
      const glow = new THREE.Mesh(G.glowQuad,
        new THREE.MeshBasicMaterial({ color:0xfff1c8, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, fog:false }));
      glow.position.set(x, 0.86, 2.24); g.add(glow); lights.push(glow);
    }
    const beam = new THREE.Mesh(G.beamQuad, M.beam.clone());
    beam.rotation.x = -Math.PI/2; beam.position.set(0, 0.045, 18);
    g.add(beam);
    g.userData.headlights = lights; g.userData.beam = beam;
  }

  scene.add(g);
  return g;
}

/* ===== glow registry ===== */
const nightGlows = [], windowPanels = [];
function registerGlow(mesh, dayOpacity, nightOpacity){ nightGlows.push({ mesh, d:dayOpacity, n:nightOpacity }); }

/* ===== shop signs ===== */
const shopTexCache = new Map();
function shopTexture(shop){
  const key = shop.text;
  if (shopTexCache.has(key)) return shopTexCache.get(key);
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 128;
  const x = cv.getContext('2d');
  x.fillStyle = shop.bg; x.fillRect(0, 0, 384, 128);
  x.strokeStyle = shop.ink; x.lineWidth = 7; x.strokeRect(8, 8, 368, 112);
  x.fillStyle = shop.ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = 'bold 64px "Segoe UI",sans-serif'; x.shadowColor = shop.ink; x.shadowBlur = 20;
  x.fillText(shop.text, 192, 68);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  shopTexCache.set(key, t); return t;
}
function makeShopSign(){
  const shop = C.SHOPS[(Math.random()*C.SHOPS.length)|0];
  const g = new THREE.Group();
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2), new THREE.MeshBasicMaterial({ map:shopTexture(shop), transparent:true, opacity:.58 }));
  g.add(panel);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 3.1),
    new THREE.MeshBasicMaterial({ color:new THREE.Color(shop.ink), transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, fog:false }));
  glow.position.z = -0.06; g.add(glow);
  registerGlow(panel, .58, 1); registerGlow(glow, 0, .34);
  return g;
}

/* ===== world blocks ===== */
function buildBlock(){
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(3, 0.35, BLOCK_LEN), M.walk);
    walk.position.set(s*(ROAD_HALF+1.5), 0.175, 0); walk.receiveShadow = true; g.add(walk);
    const kerb = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.36, BLOCK_LEN), M.paint);
    kerb.position.set(s*(ROAD_HALF+0.1), 0.18, 0); g.add(kerb);
  }
  for (let z = -BLOCK_LEN/2+4; z < BLOCK_LEN/2-4; z += 11) {
    for (const x of [-4.4, 0, 4.4]) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 4.5), M.paint);
      d.position.set(x, 0.032, z); g.add(d);
    }
  }

  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const h = 11+Math.random()*36, w = 9+Math.random()*9, dep = 13+Math.random()*7;
      const bx = s*(ROAD_HALF+11+Math.random()*8);
      const bz = -BLOCK_LEN/2+12+i*22+Math.random()*5;
      const base = facadeCache[(Math.random()*facadeCache.length)|0];
      const mat = base.clone(); mat.map = base.map.clone(); mat.map.repeat.set(Math.max(1, Math.round(w/8)), Math.max(1, Math.round(h/14))); mat.map.needsUpdate = true;
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, dep), mat);
      b.position.set(bx, h/2, bz); b.castShadow = true; b.receiveShadow = true; g.add(b);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(w+0.4, 0.38, dep+0.4), M.roof);
      lip.position.set(bx, h+0.1, bz); lip.castShadow = true; g.add(lip);
      const roofUnit = new THREE.Mesh(new THREE.BoxGeometry(w*.38, 1.1+Math.random()*1.2, dep*.36), M.roof);
      roofUnit.position.set(bx+(Math.random()-.5)*w*.32, h+.65, bz+(Math.random()-.5)*dep*.32); roofUnit.castShadow = true; g.add(roofUnit);

      const wt = winTex.clone(); wt.repeat.set(Math.max(1, Math.round(w/4)), Math.max(1, Math.round(h/4))); wt.needsUpdate = true;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(w*.92, h*.9),
        new THREE.MeshBasicMaterial({ map:wt, transparent:true, opacity:0, depthWrite:false }));
      win.position.set(bx + (s>0 ? -w/2-.06 : w/2+.06), h/2, bz);
      win.rotation.y = s>0 ? -Math.PI/2 : Math.PI/2; g.add(win); windowPanels.push(win);

      if (Math.random() < .5 && h > 14) {
        const sign = makeShopSign();
        sign.position.set(bx + (s>0 ? -w/2-.2 : w/2+.2), 6.5+Math.random()*3, bz);
        sign.rotation.y = s>0 ? -Math.PI/2 : Math.PI/2; g.add(sign);
      }
    }

    for (let i = 0; i < 4; i++) {
      const lp = new THREE.Group();
      const p = new THREE.Mesh(G.pole, M.pole); p.position.y = 3.5; p.castShadow = true; lp.add(p);
      const a = new THREE.Mesh(new THREE.BoxGeometry(2.2, .18, .18), M.pole); a.position.set(s*-1.1, 7, 0); lp.add(a);
      const l = new THREE.Mesh(new THREE.BoxGeometry(1, .3, .5), M.lampOn); l.position.set(s*-2.1, 6.9, 0); lp.add(l);
      const halo = new THREE.Mesh(G.lampHalo, new THREE.MeshBasicMaterial({ color:0xffe9a8, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, fog:false }));
      halo.position.set(s*-2.1, 6.8, .5); halo.rotation.y = s>0 ? -.2 : .2; lp.add(halo); registerGlow(halo, 0, .3);
      const pool = new THREE.Mesh(new THREE.CircleGeometry(4.5, 18), new THREE.MeshBasicMaterial({ color:0xffe9a8, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false }));
      pool.rotation.x = -Math.PI/2; pool.position.set(s*-2.1, .04, 0); lp.add(pool); registerGlow(pool, 0, .16);
      lp.position.set(s*(ROAD_HALF+2.2), 0, -BLOCK_LEN/2+16+i*33); g.add(lp);
    }

    for (let i = 0; i < 5; i++) {
      const tr = buildTree();
      tr.position.set(s*(ROAD_HALF+.9), .25, -BLOCK_LEN/2+9+i*26+Math.random()*6);
      tr.rotation.y = Math.random()*Math.PI*2;
      g.add(tr);
    }

    for (let i = 0; i < 3; i++) {
      const pc = buildCar(C.CAR_COLORS[(Math.random()*C.CAR_COLORS.length)|0]);
      pc.position.set(s*8.7, 0, -BLOCK_LEN/2+20+i*42+Math.random()*8);
      pc.rotation.y = Math.random()*.08;
      g.add(pc);
    }

    for (let i = 0; i < 2; i++) {
      const bin = new THREE.Mesh(G.bin, M.pole);
      bin.position.set(s*(ROAD_HALF+2.6), .9, -BLOCK_LEN/2+30+i*60);
      bin.castShadow = true; g.add(bin);
    }
  }
  scene.add(g); return g;
}
function buildLightPole(rotY){
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, 5.4, 8), M.pole); p.position.y = 2.7; g.add(p);
  const b = new THREE.Mesh(new THREE.BoxGeometry(.62, 1.75, .45), M.dark); b.position.y = 5.6; g.add(b);
  const lamps = [];
  [0xff2d2d, 0xffb020, 0x2bd96b].forEach((col, i) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(.2, 10, 8), new THREE.MeshBasicMaterial({ color:0x221d1d }));
    s.position.set(0, 6.15-i*.52, .25); s.userData.on = col; g.add(s); lamps.push(s);
  });
  g.rotation.y = rotY; g.userData.lamps = lamps; return g;
}
function setLamps(p, state){
  const i = state === 'red' ? 0 : state === 'amber' ? 1 : 2;
  p.userData.lamps.forEach((s, k) => s.material.color.setHex(k === i ? s.userData.on : 0x221d1d));
}
function buildIntersection(){
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.PlaneGeometry(150, INT_HALF*2), M.cross);
  c.rotation.x = -Math.PI/2; c.position.y = .012; c.receiveShadow = true; g.add(c);
  for (const z of [-INT_HALF+2.2, INT_HALF-2.2]) {
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, .02, 2.6), M.paint);
      b.position.set(-7.5+i*2.5, .035, z); g.add(b);
    }
  }
  const stop = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF*2-.8, .02, .6), M.paint);
  stop.position.set(0, .035, -INT_HALF+.5); g.add(stop);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const k = new THREE.Mesh(new THREE.BoxGeometry(3, .35, 3), M.walk);
    k.position.set(sx*(ROAD_HALF+1.5), .175, sz*(INT_HALF+1.5)); g.add(k);
    const st = new THREE.Mesh(new THREE.BoxGeometry(58, .35, 3), M.walk);
    st.position.set(sx*(ROAD_HALF+1.5+30.5), .175, sz*(INT_HALF+1.5)); g.add(st);
  }
  const mainPoles = [], crossPoles = [];
  for (const sx of [-1, 1]) {
    const p = buildLightPole(Math.PI);
    p.position.set(sx*(ROAD_HALF+1.6), .35, -(INT_HALF+1.6)); g.add(p); mainPoles.push(p);
    const q = buildLightPole(sx>0 ? -Math.PI/2 : Math.PI/2);
    q.position.set(sx*(ROAD_HALF+1.6), .35, INT_HALF+1.6); g.add(q); crossPoles.push(q);
  }
  const crossCars = [];
  for (let i = 0; i < 4; i++) {
    const k = buildCar(C.CAR_COLORS[(Math.random()*C.CAR_COLORS.length)|0]);
    k.userData.off = i*.27+Math.random()*.08; k.userData.dir = i%2 ? 1 : -1;
    k.position.set(0, 0, k.userData.dir>0 ? -5 : 5);
    k.rotation.y = k.userData.dir>0 ? Math.PI/2 : -Math.PI/2;
    k.visible = false; g.add(k); crossCars.push(k);
  }
  g.userData = { mainPoles, crossPoles, crossCars };
  scene.add(g); return g;
}
const blocks = [], junctions = [];
for (let i = 0; i < POOL; i++) { blocks.push(buildBlock()); junctions.push(buildIntersection()); }

const lightState = (i, t) => { const p = mod(t+i*6.7, C.LIGHT_CYCLE); return p < 9.5 ? 'green' : p < 11.2 ? 'amber' : 'red'; };
const crossState = (i, t) => { const p = mod(t+i*6.7, C.LIGHT_CYCLE); return p < 11.2 ? 'red' : p < 18.3 ? 'green' : 'amber'; };
const crossProg = (i, t) => (mod(t+i*6.7, C.LIGHT_CYCLE)-11.2)/7.1;

/* ===== traffic, racers, finish, objectives ===== */
const traffic = []; for (let i = 0; i < 10; i++) traffic.push(buildCar(C.CAR_COLORS[i%C.CAR_COLORS.length]));
function respawn(t, ahead){
  t.position.set(LANES[(Math.random()*4)|0], 0, ahead+120+Math.random()*200);
  t.userData.cruise = 6+Math.random()*7; t.userData.speed = t.userData.cruise;
}
const racers = []; for (let i = 0; i < 3; i++) racers.push(buildCar(C.RACER_COLORS[i]));

const finishGate = new THREE.Group();
{
  const l = new THREE.Mesh(new THREE.BoxGeometry(.5, 7, .5), M.finish); l.position.set(8.2, 3.5, 0);
  const r = l.clone(); r.position.x = -8.2;
  const t = new THREE.Mesh(new THREE.BoxGeometry(17, .6, .5), M.finish); t.position.y = 7;
  const line = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF*2, .04, 1.4), M.finish); line.position.y = .06;
  finishGate.add(l, r, t, line); finishGate.visible = false; scene.add(finishGate);
}
const objGroup = new THREE.Group(); scene.add(objGroup); objGroup.visible = false;
const gate = new THREE.Group();
{
  const l = new THREE.Mesh(new THREE.BoxGeometry(.35, 5, .35), M.blue); l.position.set(7.2, 2.5, 0);
  const r = l.clone(); r.position.x = -7.2;
  const t = new THREE.Mesh(new THREE.BoxGeometry(14.8, .35, .35), M.blue); t.position.y = 5;
  gate.add(l, r, t); objGroup.add(gate);
}
const dropZone = new THREE.Group();
{
  const z = new THREE.Mesh(new THREE.BoxGeometry(13, .04, 16), M.yellow); z.position.y = .08;
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(.25, 2.8, .25), M.yellow); p1.position.set(-7, 1.4, -8);
  const p2 = p1.clone(); p2.position.x = 7;
  dropZone.add(z, p1, p2); objGroup.add(dropZone);
}
const parkBay = new THREE.Group();
{
  const b = new THREE.Mesh(new THREE.BoxGeometry(4.8, .05, 14), M.green); b.position.set(-5.7, .09, 0); parkBay.add(b);
  for (const [x, z, w, d] of [[-8.2,0,.18,14],[-3.2,0,.18,14],[-5.7,7,5,.18],[-5.7,-7,5,.18]]) {
    const li = new THREE.Mesh(new THREE.BoxGeometry(w, .08, d), M.paint); li.position.set(x, .14, z); parkBay.add(li);
  }
  objGroup.add(parkBay);
}

/* ===== billboard system: repaint only changed board ===== */
const signTextures = {}, signCanvas = {}, signCache = {};
for (const a of ACTIONS) {
  const cv = document.createElement('canvas'); cv.width = C.SIGN_W; cv.height = C.SIGN_H;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Q.aniso;
  signCanvas[a] = cv; signTextures[a] = tex; signCache[a] = '';
}
function paintActionSign(a){
  const word = (prompts[a] || '').toUpperCase();
  const typed = (buffer && prompts[a] && prompts[a].startsWith(buffer)) ? buffer.toUpperCase() : '';
  const key = word + '|' + typed;
  if (signCache[a] === key) return;
  signCache[a] = key;
  const cv = signCanvas[a], ctx = cv.getContext('2d'), col = C.SIGN_COLORS[a];
  ctx.fillStyle = col.bg; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.strokeStyle = col.ink; ctx.lineWidth = 9; ctx.shadowColor = col.ink; ctx.shadowBlur = 18;
  ctx.strokeRect(14, 14, cv.width-28, cv.height-28);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,.82)'; ctx.font = 'bold 42px "Segoe UI",sans-serif'; ctx.shadowBlur = 10;
  ctx.fillText(LABEL[a], cv.width/2, 72);
  const size = word.length > 12 ? 78 : word.length > 8 ? 96 : 118;
  ctx.font = `bold ${size}px "Segoe UI",sans-serif`;
  const rest = word.slice(typed.length);
  const fullW = ctx.measureText(word).width, startX = cv.width/2 - fullW/2;
  ctx.textAlign = 'left'; ctx.shadowBlur = 20;
  ctx.fillStyle = '#fde68a'; ctx.fillText(typed, startX, 190);
  const tw = ctx.measureText(typed).width;
  ctx.fillStyle = col.ink; ctx.fillText(rest, startX+tw, 190);
  ctx.textAlign = 'center'; ctx.font = 'bold 27px "Segoe UI",sans-serif'; ctx.shadowBlur = 5;
  ctx.fillStyle = 'rgba(255,255,255,.58)'; ctx.fillText('TYPE TO DRIVE', cv.width/2, 278);
  signTextures[a].needsUpdate = true;
}
function buildSign(){
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.BoxGeometry(.45, 10, .45), M.pole); pole.position.y = 5; pole.castShadow = true; g.add(pole);
  const back = new THREE.Mesh(new THREE.BoxGeometry(10, 5.2, .3), M.signBack); back.position.set(0, 9.2, 0); back.castShadow = true; g.add(back);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(10.4, 5.6, .14), M.signFrame); frame.position.set(0, 9.2, .08); g.add(frame);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 4.7), new THREE.MeshBasicMaterial({ map:signTextures.accel, transparent:true }));
  panel.position.set(0, 9.2, .18); g.add(panel);
  const neon = new THREE.Mesh(new THREE.PlaneGeometry(13, 7.6),
    new THREE.MeshBasicMaterial({ color:0x4ade80, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, fog:false }));
  neon.position.set(0, 9.2, .02); g.add(neon);
  const tube = new THREE.Mesh(new THREE.BoxGeometry(10.6, .22, .22), new THREE.MeshBasicMaterial({ color:0x4ade80 }));
  tube.position.set(0, 12.1, .2); g.add(tube);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.8, .22, .5), M.lampOn); lamp.position.set(0, 12.5, .6); g.add(lamp);
  g.userData = { action:'accel', panel, neon, tube, flick:Math.random()*6.28 };
  g.visible = false; scene.add(g); return g;
}
const signs = [];
for (let i = 0; i < C.SIGNS_POOL; i++) signs.push(buildSign());
function setSignAction(s, action){
  if (s.userData.action === action) return;
  s.userData.action = action;
  s.userData.panel.material.map = signTextures[action];
  s.userData.panel.material.needsUpdate = true;
  s.userData.neon.material.color.setHex(C.SIGN_COLORS[action].hex);
  s.userData.tube.material.color.setHex(C.SIGN_COLORS[action].hex);
}
function repaintAllSigns(){ for (const a of ACTIONS) { signCache[a] = ''; paintActionSign(a); } }

/* ===== day-night ===== */
let timeMode = LS.get('tdcTime', 'cycle'), dayT = .18, nightAmt = 0, todName = 'DAY', sunHeight = 78;
const cA = new THREE.Color(), cB = new THREE.Color(), cOut = new THREE.Color();
function lerpHex(a, b, k){ cA.setHex(a); cB.setHex(b); cOut.copy(cA).lerp(cB, k); return cOut; }
function advanceTime(dt){
  if (paused) return;
  if (timeMode === 'cycle') dayT = (dayT + dt/C.DAY_CYCLE) % 1;
  else if (timeMode === 'day') dayT = .30;
  else if (timeMode === 'dusk') dayT = .645;
  else dayT = .82;

  const K = C.SKY_KEYS; let i = 0;
  while (i < K.length-2 && dayT > K[i+1].t) i++;
  const a = K[i], b = K[i+1];
  const k = clamp((dayT-a.t)/Math.max(.0001, b.t-a.t), 0, 1);
  const e = k*k*(3-2*k);

  scene.background.copy(lerpHex(a.sky, b.sky, e));
  scene.fog.color.copy(lerpHex(a.fog, b.fog, e));
  scene.fog.near = THREE.MathUtils.lerp(a.fogNear, b.fogNear, e);
  scene.fog.far = THREE.MathUtils.lerp(a.fogFar, b.fogFar, e);
  sun.color.copy(lerpHex(a.sun, b.sun, e));
  sun.intensity = THREE.MathUtils.lerp(a.sunI, b.sunI, e) * (1 - nightAmt*.75);
  hemi.color.copy(lerpHex(a.hemiSky, b.hemiSky, e));
  hemi.groundColor.copy(lerpHex(a.hemiGnd, b.hemiGnd, e));
  hemi.intensity = THREE.MathUtils.lerp(a.hemiI, b.hemiI, e);
  nightAmt = THREE.MathUtils.lerp(a.night, b.night, e);
  sunHeight = THREE.MathUtils.lerp(a.sunY, b.sunY, e);
  todName = nightAmt > .8 ? 'NIGHT' : nightAmt > .25 ? (dayT < .4 ? 'DAWN' : 'DUSK') : 'DAY';
  setText('tod', todName);
  const hour = Math.floor(dayT * 24), min = Math.floor((dayT*24-hour)*60);
  setText('clock', String(hour).padStart(2, '0') + ':' + String(min).padStart(2, '0'));
}

/* ===== typing ===== */
let prompts = { accel:'', brake:'', left:'', right:'' }, buffer = '', tier = 0;
function pickSet(){
  const t = TIERS[tier];
  if (t.kind === 'letter') {
    const p = ALPHA.split('').sort(() => Math.random()-.5);
    ACTIONS.forEach((a, i) => prompts[a] = p[i]);
    return;
  }
  const pool = t.words.slice().sort(() => Math.random()-.5);
  const chosen = [], used = new Set();
  for (const w of pool) {
    if (used.has(w[0])) continue;
    used.add(w[0]); chosen.push(w);
    if (chosen.length === 4) break;
  }
  while (chosen.length < 4) chosen.push(pool[chosen.length % pool.length]);
  ACTIONS.forEach((a, i) => prompts[a] = chosen[i]);
}
function newPrompts(){ pickSet(); buffer = ''; drawPrompts(); repaintAllSigns(); }

const promptsEl = $('prompts');
function drawPrompts(){
  $('mirror').classList.toggle('dim', !!rules.signs);
  promptsEl.innerHTML = ACTIONS.map(a => {
    const w = prompts[a];
    const typed = (buffer && w.startsWith(buffer)) ? buffer.length : 0;
    const html = `<u>${w.slice(0, typed).toUpperCase()}</u>${w.slice(typed).toUpperCase()}`;
    return `<div class="card" data-a="${a}" id="card-${a}"><div class="label">${LABEL[a]}</div><div class="word">${html}</div></div>`;
  }).join('');
  setText('hint', rules.signs ? 'Read the words from the neon billboards. The mirror still shows your controls.'
    : TIERS[tier].kind === 'letter' ? `Level: ${TIERS[tier].name} — type ${prompts.accel.toUpperCase()} to speed up`
    : `Level: ${TIERS[tier].name} — type "${prompts.accel}" to speed up`);
}
promptsEl.addEventListener('click', e => {
  const c = e.target.closest('.card');
  if (c && running && !paused) { unlock(); fire(c.dataset.a); }
});
function pulse(a){
  const el = $('card-'+a);
  el.classList.add('hit');
  setTimeout(() => el.classList.remove('hit'), 150);
}

/* ===== career and achievements ===== */
const statKeys = {
  dist:'tdcTotalDist', words:'tdcTotalWords', runs:'tdcRuns',
  races:'tdcRaceWinsTotal', bestWpm:'tdcBestWpm', time:'tdcTotalTime'
};
function achSet(){
  return new Set((LS.get('tdcAch', '') || '').split(',').filter(Boolean));
}
function saveAch(s){ LS.set('tdcAch', [...s].join(',')); }
function unlockAch(id){
  const s = achSet();
  if (s.has(id)) return;
  s.add(id); saveAch(s);
  const a = C.ACHIEVEMENTS.find(x => x.id === id);
  if (a) { toast('ACHIEVEMENT: '+a.name, '#fbbf24'); sfx.ach(); }
}
function addStat(k, n){ LS.set(k, Math.round(LS.num(k, 0) + n)); }
function paintMenuStats(){
  setText('bestEasy', LS.num('tdcBestEasy', 0));
  setText('bestNormal', LS.num('tdcBestNormal', 0));
  setText('bestRace', LS.num('tdcBestRace', 0));
}
function paintCareer(){
  const dist = LS.num(statKeys.dist, 0), time = LS.num(statKeys.time, 0);
  setText('statDist', Math.round(dist).toLocaleString()+' m');
  setText('statWords', LS.num(statKeys.words, 0).toLocaleString());
  setText('statRuns', LS.num(statKeys.runs, 0));
  setText('statWins', LS.num(statKeys.races, 0));
  setText('statWpm', LS.num(statKeys.bestWpm, 0));
  setText('statTime', Math.round(time/60)+'m');
  const got = achSet();
  setHTML('achList', C.ACHIEVEMENTS.map(a => {
    const ok = got.has(a.id);
    return `<div class="ach ${ok ? 'got' : 'locked'}"><div class="mark">${ok ? '✓' : '•'}</div><div><div class="nm">${a.name}</div><div class="ds">${a.desc}</div></div></div>`;
  }).join(''));
}

/* ===== state ===== */
let speed = 0, targetSpeed = DRIVE.CRUISE_FLOOR, lateral = 0, targetLateral = 0, carZ = 0, heading = 0;
let throttleWord = 0, braking = 0, boost = 0;
let score = 0, combo = 1, correct = 0, wrong = 0, chars = 0, wordsDone = 0;
let violations = 0, elapsed = 0, running = false, paused = false, judged = {};
let runMode = 'easy', raceIndex = 0, finished = false, tutorial = false, tutorialStep = 0;
let objType = 0, objZ = 0, objHold = 0, maxSpeed = C.MAX_SPEED_NORMAL;
let countdown = 0, lastWarnBeep = 0, headlightAmt = 0, driverName = 'Driver';
let rules = { lights:false, obj:false, race:false, traffic:false, signs:false };

const car = buildCar(C.PLAYER_COLOR, true);
const toastEl = $('toast'); let toastT = 0;
function toast(m, c){
  toastEl.textContent = m; toastEl.style.color = c || '#4ade80'; toastEl.style.opacity = 1; toastT = 1.2;
}
function refreshRules(){
  const prevSigns = rules.signs;
  if (tutorial) {
    rules.lights = false; rules.obj = false; rules.race = false; rules.traffic = false; rules.signs = false;
  } else if (runMode === 'easy') {
    rules.lights = false; rules.obj = false; rules.race = false; rules.traffic = false;
    rules.signs = carZ > C.EASY_SIGNS_AT;
  } else if (runMode === 'normal') {
    rules.lights = true; rules.obj = true; rules.race = false; rules.traffic = true;
    rules.signs = carZ > C.NORMAL_SIGNS_AT;
  } else {
    rules.lights = false; rules.obj = false; rules.race = true;
    rules.traffic = raceIndex === 2 || raceIndex === 4;
    rules.signs = raceIndex === 3 || raceIndex === 4;
  }
  if (prevSigns !== rules.signs) {
    drawPrompts(); repaintAllSigns();
    if (rules.signs) { toast('WORDS ON NEON BILLBOARDS', '#fbbf24'); sfx.levelUp(); unlockAch('neon'); }
  }
}
function fire(a){
  pulse(a); correct++; chars += prompts[a].length; wordsDone++;
  score += 10*combo + prompts[a].length*2;
  combo = Math.min(combo+1, 15);
  if (combo >= 15) unlockAch('combo');
  if (rules.race) {
    const was = boost;
    boost = Math.min(boost + .45 + prompts[a].length*.05, 3.2);
    if (was <= 0) sfx.boost();
  }
  if (a === 'accel') {
    targetSpeed = Math.min(maxSpeed + (boost>0 ? 7 : 0), targetSpeed + DRIVE.WORD_BOOST);
    throttleWord = .35;
  }
  if (a === 'brake') {
    braking = .55;
    targetSpeed = Math.max(0, targetSpeed - DRIVE.BRAKE_CUT);
    sfx.brake();
  }
  if (a === 'left') targetLateral = clamp(targetLateral - DRIVE.LANE_STEP, -SIDE_LIMIT, SIDE_LIMIT);
  if (a === 'right') targetLateral = clamp(targetLateral + DRIVE.LANE_STEP, -SIDE_LIMIT, SIDE_LIMIT);
  sfx.word();
  tutorialAdvance(a);
  newPrompts();
}
function miss(){
  wrong++; combo = 1; score = Math.max(0, score-5);
  buffer = ''; drawPrompts(); repaintAllSigns(); sfx.wrong();
}

addEventListener('keydown', e => {
  unlock();
  if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
    if (running) togglePause();
    else if (!$('settings').classList.contains('hidden')) closeSettings();
    return;
  }
  if (!running || paused) return;
  if (e.key === 'ArrowUp') { targetSpeed = Math.min(maxSpeed, targetSpeed + 1.2); return; }
  if (e.key === 'ArrowDown') { braking = .35; targetSpeed = Math.max(0, targetSpeed - 2); return; }
  if (e.key === 'ArrowLeft') { targetLateral = clamp(targetLateral - DRIVE.NUDGE, -SIDE_LIMIT, SIDE_LIMIT); return; }
  if (e.key === 'ArrowRight') { targetLateral = clamp(targetLateral + DRIVE.NUDGE, -SIDE_LIMIT, SIDE_LIMIT); return; }
  if (countdown > 0) return;
  const k = e.key.toLowerCase();
  if (k.length !== 1 || !ALPHA.includes(k)) return;
  if (TIERS[tier].kind === 'letter') {
    const hit = ACTIONS.find(a => prompts[a] === k);
    if (hit) fire(hit); else miss();
  } else {
    const next = buffer + k;
    const match = ACTIONS.find(a => prompts[a].startsWith(next));
    if (!match) { miss(); return; }
    buffer = next; drawPrompts();
    if (rules.signs) paintActionSign(match);
    sfx.key();
    if (prompts[match] === buffer) fire(match);
  }
});

const flash = $('flash');
function crash(){
  combo = 1; speed *= .35; targetSpeed = Math.min(targetSpeed, speed+3); score = Math.max(0, score-25); sfx.crash();
  flash.style.opacity = .55; setTimeout(() => flash.style.opacity = 0, 160);
}
function updateTier(){
  if (rules.race || tutorial) return;
  const step = runMode === 'easy' ? C.EASY_STEP : C.NORMAL_STEP;
  const want = Math.min(TIERS.length-1, Math.floor(carZ/step));
  if (want !== tier) { tier = want; newPrompts(); toast('LEVEL UP: '+TIERS[tier].name, '#fbbf24'); sfx.levelUp(); }
}

/* ===== tutorial ===== */
const TUT = [
  { title:'STEP 1 OF 5', text:'Type the ACCELERATE card in the mirror. That is your gas pedal.', need:'accel' },
  { title:'STEP 2 OF 5', text:'Nice. Now type LEFT or RIGHT. The car glides into the next lane.', need:'turn' },
  { title:'STEP 3 OF 5', text:'Type BRAKE once. Braking cuts your target speed smoothly.', need:'brake' },
  { title:'STEP 4 OF 5', text:'Watch the HUD: speedometer bottom-left, map bottom-right, distance above the map, time top-left.', need:'dist' },
  { title:'STEP 5 OF 5', text:'Good. Keep driving to build combo. The tutorial will end at 450 m.', need:'finish' }
];
function showTutorial(){
  if (!tutorial) { $('tutBar').style.display = 'none'; return; }
  $('tutBar').style.display = 'block';
  setText('tutStep', TUT[tutorialStep].title);
  setText('tutText', TUT[tutorialStep].text);
}
function tutorialAdvance(action){
  if (!tutorial) return;
  const need = TUT[tutorialStep].need;
  if (need === action || (need === 'turn' && (action === 'left' || action === 'right'))) {
    tutorialStep = Math.min(TUT.length-1, tutorialStep+1);
    showTutorial();
    sfx.mission();
  }
}
function updateTutorial(){
  if (!tutorial) return;
  if (tutorialStep === 3 && carZ > 170) { tutorialStep = 4; showTutorial(); sfx.mission(); }
  if (carZ > 450) {
    LS.set('tdcTutorialDone', '1');
    tutorial = false; $('tutBar').style.display = 'none';
    toast('TUTORIAL COMPLETE — FREE DRIVE STARTED', '#4ade80');
    sfx.levelUp();
  }
}

/* ===== objectives ===== */
function spawnObjective(){
  objType = (objType+1)%3; objHold = 0;
  objZ = carZ+230+Math.random()*120;
  gate.visible = objType === 0; dropZone.visible = objType === 1; parkBay.visible = objType === 2;
  gate.position.z = objZ; dropZone.position.z = objZ; parkBay.position.z = objZ;
}
function updateObjective(dt){
  const gap = objZ-carZ, p = $('panelText');
  setText('panelTitle', C.OBJ_NAMES[objType]);
  if (objType === 0) {
    setText('panelText', `Drive through the blue gate in ${Math.max(0, Math.round(gap))} m.`);
    if (gap < 2) { score += 120; combo = Math.min(combo+2, 15); toast('CHECKPOINT +120', '#38bdf8'); sfx.mission(); spawnObjective(); }
  } else if (objType === 1) {
    setText('panelText', gap > 0 ? `Stop inside the yellow zone in ${Math.round(gap)} m.` : 'Stop inside the yellow zone now.');
    if (Math.abs(gap) < 10 && speed < 2.5) { score += 250; combo = Math.min(combo+3, 15); toast('DELIVERY DONE +250', '#facc15'); sfx.mission(); spawnObjective(); }
    else if (gap < -35) { combo = 1; toast('DELIVERY MISSED', '#ff6b6b'); sfx.wrong(); spawnObjective(); }
  } else {
    setText('panelText', gap > 0 ? `Move left into the green bay in ${Math.round(gap)} m, then stop.` : 'Hold inside the green bay for 1.2s.');
    const inside = Math.abs(gap) < 12 && Math.abs(lateral+5.7) < 2.6 && speed < 1.5;
    if (inside) objHold += dt; else objHold = Math.max(0, objHold-dt*.7);
    if (objHold >= 1.2) { score += 350; combo = Math.min(combo+3, 15); toast('PARKED +350', '#4ade80'); sfx.mission(); spawnObjective(); }
    else if (gap < -32) { combo = 1; toast('PARKING MISSED', '#ff6b6b'); sfx.wrong(); spawnObjective(); }
  }
  setW('panelFill', objType === 2 ? Math.min(100, objHold/1.2*100)+'%' : Math.max(0, Math.min(100, (1-gap/350)*100))+'%');
}

/* ===== race ===== */
function setupRace(){
  tier = Math.min(TIERS.length-1, raceIndex+1);
  maxSpeed = C.MAX_SPEED_RACE;
  targetSpeed = 0; speed = 0;
  finishGate.visible = true; finishGate.position.z = RACE_DIST;
  const skill = .86+raceIndex*.035;
  racers.forEach((r, i) => {
    r.visible = true;
    r.position.set(LANES[Math.min(3, i+1)], 0, -6-i*5);
    r.userData.cruise = (29+i*1.6)*skill; r.userData.speed = 0;
    r.userData.lane = Math.min(3, i+1); r.userData.swap = 2+Math.random()*4;
  });
  if (rules.traffic) traffic.forEach((t, i) => respawn(t, i*24)); else traffic.forEach(t => t.visible = false);
  car.position.set(LANES[0], 0, 0);
  countdown = 3.999;
}
function racePosition(){ let p = 1; for (const r of racers) if (r.position.z > carZ) p++; return p; }
function ord(n){ return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : '4th'; }

/* ===== result ===== */
function finish(title, text, won){
  if (!running) return;
  running = false; paused = false; finished = true;
  objGroup.visible = false; finishGate.visible = false;
  signs.forEach(s => s.visible = false);
  const total = correct+wrong;
  const acc = total ? Math.round(correct/total*100) : 100;
  const wpm = elapsed > 3 ? Math.round((chars/5)/(elapsed/60)) : 0;
  const key = runMode === 'easy' ? 'tdcBestEasy' : runMode === 'normal' ? 'tdcBestNormal' : 'tdcBestRace';
  let best = Number(LS.get(key, 0));
  if (score > best) { best = score; LS.set(key, best); }
  if (runMode === 'hard') {
    if (won) {
      const wins = Number(LS.get('tdcWins', 0));
      if (raceIndex+1 > wins) LS.set('tdcWins', raceIndex+1);
      addStat(statKeys.races, 1);
      unlockAch('win1');
      if (raceIndex === 4) unlockAch('champ');
    }
    if (won) sfx.win(); else sfx.lose();
  }

  LS.set(statKeys.bestWpm, Math.max(LS.num(statKeys.bestWpm, 0), wpm));
  addStat(statKeys.dist, Math.max(0, carZ));
  addStat(statKeys.words, wordsDone);
  addStat(statKeys.runs, 1);
  addStat(statKeys.time, elapsed);
  unlockAch('first');
  if (carZ >= 1000) unlockAch('d1000');
  if (carZ >= 5000) unlockAch('d5000');
  if (wpm >= 40) unlockAch('wpm40');
  if (acc >= 95 && wordsDone >= 20) unlockAch('acc95');
  if (runMode === 'normal' && carZ >= 1000 && violations === 0) unlockAch('clean');

  setText('resultTitle', title); setText('resultText', text);
  setText('rScore', score); setText('rBest', best);
  setText('rAcc', acc+'%'); setText('rWpm', wpm);
  setText('rTime', Math.round(elapsed)+'s'); setText('rTier', TIERS[tier].name);
  $('btnNextRace').classList.toggle('hidden', !(won && runMode === 'hard' && raceIndex < 4));
  $('result').classList.remove('hidden');
  paintMenuStats();
}

/* ===== HUD drawing ===== */
const mcv = $('minimap'), mctx = mcv.getContext && mcv.getContext('2d');
const scv = $('speedo'), sctx = scv.getContext && scv.getContext('2d');
const MW = 140, MH = 182, AHEAD = 260, BEHIND = 50;
function drawMap(){
  if (!mctx) return;
  mctx.clearRect(0, 0, MW, MH);
  mctx.fillStyle = nightAmt > .5 ? 'rgba(4,8,20,.82)' : 'rgba(10,16,32,.74)';
  mctx.fillRect(0, 0, MW, MH);
  mctx.fillStyle = '#2e3236'; mctx.fillRect(MW/2-18, 0, 36, MH);
  const toY = z => MH-((z-(carZ-BEHIND))/(AHEAD+BEHIND))*MH;
  const base = Math.floor(carZ/SPACING);
  for (let d = -1; d <= 3; d++) {
    const idx = base+d, y = toY(idx*SPACING);
    if (y < -14 || y > MH+14) continue;
    mctx.fillStyle = '#4c5057'; mctx.fillRect(0, y-7, MW, 14);
    if (rules.lights) {
      const st = lightState(idx, elapsed);
      mctx.fillStyle = st === 'green' ? '#2bd96b' : st === 'amber' ? '#ffb020' : '#ff2d2d';
      mctx.fillRect(MW/2-18, y-3, 36, 6);
    }
  }
  if (rules.obj) {
    const y = toY(objZ);
    if (y >= 0 && y <= MH) {
      mctx.fillStyle = objType === 0 ? '#38bdf8' : objType === 1 ? '#facc15' : '#4ade80';
      mctx.beginPath(); mctx.arc(MW/2, y, 6, 0, Math.PI*2); mctx.fill();
    }
  }
  if (rules.race) {
    const y = toY(RACE_DIST);
    if (y >= 0 && y <= MH) { mctx.fillStyle = '#ffffff'; mctx.fillRect(0, y-2, MW, 4); }
    mctx.fillStyle = '#c4b5fd';
    for (const r of racers) {
      const ry = toY(r.position.z); if (ry < 0 || ry > MH) continue;
      mctx.fillRect(MW/2+r.position.x*1.7-2.5, ry-3.5, 5, 7);
    }
  }
  if (rules.traffic) {
    mctx.fillStyle = '#9fd3ff';
    for (const t of traffic) {
      if (!t.visible) continue;
      const y = toY(t.position.z); if (y < 0 || y > MH) continue;
      mctx.fillRect(MW/2+t.position.x*1.7-2.5, y-3.5, 5, 7);
    }
  }
  mctx.fillStyle = '#ff4d4d';
  mctx.fillRect(MW/2+lateral*1.7-3.5, toY(carZ)-5.5, 7, 11);
}
function drawSpeedo(){
  if (!sctx) return;
  const w = scv.width, h = scv.height, cx = w/2, cy = h/2, r = w*.39;
  sctx.clearRect(0, 0, w, h);
  sctx.save();
  sctx.translate(cx, cy);
  sctx.beginPath(); sctx.arc(0, 0, r+23, 0, Math.PI*2);
  sctx.fillStyle = 'rgba(8,13,25,.66)'; sctx.fill();
  sctx.strokeStyle = 'rgba(255,255,255,.15)'; sctx.lineWidth = 2; sctx.stroke();

  const start = Math.PI*.78, end = Math.PI*2.22;
  sctx.lineWidth = 9; sctx.lineCap = 'round';
  sctx.beginPath(); sctx.arc(0, 0, r, start, end); sctx.strokeStyle = 'rgba(255,255,255,.12)'; sctx.stroke();
  const kmh = speed*3.6, maxK = (maxSpeed+7)*3.6;
  const a = start + (end-start)*clamp(kmh/maxK, 0, 1);
  const grad = sctx.createLinearGradient(-r, 0, r, 0);
  grad.addColorStop(0, '#38bdf8'); grad.addColorStop(.55, '#4ade80'); grad.addColorStop(1, '#fbbf24');
  sctx.beginPath(); sctx.arc(0, 0, r, start, a); sctx.strokeStyle = grad; sctx.stroke();

  for (let i = 0; i <= 8; i++) {
    const ta = start + (end-start)*(i/8);
    const x1 = Math.cos(ta)*(r-4), y1 = Math.sin(ta)*(r-4);
    const x2 = Math.cos(ta)*(r-16), y2 = Math.sin(ta)*(r-16);
    sctx.strokeStyle = 'rgba(255,255,255,.34)'; sctx.lineWidth = i%2 ? 1 : 2;
    sctx.beginPath(); sctx.moveTo(x1, y1); sctx.lineTo(x2, y2); sctx.stroke();
  }
  sctx.fillStyle = '#fff'; sctx.textAlign = 'center';
  sctx.font = '700 32px Segoe UI, sans-serif'; sctx.fillText(String(Math.round(kmh)), 0, 12);
  sctx.font = '600 10px Segoe UI, sans-serif'; sctx.fillStyle = 'rgba(255,255,255,.62)';
  sctx.fillText('KM/H', 0, 32);
  sctx.restore();
}
function updatePanelMods(){
  const chips = [];
  if (tutorial) chips.push('TUTORIAL');
  if (rules.traffic) chips.push('TRAFFIC');
  if (rules.lights) chips.push('RED LIGHTS');
  if (rules.obj) chips.push('OBJECTIVES');
  if (rules.signs) chips.push('NEON SIGNS');
  if (rules.race) chips.push('RACING');
  chips.push(todName);
  if (headlightAmt > .5) chips.push('<on>HEADLIGHTS ON');
  setHTML('panelMods', chips.map(c => c.startsWith('<on>') ? `<span class="on">${c.slice(4)}</span>` : `<span>${c}</span>`).join(''));
}

/* ===== night visuals and headlights ===== */
function applyNightVisuals(now, dt){
  for (const g of nightGlows) g.mesh.material.opacity = THREE.MathUtils.lerp(g.d, g.n, nightAmt);
  for (const w of windowPanels) w.material.opacity = nightAmt*.95;
  starMat.opacity = Math.max(0, nightAmt*.9-.1);
  for (const m of lampMats) { cA.setHex(m.userData.base); m.color.copy(cA).multiplyScalar(.55+nightAmt*.45); }

  for (const s of signs) {
    if (!s.visible) continue;
    const fl = .86+.14*Math.sin(now*7+s.userData.flick);
    s.userData.neon.material.opacity = (.08+nightAmt*.46)*fl;
  }

  /* v1.0: fade shadows instead of toggling castShadow to avoid dusk shader stutter */
  const shadowFade = clamp(1 - (nightAmt - .36) / .36, 0, 1);
  if (HAS_SHADOW_INTENSITY) sun.shadow.intensity = shadowFade;
  else sun.intensity *= (.55 + shadowFade*.45);
  sun.castShadow = Q.shadows;

  const want = nightAmt > C.HEADLIGHT_ON_AT ? 1 : 0;
  const prev = headlightAmt;
  headlightAmt += (want-headlightAmt)*Math.min(1, dt*1.45);
  if (prev < .5 && headlightAmt >= .5 && running && !paused) { toast('HEADLIGHTS ON', '#fde68a'); sfx.click(); }
  if (prev >= .5 && headlightAmt < .5 && running && !paused) { toast('HEADLIGHTS OFF', '#fde68a'); sfx.click(); }

  const hl = car.userData.headlights || [];
  for (const h of hl) {
    if (h.isSpotLight) h.intensity = headlightAmt * 170;
    else h.material.opacity = headlightAmt * .72;
  }
  if (car.userData.beam) car.userData.beam.material.opacity = headlightAmt * .28;
  if (car.userData.blob) car.userData.blob.material.opacity = .22 + (1-nightAmt)*.18;
  car.userData.tail.color.setHex(braking > 0 ? 0xff1a1a : (headlightAmt > .5 ? 0xcc2a2a : 0x7a1a1a));
}

/* ===== pause/settings screens ===== */
let settingsReturn = 'menu';
function pauseGame(){
  if (!running || paused) return;
  paused = true; sfx.pause();
  setText('pauseStats', `${Math.round(carZ)} m · ${score} score · ${Math.round(speed*3.6)} km/h · ${Math.round(elapsed)}s`);
  $('pause').classList.remove('hidden');
}
function resumeGame(){
  if (!paused) return;
  paused = false; sfx.resume();
  $('pause').classList.add('hidden');
  clock.getDelta();
}
function togglePause(){ paused ? resumeGame() : pauseGame(); }
function openSettings(from){
  settingsReturn = from || 'menu';
  $('menu').classList.add('hidden');
  $('pause').classList.add('hidden');
  $('howto').classList.add('hidden');
  $('career').classList.add('hidden');
  $('driverScreen').classList.add('hidden');
  $('result').classList.add('hidden');
  $('settings').classList.remove('hidden');
}
function closeSettings(){
  $('settings').classList.add('hidden');
  if (settingsReturn === 'pause' && running) $('pause').classList.remove('hidden');
  else $('menu').classList.remove('hidden');
}

/* ===== loop ===== */
const clock = new THREE.Clock();
let fpsT = 0, fpsN = 0, now = 0;
const warnEl = $('warn'), cdEl = $('countdown');

function tick(){
  requestAnimationFrame(tick);
  const rawDt = Math.min(clock.getDelta(), .05);
  const dt = paused ? 0 : rawDt;
  now += rawDt; fpsT += rawDt; fpsN++;
  if (fpsT >= .5) { setText('fps', Math.round(fpsN/fpsT)); fpsT = 0; fpsN = 0; }

  advanceTime(dt);

  if (running && !paused) {
    elapsed += dt;
    refreshRules();

    if (countdown > 0) {
      const before = Math.ceil(countdown);
      countdown -= dt;
      const after = Math.ceil(countdown);
      if (after !== before) { if (after >= 1) sfx.count(); else sfx.go(); }
      cdEl.textContent = countdown > 1 ? String(Math.ceil(countdown-1)) : 'GO!';
      cdEl.style.opacity = countdown > 0 ? 1 : 0;
      if (countdown <= 0) { cdEl.style.opacity = 0; targetSpeed = DRIVE.CRUISE_FLOOR; }
    }
    const frozen = countdown > 0;

    const base = Math.floor(carZ/SPACING);
    for (let d = -1; d <= 3; d++) {
      const idx = base+d;
      const j = junctions[mod(idx, POOL)];
      j.position.z = idx*SPACING;
      blocks[mod(idx, POOL)].position.z = idx*SPACING + SPACING/2;
      if (rules.lights) {
        const ms = lightState(idx, elapsed), cs = crossState(idx, elapsed);
        j.userData.mainPoles.forEach(p => setLamps(p, ms));
        j.userData.crossPoles.forEach(p => setLamps(p, cs));
        const prog = crossProg(idx, elapsed), moving = cs !== 'red';
        for (const c of j.userData.crossCars) {
          if (!moving) { c.visible = false; continue; }
          c.visible = true; c.position.x = c.userData.dir*(-72+mod(prog+c.userData.off, 1)*144);
        }
      } else {
        j.userData.mainPoles.forEach(p => setLamps(p, 'green'));
        j.userData.crossPoles.forEach(p => setLamps(p, 'green'));
        for (const c of j.userData.crossCars) c.visible = false;
      }
    }

    if (rules.signs) {
      const baseSlot = Math.floor((carZ-30)/C.SIGN_SPACING);
      for (let i = 0; i < C.SIGNS_POOL; i++) {
        const s = signs[i], slot = baseSlot+i, side = slot%2 === 0 ? 1 : -1, action = ACTIONS[Math.abs(slot)%4];
        s.visible = true;
        s.position.set(side*(ROAD_HALF+5.6), 0, slot*C.SIGN_SPACING+20);
        s.rotation.y = side < 0 ? Math.PI*.08 : -Math.PI*.08;
        setSignAction(s, action);
      }
    } else {
      for (const s of signs) s.visible = false;
    }

    let mustStop = false, gap = 999, st = 'green';
    if (rules.lights) {
      const ni = Math.ceil((carZ+1)/SPACING);
      st = lightState(ni, elapsed);
      gap = ni*SPACING-INT_HALF-.5-carZ;
      mustStop = (st !== 'green') && gap > -3 && gap < 70;
      if (mustStop) {
        setText('warn', st === 'red' ? `RED LIGHT IN ${Math.max(0, Math.round(gap))} m - TYPE ${prompts.brake.toUpperCase()}` : `AMBER IN ${Math.max(0, Math.round(gap))} m - SLOW DOWN`);
        const bc = $('card-brake'); if (bc) bc.classList.add('urge');
        if (st === 'red' && speed > 6 && now-lastWarnBeep > 1.1) { lastWarnBeep = now; sfx.warn(); }
      } else {
        setText('warn', '');
        const bc = $('card-brake'); if (bc) bc.classList.remove('urge');
      }
      if (st === 'red' && gap > 0 && gap < 15 && speed < 1.6 && !judged[ni]) {
        judged[ni] = 's'; score += 50; combo = Math.min(combo+2, 15); toast('CLEAN STOP +50', '#4ade80'); sfx.mission();
      }
      if (gap < 0 && !judged[ni]) {
        if (st === 'red' && speed > 3.5) {
          judged[ni] = 'v'; violations++; combo = 1; score = Math.max(0, score-60); sfx.violation();
          flash.style.opacity = .5; setTimeout(() => flash.style.opacity = 0, 180); toast('RED LIGHT RUN -60', '#ff6b6b');
        } else judged[ni] = 'ok';
      }
    } else setText('warn', '');

    if (!frozen) {
      throttleWord = Math.max(0, throttleWord-dt);
      braking = Math.max(0, braking-dt);
      boost = Math.max(0, boost-dt);
      const limit = maxSpeed + (boost > 0 ? 7 : 0);
      targetSpeed = clamp(targetSpeed, 0, limit);
      if (mustStop && gap < 62) targetSpeed = Math.min(targetSpeed, Math.max(0, gap*.18));
      else targetSpeed = Math.max(DRIVE.CRUISE_FLOOR, targetSpeed - DRIVE.TARGET_DECAY*dt);
      const accel = braking > 0 ? DRIVE.BRAKE : (boost > 0 ? DRIVE.BOOST_ACCEL : DRIVE.ACCEL);
      const diff = targetSpeed - speed;
      const step = accel * dt;
      speed += clamp(diff, -step, step);
    } else {
      speed = Math.max(0, speed - DRIVE.BRAKE*dt);
    }

    const oldLat = lateral;
    lateral += (targetLateral-lateral) * Math.min(1, DRIVE.LANE_EASE*dt);
    lateral = clamp(lateral, -SIDE_LIMIT, SIDE_LIMIT);
    targetLateral = clamp(targetLateral, -SIDE_LIMIT, SIDE_LIMIT);
    heading = (lateral-oldLat) * .32;
    carZ += speed*dt;
    car.position.set(lateral, 0, carZ);
    car.rotation.y = clamp(heading, -.32, .32);
    for (const w of car.userData.wheels) w.rotation.x += speed*dt*1.6;

    if (rules.traffic) {
      for (const t of traffic) {
        t.visible = true;
        const ni = Math.ceil((t.position.z+1)/SPACING);
        const ts = rules.lights ? lightState(ni, elapsed) : 'green';
        const tg = ni*SPACING-INT_HALF-1.5-t.position.z;
        const target = (ts !== 'green' && tg > 0 && tg < 24) ? 0 : t.userData.cruise;
        t.userData.speed += (target-t.userData.speed)*Math.min(1, dt*2.5);
        t.position.z += t.userData.speed*dt;
        for (const w of t.userData.wheels) w.rotation.x += t.userData.speed*dt*1.6;
        if (t.position.z < carZ-80) respawn(t, carZ);
        if (Math.abs(t.position.x-lateral) < 2.1 && Math.abs(t.position.z-carZ) < 4.2) { crash(); respawn(t, carZ); }
      }
      if (rules.lights) for (let d = 0; d <= 1; d++) {
        const j = junctions[mod(base+d, POOL)];
        if (Math.abs(j.position.z-carZ) > 26) continue;
        for (const c of j.userData.crossCars) {
          if (!c.visible) continue;
          if (Math.abs(c.position.x-lateral) < 2.4 && Math.abs(j.position.z+c.position.z-carZ) < 4.2) {
            crash(); toast('HIT CROSS TRAFFIC', '#ff6b6b'); c.visible = false;
          }
        }
      }
    } else for (const t of traffic) t.visible = false;

    if (rules.race) {
      for (const r of racers) {
        if (!frozen) {
          const behind = carZ-r.position.z;
          const rubber = clamp(1+behind*.0016, .9, 1.14);
          r.userData.speed += ((r.userData.cruise*rubber)-r.userData.speed)*Math.min(1, dt*1.4);
          r.position.z += r.userData.speed*dt;
          r.userData.swap -= dt;
          if (r.userData.swap <= 0) {
            r.userData.swap = 3+Math.random()*4;
            r.userData.lane = clamp(r.userData.lane + (Math.random()<.5 ? -1 : 1), 0, 3);
          }
          r.position.x += (LANES[r.userData.lane]-r.position.x)*Math.min(1, dt*1.6);
          for (const w of r.userData.wheels) w.rotation.x += r.userData.speed*dt*1.6;
        }
        if (Math.abs(r.position.x-lateral) < 2.1 && Math.abs(r.position.z-carZ) < 4.2) { crash(); r.userData.speed *= .8; }
      }
      const p = racePosition();
      setText('pos', ord(p));
      const left = Math.max(0, RACE_DIST-carZ);
      setText('panelTitle', `RACE ${raceIndex+1}/5 — ${TIERS[tier].name}`);
      setText('panelText', `${driverName}: ${ord(p)} place. ${Math.round(left)} m to go. ${C.RACE_LABELS[raceIndex]}.`);
      setW('panelFill', Math.min(100, carZ/RACE_DIST*100)+'%');
      setW('boostFill', (boost/3.2*100)+'%');
      if (carZ >= RACE_DIST && !finished) {
        const won = p === 1;
        score += won ? 700 : p === 2 ? 300 : p === 3 ? 150 : 50;
        finish(won ? `${ord(p)} — RACE WON` : `${ord(p)} — RACE LOST`,
          won ? `${driverName} wins race ${raceIndex+1} of 5. The next race adds a new twist.`
              : `${driverName} finished ${ord(p)}. Win to unlock the next race.`, won);
      }
    }

    if (rules.obj) updateObjective(dt);
    if (tutorial) updateTutorial();
    if (!rules.race && !rules.obj) {
      updateTier();
      const step = runMode === 'easy' ? C.EASY_STEP : C.NORMAL_STEP;
      const nextAt = (tier+1)*step;
      setText('panelTitle', tutorial ? 'TUTORIAL DRIVE' : 'LEVEL: '+TIERS[tier].name);
      setText('panelText', tutorial ? 'Follow the blue tutorial bar above. You are learning the full game loop.'
        : rules.signs ? 'Words are on the neon billboards now. Read them and type.'
        : tier >= TIERS.length-1 ? `Final level. Neon signs start at ${C.EASY_SIGNS_AT} m.`
        : `Next level in ${Math.max(0, Math.round(nextAt-carZ))} m.`);
      setW('panelFill', tutorial ? Math.min(100, carZ/450*100)+'%' : rules.signs ? '100%' : Math.min(100, (carZ-tier*step)/step*100)+'%');
    }

    updatePanelMods();
    road.position.z = carZ; ground.position.z = carZ;
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) toastEl.style.opacity = 0; }

    const total = correct+wrong;
    setText('score', score);
    setText('combo', 'x'+combo);
    setText('dist', Math.round(carZ));
    setText('viol', violations);
    setText('acc', total ? Math.round(correct/total*100) : 100);
    setText('wpm', elapsed > 3 ? Math.round((chars/5)/(elapsed/60)) : 0);
    drawMap(); drawSpeedo();
    updateEngine(speed, maxSpeed, boost>0, true);
  } else if (!running) {
    updateEngine(0, maxSpeed, false, false);
  }

  const sunAngle = dayT*Math.PI*2;
  sun.position.set(lateral+Math.cos(sunAngle)*70, Math.max(10, sunHeight), carZ+30+Math.sin(sunAngle)*40);
  sun.target.position.set(lateral, 0, carZ); sun.target.updateMatrixWorld();
  stars.position.set(lateral, 0, carZ);
  applyNightVisuals(now, rawDt);

  const speedFov = BASE_FOV + clamp(speed/maxSpeed, 0, 1)*6;
  camera.fov += (speedFov-camera.fov)*Math.min(1, rawDt*2.2);
  camera.updateProjectionMatrix();
  camera.position.lerp(new THREE.Vector3(lateral*.65, 4.6, carZ-11.5), .08);
  camera.lookAt(lateral*.8, 1.6, carZ+12);
  renderer.render(scene, camera);
}
tick();

addEventListener('resize', () => {
  camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  drawSpeedo(); drawMap();
});

/* ===== flow ===== */
function startRun(kind, forceTutorial = false){
  unlock();
  runMode = kind; running = true; paused = false; finished = false;
  tutorial = forceTutorial || (kind === 'easy' && LS.get('tdcTutorialDone', '0') !== '1');
  tutorialStep = 0;
  speed = kind === 'hard' ? 0 : DRIVE.CRUISE_FLOOR;
  targetSpeed = kind === 'hard' ? 0 : DRIVE.CRUISE_FLOOR;
  lateral = 0; targetLateral = 0; carZ = 0; heading = 0;
  throttleWord = 0; braking = 0; boost = 0;
  score = 0; combo = 1; correct = 0; wrong = 0; chars = 0; wordsDone = 0;
  violations = 0; elapsed = 0; judged = {}; countdown = 0;
  maxSpeed = kind === 'hard' ? C.MAX_SPEED_RACE : C.MAX_SPEED_NORMAL;
  tier = 0;
  racers.forEach(r => r.visible = false);
  finishGate.visible = false;
  objGroup.visible = kind === 'normal' && !tutorial;
  gate.visible = false; dropZone.visible = false; parkBay.visible = false;
  signs.forEach(s => s.visible = false);
  refreshRules();
  if (rules.traffic) traffic.forEach((t, i) => respawn(t, i*24)); else traffic.forEach(t => t.visible = false);
  if (rules.obj) { objType = 2; spawnObjective(); }
  if (rules.race) setupRace();
  newPrompts();

  $('violBox').classList.toggle('hidden', !rules.lights);
  $('posBox').classList.toggle('hidden', !rules.race);
  $('boostWrap').style.display = rules.race ? 'block' : 'none';
  $('result').classList.add('hidden');
  $('menu').classList.add('hidden');
  $('driverScreen').classList.add('hidden');
  $('settings').classList.add('hidden');
  $('howto').classList.add('hidden');
  $('career').classList.add('hidden');
  $('pause').classList.add('hidden');
  $('hud').classList.remove('hidden');
  showTutorial();
  if (rules.race) toast(C.RACE_LABELS[raceIndex].toUpperCase(), '#38bdf8');
  drawSpeedo(); drawMap();
}
function toMenu(){
  running = false; paused = false; tutorial = false;
  setText('warn', ''); cdEl.style.opacity = 0; countdown = 0;
  objGroup.visible = false; finishGate.visible = false;
  racers.forEach(r => r.visible = false);
  signs.forEach(s => s.visible = false);
  $('tutBar').style.display = 'none';
  $('hud').classList.add('hidden');
  $('result').classList.add('hidden');
  $('driverScreen').classList.add('hidden');
  $('settings').classList.add('hidden');
  $('howto').classList.add('hidden');
  $('career').classList.add('hidden');
  $('pause').classList.add('hidden');
  $('menu').classList.remove('hidden');
  paintMenuStats();
}
function openDriver(){
  unlock();
  $('menu').classList.add('hidden');
  $('result').classList.add('hidden');
  $('driverScreen').classList.remove('hidden');
  const el = $('driverName'); el.value = LS.get('tdcDriver', '');
  const wins = Number(LS.get('tdcWins', 0));
  raceIndex = Math.min(wins, 4);
  setHTML('seriesPips', [0,1,2,3,4].map(i => `<div class="pip ${i<wins ? 'won' : ''}"></div>`).join(''));
  setText('seriesInfo', `Races won: ${wins} of 5. Next: ${C.RACE_LABELS[raceIndex]} (${TIERS[Math.min(TIERS.length-1, raceIndex+1)].name}).`);
  el.focus();
}
function openHowto(){
  $('menu').classList.add('hidden');
  $('howto').classList.remove('hidden');
}
function openCareer(){
  paintCareer();
  $('menu').classList.add('hidden');
  $('career').classList.remove('hidden');
}

/* ===== menu controls ===== */
function syncTimeButtons(){
  [...document.querySelectorAll('#timeRow button[data-t]')].forEach(x => x.classList.toggle('on', x.dataset.t === timeMode));
}
syncTimeButtons();
$('timeRow').addEventListener('click', e => {
  const b = e.target.closest('button[data-t]'); if (!b) return;
  timeMode = b.dataset.t; LS.set('tdcTime', timeMode); syncTimeButtons(); sfx.click();
});

function syncQualityButtons(){
  [...document.querySelectorAll('#qualityRow button[data-q]')].forEach(x => x.classList.toggle('on', x.dataset.q === qualityMode));
}
syncQualityButtons();
$('qualityRow').addEventListener('click', e => {
  const b = e.target.closest('button[data-q]'); if (!b) return;
  qualityMode = b.dataset.q; LS.set('tdcQuality', qualityMode);
  const level = qualityMode === 'auto' ? (isMobile ? 'medium' : 'high') : qualityMode;
  applyQuality(level); syncQualityButtons(); sfx.click();
});

const soundBtn = $('soundToggle'), volSlider = $('volume');
function paintSound(){ soundBtn.textContent = isEnabled() ? 'SOUND: ON' : 'SOUND: OFF'; soundBtn.classList.toggle('on', isEnabled()); }
soundBtn.onclick = () => { unlock(); setEnabled(!isEnabled()); paintSound(); if (isEnabled()) sfx.click(); };
volSlider.value = getVolume();
volSlider.oninput = () => { unlock(); setVolume(Number(volSlider.value)); };
paintSound();

$('btnEasy').onclick = () => startRun('easy');
$('btnNormal').onclick = () => startRun('normal');
$('btnHard').onclick = openDriver;
$('btnHowto').onclick = openHowto;
$('btnCareer').onclick = openCareer;
$('btnSettings').onclick = () => openSettings('menu');

$('btnHowBack').onclick = toMenu;
$('btnReplayTut').onclick = () => startRun('easy', true);
$('btnCarBack').onclick = toMenu;

$('btnSetBack').onclick = closeSettings;
$('btnResetTutorial').onclick = () => { LS.set('tdcTutorialDone', '0'); toast('Tutorial will replay next time.', '#fbbf24'); sfx.click(); };
$('btnResetAll').onclick = () => {
  if (!confirm('Erase scores, achievements, race progress and settings?')) return;
  ['tdcBestEasy','tdcBestNormal','tdcBestRace','tdcWins','tdcAch','tdcTotalDist','tdcTotalWords','tdcRuns','tdcRaceWinsTotal','tdcBestWpm','tdcTotalTime','tdcTutorialDone','tdcDriver'].forEach(k => LS.set(k, '0'));
  LS.set('tdcAch', '');
  paintMenuStats(); paintCareer(); sfx.violation();
};

$('pauseBtn').onclick = pauseGame;
$('btnResume').onclick = resumeGame;
$('btnRestart').onclick = () => startRun(runMode, tutorial);
$('btnPauseSettings').onclick = () => openSettings('pause');
$('btnQuit').onclick = toMenu;

$('btnDriverBack').onclick = toMenu;
$('btnStartSeries').onclick = () => {
  const v = $('driverName').value.trim();
  driverName = v || 'Driver'; LS.set('tdcDriver', driverName);
  startRun('hard');
};
$('btnResetSeries').onclick = () => { LS.set('tdcWins', 0); openDriver(); };
$('btnNextRace').onclick = () => { raceIndex = Math.min(raceIndex+1, 4); startRun('hard'); };
$('btnRetry').onclick = () => startRun(runMode);
$('btnBackMenu').onclick = toMenu;

paintMenuStats();