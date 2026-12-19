// Piezas para construir los mundos con el aspecto de la skill: materiales de dos tonos (shade.ts twoTone) con
// texturas pintadas a mano (paint.ts), formas sencillas y facetadas que la tinta (ink.ts) contornea bien.
// Reglas de la skill: árboles de verde cálido (nunca verde azulado), nada a menos de ~2 m de la cámara,
// arbustos reconocibles, uniones pintadas oscuras.
import * as THREE from 'three';
import { LFB, twoTone, untone } from '../skill/shade';
import { LOOK } from '../skill/lights';
import { ctex, facadeHD, jit, rep, rng, roofHD, waterFar, waterNear } from '../skill/paint';
import { NOINK } from '../skill/ink';

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** módulo siempre positivo (semillas negativas) */
export const md = (a: number, n: number) => ((Math.round(a) % n) + n) % n;
export const hh = (i: number, s = 0) => {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const mats = new Map<string, THREE.Material>();
/** material de dos tonos compartido por clave */
export const lam = (key: string, make: () => THREE.MeshLambertMaterialParameters) => {
  let m = mats.get(key);
  if (!m) {
    m = twoTone(new THREE.MeshLambertMaterial(make()));
    mats.set(key, m);
  }
  return m as THREE.MeshLambertMaterial;
};
export const col = (hex: string, flat = false) => lam('c' + hex + flat, () => ({ color: hex, flatShading: flat }));
/** material sin luz (ventanas encendidas, bombillas, estrellas) */
export const glow = (hex: string) => {
  let m = mats.get('g' + hex);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: hex });
    mats.set('g' + hex, m);
  }
  return m as THREE.MeshBasicMaterial;
};

export const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], cast = true) => {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
};
export const caja = (R: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, yaw = 0) => {
  const m = mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y + h / 2, z);
  m.rotation.y = yaw;
  R.add(m);
  return m;
};

// ------------------------------------------------------------ texturas propias (mismo estilo que paint.ts)
const U = (r: () => number, a: number, b: number) => a + (b - a) * r();
const blot = (g: CanvasRenderingContext2D, x: number, y: number, rad: number, c: string, a: number) => {
  const gr = g.createRadialGradient(x, y, 0, x, y, rad);
  gr.addColorStop(0, `rgba(${c},${a})`);
  gr.addColorStop(1, `rgba(${c},0)`);
  g.fillStyle = gr;
  g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
};
/** suelo pintado genérico: color base + manchas suaves amplias + motas */
export const sueloTex = (key: string, base: string, manchas: string[], motas: string[], n = 220) =>
  ctex('suelo_' + key, 1024, 1024, (g, r) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < n; i++) {
      const c = new THREE.Color(manchas[i % manchas.length]);
      blot(g, U(r, 0, 1024), U(r, 0, 1024), U(r, 40, 160), `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`, U(r, 0.12, 0.3));
    }
    for (let i = 0; i < n * 6; i++) {
      g.fillStyle = motas[i % motas.length];
      g.globalAlpha = U(r, 0.25, 0.6);
      g.beginPath();
      g.ellipse(U(r, 0, 1024), U(r, 0, 1024), U(r, 1.5, 5), U(r, 1, 3), U(r, 0, 3), 0, 6.3);
      g.fill();
    }
    g.globalAlpha = 1;
  });
export const ARENA = () => sueloTex('arena', '#e8cf9a', ['#f3dcaa', '#d9bb82', '#efd6a2'], ['#c9a76e', '#fff0c8', '#b8945e']);
export const TIERRA = () => sueloTex('tierra', '#b48d62', ['#a27c55', '#c49e72', '#8f6e4c'], ['#7a5a3c', '#d8b88e', '#6b4e34']);
export const NIEVE = () => sueloTex('nieve', '#f4f6fb', ['#ffffff', '#e3e8f4', '#eef1f8'], ['#dfe5f2', '#ffffff'], 140);
export const LUNA = () => sueloTex('luna', '#a9a6b0', ['#97949f', '#bab7c0', '#8a8792'], ['#6f6c78', '#cfccd4'], 260);
export const ASFALTO = () =>
  ctex('asfalto', 1024, 1024, (g, r) => {
    g.fillStyle = '#5d5f6b';
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 160; i++) blot(g, U(r, 0, 1024), U(r, 0, 1024), U(r, 30, 120), r() < 0.5 ? '40,42,52' : '110,112,124', U(r, 0.08, 0.2));
    for (let i = 0; i < 3000; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(30,30,40,0.35)' : 'rgba(150,150,165,0.3)';
      g.fillRect(U(r, 0, 1024), U(r, 0, 1024), 2, 2);
    }
  });
