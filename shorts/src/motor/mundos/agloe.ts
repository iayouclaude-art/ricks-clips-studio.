// Agloe (vídeo «The Fake Town That Became Real», Nueva York, años 30): el pueblo de papel que se volvió real.
//   mapas → la oficina de los cartógrafos (sobre `casaInterior`). Variante % 3: 0 la mesa de dibujo inclinada con el
//           mapa de Nueva York (Agloe en un cruce de caminos de tierra) · 1 un tablero con los dos mapas, el suyo y el
//           del rival, con Agloe rodeado en rojo en los dos · 2 el escritorio con el teléfono para la demanda, con el
//           mismo tablero detrás.
//   agloe → el cruce de caminos de tierra en los montes Catskill. Variante % 3: 0 vacío, solo un letrero con el
//           nombre · 1 la tienda «AGLOE GENERAL STORE» con porche, surtidor y toneles · 2 la misma tienda cerrada, con
//           tablas en las ventanas y un cartel de CLOSED.
// Mismas reglas que lugares.ts: personajes en x -4..4, z -3..3; la cámara va delante (z 2..16) y a los lados.
import * as THREE from 'three';
import { Mundo } from './base';
import { ctex, grassHD, planksHD, rep } from '../skill/paint';
import { NOINK } from '../skill/ink';
import { TIERRA, arbol, arbusto, caja, col, franja, glow, hh, lam, mesh, pino, suelo, valla } from './kit';
import { tonel } from './medieval';
import { poner } from '../modelos';

const TAU = Math.PI * 2;

// ------------------------------------------------------------ el mapa
/** pueblos de verdad de la zona (posición relativa en el mapa) y Agloe en un cruce de caminos de tierra */
const PUEBLOS: [string, number, number][] = [
  ['ROSCOE', 0.33, 0.8],
  ['DOWNSVILLE', 0.66, 0.5],
  ['WALTON', 0.5, 0.16],
  ['HANCOCK', 0.1, 0.42],
  ['MARGARETVILLE', 0.86, 0.66],
  ['LIVINGSTON MANOR', 0.6, 0.9],
  ['DELHI', 0.84, 0.14],
];
const AGLOE: [number, number] = [0.4, 0.34];

/** mapa de carreteras de los años 30: papel crema, ríos, embalse, carreteras rojas, caminos de tierra discontinuos,
 *  pueblos con su nombre y AGLOE en un cruce. `rival`: otra paleta y otro título. `marcado`: círculo rojo a mano. */
