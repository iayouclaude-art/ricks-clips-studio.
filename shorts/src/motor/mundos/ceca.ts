// Las monedas (vídeo «Why Coins Have Ridges», Londres, 1690s): la sala de gremio con una mesa de trabajo delante.
// Variante % 3 = lo que hay en la mesa: 0 la mesa del limador (monedas viejas recortadas, tijeras, virutas de plata y
// un lingote) · 1 la ceca (pilas de monedas nuevas con el canto estriado, balanza y saco) · 2 la explicación (una
// moneda grande de muestra con el canto estriado y otra limada, de pie, girando despacio).
// Aparte, `mesaPizza`: la pizza mordida; `mesaMuestra(M, x, z, 'cobre')`: hoy, una moneda estriada y otra lisa.
// Y `mesaPizza`: la mesa con una pizza a la que le falta un mordisco (la comparación del guion).
import * as THREE from 'three';
import { Mundo } from './base';
import { ctex } from '../skill/paint';
import { caja, col, glow, halo, hh, lam, mesh } from './kit';
import { salaGremio } from './medieval';

const TAU = Math.PI * 2;

/** cara de la moneda: corona en el centro, leyenda en latín alrededor, gráfila de puntos y anillo */
const CARA = () =>
  ctex('caraMoneda', 512, 512, (g) => {
    const C = 256;
    g.fillStyle = '#d4d7dd';
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = '#8a8e98';
    g.lineWidth = 18;
    g.beginPath();
    g.arc(C, C, 232, 0, TAU);
    g.stroke();
    g.fillStyle = '#8a8e98';
    for (let k = 0; k < 64; k++) {
      const a = (k / 64) * TAU;
      g.beginPath();
      g.arc(C + Math.cos(a) * 160, C + Math.sin(a) * 160, 5, 0, TAU);
      g.fill();
    }
    // leyenda en arco: GVLIELMVS III DEI GRA
    g.fillStyle = '#6f737d';
    g.font = 'bold 40px serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const txt = 'GVLIELMVS · III · DEI · GRA · ';
    for (let i = 0; i < txt.length; i++) {
      const a = -Math.PI / 2 + ((i - txt.length / 2) / txt.length) * TAU * 0.98;
      g.save();
      g.translate(C + Math.cos(a) * 195, C + Math.sin(a) * 195);
      g.rotate(a + Math.PI / 2);
      g.fillText(txt[i], 0, 0);
      g.restore();
    }
    // corona: aro, cinco puntas con perlas y cruz en medio
    g.fillStyle = '#9a9ea8';
    g.strokeStyle = '#6f737d';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(C - 95, C + 60);
    g.lineTo(C - 105, C - 40);
    g.lineTo(C - 55, C + 5);
    g.lineTo(C - 28, C - 70);
    g.lineTo(C, C - 5);
    g.lineTo(C + 28, C - 70);
    g.lineTo(C + 55, C + 5);
    g.lineTo(C + 105, C - 40);
    g.lineTo(C + 95, C + 60);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillRect(C - 100, C + 52, 200, 34);
    g.strokeRect(C - 100, C + 52, 200, 34);
    for (const [px, py] of [[-105, -40], [-28, -70], [28, -70], [105, -40]]) {
      g.beginPath();
      g.arc(C + px, C + py - 8, 13, 0, TAU);
      g.fill();
      g.stroke();
    }
    g.fillRect(C - 8, C - 120, 16, 60);
    g.fillRect(C - 26, C - 102, 52, 16);
    for (const dx of [-60, 0, 60]) {
      g.fillStyle = '#c4c7cf';
      g.beginPath();
      g.arc(C + dx, C + 69, 9, 0, TAU);
      g.fill();
    }
    // brillo
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 10;
    g.beginPath();
    g.arc(C, C, 214, Math.PI * 1.08, Math.PI * 1.42);
    g.stroke();
  });

/** canto estriado: rayas verticales claras y oscuras */
const CANTO_ESTRIADO = () =>
  ctex('cantoEstriado', 512, 32, (g) => {
    g.fillStyle = '#b9bcc4';
    g.fillRect(0, 0, 512, 32);
    for (let k = 0; k < 128; k++) {
      g.fillStyle = k % 2 ? '#5e626c' : '#eceef2';
      g.fillRect(k * 4, 0, 2, 32);
    }
  });

