// Detalle «de la referencia» para los interiores: texturas pintadas con mucho más dibujo (damasco, boiserie, mármol
// con vetas, alfombra persa, techo de casetones, terciopelo con pliegues, capitoné, columnas estriadas, cuadros) y
// piezas con volumen (columnas corintias, arcos, apliques con velas, flecos, palmeras en maceta, sillones, jarrones,
// espejos). Todo pintado con Canvas2D como paint.ts de la skill: sin fotos ni modelos de fuera.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ctex, jit, rep } from '../skill/paint';
import { col, glow, halo, lam, mesh } from './kit';

const TAU = Math.PI * 2;
const U = (r: () => number, a: number, b: number) => a + (b - a) * r();

/** motivo de damasco (simétrico): hoja central, volutas y flor arriba, en un rombo de w x h */
function motivoDamasco(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  g.save();
  g.translate(x, y);
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    g.beginPath();
    g.moveTo(0, -h * 0.48);
    g.bezierCurveTo(w * 0.18, -h * 0.3, w * 0.05, -h * 0.12, w * 0.22, -h * 0.02);
    g.bezierCurveTo(w * 0.42, h * 0.1, w * 0.3, h * 0.32, w * 0.1, h * 0.26);
    g.bezierCurveTo(w * 0.2, h * 0.38, w * 0.08, h * 0.46, 0, h * 0.48);
    g.closePath();
    g.fill();
    // voluta
    g.beginPath();
    g.arc(w * 0.3, -h * 0.2, w * 0.08, 0, TAU);
    g.fill();
    g.beginPath();
    g.arc(w * 0.36, h * 0.3, w * 0.05, 0, TAU);
    g.fill();
    g.restore();
  }
  g.restore();
}

export const DAMASCO = (base: string, motivo: string) =>
  ctex('damasco' + base + motivo, 512, 512, (g, r) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    // rayas finas de tela
    for (let x = 0; x < 512; x += 4) {
      g.fillStyle = `rgba(0,0,0,${0.03 + 0.03 * r()})`;
      g.fillRect(x, 0, 1, 512);
    }
    g.fillStyle = motivo;
    for (const [x, y] of [[128, 128], [384, 384], [384, 128 - 256], [128, 384 + 0], [384, 128 + 256]] as const) {
      if (y < -200) continue;
      motivoDamasco(g, x, y, 170, 230);
    }
    motivoDamasco(g, 384, -128, 170, 230);
    motivoDamasco(g, 128, 640, 170, 230);
    // desgaste suave
    for (let i = 0; i < 40; i++) {
      const gr = g.createRadialGradient(U(r, 0, 512), U(r, 0, 512), 0, U(r, 0, 512), U(r, 0, 512), U(r, 40, 120));
      gr.addColorStop(0, 'rgba(255,255,255,0.05)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 512, 512);
    }
  });

/** zócalo de madera con paneles y molduras (relieve pintado: luz arriba-izquierda) */
export const BOISERIE = (madera: string, filo: string) =>
  ctex('boiserie' + madera + filo, 1024, 512, (g, r) => {
    g.fillStyle = madera;
    g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 120; i++) {
      g.strokeStyle = `rgba(60,30,10,${0.05 + 0.06 * r()})`;
      g.lineWidth = 1 + r() * 2;
      const y = U(r, 0, 512);
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(300, y + U(r, -8, 8), 700, y + U(r, -8, 8), 1024, y);
      g.stroke();
    }
    const panel = (x0: number, y0: number, x1: number, y1: number) => {
      g.fillStyle = 'rgba(0,0,0,0.10)';
      g.fillRect(x0, y0, x1 - x0, y1 - y0);
      g.lineWidth = 8;
      g.strokeStyle = 'rgba(255,240,210,0.35)';
      g.beginPath();
      g.moveTo(x0, y1);
      g.lineTo(x0, y0);
      g.lineTo(x1, y0);
      g.stroke();
      g.strokeStyle = 'rgba(40,20,10,0.45)';
      g.beginPath();
      g.moveTo(x1, y0);
      g.lineTo(x1, y1);
      g.lineTo(x0, y1);
      g.stroke();
      g.strokeStyle = filo;
      g.lineWidth = 4;
      g.strokeRect(x0 + 16, y0 + 16, x1 - x0 - 32, y1 - y0 - 32);
      // roseta en las esquinas
      g.fillStyle = filo;
      for (const [x, y] of [[x0 + 16, y0 + 16], [x1 - 16, y0 + 16], [x0 + 16, y1 - 16], [x1 - 16, y1 - 16]]) {
        g.beginPath();
        g.arc(x, y, 7, 0, TAU);
        g.fill();
      }
    };
    panel(40, 60, 492, 452);
    panel(532, 60, 984, 452);
    g.fillStyle = filo;
    g.fillRect(0, 0, 1024, 14);
    g.fillStyle = 'rgba(30,15,5,0.6)';
    g.fillRect(0, 498, 1024, 14);
  });

/** suelo de mármol en damero con vetas y brillo pulido */
export const MARMOL = (a: string, b: string) =>
  ctex('marmol' + a + b, 1024, 1024, (g, r) => {
    const n = 4, s = 1024 / n;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const c = (i + j) % 2 ? b : a;
        g.fillStyle = jit(r, c, 0.05, 3, 0.1);
        g.fillRect(i * s, j * s, s, s);
        // vetas
        for (let k = 0; k < 7; k++) {
          g.strokeStyle = (i + j) % 2 ? `rgba(255,255,255,${0.1 + 0.12 * r()})` : `rgba(90,80,90,${0.12 + 0.15 * r()})`;
          g.lineWidth = 0.8 + r() * 2.2;
          g.beginPath();
          let x = i * s + U(r, 0, s), y = j * s;
          g.moveTo(x, y);
          for (let q = 0; q < 6; q++) {
            x += U(r, -30, 30);
            y += s / 6;
            g.lineTo(x, y);
          }
          g.stroke();
        }
      }
    g.strokeStyle = 'rgba(70,55,50,0.55)';
    g.lineWidth = 3;
    for (let i = 0; i <= n; i++) {
      g.beginPath();
      g.moveTo(i * s, 0);
      g.lineTo(i * s, 1024);
      g.moveTo(0, i * s);
      g.lineTo(1024, i * s);
      g.stroke();
    }
    // reflejo pulido (brillo suave y alargado)
    const gr = g.createLinearGradient(0, 0, 1024, 1024);
    gr.addColorStop(0, 'rgba(255,255,255,0.08)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0)');
    gr.addColorStop(1, 'rgba(255,255,255,0.06)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 1024, 1024);
  });

