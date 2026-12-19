// El Salon Carré del Louvre en 1911: paredes rojas cubiertas de cuadros de suelo a techo (colgados «a la francesa»),
// suelo de parqué en espiga, zócalo de madera, cornisa dorada y una gran claraboya en el techo.
// La Mona Lisa cuelga pequeña entre cuadros enormes (por eso casi nadie la miraba) sobre cuatro ganchos de hierro.
// Variante: v % 2 → 0 con la Mona Lisa, 1 pared vacía (los cuatro ganchos y la marca más clara donde colgaba);
//           (v >> 1) % 2 → 1 la puerta del almacén (donde se escondió el ladrón) entreabierta.
// En los retoques usa 4 (cuadro, puerta cerrada), 1 (vacío), 2 (cuadro, puerta abierta) o 3 (vacío, puerta abierta).
import * as THREE from 'three';
import { Mundo } from './base';
import { ctex, jit } from '../skill/paint';
import { BOISERIE, CASETONES, DAMASCO, TERCIOPELO2 } from './rico';
import { caja, col, glow, halo, lam, mesh, rayo } from './kit';
import { hayFotoMonaLisa, lienzoMonaLisa } from '../skill/toon';

const TAU = Math.PI * 2;
const U = (r: () => number, a: number, b: number) => a + (b - a) * r();

/** parqué en punta de Hungría (espiga): columnas de tablas inclinadas que se encuentran en el centro */
const PARQUET = () =>
  ctex('parquetMuseo', 1024, 1024, (g, r) => {
    g.fillStyle = '#7a4a26';
    g.fillRect(0, 0, 1024, 1024);
    const a = 128;
    const h = 46;
    const t = Math.tan(Math.PI / 6);
    for (let c = 0; c < 1024 / (2 * a); c++)
      for (let k = -4; k < 1024 / h + 4; k++) {
        const x0 = c * 2 * a;
        const y0 = k * h;
        for (const izq of [true, false]) {
          const pts = izq
            ? [[x0, y0 + a * t], [x0 + a, y0], [x0 + a, y0 + h], [x0, y0 + h + a * t]]
            : [[x0 + a, y0], [x0 + 2 * a, y0 + a * t], [x0 + 2 * a, y0 + h + a * t], [x0 + a, y0 + h]];
          g.beginPath();
          pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
          g.closePath();
          g.fillStyle = jit(r, (k + c) % 3 ? '#a8693a' : '#9a5e34', 0.09, 4);
          g.fill();
          g.strokeStyle = 'rgba(45,24,12,0.75)';
          g.lineWidth = 3;
          g.stroke();
          // vetas
          for (let v = 0; v < 3; v++) {
            const yy = U(r, 8, h - 8);
            g.strokeStyle = 'rgba(70,38,18,0.22)';
            g.lineWidth = 1.5;
            g.beginPath();
            if (izq) {
              g.moveTo(x0 + 4, y0 + a * t + yy);
              g.lineTo(x0 + a - 4, y0 + yy);
            } else {
              g.moveTo(x0 + a + 4, y0 + yy);
              g.lineTo(x0 + 2 * a - 4, y0 + a * t + yy);
            }
            g.stroke();
          }
        }
      }
    // barniz con brillo
    for (let i = 0; i < 40; i++) {
      g.fillStyle = 'rgba(255,220,170,0.05)';
      g.beginPath();
      g.ellipse(U(r, 0, 1024), U(r, 0, 1024), U(r, 40, 120), U(r, 10, 30), U(r, 0, 3), 0, TAU);
      g.fill();
    }
  });

/** claraboya: vidrio esmerilado con la retícula de hierro */
const CLARABOYA = (noche: boolean) =>
  ctex('claraboya' + noche, 512, 512, (g) => {
    const gr = g.createRadialGradient(256, 256, 30, 256, 256, 360);
    gr.addColorStop(0, noche ? '#3a5488' : '#fffaf0');
    gr.addColorStop(1, noche ? '#16223e' : '#e6ecf2');
    g.fillStyle = gr;
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = noche ? '#0c1222' : '#5a5e66';
    for (let k = 0; k <= 8; k++) {
      g.lineWidth = k % 4 ? 4 : 10;
      g.beginPath();
      g.moveTo(k * 64, 0);
      g.lineTo(k * 64, 512);
      g.moveTo(0, k * 64);
      g.lineTo(512, k * 64);
      g.stroke();
    }
  });