export const ACERA = () =>
  ctex('acera', 512, 512, (g, r) => {
    g.fillStyle = '#c9c3b8';
    g.fillRect(0, 0, 512, 512);
    const s = 128;
    for (let y = 0; y < 512; y += s)
      for (let x = 0; x < 512; x += s) {
        g.fillStyle = jit(r, '#cdc7bc', 0.05);
        g.fillRect(x + 2, y + 2, s - 4, s - 4);
      }
    g.fillStyle = 'rgba(60,50,50,0.45)';
    for (let k = 0; k <= 512; k += s) {
      g.fillRect(k - 1, 0, 2, 512);
      g.fillRect(0, k - 1, 512, 2);
    }
  });
export const SUELO_MADERA = () =>
  ctex('sueloMadera', 1024, 1024, (g, r) => {
    const n = 8;
    const h = 1024 / n;
    for (let i = 0; i < n; i++) {
      let x = -U(r, 0, 300);
      while (x < 1024) {
        const w = U(r, 260, 520);
        g.fillStyle = jit(r, '#b07a4a', 0.1, 4);
        g.fillRect(x, i * h, w, h);
        for (let k = 0; k < 5; k++) {
          g.strokeStyle = 'rgba(90,55,30,0.18)';
          g.lineWidth = 1.5;
          g.beginPath();
          const yy = i * h + U(r, 8, h - 8);
          g.moveTo(x + 6, yy);
          g.bezierCurveTo(x + w * 0.3, yy + U(r, -6, 6), x + w * 0.7, yy + U(r, -6, 6), x + w - 6, yy);
          g.stroke();
        }
        g.fillStyle = 'rgba(60,35,20,0.55)';
        g.fillRect(x, i * h, 3, h);
        x += w;
      }
      g.fillStyle = 'rgba(60,35,20,0.6)';
      g.fillRect(0, i * h, 1024, 3);
    }
  });
export const PARED_INTERIOR = (base: string) =>
  ctex('paredInt' + base, 1024, 1024, (g, r) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 60; i++) blot(g, U(r, 0, 1024), U(r, 0, 1024), U(r, 60, 200), r() < 0.5 ? '255,255,255' : '120,90,70', U(r, 0.04, 0.08));
    g.fillStyle = 'rgba(70,50,40,0.25)';
    g.fillRect(0, 980, 1024, 44);
  });

