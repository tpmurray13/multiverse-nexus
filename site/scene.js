// Multiverse Nexus — 3D scene (space) + dial cursor (time) = the 4D map
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const ANCH = [[-8000, -116], [0, -108], [1000, -101], [1900, -93], [1940, -84], [1946, -77], [1990, -66], [2008, -52], [2027, 62], [2035, 69], [2200, 76]];
export function yearToX(y) {
  if (y <= ANCH[0][0]) return ANCH[0][1];
  for (let i = 1; i < ANCH.length; i++) {
    if (y <= ANCH[i][0]) {
      const [y0, x0] = ANCH[i - 1], [y1, x1] = ANCH[i];
      return x0 + (x1 - x0) * (y - y0) / (y1 - y0);
    }
  }
  return ANCH[ANCH.length - 1][1];
}
const X_END = yearToX(2027.15);
const X_CONV0 = yearToX(2025.9);

export const UNIVERSE_STYLE = {
  'earth-616': { color: '#ffe9c4', a: 0, r: 0, w: 0.34 },
  'earth-828': { color: '#4db8ff', a: 38, r: 13, w: 0.24 },
  'earth-10005': { color: '#ffd21f', a: 158, r: 13, w: 0.24 },
  'earth-838': { color: '#ff7ab8', a: 118, r: 20 },
  'earth-96283': { color: '#ff5348', a: 208, r: 18 },
  'earth-120703': { color: '#5a86ff', a: 244, r: 19 },
  'ssu': { color: '#b79cff', a: 284, r: 18 },
  'tva': { color: '#ff8a2a', a: 90, r: 27 },
  'void': { color: '#c8ae84', a: 270, r: 27 },
  'quantum-realm': { color: '#35e0d0', a: 322, r: 11 },
  'what-if': { color: '#d5c4ff', a: 12, r: 23 },
  'branch-2012': { color: '#ffb561', a: 70, r: 6 },
  'branch-2014': { color: '#ff9a6b', a: 200, r: 6 },
  'branch-steve': { color: '#9fd0ff', a: 135, r: 6.5 },
};
const AUTO_COLORS = ['#7dffb7', '#ffa3d1', '#9ae7ff', '#ffc27d', '#c4ff7d', '#ff8f8f', '#8fb4ff', '#f5e58a', '#7df0e0', '#e6a8ff', '#ffb38a', '#a8ffcf'];
export const LINK_COLORS = { family: '#ffd27a', romance: '#ff7ab8', ally: '#6fe3a6', mentor: '#7fc8ff', enemy: '#ff5348', variant: '#c9b6ff', team: '#9fb3ad', creator: '#35e0d0', killed: '#ff2e2e', successor: '#ffe9c4' };
export const EVENT_COLORS = { branch: '#ffb561', 'time-travel': '#3dffa2', incursion: '#ff5348', 'universe-crossing': '#7fc8ff', prune: '#ff8a2a', snap: '#e6a8ff', 'multiverse-break': '#ff7ab8', merge: '#ffd21f', death: '#b9c4c0', origin: '#ffe9c4', travel: '#7fc8ff', destroyed: '#ff2e2e' };

