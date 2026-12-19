// Los lugares de las historias. Todos comparten la misma escena: los personajes están en la zona x -4..4, z -3..3,
// la cámara se mueve sobre todo delante (z 2..16) y a los lados; el decorado rodea esa zona sin taparla.
// Cada lugar está hecho con piezas de kit.ts y texturas pintadas de la skill (paint.ts).
import * as THREE from 'three';
import type { Lugar } from '../tipos';
import { Mundo } from './base';
import { carcel, estacion, paris, salon } from './paris';
import { ermita, plazaMedieval, salaGremio } from './medieval';
import { bahiaGuerra, islaGranja } from './sanjuan';
import { calleSF, muelleSF } from './sanfrancisco';
import { salaTurco } from './turco';
import { mesaMuestra, mesaPizza, salaCeca } from './ceca';
import { cruceAgloe, oficinaMapas } from './agloe';
import { buhardilla, museo } from './museo';
import { cobbleHD, grassHD, rep, stoneHD } from '../skill/paint';
import {
  ACERA,
  agua,
  ARENA,
  ASFALTO,
  LUNA,
  NIEVE,
  PARED_INTERIOR,
  SUELO_MADERA,
  TIERRA,
  arbol,
  arbusto,
  banco,
  caja,
  casa,
  col,
  farola,
  franja,
  glow,
  hh,
  lam,
  mesh,
  palmera,
  pino,
  roca,
  suelo,
  valla,
} from './kit';

/** anillo de posiciones alrededor de la zona de rodaje, evitando el pasillo de la cámara (delante, z > 0) */
const anillo = (n: number, r0: number, r1: number, seed: number, libre = 0.75) => {
  const out: { x: number; z: number; i: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + hh(i, seed) * 0.4;
    const r = r0 + hh(i, seed + 1) * (r1 - r0);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    // el pasillo de cámara: delante de los personajes, dentro de un cono de ±libre rad
    const ang = Math.atan2(x, z);
    if (z > 0 && Math.abs(ang) < libre && r < 40) continue;
    out.push({ x, z, i });
  }
  return out;
};

const colinas = (R: THREE.Object3D, tex: THREE.Texture, tint: string, seed: number, dist = 260) => {
  const m = lam('colina' + tint, () => ({ map: rep(tex, 30, 10), color: tint }));
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + hh(k, seed);
    const d = dist + hh(k, seed + 1) * 120;
    const h = mesh(new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), m, false);
    h.position.set(Math.cos(a) * d, -2, Math.sin(a) * d);
    h.scale.set(90 + hh(k, seed + 2) * 80, 18 + hh(k, seed + 3) * 26, 60 + hh(k, seed + 4) * 40);
    R.add(h);
  }
};
/** picos nevados lejanos (como los de Alejandro): conos con crestas, nieve arriba, color fijo */
const picos = (R: THREE.Object3D, seed: number, rock = '#5e5566', haze = '#9fb2d0', n = 26) => {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const ROCK = new THREE.Color(rock);
  const SNOW = new THREE.Color('#fbf6f2');
  const HAZE = new THREE.Color(haze);
  const SUNL = new THREE.Vector3(0.55, 0.6, -0.58).normalize();
  const nv = new THREE.Vector3();
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + hh(k, seed) * 0.12;
    const d = 900 + hh(k, seed + 1) * 400;
    const h = 220 + hh(k, seed + 2) * 260;
    const r = h * (0.5 + hh(k, seed + 3) * 0.22);
    const geo = new THREE.ConeGeometry(r, h, 18, 8).toNonIndexed();
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const q = Math.atan2(z, x);
      const up = (y + h / 2) / h;
      const w = 1 + 0.22 * Math.sin(q * 5 + k) * Math.sin(up * 9 + q * 3) + 0.12 * Math.sin(q * 11 + up * 17);
      pos.setXYZ(i, x * w, y + Math.sin(q * 7 + k) * h * 0.03 * (1 - up), z * w);
    }
    geo.computeVertexNormals();
    const cols: number[] = [];
    for (let i = 0; i < pos.count; i += 3) {
      const up = ((pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3 + h / 2) / h;
      const q = Math.atan2(pos.getZ(i), pos.getX(i));
      nv.set(geo.attributes.normal.getX(i), geo.attributes.normal.getY(i), geo.attributes.normal.getZ(i));
      const lit = nv.dot(SUNL) > 0.05;
      const snow = up > 0.58 + 0.08 * Math.sin(q * 6 + k) + 0.05 * Math.sin(q * 19);
      const c = (snow ? SNOW : ROCK).clone().multiplyScalar(snow ? (lit ? 1 : 0.8) : lit ? 1.25 : 0.8).lerp(HAZE, 0.3);
      for (let j = 0; j < 3; j++) cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const m = new THREE.Mesh(geo, mat);
    m.position.set(Math.cos(a) * d, h / 2 - 6, Math.sin(a) * d);
    R.add(m);
  }
};