export const MAPA = (rival: boolean, marcado: boolean) =>
  ctex(`mapaAgloe${rival}${marcado}`, 1024, 768, (g, r) => {
    const W = 1024;
    const H = 768;
    const X = (u: number) => u * W;
    const Y = (v: number) => v * H;
    g.fillStyle = rival ? '#f7e9dc' : '#f3ead2';
    g.fillRect(0, 0, W, H);
    // relieve: manchas suaves de color de tierra
    for (let i = 0; i < 70; i++) {
      g.fillStyle = rival ? `rgba(232,${180 + Math.round(r() * 30)},160,${0.12 + r() * 0.12})` : `rgba(${160 + Math.round(r() * 30)},200,140,${0.12 + r() * 0.14})`;
      g.beginPath();
      g.ellipse(r() * W, r() * H, 40 + r() * 120, 30 + r() * 80, r() * 3, 0, TAU);
      g.fill();
    }
    // cuadrícula fina
    g.strokeStyle = 'rgba(110,90,70,0.16)';
    g.lineWidth = 1.5;
    for (let x = 0; x <= W; x += 128) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, H);
      g.stroke();
    }
    for (let y = 0; y <= H; y += 128) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    // río y embalse
    g.strokeStyle = '#4f86c6';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, Y(0.6));
    g.bezierCurveTo(X(0.2), Y(0.5), X(0.3), Y(0.68), X(0.5), Y(0.6));
    g.bezierCurveTo(X(0.62), Y(0.56), X(0.7), Y(0.62), X(0.78), Y(0.56));
    g.stroke();
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(X(0.5), Y(0.6));
    g.bezierCurveTo(X(0.45), Y(0.75), X(0.42), Y(0.85), X(0.36), Y(1));
    g.stroke();
    g.fillStyle = '#7fb0e0';
    g.beginPath();
    g.ellipse(X(0.8), Y(0.55), 70, 24, -0.25, 0, TAU);
    g.fill();
    // carreteras principales (rojas con borde oscuro)
    const via = (pts: [number, number][], ancho: number, color: string, borde: string | null, dash: number[] = []) => {
      g.setLineDash(dash);
      for (const [lw, c] of borde ? ([[ancho + 4, borde], [ancho, color]] as const) : ([[ancho, color]] as const)) {
        g.strokeStyle = c;
        g.lineWidth = lw;
        g.beginPath();
        g.moveTo(X(pts[0][0]), Y(pts[0][1]));
        for (let k = 1; k < pts.length; k++) {
          const [a, b] = pts[k - 1];
          const [c2, d] = pts[k];
          g.quadraticCurveTo(X((a + c2) / 2 + 0.03), Y((b + d) / 2 - 0.02), X(c2), Y(d));
        }
        g.stroke();
      }
      g.setLineDash([]);
    };
    const roja = rival ? '#c8302a' : '#d0402e';
    via([[0, 0.45], [0.1, 0.42], [0.33, 0.8], [0.6, 0.9], [1, 0.95]], 9, roja, '#5a1a14');
    via([[0.1, 0.42], [0.5, 0.16], [0.84, 0.14], [1, 0.1]], 9, roja, '#5a1a14');
    via([[0.5, 0.16], [0.66, 0.5], [0.86, 0.66], [1, 0.72]], 7, rival ? '#e07a30' : '#e0a030', '#6a4a14');
    // carreteras secundarias
    via([[0.33, 0.8], [0.66, 0.5]], 4, '#2a2a2a', null);
    via([[0.6, 0.9], [0.86, 0.66]], 4, '#2a2a2a', null);
    // caminos de tierra (discontinuos) que se cruzan en Agloe
    via([[0.16, 0.3], [AGLOE[0], AGLOE[1]], [0.58, 0.4]], 4, '#5a4a3a', null, [14, 10]);
    via([[0.38, 0.1], [AGLOE[0], AGLOE[1]], [0.44, 0.62]], 4, '#5a4a3a', null, [14, 10]);
    // pueblos
    g.textBaseline = 'middle';
    for (const [n, u, v] of PUEBLOS) {
      g.fillStyle = '#1f1a17';
      g.beginPath();
      g.arc(X(u), Y(v), 9, 0, TAU);
      g.fill();
      g.fillStyle = '#f3ead2';
      g.beginPath();
      g.arc(X(u), Y(v), 4, 0, TAU);
      g.fill();
      g.fillStyle = '#1f1a17';
      g.font = 'bold 24px Georgia, serif';
      g.textAlign = u > 0.75 ? 'right' : 'left';
      g.fillText(n, X(u) + (u > 0.75 ? -16 : 16), Y(v) - 18);
    }
    // AGLOE: el pueblo que no existe
    const [ax, ay] = [X(AGLOE[0]), Y(AGLOE[1])];
    g.fillStyle = '#1f1a17';
    g.beginPath();
    g.arc(ax, ay, 11, 0, TAU);
    g.fill();
    g.font = 'bold 46px Georgia, serif';
    g.textAlign = 'left';
    g.fillText('AGLOE', ax + 20, ay - 26);
    if (marcado) {
      g.strokeStyle = '#d81e1e';
      g.lineWidth = 9;
      g.lineCap = 'round';
      for (let k = 0; k < 2; k++) {
        g.beginPath();
        g.ellipse(ax + 72, ay - 16, 128 + k * 8, 62 + k * 6, -0.08 + k * 0.05, 0.2 + k * 0.3, TAU + 0.1 + k * 0.2);
        g.stroke();
      }
    }
    // cartela del título
    const tx = rival ? X(0.62) : X(0.04);
    const ty = rival ? Y(0.04) : Y(0.72);
    g.fillStyle = rival ? '#b8282a' : '#1f3f6f';
    g.fillRect(tx, ty, 360, 150);
    g.strokeStyle = '#f3ead2';
    g.lineWidth = 4;
    g.strokeRect(tx + 8, ty + 8, 344, 134);
    g.fillStyle = '#f7efd8';
    g.textAlign = 'center';
    g.font = 'bold 46px Georgia, serif';
    g.fillText(rival ? 'RAND McNALLY' : 'NEW YORK', tx + 180, ty + 55);
    g.font = 'bold 24px Georgia, serif';
    g.fillText(rival ? 'ROAD MAP · NEW YORK' : 'ROAD MAP', tx + 180, ty + 106);
    // rosa de los vientos y escala
    const [cx, cy] = rival ? [X(0.1), Y(0.86)] : [X(0.9), Y(0.86)];
    g.fillStyle = '#3a3330';
    for (let k = 0; k < 4; k++) {
      const a = (k * TAU) / 4 - Math.PI / 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 46, cy + Math.sin(a) * 46);
      g.lineTo(cx + Math.cos(a + 0.5) * 12, cy + Math.sin(a + 0.5) * 12);
      g.lineTo(cx + Math.cos(a - 0.5) * 12, cy + Math.sin(a - 0.5) * 12);
      g.fill();
    }
    g.font = 'bold 22px Georgia, serif';
    g.fillText('N', cx, cy - 60);
    g.fillRect(X(0.66), Y(0.95), 140, 6);
    g.fillStyle = '#f3ead2';
    g.fillRect(X(0.66) + 35, Y(0.95) + 1, 35, 4);
    g.fillRect(X(0.66) + 105, Y(0.95) + 1, 35, 4);
    // borde doble
    g.strokeStyle = '#2a2420';
    g.lineWidth = 10;
    g.strokeRect(5, 5, W - 10, H - 10);
    g.lineWidth = 2;
    g.strokeRect(20, 20, W - 40, H - 40);
  });

const matMapa = (rival: boolean, marcado: boolean) => lam(`mapa${rival}${marcado}`, () => ({ map: MAPA(rival, marcado) }));