type Estilo = 'madona' | 'retrato' | 'retrato2' | 'historia' | 'barco' | 'paisaje' | 'bodegon';

/** cuadros de la sala (inventados, en el gusto de los grandes salones: santos, retratos, batallas, marinas) */
const PINTURA = (e: Estilo, cw: number, ch: number) =>
  ctex(`pintura_${e}_${cw}x${ch}`, cw, ch, (g, r) => {
    const W = cw;
    const H = ch;
    const fondo = (a: string, b: string) => {
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, a);
      gr.addColorStop(1, b);
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H);
    };
    const ell = (x: number, y: number, rx: number, ry: number, c: string, a0 = 0, a1 = TAU) => {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, a0, a1);
      g.fill();
    };
    const poly = (pts: number[][], c: string) => {
      g.fillStyle = c;
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x * W, y * H) : g.moveTo(x * W, y * H)));
      g.closePath();
      g.fill();
    };
    if (e === 'madona') {
      fondo('#5a3a1e', '#24160c');
      ell(W / 2, H * 0.3, W * 0.2, W * 0.2, '#e0b44a');
      poly([[0.2, 1], [0.32, 0.42], [0.5, 0.36], [0.68, 0.42], [0.8, 1]], '#2a4a8a');
      poly([[0.4, 1], [0.44, 0.5], [0.56, 0.5], [0.6, 1]], '#a82a2a');
      ell(W / 2, H * 0.3, W * 0.1, W * 0.12, '#e8c49c');
      ell(W / 2, H * 0.26, W * 0.12, W * 0.1, '#2a4a8a', Math.PI, TAU);
      ell(W * 0.42, H * 0.6, W * 0.09, W * 0.1, '#f0d0a8');
    } else if (e === 'retrato' || e === 'retrato2') {
      fondo(e === 'retrato' ? '#3a2c20' : '#2a3a34', '#120c08');
      const traje = e === 'retrato' ? '#141418' : '#5a1a1e';
      ell(W / 2, H * 0.98, W * 0.42, H * 0.36, traje, Math.PI, TAU);
      poly([[0.4, 0.62], [0.6, 0.62], [0.5, 0.74]], '#f0e6d8');
      ell(W / 2, H * 0.45, W * 0.17, H * 0.13, '#e2bc94');
      ell(W / 2, H * 0.36, W * 0.19, H * 0.08, e === 'retrato' ? '#3a2618' : '#d8d0c4', Math.PI, TAU);
      ell(W * 0.44, H * 0.45, W * 0.02, W * 0.015, '#2a1a12');
      ell(W * 0.56, H * 0.45, W * 0.02, W * 0.015, '#2a1a12');
    } else if (e === 'historia') {
      fondo('#e6b07a', '#6a4a30');
      for (let i = 0; i < 7; i++) ell(U(r, 0, W), U(r, 0, H * 0.4), U(r, W * 0.08, W * 0.2), U(r, H * 0.04, H * 0.08), 'rgba(90,70,60,0.45)');
      poly([[0, 0.7], [0.3, 0.62], [0.6, 0.68], [1, 0.6], [1, 1], [0, 1]], '#4a3424');
      // jinetes y estandartes en silueta
      for (let i = 0; i < 9; i++) {
        const x = 0.06 + i * 0.11 + U(r, -0.02, 0.02);
        const y = 0.66 + U(r, -0.03, 0.03);
        poly([[x - 0.04, y], [x + 0.05, y], [x + 0.06, y + 0.06], [x - 0.05, y + 0.06]], '#2a1c14');
        poly([[x - 0.012, y - 0.1], [x + 0.012, y - 0.1], [x + 0.012, y], [x - 0.012, y]], '#2a1c14');
        if (i % 3 === 1) {
          poly([[x, y - 0.26], [x + 0.006, y - 0.26], [x + 0.006, y - 0.08], [x, y - 0.08]], '#2a1c14');
          poly([[x + 0.006, y - 0.26], [x + 0.09, y - 0.23], [x + 0.006, y - 0.19]], i % 2 ? '#c03a2a' : '#e8d8a0');
        }
      }
    } else if (e === 'barco') {
      fondo('#4a5a6a', '#9aa6a0');
      for (let i = 0; i < 6; i++) ell(U(r, 0, W), U(r, 0, H * 0.45), U(r, W * 0.15, W * 0.3), U(r, H * 0.05, H * 0.1), 'rgba(40,46,56,0.5)');
      poly([[0, 0.66], [1, 0.62], [1, 1], [0, 1]], '#2a4a52');
      for (let i = 0; i < 10; i++) ell(U(r, 0, W), U(r, H * 0.66, H), U(r, W * 0.05, W * 0.12), H * 0.012, 'rgba(230,240,240,0.6)');
      poly([[0.25, 0.64], [0.75, 0.64], [0.68, 0.72], [0.32, 0.72]], '#3a2416');
      poly([[0.49, 0.2], [0.51, 0.2], [0.51, 0.64], [0.49, 0.64]], '#2a1a10');
      poly([[0.36, 0.26], [0.64, 0.26], [0.6, 0.58], [0.4, 0.58]], '#efe4c8');
    } else if (e === 'paisaje') {
      fondo('#8fb4dc', '#f0e2c0');
      for (let i = 0; i < 5; i++) ell(U(r, 0, W), U(r, H * 0.05, H * 0.35), U(r, W * 0.08, W * 0.16), U(r, H * 0.03, H * 0.05), 'rgba(255,255,255,0.6)');
      poly([[0, 0.62], [0.35, 0.52], [0.7, 0.6], [1, 0.54], [1, 1], [0, 1]], '#6a8a4a');
      poly([[0, 0.8], [0.5, 0.7], [1, 0.82], [1, 1], [0, 1]], '#4a6a34');
      for (let i = 0; i < 4; i++) {
        const x = U(r, 0.1, 0.9);
        ell(x * W, H * 0.58, W * 0.07, H * 0.09, '#3a5a2a');
        poly([[x - 0.01, 0.6], [x + 0.01, 0.6], [x + 0.01, 0.68], [x - 0.01, 0.68]], '#4a3020');
      }
    } else {
      fondo('#2a2016', '#0e0a06');
      poly([[0, 0.72], [1, 0.72], [1, 1], [0, 1]], '#5a3a22');
      ell(W * 0.3, H * 0.66, W * 0.1, W * 0.09, '#c8302a');
      ell(W * 0.45, H * 0.68, W * 0.09, W * 0.08, '#e0a830');
      ell(W * 0.6, H * 0.67, W * 0.07, W * 0.07, '#6a9a3a');
      poly([[0.62, 0.72], [0.66, 0.4], [0.74, 0.36], [0.82, 0.4], [0.86, 0.72]], '#8a8a90');
    }
    // pinceladas, barniz amarillento y viñeta (cuadros viejos)
    for (let i = 0; i < 300; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,240,210'},0.05)`;
      g.fillRect(U(r, 0, W), U(r, 0, H), U(r, 3, 9), 2);
    }
    g.fillStyle = 'rgba(150,110,30,0.14)';
    g.fillRect(0, 0, W, H);
    const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(30,15,0,0.45)');
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
  });