// ------------------------------------------------------------ edificios
export interface OpcCasa {
  pared: string;
  contra: string;
  tejado: string;
  ladrillo?: boolean;
  madera?: boolean;
  pizarra?: boolean;
  /** ventanas encendidas de noche */
  luces?: boolean;
}
/** casa de caricatura: 4 fachadas pintadas, tejado a dos aguas con alero y chimenea */
export function casa(R: THREE.Object3D, x: number, z: number, yaw: number, w: number, d: number, h: number, o: OpcCasa, key: string) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  const fF = facadeHD(`${key}F${w}x${h}`, w, h, { wall: o.pared, shutter: o.contra, door: true, timber: o.madera, brick: o.ladrillo });
  const fL = facadeHD(`${key}L${d}x${h}`, d, h, { wall: o.pared, shutter: o.contra, timber: o.madera, brick: o.ladrillo });
  const mF = lam('fac' + key + 'F', () => ({ map: fF }));
  const mL = lam('fac' + key + 'L', () => ({ map: fL }));
  const top = col('#5a4a44');
  const body = mesh(new THREE.BoxGeometry(w, h, d), [mL, mL, top, top, mF, mF]);
  body.position.y = h / 2;
  g.add(body);
  // tejado: dos faldones con alero
  const rise = Math.min(w, d) * 0.42;
  const over = 0.35;
  const half = d / 2 + over;
  const slope = Math.hypot(half, rise);
  const rt = roofHD(o.tejado, o.pizarra);
  const rm = lam('roof' + o.tejado + key, () => ({ map: rep(rt, (w + 2 * over) / 3, slope / 3) }));
  for (const s of [-1, 1]) {
    const p = mesh(new THREE.BoxGeometry(w + 2 * over, 0.14, slope), rm);
    p.position.set(0, h + rise / 2, (s * half) / 2);
    p.rotation.x = s * Math.atan2(rise, half);
    g.add(p);
  }
  // hastiales
  const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rise)]);
  for (const s of [-1, 1]) {
    const gm = mesh(new THREE.ShapeGeometry(tri), mL);
    gm.position.set((s * w) / 2, h, 0);
    gm.rotation.y = s * Math.PI / 2;
    g.add(gm);
    const back = mesh(new THREE.ShapeGeometry(tri), mL);
    back.position.set((s * w) / 2 - s * 0.01, h, 0);
    back.rotation.y = -s * Math.PI / 2;
    g.add(back);
  }
  // chimenea
  const ch = mesh(new THREE.BoxGeometry(0.6, 1.4, 0.6), col('#a2543c'));
  ch.position.set(w * 0.25, h + rise * 0.8, -d * 0.15);
  g.add(ch);
  if (o.luces) {
    // ventanas encendidas (de noche): paneles cálidos delante de la fachada
    const floors = Math.max(1, Math.floor(h / 2.8));
    const nWin = Math.max(1, Math.floor(w / 2.2));
    for (let fl = 0; fl < floors; fl++)
      for (let k = 0; k < nWin; k++) {
        if (hh(k + fl * 7, key.length) < 0.35) continue;
        const wx = -w / 2 + (w / nWin) * (k + 0.5);
        const wy = h - (h / floors) * (fl + 0.5);
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.75), glow('#ffcf7a'));
        pane.position.set(wx, wy, d / 2 + 0.02);
        g.add(pane);
      }
  }
  R.add(g);
  return g;
}