const CASAS = [
  { pared: '#f3e6cf', contra: '#3f7a5a', tejado: '#c45a3c' },
  { pared: '#f6d8b0', contra: '#2f5f9a', tejado: '#b0473a' },
  { pared: '#e9efe2', contra: '#9a3b3b', tejado: '#6f7f8f', pizarra: true },
  { pared: '#f2c99a', contra: '#4a6a3a', tejado: '#c45a3c', madera: true },
  { pared: '#efe9e0', contra: '#7a4a8a', tejado: '#a85a3a' },
  { pared: '#e3c3a0', contra: '#2f6f6f', tejado: '#6f7f8f', pizarra: true, ladrillo: true },
];

// ------------------------------------------------------------ cada lugar
function pueblo(M: Mundo, v: number, noche: boolean) {
  const R = M.root;
  suelo(R, grassHD(), 900, 4);
  const plaza = suelo(R, cobbleHD(), 34, 4, 0, -2, 0.01);
  plaza.renderOrder = 0;
  // casas alrededor de la plaza (detrás y a los lados), mirando al centro
  const slots: [number, number][] = [
    [-11, -12], [-3, -14], [5.5, -13], [13, -11], [-17, -3], [18, -2], [-17, 7], [18, 8], [-9, 24], [10, 25],
  ];
  slots.forEach(([x, z], i) => {
    const o = CASAS[(i + v) % CASAS.length];
    const w = 5 + hh(i, v) * 2.5;
    const d = 5 + hh(i, v + 1) * 2;
    const h = 4.2 + hh(i, v + 2) * 3;
    casa(R, x, z, Math.atan2(-x, -z), w, d, h, { ...o, luces: noche }, `p${i % 6}`);
  });
  for (const p of anillo(18, 26, 60, 3 + v)) arbol(R, p.x, p.z, 5 + hh(p.i, 4) * 3, p.i);
  for (const [x, z] of [[-7, -6], [7.5, -6], [-9, 5], [9, 5]]) farola(R, x, z, noche);
  banco(R, -6.5, -4.5, 0.6);
  // pozo en un lado de la plaza
  const pozo = mesh(new THREE.CylinderGeometry(1, 1.1, 0.9, 14), lam('pozo', () => ({ map: rep(stoneHD(), 2, 0.5) })));
  pozo.position.set(8.5, 0.45, -3.5);
  R.add(pozo);
  for (const s of [-1, 1]) caja(R, 0.12, 1.8, 0.12, col('#6e4a30'), 8.5 + s * 0.9, 0.9, -3.5);
  const techo = mesh(new THREE.ConeGeometry(1.4, 0.8, 4), col('#c45a3c', true));
  techo.position.set(8.5, 3.1, -3.5);
  techo.rotation.y = Math.PI / 4;
  R.add(techo);
  colinas(R, grassHD(), '#cfe0b8', v);
}

function campo(M: Mundo, v: number, noche: boolean) {
  const R = M.root;
  suelo(R, grassHD(), 900, 4);
  // surcos de cultivo detrás
  const tierra = TIERRA();
  for (let k = 0; k < 7; k++) franja(R, tierra, 2.2, 60, 4, -24 + k * 3.4 + 40, -40, 0.0);
  // granero rojo y una casa
  casa(R, -14, -14, 0.5, 9, 7, 5.5, { pared: '#b8423a', contra: '#f2ead8', tejado: '#6f7f8f', pizarra: true, madera: false, luces: noche }, 'granero');
  casa(R, 13, -16, -0.4, 6, 6, 4.5, { ...CASAS[(v + 3) % 6], luces: noche }, 'granja');
  valla(R, -20, -6, -6, -8);
  valla(R, 6, -8, 22, -6);
  // pacas de heno
  for (const [x, z] of [[-6, -10], [-4.6, -11], [6, -11.5]]) {
    const p = mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.1, 14).rotateZ(Math.PI / 2), col('#e2b85a'));
    p.position.set(x, 0.75, z);
    R.add(p);
  }
  // molino de viento
  const torre = mesh(new THREE.CylinderGeometry(0.9, 1.6, 9, 8), col('#f0e6d4', true));
  torre.position.set(24, 4.5, -30);
  R.add(torre);
  const aspas = new THREE.Group();
  aspas.position.set(24, 8.6, -28.8);
  for (let k = 0; k < 4; k++) {
    const a = mesh(new THREE.BoxGeometry(0.5, 4.6, 0.08), col('#9a6436'));
    a.position.y = 2.3;
    const g = new THREE.Group();
    g.rotation.z = (k * Math.PI) / 2;
    g.add(a);
    aspas.add(g);
  }
  R.add(aspas);
  M.anim.push((t) => (aspas.rotation.z = t * 0.6));
  for (const p of anillo(16, 30, 80, 7 + v)) arbol(R, p.x, p.z, 5.5 + hh(p.i, 5) * 3, p.i + 3);
  colinas(R, grassHD(), '#c9dcae', v + 2, 220);
}

