// Lugares de «The Man Who Sold the Eiffel Tower» (París, 1925): avenida con la Torre Eiffel al fondo, salón del hotel,
// estación de tren y celda. Mismas reglas que lugares.ts: personajes en x -4..4, z -3..3; la cámara va delante
// (z 2..16) y a los lados; nada tapa ese pasillo. Texturas pintadas con Canvas2D como paint.ts de la skill.
import * as THREE from 'three';
import { Mundo } from './base';
import { cobbleHD, ctex, rep, rng, roofHD, stoneHD } from '../skill/paint';
import { BOISERIE, alfombra, antorcha, arbolRico, bandera, cadena, jardinera, paja, paloma, parterre, puertaMazmorra, CAPITONE, CASETONES, DAMASCO, ESTRIAS, MARMOL, ROSETON, TERCIOPELO2, aplique, arco, columna, cortina, cuadro, flecos, mesitaJarron, palmeraMaceta, sillon } from './rico';
import { ACERA, PARED_INTERIOR, SUELO_MADERA, arbol, banco, caja, col, farola, franja, glow, halo, hh, lam, mesh, rayo, suelo } from './kit';

// ------------------------------------------------------------ utilidades
const P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** viga cilíndrica entre dos puntos */
function viga(R: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material, rad = 6) {
  const d = b.clone().sub(a);
  const m = mesh(new THREE.CylinderGeometry(r, r, d.length(), rad, 1), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(P(0, 1, 0), d.normalize());
  R.add(m);
  return m;
}
/** cara de cuatro esquinas (abajo-izq, abajo-der, arriba-der, arriba-izq) con UV que repiten la celosía */
function cara(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, vRep: number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a.toArray(), ...b.toArray(), ...c.toArray(), ...a.toArray(), ...c.toArray(), ...d.toArray()], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, vRep, 0, 0, 1, vRep, 0, vRep], 2));
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------ texturas pintadas
/** celosía de hierro (X entre largueros), fondo transparente */
const CELOSIA = () =>
  ctex('celosia', 256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    g.strokeStyle = '#ffffff';
    g.lineCap = 'square';
    g.lineWidth = 22;
    g.strokeRect(0, 0, 256, 256);
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(256, 256);
    g.moveTo(256, 0);
    g.lineTo(0, 256);
    g.stroke();
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(128, 0);
    g.lineTo(128, 256);
    g.moveTo(0, 128);
    g.lineTo(256, 128);
    g.stroke();
  });