// ------------------------------------------------------------ vegetación y rocas
const HOJAS = ['#5f9e35', '#6aa83b', '#4f8c2e', '#78b244'];
/** árbol de copa redonda facetada (verde cálido) */
export function arbol(R: THREE.Object3D, x: number, z: number, h: number, seed: number, hojas = HOJAS) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const tr = mesh(new THREE.CylinderGeometry(0.12 * h * 0.3, 0.18 * h * 0.3, h * 0.55, 7), col('#7a5236', true));
  tr.position.y = h * 0.27;
  g.add(tr);
  const n = 3 + Math.floor(hh(seed, 1) * 2);
  for (let k = 0; k < n; k++) {
    const r = h * (0.26 + hh(seed, k + 2) * 0.12);
    const c = mesh(new THREE.IcosahedronGeometry(r, 0), col(hojas[md(seed + k, hojas.length)], true));
    const a = (k / n) * Math.PI * 2 + hh(seed, 9);
    c.position.set(Math.cos(a) * h * 0.16, h * (0.62 + hh(seed, k + 5) * 0.2), Math.sin(a) * h * 0.16);
    c.rotation.set(hh(seed, k) * 3, hh(seed, k + 1) * 3, 0);
    g.add(c);
  }
  R.add(g);
  return g;
}
/** pino: conos apilados */
export function pino(R: THREE.Object3D, x: number, z: number, h: number, seed: number, nevado = false) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const tr = mesh(new THREE.CylinderGeometry(0.1 * h * 0.2, 0.14 * h * 0.2, h * 0.3, 6), col('#6b4630', true));
  tr.position.y = h * 0.15;
  g.add(tr);
  const verde = ['#3f7d3a', '#4a8a3e', '#386f34'][md(seed, 3)];
  for (let k = 0; k < 3; k++) {
    const r = h * (0.36 - k * 0.09);
    const c = mesh(new THREE.ConeGeometry(r, h * 0.42, 8), col(nevado && k === 2 ? '#eef2f8' : verde, true));
    c.position.y = h * (0.38 + k * 0.2);
    c.rotation.y = hh(seed, k) * 3;
    g.add(c);
  }
  R.add(g);
  return g;
}
export function arbusto(R: THREE.Object3D, x: number, z: number, s: number, seed: number) {
  for (let k = 0; k < 3; k++) {
    const c = mesh(new THREE.IcosahedronGeometry(s * (0.45 + hh(seed, k) * 0.25), 0), col(HOJAS[md(seed + k, 4)], true));
    c.position.set(x + (k - 1) * s * 0.45, s * 0.35, z + hh(seed, k + 3) * s * 0.3);
    R.add(c);
  }
}
export function roca(R: THREE.Object3D, x: number, z: number, s: number, seed: number, color = '#8d8794') {
  const m = mesh(new THREE.DodecahedronGeometry(s, 0), col(color, true));
  m.position.set(x, s * 0.35, z);
  m.scale.set(1, 0.6 + hh(seed, 1) * 0.4, 0.8 + hh(seed, 2) * 0.4);
  m.rotation.set(hh(seed, 3) * 3, hh(seed, 4) * 3, 0);
  R.add(m);
  return m;
}
export function palmera(R: THREE.Object3D, x: number, z: number, h: number, seed: number) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const lean = (hh(seed, 1) - 0.5) * 0.4;
  for (let k = 0; k < 6; k++) {
    const s = mesh(new THREE.CylinderGeometry(0.16 - k * 0.012, 0.2 - k * 0.012, h / 6, 7), col(k % 2 ? '#a27a4e' : '#8e6942', true));
    s.position.set(lean * k * 0.35, (h / 6) * (k + 0.5), 0);
    g.add(s);
  }
  const hojaGeo = new THREE.ConeGeometry(0.35, h * 0.55, 4).rotateX(Math.PI / 2).translate(0, 0, h * 0.27);
  for (let k = 0; k < 7; k++) {
    const f = mesh(hojaGeo, col(k % 2 ? '#4f9a3a' : '#5eac42', true));
    f.position.set(lean * 6 * 0.35, h, 0);
    f.rotation.set(0.55, (k / 7) * Math.PI * 2, 0);
    f.scale.set(1, 0.25, 1);
    g.add(f);
  }
  R.add(g);
}

// ------------------------------------------------------------ mobiliario urbano
export function farola(R: THREE.Object3D, x: number, z: number, encendida: boolean) {
  const p = mesh(new THREE.CylinderGeometry(0.06, 0.09, 4, 8), col('#2f3442'));
  p.position.set(x, 2, z);
  R.add(p);
  const b = mesh(new THREE.BoxGeometry(0.42, 0.5, 0.42), encendida ? glow('#ffe39a') : col('#e8e2c8'));
  b.position.set(x, 4.1, z);
  R.add(b);
  const c = mesh(new THREE.ConeGeometry(0.42, 0.3, 4), col('#2f3442'));
  c.position.set(x, 4.5, z);
  c.rotation.y = Math.PI / 4;
  R.add(c);
}
export function valla(R: THREE.Object3D, x0: number, z0: number, x1: number, z1: number, color = '#f2ead8') {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(2, Math.round(len / 1.2));
  const yaw = Math.atan2(x1 - x0, z1 - z0);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), col(color));
    p.position.set(x0 + (x1 - x0) * t, 0.5, z0 + (z1 - z0) * t);
    R.add(p);
  }
  for (const y of [0.4, 0.8]) {
    const r = mesh(new THREE.BoxGeometry(0.06, 0.1, len), col(color));
    r.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    r.rotation.y = yaw;
    R.add(r);
  }
}
export function banco(R: THREE.Object3D, x: number, z: number, yaw: number) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  const m = col('#9a6436');
  for (const y of [0.45]) {
    const s = mesh(new THREE.BoxGeometry(1.8, 0.08, 0.5), m);
    s.position.y = y;
    g.add(s);
  }
  const bk = mesh(new THREE.BoxGeometry(1.8, 0.45, 0.07), m);
  bk.position.set(0, 0.75, -0.24);
  g.add(bk);
  for (const sx of [-0.8, 0.8]) {
    const l = mesh(new THREE.BoxGeometry(0.08, 0.45, 0.45), col('#2f3442'));
    l.position.set(sx, 0.22, 0);
    g.add(l);
  }
  R.add(g);
}

