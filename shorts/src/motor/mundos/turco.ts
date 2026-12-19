// El Turco ajedrecista (1770): el salón de palacio con el gabinete del autómata en el centro.
// Variante % 3 = estado del gabinete: 0 cerrado · 1 puertas abiertas con engranajes (lo que se enseñaba al público)
// · 2 en corte, sin frente, con el hueco donde se escondía el ajedrecista (vela, palancas y asiento corredizo).
// El autómata (turbante, túnica) es un personaje que se sienta detrás; el ajedrecista escondido es otro personaje
// que va dentro con `escala` pequeña.
import * as THREE from 'three';
import { Mundo } from './base';
import { ctex } from '../skill/paint';
import { caja, col, glow, halo, lam, mesh } from './kit';
import { salon } from './paris';

const TABLERO = () =>
  ctex('tableroTurco', 256, 256, (g) => {
    g.fillStyle = '#c9a04a';
    g.fillRect(0, 0, 256, 256);
    const m = 14;
    const s = (256 - 2 * m) / 8;
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 8; j++) {
        g.fillStyle = (i + j) % 2 ? '#4a2e1c' : '#ecdcb8';
        g.fillRect(m + i * s, m + j * s, s, s);
      }
    g.strokeStyle = '#6a4a1e';
    g.lineWidth = 3;
    g.strokeRect(m, m, 256 - 2 * m, 256 - 2 * m);
  });

const MADERA = () =>
  ctex('maderaTurco', 256, 256, (g, r) => {
    g.fillStyle = '#8a5530';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = `rgba(${r() < 0.5 ? '60,32,16' : '170,110,60'},${0.15 + r() * 0.2})`;
      g.lineWidth = 1 + r() * 2;
      const y = r() * 256;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(80, y + (r() - 0.5) * 10, 170, y + (r() - 0.5) * 10, 256, y + (r() - 0.5) * 6);
      g.stroke();
    }
  });

const INTERIOR = () =>
  ctex('interiorTurco', 256, 256, (g, r) => {
    g.fillStyle = '#3a2416';
    g.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 6; k++) {
      g.fillStyle = `rgba(0,0,0,${0.15 + r() * 0.1})`;
      g.fillRect(0, k * 43, 256, 3);
    }
  });

/** pared de engranajes de latón (lo que Kempelen enseñaba al abrir las puertas) */
const ENGRANAJES = () =>
  ctex('engranajesTurco', 512, 512, (g, r) => {
    g.fillStyle = '#2a1a10';
    g.fillRect(0, 0, 512, 512);
    const rueda = (cx: number, cy: number, R: number, tono: string) => {
      const n = Math.max(8, Math.round(R / 7));
      g.beginPath();
      for (let k = 0; k <= 4 * n; k++) {
        const a = (k / (4 * n)) * Math.PI * 2;
        const rr = k % 4 < 2 ? R : R * 0.84;
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr;
        if (k === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
      g.fillStyle = tono;
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = '#140c06';
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, R * 0.62, 0, Math.PI * 2);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fill();
      g.stroke();
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + r();
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(a) * R * 0.62, cy + Math.sin(a) * R * 0.62);
        g.lineWidth = Math.max(5, R * 0.12);
        g.strokeStyle = tono;
        g.stroke();
      }
      g.beginPath();
      g.arc(cx, cy, Math.max(5, R * 0.14), 0, Math.PI * 2);
      g.fillStyle = '#140c06';
      g.fill();
    };
    // ejes y cilindros detrás de las ruedas
    for (let k = 0; k < 6; k++) {
      g.fillStyle = '#6a5030';
      g.fillRect(20 + r() * 460, 0, 8, 512);
    }
    const tonos = ['#d4aa4a', '#c39236', '#e0bc62', '#b8862e'];
    const ruedas = [[120, 130, 90], [270, 110, 55], [380, 170, 80], [90, 320, 60], [220, 280, 95], [400, 360, 70], [300, 440, 50], [140, 460, 45], [470, 60, 40]];
    ruedas.forEach(([x, y, R], i) => rueda(x, y, R, tonos[i % 4]));
    // resortes y palancas
    g.strokeStyle = '#a8a8a0';
    g.lineWidth = 3;
    g.beginPath();
    for (let k = 0; k < 14; k++) g.lineTo(470 + (k % 2 ? 10 : -10), 220 + k * 9);
    g.stroke();
  });

