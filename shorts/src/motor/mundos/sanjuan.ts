// Isla de San Juan, 1859 (la Guerra del Cerdo), reutilizable para cualquier historia del Oeste/Pacífico del siglo XIX:
//   isla  → granja de colono: cabaña de troncos, huerto de patatas, cerca en zigzag, ovejas de la Compañía de la
//           Bahía de Hudson y su granja con la Union Jack, abetos, el estrecho y el volcán nevado (monte Baker).
//   bahia → playa de grava con el campamento americano (tiendas, reducto con cañones, bandera de 32 estrellas),
//           el muelle de la Compañía y cinco buques de guerra británicos fondeados.
// Mismas reglas que lugares.ts: personajes en x -4..4, z -3..3; la cámara va delante (z 2..16) y a los lados.
import * as THREE from 'three';
import { Mundo } from './base';
import { ctex, grassHD, planksHD, rep, roofHD } from '../skill/paint';
import { TIERRA, agua, arbusto, caja, casa, col, franja, hh, lam, mesh, pino, roca, sueloTex, suelo } from './kit';

const TAU = Math.PI * 2;

// ------------------------------------------------------------ texturas
const GRAVA = () => sueloTex('grava', '#b9ab95', ['#a89a84', '#c9bca6', '#9d8f7a'], ['#7f7466', '#e0d6c4', '#6a6156', '#8d8072'], 320);
const PRADO = () => grassHD();

/** troncos horizontales con argamasa clara entre ellos (cabaña de colono) */
const TRONCOS = () =>
  ctex('troncos', 512, 512, (g, r) => {
    g.fillStyle = '#d9c8a6';
    g.fillRect(0, 0, 512, 512);
    const n = 8;
    for (let i = 0; i < n; i++) {
      const y0 = (i * 512) / n;
      const h = 512 / n - 6;
      const gr = g.createLinearGradient(0, y0, 0, y0 + h);
      gr.addColorStop(0, '#a77a4c');
      gr.addColorStop(0.35, '#8c6238');
      gr.addColorStop(1, '#5e3f22');
      g.fillStyle = gr;
      g.beginPath();
      g.roundRect(0, y0 + 3, 512, h, 18);
      g.fill();
      // vetas y nudos
      for (let k = 0; k < 14; k++) {
        g.strokeStyle = `rgba(60,36,18,${0.15 + r() * 0.2})`;
        g.lineWidth = 1 + r() * 1.5;
        const yy = y0 + 8 + r() * (h - 12);
        g.beginPath();
        g.moveTo(r() * 512, yy);
        g.lineTo(r() * 512, yy + (r() - 0.5) * 3);
        g.stroke();
      }
      for (let k = 0; k < 2; k++) {
        g.fillStyle = 'rgba(70,40,20,0.55)';
        g.beginPath();
        g.ellipse(r() * 512, y0 + h / 2 + 3, 6 + r() * 5, 4 + r() * 3, 0, 0, TAU);
        g.fill();
      }
    }
  });

/** tablas de madera encaladas (granja de la Compañía) */
const TABLAS_BLANCAS = () =>
  ctex('tablasBlancas', 256, 256, (g, r) => {
    g.fillStyle = '#f1ece0';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = 'rgba(120,100,80,0.35)';
      g.fillRect(0, i * 16 + 14, 256, 2);
      g.fillStyle = `rgba(255,255,255,${0.1 + r() * 0.15})`;
      g.fillRect(0, i * 16 + 1, 256, 4);
    }
  });

/** bandera de EE. UU. de 1859: 13 franjas y 32 estrellas (4 filas de 8) */
export const BANDERA_US = () =>
  ctex('banderaUS1859', 380, 200, (g) => {
    for (let i = 0; i < 13; i++) {
      g.fillStyle = i % 2 ? '#f6f2ea' : '#c3222e';
      g.fillRect(0, (i * 200) / 13, 380, 200 / 13 + 1);
    }
    g.fillStyle = '#26356e';
    g.fillRect(0, 0, 160, (7 * 200) / 13);
    g.fillStyle = '#f6f2ea';
    for (let rr = 0; rr < 4; rr++)
      for (let c = 0; c < 8; c++) {
        const cx = 12 + c * 19.5 + (rr % 2) * 4;
        const cy = 14 + rr * 25;
        g.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = -Math.PI / 2 + (k * Math.PI) / 5;
          const rad = k % 2 ? 2.6 : 6.4;
          g.lineTo(cx + rad * Math.cos(a), cy + rad * Math.sin(a));
        }
        g.closePath();
        g.fill();
      }
  });

