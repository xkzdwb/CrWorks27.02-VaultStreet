// island, loop road, sidewalks, park and street furniture
import * as THREE from 'three';
import { LAY, SPOT } from './config.js';
import {
  rng, mat, glowMat, box, cyl, sph, plane, add, ringGeo, FlatBuilder,
  roundedPts, LoopPath, signPlate, textTex, clamp,
} from './util.js';

const GRASS = '#74a94f';
const GRASS_D = '#568942';
const DIRT = '#93683c';
const DIRT_D = '#7a5730';
const ROCK = '#2c3346';
const ROAD = '#4a5364';
const ROAD_D = '#2c3346';
const WALK = '#d5dae2';
const WALK_D = '#a8b0bc';
const LINE = '#f4f6f9';
const YELLOW = '#e0b54c';

function flatRing(hw, hd, r, thick, depth, topY, capColor, sideColor) {
  const g = ringGeo(hw, hd, r, thick, depth);
  const m = new THREE.Mesh(g, [mat(capColor), mat(sideColor)]);
  m.position.y = topY - depth;
  m.receiveShadow = true;
  m.castShadow = true;
  return m;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grd.addColorStop(0, 'rgba(255,226,150,0.85)');
  grd.addColorStop(0.55, 'rgba(255,206,110,0.25)');
  grd.addColorStop(1, 'rgba(255,190,90,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.LinearFilter;
  return t;
}

export function buildWorld(scene) {
  const W = new THREE.Group();
  scene.add(W);
  const H = LAY.loop;

  // ---------- floating island ----------
  {
    const isl = LAY.island;
    const mkLayer = (hw, hd, r, depth, y, cap, side) => {
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(roundedPts(hw, hd, r, 8)), {
        depth, bevelEnabled: false, curveSegments: 8,
      });
      g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, [mat(cap), mat(side)]);
      m.position.y = y - depth;
      m.receiveShadow = true;
      m.castShadow = true;
      W.add(m);
      return m;
    };
    // grass gets a faint speckled texture so the lawn doesn't read as flat paint
    const gc = document.createElement('canvas');
    gc.width = gc.height = 64;
    const gg = gc.getContext('2d');
    gg.fillStyle = GRASS;
    gg.fillRect(0, 0, 64, 64);
    const gseed = rng(99);
    for (let i = 0; i < 340; i++) {
      gg.fillStyle = gseed() < 0.5 ? '#4c7a37' : '#96c563';
      gg.fillRect((gseed() * 64) | 0, (gseed() * 64) | 0, 3, 2);
    }
    const grassTex = new THREE.CanvasTexture(gc);
    grassTex.magFilter = THREE.NearestFilter;
    grassTex.minFilter = THREE.NearestMipmapNearestFilter;
    grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
    grassTex.repeat.set(0.9, 0.9);
    const grassMat = new THREE.MeshLambertMaterial({ map: grassTex });
    const grassLayer = mkLayer(isl.hw, isl.hd, isl.r, 1.25, 0, GRASS, DIRT);
    grassLayer.material = [grassMat, mat(DIRT)];
    mkLayer(isl.hw - 0.22, isl.hd - 0.22, isl.r - 0.2, 1.7, -1.25, DIRT, DIRT_D);
    mkLayer(isl.hw - 0.62, isl.hd - 0.62, isl.r - 0.55, 0.85, -2.95, ROCK, '#1d2233');

  }

  // ---------- road, curbs, sidewalks ----------
  const roadTop = 0.07;
  W.add(flatRing(H.hw + LAY.roadHalf, H.hd + LAY.roadHalf, H.r + LAY.roadHalf, LAY.roadHalf * 2, 0.14, roadTop, ROAD, ROAD_D));
  W.add(flatRing(H.hw + 4.7, H.hd + 4.7, H.r + 4.7, 2.1, 0.16, 0.16, WALK, WALK_D));
  W.add(flatRing(H.hw - 2.6, H.hd - 2.6, H.r - 2.6, 1.75, 0.16, 0.16, WALK, WALK_D));

  // ---------- markings ----------
  const mark = new FlatBuilder();
  const my = roadTop + 0.02;
  const center = new LoopPath(H.hw, H.hd, H.r, 0);
  for (const off of [-2.32, 2.32]) {
    const p = new LoopPath(H.hw, H.hd, H.r, off);
    const pts = [];
    for (let s = 0; s <= p.length; s += 1.6) { const q = p.at(s); pts.push({ x: q.x, y: q.z }); }
    mark.ribbon(pts, 0.13, my);
  }
  // zebra crossings
  const crossDefs = [
    { x: SPOT.crossSouth.x, z: H.hd, axis: 'x' },
    { x: SPOT.crossNorth.x, z: -H.hd, axis: 'x' },
    { x: H.hw, z: -2, axis: 'z' },
    { x: -H.hw, z: 4, axis: 'z' },
  ];
  for (const c of crossDefs) {
    if (c.axis === 'x') {
      for (let i = -2; i <= 2; i++) mark.rect(c.x + i * 1.0, c.z, 0.45, LAY.roadHalf * 2 - 0.1, my);
    } else {
      for (let i = -2; i <= 2; i++) mark.rect(c.x, c.z + i * 1.0, LAY.roadHalf * 2 - 0.1, 0.45, my);
    }
  }
  W.add(mark.mesh(LINE));
  // dashed centre line gets its own colour
  {
    const m2 = new FlatBuilder();
    for (let s = 0; s < center.length - 2.2; s += 2.4) {
      const a = center.at(s), b = center.at(s + 0.45), c2 = center.at(s + 0.9);
      m2.ribbon([a, b, c2].map((p) => ({ x: p.x, y: p.z })), 0.18, my + 0.005);
    }
    W.add(m2.mesh(YELLOW));
  }

  // ---------- parking bay cut into South St ----------
  {
    const bay = SPOT.bay;
    const b = new FlatBuilder();
    b.rect(bay.x - 0.6, 20.1, 8.2, 4.0, roadTop + 0.01);
    W.add(b.mesh(ROAD_D));
    const w = new FlatBuilder();
    w.rect(bay.x - 0.6, 18.35, 8.2, 0.22, roadTop + 0.03);
    w.rect(bay.x - 0.6, 22.1, 8.2, 0.22, roadTop + 0.03);
    w.rect(bay.x - 4.6, 20.2, 0.22, 3.9, roadTop + 0.03);
    w.rect(bay.x + 3.4, 20.2, 0.22, 3.9, roadTop + 0.03);
    W.add(w.mesh(LINE));
  }

  // ---------- police lot ----------
  {
    const lot = SPOT.stationLot;
    const b = new FlatBuilder();
    b.rect((lot.x0 + lot.x1) / 2, (lot.z + lot.back) / 2, lot.x1 - lot.x0, lot.back - lot.z, roadTop + 0.02);
    b.rect(-16.2, -19.3, 3.0, 2.4, roadTop + 0.02);
    W.add(b.mesh(ROAD_D));
    const w = new FlatBuilder();
    w.rect((lot.x0 + lot.x1) / 2, lot.z + 0.1, lot.x1 - lot.x0, 0.18, roadTop + 0.04);
    for (let i = 0; i <= 3; i++) {
      const x = lot.x0 + (lot.x1 - lot.x0) * i / 3;
      w.rect(x, (lot.z + lot.back) / 2, 0.14, lot.back - lot.z, roadTop + 0.04);
    }
    W.add(w.mesh(LINE));
    // impound bay divider + little sign
    const imp = new THREE.Group();
    add(imp, box(0.1, 2.0, 0.1, WALK_D), 0, 1, 0);
    const pl = signPlate('IMPOUND', 1.5, 0.34, { bg: '#4a3512', fg: '#f2cf6d', border: '#0d1020' });
    add(imp, pl, 0.05, 1.9, 0, -Math.PI / 2);
    imp.position.set(-9.6, 0, -20.6);
    W.add(imp);
  }

  // ---------- park ----------
  const park = new THREE.Group();
  W.add(park);
  {
    const p = SPOT.park;
    // lawn, gravel path, hedge
    const g = new FlatBuilder();
    g.rect(p.x, p.z, 9.6, 12.6, 0.035);
    W.add(g.mesh('#6b9c46'));
    const path = new FlatBuilder();
    path.rect(p.x, p.z + 0.4, 2.0, 11.4, 0.06);
    path.rect(p.x + 2.6, p.z - 3.2, 4.2, 1.6, 0.06);
    W.add(path.mesh('#d4ac7c'));
    // fountain
    const f = new THREE.Group();
    add(f, cyl(1.75, 1.85, 0.42, WALK, { seg: 14 }), 0, 0.21, 0);
    const water = cyl(1.55, 1.55, 0.06, '#579bc9', { seg: 14, cast: false });
    water.material = new THREE.MeshLambertMaterial({ color: '#579bc9', transparent: true, opacity: 0.85 });
    add(f, water, 0, 0.42, 0);
    add(f, cyl(0.2, 0.26, 0.9, WALK_D, { seg: 8 }), 0, 0.85, 0);
    add(f, cyl(0.62, 0.3, 0.16, WALK, { seg: 10 }), 0, 1.31, 0);
    add(f, cyl(0.05, 0.05, 0.45, '#579bc9', { seg: 5, cast: false }), 0, 1.6, 0);
    f.position.set(p.x, 0.06, p.z);
    park.add(f);
    // benches
    const bench = (x, z, ry) => {
      const b = new THREE.Group();
      add(b, box(1.5, 0.09, 0.42, '#b98b56'), 0, 0.42, 0);
      add(b, box(1.5, 0.34, 0.08, '#a4763f'), 0, 0.62, -0.2);
      add(b, box(0.1, 0.4, 0.1, '#4b3320'), -0.6, 0.2, 0.12);
      add(b, box(0.1, 0.4, 0.1, '#4b3320'), 0.6, 0.2, 0.12);
      b.position.set(x, 0.05, z);
      b.rotation.y = ry;
      park.add(b);
    };
    bench(p.x + 2.6, p.z + 2.8, -Math.PI / 2);
    bench(p.x - 2.6, p.z - 1.8, Math.PI / 2);
    bench(p.x + 0.2, p.z + 4.6, Math.PI);
    // hedges
    for (const [x, z, w, d] of [[p.x - 4.6, p.z - 1, 0.6, 9], [p.x + 4.6, p.z + 3, 0.6, 5], [p.x - 2, p.z + 6.2, 4, 0.6]]) {
      add(park, box(w, 0.55, d, GRASS_D), x, 0.3, z);
    }
    // flower beds
    const seed = rng(7);
    const flowers = ['#d2554b', '#f2cf6d', '#c0aede', '#f4a184'];
    for (let i = 0; i < 40; i++) {
      const fx = p.x - 4.4 + seed() * 2.4, fz = p.z - 4 + seed() * 7.4;
      add(park, box(0.12, 0.16, 0.12, flowers[i % 4], { cast: false }), fx, 0.12, fz);
    }
  }

  // ---------- trees ----------
  const trees = [];
  const treeRound = (x, z, s = 1) => {
    const t = new THREE.Group();
    add(t, cyl(0.14, 0.2, 1.1, '#6b4a2b', { seg: 6 }), 0, 0.55, 0);
    add(t, sph(0.95, '#3f6a37', { ws: 8, hs: 6 }), 0, 1.75, 0);
    add(t, sph(0.66, '#568942', { ws: 8, hs: 6 }), 0.62, 1.5, 0.28);
    add(t, sph(0.6, '#568942', { ws: 8, hs: 6 }), -0.5, 1.55, -0.3);
    add(t, sph(0.5, '#74a94f', { ws: 8, hs: 6 }), 0.15, 2.28, 0.1);
    t.position.set(x, 0, z);
    t.scale.setScalar(s);
    t.rotation.y = (x * 3.7 + z) % 6.28;
    W.add(t);
    trees.push(t);
    return t;
  };
  const treePine = (x, z, s = 1) => {
    const t = new THREE.Group();
    add(t, cyl(0.13, 0.18, 0.8, '#5a3f22', { seg: 6 }), 0, 0.4, 0);
    add(t, cyl(0.02, 0.95, 1.3, '#2f4f2e', { seg: 7 }), 0, 1.25, 0);
    add(t, cyl(0.02, 0.75, 1.1, '#3f6a37', { seg: 7 }), 0, 2.05, 0);
    add(t, cyl(0.02, 0.52, 0.9, '#568942', { seg: 7 }), 0, 2.8, 0);
    t.position.set(x, 0, z);
    t.scale.setScalar(s);
    t.rotation.y = (x + z) % 6.28;
    W.add(t);
    trees.push(t);
    return t;
  };
  const treeSpots = [
    [-28.5, -12, 1.1, 'p'], [-29.2, -2, 0.95, 'r'], [-28, 8, 1.15, 'r'], [-27.2, 17.5, 1.0, 'p'],
    [-20.5, -22.5, 1.0, 'r'], [-24.8, -19, 0.85, 'p'], [17.8, -22.3, 1.0, 'r'], [23.5, -21, 0.9, 'p'],
    [27.2, -18, 1.05, 'r'], [28.6, -6, 1.1, 'p'], [28.2, 6, 1.0, 'r'], [27.5, 16, 1.05, 'p'],
    [20.5, 22.6, 0.95, 'r'], [12, 24.2, 1.1, 'p'], [2, 23.6, 0.9, 'r'], [-4.6, 24.2, 1.0, 'r'],
    [-19.5, 23.4, 1.0, 'p'], [-16.6, -2.6, 0.85, 'r'], [-17.4, 6.6, 0.8, 'p'], [-11.4, 8.4, 0.7, 'r'],
    [-10.6, -3.6, 0.75, 'p'], [7.6, -6.6, 0.8, 'r'], [15.6, -5.2, 0.85, 'p'], [16.2, 2.2, 0.75, 'r'],
    [10.4, 8.6, 0.7, 'r'], [-22.5, 2.5, 0.9, 'r'],
  ];
  for (const [x, z, s, t] of treeSpots) (t === 'p' ? treePine : treeRound)(x, z, s);

  // ---------- street lamps ----------
  const glowTex = glowTexture();
  const lamps = [];
  const poolMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const headMat = new THREE.MeshBasicMaterial({ color: '#f2cf6d' });
  const addLamp = (x, z, faceAng, withLight) => {
    const g = new THREE.Group();
    add(g, cyl(0.07, 0.11, 3.6, '#3a4568', { seg: 6 }), 0, 1.8, 0);
    add(g, box(0.9, 0.1, 0.1, '#3a4568'), 0.42, 3.56, 0);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.3), headMat);
    head.position.set(0.82, 3.48, 0);
    g.add(head);
    const under = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.24), glowMat('#f9d989'));
    under.rotation.x = Math.PI / 2;
    under.position.set(0.82, 3.39, 0);
    g.add(under);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0.9, 0.2, 0);
    g.add(pool);
    let light = null;
    if (withLight) {
      light = new THREE.PointLight('#ffd786', 0, 13, 2);
      light.position.set(0.82, 3.2, 0);
      g.add(light);
    }
    g.position.set(x, 0, z);
    g.rotation.y = faceAng;
    W.add(g);
    lamps.push({ group: g, light, pool });
  };
  const outerWalk = new LoopPath(H.hw, H.hd, H.r, LAY.sidewalkOut);
  const innerWalk = new LoopPath(H.hw, H.hd, H.r, LAY.sidewalkIn);
  const lampS = [4, 27, 55, 82, 108, 133];
  lampS.forEach((s, i) => {
    const p = outerWalk.at(s);
    addLamp(p.x, p.z, Math.atan2(p.z, -p.x), i % 2 === 0);
  });
  lampS.forEach((s, i) => {
    const s2 = s + 15;
    const p = innerWalk.at(s2);
    addLamp(p.x, p.z, Math.atan2(-p.z, p.x), i % 2 === 1);
  });

  // ---------- bus shelter ----------
  {
    const g = new THREE.Group();
    add(g, box(3.0, 0.14, 1.5, '#767f8f'), 0, 2.42, 0);
    add(g, box(0.12, 2.3, 0.12, '#4a5364'), -1.35, 1.15, -0.6);
    add(g, box(0.12, 2.3, 0.12, '#4a5364'), 1.35, 1.15, -0.6);
    add(g, box(2.8, 1.7, 0.06, '#82c1e0', { matOpts: { transparent: true, opacity: 0.35 } }), 0, 1.35, -0.62);
    add(g, box(2.4, 0.1, 0.42, '#b98b56'), 0, 0.55, -0.1);
    add(g, box(0.1, 0.5, 0.32, '#4b3320'), -1.0, 0.27, -0.1);
    add(g, box(0.1, 0.5, 0.32, '#4b3320'), 1.0, 0.27, -0.1);
    const t = signPlate('BUS', 0.9, 0.32, { bg: '#2c5687', fg: '#f4f6f9', border: '#0d1020' });
    add(g, t, 0, 2.5, 0.6);
    g.position.set(7.0, 0.16, 21.9);
    g.rotation.y = Math.PI;
    W.add(g);
  }

  // ---------- alarm bell post by the bank ----------
  const bell = new THREE.Group();
  {
    add(bell, cyl(0.06, 0.08, 2.3, '#3a4568', { seg: 6 }), 0, 1.15, 0);
    const arm = new THREE.Group();
    arm.position.set(0.0, 2.2, 0.24);
    add(arm, box(0.06, 0.06, 0.4, '#3a4568'), 0, 0, 0.1);
    const bellBody = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), mat('#b23440'));
    bellBody.rotation.z = Math.PI;
    bellBody.position.set(0, -0.16, 0.3);
    bellBody.castShadow = true;
    arm.add(bellBody);
    arm.name = 'bellArm';
    bell.add(arm);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), glowMat('#b23440'));
    lamp.position.set(0, 2.38, 0);
    bell.add(lamp);
    bell.position.set(2.1, 0.16, -1.1);
    W.add(bell);
  }

  // ---------- hydrant, bins, mailbox ----------
  {
    const hyd = new THREE.Group();
    add(hyd, cyl(0.14, 0.18, 0.5, '#d2554b'), 0, 0.25, 0);
    add(hyd, sph(0.15, '#b23440'), 0, 0.55, 0);
    add(hyd, box(0.34, 0.1, 0.1, '#8a2639'), 0, 0.38, 0);
    hyd.position.set(-5.4, 0.16, 12.4);
    W.add(hyd);

    const bin = (x, z) => {
      const g = new THREE.Group();
      add(g, cyl(0.17, 0.15, 0.52, '#3f8d80', { seg: 8 }), 0, 0.26, 0);
      add(g, cyl(0.19, 0.19, 0.06, '#1f3d63', { seg: 8 }), 0, 0.55, 0);
      g.position.set(x, 0.16, z);
      W.add(g);
    };
    bin(-1.4, 0.2); bin(3.0, 1.4); bin(9.4, 12.6);
  }

  // ---------- street signs ----------
  {
    const sign = (text, x, z, ry, bg = '#2c5687') => {
      const g = new THREE.Group();
      add(g, cyl(0.04, 0.04, 2.4, '#767f8f', { seg: 5 }), 0, 1.2, 0);
      const p = signPlate(text, 1.5, 0.3, { bg, fg: '#f4f6f9', border: '#0d1020', w: 200, h: 40 });
      add(g, p, 0, 2.3, 0.02);
      g.position.set(x, 0.16, z);
      g.rotation.y = ry;
      W.add(g);
    };
    sign('MAIN ST', -2.6, -13.2, 0);
    sign('SOUTH ST', 10.5, 19.9, Math.PI);
  }

  // ---------- puddle spots (used on rainy days) ----------
  // small flower specks across the lawn, like the reference diorama
  {
    const N = 170, COLOR = ['#f4f6f9', '#f2cf6d', '#f4a184', '#c0aede', '#f9c6ae'];
    const flowers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.13, 0.11), new THREE.MeshLambertMaterial(), N);
    const dummy = new THREE.Object3D(), R = rng(404), c = new THREE.Color();
    let n = 0, guard = 0;
    while (n < N && guard++ < 4000) {
      const x = (R() * 2 - 1) * (H.hw - 2.4), z = (R() * 2 - 1) * (H.hd - 2.4);
      if (center.nearest(x, z) < 4.7) continue;
      dummy.position.set(x, 0.07, z);
      dummy.scale.setScalar(0.7 + R() * 0.8);
      dummy.rotation.y = R() * 6.28;
      dummy.updateMatrix();
      flowers.setMatrixAt(n, dummy.matrix);
      flowers.setColorAt(n, c.set(COLOR[n % COLOR.length]));
      n++;
    }
    flowers.count = n;
    flowers.instanceMatrix.needsUpdate = true;
    if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
    flowers.receiveShadow = true;
    W.add(flowers);
  }

  const puddleSpots = [
    { x: -9.2, z: 14.0, r: 1.3 }, { x: -3.6, z: 17.4, r: 1.0 }, { x: 3.2, z: 14.4, r: 1.1 },
    { x: 11.6, z: 16.2, r: 0.9 }, { x: 18.0, z: 13.8, r: 1.2 }, { x: -19.4, z: 17.0, r: 1.0 },
    { x: -22.6, z: -6.4, r: 1.2 }, { x: -2.0, z: -17.6, r: 1.0 }, { x: 8.8, z: -14.6, r: 1.1 },
    { x: 20.2, z: -15.4, r: 1.0 }, { x: 23.6, z: 2.4, r: 1.2 }, { x: -18.2, z: 3.6, r: 0.9 },
    { x: -4.2, z: 2.4, r: 1.1 }, { x: 5.4, z: 6.2, r: 0.8 }, { x: -12.4, z: -20.0, r: 1.1 },
  ];

  return {
    group: W,
    lamps,
    lampPoolMat: poolMat,
    bell,
    trees,
    puddleSpots,
    loops: {
      inner: new LoopPath(H.hw, H.hd, H.r, -LAY.lane),
      outer: new LoopPath(H.hw, H.hd, H.r, LAY.lane),
      outerWalk,
      innerWalk,
    },
    cross: [
      { x: SPOT.crossSouth.x, z: H.hd, axis: 'x', s: { inner: 0, outer: 0 } },
      { x: SPOT.crossNorth.x, z: -H.hd, axis: 'x', s: { inner: 0, outer: 0 } },
      { x: H.hw, z: -2, axis: 'z', s: { inner: 0, outer: 0 } },
      { x: -H.hw, z: 4, axis: 'z', s: { inner: 0, outer: 0 } },
    ],
  };
}