/** canto liso y gastado, con arañazos */
const CANTO_LISO = () =>
  ctex('cantoLiso', 256, 32, (g, r) => {
    g.fillStyle = '#aeb2ba';
    g.fillRect(0, 0, 256, 32);
    for (let k = 0; k < 40; k++) {
      g.fillStyle = `rgba(80,84,92,${0.2 + r() * 0.3})`;
      g.fillRect(r() * 256, r() * 32, 2 + r() * 10, 1);
    }
  });

const PIZZA = () =>
  ctex('pizzaMordida', 256, 256, (g, r) => {
    g.clearRect(0, 0, 256, 256);
    g.fillStyle = '#e0a040';
    g.beginPath();
    g.arc(128, 128, 126, 0, TAU);
    g.fill();
    g.fillStyle = '#c8402a';
    g.beginPath();
    g.arc(128, 128, 112, 0, TAU);
    g.fill();
    for (let k = 0; k < 26; k++) {
      g.fillStyle = r() < 0.5 ? '#f6e6a8' : '#f2d886';
      g.beginPath();
      g.ellipse(128 + (r() - 0.5) * 170, 128 + (r() - 0.5) * 170, 14 + r() * 16, 10 + r() * 12, r() * 3, 0, TAU);
      g.fill();
    }
    for (const [px, py] of [[90, 80], [160, 70], [70, 150], [128, 128], [180, 150], [110, 190], [165, 205]]) {
      g.fillStyle = '#9a2420';
      g.beginPath();
      g.arc(px, py, 15, 0, TAU);
      g.fill();
      g.fillStyle = '#b8372c';
      g.beginPath();
      g.arc(px - 3, py - 3, 9, 0, TAU);
      g.fill();
    }
    // el mordisco: tres arcos que se comen el borde de la derecha
    g.globalCompositeOperation = 'destination-out';
    for (const [bx, by, br] of [[250, 104, 30], [258, 132, 30], [250, 160, 30]]) {
      g.beginPath();
      g.arc(bx, by, br, 0, TAU);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  });

/** moneda nueva (estriada) o vieja (canto liso), tumbada; `rot` gira la moneda entera */
export function moneda(R: THREE.Object3D, x: number, y: number, z: number, rad: number, grosor: number, estriada: boolean, rot: [number, number, number] = [0, 0, 0]) {
  const canto = estriada ? lam('cantoEstriadoM', () => ({ map: CANTO_ESTRIADO() })) : lam('cantoLisoM', () => ({ map: CANTO_LISO() }));
  const cara = lam('caraMonedaM', () => ({ map: CARA() }));
  const m = mesh(new THREE.CylinderGeometry(rad, rad, grosor, 56), [canto, cara, cara], false);
  m.position.set(x, y + grosor / 2, z);
  m.rotation.set(rot[0], rot[1], rot[2]);
  R.add(m);
  return m;
}

/** moneda moderna de cobre con el canto liso, tumbada */
export function monedaCobre(R: THREE.Object3D, x: number, y: number, z: number, rad: number, grosor: number, rot: [number, number, number] = [0, 0, 0]) {
  const canto = lam('cantoCobreM', () => ({ map: CANTO_LISO(), color: '#e8a070' }));
  const cara = lam('caraCobreM', () => ({ map: CARA(), color: '#e8a070' }));
  const m = mesh(new THREE.CylinderGeometry(rad, rad, grosor, 56), [canto, cara, cara], false);
  m.position.set(x, y + grosor / 2, z);
  m.rotation.set(rot[0], rot[1], rot[2]);
  R.add(m);
  return m;
}

/** moneda limada: contorno irregular con dos mordiscos, de pie o tumbada */
export function monedaLimada(R: THREE.Object3D, x: number, y: number, z: number, rad: number, grosor: number, seed: number, rot: [number, number, number] = [0, 0, 0]) {
  const s = new THREE.Shape();
  const n = 48;
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * TAU;
    let rr = rad * (0.9 + 0.07 * hh(k, seed));
    const d1 = Math.abs(((a - 0.6 - seed) % TAU + TAU) % TAU - Math.PI);
    if (d1 > Math.PI - 0.45) rr *= 0.8;
    const d2 = Math.abs(((a - 3.4 - seed) % TAU + TAU) % TAU - Math.PI);
    if (d2 > Math.PI - 0.3) rr *= 0.86;
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (k === 0) s.moveTo(px, py);
    else s.lineTo(px, py);
  }
  const geo = new THREE.ExtrudeGeometry(s, { depth: grosor, bevelEnabled: false, curveSegments: 4 });
  geo.translate(0, 0, -grosor / 2);
  geo.rotateX(-Math.PI / 2);
  const m = mesh(geo, [lam('caraLimada', () => ({ color: '#c4c7ce' })), lam('cantoLimado', () => ({ color: '#868a94' }))], false);
  m.position.set(x, y + grosor / 2, z);
  m.rotation.set(rot[0], rot[1], rot[2]);
  R.add(m);
  return m;
}