const unionJack = (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = '#1f2f6e';
  g.fillRect(0, 0, w, h);
  g.lineCap = 'butt';
  g.strokeStyle = '#f6f2ea';
  g.lineWidth = h * 0.2;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(w, h);
  g.moveTo(w, 0);
  g.lineTo(0, h);
  g.stroke();
  g.strokeStyle = '#c8202e';
  g.lineWidth = h * 0.066;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(w, h);
  g.moveTo(w, 0);
  g.lineTo(0, h);
  g.stroke();
  g.fillStyle = '#f6f2ea';
  g.fillRect(w / 2 - h * 0.17, 0, h * 0.34, h);
  g.fillRect(0, h / 2 - h * 0.17, w, h * 0.34);
  g.fillStyle = '#c8202e';
  g.fillRect(w / 2 - h * 0.1, 0, h * 0.2, h);
  g.fillRect(0, h / 2 - h * 0.1, w, h * 0.2);
};
const BANDERA_UK = () => ctex('unionJack', 400, 200, (g) => unionJack(g, 400, 200));
/** enseña blanca de la Armada: cruz de San Jorge con la Union Jack en el cantón */
const ENSENA = () =>
  ctex('ensenaBlanca', 400, 200, (g) => {
    g.fillStyle = '#f6f2ea';
    g.fillRect(0, 0, 400, 200);
    g.fillStyle = '#c8202e';
    g.fillRect(185, 0, 30, 200);
    g.fillRect(0, 85, 400, 30);
    g.save();
    unionJack(g, 200, 100);
    g.restore();
  });

// ------------------------------------------------------------ piezas
/** bandera que ondea en un mástil (las tres de arriba) */
export function mastilBandera(M: Mundo, x: number, z: number, h: number, tex: THREE.Texture, ancho = 2.4) {
  const R = M.root;
  const palo = mesh(new THREE.CylinderGeometry(0.06, 0.09, h, 8), col('#e9e2d2'));
  palo.position.set(x, h / 2, z);
  R.add(palo);
  const bola = mesh(new THREE.SphereGeometry(0.14, 10, 8), col('#d9b04a'));
  bola.position.set(x, h + 0.1, z);
  R.add(bola);
  const geo = new THREE.PlaneGeometry(ancho, ancho * 0.53, 16, 4);
  geo.translate(ancho / 2, 0, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const x0 = Float32Array.from({ length: pos.count }, (_, i) => pos.getX(i));
  const tela = mesh(geo, lam('bandera' + tex.uuid, () => ({ map: tex, side: THREE.DoubleSide })), false);
  tela.position.set(x + 0.08, h - ancho * 0.3, z);
  R.add(tela);
  M.anim.push((t) => {
    for (let i = 0; i < pos.count; i++) {
      const u = x0[i] / ancho;
      pos.setZ(i, Math.sin(u * 6 - t * 5 + x) * 0.16 * u);
      pos.setY(i, pos.getY(i));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  });
}

/** cabaña de troncos de colono con tejado de tablillas y chimenea de piedra */
function cabana(R: THREE.Object3D, x: number, z: number, yaw: number, w: number, d: number, h: number) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  const mt = lam('troncosM', () => ({ map: rep(TRONCOS(), w / 3, h / 2.2) }));
  const top = col('#5a3a22');
  const body = mesh(new THREE.BoxGeometry(w, h, d), [mt, mt, top, top, mt, mt]);
  body.position.y = h / 2;
  g.add(body);
  // puntas de los troncos en las esquinas
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      for (let k = 0; k < 7; k++) {
        const t = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 8).rotateZ(Math.PI / 2), col('#c9a070'));
        t.position.set(sx * (w / 2 + 0.05), 0.2 + k * (h / 7), sz * (d / 2 - 0.1));
        g.add(t);
      }
  // puerta, ventanas y porche
  caja(g, 1.1, 2.0, 0.08, col('#6a4426'), -w * 0.18, 1.0, d / 2 + 0.03);
  for (const s of [-1, 1]) {
    if (s < 0) continue;
    caja(g, 1.0, 0.9, 0.06, col('#2a3442'), w * 0.22, 1.7, d / 2 + 0.03);
    caja(g, 1.2, 0.1, 0.12, col('#e9e2d2'), w * 0.22, 1.2, d / 2 + 0.08);
    for (const k of [-1, 1]) caja(g, 0.38, 0.95, 0.06, col('#7a3a2a'), w * 0.22 + k * 0.72, 1.7, d / 2 + 0.05);
  }
  // tejado de tablillas
  const rise = d * 0.36;
  const over = 0.45;
  const half = d / 2 + over;
  const slope = Math.hypot(half, rise);
  const rm = lam('tablillas', () => ({ map: rep(roofHD('#8a6a4e'), (w + 2 * over) / 3, slope / 3) }));
  for (const s of [-1, 1]) {
    const p = mesh(new THREE.BoxGeometry(w + 2 * over, 0.14, slope), rm);
    p.position.set(0, h + rise / 2, (s * half) / 2);
    p.rotation.x = s * Math.atan2(rise, half);
    g.add(p);
  }
  const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rise)]);
  for (const s of [-1, 1]) {
    const gm = mesh(new THREE.ShapeGeometry(tri), lam('troncosHast', () => ({ map: rep(TRONCOS(), d / 3, 0.7), side: THREE.DoubleSide })));
    gm.position.set((s * w) / 2, h, 0);
    gm.rotation.y = s * Math.PI / 2;
    g.add(gm);
  }
  // chimenea de piedra en un lado
  const ch = mesh(new THREE.BoxGeometry(0.9, h + rise + 0.8, 1.0), col('#9a9088', true));
  ch.position.set(w / 2 + 0.4, (h + rise + 0.8) / 2, -d * 0.1);
  g.add(ch);
  // leña apilada
  for (let k = 0; k < 9; k++) {
    const l = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.9, 7).rotateX(Math.PI / 2), col(k % 2 ? '#b88a58' : '#a07448'));
    l.position.set(-w / 2 - 0.55 + (k % 3) * 0.23, 0.12 + Math.floor(k / 3) * 0.21, 0.6);
    g.add(l);
  }
  R.add(g);
}