function bosque(M: Mundo, v: number) {
  const R = M.root;
  suelo(R, grassHD(), 900, 4, 0, 0, 0, '#d8e6c4');
  franja(R, TIERRA(), 3.2, 80, 3, 0, -30, 0.15 * (v % 3 - 1));
  for (const p of anillo(70, 9, 45, 11 + v, 0.55)) {
    if (p.i % 3 === 0) arbol(R, p.x, p.z, 6 + hh(p.i, 6) * 4, p.i);
    else pino(R, p.x, p.z, 8 + hh(p.i, 7) * 6, p.i);
  }
  for (const p of anillo(18, 6, 14, 21 + v, 0.6)) (p.i % 2 ? arbusto(R, p.x, p.z, 1.1, p.i) : roca(R, p.x, p.z, 0.7 + hh(p.i, 8) * 0.6, p.i));
  // setas
  for (let k = 0; k < 6; k++) {
    const x = -6 + hh(k, 30) * 12;
    const z = -7 - hh(k, 31) * 4;
    const pie = mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.35, 8), col('#f2ead8'));
    pie.position.set(x, 0.17, z);
    const som = mesh(new THREE.SphereGeometry(0.25, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), col('#d9453a'));
    som.position.set(x, 0.33, z);
    R.add(pie, som);
  }
  for (const p of anillo(40, 50, 110, 31 + v, 0.2)) pino(R, p.x, p.z, 14 + hh(p.i, 9) * 8, p.i);
}

function playa(M: Mundo, v: number) {
  const R = M.root;
  suelo(R, ARENA(), 900, 4);
  // mar al fondo con el agua de la skill (color por distancia + crestas y destellos que se mueven)
  agua(R, 1800, 1000, 0, -506, 0.03);
  // orilla espumosa
  const espuma = new THREE.Mesh(new THREE.PlaneGeometry(900, 1.2).rotateX(-Math.PI / 2), col('#f6f2e8'));
  espuma.position.set(0, 0.04, -6.2);
  R.add(espuma);
  for (const [x, z, h] of [[-9, -2, 7], [-12, 4, 6], [10, -3, 7.5], [13, 5, 6.5], [-16, 12, 7], [17, 14, 6]]) palmera(R, x + hh(x, v), z, h, x * 7 + v);
  for (const p of anillo(8, 9, 16, 41 + v, 0.8)) roca(R, p.x, p.z, 0.6 + hh(p.i, 2) * 0.8, p.i, '#a39a8f');
  // sombrilla y toalla
  const palo = mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), col('#f2ead8'));
  palo.position.set(6, 1.2, -1.5);
  const tela = mesh(new THREE.ConeGeometry(1.4, 0.55, 10), col(v % 2 ? '#e8473a' : '#2f6fd0', true));
  tela.position.set(6, 2.4, -1.5);
  const toalla = mesh(new THREE.BoxGeometry(1, 0.02, 1.9), col('#f2c94c'), false);
  toalla.position.set(6.8, 0.01, -0.4);
  R.add(palo, tela, toalla);
  // islas lejanas
  for (let k = 0; k < 3; k++) {
    const i = mesh(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), col('#6a9a5a'), false);
    i.position.set(-300 + k * 280, -1, -700 - k * 60);
    i.scale.set(90, 26 + k * 8, 40);
    R.add(i);
  }
}

