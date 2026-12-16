// North side of Main St: police station + lot, donut shop, hardware store, and the diner
import * as THREE from 'three';
import { box, cyl, sph, add, mat, glowMat, signPlate, clamp } from './util.js';

const POLICE = '#d5dae2';
const POLICE_D = '#6d7f92';
const BRICK = '#b2533f';

function tricolorFlag() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 40;
  const g = c.getContext('2d');
  g.fillStyle = '#c8434c'; g.fillRect(0, 0, 64, 14);
  g.fillStyle = '#f2ead8'; g.fillRect(0, 14, 64, 12);
  g.fillStyle = '#3d5f92'; g.fillRect(0, 26, 64, 14);
  g.fillStyle = '#f2cf6d';
  for (let i = 0; i < 5; i++) g.fillRect(8 + i * 10, 4, 2, 2);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.NoColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.05), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
}

function buildPolice(scene) {
  const P = new THREE.Group();
  scene.add(P);
  const x0 = -9, x1 = 4, z0 = -25.5, z1 = -19.8;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;

  add(P, box(w + 0.4, 0.24, d + 0.4, '#8c9aa9'), cx, 0.12, cz);
  add(P, box(w, 3.45, d, POLICE), cx, 0.24 + 1.725, cz);
  // window bands (south + east facades)
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 5; i++) {
      const wx = x0 + 1.55 + i * 2.35;
      add(P, box(1.55, 0.95, 0.12, '#2c5687'), wx, 1.55 + row * 1.35, z1 + 0.03);
      add(P, box(1.7, 0.1, 0.16, '#e8eef4'), wx, 1.05 + row * 1.35, z1 + 0.04);
    }
  }
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 2; i++) {
      add(P, box(0.12, 0.95, 1.5, '#2c5687'), x1 + 0.03, 1.55 + row * 1.35, z0 + 1.4 + i * 2.1);
    }
  }
  // blue trim band
  add(P, box(w + 0.08, 0.26, d + 0.08, '#355d8a'), cx, 3.55, cz);
  add(P, box(w + 0.3, 0.22, d + 0.3, '#8998a8'), cx, 3.78, cz);
  // entrance
  add(P, box(1.7, 2.05, 0.28, '#2c3346'), 0.4, 1.27, z1 + 0.06);
  add(P, box(2.5, 0.18, 1.5, '#5c6f82'), 0.4, 2.35, z1 + 0.7);
  add(P, box(0.14, 2.15, 0.14, '#e8eef4'), -0.55, 1.28, z1 + 0.8);
  add(P, box(0.14, 2.15, 0.14, '#e8eef4'), 1.35, 1.28, z1 + 0.8);
  add(P, box(2.6, 0.12, 1.6, '#e8eef4'), 0.4, 3.46, z1 + 0.7);
  add(P, box(2.9, 0.22, 0.24, POLICE_D), 0.4, 3.62, z1 + 0.62);
  // POLICE sign
  const sign = signPlate('POLICE', 3.4, 0.55, {
    bg: '#1d3557', fg: '#f2ead8', border: '#e8eef4', borderW: 4, w: 360, h: 56,
    font: 'bold 38px "Courier New", monospace', spacing: 6,
  });
  sign.position.set(0.4, 3.2, z1 + 0.9);
  P.add(sign);
  // steps
  for (let i = 0; i < 2; i++) add(P, box(2.6, 0.1, 0.4, '#cfd6de'), 0.4, 0.06 + i * 0.1, z1 + 1.1 + i * 0.32);

  // roof gear: beacon
  const beaconBase = cyl(0.32, 0.38, 0.28, '#4a5364', { seg: 8 });
  add(P, beaconBase, x0 + 2.2, 3.72 + 0.14, z0 + 1.2);
  const beacon = new THREE.Group();
  const bea = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.5, 10), glowMat('#f0524f'));
  bea.position.y = 0.0;
  beacon.add(bea);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 6), new THREE.MeshBasicMaterial({ color: '#ff6b5e', transparent: true, opacity: 0.22, depthWrite: false }));
  beacon.add(glow);
  beacon.position.set(x0 + 2.2, 4.05, z0 + 1.2);
  P.add(beacon);
  // radio mast
  const mast = new THREE.Group();
  for (const [mx, mz] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) {
    add(mast, cyl(0.045, 0.045, 4.6, '#8998a8', { seg: 4 }), mx, 2.3, mz);
  }
  for (let i = 1; i < 5; i++) add(mast, box(0.5, 0.035, 0.035, '#8998a8'), 0, i * 0.95, 0);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), glowMat('#f0524f'));
  tip.position.y = 4.68;
  mast.add(tip);
  mast.position.set(x0 + 1.2, 3.72, z0 + 0.9);
  P.add(mast);
  // flag
  const flagPole = cyl(0.05, 0.07, 4.4, '#d5dae2', { seg: 6 });
  add(P, flagPole, x1 - 1.2, 3.72 + 2.2, z1 + 0.7);
  const flag = tricolorFlag();
  flag.position.set(x1 - 0.3, 7.35, z1 + 0.7);
  P.add(flag);

  // parking lot
  const L = new THREE.Group();
  scene.add(L);
  add(L, box(9.4, 0.06, 5.0, '#3d4048'), -16.5, 0.06, -22.1);
  add(L, box(9.6, 0.18, 0.16, '#8998a8'), -16.5, 0.12, -19.55);
  add(L, box(0.14, 0.22, 5.0, '#8998a8'), -21.2, 0.12, -22.1);
  for (const lx of [-19.6, -17.3]) add(L, box(0.1, 0.03, 3.6, '#e8eef4'), lx, 0.095, -22.2);
  add(L, box(8.9, 0.03, 0.1, '#e8eef4'), -16.55, 0.095, -23.9);
  const impSign = signPlate('IMPOUND', 1.7, 0.4, {
    bg: '#b23440', fg: '#f2ead8', border: '#f2ead8', borderW: 3, w: 220, h: 50,
    font: 'bold 26px "Courier New", monospace', spacing: 2,
  });
  impSign.position.set(-14.2, 1.1, -19.45);
  L.add(impSign);
  add(L, cyl(0.05, 0.06, 1.05, '#8998a8', { seg: 5 }), -14.2, 0.55, -19.5);
  // hedge behind the lot
  add(L, box(9.4, 0.8, 0.7, '#4c7a52'), -16.5, 0.45, -24.7);

  return {
    group: P, lot: L, beacon, mastTip: tip, flag,
    lotSpots: [
      { x: -19.6, z: -22.2, angle: Math.PI },
      { x: -17.3, z: -22.2, angle: Math.PI },
      { x: -15.0, z: -22.2, angle: Math.PI },
    ],
  };
}