/** cerca de troncos en zigzag (de colono) */
function cercaZigzag(R: THREE.Object3D, x0: number, z0: number, x1: number, z1: number) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(2, Math.round(len / 2.6));
  const dx = (x1 - x0) / len;
  const dz = (z1 - z0) / len;
  const mat = col('#9a7a58');
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1;
    const a = new THREE.Vector3(x0 + dx * (len * i) / n - dz * 0.35 * s, 0, z0 + dz * (len * i) / n + dx * 0.35 * s);
    const b = new THREE.Vector3(x0 + dx * (len * (i + 1)) / n + dz * 0.35 * s, 0, z0 + dz * (len * (i + 1)) / n - dx * 0.35 * s);
    const l = a.distanceTo(b);
    for (let k = 0; k < 4; k++) {
      const r = mesh(new THREE.CylinderGeometry(0.07, 0.08, l + 0.4, 6).rotateZ(Math.PI / 2), mat);
      r.position.set((a.x + b.x) / 2, 0.2 + k * 0.28 + (i % 2) * 0.1, (a.z + b.z) / 2);
      r.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
      R.add(r);
    }
  }
}

/** huerto de patatas: caballones de tierra con matas verdes con florecillas */
function huerto(R: THREE.Object3D, x: number, z: number, w: number, filas: number, seed: number) {
  const tierra = TIERRA();
  for (let i = 0; i < filas; i++) {
    const zz = z - i * 1.0;
    franja(R, tierra, 0.75, w, 2, x, zz, Math.PI / 2, 0.012);
    const cab = mesh(new THREE.CylinderGeometry(0.22, 0.32, w, 6, 1).rotateZ(Math.PI / 2), col('#8f6a46', true));
    cab.position.set(x, 0.0, zz);
    cab.scale.y = 0.5;
    R.add(cab);
    const n = Math.round(w / 0.7);
    for (let k = 0; k < n; k++) {
      const px = x - w / 2 + (k + 0.5) * (w / n) + (hh(k + i * 31, seed) - 0.5) * 0.15;
      // mata de patata: tres bolitas de hojas facetadas, bajas (0,3 m)
      for (let j = 0; j < 3; j++) {
        const r = 0.12 + hh(k * 5 + j, seed + i) * 0.07;
        const m = mesh(new THREE.IcosahedronGeometry(r, 0), col(['#4f8a34', '#5c9a3a', '#447a2e'][(k + i + j) % 3], true));
        m.position.set(px + (j - 1) * 0.13, 0.13 + r * 0.6 + (j === 1 ? 0.07 : 0), zz + (hh(j + k, seed) - 0.5) * 0.18);
        R.add(m);
      }
      if (hh(k * 3, seed + i) < 0.4) {
        const fl = mesh(new THREE.SphereGeometry(0.035, 6, 4), col('#f4f0f6'), false);
        fl.position.set(px + 0.05, 0.42, zz + 0.04);
        R.add(fl);
      }
    }
  }
  // algunas patatas desenterradas
  for (let k = 0; k < 7; k++) {
    const p = mesh(new THREE.SphereGeometry(0.07, 8, 6), col('#b8874e'));
    p.position.set(x - w / 2 + hh(k, seed + 50) * w, 0.05, z + 0.5 - hh(k, seed + 51) * filas);
    p.scale.set(1.3, 0.8, 1);
    R.add(p);
  }
}