/** plano de suelo con textura repetida (una baldosa = tile metros) */
export function suelo(R: THREE.Object3D, tex: THREE.Texture, size: number, tile: number, x = 0, z = 0, y = 0, tint = '#ffffff') {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), lam(`suelo${tex.uuid}${tile}${tint}`, () => ({ map: rep(tex, size / tile, size / tile), color: tint })));
  m.position.set(x, y, z);
  m.receiveShadow = true;
  R.add(m);
  return m;
}
/** franja (camino, carretera, acera) sobre el suelo */
export function franja(R: THREE.Object3D, tex: THREE.Texture, w: number, len: number, tile: number, x: number, z: number, yaw: number, y = 0.01) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len).rotateX(-Math.PI / 2), lam(`franja${tex.uuid}${w}${len}${tile}`, () => ({ map: rep(tex, w / tile, len / tile) })));
  m.position.set(x, y, z);
  m.rotation.y = yaw;
  m.receiveShadow = true;
  R.add(m);
  return m;
}

export { rng };

// ------------------------------------------------------------ agua de la skill (puente/world.ts: WATER_DECL/WATER_COL)
// Color por ángulo de depresión de la mirada (cerca turquesa → lejos azul profundo) + marcas pintadas que se mueven
// (crestas, valles y destellos de waterNear/waterFar). Los colores se ponen por luz en cada cuadro (ponerAgua).
const WATER_DECL = `#include <common>
varying vec3 vWP;
uniform vec3 wNearC, wMidC, wFarC, wCrest, wTrough, wGlint, wShade;
uniform sampler2D wNearTex, wFarTex;
uniform float wTime;`;
const WATER_COL = `
  vec3 wV = vWP - cameraPosition;
  float wd = length(wV);
  float wDep = asin(clamp(-wV.y / wd, 0.0, 1.0));
  float wf = 1.0 - smoothstep(0.0, 0.42, wDep);
  vec3 wc = mix(mix(wNearC, wMidC, smoothstep(0.0, 0.55, wf)), wFarC, smoothstep(0.55, 1.0, wf));
  vec2 wp = vWP.xz + vec2(0.35 * wTime, 0.12 * wTime);
  vec4 mk = mix(texture2D(wNearTex, wp / 8.0), texture2D(wFarTex, wp / 40.0 + 0.37), smoothstep(25.0, 90.0, wd));
  wc = mix(wc, wTrough, mk.g * 0.6);
  wc = mix(wc, wCrest, mk.r * 0.7);
  wc = mix(wc, wGlint, mk.b * (0.3 + 0.5 * wf));
  diffuseColor.rgb = wc;`;