/** alfombra persa: cenefas con motivos, campo con medallón y estrellas, esquinas, flecos */
export const ALFOMBRA_PERSA = (campo: string, borde: string, oro: string, crema: string) =>
  ctex('persa' + campo + borde, 1024, 1024, (g, r) => {
    g.fillStyle = campo;
    g.fillRect(0, 0, 1024, 1024);
    // trama
    for (let i = 0; i < 6000; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + 0.04 * r()})`;
      g.fillRect(U(r, 0, 1024), U(r, 0, 1024), 2, 2);
    }
    // cenefa exterior
    g.fillStyle = borde;
    g.fillRect(30, 30, 964, 90);
    g.fillRect(30, 904, 964, 90);
    g.fillRect(30, 30, 90, 964);
    g.fillRect(904, 30, 90, 964);
    g.strokeStyle = oro;
    g.lineWidth = 6;
    g.strokeRect(30, 30, 964, 964);
    g.strokeRect(120, 120, 784, 784);
    g.lineWidth = 3;
    g.strokeRect(140, 140, 744, 744);
    // rombos y rosetas en la cenefa
    const rombo = (x: number, y: number, s: number, c: string) => {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x, y - s);
      g.lineTo(x + s, y);
      g.lineTo(x, y + s);
      g.lineTo(x - s, y);
      g.closePath();
      g.fill();
    };
    for (let k = 0; k < 12; k++) {
      const t = 75 + (k * 874) / 11;
      for (const [x, y] of [[t, 75], [t, 949], [75, t], [949, t]]) {
        rombo(x, y, 26, oro);
        rombo(x, y, 13, crema);
        g.fillStyle = campo;
        g.beginPath();
        g.arc(x, y, 5, 0, TAU);
        g.fill();
      }
    }
    // medallón central (estrella de 8 puntas + anillos)
    const estrella = (x: number, y: number, R: number, ri: number, n: number, c: string) => {
      g.fillStyle = c;
      g.beginPath();
      for (let k = 0; k < 2 * n; k++) {
        const a = (k * Math.PI) / n - Math.PI / 2, rr = k % 2 ? ri : R;
        k ? g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)) : g.moveTo(x + rr * Math.cos(a), y + rr * Math.sin(a));
      }
      g.closePath();
      g.fill();
    };
    g.fillStyle = borde;
    g.beginPath();
    g.ellipse(512, 512, 250, 300, 0, 0, TAU);
    g.fill();
    g.strokeStyle = oro;
    g.lineWidth = 8;
    g.stroke();
    estrella(512, 512, 230, 150, 8, oro);
    estrella(512, 512, 160, 100, 8, crema);
    estrella(512, 512, 100, 62, 8, campo);
    g.fillStyle = oro;
    g.beginPath();
    g.arc(512, 512, 40, 0, TAU);
    g.fill();
    // remates del medallón arriba y abajo
    for (const s of [-1, 1]) {
      rombo(512, 512 + s * 330, 46, oro);
      rombo(512, 512 + s * 330, 24, borde);
    }
    // esquinas del campo
    for (const [x, y] of [[230, 230], [794, 230], [230, 794], [794, 794]]) {
      estrella(x, y, 70, 42, 8, borde);
      estrella(x, y, 40, 24, 8, oro);
    }
    // florecillas por el campo
    for (let i = 0; i < 90; i++) {
      const x = U(r, 170, 854), y = U(r, 170, 854);
      if (Math.hypot((x - 512) / 270, (y - 512) / 330) < 1.05) continue;
      g.fillStyle = r() < 0.5 ? oro : crema;
      g.globalAlpha = 0.7;
      g.beginPath();
      g.arc(x, y, U(r, 4, 9), 0, TAU);
      g.fill();
      g.globalAlpha = 1;
    }
    // flecos
    g.strokeStyle = crema;
    g.lineWidth = 3;
    for (let x = 32; x < 994; x += 9) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + U(r, -2, 2), 30);
      g.moveTo(x, 994);
      g.lineTo(x + U(r, -2, 2), 1024);
      g.stroke();
    }
  });

/** techo de casetones con marcos dorados y rosetas */
export const CASETONES = (fondo: string, marco: string, oro: string) =>
  ctex('casetones' + fondo, 512, 512, (g) => {
    g.fillStyle = marco;
    g.fillRect(0, 0, 512, 512);
    for (const [x, y] of [[0, 0], [256, 0], [0, 256], [256, 256]]) {
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(x + 24, y + 24, 208, 208);
      g.fillStyle = fondo;
      g.fillRect(x + 36, y + 36, 184, 184);
      g.strokeStyle = oro;
      g.lineWidth = 6;
      g.strokeRect(x + 46, y + 46, 164, 164);
      g.fillStyle = oro;
      for (let k = 0; k < 8; k++) {
        const a = (k * TAU) / 8;
        g.beginPath();
        g.ellipse(x + 128 + Math.cos(a) * 26, y + 128 + Math.sin(a) * 26, 18, 8, a, 0, TAU);
        g.fill();
      }
      g.beginPath();
      g.arc(x + 128, y + 128, 14, 0, TAU);
      g.fill();
    }
  });

/** terciopelo con pliegues verticales hondos y brillo en las crestas */
export const TERCIOPELO2 = (r0: number, g0: number, b0: number) =>
  ctex('terciopelo2' + r0 + g0 + b0, 512, 512, (g, r) => {
    let fase = 0;
    for (let x = 0; x < 512; x++) {
      fase += 0.06 + 0.03 * Math.sin(x * 0.013);
      const s = 0.5 + 0.5 * Math.sin(fase);
      const k = 0.45 + 0.75 * Math.pow(s, 1.6);
      g.fillStyle = `rgb(${Math.round(r0 * k)},${Math.round(g0 * k)},${Math.round(b0 * k)})`;
      g.fillRect(x, 0, 1, 512);
    }
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = `rgba(255,255,255,${0.02 + 0.03 * r()})`;
      g.fillRect(U(r, 0, 512), U(r, 0, 512), 1, U(r, 4, 18));
    }
  });

/** tapizado capitoné (rombos con botones) */
export const CAPITONE = (base: string) =>
  ctex('capitone' + base, 512, 512, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    const s = 64;
    for (let i = -1; i < 9; i++)
      for (let j = -1; j < 9; j++) {
        const x = i * s + (j % 2 ? s / 2 : 0), y = j * s * 0.75;
        const gr = g.createRadialGradient(x, y, 2, x, y, s * 0.6);
        gr.addColorStop(0, 'rgba(255,255,255,0.18)');
        gr.addColorStop(1, 'rgba(0,0,0,0.22)');
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(x, y - s * 0.38);
        g.lineTo(x + s / 2, y);
        g.lineTo(x, y + s * 0.38);
        g.lineTo(x - s / 2, y);
        g.closePath();
        g.fill();
        g.fillStyle = '#e8c45a';
        g.beginPath();
        g.arc(x + s / 2, y, 4, 0, TAU);
        g.fill();
      }
  });

/** fuste estriado de columna (mármol claro con canales en sombra) */
export const ESTRIAS = (base: string) =>
  ctex('estrias' + base, 512, 256, (g, r) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 256);
    for (let k = 0; k < 20; k++) {
      const x = (k * 512) / 20;
      const gr = g.createLinearGradient(x, 0, x + 25.6, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0.25)');
      gr.addColorStop(0.35, 'rgba(0,0,0,0.0)');
      gr.addColorStop(0.75, 'rgba(60,50,60,0.28)');
      gr.addColorStop(1, 'rgba(255,255,255,0.2)');
      g.fillStyle = gr;
      g.fillRect(x, 0, 25.6, 256);
    }
    for (let i = 0; i < 14; i++) {
      g.strokeStyle = `rgba(120,110,120,${0.08 + 0.08 * r()})`;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(U(r, 0, 512), 0);
      g.lineTo(U(r, 0, 512), 256);
      g.stroke();
    }
  });

/** cuadro al óleo: paisaje (0), retrato (1) o marina (2) */
export const CUADRO = (tipo: number) =>
  ctex('cuadro' + tipo, 256, 320, (g, r) => {
    if (tipo === 1) {
      const gr = g.createRadialGradient(128, 120, 10, 128, 160, 220);
      gr.addColorStop(0, '#6a4a2e');
      gr.addColorStop(1, '#1c120c');
      g.fillStyle = gr;
      g.fillRect(0, 0, 256, 320);
      g.fillStyle = '#20202a';
      g.beginPath();
      g.ellipse(128, 300, 100, 90, 0, Math.PI, TAU);
      g.fill();
      g.fillStyle = '#f0e6d8';
      g.beginPath();
      g.moveTo(108, 220);
      g.lineTo(148, 220);
      g.lineTo(128, 270);
      g.fill();
      g.fillStyle = '#e8c6a2';
      g.beginPath();
      g.ellipse(128, 160, 42, 52, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#3a2618';
      g.beginPath();
      g.ellipse(128, 122, 46, 26, 0, Math.PI, TAU);
      g.fill();
      g.fillStyle = '#2a1a12';
      g.fillRect(108, 152, 10, 6);
      g.fillRect(138, 152, 10, 6);
    } else {
      const gr = g.createLinearGradient(0, 0, 0, 200);
      gr.addColorStop(0, tipo === 2 ? '#e8a86a' : '#8fb4dc');
      gr.addColorStop(1, tipo === 2 ? '#f6dca8' : '#f0e2c0');
      g.fillStyle = gr;
      g.fillRect(0, 0, 256, 320);
      for (let i = 0; i < 6; i++) {
        g.fillStyle = 'rgba(255,255,255,0.5)';
        g.beginPath();
        g.ellipse(U(r, 20, 236), U(r, 30, 110), U(r, 20, 40), U(r, 8, 14), 0, 0, TAU);
        g.fill();
      }
      if (tipo === 2) {
        g.fillStyle = '#3d6a8a';
        g.fillRect(0, 200, 256, 120);
        g.fillStyle = '#f7d27a';
        g.beginPath();
        g.arc(128, 196, 30, Math.PI, TAU);
        g.fill();
        g.fillStyle = '#5a3a24';
        g.beginPath();
        g.moveTo(60, 250);
        g.lineTo(140, 250);
        g.lineTo(125, 270);
        g.lineTo(72, 270);
        g.fill();
        g.fillRect(98, 190, 4, 60);
        g.fillStyle = '#fff4e0';
        g.beginPath();
        g.moveTo(102, 192);
        g.lineTo(135, 240);
        g.lineTo(102, 240);
        g.fill();
      } else {
        g.fillStyle = '#6a8a4a';
        g.beginPath();
        g.moveTo(0, 230);
        g.quadraticCurveTo(80, 170, 160, 220);
        g.quadraticCurveTo(210, 190, 256, 210);
        g.lineTo(256, 320);
        g.lineTo(0, 320);
        g.fill();
        g.fillStyle = '#4a6a3a';
        for (let i = 0; i < 5; i++) {
          const x = U(r, 20, 236);
          g.beginPath();
          g.ellipse(x, 225, 18, 30, 0, 0, TAU);
          g.fill();
          g.fillStyle = '#4a3020';
          g.fillRect(x - 2, 245, 4, 20);
          g.fillStyle = '#4a6a3a';
        }
        g.fillStyle = '#8ab0d0';
        g.beginPath();
        g.moveTo(90, 320);
        g.quadraticCurveTo(130, 270, 120, 240);
        g.lineTo(130, 240);
        g.quadraticCurveTo(150, 280, 170, 320);
        g.fill();
      }
    }
    // pinceladas y barniz
    for (let i = 0; i < 400; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,240,210'},0.05)`;
      g.fillRect(U(r, 0, 256), U(r, 0, 320), U(r, 3, 9), 2);
    }
    const v = g.createRadialGradient(128, 160, 80, 128, 160, 220);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(40,20,0,0.35)');
    g.fillStyle = v;
    g.fillRect(0, 0, 256, 320);
  });

