// San Francisco en las décadas de 1850-1870 (Emperador Norton), reutilizable para cualquier historia del Oeste urbano:
//   sanfran  → calle comercial: fachadas italianizantes de madera y ladrillo pintadas, con cornisa de ménsulas,
//              escaparates y letreros; aceras de tablones con porches, faroles de gas, postes de telégrafo, carros y
//              toneles; al fondo de la calle, la bahía con veleros y las colinas.
//   muellesf → muelle de madera con sacos de arroz, toneles y un velero amarrado; la bahía, la isla de Yerba Buena y
//              las colinas de Oakland. Variante 2: el puente de la bahía (1936) cruza el fondo.
// Mismas reglas que lugares.ts: personajes en x -4..4, z -3..3; la cámara va delante (z 2..16) y a los lados.
import * as THREE from 'three';
import { Mundo } from './base';
import { cobbleHD, ctex, grassHD, planksHD, rep } from '../skill/paint';
import { agua, caja, col, farola, franja, hh, lam, mesh, suelo } from './kit';
import { carreta, tonel } from './medieval';
import { BANDERA_US, fragata, mastilBandera } from './sanjuan';

const TAU = Math.PI * 2;
const P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function viga(R: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material, rad = 6) {
  const d = b.clone().sub(a);
  const m = mesh(new THREE.CylinderGeometry(r, r, d.length(), rad, 1), mat, false);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(P(0, 1, 0), d.normalize());
  R.add(m);
  return m;
}

// ------------------------------------------------------------ texturas
const LETREROS = ['DAILY EVENING BULLETIN', 'RESTAURANT', 'THEATRE', 'DRY GOODS', 'BANK', 'HOTEL', 'SALOON', 'HARDWARE', 'TOBACCO', 'BAKERY', 'TAILOR', 'DRUG STORE'];
const PINTURAS = [
  { muro: '#e9d9b6', trim: '#f6f0e2', tienda: '#2f5a46' },
  { muro: '#b8664a', trim: '#efe6d2', tienda: '#2a3f6a' },
  { muro: '#d7c8a0', trim: '#7a3a2a', tienda: '#5a3a2a' },
  { muro: '#9fb3a2', trim: '#f4eee0', tienda: '#7a2a2a' },
  { muro: '#e6c79a', trim: '#5a4a3a', tienda: '#2f5a46' },
  { muro: '#c9a8a0', trim: '#f4eee0', tienda: '#3a4a6a' },
  { muro: '#a8553e', trim: '#e9dcc0', tienda: '#1f3a2e' },
  { muro: '#dfe3d6', trim: '#4a5a6a', tienda: '#8a4a2a' },
];

/** fachada italianizante del San Francisco de 1860: tablas o ladrillo pintado, ventanas altas con frontón,
 *  escaparate abajo con letrero. wm x hm en metros (64 px por metro). */
