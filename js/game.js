/* TypeDrive City v0.8 — main game */
import * as C from './config.js';
import { unlock, updateEngine, sfx, setEnabled, setVolume, isEnabled, getVolume } from './audio.js';

let THREE;
try { THREE = await import('https://unpkg.com/three@0.169.0/build/three.module.js'); }
catch (e1) {
  try { THREE = await import('https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js'); }
  catch (e2) { window.showErr('Could not load the 3D engine. Check your connection and refresh.'); throw e2; }
}
document.getElementById('loading').classList.add('hidden');
document.getElementById('ver').textContent = 'TypeDrive City ' + C.VERSION;

const $ = id => document.getElementById(id);
const { LS, LANES, ROAD_HALF, SPACING, INT_HALF, BLOCK_LEN, SIDE_LIMIT, POOL,
        ACTIONS, LABEL, ALPHA, TIERS, RACE_DIST } = C;

/* ===== quality detection ===== */
const isMobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || innerWidth < 700;
const Q = isMobile
  ? { pixelRatio:Math.min(devicePixelRatio,1.5), shadow:1024, anisotropy:2, headlights:true }
  : { pixelRatio:Math.min(devicePixelRatio,2),   shadow:2048, anisotropy:8, headlights:true };

/* ===== renderer ===== */
const renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:'high-performance' });
renderer.domElement.id = 'gl';
renderer.setPixelRatio(Q.pixelRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fc1e8);
scene.fog = new THREE.Fog(0x9fc1e8, 90, 330);
const camera = new THREE.PerspectiveCamera(62, innerWidth/innerHeight, 0.1, 900);

const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x30343c, 1.2); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d8, 2.6);
sun.castShadow = true; sun.shadow.mapSize.set(Q.shadow, Q.shadow);
sun.shadow.camera.left = -60; sun.shadow.camera.right = 60;
sun.shadow.camera.top = 90; sun.shadow.camera.bottom = -40;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 260;
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
scene.add(sun); scene.add(sun.target);

/* ===== procedural textures ===== */
function canvasTex(w, h, draw, repeat){
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = Q.anisotropy;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  return t;
}
const asphaltTex = canvasTex(256, 256, (x, w, h) => {
  x.fillStyle = '#2b2f33'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    const v = 30 + Math.random() * 40;
    x.fillStyle = `rgba(${v},${v + 3},${v + 6},${0.35 + Math.random() * 0.4})`;
    x.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
  }
}, [2, 180]);
const pavementTex = canvasTex(128, 128, (x, w, h) => {
  x.fillStyle = '#8f8f8f'; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 2;
  for (let i = 0; i <= w; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke();
    x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); }
}, [1, 24]);
const grassTex = canvasTex(128, 128, (x, w, h) => {
  x.fillStyle = '#4b6b45'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    x.fillStyle = Math.random() < 0.5 ? 'rgba(90,130,80,.5)' : 'rgba(50,80,45,.5)';
    x.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
}, [40, 90]);
function facadeTex(baseHex){
  return canvasTex(128, 256, (x, w, h) => {
    const c = new THREE.Color(baseHex);
    x.fillStyle = `rgb(${c.r*255|0},${c.g*255|0},${c.b*255|0})`; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(0,0,0,.08)';
    for (let i = 0; i < 400; i++) x.fillRect(Math.random() * w, Math.random() * h, 3, 1);
    for (let r = 0; r < 8; r++) for (let col = 0; col < 4; col++) {
      x.fillStyle = 'rgba(20,30,45,.85)';
      x.fillRect(10 + col * 28, 12 + r * 30, 16, 18);
      x.fillStyle = 'rgba(255,255,255,.18)';
      x.fillRect(10 + col * 28, 12 + r * 30, 16, 3);
    }
  }, [1, 1]);
}

/* ===== materials ===== */
const M = {
  road:   new THREE.MeshStandardMaterial({ map:asphaltTex, roughness:0.92, metalness:0.02 }),
  cross:  new THREE.MeshStandardMaterial({ color:0x33373c, roughness:0.9 }),
  grass:  new THREE.MeshStandardMaterial({ map:grassTex, roughness:1 }),
  walk:   new THREE.MeshStandardMaterial({ map:pavementTex, roughness:0.95 }),
  paint:  new THREE.MeshStandardMaterial({ color:0xf2f2f2, roughness:0.6, emissive:0x222222 }),
  pole:   new THREE.MeshStandardMaterial({ color:0x44474d, roughness:0.5, metalness:0.6 }),
  dark:   new THREE.MeshStandardMaterial({ color:0x1b1d21, roughness:0.85 }),
  tyre:   new THREE.MeshStandardMaterial({ color:0x15171a, roughness:0.95 }),
  chrome: new THREE.MeshStandardMaterial({ color:0xd8dde3, roughness:0.25, metalness:0.9 }),
  glass:  new THREE.MeshStandardMaterial({ color:0x16222e, roughness:0.1, metalness:0.6 }),
  trunk:  new THREE.MeshStandardMaterial({ color:0x6b4a2f, roughness:0.95 }),
  leaf:   new THREE.MeshStandardMaterial({ color:0x3f7d35, roughness:0.9 }),
  roof:   new THREE.MeshStandardMaterial({ color:0x3a3f47, roughness:0.9 }),
  blue:   new THREE.MeshBasicMaterial({ color:0x38bdf8, transparent:true, opacity:.8 }),
  yellow: new THREE.MeshBasicMaterial({ color:0xfacc15, transparent:true, opacity:.4 }),
  green:  new THREE.MeshBasicMaterial({ color:0x4ade80, transparent:true, opacity:.45 }),
  finish: new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true, opacity:.85 }),
  signFrame: new THREE.MeshStandardMaterial({ color:0x202733, roughness:0.4, metalness:0.5 }),
  signBack:  new THREE.MeshStandardMaterial({ color:0x0f141c, roughness:0.6 })
};
const lampMats = [];
function makeLampMat(hex){ const m = new THREE.MeshBasicMaterial({ color:hex }); m.userData.base = hex; lampMats.push(m); return m; }
M.lampOn = makeLampMat(0xffe9a8);
M.head = makeLampMat(0xfff4d0);
const facadeCache = C.BUILD_COLORS.map(h => new THREE.MeshStandardMaterial({ map:facadeTex(h), roughness:0.85 }));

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