function casaInterior(M: Mundo, v: number, noche: boolean, paredFija?: string) {
  const R = M.root;
  // habitación de 14 x 16 m (grande para que la cámara se mueva dentro); techo a 4 m. Paredes sin sombra: la luz del
  // sol entra como luz de ventana suave y los muebles sí proyectan sombra.
  const W = 14;
  const D = 16;
  const H = 4.2;
  const pared = paredFija ?? ['#e9d8c0', '#d8e4d6', '#e6d2d8', '#d6dce8'][v % 4];
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), lam('sueloMadera', () => ({ map: rep(SUELO_MADERA(), W / 3, D / 3) })));
  fl.position.set(0, 0, 2);
  fl.receiveShadow = true;
  R.add(fl);
  const pm = lam('pared' + pared, () => ({ map: rep(PARED_INTERIOR(pared), 3, 1), side: THREE.DoubleSide }));
  const muro = (w: number, x: number, z: number, yaw: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, H), pm);
    m.position.set(x, H / 2, z);
    m.rotation.y = yaw;
    m.receiveShadow = true;
    R.add(m);
  };
  muro(W, 0, -6, 0);
  muro(D, -W / 2, 2, Math.PI / 2);
  muro(D, W / 2, 2, -Math.PI / 2);
  muro(W, 0, 10, Math.PI);
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), col('#f4efe6'));
  techo.position.set(0, H, 2);
  R.add(techo);
  // ventana en la pared del fondo (cielo pintado detrás)
  const vent = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.8), glow(noche ? '#1d2a5a' : '#bfe0ff'));
  vent.position.set(-3.2, 2.2, -5.98);
  R.add(vent);
  for (const [w, h, x, y] of [[2.9, 0.14, -3.2, 3.13], [2.9, 0.14, -3.2, 1.27], [0.14, 1.9, -4.6, 2.2], [0.14, 1.9, -1.8, 2.2], [0.1, 1.8, -3.2, 2.2]] as const) {
    const m = mesh(new THREE.BoxGeometry(w, h, 0.12), col('#f8f4ec'));
    m.position.set(x, y, -5.94);
    R.add(m);
  }
  // cuadro
  const marco = mesh(new THREE.BoxGeometry(1.6, 1.1, 0.06), col('#8a5a34'));
  marco.position.set(3.2, 2.4, -5.95);
  const lienzo = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.85), col(['#4f8cdb', '#e0a24c', '#6aa83b'][v % 3]));
  lienzo.position.set(3.2, 2.4, -5.9);
  R.add(marco, lienzo);
  // sofá
  const sofa = ['#5b7bc4', '#c4675b', '#6a9a5a'][v % 3];
  caja(R, 3.2, 0.5, 1.1, col(sofa), -3.4, 0, -4.6);
  caja(R, 3.2, 0.9, 0.3, col(sofa), -3.4, 0.4, -5.1);
  for (const s of [-1, 1]) caja(R, 0.3, 0.75, 1.1, col(sofa), -3.4 + s * 1.6, 0, -4.6);
  // mesa y lámpara
  caja(R, 1.6, 0.06, 0.9, col('#9a6436'), 3.4, 0.72, -3.6);
  for (const [sx, sz] of [[-0.7, -0.35], [0.7, -0.35], [-0.7, 0.35], [0.7, 0.35]]) caja(R, 0.07, 0.72, 0.07, col('#7a4a2a'), 3.4 + sx, 0, -3.6 + sz);
  const pie = mesh(new THREE.CylinderGeometry(0.03, 0.12, 1.5, 8), col('#2f3442'));
  pie.position.set(5.6, 0.75, -4.8);
  const pantalla = mesh(new THREE.CylinderGeometry(0.22, 0.38, 0.4, 12, 1, true), noche ? glow('#ffe1a0') : col('#f2e6c8'));
  pantalla.position.set(5.6, 1.6, -4.8);
  R.add(pie, pantalla);
  // estantería con libros
  caja(R, 0.4, 2.6, 2.4, col('#8a5a34'), -6.6, 0, 0.5);
  for (let k = 0; k < 12; k++) {
    const b = mesh(new THREE.BoxGeometry(0.28, 0.42, 0.12), col(['#c4453a', '#3a6ac4', '#e0a24c', '#4a8a3e'][k % 4]));
    b.position.set(-6.35, 0.6 + Math.floor(k / 6) * 0.9, -0.4 + (k % 6) * 0.3);
    R.add(b);
  }
  // alfombra
  const alf = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.2).rotateX(-Math.PI / 2), col(['#b8503a', '#3a5a9a', '#7a5a9a'][v % 3]));
  alf.position.set(0, 0.012, -1);
  alf.receiveShadow = true;
  R.add(alf);
  // paredes y techo no proyectan sombra
  for (const o of R.children) if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.type === 'PlaneGeometry') o.castShadow = false;
}

