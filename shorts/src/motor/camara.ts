// Gramática de cámara de la skill (story.ts + reglas del 30 fps): llaves {f, pos, look, fov, glide}, deslizamientos
// simétricos smootherstep, la cámara nunca se queda quieta (acercamiento lento en las pausas) y sacudidas en los
// impactos que cambian de signo cada cuadro y se apagan en 7.
import type { ClaveCam, Inserto, Toma, V3 } from './tipos';

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
export const smoother = (x: number) => {
  const u = clamp01(x);
  return u * u * u * (u * (6 * u - 15) + 10);
};
/** arranca suave, llega a su máxima velocidad a 1/3 del tramo y frena largo. Medido en la referencia: los
 *  movimientos tienen su pico de velocidad entre el 20 y el 60 % del tramo, nunca en el primer cuadro (arrancar a
 *  tope en el cuadro 1 se ve a tirones). Velocidad 12u(1-u)², cero al principio y al final. */
export const salida = (x: number) => {
  const u = clamp01(x);
  return 1 - Math.pow(1 - u, 3) * (1 + 3 * u);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export interface CamFrame {
  /** punto de enfoque mientras un zoom de golpe va a un foco (el desenfoque sigue a la cara u objeto) */
  enfoque?: V3;
  pos: V3;
  look: V3;
  fov: number;
  /** giro de la cámara sobre su eje (rad), para las sacudidas */
  roll: number;
}

// ------------------------------------------------------------ límite de velocidad (medido en la referencia)
// La referencia mueve la imagen a ~14 px/cuadro en el pico de un movimiento (a 720p; ~21 a 1080p) y sus movimientos
// fuertes no pasan de ~37 a 1080p. El primer vídeo llegó a 95–115 px/cuadro (barridos con teleobjetivo de un primer
// plano a un plano general en 50 cuadros) y a 30 fps eso se ve a tirones. Cada tramo entre llaves se mide en
// pantalla (rejilla de puntos en el plano del sujeto, 1080x1920) y si pasa del límite: 1) se alarga hacia la llave
// siguiente sin acelerar el tramo siguiente; 2) si no basta, el tramo arranca con un corte ya cerca del destino y
// llega deslizándose al límite. Así la imagen final de cada llave (la que va con su palabra) no cambia.
/** px por cuadro (media de la rejilla a 1080x1920) */
export const VEL_MAX = 110; // con desenfoque de movimiento (motor.ts) ya no hay tirones: la referencia llega a 100–230
const H2 = 960;
const REJ: [number, number][] = [];
for (const x of [-400, 0, 400]) for (const y of [-720, -240, 240, 720]) REJ.push([x, y]);

type EstadoCam = { pos: V3; look: V3; fov: number };
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
function base(c: EstadoCam) {
  const fw = norm(sub(c.look, c.pos));
  const rt = norm([-fw[2], 0, fw[0]]);
  const up: V3 = [rt[1] * fw[2] - rt[2] * fw[1], rt[2] * fw[0] - rt[0] * fw[2], rt[0] * fw[1] - rt[1] * fw[0]];
  const fpx = H2 / Math.tan((c.fov * Math.PI) / 360);
  return { fw, rt, up, fpx, L: Math.max(0.5, Math.hypot(...sub(c.look, c.pos))) };
}
/** desplazamiento medio en pantalla (px a 1080x1920) del plano del sujeto entre dos estados de cámara */
export function velPantalla(a: EstadoCam, b: EstadoCam): number {
  const A = base(a);
  const B = base(b);
  let s = 0;
  let n = 0;
  for (const [x, y] of REJ) {
    const w: V3 = [0, 1, 2].map((j) => a.pos[j] + A.fw[j] * A.L + (A.rt[j] * x * A.L) / A.fpx + (A.up[j] * y * A.L) / A.fpx) as V3;
    const d = sub(w, b.pos);
    const z = dot(d, B.fw);
    if (z < 0.1) return 1e4;
    const bx = (dot(d, B.rt) / z) * B.fpx;
    const by = (dot(d, B.up) / z) * B.fpx;
    s += Math.hypot(bx - x, by - y);
    n++;
  }
  return s / n;
}
const curvaDe = (k: ClaveCam) => (k.curva === 'salida' ? salida : k.glide ? smoother : (u: number) => clamp01(u));
const mezcla = (a: EstadoCam, b: EstadoCam, t: number): EstadoCam => ({ pos: lerp3(a.pos, b.pos, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t) });
/** velocidad máxima de un tramo de llave a llave (cuadro a cuadro, con su curva) */
function velTramo(a: ClaveCam, b: ClaveCam): number {
  const dur = Math.max(1, b.f - a.f);
  const cv = curvaDe(b);
  let m = 0;
  let prev = mezcla(a, b, 0);
  for (let i = 1; i <= Math.ceil(dur); i++) {
    const cur = mezcla(a, b, cv(Math.min(1, i / dur)));
    m = Math.max(m, velPantalla(prev, cur));
    prev = cur;
  }
  return m;
}
const efectivas = new WeakMap<ClaveCam[], ClaveCam[]>();
/** llaves de la toma con el límite de velocidad aplicado (se calcula una vez por toma) */
export function clavesEfectivas(t: Toma): ClaveCam[] {
  const cache = efectivas.get(t.camara);
  if (cache) return cache;
  const k: ClaveCam[] = t.camara.map((c) => ({ ...c, pos: [...c.pos] as V3, look: [...c.look] as V3 }));
  for (let i = 1; i < k.length; i++) {
    let v = velTramo(k[i - 1], k[i]);
    if (v <= VEL_MAX) continue;
    // 1) alargar el tramo hacia la llave siguiente (o hasta el final de la toma), sin que el siguiente pase de 0,7 del límite
    const sig = k[i + 1];
    const tope = sig ? sig.f - 8 : t.b;
    const quiere = Math.min(tope, k[i - 1].f + Math.ceil(((k[i].f - k[i - 1].f) * v) / VEL_MAX));
    let mejor = k[i].f;
    for (let nf = quiere; nf > k[i].f; nf -= 2) {
      if (!sig || velTramo({ ...k[i], f: nf }, sig) <= VEL_MAX * 0.7) {
        mejor = nf;
        break;
      }
    }
    if (mejor > k[i].f) {
      k[i].f = mejor;
      v = velTramo(k[i - 1], k[i]);
    }
    if (v <= VEL_MAX) continue;
    // 2) corte: el tramo empieza ya cerca del destino (s = parte del camino que se recorre deslizando)
    let lo = 0;
    let hi = 1;
    for (let it = 0; it < 14; it++) {
      const s = (lo + hi) / 2;
      const ini = { ...k[i - 1], ...mezcla(k[i], k[i - 1], s) };
      if (velTramo(ini, k[i]) <= VEL_MAX) lo = s;
      else hi = s;
    }
    const ini = mezcla(k[i], k[i - 1], lo);
    if (k[i - 1].f <= t.a || i === 1) Object.assign(k[i - 1], ini);
    else {
      k.splice(i, 0, { f: k[i - 1].f + 0.5, ...ini });
      i++;
    }
  }
  efectivas.set(t.camara, k);
  return k;
}

/** multiplica la fuerza de los zooms de golpe de retoques.json */
export const ZOOM_K = 2.4;
/** tope del golpe: fov × (1 − 0,55) = ×2,2 de acercamiento (la referencia llega a +100…+140 %) */
const ZOOM_TOPE = 0.55;

/** zoom de golpe: dura lo necesario para no pasar de 6 %/cuadro. Antes 2,5 %: sin desenfoque de movimiento más
 *  rápido se veía a tirones; con el desenfoque (motor.ts) se puede golpear como la referencia (+43 % en 16 cuadros). */
function durZoom(kz: number): number {
  let d = 10;
  while (d < 40) {
    let m = 0;
    for (let i = 1; i <= d; i++) m = Math.max(m, (1 - kz * salida((i - 1) / d)) / (1 - kz * salida(i / d)) - 1);
    if (m <= 0.09) break;
    d += 2;
  }
  return d;
}

/** punto del mundo al que va un zoom de golpe: [x, y, z] o 'cara:<personaje>' (cabeza del actor en ese cuadro) */
function focoZoom(t: Toma, foco: V3 | string | undefined, f: number): V3 | null {
  if (!foco) return null;
  if (typeof foco !== 'string') return foco;
  const id = foco.startsWith('cara:') ? foco.slice(5) : foco;
  const a = t.actores.find((x) => x.personaje === id);
  if (!a) return null;
  const u = Math.min(1, Math.max(0, (f - t.a) / Math.max(1, t.b - t.a)));
  const x = a.hastaX != null ? lerp(a.x, a.hastaX, u) : a.x;
  const z = a.hastaZ != null ? lerp(a.z, a.hastaZ, u) : a.z;
  // la cara de un adulto (1,68 m, 3,5 cabezas) está a ~0,85 de su altura
  return [x, (a.alzado ?? 0) + 1.68 * (a.escala ?? 1) * 0.85, z];
}

/** Posición de cámara de una toma en un cuadro (fuera de [a, b) se mantiene la última llave, con el acercamiento lento) */
export function camAt(t: Toma, f: number): CamFrame {
  const ins = insertoEn(t, f);
  if (ins) return camInserto(ins, f);
  const k: ClaveCam[] = clavesEfectivas(t);
  let pos: V3;
  let look: V3;
  let fov: number;
  let giro = 0;
  if (!k.length) return { pos: [0, 1.6, 6], look: [0, 1.2, 0], fov: 40, roll: 0 };
  if (f <= k[0].f) {
    ({ pos, look, fov } = k[0]);
    giro = k[0].giro ?? 0;
  } else {
    let i = 1;
    while (i < k.length && f > k[i].f) i++;
    if (i >= k.length) {
      // después de la última llave: la cámara sigue acercándose despacio (nunca quieta)
      const l = k[k.length - 1];
      const creep = Math.min(0.12, (f - l.f) * 0.0015);
      ({ look, fov } = l);
      pos = lerp3(l.pos, l.look, creep);
      giro = l.giro ?? 0;
    } else {
      const u = (f - k[i - 1].f) / Math.max(1, k[i].f - k[i - 1].f);
      const tt = k[i].curva === 'salida' ? salida(u) : k[i].glide ? smoother(u) : u;
      pos = lerp3(k[i - 1].pos, k[i].pos, tt);
      look = lerp3(k[i - 1].look, k[i].look, tt);
      fov = lerp(k[i - 1].fov, k[i].fov, tt);
      giro = lerp(k[i - 1].giro ?? 0, k[i].giro ?? 0, tt);
    }
  }
  // zooms de golpe sobre palabras clave
  let enfoque: V3 | undefined;
  if (t.zooms?.length) {
    for (const z0 of t.zooms) {
      // golpes más fuertes que los guardados en retoques (la referencia: +40…+140 %), con tope para no salir de la cara
      const z = { ...z0, k: Math.min(ZOOM_TOPE, z0.k * ZOOM_K) };
      const d = durZoom(z.k);
      const ent = f < z.f ? 0 : salida((f - z.f) / d);
      const sal = z.hasta != null ? smoother((f - z.hasta) / Math.max(12, d)) : 0;
      fov *= 1 - z.k * ent * (1 - sal);
      // la cámara gira hacia el foco a la vez que se cierra: entra a la cara o al objeto, no al centro del cuadro
      const fp = focoZoom(t, z.foco, f);
      if (fp) {
        const w = ent * (1 - sal);
        look = lerp3(look, fp, w * 0.92);
        if (w > 0.001) enfoque = lerp3(enfoque ?? t.dof?.foco ?? look, fp, w);
      }
    }
  }
  // sacudidas como la referencia (lanza de v14): la imagen se desplaza ~4,5 px a 1080 y cambia de signo cada cuadro,
  // giro de ±0,25°, se apagan en 7 cuadros. Antes eran ~30 px (7 veces más) y se veían como tirones.
  let roll = 0;
  if (t.golpes?.length) {
    let a = 0;
    for (const g of t.golpes) {
      const d = f - g;
      if (d < 0 || d >= 7) continue;
      a += (1 - d / 7) * (d % 2 === 0 ? 1 : -1);
    }
    if (a) {
      const B = base({ pos, look, fov });
      const m = (4.5 / B.fpx) * B.L * a;
      const off: V3 = [B.rt[0] * m + B.up[0] * m * 0.6, B.rt[1] * m + B.up[1] * m * 0.6, B.rt[2] * m + B.up[2] * m * 0.6];
      pos = [pos[0] + off[0], pos[1] + off[1], pos[2] + off[2]];
      look = [look[0] + off[0], look[1] + off[1], look[2] + off[2]];
      roll = a * 0.0044;
    }
  }
  roll += (giro * Math.PI) / 180;
  return { pos, look, fov, roll, enfoque };
}

// ------------------------------------------------------------ planos detalle (insertos)
// La referencia corta cada 1–2 s a un objeto con texto (pantalla con cuenta atrás, móvil con «No GPS», radar con
// «LOCK»). El inserto vive en su propio escenario (motor.ts → insertos.ts): el objeto mide 1 m de ancho, centrado en
// el origen y mirando a +z; la cámara llega con un latigazo corto (desenfoque de movimiento), empuja despacio todo el
// plano, da un empujón en cada cambio de texto y tiembla cuando cae un sello.

/** alto / ancho de cada objeto */
export const ASPECTO: Record<Inserto['tipo'], number> = { papel: 1.3, mapa: 1.2, periodico: 1.42, telegrama: 0.66, pantalla: 1.12, cartel: 0.56 };
/** el inserto activo en un cuadro (el cuadro se redondea: las muestras del desenfoque nunca mezclan dos planos) */
export function insertoEn(t: Toma, f: number): Inserto | null {
  if (!t.insertos?.length) return null;
  const n = Math.round(f);
  for (const i of t.insertos) if (n >= i.a && n < i.b) return i;
  return null;
}
export const FOV_INSERTO = 38;
export function camInserto(ins: Inserto, f: number): CamFrame {
  const fov = FOV_INSERTO;
  // distancia a la que el objeto ocupa el 80 % del ancho del cuadro (9:16)
  const d0 = 1 / (2 * 0.8 * Math.tan((fov * Math.PI) / 360) * (9 / 16));
  const k = f - ins.a;
  const dur = Math.max(1, ins.b - ins.a);
  const lado = ins.a % 2 ? 1 : -1;
  const giro = ((ins.giro ?? 6 * lado) * Math.PI) / 180;
  // latigazo de entrada: 10 cuadros desde más lejos, de lado y más girado
  const e = salida(k / 10);
  let push = 0.12 * clamp01(k / dur);
  for (const p of ins.pasos) if (p.f > ins.a + 2) push += 0.06 * salida((f - p.f) / 8);
  const d = d0 * (1 - push) * (1 + 0.6 * (1 - e));
  const x = lado * (0.55 * (1 - e) + 0.05 * clamp01(k / dur));
  const y = -0.3 * (1 - e) - 0.02;
  let roll = giro * (1 + 0.8 * (1 - e)) * (1 - 0.35 * clamp01(k / dur));
  let pos: V3 = [x, y, d];
  let look: V3 = [x * 0.25, 0.02, 0];
  // temblor del sello: cambia de signo cada cuadro y se apaga en 7
  for (const p of ins.pasos) {
    const j = f - p.f;
    if (!p.sello || j < 3 || j >= 10) continue;
    const a = (1 - (j - 3) / 7) * (Math.round(j) % 2 === 0 ? 1 : -1);
    pos = [pos[0] + a * 0.012, pos[1] + a * 0.008, pos[2]];
    look = [look[0] + a * 0.012, look[1] + a * 0.008, look[2]];
    roll += a * 0.006;
  }
  return { pos, look, fov, roll, enfoque: [0, 0, 0] };
}

/** ¿Se mueve la cámara en este cuadro? (para la medición: la meta es más del 80 % de los cuadros) */
export function camMoving(t: Toma, f: number): boolean {
  const a = camAt(t, f);
  const b = camAt(t, f + 1);
  const d = Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]) + Math.hypot(a.look[0] - b.look[0], a.look[1] - b.look[1], a.look[2] - b.look[2]) * 0.3;
  return d > 1e-4 || Math.abs(a.fov - b.fov) > 1e-3;
}
