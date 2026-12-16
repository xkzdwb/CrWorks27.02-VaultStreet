// renderer, pixel-art post pipeline, orthographic camera rig
import * as THREE from 'three';
import { PAL_HEX, INK } from './config.js';

THREE.ColorManagement.enabled = false;

const hexRgb = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
};
const srgbToLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
function linToOklab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

const VERT = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene;
uniform sampler2D tDepth;
uniform vec2 uRes;
uniform float uNear;
uniform float uFar;
uniform vec3 uPal[64];
uniform vec3 uPalRGB[64];
uniform vec3 uInk;
uniform float uOutline;
uniform float uDither;
uniform sampler2D tBayer;

vec3 srgbToLin(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}
vec3 linToOklab(vec3 c) {
  float l = 0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b;
  float m = 0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b;
  float s = 0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b;
  l = pow(max(l, 0.0), 1.0 / 3.0);
  m = pow(max(m, 0.0), 1.0 / 3.0);
  s = pow(max(s, 0.0), 1.0 / 3.0);
  return vec3(
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
  );
}
float bayer(vec2 p) {
  vec2 cell = floor(p);
  return texture2D(tBayer, (mod(cell, 4.0) + 0.5) / 4.0).r - 0.5;
}
float viewDist(vec2 uv) {
  float d = texture2D(tDepth, uv).x;
  return uNear + d * (uFar - uNear);
}