/** oveja (la granja de la Compañía criaba ovejas) */
function oveja(R: THREE.Object3D, x: number, z: number, yaw: number, seed: number) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  const lana = col('#f2ede2', true);
  const cuerpo = mesh(new THREE.DodecahedronGeometry(0.5, 0), lana);
  cuerpo.position.y = 0.75;
  cuerpo.scale.set(1.35, 0.95, 0.9);
  g.add(cuerpo);
  const cab = mesh(new THREE.SphereGeometry(0.2, 10, 8), col('#3a3238'));
  cab.position.set(0.72, 0.85 - (hh(seed, 2) < 0.5 ? 0.35 : 0), 0);
  cab.scale.set(1.3, 1, 0.9);
  g.add(cab);
  for (const [px, pz] of [[0.4, 0.22], [0.4, -0.22], [-0.4, 0.22], [-0.4, -0.22]]) {
    const p = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), col('#3a3238'));
    p.position.set(px, 0.25, pz);
    g.add(p);
  }
  R.add(g);
}

/** volcán nevado lejano (monte Baker), sin niebla para que se vea al fondo */
function volcan(R: THREE.Object3D, x: number, z: number, h: number) {
  const g = new THREE.Group();
  g.position.set(x, -20, z);
  const roca = new THREE.MeshBasicMaterial({ color: '#8f9fc0', fog: false });
  const nieve = new THREE.MeshBasicMaterial({ color: '#f4f6fb', fog: false });
  const sombra = new THREE.MeshBasicMaterial({ color: '#c9d3ea', fog: false });
  const base = new THREE.Mesh(new THREE.ConeGeometry(h * 1.5, h, 9, 1, true), roca);
  base.position.y = h / 2;
  g.add(base);
  const top = new THREE.Mesh(new THREE.ConeGeometry(h * 0.78, h * 0.52, 9), nieve);
  top.position.y = h * 0.74;
  g.add(top);
  // ladera nevada en sombra (da volumen)
  const s = new THREE.Mesh(new THREE.ConeGeometry(h * 0.8, h * 0.5, 9, 1, false, Math.PI * 0.15, Math.PI * 0.8), sombra);
  s.position.set(0, h * 0.74, 0.5);
  g.add(s);
  for (const k of [-1, 1]) {
    const hombro = new THREE.Mesh(new THREE.ConeGeometry(h * 0.9, h * 0.6, 8), roca);
    hombro.position.set(k * h * 1.1, h * 0.3, 40);
    g.add(hombro);
    const n2 = new THREE.Mesh(new THREE.ConeGeometry(h * 0.34, h * 0.22, 8), nieve);
    n2.position.set(k * h * 1.1, h * 0.52, 40);
    g.add(n2);
  }
  g.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = false;
  });
  R.add(g);
}