/** fachada haussmanniana: piedra crema, ventanas altas, balcones de hierro en las plantas 2 y 5, tiendas abajo */
const fachadaParis = (key: string, w: number, h: number, pisos: number, tienda: string, noche: boolean) =>
  ctex(`fparis${key}${w}x${h}${noche}`, 1024, Math.round((1024 * h) / w), (g, r) => {
    const W = 1024;
    const H = Math.round((1024 * h) / w);
    const k = W / w; // px por metro
    g.fillStyle = '#ecdfc6';
    g.fillRect(0, 0, W, H);
    // hiladas de piedra
    g.strokeStyle = 'rgba(150,125,95,0.35)';
    g.lineWidth = 2;
    for (let y = 0; y < H; y += 0.45 * k) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '255,250,235' : '160,135,100'},${0.05 + r() * 0.06})`;
      g.fillRect(r() * W, r() * H, 20 + r() * 80, 6 + r() * 14);
    }
    const bajo = 4.4 * k; // planta baja (tiendas)
    const alto = (H - bajo) / pisos;
    const nv = Math.max(2, Math.round(w / 2.7));
    const paso = W / nv;
    for (let p = 0; p < pisos; p++) {
      const y0 = p * alto;
      // cornisa
      g.fillStyle = '#d8c7a8';
      g.fillRect(0, y0 + alto - 0.16 * k, W, 0.16 * k);
      g.fillStyle = 'rgba(90,70,50,0.35)';
      g.fillRect(0, y0 + alto, W, 0.06 * k);
      for (let v = 0; v < nv; v++) {
        const x = v * paso + paso * 0.27;
        const ww = paso * 0.46;
        const wy = y0 + alto * 0.2;
        const wh = alto * 0.62;
        // marco tallado
        g.fillStyle = '#d6c4a2';
        g.fillRect(x - 0.12 * k, wy - 0.14 * k, ww + 0.24 * k, wh + 0.2 * k);
        // cristal
        const lit = noche && r() < 0.55;
        const grd = g.createLinearGradient(0, wy, 0, wy + wh);
        grd.addColorStop(0, lit ? '#ffe3a0' : '#5d7392');
        grd.addColorStop(1, lit ? '#f2b85c' : '#36445c');
        g.fillStyle = grd;
        g.fillRect(x, wy, ww, wh);
        g.fillStyle = lit ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.18)';
        g.fillRect(x + ww * 0.08, wy + wh * 0.05, ww * 0.18, wh * 0.6);
        g.strokeStyle = '#f4ecdc';
        g.lineWidth = 0.07 * k;
        g.strokeRect(x, wy, ww, wh);
        g.beginPath();
        g.moveTo(x + ww / 2, wy);
        g.lineTo(x + ww / 2, wy + wh);
        g.moveTo(x, wy + wh * 0.38);
        g.lineTo(x + ww, wy + wh * 0.38);
        g.stroke();
        // frontón sobre la ventana
        g.fillStyle = '#d2bf9b';
        g.beginPath();
        g.moveTo(x - 0.2 * k, wy - 0.16 * k);
        g.lineTo(x + ww / 2, wy - 0.5 * k);
        g.lineTo(x + ww + 0.2 * k, wy - 0.16 * k);
        g.fill();
        // barandilla de hierro (balcón corrido en la planta 2 y la última; las demás, balconcillo)
        const corrido = p === pisos - 2 || p === 0;
        const by = wy + wh * 0.72;
        g.strokeStyle = '#25232b';
        g.lineWidth = 0.05 * k;
        const bx0 = corrido ? v * paso : x - 0.1 * k;
        const bx1 = corrido ? (v + 1) * paso : x + ww + 0.1 * k;
        g.strokeRect(bx0, by, bx1 - bx0, wh * 0.28);
        for (let bx = bx0; bx < bx1; bx += 0.16 * k) {
          g.beginPath();
          g.moveTo(bx, by);
          g.lineTo(bx, by + wh * 0.28);
          g.stroke();
        }
        g.beginPath();
        for (let bx = bx0; bx < bx1; bx += 0.32 * k) g.arc(bx + 0.16 * k, by + wh * 0.14, 0.08 * k, 0, Math.PI * 2);
        g.stroke();
      }
    }
    // planta baja: tiendas con escaparate y portal
    const y0 = H - bajo;
    g.fillStyle = '#e4d4b6';
    g.fillRect(0, y0, W, bajo);
    for (let y = y0; y < H; y += 0.5 * k) {
      g.fillStyle = 'rgba(120,95,70,0.35)';
      g.fillRect(0, y, W, 3);
    }
    const nt = Math.max(1, Math.round(w / 4.5));
    for (let t = 0; t < nt; t++) {
      const x = (t / nt) * W + (W / nt) * 0.12;
      const ww = (W / nt) * 0.76;
      g.fillStyle = tienda;
      g.fillRect(x - 0.15 * k, y0 + 0.35 * k, ww + 0.3 * k, bajo - 0.35 * k);
      const lit = noche;
      const grd = g.createLinearGradient(0, y0 + 1.2 * k, 0, H);
      grd.addColorStop(0, lit ? '#ffd98a' : '#7b8fa8');
      grd.addColorStop(1, lit ? '#e8a54e' : '#46536a');
      g.fillStyle = grd;
      g.fillRect(x, y0 + 1.25 * k, ww, bajo - 1.6 * k);
      // rótulo
      g.fillStyle = '#f3e6c4';
      g.fillRect(x + ww * 0.1, y0 + 0.5 * k, ww * 0.8, 0.5 * k);
      g.fillStyle = tienda;
      for (let c = 0; c < 6; c++) g.fillRect(x + ww * (0.15 + c * 0.12), y0 + 0.62 * k, ww * 0.07, 0.26 * k);
    }
  });

/** toldo de rayas */
const TOLDO = (a: string, b: string) =>
  ctex('toldo' + a + b, 256, 256, (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? b : a;
      g.fillRect(i * 32, 0, 32, 256);
    }
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(0, 220, 256, 36);
  });

// ------------------------------------------------------------ la Torre Eiffel (celosía de hierro, a escala reducida)
function torreEiffel(R: THREE.Object3D, x: number, z: number, H: number, noche: boolean) {
  const T = new THREE.Group();
  T.position.set(x, 0, z);
  const tono = '#8a5a3c'; // «marrón Eiffel» de los años 20
  const celo = new THREE.MeshLambertMaterial({ map: CELOSIA(), color: tono, alphaTest: 0.45, side: THREE.DoubleSide });
  const solido = col('#6f4630');
  const borde = col('#5e3a28');
  // semiancho del contorno exterior a cada altura (perfil exponencial de la torre real)
  const hw = (u: number) => (u < 0.386 ? 0.21 * Math.exp(-u * 3.1) + 0.0 : 0.068 * Math.exp(-(u - 0.386) * 1.55)) * H;
  const lw = (u: number) => (u < 0.19 ? 0.07 - u * 0.13 : 0.045 - (u - 0.19) * 0.06) * H; // ancho de cada pata
  // cuatro patas curvas hasta el segundo piso
  const N = 10;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      for (let i = 0; i < N; i++) {
        const u0 = (i / N) * 0.386;
        const u1 = ((i + 1) / N) * 0.386;
        const c0 = hw(u0) - lw(u0) / 2;
        const c1 = hw(u1) - lw(u1) / 2;
        const h0 = lw(u0) / 2;
        const h1 = lw(u1) / 2;
        const y0 = u0 * H;
        const y1 = u1 * H;
        const q = (cx: number, cz: number, h: number, y: number) => [P(cx - h, y, cz - h), P(cx + h, y, cz - h), P(cx + h, y, cz + h), P(cx - h, y, cz + h)];
        const A = q(sx * c0, sz * c0, h0, y0);
        const B = q(sx * c1, sz * c1, h1, y1);
        const vr = Math.max(1, ((y1 - y0) / (2 * h0)) * 1.0);
        for (let s = 0; s < 4; s++) T.add(mesh(cara(A[s], A[(s + 1) % 4], B[(s + 1) % 4], B[s], vr), celo));
        for (let s = 0; s < 4; s++) viga(T, A[s], B[s], H * 0.0035, borde, 5);
      }
    }
  // arcos entre las patas (decorativos, a la altura del primer piso)
  for (let s = 0; s < 4; s++) {
    const arc = mesh(new THREE.TorusGeometry(hw(0.0) * 0.62, H * 0.004, 5, 24, Math.PI), solido);
    const off = hw(0.1);
    arc.position.set(s === 0 ? 0 : s === 1 ? off : s === 2 ? 0 : -off, H * 0.055, s === 0 ? off : s === 2 ? -off : 0);
    arc.rotation.y = s % 2 ? Math.PI / 2 : 0;
    arc.scale.set(1, 1.15, 1);
    T.add(arc);
  }
  // pisos (plataformas con barandilla)
  const piso = (u: number, sobre: number, alto: number) => {
    const w = hw(u) * 2 + sobre;
    const y = u * H;
    const base = mesh(new THREE.BoxGeometry(w, alto, w), solido);
    base.position.y = y;
    T.add(base);
    const bar = new THREE.MeshLambertMaterial({ map: rep(CELOSIA(), Math.round(w / (alto * 1.2)), 1), color: tono, alphaTest: 0.45, side: THREE.DoubleSide });
    for (let s = 0; s < 4; s++) {
      const p = mesh(new THREE.PlaneGeometry(w, alto * 1.3), bar);
      p.position.set(s === 1 ? w / 2 : s === 3 ? -w / 2 : 0, y + alto * 1.1, s === 0 ? w / 2 : s === 2 ? -w / 2 : 0);
      p.rotation.y = (s * Math.PI) / 2;
      T.add(p);
    }
  };
  piso(0.19, H * 0.03, H * 0.022);
  piso(0.386, H * 0.02, H * 0.016);
  // fuste superior
  const M = 12;
  for (let i = 0; i < M; i++) {
    const u0 = 0.386 + (i / M) * (0.9 - 0.386);
    const u1 = 0.386 + ((i + 1) / M) * (0.9 - 0.386);
    const h0 = hw(u0);
    const h1 = hw(u1);
    const q = (h: number, y: number) => [P(-h, y, -h), P(h, y, -h), P(h, y, h), P(-h, y, h)];
    const A = q(h0, u0 * H);
    const B = q(h1, u1 * H);
    for (let s = 0; s < 4; s++) T.add(mesh(cara(A[s], A[(s + 1) % 4], B[(s + 1) % 4], B[s], Math.max(1, ((u1 - u0) * H) / (2 * h0))), celo));
    for (let s = 0; s < 4; s++) viga(T, A[s], B[s], H * 0.003, borde, 5);
  }
  // tercer piso, linterna y antena
  const top = mesh(new THREE.BoxGeometry(hw(0.9) * 2.6, H * 0.02, hw(0.9) * 2.6), solido);
  top.position.y = 0.9 * H;
  T.add(top);
  const cab = mesh(new THREE.CylinderGeometry(hw(0.9) * 0.8, hw(0.9) * 1.0, H * 0.035, 8), solido);
  cab.position.y = 0.93 * H;
  T.add(cab);
  const cupula = mesh(new THREE.ConeGeometry(hw(0.9) * 0.8, H * 0.03, 8), solido);
  cupula.position.y = 0.963 * H;
  T.add(cupula);
  viga(T, P(0, 0.97 * H, 0), P(0, 1.02 * H, 0), H * 0.002, borde, 4);
  if (noche) {
    // luces cálidas en las aristas y faro en lo alto
    const bomb = glow('#ffd27a');
    const g = new THREE.SphereGeometry(H * 0.004, 6, 4);
    for (let i = 0; i <= 40; i++) {
      const u = 0.02 + (i / 40) * 0.88;
      const h = u < 0.386 ? hw(u) - lw(u) * 0.05 : hw(u);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          const b = new THREE.Mesh(g, bomb);
          b.position.set(sx * h, u * H, sz * h);
          T.add(b);
        }
    }
    const faro = new THREE.Mesh(new THREE.SphereGeometry(H * 0.012, 10, 8), glow('#fff2c8'));
    faro.position.y = 0.975 * H;
    T.add(faro);
  }
  if (noche) {
    // la torre iluminada brilla como en una postal: halos cálidos a lo largo y el faro arriba
    for (const [hy, sz, k] of [[0.1, 0.62, 0.22], [0.3, 0.42, 0.26], [0.55, 0.26, 0.28], [0.78, 0.16, 0.3]] as const) halo(R, x, H * hy, z, '#ffc46a', H * sz, k);
    halo(R, x, H * 1.03, z, '#fff0c0', H * 0.1, 0.8);
  }
  R.add(T);
  return T;
}

// ------------------------------------------------------------ edificios de París
const TIENDAS = ['#2f5a46', '#8a2a2a', '#2a3f6a', '#5a3a2a', '#3a5a3a', '#7a2a4a'];
function edificio(R: THREE.Object3D, x: number, z: number, yaw: number, w: number, d: number, h: number, i: number, noche: boolean) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  const pisos = Math.max(3, Math.round((h - 4.4) / 3.1));
  const fF = fachadaParis(`F${i % 4}`, w, h, pisos, TIENDAS[i % 6], noche);
  const fL = fachadaParis(`L${i % 4}`, d, h, pisos, TIENDAS[(i + 3) % 6], noche);
  const mF = lam(`fpF${i % 4}${w}${h}${noche}`, () => ({ map: fF }));
  const mL = lam(`fpL${i % 4}${d}${h}${noche}`, () => ({ map: fL }));
  const techo = col('#5d6b80');
  const body = mesh(new THREE.BoxGeometry(w, h, d), [mL, mL, techo, techo, mF, mF]);
  body.position.y = h / 2;
  g.add(body);
  // mansarda de pizarra con buhardillas
  const mr = lam('mansarda', () => ({ map: rep(roofHD('#5f6f86', true), 3, 1) }));
  const ins = 1.3;
  const mh = 3.2;
  const geo = new THREE.CylinderGeometry(1, 1, 1, 4, 1).rotateY(Math.PI / 4);
  const pos = geo.attributes.position;
  for (let k = 0; k < pos.count; k++) {
    const top = pos.getY(k) > 0;
    const sx = Math.sign(pos.getX(k));
    const sz = Math.sign(pos.getZ(k));
    pos.setXYZ(k, sx * (w / 2 - (top ? ins : -0.15)), top ? mh : 0, sz * (d / 2 - (top ? ins : -0.15)));
  }
  geo.computeVertexNormals();
  const mans = mesh(geo, mr);
  mans.position.y = h;
  g.add(mans);
  const nb = Math.max(1, Math.round(w / 3));
  for (let k = 0; k < nb; k++) {
    const bx = -w / 2 + (w / nb) * (k + 0.5);
    const bh = new THREE.Group();
    bh.position.set(bx, h + 1.0, d / 2 - 0.55);
    const cuerpo = mesh(new THREE.BoxGeometry(1.0, 1.4, 0.9), col('#e6d8bd'));
    const vid = mesh(new THREE.BoxGeometry(0.6, 0.85, 0.05), noche && hh(k, i) < 0.5 ? glow('#ffd58a') : col('#4a5a74'));
    vid.position.set(0, -0.05, 0.46);
    const cap = mesh(new THREE.ConeGeometry(0.75, 0.6, 4).rotateY(Math.PI / 4), col('#4f5d72'));
    cap.position.y = 1.0;
    bh.add(cuerpo, vid, cap);
    g.add(bh);
  }
  // chimeneas de barro
  for (const cx of [-w * 0.3, w * 0.28]) {
    const ch = mesh(new THREE.BoxGeometry(0.9, 1.6, 0.5), col('#d9c3a0'));
    ch.position.set(cx, h + mh + 0.4, -d * 0.15);
    g.add(ch);
    for (let p = 0; p < 3; p++) {
      const pot = mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.4, 8), col('#c0623c'));
      pot.position.set(cx - 0.28 + p * 0.28, h + mh + 1.4, -d * 0.15);
      g.add(pot);
    }
  }
  R.add(g);
  return g;
}

function cafe(R: THREE.Object3D, x: number, z: number, yaw: number, noche: boolean) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  // toldo rojo y blanco
  const toldo = mesh(new THREE.BoxGeometry(7.5, 0.08, 2.6), lam('toldoCafe', () => ({ map: TOLDO('#c8302e', '#f6efe2') })));
  toldo.position.set(0, 3.2, 1.25);
  toldo.rotation.x = 0.32;
  g.add(toldo);
  const fleco = mesh(new THREE.BoxGeometry(7.5, 0.35, 0.05), lam('toldoCafe2', () => ({ map: rep(TOLDO('#c8302e', '#f6efe2'), 3, 1) })));
  fleco.position.set(0, 2.66, 2.5);
  g.add(fleco);
  // mesas redondas y sillas de bistró
  const marmol = col('#f4f1ea');
  const hierro = col('#2a2a30');
  const mimbre = col('#c99a5a');
  for (const [mx, mz] of [[-2.4, 3.2], [0, 3.6], [2.4, 3.2]]) {
    const top = mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 18), marmol);
    top.position.set(mx, 0.74, mz);
    const pie = mesh(new THREE.CylinderGeometry(0.03, 0.18, 0.72, 8), hierro);
    pie.position.set(mx, 0.36, mz);
    g.add(top, pie);
    for (const s of [-1, 1]) silla(g, mx + s * 0.62, mz, s * Math.PI / 2, mimbre, hierro);
    if (noche) {
      const vela = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), glow('#ffcf7a'));
      vela.position.set(mx, 0.84, mz);
      g.add(vela);
      if (noche) halo(g, mx, 0.86, mz, '#ffc870', 0.5, 0.8);
    }
  }
  R.add(g);
}
function silla(R: THREE.Object3D, x: number, z: number, yaw: number, asiento: THREE.Material, hierro: THREE.Material) {
  const s = new THREE.Group();
  s.position.set(x, 0, z);
  s.rotation.y = yaw;
  const a = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 14), asiento);
  a.position.y = 0.46;
  const resp = mesh(new THREE.TorusGeometry(0.2, 0.025, 5, 14, Math.PI), hierro);
  resp.position.set(0, 0.62, -0.18);
  const resp2 = mesh(new THREE.BoxGeometry(0.4, 0.22, 0.03), asiento);
  resp2.position.set(0, 0.7, -0.2);
  s.add(a, resp, resp2);
  for (const [lx, lz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) {
    const l = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.46, 5), hierro);
    l.position.set(lx, 0.23, lz);
    s.add(l);
  }
  R.add(s);
}

/** columna Morris (anuncios) */
function morris(R: THREE.Object3D, x: number, z: number) {
  const tex = ctex('morris', 512, 512, (g, r) => {
    g.fillStyle = '#e9dcc0';
    g.fillRect(0, 0, 512, 512);
    const cs = ['#d2452e', '#f2c14a', '#2f6aa8', '#3f8a4a', '#e8e0cc', '#7a3a8a'];
    for (let i = 0; i < 12; i++) {
      g.fillStyle = cs[i % 6];
      const x0 = (i % 4) * 128 + 6;
      const y0 = Math.floor(i / 4) * 170 + 8;
      g.fillRect(x0, y0, 116, 156);
      g.fillStyle = 'rgba(255,255,255,0.8)';
      g.fillRect(x0 + 12, y0 + 18, 92, 16);
      g.fillRect(x0 + 12, y0 + 44, 60, 10);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.beginPath();
      g.arc(x0 + 58, y0 + 100 + r() * 10, 30, 0, Math.PI * 2);
      g.fill();
    }
  });
  const c = mesh(new THREE.CylinderGeometry(0.75, 0.75, 3.2, 20), lam('morrisM', () => ({ map: tex })));
  c.position.set(x, 1.9, z);
  const base = mesh(new THREE.CylinderGeometry(0.85, 0.9, 0.3, 20), col('#2f5a46'));
  base.position.set(x, 0.15, z);
  const cor = mesh(new THREE.CylinderGeometry(0.9, 0.8, 0.25, 20), col('#2f5a46'));
  cor.position.set(x, 3.6, z);
  const cup = mesh(new THREE.SphereGeometry(0.75, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), col('#2f5a46'));
  cup.position.set(x, 3.72, z);
  const pun = mesh(new THREE.ConeGeometry(0.12, 0.5, 8), col('#2f5a46'));
  pun.position.set(x, 4.6, z);
  R.add(c, base, cor, cup, pun);
}

/** farola parisina de dos brazos */
function farolaParis(R: THREE.Object3D, x: number, z: number, noche: boolean) {
  const hierro = col('#22302a');
  const fuste = mesh(new THREE.CylinderGeometry(0.07, 0.14, 4.2, 10), hierro);
  fuste.position.set(x, 2.1, z);
  const base = mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.6, 10), hierro);
  base.position.set(x, 0.3, z);
  R.add(fuste, base);
  for (const s of [-1, 1]) {
    const brazo = mesh(new THREE.TorusGeometry(0.35, 0.03, 5, 10, Math.PI / 2), hierro);
    brazo.position.set(x + s * 0.35, 4.0, z);
    brazo.rotation.y = s > 0 ? Math.PI : 0;
    R.add(brazo);
    const lamp = mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.42, 6), noche ? glow('#ffe2a0') : col('#e8e4d8'));
    lamp.position.set(x + s * 0.7, 4.05, z);
    const sombrero = mesh(new THREE.ConeGeometry(0.22, 0.2, 6), hierro);
    sombrero.position.set(x + s * 0.7, 4.35, z);
    R.add(lamp, sombrero);
    if (noche) halo(R, x + s * 0.7, 4.05, z, '#ffd38a', 2.0, 0.65);
  }
}

// ------------------------------------------------------------ coche de los años 20 (largo a lo largo de z)
function cocheAntiguo(R: THREE.Object3D, x: number, z: number, yaw: number, color: string, noche: boolean) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  const carro = col(color);
  const negro = col('#1c1d22');
  const cromo = col('#d9dce2');
  caja(g, 1.5, 0.32, 3.3, negro, 0, 0.42, 0); // chasis
  caja(g, 1.1, 0.55, 1.3, carro, 0, 0.72, -0.95); // capó
  caja(g, 1.12, 0.12, 0.16, cromo, 0, 0.78, -1.62); // parrilla
  caja(g, 1.4, 0.62, 1.7, carro, 0, 0.72, 0.65); // cuerpo de atrás
  caja(g, 1.36, 0.6, 1.4, col('#d8e4ec'), 0, 1.34, 0.6); // ventanillas
  for (const sx of [-0.69, 0.69]) for (const sz of [0.05, 0.6, 1.25]) caja(g, 0.04, 0.6, 0.08, carro, sx, 1.34, sz);
  caja(g, 1.46, 0.1, 1.55, negro, 0, 1.94, 0.6); // techo
  for (const [wx, wz] of [[-0.72, -1.05], [0.72, -1.05], [-0.72, 1.15], [0.72, 1.15]]) {
    const rueda = mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.2, 16).rotateZ(Math.PI / 2), negro);
    rueda.position.set(wx, 0.38, wz);
    const tapa = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 12).rotateZ(Math.PI / 2), cromo);
    tapa.position.set(wx, 0.38, wz);
    const aleta = mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.26, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), carro);
    aleta.position.set(wx, 0.42, wz);
    g.add(rueda, tapa, aleta);
  }
  for (const sx of [-0.42, 0.42]) {
    const faro = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), noche ? glow('#fff0c0') : cromo);
    faro.position.set(sx, 0.98, -1.62);
    g.add(faro);
    if (noche) halo(g, sx, 0.98, -1.75, '#fff0c0', 0.9, 0.6);
  }
  R.add(g);
}

// ------------------------------------------------------------ París: avenida con la torre al fondo
export function paris(M: Mundo, v: number, noche: boolean) {
  const R = M.root;
  suelo(R, cobbleHD(), 900, 3.2, 0, 0, 0, '#f4ead8');
  // aceras junto a las fachadas
  franja(R, ACERA(), 400, 5, 1.6, -15.5, -40, 0, 0.05);
  franja(R, ACERA(), 400, 5, 1.6, 15.5, -40, 0, 0.05);
  // explanada de arena clara (Campo de Marte) entre la avenida y la torre
  const arena = new THREE.Mesh(new THREE.PlaneGeometry(60, 150).rotateX(-Math.PI / 2), lam('marte', () => ({ color: '#e6d3a8' })));
  arena.position.set(0, 0.03, -140);
  arena.receiveShadow = true;
  R.add(arena);
  // jardines del Campo de Marte a los dos lados del paseo central, con hileras de árboles
  for (let k = 0; k < 5; k++) {
    const zj = -104 - k * 21;
    for (const s of [-1, 1]) {
      parterre(R, s * 13, zj, 13, 17, k * 2 + (s > 0 ? 1 : 0));
      arbolRico(R, s * 23, zj + 5, 9, k * 7 + s);
      arbolRico(R, s * 23, zj - 5.5, 8.5, k * 7 + s + 3);
    }
  }
  // dos filas de edificios a lo largo de la avenida (x = ±18), con la vista abierta hacia la torre
  let zc = 22;
  let i = 0;
  while (zc > -95) {
    const w = 10 + hh(i, v) * 5;
    const h = 17 + hh(i, v + 2) * 4;
    edificio(R, -19, zc - w / 2, Math.PI / 2, w, 12, h, i, noche);
    edificio(R, 19, zc - w / 2, -Math.PI / 2, w, 12, h + (hh(i, 9) - 0.5) * 2, i + 2, noche);
    // banderas en algunas fachadas (dan color y movimiento, como los estandartes de la referencia)
    if (i % 2 === 0 && zc < 10) {
      bandera(R, -13.05, 7.5, zc - w / 2, Math.PI / 2);
      bandera(R, 13.05, 7.5, zc - w / 2 - 3, -Math.PI / 2);
    }
    zc -= w + 0.15;
    i++;
  }
  // edificios del fondo detrás de la cámara (para tomas en contra)
  for (let k = -3; k <= 3; k++) edificio(R, k * 12.2, 34, Math.PI, 12, 12, 18 + hh(k, 4) * 3, k + 7, noche);
  // café con toldo a la izquierda de los personajes, sillas donde se sienta el protagonista (x 0, z -0.3)
  cafe(R, -6.5, -3.8, 0, noche);
  // la silla y la mesita solo en la variante 1 (tomas con alguien sentado); en las demás estorban delante de las piernas
  if (v === 1) {
    silla(R, 0, -0.32, 0, col('#c99a5a'), col('#2a2a30'));
    const mesa = mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 18), col('#f4f1ea'));
    mesa.position.set(-0.95, 0.74, -0.5);
    const pie = mesh(new THREE.CylinderGeometry(0.03, 0.18, 0.72, 8), col('#2a2a30'));
    pie.position.set(-0.95, 0.36, -0.5);
    R.add(mesa, pie);
  }
  // árboles en hilera, farolas, bancos y la columna Morris
  for (let zt = 8; zt > -90; zt -= 9) {
    for (const s of [-1, 1]) {
      if (Math.abs(zt) < 5 && s < 0) continue;
      arbolRico(R, s * 11.5, zt, 7.5 + hh(zt, s + 3) * 1.8, zt * 3 + s);
      if (zt < 0 && zt > -80) jardinera(R, s * 12.4, zt - 4.5 + s * 1.2, 2.2, Math.round(-zt));
    }
    farolaParis(R, -9.5, zt - 4.5, noche);
    farolaParis(R, 9.5, zt - 4.5, noche);
  }
  morris(R, 6.2, -6.5);
  // palomas en el empedrado, detrás y a los lados de los personajes (vida en el primer plano, sin tapar caras)
  for (const [px, pz, py, pk] of [[-2.6, -1.8, 0.6, 1], [-3.1, -1.2, 2.2, 0], [2.5, -2.4, -0.4, 1], [3.3, -1.6, 3.6, 0], [1.6, -3.6, 1.2, 0], [-1.4, -4.2, -2.0, 1], [4.4, 0.6, 2.8, 1], [-4.6, 1.2, 0.3, 0]] as const)
    paloma(R, px, pz, py, pk === 1);
  // coches de época aparcados junto a las aceras
  for (const [cx, cz, c] of [[-7.4, -12, '#2a3550'], [7.4, -19, '#7a1f24'], [-7.4, -27, '#1f4a3a'], [7.4, -36, '#1c1d22'], [-7.4, -46, '#8a6a2a'], [7.4, 18, '#2a3550']] as const)
    cocheAntiguo(R, cx, cz, 0, c, noche);
  banco(R, 8.6, -1.5, -Math.PI / 2);
  banco(R, -9.0, -12, Math.PI / 2);
  // la torre
  torreEiffel(R, 0, -205, 150, noche);
  // farolas del primer plano (las de kit dan luz cálida de noche)
  if (noche) for (const fx of [-4.6, 4.6]) farola(R, fx, -6.5, true);
}

// ------------------------------------------------------------ salón del hotel (lujo: dorado, terciopelo, arañas)
const ALFOMBRA = () =>
  ctex('alfombraSalon', 1024, 1024, (g) => {
    g.fillStyle = '#8e2426';
    g.fillRect(0, 0, 1024, 1024);
    g.strokeStyle = '#d9b04a';
    g.lineWidth = 26;
    g.strokeRect(40, 40, 944, 944);
    g.lineWidth = 8;
    g.strokeRect(90, 90, 844, 844);
    g.fillStyle = '#6f1a1e';
    g.fillRect(110, 110, 804, 804);
    g.strokeStyle = 'rgba(230,190,90,0.85)';
    g.lineWidth = 10;
    g.beginPath();
    g.ellipse(512, 512, 260, 200, 0, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#c9a03e';
    for (let a = 0; a < 16; a++) {
      const x = 512 + Math.cos((a / 16) * Math.PI * 2) * 170;
      const y = 512 + Math.sin((a / 16) * Math.PI * 2) * 125;
      g.beginPath();
      g.arc(x, y, 18, 0, Math.PI * 2);
      g.fill();
    }
    g.beginPath();
    g.arc(512, 512, 60, 0, Math.PI * 2);
    g.fill();
    for (let k = 0; k < 4; k++) {
      g.save();
      g.translate(k % 2 ? 880 : 144, k < 2 ? 144 : 880);
      g.fillStyle = '#c9a03e';
      g.beginPath();
      g.moveTo(0, -40);
      g.lineTo(40, 0);
      g.lineTo(0, 40);
      g.lineTo(-40, 0);
      g.fill();
      g.restore();
    }
  });
const TERCIOPELO = () =>
  ctex('terciopelo', 512, 512, (g) => {
    for (let x = 0; x < 512; x++) {
      const s = 0.55 + 0.45 * Math.sin((x / 512) * Math.PI * 10);
      g.fillStyle = `rgb(${Math.round(120 + 70 * s)},${Math.round(18 + 16 * s)},${Math.round(28 + 18 * s)})`;
      g.fillRect(x, 0, 1, 512);
    }
  });
const VENTANA_TORRE = (noche: boolean) =>
  ctex('ventanaTorre' + noche, 512, 1024, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 1024);
    grd.addColorStop(0, noche ? '#0f1a44' : '#7fb4ee');
    grd.addColorStop(0.75, noche ? '#2a3a7a' : '#cfe3f8');
    grd.addColorStop(1, noche ? '#3a3a6a' : '#e9eef2');
    g.fillStyle = grd;
    g.fillRect(0, 0, 512, 1024);
    // silueta de la torre a lo lejos
    g.fillStyle = noche ? '#e8b860' : '#8a6a5a';
    g.beginPath();
    g.moveTo(256, 260);
    g.lineTo(272, 560);
    g.lineTo(330, 900);
    g.lineTo(300, 900);
    g.quadraticCurveTo(256, 820, 212, 900);
    g.lineTo(182, 900);
    g.lineTo(240, 560);
    g.closePath();
    g.fill();
    g.fillRect(236, 600, 40, 10);
    g.fillRect(224, 760, 64, 12);
    // tejados
    g.fillStyle = noche ? '#1b2040' : '#9aa6b8';
    for (let x = 0; x < 512; x += 70) g.fillRect(x, 900 - (x % 3) * 18, 66, 140);
  });
export function salon(M: Mundo, v: number, noche: boolean) {
  // Salón de gran hotel con el detalle de la referencia: arquería de columnas corintias con ventanales en arco y
  // rosetones, cortinas de terciopelo con cenefa dorada, damasco rojo sobre boiserie, techo de casetones,
  // suelo de mármol con alfombra persa azul, apliques, cuadros con marco tallado, sillones capitoné y palmeras.
  const R = M.root;
  const W = 16;
  const D = 20;
  const H = 7.4;
  const zc = 2;
  const zb = zc - D / 2; // pared del fondo (-8)
  const oro = col('#d4aa4a');
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), lam('marmolSalon', () => ({ map: rep(MARMOL('#d9d2c6', '#6e6660'), W / 4, D / 4) })));
  fl.position.set(0, 0, zc);
  fl.receiveShadow = true;
  R.add(fl);
  alfombra(R, 0, 0.6, 9.2, 13.4, { campo: '#26335f', a: '#8a2a32', b: '#c9a04a', borde: '#8a1e28', oro: '#cfa04a', crema: '#e8dcc0' });
  // paredes: boiserie abajo, damasco rojo arriba, moldura dorada entre los dos y cornisa
  const ZOC = 1.35;
  // piedra gris en sillares (como los muros de la referencia); el rojo va en paños de damasco y cortinas
  const dam = lam('piedraSalon', () => ({ map: rep(stoneHD('piedraSalon', ['#a49e96', '#978f88', '#aca59c', '#8f8a83', '#9e978f'], '#6e6862'), W / 2.8, (H - ZOC) / 2.8), side: THREE.DoubleSide }));
  const boi = lam('boiserieSalon', () => ({ map: rep(BOISERIE('#6e3e22', '#c9a046'), W / 2.6, 1), side: THREE.DoubleSide }));
  const muro = (w: number, x: number, z: number, yaw: number) => {
    for (const [m, h0, h1] of [[boi, 0, ZOC], [dam, ZOC, H]] as const) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h1 - h0), m);
      p.position.set(x, (h0 + h1) / 2, z);
      p.rotation.y = yaw;
      p.receiveShadow = true;
      R.add(p);
    }
  };
  muro(W, 0, zb, 0);
  muro(D, -W / 2, zc, Math.PI / 2);
  muro(D, W / 2, zc, -Math.PI / 2);
  muro(W, 0, zc + D / 2, Math.PI);
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), lam('casetones', () => ({ map: rep(CASETONES('#efe2c6', '#f7eedc', '#cfa646'), W / 2.4, D / 2.4) })));
  techo.position.set(0, H, zc);
  R.add(techo);
  for (const [y, hgt, d] of [[ZOC, 0.1, 0.1], [0.06, 0.12, 0.08], [H - 0.45, 0.45, 0.3], [H - 0.75, 0.12, 0.18]] as const) {
    caja(R, W, hgt, d, oro, 0, y, zb + d / 2);
    caja(R, d, hgt, D, oro, -W / 2 + d / 2, y, zc);
    caja(R, d, hgt, D, oro, W / 2 - d / 2, y, zc);
  }
  // arquería del fondo: columnas corintias, arcos de medio punto y en cada vano un ventanal con luneta de vidriera
  const vm = new THREE.MeshBasicMaterial({ map: VENTANA_TORRE(noche), fog: false, color: noche ? '#ffffff' : '#c9c2b6' });
  const vid = new THREE.MeshBasicMaterial({ map: ROSETON(), fog: false, color: noche ? '#8a8ab0' : '#f0ece4' });
  const marco = col('#8a7a68');
  const HC = 4.6;
  const cols = [-6.9, -2.3, 2.3, 6.9];
  for (const cx of cols) columna(R, cx, zb + 0.55, HC, 0.3, '#ddd5c8');
  for (let k = 0; k < 3; k++) {
    arco(R, cols[k], cols[k + 1], HC, zb + 0.55, 0.42, '#b9b0a2');
    const wx = (cols[k] + cols[k + 1]) / 2;
    const vent = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.4), vm);
    vent.position.set(wx, 0.95 + 1.7, zb + 0.02);
    R.add(vent);
    const lun = new THREE.Mesh(new THREE.CircleGeometry(1.1, 40, 0, Math.PI), vid);
    lun.position.set(wx, 4.35, zb + 0.02);
    R.add(lun);
    // parteluces y marco del ventanal
    for (const [w, h, x, y] of [[2.45, 0.14, wx, 4.35], [2.45, 0.14, wx, 0.92], [0.14, 3.5, wx - 1.15, 2.65], [0.14, 3.5, wx + 1.15, 2.65], [0.07, 3.4, wx, 2.65], [2.2, 0.06, wx, 3.5], [2.2, 0.06, wx, 2.0]] as const) {
      const m = mesh(new THREE.BoxGeometry(w, h, 0.12), marco);
      m.position.set(x, y, zb + 0.06);
      R.add(m);
    }
    const aro = mesh(new THREE.TorusGeometry(1.12, 0.07, 6, 32, Math.PI), marco, false);
    aro.position.set(wx, 4.35, zb + 0.06);
    R.add(aro);
    if (!noche) {
      rayo(R, wx + 0.5, 1.9, zb + 2.3, 2.0, 5.2, '#fff0c8', 0.15, -0.95, 0.2);
      halo(R, wx, 3.0, zb + 0.2, '#fff4d8', 3.0, 0.3);
    }
    halo(R, wx, 4.6, zb + 0.15, noche ? '#a8b8ff' : '#ffe6b0', 1.8, 0.35);
    // cortinas recogidas y galería con fleco
    for (const s of [-1, 1]) cortina(R, wx + s * 1.25, 5.55, zb + 0.28, 1.25, 5.5, s);
    const barra = mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.9, 8).rotateZ(Math.PI / 2), oro, false);
    barra.position.set(wx, 5.58, zb + 0.3);
    R.add(barra);
    const galeria = mesh(new THREE.BoxGeometry(3.0, 0.42, 0.16), lam('galeria', () => ({ map: TERCIOPELO2(140, 24, 32) })));
    galeria.position.set(wx, 5.7, zb + 0.36);
    R.add(galeria);
    flecos(R, wx - 1.5, wx + 1.5, 5.49, zb + 0.45);
    caja(R, 3.04, 0.06, 0.2, oro, wx, 5.9, zb + 0.36);
  }
  // paredes laterales: pilastras estriadas, cuadros con marco tallado, apliques con velas y espejo
  const est = lam('pilastra', () => ({ map: rep(ESTRIAS('#efe6d6'), 0.4, 1) }));
  for (const sx of [-1, 1]) {
    const xw = sx * (W / 2 - 0.02);
    const yaw = -sx * (Math.PI / 2);
    for (const pz of [-5.2, 0.4, 6.0]) {
      const p = mesh(new THREE.BoxGeometry(0.2, H - 1.2, 0.55), est);
      p.position.set(sx * (W / 2 - 0.1), (H - 1.2) / 2 + 0.1, pz);
      R.add(p);
      caja(R, 0.3, 0.3, 0.7, oro, sx * (W / 2 - 0.15), H - 1.2, pz);
    }
    for (const [pz, pw] of [[-2.4, 4.4], [3.2, 4.6]] as const) {
      const pano = new THREE.Mesh(new THREE.PlaneGeometry(pw, H - ZOC - 1.3), lam('panoDam', () => ({ map: rep(DAMASCO('#7a1820', '#9c3a36'), 3.4, 3.4) })));
      pano.position.set(sx * (W / 2 - 0.03), ZOC + (H - ZOC - 1.3) / 2 + 0.1, pz);
      pano.rotation.y = yaw;
      R.add(pano);
      for (const [w, h, dz, y] of [[0.08, H - ZOC - 1.2, -pw / 2, ZOC + (H - ZOC - 1.3) / 2 + 0.1], [0.08, H - ZOC - 1.2, pw / 2, ZOC + (H - ZOC - 1.3) / 2 + 0.1], [pw, 0.08, 0, ZOC + 0.12], [pw, 0.08, 0, H - 1.15]] as const)
        caja(R, 0.06, h, w === 0.08 ? 0.08 : w, oro, sx * (W / 2 - 0.04), y - h / 2, pz + dz);
    }
    cuadro(R, xw, 3.3, -2.4, yaw, 2.3, 2.9, sx < 0 ? 1 : 0);
    cuadro(R, xw, 3.3, 3.2, yaw, 2.6, 2.0, sx < 0 ? 2 : 0);
    for (const az of [-4.1, -0.7, 1.5, 4.9]) aplique(R, sx * (W / 2 - 0.05), 2.6, az, yaw, noche);
  }
  // dos columnas sueltas cerca de la cámara (dan profundidad y marcan el primer plano)
  for (const sx of [-1, 1]) columna(R, sx * 6.3, 3.4, H, 0.34, '#ddd5c8');
  // mesa larga con mantel, camino rojo, candelabros, copas y sillas capitoné (detrás de los personajes)
  const mantel = col('#efe6d4');
  caja(R, 7.6, 0.1, 1.5, mantel, 0, 0.74, -4.4);
  // faldón de terciopelo rojo con fleco dorado (en vez de una franja blanca detrás de los personajes)
  caja(R, 7.7, 0.62, 0.04, lam('faldon', () => ({ map: rep(TERCIOPELO2(132, 22, 30), 6, 1) })), 0, 0.14, -3.63);
  caja(R, 7.72, 0.05, 0.06, oro, 0, 0.72, -3.62);
  flecos(R, -3.85, 3.85, 0.72, -3.58);
  caja(R, 7.6, 0.012, 0.5, lam('camino', () => ({ map: rep(DAMASCO('#9a1f28', '#c0903c'), 6, 0.4) })), 0, 0.85, -4.4);
  for (const [lx, lz] of [[-3.6, -3.8], [3.6, -3.8], [-3.6, -5], [3.6, -5]]) caja(R, 0.12, 0.74, 0.12, col('#6a3a1e'), lx, 0, lz);
  for (const cx of [-2.4, 0, 2.4]) {
    const base = mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.5, 10), oro);
    base.position.set(cx, 1.08, -4.5);
    R.add(base);
    for (const s of [-1, 0, 1]) {
      const vela = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 8), col('#fff8e6'));
      vela.position.set(cx + s * 0.18, 1.42 + (s === 0 ? 0.08 : 0), -4.5);
      const llama = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), glow('#ffcf6a'));
      llama.scale.y = 1.6;
      llama.position.set(cx + s * 0.18, 1.57 + (s === 0 ? 0.08 : 0), -4.5);
      R.add(vela, llama);
      halo(R, cx + s * 0.18, 1.6 + (s === 0 ? 0.08 : 0), -4.45, '#ffc060', 0.6, noche ? 0.95 : 0.7);
    }
    const brazo = mesh(new THREE.TorusGeometry(0.18, 0.02, 5, 12, Math.PI), oro);
    brazo.position.set(cx, 1.32, -4.5);
    brazo.rotation.z = Math.PI;
    R.add(brazo);
  }
  const copa = col('#e8f0f6');
  for (let k = 0; k < 7; k++) {
    const gx = -3.0 + k * 1.0 + (k % 2 ? 0.12 : 0);
    const c = mesh(new THREE.CylinderGeometry(0.05, 0.02, 0.12, 10), copa, false);
    c.position.set(gx, 0.93, -4.0);
    const pie = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 5), copa, false);
    pie.position.set(gx, 0.84, -4.0);
    const plato = mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.02, 16), col('#ffffff'), false);
    plato.position.set(gx + 0.3, 0.8, -3.95);
    const filo = mesh(new THREE.TorusGeometry(0.15, 0.008, 4, 20).rotateX(Math.PI / 2), oro, false);
    filo.position.set(gx + 0.3, 0.815, -3.95);
    R.add(c, pie, plato, filo);
  }
  const frutero = mesh(new THREE.SphereGeometry(0.22, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), oro);
  frutero.position.set(-1.2, 1.0, -4.55);
  R.add(frutero);
  for (const [fx, fz, c] of [[-1.3, -4.5, '#d8352a'], [-1.1, -4.6, '#f0b830'], [-1.2, -4.45, '#7ab040'], [-1.05, -4.48, '#d8352a'], [-1.35, -4.62, '#8a3aa0']] as const) {
    const f = mesh(new THREE.SphereGeometry(0.07, 10, 8), col(c), false);
    f.position.set(fx, 1.04, fz);
    R.add(f);
  }
  const capi = lam('sillaCapi', () => ({ map: rep(CAPITONE('#a8262c'), 0.5, 0.5) }));
  for (let k = 0; k < 6; k++) {
    const sx = -3.1 + k * 1.24;
    const s = new THREE.Group();
    s.position.set(sx, 0, -5.55);
    const asiento = mesh(new THREE.BoxGeometry(0.55, 0.12, 0.5), capi);
    asiento.position.y = 0.5;
    const resp = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 20, 1, false), capi);
    resp.rotation.x = Math.PI / 2;
    resp.scale.set(1, 1, 1.45);
    resp.position.set(0, 1.0, -0.22);
    const mresp = mesh(new THREE.TorusGeometry(0.3, 0.035, 6, 24), oro);
    mresp.scale.set(1, 1.45, 1);
    mresp.position.set(0, 1.0, -0.17);
    s.add(asiento, resp, mresp);
    for (const [lx, lz] of [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.2], [0.22, 0.2]]) {
      const l = mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.5, 6), oro);
      l.position.set(lx, 0.25, lz);
      s.add(l);
    }
    R.add(s);
  }
  // papeles «oficiales» sobre la mesa
  for (const [px, rz] of [[-0.4, 0.2], [0.1, -0.15], [1.0, 0.1]] as const) {
    const papel = mesh(new THREE.BoxGeometry(0.32, 0.01, 0.44), col('#fffdf4'));
    papel.position.set(px, 0.8, -4.1);
    papel.rotation.y = rz;
    R.add(papel);
  }
  const sello = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 14), col('#b8262a'));
  sello.position.set(-0.35, 0.81, -4.0);
  R.add(sello);
  // muebles de los lados: sillones capitoné, mesitas con jarrón de flores, palmeras en maceta
  for (const sx of [-1, 1]) {
    sillon(R, sx * 5.4, -1.6, -sx * 0.9);
    sillon(R, sx * 5.6, 0.6, -sx * 1.3, '#2c4a8a');
    mesitaJarron(R, sx * 6.6, -3.4);
    palmeraMaceta(R, sx * 7.0, -6.6, 1.25);
    palmeraMaceta(R, sx * 4.6, -6.9, 0.95);
  }
  // arañas de cristal
  const cristal = glow('#fff3d0');
  const gota = new THREE.MeshLambertMaterial({ color: '#e8f2ff', emissive: '#6a7a9a' });
  for (const [ax, az] of [[-3.4, -1], [3.4, -1], [0, -5]]) {
    const y = H - 1.9;
    const cad = mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 5), oro);
    cad.position.set(ax, H - 0.7, az);
    const aro = mesh(new THREE.TorusGeometry(0.75, 0.05, 6, 24).rotateX(Math.PI / 2), oro);
    aro.position.set(ax, y, az);
    const aro2 = mesh(new THREE.TorusGeometry(0.45, 0.04, 6, 20).rotateX(Math.PI / 2), oro);
    aro2.position.set(ax, y + 0.4, az);
    const centro = mesh(new THREE.SphereGeometry(0.16, 12, 8), oro);
    centro.position.set(ax, y - 0.2, az);
    R.add(cad, aro, aro2, centro);
    halo(R, ax, y + 0.1, az, '#ffe2a0', 3.6, noche ? 0.8 : 0.45);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), cristal);
      b.position.set(ax + Math.cos(a) * 0.75, y + 0.12, az + Math.sin(a) * 0.75);
      const d = mesh(new THREE.OctahedronGeometry(0.07), gota, false);
      d.position.set(ax + Math.cos(a + 0.3) * 0.62, y - 0.22, az + Math.sin(a + 0.3) * 0.62);
      d.scale.y = 1.8;
      R.add(b, d);
    }
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), cristal);
      b.position.set(ax + Math.cos(a) * 0.45, y + 0.5, az + Math.sin(a) * 0.45);
      R.add(b);
    }
  }
  for (const o of R.children) if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.type === 'PlaneGeometry') o.castShadow = false;
}

// ------------------------------------------------------------ estación de tren (de noche)
const CARTEL = () =>
  ctex('cartelViena', 1024, 256, (g) => {
    g.fillStyle = '#1f3a5a';
    g.fillRect(0, 0, 1024, 256);
    g.strokeStyle = '#e8c870';
    g.lineWidth = 12;
    g.strokeRect(10, 10, 1004, 236);
    g.fillStyle = '#f6efe0';
    g.font = 'bold 120px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('PARIS  →  VIENNA', 512, 132);
  });
export function estacion(M: Mundo, v: number, noche: boolean) {
  const R = M.root;
  suelo(R, stoneHD('andenHD', ['#b9b2a6', '#aea79b', '#c3bcb0', '#a59e92']), 600, 2.2, 0, 0, 0, '#d8d2c8');
  // vía (z -5) con traviesas y rieles
  const balasto = new THREE.Mesh(new THREE.PlaneGeometry(400, 5).rotateX(-Math.PI / 2), col('#6a625a'));
  balasto.position.set(0, 0.02, -5.2);
  R.add(balasto);
  const madera = col('#5a3e2a');
  for (let x = -60; x <= 60; x += 0.8) caja(R, 0.22, 0.1, 2.6, madera, x, 0.02, -5.2);
  const acero = col('#9aa0aa');
  for (const rz of [-5.9, -4.5]) caja(R, 120, 0.12, 0.1, acero, 0, 0.1, rz);
  // borde del andén
  caja(R, 120, 0.14, 0.35, col('#e8e0c8'), 0, 0, -2.6);
  // locomotora de vapor (a la derecha) y dos vagones con ventanas encendidas
  const negro = col('#1e1f26');
  const rojo = col('#a8262a');
  const loco = new THREE.Group();
  loco.position.set(9.5, 0, -5.2);
  const caldera = mesh(new THREE.CylinderGeometry(0.95, 0.95, 6.2, 20).rotateZ(Math.PI / 2), negro);
  caldera.position.set(0.6, 2.25, 0);
  const frente = mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.3, 20).rotateZ(Math.PI / 2), rojo);
  frente.position.set(3.75, 2.25, 0);
  const chimenea = mesh(new THREE.CylinderGeometry(0.32, 0.24, 1.3, 12), negro);
  chimenea.position.set(2.7, 3.6, 0);
  const cupula = mesh(new THREE.SphereGeometry(0.45, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), col('#c9a24a'));
  cupula.position.set(0.9, 3.15, 0);
  const cabina = mesh(new THREE.BoxGeometry(2.4, 3.2, 2.5), negro);
  cabina.position.set(-3.4, 2.4, 0);
  const tejadoC = mesh(new THREE.BoxGeometry(2.8, 0.18, 2.8), rojo);
  tejadoC.position.set(-3.4, 4.05, 0);
  const faro = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), noche ? glow('#fff0b0') : col('#f2e6c8'));
  faro.position.set(3.95, 2.9, 0);
  const vent = mesh(new THREE.BoxGeometry(0.9, 0.9, 2.55), noche ? glow('#ffc870') : col('#5d7392'));
  vent.position.set(-3.4, 2.9, 0);
  const chasis = mesh(new THREE.BoxGeometry(8.4, 0.4, 2.3), rojo);
  chasis.position.set(0, 0.95, 0);
  loco.add(caldera, frente, chimenea, cupula, cabina, tejadoC, faro, vent, chasis);
  for (const wx of [-2.6, -0.8, 1.0, 2.8])
    for (const wz of [-1.05, 1.05]) {
      const r = wx < 0 ? 0.75 : 0.55;
      const rueda = mesh(new THREE.CylinderGeometry(r, r, 0.18, 18).rotateX(Math.PI / 2), rojo);
      rueda.position.set(wx, r, wz);
      const buje = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.22, 10).rotateX(Math.PI / 2), col('#e8c870'));
      buje.position.set(wx, r, wz);
      loco.add(rueda, buje);
    }
  // vapor
  const vapor = new THREE.MeshLambertMaterial({ color: '#f4f4f6', transparent: true, opacity: 0.85 });
  for (let k = 0; k < 7; k++) {
    const p = mesh(new THREE.SphereGeometry(0.5 + k * 0.18, 12, 8), vapor, false);
    p.position.set(2.7 - k * 0.7, 4.4 + k * 0.45 + Math.sin(k) * 0.2, 0.2 * Math.sin(k * 2));
    loco.add(p);
  }
  R.add(loco);
  const verde = col('#2f5a3e');
  for (const vx of [-4.5, -17.3]) {
    const g = new THREE.Group();
    g.position.set(vx, 0, -5.2);
    const caja2 = mesh(new THREE.BoxGeometry(12.4, 2.9, 2.7), verde);
    caja2.position.y = 2.35;
    const franjaC = mesh(new THREE.BoxGeometry(12.45, 0.9, 2.75), col('#efe3c4'));
    franjaC.position.y = 2.6;
    const techoV = mesh(new THREE.CylinderGeometry(1.45, 1.45, 12.6, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2), col('#5a5e68'));
    techoV.position.y = 3.6;
    techoV.scale.set(1, 0.35, 1);
    g.add(caja2, franjaC, techoV);
    for (let k = 0; k < 7; k++) {
      const w = mesh(new THREE.BoxGeometry(1.1, 0.75, 2.76), noche ? glow('#ffd480') : col('#6a809e'));
      w.position.set(-5.2 + k * 1.72, 2.62, 0);
      g.add(w);
    }
    for (const wx of [-4.5, -3.3, 3.3, 4.5])
      for (const wz of [-1.0, 1.0]) {
        const rueda = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.16, 14).rotateX(Math.PI / 2), negro);
        rueda.position.set(wx, 0.45, wz);
        g.add(rueda);
      }
    R.add(g);
  }
  // marquesina de hierro: columnas y arcos sobre andén y vía, lámparas colgantes
  const hierro = col('#2e4a3a');
  for (let x = -30; x <= 30; x += 7.5) {
    for (const cz of [-9.5, 7.5]) {
      const c = mesh(new THREE.CylinderGeometry(0.16, 0.2, 7.2, 10), hierro);
      c.position.set(x, 3.6, cz);
      R.add(c);
      const cap = mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5), hierro);
      cap.position.set(x, 7.25, cz);
      R.add(cap);
    }
    const arco = mesh(new THREE.TorusGeometry(8.5, 0.14, 6, 30, Math.PI), hierro);
    arco.position.set(x, 7.2, -1);
    arco.rotation.y = Math.PI / 2;
    arco.scale.set(1, 0.45, 1);
    R.add(arco);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), noche ? glow('#ffe0a0') : col('#f2ead8'));
    lamp.position.set(x + 3.7, 5.6, 1.5);
    if (noche) halo(R, x + 3.7, 5.5, 1.5, '#ffd690', 2.6, 0.7);
    const cable = mesh(new THREE.CylinderGeometry(0.015, 0.015, 3.6, 4), hierro);
    cable.position.set(x + 3.7, 7.4, 1.5);
    const pantalla = mesh(new THREE.ConeGeometry(0.42, 0.3, 12, 1, true), hierro);
    pantalla.position.set(x + 3.7, 5.85, 1.5);
    R.add(lamp, cable, pantalla);
  }
  for (const cz of [-9.5, 7.5]) caja(R, 64, 0.35, 0.25, hierro, 0, 7.1, cz);
  // cartel colgante «PARIS → VIENNA»
  const cartel = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshBasicMaterial({ map: CARTEL() }));
  cartel.position.set(-1.5, 4.6, -1.8);
  R.add(cartel);
  for (const s of [-1, 1]) viga(R, P(-1.5 + s * 2, 5.15, -1.8), P(-1.5 + s * 2, 7.2, -1.8), 0.02, hierro, 4);
  // fachada de ladrillo del fondo con reloj
  const ladrillo = lam('ladrilloEst', () => ({ color: '#9a5a44' }));
  caja(R, 80, 10, 1, ladrillo, 0, 0, -13);
  for (let x = -28; x <= 28; x += 7) {
    const arco = mesh(new THREE.TorusGeometry(1.6, 0.25, 6, 16, Math.PI), col('#d9c3a0'));
    arco.position.set(x, 4.0, -12.45);
    const hueco = mesh(new THREE.BoxGeometry(3.2, 4.0, 0.1), noche ? glow('#ffcf80') : col('#4a5a74'));
    hueco.position.set(x, 2.0, -12.45);
    R.add(arco, hueco);
  }
  const reloj = new THREE.Mesh(new THREE.CircleGeometry(1.4, 32), noche ? glow('#fff4d8') : col('#fbf6ea'));
  reloj.position.set(0, 7.6, -12.4);
  if (noche) halo(R, 0, 7.6, -12.2, '#fff0c8', 4.5, 0.5);
  const aro = mesh(new THREE.TorusGeometry(1.45, 0.15, 6, 32), col('#c9a24a'));
  aro.position.set(0, 7.6, -12.38);
  R.add(reloj, aro);
  for (const [len, ang] of [[1.0, 0.3], [0.7, 2.2]]) {
    const ag = mesh(new THREE.BoxGeometry(0.08, len, 0.04), negro);
    ag.position.set(Math.sin(ang) * len * 0.5, 7.6 + Math.cos(ang) * len * 0.5, -12.3);
    ag.rotation.z = -ang;
    R.add(ag);
  }
  // equipaje y bancos en el andén
  const cuero = col('#8a5a34');
  caja(R, 0.7, 0.45, 0.35, cuero, 4.2, 0, -1.2);
  caja(R, 0.55, 0.35, 0.3, col('#5a3a6a'), 4.4, 0.45, -1.15);
  banco(R, -6.5, 1.0, 0);
  banco(R, 7.8, 2.0, 0);
}

// ------------------------------------------------------------ celda (de noche, luz de luna por la ventana)
export function carcel(M: Mundo, v: number, noche: boolean) {
  const R = M.root;
  const W = 8;
  const D = 12;
  const H = 4.2;
  const zc = 1;
  const piedra = stoneHD('celdaHD', ['#9a96a0', '#8e8a95', '#a5a1aa', '#86828c'], '#6a6670');
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), lam('sueloCelda', () => ({ map: rep(piedra, W / 2, D / 2), color: '#c8c4cc' })));
  fl.position.set(0, 0, zc);
  fl.receiveShadow = true;
  R.add(fl);
  const pm = lam('muroCelda', () => ({ map: rep(piedra, 3, 1.6), side: THREE.DoubleSide, color: '#d8d4dc' }));
  const muro = (w: number, x: number, z: number, yaw: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, H), pm);
    m.position.set(x, H / 2, z);
    m.rotation.y = yaw;
    m.receiveShadow = true;
    m.castShadow = false;
    R.add(m);
  };
  const zb = zc - D / 2;
  muro(W, 0, zb, 0);
  muro(D, -W / 2, zc, Math.PI / 2);
  muro(W, 0, zc + D / 2, Math.PI);
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), col('#6a6670'));
  techo.position.set(0, H, zc);
  R.add(techo);
  // ventana alta con barrotes y luz de luna
  const luna = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), glow('#a9c0ff'));
  luna.position.set(1.4, 3.1, zb + 0.02);
  R.add(luna);
  const hierro = col('#2a2a32');
  for (let k = 0; k < 5; k++) viga(R, P(0.84 + k * 0.28, 2.65, zb + 0.06), P(0.84 + k * 0.28, 3.55, zb + 0.06), 0.035, hierro, 6);
  // haz de luna suave (el plano sólido de antes se veía como una banda azul)
  rayo(R, 1.2, 1.9, zb + 1.4, 1.3, 4.2, '#9fb4ff', 0.1, -0.75);
  // pared derecha de barrotes con puerta y pasillo iluminado
  for (let z = zb + 0.2; z < zc + D / 2; z += 0.3) viga(R, P(W / 2, 0, z), P(W / 2, H, z), 0.035, hierro, 6);
  for (const y of [0.2, 2.2, 4.0]) caja(R, 0.08, 0.1, D, hierro, W / 2, y, zc);
  const pasillo = new THREE.Mesh(new THREE.PlaneGeometry(D, H), col('#7a6a5a'));
  pasillo.position.set(W / 2 + 2.2, H / 2, zc);
  pasillo.rotation.y = -Math.PI / 2;
  R.add(pasillo);
  const bombilla = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), glow('#ffcf7a'));
  bombilla.position.set(W / 2 + 1.2, 3.4, -1.5);
  R.add(bombilla);
  halo(R, W / 2 + 1.2, 3.4, -1.5, '#ffcf7a', 2.2, 0.85);
  halo(R, 1.4, 3.1, zb + 0.15, '#b8ccff', 2.6, 0.45);
  // camastro donde se sienta el protagonista (x 0, z -0.35)
  const marco = col('#4a4e5a');
  caja(R, 2.1, 0.08, 0.85, marco, 0, 0.32, -0.55);
  caja(R, 2.0, 0.14, 0.8, col('#6a7a94'), 0, 0.4, -0.55);
  caja(R, 1.0, 0.05, 0.82, col('#8a96b0'), 0.4, 0.54, -0.55);
  for (const [lx, lz] of [[-1.0, -0.9], [1.0, -0.9], [-1.0, -0.2], [1.0, -0.2]]) caja(R, 0.06, 0.32, 0.06, marco, lx, 0, lz);
  const almohada = mesh(new THREE.BoxGeometry(0.45, 0.12, 0.6), col('#e8e6ee'));
  almohada.position.set(-0.75, 0.56, -0.55);
  R.add(almohada);
  // mesita, taza y cubo
  caja(R, 0.6, 0.05, 0.5, col('#6a4a34'), -2.6, 0.7, -3.4);
  for (const [lx, lz] of [[-0.25, -0.2], [0.25, -0.2], [-0.25, 0.2], [0.25, 0.2]]) caja(R, 0.04, 0.7, 0.04, col('#5a3e2a'), -2.6 + lx, 0, -3.4 + lz);
  const taza = mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 10), col('#b8bcc6'));
  taza.position.set(-2.5, 0.8, -3.4);
  const cubo = mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.4, 12), col('#7a5434'));
  cubo.position.set(2.8, 0.2, -4.4);
  R.add(taza, cubo);
  // papel del certificado sobre la mesa (detalle)
  const papel = mesh(new THREE.BoxGeometry(0.3, 0.01, 0.4), col('#fbf7e8'));
  papel.position.set(-2.72, 0.74, -3.35);
  papel.rotation.y = 0.3;
  R.add(papel);
  // detalle de mazmorra como la celda de la referencia: pilares de piedra, antorchas con luz cálida, cadenas,
  // paja en el suelo, puerta de tablones con herrajes, vela en la mesa
  const pil = lam('pilarCelda', () => ({ map: rep(piedra, 0.3, 2), color: '#e0dce4' }));
  for (const px of [-3.55, -0.25, 3.0]) {
    const p = mesh(new THREE.BoxGeometry(0.55, H, 0.4), pil);
    p.position.set(px, H / 2, zb + 0.2);
    R.add(p);
  }
  antorcha(R, -1.25, 2.0, zb + 0.02, 0, noche ? 0.95 : 0.8);
  antorcha(R, 2.5, 2.0, zb + 0.02, 0, noche ? 0.8 : 0.7);
  antorcha(R, -W / 2 + 0.02, 2.1, -1.2, Math.PI / 2, noche ? 0.85 : 0.7);
  cadena(R, -2.6, 2.6, zb, 9);
  cadena(R, -2.0, 2.5, zb, 7);
  paja(R, 0, -0.9, 3.2, 2.0, 380, 3);
  paja(R, -2.8, -4.2, 1.4, 1.2, 220, 7);
  puertaMazmorra(R, -W / 2 + 0.07, 2.4, Math.PI / 2);
  const vela = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8), col('#f4ead0'), false);
  vela.position.set(-2.8, 0.8, -3.5);
  const llama = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), glow('#ffcf6a'));
  llama.scale.y = 1.7;
  llama.position.set(-2.8, 0.9, -3.5);
  R.add(vela, llama);
  halo(R, -2.8, 0.9, -3.45, '#ffc060', 0.9, 0.9);
  for (const o of R.children) if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.type === 'PlaneGeometry') o.castShadow = false;
  void rng;
}