function ciudad(M: Mundo, v: number, noche: boolean) {
  const R = M.root;
  suelo(R, ASFALTO(), 900, 6);
  // aceras a los dos lados de la calle (calle a lo largo de x)
  franja(R, ACERA(), 400, 7, 1.6, 0, -6.5, Math.PI / 2, 0.06);
  franja(R, ACERA(), 400, 6, 1.6, 0, 20, Math.PI / 2, 0.06);
  // líneas de la carretera
  for (let k = -20; k <= 20; k++) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.18).rotateX(-Math.PI / 2), col('#f2ead8'));
    l.position.set(k * 5, 0.02, 8.5);
    R.add(l);
  }
  // edificios altos detrás y delante (lejos)
  const pal = ['#d9c2a6', '#c7d1dc', '#e3b9a0', '#cfc6b8', '#b8c4b0', '#e6d6bc'];
  let x = -60;
  let i = 0;
  while (x < 60) {
    const w = 6 + hh(i, v) * 5;
    const h = 9 + hh(i, v + 1) * 14;
    casa(R, x + w / 2, -14, 0, w, 7, h, { pared: pal[i % 6], contra: '#3a4a5a', tejado: '#6f7f8f', pizarra: true, ladrillo: i % 3 === 1, luces: noche }, `c${i % 6}${Math.round(h)}`);
    if (Math.abs(x) > 8) casa(R, x + w / 2, 30, Math.PI, w, 7, h * 0.9, { pared: pal[(i + 2) % 6], contra: '#3a4a5a', tejado: '#6f7f8f', pizarra: true, luces: noche }, `d${i % 6}${Math.round(h)}`);
    x += w + 0.4;
    i++;
  }
  for (const fx of [-12, -4, 4, 12]) farola(R, fx, -4.2, noche);
  // coches aparcados
  const coche = (cx: number, cz: number, c: string, yaw: number) => {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = yaw;
    const b = mesh(new THREE.BoxGeometry(4, 0.8, 1.8), col(c));
    b.position.y = 0.7;
    const t = mesh(new THREE.BoxGeometry(2.2, 0.7, 1.6), col(c));
    t.position.set(-0.2, 1.4, 0);
    const vid = mesh(new THREE.BoxGeometry(2.25, 0.45, 1.62), noche ? glow('#2a3550') : col('#9cc8e8'));
    vid.position.set(-0.2, 1.42, 0);
    g.add(b, t, vid);
    for (const [wx, wz] of [[-1.3, 0.9], [1.3, 0.9], [-1.3, -0.9], [1.3, -0.9]]) {
      const w = mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.25, 12).rotateX(Math.PI / 2), col('#23252e'));
      w.position.set(wx, 0.38, wz);
      g.add(w);
    }
    R.add(g);
  };
  coche(-10, -3.8 + 0.4, ['#d9453a', '#3a6ac4', '#f2c94c'][v % 3], 0);
  coche(11, -3.8 + 0.4, ['#4a8a3e', '#e8e2d4', '#7a4a8a'][v % 3], 0);
  // semáforo
  caja(R, 0.14, 3.6, 0.14, col('#2f3442'), -7, 0, -5);
  const caja2 = caja(R, 0.4, 1.1, 0.35, col('#2f3442'), -7, 3.2, -5);
  for (let k = 0; k < 3; k++) {
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), glow(['#ff4b3a', '#ffcf3a', '#3adf6a'][k]));
    l.position.set(-7, 4.05 - k * 0.32, -4.81);
    R.add(l);
  }
  void caja2;
  for (const p of [[-16, -6], [16, -6]]) arbol(R, p[0], p[1], 5, p[0]);
}

function desierto(M: Mundo, v: number) {
  const R = M.root;
  suelo(R, ARENA(), 900, 4, 0, 0, 0, '#f2d6a0');
  const dm = lam('duna', () => ({ map: rep(ARENA(), 20, 8), color: '#f0cf96' }));
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + hh(k, v);
    const d = 40 + hh(k, v + 1) * 120;
    if (Math.sin(a) > 0.2 && d < 80) continue;
    const m = mesh(new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), dm, false);
    m.position.set(Math.cos(a) * d, -1, Math.sin(a) * d);
    m.scale.set(30 + hh(k, 3) * 30, 5 + hh(k, 4) * 7, 14 + hh(k, 5) * 10);
    m.rotation.y = a;
    R.add(m);
  }
  // cactus
  const cactus = (x: number, z: number, h: number, s: number) => {
    const m = col('#4f8a3e', true);
    const t = mesh(new THREE.CylinderGeometry(0.35, 0.4, h, 8), m);
    t.position.set(x, h / 2, z);
    R.add(t);
    for (const sd of [-1, 1]) {
      if (hh(s, sd + 3) < 0.3) continue;
      const y0 = h * (0.4 + hh(s, sd) * 0.2);
      const arm = mesh(new THREE.CylinderGeometry(0.22, 0.25, 1.1, 8).rotateZ(Math.PI / 2), m);
      arm.position.set(x + sd * 0.8, y0, z);
      const up = mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.2, 8), m);
      up.position.set(x + sd * 1.3, y0 + 0.55, z);
      R.add(arm, up);
    }
  };
  for (const p of anillo(12, 8, 30, 51 + v, 0.7)) cactus(p.x, p.z, 2.4 + hh(p.i, 1) * 2, p.i);
  for (const p of anillo(10, 7, 20, 61 + v, 0.7)) roca(R, p.x, p.z, 0.5 + hh(p.i, 2) * 0.9, p.i, '#c08a5a');
  // mesetas lejanas
  for (let k = 0; k < 8; k++) {
    const a = Math.PI + (k / 8 - 0.5) * 2.4;
    const m = mesh(new THREE.CylinderGeometry(30 + hh(k, 7) * 30, 45 + hh(k, 8) * 30, 40 + hh(k, 9) * 50, 7), col('#c4744a', true), false);
    m.position.set(Math.sin(a) * 420, 15, Math.cos(a) * 420);
    R.add(m);
  }
}