void main() {
  vec2 px = 1.0 / uRes;
  vec3 col = texture2D(tScene, vUv).rgb;
  float d0 = viewDist(vUv);
  float e = 0.0;
  if (d0 < uFar - 0.5) {
    float d1 = viewDist(vUv + vec2(px.x, 0.0));
    float d2 = viewDist(vUv - vec2(px.x, 0.0));
    float d3 = viewDist(vUv + vec2(0.0, px.y));
    float d4 = viewDist(vUv - vec2(0.0, px.y));
    float dd = max(max(abs(d0 - d1), abs(d0 - d2)), max(abs(d0 - d3), abs(d0 - d4)));
    e = smoothstep(0.22, 0.5, dd);
  }
  // OKLab palette snap
  vec3 lab = linToOklab(srgbToLin(col));
  lab += bayer(floor(vUv * uRes)) * uDither;
  float best = 1e9;
  vec3 outv = col;
  for (int i = 0; i < 64; i++) {
    vec3 dd = lab - uPal[i];
    float dist = dot(dd, dd);
    if (dist < best) { best = dist; outv = uPalRGB[i]; }
  }
  col = mix(outv, uInk, e * uOutline);
  gl_FragColor = vec4(col, 1.0);
}`;

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 260);

    this.pixelSize = 3;
    this.raw = false;
    this.pixelArt = true;
    this.dither = false;
    this.outlines = true;

    // camera rig
    this.yaw = THREE.MathUtils.degToRad(46);
    this.pitch = THREE.MathUtils.degToRad(33);
    this.viewSize = 62;
    this.target = new THREE.Vector3(0, 0.6, 0);
    this.zoomTarget = 62;
    this._fit = true;

    this._makeTargets();
    this._makePost();
    this._resize();
    this.resetView();
    new ResizeObserver(() => this._resize()).observe(canvas.parentElement);
    window.addEventListener('resize', () => this._resize());
  }

  _makeTargets() {
    const depth = new THREE.DepthTexture(4, 4);
    depth.type = THREE.UnsignedIntType;
    this.rt = new THREE.WebGLRenderTarget(4, 4, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      depthTexture: depth,
      colorSpace: THREE.NoColorSpace,
    });
  }

  _makePost() {
    const lab = [], rgb = [];
    for (const hex of PAL_HEX) {
      const c = hexRgb(hex);
      const l = linToOklab(c.map(srgbToLin));
      lab.push(new THREE.Vector3(l[0], l[1], l[2]));
      rgb.push(new THREE.Vector3(c[0], c[1], c[2]));
    }
    const ink = hexRgb(INK);
    // 4x4 ordered-dither table
    const bayerVals = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const data = new Uint8Array(16 * 4);
    for (let i = 0; i < 16; i++) {
      const v = Math.round(bayerVals[i] / 15 * 255);
      data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v;
      data[i * 4 + 3] = 255;
    }
    const bayerTex = new THREE.DataTexture(data, 4, 4, THREE.RGBAFormat);
    bayerTex.magFilter = THREE.NearestFilter;
    bayerTex.minFilter = THREE.NearestFilter;
    bayerTex.needsUpdate = true;
    this.postMat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        tScene: { value: this.rt.texture },
        tDepth: { value: this.rt.depthTexture },
        uRes: { value: new THREE.Vector2(4, 4) },
        uNear: { value: this.camera.near },
        uFar: { value: this.camera.far },
        uPal: { value: lab },
        uPalRGB: { value: rgb },
        uInk: { value: new THREE.Vector3(ink[0], ink[1], ink[2]) },
        uOutline: { value: 0.9 },
        uDither: { value: 0.0 },
        tBayer: { value: bayerTex },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.postScene = new THREE.Scene();
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat);
    quad.frustumCulled = false;
    this.postScene.add(quad);
  }

  _resize() {
    const el = this.canvas.parentElement;
    const w = Math.max(2, el.clientWidth), h = Math.max(2, el.clientHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.cssW = w; this.cssH = h;
    const rw = Math.max(2, Math.floor(w / this.pixelSize));
    const rh = Math.max(2, Math.floor(h / this.pixelSize));
    this.rt.setSize(rw, rh);
    this.postMat.uniforms.uRes.value.set(rw, rh);
    this.rw = rw; this.rh = rh;
    if (this._fit) { this.viewSize = this.zoomTarget = this.fitViewSize(); }
  }

  fitViewSize() {
    const a = Math.max(0.2, (this.cssW || 1) / Math.max(1, this.cssH || 1));
    return THREE.MathUtils.clamp(78 / a, 62, 190);
  }

  setPixelSize(n) {
    this.pixelSize = n;
    this._resize();
  }

  orbit(dx, dy) {
    this.yaw -= dx * 0.006;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.0035, THREE.MathUtils.degToRad(18), THREE.MathUtils.degToRad(58));
  }
  turn(dir) {
    this.yaw += dir * Math.PI / 4;
  }
  zoom(delta) {
    this._fit = false;
    this.zoomTarget = THREE.MathUtils.clamp(this.zoomTarget * (1 + delta), 26, 220);
  }
  resetView() {
    this.yaw = THREE.MathUtils.degToRad(46);
    this.pitch = THREE.MathUtils.degToRad(33);
    this._fit = true;
    this.zoomTarget = this.fitViewSize();
  }

  _aim(dt) {
    this.viewSize = this.viewSize + (this.zoomTarget - this.viewSize) * (1 - Math.exp(-8 * dt));
    const a = this.canvas.parentElement ? this.cssW / Math.max(1, this.cssH) : 1;
    const halfH = this.viewSize / 2, halfW = halfH * a;
    const cam = this.camera;
    cam.left = -halfW; cam.right = halfW; cam.top = halfH; cam.bottom = -halfH;
    const D = 120;
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const pos = new THREE.Vector3(
      this.target.x + Math.sin(this.yaw) * cp * D,
      this.target.y + sp * D,
      this.target.z + Math.cos(this.yaw) * cp * D,
    );
    // whole-pixel snapping: shift the camera along its right/up axes in render-pixel steps
    if (!this.raw) {
      cam.position.copy(pos);
      cam.lookAt(this.target);
      cam.updateMatrixWorld();
      const wpp = this.viewSize / this.rh;
      const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      const snap = (axis) => {
        const v = cam.position.dot(axis);
        cam.position.addScaledVector(axis, Math.round(v / wpp) * wpp - v);
      };
      snap(right); snap(up);
    } else {
      cam.position.copy(pos);
    }
    cam.lookAt(this.target);
    cam.updateProjectionMatrix();
  }

  render(dt) {
    this._aim(dt);
    if (this.raw) {
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
      return;
    }
    this.renderer.setRenderTarget(this.rt);
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    const step = this.viewSize / Math.max(1, this.rh);
    const edge = 1 - THREE.MathUtils.smoothstep(step, 0.30, 0.55);
    this.postMat.uniforms.uOutline.value = this.outlines ? 0.92 * edge : 0.0;
    this.postMat.uniforms.uDither.value = this.dither ? 0.035 : 0.0;
    this.postMat.uniforms.tScene.value = this.rt.texture;
    this.postMat.uniforms.tDepth.value = this.rt.depthTexture;
    this.renderer.render(this.postScene, this.postCam);
  }
}