const relDec = (d) => { if (!d) return 2027; const [y, m, dd] = String(d).split('-').map(Number); return y + ((m || 1) - 1) / 12 + ((dd || 1) - 1) / 365; };
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const POINT_VS = `
attribute float aSize; attribute vec3 aColor; attribute float aAlpha; attribute float aShape; attribute float aHi;
uniform float uPx; uniform float uFade; uniform float uTime;
varying vec3 vColor; varying float vAlpha; varying float vShape; varying float vHi;
void main(){
  vec4 mv = modelViewMatrix * vec4(position,1.0);
  gl_Position = projectionMatrix * mv;
  float s = aSize * (1.0 + aHi*0.9 + aHi*0.18*sin(uTime*5.0));
  gl_PointSize = clamp(s * uPx / max(0.1,-mv.z), 3.0, 72.0);
  vColor = aColor; vAlpha = aAlpha * uFade; vShape = aShape; vHi = aHi;
}`;
const POINT_FS = `
varying vec3 vColor; varying float vAlpha; varying float vShape; varying float vHi;
void main(){
  vec2 p = gl_PointCoord*2.0-1.0; float d = length(p); float a;
  if (vShape < 0.5) { a = smoothstep(0.52,0.36,d) + exp(-d*d*5.0)*0.45; }
  else if (vShape < 1.5) { a = smoothstep(0.14,0.02,abs(d-0.5)) + smoothstep(0.2,0.05,d)*0.9 + exp(-d*d*5.0)*0.25; }
  else if (vShape < 2.5) { float m = abs(p.x)+abs(p.y); a = smoothstep(0.62,0.5,m) - smoothstep(0.36,0.26,m)*0.75 + exp(-d*d*6.0)*0.2; }
  else { a = smoothstep(0.5,0.3,d)*0.9 + smoothstep(0.1,0.0,abs(d-0.72))*0.7 + exp(-d*d*4.0)*0.35; }
  a += vHi * smoothstep(0.1,0.0,abs(d-0.86));
  if (d > 1.0) discard;
  vec3 c = mix(vColor, vec3(1.0), smoothstep(0.3,0.0,d)*0.55 + vHi*0.25);
  gl_FragColor = vec4(c, a * vAlpha);
}`;
const TUBE_VS = `
varying vec2 vUv; varying float vX;
void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vX = w.x; gl_Position = projectionMatrix*viewMatrix*w; }`;
const TUBE_FS = `
uniform vec3 uColor; uniform float uTime; uniform float uAlpha; uniform float uFade; uniform float uCursorX; uniform float uDash; uniform float uLen; uniform float uSpeed;
varying vec2 vUv; varying float vX;
void main(){
  float u = vUv.x * uLen;
  float flow = 0.55 + 0.45 * pow(0.5+0.5*sin(u*0.9 - uTime*uSpeed), 6.0);
  float dash = mix(1.0, step(0.5, fract(u*0.7)), uDash);
  float future = mix(1.0, 0.12, smoothstep(uCursorX-0.5, uCursorX+0.5, vX));
  gl_FragColor = vec4(uColor * (0.75+flow*0.9), uAlpha * uFade * flow * dash * future);
}`;
const ARC_VS = `
attribute float aU; attribute vec3 aColor; attribute float aAlpha;
varying float vU; varying vec3 vColor; varying float vAlpha;
void main(){ vU = aU; vColor = aColor; vAlpha = aAlpha; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
const ARC_FS = `
uniform float uTime; uniform float uFade;
varying float vU; varying vec3 vColor; varying float vAlpha;
void main(){
  float p = pow(0.5+0.5*sin(vU*18.0 - uTime*3.2), 4.0);
  gl_FragColor = vec4(vColor*(0.7+p*1.3), vAlpha*uFade*(0.35+p*0.65));
}`;

export function createScene(canvas, DATA, cb) {
  const isSmall = () => window.innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSmall() ? 1.75 : 2));
  renderer.setClearColor(0x030807, 1);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x030807, 0.0042);
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 900);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.07; controls.rotateSpeed = 0.6; controls.zoomSpeed = 0.8;
  controls.minDistance = 6; controls.maxDistance = 260; controls.enablePan = true; controls.panSpeed = 0.7;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.62, 0.55, 0.2);
  composer.addPass(bloom); composer.addPass(new OutputPass());

  const U = { time: { value: 0 }, px: { value: 600 }, cursorX: { value: 9999 } };
  const fadeLoom = { value: 1 }, fadeWeb = { value: 0 };

  // ---------- starfield
  {
    const n = 2600, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), siz = new Float32Array(n), al = new Float32Array(n), sh = new Float32Array(n), hi = new Float32Array(n);
    const tint = [new THREE.Color('#bff5dc'), new THREE.Color('#ffe2b8'), new THREE.Color('#ffffff'), new THREE.Color('#8fd8ff')];
    for (let i = 0; i < n; i++) {
      const r = 260 + Math.random() * 240, th = Math.random() * 6.283, ph = Math.acos(2 * Math.random() - 1);
      pos.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)], i * 3);
      const c = tint[(Math.random() * 4) | 0]; col.set([c.r, c.g, c.b], i * 3);
      siz[i] = 1.2 + Math.random() * 2.6; al[i] = 0.25 + Math.random() * 0.6;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(siz, 1)); g.setAttribute('aAlpha', new THREE.BufferAttribute(al, 1));
    g.setAttribute('aShape', new THREE.BufferAttribute(sh, 1)); g.setAttribute('aHi', new THREE.BufferAttribute(hi, 1));
    const m = new THREE.ShaderMaterial({ vertexShader: POINT_VS, fragmentShader: POINT_FS, uniforms: { uPx: U.px, uFade: { value: 1 }, uTime: U.time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    var stars = new THREE.Points(g, m); stars.frustumCulled = false; scene.add(stars);
  }

  // ---------- index data
  const titleById = new Map(DATA.titles.map(t => [t.id, t]));
  const charById = new Map(DATA.characters.map(c => [c.id, c]));
  const uniById = new Map(DATA.universes.map(u => [u.id, u]));
  DATA.titles.forEach(t => { t._rel = relDec(t.release_date); t._year = Number.isFinite(+t.in_universe_year) ? +t.in_universe_year : Math.floor(t._rel); t._u = uniById.has(t.universes?.[0]) ? t.universes[0] : 'earth-616'; });

  // ---------- universes: strand paths
  const loom = new THREE.Group(); scene.add(loom);
  const CONVERGE = new Set(['earth-616', 'earth-828', 'earth-10005']);
  let autoI = 0;
  const strands = [];
  DATA.universes.forEach((u) => {
    let st = UNIVERSE_STYLE[u.id];
    if (!st) {
      const parent = u.branches_from && uniById.get(u.branches_from);
      const i = autoI++;
      st = parent ? { color: AUTO_COLORS[i % AUTO_COLORS.length], a: (i * 137.5 + 30) % 360, r: 7 + (i % 3) * 1.5 }
        : { color: AUTO_COLORS[i % AUTO_COLORS.length], a: (i * 47 + 25) % 360, r: 30 + (i % 3) * 5 };
    }
    u._style = st; u._color = new THREE.Color(st.color);
    const ts = DATA.titles.filter(t => t._u === u.id);
    const evs = DATA.events.filter(e => e.from_universe === u.id || e.to_universe === u.id);
    const years = [...ts.map(t => t._year), ...evs.map(e => e.in_universe_year).filter(Number.isFinite)];
    if (Number.isFinite(+u.branch_year)) years.push(+u.branch_year);
    let y0 = years.length ? Math.min(...years) : 2020, y1 = years.length ? Math.max(...years) : 2024;
    const prime = u.id === 'earth-616';
    const timeless = u.kind === 'outside-time' || u.kind === 'realm';
    let x0 = prime ? yearToX(-8000) : Math.max(yearToX(1935), yearToX(y0) - 3), x1 = Math.max(yearToX(y1) + 3, x0 + 8);
    if (timeless) { x0 = Math.max(yearToX(1990), x0); x1 = X_END - 4; }
    if (CONVERGE.has(u.id)) x1 = X_END;
    x1 = Math.min(x1, X_END);
    const parent = u.branches_from && uniById.get(u.branches_from);
    if (parent && Number.isFinite(+u.branch_year)) x0 = yearToX(+u.branch_year);
    const ang = st.a * Math.PI / 180, seed = hash(u.id) * 30;
    u._x0 = x0; u._x1 = x1; u._parent = parent; u._timeless = timeless;
    u._pos = (x, out = new THREE.Vector3()) => {
      let r = st.r;
      let oy = Math.sin(ang) * r, oz = Math.cos(ang) * r;
      const wv = prime ? 0.25 : 0.7;
      oy += Math.sin(x * 0.07 + seed) * wv; oz += Math.cos(x * 0.05 + seed * 1.7) * wv;
      if (parent) {
        const k = smooth(x0, x0 + 12, x), pp = parent._pos(x, new THREE.Vector3());
        const py = parent._style.r ? pp.y : 0, pz = parent._style.r ? pp.z : 0;
        oy = pp.y + (Math.sin(ang) * r) * k + (oy - Math.sin(ang) * r) * k; oz = pp.z + (Math.cos(ang) * r) * k + (oz - Math.cos(ang) * r) * k;
        void py; void pz;
      }
      if (CONVERGE.has(u.id)) { const k = 1 - smooth(X_CONV0, X_END, x); oy *= k; oz *= k; }
      return out.set(x, oy, oz);
    };
    strands.push(u);
  });
  // order so parents resolve (their _pos already closure-based; fine)
  const strandMeshes = [];
  strands.forEach((u) => {
    const pts = []; const n = Math.max(24, Math.round((u._x1 - u._x0) / 1.4));
    for (let i = 0; i <= n; i++) pts.push(u._pos(u._x0 + (u._x1 - u._x0) * i / n));
    const curve = new THREE.CatmullRomCurve3(pts);
    const w = u._style.w || (u.kind === 'branch' ? 0.11 : 0.15);
    const geo = new THREE.TubeGeometry(curve, n * 2, w, 6, false);
    const dead = /destroy|prune|dying|dead/i.test(u.status_pre_doomsday || '');
    const mat = new THREE.ShaderMaterial({
      vertexShader: TUBE_VS, fragmentShader: TUBE_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: u._color }, uTime: U.time, uAlpha: { value: 0 }, uFade: fadeLoom, uCursorX: U.cursorX, uDash: { value: u._timeless || dead ? 1 : 0 }, uLen: { value: (u._x1 - u._x0) }, uSpeed: { value: u.id === 'earth-616' ? 2.2 : 1.4 } },
    });
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; loom.add(mesh);
    u._mesh = mesh; u._alpha = 0; u._alphaT = 1; u._base = u.id === 'earth-616' ? 1 : (u.kind === 'branch' ? 0.7 : 0.85);
    strandMeshes.push(mesh);
    const firstRel = Math.min(...DATA.titles.filter(t => (t.universes || []).includes(u.id)).map(t => t._rel), u.first_title && titleById.get(u.first_title) ? titleById.get(u.first_title)._rel : 9999);
    u._rel = Number.isFinite(firstRel) ? firstRel : 2000;
    u._labelPos = u._pos(u._timeless ? u._x0 + (u._x1 - u._x0) * 0.5 : Math.min(u._x1 - 2, Math.max(u._x0 + 3, yearToX(2021.5) + (hash(u.id + 'l') - 0.5) * 30)));
    if (u.id === 'earth-616') u._labelPos = u._pos(yearToX(2009));
  });

  // ---------- nodes (titles + events) in the Loom
  const loomNodes = [];
  const byUY = new Map();
  DATA.titles.forEach(t => { const k = t._u + '|' + Math.floor(t._year); (byUY.get(k) || byUY.set(k, []).get(k)).push(t); });
  byUY.forEach((arr) => {
    arr.sort((a, b) => a._rel - b._rel);
    arr.forEach((t, i) => {
      const u = uniById.get(t._u); const yr = Math.floor(t._year) + (i + 0.5) / arr.length;
      const x = Math.min(yearToX(yr), X_END - 0.6); const p = u._pos(Math.max(u._x0, Math.min(u._x1, x)));
      const ang = i * 2.399 + hash(t.id) * 6.28, rad = (arr.length > 1 ? 1.1 + (i % 3) * 0.55 : 0.0);
      p.y += Math.sin(ang) * rad; p.z += Math.cos(ang) * rad;
      const rel = +t.doomsday_relevance || 0;
      const node = { kind: 'title', id: t.id, ref: t, pos: p, color: u._color.clone(), size: t.id === 'avengers-doomsday' ? 2.6 : 1.0 + rel * 0.32 + (t.kind === 'film' ? 0.25 : 0), shape: t.kind === 'film' ? 0 : 1, rel: t._rel, year: t._year, prio: 2 + rel + (t.kind === 'film' ? 0.5 : 0) + (t.id === 'avengers-doomsday' ? 10 : 0), label: t.title, universe: t._u };
      if (t.id === 'avengers-doomsday') { node.pos = new THREE.Vector3(X_END, 0, 0); node.color = new THREE.Color('#3dffa2'); node.shape = 3; }
      t._node = node; loomNodes.push(node);
    });
  });
  // events
  const arcSegs = [];
  DATA.events.forEach((e) => {
    const t = e.title && titleById.get(e.title);
    const yr = Number.isFinite(+e.in_universe_year) && e.in_universe_year !== null ? +e.in_universe_year : (t ? t._year + 0.5 : 2020);
    const uf = uniById.get(e.from_universe) || uniById.get('earth-616'); const ut = e.to_universe && e.to_universe !== e.from_universe ? uniById.get(e.to_universe) : null;
    const jitter = (hash(e.id) - 0.5) * 2.2;
    const xf = Math.max(uf._x0, Math.min(uf._x1, yearToX(yr + 0.5) + jitter));
    const a = uf._pos(xf); let p = a.clone(), b = null, ctrl = null;
    const col = new THREE.Color(EVENT_COLORS[e.type] || '#ffffff');
    if (ut) {
      const xt = Math.max(ut._x0, Math.min(ut._x1, xf));
      b = ut._pos(xt); const mid = a.clone().lerp(b, 0.5); const out = new THREE.Vector3(0, mid.y, mid.z);
      const len = a.distanceTo(b); if (out.length() < 0.01) out.set(0, 1, 0); out.normalize();
      ctrl = mid.clone().addScaledVector(out, len * 0.28).add(new THREE.Vector3((hash(e.id + 'c') - 0.5) * len * 0.3, 0, 0));
      const curve = new THREE.QuadraticBezierCurve3(a, ctrl, b); p = curve.getPoint(0.5);
      const N = 28; const cp = curve.getPoints(N);
      e._arc = { start: arcSegs.length, count: N };
      for (let i = 0; i < N; i++) arcSegs.push({ a: cp[i], b: cp[i + 1], ua: i / N, ub: (i + 1) / N, col, ev: e });
    } else { const ang = hash(e.id + 'a') * 6.28; p.y += Math.sin(ang) * 1.9; p.z += Math.cos(ang) * 1.9; }
    const node = { kind: 'event', id: e.id, ref: e, pos: p, color: col, size: 0.85 + (+e.doomsday_relevance || 0) * 0.18, shape: 2, rel: t ? t._rel : 2000, year: yr, prio: 0.5 + (+e.doomsday_relevance || 0) * 0.8, label: e.name, universe: uf.id };
    e._node = node; loomNodes.push(node);
  });
  // universe anchor nodes (for picking + labels)
  strands.forEach(u => { u._node = { kind: 'universe', id: u.id, ref: u, pos: u._labelPos, color: u._color, size: 0, shape: 0, rel: u._rel, year: -9999, prio: 6 + (CONVERGE.has(u.id) ? 3 : 0) + (u.kind === 'branch' ? -2.5 : 0), label: u.designation && u.designation !== u.name ? `${u.name}` : u.name, sub: (u.designation && String(u.designation).toLowerCase() !== String(u.name).toLowerCase()) ? u.designation : '', universe: u.id, isUni: true }; });

  function makePoints(nodes, fade) {
    const n = nodes.length; const g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), siz = new Float32Array(n), al = new Float32Array(n), sh = new Float32Array(n), hi = new Float32Array(n);
    nodes.forEach((nd, i) => { pos.set([nd.pos.x, nd.pos.y, nd.pos.z], i * 3); col.set([nd.color.r, nd.color.g, nd.color.b], i * 3); siz[i] = nd.size; sh[i] = nd.shape; nd.i = i; nd.alpha = 0; nd.alphaT = 1; nd.hi = 0; nd.hiT = 0; });
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(siz, 1)); g.setAttribute('aAlpha', new THREE.BufferAttribute(al, 1));
    g.setAttribute('aShape', new THREE.BufferAttribute(sh, 1)); g.setAttribute('aHi', new THREE.BufferAttribute(hi, 1));
    const m = new THREE.ShaderMaterial({ vertexShader: POINT_VS, fragmentShader: POINT_FS, uniforms: { uPx: U.px, uFade: fade, uTime: U.time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
  }
  const loomPoints = makePoints(loomNodes, fadeLoom); loom.add(loomPoints);

  // arcs
  let arcGeo, arcAlpha;
  {
    const n = arcSegs.length; const pos = new Float32Array(n * 6), u = new Float32Array(n * 2), col = new Float32Array(n * 6); arcAlpha = new Float32Array(n * 2);
    arcSegs.forEach((s, i) => { pos.set([s.a.x, s.a.y, s.a.z, s.b.x, s.b.y, s.b.z], i * 6); u.set([s.ua, s.ub], i * 2); col.set([s.col.r, s.col.g, s.col.b, s.col.r, s.col.g, s.col.b], i * 6); });
    arcGeo = new THREE.BufferGeometry();
    arcGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); arcGeo.setAttribute('aU', new THREE.BufferAttribute(u, 1));
    arcGeo.setAttribute('aColor', new THREE.BufferAttribute(col, 3)); arcGeo.setAttribute('aAlpha', new THREE.BufferAttribute(arcAlpha, 1));
    const m = new THREE.ShaderMaterial({ vertexShader: ARC_VS, fragmentShader: ARC_FS, uniforms: { uTime: U.time, uFade: fadeLoom }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const l = new THREE.LineSegments(arcGeo, m); l.frustumCulled = false; loom.add(l);
  }

  // ---------- time gate (rune rings) — original geometric glyphs
  function ringTexture(seed) {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
    g.translate(512, 512); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round';
    const rnd = (() => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    const ring = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 6.2832); g.stroke(); };
    ring(500, 5); ring(468, 2); ring(392, 3); ring(380, 1.5); ring(300, 2);
    for (let i = 0; i < 120; i++) { const a = i / 120 * 6.2832, l = i % 5 === 0 ? 22 : 10; g.lineWidth = i % 5 === 0 ? 3 : 1.5; g.beginPath(); g.moveTo(Math.cos(a) * 468, Math.sin(a) * 468); g.lineTo(Math.cos(a) * (468 - l), Math.sin(a) * (468 - l)); g.stroke(); }
    for (let i = 0; i < 24; i++) { // glyph band
      g.save(); g.rotate(i / 24 * 6.2832); g.translate(0, -430); g.lineWidth = 3; const k = (rnd() * 5) | 0; g.beginPath();
      if (k === 0) { g.moveTo(-10, 12); g.lineTo(0, -12); g.lineTo(10, 12); g.closePath(); }
      else if (k === 1) { g.rect(-9, -9, 18, 18); g.moveTo(-9, -9); g.lineTo(9, 9); }
      else if (k === 2) { g.arc(0, 0, 10, 0, 6.2832); g.moveTo(0, -16); g.lineTo(0, 16); }
      else if (k === 3) { g.moveTo(-12, -10); g.lineTo(12, -10); g.moveTo(-12, 0); g.lineTo(6, 0); g.moveTo(-12, 10); g.lineTo(12, 10); }
      else { g.moveTo(0, -14); g.lineTo(12, 0); g.lineTo(0, 14); g.lineTo(-12, 0); g.closePath(); }
      g.stroke(); g.restore();
    }
    g.lineWidth = 2.5; // inner star polygons
    for (const [n, r, o] of [[4, 380, 0], [4, 380, Math.PI / 4], [3, 300, 0], [3, 300, Math.PI]]) { g.beginPath(); for (let i = 0; i <= n; i++) { const a = o + i / n * 6.2832; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex;
  }
  const gate = new THREE.Group(); loom.add(gate);
  const gateMats = [];
  [[21, '#3dffa2', 0.42, 7], [15, '#ffb561', 0.3, 23], [27, '#3dffa2', 0.12, 51]].forEach(([s, c, o, seed], i) => {
    const m = new THREE.MeshBasicMaterial({ map: ringTexture(seed), color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(s * 2, s * 2), m); mesh.rotation.y = Math.PI / 2; mesh.position.x = i * 0.6; mesh.userData.spin = (i % 2 ? -1 : 1) * (0.05 + i * 0.03); mesh.userData.o = o;
    gate.add(mesh); gateMats.push(m);
  });
  gate.position.x = X_END;

  // ---------- focus links / worldline
  let worldline = null, focusLines = null;
  function clearFocus() { if (worldline) { loom.remove(worldline); worldline.geometry.dispose(); worldline = null; } if (focusLines) { loom.remove(focusLines); focusLines.geometry.dispose(); focusLines = null; } }
  function drawWorldline(points, color = '#ffffff') {
    if (points.length < 2) return;
    const pts = [points[0].clone()];
    for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i]; const mid = a.clone().lerp(b, 0.5); const lift = Math.min(6, a.distanceTo(b) * 0.18); const out = new THREE.Vector3(0, mid.y || 0.6, mid.z || 0.4).normalize(); pts.push(mid.addScaledVector(out, lift)); pts.push(b.clone()); }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const geo = new THREE.TubeGeometry(curve, Math.min(900, pts.length * 14), 0.075, 5, false);
    const mat = new THREE.ShaderMaterial({ vertexShader: TUBE_VS, fragmentShader: TUBE_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uColor: { value: new THREE.Color(color) }, uTime: U.time, uAlpha: { value: 1.0 }, uFade: fadeLoom, uCursorX: { value: 9999 }, uDash: { value: 0 }, uLen: { value: curve.getLength() }, uSpeed: { value: 5 } } });
    worldline = new THREE.Mesh(geo, mat); worldline.frustumCulled = false; loom.add(worldline);
  }
  function drawFocusLines(pairs, color) {
    if (!pairs.length) return; const pos = [];
    pairs.forEach(([a, b]) => { const mid = a.clone().lerp(b, 0.5); mid.y += a.distanceTo(b) * 0.12; const c = new THREE.QuadraticBezierCurve3(a, mid, b).getPoints(16); for (let i = 0; i < 16; i++) pos.push(c[i].x, c[i].y, c[i].z, c[i + 1].x, c[i + 1].y, c[i + 1].z); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    focusLines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); focusLines.frustumCulled = false; loom.add(focusLines);
  }

  // ---------- WEB: characters constellation
  const web = new THREE.Group(); scene.add(web); web.visible = false;
  const homes = [...new Set(DATA.characters.map(c => c.home_universe))].filter(h => uniById.has(h));
  const homeCount = (h) => DATA.characters.filter(c => c.home_universe === h).length;
  homes.sort((a, b) => homeCount(b) - homeCount(a));
  const clusterCenter = new Map();
  homes.forEach((h, i) => {
    if (h === 'earth-616') { clusterCenter.set(h, new THREE.Vector3(0, 0, 0)); return; }
    const k = i - 1, n = Math.max(1, homes.length - 1); const big = homeCount(h) > 8;
    const y = 1 - (k + 0.5) / n * 2, rr = Math.sqrt(1 - y * y), th = k * 2.39996;
    const R = big ? 46 : 52; clusterCenter.set(h, new THREE.Vector3(Math.cos(th) * rr * R * 1.25, y * R * 0.62, Math.sin(th) * rr * R));
  });
  const webNodes = DATA.characters.map((c) => {
    const u = uniById.get(c.home_universe) || uniById.get('earth-616'); const cc = clusterCenter.get(u.id) || new THREE.Vector3();
    const imp = +c.importance || 2; const rel = Math.min(...(c.titles || []).map(t => titleById.get(t)?._rel ?? 9999), 9999);
    const col = u._color.clone(); if (c.category === 'villain') col.lerp(new THREE.Color('#ff3b30'), 0.45);
    const nd = { kind: 'character', id: c.id, ref: c, pos: new THREE.Vector3(cc.x + (hash(c.id) - 0.5) * 16, cc.y + (hash(c.id + 'y') - 0.5) * 16, cc.z + (hash(c.id + 'z') - 0.5) * 16), color: col, size: 0.9 + imp * 0.42, shape: c.doomsday && c.doomsday.announced ? 3 : (c.category === 'villain' ? 2 : 0), rel: rel === 9999 ? 2000 : rel, prio: imp + (c.doomsday ? 1.2 : 0), label: c.name, universe: u.id, center: cc, deg: 0 };
    c._node = nd; return nd;
  });
  const webLinks = []; const linkSeen = new Set();
  DATA.characters.forEach((c) => {
    const all = [...(c.links || []), ...((c.doomsday && c.doomsday.new_links) || []).map(l => ({ ...l, doom: true }))];
    all.forEach((l) => { const b = charById.get(l.to); if (!b || !b._node) return; const k = [c.id, l.to].sort().join('|'); if (linkSeen.has(k)) return; linkSeen.add(k); webLinks.push({ a: c._node, b: b._node, type: l.type, note: l.note, doom: !!l.doom }); c._node.deg++; b._node.deg++; });
  });
  // force layout
  {
    const N = webNodes.length, vel = webNodes.map(() => new THREE.Vector3()), d = new THREE.Vector3();
    for (let it = 0; it < 240; it++) {
      const cool = 1 - it / 240;
      for (let i = 0; i < N; i++) {
        const a = webNodes[i];
        for (let j = i + 1; j < N; j++) { const b = webNodes[j]; d.subVectors(a.pos, b.pos); let l2 = d.lengthSq(); if (l2 > 900) continue; if (l2 < 0.01) { d.set(Math.random() - .5, Math.random() - .5, Math.random() - .5); l2 = 0.25; } const f = 9 / l2; d.multiplyScalar(f / Math.sqrt(l2)); vel[i].add(d); vel[j].sub(d); }
        d.subVectors(a.center, a.pos).multiplyScalar(0.02); vel[i].add(d);
      }
      webLinks.forEach((l) => { d.subVectors(l.b.pos, l.a.pos); const len = d.length() || 1; const same = l.a.universe === l.b.universe; const k = (same ? 0.03 : 0.0025) * (len - (same ? 5.5 : 30)) / len; d.multiplyScalar(k); vel[l.a.i ?? webNodes.indexOf(l.a)].add(d); vel[l.b.i ?? webNodes.indexOf(l.b)].sub(d); });
      for (let i = 0; i < N; i++) { webNodes[i].i = i; vel[i].multiplyScalar(0.82); const sp = vel[i].length(); if (sp > 3) vel[i].multiplyScalar(3 / sp); webNodes[i].pos.addScaledVector(vel[i], 0.9 * (0.35 + cool * 0.65)); }
    }
  }
  const webPoints = makePoints(webNodes, fadeWeb); web.add(webPoints);
  const clusterNodes = homes.map((h) => { const u = uniById.get(h); const mem = webNodes.filter(n => n.universe === h); const c = new THREE.Vector3(); let top = -1e9; mem.forEach(m => { c.add(m.pos); top = Math.max(top, m.pos.y); }); c.multiplyScalar(1 / Math.max(1, mem.length)); return { kind: 'universe', id: h, ref: u, pos: new THREE.Vector3(c.x, top + 3.2, c.z), centroid: c, color: u._color, prio: 7 + Math.min(3, mem.length / 20), label: u.name, sub: `${mem.length} character${mem.length === 1 ? '' : 's'}`, isUni: true, alpha: 1, rel: 0, count: mem.length }; });
  let webLineGeo, webLineCol, webLineBase;
  {
    const n = webLinks.length; const pos = new Float32Array(n * 6); webLineCol = new Float32Array(n * 6); webLineBase = new Float32Array(n * 6);
    webLinks.forEach((l, i) => { pos.set([l.a.pos.x, l.a.pos.y, l.a.pos.z, l.b.pos.x, l.b.pos.y, l.b.pos.z], i * 6); const c = new THREE.Color(LINK_COLORS[l.type] || '#9fb3ad'); webLineBase.set([c.r, c.g, c.b, c.r, c.g, c.b], i * 6); l.i = i; });
    webLineGeo = new THREE.BufferGeometry(); webLineGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); webLineGeo.setAttribute('color', new THREE.BufferAttribute(webLineCol, 3));
    var webLineMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const l = new THREE.LineSegments(webLineGeo, webLineMat); l.frustumCulled = false; web.add(l);
  }

  // ---------- state
  const S = { mode: 'loom', cursorMode: 'release', cursor: 2027.2, sel: null, hover: null, spoilers: false, webFilter: { doomsday: false, type: null }, hiddenUniverses: new Set(), t: 0, spin: 0, spinV: 0, focusSet: null };

  function nodeVisibleLoom(n) {
    if (n.id === 'avengers-doomsday' && n.kind === 'title') return 1;
    if (n.ref.spoiler && !S.spoilers) return 0;
    if (S.hiddenUniverses.has(n.universe)) return 0;
    if (S.cursorMode === 'release') return n.rel <= S.cursor + 1e-6 ? 1 : 0;
    return n.year <= S.cursor + 0.999 ? 1 : 0.1;
  }
  function refreshTargets() {
    const fs = S.focusSet;
    loomNodes.forEach((n) => { let a = nodeVisibleLoom(n); if (fs && a > 0) a *= fs.has(n) ? 1 : 0.1; n.alphaT = a; n.hiT = (S.sel === n || S.hover === n) ? 1 : (fs && fs.has(n) && n.kind === 'title' ? 0.25 : 0); });
    strands.forEach((u) => { let a = (S.hiddenUniverses.has(u.id) || (u.spoiler && !S.spoilers)) ? 0 : (S.cursorMode === 'release' ? (u._rel <= S.cursor ? 1 : 0) : 1); if (fs && !fs.uni?.has(u.id)) a *= 0.3; u._alphaT = a * u._base; u._node.alpha = a; });
    DATA.events.forEach((e) => { if (!e._arc) return; let a = nodeVisibleLoom(e._node) * 0.8; if (fs) a *= fs.has(e._node) ? 1.2 : 0.12; if (S.sel === e._node) a = 1.6; e._arcT = a; });
    const wf = S.webFilter; const ws = S.mode === 'web' && S.sel && S.sel.kind === 'character' ? S.sel : null;
    const nb = ws ? new Set([ws]) : null;
    webLinks.forEach((l) => { let on = (!wf.type || l.type === wf.type) && (!l.doom || S.spoilers); if (wf.doomsday && !(l.a.ref.doomsday && l.b.ref.doomsday && (S.spoilers || (l.a.ref.doomsday.announced && l.b.ref.doomsday.announced)))) on = false; if (!S.spoilers && (l.a.ref.spoiler || l.b.ref.spoiler)) on = false; l.on = on; if (ws && on && (l.a === ws || l.b === ws)) { nb.add(l.a); nb.add(l.b); } });
    const inDoom = (c) => c.doomsday && (S.spoilers || c.doomsday.announced);
    webNodes.forEach((n) => { let a = 1; if (wf.doomsday && !inDoom(n.ref)) a = 0.05; if (n.ref.spoiler && !S.spoilers) a = 0; if (S.cursorMode === 'release' && n.rel > S.cursor) a = 0; if (nb && a > 0) a *= nb.has(n) ? 1 : 0.1; n.alphaT = a; n.hiT = (S.sel === n || S.hover === n) ? 1 : 0; n.nb = nb ? nb.has(n) : false; });
    webLinks.forEach((l) => { let k = l.on ? Math.min(l.a.alphaT, l.b.alphaT) : 0; if (S.cursorMode === 'release' && (l.a.rel > S.cursor || l.b.rel > S.cursor)) k = 0; if (ws) k = l.on && (l.a === ws || l.b === ws) ? 2.6 : k * 0.25; else k *= wf.type ? 1.5 : 0.55; const i = l.i * 6; for (let j = 0; j < 6; j++) webLineCol[i + j] = webLineBase[i + j] * k; });
    webLineGeo.attributes.color.needsUpdate = true;
    const xs = S.cursorMode === 'story' ? yearToX(S.cursor + 1) : 9999; U.cursorX.value = xs;
    gate.userData.x = S.cursorMode === 'story' ? Math.min(X_END, yearToX(S.cursor + 1)) : X_END;
  }

  // ---------- camera
  let fly = null;
  function flyTo(pos, target, dur = 1400) { fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos.clone(), t1: target.clone(), s: performance.now(), dur }; }
  function homeView(mode = S.mode, dur = 1600) {
    const small = isSmall() || window.innerHeight > window.innerWidth;
    if (mode === 'web') flyTo(new THREE.Vector3(small ? 60 : 30, 30, small ? 120 : 96), new THREE.Vector3(0, -2, 0), dur);
    else flyTo(small ? new THREE.Vector3(X_END + 62, 40, 96) : new THREE.Vector3(X_END + 42, 28, 74), new THREE.Vector3(small ? yearToX(2021) : yearToX(2019), small ? -6 : -3, 0), dur);
  }
  function uiShift(tt, dir, d) { // keep the subject clear of the desktop drawer
    const el = document.getElementById('detail'); if (!el || el.hidden || W < 900) return tt;
    const dw = el.getBoundingClientRect().width + 24; const fov = camera.fov * Math.PI / 180;
    const right = new THREE.Vector3().crossVectors(dir.clone().negate(), new THREE.Vector3(0, 1, 0)).normalize();
    return tt.addScaledVector(right, 2 * d * Math.tan(fov / 2) * camera.aspect * (dw / 2 / W));
  }
  function focusNode(n, dist) {
    if (!n) return; const t = (n.centroid || n.pos).clone();
    let d = dist || (n.isUni ? (S.mode === 'web' ? 26 + Math.sqrt(n.count || 4) * 4 : 40) : (S.mode === 'web' ? 26 : 34));
    if (isSmall()) d *= 1.25;
    const dir = camera.position.clone().sub(controls.target); if (dir.length() < 0.01) dir.set(1, 0.5, 1);
    if (S.mode === 'loom') { dir.set(0.55 + (hash(n.id) - 0.5) * 0.3, 0.45, 0.85); if (n.pos.z < -2) dir.z *= -1; }
    dir.normalize(); const tt = t.clone(); if (isSmall()) tt.y -= d * 0.16; else uiShift(tt, dir, d); // leave room for the sheet / drawer
    flyTo(tt.clone().addScaledVector(dir, d), tt, 1300);
  }
  function fitPoints(points) {
    const box = new THREE.Box3().setFromPoints(points); const c = box.getCenter(new THREE.Vector3()); const size = box.getSize(new THREE.Vector3());
    const r = Math.max(14, size.length() * 0.5); const fov = camera.fov * Math.PI / 180; const asp = camera.aspect;
    const el = document.getElementById('detail'); const open = el && !el.hidden && W >= 900;
    const d = Math.min(230, r / Math.sin(Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * asp)) / 2) * (open ? 1.3 : 0.95));
    const dir = new THREE.Vector3(0.25, 0.42, 1).normalize();
    const tt = c.clone(); if (isSmall()) tt.y -= d * 0.12; else uiShift(tt, dir, d);
    flyTo(tt.clone().addScaledVector(dir, d), tt, 1500);
  }

  // ---------- selection
  function select(kind, id, opts = {}) {
    clearFocus(); S.focusSet = null;
    let n = null;
    if (kind === 'title') n = titleById.get(id)?._node;
    else if (kind === 'event') n = DATA.events.find(e => e.id === id)?._node;
    else if (kind === 'universe') n = S.mode === 'web' ? (clusterNodes.find(c => c.id === id) || uniById.get(id)?._node) : uniById.get(id)?._node;
    else if (kind === 'character') n = charById.get(id)?._node;
    S.sel = n || null;
    if (S.mode === 'loom' && n) {
      if (kind === 'title') {
        const t = n.ref; const set = new Set([n]); set.uni = new Set(t.universes || []);
        const pairs = []; (t.leads_to || []).forEach((x) => { const o = titleById.get(x)?._node; if (o) { set.add(o); pairs.push([n.pos, o.pos]); set.uni.add(o.universe); } });
        DATA.titles.forEach((o) => { if ((o.leads_to || []).includes(t.id) && o._node) { set.add(o._node); pairs.push([o._node.pos, n.pos]); set.uni.add(o._node.universe); } });
        DATA.events.forEach((e) => { if (e.title === t.id) { set.add(e._node); set.uni.add(e.from_universe); if (e.to_universe) set.uni.add(e.to_universe); } });
        if (set.size > 1) { S.focusSet = set; drawFocusLines(pairs, 0x3dffa2); }
      } else if (kind === 'event') {
        const e = n.ref; const set = new Set([n]); set.uni = new Set([e.from_universe, e.to_universe].filter(Boolean)); const tn = titleById.get(e.title)?._node; if (tn) set.add(tn); S.focusSet = set;
      } else if (kind === 'universe') {
        const set = new Set(); set.uni = new Set([id]); loomNodes.forEach((x) => { if (x.universe === id || (x.kind === 'title' && (x.ref.universes || []).includes(id)) || (x.kind === 'event' && x.ref.to_universe === id)) set.add(x); }); S.focusSet = set;
      } else if (kind === 'character') { n = null; }
    }
    if (kind === 'character' && S.mode === 'loom') { traceWorldline(id, opts); refreshTargets(); return; }
    refreshTargets();
    if (n && !opts.noFly) {
      if (S.mode === 'loom' && kind === 'universe') { const u = n.ref; const pts = [u._pos(Math.max(u._x0, yearToX(2006))), u._pos(u._x1)]; loomNodes.forEach(x => { if (S.focusSet.has(x)) pts.push(x.pos); }); fitPoints(pts); }
      else focusNode(n);
    }
  }
  function traceWorldline(id, opts = {}) {
    const c = charById.get(id); if (!c) return;
    const ts = (c.titles || []).filter(t => t !== 'avengers-doomsday' || S.spoilers || (c.doomsday && c.doomsday.announced)).map(t => titleById.get(t)).filter(t => t && t._node).sort((a, b) => a._rel - b._rel);
    const set = new Set(ts.map(t => t._node)); set.uni = new Set(ts.map(t => t._u)); set.uni.add(c.home_universe);
    S.sel = null; S.focusSet = set; S.worldChar = id;
    drawWorldline(ts.map(t => t._node.pos), '#eafff4');
    if (ts.length && !opts.noFly) fitPoints(ts.map(t => t._node.pos).filter(p => p.x > yearToX(1985)).concat(ts.length < 3 ? [ts[0]._node.pos] : []));
  }
  function clearSelection() { clearFocus(); S.sel = null; S.focusSet = null; S.worldChar = null; refreshTargets(); }

  // ---------- modes
  let modeTween = null;
  function setMode(m, { instant = false } = {}) {
    const is3d = m === 'loom' || m === 'web'; if (!is3d || m === S.mode) return;
    S.mode = m; S.sel = null; S.hover = null; clearFocus(); S.focusSet = null;
    modeTween = { s: performance.now(), dur: instant ? 1 : 1100, to: m };
    loom.visible = true; web.visible = true; refreshTargets(); homeView(m, instant ? 1 : 1700);
  }

  // ---------- labels (HTML pool)
  const labelLayer = document.getElementById('labels'); const pool = [];
  function getLabel(i) { if (!pool[i]) { const el = document.createElement('div'); el.className = 'lbl'; el.innerHTML = '<b></b><i></i>'; labelLayer.appendChild(el); pool[i] = { el, b: el.firstChild, s: el.lastChild, key: null }; } return pool[i]; }
  const v = new THREE.Vector3(); let W = 1, H = 1;
  function project(p) { v.copy(p).project(camera); return v.z > 1 || v.z < -1 ? null : { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H, z: v.z }; }
  let cands = [], zones = [], zoneF = 0;
  function readZones() {
    const sr = labelLayer.getBoundingClientRect(); zones = [];
    for (const id of ['legend', 'hud', 'detail']) { const el = document.getElementById(id); if (!el || el.hidden) continue; const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || getComputedStyle(el).display === 'none') continue; if (id === 'detail' && r.width > W * 0.9) continue; zones.push({ x: r.left - sr.left - 6, y: r.top - sr.top - 6, w: r.width + 12, h: r.height + 12 }); }
  }
  function updateLabels() {
    if (zoneF-- <= 0) { readZones(); zoneF = 20; }
    const fade = S.mode === 'loom' ? fadeLoom.value : fadeWeb.value;
    const list = S.mode === 'loom' ? loomNodes.concat(strands.map(u => u._node)) : webNodes.concat(clusterNodes);
    cands = [];
    for (const n of list) {
      if (n.isUni && n._shown !== undefined && n._shown < frame - 4) n._shown = 0;
      if (n.ref && n.ref.spoiler && !S.spoilers) continue; const a = n.isUni ? (n.alpha ?? 1) : n.alpha; if (a < 0.02) continue;
      const s = project(n.pos); if (!s || s.x < -40 || s.x > W + 40 || s.y < -20 || s.y > H + 20) continue;
      const dist = camera.position.distanceTo(n.pos);
      n._s = s; n._d = dist; let pr = n.prio - dist * 0.035 + (a < 0.5 ? -6 : 0);
      if (n === S.sel) pr += 100; if (n === S.hover) pr += 90; if (S.focusSet && S.focusSet.has(n)) pr += 8; if (n.nb) pr += 8;
      n._pr = pr; cands.push(n);
    }
    const maxL = isSmall() ? 13 : 34; const placed = zones.slice(); let k = 0;
    const sorted = cands.slice().sort((a, b) => b._pr - a._pr);
    for (const n of sorted) {
      if (k >= maxL) break; if (n._pr < (isSmall() ? 1.6 : 1.0) && !n.isUni) continue;
      const big = n.isUni; const w = Math.min(big ? 190 : 170, (n.label.length * (big ? 8.2 : 7)) + 14), h = big ? 34 : 20;
      const x = n._s.x + (big ? -w / 2 : 12), y = n._s.y - (big ? h + 6 : h / 2);
      if (x < 4 || x + w > W - 4 || y < 56 || y + h > H - 8) { if (n !== S.sel) continue; }
      let hit = false; for (const r of placed) { if (x < r.x + r.w && x + w > r.x && y < r.y + r.h && y + h > r.y) { hit = true; break; } }
      if (hit && n !== S.sel && n !== S.hover) continue;
      placed.push({ x, y, w, h }); n._shown = frame; n._w = w;
      const L = getLabel(k++); const key = n.kind + n.id + (n.sub || '');
      if (L.key !== key) { L.key = key; L.b.textContent = n.label; L.s.textContent = big ? (n.sub || '') : ''; L.el.className = 'lbl' + (big ? ' uni' : '') + (n.kind === 'event' ? ' ev' : ''); L.el.style.setProperty('--c', '#' + n.color.getHexString()); }
      L.el.classList.toggle('sel', n === S.sel || n === S.hover);
      L.el.style.transform = `translate3d(${Math.round(big ? n._s.x : x)}px,${Math.round(big ? n._s.y : n._s.y)}px,0)`;
      L.el.style.opacity = (Math.min(1, fade * 1.2) * (n.isUni ? 1 : Math.min(1, 0.35 + n.alpha))).toFixed(2);
    }
    for (let i = k; i < pool.length; i++) { if (pool[i].key !== null) { pool[i].key = null; pool[i].el.style.opacity = 0; } }
  }

  // ---------- picking
  function pick(cx, cy, radius) {
    let best = null, bd = radius * radius;
    for (const n of cands) { if ((n.isUni ? 1 : n.alpha) < 0.3 || !n._s) continue; let d2; if (n.isUni) { if (!n._shown) continue; const dx = Math.max(0, Math.abs(n._s.x - cx) - (n._w || 120) / 2), dy = Math.max(0, Math.abs(n._s.y - 34 - cy) - 16); d2 = (dx * dx + dy * dy) * 4; if (dx === 0 && dy === 0) d2 = 0.5; } else { const dx = n._s.x - cx, dy = n._s.y - cy; d2 = dx * dx + dy * dy; } if (d2 < bd) { bd = d2; best = n; } }
    return best;
  }
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; fly = null; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); const quick = performance.now() - down.t < 600; down = null;
    if (moved > 7 || !quick) return; const r = canvas.getBoundingClientRect();
    const n = pick(e.clientX - r.left, e.clientY - r.top, e.pointerType === 'touch' ? 34 : 22);
    if (n) cb.onSelect(n.kind, n.id); else cb.onSelect(null);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || down) return; const r = canvas.getBoundingClientRect();
    const n = pick(e.clientX - r.left, e.clientY - r.top, 18);
    if (n !== S.hover) { S.hover = n; canvas.style.cursor = n ? 'pointer' : 'grab'; refreshTargets(); }
  });
  canvas.addEventListener('pointerleave', () => { if (S.hover) { S.hover = null; refreshTargets(); } });

  // ---------- resize + loop
  function resize() {
    const r = canvas.parentElement.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
    renderer.setSize(W, H, false); composer.setSize(W, H); camera.aspect = W / H; camera.fov = W < H ? 62 : 50; camera.updateProjectionMatrix();
    U.px.value = H * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360));
    bloom.resolution.set(W / 2, H / 2);
  }
  window.addEventListener('resize', resize); resize();
  let paused = false, last = performance.now(), frame = 0, reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tick(now) {
    requestAnimationFrame(tick); if (paused) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now; S.t += dt; U.time.value = S.t; frame++;
    if (fly) { const k = Math.min(1, (now - fly.s) / fly.dur), e = ease(k); camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.t0, fly.t1, e); if (k >= 1) fly = null; }
    controls.update();
    if (modeTween) { const k = Math.min(1, (now - modeTween.s) / modeTween.dur), e = ease(k); const toWeb = modeTween.to === 'web'; fadeWeb.value = toWeb ? e : 1 - e; fadeLoom.value = toWeb ? 1 - e : e; const sl = 0.02 + 0.98 * fadeLoom.value, sw = 0.25 + 0.75 * fadeWeb.value; loom.scale.set(1, sl, sl); web.scale.setScalar(sw); web.rotation.y = (1 - fadeWeb.value) * 1.6; webLineMat.opacity = fadeWeb.value * 0.5; if (k >= 1) { modeTween = null; loom.visible = !toWeb; web.visible = toWeb; } }
    const lerpK = 1 - Math.pow(0.0015, dt);
    const upd = (nodes, pts) => { const al = pts.geometry.attributes.aAlpha, hi = pts.geometry.attributes.aHi; let ch = false; for (const n of nodes) { if (Math.abs(n.alpha - n.alphaT) > 0.003 || Math.abs(n.hi - n.hiT) > 0.003) { n.alpha += (n.alphaT - n.alpha) * lerpK; n.hi += (n.hiT - n.hi) * lerpK; al.array[n.i] = n.alpha; hi.array[n.i] = n.hi; ch = true; } } if (ch) { al.needsUpdate = true; hi.needsUpdate = true; } };
    if (loom.visible) {
      upd(loomNodes, loomPoints);
      strands.forEach((u) => { u._alpha += (u._alphaT - u._alpha) * lerpK; u._mesh.material.uniforms.uAlpha.value = u._alpha; });
      let ch = false; DATA.events.forEach((e) => { if (!e._arc) return; const cur = e._arcA || 0, t = e._arcT || 0; if (Math.abs(cur - t) > 0.004) { e._arcA = cur + (t - cur) * lerpK; arcAlpha.fill(e._arcA, e._arc.start * 2, (e._arc.start + e._arc.count) * 2); ch = true; } }); if (ch) arcGeo.attributes.aAlpha.needsUpdate = true;
      S.spinV *= Math.pow(0.02, dt); S.spin += S.spinV * dt;
      gate.position.x += ((gate.userData.x ?? X_END) - gate.position.x) * lerpK;
      gate.children.forEach((m, i) => { m.rotation.x = 0; m.rotation.z += (reduce ? 0 : m.userData.spin * dt) + S.spinV * dt * (i % 2 ? -0.6 : 1); m.material.opacity = m.userData.o * fadeLoom.value * (1 + Math.min(1.5, Math.abs(S.spinV) * 0.4)); });
    }
    if (web.visible) upd(webNodes, webPoints);
    if (!reduce) stars.rotation.y += dt * 0.004 + S.spinV * dt * 0.02;
    if (frame % 2 === 0) updateLabels();
    composer.render();
  }
  refreshTargets(); homeView('loom', 1); requestAnimationFrame(tick);

  return {
    state: S, yearToX, camera, controls, flyTo,
    setMode, select, clearSelection, traceWorldline, homeView, resize,
    setCursor(mode, value, velocity = 0) { S.cursorMode = mode; S.cursor = value; S.spinV += velocity; refreshTargets(); },
    setSpoilers(on) { S.spoilers = on; const sh = webPoints.geometry.attributes.aShape; webNodes.forEach((n) => { sh.array[n.i] = n.ref.doomsday && (on || n.ref.doomsday.announced) ? 3 : (n.ref.category === 'villain' ? 2 : 0); }); sh.needsUpdate = true; refreshTargets(); },
    setWebFilter(f) { Object.assign(S.webFilter, f); refreshTargets(); },
    toggleUniverse(id, hide) { hide ? S.hiddenUniverses.add(id) : S.hiddenUniverses.delete(id); refreshTargets(); },
    setPaused(p) { paused = p; if (!p) last = performance.now(); },
    setDim(d) { bloom.strength = d ? 0.4 : 0.62; },
    kick(vel) { S.spinV += vel; },
    stats: { titles: loomNodes.filter(n => n.kind === 'title').length, links: webLinks.length },
  };
}