function montana(M: Mundo, v: number) {
  const R = M.root;
  suelo(R, NIEVE(), 900, 4);
  for (const p of anillo(60, 10, 60, 71 + v, 0.6)) pino(R, p.x, p.z, 7 + hh(p.i, 3) * 6, p.i, true);
  for (const p of anillo(14, 7, 18, 81 + v, 0.7)) roca(R, p.x, p.z, 0.6 + hh(p.i, 4) * 1.1, p.i, '#7d7888');
  // cabaña
  casa(R, -12, -12, 0.4, 6, 5, 3.8, { pared: '#9a6436', contra: '#c4453a', tejado: '#eef2f8', madera: true }, 'cabana');
  picos(R, 5 + v);
}

function espacio(M: Mundo, v: number) {
  const R = M.root;
  suelo(R, LUNA(), 900, 5);
  // cráteres
  for (let k = 0; k < 18; k++) {
    const x = (hh(k, v) - 0.5) * 120;
    const z = -8 - hh(k, v + 1) * 90;
    const r = 1.5 + hh(k, v + 2) * 5;
    const c = mesh(new THREE.TorusGeometry(r, r * 0.18, 6, 24).rotateX(Math.PI / 2), col('#9c99a4', true));
    c.position.set(x, 0, z);
    c.scale.y = 0.6;
    R.add(c);
  }
  for (const p of anillo(14, 8, 30, 91 + v, 0.7)) roca(R, p.x, p.z, 0.5 + hh(p.i, 2) * 1.2, p.i, '#8a8792');
  // planeta en el cielo
  const pl = new THREE.Mesh(new THREE.SphereGeometry(120, 40, 24), new THREE.MeshBasicMaterial({ color: ['#4f8cdb', '#d9845a', '#8a6ac4'][v % 3], fog: false }));
  pl.position.set(-260, 260, -900);
  R.add(pl);
  const anillo2 = new THREE.Mesh(new THREE.RingGeometry(150, 200, 48), new THREE.MeshBasicMaterial({ color: '#e8d6b0', side: THREE.DoubleSide, fog: false, transparent: true, opacity: 0.7 }));
  anillo2.position.copy(pl.position);
  anillo2.rotation.set(1.2, 0.3, 0);
  if (v % 3 === 1) R.add(anillo2);
  // cohete
  const g = new THREE.Group();
  g.position.set(9, 0, -8);
  const cuerpo = mesh(new THREE.CylinderGeometry(1, 1.1, 6, 16), col('#efe9e0'));
  cuerpo.position.y = 3.6;
  const punta = mesh(new THREE.ConeGeometry(1, 2, 16), col('#d9453a'));
  punta.position.y = 7.6;
  const vent = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 16).rotateX(Math.PI / 2), col('#4f8cdb'));
  vent.position.set(0, 4.8, 1.02);
  g.add(cuerpo, punta, vent);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const al = mesh(new THREE.BoxGeometry(0.12, 1.6, 1.2), col('#d9453a'));
    al.position.set(Math.sin(a) * 1.1, 1.2, Math.cos(a) * 1.1);
    al.rotation.y = a;
    g.add(al);
  }
  R.add(g);
  // bandera
  caja(R, 0.05, 2.2, 0.05, col('#d8d8e0'), -6, 0, -5);
  const tela = mesh(new THREE.BoxGeometry(1.1, 0.7, 0.02), col('#f2c94c'));
  tela.position.set(-5.45, 1.85, -5);
  R.add(tela);
}

