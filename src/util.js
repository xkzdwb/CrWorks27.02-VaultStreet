// small builders: materials, primitives, flat ribbons, loop path, textures
import * as THREE from 'three';

// ---------- random ----------
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = (t) => t * t * (3 - 2 * t);

// ---------- materials ----------
const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color, ...opts });
    matCache.set(key, m);
  }
  return m;
}
export function glowMat(color, opacity = 1) {
  const key = 'g' + color + opacity;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity });
    matCache.set(key, m);
  }
  return m;
}

// ---------- geometry cache ----------
const geoCache = new Map();
export function boxGeo(w, h, d) {
  const k = `b${w},${h},${d}`;
  let g = geoCache.get(k);
  if (!g) geoCache.set(k, (g = new THREE.BoxGeometry(w, h, d)));
  return g;
}
export function cylGeo(rt, rb, h, seg = 8) {
  const k = `c${rt},${rb},${h},${seg}`;
  let g = geoCache.get(k);
  if (!g) geoCache.set(k, (g = new THREE.CylinderGeometry(rt, rb, h, seg)));
  return g;
}
export function sphGeo(r, ws = 10, hs = 7) {
  const k = `s${r},${ws},${hs}`;
  let g = geoCache.get(k);
  if (!g) geoCache.set(k, (g = new THREE.SphereGeometry(r, ws, hs)));
  return g;
}

export function shadowOn(m) {
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function box(w, h, d, color, o = {}) {
  const m = new THREE.Mesh(boxGeo(w, h, d), o.material || mat(color, o.matOpts || {}));
  if (o.cast !== false) m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export function cyl(rt, rb, h, color, o = {}) {
  const m = new THREE.Mesh(cylGeo(rt, rb, h, o.seg || 8), o.material || mat(color, o.matOpts || {}));
  if (o.cast !== false) m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export function sph(r, color, o = {}) {
  const m = new THREE.Mesh(sphGeo(r, o.ws || 10, o.hs || 7), o.material || mat(color, o.matOpts || {}));
  if (o.cast !== false) m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export function plane(w, h, color, o = {}) {
  const g = new THREE.PlaneGeometry(w, h);
  const m = new THREE.Mesh(g, o.material || new THREE.MeshLambertMaterial({ color, transparent: !!o.opacity, opacity: o.opacity ?? 1 }));
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
}
export function add(parent, child, x = 0, y = 0, z = 0, ry = 0) {
  child.position.set(x, y, z);
  child.rotation.y = ry;
  parent.add(child);
  return child;
}

// ---------- rounded rectangles ----------
export function roundedPts(hw, hd, r, seg = 6, reverse = false) {
  r = Math.min(r, hw, hd);
  const pts = [];
  const push = (x, z) => pts.push(new THREE.Vector2(x, z));
  push(-(hw - r), -hd);
  push(hw - r, -hd);
  for (let i = 0; i <= seg; i++) { const a = -Math.PI / 2 + (Math.PI / 2) * i / seg; push(hw - r + r * Math.cos(a), -(hd - r) + r * Math.sin(a)); }
  push(hw, hd - r);
  for (let i = 0; i <= seg; i++) { const a = (Math.PI / 2) * i / seg; push(hw - r + r * Math.cos(a), hd - r + r * Math.sin(a)); }
  push(-(hw - r), hd);
  for (let i = 0; i <= seg; i++) { const a = Math.PI / 2 + (Math.PI / 2) * i / seg; push(-(hw - r) + r * Math.cos(a), hd - r + r * Math.sin(a)); }
  push(-hw, -(hd - r));
  for (let i = 0; i <= seg; i++) { const a = Math.PI + (Math.PI / 2) * i / seg; push(-(hw - r) + r * Math.cos(a), -(hd - r) + r * Math.sin(a)); }
  if (reverse) pts.reverse();
  return pts;
}

export function ringGeo(hw, hd, r, thick, depth) {
  const shape = new THREE.Shape(roundedPts(hw, hd, r, 8));
  const hole = new THREE.Path(roundedPts(hw - thick, hd - thick, Math.max(0.01, r - thick), 8, true));
  shape.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 });
  g.rotateX(-Math.PI / 2);
  return g;
}

// flat ribbon along a list of Vector2 points, y fixed
export class FlatBuilder {
  constructor() { this.pos = []; this.idx = []; this.n = 0; }
  tri(x1, z1, x2, z2, x3, z3, y) {
    const i = this.n;
    this.pos.push(x1, y, z1, x2, y, z2, x3, y, z3);
    this.idx.push(i, i + 1, i + 2);
    this.n += 3;
  }
  quad(x1, z1, x2, z2, x3, z3, x4, z4, y) {
    this.tri(x1, z1, x2, z2, x3, z3, y);
    this.tri(x1, z1, x3, z3, x4, z4, y);
  }
  rect(cx, cz, w, d, y) {
    const hw = w / 2, hd = d / 2;
    this.quad(cx - hw, cz - hd, cx + hw, cz - hd, cx + hw, cz + hd, cx - hw, cz + hd, y);
  }
  ribbon(pts, width, y) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      let dx = b.x - a.x, dz = b.y - a.y;
      const l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l * width / 2, nz = dx / l * width / 2;
      this.quad(a.x + nx, a.y + nz, b.x + nx, b.y + nz, b.x - nx, b.y - nz, a.x - nx, a.y - nz, y);
    }
  }
  mesh(color, opts = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, opts.material || mat(color, opts.matOpts || {}));
    m.receiveShadow = true;
    return m;
  }
}