const FACHADA_SF = (key: string, wm: number, hm: number, pisos: number, pi: number, letrero: string | null, ladrillo: boolean) =>
  ctex('sf' + key + wm + hm + pisos + pi + letrero + ladrillo, Math.round(wm * 64), Math.round(hm * 64), (g, r) => {
    const W = wm * 64;
    const H = hm * 64;
    const k = 64;
    const c = PINTURAS[pi % PINTURAS.length];
    g.fillStyle = c.muro;
    g.fillRect(0, 0, W, H);
    if (ladrillo) {
      for (let y = 0; y < H; y += 7) {
        const off = (y / 7) % 2 ? 0 : 9;
        for (let x = -off; x < W; x += 18) {
          g.fillStyle = `rgba(${r() < 0.5 ? '90,40,25' : '255,230,210'},${0.06 + r() * 0.08})`;
          g.fillRect(x + 1, y + 1, 16, 5);
        }
        g.fillStyle = 'rgba(240,225,205,0.35)';
        g.fillRect(0, y, W, 1);
      }
    } else {
      // tablas horizontales (tingladillo)
      for (let y = 0; y < H; y += 12) {
        g.fillStyle = 'rgba(60,40,30,0.16)';
        g.fillRect(0, y + 10, W, 2);
        g.fillStyle = 'rgba(255,255,255,0.10)';
        g.fillRect(0, y, W, 3);
      }
    }
    // manchas de intemperie
    for (let i = 0; i < (W * H) / 1400; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '255,250,235' : '90,70,50'},${0.03 + r() * 0.04})`;
      g.beginPath();
      g.ellipse(r() * W, r() * H, 8 + r() * 30, 5 + r() * 14, r() * 3, 0, TAU);
      g.fill();
    }
    const bajo = 4.2 * k; // planta baja (tienda)
    const piso = (H - bajo - 1.2 * k) / Math.max(1, pisos - 1);
    // cornisa con ménsulas
    g.fillStyle = c.trim;
    g.fillRect(0, 0, W, 0.9 * k);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(0, 0.9 * k, W, 0.12 * k);
    for (let x = 0.3 * k; x < W; x += 0.9 * k) {
      g.fillStyle = c.trim;
      g.fillRect(x, 0.9 * k, 0.22 * k, 0.45 * k);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(x + 0.17 * k, 0.9 * k, 0.05 * k, 0.45 * k);
    }
    // ventanas altas de guillotina con frontón
    const nv = Math.max(2, Math.round(wm / 1.9));
    for (let p = 0; p < pisos - 1; p++) {
      const y0 = 1.5 * k + p * piso;
      for (let i = 0; i < nv; i++) {
        const cx = (W / nv) * (i + 0.5);
        const ww = 0.85 * k;
        const wh = Math.min(piso * 0.62, 2.0 * k);
        const x0 = cx - ww / 2;
        const yy = y0 + piso * 0.18;
        // frontón
        g.fillStyle = c.trim;
        g.beginPath();
        if ((i + p + pi) % 2) {
          g.moveTo(x0 - 0.15 * k, yy - 0.05 * k);
          g.lineTo(cx, yy - 0.45 * k);
          g.lineTo(x0 + ww + 0.15 * k, yy - 0.05 * k);
        } else {
          g.ellipse(cx, yy - 0.02 * k, ww / 2 + 0.15 * k, 0.32 * k, 0, Math.PI, TAU);
        }
        g.fill();
        // marco, cristales y travesaño
        g.fillStyle = c.trim;
        g.fillRect(x0 - 0.1 * k, yy, ww + 0.2 * k, wh + 0.2 * k);
        const gr = g.createLinearGradient(0, yy, 0, yy + wh);
        gr.addColorStop(0, '#3e5a78');
        gr.addColorStop(1, '#22344a');
        g.fillStyle = gr;
        g.fillRect(x0, yy + 0.08 * k, ww, wh);
        g.fillStyle = c.trim;
        g.fillRect(x0, yy + wh / 2, ww, 0.07 * k);
        g.fillRect(cx - 0.03 * k, yy, 0.06 * k, wh);
        // reflejo
        g.fillStyle = 'rgba(220,235,255,0.25)';
        g.beginPath();
        g.moveTo(x0 + 0.1 * k, yy + 0.15 * k);
        g.lineTo(x0 + 0.35 * k, yy + 0.15 * k);
        g.lineTo(x0 + 0.1 * k, yy + 0.6 * k);
        g.fill();
        // alféizar
        g.fillStyle = c.trim;
        g.fillRect(x0 - 0.18 * k, yy + wh + 0.15 * k, ww + 0.36 * k, 0.14 * k);
        // contraventanas en algunas
        if ((i + pi) % 3 === 0) {
          g.fillStyle = c.tienda;
          g.fillRect(x0 - 0.42 * k, yy + 0.05 * k, 0.3 * k, wh);
          g.fillRect(x0 + ww + 0.12 * k, yy + 0.05 * k, 0.3 * k, wh);
        }
      }
      // línea de piso
      g.fillStyle = c.trim;
      g.fillRect(0, y0 + piso - 0.1 * k, W, 0.12 * k);
    }
    // planta baja: escaparates con pilastras, puerta y letrero
    const yb = H - bajo;
    g.fillStyle = c.tienda;
    g.fillRect(0, yb, W, bajo);
    const np = Math.max(2, Math.round(wm / 2.6));
    for (let i = 0; i < np; i++) {
      const x0 = (W / np) * i + 0.25 * k;
      const ww = W / np - 0.5 * k;
      const puerta = i === Math.floor(np / 2);
      const gr = g.createLinearGradient(0, yb + 1.4 * k, 0, H);
      gr.addColorStop(0, '#4a6a88');
      gr.addColorStop(1, '#1e2c3a');
      g.fillStyle = gr;
      if (puerta) g.fillRect(x0 + ww * 0.25, yb + 1.4 * k, ww * 0.5, bajo - 1.4 * k);
      else g.fillRect(x0, yb + 1.4 * k, ww, bajo - 2.2 * k);
      // mercancía tras el cristal
      if (!puerta)
        for (let m = 0; m < 6; m++) {
          g.fillStyle = ['#d9a441', '#b8452e', '#e8e0cc', '#5a7a4a', '#8a5a9a'][(m + i + pi) % 5];
          g.fillRect(x0 + 0.15 * k + m * (ww / 6), H - 1.3 * k - r() * 0.6 * k, ww / 8, 0.35 * k);
        }
      g.fillStyle = 'rgba(220,235,255,0.18)';
      g.fillRect(x0 + 0.1 * k, yb + 1.5 * k, ww * 0.18, bajo - 2.6 * k);
      // zócalo
      g.fillStyle = c.trim;
      if (!puerta) g.fillRect(x0, H - 0.8 * k, ww, 0.8 * k);
    }
    for (let i = 0; i <= np; i++) {
      g.fillStyle = c.trim;
      g.fillRect((W / np) * i - 0.14 * k, yb, 0.28 * k, bajo);
    }
    // letrero
    g.fillStyle = c.trim;
    g.fillRect(0.2 * k, yb + 0.15 * k, W - 0.4 * k, 1.05 * k);
    g.fillStyle = '#1f1a17';
    g.fillRect(0.3 * k, yb + 0.25 * k, W - 0.6 * k, 0.85 * k);
    if (letrero) {
      g.fillStyle = '#f2d27a';
      const fs = Math.min(0.62 * k, ((W - 1.0 * k) / letrero.length) * 1.55);
      g.font = `bold ${fs}px Georgia, serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(letrero, W / 2, yb + 0.68 * k);
    }
  });