// ------------------------------------------------------------ piezas con volumen

/** columna corintia: plinto, basa de toros, fuste estriado, capitel de hojas dorado */
export function columna(R: THREE.Object3D, x: number, z: number, H: number, r = 0.34, marmol = '#f1ebe2', oro = '#d6ae4c') {
  const mm = col(marmol);
  const om = col(oro);
  const plinto = mesh(new THREE.BoxGeometry(r * 2.9, 0.32, r * 2.9), mm);
  plinto.position.set(x, 0.16, z);
  R.add(plinto);
  for (const [y, rr] of [[0.4, 1.32], [0.52, 1.18]] as const) {
    const t = mesh(new THREE.TorusGeometry(r * rr, 0.07, 8, 28).rotateX(Math.PI / 2), mm);
    t.position.set(x, y, z);
    R.add(t);
  }
  const fm = lam('fuste' + marmol, () => ({ map: ESTRIAS(marmol) }));
  const hf = H - 1.45;
  const fuste = mesh(new THREE.CylinderGeometry(r * 0.94, r, hf, 32), fm);
  fuste.position.set(x, 0.6 + hf / 2, z);
  R.add(fuste);
  const cap0 = 0.6 + hf;
  const anillo = mesh(new THREE.TorusGeometry(r * 0.98, 0.04, 6, 24).rotateX(Math.PI / 2), om);
  anillo.position.set(x, cap0, z);
  R.add(anillo);
  const camp = mesh(new THREE.CylinderGeometry(r * 1.45, r * 0.95, 0.55, 24), om);
  camp.position.set(x, cap0 + 0.3, z);
  R.add(camp);
  // hojas de acanto (dos coronas de hojas curvadas)
  const hoja = new THREE.SphereGeometry(1, 8, 6, 0, Math.PI, 0, Math.PI / 2);
  for (const [n, y, rr, s] of [[8, cap0 + 0.12, r * 1.05, 0.2], [8, cap0 + 0.36, r * 1.3, 0.18]] as const)
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + (y > cap0 + 0.2 ? Math.PI / n : 0);
      const h = mesh(hoja, om, false);
      h.scale.set(s * 0.55, s, s * 0.35);
      h.position.set(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr);
      h.rotation.set(0, -a + Math.PI / 2, 0);
      R.add(h);
    }
  const abaco = mesh(new THREE.BoxGeometry(r * 3.2, 0.2, r * 3.2), om);
  abaco.position.set(x, cap0 + 0.68, z);
  R.add(abaco);
  // volutas en las esquinas
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const v = mesh(new THREE.TorusGeometry(0.08, 0.03, 6, 12), om, false);
    v.position.set(x + sx * r * 1.3, cap0 + 0.5, z + sz * r * 1.3);
    v.rotation.y = Math.atan2(sx, sz);
    R.add(v);
  }
}

/** arco de medio punto entre dos columnas (intradós dorado y clave) */
export function arco(R: THREE.Object3D, x0: number, x1: number, y: number, z: number, grosor = 0.5, piedra = '#efe6d6', oro = '#d6ae4c') {
  const r = Math.abs(x1 - x0) / 2;
  const cx = (x0 + x1) / 2;
  const a = mesh(new THREE.TorusGeometry(r, grosor * 0.5, 10, 36, Math.PI), col(piedra));
  a.scale.z = 0.7;
  a.position.set(cx, y, z);
  R.add(a);
  const filete = mesh(new THREE.TorusGeometry(r - grosor * 0.45, 0.04, 6, 36, Math.PI), col(oro), false);
  filete.position.set(cx, y, z + 0.12);
  R.add(filete);
  const clave = mesh(new THREE.BoxGeometry(0.32, 0.5, 0.45), col(oro));
  clave.position.set(cx, y + r, z + 0.05);
  R.add(clave);
}

/** aplique de pared: brazo dorado con dos velas encendidas y su halo */
export function aplique(R: THREE.Object3D, x: number, y: number, z: number, yaw: number, noche: boolean) {
  const G = new THREE.Group();
  G.position.set(x, y, z);
  G.rotation.y = yaw;
  const om = col('#d9b050');
  const placa = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 16).rotateX(Math.PI / 2), om);
  G.add(placa);
  for (const s of [-1, 1]) {
    const brazo = mesh(new THREE.TorusGeometry(0.16, 0.018, 6, 12, Math.PI / 2), om, false);
    brazo.position.set(s * 0.02, -0.16, 0.16);
    brazo.rotation.set(0, s > 0 ? 0 : Math.PI, Math.PI / 2);
    G.add(brazo);
    const plato = mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.03, 12), om);
    plato.position.set(s * 0.17, 0, 0.18);
    G.add(plato);
    const vela = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 10), col('#fff6e2'));
    vela.position.set(s * 0.17, 0.11, 0.18);
    G.add(vela);
    const llama = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), glow('#ffd27a'));
    llama.scale.y = 1.7;
    llama.position.set(s * 0.17, 0.25, 0.18);
    G.add(llama);
  }
  R.add(G);
  const p = new THREE.Vector3(0, 0.25, 0.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(new THREE.Vector3(x, y, z));
  halo(R, p.x, p.y, p.z, '#ffc870', 1.1, noche ? 0.95 : 0.6);
}