/** La Gioconda de Leonardo (dominio público) en caricatura, con el estilo del reparto (toon.ts) */
export const MONALISA = () => ctex(hayFotoMonaLisa() ? 'monalisaFoto' : 'monalisaToon', 720, 1040, (g) => g.drawImage(lienzoMonaLisa(), 0, 0));

/** cuadro con marco dorado tallado (moldura con filo oscuro) colgado de una pared */
function lienzo(R: THREE.Object3D, x: number, y: number, z: number, yaw: number, w: number, h: number, tex: THREE.Texture, key: string, marco = 0.13) {
  const G = new THREE.Group();
  G.position.set(x, y, z);
  G.rotation.y = yaw;
  const oro = col('#cfa244');
  const sombra = col('#7a5a1e');
  const t = marco;
  for (const [mw, mh, mx, my] of [[w + 2 * t, t, 0, h / 2 + t / 2], [w + 2 * t, t, 0, -h / 2 - t / 2], [t, h, -w / 2 - t / 2, 0], [t, h, w / 2 + t / 2, 0]] as const) {
    const m = mesh(new THREE.BoxGeometry(mw, mh, 0.09), oro);
    m.position.set(mx, my, 0.045);
    G.add(m);
  }
  const filo = mesh(new THREE.BoxGeometry(w + 0.05, h + 0.05, 0.03), sombra, false);
  filo.position.z = 0.015;
  G.add(filo);
  const tela = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lam('lienzo_' + key, () => ({ map: tex })));
  tela.position.z = 0.032;
  tela.receiveShadow = true;
  G.add(tela);
  R.add(G);
  return G;
}