function buildDonut(scene) {
  const D = new THREE.Group();
  scene.add(D);
  const cx = 9.3, cz = -22.0, w = 6.6, d = 4.4;
  add(D, box(w + 0.3, 0.2, d + 0.3, '#c8a97f'), cx, 0.1, cz);
  add(D, box(w, 2.7, d, '#efe3cc'), cx, 0.2 + 1.35, cz);
  add(D, box(w + 0.1, 0.4, d + 0.1, '#c8434c'), cx, 2.7, cz);
  // storefront glass
  add(D, box(4.4, 1.25, 0.1, '#2c5687'), cx - 0.3, 1.15, cz + d / 2 + 0.03);
  add(D, box(4.6, 0.1, 0.14, '#f2ead8'), cx - 0.3, 1.82, cz + d / 2 + 0.04);
  add(D, box(4.6, 0.1, 0.14, '#f2ead8'), cx - 0.3, 0.5, cz + d / 2 + 0.04);
  add(D, box(1.0, 1.9, 0.14, '#8a5a3c'), cx + 2.2, 1.15, cz + d / 2 + 0.04);
  // striped awning
  for (let i = 0; i < 7; i++) {
    const a = box(0.62, 0.1, 1.0, i % 2 ? '#f2ead8' : '#c8434c');
    a.position.set(cx - 2.2 + i * 0.64, 2.45, cz + d / 2 + 0.55);
    a.rotation.x = 0.32;
    D.add(a);
  }
  const ds = signPlate('DONUTS', 3.4, 0.5, {
    bg: '#c8434c', fg: '#f7e9b0', border: '#f2ead8', borderW: 4, w: 380, h: 60,
    font: 'bold 38px "Courier New", monospace', spacing: 3,
  });
  ds.position.set(cx, 3.2, cz + d / 2 + 0.06);
  D.add(ds);
  // giant donut on the roof
  const stand = box(2.2, 0.16, 1.2, '#8998a8');
  stand.position.set(cx, 3.02, cz + 0.2);
  D.add(stand);
  const donut = new THREE.Group();
  const dough = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.55, 10, 20), mat('#d99a52'));
  dough.rotation.x = Math.PI / 2;
  donut.add(dough);
  const icing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.57, 10, 20, Math.PI), mat('#e58fa6'));
  icing.rotation.x = Math.PI / 2;
  icing.position.y = 0.08;
  donut.add(icing);
  const sprCols = ['#f2cf6d', '#8fd0d8', '#f2ead8', '#c8434c'];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const sp = box(0.16, 0.05, 0.05, sprCols[i % 4]);
    sp.position.set(Math.cos(a) * 1.15, 0.5, Math.sin(a) * 1.15);
    sp.rotation.y = a;
    donut.add(sp);
  }
  donut.position.set(cx, 3.9, cz + 0.2);
  donut.rotation.z = 0.08;
  D.add(donut);
  return { group: D, donut };
}