/* ===== cars ===== */
function buildCar(c, isPlayer = false){
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color:c, roughness:0.32, metalness:0.45 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.66, 4.4), paint);
  body.position.y = 0.76; body.castShadow = true; g.add(body);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 1.3), paint);
  hood.position.set(0, 1.14, 1.35); g.add(hood);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.6, 2.1), paint);
  roof.position.set(0, 1.4, -0.25); roof.castShadow = true; g.add(roof);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.4, 2.16), M.glass);
  glass.position.set(0, 1.43, -0.25); g.add(glass);
  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.22, 0.2), M.dark);
  bumperF.position.set(0, 0.5, 2.25); g.add(bumperF);
  const bumperR = bumperF.clone(); bumperR.position.z = -2.25; g.add(bumperR);
  const wheels = [];
  for (const [x, z] of [[-1.02,1.42],[1.02,1.42],[-1.02,-1.42],[1.02,-1.42]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.36, 16), M.tyre);
    w.rotation.z = Math.PI/2; w.position.set(x, 0.46, z); w.castShadow = true; g.add(w);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.38, 12), M.chrome);
    cap.rotation.z = Math.PI/2; w.add(cap);
    wheels.push(w);
  }
  const tailMat = new THREE.MeshBasicMaterial({ color:0xff3b3b });
  for (const x of [-0.65, 0.65]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.1), M.head);
    l.position.set(x, 0.86, 2.22); g.add(l);
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.1), tailMat);
    r.position.set(x, 0.86, -2.22); g.add(r);
  }
  g.userData.wheels = wheels; g.userData.tail = tailMat;
  if (isPlayer) {
    const lights = [];
    for (const x of [-0.7, 0.7]) {
      const s = new THREE.SpotLight(0xfff1c8, 0, 70, 0.42, 0.55, 1.2);
      s.position.set(x, 0.9, 2.2);
      s.target.position.set(x*1.4, -0.4, 30);
      g.add(s); g.add(s.target); lights.push(s);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4),
        new THREE.MeshBasicMaterial({ color:0xfff1c8, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, fog:false }));
      glow.position.set(x, 0.86, 2.3); g.add(glow); lights.push(glow);
    }
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(9, 26),
      new THREE.MeshBasicMaterial({ color:0xfff1c8, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false }));
    pool.rotation.x = -Math.PI/2; pool.position.set(0, 0.03, 15); g.add(pool);
    g.userData.headlights = lights; g.userData.pool = pool;
  }
  scene.add(g); return g;
}

/* ===== glow registry ===== */
const nightGlows = [], windowPanels = [];
function registerGlow(mesh, d, n){ nightGlows.push({ mesh, d, n }); }
const winTex = canvasTex(64, 64, (x, w, h) => {
  x.clearRect(0, 0, w, h);
  for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) {
    if (Math.random() < 0.38) continue;
    x.fillStyle = Math.random() < 0.25 ? 'rgba(173,216,255,.95)' : 'rgba(255,224,160,.95)';
    x.fillRect(5 + c*12, 5 + r*10, 7, 6);
  }
});
function makeShopSign(){
  const shop = C.SHOPS[(Math.random()*C.SHOPS.length)|0];
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160;
  const x = cv.getContext('2d');
  x.fillStyle = shop.bg; x.fillRect(0, 0, 512, 160);
  x.strokeStyle = shop.ink; x.lineWidth = 9; x.strokeRect(10, 10, 492, 140);
  x.fillStyle = shop.ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = 'bold 88px "Segoe UI",sans-serif'; x.shadowColor = shop.ink; x.shadowBlur = 28;
  x.fillText(shop.text, 256, 86);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2), new THREE.MeshBasicMaterial({ map:tex, transparent:true, opacity:.55 }));
  g.add(panel);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 3.1),
    new THREE.MeshBasicMaterial({ color:new THREE.Color(shop.ink), transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, fog:false }));
  glow.position.z = -0.06; g.add(glow);
  registerGlow(panel, 0.55, 1.0); registerGlow(glow, 0.0, 0.34);
  return g;
}