export function museo(M: Mundo, v: number, noche: boolean) {
  const R = M.root;
  const conCuadro = v % 2 === 0;
  const puertaAbierta = (v >> 1) % 2 === 1;
  const W = 15;
  const H = 7.6;
  const zb = -3.6; // pared del fondo, cerca detrás de los personajes (los cuadros llenan el fondo)
  const zf = 12;
  const D = zf - zb;
  const zc = (zb + zf) / 2;
  const ZOC = 0.95;
  const oro = col('#d4aa4a');
  // suelo
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), lam('parquetMuseoM', () => {
    const t = PARQUET().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(W / 3.2, D / 3.2);
    t.needsUpdate = true;
    return { map: t };
  }));
  fl.position.set(0, 0, zc);
  fl.receiveShadow = true;
  R.add(fl);
  // paredes: zócalo de madera y damasco rojo oscuro hasta la cornisa
  const rep = (tex: THREE.Texture, rx: number, ry: number) => {
    const t = tex.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
    return t;
  };
  const dam = (w: number) => lam('damMuseo' + w, () => ({ map: rep(DAMASCO('#6e1a1e', '#84302c'), w / 1.6, (H - ZOC) / 1.6) }));
  const boi = (w: number) => lam('boiMuseo' + w, () => ({ map: rep(BOISERIE('#4e2c18', '#b8903e'), w / 2.2, 1) }));
  const muro = (w: number, x: number, z: number, yaw: number) => {
    for (const [m, h0, h1] of [[boi(w), 0, ZOC], [dam(w), ZOC, H]] as const) {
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
  muro(W, 0, zf, Math.PI);
  // molduras doradas: tapa del zócalo, rodapié, varilla de colgar y cornisa
  for (const [y, hgt, d] of [[ZOC, 0.08, 0.08], [0.05, 0.1, 0.07], [H - 0.95, 0.06, 0.06], [H - 0.5, 0.5, 0.34]] as const) {
    caja(R, W, hgt, d, oro, 0, y, zb + d / 2);
    caja(R, d, hgt, D, oro, -W / 2 + d / 2, y, zc);
    caja(R, d, hgt, D, oro, W / 2 - d / 2, y, zc);
  }
  // techo con casetones y la gran claraboya
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), lam('techoMuseo', () => ({ map: rep(CASETONES('#e8dcc0', '#f4ead6', '#c9a046'), W / 2.4, D / 2.4) })));
  techo.position.set(0, H, zc);
  R.add(techo);
  const vidrio = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: CLARABOYA(noche), fog: false }));
  vidrio.position.set(0, H - 0.02, 2.2);
  R.add(vidrio);
  caja(R, 9.3, 0.2, 0.3, oro, 0, H - 0.2, 2.2 - 4.6);
  caja(R, 9.3, 0.2, 0.3, oro, 0, H - 0.2, 2.2 + 4.6);
  // luz de la claraboya: rayos que bajan sobre la pared del fondo y un halo grande
  const tono = noche ? '#8aa6ff' : '#fff2d2';
  if (!noche) {
    for (const [rx, k] of [[-3.2, 0.12], [0.6, 0.15], [3.8, 0.1]] as const) rayo(R, rx, H - 2.8, zb + 1.6, 2.2, 5.6, '#fff0c8', k, -0.35, 0.15);
  } else {
    rayo(R, -0.8, H - 2.8, zb + 1.8, 3.0, 5.6, '#7a96ff', 0.08, -0.35, 0.1);
  }
  halo(R, 0, H - 0.6, 2.2, tono, 7, noche ? 0.35 : 0.5);
  halo(R, -1.4, 3.2, zb + 0.3, tono, 4.5, noche ? 0.18 : 0.22);

  // ---- pared del fondo: cuadros de suelo a techo y la Mona Lisa pequeña entre ellos ----
  const MX = -1.4;
  const MY = 1.75;
  const MW = 0.62;
  const MH = 0.9;
  const P = (e: Estilo, w: number, h: number) => PINTURA(e, 256, Math.round((256 * h) / w));
  const fondo: [number, number, number, number, Estilo][] = [
    [MX, 4.0, 2.5, 2.3, 'historia'],
    [-3.75, 2.45, 1.6, 2.3, 'madona'],
    [0.85, 2.35, 1.3, 1.9, 'retrato'],
    [3.25, 2.55, 2.1, 2.7, 'barco'],
    [-6.0, 2.1, 1.7, 1.9, 'paisaje'],
    [-6.0, 4.6, 1.7, 1.7, 'bodegon'],
    [-3.75, 5.1, 1.6, 1.5, 'retrato2'],
    [0.85, 4.75, 1.3, 1.6, 'paisaje'],
    [3.25, 5.3, 2.1, 1.5, 'historia'],
    [5.3, 3.9, 1.1, 1.3, 'retrato2'],
    [5.3, 5.6, 1.1, 1.0, 'bodegon'],
    [6.75, 2.0, 0.8, 1.1, 'retrato'],
    [6.75, 4.0, 0.8, 1.6, 'madona'],
    [-1.4, 6.05, 1.4, 0.9, 'paisaje'],
  ];
  fondo.forEach(([x, y, w, h, e], i) => lienzo(R, x, y, zb + 0.01, 0, w, h, P(e, w, h), `f${i}_${e}`, w > 1.8 ? 0.16 : 0.12));
  // los cuatro ganchos de hierro (siguen ahí cuando el cuadro ya no está)
  const hierro = col('#1e1a18');
  const ganchos = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sy]) => [MX + sx * (MW / 2 + 0.04), MY + sy * (MH / 2 - 0.08)]);
  for (const [gx, gy] of ganchos) {
    const gch = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 8).rotateX(Math.PI / 2), hierro, false);
    gch.position.set(gx, gy, zb + 0.07);
    R.add(gch);
    const punta = mesh(new THREE.BoxGeometry(0.03, 0.05, 0.03), hierro, false);
    punta.position.set(gx, gy + 0.03, zb + 0.12);
    R.add(punta);
  }
  if (conCuadro) {
    lienzo(R, MX, MY, zb + 0.05, 0, MW, MH, MONALISA(), 'monalisa', 0.09);
  } else {
    // marca más clara donde colgaba (el damasco no se descoloró detrás del cuadro)
    const marca = new THREE.Mesh(new THREE.PlaneGeometry(MW + 0.2, MH + 0.2), new THREE.MeshLambertMaterial({ color: '#b04a44', transparent: true, opacity: 0.55 }));
    marca.position.set(MX, MY, zb + 0.012);
    R.add(marca);
  }
  // cartela de latón debajo
  caja(R, 0.34, 0.1, 0.02, oro, MX, MY - MH / 2 - 0.32, zb + 0.01);

  // ---- puerta del almacén (el escondite del ladrón) en el fondo a la derecha ----
  const PX = 5.3;
  const PW = 1.0;
  const PH = 2.3;
  const madera = col('#5e3a20');
  const madera2 = col('#7a4e2c');
  for (const [w, h, x, y] of [[PW + 0.24, 0.14, PX, PH + 0.07], [0.12, PH, PX - PW / 2 - 0.06, PH / 2], [0.12, PH, PX + PW / 2 + 0.06, PH / 2]] as const) caja(R, w, h, 0.12, oro, x, y - h / 2, zb + 0.06);
  const hueco = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshBasicMaterial({ color: '#0a0705' }));
  hueco.position.set(PX, PH / 2, zb + 0.008);
  R.add(hueco);
  const bis = new THREE.Group();
  bis.position.set(PX - PW / 2, 0, zb + 0.02);
  bis.rotation.y = puertaAbierta ? 0.55 : 0;
  R.add(bis);
  caja(bis, PW, PH - 0.02, 0.05, madera, PW / 2, 0.01, 0.025);
  for (const py of [0.25, 1.3]) {
    caja(bis, PW - 0.26, 0.85, 0.02, madera2, PW / 2, py, 0.06);
  }
  const pomo = mesh(new THREE.SphereGeometry(0.04, 10, 8), oro);
  pomo.position.set(PW - 0.12, 1.05, 0.1);
  bis.add(pomo);
  if (puertaAbierta) halo(R, PX - 0.1, 1.2, zb + 0.4, noche ? '#ffb860' : '#ffe0a0', 1.4, 0.3);

  // ---- paredes laterales: más cuadros ----
  for (const sx of [-1, 1]) {
    const xw = sx * (W / 2 - 0.01);
    const yaw = -sx * (Math.PI / 2);
    const lado: [number, number, number, number, Estilo][] = [
      [-1.6, 2.6, 2.2, 2.8, sx < 0 ? 'historia' : 'madona'],
      [1.6, 2.3, 1.6, 2.0, sx < 0 ? 'retrato' : 'barco'],
      [4.4, 2.7, 2.6, 2.9, sx < 0 ? 'barco' : 'historia'],
      [-1.6, 5.4, 1.8, 1.6, 'paisaje'],
      [1.6, 4.9, 1.6, 1.8, sx < 0 ? 'madona' : 'retrato2'],
      [4.4, 5.7, 2.2, 1.3, 'bodegon'],
      [7.4, 2.4, 1.8, 2.2, 'retrato2'],
    ];
    lado.forEach(([z, y, w, h, e], i) => lienzo(R, xw, y, z, yaw, w, h, P(e, w, h), `l${sx}_${i}_${e}`, 0.14));
  }
  // banquetas de terciopelo rojo en el centro de la sala (de cara a los cuadros)
  const terc = lam('bancoMuseo', () => ({ map: TERCIOPELO2(140, 26, 32) }));
  for (const sx of [-1, 1]) {
    const bx = sx * 4.6;
    caja(R, 0.7, 0.18, 2.6, terc, bx, 0.36, 2.0);
    caja(R, 0.74, 0.04, 2.64, oro, bx, 0.34, 2.0);
    for (const [lx, lz] of [[-0.28, -1.2], [0.28, -1.2], [-0.28, 1.2], [0.28, 1.2]]) {
      const l = mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.36, 8), oro);
      l.position.set(bx + lx, 0.18, 2.0 + lz);
      R.add(l);
    }
  }
  // de noche: un farol de gas junto a la puerta (la única luz cálida)
  if (noche) {
    const farol = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), glow('#ffc870'));
    farol.position.set(PX + 0.95, 2.3, zb + 0.25);
    R.add(farol);
    caja(R, 0.04, 0.3, 0.2, oro, PX + 0.95, 2.05, zb + 0.1);
    halo(R, PX + 0.95, 2.3, zb + 0.3, '#ffb85a', 2.4, 0.7);
  }
  for (const o of R.children) if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.type === 'PlaneGeometry') o.castShadow = false;
}

