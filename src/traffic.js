// Lane traffic, scripted drives and sidewalk crowds.
import * as THREE from 'three';
import { LoopPath, clamp, damp, lerp, rng } from './util.js';
import { Car, Person } from './actors.js';
import { LAY } from './config.js';

const TAU = Math.PI * 2;
const wrap = (v, L) => ((v % L) + L) % L;
function turnTo(a, b, maxStep) {
  let d = ((b - a + Math.PI * 3) % TAU) - Math.PI;
  if (Math.abs(d) <= maxStep) return b;
  return a + Math.sign(d) * maxStep;
}

export class Traffic {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.paths = {
      inner: world.loops.inner,   // clockwise
      outer: world.loops.outer,   // counter-clockwise
    };
    this.dir = { inner: 1, outer: -1 };
    this.cars = [];
    this.crosses = world.cross.map((c) => ({
      x: c.x, z: c.z,
      s: {
        inner: world.loops.inner.nearest(c.x, c.z),
        outer: world.loops.outer.nearest(c.x, c.z),
      },
    }));
    this.sirenOn = false;
    this.sirenT = 0;
  }

  spawn(kind, color, opts = {}) {
    const obj = new Car(kind, color, this.scene);
    const car = {
      obj, kind, color,
      x: opts.x ?? 0, z: opts.z ?? 0, angle: opts.angle ?? 0,
      speed: 0, cruise: opts.cruise ?? 5,
      mode: 'idle', lane: opts.lane ?? 'outer', s: opts.s ?? 0,
      offset: 0, offsetTarget: 0, pull: 0, gaveUp: 0, sirenWait: 0,
      route: null, ri: 0, scriptSpeed: 0, onDone: null, merge: null,
      waitT: 0,
      isCruiser: kind === 'cruiser', name: opts.name || '',
    };
    this.cars.push(car);
    this.place(car);
    return car;
  }

  place(car) {
    car.obj.group.position.set(car.x, 0.02, car.z);
    car.obj.group.rotation.y = car.angle;
    car.obj.speed = car.speed;
  }

  park(car, x, z, angle) {
    car.mode = 'idle'; car.x = x; car.z = z; car.angle = angle; car.speed = 0;
    this.place(car);
  }

  attach(car, lane, s, speed) {
    car.mode = 'lane'; car.lane = lane; car.s = wrap(s, this.paths[lane].length);
    car.speed = speed ?? car.cruise; car.route = null; car.onDone = null; car.merge = null;
  }

  script(car, pts, speed, opts = {}) {
    car.mode = 'script';
    car.waitT = 0;
    car.route = pts.map((p) => ({ x: p.x, z: p.z }));
    car.ri = 0;
    car.scriptSpeed = speed;
    car.speed = 0;
    car.onDone = opts.onDone || null;
    car.merge = opts.merge || null;
    // snap heading to the first leg
    if (pts.length > 1) car.angle = Math.atan2(-(pts[1].z - pts[0].z), pts[1].x - pts[0].x);
    this.place(car);
  }

  laneCars(lane) {
    return this.cars.filter((c) => c.mode === 'lane' && c.lane === lane);
  }

  laneClearAt(lane, s, radius = 7) {
    const L = this.paths[lane].length;
    for (const c of this.cars) {
      if (c.mode !== 'lane' || c.lane !== lane) continue;
      const d = Math.min(wrap(c.s - s, L), wrap(s - c.s, L));
      if (d < radius) return false;
    }
    return true;
  }

  setSiren(on) {
    this.sirenOn = on;
    if (on) this.sirenT = 0;
    for (const c of this.cars) if (c.isCruiser) c.obj.siren = on;
  }

  update(dt, t, peds = []) {
    if (this.sirenOn) this.sirenT += dt;
    const lanes = ['inner', 'outer'];
    for (const lane of lanes) {
      const path = this.paths[lane];
      const L = path.length;
      const dir = this.dir[lane];
      const list = this.laneCars(lane);
      for (const car of list) {
        // ---- speed targets: follow the car ahead
        let target = car.cruise;
        let nearestGap = Infinity;
        for (const other of this.cars) {
          if (other === car) continue;
          let gap = Infinity;
          if (other.mode === 'lane' && other.lane === lane) gap = wrap((other.s - car.s) * dir, L);
          else if (other.mode === 'script') {
            const dx = other.x - car.x, dz = other.z - car.z;
            const dist = Math.hypot(dx, dz);
            const hx = Math.cos(car.angle), hz = -Math.sin(car.angle);
            if (dist < 9 && (dx * hx + dz * hz) > dist * 0.45) gap = dist;
          } else if (other.blockLane) {
            const dx = other.x - car.x, dz = other.z - car.z;
            const dist = Math.hypot(dx, dz);
            const hx = Math.cos(car.angle), hz = -Math.sin(car.angle);
            if (dist < 9 && (dx * hx + dz * hz) > dist * 0.45) gap = dist;
          }
          if (gap > 0.01 && gap < nearestGap) nearestGap = gap;
        }
        if (nearestGap < 7) target = Math.min(target, Math.max(0, (nearestGap - 2.4) * 1.9));
        // ---- yield to people on a zebra ahead
        for (const cr of this.crosses) {
          const ds = wrap((cr.s[lane] - car.s) * dir, L);
          if (ds < 9 && ds > 0.5) {
            const busy = peds.some((p) => Math.abs(p.x - cr.x) < 2.2 && Math.abs(p.z - cr.z) < 4.2);
            if (busy) target = Math.min(target, Math.max(0, (ds - 3.2) * 2.0));
          }
        }
        // ---- sirens: civilians pull over, then give up
        if (car.isCruiser) {
          car.offsetTarget = nearestGap < 8 ? -1.35 : 0;   // swing out over the line to pass
          if (this.sirenOn) target = Math.max(target, car.cruise);
        } else if (this.sirenOn) {
          car.sirenWait += dt;
          if (car.sirenWait < 7.5) {
            car.offsetTarget = (dir > 0 ? -0.95 : 0.95);
            target = Math.min(target, 1.4);
          } else {
            car.gaveUp = 1;
            car.offsetTarget = 0;
          }
        } else {
          car.sirenWait = 0; car.gaveUp = 0; car.offsetTarget = 0;
        }
        // ---- accelerate / brake
        const accel = target < car.speed ? 9.5 : 2.6;
        car.speed = car.speed + clamp(target - car.speed, -accel * dt, accel * dt);
        car.s += dir * car.speed * dt;
        car.s = wrap(car.s, L);
        car.offset = lerp(car.offset, car.offsetTarget, Math.min(1, dt * 1.8));

        const p = path.at(car.s, dir);
        const rx = -p.tz, rz = p.tx;
        car.x = p.x + rx * car.offset;
        car.z = p.z + rz * car.offset;
        car.angle = p.angle;
        car.obj.speed = car.speed;
      }
    }

    // ---- scripted cars
    for (const car of this.cars) {
      if (car.mode !== 'script') continue;
      const L = this.paths[car.lane].length;
      const nxt = car.route[car.ri + 1];
      if (!nxt) {
        car.waitT += dt;
        // a story car must not deadlock behind a busy lane; after a short wait it merges and traffic brakes for it
        if (car.merge && (car.waitT > 2.5 || this.laneClearAt(car.merge, this.paths[car.merge].nearest(car.x, car.z), 6.5))) {
          const lane = car.merge;
          const s = this.paths[lane].nearest(car.x, car.z);
          const done = car.onDone;
          this.attach(car, lane, s, Math.max(3.2, car.scriptSpeed));
          if (done) done(car);
          continue;
        }
        if (!car.merge) {
          car.speed = 0;
          const done = car.onDone;
          car.onDone = null;
          car.mode = 'idle';
          if (done) done(car);
        }
        continue;
      }
      let dx = nxt.x - car.x, dz = nxt.z - car.z;
      let dist = Math.hypot(dx, dz);
      if (dist < 0.18) {
        car.ri++;
        if (car.ri >= car.route.length - 1) {
          // last point reached next frame
        }
        continue;
      }
      const want = Math.atan2(-dz, dx);
      car.angle = turnTo(car.angle, want, dt * 4.2);
      // slow down for tight turns
      const align = Math.abs(((want - car.angle + Math.PI * 3) % TAU) - Math.PI);
      const spd = car.scriptSpeed * (align > 0.8 ? 0.45 : 1);
      car.speed = spd;
      const step = Math.min(spd * dt, dist);
      car.x += (dx / dist) * step;
      car.z += (dz / dist) * step;
      car.obj.speed = spd;
    }

    for (const car of this.cars) {
      car.obj.group.position.set(car.x, 0.02, car.z);
      car.obj.group.rotation.y = car.angle;
      car.obj.update(dt);
    }
  }
}