/* ===== city ===== */
function buildBlock(){
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(3, 0.35, BLOCK_LEN), M.walk);
    w.position.set(s*(ROAD_HALF+1.5), 0.175, 0); w.receiveShadow = true; g.add(w);
    const kerb = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.36, BLOCK_LEN), M.paint);
    kerb.position.set(s*(ROAD_HALF+0.1), 0.18, 0); g.add(kerb);
  }
  for (let z = -BLOCK_LEN/2+4; z < BLOCK_LEN/2-4; z += 11)
    for (const x of [-4.4, 0, 4.4]) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 4.5), M.paint);
      d.position.set(x, 0.03, z); g.add(d);
    }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const h = 11+Math.random()*36, w = 9+Math.random()*9, dep = 13+Math.random()*7;
      const bx = s*(ROAD_HALF+11+Math.random()*8);
      const bz = -BLOCK_LEN/2+12+i*22+Math.random()*5;
      const mat = facadeCache[(Math.random()*facadeCache.length)|0].clone();
      mat.map = mat.map.clone(); mat.map.needsUpdate = true;
      mat.map.repeat.set(Math.max(1, Math.round(w/8)), Math.max(1, Math.round(h/14)));
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, dep), mat);
      b.position.set(bx, h/2, bz); b.castShadow = true; b.receiveShadow = true; g.add(b);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(w*0.4, 1.2+Math.random()*1.5, dep*0.4), M.roof);
      roof.position.set(bx+(Math.random()-0.5)*w*0.3, h+0.6, bz+(Math.random()-0.5)*dep*0.3); roof.castShadow = true; g.add(roof);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(w+0.4, 0.4, dep+0.4), M.roof);
      lip.position.set(bx, h+0.1, bz); g.add(lip);

      const wt = winTex.clone(); wt.needsUpdate = true;
      wt.repeat.set(Math.max(1, Math.round(w/4)), Math.max(1, Math.round(h/4)));
      const win = new THREE.Mesh(new THREE.PlaneGeometry(w*0.92, h*0.9),
        new THREE.MeshBasicMaterial({ map:wt, transparent:true, opacity:0, depthWrite:false }));
      win.position.set(bx + (s>0 ? -w/2-0.06 : w/2+0.06), h/2, bz);
      win.rotation.y = s>0 ? -Math.PI/2 : Math.PI/2; g.add(win); windowPanels.push(win);

      if (Math.random() < 0.5 && h > 14) {
        const sign = makeShopSign();
        sign.position.set(bx + (s>0 ? -w/2-0.2 : w/2+0.2), 6.5+Math.random()*3, bz);
        sign.rotation.y = s>0 ? -Math.PI/2 : Math.PI/2; g.add(sign);
      }
    }
    for (let i = 0; i < 4; i++) {
      const lp = new THREE.Group();
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 7, 8), M.pole); p.position.y = 3.5; lp.add(p);
      const a = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 0.18), M.pole); a.position.set(s*-1.1, 7, 0); lp.add(a);
      const l = new THREE.Mesh(new THREE.BoxGeometry(1, 0.3, 0.5), M.lampOn); l.position.set(s*-2.1, 6.9, 0); lp.add(l);
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6),
        new THREE.MeshBasicMaterial({ color:0xffe9a8, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, fog:false }));
      halo.position.set(s*-2.1, 6.8, 0.5); halo.rotation.y = s>0 ? -0.2 : 0.2; lp.add(halo);
      registerGlow(halo, 0, 0.3);
      const pool = new THREE.Mesh(new THREE.CircleGeometry(4.5, 16),
        new THREE.MeshBasicMaterial({ color:0xffe9a8, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false }));
      pool.rotation.x = -Math.PI/2; pool.position.set(s*-2.1, 0.04, 0); lp.add(pool);
      registerGlow(pool, 0, 0.16);
      lp.position.set(s*(ROAD_HALF+2.2), 0, -BLOCK_LEN/2+16+i*33); g.add(lp);
    }
    for (let i = 0; i < 5; i++) {
      const tr = new THREE.Group();
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 2.6, 7), M.trunk); t.position.y = 1.3; tr.add(t);
      const c = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), M.leaf); c.position.y = 3.3; c.castShadow = true; tr.add(c);
      const c2 = new THREE.Mesh(new THREE.SphereGeometry(1.0, 8, 7), M.leaf); c2.position.set(0.7, 3.9, 0.4); tr.add(c2);
      tr.position.set(s*(ROAD_HALF+0.9), 0.3, -BLOCK_LEN/2+9+i*26+Math.random()*6); g.add(tr);
    }
    for (let i = 0; i < 3; i++) {
      const pc = buildCar(C.CAR_COLORS[(Math.random()*7)|0]);
      pc.position.set(s*8.7, 0, -BLOCK_LEN/2+20+i*42+Math.random()*8); g.add(pc);
    }
    for (let i = 0; i < 2; i++) {
      const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.35, 1.1, 8), M.pole);
      bin.position.set(s*(ROAD_HALF+2.6), 0.9, -BLOCK_LEN/2+30+i*60); bin.castShadow = true; g.add(bin);
    }
  }
  scene.add(g); return g;
}
function buildLightPole(rotY){
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 5.4, 8), M.pole); p.position.y = 2.7; g.add(p);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.75, 0.45), M.dark); b.position.y = 5.6; g.add(b);
  const lamps = []; [0xff2d2d, 0xffb020, 0x2bd96b].forEach((c, i) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color:0x221d1d }));
    s.position.set(0, 6.15-i*0.52, 0.25); s.userData.on = c; g.add(s); lamps.push(s);
  });
  g.rotation.y = rotY; g.userData.lamps = lamps; return g;
}
function setLamps(p, state){
  const i = state==='red' ? 0 : state==='amber' ? 1 : 2;
  p.userData.lamps.forEach((s, k) => s.material.color.setHex(k===i ? s.userData.on : 0x221d1d));
}
function buildIntersection(){
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.PlaneGeometry(150, INT_HALF*2), M.cross);
  c.rotation.x = -Math.PI/2; c.position.y = 0.012; c.receiveShadow = true; g.add(c);
  for (const z of [-INT_HALF+2.2, INT_HALF-2.2])
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.02, 2.6), M.paint);
      b.position.set(-7.5+i*2.5, 0.035, z); g.add(b);
    }
  const stop = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF*2-0.8, 0.02, 0.6), M.paint);
  stop.position.set(0, 0.035, -INT_HALF+0.5); g.add(stop);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const k = new THREE.Mesh(new THREE.BoxGeometry(3, 0.35, 3), M.walk);
    k.position.set(sx*(ROAD_HALF+1.5), 0.175, sz*(INT_HALF+1.5)); g.add(k);
    const st = new THREE.Mesh(new THREE.BoxGeometry(58, 0.35, 3), M.walk);
    st.position.set(sx*(ROAD_HALF+1.5+30.5), 0.175, sz*(INT_HALF+1.5)); g.add(st);
  }
  const mainPoles = [], crossPoles = [];
  for (const sx of [-1, 1]) {
    const p = buildLightPole(Math.PI);
    p.position.set(sx*(ROAD_HALF+1.6), 0.35, -(INT_HALF+1.6)); g.add(p); mainPoles.push(p);
    const q = buildLightPole(sx>0 ? -Math.PI/2 : Math.PI/2);
    q.position.set(sx*(ROAD_HALF+1.6), 0.35, (INT_HALF+1.6)); g.add(q); crossPoles.push(q);
  }
  const crossCars = [];
  for (let i = 0; i < 4; i++) {
    const k = buildCar(C.CAR_COLORS[(Math.random()*7)|0]);
    k.userData.off = i*0.27+Math.random()*0.08; k.userData.dir = i%2 ? 1 : -1;
    k.position.set(0, 0, k.userData.dir>0 ? -5 : 5);
    k.rotation.y = k.userData.dir>0 ? Math.PI/2 : -Math.PI/2;
    k.visible = false; g.add(k); crossCars.push(k);
  }
  g.userData = { mainPoles, crossPoles, crossCars }; scene.add(g); return g;
}
const blocks = [], junctions = [];
for (let i = 0; i < POOL; i++) { blocks.push(buildBlock()); junctions.push(buildIntersection()); }
const mod = (n, m) => ((n%m)+m)%m;
const CYCLE = C.LIGHT_CYCLE;
const lightState = (i, t) => { const p = mod(t+i*6.7, CYCLE); return p<9.5 ? 'green' : p<11.2 ? 'amber' : 'red'; };
const crossState = (i, t) => { const p = mod(t+i*6.7, CYCLE); return p<11.2 ? 'red' : p<18.3 ? 'green' : 'amber'; };
const crossProg = (i, t) => (mod(t+i*6.7, CYCLE)-11.2)/7.1;

/* ===== traffic, racers, gates ===== */
const traffic = []; for (let i = 0; i < 10; i++) traffic.push(buildCar(C.CAR_COLORS[i%7]));
function respawn(t, ahead){
  t.position.set(LANES[(Math.random()*4)|0], 0, ahead+120+Math.random()*200);
  t.userData.cruise = 6+Math.random()*7; t.userData.speed = t.userData.cruise;
}
const racers = []; for (let i = 0; i < 3; i++) racers.push(buildCar(C.RACER_COLORS[i]));

const finishGate = new THREE.Group();
{
  const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 0.5), M.finish); l.position.set(8.2, 3.5, 0);
  const r = l.clone(); r.position.x = -8.2;
  const t = new THREE.Mesh(new THREE.BoxGeometry(17, 0.6, 0.5), M.finish); t.position.y = 7;
  const line = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF*2, 0.04, 1.4), M.finish); line.position.y = 0.06;
  finishGate.add(l, r, t, line); finishGate.visible = false; scene.add(finishGate);
}
const objGroup = new THREE.Group(); scene.add(objGroup); objGroup.visible = false;
const gate = new THREE.Group();
{
  const l = new THREE.Mesh(new THREE.BoxGeometry(0.35, 5, 0.35), M.blue); l.position.set(7.2, 2.5, 0);
  const r = l.clone(); r.position.x = -7.2;
  const t = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.35, 0.35), M.blue); t.position.y = 5;
  gate.add(l, r, t); objGroup.add(gate);
}
const dropZone = new THREE.Group();
{
  const z = new THREE.Mesh(new THREE.BoxGeometry(13, 0.04, 16), M.yellow); z.position.y = 0.08;
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.8, 0.25), M.yellow); p1.position.set(-7, 1.4, -8);
  const p2 = p1.clone(); p2.position.x = 7;
  dropZone.add(z, p1, p2); objGroup.add(dropZone);
}
const parkBay = new THREE.Group();
{
  const b = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.05, 14), M.green); b.position.set(-5.7, 0.09, 0); parkBay.add(b);
  for (const [x, z, w, d] of [[-8.2,0,.18,14],[-3.2,0,.18,14],[-5.7,7,5,.18],[-5.7,-7,5,.18]]) {
    const li = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), M.paint); li.position.set(x, 0.14, z); parkBay.add(li);
  }
  objGroup.add(parkBay);
}