function mesaTrabajo(R: THREE.Object3D, x: number, z: number) {
  const madera = col('#8a5a34');
  caja(R, 1.5, 0.06, 0.8, madera, x, 0.74, z);
  for (const sx of [-0.66, 0.66]) for (const sz of [-0.32, 0.32]) caja(R, 0.07, 0.74, 0.07, col('#5a3a22'), x + sx, 0, z + sz);
  return 0.8;
}

function tijeras(R: THREE.Object3D, x: number, y: number, z: number, yaw: number) {
  const G = new THREE.Group();
  G.position.set(x, y, z);
  G.rotation.y = yaw;
  R.add(G);
  const hierro = col('#4a4c54');
  for (const s of [-1, 1]) {
    const hoja = mesh(new THREE.BoxGeometry(0.22, 0.008, 0.022), col('#b8bcc6'), false);
    hoja.position.set(0.1, 0.006, 0);
    hoja.rotation.y = s * 0.18;
    const mango = mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 14), hierro, false);
    mango.rotation.x = Math.PI / 2;
    mango.position.set(-0.05, 0.006, s * 0.035);
    G.add(hoja, mango);
  }
}

/** la mesa del limador: monedas viejas limadas, tijeras, virutas de plata, lingote y vela */
function mesaLimador(R: THREE.Object3D, x: number, z: number) {
  const y = mesaTrabajo(R, x, z);
  for (let k = 0; k < 9; k++) monedaLimada(R, x - 0.56 + (k % 3) * 0.2, y, z - 0.2 + Math.floor(k / 3) * 0.2, 0.085, 0.016, k + 1, [0, hh(k, 4) * 3, 0]);
  tijeras(R, x + 0.02, y + 0.005, z + 0.2, -0.4);
  // montón de virutas de plata
  const viruta = col('#dfe2e8');
  for (let k = 0; k < 110; k++) {
    const a = hh(k, 1) * TAU;
    const rr = Math.sqrt(hh(k, 2)) * 0.15;
    const v = mesh(new THREE.BoxGeometry(0.03 + hh(k, 3) * 0.03, 0.009, 0.009), viruta, false);
    v.position.set(x + 0.3 + Math.cos(a) * rr, y + 0.005 + (0.15 - rr) * 0.3 * hh(k, 5), z + 0.08 + Math.sin(a) * rr);
    v.rotation.y = hh(k, 6) * 3;
    R.add(v);
  }
  // lingote de plata y vela
  const lingote = mesh(new THREE.BoxGeometry(0.3, 0.09, 0.13), lam('lingote', () => ({ color: '#e4e7ec' })), false);
  lingote.position.set(x + 0.52, y + 0.045, z - 0.22);
  lingote.rotation.y = 0.3;
  R.add(lingote);
  const vela = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 8), col('#f4ecd8'), false);
  vela.position.set(x - 0.68, y + 0.08, z - 0.33);
  const llama = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.07, 6), glow('#ffd070'));
  llama.position.set(x - 0.68, y + 0.2, z - 0.33);
  R.add(vela, llama);
  halo(R, x - 0.68, y + 0.21, z - 0.3, '#ffc060', 0.9, 0.7);
}