function castillo(M: Mundo, v: number, noche: boolean) {
  const R = M.root;
  suelo(R, grassHD(), 900, 4);
  suelo(R, cobbleHD(), 40, 4, 0, -4, 0.01);
  const piedra = lam('muralla', () => ({ map: rep(stoneHD(), 4, 2) }));
  const muro = (x: number, z: number, w: number, yaw: number, h = 7) => {
    const m = mesh(new THREE.BoxGeometry(w, h, 1.6), piedra);
    m.position.set(x, h / 2, z);
    m.rotation.y = yaw;
    R.add(m);
    // almenas
    const n = Math.floor(w / 1.4);
    for (let k = 0; k < n; k++) {
      const a = mesh(new THREE.BoxGeometry(0.8, 0.8, 1.6), piedra);
      const off = -w / 2 + 0.7 + k * 1.4;
      a.position.set(x + Math.cos(yaw) * off, h + 0.4, z - Math.sin(yaw) * off);
      a.rotation.y = yaw;
      R.add(a);
    }
  };
  const torre = (x: number, z: number, h = 12) => {
    const t = mesh(new THREE.CylinderGeometry(2.4, 2.6, h, 14), lam('torre', () => ({ map: rep(stoneHD(), 5, 3) })));
    t.position.set(x, h / 2, z);
    const c = mesh(new THREE.ConeGeometry(3, 4, 14), col(v % 2 ? '#3a5aa4' : '#b8423a', true));
    c.position.set(x, h + 2, z);
    const pole = mesh(new THREE.CylinderGeometry(0.04, 0.04, 2, 6), col('#2f3442'));
    pole.position.set(x, h + 5, z);
    const flag = mesh(new THREE.BoxGeometry(1.2, 0.7, 0.03), col('#f2c94c'));
    flag.position.set(x + 0.6, h + 5.6, z);
    R.add(t, c, pole, flag);
    M.anim.push((tt) => (flag.rotation.y = Math.sin(tt * 2 + x) * 0.25));
  };
  muro(0, -16, 26, 0);
  muro(-13, -6, 20, Math.PI / 2);
  muro(13, -6, 20, Math.PI / 2);
  torre(-13, -16);
  torre(13, -16);
  torre(-13, 4, 10);
  torre(13, 4, 10);
  // torre del homenaje detrás
  const k = mesh(new THREE.BoxGeometry(9, 16, 8), lam('keep', () => ({ map: rep(stoneHD(), 4, 6) })));
  k.position.set(0, 8, -24);
  R.add(k);
  // puerta y antorchas
  const puerta = mesh(new THREE.BoxGeometry(3.2, 4.2, 0.3), col('#6e4a30'));
  puerta.position.set(0, 2.1, -15.1);
  R.add(puerta);
  for (const s of [-1, 1]) {
    caja(R, 0.1, 0.6, 0.1, col('#4a3020'), s * 2.4, 2.6, -15);
    const fuego = mesh(new THREE.ConeGeometry(0.18, 0.45, 8), glow(noche ? '#ffb84a' : '#ff9a3a'), false);
    fuego.position.set(s * 2.4, 3.45, -15);
    R.add(fuego);
  }
  for (const p of anillo(14, 30, 70, 101 + v, 0.5)) arbol(R, p.x, p.z, 6 + hh(p.i, 2) * 3, p.i);
  colinas(R, grassHD(), '#c9dcae', v + 5);
}