/** fleco dorado (hilera de borlas) a lo largo de x */
export function flecos(R: THREE.Object3D, x0: number, x1: number, y: number, z: number, oro = '#e0b850') {
  const n = Math.round(Math.abs(x1 - x0) / 0.07);
  const g = new THREE.CylinderGeometry(0.012, 0.02, 0.16, 5);
  const m = col(oro);
  const inst = new THREE.InstancedMesh(g, m, n);
  const o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    o.position.set(x0 + ((x1 - x0) * (i + 0.5)) / n, y - 0.08, z);
    o.updateMatrix();
    inst.setMatrixAt(i, o.matrix);
  }
  inst.castShadow = false;
  R.add(inst);
  const cordon = mesh(new THREE.CylinderGeometry(0.025, 0.025, Math.abs(x1 - x0), 8).rotateZ(Math.PI / 2), m, false);
  cordon.position.set((x0 + x1) / 2, y, z);
  R.add(cordon);
}

/** palmera de interior en maceta de porcelana */
export function palmeraMaceta(R: THREE.Object3D, x: number, z: number, s = 1) {
  const pts = [[0.0, 0], [0.22, 0.02], [0.28, 0.2], [0.3, 0.45], [0.34, 0.55], [0.3, 0.58]].map(([a, b]) => new THREE.Vector2(a * s, b * s));
  const maceta = mesh(new THREE.LatheGeometry(pts, 24), lam('porcelana', () => ({ color: '#f2f4f8' })));
  maceta.position.set(x, 0, z);
  R.add(maceta);
  const cinta = mesh(new THREE.TorusGeometry(0.31 * s, 0.025 * s, 6, 24).rotateX(Math.PI / 2), col('#3a5aa4'), false);
  cinta.position.set(x, 0.42 * s, z);
  R.add(cinta);
  const hojaM = lam('hojaPalma', () => ({ color: '#4f9a3a', side: THREE.DoubleSide }));
  const tallo = mesh(new THREE.CylinderGeometry(0.03 * s, 0.05 * s, 0.9 * s, 6), col('#7a5a34'));
  tallo.position.set(x, 0.95 * s, z);
  R.add(tallo);
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU;
    const frond = new THREE.Group();
    frond.position.set(x, 1.35 * s, z);
    frond.rotation.set(0, a, 0);
    const len = (0.9 + 0.25 * Math.sin(k * 2.3)) * s;
    for (let q = 0; q < 7; q++) {
      const u = (q + 0.5) / 7;
      const lf = mesh(new THREE.PlaneGeometry(0.1 * s, 0.38 * s * (1 - 0.5 * u)), hojaM, false);
      const dx = u * len, dy = -0.55 * u * u * len + 0.25 * u * len;
      lf.position.set(dx, dy, 0);
      lf.rotation.set(0.9, 0, -0.6 - u);
      frond.add(lf);
      const lf2 = lf.clone();
      lf2.rotation.set(-0.9, 0, -0.6 - u);
      frond.add(lf2);
    }
    R.add(frond);
  }
}

/** sillón capitoné con patas doradas */
export function sillon(R: THREE.Object3D, x: number, z: number, yaw: number, tela = '#a62a30') {
  const G = new THREE.Group();
  G.position.set(x, 0, z);
  G.rotation.y = yaw;
  const tm = lam('capit' + tela, () => ({ map: CAPITONE(tela) }));
  const om = col('#d6ae4c');
  const asiento = mesh(new THREE.BoxGeometry(0.85, 0.22, 0.75), tm);
  asiento.position.y = 0.45;
  const resp = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.85, 20, 1, false, -Math.PI / 2, Math.PI), tm);
  resp.rotation.set(Math.PI / 2, 0, 0);
  resp.scale.set(1, 1, 1);
  resp.position.set(0, 0.95, -0.3);
  resp.rotation.set(-Math.PI / 2, 0, 0);
  const marco = mesh(new THREE.TorusGeometry(0.47, 0.03, 6, 24, Math.PI), om, false);
  marco.position.set(0, 0.95, -0.36);
  for (const s of [-1, 1]) {
    const br = mesh(new THREE.BoxGeometry(0.12, 0.2, 0.7), tm);
    br.position.set(s * 0.46, 0.66, 0);
    G.add(br);
    const vol = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 12).rotateZ(Math.PI / 2), om, false);
    vol.position.set(s * 0.46, 0.76, 0.33);
    G.add(vol);
    for (const zz of [-0.3, 0.3]) {
      const pata = mesh(new THREE.CylinderGeometry(0.035, 0.02, 0.36, 8), om);
      pata.position.set(s * 0.36, 0.18, zz);
      G.add(pata);
    }
  }
  G.add(asiento, resp, marco);
  R.add(G);
}

/** jarrón de porcelana con flores sobre una mesita de mármol */
export function mesitaJarron(R: THREE.Object3D, x: number, z: number) {
  const om = col('#d6ae4c');
  const tablero = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 24), col('#efe6dc'));
  tablero.position.set(x, 0.82, z);
  const pie = mesh(new THREE.CylinderGeometry(0.05, 0.12, 0.8, 10), om);
  pie.position.set(x, 0.4, z);
  const base = mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.05, 16), om);
  base.position.set(x, 0.03, z);
  R.add(tablero, pie, base);
  const pts = [[0.0, 0], [0.12, 0.02], [0.17, 0.15], [0.14, 0.3], [0.07, 0.38], [0.1, 0.44]].map(([a, b]) => new THREE.Vector2(a, b));
  const jarron = mesh(new THREE.LatheGeometry(pts, 20), lam('jarronAzul', () => ({ color: '#e9eef8' })));
  jarron.position.set(x, 0.85, z);
  R.add(jarron);
  const banda = mesh(new THREE.TorusGeometry(0.165, 0.02, 6, 20).rotateX(Math.PI / 2), col('#2f56a6'), false);
  banda.position.set(x, 1.0, z);
  R.add(banda);
  const colores = ['#e2445a', '#f4c430', '#f7f2f0', '#e87aa4', '#d9452e'];
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * TAU;
    const rr = 0.06 + 0.08 * ((k * 7) % 3) / 2;
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), col(colores[k % colores.length]));
    fl.position.set(x + Math.cos(a) * rr, 1.36 + 0.06 * Math.sin(k * 1.7), z + Math.sin(a) * rr);
    fl.castShadow = true;
    R.add(fl);
    const hoja = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), col('#4f9a3a'));
    hoja.scale.set(1.4, 0.4, 0.7);
    hoja.position.set(x + Math.cos(a + 0.3) * (rr + 0.05), 1.28, z + Math.sin(a + 0.3) * (rr + 0.05));
    R.add(hoja);
  }
}