/** el gabinete del Turco (1,2 × 0,6 × 0,78 m sobre ruedas) con el tablero y las piezas */
export function gabineteTurco(R: THREE.Object3D, x: number, z: number, estado: number) {
  const G = new THREE.Group();
  G.position.set(x, 0, z);
  R.add(G);
  const W = 1.2;
  const H = 0.78;
  const D = 0.62;
  const y0 = 0.1;
  const madera = lam('maderaTurco', () => ({ map: MADERA() }));
  const oscura = col('#4a2a16');
  const oro = col('#d4aa4a');
  // ruedas
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const rd = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12).rotateZ(Math.PI / 2), oscura, false);
      rd.position.set(sx * (W / 2 - 0.08), 0.05, sz * (D / 2 - 0.08));
      G.add(rd);
    }
  const interior = lam('interiorTurco', () => ({ map: INTERIOR(), side: THREE.DoubleSide }));
  if (estado === 0) {
    caja(G, W, H, D, madera, 0, y0, 0);
    // dos puertas arriba y un cajón largo abajo, con molduras y tiradores de latón
    for (const [px, pw] of [[-W / 4, W / 2 - 0.08], [W / 4, W / 2 - 0.08]] as const) {
      caja(G, pw, H * 0.58, 0.02, oscura, px, y0 + H * 0.36, D / 2);
      caja(G, pw - 0.06, H * 0.58 - 0.06, 0.022, madera, px, y0 + H * 0.36 + 0.03, D / 2 + 0.002);
      const t = mesh(new THREE.SphereGeometry(0.022, 10, 8), oro);
      t.position.set(px + (px < 0 ? pw / 2 - 0.06 : -pw / 2 + 0.06), y0 + H * 0.65, D / 2 + 0.03);
      G.add(t);
    }
    caja(G, W - 0.08, H * 0.24, 0.02, oscura, 0, y0 + 0.05, D / 2);
    for (const s of [-1, 1]) {
      const t = mesh(new THREE.SphereGeometry(0.022, 10, 8), oro);
      t.position.set(s * 0.25, y0 + 0.05 + H * 0.12, D / 2 + 0.025);
      G.add(t);
    }
  } else {
    // caja abierta por delante: fondo, laterales, suelo y techo
    caja(G, W, 0.04, D, madera, 0, y0, 0);
    caja(G, W, 0.04, D, madera, 0, y0 + H - 0.04, 0);
    for (const s of [-1, 1]) caja(G, 0.04, H, D, madera, s * (W / 2 - 0.02), y0, 0);
    const fondo = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.08, H - 0.08), estado === 1 ? lam('engranajesTurco', () => ({ map: ENGRANAJES() })) : interior);
    fondo.position.set(0, y0 + H / 2, -D / 2 + 0.03);
    G.add(fondo);
    for (const s of [-1, 1]) {
      const lado = new THREE.Mesh(new THREE.PlaneGeometry(D - 0.06, H - 0.08), interior);
      lado.position.set(s * (W / 2 - 0.045), y0 + H / 2, 0);
      lado.rotation.y = -s * (Math.PI / 2);
      G.add(lado);
    }
    if (estado === 1) {
      // puertas abiertas de par en par (bisagras en los lados) y tabique entre compartimentos
      for (const s of [-1, 1]) {
        const bis = new THREE.Group();
        bis.position.set(s * (W / 2), y0, D / 2);
        bis.rotation.y = s * 1.75;
        G.add(bis);
        caja(bis, W / 2 - 0.04, H - 0.06, 0.025, madera, -s * (W / 4 - 0.02), 0.03, 0.013);
      }
      caja(G, 0.03, H - 0.08, D - 0.06, oscura, W * 0.16, y0 + 0.04, 0);
      halo(G, -0.1, y0 + H / 2, D / 2, '#ffd890', 0.6, 0.35);
    } else {
      // escondite: asiento corredizo, palancas que bajan del tablero y una vela
      caja(G, 0.34, 0.05, 0.3, oscura, -0.05, y0 + 0.07, -0.05);
      for (const px of [-0.25, -0.12, 0.02]) {
        const pal = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 6), col('#a8a8a0'), false);
        pal.position.set(px, y0 + H - 0.2, -0.12);
        G.add(pal);
        const pomo = mesh(new THREE.SphereGeometry(0.018, 8, 6), col('#2a2a2e'), false);
        pomo.position.set(px, y0 + H - 0.35, -0.12);
        G.add(pomo);
      }
      const vela = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 8), col('#fff4dc'), false);
      vela.position.set(0.42, y0 + 0.09, 0.05);
      G.add(vela);
      const llama = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), glow('#ffcf6a'));
      llama.scale.y = 1.7;
      llama.position.set(0.42, y0 + 0.17, 0.05);
      G.add(llama);
      halo(G, 0.42, y0 + 0.2, 0.08, '#ffb84a', 0.9, 0.55);
      // marco del corte (borde claro para que se lea que la caja está cortada)
      for (const [w, h, px, py] of [[W, 0.03, 0, y0 + H - 0.03], [W, 0.03, 0, y0], [0.03, H, -W / 2 + 0.015, y0], [0.03, H, W / 2 - 0.015, y0]] as const)
        caja(G, w, h, 0.03, col('#e8c48a'), px, py, D / 2);
    }
  }
  // tapa con moldura dorada y el tablero
  caja(G, W + 0.06, 0.04, D + 0.06, oscura, 0, y0 + H, 0);
  caja(G, W + 0.08, 0.015, D + 0.08, oro, 0, y0 + H - 0.01, 0);
  const tab = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5).rotateX(-Math.PI / 2), lam('tableroTurco', () => ({ map: TABLERO() })));
  tab.position.set(0.1, y0 + H + 0.045, 0.02);
  tab.receiveShadow = true;
  G.add(tab);
  // piezas: blancas y negras repartidas (cilindro, cuerpo y bola)
  const blanca = col('#f4efe4');
  const negra = col('#26221e');
  const casillas = [[1, 0, 0], [3, 1, 0], [4, 0, 0], [6, 1, 0], [2, 2, 0], [5, 3, 0], [0, 1, 0], [7, 0, 0],
    [1, 6, 1], [2, 7, 1], [4, 7, 1], [3, 5, 1], [6, 6, 1], [5, 4, 1], [7, 7, 1], [0, 6, 1]];
  const s = 0.5 / 8;
  for (const [i, j, c] of casillas) {
    const m = c ? negra : blanca;
    const px = 0.1 - 0.25 + (i + 0.5) * s;
    const pz = 0.02 + 0.25 - (j + 0.5) * s;
    const alto = i === 4 ? 0.085 : 0.06;
    const base = mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.014, 10), m, false);
    base.position.set(px, y0 + H + 0.052, pz);
    const cuerpo = mesh(new THREE.CylinderGeometry(0.009, 0.017, alto - 0.02, 10), m, false);
    cuerpo.position.set(px, y0 + H + 0.05 + alto / 2, pz);
    const bola = mesh(new THREE.SphereGeometry(0.014, 10, 8), m, false);
    bola.position.set(px, y0 + H + 0.05 + alto, pz);
    G.add(base, cuerpo, bola);
  }
  return G;
}

/** salón de palacio con el gabinete del Turco en el centro */
export function salaTurco(M: Mundo, v: number, noche: boolean) {
  salon(M, v, noche);
  gabineteTurco(M.root, 0, -1.0, v % 3);
}