/* ===== neon billboards ===== */
const signs = [];
function buildSign(){
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.45, 10, 0.45), M.pole); pole.position.y = 5; pole.castShadow = true; g.add(pole);
  const back = new THREE.Mesh(new THREE.BoxGeometry(10, 5.2, 0.3), M.signBack); back.position.set(0, 9.2, 0); back.castShadow = true; g.add(back);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(10.4, 5.6, 0.14), M.signFrame); frame.position.set(0, 9.2, 0.08); g.add(frame);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
  const tex = new THREE.CanvasTexture(cv); tex.anisotropy = Q.anisotropy; tex.colorSpace = THREE.SRGBColorSpace;
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 4.7), new THREE.MeshBasicMaterial({ map:tex, transparent:true }));
  panel.position.set(0, 9.2, 0.18); g.add(panel);
  const neon = new THREE.Mesh(new THREE.PlaneGeometry(13, 7.6),
    new THREE.MeshBasicMaterial({ color:0x4ade80, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, fog:false }));
  neon.position.set(0, 9.2, 0.02); g.add(neon);
  const tube = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.22, 0.22), new THREE.MeshBasicMaterial({ color:0x4ade80 }));
  tube.position.set(0, 12.1, 0.2); g.add(tube);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 0.5), M.lampOn); lamp.position.set(0, 12.5, 0.6); g.add(lamp);
  g.userData = { canvas:cv, texture:tex, action:'', word:'', buf:'', neon, tube, flick:Math.random()*6.28 };
  g.visible = false; scene.add(g); return g;
}
for (let i = 0; i < C.SIGNS_POOL; i++) signs.push(buildSign());
function paintSign(sign){
  const a = sign.userData.action, w = sign.userData.word.toUpperCase(), buf = sign.userData.buf.toUpperCase();
  const ctx = sign.userData.canvas.getContext('2d');
  const col = C.SIGN_COLORS[a] || C.SIGN_COLORS.accel;
  ctx.fillStyle = col.bg; ctx.fillRect(0, 0, 1024, 512);
  ctx.strokeStyle = col.ink; ctx.lineWidth = 14; ctx.shadowColor = col.ink; ctx.shadowBlur = 30;
  ctx.strokeRect(20, 20, 984, 472);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowBlur = 18;
  ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.font = 'bold 76px "Segoe UI",sans-serif';
  ctx.fillText(LABEL[a] || '', 512, 120);
  ctx.font = `bold ${w.length>12 ? 150 : w.length>8 ? 190 : 230}px "Segoe UI",sans-serif`;
  const typed = (buf && w.startsWith(buf)) ? buf : '';
  const rest = w.slice(typed.length);
  const startX = 512 - ctx.measureText(w).width/2;
  ctx.shadowBlur = 34; ctx.textAlign = 'left';
  ctx.fillStyle = '#fde68a'; ctx.fillText(typed, startX, 320);
  const tw = ctx.measureText(typed).width;
  ctx.fillStyle = col.ink; ctx.fillText(rest, startX+tw, 320);
  ctx.textAlign = 'center'; ctx.shadowBlur = 10;
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = 'bold 46px "Segoe UI",sans-serif';
  ctx.fillText('TYPE TO DRIVE', 512, 445);
  sign.userData.texture.needsUpdate = true;
  sign.userData.neon.material.color.setHex(col.hex);
  sign.userData.tube.material.color.setHex(col.hex);
}

/* ===== day-night ===== */
let timeMode = 'cycle', dayT = 0.18, nightAmt = 0, todName = 'DAY', sunHeight = 78;
const cA = new THREE.Color(), cB = new THREE.Color(), cOut = new THREE.Color();
function lerpHex(a, b, k){ cA.setHex(a); cB.setHex(b); cOut.copy(cA).lerp(cB, k); return cOut; }
function advanceTime(dt){
  if (timeMode==='cycle') dayT = (dayT + dt/C.DAY_CYCLE)%1;
  else if (timeMode==='day') dayT = 0.30;
  else if (timeMode==='dusk') dayT = 0.645;
  else dayT = 0.82;
  const K = C.SKY_KEYS; let i = 0;
  while (i < K.length-2 && dayT > K[i+1].t) i++;
  const a = K[i], b = K[i+1];
  const k = THREE.MathUtils.clamp((dayT-a.t)/Math.max(0.0001, b.t-a.t), 0, 1);
  const e = k*k*(3-2*k);
  scene.background.copy(lerpHex(a.sky, b.sky, e));
  scene.fog.color.copy(lerpHex(a.fog, b.fog, e));
  scene.fog.near = THREE.MathUtils.lerp(a.fogNear, b.fogNear, e);
  scene.fog.far = THREE.MathUtils.lerp(a.fogFar, b.fogFar, e);
  sun.color.copy(lerpHex(a.sun, b.sun, e));
  sun.intensity = THREE.MathUtils.lerp(a.sunI, b.sunI, e);
  hemi.color.copy(lerpHex(a.hemiSky, b.hemiSky, e));
  hemi.groundColor.copy(lerpHex(a.hemiGnd, b.hemiGnd, e));
  hemi.intensity = THREE.MathUtils.lerp(a.hemiI, b.hemiI, e);
  nightAmt = THREE.MathUtils.lerp(a.night, b.night, e);
  sunHeight = THREE.MathUtils.lerp(a.sunY, b.sunY, e);
  todName = nightAmt>0.8 ? 'NIGHT' : nightAmt>0.25 ? (dayT<0.4 ? 'DAWN' : 'DUSK') : 'DAY';
  $('tod').textContent = todName;
}

/* ===== typing ===== */
let prompts = { accel:'', brake:'', left:'', right:'' }, buffer = '', tier = 0;
function pickSet(){
  const t = TIERS[tier];
  if (t.kind==='letter') {
    const p = ALPHA.split('').sort(() => Math.random()-0.5);
    ACTIONS.forEach((a, i) => prompts[a] = p[i]); return;
  }
  const pool = t.words.slice().sort(() => Math.random()-0.5);
  const chosen = [], used = new Set();
  for (const w of pool) { if (used.has(w[0])) continue; used.add(w[0]); chosen.push(w); if (chosen.length===4) break; }
  while (chosen.length<4) chosen.push(pool[chosen.length%pool.length]);
  ACTIONS.forEach((a, i) => prompts[a] = chosen[i]);
}
function newPrompts(){ pickSet(); buffer = ''; drawPrompts(); }
const promptsEl = $('prompts');
function drawPrompts(){
  const tiny = rules.signs ? ' tiny' : '';
  promptsEl.innerHTML = ACTIONS.map(a => {
    const w = prompts[a];
    const typed = (buffer && w.startsWith(buffer)) ? buffer.length : 0;
    const html = `<u>${w.slice(0, typed).toUpperCase()}</u>${w.slice(typed).toUpperCase()}`;
    return `<div class="card${tiny}" data-a="${a}" id="card-${a}"><div class="label">${LABEL[a]}</div><div class="word">${html}</div></div>`;
  }).join('');
  $('hint').textContent = rules.signs ? 'Read the words from the neon billboards.'
    : TIERS[tier].kind==='letter' ? `Level: ${TIERS[tier].name} — type ${prompts.accel.toUpperCase()} to speed up`
    : `Level: ${TIERS[tier].name} — type "${prompts.accel}" to speed up`;
}
promptsEl.addEventListener('click', e => { const c = e.target.closest('.card'); if (c && running) { unlock(); fire(c.dataset.a); } });
function pulse(a){ const el = $('card-'+a); if (!el) return; el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 150); }

