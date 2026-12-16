// Vault Street — scene assembly and frame loop.
import * as THREE from 'three';
import { Stage } from './core.js';
import { buildWorld } from './world.js';
import { buildBank } from './bank.js';
import { buildTown } from './town.js';
import { Traffic, Crowd } from './traffic.js';
import { Story } from './story.js';
import { Weather } from './weather.js';
import { UI } from './ui.js';

const canvas = document.getElementById('scene');
const stage = new Stage(canvas);
const scene = stage.scene;

const world = buildWorld(scene);
const bank = buildBank(scene);
const town = buildTown(scene);
const traffic = new Traffic(scene, world);
const crowd = new Crowd(scene, world);
const story = new Story(scene, world, bank, town, traffic);
const weather = new Weather(scene, stage.renderer, world);
const ui = new UI({ story, weather, stage });

// civilian traffic, kept clear of the heist cars' parking spots
const OUTER = ['#b9c7d8', '#d9c36a', '#9db3a1', '#c98b6b', '#8f9bb3', '#d6d2c4'];
[6, 34, 66, 98, 120].forEach((s, i) => {
  const car = traffic.spawn(i % 2 ? 'van' : 'sedan', OUTER[i], { cruise: 4.2 + (i % 3) * 0.5 });
  traffic.attach(car, 'outer', s, car.cruise);
});
[[18, '#c7b28c'], [58, '#9aa9c4'], [102, '#b7a58f']].forEach(([s, col], i) => {
  const car = traffic.spawn('sedan', col, { cruise: 4.0 + i * 0.4 });
  traffic.attach(car, 'inner', s, car.cruise);
});

// -------- pointer / camera --------
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const pointers = new Map();
let dragging = false, moved = 0, lastX = 0, lastY = 0, pinchDist = 0;

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) { dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY; }
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    dragging = false;
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchDist > 0) stage.zoom((pinchDist - d) / 260);
    pinchDist = d;
    return;
  }
  if (!dragging) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  lastX = e.clientX; lastY = e.clientY;
  moved += Math.abs(dx) + Math.abs(dy);
  if (moved > 4) stage.orbit(dx, dy);
});
const endPointer = (e) => {
  pointers.delete(e.pointerId);
  if (pointers.size === 0) {
    if (dragging && moved <= 5) clickAt(e.clientX, e.clientY);
    dragging = false;
  }
};
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  stage.zoom(Math.sign(e.deltaY) * 0.07);
}, { passive: false });

function clickAt(x, y) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, stage.camera);
  const hit = raycaster.intersectObject(bank.group, true);
  if (hit.length) story.startHeist();
}

// -------- loop --------
let last = performance.now();
let t = 0;
function frame(now) {
  // shortcut: debug time multiplier for headless checks, upgrade to a real clock if ever exposed to users
  const dt = Math.min(0.05, (now - last) / 1000) * (window.__speed || 1);
  last = now;
  if (!ui.paused) {
    t += dt;
    story.update(dt, t);
    traffic.update(dt, t, crowd.people);
    crowd.update(dt, t);
    town.update(dt, t, weather.night > 0.5, story.alarm, traffic.sirenOn);
    weather.update(dt, t);
    ui.tick(dt);
  }
  stage.render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// expose a little state for debugging / headless checks
window.__vault = { stage, story, traffic, weather, ui, bank, town, crowd, world };