// ------------------------------------------------------------ piezas
/** edificio comercial de 2 a 4 pisos con cornisa saliente y, a veces, mirador */
function edificioSF(R: THREE.Object3D, x: number, z: number, yaw: number, w: number, d: number, h: number, i: number, letrero: string | null) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  const pisos = Math.max(2, Math.round((h - 4.4) / 3.2) + 1);
  const ladrillo = i % 3 === 1;
  const fF = FACHADA_SF(`F${i}`, w, h, pisos, i, letrero, ladrillo);
  const fL = FACHADA_SF(`L${i % 5}`, d, h, pisos, i + 3, null, ladrillo);
  const mF = lam(`sfF${i}${w}${h}${letrero}`, () => ({ map: fF }));
  const mL = lam(`sfL${i % 5}${d}${h}${i}`, () => ({ map: fL }));
  const techo = col('#4a4448');
  const body = mesh(new THREE.BoxGeometry(w, h, d), [mL, mL, techo, techo, mF, mF]);
  body.position.y = h / 2;
  g.add(body);
  const c = PINTURAS[i % PINTURAS.length];
  // cornisa saliente arriba
  caja(g, w + 0.5, 0.45, 0.7, col(c.trim), 0, h - 0.2, d / 2 + 0.2);
  caja(g, w + 0.3, 0.6, 0.3, col(c.trim), 0, h + 0.3, d / 2 - 0.05);
  // mirador (bay window) en el primer piso de algunos
  if (i % 2 === 0 && h > 9) {
    const m = mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.6, 6, 1, false, -Math.PI / 2, Math.PI), col(c.muro));
    m.position.set(0, 5.6, d / 2);
    m.rotation.y = Math.PI;
    g.add(m);
    for (let k = 0; k < 3; k++) {
      const a = -Math.PI / 2 + (k + 0.5) * (Math.PI / 3);
      const v = mesh(new THREE.BoxGeometry(0.6, 1.5, 0.04), col('#2e4560'), false);
      v.position.set(Math.sin(a) * 1.02, 5.7, d / 2 + Math.cos(a) * 1.02);
      v.rotation.y = a;
      g.add(v);
    }
    caja(g, 2.4, 0.18, 1.3, col(c.trim), 0, 7.0, d / 2 + 0.45);
  }
  R.add(g);
  return g;
}

