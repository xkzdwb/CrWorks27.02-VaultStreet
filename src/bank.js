// ACORN SAVINGS — columned bank with a lifting lid, vault and teller hall
import * as THREE from 'three';
import { box, cyl, sph, add, mat, signPlate, glowMat, shadowOn } from './util.js';

const STONE = '#d5dae2';
const STONE_D = '#a8b0bc';
const MARBLE = '#f4f6f9';
const TRIM = '#b4e0ef';
const WOOD = '#93683c';
const DARK = '#1d2233';

export function buildBank(scene) {
  const g = new THREE.Group();
  scene.add(g);
  // front door faces South St; the whole bank sits on the south side of the block
  g.position.set(0, 0, 13.9);

  const BX = -3, BZ = -6.3;      // centre
  const HW = 5.5, HD = 3.1;      // half extents
  const front = -3.2, back = -9.4, left = -8.5, right = 2.5;
  const FLOOR = 0.35;

  // ---------- plinth + steps ----------
  add(g, box(HW * 2 + 0.7, FLOOR, HD * 2 + 0.7, STONE_D), BX, FLOOR / 2, BZ);
  const steps = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    add(steps, box(4.8 - i * 0.1, 0.12, 0.45, i === 2 ? MARBLE : STONE), 0, 0.06 + i * 0.12, 0.24 + i * 0.45);
  }
  steps.position.set(BX, 0, front + 0.05);
  g.add(steps);

  // ---------- stump: low walls that stay put ----------
  const stumpH = 0.65, stumpY = FLOOR + stumpH / 2, wallT = 0.3;
  add(g, box(4.5, stumpH, wallT, STONE), left + 2.25, stumpY, front - wallT / 2);       // front left of door
  add(g, box(4.5, stumpH, wallT, STONE), 0, stumpY, front - wallT / 2);                 // front right (0..2.5 => centre 1.25)
  add(g, box(9.0, stumpH, wallT, STONE), left + 4.5, stumpY, back + wallT / 2);         // back left
  add(g, box(1.4, stumpH, wallT, STONE), 2.0, stumpY, back + wallT / 2);                 // back right of door
  add(g, box(wallT, stumpH, HD * 2, STONE), left + wallT / 2, stumpY, BZ);
  add(g, box(wallT, stumpH, HD * 2, STONE), right - wallT / 2, stumpY, BZ);

  // ---------- interior floor ----------
  const floor = new THREE.Group();
  add(floor, box(HW * 2 - 0.1, 0.06, HD * 2 - 0.1, '#d4ac7c'), BX, FLOOR + 0.03, BZ);
  const tiles = new THREE.Group();
  for (let i = -5; i <= 4; i++) add(tiles, box(0.05, 0.012, 5.9, '#e8ceac'), i * 1.1 + 0.05, FLOOR + 0.07, BZ);
  floor.add(tiles);
  add(floor, box(3.6, 0.02, 2.6, '#8a2639'), BX - 1.2, FLOOR + 0.065, BZ + 0.4);  // rug
  g.add(floor);

  // ---------- counter ----------
  const counter = new THREE.Group();
  add(counter, box(9.3, 1.0, 0.62, WOOD), -3.15, FLOOR + 0.5, -7.1);
  add(counter, box(9.5, 0.1, 0.75, MARBLE), -3.15, FLOOR + 1.05, -7.1);
  // glass teller screens
  const glassMat = new THREE.MeshLambertMaterial({ color: TRIM, transparent: true, opacity: 0.4 });
  const glassTop = new THREE.Group();
  for (const wx of [-6.2, -3.7, -1.2]) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.85, 0.06), glassMat);
    pane.position.set(wx, FLOOR + 1.5, -7.1);
    glassTop.add(pane);
    add(glassTop, box(0.08, 0.95, 0.1, MARBLE), wx - 1.03, FLOOR + 1.5, -7.1);
    add(glassTop, box(0.08, 0.95, 0.1, MARBLE), wx + 1.03, FLOOR + 1.5, -7.1);
    add(glassTop, box(2.16, 0.08, 0.1, MARBLE), wx, FLOOR + 1.95, -7.1);
  }
  counter.add(glassTop);
  // teller stools and machines behind the counter
  for (const sx of [-6.2, -3.7, -1.2]) {
    add(counter, box(0.5, 0.55, 0.4, '#3a4568'), sx + 0.25, FLOOR + 0.27, -8.0);
    add(counter, box(0.28, 0.22, 0.2, '#2c3346'), sx - 0.4, FLOOR + 1.2, -7.45);
    add(counter, cyl(0.14, 0.16, 0.3, '#4a5364', { seg: 6 }), sx, FLOOR + 0.15, -7.8);
  }
  g.add(counter);

  // ---------- manager desk ----------
  const desk = new THREE.Group();
  add(desk, box(1.9, 0.08, 1.0, WOOD), 0, FLOOR + 0.72, 0);
  add(desk, box(0.08, 0.7, 0.9, WOOD), -0.88, FLOOR + 0.35, 0);
  add(desk, box(0.08, 0.7, 0.9, WOOD), 0.88, FLOOR + 0.35, 0);
  add(desk, box(0.5, 0.03, 0.35, MARBLE), -0.4, FLOOR + 0.78, 0.1);
  add(desk, cyl(0.12, 0.16, 0.22, '#8a2639', { seg: 6 }), 0.55, FLOOR + 0.87, -0.2);
  add(desk, box(0.4, 0.5, 0.4, '#3a4568'), 0.1, FLOOR + 0.25, 0.9); // chair
  desk.position.set(0.9, 0, -4.4);
  g.add(desk);

  // ---------- rope line ----------
  const rope = new THREE.Group();
  const posts = [[-6.6, -4.9], [-4.4, -4.4], [-2.2, -4.9], [0.0, -4.4]];
  for (const [x, z] of posts) {
    add(rope, cyl(0.06, 0.09, 0.95, '#bf9337', { seg: 6 }), x, FLOOR + 0.47, z);
    add(rope, sph(0.09, '#bf9337'), x, FLOOR + 0.97, z);
  }
  for (let i = 0; i < posts.length - 1; i++) {
    const a = posts[i], b = posts[i + 1];
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(a[0], FLOOR + 0.9, a[1]),
      new THREE.Vector3((a[0] + b[0]) / 2, FLOOR + 0.68, (a[1] + b[1]) / 2),
      new THREE.Vector3(b[0], FLOOR + 0.9, b[1]),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.035, 5, false), mat('#8a2639'));
    tube.castShadow = true;
    rope.add(tube);
  }
  g.add(rope);

  // ---------- vault ----------
  const vault = new THREE.Group();
  // recessed vault room behind the back wall
  add(vault, box(2.2, 2.5, 1.4, DARK), -5.6, FLOOR + 1.25, -10.1);
  add(vault, box(2.0, 0.08, 1.2, '#4a5364'), -5.6, FLOOR + 2.4, -10.1);
  for (let i = 0; i < 3; i++) {
    add(vault, box(0.5, 0.12, 0.4, '#bf9337'), -6.3 + i * 0.7, FLOOR + 0.3, -10.1);
    add(vault, box(0.5, 0.12, 0.4, '#e0b54c'), -6.3 + i * 0.7, FLOOR + 0.44, -10.1);
  }
  // door frame + track
  add(vault, box(2.4, 0.14, 0.14, '#4a5364'), -5.6, FLOOR + 2.35, -9.35);
  add(vault, box(0.14, 2.2, 0.14, '#4a5364'), -6.75, FLOOR + 1.25, -9.35);
  add(vault, box(0.14, 2.2, 0.14, '#4a5364'), -4.45, FLOOR + 1.25, -9.35);
  add(vault, box(4.6, 0.08, 0.12, '#767f8f'), -5.6, FLOOR + 0.06, -9.0);
  const door = new THREE.Group();
  const disc = cyl(1.05, 1.05, 0.22, '#a8b0bc', { seg: 18 });
  disc.rotation.x = Math.PI / 2;
  disc.position.set(0, 1.25, 0);
  door.add(disc);
  const rim = cyl(1.15, 1.15, 0.1, '#4a5364', { seg: 18 });
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, 1.25, 0.08);
  door.add(rim);
  add(door, cyl(0.16, 0.16, 0.3, '#bf9337', { seg: 8 }), 0, 1.25, 0.14).rotation.x = Math.PI / 2;
  for (const a of [0, 1, 2, 3]) {
    const bar = box(0.06, 1.4, 0.06, '#4a5364');
    bar.rotation.z = a * Math.PI / 2 + Math.PI / 4;
    bar.position.set(0, 1.25, 0.14);
    door.add(bar);
  }
  door.position.set(-5.6, FLOOR, -9.25);
  vault.add(door);
  // small warning lamp above the vault
  const vaultLamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), glowMat('#f2cf6d'));
  vaultLamp.position.set(-5.6, FLOOR + 2.5, -9.2);
  vault.add(vaultLamp);
  g.add(vault);

  // ---------- back door + strongroom sign ----------
  add(g, box(0.12, 2.1, 0.12, STONE_D), 0.45, FLOOR + 1.05, -9.35);
  add(g, box(0.12, 2.1, 0.12, STONE_D), 1.95, FLOOR + 1.05, -9.35);

  // ---------- lid ----------
  const lid = new THREE.Group();
  g.add(lid);
  const wallH = 3.1, wallY = FLOOR + stumpH + wallH / 2;   // 1.0 .. 4.1
  const frameWin = (x, z, ry, w = 1.4) => {
    const wg = new THREE.Group();
    add(wg, box(w, 1.5, 0.06, TRIM), 0, 0, 0);
    add(wg, box(w + 0.2, 0.12, 0.1, STONE_D), 0, 0.8, 0);
    add(wg, box(w + 0.2, 0.12, 0.1, STONE_D), 0, -0.8, 0);
    add(wg, box(0.1, 1.5, 0.1, STONE_D), -w / 2, 0, 0);
    add(wg, box(0.1, 1.5, 0.1, STONE_D), w / 2, 0, 0);
    wg.position.set(x, FLOOR + 2.5, z);
    wg.rotation.y = ry;
    lid.add(wg);
  };
  // front wall: left / lintel / right
  add(lid, box(4.5, wallH, wallT, STONE), left + 2.25, wallY, front - wallT / 2);
  add(lid, box(2.2, wallH, wallT, STONE), -3.0, wallY, front - wallT / 2);
  add(lid, box(4.5, wallH, wallT, STONE), 0, wallY, front - wallT / 2);
  // door opening above the stump: carve by a dark lintel band
  add(lid, box(2.2, 0.55, 0.34, STONE_D), -3.0, FLOOR + stumpH + 0.28, front - wallT / 2);
  // side walls with windows
  add(lid, box(wallT, wallH, HD * 2, STONE), left + wallT / 2, wallY, BZ);
  add(lid, box(wallT, wallH, HD * 2, STONE), right - wallT / 2, wallY, BZ);
  frameWin(left + 0.02, -7.3, Math.PI / 2, 1.3);
  frameWin(left + 0.02, -5.1, Math.PI / 2, 1.3);
  frameWin(right - 0.02, -7.3, -Math.PI / 2, 1.3);
  frameWin(right - 0.02, -5.1, -Math.PI / 2, 1.3);
  // back wall with back door + windows
  add(lid, box(9.0, wallH, wallT, STONE), left + 4.5, wallY, back + wallT / 2);
  add(lid, box(0.6, wallH, wallT, STONE), 2.2, wallY, back + wallT / 2);
  add(lid, box(1.4, 0.9, wallT, STONE), 1.2, FLOOR + stumpH + wallH - 0.45, back + wallT / 2);
  frameWin(-7.4, back + 0.02, 0, 1.2);
  frameWin(-4.4, back + 0.02, 0, 1.2);
  // corner pilasters
  for (const [x, z] of [[left + 0.16, front - 0.16], [right - 0.16, front - 0.16], [left + 0.16, back + 0.16], [right - 0.16, back + 0.16]]) {
    add(lid, box(0.42, wallH, 0.42, MARBLE), x, wallY, z);
  }
  // entablature + columns
  for (const cx of [-7.4, -4.95, -1.05, 1.4]) {
    add(lid, box(0.52, 0.16, 0.52, MARBLE), cx, FLOOR + 0.08, front + 0.35);
    add(lid, cyl(0.2, 0.24, 3.35, MARBLE, { seg: 10 }), cx, FLOOR + 1.7, front + 0.35);
    add(lid, box(0.44, 0.22, 0.44, MARBLE), cx, FLOOR + 3.45, front + 0.35);
  }
  add(lid, box(11.9, 0.6, 1.15, STONE), BX, FLOOR + 3.9, front + 0.1);
  add(lid, box(12.1, 0.16, 1.3, MARBLE), BX, FLOOR + 4.26, front + 0.1);
  // ACORN SAVINGS sign
  const sign = signPlate('ACORN SAVINGS', 7.4, 0.5, {
    bg: '#eceff4', fg: '#241a2c', border: STONE_D, borderW: 3, w: 600, h: 34,
    font: 'bold 29px "Courier New", monospace', spacing: 2,
  });
  sign.position.set(BX, FLOOR + 3.92, front + 0.68);
  lid.add(sign);
  // pediment
  {
    const sh = new THREE.Shape();
    sh.moveTo(-6.0, 0); sh.lineTo(6.0, 0); sh.lineTo(0, 1.0); sh.lineTo(-6.0, 0);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: false });
    const m = new THREE.Mesh(geo, mat(MARBLE));
    m.position.set(BX, FLOOR + 4.42, front - 0.15);
    m.castShadow = true;
    lid.add(m);
    const tri = new THREE.Shape();
    tri.moveTo(-5.4, 0); tri.lineTo(5.4, 0); tri.lineTo(0, 0.8); tri.lineTo(-5.4, 0);
    const g2 = new THREE.ExtrudeGeometry(tri, { depth: 0.32, bevelEnabled: false });
    const m2 = new THREE.Mesh(g2, mat(STONE_D));
    m2.position.set(BX, FLOOR + 4.55, front + 0.1);
    lid.add(m2);
  }
  // roof slab + dome
  add(lid, box(HW * 2 + 0.5, 0.28, HD * 2 + 0.5, '#d5dae2'), BX, FLOOR + 4.32, BZ);
  const drum = cyl(1.85, 1.95, 0.45, '#c8a97f', { seg: 16 });
  add(lid, drum, BX - 0.6, FLOOR + 4.65, BZ);
  const domeGeo = new THREE.SphereGeometry(1.8, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const dome = new THREE.Mesh(domeGeo, mat('#3f8d80'));
  dome.position.set(BX - 0.6, FLOOR + 4.85, BZ);
  dome.castShadow = true;
  lid.add(dome);
  for (let i = 0; i < 8; i++) {
    const rib = box(0.06, 0.05, 1.85, '#2f6b68');
    rib.position.set(0, 0.05, 0.92);
    rib.rotation.y = i * Math.PI / 4;
    rib.rotation.x = -Math.PI / 5;
    const grp = new THREE.Group();
    grp.add(rib);
    grp.position.set(BX - 0.6, FLOOR + 4.9, BZ);
    lid.add(grp);
  }
  add(lid, cyl(0.04, 0.06, 0.5, '#bf9337', { seg: 6 }), BX - 0.6, FLOOR + 6.7, BZ);
  add(lid, sph(0.11, '#bf9337'), BX - 0.6, FLOOR + 6.95, BZ);

  // alarm panel behind the counter
  const alarmLamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), glowMat('#b23440'));
  alarmLamp.position.set(1.2, FLOOR + 1.4, -7.6);
  g.add(alarmLamp);

  // ---------- anchors ----------
  const dz = 13.9;
  const anchors = {
    doorOut: new THREE.Vector3(BX, 0, -1.9 + dz),
    doorIn: new THREE.Vector3(BX, FLOOR, -3.9 + dz),
    queue: [new THREE.Vector3(-5.4, 0, -5.6 + dz), new THREE.Vector3(-3.6, 0, -5.4 + dz), new THREE.Vector3(-1.6, 0, -5.6 + dz)],
    counterFront: new THREE.Vector3(-3.7, FLOOR, -6.4 + dz),
    behindCounter: new THREE.Vector3(-1.0, FLOOR, -7.8 + dz),
    staff: [new THREE.Vector3(-6.2, FLOOR, -8.0 + dz), new THREE.Vector3(-3.6, FLOOR, -8.0 + dz), new THREE.Vector3(0.2, FLOOR, -6.9 + dz)],
    managerSeat: new THREE.Vector3(1.0, FLOOR, -5.4 + dz),
    backdoorOut: new THREE.Vector3(1.2, 0, -10.2 + dz),
    backdoorIn: new THREE.Vector3(1.2, FLOOR, -8.9 + dz),
    vaultDoorFront: new THREE.Vector3(-5.6, FLOOR, -8.4 + dz),
  };

  let lidT = 0;
  let vaultT = 0;
  return {
    group: g,
    lid,
    vaultDoor: door,
    vaultLamp,
    alarmLamp,
    anchors,
    setLid(t) {
      lidT = t;
      lid.position.y = t * 6.0;
      // floating roof should not blanket the teller hall in shadow
      lid.traverse((o) => { if (o.isMesh) o.castShadow = t < 0.5; });
    },
    lidT: () => lidT,
    setVault(t) { vaultT = t; door.position.x = -5.6 - t * 2.5; door.position.z = -9.25 - t * 0.06; },
    vaultT: () => vaultT,
    update(dt, t) {
      // alarm lamp pulse handled by story
    },
  };
}