/** mesa de dibujo con el tablero inclinado hacia la cámara y el mapa encima; lámpara de brazo y útiles */
function mesaDibujo(R: THREE.Object3D, x: number, z: number) {
  const madera = col('#8a5a34');
  for (const sx of [-0.72, 0.72]) for (const sz of [-0.3, 0.3]) caja(R, 0.07, 0.74, 0.07, madera, x + sx, 0, z + sz);
  caja(R, 1.5, 0.05, 0.05, madera, x, 0.25, z - 0.3);
  const g = new THREE.Group();
  g.position.set(x, 0.8, z);
  g.rotation.x = -1.0;
  const tablero = mesh(new THREE.BoxGeometry(1.62, 1.24, 0.05), col('#6e4a2c'));
  g.add(tablero);
  const mapa = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 1.14), matMapa(false, false));
  mapa.position.z = 0.03;
  mapa.receiveShadow = true;
  g.add(mapa);
  // regla y lápiz sobre el mapa
  const regla = mesh(new THREE.BoxGeometry(0.9, 0.05, 0.012), col('#e8d8a8'), false);
  regla.position.set(-0.2, -0.45, 0.04);
  regla.rotation.z = 0.12;
  g.add(regla);
  const lapiz = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.26, 6), col('#e8b830'), false);
  lapiz.position.set(0.42, -0.08, 0.05);
  lapiz.rotation.z = 1.1;
  g.add(lapiz);
  R.add(g);
  // tintero
  const tinta = mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.07, 10), lam('tintero', () => ({ color: '#1f2a4a' })), false);
  tinta.position.set(x - 0.82, 0.78, z + 0.1);
  R.add(tinta);
}

/** tablero de corcho con los dos mapas (el suyo y el del rival), Agloe rodeado en rojo en los dos */
function tableroMapas(R: THREE.Object3D, x: number, z: number) {
  const madera = col('#7a4e2e');
  for (const s of [-1.6, 1.6]) caja(R, 0.09, 2.7, 0.09, madera, x + s, 0, z);
  const corcho = mesh(new THREE.BoxGeometry(3.3, 1.45, 0.06), lam('corcho', () => ({ color: '#c49a64' })));
  corcho.position.set(x, 1.98, z);
  R.add(corcho);
  caja(R, 3.4, 0.08, 0.1, madera, x, 2.7, z);
  caja(R, 3.4, 0.08, 0.1, madera, x, 1.22, z);
  for (const [dx, rival] of [[-0.8, false], [0.8, true]] as const) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.125), matMapa(rival, true));
    m.position.set(x + dx, 1.98, z + 0.04);
    m.rotation.z = rival ? 0.025 : -0.02;
    R.add(m);
    // chinchetas
    for (const [px, py] of [[-0.68, 0.5], [0.68, 0.5], [-0.68, -0.5], [0.68, -0.5]]) {
      const c = mesh(new THREE.SphereGeometry(0.025, 8, 6), col(rival ? '#2a5ad0' : '#d82a2a'), false);
      c.position.set(x + dx + px, 1.98 + py, z + 0.06);
      R.add(c);
    }
  }
}

/** escritorio con teléfono de candelabro, papeles y sello (la demanda) */
function escritorio(R: THREE.Object3D, x: number, z: number) {
  const madera = col('#6e4428');
  caja(R, 1.7, 0.07, 0.85, madera, x, 0.74, z);
  for (const s of [-1, 1]) caja(R, 0.45, 0.74, 0.8, col('#7a4e2e'), x + s * 0.6, 0, z);
  const negro = col('#1c1c22');
  const base = mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.04, 14), negro);
  base.position.set(x + 0.5, 0.83, z);
  const tubo = mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.3, 10), negro);
  tubo.position.set(x + 0.5, 0.99, z);
  const boca = mesh(new THREE.CylinderGeometry(0.045, 0.02, 0.07, 12), negro);
  boca.position.set(x + 0.5, 1.15, z + 0.03);
  boca.rotation.x = 1.1;
  const auricular = mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.13, 10), negro);
  auricular.position.set(x + 0.58, 1.04, z);
  R.add(base, tubo, boca, auricular);
  // papeles y la demanda
  for (let k = 0; k < 4; k++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.4).rotateX(-Math.PI / 2), col('#f6f2e8'));
    p.position.set(x - 0.35 + k * 0.05, 0.78 + k * 0.002, z + 0.05 - k * 0.03);
    p.rotation.y = -0.2 + k * 0.12;
    R.add(p);
  }
  const doc = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, 0.44).rotateX(-Math.PI / 2),
    lam('demanda', () => ({
      map: ctex('demandaAgloe', 256, 332, (g) => {
        g.fillStyle = '#fbf7ea';
        g.fillRect(0, 0, 256, 332);
        g.fillStyle = '#1f1a17';
        g.font = 'bold 30px Georgia, serif';
        g.textAlign = 'center';
        g.fillText('LAWSUIT', 128, 52);
        g.fillStyle = 'rgba(40,40,40,0.5)';
        for (let y = 86; y < 280; y += 18) g.fillRect(24, y, 150 + ((y * 7) % 60), 5);
        g.strokeStyle = '#c82020';
        g.lineWidth = 5;
        g.strokeRect(150, 250, 90, 56);
        g.fillStyle = '#c82020';
        g.font = 'bold 22px Georgia, serif';
        g.fillText('COPY', 195, 286);
      }),
    })),
  );
  doc.position.set(x - 0.1, 0.795, z + 0.12);
  doc.rotation.y = 0.08;
  R.add(doc);
}