/** buque de guerra británico de 1859: casco negro con franja blanca de troneras, tres palos, chimenea, enseña */
export function fragata(M: Mundo, x: number, z: number, yaw: number, s: number, seed: number, velas: boolean, mercante = false) {
  const R = M.root;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  g.scale.setScalar(s);
  const L = 60;
  const B = 13;
  // planta del casco: proa afilada (+x), popa redonda
  const sh = new THREE.Shape();
  sh.moveTo(-L / 2, -B / 2 + 1.5);
  sh.quadraticCurveTo(-L / 2, -B / 2, -L / 2 + 3, -B / 2);
  sh.lineTo(L * 0.18, -B / 2);
  sh.quadraticCurveTo(L * 0.42, -B / 2 + 0.5, L / 2, 0);
  sh.quadraticCurveTo(L * 0.42, B / 2 - 0.5, L * 0.18, B / 2);
  sh.lineTo(-L / 2 + 3, B / 2);
  sh.quadraticCurveTo(-L / 2, B / 2, -L / 2, B / 2 - 1.5);
  sh.closePath();
  const casco = (h: number, y0: number, color: string, k = 1) => {
    const geo = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 10 });
    geo.rotateX(-Math.PI / 2);
    const m = mesh(geo, col(color));
    m.position.y = y0;
    m.scale.set(k, 1, k);
    g.add(m);
    return m;
  };
  casco(4.2, -2.2, '#1d1b22');
  casco(1.5, 2.0, mercante ? '#7a4a2a' : '#f1ece0', 1.004);
  casco(1.6, 3.5, '#1d1b22');
  // cubierta
  const cub = mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), lam('cubierta', () => ({ map: rep(planksHD(), 6, 2) })), false);
  cub.position.y = 5.05;
  g.add(cub);
  // troneras negras en la franja blanca, por los dos costados
  const port = col('#141218');
  for (const sz of mercante ? [] : [-1, 1])
    for (let k = 0; k < 13; k++) {
      const px = -L / 2 + 6 + k * 3.4;
      if (px > L * 0.3) continue;
      caja(g, 1.1, 0.9, 0.3, port, px, 2.75, sz * (B / 2 + 0.02));
    }
  // palos, vergas y velas
  const madera = col('#6a4a30');
  const vela = col('#f3eee2', true);
  for (const [mx, mh] of [[16, 34], [1, 38], [-15, 30]] as const) {
    const m = mesh(new THREE.CylinderGeometry(0.35, 0.55, mh, 8), madera);
    m.position.set(mx, 5 + mh / 2, 0);
    g.add(m);
    for (let k = 0; k < 3; k++) {
      const y = 5 + mh * (0.36 + k * 0.24);
      const w = 22 - k * 5.5;
      const v = mesh(new THREE.CylinderGeometry(0.22, 0.22, w, 6).rotateX(Math.PI / 2), madera);
      v.position.set(mx, y, 0);
      g.add(v);
      if (velas && k < 2) {
        // vela desplegada, combada por el viento
        const vh = mh * 0.2;
        const geo = new THREE.PlaneGeometry(w * 0.92, vh, 8, 4);
        const p = geo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < p.count; i++) {
          const u = p.getX(i) / (w * 0.46);
          const vv = p.getY(i) / vh;
          p.setZ(i, (1 - u * u) * (0.9 - vv * 0.6) * 1.6);
        }
        geo.computeVertexNormals();
        geo.rotateY(Math.PI / 2);
        const sv = new THREE.Mesh(geo, vela);
        sv.position.set(mx + 0.6, y - vh / 2 - 0.3, 0);
        sv.castShadow = true;
        g.add(sv);
      } else {
        // vela aferrada sobre la verga
        const f = mesh(new THREE.CylinderGeometry(0.45, 0.45, w * 0.85, 8).rotateX(Math.PI / 2), vela);
        f.position.set(mx, y + 0.45, 0);
        g.add(f);
      }
    }
    // cofa
    const cofa = mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.3, 10), madera);
    cofa.position.set(mx, 5 + mh * 0.52, 0);
    g.add(cofa);
  }
  // chimenea de vapor entre trinquete y mayor (los mercantes de vela no llevan)
  if (!mercante) {
    const ch = mesh(new THREE.CylinderGeometry(1.2, 1.25, 8, 12), col('#26232a'));
    ch.position.set(8.5, 9, 0);
    g.add(ch);
    const aro = mesh(new THREE.CylinderGeometry(1.32, 1.32, 0.6, 12), col('#c9a046'));
    aro.position.set(8.5, 12.5, 0);
    g.add(aro);
  }
  // bauprés
  const bp = mesh(new THREE.CylinderGeometry(0.25, 0.4, 18, 6).rotateZ(-Math.PI / 2 + 0.32), madera);
  bp.position.set(L / 2 + 6, 8, 0);
  g.add(bp);
  // jarcia: obenques de cada palo a los costados
  const cabo = col('#3a2e28');
  for (const [mx, mh] of [[16, 34], [1, 38], [-15, 30]] as const)
    for (const sz of [-1, 1]) {
      const a = new THREE.Vector3(mx, 5 + mh * 0.85, 0);
      const b = new THREE.Vector3(mx - 3, 5, sz * (B / 2));
      const l = a.distanceTo(b);
      const c = mesh(new THREE.CylinderGeometry(0.06, 0.06, l, 4), cabo, false);
      c.position.copy(a).add(b).multiplyScalar(0.5);
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      g.add(c);
    }
  // enseña blanca en la popa (ondea)
  const asta = mesh(new THREE.CylinderGeometry(0.12, 0.12, 9, 6), madera);
  asta.position.set(-L / 2 - 0.5, 9, 0);
  g.add(asta);
  const geo = new THREE.PlaneGeometry(7, 3.7, 12, 3);
  geo.translate(-3.5, 0, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const x0 = Float32Array.from({ length: pos.count }, (_, i) => pos.getX(i));
  const en = new THREE.Mesh(geo, lam('ensena', () => ({ map: ENSENA(), side: THREE.DoubleSide })));
  en.position.set(-L / 2 - 0.6, 11.2, 0);
  g.add(en);
  M.anim.push((t) => {
    for (let i = 0; i < pos.count; i++) {
      const u = -x0[i] / 7;
      pos.setZ(i, Math.sin(u * 5 - t * 4 + seed) * 0.5 * u);
    }
    pos.needsUpdate = true;
    // balanceo suave al ancla
    g.rotation.z = Math.sin(t * 0.6 + seed) * 0.012;
    g.position.y = Math.sin(t * 0.8 + seed * 2) * 0.15;
  });
  R.add(g);
}

