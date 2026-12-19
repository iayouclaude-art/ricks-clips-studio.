// Lugares medievales (Europa, 1300-1600), reutilizables en muchas historias: plaza con casas de entramado y catedral
// gótica al fondo, sala de un gremio y ermita en una colina. Mismas reglas que lugares.ts: personajes en x -4..4,
// z -3..3; la cámara va delante (z 2..16) y a los lados; nada tapa ese pasillo. Texturas pintadas con Canvas2D.
import * as THREE from 'three';
import { Mundo } from './base';
import { beamHD, cobbleHD, ctex, grassHD, planksHD, rep, rng, roofHD, stoneHD } from '../skill/paint';
import { antorcha, arbolRico, paloma } from './rico';
import { TIERRA, arbusto, caja, col, franja, glow, halo, hh, lam, mesh, pino, rayo, roca, suelo } from './kit';

const TAU = Math.PI * 2;

// ------------------------------------------------------------ texturas
/** fachada de entramado (Fachwerk): revoque claro, vigas oscuras con riostras en K y cruces bajo las ventanas,
 *  ventanas de cristal emplomado con contraventanas y jardineras con flores. wm x hm en metros. */
const FACHWERK = (key: string, wm: number, hm: number, o: { revoque: string; viga: string; contra: string; pisos: number; puerta: boolean; base?: boolean; ventanas?: boolean }) =>
  ctex('fw' + key, Math.round(wm * 64), Math.round(hm * 64), (g, r) => {
    const W = wm * 64;
    const H = hm * 64;
    const k = 64;
    g.fillStyle = o.revoque;
    g.fillRect(0, 0, W, H);
    // manchas del revoque
    for (let i = 0; i < W * H / 900; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '255,250,235' : '120,90,60'},${0.04 + r() * 0.05})`;
      g.beginPath();
      g.ellipse(r() * W, r() * H, 6 + r() * 26, 4 + r() * 14, r() * 3, 0, TAU);
      g.fill();
    }
    const vg = (x0: number, y0: number, x1: number, y1: number, w = 0.2) => {
      g.strokeStyle = o.viga;
      g.lineWidth = w * k;
      g.lineCap = 'square';
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
      // veta clara en la viga
      g.strokeStyle = 'rgba(255,220,170,0.12)';
      g.lineWidth = w * k * 0.25;
      g.beginPath();
      g.moveTo(x0 + 2, y0 + 2);
      g.lineTo(x1 + 2, y1 + 2);
      g.stroke();
    };
    const pisoH = H / o.pisos;
    const nv = Math.max(1, Math.round(wm / 1.7));
    const paso = W / nv;
    for (let p = 0; p < o.pisos; p++) {
      const y0 = p * pisoH;
      const y1 = y0 + pisoH;
      // planta baja de piedra solo en la textura de la planta baja (antes también salía en el último piso alto)
      const bajo = !!o.base && p === o.pisos - 1;
      if (bajo) {
        // planta baja de piedra arenisca
        g.fillStyle = '#ecd6b0';
        g.fillRect(0, y0, W, pisoH);
        for (let fy = y0; fy < y1; fy += 0.42 * k)
          for (let fx = ((fy / (0.42 * k)) % 2) * 0.4 * k - 0.4 * k; fx < W; fx += 0.8 * k) {
            g.fillStyle = `rgba(${215 + r() * 30},${180 + r() * 30},${135 + r() * 30},0.55)`;
            g.fillRect(fx + 2, fy + 2, 0.8 * k - 4, 0.42 * k - 4);
          }
      }
      vg(0, y0, W, y0, 0.26);
      if (!bajo) {
        for (let c = 0; c <= nv; c++) vg(c * paso, y0, c * paso, y1, 0.22);
        if (o.ventanas === false) {
          // pared interior: solo entramado (riostras en aspa y un travesaño a media altura)
          for (let c = 0; c < nv; c++) {
            const x0 = c * paso;
            const x1 = x0 + paso;
            vg(x0, y0 + pisoH * 0.5, x1, y0 + pisoH * 0.5, 0.16);
            vg(x0, y1, x1, y0 + pisoH * 0.5, 0.14);
            vg(x0, y0 + pisoH * 0.5, x1, y0, 0.14);
          }
          continue;
        }
        for (let c = 0; c < nv; c++) {
          const x0 = c * paso;
          const x1 = x0 + paso;
          const cx = (x0 + x1) / 2;
          const wy0 = y0 + pisoH * 0.22;
          const wy1 = y0 + pisoH * 0.68;
          const ww = paso * 0.42;
          // riostras en K a los lados de la ventana
          vg(x0, y1, cx - ww / 2 - 4, wy0, 0.16);
          vg(x1, y1, cx + ww / 2 + 4, wy0, 0.16);
          // cruz de San Andrés bajo la ventana
          vg(cx - ww / 2, wy1 + 6, cx + ww / 2, y1 - 4, 0.12);
          vg(cx + ww / 2, wy1 + 6, cx - ww / 2, y1 - 4, 0.12);
          vg(cx - ww / 2 - 6, wy1 + 4, cx + ww / 2 + 6, wy1 + 4, 0.14);
          // ventana emplomada
          g.fillStyle = '#3d4a5e';
          g.fillRect(cx - ww / 2, wy0, ww, wy1 - wy0);
          g.fillStyle = 'rgba(190,215,240,0.35)';
          g.fillRect(cx - ww / 2, wy0, ww * 0.5, (wy1 - wy0) * 0.5);
          g.strokeStyle = '#8a8070';
          g.lineWidth = 1.5;
          for (let a = -ww; a < ww * 2; a += 12) {
            g.beginPath();
            g.moveTo(cx - ww / 2 + a, wy0);
            g.lineTo(cx - ww / 2 + a + (wy1 - wy0) * 0.5, wy1);
            g.moveTo(cx - ww / 2 + a, wy1);
            g.lineTo(cx - ww / 2 + a + (wy1 - wy0) * 0.5, wy0);
            g.stroke();
          }
          g.strokeStyle = o.viga;
          g.lineWidth = 6;
          g.strokeRect(cx - ww / 2, wy0, ww, wy1 - wy0);
          g.beginPath();
          g.moveTo(cx, wy0);
          g.lineTo(cx, wy1);
          g.stroke();
          // contraventanas
          for (const s of [-1, 1]) {
            const sx = cx + s * (ww / 2 + ww * 0.25) - ww * 0.22;
            g.fillStyle = o.contra;
            g.fillRect(sx, wy0, ww * 0.44, wy1 - wy0);
            g.fillStyle = 'rgba(0,0,0,0.18)';
            for (let l = 0; l < 4; l++) g.fillRect(sx + 3, wy0 + 6 + l * (wy1 - wy0) / 4, ww * 0.44 - 6, 3);
          }
          // jardinera con flores
          g.fillStyle = '#6a4a30';
          g.fillRect(cx - ww * 0.6, wy1 + 2, ww * 1.2, 10);
          for (let f = 0; f < 9; f++) {
            g.fillStyle = ['#d83a3a', '#f2c94c', '#e86a9a', '#ffffff'][Math.floor(r() * 4)];
            g.beginPath();
            g.arc(cx - ww * 0.55 + r() * ww * 1.1, wy1 - 2 + r() * 6, 3 + r() * 3, 0, TAU);
            g.fill();
          }
          g.fillStyle = '#4f8a3a';
          for (let f = 0; f < 6; f++) g.fillRect(cx - ww * 0.55 + r() * ww * 1.1, wy1 + 4, 6, 4);
        }
      } else {
        // tienda o puerta en la planta baja: arco de piedra y puerta de madera
        for (let c = 0; c < nv; c++) {
          const cx = (c + 0.5) * paso;
          const pw = paso * 0.5;
          const py = y0 + pisoH * 0.25;
          const esPuerta = o.puerta && c === Math.floor(nv / 2);
          g.fillStyle = '#b98f66';
          g.beginPath();
          g.moveTo(cx - pw / 2 - 6, y1);
          g.lineTo(cx - pw / 2 - 6, py + pw / 2);
          g.arc(cx, py + pw / 2, pw / 2 + 6, Math.PI, 0);
          g.lineTo(cx + pw / 2 + 6, y1);
          g.fill();
          g.fillStyle = esPuerta ? '#6a4128' : '#4a3424';
          g.beginPath();
          g.moveTo(cx - pw / 2, y1);
          g.lineTo(cx - pw / 2, py + pw / 2);
          g.arc(cx, py + pw / 2, pw / 2, Math.PI, 0);
          g.lineTo(cx + pw / 2, y1);
          g.fill();
          if (esPuerta) {
            g.strokeStyle = 'rgba(0,0,0,0.35)';
            g.lineWidth = 3;
            for (let t = 1; t < 4; t++) {
              g.beginPath();
              g.moveTo(cx - pw / 2 + (t * pw) / 4, py + 10);
              g.lineTo(cx - pw / 2 + (t * pw) / 4, y1);
              g.stroke();
            }
            g.fillStyle = '#d6ae4c';
            g.beginPath();
            g.arc(cx + pw * 0.3, y1 - pisoH * 0.35, 4, 0, TAU);
            g.fill();
          } else {
            // escaparate: cristal cálido con parteluz y mostrador de madera
            g.fillStyle = 'rgba(255,200,120,0.55)';
            g.fillRect(cx - pw / 2 + 6, py + pw / 2, pw - 12, (y1 - py - pw / 2) * 0.5);
            g.fillStyle = '#6a4128';
            g.fillRect(cx - 3, py + pw / 2, 6, (y1 - py - pw / 2) * 0.5);
            g.fillRect(cx - pw / 2, py + pw / 2 + (y1 - py - pw / 2) * 0.5, pw, 10);
          }
        }
      }
    }
    vg(0, 0, 0, H, 0.26);
    vg(W, 0, W, H, 0.26);
  });

/** tela de rayas para toldos y puestos */
const RAYAS = (a: string, b: string) =>
  ctex('rayas' + a + b, 256, 256, (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? b : a;
      g.fillRect(i * 32, 0, 32, 256);
    }
    g.fillStyle = 'rgba(0,0,0,0.1)';
    g.fillRect(0, 226, 256, 30);
  });

/** fachada gótica de arenisca roja: arcos apuntados, pináculos pintados y un rosetón */
const GOTICO = (key: string, wm: number, hm: number, rosa: boolean) =>
  ctex('gotico' + key, Math.round(wm * 24), Math.round(hm * 24), (g, r) => {
    const W = wm * 24;
    const H = hm * 24;
    g.fillStyle = '#b86d5e';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 10)
      for (let x = ((y / 10) % 2) * 9; x < W; x += 18) {
        g.fillStyle = `rgba(${160 + r() * 50},${80 + r() * 30},${70 + r() * 25},0.45)`;
        g.fillRect(x, y, 17, 9);
      }
    const n = Math.max(3, Math.round(wm / 4));
    const ancho = W / n;
    // arcadas ciegas en filas, con agujas
    for (let fila = 0; fila < 4; fila++) {
      const y0 = H * (0.12 + fila * 0.2);
      const hA = H * 0.14;
      for (let c = 0; c < n; c++) {
        const cx = (c + 0.5) * ancho;
        const w = ancho * 0.55;
        g.fillStyle = 'rgba(70,30,30,0.55)';
        g.beginPath();
        g.moveTo(cx - w / 2, y0 + hA);
        g.lineTo(cx - w / 2, y0 + hA * 0.4);
        g.quadraticCurveTo(cx - w / 2, y0, cx, y0 - hA * 0.15);
        g.quadraticCurveTo(cx + w / 2, y0, cx + w / 2, y0 + hA * 0.4);
        g.lineTo(cx + w / 2, y0 + hA);
        g.fill();
        g.strokeStyle = 'rgba(240,200,180,0.35)';
        g.lineWidth = 2;
        g.stroke();
        g.strokeStyle = 'rgba(70,30,30,0.6)';
        g.beginPath();
        g.moveTo(cx, y0 + hA * 0.1);
        g.lineTo(cx, y0 + hA);
        g.stroke();
      }
    }
    if (rosa) {
      const cx = W / 2;
      const cy = H * 0.42;
      const rr = Math.min(W, H) * 0.2;
      g.fillStyle = '#3a2a4a';
      g.beginPath();
      g.arc(cx, cy, rr, 0, TAU);
      g.fill();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        g.fillStyle = ['#c83a3a', '#3a5ac8', '#e8b83a', '#3a9a6a'][i % 4];
        g.beginPath();
        g.ellipse(cx + Math.cos(a) * rr * 0.62, cy + Math.sin(a) * rr * 0.62, rr * 0.2, rr * 0.1, a, 0, TAU);
        g.fill();
      }
      g.strokeStyle = '#d8a090';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(cx, cy, rr, 0, TAU);
      g.stroke();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        g.stroke();
      }
    }
    // portada con tres arcos abocinados
    for (const s of [-1, 0, 1]) {
      const cx = W / 2 + s * W * 0.26;
      const w = s === 0 ? W * 0.18 : W * 0.12;
      const y1 = H;
      const y0 = H * (s === 0 ? 0.74 : 0.8);
      for (let k = 0; k < 4; k++) {
        const ww = w * (1 - k * 0.16);
        g.fillStyle = k % 2 ? '#7a3a34' : '#a85a4e';
        g.beginPath();
        g.moveTo(cx - ww / 2, y1);
        g.lineTo(cx - ww / 2, y0 + (H - y0) * 0.3 + k * 4);
        g.quadraticCurveTo(cx - ww / 2, y0 + k * 6, cx, y0 - 10 + k * 8);
        g.quadraticCurveTo(cx + ww / 2, y0 + k * 6, cx + ww / 2, y0 + (H - y0) * 0.3 + k * 4);
        g.lineTo(cx + ww / 2, y1);
        g.fill();
      }
      g.fillStyle = '#3a2420';
      g.fillRect(cx - w * 0.2, H - (H - y0) * 0.55, w * 0.4, (H - y0) * 0.55);
    }
  });

/** tapiz heráldico: campo de color, cenefa, franjas y un escudo con cruz o banda */
const TAPIZ = (k: number) =>
  ctex('tapiz' + k, 256, 512, (g, r) => {
    const campos = ['#8a1f2a', '#1f3a7a', '#2a5a2a', '#6a2a6a'];
    const oro = '#d6ae4c';
    g.fillStyle = campos[k % 4];
    g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 400; i++) {
      g.fillStyle = `rgba(0,0,0,${r() * 0.08})`;
      g.fillRect(r() * 256, r() * 512, 2, 6);
    }
    g.strokeStyle = oro;
    g.lineWidth = 10;
    g.strokeRect(14, 14, 228, 484);
    g.lineWidth = 3;
    g.strokeRect(28, 28, 200, 456);
    // escudo
    g.fillStyle = k % 2 ? '#f1ead8' : oro;
    g.beginPath();
    g.moveTo(68, 150);
    g.lineTo(188, 150);
    g.lineTo(188, 260);
    g.quadraticCurveTo(188, 330, 128, 360);
    g.quadraticCurveTo(68, 330, 68, 260);
    g.closePath();
    g.fill();
    g.fillStyle = campos[(k + 1) % 4];
    if (k % 2) {
      g.fillRect(118, 160, 20, 190);
      g.fillRect(78, 220, 100, 20);
    } else {
      g.save();
      g.beginPath();
      g.moveTo(68, 150);
      g.lineTo(188, 150);
      g.lineTo(188, 260);
      g.quadraticCurveTo(188, 330, 128, 360);
      g.quadraticCurveTo(68, 330, 68, 260);
      g.clip();
      g.translate(128, 255);
      g.rotate(-0.7);
      g.fillRect(-120, -14, 240, 28);
      g.restore();
    }
    // flecos abajo
    g.fillStyle = oro;
    for (let x = 18; x < 240; x += 12) g.fillRect(x, 490, 5, 22);
  });

// ------------------------------------------------------------ piezas
const REVOQUES = ['#f1e4c8', '#efd2b8', '#e6dcc4', '#f3d9a8', '#e8c8c0', '#dfe0c8'];
const VIGAS = ['#4a2e1e', '#5a3a22', '#3e2a22', '#6a3a26'];
const CONTRAS = ['#2f5f4a', '#8a2e2e', '#2f4a7a', '#4a6a3a', '#7a5a2a'];

/** casa medieval de entramado con el hastial hacia la plaza, piso de arriba volado y tejado muy inclinado */
export function casaEntramado(R: THREE.Object3D, x: number, z: number, yaw: number, w: number, d: number, pisos: number, i: number) {
  const G = new THREE.Group();
  G.position.set(x, 0, z);
  G.rotation.y = yaw;
  const hp = 2.9;
  const h0 = 3.2;
  const o = { revoque: REVOQUES[i % 6], viga: VIGAS[i % 4], contra: CONTRAS[i % 5] };
  // planta baja (piedra) y pisos de arriba algo volados
  const fBajo = FACHWERK(`b${i % 6}_${w.toFixed(1)}`, w, h0, { ...o, pisos: 1, puerta: true, base: true });
  const lBajo = FACHWERK(`bl${i % 6}_${d.toFixed(1)}`, d, h0, { ...o, pisos: 1, puerta: false, base: true });
  const top = col('#5a4a44');
  const mb = [lam(`mbl${i}${d}`, () => ({ map: lBajo })), lam(`mbl${i}${d}`, () => ({ map: lBajo })), top, top, lam(`mbf${i}${w}`, () => ({ map: fBajo })), lam(`mbf${i}${w}`, () => ({ map: fBajo }))];
  const bajo = mesh(new THREE.BoxGeometry(w, h0, d), mb);
  bajo.position.y = h0 / 2;
  G.add(bajo);
  const hs = (pisos - 1) * hp;
  const vol = 0.35;
  const fAlto = FACHWERK(`a${i % 6}_${w.toFixed(1)}_${pisos}`, w + vol * 2, hs, { ...o, pisos: pisos - 1, puerta: false });
  const lAlto = FACHWERK(`al${i % 6}_${d.toFixed(1)}_${pisos}`, d + vol * 2, hs, { ...o, pisos: pisos - 1, puerta: false });
  const ma = [lam(`mal${i}${d}${pisos}`, () => ({ map: lAlto })), lam(`mal${i}${d}${pisos}`, () => ({ map: lAlto })), top, top, lam(`maf${i}${w}${pisos}`, () => ({ map: fAlto })), lam(`maf${i}${w}${pisos}`, () => ({ map: fAlto }))];
  const alto = mesh(new THREE.BoxGeometry(w + vol * 2, hs, d + vol * 2), ma);
  alto.position.y = h0 + hs / 2;
  G.add(alto);
  // vigas que sostienen el vuelo
  for (let c = 0; c <= 4; c++) caja(G, 0.18, 0.22, vol + 0.1, col(o.viga), -w / 2 + (c * w) / 4, h0 - 0.22, d / 2 + vol / 2 - 0.05);
  // tejado a dos aguas con la cumbrera hacia el fondo (hastial a la plaza), muy inclinado
  const H = h0 + hs;
  const half = w / 2 + vol + 0.3;
  const rise = half * 1.35;
  const slope = Math.hypot(half, rise);
  const teja = ['#a8452e', '#9a3a2a', '#b85a3a', '#6f5f5a'][i % 4];
  const rm = lam('tejaMed' + teja, () => ({ map: rep(roofHD(teja, i % 4 === 3), (d + 1.2) / 2.5, slope / 2.5) }));
  for (const s of [-1, 1]) {
    const p = mesh(new THREE.BoxGeometry(0.16, slope, d + vol * 2 + 0.6), rm);
    p.position.set((s * half) / 2, H + rise / 2, 0);
    p.rotation.z = -s * Math.atan2(half, rise);
    G.add(p);
  }
  // hastial de entramado (triángulo) delante y detrás
  const tri = new THREE.Shape([new THREE.Vector2(-half + 0.25, 0), new THREE.Vector2(half - 0.25, 0), new THREE.Vector2(0, rise - 0.35)]);
  const gtex = FACHWERK(`g${i % 6}_${w.toFixed(1)}`, half * 2, rise, { ...o, pisos: 2, puerta: false });
  const gm = lam(`gm${i}${w}`, () => ({ map: gtex }));
  for (const s of [-1, 1]) {
    const geo = new THREE.ShapeGeometry(tri);
    const uv = geo.attributes.uv;
    const pos = geo.attributes.position;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (pos.getX(k) + half) / (half * 2), pos.getY(k) / rise);
    const t = mesh(geo, gm);
    t.position.set(0, H, s * (d / 2 + vol + 0.01));
    if (s < 0) t.rotation.y = Math.PI;
    G.add(t);
  }
  // buhardilla pequeña en el tejado
  const bh = mesh(new THREE.BoxGeometry(0.9, 0.9, 1.0), col(o.revoque));
  bh.position.set(half * 0.45, H + rise * 0.42, d * 0.15);
  G.add(bh);
  // letrero de gremio colgando de un brazo de hierro
  if (i % 3 === 0) {
    const brazo = mesh(new THREE.BoxGeometry(0.05, 0.05, 1.1), col('#2a2626'), false);
    brazo.position.set(-w / 2 + 0.9, h0 + 0.5, d / 2 + 0.55);
    const placa = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 18).rotateX(Math.PI / 2).rotateY(Math.PI / 2), col(['#d6ae4c', '#c83a3a', '#2f5f9a'][i % 3]), false);
    placa.position.set(-w / 2 + 0.9, h0 + 0.02, d / 2 + 0.95);
    G.add(brazo, placa);
  }
  // chimenea
  const ch = mesh(new THREE.BoxGeometry(0.6, 1.6, 0.6), col('#9a5a40'));
  ch.position.set(-half * 0.3, H + rise * 0.55, -d * 0.2);
  G.add(ch);
  R.add(G);
  return G;
}

/** catedral gótica de arenisca roja con una sola aguja (como la de Estrasburgo), para el fondo */
export function catedral(R: THREE.Object3D, x: number, z: number, s = 1) {
  const G = new THREE.Group();
  G.position.set(x, 0, z);
  G.scale.setScalar(s);
  const W = 34;
  const Hf = 40;
  const fach = lam('catFach', () => ({ map: GOTICO('f', W, Hf, true) }));
  const lado = lam('catLado', () => ({ map: GOTICO('l', 60, 26, false) }));
  const cuerpo = mesh(new THREE.BoxGeometry(W, Hf, 10), [lado, lado, col('#8a4a40'), col('#8a4a40'), fach, fach]);
  cuerpo.position.set(0, Hf / 2, 0);
  G.add(cuerpo);
  // nave detrás con tejado oscuro
  const nave = mesh(new THREE.BoxGeometry(20, 26, 60), [lado, lado, col('#7a4038'), col('#7a4038'), lado, lado]);
  nave.position.set(0, 13, -34);
  G.add(nave);
  const tn = mesh(new THREE.CylinderGeometry(0.1, 14, 10, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 4.2), col('#4a4a52'));
  tn.position.set(0, 31, -34);
  G.add(tn);
  // torre norte (izquierda) con la aguja
  const torre = mesh(new THREE.BoxGeometry(12, 22, 10), [lado, lado, col('#8a4a40'), col('#8a4a40'), fach, fach]);
  torre.position.set(-W / 2 + 6, Hf + 11, 0);
  G.add(torre);
  const oct = mesh(new THREE.CylinderGeometry(4.2, 5, 16, 8), lam('catOct', () => ({ map: rep(GOTICO('o', 24, 16, false), 2, 1) })));
  oct.position.set(-W / 2 + 6, Hf + 22 + 8, 0);
  G.add(oct);
  const aguja = mesh(new THREE.ConeGeometry(4.2, 34, 8), lam('catAguja', () => ({ map: rep(GOTICO('a', 20, 30, false), 2, 2) })));
  aguja.position.set(-W / 2 + 6, Hf + 38 + 17, 0);
  G.add(aguja);
  const cruz = mesh(new THREE.BoxGeometry(0.4, 3, 0.4), col('#d6ae4c'), false);
  cruz.position.set(-W / 2 + 6, Hf + 38 + 35.5, 0);
  G.add(cruz);
  // pináculos en la plataforma de la torre sur
  for (const px of [W / 2 - 10, W / 2 - 2])
    for (const pz of [-4, 4]) {
      const p = mesh(new THREE.ConeGeometry(0.9, 5, 6), col('#a85a4e'));
      p.position.set(px, Hf + 2.5, pz);
      G.add(p);
    }
  R.add(G);
  return G;
}

/** puesto de mercado: mesa con fruta y verdura, toldo de rayas, cajas y cestas */
export function puesto(R: THREE.Object3D, x: number, z: number, yaw: number, i: number) {
  const G = new THREE.Group();
  G.position.set(x, 0, z);
  G.rotation.y = yaw;
  const madera = lam('maderaPuesto', () => ({ map: rep(planksHD(), 0.5, 0.5), color: '#c8a27a' }));
  caja(G, 2.6, 0.08, 1.1, madera, 0, 0.86, 0);
  caja(G, 2.6, 0.86, 0.06, madera, 0, 0, 0.52);
  for (const sx of [-1.25, 1.25]) for (const sz of [-0.5, 0.5]) caja(G, 0.09, sz < 0 ? 2.5 : 2.2, 0.09, col('#6a4a30'), sx, 0, sz);
  const toldos = [['#c83a3a', '#f4ecd8'], ['#2f5f9a', '#f4ecd8'], ['#3a7a4a', '#f2d24c'], ['#d9a441', '#8a2e2e']];
  const [a, b] = toldos[i % 4];
  const t = mesh(new THREE.BoxGeometry(2.9, 0.05, 1.5), lam('toldoM' + a, () => ({ map: RAYAS(a, b) })));
  t.position.set(0, 2.38, 0.05);
  t.rotation.x = 0.2;
  G.add(t);
  // faldón del toldo con picos
  for (let k = 0; k < 7; k++) {
    const p = mesh(new THREE.ConeGeometry(0.21, 0.3, 3).rotateZ(Math.PI), col(k % 2 ? a : b), false);
    p.position.set(-1.27 + k * 0.42, 2.12, 0.8);
    G.add(p);
  }
  // género: manzanas, coles, calabazas, panes
  const frutas = [['#c8302c', 0.09], ['#7ab03a', 0.16], ['#e8862a', 0.17], ['#d8a85a', 0.13], ['#7a3a8a', 0.08]] as const;
  const rr = rng(40 + i);
  for (let k = 0; k < 26; k++) {
    const [c, s] = frutas[(k + i) % 5];
    const f = mesh(new THREE.SphereGeometry(s, 10, 8), col(c), false);
    f.position.set(-1.1 + rr() * 2.2, 0.92 + s * 0.8, -0.35 + rr() * 0.6);
    G.add(f);
  }
  // cestas y cajas en el suelo
  for (let k = 0; k < 3; k++) {
    const cs = mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.32, 14, 1, true), col('#b8864a'));
    cs.position.set(-1.6 + k * 0.5 + rr() * 0.2, 0.16, 0.85 + rr() * 0.3);
    G.add(cs);
    const fondo = mesh(new THREE.CircleGeometry(0.26, 14).rotateX(-Math.PI / 2), col(frutas[k][0]), false);
    fondo.position.set(cs.position.x, 0.27, cs.position.z);
    G.add(fondo);
  }
  caja(G, 0.6, 0.45, 0.45, madera, 1.7, 0, 0.6, 0.3);
  caja(G, 0.55, 0.4, 0.45, madera, 1.75, 0.45, 0.6, 0.1);
  R.add(G);
  return G;
}

/** tonel de madera con aros de hierro */
export function tonel(R: THREE.Object3D, x: number, z: number, s = 1, tumbado = false) {
  const geo = new THREE.CylinderGeometry(0.34, 0.34, 0.95, 16, 6);
  const pos = geo.attributes.position;
  for (let k = 0; k < pos.count; k++) {
    const y = pos.getY(k) / 0.475;
    const b = 1 + 0.16 * (1 - y * y);
    pos.setX(k, pos.getX(k) * b);
    pos.setZ(k, pos.getZ(k) * b);
  }
  geo.computeVertexNormals();
  const t = mesh(geo, lam('duelas', () => ({ map: rep(planksHD(), 1.2, 0.4), color: '#b88a5a' })));
  const G = new THREE.Group();
  G.add(t);
  for (const y of [-0.36, -0.12, 0.12, 0.36]) {
    const aro = mesh(new THREE.TorusGeometry(0.34 * (1 + 0.16 * (1 - (y / 0.475) ** 2)), 0.018, 6, 20).rotateX(Math.PI / 2), col('#3a3434'), false);
    aro.position.y = y;
    G.add(aro);
  }
  G.scale.setScalar(s);
  if (tumbado) {
    G.rotation.z = Math.PI / 2;
    G.position.set(x, 0.4 * s, z);
  } else G.position.set(x, 0.475 * s, z);
  R.add(G);
  return G;
}

/** guirnalda de banderines entre dos puntos, con caída y un poco de vaivén */
export function guirnalda(M: Mundo, a: THREE.Vector3, b: THREE.Vector3, n: number, seed: number) {
  const R = M.root;
  const cols = ['#d83a3a', '#f2c94c', '#2f6fd0', '#3a9a5a', '#f4efe4', '#e86a2a'];
  const pts: THREE.Vector3[] = [];
  for (let k = 0; k <= 20; k++) {
    const u = k / 20;
    pts.push(a.clone().lerp(b, u).add(new THREE.Vector3(0, -Math.sin(u * Math.PI) * a.distanceTo(b) * 0.08, 0)));
  }
  const cuerda = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.015, 4), col('#4a3a2a'));
  R.add(cuerda);
  const dir = b.clone().sub(a).normalize();
  const yaw = Math.atan2(-dir.z, dir.x);
  for (let k = 1; k < n; k++) {
    const u = k / n;
    const p = a.clone().lerp(b, u).add(new THREE.Vector3(0, -Math.sin(u * Math.PI) * a.distanceTo(b) * 0.08, 0));
    const tri = new THREE.Shape([new THREE.Vector2(-0.2, 0), new THREE.Vector2(0.2, 0), new THREE.Vector2(0, -0.42)]);
    const f = new THREE.Mesh(new THREE.ShapeGeometry(tri), lam('banderin' + cols[(k + seed) % 6], () => ({ color: cols[(k + seed) % 6], side: THREE.DoubleSide })));
    f.position.copy(p);
    f.rotation.y = yaw;
    R.add(f);
    const ph = hh(k, seed) * TAU;
    M.anim.push((tt) => (f.rotation.x = Math.sin(tt * 2.2 + ph) * 0.18));
  }
}

/** escenario de madera con escalones, postes y banderolas (el que la ciudad montó para los bailarines) */
export function escenario(R: THREE.Object3D, x: number, z: number, yaw: number) {
  const G = new THREE.Group();
  G.position.set(x, 0, z);
  G.rotation.y = yaw;
  const tabla = lam('tablado', () => ({ map: rep(planksHD(), 1.5, 1), color: '#d2aa7a' }));
  caja(G, 6, 1.0, 3.6, tabla, 0, 0, 0);
  caja(G, 6.1, 0.12, 3.7, lam('tabladoTop', () => ({ map: rep(planksHD(), 2, 1.2), color: '#e0bc8a' })), 0, 1.0, 0);
  for (let k = 0; k < 3; k++) caja(G, 1.4, 0.33 * (k + 1), 0.35, tabla, 2.0, 0, 2.15 - k * 0.35);
  for (const sx of [-2.9, 2.9]) {
    caja(G, 0.16, 3.6, 0.16, col('#5a3a22'), sx, 1.0, -1.7);
    const ban = mesh(new THREE.BoxGeometry(0.7, 1.3, 0.02), col(sx < 0 ? '#c83a3a' : '#2f5f9a'), false);
    ban.position.set(sx + (sx < 0 ? 0.42 : -0.42), 3.9, -1.7);
    G.add(ban);
  }
  // atriles y un tambor de la banda
  const tambor = mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.45, 16), col('#b83a3a'));
  tambor.position.set(-1.6, 1.35, -0.9);
  const parche = mesh(new THREE.CircleGeometry(0.34, 16).rotateX(-Math.PI / 2), col('#f4ecd8'), false);
  parche.position.set(-1.6, 1.58, -0.9);
  G.add(tambor, parche);
  R.add(G);
  return G;
}

/** fuente de piedra con pila octogonal, columna y agua */
export function fuente(R: THREE.Object3D, x: number, z: number) {
  const pied = lam('piedraFuente', () => ({ map: rep(stoneHD(), 2, 0.5) }));
  const pila = mesh(new THREE.CylinderGeometry(1.7, 1.8, 0.7, 8, 1, true), pied);
  pila.position.set(x, 0.35, z);
  const borde = mesh(new THREE.TorusGeometry(1.72, 0.12, 6, 8).rotateX(Math.PI / 2).rotateY(Math.PI / 8), pied);
  borde.position.set(x, 0.72, z);
  const agua = mesh(new THREE.CircleGeometry(1.65, 16).rotateX(-Math.PI / 2), lam('aguaFuente', () => ({ color: '#5a8ab8' })), false);
  agua.position.set(x, 0.6, z);
  const col1 = mesh(new THREE.CylinderGeometry(0.22, 0.3, 2.4, 10), pied);
  col1.position.set(x, 1.2, z);
  const taza = mesh(new THREE.CylinderGeometry(0.6, 0.25, 0.3, 10), pied);
  taza.position.set(x, 2.4, z);
  const figura = mesh(new THREE.SphereGeometry(0.28, 12, 10), col('#d6ae4c'));
  figura.position.set(x, 2.8, z);
  R.add(pila, borde, agua, col1, taza, figura);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    const chorro = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 6), glow('#cfe6ff'), false);
    chorro.position.set(x + Math.cos(a) * 0.5, 1.6, z + Math.sin(a) * 0.5);
    chorro.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    R.add(chorro);
  }
}

/** carreta de madera con ruedas de radios y heno */
export function carreta(R: THREE.Object3D, x: number, z: number, yaw: number) {
  const G = new THREE.Group();
  G.position.set(x, 0, z);
  G.rotation.y = yaw;
  const madera = lam('maderaCarro', () => ({ map: rep(planksHD(), 0.6, 0.4), color: '#b88a5a' }));
  caja(G, 2.4, 0.5, 1.3, madera, 0, 0.75, 0);
  for (const s of [-1, 1]) {
    const rueda = new THREE.Group();
    rueda.position.set(-0.3, 0.6, s * 0.75);
    rueda.add(mesh(new THREE.TorusGeometry(0.55, 0.06, 6, 20), col('#5a3a22')));
    for (let k = 0; k < 8; k++) {
      const r = mesh(new THREE.BoxGeometry(0.04, 1.05, 0.04), col('#6a4a30'), false);
      r.rotation.z = (k / 8) * Math.PI;
      rueda.add(r);
    }
    G.add(rueda);
  }
  for (const s of [-1, 1]) caja(G, 1.8, 0.07, 0.07, col('#6a4a30'), 2.0, 0.7, s * 0.4);
  const heno = mesh(new THREE.SphereGeometry(1, 16, 10, 0, TAU, 0, Math.PI / 2), col('#e2c26a', true));
  heno.position.set(0, 1.25, 0);
  heno.scale.set(1.15, 0.5, 0.62);
  G.add(heno);
  R.add(G);
}

// ------------------------------------------------------------ lugares
/** plaza medieval (Estrasburgo, 1518): casas de entramado alrededor, mercado, fuente, escenario de madera,
 *  banderines y la catedral de arenisca roja al fondo */
export function plazaMedieval(M: Mundo, v: number, noche: boolean) {
  const R = M.root;
  suelo(R, grassHD(), 900, 4, 0, 0, 0, '#d8e6c4');
  suelo(R, cobbleHD(), 80, 3.2, 0, -10, 0.01, '#f1e6d4');
  // casas: fila del fondo (dejan ver la aguja de la catedral entre dos tejados) y dos filas laterales
  let xi = -24;
  let i = v;
  while (xi < 24) {
    const w = 5.2 + hh(i, 3) * 2.4;
    const hueco = Math.abs(xi + w / 2 - -6) < 4;
    if (!hueco) casaEntramado(R, xi + w / 2, -15 - hh(i, 5) * 1.5, 0, w, 7, 3 + Math.floor(hh(i, 4) * 2), i);
    xi += w + 0.05;
    i++;
  }
  for (const s of [-1, 1]) {
    let zi = -11;
    let k = 0;
    while (zi < 26) {
      const w = 5 + hh(k + s * 9, 6) * 2.2;
      casaEntramado(R, s * (15 + hh(k, 7) * 1.2), zi + w / 2, -s * Math.PI / 2, w, 7, 3 + Math.floor(hh(k + s, 8) * 2), k + (s > 0 ? 3 : 7));
      zi += w + 0.05;
      k++;
    }
  }
  // casas detrás de la cámara (tomas en contra)
  for (let k = -3; k <= 3; k++) casaEntramado(R, k * 6.4, 30, Math.PI, 6.2, 7, 3 + (k & 1), k + 11);
  catedral(R, -6, -95, 1);
  // mercado a los lados, fuente, escenario, carreta y toneles
  puesto(R, -9.2, -7.5, 0.25, 0 + v);
  puesto(R, -11.6, 1.5, Math.PI / 2 - 0.1, 1 + v);
  puesto(R, 10.8, -8.2, -0.3, 2 + v);
  fuente(R, 8.6, 3.6);
  escenario(R, 4.5, -10, -0.12);
  carreta(R, -10.8, 9, 0.5);
  for (const [tx, tz, tumb] of [[-6.6, -9.8, 0], [-6.0, -10.6, 0], [-5.4, -9.6, 1], [11.6, 0.6, 0], [12.2, 1.4, 0]] as const) tonel(R, tx, tz, 1, tumb === 1);
  // banderines cruzando la plaza (altos, por encima de las cabezas)
  guirnalda(M, new THREE.Vector3(-14.6, 7.4, -9), new THREE.Vector3(14.6, 7.0, -11), 22, 1);
  guirnalda(M, new THREE.Vector3(-14.6, 6.8, 2), new THREE.Vector3(14.6, 7.2, -2), 22, 3);
  guirnalda(M, new THREE.Vector3(-14.6, 7.2, 12), new THREE.Vector3(14.6, 6.8, 10), 22, 5);
  // árboles en la plaza y palomas
  arbolRico(R, -12.2, -3.5, 6.5, 3 + v);
  arbolRico(R, 12.5, 7.5, 6, 8 + v);
  for (const [px, pz, py, pk] of [[-2.6, -2.4, 0.6, 1], [3.1, -2.8, 2.2, 0], [-4.4, 0.8, -0.4, 1], [5.2, -1.0, 3.6, 0], [1.4, -4.4, 1.2, 1]] as const) paloma(R, px, pz, py, pk === 1);
  // farolillos de las casas de noche
  if (noche) for (const [lx, lz] of [[-12, -8], [12, -8], [-12, 8], [12, 8]]) halo(R, lx, 3.2, lz, '#ffc070', 3, 0.8);
}

/** sala de un gremio (siglo XVI): paredes de piedra y entramado, vigas en el techo, chimenea encendida, mesa larga
 *  con velas, tapices, escudos y ventanas emplomadas con rayos de luz */
export function salaGremio(M: Mundo, v: number, noche: boolean) {
  const R = M.root;
  const W = 16;
  const D = 18;
  const H = 6.4;
  const z0 = -6.5;
  const sueloM = lam('sueloLosas', () => ({ map: rep(stoneHD('losas', ['#b8a890', '#a89880', '#c2b29a', '#9c8c76'], '#6e6252'), W / 2.4, D / 2.4) }));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), sueloM);
  fl.position.set(0, 0, z0 + D / 2);
  fl.receiveShadow = true;
  R.add(fl);
  // paredes: zócalo de piedra hasta 1.6 m, encima revoque con entramado
  const piedra = lam('muroSala', () => ({ map: rep(stoneHD('muroSala', ['#a89a88', '#9c8e7c', '#b2a490', '#928472'], '#6a5e50'), 3, 0.7) }));
  const fwF = lam('fwSalaF', () => ({ map: FACHWERK('salaF', W, H - 1.6, { revoque: '#e8dcc4', viga: '#3e2a1e', contra: '#5a3a24', pisos: 1, puerta: false, ventanas: false }), side: THREE.DoubleSide }));
  const fwL = lam('fwSalaL', () => ({ map: FACHWERK('salaL', D, H - 1.6, { revoque: '#e4d6bc', viga: '#3e2a1e', contra: '#5a3a24', pisos: 1, puerta: false, ventanas: false }), side: THREE.DoubleSide }));
  const muro = (w: number, x: number, z: number, yaw: number, m: THREE.Material) => {
    const base = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.6), piedra);
    base.position.set(x, 0.8, z);
    base.rotation.y = yaw;
    const alto = new THREE.Mesh(new THREE.PlaneGeometry(w, H - 1.6), m);
    alto.position.set(x, 1.6 + (H - 1.6) / 2, z);
    alto.rotation.y = yaw;
    R.add(base, alto);
  };
  muro(W, 0, z0, 0, fwF);
  muro(D, -W / 2, z0 + D / 2, Math.PI / 2, fwL);
  muro(D, W / 2, z0 + D / 2, -Math.PI / 2, fwL);
  muro(W, 0, z0 + D, Math.PI, fwF);
  // techo de tablas con vigas
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), lam('techoTablas', () => ({ map: rep(planksHD(), W / 3, D / 3), color: '#8a6a4a' })));
  techo.position.set(0, H, z0 + D / 2);
  R.add(techo);
  const vigaM = lam('vigaSala', () => ({ map: rep(beamHD(), 4, 1), color: '#6a4a30' }));
  for (let k = 0; k < 7; k++) caja(R, W, 0.38, 0.32, vigaM, 0, H - 0.38, z0 + 1.2 + k * 2.6);
  // ventanas emplomadas en la pared del fondo, con luz que entra
  for (const wx of [-4.6, 4.6]) {
    const vent = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.6), glow(noche ? '#2a3560' : '#e6eefa'));
    vent.position.set(wx, 3.7, z0 + 0.03);
    R.add(vent);
    const red = new THREE.Group();
    for (let k = -3; k <= 3; k++) {
      const a = mesh(new THREE.BoxGeometry(0.03, 3.4, 0.02), col('#3a3434'), false);
      a.rotation.z = 0.55;
      a.position.set(wx + k * 0.3, 3.7, z0 + 0.06);
      const b = mesh(new THREE.BoxGeometry(0.03, 3.4, 0.02), col('#3a3434'), false);
      b.rotation.z = -0.55;
      b.position.set(wx + k * 0.3, 3.7, z0 + 0.06);
      red.add(a, b);
    }
    R.add(red);
    caja(R, 1.9, 0.18, 0.3, col('#5a4636'), wx, 2.3, z0 + 0.1);
    caja(R, 0.16, 2.9, 0.18, col('#3e2a1e'), wx - 0.88, 2.4, z0 + 0.08);
    caja(R, 0.16, 2.9, 0.18, col('#3e2a1e'), wx + 0.88, 2.4, z0 + 0.08);
    if (!noche) rayo(R, wx + 0.6, 2.4, z0 + 2.2, 1.5, 5.2, '#ffe2b0', 0.13, -0.85, 0.15);
  }
  // tapices entre las ventanas y en los lados
  const tapiz = (x: number, z: number, yaw: number, k: number) => {
    const t = mesh(new THREE.PlaneGeometry(1.5, 3.0), lam('tapiz' + k, () => ({ map: TAPIZ(k), side: THREE.DoubleSide })), false);
    t.position.set(x, 3.6, z);
    t.rotation.y = yaw;
    R.add(t);
    const barra = mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 6).rotateZ(Math.PI / 2), col('#2a2424'), false);
    barra.position.set(x, 5.12, z);
    barra.rotation.y = yaw;
    R.add(barra);
  };
  tapiz(0, z0 + 0.06, 0, v);
  tapiz(-W / 2 + 0.06, z0 + 4.5, Math.PI / 2, v + 1);
  tapiz(W / 2 - 0.06, z0 + 4.5, -Math.PI / 2, v + 2);
  tapiz(-W / 2 + 0.06, z0 + 10.5, Math.PI / 2, v + 3);
  // chimenea de piedra con fuego (pared izquierda)
  const cx = -W / 2 + 0.6;
  const cz = z0 + 7.5;
  const chim = lam('chimenea', () => ({ map: rep(stoneHD(), 1.5, 1.5) }));
  caja(R, 1.2, 2.2, 0.5, chim, cx, 0, cz - 1.3);
  caja(R, 1.2, 2.2, 0.5, chim, cx, 0, cz + 1.3);
  caja(R, 1.3, 0.5, 3.1, chim, cx, 2.2, cz);
  const campana = mesh(new THREE.CylinderGeometry(0.5, 1.4, 3.2, 4, 1).rotateY(Math.PI / 4), chim);
  campana.position.set(cx - 0.1, 4.3, cz);
  campana.scale.set(0.7, 1, 1.5);
  R.add(campana);
  const hogar = mesh(new THREE.BoxGeometry(0.9, 1.9, 2.1), col('#1a1412'), false);
  hogar.position.set(cx - 0.2, 0.95, cz);
  R.add(hogar);
  for (let k = 0; k < 5; k++) {
    const ll = new THREE.Mesh(new THREE.ConeGeometry(0.16 + hh(k, 2) * 0.1, 0.6 + hh(k, 3) * 0.4, 8), glow(k % 2 ? '#ffb040' : '#ff7a2a'));
    ll.position.set(cx + 0.1, 0.45, cz - 0.6 + k * 0.3);
    R.add(ll);
    const ph = k * 1.7;
    M.anim.push((tt) => ll.scale.set(1, 0.85 + 0.25 * Math.sin(tt * 9 + ph), 1));
  }
  halo(R, cx + 0.5, 0.8, cz, '#ff9a3a', 4.5, 0.75);
  // mesa larga con mantel, bancos, velas, jarras, libros y pergaminos (detrás de los personajes)
  const roble = lam('roble', () => ({ map: rep(planksHD(), 1.5, 0.4), color: '#8a5a34' }));
  caja(R, 6.4, 0.1, 1.3, roble, 0, 0.82, -3.9);
  for (const sx of [-2.9, 2.9]) for (const sz of [-4.4, -3.4]) caja(R, 0.12, 0.82, 0.12, col('#5a3a22'), sx, 0, sz);
  caja(R, 6.0, 0.06, 0.6, col('#efe4cc'), 0, 0.92, -3.9);
  caja(R, 6.2, 0.45, 0.35, roble, 0, 0, -4.9);
  for (let k = 0; k < 5; k++) {
    const vx = -2.4 + k * 1.2;
    const vela = mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.32, 8), col('#f4ecd8'), false);
    vela.position.set(vx, 1.12, -4.0);
    const ll = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 6), glow('#ffd070'));
    ll.position.set(vx, 1.33, -4.0);
    R.add(vela, ll);
    halo(R, vx, 1.34, -4.0, '#ffc060', 0.9, 0.7);
    const jarra = mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.22, 10), col(k % 2 ? '#8a8a92' : '#a8643a'), false);
    jarra.position.set(vx + 0.5, 1.06, -3.7);
    R.add(jarra);
  }
  const libro = mesh(new THREE.BoxGeometry(0.5, 0.1, 0.36), col('#6a1f24'), false);
  libro.position.set(-1.6, 1.0, -3.6);
  const perg = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 8).rotateZ(Math.PI / 2), col('#efe2c0'), false);
  perg.position.set(1.4, 1.0, -3.5);
  R.add(libro, perg);
  // lámpara de hierro con velas colgando del techo
  for (const lz of [-1.5, 4.5]) {
    const aro = mesh(new THREE.TorusGeometry(0.9, 0.04, 6, 24).rotateX(Math.PI / 2), col('#2a2424'), false);
    aro.position.set(0, 4.6, lz);
    R.add(aro);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      const vx = Math.cos(a) * 0.9;
      const vz = lz + Math.sin(a) * 0.9;
      const ll = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 6), glow('#ffd070'));
      ll.position.set(vx, 4.8, vz);
      R.add(ll);
    }
    halo(R, 0, 4.75, lz, '#ffc060', 3, 0.5);
    for (const s of [-1, 1]) caja(R, 0.02, H - 4.6, 0.02, col('#2a2424'), s * 0.6, 4.6, lz);
  }
  // escudos y antorchas en las paredes
  for (const [ax, az, ay] of [[-W / 2 + 0.1, z0 + 13.5, Math.PI / 2], [W / 2 - 0.1, z0 + 9.5, -Math.PI / 2], [W / 2 - 0.1, z0 + 2.6, -Math.PI / 2]] as const) antorcha(R, ax, 2.6, az, ay, 0.8);
  for (const [ex, ez, ey, ec] of [[W / 2 - 0.08, z0 + 6.5, -Math.PI / 2, '#2f5f9a'], [W / 2 - 0.08, z0 + 12.5, -Math.PI / 2, '#8a2e2e']] as const) {
    const e = mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 3).rotateX(Math.PI / 2).rotateZ(Math.PI), col(ec), false);
    e.position.set(ex, 3.4, ez);
    e.rotation.y = ey;
    R.add(e);
  }
  // arcón y toneles en los rincones
  caja(R, 1.4, 0.7, 0.7, roble, 5.8, 0, -5.6);
  tonel(R, -6.6, -5.4, 0.9);
  tonel(R, -5.9, -5.7, 0.9);
  for (const o of R.children) if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.type === 'PlaneGeometry') o.castShadow = false;
}

/** ermita de piedra en una colina verde (santuario de San Vito), camino de tierra, cruz, rocas y árboles */
export function ermita(M: Mundo, v: number, noche: boolean) {
  const R = M.root;
  suelo(R, grassHD(), 900, 4, 0, 0, 0, '#cfd6a6');
  franja(R, TIERRA(), 2.4, 60, 3, 0.4, -22, 0.12);
  // capilla al fondo
  const G = new THREE.Group();
  G.position.set(1.5, 0, -14);
  const pared = lam('ermitaMuro', () => ({ map: rep(stoneHD('ermita', ['#d8ccb4', '#cbbfa6', '#e0d4bc', '#c2b59c']), 2.5, 1.5) }));
  const cuerpo = mesh(new THREE.BoxGeometry(7, 5, 9), pared);
  cuerpo.position.y = 2.5;
  G.add(cuerpo);
  const half = 4.1;
  const rise = 3.2;
  const slope = Math.hypot(half, rise);
  const rm = lam('ermitaTeja', () => ({ map: rep(roofHD('#a8452e'), 3.5, slope / 2.5) }));
  for (const s of [-1, 1]) {
    const p = mesh(new THREE.BoxGeometry(0.16, slope, 9.6), rm);
    p.position.set((s * half) / 2, 5 + rise / 2, 0);
    p.rotation.z = -s * Math.atan2(half, rise);
    G.add(p);
  }
  const tri = new THREE.Shape([new THREE.Vector2(-3.5, 0), new THREE.Vector2(3.5, 0), new THREE.Vector2(0, rise - 0.3)]);
  const hast = mesh(new THREE.ShapeGeometry(tri), pared);
  hast.position.set(0, 5, 4.51);
  G.add(hast);
  // espadaña con campana
  const esp = mesh(new THREE.BoxGeometry(1.6, 2.4, 0.5), pared);
  esp.position.set(0, 5 + rise + 0.6, 4.3);
  const camp = mesh(new THREE.CylinderGeometry(0.18, 0.32, 0.5, 12), col('#b8862a'));
  camp.position.set(0, 5 + rise + 0.5, 4.3);
  G.add(esp, camp);
  // puerta en arco con luz de velas dentro
  const puerta = mesh(new THREE.PlaneGeometry(1.6, 2.6), glow('#ffcf80'));
  puerta.position.set(0, 1.3, 4.52);
  const arcoP = mesh(new THREE.CircleGeometry(0.8, 16, 0, Math.PI), glow('#ffcf80'));
  arcoP.position.set(0, 2.6, 4.52);
  G.add(puerta, arcoP);
  for (const s of [-1, 1]) {
    const jamba = mesh(new THREE.BoxGeometry(0.3, 3.4, 0.3), col('#b8a888'));
    jamba.position.set(s * 0.95, 1.7, 4.6);
    G.add(jamba);
  }
  R.add(G);
  halo(R, 1.5, 1.6, -9.2, '#ffc070', 3.2, 0.6);
  // cruz de madera junto al camino y velas en el suelo
  caja(R, 0.16, 2.6, 0.16, col('#5a3a22'), -3.6, 0, -6.5);
  caja(R, 1.2, 0.14, 0.16, col('#5a3a22'), -3.6, 1.9, -6.5);
  for (let k = 0; k < 6; k++) {
    const x = -4.2 + hh(k, 2) * 1.2;
    const z = -5.8 + hh(k, 3) * 0.8;
    const vela = mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.2 + hh(k, 4) * 0.2, 8), col('#f4ecd8'), false);
    vela.position.set(x, 0.12, z);
    const ll = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 6), glow('#ffd070'));
    ll.position.set(x, 0.3 + hh(k, 4) * 0.2, z);
    R.add(vela, ll);
  }
  // árboles, arbustos y rocas en la ladera; colinas azules a lo lejos (sin nieve: es verano)
  for (const [tx, tz, th] of [[-9, -10, 7], [-12, -2, 6.5], [9.5, -9, 7.5], [12, 1, 6], [-15, 8, 7], [15, 9, 6.5], [-6.5, -16, 6], [9, -19, 7]] as const) arbolRico(R, tx, tz, th, tx * 3 + tz);
  for (let k = 0; k < 40; k++) {
    const a = hh(k, 9) * TAU;
    const d = 30 + hh(k, 10) * 70;
    if (Math.sin(a) > 0.3 && d < 50) continue;
    pino(R, Math.cos(a) * d, Math.sin(a) * d, 9 + hh(k, 11) * 6, k);
  }
  for (const [rx, rz, rs] of [[-6, -3, 0.9], [6.5, -2.5, 1.1], [-7.5, 3, 0.7], [7.8, 4, 0.8], [4.6, -7, 0.6]] as const) roca(R, rx, rz, rs, rx * 5 + rz, '#9a948a');
  for (const [bx, bz] of [[-5.2, -1.5], [5.6, -0.5], [-8.4, 0.5], [8.6, -4.5]] as const) arbusto(R, bx, bz, 1.0, bx * 3);
  const colm = lam('colinaAzul', () => ({ color: '#9fb6c8' }));
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    const h = mesh(new THREE.SphereGeometry(1, 24, 10, 0, TAU, 0, Math.PI / 2), colm, false);
    h.position.set(Math.cos(a) * 320, -4, Math.sin(a) * 320);
    h.scale.set(120 + hh(k, 2) * 60, 40 + hh(k, 3) * 30, 70);
    R.add(h);
  }
  if (noche) halo(R, 1.5, 6, -10, '#ffc070', 6, 0.3);
}