/** globo terráqueo (azul con continentes verdes) */
function globo(R: THREE.Object3D, x: number, y: number, z: number) {
  const t = ctex('globoTierra', 512, 256, (g, r) => {
    g.fillStyle = '#4f8ad0';
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#8cbf6a';
    for (let i = 0; i < 26; i++) {
      g.beginPath();
      g.ellipse(r() * 512, 40 + r() * 176, 14 + r() * 40, 10 + r() * 26, r() * 3, 0, TAU);
      g.fill();
    }
  });
  const s = mesh(new THREE.SphereGeometry(0.22, 24, 16), lam('globoT', () => ({ map: t })));
  s.position.set(x, y + 0.42, z);
  s.rotation.z = 0.4;
  const pie = mesh(new THREE.CylinderGeometry(0.03, 0.1, 0.2, 10), col('#8a5a34'));
  pie.position.set(x, y + 0.1, z);
  const aro = mesh(new THREE.TorusGeometry(0.25, 0.012, 6, 32, Math.PI), col('#c8a04a'), false);
  aro.position.set(x, y + 0.42, z);
  aro.rotation.z = 0.4 + Math.PI / 2;
  R.add(s, pie, aro);
}

/** la oficina de los cartógrafos: se monta encima de la habitación de `casaInterior` */
export function oficinaMapas(M: Mundo, v: number) {
  const R = M.root;
  const e = v % 3;
  if (e === 0) mesaDibujo(R, 0, -0.95);
  else tableroMapas(R, 0, -2.5);
  if (e === 2) escritorio(R, 0, -0.95);
  // mapa grande en la pared del fondo, entre la ventana y el cuadro
  const marco = mesh(new THREE.BoxGeometry(2.5, 1.9, 0.05), col('#5a3a22'));
  marco.position.set(0, 2.45, -5.95);
  const mapa = new THREE.Mesh(new THREE.PlaneGeometry(2.36, 1.77), matMapa(false, false));
  mapa.position.set(0, 2.45, -5.91);
  R.add(marco, mapa);
  // rollos de mapas en un cesto y el globo en la mesa de al lado
  const cesto = mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.6, 14), col('#b08a54'));
  cesto.position.set(5.2, 0.3, -2.2);
  R.add(cesto);
  for (let k = 0; k < 7; k++) {
    const rollo = mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.0 + hh(k, 3) * 0.3, 10), col(['#f3ead2', '#efe0c0', '#e8d8b0'][k % 3]), false);
    rollo.position.set(5.2 + Math.cos(k * 2.4) * 0.15, 0.85, -2.2 + Math.sin(k * 2.4) * 0.15);
    rollo.rotation.set(Math.sin(k) * 0.15, 0, Math.cos(k * 1.7) * 0.15);
    R.add(rollo);
  }
  globo(R, 3.4, 0.78, -3.6);
  vestirOficina(R);
  vestirEncuadre(R, e === 0 ? -2.9 : -2.5, e !== 0);
}

/** lámpara colgante de oficina de los años 30 (pantalla verde esmaltada, bombilla encendida y halo) */
function lamparaColgante(R: THREE.Object3D, x: number, y: number, z: number) {
  const cable = mesh(new THREE.CylinderGeometry(0.008, 0.008, 4.3 - y, 6), col('#1a1a1a'), false);
  cable.position.set(x, (4.3 + y) / 2, z);
  const pantalla = mesh(new THREE.CylinderGeometry(0.07, 0.3, 0.22, 20, 1, true), lam('pantallaVerde', () => ({ color: '#2f5a3e', side: THREE.DoubleSide })), false);
  pantalla.position.set(x, y, z);
  const bombilla = mesh(new THREE.SphereGeometry(0.075, 12, 10), glow('#fff1c8'), false);
  bombilla.position.set(x, y - 0.1, z);
  R.add(cable, pantalla, bombilla);
  halo(R, x, y - 0.12, z, 1.5);
}

/** reloj de pared redondo */
function reloj(R: THREE.Object3D, x: number, y: number, z: number, r: number) {
  const t = ctex('relojAgloe', 256, 256, (g) => {
    g.fillStyle = '#f6efdc';
    g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill();
    g.strokeStyle = '#2a1f18'; g.lineWidth = 14;
    g.beginPath(); g.arc(128, 128, 116, 0, 7); g.stroke();
    g.fillStyle = '#2a1f18';
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      g.fillRect(128 + Math.sin(a) * 92 - 5, 128 - Math.cos(a) * 92 - 5, 10, 10);
    }
    g.lineCap = 'round'; g.lineWidth = 10;
    g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 50, 128 - 30); g.stroke();
    g.lineWidth = 6;
    g.beginPath(); g.moveTo(128, 128); g.lineTo(128 - 20, 128 - 80); g.stroke();
  });
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), lam('relojCara', () => ({ map: t })));
  m.position.set(x, y, z);
  const aro = mesh(new THREE.CylinderGeometry(r * 1.06, r * 1.06, 0.06, 32).rotateX(Math.PI / 2), col('#5a3a22'), false);
  aro.position.set(x, y, z - 0.035);
  R.add(aro, m);
}

/** lo que de verdad sale en cuadro: la cámara encuadra el tablero (o la mesa) de cerca, así que los muebles van a
 *  los lados y encima de él, no en las paredes lejanas. zt = z del tablero */