// ---------- loop path ----------
export class LoopPath {
  constructor(hw, hd, r, offset = 0) {
    const A = hw + offset, B = hd + offset, R = Math.min(r + offset, Math.min(A, B) - 0.01);
    const raw = [];
    const push = (x, z) => raw.push(new THREE.Vector2(x, z));
    const steps = (len) => Math.max(2, Math.ceil(len / 0.4));
    // top straight
    { const x0 = -(A - R), x1 = A - R, n = steps(x1 - x0); for (let i = 0; i < n; i++) push(x0 + (x1 - x0) * i / n, -B); }
    // NE arc
    { const n = steps(Math.PI * R / 2); for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.PI / 2) * i / n; push(A - R + R * Math.cos(a), -(B - R) + R * Math.sin(a)); } }
    // east straight
    { const z0 = -(B - R), z1 = B - R, n = steps(z1 - z0); for (let i = 0; i < n; i++) push(A, z0 + (z1 - z0) * i / n); }
    // SE arc
    { const n = steps(Math.PI * R / 2); for (let i = 0; i < n; i++) { const a = (Math.PI / 2) * i / n; push(A - R + R * Math.cos(a), B - R + R * Math.sin(a)); } }
    // bottom straight
    { const x0 = A - R, x1 = -(A - R), n = steps(x0 - x1); for (let i = 0; i < n; i++) push(x0 + (x1 - x0) * i / n, B); }
    // SW arc
    { const n = steps(Math.PI * R / 2); for (let i = 0; i < n; i++) { const a = Math.PI / 2 + (Math.PI / 2) * i / n; push(-(A - R) + R * Math.cos(a), B - R + R * Math.sin(a)); } }
    // west straight
    { const z0 = B - R, z1 = -(B - R), n = steps(z0 - z1); for (let i = 0; i < n; i++) push(-A, z0 + (z1 - z0) * i / n); }
    // NW arc
    { const n = steps(Math.PI * R / 2); for (let i = 0; i < n; i++) { const a = Math.PI + (Math.PI / 2) * i / n; push(-(A - R) + R * Math.cos(a), -(B - R) + R * Math.sin(a)); } }
    raw.push(raw[0].clone());
    this.pts = raw;
    this.cum = [0];
    for (let i = 1; i < raw.length; i++) this.cum.push(this.cum[i - 1] + raw[i].distanceTo(raw[i - 1]));
    this.length = this.cum[this.cum.length - 1];
  }
  _index(s) {
    // binary search for segment index
    let lo = 0, hi = this.cum.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (this.cum[mid] <= s) lo = mid; else hi = mid;
    }
    return lo;
  }
  at(s, dir = 1) {
    const L = this.length;
    let t = dir > 0 ? s : L - s;
    t = ((t % L) + L) % L;
    const i = this._index(t);
    const a = this.pts[i], b = this.pts[Math.min(i + 1, this.pts.length - 1)];
    const seg = this.cum[i + 1] - this.cum[i] || 1;
    const f = clamp((t - this.cum[i]) / seg, 0, 1);
    const x = a.x + (b.x - a.x) * f, z = a.y + (b.y - a.y) * f;
    let tx = b.x - a.x, tz = b.y - a.y;
    const l = Math.hypot(tx, tz) || 1;
    tx = tx / l * dir; tz = tz / l * dir;
    return { x, z, tx, tz, angle: Math.atan2(-tz, tx) };
  }
  nearest(x, z) {
    let best = 0, bd = Infinity;
    for (let i = 0; i < this.pts.length; i++) {
      const p = this.pts[i];
      const d = (p.x - x) ** 2 + (p.y - z) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    return this.cum[best];
  }
}

// ---------- canvas signs ----------
export function textTex(text, o = {}) {
  const w = o.w || 256, h = o.h || 64;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = o.bg || '#4a3512';
  g.fillRect(0, 0, w, h);
  if (o.stripe) {
    g.fillStyle = o.stripe;
    for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 8, h);
  }
  if (o.border) {
    g.strokeStyle = o.border;
    g.lineWidth = o.borderW || 4;
    g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth);
  }
  g.fillStyle = o.fg || '#f6ead2';
  g.font = o.font || `bold ${Math.floor(h * 0.58)}px "Courier New", monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const ls = o.spacing || 0;
  if (ls) {
    // manual letter spacing
    const chars = [...text];
    const widths = chars.map((ch) => g.measureText(ch).width + ls);
    const total = widths.reduce((a, b) => a + b, 0) - ls;
    let x = (w - total) / 2;
    for (let i = 0; i < chars.length; i++) {
      g.fillText(chars[i], x + widths[i] / 2 - ls / 2, h / 2 + (o.dy || 0));
      x += widths[i];
    }
  } else {
    g.fillText(text, w / 2, h / 2 + (o.dy || 0));
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
}

export function signPlate(text, w, h, o = {}) {
  const t = textTex(text, { w: Math.max(64, Math.round(w * 40)), h: Math.max(32, Math.round(h * 40)), ...o });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
  m.castShadow = false;
  return m;
}

export function sphereSackTex() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#d4ac7c';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#4b3320';
  g.font = 'bold 92px "Courier New", monospace';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('$', 64, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  return t;
}