/** porche sobre la acera: tablones y postes con tejadillo */
function porche(R: THREE.Object3D, x: number, z0: number, z1: number, lado: number) {
  const mat = col('#7a5a3e');
  const tej = lam('porcheTej', () => ({ map: rep(planksHD(), 1, 3), color: '#a88a6a' }));
  const len = Math.abs(z1 - z0);
  const zc = (z0 + z1) / 2;
  const t = mesh(new THREE.BoxGeometry(3.2, 0.12, len), tej);
  t.position.set(x - lado * 0.2, 3.6, zc);
  t.rotation.z = lado * 0.12;
  R.add(t);
  for (let zz = Math.min(z0, z1); zz <= Math.max(z0, z1); zz += 4.2) {
    const p = mesh(new THREE.CylinderGeometry(0.09, 0.1, 3.5, 8), mat);
    p.position.set(x - lado * 1.5, 1.75, zz);
    R.add(p);
    // poste de amarre para caballos
    if (hh(zz, lado) < 0.4) {
      caja(R, 0.12, 1.0, 0.12, mat, x - lado * 2.2, 0.5, zz + 1.4);
      caja(R, 0.08, 0.08, 1.6, mat, x - lado * 2.2, 0.95, zz + 2.0);
    }
  }
}

/** poste de telégrafo con travesaño */
function poste(R: THREE.Object3D, x: number, z: number) {
  const p = mesh(new THREE.CylinderGeometry(0.1, 0.14, 8, 7), col('#6a5240'));
  p.position.set(x, 4, z);
  R.add(p);
  caja(R, 1.6, 0.12, 0.12, col('#6a5240'), x, 7.4, z);
  for (const s of [-0.6, 0, 0.6]) {
    const ais = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 6), col('#5a8a6a'), false);
    ais.position.set(x + s, 7.55, z);
    R.add(ais);
  }
}