/** la ceca: pilas de monedas nuevas, balanza y saco */
function mesaCeca(R: THREE.Object3D, x: number, z: number) {
  const y = mesaTrabajo(R, x, z);
  for (let p = 0; p < 6; p++) {
    const px = x - 0.56 + (p % 3) * 0.2;
    const pz = z - 0.16 + Math.floor(p / 3) * 0.24;
    const alto = 4 + Math.floor(hh(p, 7) * 6);
    for (let k = 0; k < alto; k++) moneda(R, px + (hh(k + p * 9, 8) - 0.5) * 0.01, y + k * 0.017, pz, 0.08, 0.016, true);
  }
  // balanza: pie, cruz y dos platillos
  const laton = col('#c9a04a');
  const pie = mesh(new THREE.CylinderGeometry(0.012, 0.05, 0.42, 8), laton, false);
  pie.position.set(x + 0.35, y + 0.21, z - 0.05);
  const cruz = mesh(new THREE.BoxGeometry(0.46, 0.016, 0.016), laton, false);
  cruz.position.set(x + 0.35, y + 0.42, z - 0.05);
  R.add(pie, cruz);
  for (const s of [-1, 1]) {
    const plato = mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.02, 16), laton, false);
    plato.position.set(x + 0.35 + s * 0.21, y + 0.2, z - 0.05);
    R.add(plato);
    for (const dz of [-0.05, 0.05]) caja(R, 0.004, 0.22, 0.004, laton, x + 0.35 + s * 0.21, y + 0.2, z - 0.05 + dz);
  }
  moneda(R, x + 0.14, y + 0.21, z - 0.05, 0.05, 0.012, true);
  // saco de monedas
  const saco = mesh(new THREE.SphereGeometry(0.13, 12, 10), col('#9a7a4a'), false);
  saco.scale.set(1, 0.85, 1);
  saco.position.set(x + 0.6, y + 0.11, z + 0.15);
  R.add(saco);
}

/** la explicación: moneda grande estriada y otra limada, de pie sobre peanas, girando despacio */
export function mesaMuestra(M: Mundo, x: number, z: number, segunda: 'limada' | 'cobre' = 'limada') {
  const R = M.root;
  const y = mesaTrabajo(R, x, z);
  const rad = 0.26;
  for (const [dx, estriada] of [[-0.33, true], [0.36, false]] as const) {
    caja(R, 0.22, 0.05, 0.12, col('#5a3a22'), x + dx, y, z);
    const G = new THREE.Group();
    G.position.set(x + dx, y + 0.05 + rad, z);
    R.add(G);
    const m = estriada ? moneda(G, 0, -0.025, 0, rad, 0.05, true, [Math.PI / 2, 0, 0]) : segunda === 'cobre' ? monedaCobre(G, 0, -0.025, 0, rad * 0.9, 0.05, [Math.PI / 2, 0, 0]) : monedaLimada(G, 0, -0.025, 0, rad, 0.05, 2, [Math.PI / 2, 0, 0]);
    m.position.set(0, 0, 0);
    const fase = estriada ? 0 : 1.3;
    M.anim.push((t) => {
      G.rotation.y = 0.75 * Math.sin(t * 0.9 + fase);
    });
  }
  halo(R, x, y + 0.4, z + 0.3, '#fff2d0', 1.6, 0.25);
}

/** sala de gremio (taberna / ceca de Londres) con la mesa de trabajo en el centro */
export function salaCeca(M: Mundo, v: number, noche: boolean) {
  salaGremio(M, v, noche);
  const e = v % 3;
  if (e === 0) mesaLimador(M.root, 0, -0.95);
  else if (e === 1) mesaCeca(M.root, 0, -0.95);
  else mesaMuestra(M, 0, -0.95);
}

/** mesa de cocina con una pizza en su tabla a la que le falta un mordisco */
export function mesaPizza(R: THREE.Object3D, x: number, z: number) {
  const y = mesaTrabajo(R, x, z);
  const tabla = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.025, 40), col('#b07a46'), false);
  tabla.position.set(x, y + 0.0125, z);
  R.add(tabla);
  const top = new THREE.Mesh(
    new THREE.CircleGeometry(0.35, 48).rotateX(-Math.PI / 2),
    lam('pizzaTop', () => ({ map: PIZZA(), alphaTest: 0.5, transparent: false })),
  );
  top.position.set(x, y + 0.03, z);
  top.receiveShadow = true;
  R.add(top);
  // borde de la masa: un toro abierto justo donde está el mordisco (a la derecha, +x)
  const borde = mesh(new THREE.TorusGeometry(0.333, 0.03, 8, 56, TAU - 0.95), col('#e2a24a'), false);
  borde.rotation.x = -Math.PI / 2;
  borde.rotation.z = 0.475;
  borde.position.set(x, y + 0.035, z);
  R.add(borde);
  for (const [dx, dz] of [[0.16, -0.24], [-0.22, 0.2]]) {
    const vaso = mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.12, 12), lam('vasoPizza', () => ({ color: '#e8f0f6' })), false);
    vaso.position.set(x + dx * 2.3, y + 0.06, z + dz);
    R.add(vaso);
  }
}
