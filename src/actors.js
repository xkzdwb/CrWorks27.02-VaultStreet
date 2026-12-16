// Toy cars and people, all built from boxes and cylinders
import * as THREE from 'three';
import { box, cyl, sph, add, mat, glowMat, clamp, rng, signPlate } from './util.js';

const WHEEL = '#20242f';
const GLASS = '#2c5687';

function wheel(x, z) {
  const w = cyl(0.32, 0.32, 0.22, WHEEL, { seg: 8 });
  w.rotation.x = Math.PI / 2;
  w.position.set(x, 0.32, z);
  return w;
}

export class Car {
  constructor(kind = 'sedan', color = '#b98a54', scene) {
    this.kind = kind;
    this.color = color;
    const g = new THREE.Group();
    this.group = g;
    g.rotation.order = 'YXZ';
    const bodyH = 0.52;
    const bodyY = 0.42 + bodyH / 2;
    // chassis
    add(g, box(0.5, 0.18, 1.4, '#2a2e3a'), -1.0, 0.34, 0);
    add(g, box(0.5, 0.18, 1.4, '#2a2e3a'), 1.0, 0.34, 0);
    add(g, box(3.2, bodyH, 1.55, color), 0, bodyY, 0);
    // bonnet + boot
    add(g, box(0.95, 0.12, 1.5, color), 1.22, 0.66, 0);
    add(g, box(0.75, 0.12, 1.5, color), -1.3, 0.66, 0);
    // cabin
    const cabH = 0.62;
    add(g, box(1.65, cabH, 1.38, color), -0.05, 0.68 + cabH / 2, 0);
    add(g, box(1.72, 0.1, 1.42, '#d5dae2'), -0.05, 0.68 + cabH, 0);
    // windows
    add(g, box(0.05, 0.4, 1.2, GLASS), 0.8, 1.02, 0);
    add(g, box(0.05, 0.4, 1.2, GLASS), -0.9, 1.02, 0);
    add(g, box(1.3, 0.4, 0.05, GLASS), -0.05, 1.02, 0.7);
    add(g, box(1.3, 0.4, 0.05, GLASS), -0.05, 1.02, -0.7);
    // wheels
    g.add(wheel(1.02, 0.76), wheel(1.02, -0.76), wheel(-1.02, 0.76), wheel(-1.02, -0.76));
    // lights
    const head = glowMat('#fff2c4', 1.1);
    const tail = glowMat('#e2493f', 0.7);
    for (const z of [0.55, -0.55]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.26), head);
      hl.position.set(1.62, 0.58, z);
      g.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.24), tail);
      tl.position.set(-1.62, 0.6, z);
      g.add(tl);
    }
    // grille
    add(g, box(0.06, 0.18, 1.0, '#2a2e3a'), 1.63, 0.45, 0);

    this.wheels = g.children.filter((c) => c.geometry && c.geometry.type === 'CylinderGeometry' && c.rotation.x !== 0);
    this.brake = false;
    this.lightsOn = false;

    if (kind === 'cruiser') {
      // black & white: dark bonnet and boot over white body
      add(g, box(1.0, 0.14, 1.5, '#1d2233'), 1.2, 0.68, 0);
      add(g, box(0.8, 0.14, 1.5, '#1d2233'), -1.28, 0.68, 0);
      add(g, box(1.7, 0.06, 1.4, '#1d2233'), -0.05, 1.32, 0);
      // light bar
      const bar = new THREE.Group();
      add(bar, box(0.5, 0.1, 1.1, '#2a2e3a'), 0, 0.09, 0);
      this.red = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.42), glowMat('#e2493f', 1.2));
      this.red.position.set(0, 0.2, 0.3);
      this.blue = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.42), glowMat('#4a8ce0', 1.2));
      this.blue.position.set(0, 0.2, -0.3);
      bar.add(this.red, this.blue);
      bar.position.set(0.1, 1.34, 0);
      g.add(bar);
      this.bar = bar;
      // door star
      add(g, cyl(0.1, 0.1, 0.02, '#f2cf6d', { seg: 8 }), 0.15, 0.62, 0.79).rotation.x = Math.PI / 2;
      add(g, cyl(0.1, 0.1, 0.02, '#f2cf6d', { seg: 8 }), 0.15, 0.62, -0.79).rotation.x = Math.PI / 2;
    }
    if (kind === 'van') {
      add(g, box(2.0, 0.7, 1.42, color), -0.45, 1.4, 0);
      add(g, box(0.05, 0.4, 1.2, GLASS), 0.58, 1.45, 0);
    }
    if (scene) scene.add(g);
    this.siren = false;
    this.t = Math.random() * 10;
  }

  update(dt) {
    this.t += dt;
    const spin = (this.speed || 0) * dt * 2.4;
    for (const w of this.wheels) w.rotation.y += spin;
    if (this.kind === 'cruiser') {
      const on = this.siren;
      const fl = Math.sin(this.t * 22) > 0;
      this.red.material = glowMat(on && fl ? '#ff6b5e' : '#7a2a30', on && fl ? 1.8 : 0.5);
      this.blue.material = glowMat(on && !fl ? '#7fb6ff' : '#2a3f6a', on && !fl ? 1.8 : 0.5);
      if (this.bar) this.bar.children[0].material = glowMat('#2a2e3a', 0.4);
    }
    const tail = this.brake ? 1.4 : 0.6;
    // tail lights are children with red material; cheap: pulse whole group's emissive not tracked
  }
}