function vestirEncuadre(R: THREE.Object3D, zt: number, tablero: boolean) {
  // repisa de madera encima del tablero con libros, globo y rollos
  if (tablero) {
  caja(R, 3.5, 0.06, 0.32, col('#5a3a22'), 0, 2.74, zt - 0.1);
  poner(R, 'furniture/book_set', -1.15, 2.8, zt - 0.1, 0, { alto: 0.36 });
  poner(R, 'furniture/book_set', 0.95, 2.8, zt - 0.1, 0.2, { alto: 0.32 });
  globo(R, 0.2, 2.99, zt - 0.1);
  for (let k = 0; k < 4; k++) {
    const rollo = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 10).rotateZ(Math.PI / 2), col(['#f3ead2', '#efe0c0', '#e8d8b0'][k % 3]), false);
    rollo.position.set(-0.45 + (k % 2) * 0.05, 2.81 + Math.floor(k / 2) * 0.08, zt - 0.1 + (k % 2 ? 0.06 : -0.06));
    R.add(rollo);
  }
  }
  // reloj grande en la pared del fondo, por encima de la repisa
  reloj(R, 0, 3.78, -5.9, 0.37);
  // a los lados del tablero: lámpara de pie encendida y armario bajo con lámpara de mesa
  poner(R, 'furniture/lamp_standing', -2.3, 0, zt + 0.2, 0, { alto: 2.1 });
  halo(R, -2.3, 1.95, zt + 0.2, 2.0);
  poner(R, 'furniture/cabinet_small_decorated', 2.35, 0, zt + 0.05, 0, { alto: 1.4 });
  poner(R, 'furniture/lamp_table', 2.2, 1.4, zt + 0.15, 0, { alto: 0.7 });
  halo(R, 2.2, 1.95, zt + 0.15, 1.4);
  poner(R, 'furniture/cactus_medium_B', -1.95, 0, zt + 0.75, 0, { alto: 0.85 });
  // dos lámparas colgantes delante del tablero (luz cálida arriba del cuadro, como velas y lámparas en la referencia)
  lamparaColgante(R, -1.15, 3.15, zt + 0.9);
  lamparaColgante(R, 1.15, 3.15, zt + 0.9);
}

/** halo de luz cálida (lámparas): disco aditivo que el bloom convierte en resplandor */
function halo(R: THREE.Object3D, x: number, y: number, z: number, r: number, hex = '#ffd9a0') {
  const t = ctex(`halo${hex}`, 128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, hex);
    gr.addColorStop(0.35, hex + '88');
    gr.addColorStop(1, hex + '00');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
  s.position.set(x, y, z);
  s.scale.setScalar(r);
  s.layers.set(NOINK); // sin tinta: si no, la pasada de contornos dibuja el cuadrado del sprite
  R.add(s);
}

/** muebles de verdad (modelos 3D CC0) para que la oficina se vea llena como en la referencia: zócalo de madera,
 *  armarios con libros, estantes, lámparas encendidas, cuadros, alfombra y sillón */
function vestirOficina(R: THREE.Object3D) {
  const madera = col('#4a2e1c');
  // zócalo de madera oscura en las tres paredes que se ven
  caja(R, 14, 1.15, 0.08, madera, 0, 0, -5.94);
  caja(R, 0.08, 1.15, 16, madera, -6.94, 0, 2);
  caja(R, 0.08, 1.15, 16, madera, 6.94, 0, 2);
  caja(R, 14, 0.08, 0.14, col('#2e1c10'), 0, 1.15, -5.92);
  // pared del fondo: armario con libros a la derecha del mapa, cuadro y estante arriba a la izquierda
  poner(R, 'furniture/cabinet_medium_decorated', -5.9, 0, -5.45, 0, { alto: 2.1 });
  poner(R, 'furniture/pictureframe_large_A', 4.9, 2.2, -5.85, 0, { alto: 1.3 });
  poner(R, 'furniture/shelf_A_big', 3.2, 3.25, -5.7, 0, { escala: 1 });
  poner(R, 'furniture/book_set', 2.7, 3.45, -5.65, 0, { alto: 0.4 });
  // pared izquierda: armario alto, estante con cosas y cuadro
  poner(R, 'furniture/cabinet_medium_decorated', -6.45, 0, -2.6, Math.PI / 2, { alto: 2.1 });
  poner(R, 'furniture/shelf_B_large_decorated', -6.7, 2.6, 0.5, Math.PI / 2, { escala: 1.1 });
  poner(R, 'furniture/pictureframe_medium', -6.85, 2.3, 3.6, Math.PI / 2, { alto: 1.0 });
  poner(R, 'furniture/lamp_standing', -5.6, 0, -4.4, 0, { alto: 2.0 });
  halo(R, -5.6, 1.85, -4.4, 2.2);
  // pared derecha: armario bajo con lámpara de mesa, sillón y planta
  poner(R, 'furniture/cabinet_small_decorated', 6.4, 0, -2.4, -Math.PI / 2, { alto: 1.6 });
  poner(R, 'furniture/lamp_table', 6.3, 1.6, -1.6, 0, { alto: 0.8 });
  halo(R, 6.3, 2.2, -1.6, 1.6);
  poner(R, 'furniture/armchair', 5.4, 0, 0.6, -Math.PI / 2 - 0.4, { alto: 1.15 });
  poner(R, 'furniture/cactus_medium_A', -6.2, 0, 2.4, 0, { alto: 0.9 });
  poner(R, 'furniture/shelf_B_small_decorated', 6.7, 2.4, 2.6, -Math.PI / 2, { escala: 1.1 });
  // alfombra a rayas bajo la mesa
  poner(R, 'furniture/rug_rectangle_stripes_A', 0, 0.005, -0.8, 0, { escala: 2.4, sombra: false });
}