/** saco de arroz (lona clara con letras) */
const SACO = () =>
  ctex('sacoArroz', 256, 256, (g, r) => {
    g.fillStyle = '#e8dcbc';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '160,130,90' : '255,250,235'},${0.12 + r() * 0.15})`;
      g.fillRect(r() * 256, r() * 256, 2, 1);
    }
    g.fillStyle = '#8a2a2a';
    g.font = 'bold 54px Georgia, serif';
    g.textAlign = 'center';
    g.fillText('RICE', 128, 120);
    g.font = 'bold 30px Georgia, serif';
    g.fillStyle = '#3a4a6a';
    g.fillText('PERU', 128, 170);
  });
function saco(R: THREE.Object3D, x: number, y: number, z: number, yaw: number) {
  const geo = new THREE.BoxGeometry(0.95, 0.42, 0.62, 4, 2, 3);
  const pos = geo.attributes.position;
  for (let k = 0; k < pos.count; k++) {
    const px = pos.getX(k) / 0.475;
    const py = pos.getY(k) / 0.21;
    const pz = pos.getZ(k) / 0.31;
    const b = 1 - 0.18 * (px * px) * (py * py + pz * pz) * 0.5;
    pos.setY(k, pos.getY(k) * (1 - 0.15 * px * px));
    pos.setZ(k, pos.getZ(k) * b);
  }
  geo.computeVertexNormals();
  const m = mesh(geo, lam('saco', () => ({ map: SACO() })));
  m.position.set(x, y + 0.21, z);
  m.rotation.y = yaw;
  R.add(m);
}

/** colinas doradas de verano de California, al otro lado de la bahía */
function colinasBahia(R: THREE.Object3D, seed: number, z: number) {
  const m = lam('colinaCA', () => ({ map: rep(grassHD(), 30, 10), color: '#d8c48a' }));
  for (let k = 0; k < 9; k++) {
    const h = mesh(new THREE.SphereGeometry(1, 28, 12, 0, TAU, 0, Math.PI / 2), m, false);
    h.position.set(-900 + k * 230 + hh(k, seed) * 80, -3, z - hh(k, seed + 1) * 200);
    h.scale.set(180 + hh(k, seed + 2) * 120, 60 + hh(k, seed + 3) * 70, 120);
    R.add(h);
  }
}

/** el puente de la bahía (1936): dos tramos colgantes con anclaje central, plateado */
function puenteBahia(M: Mundo, ax: number, az: number, ang: number) {
  // se arma a lo largo de x local (anclaje en tierra en x = -120) y se coloca en diagonal sobre la bahía
  const R = new THREE.Group();
  R.position.set(ax, 0, az);
  R.rotation.y = ang;
  M.root.add(R);
  R.position.x -= Math.cos(ang) * -120;
  R.position.z -= -Math.sin(ang) * -120;
  const x0 = 0;
  const z = 0;
  const plata = col('#c4cad3');
  const gris = col('#9aa2ae');
  const deckY = 58;
  // tablero
  const tablero = mesh(new THREE.BoxGeometry(1500, 6, 22), gris);
  tablero.position.set(x0 + 600, deckY, z);
  R.add(tablero);
  // pilas del tablero en los extremos
  for (const px of [x0 - 120, x0 + 1300]) {
    const pila = mesh(new THREE.BoxGeometry(18, deckY, 26), gris);
    pila.position.set(px, deckY / 2 - 2, z);
    R.add(pila);
  }
  // anclaje central
  const anc = mesh(new THREE.BoxGeometry(70, deckY + 40, 40), col('#b8bec8'));
  anc.position.set(x0 + 600, (deckY + 40) / 2 - 3, z);
  R.add(anc);
  const torres = [x0 + 60, x0 + 420, x0 + 780, x0 + 1140];
  const H = 160;
  for (const tx of torres) {
    for (const s of [-1, 1]) {
      const pata = mesh(new THREE.BoxGeometry(7, H, 6), plata);
      pata.position.set(tx, H / 2 - 3, z + s * 10);
      R.add(pata);
    }
    for (const y of [deckY + 30, deckY + 62, H - 12]) caja(R, 6, 7, 26, plata, tx, y, z);
    const base = mesh(new THREE.BoxGeometry(16, 10, 34), col('#8a929e'));
    base.position.set(tx, 2, z);
    R.add(base);
  }
  // cables (catenarias) y péndolas
  const cable = col('#d6dbe2');
  const tramo = (xa: number, ya: number, xb: number, yb: number, sag: number) => {
    const n = 24;
    for (const s of [-1, 1]) {
      let prev = P(xa, ya, z + s * 10);
      for (let i = 1; i <= n; i++) {
        const u = i / n;
        const y = ya + (yb - ya) * u - sag * 4 * u * (1 - u);
        const p = P(xa + (xb - xa) * u, y, z + s * 10);
        viga(R, prev, p, 0.9, cable, 5);
        if (i < n && i % 2 === 0 && y > deckY + 3) viga(R, p, P(p.x, deckY + 3, p.z), 0.25, cable, 4);
        prev = p;
      }
    }
  };
  // tramo oeste: anclaje en tierra (x0-120) → torre 1 → torre 2 → anclaje central
  tramo(x0 - 120, deckY + 4, torres[0], H - 6, 10);
  tramo(torres[0], H - 6, torres[1], H - 6, 88);
  tramo(torres[1], H - 6, x0 + 600, deckY + 34, 14);
  tramo(x0 + 600, deckY + 34, torres[2], H - 6, 14);
  tramo(torres[2], H - 6, torres[3], H - 6, 88);
  tramo(torres[3], H - 6, x0 + 1300, deckY + 4, 10);
}

// ------------------------------------------------------------ lugares
/** calle comercial de San Francisco (1860) con la bahía al fondo */
export function calleSF(M: Mundo, v: number, noche: boolean) {
  const R = M.root;
  // adoquines pardos (bloques de granito) y aceras de tablones
  suelo(R, cobbleHD(), 600, 3.0, 0, -60, 0, '#d6c2a2');
  const tabla = lam('aceraTabla', () => ({ map: rep(planksHD(), 1.2, 30) }));
  for (const s of [-1, 1]) {
    const a = mesh(new THREE.BoxGeometry(3.4, 0.22, 150), tabla);
    a.position.set(s * 8.3, 0.11, -40);
    R.add(a);
  }
  // fachadas a los dos lados (x = ±10), la calle baja hacia la bahía (-z)
  let zc = 26;
  let i = v;
  let li = v * 3;
  while (zc > -110) {
    const w = 6.5 + hh(i, 3) * 3;
    const h = 9 + Math.floor(hh(i, 5) * 3) * 3.2;
    const cerca = zc < 12 && zc > -30;
    edificioSF(R, -13, zc - w / 2, Math.PI / 2, w, 6, h, i, cerca || hh(i, 7) < 0.6 ? LETREROS[li++ % LETREROS.length] : null);
    edificioSF(R, 13, zc - w / 2, -Math.PI / 2, w, 6, h + (hh(i, 9) - 0.5) * 2, i + 4, cerca || hh(i, 8) < 0.6 ? LETREROS[li++ % LETREROS.length] : null);
    zc -= w + 0.1;
    i++;
  }
  // porches sobre las aceras cerca de los personajes
  porche(R, -8.6, 12, -24, -1);
  porche(R, 8.6, 6, -30, 1);
  // edificios detrás de la cámara (tomas en contra)
  for (let k = -3; k <= 3; k++) edificioSF(R, k * 7.5, 30, Math.PI, 7.4, 6, 9 + (k & 1) * 3.2, k + 11 + v, LETREROS[(k + 6 + v) % LETREROS.length]);
  // faroles de gas y postes de telégrafo con cables
  for (let zt = 10; zt > -100; zt -= 12) {
    farola(R, -6.6, zt, noche);
    farola(R, 6.6, zt - 6, noche);
  }
  const pz = [14, 2, -10, -22, -34, -46, -58, -70, -82];
  pz.forEach((z) => poste(R, 6.9, z));
  const hilo = col('#2a2628');
  for (let k = 0; k < pz.length - 1; k++)
    for (const s of [-0.6, 0, 0.6]) {
      const a = P(6.9 + s, 7.6, pz[k]);
      const b = P(6.9 + s, 7.6, pz[k + 1]);
      viga(R, a, P(6.9 + s, 7.15, (pz[k] + pz[k + 1]) / 2), 0.02, hilo, 3);
      viga(R, P(6.9 + s, 7.15, (pz[k] + pz[k + 1]) / 2), b, 0.02, hilo, 3);
    }
  // carros, toneles, cajas y sacos junto a las aceras (lejos del centro)
  carreta(R, -5.4, -12, 0.15);
  carreta(R, 5.6, 14, -0.2);
  for (const [tx, tz] of [[-6.9, -4.5], [-6.3, -5.3], [6.8, -9], [6.2, -8.4], [-6.8, 6.5]] as const) tonel(R, tx, tz, 1);
  for (let k = 0; k < 4; k++) caja(R, 0.8, 0.7, 0.8, col(['#a87a4c', '#8a6a44'][k % 2]), 7.0 - (k % 2) * 0.9, 0.35 + (k > 1 ? 0.7 : 0), -15.5);
  // bandera en un edificio y la del fondo
  mastilBandera(M, -11.0, -16, 14, BANDERA_US(), 2.6);
  // el final de la calle: la bahía con veleros y las colinas
  agua(R, 3000, 1500, 0, -880, -1.2);
  for (const [sx, sz, yaw] of [[-30, -180, 0.3], [25, -210, -0.2], [70, -260, 0.1], [-80, -300, 0.5]] as const) fragata(M, sx, sz, yaw, 0.9, sx, sx > 0, true);
  colinasBahia(R, 3 + v, -900);
  // colina con casitas (Telegraph Hill) a la derecha del fondo
  const cerro = mesh(new THREE.SphereGeometry(1, 24, 10, 0, TAU, 0, Math.PI / 2), lam('cerroSF', () => ({ map: rep(grassHD(), 10, 4), color: '#cdbb84' })), false);
  cerro.position.set(60, -2, -160);
  cerro.scale.set(60, 42, 50);
  R.add(cerro);
  for (let k = 0; k < 22; k++) {
    const a = hh(k, 41) * Math.PI - Math.PI / 2;
    const rr = 0.3 + hh(k, 42) * 0.6;
    const hx = 60 + Math.sin(a) * 60 * rr;
    const hz = -160 + Math.cos(a) * 50 * rr;
    const hy = 42 * Math.sqrt(Math.max(0, 1 - rr * rr)) - 2;
    caja(R, 4, 3.4, 4, col(PINTURAS[k % PINTURAS.length].muro), hx, hy + 1.2, hz);
  }
}

/** muelle de San Francisco con la bahía; variante 2 con el puente */
export function muelleSF(M: Mundo, v: number, noche: boolean) {
  const R = M.root;
  // muelle de tablones: 40 m de ancho y 70 de largo, a 1,2 m sobre el agua
  const tabla = lam('muelleSF', () => ({ map: rep(planksHD(), 12, 24) }));
  const m = mesh(new THREE.BoxGeometry(40, 0.3, 70), tabla);
  m.position.set(0, -0.15, 10);
  R.add(m);
  agua(R, 4000, 4000, 0, -1000, -1.3);
  // pilotes y bolardos en el borde del muelle
  for (let x = -19; x <= 19; x += 3.8) {
    const p = mesh(new THREE.CylinderGeometry(0.22, 0.22, 3, 8), col('#5a4a3a'));
    p.position.set(x, -1.2, -25.1);
    R.add(p);
    if (Math.round(x) % 2 === 0) {
      const b = mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.5, 10), col('#2e2c30'));
      b.position.set(x, 0.25, -24.4);
      R.add(b);
    }
  }
  // sacos de arroz apilados (la ruina de Norton), toneles y cajas
  for (let k = 0; k < 22; k++) {
    const fila = Math.floor(k / 6);
    saco(R, -7.5 + (k % 6) * 0.98 - fila * 0.5, fila * 0.4, -5.5 - fila * 0.3, (hh(k, 3) - 0.5) * 0.3);
  }
  for (let k = 0; k < 14; k++) saco(R, 5.2 + (k % 4) * 0.98, Math.floor(k / 4) * 0.4, -7.2, (hh(k, 5) - 0.5) * 0.3);
  for (const [tx, tz] of [[-9.6, -2.5], [-9.0, -3.3], [-10.2, -3.4], [8.6, -2.4]] as const) tonel(R, tx, tz, 1);
  for (let k = 0; k < 5; k++) caja(R, 0.9, 0.8, 0.9, col(['#a87a4c', '#8a6a44'][k % 2]), 10 + (k % 3) * 1.0, 0.4 + (k > 2 ? 0.8 : 0), -4.4);
  // grúa de carga de madera
  const grua = col('#6a4a30');
  viga(R, P(-13, 0, -8), P(-13, 7, -8), 0.18, grua);
  viga(R, P(-13, 6.5, -8), P(-9, 5.5, -12), 0.12, grua);
  // velero amarrado a la izquierda y otros fondeados
  // (más a la izquierda: el bauprés no cruza el cielo de las tomas; con el puente no hay velero amarrado)
  if (v !== 2) {
    fragata(M, -50, -42, 0.05, 0.8, 1 + v, false, true);
    fragata(M, 40, -140, -0.3, 0.9, 4, true, true);
    fragata(M, -60, -240, 0.2, 0.9, 7, true, true);
  }
  // la isla de Yerba Buena y las colinas de Oakland
  const isla = mesh(new THREE.SphereGeometry(1, 24, 10, 0, TAU, 0, Math.PI / 2), lam('yerbaBuena', () => ({ map: rep(grassHD(), 12, 4), color: '#9ab07a' })), false);
  isla.position.set(160, -3, -900);
  isla.scale.set(160, 95, 120);
  R.add(isla);
  colinasBahia(R, 9 + v, -1800);
  mastilBandera(M, 12, -1.5, 9, BANDERA_US(), 2.8);
  // el puente nace cerca, a la derecha del muelle, y se aleja hacia la isla (se lee en perspectiva)
  if (v === 2) puenteBahia(M, 150, -200, Math.atan2(0.917, -0.4));
  if (noche) return;
}