/* ===== state ===== */
let speed = 0, lateral = 0, carZ = 0, heading = 0;
let throttle = 0, braking = 0, steerInput = 0, boost = 0;
let score = 0, combo = 1, correct = 0, wrong = 0, chars = 0;
let violations = 0, elapsed = 0, running = false, judged = {};
let runMode = 'easy', raceIndex = 0, finished = false;
let objType = 0, objZ = 0, objHold = 0, maxSpeed = C.MAX_SPEED_NORMAL;
let countdown = 0, lastWarnBeep = 0, headlightAmt = 0, driverName = 'Driver';
let rules = { lights:false, obj:false, race:false, traffic:false, signs:false };

const car = buildCar(C.PLAYER_COLOR, true);
const toastEl = $('toast'); let toastT = 0;
function toast(m, c){ toastEl.textContent = m; toastEl.style.color = c || '#4ade80'; toastEl.style.opacity = 1; toastT = 1.2; }

function refreshRules(){
  const prevSigns = rules.signs;
  if (runMode==='easy') { rules.lights = false; rules.obj = false; rules.race = false; rules.traffic = false; rules.signs = carZ > C.EASY_SIGNS_AT; }
  else if (runMode==='normal') { rules.lights = true; rules.obj = true; rules.race = false; rules.traffic = true; rules.signs = carZ > C.NORMAL_SIGNS_AT; }
  else { rules.lights = false; rules.obj = false; rules.race = true; rules.traffic = (raceIndex===2||raceIndex===4); rules.signs = (raceIndex===3||raceIndex===4); }
  if (prevSigns!==rules.signs) { drawPrompts(); if (rules.signs) { toast('WORDS ON NEON BILLBOARDS', '#fbbf24'); sfx.levelUp(); } }
}
function fire(a){
  pulse(a); correct++; chars += prompts[a].length;
  score += 10*combo + prompts[a].length*2;
  combo = Math.min(combo+1, 15);
  if (rules.race) { const was = boost; boost = Math.min(boost+0.45+prompts[a].length*0.05, 3.2); if (was<=0) sfx.boost(); }
  if (a==='accel') throttle = 0.9;
  if (a==='brake') { braking = 0.75; sfx.brake(); }
  if (a==='left') steerInput = C.STEER_L;
  if (a==='right') steerInput = C.STEER_R;
  sfx.word();
  newPrompts();
}
function miss(){ wrong++; combo = 1; score = Math.max(0, score-5); buffer = ''; drawPrompts(); sfx.wrong(); }

addEventListener('keydown', e => {
  if (!running) return;
  unlock();
  if (e.key==='Escape') { toMenu(); return; }
  if (e.key==='ArrowUp') { throttle = 0.3; return; }
  if (e.key==='ArrowDown') { braking = 0.4; return; }
  if (e.key==='ArrowLeft') { steerInput = 0.5; return; }
  if (e.key==='ArrowRight') { steerInput = -0.5; return; }
  if (countdown > 0) return;
  const k = e.key.toLowerCase();
  if (k.length!==1 || !ALPHA.includes(k)) return;
  if (TIERS[tier].kind==='letter') {
    const hit = ACTIONS.find(a => prompts[a]===k);
    if (hit) fire(hit); else miss();
  } else {
    const next = buffer+k;
    const match = ACTIONS.find(a => prompts[a].startsWith(next));
    if (!match) { miss(); return; }
    buffer = next; drawPrompts(); sfx.key();
    if (prompts[match]===buffer) fire(match);
  }
});

const flash = $('flash');
function crash(){ combo = 1; speed *= 0.35; score = Math.max(0, score-25); sfx.crash();
  flash.style.opacity = .55; setTimeout(() => flash.style.opacity = 0, 160); }

function updateTier(){
  if (rules.race) return;
  const step = runMode==='easy' ? C.EASY_STEP : C.NORMAL_STEP;
  const want = Math.min(TIERS.length-1, Math.floor(carZ/step));
  if (want!==tier) { tier = want; newPrompts(); toast('LEVEL UP: '+TIERS[tier].name, '#fbbf24'); sfx.levelUp(); }
}

/* ===== objectives ===== */
function spawnObjective(){
  objType = (objType+1)%3; objHold = 0;
  objZ = carZ+230+Math.random()*120;
  gate.visible = objType===0; dropZone.visible = objType===1; parkBay.visible = objType===2;
  gate.position.z = objZ; dropZone.position.z = objZ; parkBay.position.z = objZ;
}
function updateObjective(dt){
  const gap = objZ-carZ, p = $('panelText');
  $('panelTitle').textContent = C.OBJ_NAMES[objType];
  if (objType===0) {
    p.textContent = `Drive through the blue gate in ${Math.max(0, Math.round(gap))} m.`;
    if (gap<2) { score += 120; combo = Math.min(combo+2, 15); toast('CHECKPOINT +120', '#38bdf8'); sfx.mission(); spawnObjective(); }
  } else if (objType===1) {
    p.textContent = gap>0 ? `Stop inside the yellow zone in ${Math.round(gap)} m.` : 'Stop inside the yellow zone now.';
    if (Math.abs(gap)<10 && speed<2.5) { score += 250; combo = Math.min(combo+3, 15); toast('DELIVERY DONE +250', '#facc15'); sfx.mission(); spawnObjective(); }
    else if (gap<-35) { combo = 1; toast('DELIVERY MISSED', '#ff6b6b'); sfx.wrong(); spawnObjective(); }
  } else {
    p.textContent = gap>0 ? `Move left into the green bay in ${Math.round(gap)} m, then stop.` : 'Hold inside the green bay for 1.2s.';
    const inside = Math.abs(gap)<12 && Math.abs(lateral+5.7)<2.6 && speed<1.5;
    if (inside) objHold += dt; else objHold = Math.max(0, objHold-dt*0.7);
    if (objHold>=1.2) { score += 350; combo = Math.min(combo+3, 15); toast('PARKED +350', '#4ade80'); sfx.mission(); spawnObjective(); }
    else if (gap<-32) { combo = 1; toast('PARKING MISSED', '#ff6b6b'); sfx.wrong(); spawnObjective(); }
  }
  $('panelFill').style.width = objType===2 ? Math.min(100, objHold/1.2*100)+'%' : Math.max(0, Math.min(100, (1-gap/350)*100))+'%';
}