function buildHardware(scene) {
  const H = new THREE.Group();
  scene.add(H);
  const cx = 17.4, cz = -22.0, w = 7.0, d = 4.6;
  add(H, box(w + 0.3, 0.2, d + 0.3, '#8a6a4f'), cx, 0.1, cz);
  add(H, box(w, 3.1, d, BRICK), cx, 0.2 + 1.55, cz);
  add(H, box(w + 0.12, 0.2, d + 0.12, '#7a3a2c'), cx, 3.35, cz);
  add(H, box(w + 0.4, 0.3, d + 0.4, '#6d7f92'), cx, 3.55, cz);
  // windows + door
  add(H, box(5.6, 1.2, 0.12, '#2c5687'), cx - 0.2, 1.2, cz + d / 2 + 0.03);
  add(H, box(5.8, 0.08, 0.16, '#f2ead8'), cx - 0.2, 0.6, cz + d / 2 + 0.05);
  add(H, box(1.2, 1.9, 0.14, '#4a3b2f'), cx + 2.4, 1.15, cz + d / 2 + 0.04);
  // green awning
  for (let i = 0; i < 8; i++) {
    const a = box(0.7, 0.1, 1.1, i % 2 ? '#f2ead8' : '#3c7a4e');
    a.position.set(cx - 2.6 + i * 0.7, 2.5, cz + d / 2 + 0.6);
    a.rotation.x = 0.3;
    H.add(a);
  }
  const hs = signPlate('HARDWARE', 4.0, 0.5, {
    bg: '#3c7a4e', fg: '#f2ead8', border: '#f2ead8', borderW: 4, w: 420, h: 54,
    font: 'bold 34px "Courier New", monospace', spacing: 3,
  });
  hs.position.set(cx, 3.05, cz + d / 2 + 0.07);
  H.add(hs);
  // crates & barrels outside
  for (let i = 0; i < 3; i++) add(H, box(0.6, 0.6, 0.6, i % 2 ? '#b98a54' : '#a87848'), cx - 2.9 + i * 0.7, 0.45, cz + d / 2 + 0.9);
  add(H, cyl(0.32, 0.32, 0.85, '#6d7f92', { seg: 10 }), cx + 1.2, 0.58, cz + d / 2 + 0.95);
  add(H, cyl(0.32, 0.32, 0.85, '#8a5a3c', { seg: 10 }), cx + 1.95, 0.58, cz + d / 2 + 0.95);
  // roof vent
  add(H, box(0.6, 0.6, 0.6, '#8998a8'), cx - 1.6, 3.5, cz - 0.6);
  return { group: H };
}