/** tienda de campaña de lona (campamento americano) */
function tienda(R: THREE.Object3D, x: number, z: number, yaw: number) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  const tri = new THREE.Shape([new THREE.Vector2(-1.25, 0), new THREE.Vector2(1.25, 0), new THREE.Vector2(0, 2.1)]);
  const geo = new THREE.ExtrudeGeometry(tri, { depth: 3, bevelEnabled: false });
  geo.translate(0, 0, -1.5);
  const m = mesh(geo, col('#ece3cc', true));
  g.add(m);
  const puerta = mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1.4)])), col('#4a3f36'), false);
  puerta.position.z = 1.52;
  g.add(puerta);
  for (const sz of [-1, 1]) {
    const p = mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 5), col('#8a6a4a'));
    p.position.set(0, 1.2, sz * 1.55);
    g.add(p);
  }
  R.add(g);
}

/** cañón de campaña sobre ruedas */
function canon(R: THREE.Object3D, x: number, z: number, yaw: number) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  const madera = col('#6a4428');
  for (const s of [-1, 1]) {
    const rueda = mesh(new THREE.TorusGeometry(0.62, 0.07, 6, 18), madera);
    rueda.position.set(0, 0.68, s * 0.62);
    g.add(rueda);
    for (let k = 0; k < 6; k++) {
      const r = mesh(new THREE.BoxGeometry(0.06, 1.2, 0.06), madera);
      r.position.set(0, 0.68, s * 0.62);
      r.rotation.z = (k * Math.PI) / 6;
      g.add(r);
    }
  }
  const eje = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 6).rotateX(Math.PI / 2), col('#2e2c30'));
  eje.position.y = 0.68;
  g.add(eje);
  const cola = mesh(new THREE.BoxGeometry(2.0, 0.18, 0.3), madera);
  cola.position.set(-0.95, 0.42, 0);
  cola.rotation.z = 0.3;
  g.add(cola);
  const tubo = mesh(new THREE.CylinderGeometry(0.11, 0.18, 1.9, 12).rotateZ(-Math.PI / 2 + 0.08), col('#3a3a3e'));
  tubo.position.set(0.45, 0.95, 0);
  g.add(tubo);
  // balas apiladas
  for (let k = 0; k < 4; k++) {
    const b = mesh(new THREE.SphereGeometry(0.11, 8, 6), col('#2a2a2e'));
    b.position.set(-0.6 + (k % 3) * 0.22, 0.11 + (k > 2 ? 0.18 : 0), 1.2);
    g.add(b);
  }
  R.add(g);
}

/** reducto de tierra: talud con gaviones de mimbre delante de los cañones */
function reducto(R: THREE.Object3D, x: number, z: number, yaw: number, w: number) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  const sh = new THREE.Shape([new THREE.Vector2(-1.4, 0), new THREE.Vector2(1.4, 0), new THREE.Vector2(0.5, 1.1), new THREE.Vector2(-0.5, 1.1)]);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false });
  geo.translate(0, 0, -w / 2);
  geo.rotateY(Math.PI / 2);
  g.add(mesh(geo, col('#9a7a56', true)));
  const top = mesh(new THREE.BoxGeometry(w, 0.08, 1.0), lam('reductoTop', () => ({ map: rep(grassHD(), w / 3, 0.4), color: '#d6e2b0' })));
  top.position.set(0, 1.12, 0);
  g.add(top);
  for (let k = 0; k < Math.round(w / 0.9); k++) {
    const gv = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.9, 10), col('#b49a6a', true));
    gv.position.set(-w / 2 + 0.45 + k * 0.9, 1.55, -0.1);
    g.add(gv);
  }
  R.add(g);
}

/** muelle de madera sobre pilotes que entra en el agua (+x a lo largo) */
function muelle(R: THREE.Object3D, x: number, z: number, yaw: number, len: number) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  const t = mesh(new THREE.BoxGeometry(len, 0.2, 3.2), lam('muelleM', () => ({ map: rep(planksHD(), len / 3, 1) })));
  t.position.set(len / 2, 1.1, 0);
  g.add(t);
  for (let k = 0; k <= len / 3; k++)
    for (const s of [-1, 1]) {
      const p = mesh(new THREE.CylinderGeometry(0.16, 0.16, 3.2, 7), col('#5a4a3a'));
      p.position.set(k * 3, -0.4, s * 1.5);
      g.add(p);
    }
  // barriles y cajas de la Compañía
  for (let k = 0; k < 3; k++) {
    const b = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.85, 12), col('#8a5a34'));
    b.position.set(2 + k * 0.75, 1.62, 0.9);
    g.add(b);
  }
  caja(g, 0.9, 0.7, 0.9, col('#a87a4c'), 5.2, 1.55, -0.9);
  R.add(g);
}

/** bote de remos varado */
function bote(R: THREE.Object3D, x: number, z: number, yaw: number) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  const sh = new THREE.Shape();
  sh.moveTo(-2.2, -0.7);
  sh.lineTo(1.4, -0.7);
  sh.quadraticCurveTo(2.4, -0.4, 2.6, 0);
  sh.quadraticCurveTo(2.4, 0.4, 1.4, 0.7);
  sh.lineTo(-2.2, 0.7);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.7, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  g.add(mesh(geo, col('#f0ebe0')));
  const borde = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false }).rotateX(-Math.PI / 2), col('#2e5a8a'));
  borde.position.y = 0.6;
  g.add(borde);
  g.rotation.z = 0.08;
  R.add(g);
}