// ---------------------------------------------------------------- people
const stripeCache = {};
function stripeTex(c1, c2) {
  const key = c1 + c2;
  if (stripeCache[key]) return stripeCache[key];
  const c = document.createElement('canvas');
  c.width = 16; c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = c1; g.fillRect(0, 0, 16, 32);
  g.fillStyle = c2;
  for (let i = 0; i < 4; i++) g.fillRect(0, i * 8 + 3, 16, 4);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.NoColorSpace;
  stripeCache[key] = tex;
  return tex;
}

export class Person {
  constructor(opts = {}) {
    const {
      skin = '#e0a878', shirt = '#5c8a6a', pants = '#3a4568',
      hat = null, hatColor = '#2a2e3a', mask = false, vest = null,
      police = false, scene,
    } = opts;
    const g = new THREE.Group();
    this.group = g;
    g.rotation.order = 'YXZ';
    const legMat = mat(pants), armMat = mat(shirt);
    const shoe = mat('#26262e');

    this.legL = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.52, 0.19), legMat);
    this.legL.geometry.translate(0, -0.26, 0);
    this.legL.position.set(-0.12, 0.6, 0);
    this.legR = this.legL.clone();
    this.legR.position.x = 0.12;
    this.legL.castShadow = this.legR.castShadow = true;
    g.add(this.legL, this.legR);
    // shoes
    this.footL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.3), shoe);
    this.footL.position.set(-0.12, 0.06, 0.05);
    this.footR = this.footL.clone();
    this.footR.position.x = 0.12;
    g.add(this.footL, this.footR);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.28), mask ? new THREE.MeshLambertMaterial({ map: stripeTex('#f2ead8', '#3a4568') }) : mat(shirt));
    torso.position.y = 0.88;
    torso.castShadow = true;
    g.add(torso);
    if (vest) add(g, box(0.42, 0.34, 0.3, vest), 0, 0.92, 0.02);
    this.torso = torso;

    this.armL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.5, 0.15), armMat);
    this.armL.geometry.translate(0, -0.25, 0);
    this.armL.position.set(-0.3, 1.08, 0);
    this.armR = this.armL.clone();
    this.armR.position.x = 0.3;
    this.armL.castShadow = this.armR.castShadow = true;
    g.add(this.armL, this.armR);
    this.handL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 5), mat(skin));
    this.handR = this.handL.clone();
    this.handL.position.y = -0.52;
    this.handR.position.y = -0.52;
    this.armL.add(this.handL);
    this.armR.add(this.handR);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 7), mat(skin));
    head.position.y = 1.32;
    head.castShadow = true;
    g.add(head);
    // eyes
    add(g, box(0.05, 0.05, 0.02, '#26262e'), -0.07, 1.35, 0.18);
    add(g, box(0.05, 0.05, 0.02, '#26262e'), 0.07, 1.35, 0.18);
    if (mask) {
      add(g, box(0.36, 0.1, 0.06, '#1d2233'), 0, 1.35, 0.16);
      add(g, box(0.05, 0.05, 0.02, '#f2ead8'), -0.07, 1.35, 0.2);
      add(g, box(0.05, 0.05, 0.02, '#f2ead8'), 0.07, 1.35, 0.2);
    }
    if (police) {
      add(g, cyl(0.2, 0.22, 0.1, '#1d2233', { seg: 8 }), 0, 1.47, 0);
      add(g, box(0.3, 0.05, 0.16, '#1d2233'), 0, 1.46, 0.14);
      add(g, box(0.44, 0.06, 0.3, '#1d2233'), 0, 1.15, 0.0);  // duty belt
      add(g, box(0.06, 0.08, 0.04, '#f2cf6d'), -0.17, 1.0, 0.15);
    } else if (hat === 'beanie') {
      add(g, cyl(0.2, 0.21, 0.18, hatColor, { seg: 8 }), 0, 1.46, 0);
      add(g, sph(0.08, hatColor), 0, 1.6, 0);
    } else if (hat === 'cap') {
      add(g, cyl(0.2, 0.2, 0.1, hatColor, { seg: 8 }), 0, 1.47, 0);
      add(g, box(0.3, 0.04, 0.16, hatColor), 0, 1.45, 0.16);
    }
    // hair
    if (!hat && !police) add(g, box(0.3, 0.08, 0.28, '#4a3b2f'), 0, 1.44, -0.02);

    if (scene) scene.add(g);
    this.anim = 'stand';
    this.phase = Math.random() * 6.28;
    this.t = this.phase;
    this.speed = 0;
    this.armsUp = 0;
    this.cuffed = false;
    this.carry = null;
    this.bodyY = 0;
  }

  setAnim(a) { this.anim = a; }
  setCarry(mesh) {
    if (this.carry === mesh) return;
    if (this.carry) this.group.remove(this.carry);
    this.carry = mesh;
    if (mesh) { mesh.position.set(0, 1.15, 0.34); this.group.add(mesh); }
  }

  update(dt, t) {
    this.t += dt;
    const sp = this.speed;
    let legSwing = 0, armSwing = 0, armZ = 0.06, armX = 0, lean = 0, bob = 0, crouch = 0;
    if (this.anim === 'walk' || this.anim === 'run') {
      const rate = this.anim === 'run' ? 9.5 : 6.2;
      const amp = this.anim === 'run' ? 0.75 : 0.45;
      const ph = Math.sin(this.t * rate);
      legSwing = ph * amp;
      armSwing = -ph * amp * 0.9;
      bob = Math.abs(Math.cos(this.t * rate)) * (this.anim === 'run' ? 0.07 : 0.035);
      lean = this.anim === 'run' ? -0.16 : 0;
    } else if (this.anim === 'handsUp') {
      armZ = 2.55; armX = 0.15;
    } else if (this.anim === 'carry') {
      armX = -1.25; armZ = 0.1;
      legSwing = Math.sin(this.t * 9) * 0.35;
    } else if (this.anim === 'cuffed') {
      armX = 0.75; armZ = 0.05;
    } else if (this.anim === 'sit') {
      crouch = 0.22; legSwing = 0.9;
      this.legL.rotation.x = 1.2; this.legR.rotation.x = 1.2;
    } else if (this.anim === 'lie') {
      // handled by caller rotating the group
    }
    if (this.anim !== 'sit') {
      this.legL.rotation.x = legSwing;
      this.legR.rotation.x = -legSwing;
    }
    this.armL.rotation.x = armX + armSwing;
    this.armR.rotation.x = armX - armSwing;
    this.armL.rotation.z = armZ;
    this.armR.rotation.z = -armZ;
    this.torso.rotation.x = lean;
    this.group.position.y = this.bodyY + bob;
    if (crouch) this.group.position.y = this.bodyY - 0.18;
  }
}

export function makeSack(scene) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), new THREE.MeshLambertMaterial({ color: '#d9c49a' }));
  m.scale.set(1, 1.15, 0.8);
  m.castShadow = true;
  const d = signPlate('$', 0.34, 0.34, { bg: '#d9c49a', fg: '#3a2b1a', border: '#d9c49a', borderW: 0, w: 32, h: 32, font: 'bold 26px "Courier New", monospace' });
  d.position.set(0, 0.02, 0.16);
  m.add(d);
  const tie = cyl(0.07, 0.09, 0.12, '#b99a6a', { seg: 6 });
  tie.position.y = 0.36;
  m.add(tie);
  if (scene) scene.add(m);
  return m;
}