// ------------------------------------------------------------ el cruce de Agloe
/** letrero de madera con texto (tablón pintado) */
const LETRERO = (txt: string, fondo: string, letra: string, w = 512, h = 128) =>
  ctex(`letreroAgloe${txt}${fondo}${w}`, w, h, (g, r) => {
    g.fillStyle = fondo;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '60,40,20'},${0.04 + r() * 0.05})`;
      g.fillRect(0, r() * h, w, 2 + r() * 4);
    }
    g.strokeStyle = 'rgba(40,25,15,0.7)';
    g.lineWidth = Math.max(4, h * 0.06);
    g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth);
    g.fillStyle = letra;
    const lineas = txt.split('|');
    const larga = Math.max(...lineas.map((l) => l.length));
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    lineas.forEach((l, i) => {
      // la primera línea más grande (el nombre), las demás más pequeñas
      const fs = Math.min((h * (i === 0 ? 0.62 : 0.36)) / (lineas.length > 1 ? 1.15 : 1), ((w * 1.5) / (i === 0 ? l.length : larga)) * (i === 0 ? 1 : 0.8));
      g.font = `bold ${fs}px Georgia, serif`;
      const y = lineas.length > 1 ? h * (i === 0 ? 0.4 : 0.78) : h / 2 + fs * 0.04;
      g.fillText(l, w / 2, y);
    });
  });

const tablon = (R: THREE.Object3D, txt: string, fondo: string, letra: string, w: number, h: number, x: number, y: number, z: number, yaw = 0, roll = 0, px = 512, vivo = false) => {
  const mapa = () => LETRERO(txt, fondo, letra, px, Math.round((px * h) / w));
  // vivo: letrero pintado que se ve con su color aunque la fachada quede en sombra (el zoom de golpe va a él)
  const cara = vivo ? new THREE.MeshBasicMaterial({ map: mapa(), color: '#ececec' }) : lam(`tab${txt}${fondo}`, () => ({ map: mapa() }));
  const m = mesh(new THREE.BoxGeometry(w, h, 0.05), [col('#5a3a22'), col('#5a3a22'), col('#5a3a22'), col('#5a3a22'), cara, col('#6a4a2e')]);
  m.position.set(x, y, z);
  m.rotation.set(0, yaw, roll);
  R.add(m);
  return m;
};

/** poste de teléfono de madera con travesaño */
function poste(R: THREE.Object3D, x: number, z: number) {
  const p = mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.5, 7), col('#6a5240'));
  p.position.set(x, 3.75, z);
  R.add(p);
  caja(R, 0.12, 0.12, 1.5, col('#6a5240'), x, 6.9, z);
}

/** fachada de la tienda: tablas pintadas, puerta en medio y dos escaparates con latas y sacos */
const FACHADA_TIENDA = () =>
  ctex('fachadaTiendaAgloe', 576, 346, (g, r) => {
    const W = 576;
    const H = 346;
    g.fillStyle = '#ecdfc2';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 14) {
      g.fillStyle = 'rgba(80,60,40,0.22)';
      g.fillRect(0, y + 12, W, 2);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(0, y, W, 3);
    }
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '255,250,235' : '110,90,60'},${0.04 + r() * 0.05})`;
      g.beginPath();
      g.ellipse(r() * W, r() * H, 10 + r() * 30, 6 + r() * 14, r() * 3, 0, TAU);
      g.fill();
    }
    // puerta
    g.fillStyle = '#2f5a3a';
    g.fillRect(W / 2 - 52, 110, 104, H - 110);
    g.fillStyle = '#3e6a8a';
    g.fillRect(W / 2 - 38, 126, 76, 96);
    g.fillStyle = '#e8c45a';
    g.beginPath();
    g.arc(W / 2 + 34, 250, 6, 0, TAU);
    g.fill();
    // escaparates
    for (const cx of [W * 0.2, W * 0.8]) {
      g.fillStyle = '#2f5a3a';
      g.fillRect(cx - 82, 96, 164, 150);
      const gr = g.createLinearGradient(0, 106, 0, 236);
      gr.addColorStop(0, '#5a7a98');
      gr.addColorStop(1, '#2a3a4c');
      g.fillStyle = gr;
      g.fillRect(cx - 72, 106, 144, 130);
      // estantes con latas y sacos
      for (let f = 0; f < 3; f++) {
        g.fillStyle = '#8a5a34';
        g.fillRect(cx - 72, 140 + f * 34, 144, 4);
        for (let k = 0; k < 7; k++) {
          g.fillStyle = ['#d9a441', '#b8452e', '#e8e0cc', '#5a7a4a', '#c86a2a', '#3a5a9a'][(k + f * 2) % 6];
          const hgt = 14 + ((k * 7 + f * 5) % 10);
          g.fillRect(cx - 66 + k * 20, 140 + f * 34 - hgt, 14, hgt);
        }
      }
      g.fillStyle = 'rgba(230,240,255,0.22)';
      g.fillRect(cx - 66, 110, 22, 120);
      g.fillStyle = '#2f5a3a';
      g.fillRect(cx - 2, 106, 4, 130);
    }
    // zócalo
    g.fillStyle = '#6a4a2e';
    g.fillRect(0, H - 22, W, 22);
  });

/** la tienda «AGLOE GENERAL STORE»: fachada falsa con letrero, porche con tejadillo, surtidor, toneles y cajas.
 *  cerrada: tablas clavadas en ventanas y puerta, cartel de CLOSED torcido y hierbas delante. */