/* ===== race ===== */
function setupRace(){
  tier = Math.min(TIERS.length-1, raceIndex+1);
  maxSpeed = C.MAX_SPEED_RACE;
  finishGate.visible = true; finishGate.position.z = RACE_DIST;
  const skill = 0.86+raceIndex*0.035;
  racers.forEach((r, i) => {
    r.visible = true;
    r.position.set(LANES[Math.min(3, i+1)], 0, -6-i*5);
    r.userData.cruise = (29+i*1.6)*skill; r.userData.speed = 0;
    r.userData.lane = Math.min(3, i+1); r.userData.swap = 2+Math.random()*4;
  });
  if (rules.traffic) traffic.forEach((t, i) => respawn(t, i*24)); else traffic.forEach(t => t.visible = false);
  car.position.set(LANES[0], 0, 0);
  countdown = 3.999; speed = 0;
}
function racePosition(){ let p = 1; for (const r of racers) if (r.position.z>carZ) p++; return p; }
function ord(n){ return n===1 ? '1st' : n===2 ? '2nd' : n===3 ? '3rd' : '4th'; }

/* ===== result ===== */
function finish(title, text, won){
  if (!running) return;
  running = false; finished = true;
  objGroup.visible = false; finishGate.visible = false;
  signs.forEach(s => s.visible = false);
  $('sidePanel').classList.add('hidden');
  const total = correct+wrong;
  const acc = total ? Math.round(correct/total*100) : 100;
  const wpm = elapsed>3 ? Math.round((chars/5)/(elapsed/60)) : 0;
  const key = runMode==='easy' ? 'tdcBestEasy' : runMode==='normal' ? 'tdcBestNormal' : 'tdcBestRace';
  let best = Number(LS.get(key, 0));
  if (score>best) { best = score; LS.set(key, best); }
  if (won && runMode==='hard') { const wins = Number(LS.get('tdcWins', 0)); if (raceIndex+1>wins) LS.set('tdcWins', raceIndex+1); }
  if (runMode==='hard') { if (won) sfx.win(); else sfx.lose(); }
  $('resultTitle').textContent = title; $('resultText').textContent = text;
  $('rScore').textContent = score; $('rBest').textContent = best;
  $('rAcc').textContent = acc+'%'; $('rWpm').textContent = wpm;
  $('rTime').textContent = Math.round(elapsed)+'s'; $('rTier').textContent = TIERS[tier].name;
  $('btnNextRace').classList.toggle('hidden', !(won && runMode==='hard' && raceIndex<4));
  $('result').classList.remove('hidden');
}

/* ===== minimap ===== */
const mcv = $('minimap'), mctx = mcv.getContext('2d');
const MW = 140, MH = 190, AHEAD = 260, BEHIND = 50;
function drawMap(){
  mctx.clearRect(0, 0, MW, MH);
  mctx.fillStyle = nightAmt>0.5 ? 'rgba(4,8,20,.8)' : 'rgba(10,16,32,.72)'; mctx.fillRect(0, 0, MW, MH);
  mctx.fillStyle = '#2e3236'; mctx.fillRect(MW/2-18, 0, 36, MH);
  const toY = z => MH-((z-(carZ-BEHIND))/(AHEAD+BEHIND))*MH;
  const base = Math.floor(carZ/SPACING);
  for (let d = -1; d <= 3; d++) {
    const idx = base+d, y = toY(idx*SPACING);
    if (y<-14||y>MH+14) continue;
    mctx.fillStyle = '#4c5057'; mctx.fillRect(0, y-7, MW, 14);
    if (rules.lights) { const st = lightState(idx, elapsed);
      mctx.fillStyle = st==='green' ? '#2bd96b' : st==='amber' ? '#ffb020' : '#ff2d2d'; mctx.fillRect(MW/2-18, y-3, 36, 6); }
  }
  if (rules.obj) { const y = toY(objZ); if (y>=0&&y<=MH) { mctx.fillStyle = objType===0 ? '#38bdf8' : objType===1 ? '#facc15' : '#4ade80';
    mctx.beginPath(); mctx.arc(MW/2, y, 6, 0, Math.PI*2); mctx.fill(); } }
  if (rules.race) {
    const y = toY(RACE_DIST); if (y>=0&&y<=MH) { mctx.fillStyle = '#ffffff'; mctx.fillRect(0, y-2, MW, 4); }
    mctx.fillStyle = '#c4b5fd';
    for (const r of racers) { const ry = toY(r.position.z); if (ry<0||ry>MH) continue; mctx.fillRect(MW/2+r.position.x*1.7-2.5, ry-3.5, 5, 7); }
  }
  if (rules.traffic) { mctx.fillStyle = '#9fd3ff';
    for (const t of traffic) { if (!t.visible) continue; const y = toY(t.position.z); if (y<0||y>MH) continue; mctx.fillRect(MW/2+t.position.x*1.7-2.5, y-3.5, 5, 7); } }
  mctx.fillStyle = '#ff4d4d'; mctx.fillRect(MW/2+lateral*1.7-3.5, toY(carZ)-5.5, 7, 11);
}
function updatePanelMods(){
  const chips = [];
  if (rules.traffic) chips.push('TRAFFIC'); if (rules.lights) chips.push('RED LIGHTS');
  if (rules.obj) chips.push('OBJECTIVES'); if (rules.signs) chips.push('NEON SIGNS');
  if (rules.race) chips.push('RACING'); chips.push(todName);
  if (headlightAmt>0.5) chips.push('<on>HEADLIGHTS ON');
  $('panelMods').innerHTML = chips.map(c => c.startsWith('<on>') ? `<span class="on">${c.slice(4)}</span>` : `<span>${c}</span>`).join('');
}

/* ===== night visuals + auto headlights ===== */
function applyNightVisuals(now, dt){
  for (const g of nightGlows) g.mesh.material.opacity = THREE.MathUtils.lerp(g.d, g.n, nightAmt);
  for (const w of windowPanels) w.material.opacity = nightAmt*0.95;
  starMat.opacity = Math.max(0, nightAmt*0.9-0.1);
  for (const m of lampMats) { cA.setHex(m.userData.base); m.color.copy(cA).multiplyScalar(0.55+nightAmt*0.45); }
  for (const s of signs) { if (!s.visible) continue;
    const fl = 0.86+0.14*Math.sin(now*7+s.userData.flick);
    s.userData.neon.material.opacity = (0.08+nightAmt*0.46)*fl; }

  /* headlights: target on when darker than threshold, smooth fade */
  const want = nightAmt > C.HEADLIGHT_ON_AT ? 1 : 0;
  const prev = headlightAmt;
  headlightAmt += (want-headlightAmt)*Math.min(1, dt*1.5);
  if (prev<0.5 && headlightAmt>=0.5 && running) { toast('HEADLIGHTS ON', '#fde68a'); sfx.click(); }
  if (prev>=0.5 && headlightAmt<0.5 && running) { toast('HEADLIGHTS OFF', '#fde68a'); sfx.click(); }
  const hl = car.userData.headlights;
  for (const h of hl) {
    if (h.isSpotLight) h.intensity = headlightAmt*(Q.headlights ? 260 : 0);
    else h.material.opacity = headlightAmt*0.75;
  }
  car.userData.pool.material.opacity = headlightAmt*0.22;
  /* brake lights glow when braking */
  car.userData.tail.color.setHex(braking>0 ? 0xff1a1a : (headlightAmt>0.5 ? 0xcc2a2a : 0x7a1a1a));
}