/** Construye un lugar (una vez por lugar, variante y si es de noche: las ventanas encendidas cambian) */
export function crearMundo(lugar: Lugar, variante: number, noche: boolean): Mundo {
  const interior = lugar === 'casa' || lugar === 'salon' || lugar === 'carcel' || lugar === 'sala' || lugar === 'turco' || lugar === 'ceca' || lugar === 'pizza' || lugar === 'hoy' || lugar === 'mapas' || lugar === 'museo' || lugar === 'buhardilla';
  const niebla: Record<string, [number, number]> = { bosque: [18, 160], ciudad: [40, 320], paris: [70, 900], estacion: [30, 260], medieval: [60, 700], ermita: [90, 700], isla: [90, 1200], bahia: [90, 1200], sanfran: [80, 1500], muellesf: [140, 2400] };
  const M = new Mundo({ interior, niebla: niebla[lugar] });
  switch (lugar) {
    case 'pueblo':
      pueblo(M, variante, noche);
      break;
    case 'campo':
      campo(M, variante, noche);
      break;
    case 'bosque':
      bosque(M, variante);
      break;
    case 'playa':
      playa(M, variante);
      break;
    case 'casa':
      casaInterior(M, variante, noche);
      break;
    case 'ciudad':
      ciudad(M, variante, noche);
      break;
    case 'desierto':
      desierto(M, variante);
      break;
    case 'montana':
      montana(M, variante);
      break;
    case 'espacio':
      espacio(M, variante);
      break;
    case 'castillo':
      castillo(M, variante, noche);
      break;
    case 'paris':
      paris(M, variante, noche);
      break;
    case 'ceca':
      salaCeca(M, variante, noche);
      break;
    case 'pizza':
      casaInterior(M, variante, noche);
      mesaPizza(M.root, 0, -1.0);
      break;
    case 'hoy':
      casaInterior(M, variante, noche);
      mesaMuestra(M, 0, -1.0, 'cobre');
      break;
    case 'turco':
      salaTurco(M, variante, noche);
      break;
    case 'mapas':
      // la misma habitación en todas las tomas (pared crema, alfombra azul): solo cambian los muebles de la oficina
      // pared verde oscuro con zócalo de madera (antes crema: el usuario lo vio pálido y vacío al lado de la referencia)
      casaInterior(M, 4, noche, '#3f5e4c');
      oficinaMapas(M, variante);
      break;
    case 'agloe':
      cruceAgloe(M, variante, noche);
      colinas(M.root, grassHD(), '#b8d0a0', variante + 11, 160);
      break;
    case 'salon':
      salon(M, variante, noche);
      break;
    case 'museo':
      museo(M, variante, noche);
      break;
    case 'buhardilla':
      buhardilla(M, variante, noche);
      break;
    case 'estacion':
      estacion(M, variante, noche);
      break;
    case 'carcel':
      carcel(M, variante, noche);
      break;
    case 'medieval':
      plazaMedieval(M, variante, noche);
      break;
    case 'sala':
      salaGremio(M, variante, noche);
      break;
    case 'ermita':
      ermita(M, variante, noche);
      break;
    case 'isla':
      islaGranja(M, variante, noche);
      break;
    case 'bahia':
      bahiaGuerra(M, variante, noche);
      break;
    case 'sanfran':
      calleSF(M, variante, noche);
      break;
    case 'muellesf':
      muelleSF(M, variante, noche);
      break;
  }
  return M;
}

export const LUGARES: { id: Lugar; nombre: string }[] = [
  { id: 'pueblo', nombre: 'Pueblo' },
  { id: 'campo', nombre: 'Campo y granja' },
  { id: 'bosque', nombre: 'Bosque' },
  { id: 'playa', nombre: 'Playa' },
  { id: 'casa', nombre: 'Casa (interior)' },
  { id: 'ciudad', nombre: 'Ciudad' },
  { id: 'desierto', nombre: 'Desierto' },
  { id: 'montana', nombre: 'Montaña nevada' },
  { id: 'espacio', nombre: 'Espacio (luna)' },
  { id: 'castillo', nombre: 'Castillo' },
  { id: 'paris', nombre: 'París (Torre Eiffel)' },
  { id: 'salon', nombre: 'Salón de hotel' },
  { id: 'museo', nombre: 'Sala de museo (Louvre, 1911)' },
  { id: 'buhardilla', nombre: 'Cuarto del ladrón con el baúl (París, 1911)' },
  { id: 'estacion', nombre: 'Estación de tren' },
  { id: 'carcel', nombre: 'Celda' },
  { id: 'medieval', nombre: 'Plaza medieval con catedral' },
  { id: 'sala', nombre: 'Sala de gremio (interior medieval)' },
  { id: 'ermita', nombre: 'Ermita en una colina' },
  { id: 'isla', nombre: 'Granja de colono en una isla (1859)' },
  { id: 'bahia', nombre: 'Bahía con campamento y buques de guerra (1859)' },
  { id: 'sanfran', nombre: 'Calle de San Francisco (1860)' },
  { id: 'ceca', nombre: 'Sala de gremio con mesa de monedas (variante %3: 0 limador, 1 ceca, 2 monedas de muestra)' },
  { id: 'pizza', nombre: 'Casa con una pizza mordida en la mesa' },
  { id: 'hoy', nombre: 'Casa de hoy con una moneda estriada y otra lisa en la mesa' },
  { id: 'mapas', nombre: 'Oficina de cartógrafos de los años 30 (mesa de dibujo, mapas, teléfono)' },
  { id: 'agloe', nombre: 'Cruce de caminos de tierra en los Catskill (vacío, con la tienda o con la tienda cerrada)' },
  { id: 'turco', nombre: 'Salón de palacio con el Turco ajedrecista (variante %3: 0 cerrado, 1 abierto, 2 en corte)' },
  { id: 'muellesf', nombre: 'Muelle de San Francisco (variante 2: con el puente de la bahía)' },
];