/** vista nocturna de París por la ventana: tejados de zinc, chimeneas y ventanas encendidas */
const TEJADOS = (noche: boolean) =>
  ctex('tejados' + noche, 512, 384, (g, r) => {
    const gr = g.createLinearGradient(0, 0, 0, 384);
    gr.addColorStop(0, noche ? '#0e1834' : '#8fb8e8');
    gr.addColorStop(1, noche ? '#2a3a6a' : '#e4eef8');
    g.fillStyle = gr;
    g.fillRect(0, 0, 512, 384);
    if (noche) {
      g.fillStyle = '#f4f0d8';
      g.beginPath();
      g.arc(400, 70, 26, 0, TAU);
      g.fill();
      for (let i = 0; i < 40; i++) g.fillRect(U(r, 0, 512), U(r, 0, 180), 2, 2);
    }
    for (let k = 0; k < 7; k++) {
      const x = k * 80 - 20 + U(r, -10, 10);
      const y = 200 + U(r, -30, 40);
      g.fillStyle = noche ? '#1a2240' : '#6a7a92';
      g.fillRect(x, y, 90, 384 - y);
      g.beginPath();
      g.moveTo(x - 6, y);
      g.lineTo(x + 45, y - 34);
      g.lineTo(x + 96, y);
      g.fill();
      g.fillRect(x + 60, y - 50, 12, 30);
      for (let j = 0; j < 4; j++) {
        g.fillStyle = noche ? (r() < 0.6 ? '#ffd27a' : '#2a3050') : '#c8d4e4';
        g.fillRect(x + 12 + (j % 2) * 40, y + 30 + Math.floor(j / 2) * 60, 18, 26);
      }
    }
  });