/* ===== loop ===== */
const clock = new THREE.Clock(); let fpsT = 0, fpsN = 0, now = 0;
const warnEl = $('warn'), cdEl = $('countdown');
function tick(){
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  now += dt; fpsT += dt; fpsN++;
  if (fpsT>=0.5) { $('fps').textContent = Math.round(fpsN/fpsT); fpsT = 0; fpsN = 0; }
  advanceTime(dt);

  if (running) {
    elapsed += dt;
    refreshRules();

    /* race countdown */
    if (countdown > 0) {
      const before = Math.ceil(countdown);
      countdown -= dt;
      const after = Math.ceil(countdown);
      if (after !== before) { if (after >= 1) sfx.count(); else { sfx.go(); } }
      cdEl.textContent = countdown > 1 ? String(Math.ceil(countdown-1)) : 'GO!';
      cdEl.style.opacity = countdown > 0 ? 1 : 0;
      if (countdown <= 0) { cdEl.style.opacity = 0; }
    }
    const frozen = countdown > 0;

    const base = Math.floor(carZ/SPACING);
    for (let d = -1; d <= 3; d++) {
      const idx = base+d;
      const j = junctions[mod(idx, POOL)]; j.position.z = idx*SPACING;
      blocks[mod(idx, POOL)].position.z = idx*SPACING+SPACING/2;
      if (rules.lights) {
        const ms = lightState(idx, elapsed), cs = crossState(idx, elapsed);
        j.userData.mainPoles.forEach(p => setLamps(p, ms));
        j.userData.crossPoles.forEach(p => setLamps(p, cs));
        const prog = crossProg(idx, elapsed), moving = cs!=='red';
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
        const s = signs[i], slot = baseSlot+i, side = slot%2===0 ? 1 : -1, action = ACTIONS[Math.abs(slot)%4];
        s.visible = true;
        s.position.set(side*(ROAD_HALF+5.6), 0, slot*C.SIGN_SPACING+20);
        s.rotation.y = side<0 ? Math.PI*0.08 : -Math.PI*0.08;
        if (s.userData.action!==action || s.userData.word!==prompts[action] || s.userData.buf!==buffer) {
          s.userData.action = action; s.userData.word = prompts[action]; s.userData.buf = buffer; paintSign(s);
        }
      }
    } else for (const s of signs) s.visible = false;

    let mustStop = false, gap = 999, st = 'green';
    if (rules.lights) {
      const ni = Math.ceil((carZ+1)/SPACING);
      st = lightState(ni, elapsed); gap = ni*SPACING-INT_HALF-0.5-carZ;
      mustStop = (st!=='green')&&gap>-3&&gap<70;
      if (mustStop) {
        warnEl.textContent = st==='red' ? `RED LIGHT IN ${Math.max(0, Math.round(gap))} m - TYPE ${prompts.brake.toUpperCase()}` : `AMBER IN ${Math.max(0, Math.round(gap))} m - SLOW DOWN`;
        const bc = $('card-brake'); if (bc) bc.classList.add('urge');
        if (st==='red' && speed>6 && now-lastWarnBeep>1.1) { lastWarnBeep = now; sfx.warn(); }
      } else { warnEl.textContent = '';
        const bc = $('card-brake'); if (bc) bc.classList.remove('urge');
      }
      if (st==='red' && gap>0 && gap<15 && speed<1.6 && !judged[ni]) { judged[ni] = 's'; score += 50; combo = Math.min(combo+2, 15); toast('CLEAN STOP +50', '#4ade80'); sfx.mission(); }
      if (gap<0 && !judged[ni]) {
        if (st==='red' && speed>3.5) { judged[ni] = 'v'; violations++; combo = 1; score = Math.max(0, score-60); sfx.violation();
          flash.style.opacity = .5; setTimeout(() => flash.style.opacity = 0, 180); toast('RED LIGHT RUN -60', '#ff6b6b'); }
        else judged[ni] = 'ok';
      }
    } else warnEl.textContent = '';

    if (!frozen) { throttle = Math.max(0, throttle-dt); braking = Math.max(0, braking-dt); }
    if (boost>0) boost = Math.max(0, boost-dt);
    const cruiseOk = !(mustStop&&gap<62);
    const boostPush = boost>0 ? 9 : 0;
    if (frozen) speed = Math.max(0, speed-40*dt);
    else if (throttle>0) speed += (18+boostPush)*dt;
    else if (braking>0) speed -= 30*dt;
    else if (!cruiseOk) speed -= 7*dt;
    else if (speed>C.IDLE_SPEED) speed -= 3*dt;
    else speed += 5*dt;
    speed = Math.max(0, Math.min(speed, maxSpeed+(boost>0 ? 7 : 0)));

    steerInput *= Math.pow(0.02, dt);
    heading += steerInput*dt*1.6; heading *= Math.pow(0.08, dt);
    lateral += heading*Math.max(speed, 6)*dt*1.5;
    if (lateral<-SIDE_LIMIT) { lateral = -SIDE_LIMIT; heading = 0; }
    if (lateral>SIDE_LIMIT) { lateral = SIDE_LIMIT; heading = 0; }

    carZ += speed*dt;
    car.position.set(lateral, 0, carZ);
    car.rotation.y = THREE.MathUtils.clamp(heading*1.6, -0.45, 0.45);
    for (const w of car.userData.wheels) w.rotation.x += speed*dt*1.6;

    if (rules.traffic) {
      for (const t of traffic) {
        t.visible = true;
        const ni = Math.ceil((t.position.z+1)/SPACING);
        const ts = rules.lights ? lightState(ni, elapsed) : 'green';
        const tg = ni*SPACING-INT_HALF-1.5-t.position.z;
        const target = (ts!=='green'&&tg>0&&tg<24) ? 0 : t.userData.cruise;
        t.userData.speed += (target-t.userData.speed)*Math.min(1, dt*2.5);
        t.position.z += t.userData.speed*dt;
        for (const w of t.userData.wheels) w.rotation.x += t.userData.speed*dt*1.6;
        if (t.position.z<carZ-80) respawn(t, carZ);
        if (Math.abs(t.position.x-lateral)<2.1 && Math.abs(t.position.z-carZ)<4.2) { crash(); respawn(t, carZ); }
      }
      if (rules.lights) for (let d = 0; d <= 1; d++) {
        const j = junctions[mod(base+d, POOL)];
        if (Math.abs(j.position.z-carZ)>26) continue;
        for (const c of j.userData.crossCars) {
          if (!c.visible) continue;
          if (Math.abs(c.position.x-lateral)<2.4 && Math.abs(j.position.z+c.position.z-carZ)<4.2) { crash(); toast('HIT CROSS TRAFFIC', '#ff6b6b'); c.visible = false; }
        }
      }
    } else for (const t of traffic) t.visible = false;

    if (rules.race) {
      for (const r of racers) {
        if (!frozen) {
          const behind = carZ-r.position.z;
          const rubber = THREE.MathUtils.clamp(1+behind*0.0016, 0.9, 1.14);
          r.userData.speed += ((r.userData.cruise*rubber)-r.userData.speed)*Math.min(1, dt*1.4);
          r.position.z += r.userData.speed*dt;
          r.userData.swap -= dt;
          if (r.userData.swap<=0) { r.userData.swap = 3+Math.random()*4; r.userData.lane = THREE.MathUtils.clamp(r.userData.lane+(Math.random()<0.5 ? -1 : 1), 0, 3); }
          r.position.x += (LANES[r.userData.lane]-r.position.x)*Math.min(1, dt*1.6);
          for (const w of r.userData.wheels) w.rotation.x += r.userData.speed*dt*1.6;
        }
        if (Math.abs(r.position.x-lateral)<2.1 && Math.abs(r.position.z-carZ)<4.2) { crash(); r.userData.speed *= 0.8; }
      }
      const p = racePosition();
      $('pos').textContent = ord(p);
      const left = Math.max(0, RACE_DIST-carZ);
      $('panelTitle').textContent = `RACE ${raceIndex+1}/5 — ${TIERS[tier].name}`;
      $('panelText').textContent = `${driverName}: ${ord(p)} place. ${Math.round(left)} m to go. ${C.RACE_LABELS[raceIndex]}.`;
      $('panelFill').style.width = Math.min(100, carZ/RACE_DIST*100)+'%';
      $('boostFill').style.width = (boost/3.2*100)+'%';
      if (carZ>=RACE_DIST && !finished) {
        const won = p===1;
        score += won ? 700 : p===2 ? 300 : p===3 ? 150 : 50;
        finish(won ? `${ord(p)} — RACE WON` : `${ord(p)} — RACE LOST`,
          won ? `${driverName} wins race ${raceIndex+1} of 5. The next race adds a new twist.`
              : `${driverName} finished ${ord(p)}. Win to unlock the next race.`, won);
      }
    }

    if (rules.obj) updateObjective(dt);
    if (!rules.race) {
      updateTier();
      const step = runMode==='easy' ? C.EASY_STEP : C.NORMAL_STEP;
      if (!rules.obj) {
        const nextAt = (tier+1)*step;
        $('panelTitle').textContent = 'LEVEL: '+TIERS[tier].name;
        $('panelText').textContent = rules.signs ? 'Words are on the neon billboards now. Read them and type.'
          : tier>=TIERS.length-1 ? `Final level. Neon signs start at ${C.EASY_SIGNS_AT} m.`
          : `Next level in ${Math.max(0, Math.round(nextAt-carZ))} m.`;
        $('panelFill').style.width = rules.signs ? '100%' : Math.min(100, (carZ-tier*step)/step*100)+'%';
      }
    }
    updatePanelMods();

    road.position.z = carZ; ground.position.z = carZ;
    if (toastT>0) { toastT -= dt; if (toastT<=0) toastEl.style.opacity = 0; }

    const total = correct+wrong;
    $('speed').textContent = Math.round(speed*3.6);
    $('score').textContent = score; $('combo').textContent = 'x'+combo;
    $('dist').textContent = Math.round(carZ); $('viol').textContent = violations;
    $('acc').textContent = total ? Math.round(correct/total*100) : 100;
    $('wpm').textContent = elapsed>3 ? Math.round((chars/5)/(elapsed/60)) : 0;
    drawMap();
    updateEngine(speed, maxSpeed, boost>0, true);
  } else {
    updateEngine(0, maxSpeed, false, false);
  }

  const sunAngle = dayT*Math.PI*2;
  sun.position.set(lateral+Math.cos(sunAngle)*70, Math.max(10, sunHeight), carZ+30+Math.sin(sunAngle)*40);
  sun.target.position.set(lateral, 0, carZ); sun.target.updateMatrixWorld();
  stars.position.set(lateral, 0, carZ);
  applyNightVisuals(now, dt);

  camera.position.lerp(new THREE.Vector3(lateral*0.65, 4.6, carZ-11.5), 0.08);
  camera.lookAt(lateral*0.8, 1.6, carZ+12);
  renderer.render(scene, camera);
}
tick();

