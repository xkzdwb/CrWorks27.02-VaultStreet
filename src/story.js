// The heist loop: robbers, alarm, chase, roadblock, tow and bail.
import * as THREE from 'three';
import { Person, makeSack } from './actors.js';
import { clamp, lerp, rng, signPlate } from './util.js';
import { TIME, SPOT } from './config.js';

const C = {
  robberA: { skin: '#c58a5e', shirt: '#f2ead8', pants: '#3a4568', mask: true, hat: 'beanie', hatColor: '#b23440' },
  robberB: { skin: '#e0a878', shirt: '#f2ead8', pants: '#26262e', mask: true, hat: 'beanie', hatColor: '#2c5687' },
  teller: { skin: '#e6b892', shirt: '#f2ead8', pants: '#3a4568', vest: '#57ab98' },
  teller2: { skin: '#8d5a3b', shirt: '#f2ead8', pants: '#3a4568', vest: '#57ab98' },
  teller3: { skin: '#f4a184', shirt: '#f2ead8', pants: '#3a4568', vest: '#57ab98' },
  manager: { skin: '#e0a878', shirt: '#b4e0ef', pants: '#2c3346', vest: '#2c3346' },
  customer1: { skin: '#e6b892', shirt: '#b98b56', pants: '#4a3b2f' },
  customer2: { skin: '#8d5a3b', shirt: '#8f79b5', pants: '#3a4568' },
  customer3: { skin: '#e0a878', shirt: '#3f8d80', pants: '#26262e' },
  cop: { skin: '#e0a878', shirt: '#1f3d63', pants: '#1f3d63', police: true },
};

const logTime = (mins) => {
  const h = Math.floor(mins / 60) % 24;
  const m = Math.floor(mins % 60);
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
};

export class Story {
  constructor(scene, world, bank, town, traffic) {
    this.scene = scene;
    this.world = world;
    this.bank = bank;
    this.town = town;
    this.traffic = traffic;

    this.time = 0;
    this.clockMins = 9 * 60 + 12;
    this.phase = 'idle';
    this.phaseT = 0;
    this.autoT = 0;
    this.heists = 0;
    this.arrests = 0;
    this.loot = 0;
    this.logs = [];
    this.events = [];
    this.movers = [];
    this.banknotes = [];
    this.alarm = false;
    this.lidMode = 'Auto';
    this.autoEnabled = true;
    this.lidT = 0;
    this.vaultT = 0;
    this.lidWanted = 0;
    this.vaultWanted = 0;
    this.robbersInside = false;
    this.stage = 'idle';

    this.buildActors();
    this.buildCars();
    this.resetToIdle();

    this.log('A quiet morning on Vault Street.');
    this.log('Car 21 and Car 22 sit in the lot. Nothing to do.');
  }

  buildActors() {
    const mk = (opts, x, z, y = 0.16) => {
      const p = new Person({ ...opts, scene: this.scene });
      p.bodyY = y;
      p.group.position.set(x, y, z);
      return p;
    };
    const a = this.bank.anchors;
    this.robbers = [
      mk(C.robberA, -12.6, 17.6, 0.16),
      mk(C.robberB, -13.4, 17.3, 0.16),
    ];
    this.staff = [
      mk(C.teller, a.staff[0].x, a.staff[0].z, 0.35),
      mk(C.teller2, a.staff[1].x, a.staff[1].z, 0.35),
      mk(C.teller3, a.staff[2].x, a.staff[2].z, 0.35),
      mk(C.manager, a.managerSeat.x, a.managerSeat.z, 0.35),
    ];
    this.staff.forEach((p) => { p.setAnim('stand'); p.group.rotation.y = Math.PI; });
    this.customers = [
      mk(C.customer1, a.queue[0].x, a.queue[0].z, 0.35),
      mk(C.customer2, a.queue[1].x, a.queue[1].z, 0.35),
      mk(C.customer3, -0.8, 8.9, 0.35),
    ];
    this.customers.forEach((p) => { p.group.rotation.y = Math.PI; });
    this.officers = [];
    for (let i = 0; i < 4; i++) {
      const p = mk(C.cop, -8.2 + i * 0.75, -19.3, 0.16);
      p.group.rotation.y = 0.2;
      this.officers.push(p);
    }
  }