export const AGUA = {
  wNearC: { value: new THREE.Color() }, wMidC: { value: new THREE.Color() }, wFarC: { value: new THREE.Color() },
  wCrest: { value: new THREE.Color() }, wTrough: { value: new THREE.Color() }, wGlint: { value: new THREE.Color() },
  wShade: { value: new THREE.Vector3(0.5, 0.56, 0.72) }, wNearTex: { value: null as THREE.Texture | null },
  wFarTex: { value: null as THREE.Texture | null }, wTime: { value: 0 },
};
let aguaMat: THREE.MeshLambertMaterial | null = null;
/** material de agua de la skill (uno para todos los mundos: sus colores son globales, como los de shade.ts) */
export function materialAgua() {
  if (aguaMat) return aguaMat;
  const wn = waterNear();
  const wf = waterFar();
  for (const t of [wn, wf]) {
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 8;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
  }
  AGUA.wNearTex.value = wn;
  AGUA.wFarTex.value = wf;
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, AGUA);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', WATER_DECL)
      .replace('#include <map_fragment>', WATER_COL)
      .replace('#include <lights_fragment_begin>', 'float sunVis = 1.0;\n' + LFB)
      .replace(
        '#include <lights_fragment_end>',
        '#include <lights_fragment_end>\n  reflectedLight.directDiffuse = diffuseColor.rgb * mix(wShade, vec3(1.0), sunVis);\n  reflectedLight.indirectDiffuse = vec3(0.0);',
      );
  };
  m.customProgramCacheKey = () => 'agua1';
  aguaMat = m;
  return m;
}
type PalAgua = { near: string; mid: string; far: string; crest: string; trough: string; glint: string; shade: [number, number, number] };
const AGUA_NOCHE: PalAgua = { near: '#0e2a52', mid: '#123766', far: '#1d2d5c', crest: '#3c6aa8', trough: '#081a38', glint: '#cfe0ff', shade: [0.35, 0.4, 0.62] };
const AGUA_GRIS: PalAgua = { near: '#3f6f7e', mid: '#355e78', far: '#4c6378', crest: '#9cc0c8', trough: '#22404f', glint: '#e8f0f4', shade: [0.5, 0.54, 0.64] };
/** colores del agua para la luz del cuadro (los mismos de la skill en día y atardecer) */
export function ponerAgua(luz: string, t: number) {
  const pal: PalAgua = luz === 'golden' ? (LOOK.golden.water as PalAgua) : luz === 'night' ? AGUA_NOCHE : luz === 'storm' ? AGUA_GRIS : (LOOK.day.water as PalAgua);
  untone(pal.near, AGUA.wNearC.value);
  untone(pal.mid, AGUA.wMidC.value);
  untone(pal.far, AGUA.wFarC.value);
  untone(pal.crest, AGUA.wCrest.value);
  untone(pal.trough, AGUA.wTrough.value);
  untone(pal.glint, AGUA.wGlint.value);
  AGUA.wShade.value.set(...pal.shade);
  AGUA.wTime.value = t;
}
/** plano de agua horizontal */
export function agua(R: THREE.Object3D, w: number, d: number, x: number, z: number, y: number) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), materialAgua());
  m.position.set(x, y, z);
  m.receiveShadow = true;
  R.add(m);
  return m;
}


// ------------------------------------------------------------ brillos (como la referencia: toda luz tiene su halo)
let HALO_TEX: THREE.Texture | null = null;
const haloTex = () => {
  if (HALO_TEX) return HALO_TEX;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.18, 'rgba(255,255,255,0.55)');
  gr.addColorStop(0.45, 'rgba(255,255,255,0.16)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  HALO_TEX = new THREE.CanvasTexture(c);
  HALO_TEX.colorSpace = THREE.SRGBColorSpace;
  return HALO_TEX;
};
/** halo de luz aditivo (sprite en la capa NOINK: la tinta no lo contornea) */
export const halo = (R: THREE.Object3D, x: number, y: number, z: number, color: string, size: number, k = 0.7) => {
  const m = new THREE.SpriteMaterial({ map: haloTex(), color, transparent: true, opacity: k, blending: THREE.AdditiveBlending, depthWrite: false });
  const s = new THREE.Sprite(m);
  s.position.set(x, y, z);
  s.scale.set(size, size, 1);
  s.layers.set(NOINK);
  s.renderOrder = 5;
  R.add(s);
  return s;
};
/** rayo de luz (ventanas, claraboyas): plano aditivo con degradado a lo largo */
let RAYO_TEX: THREE.Texture | null = null;
export const rayo = (R: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, color: string, k: number, rx: number, ry = 0) => {
  if (!RAYO_TEX) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 256;
    const g = c.getContext('2d')!;
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 256);
    const gx = g.createLinearGradient(0, 0, 64, 0);
    gx.addColorStop(0, 'rgba(0,0,0,1)');
    gx.addColorStop(0.2, 'rgba(0,0,0,0)');
    gx.addColorStop(0.8, 'rgba(0,0,0,0)');
    gx.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = gx;
    g.fillRect(0, 0, 64, 256);
    RAYO_TEX = new THREE.CanvasTexture(c);
  }
  const m = new THREE.MeshBasicMaterial({ map: RAYO_TEX, color, transparent: true, opacity: k, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  pl.position.set(x, y, z);
  pl.rotation.set(rx, ry, 0);
  pl.layers.set(NOINK);
  pl.renderOrder = 4;
  R.add(pl);
  return pl;
};