/** cuadro con marco dorado grueso (moldura con relieve) colgado en una pared */
export function cuadro(R: THREE.Object3D, x: number, y: number, z: number, yaw: number, w: number, h: number, tipo: number) {
  const G = new THREE.Group();
  G.position.set(x, y, z);
  G.rotation.y = yaw;
  const om = col('#d2a648');
  const t = 0.14;
  for (const [mw, mh, mx, my] of [[w + 2 * t, t, 0, h / 2 + t / 2], [w + 2 * t, t, 0, -h / 2 - t / 2], [t, h, -w / 2 - t / 2, 0], [t, h, w / 2 + t / 2, 0]] as const) {
    const m = mesh(new THREE.BoxGeometry(mw, mh, 0.1), om);
    m.position.set(mx, my, 0.05);
    G.add(m);
  }
  const filete = mesh(new THREE.BoxGeometry(w + 0.04, h + 0.04, 0.02), col('#8a6420'), false);
  filete.position.z = 0.01;
  G.add(filete);
  const lienzo = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lam('cuadroM' + tipo, () => ({ map: CUADRO(tipo) })));
  lienzo.position.z = 0.025;
  lienzo.receiveShadow = true;
  G.add(lienzo);
  // remate de la moldura (concha dorada)
  const concha = mesh(new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI), om, false);
  concha.position.set(0, h / 2 + t, 0.05);
  concha.scale.set(1.2, 1, 0.5);
  G.add(concha);
  R.add(G);
}

/** tela de cortina: terciopelo con pliegues, cenefa dorada en el borde interior (u = 1) y fleco abajo */
const CORTINA_TEX = (r0: number, g0: number, b0: number) =>
  ctex('cortina' + r0 + g0 + b0, 256, 512, (g, r) => {
    let fase = 0;
    for (let x = 0; x < 256; x++) {
      fase += 0.11 + 0.05 * Math.sin(x * 0.05);
      const s = 0.5 + 0.5 * Math.sin(fase);
      const k = 0.55 + 0.6 * Math.pow(s, 1.4);
      g.fillStyle = `rgb(${Math.round(r0 * k)},${Math.round(g0 * k)},${Math.round(b0 * k)})`;
      g.fillRect(x, 0, 1, 512);
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(255,255,255,${0.02 + 0.03 * r()})`;
      g.fillRect(U(r, 0, 256), U(r, 0, 512), 1, U(r, 6, 20));
    }
    // cenefa dorada con motivo
    g.fillStyle = '#c99a3c';
    g.fillRect(226, 0, 30, 512);
    g.fillStyle = '#f0cf6a';
    g.fillRect(230, 0, 4, 512);
    g.fillRect(250, 0, 3, 512);
    g.fillStyle = '#8a5f1e';
    for (let y = 8; y < 512; y += 22) {
      g.beginPath();
      g.moveTo(241, y);
      g.lineTo(247, y + 8);
      g.lineTo(241, y + 16);
      g.lineTo(235, y + 8);
      g.closePath();
      g.fill();
    }
    // fleco
    g.fillStyle = '#c99a3c';
    g.fillRect(0, 486, 256, 8);
    g.strokeStyle = '#e8c060';
    g.lineWidth = 2;
    for (let x = 1; x < 256; x += 4) {
      g.beginPath();
      g.moveTo(x, 494);
      g.lineTo(x, 512);
      g.stroke();
    }
  });

/** cortina recogida con un alzapaño: pliegues en la geometría, se estrecha en el alzapaño y se abre abajo.
 *  s = +1: el borde de fuera queda a la derecha. (x, z): centro de la barra; y0: arriba */
export function cortina(R: THREE.Object3D, x: number, y0: number, z: number, w: number, h: number, s: number, rgb: [number, number, number] = [150, 26, 34]) {
  const geo = new THREE.PlaneGeometry(w, h, 40, 30);
  const p = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const fuera = s * (w / 2);
  const yt = -h / 2 + h * 0.36; // altura del alzapaño
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i), py = p.getY(i);
    const u = (px + w / 2) / w;
    let f: number;
    if (py > yt) f = 0.32 + 0.68 * Math.pow((py - yt) / (h / 2 - yt), 0.9);
    else f = 0.32 + 0.3 * Math.pow((yt - py) / (yt + h / 2), 1.3);
    const nx = fuera + (px - fuera) * f;
    const pliegue = Math.sin(u * TAU * 4.5 + py * 0.15) * (0.05 + 0.1 * (1 - f));
    p.setXYZ(i, nx, py, pliegue);
    if (s > 0) uv.setX(i, 1 - uv.getX(i));
  }
  geo.computeVertexNormals();
  const [r0, g0, b0] = rgb;
  const m = mesh(geo, lam('cortinaM' + r0 + g0 + b0, () => ({ map: CORTINA_TEX(r0, g0, b0), side: THREE.DoubleSide })));
  m.position.set(x, y0 - h / 2, z);
  R.add(m);
  // alzapaño: cordón dorado con borla
  const om = col('#d9ad48');
  const ax = x + fuera * 0.68;
  const nudo = mesh(new THREE.SphereGeometry(0.07, 10, 8), om, false);
  nudo.position.set(ax, y0 - h / 2 + yt, z + 0.14);
  const borla = mesh(new THREE.ConeGeometry(0.07, 0.26, 10), om, false);
  borla.position.set(ax + s * 0.05, y0 - h / 2 + yt - 0.2, z + 0.16);
  R.add(nudo, borla);
}

/** rosetón / luneta de vidriera (círculo completo; en un semicírculo se ve la mitad de arriba) */
export const ROSETON = () =>
  ctex('roseton', 512, 512, (g) => {
    const c = 256;
    g.fillStyle = '#2a2a34';
    g.fillRect(0, 0, 512, 512);
    const cols = ['#3d6fd0', '#d23a3a', '#f2c450', '#5aa0e8', '#b04ab0', '#f4e6b0'];
    for (let k = 0; k < 16; k++) {
      const a0 = (k / 16) * TAU, a1 = ((k + 1) / 16) * TAU;
      for (const [r0, r1, j] of [[60, 140, 0], [140, 210, 1], [210, 248, 2]] as const) {
        g.fillStyle = cols[(k + j * 2) % cols.length];
        g.beginPath();
        g.arc(c, c, r1 - 4, a0 + 0.02, a1 - 0.02);
        g.arc(c, c, r0 + 4, a1 - 0.02, a0 + 0.02, true);
        g.closePath();
        g.fill();
      }
    }
    g.fillStyle = '#f4d878';
    g.beginPath();
    g.arc(c, c, 52, 0, TAU);
    g.fill();
    // brillo
    const gr = g.createRadialGradient(c, c, 0, c, c, 256);
    gr.addColorStop(0, 'rgba(255,250,230,0.35)');
    gr.addColorStop(1, 'rgba(255,250,230,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 512, 512);
  });

/** campo de alfombra: motivo pequeño que se repite (cuadrifolio, rombos y puntos), como las alfombras de la referencia */
const ALF_CAMPO = (campo: string, a: string, b: string) =>
  ctex('alfCampo' + campo + a + b, 256, 256, (g, r) => {
    g.fillStyle = campo;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + 0.04 * r()})`;
      g.fillRect(U(r, 0, 256), U(r, 0, 256), 2, 2);
    }
    const flor = (x: number, y: number) => {
      g.fillStyle = a;
      for (let k = 0; k < 4; k++) {
        const an = (k * Math.PI) / 2;
        g.beginPath();
        g.ellipse(x + Math.cos(an) * 16, y + Math.sin(an) * 16, 14, 9, an, 0, TAU);
        g.fill();
      }
      g.fillStyle = b;
      g.beginPath();
      g.arc(x, y, 8, 0, TAU);
      g.fill();
    };
    for (const [x, y] of [[0, 0], [256, 0], [0, 256], [256, 256], [128, 128]]) flor(x, y);
    g.fillStyle = b;
    for (const [x, y] of [[128, 0], [0, 128], [256, 128], [128, 256]]) {
      g.beginPath();
      g.moveTo(x, y - 14);
      g.lineTo(x + 10, y);
      g.lineTo(x, y + 14);
      g.lineTo(x - 10, y);
      g.closePath();
      g.fill();
    }
    g.strokeStyle = b;
    g.globalAlpha = 0.5;
    g.lineWidth = 2;
    for (const [x0, y0, x1, y1] of [[0, 0, 128, 128], [256, 0, 128, 128], [0, 256, 128, 128], [256, 256, 128, 128]]) {
      g.beginPath();
      g.moveTo(x0 + (x1 - x0) * 0.2, y0 + (y1 - y0) * 0.2);
      g.lineTo(x0 + (x1 - x0) * 0.8, y0 + (y1 - y0) * 0.8);
      g.stroke();
    }
    g.globalAlpha = 1;
  });

