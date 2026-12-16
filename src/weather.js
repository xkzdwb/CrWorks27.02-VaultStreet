// Day / dusk / night lighting, rain and puddles.
import * as THREE from 'three';
import { clamp, lerp, rng } from './util.js';

const PHASES = {
  day: {
    bg: '#dfe7ef', sun: '#fff2cf', sunI: 1.05, amb: '#dbe4ee', ambI: 1.15,
    hemiSky: '#cfe7f5', hemiGround: '#c8a97f', hemiI: 0.45,
    sunPos: [-16, 34, 18], night: 0,
  },
  dusk: {
    bg: '#e9c6b4', sun: '#f4a184', sunI: 1.2, amb: '#c0aede', ambI: 0.5,
    hemiSky: '#f4a184', hemiGround: '#645089', hemiI: 0.28,
    sunPos: [-26, 12, 22], night: 0.42,
  },
  night: {
    bg: '#1d2233', sun: '#82c1e0', sunI: 0.3, amb: '#42355f', ambI: 0.55,
    hemiSky: '#2c3346', hemiGround: '#1d2233', hemiI: 0.3,
    sunPos: [18, 30, -20], night: 1,
  },
};

export class Weather {
  constructor(scene, renderer, world) {
    this.scene = scene;
    this.renderer = renderer;
    this.world = world;
    this.phase = 'day';
    this.rain = false;
    this.rainT = 0;
    this.night = 0;
    this.cur = {
      bg: new THREE.Color(PHASES.day.bg),
      sun: new THREE.Color(PHASES.day.sun),
      amb: new THREE.Color(PHASES.day.amb),
      hemiSky: new THREE.Color(PHASES.day.hemiSky),
      hemiGround: new THREE.Color(PHASES.day.hemiGround),
      sunI: PHASES.day.sunI, ambI: PHASES.day.ambI, hemiI: PHASES.day.hemiI,
      sunPos: new THREE.Vector3(...PHASES.day.sunPos),
    };
    scene.background = this.cur.bg.clone();

    this.ambient = new THREE.AmbientLight(this.cur.amb, this.cur.ambI);
    this.hemi = new THREE.HemisphereLight(this.cur.hemiSky, this.cur.hemiGround, this.cur.hemiI);
    this.sun = new THREE.DirectionalLight(this.cur.sun, this.cur.sunI);
    this.sun.position.set(...PHASES.day.sunPos);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -38;
    this.sun.shadow.camera.right = 38;
    this.sun.shadow.camera.top = 32;
    this.sun.shadow.camera.bottom = -32;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 110;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.02;
    scene.add(this.ambient, this.hemi, this.sun);
    this.sun.target.position.set(0, 0, 0);
    scene.add(this.sun.target);

    // puddles
    this.puddleMat = new THREE.MeshBasicMaterial({ color: '#b4e0ef', transparent: true, opacity: 0, depthWrite: false });
    this.puddleShine = new THREE.MeshBasicMaterial({ color: '#f4f6f9', transparent: true, opacity: 0, depthWrite: false });
    for (const p of world.puddleSpots) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(p.r, 10), this.puddleMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(p.x, 0.185, p.z);
      m.scale.set(1, 0.62, 1);
      scene.add(m);
      const s = new THREE.Mesh(new THREE.CircleGeometry(p.r * 0.55, 8), this.puddleShine);
      s.rotation.x = -Math.PI / 2;
      s.position.set(p.x - 0.25, 0.187, p.z - 0.15);
      s.scale.set(1, 0.5, 1);
      scene.add(s);
    }

    // rain
    const N = 900;
    this.rainPos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      this.rainPos[i * 3] = (Math.random() - 0.5) * 72;
      this.rainPos[i * 3 + 1] = Math.random() * 22;
      this.rainPos[i * 3 + 2] = (Math.random() - 0.5) * 62;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    this.rainMat = new THREE.PointsMaterial({ color: '#b4e0ef', size: 0.16, transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true });
    this.rainMesh = new THREE.Points(geo, this.rainMat);
    this.rainMesh.frustumCulled = false;
    scene.add(this.rainMesh);
  }

  setPhase(p) {
    if (!PHASES[p]) return;
    this.phase = p;
  }

  setRain(on) { this.rain = on; }

  update(dt, t) {
    const tgt = PHASES[this.phase];
    const k = Math.min(1, dt * 1.6);
    this.cur.bg.lerp(new THREE.Color(tgt.bg), k);
    this.cur.sun.lerp(new THREE.Color(tgt.sun), k);
    this.cur.amb.lerp(new THREE.Color(tgt.amb), k);
    this.cur.hemiSky.lerp(new THREE.Color(tgt.hemiSky), k);
    this.cur.hemiGround.lerp(new THREE.Color(tgt.hemiGround), k);
    this.cur.sunI = lerp(this.cur.sunI, tgt.sunI, k);
    this.cur.ambI = lerp(this.cur.ambI, tgt.ambI, k);
    this.cur.hemiI = lerp(this.cur.hemiI, tgt.hemiI, k);
    this.cur.sunPos.lerp(new THREE.Vector3(...tgt.sunPos), k);
    this.night = lerp(this.night, tgt.night, k);

    this.scene.background.copy(this.cur.bg);
    this.ambient.color.copy(this.cur.amb);
    this.ambient.intensity = this.cur.ambI;
    this.hemi.color.copy(this.cur.hemiSky);
    this.hemi.groundColor.copy(this.cur.hemiGround);
    this.hemi.intensity = this.cur.hemiI;
    this.sun.color.copy(this.cur.sun);
    this.sun.intensity = this.cur.sunI;
    this.sun.position.copy(this.cur.sunPos);

    // lamps come on with the dark
    const lampGlow = clamp(this.night * 1.25, 0, 1);
    for (const l of this.world.lamps) {
      if (l.light) l.light.intensity = lampGlow * (9 + Math.sin(t * 7 + l.group.position.x) * 0.6);
    }
    this.world.lampPoolMat.opacity = lampGlow * 0.55;

    // rain fade + fall
    this.rainT = lerp(this.rainT, this.rain ? 1 : 0, Math.min(1, dt * 2.2));
    this.rainMat.opacity = this.rainT * 0.7;
    this.puddleMat.opacity = this.rainT * 0.55;
    this.puddleShine.opacity = this.rainT * (0.16 + this.night * 0.26);
    if (this.rainT > 0.01) {
      const pos = this.rainMesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - dt * 24;
        if (y < 0) y += 22;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
    }
  }
}