/** tronco de deriva en la playa */
function tronco(R: THREE.Object3D, x: number, z: number, yaw: number, len: number) {
  const t = mesh(new THREE.CylinderGeometry(0.28, 0.36, len, 9).rotateZ(Math.PI / 2), col('#c8b8a0', true));
  t.position.set(x, 0.26, z);
  t.rotation.y = yaw;
  R.add(t);
}

/** anillo de abetos dejando libre el pasillo de cámara (+z) y, si se pide, la vista al mar (-z) */
function abetos(R: THREE.Object3D, n: number, r0: number, r1: number, seed: number, libreMar: number) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + hh(i, seed) * 0.3;
    const r = r0 + hh(i, seed + 1) * (r1 - r0);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const ang = Math.atan2(x, z);
    if (z > 0 && Math.abs(ang) < 0.75 && r < 40) continue;
    if (z < 0 && Math.abs(Math.atan2(x, -z)) < libreMar) continue;
    pino(R, x, z, 11 + hh(i, seed + 2) * 9, i + seed);
  }
}

// ------------------------------------------------------------ lugares
/** granja de colono en la isla, con la granja de la Compañía y el mar al fondo */
export function islaGranja(M: Mundo, v: number, noche: boolean) {
  const R = M.root;
  // prado (120 x 120) y el mar alrededor, más abajo
  suelo(R, PRADO(), 240, 4, 0, 10, 0, '#e8dc9c');
  agua(R, 4000, 4000, 0, -1000, -0.6);
  // orilla de grava al fondo
  franja(R, GRAVA(), 240, 16, 3, 0, -116, 0, -0.2);
  // huerto de patatas donde pasa todo
  huerto(R, 0.5, -2.3, 14, 6, 7 + v);
  cabana(R, -10.5, -9, 0.35, 7.5, 5.5, 3.0);
  mastilBandera(M, -5.6, -9.5, 7.5, BANDERA_US());
  // pozo y carretilla junto a la cabaña
  const pozo = mesh(new THREE.CylinderGeometry(0.7, 0.75, 0.8, 12), col('#9a9088', true));
  pozo.position.set(-5.5, 0.4, -5.6);
  R.add(pozo);
  caja(R, 0.08, 1.6, 0.08, col('#6a4426'), -6.1, 0.8, -5.6);
  caja(R, 0.08, 1.6, 0.08, col('#6a4426'), -4.9, 0.8, -5.6);
  caja(R, 1.5, 0.1, 0.1, col('#6a4426'), -5.5, 1.6, -5.6);
  // cercas
  cercaZigzag(R, -16, -13, 16, -12);
  cercaZigzag(R, -16, -13, -17, 14);
  cercaZigzag(R, 16, -12, 17, 14);
  // granja de la Compañía de la Bahía de Hudson (encalada) con la Union Jack, y sus ovejas
  for (const [bx, bz, w, d, h, yaw] of [[26, -48, 10, 6, 4, -0.4], [36, -42, 6, 5, 3.4, -0.5], [20, -56, 7, 5, 3.6, -0.3]] as const)
    casa(R, bx, bz, yaw, w, d, h, { pared: '#efe9dc', contra: '#2f5a3e', tejado: '#6a5a50', madera: false }, `hbc${bx}`);
  mastilBandera(M, 30, -40, 9, BANDERA_UK(), 3);
  for (let k = 0; k < 16; k++) oveja(R, -6 + hh(k, 3 + v) * 40, -20 - hh(k, 4 + v) * 26, hh(k, 5) * TAU, k);
  // arbustos y rocas en el borde del prado
  for (let k = 0; k < 10; k++) arbusto(R, -30 + hh(k, 61) * 60, -16 - hh(k, 62) * 6, 0.9 + hh(k, 63) * 0.5, k + 3);
  for (let k = 0; k < 6; k++) roca(R, -40 + hh(k, 71) * 80, 12 + hh(k, 72) * 20, 0.6 + hh(k, 73), k, '#8d8a86');
  // abetos alrededor, dejando ver el estrecho y el volcán
  abetos(R, 120, 34, 95, 11 + v, 0.55);
  // islas cubiertas de bosque en el estrecho y el monte Baker al fondo
  for (let k = 0; k < 4; k++) {
    const i = mesh(new THREE.SphereGeometry(1, 20, 8, 0, TAU, 0, Math.PI / 2), col('#4f7d52'), false);
    i.position.set(-420 + k * 300, -1, -520 - k * 90);
    i.scale.set(110 + k * 20, 28 + k * 6, 50);
    R.add(i);
  }
  volcan(R, 300, -1500, 300);
  if (noche) return;
}