// ---------------------------------------------------------------- crowd
function loopPoints(path, step = 3) {
  const pts = [];
  for (let s = 0; s < path.length; s += step) {
    const p = path.at(s);
    pts.push({ x: p.x, z: p.z });
  }
  return pts;
}

const SHIRTS = ['#5c8a6a', '#3a76a8', '#b98b56', '#8f79b5', '#c8434c', '#3f8d80', '#d4ac7c', '#6d7f92'];
const SKINS = ['#e6b892', '#c58a5e', '#8d5a3b', '#f4a184', '#e0a878'];

export class Crowd {
  constructor(scene, world) {
    this.scene = scene;
    this.people = [];
    const outer = loopPoints(world.loops.outerWalk, 3.4);
    const inner = loopPoints(world.loops.innerWalk, 3.8);
    // four strollers on the outer pavement, two on the inner one
    for (let i = 0; i < 4; i++) {
      this.addWalker(outer, 1, 0.9 + Math.random() * 0.35, '#f2ead8');
    }
    for (let i = 0; i < 2; i++) this.addWalker(inner, -1, 0.85 + Math.random() * 0.3, '#d5dae2');
    // two people who keep crossing the zebra by the bank
    for (let i = 0; i < 2; i++) {
      const p = this.addWalker([{ x: -9.2, z: 19.0 }, { x: -9.2, z: 12.2 }], i ? -1 : 1, 1.0);
      p.crosser = true;
    }
  }