function tienda(M: Mundo, x: number, z: number, cerrada: boolean) {
  const R = M.root;
  const G = new THREE.Group();
  G.position.set(x, 0, z);
  R.add(G);
  const w = 5.4;
  const d = 5;
  const h = 3.6;
  const lado = lam('ladoTienda', () => ({ map: rep(planksHD(), 1.5, 1), color: '#e2d2b0' }));
  const frente = lam('frenteTienda', () => ({ map: FACHADA_TIENDA() }));
  const techo = col('#5a4a44');
  const body = mesh(new THREE.BoxGeometry(w, h, d), [lado, lado, techo, techo, frente, lado]);
  body.position.y = h / 2;
  G.add(body);
  // tejado a dos aguas (cumbrera de delante a atrás), tapado por la fachada falsa
  const rise = 1.3;
  const half = w / 2 + 0.3;
  const slope = Math.hypot(half, rise);
  const teja = col('#6f5a4a');
  for (const s of [-1, 1]) {
    const p = mesh(new THREE.BoxGeometry(slope, 0.12, d), teja);
    p.position.set((s * half) / 2, h + rise / 2, -0.25);
    p.rotation.z = -s * Math.atan2(rise, half);
    G.add(p);
  }
  // fachada falsa con el letrero
  const ff = mesh(new THREE.BoxGeometry(w + 0.2, 2.3, 0.16), col('#e6d6b6'));
  ff.position.set(0, h + 1.15, d / 2 + 0.02);
  G.add(ff);
  caja(G, w + 0.5, 0.16, 0.3, col('#6a4a2e'), 0, h + 2.25, d / 2 + 0.05);
  const cartel = tablon(G, 'AGLOE|GENERAL STORE', cerrada ? '#4f5a4a' : '#2f6a40', cerrada ? '#d8ccb0' : '#ffe9a8', 3.6, 1.5, 0, h + 1.1, d / 2 + 0.12, 0, cerrada ? -0.03 : 0, 1024, true);
  void cartel;
  // porche: tarima, escalón, postes y tejadillo
  const madera = col('#7a5a3e');
  const tarima = mesh(new THREE.BoxGeometry(w + 0.4, 0.25, 1.9), lam('tarimaTienda', () => ({ map: rep(planksHD(), 2, 1), color: '#b89a7a' })));
  tarima.position.set(0, 0.125, d / 2 + 0.95);
  G.add(tarima);
  caja(G, 1.6, 0.12, 0.4, madera, 0, 0, d / 2 + 2.05);
  for (const s of [-2.6, -0.9, 0.9, 2.6]) {
    const p = mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.75, 8), madera);
    p.position.set(s, 0.25 + 1.37, d / 2 + 1.75);
    G.add(p);
  }
  const tej = mesh(new THREE.BoxGeometry(w + 0.6, 0.1, 2.1), lam('tejadilloTienda', () => ({ map: rep(planksHD(), 2, 1), color: '#9a7a5a' })));
  tej.position.set(0, 3.05, d / 2 + 1.0);
  tej.rotation.x = 0.12;
  G.add(tej);
  // banco en el porche
  caja(G, 1.3, 0.07, 0.4, madera, -1.75, 0.7, d / 2 + 0.45);
  for (const s of [-0.55, 0.55]) caja(G, 0.07, 0.45, 0.35, madera, -1.75 + s, 0.25, d / 2 + 0.45);
  if (!cerrada) {
    // surtidor de gasolina de los años 30 (rojo, con globo de cristal)
    const rojo = col('#c8322a');
    const cuerpo = mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.75, 14), rojo);
    cuerpo.position.set(3.6, 0.875, d / 2 + 1.6);
    G.add(cuerpo);
    const globoG = mesh(new THREE.SphereGeometry(0.2, 16, 12), glow('#fff4d8'), false);
    globoG.position.set(3.6, 1.95, d / 2 + 1.6);
    G.add(globoG);
    const esfera = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 16), col('#f6f2e8'), false);
    esfera.position.set(3.6, 1.4, d / 2 + 1.86);
    esfera.rotation.x = Math.PI / 2;
    G.add(esfera);
    // toneles y cajas junto a la puerta
    tonel(G, 2.3, d / 2 + 0.6, 0.9);
    tonel(G, 2.9, d / 2 + 0.45, 0.9);
    // cajas de verdura de verdad (modelos 3D) en el porche y un tarro grande
    poner(G, 'restaurant/crate_potatoes', -2.45, 0.25, d / 2 + 1.25, 0.1, { escala: 0.32 });
    poner(G, 'restaurant/crate_tomatoes', -1.75, 0.25, d / 2 + 1.35, -0.15, { escala: 0.32 });
    poner(G, 'restaurant/crate_onions', -2.15, 0.56, d / 2 + 1.25, 0.3, { escala: 0.32 });
    poner(G, 'restaurant/jar_A_large', 1.7, 0.25, d / 2 + 1.5, 0, { alto: 0.5 });
    // farol encendido junto a la puerta
    poner(G, 'halloween/lantern_standing', 1.25, 0.25, d / 2 + 1.7, 0, { alto: 1.35 });
    halo(G, 1.25, 1.35, d / 2 + 1.7, 1.3, '#ffcf80');
    // macetas con flores
    for (const s of [-3.0, 3.0]) arbusto(G, s, d / 2 + 0.2, 0.45, 7 + s);
  } else {
    // tablas clavadas en escaparates y puerta
    const tabla = col('#6a5440');
    for (const cx of [-w * 0.3, w * 0.3]) {
      for (const [a, dy] of [[0.5, 0.15], [-0.45, -0.25]]) {
        const t = mesh(new THREE.BoxGeometry(1.9, 0.18, 0.04), tabla, false);
        t.position.set(cx, 1.95 + dy, d / 2 + 0.04);
        t.rotation.z = a;
        G.add(t);
      }
    }
    for (const dy of [0.4, -0.4]) {
      const t = mesh(new THREE.BoxGeometry(1.35, 0.18, 0.04), tabla, false);
      t.position.set(0, 1.6 + dy, d / 2 + 0.04);
      t.rotation.z = dy * 0.2;
      G.add(t);
    }
    tablon(G, 'CLOSED', '#f2ead8', '#b8282a', 1.1, 0.42, 0, 2.05, d / 2 + 0.09, 0, 0.1, 512, true);
    // hierbas y un tonel caído
    for (let k = 0; k < 6; k++) arbusto(G, -2.8 + k * 1.1, d / 2 + 2.3 + hh(k, 2) * 0.3, 0.35 + hh(k, 5) * 0.2, 20 + k);
    tonel(G, 3.2, d / 2 + 1.3, 0.9, true);
  }
}