/** cenefa de alfombra (tira que se repite a lo largo): banda roja con rombos dorados entre filetes */
const ALF_CENEFA = (borde: string, oro: string, crema: string, campo: string) =>
  ctex('alfCenefa' + borde + oro + campo, 256, 128, (g) => {
    g.fillStyle = borde;
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = oro;
    g.fillRect(0, 6, 256, 6);
    g.fillRect(0, 116, 256, 6);
    g.fillStyle = campo;
    g.fillRect(0, 18, 256, 4);
    g.fillRect(0, 106, 256, 4);
    for (const x of [64, 192]) {
      g.fillStyle = oro;
      g.beginPath();
      g.moveTo(x, 30);
      g.lineTo(x + 34, 64);
      g.lineTo(x, 98);
      g.lineTo(x - 34, 64);
      g.closePath();
      g.fill();
      g.fillStyle = borde;
      g.beginPath();
      g.moveTo(x, 44);
      g.lineTo(x + 20, 64);
      g.lineTo(x, 84);
      g.lineTo(x - 20, 64);
      g.closePath();
      g.fill();
      g.fillStyle = crema;
      g.beginPath();
      g.arc(x, 64, 7, 0, TAU);
      g.fill();
    }
    g.fillStyle = crema;
    for (const x of [0, 128, 256]) {
      g.beginPath();
      g.arc(x, 64, 9, 0, TAU);
      g.fill();
    }
  });

/** alfombra de motivo fino: campo repetido (baldosa de `tile` m), cenefa de `bw` m alrededor y flecos en los extremos */
export function alfombra(R: THREE.Object3D, x: number, z: number, w: number, d: number, o: { campo: string; a: string; b: string; borde: string; oro: string; crema: string; tile?: number; bw?: number }) {
  const tile = o.tile ?? 0.7;
  const bw = o.bw ?? 0.6;
  const t = ALF_CAMPO(o.campo, o.a, o.b).clone();
  t.repeat.set((w - 2 * bw) / tile, (d - 2 * bw) / tile);
  t.needsUpdate = true;
  const campo = new THREE.Mesh(new THREE.PlaneGeometry(w - 2 * bw, d - 2 * bw).rotateX(-Math.PI / 2), lam('alfC' + o.campo + w + d, () => ({ map: t })));
  campo.position.set(x, 0.012, z);
  campo.receiveShadow = true;
  R.add(campo);
  const cen = ALF_CENEFA(o.borde, o.oro, o.crema, o.campo);
  const tira = (len: number, cx: number, cz: number, rot: number) => {
    const tt = cen.clone();
    tt.repeat.set(len / (bw * 2), 1);
    tt.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, bw).rotateX(-Math.PI / 2).rotateY(rot), lam('alfB' + o.borde + len.toFixed(2) + w + d, () => ({ map: tt })));
    m.position.set(cx, 0.014, cz);
    m.receiveShadow = true;
    R.add(m);
  };
  tira(w, x, z - d / 2 + bw / 2, 0);
  tira(w, x, z + d / 2 - bw / 2, Math.PI);
  tira(d - 2 * bw, x - w / 2 + bw / 2, z, -Math.PI / 2);
  tira(d - 2 * bw, x + w / 2 - bw / 2, z, Math.PI / 2);
  // flecos en los dos extremos cortos
  const n = Math.round(w / 0.05);
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.018, 0.006, 0.13), col(o.crema), n * 2);
  const ob = new THREE.Object3D();
  let k = 0;
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) {
      ob.position.set(x - w / 2 + (w * (i + 0.5)) / n, 0.01, z + s * (d / 2 + 0.06));
      ob.rotation.y = Math.sin(i * 1.7) * 0.15;
      ob.updateMatrix();
      inst.setMatrixAt(k++, ob.matrix);
    }
  inst.receiveShadow = true;
  R.add(inst);
}

// ------------------------------------------------------------ exteriores: árboles frondosos, jardines, banderas

/** follaje pintado: cientos de hojas pequeñas en varios verdes, más oscuras en grupos (da volumen a la copa) */
const HOJAS_TEX = (k: number) =>
  ctex('hojasTex' + k, 256, 256, (g, r) => {
    const base = ['#3d7a2a', '#46802c', '#3a7030'][k % 3];
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 26; i++) {
      const x = U(r, 0, 256), y = U(r, 0, 256), rr = U(r, 18, 46);
      const gr = g.createRadialGradient(x, y, 0, x, y, rr);
      gr.addColorStop(0, 'rgba(20,50,20,0.35)');
      gr.addColorStop(1, 'rgba(20,50,20,0)');
      g.fillStyle = gr;
      g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    const vs = ['#2d5f22', '#3b742a', '#4c8a30', '#5f9e38', '#78b444', '#94c654'];
    for (let i = 0; i < 1400; i++) {
      const x = U(r, -6, 262), y = U(r, -6, 262);
      const v = vs[Math.min(vs.length - 1, Math.floor(Math.pow(r(), 1.3) * vs.length))];
      g.fillStyle = v;
      g.beginPath();
      g.ellipse(x, y, U(r, 3, 6), U(r, 1.6, 3), U(r, 0, TAU), 0, TAU);
      g.fill();
    }
  });

/** corteza de plátano de sombra: manchas de crema, gris y verde oliva */
const CORTEZA = () =>
  ctex('cortezaPlatano', 128, 256, (g, r) => {
    g.fillStyle = '#8a7a62';
    g.fillRect(0, 0, 128, 256);
    const cs = ['#c9bc9a', '#a89a7a', '#6e6450', '#b8b088', '#7e7a5a'];
    for (let i = 0; i < 70; i++) {
      g.fillStyle = cs[i % cs.length];
      g.beginPath();
      g.ellipse(U(r, 0, 128), U(r, 0, 256), U(r, 6, 18), U(r, 10, 26), U(r, -0.4, 0.4), 0, TAU);
      g.fill();
    }
  });

const ruido = (x: number, y: number, z: number) =>
  Math.sin(x * 3.1 + y * 1.7) * 0.5 + Math.sin(y * 2.9 - z * 2.3) * 0.3 + Math.sin(z * 3.7 + x * 2.1) * 0.2;

/** árbol frondoso (plátano de sombra de bulevar): tronco moteado con ramas y copa de 9-13 masas abultadas */
export function arbolRico(R: THREE.Object3D, x: number, z: number, h: number, seed: number) {
  const hs = (k: number) => {
    const s = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const G = new THREE.Group();
  G.position.set(x, 0, z);
  G.rotation.y = hs(0) * TAU;
  const cort = lam('corteza', () => ({ map: CORTEZA() }));
  const tr = mesh(new THREE.CylinderGeometry(0.16 * h * 0.1, 0.26 * h * 0.1, h * 0.55, 9), cort);
  tr.position.y = h * 0.275;
  G.add(tr);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + hs(k + 1);
    const rama = mesh(new THREE.CylinderGeometry(0.05 * h * 0.1, 0.12 * h * 0.1, h * 0.3, 6), cort);
    rama.position.set(Math.cos(a) * h * 0.06, h * 0.62, Math.sin(a) * h * 0.06);
    rama.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
    G.add(rama);
  }
  const n = 9 + Math.floor(hs(7) * 5);
  const geos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < n; k++) {
    const a = hs(k + 10) * TAU;
    const rr = Math.sqrt(hs(k + 30)) * h * 0.24;
    const y = h * (0.66 + (hs(k + 50) - 0.3) * 0.26);
    const rad = h * (0.13 + hs(k + 70) * 0.08) * (1.15 - rr / (h * 0.5));
    const geo = new THREE.IcosahedronGeometry(rad, 2);
    const p = geo.attributes.position as THREE.BufferAttribute;
    const cx = Math.cos(a) * rr, cz = Math.sin(a) * rr;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const d = 1 + 0.16 * ruido((vx + cx) * 1.3 + seed, (vy + y) * 1.3, (vz + cz) * 1.3);
      p.setXYZ(i, vx * d + cx, vy * d * 0.85 + y, vz * d + cz);
    }
    geo.computeVertexNormals();
    geos.push(geo);
  }
  const copa = mesh(mergeGeometries(geos), lam('copa' + (seed % 3 + 3) % 3, () => ({ map: rep(HOJAS_TEX(Math.abs(seed) % 3), 2, 2) })));
  G.add(copa);
  R.add(G);
  return G;
}