/** El cuarto del ladrón (París, 1911): cama de hierro, mesa con quinqué, ventana a los tejados y el baúl con la
 *  tapa entreabierta… y la Mona Lisa asomando (la policía estuvo aquí y no lo abrió). */
export function buhardilla(M: Mundo, v: number, noche: boolean) {
  const R = M.root;
  const W = 10;
  const H = 3.6;
  const zb = -3.2;
  const zf = 9;
  const D = zf - zb;
  const zc = (zb + zf) / 2;
  const tablas = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), lam('tablasBuhardilla', () => {
    const t = PARQUET().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(W / 4, D / 4);
    t.needsUpdate = true;
    return { map: t, color: '#b89a80' };
  }));
  tablas.position.set(0, 0, zc);
  tablas.receiveShadow = true;
  R.add(tablas);
  const papel = lam('papelBuhardilla', () => {
    const t = DAMASCO('#7e6a48', '#93805a').clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(W / 1.4, H / 1.4);
    t.needsUpdate = true;
    return { map: t, side: THREE.DoubleSide };
  });
  const muro = (w: number, x: number, z: number, yaw: number) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, H), papel);
    p.position.set(x, H / 2, z);
    p.rotation.y = yaw;
    p.receiveShadow = true;
    R.add(p);
  };
  muro(W, 0, zb, 0);
  muro(D, -W / 2, zc, Math.PI / 2);
  muro(D, W / 2, zc, -Math.PI / 2);
  muro(W, 0, zf, Math.PI);
  const madera = col('#5a3a22');
  caja(R, W, 0.16, 0.05, madera, 0, 0, zb + 0.03);
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), col('#d8ccb4'));
  techo.position.set(0, H, zc);
  R.add(techo);
  // ventana a los tejados
  const vista = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.2), new THREE.MeshBasicMaterial({ map: TEJADOS(noche), fog: false }));
  vista.position.set(-1.0, 2.0, zb + 0.01);
  R.add(vista);
  for (const [w, h, x, y] of [[1.7, 0.1, -1.0, 2.62], [1.7, 0.12, -1.0, 1.38], [0.1, 1.3, -1.82, 2.0], [0.1, 1.3, -0.18, 2.0], [0.06, 1.2, -1.0, 2.0], [1.5, 0.05, -1.0, 2.0]] as const) {
    const m = mesh(new THREE.BoxGeometry(w, h, 0.1), col('#e8e0d0'));
    m.position.set(x, y, zb + 0.05);
    R.add(m);
  }
  halo(R, -1.0, 2.0, zb + 0.2, noche ? '#7a90d8' : '#fff0d0', 2.2, noche ? 0.3 : 0.4);
  // cama de hierro con colcha roja
  const hierro = col('#2a2a30');
  const BX = -3.2;
  const BZ = -1.9;
  caja(R, 1.1, 0.3, 2.0, col('#f0ead8'), BX, 0.42, BZ);
  caja(R, 1.14, 0.08, 1.4, lam('colcha', () => ({ map: TERCIOPELO2(150, 40, 40) })), BX, 0.72, BZ + 0.3);
  caja(R, 0.7, 0.14, 0.4, col('#f8f4ea'), BX, 0.72, BZ - 0.72);
  for (const [dz, hgt] of [[-1.0, 1.15], [1.0, 0.85]] as const) {
    for (const sx of [-0.55, 0.55]) {
      const p = mesh(new THREE.CylinderGeometry(0.03, 0.03, hgt, 8), hierro);
      p.position.set(BX + sx, hgt / 2, BZ + dz);
      R.add(p);
    }
    const barra = mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8).rotateZ(Math.PI / 2), hierro);
    barra.position.set(BX, hgt - 0.03, BZ + dz);
    R.add(barra);
    for (let k = 0; k < 5; k++) {
      const b = mesh(new THREE.CylinderGeometry(0.012, 0.012, hgt - 0.45, 6), hierro, false);
      b.position.set(BX - 0.4 + k * 0.2, 0.45 + (hgt - 0.45) / 2, BZ + dz);
      R.add(b);
    }
  }
  // mesa con quinqué y una silla
  const TX = 3.0;
  const TZ = -2.4;
  caja(R, 1.1, 0.05, 0.7, col('#7a4e2c'), TX, 0.74, TZ);
  for (const [sx, sz] of [[-0.48, -0.28], [0.48, -0.28], [-0.48, 0.28], [0.48, 0.28]]) caja(R, 0.05, 0.74, 0.05, madera, TX + sx, 0, TZ + sz);
  const base = mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.14, 12), col('#b08a3a'));
  base.position.set(TX - 0.25, 0.86, TZ);
  const tubo = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.2, 12), glow('#ffd890'));
  tubo.position.set(TX - 0.25, 1.03, TZ);
  R.add(base, tubo);
  halo(R, TX - 0.25, 1.05, TZ + 0.1, '#ffb860', 2.2, noche ? 0.85 : 0.4);
  caja(R, 0.45, 0.05, 0.45, madera, TX + 0.2, 0.46, TZ + 0.6);
  caja(R, 0.45, 0.6, 0.05, madera, TX + 0.2, 0.48, TZ + 0.82);
  // el baúl: madera con flejes de hierro, cerradura de latón; la tapa entreabierta deja ver el marco dorado y la cara
  const KX = 1.25;
  const KZ = -1.6;
  const KW = 1.1;
  const KH = 0.55;
  const KD = 0.62;
  const baul = col('#6e4424');
  const fleje = col('#2e2a28');
  const laton = col('#d4aa4a');
  const G = new THREE.Group();
  G.position.set(KX, 0, KZ);
  G.rotation.y = -0.25;
  R.add(G);
  caja(G, KW, 0.04, KD, baul, 0, 0.02, 0);
  caja(G, KW, KH, 0.04, baul, 0, 0.02, KD / 2 - 0.02);
  caja(G, KW, KH, 0.04, baul, 0, 0.02, -KD / 2 + 0.02);
  for (const s of [-1, 1]) caja(G, 0.04, KH, KD, baul, s * (KW / 2 - 0.02), 0.02, 0);
  for (const fx of [-0.36, 0.36]) caja(G, 0.07, KH + 0.01, KD + 0.02, fleje, fx, 0.02, 0);
  caja(G, KW + 0.02, 0.05, KD + 0.02, fleje, 0, KH - 0.03, 0);
  caja(G, 0.12, 0.12, 0.02, laton, 0, KH - 0.16, KD / 2 + 0.01);
  // tapa abatida hacia atrás desde la bisagra
  const bis = new THREE.Group();
  bis.position.set(0, KH + 0.02, -KD / 2);
  bis.rotation.x = -1.95;
  G.add(bis);
  caja(bis, KW, 0.05, KD, baul, 0, 0, KD / 2);
  for (const fx of [-0.36, 0.36]) caja(bis, 0.07, 0.06, KD + 0.01, fleje, fx, 0, KD / 2);
  // la Mona Lisa dentro, inclinada contra la pared del fondo del baúl: la cara asoma por encima del borde
  const cuadro = lienzo(G, 0.05, KH + 0.05, -0.12, 0, 0.42, 0.6, MONALISA(), 'monalisaBaul', 0.06);
  cuadro.rotation.x = -0.32;
  halo(G, 0.05, KH + 0.15, 0.05, '#ffd27a', 1.1, 0.55);
  // ropa revuelta encima (lo que «tapa» el cuadro)
  caja(G, 0.5, 0.08, 0.3, col('#e8e0cc'), -0.28, KH - 0.06, 0.12, 0.3);
  void v;
  for (const o of R.children) if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.type === 'PlaneGeometry') o.castShadow = false;
}