/** bahía con el campamento americano, el muelle de la Compañía y los buques británicos */
export function bahiaGuerra(M: Mundo, v: number, noche: boolean) {
  const R = M.root;
  // playa de grava y prado detrás
  suelo(R, GRAVA(), 240, 3, 0, 114, 0);
  suelo(R, PRADO(), 240, 4, 0, 250, 0.02, '#e8dc9c');
  agua(R, 4000, 2000, 0, -1006, 0.03);
  const espuma = new THREE.Mesh(new THREE.PlaneGeometry(900, 1.0).rotateX(-Math.PI / 2), col('#f6f2e8'));
  espuma.position.set(0, 0.05, -6.2);
  R.add(espuma);
  // muelle de la Compañía (a la izquierda) con un bote
  muelle(R, -11, -5, Math.PI / 2 + 0.1, 30);
  bote(R, -6.5, -4.6, 0.3);
  // campamento americano a la derecha y detrás
  for (const [tx, tz, yaw] of [[11, 1, -0.3], [14.5, 2.5, -0.3], [18, 4, -0.3], [12.5, 8, -0.2], [16.2, 9.5, -0.2], [9.5, 12, 0.1]] as const) tienda(R, tx, tz, yaw);
  reducto(R, -9.5, 4.5, 0.25, 7);
  canon(R, -11.5, 3.4, Math.PI / 2 + 0.6);
  canon(R, -8.2, 3.0, Math.PI / 2 + 0.45);
  mastilBandera(M, 7, -2.2, 8.5, BANDERA_US(), 3);
  // hoguera apagada, troncos de deriva y rocas
  for (const [x, z, yaw, l] of [[3.5, 5.5, 0.4, 4], [-4, 7, -0.2, 5.5], [20, -2, 0.9, 6], [-18, 1, 0.3, 5]] as const) tronco(R, x, z, yaw, l);
  for (let k = 0; k < 14; k++) roca(R, -40 + hh(k, 81 + v) * 80, -5 + hh(k, 82) * 30, 0.4 + hh(k, 83) * 0.9, k, '#8a8580');
  // guijarros y conchas sueltas cerca de los personajes (la grava de cerca no se ve lisa)
  for (let k = 0; k < 70; k++) {
    const gx = -14 + hh(k, 111 + v) * 28;
    const gz = -5 + hh(k, 112 + v) * 20;
    const gr = mesh(new THREE.DodecahedronGeometry(0.09 + hh(k, 113) * 0.12, 0), col(['#b3a894', '#c9bfac', '#a39884', '#d6ccb8'][k % 4], true), false);
    gr.position.set(gx, 0.03, gz);
    gr.scale.y = 0.55;
    gr.rotation.y = hh(k, 114) * TAU;
    R.add(gr);
  }
  // cinco buques de guerra fondeados
  const barcos: [number, number, number, number, boolean][] = [
    [-70, -150, 0.25, 1, true],
    [10, -190, -0.15, 1.1, false],
    [95, -165, 0.4, 0.95, true],
    [-150, -260, 0.1, 1, false],
    [170, -280, -0.3, 1, false],
  ];
  barcos.forEach(([x, z, yaw, s, velas], i) => fragata(M, x, z, yaw, s, i + v, velas));
  // cabos con bosque a los lados de la bahía, bosque detrás de la playa
  for (const s of [-1, 1]) {
    const cabo = mesh(new THREE.SphereGeometry(1, 24, 10, 0, TAU, 0, Math.PI / 2), lam('caboVerde', () => ({ map: rep(grassHD(), 20, 8), color: '#7da06a' })), false);
    cabo.position.set(s * 260, -2, -120);
    cabo.scale.set(120, 36, 260);
    R.add(cabo);
    for (let k = 0; k < 40; k++) {
      const a = hh(k, 91 + s) * TAU;
      const rr = Math.sqrt(hh(k, 92 + s)) * 0.85;
      const px = s * 260 + Math.cos(a) * 120 * rr;
      const pz = -120 + Math.sin(a) * 260 * rr;
      const y = 36 * Math.sqrt(Math.max(0, 1 - rr * rr)) - 2;
      const p = pino(R, px, pz, 16 + hh(k, 93) * 10, k + 5);
      p.position.y = y;
    }
  }
  for (let i = 0; i < 70; i++) {
    const x = -90 + hh(i, 101 + v) * 180;
    const z = 34 + hh(i, 102 + v) * 60;
    if (Math.abs(x) < 14 && z < 50) continue;
    pino(R, x, z, 12 + hh(i, 103) * 9, i + 40);
  }
  volcan(R, -260, -1600, 320);
  if (noche) return;
}