/** parterre del Campo de Marte: césped con cenefa de setos recortados, macizos de flores y bolas de boj */
export function parterre(R: THREE.Object3D, x: number, z: number, w: number, d: number, seed: number) {
  const cesped = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), lam('cespedJ', () => ({ map: rep(CESPED(), 4, 4) })));
  cesped.position.set(x, 0.04, z);
  cesped.receiveShadow = true;
  R.add(cesped);
  const seto = lam('seto', () => ({ map: rep(HOJAS_TEX(2), 3, 0.5), color: '#cfe0c0' }));
  for (const [sw, sd, sx, sz] of [[w, 0.5, 0, -d / 2], [w, 0.5, 0, d / 2], [0.5, d, -w / 2, 0], [0.5, d, w / 2, 0]] as const) {
    const s = mesh(new THREE.BoxGeometry(sw, 0.55, sd), seto);
    s.position.set(x + sx, 0.3, z + sz);
    R.add(s);
  }
  const flores = ['#e2445a', '#f4c430', '#f2f0ee', '#e87aa4', '#d9452e', '#9a5ad0'];
  const nf = Math.floor((w * d) / 6);
  const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.22, 1), col('#ffffff'), nf);
  const ob = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < nf; i++) {
    const u = Math.sin(seed * 91 + i * 12.9898) * 43758.5453, v = Math.sin(seed * 37 + i * 78.233) * 12345.678;
    const fu = u - Math.floor(u), fv = v - Math.floor(v);
    // en franjas junto al borde del parterre
    const borde = i % 2 ? -1 : 1;
    ob.position.set(x + (fu - 0.5) * (w - 1.4), 0.18, z + borde * (d / 2 - 0.7 - fv * 0.6));
    ob.scale.setScalar(0.7 + fv * 0.6);
    ob.updateMatrix();
    fl.setMatrixAt(i, ob.matrix);
    fl.setColorAt(i, c.set(flores[(i >> 1) % flores.length]));
  }
  R.add(fl);
  for (const s of [-1, 1]) {
    const bola = mesh(new THREE.IcosahedronGeometry(0.6, 2), seto);
    bola.position.set(x + s * (w / 2 - 0.2), 0.95, z - d / 2);
    R.add(bola);
  }
}

const CESPED = () =>
  ctex('cespedJardin', 256, 256, (g, r) => {
    g.fillStyle = '#5c9a36';
    g.fillRect(0, 0, 256, 256);
    // franjas de cortacésped
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,255,200,0.07)' : 'rgba(0,40,0,0.06)';
      g.fillRect(i * 32, 0, 32, 256);
    }
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(40,90,20,0.5)' : 'rgba(150,200,90,0.4)';
      g.fillRect(U(r, 0, 256), U(r, 0, 256), 1, U(r, 2, 5));
    }
  });

/** bandera tricolor ondeando en un mástil que sale de la fachada (yaw: hacia dónde apunta el mástil) */
export function bandera(R: THREE.Object3D, x: number, y: number, z: number, yaw: number, cols = ['#2a4aa0', '#f6f4ee', '#d0283a']) {
  const G = new THREE.Group();
  G.position.set(x, y, z);
  G.rotation.y = yaw;
  const mastil = mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6).rotateX(Math.PI / 2).rotateX(-0.5), col('#c9a046'), false);
  mastil.position.set(0, 0.6, 1.15);
  G.add(mastil);
  const tex = ctex('bandera' + cols.join(''), 96, 64, (g) => {
    cols.forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect(i * 32, 0, 32, 64);
    });
  });
  const geo = new THREE.PlaneGeometry(1.5, 1.0, 12, 4);
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) + 0.75) / 1.5;
    p.setZ(i, Math.sin(u * 7 + x * 0.3) * 0.08 * u);
  }
  geo.computeVertexNormals();
  const tela = mesh(geo, lam('banderaM' + cols.join(''), () => ({ map: tex, side: THREE.DoubleSide })), false);
  tela.rotation.y = Math.PI / 2;
  tela.position.set(0, 0.55, 1.6);
  G.add(tela);
  R.add(G);
}

/** jardinera de piedra con flores */
export function jardinera(R: THREE.Object3D, x: number, z: number, w: number, seed: number) {
  const caja0 = mesh(new THREE.BoxGeometry(w, 0.5, 0.7), col('#cfc5b2'));
  caja0.position.set(x, 0.25, z);
  R.add(caja0);
  const borde = mesh(new THREE.BoxGeometry(w + 0.1, 0.06, 0.8), col('#ddd4c2'));
  borde.position.set(x, 0.52, z);
  R.add(borde);
  const hojas = mesh(new THREE.BoxGeometry(w - 0.1, 0.2, 0.6), lam('jardH', () => ({ map: rep(HOJAS_TEX(1), 2, 1) })), false);
  hojas.position.set(x, 0.6, z);
  R.add(hojas);
  const flores = ['#e2445a', '#f4c430', '#f2f0ee', '#e87aa4'];
  const n = Math.round(w * 6);
  for (let i = 0; i < n; i++) {
    const f = mesh(new THREE.IcosahedronGeometry(0.07, 0), col(flores[(i + seed) % flores.length]), false);
    f.position.set(x - w / 2 + 0.1 + ((w - 0.2) * (i + 0.5)) / n, 0.74 + 0.04 * Math.sin(i * 2.3), z + 0.18 * Math.sin(i * 1.7 + seed));
    R.add(f);
  }
}

/** paloma 3D (cuerpo, cabeza, pico, cola y patas) picoteando o mirando; yaw hacia donde mira */
export function paloma(R: THREE.Object3D, x: number, z: number, yaw: number, picando: boolean) {
  const G = new THREE.Group();
  G.position.set(x, 0, z);
  G.rotation.y = yaw;
  const gris = col('#8e909c');
  const cuerpo = mesh(new THREE.SphereGeometry(0.11, 14, 10), gris);
  cuerpo.scale.set(0.8, 0.75, 1.25);
  cuerpo.position.set(0, 0.15, 0);
  const ala = mesh(new THREE.SphereGeometry(0.1, 12, 8), col('#a3a6b2'), false);
  ala.scale.set(0.85, 0.5, 1.2);
  ala.position.set(0, 0.18, -0.02);
  const cuello = mesh(new THREE.SphereGeometry(0.06, 10, 8), col('#5e7e78'), false);
  cuello.position.set(0, picando ? 0.12 : 0.23, picando ? 0.14 : 0.1);
  const cabeza = mesh(new THREE.SphereGeometry(0.05, 10, 8), col('#7a7c88'), false);
  cabeza.position.set(0, picando ? 0.06 : 0.29, picando ? 0.2 : 0.13);
  const pico = mesh(new THREE.ConeGeometry(0.012, 0.05, 6).rotateX(Math.PI / 2), col('#e8a050'), false);
  pico.position.set(0, cabeza.position.y - 0.005, cabeza.position.z + 0.06);
  if (picando) pico.rotation.x = 0.8;
  const ojo = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 4), glow('#d04a20'));
  ojo.position.set(0.035, cabeza.position.y + 0.012, cabeza.position.z + 0.02);
  const ojo2 = ojo.clone();
  ojo2.position.x = -0.035;
  const cola = mesh(new THREE.BoxGeometry(0.1, 0.02, 0.14), col('#5a5c68'), false);
  cola.position.set(0, 0.16, -0.18);
  cola.rotation.x = -0.35;
  G.add(cuerpo, ala, cuello, cabeza, pico, ojo, ojo2, cola);
  for (const s of [-1, 1]) {
    const pata = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.08, 4), col('#d0705a'), false);
    pata.position.set(s * 0.03, 0.04, 0.01);
    G.add(pata);
  }
  R.add(G);
}