function buildDiner(scene) {
  const Dn = new THREE.Group();
  scene.add(Dn);
  const cx = 8.0, cz = -6.3, w = 6.4, d = 4.6;
  add(Dn, box(w + 0.3, 0.18, d + 0.3, '#8c9aa9'), cx, 0.09, cz);
  add(Dn, box(w, 2.5, d, '#f4f6f9'), cx, 0.18 + 1.25, cz);
  // rounded glass corner at the front-left
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 1.4, 12, 1, false, 0, Math.PI / 2), mat('#2c5687'));
  glass.position.set(cx - w / 2 + 1.35, 1.25, cz + d / 2 - 1.35);
  glass.rotation.y = 0;
  Dn.add(glass);
  const corner = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.62, 2.55, 12, 1, false, 0, Math.PI / 2), mat('#f2ead8'));
  corner.position.set(cx - w / 2 + 1.35, 0.18 + 1.27, cz + d / 2 - 1.35);
  Dn.add(corner);
  // red stripe band
  add(Dn, box(w + 0.1, 0.3, d + 0.1, '#c8434c'), cx, 2.25, cz);
  add(Dn, box(w + 0.1, 0.18, d + 0.1, '#c8434c'), cx, 0.62, cz);
  add(Dn, box(w + 0.5, 0.22, d + 0.5, '#8998a8'), cx, 2.65, cz);
  // windows along south & east
  for (let i = 0; i < 3; i++) add(Dn, box(1.35, 1.0, 0.12, '#2c5687'), cx + 0.6 + i * 1.55, 1.45, cz + d / 2 + 0.02);
  for (let i = 0; i < 2; i++) add(Dn, box(0.12, 1.0, 1.3, '#2c5687'), cx + w / 2 + 0.02, 1.45, cz - 0.6 + i * 1.55);
  // roof sign
  const ds = signPlate('DINER  ·  24H', 4.4, 0.55, {
    bg: '#1d2233', fg: '#f2cf6d', border: '#c8434c', borderW: 4, w: 480, h: 58,
    font: 'bold 32px "Courier New", monospace', spacing: 4,
  });
  ds.position.set(cx, 3.1, cz + d / 2 + 0.02);
  Dn.add(ds);
  add(Dn, box(4.8, 0.16, 0.3, '#8998a8'), cx, 2.78, cz + d / 2 + 0.1);
  // stools out front
  for (let i = 0; i < 3; i++) {
    add(Dn, cyl(0.2, 0.24, 0.1, '#c8434c', { seg: 8 }), cx + 1.2 + i * 1.1, 0.75, cz + d / 2 + 0.85);
    add(Dn, cyl(0.05, 0.06, 0.7, '#8998a8', { seg: 5 }), cx + 1.2 + i * 1.1, 0.38, cz + d / 2 + 0.85);
  }
  return { group: Dn };
}

export function buildTown(scene) {
  const police = buildPolice(scene);
  const donut = buildDonut(scene);
  const hardware = buildHardware(scene);
  const diner = buildDiner(scene);

  return {
    police, donut, hardware, diner,
    update(dt, t, night, alarmActive, sirenT) {
      // beacon spins when alarm is active
      police.beacon.rotation.y += dt * (alarmActive ? 9.5 : 0.35);
      const pulse = alarmActive ? 0.65 + Math.sin(t * 12) * 0.35 : 0.18;
      police.beacon.children[0].material = glowMat(alarmActive ? '#f0524f' : '#b23440', alarmActive ? 1.4 : 0.5);
      police.beacon.children[1].material.opacity = pulse;
      police.mastTip.material = glowMat(alarmActive && Math.sin(t * 6) > 0 ? '#ff6b5e' : '#8a2a35', alarmActive ? 1.6 : 0.5);
      // flag wave
      police.flag.rotation.y = Math.sin(t * 1.7) * 0.16 - 0.1;
      police.flag.rotation.z = Math.sin(t * 2.6) * 0.05;
      // donut slow spin
      donut.donut.rotation.y = t * 0.12;
      // diner neon at night
      diner.group.children.forEach(() => {});
    },
  };
}