  buildCars() {
    const tr = this.traffic;
    this.sedan = tr.spawn('sedan', '#8a5a3c', { x: -13.5, z: 19.9, angle: 0, name: 'Brown sedan' });
    tr.park(this.sedan, -13.5, 19.9, 0);
    this.car21 = tr.spawn('cruiser', '#f2ead8', { x: -18.67, z: -22.7, angle: -Math.PI / 2, name: 'Car 21' });
    tr.park(this.car21, -18.67, -22.7, -Math.PI / 2);
    this.car22 = tr.spawn('cruiser', '#f2ead8', { x: -15.33, z: -22.7, angle: -Math.PI / 2, name: 'Car 22' });
    tr.park(this.car22, -15.33, -22.7, -Math.PI / 2);
    this.tow = tr.spawn('van', '#e0b54c', { x: -12.4, z: -18.8, angle: Math.PI, name: 'Tow truck' });
    tr.park(this.tow, -12.4, -18.8, Math.PI);
    // a little hook on the tow truck
    const hook = new THREE.Group();
    hook.position.set(-1.7, 0.7, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 0.12), new THREE.MeshLambertMaterial({ color: '#4a5364' }));
    arm.rotation.z = -0.4;
    hook.add(arm);
    this.tow.obj.group.add(hook);
    this.towGroup = hook;
  }

  resetToIdle() {
    this.phase = 'idle';
    this.phaseT = 0;
    this.getOutDone = false;
    this.cuffed = false;
    this.robbersInside = false;
    this.lidWanted = 0;
    this.vaultWanted = 0;
    this.alarm = false;
    this.autoT = 0;
    this.traffic.setSiren(false);
  }

  log(text) {
    this.logs.unshift({ t: logTime(this.clockMins), text });
    if (this.logs.length > 9) this.logs.pop();
  }

  at(delay, fn) { this.events.push({ at: this.time + delay, fn }); }

  startHeist() {
    if (this.phase !== 'idle') return false;
    this.phase = 'crossing';
    this.phaseT = 0;
    this.heists++;
    this.stage = 'Two customers';
    this.log('Two customers cross from the bay. They are not customers.');
    const route = [
      { x: -12.6, z: 17.6 }, { x: -9.3, z: 18.2 }, { x: -9.2, z: 12.2 },
      { x: -7.4, z: 11.64 }, { x: -3.0, z: 11.5 }, { x: -3.0, z: 10.55 },
    ];
    let done = 0;
    this.robbers.forEach((p, i) => {
      const pts = route.map((q) => ({ x: q.x + (i ? 0.35 : -0.35), z: q.z }));
      this.move(p, pts, 2.1, () => {
        p.bodyY = 0.35;
        p.group.position.y = 0.35;
        this.move(p, [{ x: -3.0, z: 10.2 }, { x: -3.2, z: 8.9 }, { x: -3.6, z: 7.9 }], 1.5, () => {
          done++;
          if (done === 2) this.beginHoldUp();
        });
      });
    });
    return true;
  }

  beginHoldUp() {
    this.phase = 'inside';
    this.phaseT = 0;
    this.robbersInside = true;
    this.lidWanted = 1;
    this.stage = 'Robbery';
    this.log('The gang are inside. The roof comes off — Auto mode.');
    this.at(0.4, () => {
      [...this.staff, ...this.customers].forEach((p) => p.setAnim('handsUp'));
      this.log('Hands up. The tellers know the drill.');
    });
    this.at(1.6, () => {
      const b = this.robbers[1];
      this.move(b, [
        { x: 0.9, z: 7.6 }, { x: 2.0, z: 7.3 }, { x: 2.0, z: 6.0 },
        { x: 0.6, z: 5.95 }, { x: -4.2, z: 5.9 }, { x: -5.55, z: 5.55 },
      ], 1.45);
    });
    this.at(5.2, () => {
      this.vaultWanted = 1;
      this.log('Vault door rolling back on its track.');
    });
    this.at(7.6, () => {
      this.alarm = true;
      this.log('A teller trips the alarm. The bell will not shut up.');
      this.at(0.4, () => this.pushPolice());
    });
  }

  pushPolice() {
    this.stage = 'Alarm';
    this.log('Station beacon turns. Four officers to the cruisers.');
    const cars = [this.car21, this.car22, this.car21, this.car22];
    this.officers.forEach((p, i) => {
      const bay = i < 2 ? this.car21 : this.car22;
      const tx = bay.x + (i % 2 ? 0.8 : -0.8), tz = bay.z - 0.6;
      this.move(p, [
        { x: p.group.position.x, z: p.group.position.z },
        { x: -14.6, z: -19.1 }, { x: -17.2, z: -19.6 }, { x: tx, z: tz },
      ], 3.1, () => { p.group.visible = false; });
    });
    this.at(2.6, () => {
      this.traffic.setSiren(true);
      // Car 21 out of the lot, round the block to the bank
      this.traffic.script(this.car21, [
        { x: -18.67, z: -20.4 }, { x: -17.4, z: -19.0 }, { x: -16.4, z: -17.6 }, { x: -17.8, z: -16.8 },
      ], 4.4, { merge: 'outer' });
      this.at(1.6, () => { if (this.car21.mode === 'lane') { this.car21.cruise = 12; this.car21.speed = 9; } });
      // Car 22 the other way, across both lanes of Main St
      this.traffic.script(this.car22, [
        { x: -15.33, z: -20.4 }, { x: -15.4, z: -19.0 }, { x: -14.2, z: -17.6 },
        { x: -10.0, z: -15.4 }, { x: -5.0, z: -14.9 }, { x: 0.2, z: -15.0 }, { x: 2.6, z: -15.6 },
      ], 4.8, {
        onDone: (c) => { this.traffic.park(c, 2.6, -15.6, 0.55); c.blockLane = true; this.log('Car 22 slews across Main St. Roadblock.'); },
      });
    });
    this.at(9.4, () => this.escape());
  }

  escape() {
    this.phase = 'escape';
    this.phaseT = 0;
    this.stage = 'Escape';
    const sacks = this.robbers.map(() => makeSack(this.scene));
    this.robbers.forEach((p, i) => { p.setCarry(sacks[i]); });
    this.log('Out with the sacks. The bags are lighter than they look.');
    const back = [
      { x: -3.2, z: 8.6 }, { x: -3.0, z: 10.4 }, { x: -3.0, z: 11.4 },
      { x: -6.5, z: 11.6 }, { x: -9.2, z: 12.2 }, { x: -9.2, z: 18.4 },
      { x: -10.6, z: 19.1 }, { x: -12.4, z: 19.4 },
    ];
    let done = 0;
    this.robbers.forEach((p, i) => {
      this.move(p, back.map((q) => ({ x: q.x + (i ? 0.35 : -0.35), z: q.z })), 3.4, () => {
        p.group.visible = false;
        p.setCarry(null);
        done++;
        if (done === 2) this.goSedan();
      });
    });
    this.lidWanted = 0;
    this.vaultWanted = 0;
  }

  goSedan() {
    this.robbersInside = false;
    this.log('The brown sedan pulls out. Banknotes in the slipstream.');
    this.traffic.script(this.sedan, [
      { x: -12.3, z: 19.4 }, { x: -10.4, z: 18.2 }, { x: -8.6, z: 17.2 }, { x: -7.2, z: 16.8 },
    ], 5.4, { merge: 'outer' });
    this.at(2.2, () => {
      if (this.sedan.mode === 'lane') { this.sedan.cruise = 9.2; this.sedan.speed = 8; }
    });
    this.escapeT = 0;
    this.hornT = 0;
  }

  update(dt, t) {
    this.time += dt;
    this.phaseT += dt;
    this.clockMins += dt * 0.45;

    // scheduled beats
    for (let i = this.events.length - 1; i >= 0; i--) {
      if (this.time >= this.events[i].at) {
        const e = this.events.splice(i, 1)[0];
        e.fn();
      }
    }

    // walking actors
    for (let i = this.movers.length - 1; i >= 0; i--) {
      const m = this.movers[i];
      const nxt = m.pts[m.i + 1];
      if (!nxt) { this.movers.splice(i, 1); continue; }
      const p = m.p;
      const dx = nxt.x - p.group.position.x;
      const dz = nxt.z - p.group.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.1) {
        m.i++;
        if (m.i >= m.pts.length - 1) {
          p.setAnim(m.endAnim || 'stand');
          this.movers.splice(i, 1);
          if (m.onDone) m.onDone();
        }
        continue;
      }
      const step = Math.min(m.speed * dt, dist);
      p.group.position.x += (dx / dist) * step;
      p.group.position.z += (dz / dist) * step;
      p.group.rotation.y = Math.atan2(dx, dz);
      p.setAnim(m.anim || 'walk');
      p.speed = m.speed;
    }

    // phase work
    if (this.phase === 'escape') {
      this.escapeT += dt;
      this.hornT += dt;
      if (this.sedan.mode === 'lane') this.emitNotes(dt);
      if (this.sedan.mode === 'lane' && this.sedan.x < 10.5 && this.sedan.z < -12 && this.escapeT > 6) {
        this.toRoadblock();
      }
    }
    if (this.phase === 'idle' && this.time > 4 && this.autoEnabled) {
      this.autoT += dt;
      if (this.autoT > TIME.heistAuto) this.startHeist();
    }
    if (this.phase === 'bail') {
      // sedan drives itself back to the bay
    }

    // lid + vault easing
    const lidTarget = this.lidMode === 'On' ? 1 : this.lidMode === 'Off' ? 0 : this.lidWanted;
    this.lidT = lerp(this.lidT, lidTarget, Math.min(1, dt * 1.6));
    this.bank.setLid(this.lidT);
    this.vaultT = lerp(this.vaultT, this.vaultWanted, Math.min(1, dt * 2.4));
    this.bank.setVault(this.vaultT);

    // alarm lamp + bell
    if (this.alarm) {
      this.bank.alarmLamp.material = new THREE.MeshBasicMaterial({ color: Math.sin(t * 12) > 0 ? '#ff6b5e' : '#7a2a30' });
      const arm = this.world.bell.getObjectByName('bellArm');
      if (arm) arm.rotation.z = Math.sin(t * 14) * 0.45;
    }

    // towed sedan follows the tow truck
    if (this.sedan.mode === 'towed') {
      const a = this.tow.angle;
      this.sedan.x = this.tow.x - Math.cos(a) * 3.5;
      this.sedan.z = this.tow.z + Math.sin(a) * 3.5;
      this.sedan.angle = a;
      this.sedan.obj.group.position.set(this.sedan.x, 0.02, this.sedan.z);
      this.sedan.obj.group.rotation.y = a;
    }

    // everyone's pose
    for (const p of [...this.robbers, ...this.staff, ...this.customers, ...this.officers]) {
      p.update(dt, t);
    }

    // banknote particles
    for (let i = this.banknotes.length - 1; i >= 0; i--) {
      const n = this.banknotes[i];
      n.life -= dt;
      n.mesh.position.x += n.vx * dt;
      n.mesh.position.y += n.vy * dt;
      n.mesh.position.z += n.vz * dt;
      n.vy -= 2.4 * dt;
      n.mesh.rotation.x += dt * 7;
      n.mesh.rotation.z += dt * 5;
      if (n.life <= 0) { this.scene.remove(n.mesh); this.banknotes.splice(i, 1); }
    }
  }

  emitNotes(dt) {
    this.hornT += dt;
    if (this.hornT < 0.14) return;
    this.hornT = 0;
    if (this.banknotes.length > 34) return;
    const a = this.sedan.angle;
    const bx = this.sedan.x - Math.cos(a) * 1.9;
    const bz = this.sedan.z + Math.sin(a) * 1.9;
    const g = new THREE.PlaneGeometry(0.22, 0.12);
    const m = new THREE.MeshBasicMaterial({ color: Math.random() < 0.5 ? '#96c563' : '#d5dae2', side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(bx, 0.7, bz);
    mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    this.scene.add(mesh);
    this.banknotes.push({
      mesh, life: 1.8 + Math.random(),
      vx: -Math.cos(a) * 1.2 + (Math.random() - 0.5) * 2.2,
      vy: 1.2 + Math.random() * 1.6,
      vz: Math.sin(a) * 1.2 + (Math.random() - 0.5) * 2.2,
    });
  }

  toRoadblock() {
    this.phase = 'roadblock';
    this.phaseT = 0;
    this.stage = 'Roadblock';
    this.log('Roadblock ahead. The sedan stops.');
    this.traffic.script(this.sedan, [
      { x: this.sedan.x, z: this.sedan.z }, { x: 7.4, z: -16.8 }, { x: 6.2, z: -16.8 },
    ], 3.2, { onDone: () => this.at(0.5, () => this.getOut()) });
  }

  getOut() {
    if (this.getOutDone) return;
    this.getOutDone = true;
    this.log('Hands up. Then one of them bolts for the park.');
    this.robbers.forEach((p) => {
      p.group.visible = true;
      p.setCarry(null);
      p.setAnim('handsUp');
      p.group.position.set(6.6, 0.16, -15.6);
      p.bodyY = 0.16;
      p.group.rotation.y = -Math.PI / 2;
    });
    this.robbers[0].group.position.set(7.2, 0.16, -15.2);
    // the runner
    this.at(1.4, () => {
      const r = this.robbers[1];
      const cop = this.officers[3];
      cop.group.visible = true;
      cop.group.position.set(8.8, 0.16, -16.0);
      this.move(cop, [{ x: 8, z: -15 }, { x: 2, z: -12.5 }, { x: -4, z: -8.2 }, { x: -9.4, z: -1.2 }, { x: -12.2, z: 4.2 }], 4.2);
      this.move(r, [{ x: 4.5, z: -14.6 }, { x: 0.5, z: -12.0 }, { x: -4.2, z: -8.6 }, { x: -8.8, z: -2.4 }, { x: -11.8, z: 3.9 }], 3.9, () => {
        r.setAnim('lie');
        r.group.rotation.z = Math.PI / 2;
        r.group.position.y = 0.18;
        this.log('Flying tackle by the fountain. The sack goes flying.');
        this.at(0.35, () => {
          cop.group.position.set(-11.6, 0.16, 4.1);
          cop.group.rotation.y = -0.9;
          this.at(1.2, () => this.cuffThem());
        });
      });
    });
    this.at(8.2, () => this.cuffThem());
  }

  cuffThem() {
    if (this.phase !== 'roadblock' || this.cuffed) return;
    this.cuffed = true;
    this.arrests++;
    this.loot = Math.round(1200 + Math.random() * 800);
    this.alarm = false;
    this.traffic.setSiren(false);
    this.log(`Two arrests. Loot recovered $${this.loot}.`);
    this.robbers[0].setAnim('cuffed');
    this.robbers[1].setAnim('cuffed');
    this.robbers[1].group.rotation.z = 0;
    this.robbers[1].group.position.y = 0.16;
    this.robbers[1].group.position.set(-11.6, 0.16, 3.9);
    this.at(1.6, () => this.walkToCar());
  }

  walkToCar() {
    this.phase = 'arrest';
    const r = this.robbers[0];
    this.move(r, [{ x: 7.2, z: -15.2 }, { x: 4.2, z: -16.0 }, { x: 3.4, z: -16.0 }], 2.2, () => { r.group.visible = false; });
    this.robbers[1].group.visible = false;
    // officers back to the cars
    this.officers[2].group.visible = true;
    this.officers[2].group.position.set(-11.4, 0.16, 4.1);
    this.move(this.officers[2], [{ x: -8, z: -2 }, { x: -2, z: -10 }, { x: 4, z: -14.8 }, { x: 8.6, z: -16.0 }], 3.4, () => { this.officers[2].group.visible = false; });
    this.at(2.4, () => {
      this.traffic.script(this.car22, [
        { x: this.car22.x, z: this.car22.z }, { x: 1.0, z: -15.2 }, { x: -6, z: -15.3 }, { x: -14.8, z: -16.6 }, { x: -16.2, z: -18.4 }, { x: -15.33, z: -20.4 }, { x: -15.33, z: -21.6 },
      ], 4.2, {
        onDone: (c) => {
          this.traffic.park(c, -15.33, -21.6, Math.PI / 2);
          c.blockLane = false;
          this.robbers.forEach((p) => { p.group.visible = false; });
          this.log('Car 22 returns the pair to the station.');
        },
      });
      // loot carried back through the bank's back door
      this.carryLoot();
    });
    this.at(6, () => this.startTow());
  }

  carryLoot() {
    const sacks = [makeSack(this.scene), makeSack(this.scene)];
    const cops = [this.officers[0], this.officers[1]];
    cops.forEach((p, i) => {
      p.group.visible = true;
      p.bodyY = 0.16;
      p.group.position.set(3.2 + i * 0.6, 0.16, 2.6);
      p.setCarry(sacks[i]);
      this.move(p, [
        { x: 2.6, z: 3.0 }, { x: 1.8, z: 3.8 }, { x: 1.2, z: 4.6 }, { x: 1.2, z: 5.2 },
      ], 1.5, () => { p.group.visible = false; p.setCarry(null); });
    });
    this.at(4, () => this.log('Loot carried back in through the bank\'s back door.'));
  }

  startTow() {
    this.phase = 'tow';
    this.log('The tow truck hooks up the sedan.');
    this.sendCruiserHome();
    this.traffic.script(this.tow, [
      { x: -12.4, z: -18.8 }, { x: -8, z: -17.4 }, { x: -2, z: -16.9 }, { x: 3, z: -16.9 },
      { x: 6.8, z: -16.8 }, { x: 8.6, z: -16.8 },
    ], 4.6, {
      onDone: () => {
        this.sedan.mode = 'towed';
        this.log('Sedan on the hook. Off to the impound bay.');
        this.traffic.script(this.tow, [
          { x: 8.6, z: -16.8 }, { x: 2, z: -16.9 }, { x: -6, z: -16.8 }, { x: -13, z: -16.6 },
          { x: -16.2, z: -17.4 }, { x: -16.2, z: -19.6 }, { x: -15.6, z: -21.2 }, { x: -15.3, z: -22.6 },
        ], 4.4, {
          onDone: () => {
            this.sedan.mode = 'idle';
            this.traffic.park(this.sedan, -15.3, -23.4, Math.PI / 2);
            this.traffic.park(this.tow, -18.6, -21.8, Math.PI / 2);
            this.log('Sedan in the impound bay. Paperwork o\'clock.');
            this.at(4, () => this.bail());
          },
        });
      },
    });
  }

  sendCruiserHome() {
    const tr = this.traffic, path = tr.paths.outer, dir = tr.dir.outer, L = path.length;
    const car = this.car21;
    if (car.mode !== 'lane') return;
    const s0 = path.nearest(car.x, car.z);
    const s1 = path.nearest(-17.4, -18.9);
    const delta = ((s1 - s0) * dir % L + L) % L;
    const pts = [{ x: car.x, z: car.z }];
    for (let d = 4; d < delta; d += 3.5) {
      const p = path.at(s0 + dir * d, dir);
      pts.push({ x: p.x, z: p.z });
    }
    pts.push({ x: -17.4, z: -18.9 }, { x: -18.6, z: -20.4 }, { x: -18.67, z: -22.7 });
    tr.script(car, pts, 5.2, { onDone: (c) => tr.park(c, -18.67, -22.7, -Math.PI / 2) });
  }

  bail() {
    this.phase = 'bail';
    this.stage = 'Bail';
    this.log('Later: the gang make bail and head back to the bay.');
    this.traffic.script(this.sedan, [
      { x: -15.3, z: -22.8 }, { x: -16.2, z: -20.2 }, { x: -18.2, z: -17.4 }, { x: -21.6, z: -16.2 },
      { x: -24.6, z: -13.4 }, { x: -25.4, z: -6 }, { x: -25.4, z: 8 }, { x: -23.4, z: 13.4 },
      { x: -20.4, z: 16.2 }, { x: -17.2, z: 17.2 }, { x: -14.6, z: 18.6 }, { x: -13.5, z: 19.9 },
    ], 5.4, {
      onDone: (c) => {
        this.traffic.park(c, -13.5, 19.9, 0);
        this.log('Back in the bay like nothing happened.');
        this.resetToIdle();
      },
    });
  }

  move(p, pts, speed, onDone, anim = 'walk', endAnim = 'stand') {
    this.movers.push({ p, pts, i: 0, speed, onDone, anim, endAnim });
  }

  // ---- UI state
  statusText() {
    switch (this.phase) {
      case 'idle': return this.autoT > TIME.heistAuto - 6 ? 'Something is about to happen' : 'All quiet';
      case 'crossing': return 'Two customers';
      case 'inside': return 'Robbery in progress';
      case 'escape': return 'Getaway';
      case 'roadblock': return 'Roadblock on Main St';
      case 'arrest': return 'Under arrest';
      case 'tow': return 'Impound';
      case 'bail': return 'Out on bail';
      default: return 'All quiet';
    }
  }

  uiState() {
    const car21 = this.phase === 'idle' ? 'In the lot' : this.phase === 'bail' ? 'In the lot' : 'Responding';
    const car22 = this.phase === 'roadblock' ? 'Roadblock' : this.phase === 'idle' ? 'In the lot' : 'Responding';
    const sedan = this.phase === 'idle' ? 'Parked' : this.phase === 'tow' ? 'Being towed' : this.phase === 'bail' ? 'Out on bail' : 'Moving';
    return {
      heists: this.heists,
      arrests: this.arrests,
      loot: this.loot,
      clock: logTime(this.clockMins),
      status: this.statusText(),
      phase: this.phase,
      units: [
        { name: 'Car 21', state: car21, color: '#b4e0ef' },
        { name: 'Car 22', state: car22, color: '#b4e0ef' },
        { name: 'Brown sedan', state: sedan, color: '#d4ac7c' },
        { name: 'ACORN SAVINGS', state: this.robbersInside ? 'Robbery' : this.alarm ? 'Alarm' : 'Open', color: '#96c563' },
      ],
      logs: this.logs,
      lidMode: this.lidMode,
    };
  }

  setLidMode(mode) {
    this.lidMode = mode;
    this.log(`Bank roof: ${mode}.`);
  }
}