/** antorcha de pared: soporte de hierro, mango de madera, llama y halo cálido grande (la luz de la celda) */
export function antorcha(R: THREE.Object3D, x: number, y: number, z: number, yaw: number, k = 0.9) {
  const G = new THREE.Group();
  G.position.set(x, y, z);
  G.rotation.y = yaw;
  const hierro = col('#2e2a2a');
  const placa = mesh(new THREE.BoxGeometry(0.16, 0.3, 0.04), hierro, false);
  G.add(placa);
  const brazo = mesh(new THREE.BoxGeometry(0.04, 0.04, 0.24), hierro, false);
  brazo.position.set(0, -0.05, 0.12);
  G.add(brazo);
  const aro = mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 14).rotateX(Math.PI / 2), hierro, false);
  aro.position.set(0, -0.02, 0.24);
  G.add(aro);
  const mango = mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.55, 8), col('#5a3a22'), false);
  mango.position.set(0, 0.06, 0.26);
  mango.rotation.x = 0.25;
  G.add(mango);
  const tea = mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.12, 8), col('#3a2a1e'), false);
  tea.position.set(0, 0.34, 0.33);
  G.add(tea);
  const llama = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 10), glow('#ffb24a'));
  llama.position.set(0, 0.55, 0.34);
  const nucleo = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 8), glow('#fff0b0'));
  nucleo.position.set(0, 0.5, 0.35);
  G.add(llama, nucleo);
  R.add(G);
  const p = new THREE.Vector3(0, 0.55, 0.36).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(new THREE.Vector3(x, y, z));
  halo(R, p.x, p.y, p.z, '#ffb050', 2.8, k);
  halo(R, p.x, p.y, p.z, '#fff0c0', 0.7, 1);
}

/** cadena colgando de una argolla en la pared, con grillete al final */
export function cadena(R: THREE.Object3D, x: number, y: number, z: number, n = 10) {
  const hierro = col('#3a3a42');
  const arg = mesh(new THREE.TorusGeometry(0.08, 0.02, 6, 14), hierro, false);
  arg.position.set(x, y, z + 0.03);
  R.add(arg);
  for (let i = 0; i < n; i++) {
    const e = mesh(new THREE.TorusGeometry(0.045, 0.012, 5, 10), hierro, false);
    e.scale.y = 1.4;
    e.position.set(x + Math.sin(i * 0.35) * 0.03, y - 0.1 - i * 0.1, z + 0.06 + i * 0.006);
    e.rotation.y = i % 2 ? Math.PI / 2 : 0;
    R.add(e);
  }
  const gr = mesh(new THREE.TorusGeometry(0.09, 0.022, 6, 16, Math.PI * 1.7), hierro, false);
  gr.position.set(x, y - 0.18 - n * 0.1, z + 0.13);
  R.add(gr);
}

/** paja esparcida por el suelo (en un rectángulo, más densa en el centro) */
export function paja(R: THREE.Object3D, x: number, z: number, w: number, d: number, n: number, seed: number) {
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.008, 0.16), col('#d6b45a'), n);
  const ob = new THREE.Object3D();
  const c = new THREE.Color();
  const tonos = ['#b8964a', '#a8843c', '#c4a65e', '#987636'];
  for (let i = 0; i < n; i++) {
    const a = Math.sin(seed * 13.1 + i * 12.9898) * 43758.5453, b = Math.sin(seed * 7.7 + i * 78.233) * 24634.6345;
    const fa = a - Math.floor(a), fb = b - Math.floor(b);
    const ux = (fa - 0.5) * (0.5 + 0.5 * fb), uz = (fb - 0.5) * (0.5 + 0.5 * fa);
    ob.position.set(x + ux * w * 1.6, 0.006 + (i % 7) * 0.003, z + uz * d * 1.6);
    ob.rotation.set(0, fa * TAU * 3, (fb - 0.5) * 0.3);
    ob.updateMatrix();
    inst.setMatrixAt(i, ob.matrix);
    inst.setColorAt(i, c.set(tonos[i % tonos.length]));
  }
  inst.receiveShadow = true;
  R.add(inst);
}

/** puerta de mazmorra: tablones, bandas de hierro con clavos, mirilla con barrotes */
export function puertaMazmorra(R: THREE.Object3D, x: number, z: number, yaw: number) {
  const G = new THREE.Group();
  G.position.set(x, 0, z);
  G.rotation.y = yaw;
  const tab = ctex('tablones', 256, 512, (g, r) => {
    for (let k = 0; k < 5; k++) {
      g.fillStyle = jit(r, '#6a4628', 0.08, 4, 0.1);
      g.fillRect(k * 51.2, 0, 51.2, 512);
      g.fillStyle = 'rgba(30,15,5,0.6)';
      g.fillRect(k * 51.2, 0, 3, 512);
      for (let i = 0; i < 14; i++) {
        g.strokeStyle = `rgba(40,20,8,${0.15 + 0.15 * r()})`;
        g.lineWidth = 1;
        const xx = k * 51.2 + U(r, 6, 46);
        g.beginPath();
        g.moveTo(xx, 0);
        g.bezierCurveTo(xx + U(r, -5, 5), 170, xx + U(r, -5, 5), 340, xx, 512);
        g.stroke();
      }
    }
  });
  const hoja = mesh(new THREE.BoxGeometry(1.3, 2.5, 0.12), lam('puertaM', () => ({ map: tab })));
  hoja.position.y = 1.25;
  G.add(hoja);
  const hierro = col('#2e2c30');
  for (const y of [0.35, 1.25, 2.15]) {
    const b = mesh(new THREE.BoxGeometry(1.34, 0.1, 0.03), hierro, false);
    b.position.set(0, y, 0.075);
    G.add(b);
    for (let k = 0; k < 6; k++) {
      const cl = mesh(new THREE.SphereGeometry(0.025, 6, 4), hierro, false);
      cl.position.set(-0.55 + k * 0.22, y, 0.095);
      G.add(cl);
    }
  }
  const mir = mesh(new THREE.BoxGeometry(0.34, 0.24, 0.02), glow('#1a1410'), false);
  mir.position.set(0, 1.85, 0.065);
  G.add(mir);
  for (let k = 0; k < 3; k++) {
    const bb = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 5), hierro, false);
    bb.position.set(-0.1 + k * 0.1, 1.85, 0.08);
    G.add(bb);
  }
  const marco = col('#7a746e');
  for (const [w, h, xx, yy] of [[0.2, 2.7, -0.75, 1.35], [0.2, 2.7, 0.75, 1.35], [1.7, 0.2, 0, 2.6]] as const) {
    const m = mesh(new THREE.BoxGeometry(w, h, 0.2), marco);
    m.position.set(xx, yy, 0);
    G.add(m);
  }
  R.add(G);
}