addEventListener('resize', () => {
  camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

/* ===== flow ===== */
function startRun(kind){
  unlock();
  runMode = kind; running = true; finished = false;
  speed = C.IDLE_SPEED; lateral = 0; carZ = 0; heading = 0;
  throttle = 0; braking = 0; steerInput = 0; boost = 0;
  score = 0; combo = 1; correct = 0; wrong = 0; chars = 0;
  violations = 0; elapsed = 0; judged = {}; countdown = 0;
  maxSpeed = kind==='hard' ? C.MAX_SPEED_RACE : C.MAX_SPEED_NORMAL;
  tier = 0;
  racers.forEach(r => r.visible = false);
  finishGate.visible = false;
  objGroup.visible = (kind==='normal');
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
  $('sidePanel').classList.remove('hidden');
  $('result').classList.add('hidden');
  $('menu').classList.add('hidden');
  $('driverScreen').classList.add('hidden');
  $('hud').classList.remove('hidden');
  mcv.classList.remove('hidden');
  if (rules.race) toast(C.RACE_LABELS[raceIndex].toUpperCase(), '#38bdf8');
}
function toMenu(){
  running = false; warnEl.textContent = ''; cdEl.style.opacity = 0; countdown = 0;
  objGroup.visible = false; finishGate.visible = false;
  racers.forEach(r => r.visible = false);
  signs.forEach(s => s.visible = false);
  $('hud').classList.add('hidden');
  $('result').classList.add('hidden');
  $('driverScreen').classList.add('hidden');
  $('sidePanel').classList.add('hidden');
  mcv.classList.add('hidden');
  $('menu').classList.remove('hidden');
}
function openDriver(){
  unlock();
  $('menu').classList.add('hidden');
  $('result').classList.add('hidden');
  $('driverScreen').classList.remove('hidden');
  const el = $('driverName'); el.value = LS.get('tdcDriver', '');
  const wins = Number(LS.get('tdcWins', 0));
  raceIndex = Math.min(wins, 4);
  $('seriesPips').innerHTML = [0, 1, 2, 3, 4].map(i => `<div class="pip ${i<wins ? 'won' : ''}"></div>`).join('');
  $('seriesInfo').textContent = `Races won: ${wins} of 5. Next: ${C.RACE_LABELS[raceIndex]} (${TIERS[Math.min(TIERS.length-1, raceIndex+1)].name}).`;
  el.focus();
}

/* ===== sound + time menu controls ===== */
timeMode = LS.get('tdcTime', 'cycle');
[...document.querySelectorAll('#timeRow button[data-t]')].forEach(x => x.classList.toggle('on', x.dataset.t===timeMode));
$('timeRow').addEventListener('click', e => {
  const b = e.target.closest('button[data-t]'); if (!b) return;
  timeMode = b.dataset.t; LS.set('tdcTime', timeMode);
  [...document.querySelectorAll('#timeRow button[data-t]')].forEach(x => x.classList.toggle('on', x===b));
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