  addWalker(route, dir, speed, noColor) {
    const person = new Person({
      skin: SKINS[Math.floor(Math.random() * SKINS.length)],
      shirt: SHIRTS[Math.floor(Math.random() * SHIRTS.length)],
      pants: Math.random() < 0.5 ? '#3a4568' : '#4a3b2f',
      scene: this.scene,
    });
    const w = {
      person, route, dir, speed,
      seg: Math.floor(Math.random() * Math.max(1, route.length - 1)),
      t: Math.random() * 100,
      wait: Math.random() * 3,
      x: route[0].x, z: route[0].z,
      crosser: false,
    };
    person.group.position.set(w.x, 0.16, w.z);
    this.people.push(w);
    return w;
  }

  update(dt, t) {
    for (const w of this.people) {
      w.t += dt;
      const p = w.person;
      if (w.wait > 0) {
        w.wait -= dt;
        p.setAnim('stand');
        p.speed = 0;
        p.update(dt, t);
        continue;
      }
      const a = w.route[w.seg];
      const b = w.route[w.seg + w.dir];
      if (!b) {
        // bounce on a two-point route, loop otherwise
        if (w.route.length === 2) { w.dir *= -1; w.wait = 2 + Math.random() * 4; continue; }
        w.seg = 0; w.dir = 1; continue;
      }
      let dx = b.x - w.x, dz = b.z - w.z;
      let dist = Math.hypot(dx, dz);
      if (dist < 0.12) {
        w.seg += w.dir;
        if (w.seg <= 0 || w.seg >= w.route.length - 1) {
          if (w.route.length === 2) { w.seg = 0; w.dir = 1; w.wait = 2 + Math.random() * 4; }
          else if (w.seg >= w.route.length - 1) { w.seg = 0; w.dir = 1; }
          else { w.dir = 1; w.seg = 0; }
        }
        if (Math.random() < 0.25) w.wait = 1 + Math.random() * 2.5;
        continue;
      }
      const spd = w.speed;
      const step = Math.min(spd * dt, dist);
      w.x += (dx / dist) * step;
      w.z += (dz / dist) * step;
      p.group.position.set(w.x, 0.16, w.z);
      p.group.rotation.y = Math.atan2(dx, dz);
      p.setAnim('walk');
      p.speed = spd;
      p.update(dt, t);
    }
  }
}