/** el cruce de caminos de tierra en los Catskill (los montes y el cielo los pone lugares.ts) */
export function cruceAgloe(M: Mundo, v: number, noche: boolean) {
  const R = M.root;
  const e = v % 3;
  suelo(R, grassHD(), 900, 4, 0, 0, 0, '#dfe8c4');
  // dos caminos de tierra: uno a lo ancho (a lo largo de x) y otro hacia el fondo, y se cruzan delante de la tienda
  franja(R, TIERRA(), 3.4, 400, 3, 0, 0.2, Math.PI / 2, 0.012);
  franja(R, TIERRA(), 3.0, 200, 3, -2.6, -100, 0, 0.014);
  // roderas más oscuras
  for (const dz of [-0.7, 1.1]) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(400, 0.35).rotateX(-Math.PI / 2), lam('rodera', () => ({ color: '#9a7854', transparent: true, opacity: 0.45 })));
    r.position.set(0, 0.016, 0.2 + dz);
    R.add(r);
  }
  // postes de teléfono a lo largo del camino (sin tapar la tienda), con dos cables
  const xs: number[] = [];
  for (let x = -65; x <= 75; x += 14) if (x < -1 || x > 8) xs.push(x);
  for (const x of xs) poste(R, x, -2.6);
  const cable = col('#2a2a2a');
  for (let k = 0; k < xs.length - 1; k++)
    for (const s of [-0.55, 0.55]) {
      const len = xs[k + 1] - xs[k];
      const c = mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 4).rotateZ(Math.PI / 2), cable, false);
      c.position.set((xs[k] + xs[k + 1]) / 2, 7.02, -2.6 + s);
      R.add(c);
    }
  // vallas de los prados (dejando libre el camino del fondo)
  valla(R, -60, -2.2, -4.4, -2.2, '#d8ccb0');
  valla(R, 8.5, -2.2, 60, -2.2, '#d8ccb0');
  // letrero del cruce: AGLOE y las direcciones
  const poste2 = mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.6, 8), col('#6a4a2e'));
  poste2.position.set(-0.9, 1.3, -1.9);
  R.add(poste2);
  tablon(R, 'AGLOE', '#f2ead8', '#1f1a17', 1.05, 0.34, -0.9, 2.35, -1.86, 0, 0, 512);
  tablon(R, 'ROSCOE →', '#e6d6b6', '#3a2a1f', 0.95, 0.24, -0.6, 1.95, -1.86, 0.05, -0.05, 512);
  tablon(R, '← DOWNSVILLE', '#e6d6b6', '#3a2a1f', 1.05, 0.24, -1.15, 1.66, -1.86, -0.05, 0.04, 512);
  if (noche) {
    // de noche, un farol encendido al pie del letrero: un punto de luz cálida en la noche azul (como las antorchas)
    poner(R, 'halloween/lantern_standing', 0.45, 0, -2.4, 0, { alto: 1.1 });
    const llama = mesh(new THREE.SphereGeometry(0.1, 12, 10), glow('#ffd890'), false);
    llama.position.set(0.45, 0.55, -2.4);
    R.add(llama);
    halo(R, 0.45, 0.55, -2.4, 2.2, '#ffb860');
  }
  if (e >= 1) tienda(M, 3.0, -5.9, e === 2);
  else {
    // vacío: solo hierba alta y unas rocas donde luego estará la tienda
    for (let k = 0; k < 7; k++) arbusto(R, 0.8 + k * 0.9, -4.2 - hh(k, 1) * 2, 0.4 + hh(k, 2) * 0.3, 30 + k);
  }
  // árboles de los Catskill: pinos y frondosos alrededor, sin tapar el pasillo de la cámara
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU + hh(i, 4) * 0.3;
    const r = 16 + hh(i, 5) * 50;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (z > 0 && Math.abs(Math.atan2(x, z)) < 0.8) continue;
    if (Math.abs(x + 2.6) < 4 && z < 0) continue; // el camino del fondo
    if (Math.abs(z - 0.2) < 3) continue; // el camino ancho
    if (hh(i, 6) < 0.55) pino(R, x, z, 7 + hh(i, 7) * 5, i);
    else arbol(R, x, z, 6 + hh(i, 8) * 3, i, ['#6aa83b', '#5f9e35', '#c8a03a', '#78b244']);
  }
  void noche;
}
