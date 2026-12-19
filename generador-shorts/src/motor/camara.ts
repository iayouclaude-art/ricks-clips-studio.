// Gramática de cámara de la skill (story.ts + reglas del 30 fps): llaves {f, pos, look, fov, glide}, deslizamientos
// simétricos smootherstep, la cámara nunca se queda quieta (acercamiento lento en las pausas) y sacudidas en los
// impactos que cambian de signo cada cuadro y se apagan en 7.
import type { ClaveCam, Toma, V3 } from './tipos';

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
export const smoother = (x: number) => {
  const u = clamp01(x);
  return u * u * u * (u * (6 * u - 15) + 10);
};
/** arranca rápido y frena suave (los movimientos de la referencia frenan en ~8–10 cuadros) */
export const salida = (x: number) => {
  const u = clamp01(x);
  return 1 - Math.pow(1 - u, 3);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export interface CamFrame {
  pos: V3;
  look: V3;
  fov: number;
  /** giro de la cámara sobre su eje (rad), para las sacudidas */
  roll: number;
}

/** Posición de cámara de una toma en un cuadro (fuera de [a, b) se mantiene la última llave, con el acercamiento lento) */
export function camAt(t: Toma, f: number): CamFrame {
  const k: ClaveCam[] = t.camara;
  let pos: V3;
  let look: V3;
  let fov: number;
  if (!k.length) return { pos: [0, 1.6, 6], look: [0, 1.2, 0], fov: 40, roll: 0 };
  if (f <= k[0].f) ({ pos, look, fov } = k[0]);
  else {
    let i = 1;
    while (i < k.length && f > k[i].f) i++;
    if (i >= k.length) {
      // después de la última llave: la cámara sigue acercándose despacio (nunca quieta)
      const l = k[k.length - 1];
      const creep = Math.min(0.12, (f - l.f) * 0.0015);
      ({ look, fov } = l);
      pos = lerp3(l.pos, l.look, creep);
    } else {
      const u = (f - k[i - 1].f) / Math.max(1, k[i].f - k[i - 1].f);
      const tt = k[i].curva === 'salida' ? salida(u) : k[i].glide ? smoother(u) : u;
      pos = lerp3(k[i - 1].pos, k[i].pos, tt);
      look = lerp3(k[i - 1].look, k[i].look, tt);
      fov = lerp(k[i - 1].fov, k[i].fov, tt);
    }
  }
  // sacudidas: cambian de signo cada cuadro y se apagan en 7 cuadros
  let roll = 0;
  if (t.golpes?.length) {
    let dx = 0;
    let dy = 0;
    for (const g of t.golpes) {
      const d = f - g;
      if (d < 0 || d >= 7) continue;
      const a = (1 - d / 7) * (d % 2 === 0 ? 1 : -1);
      dx += a * 0.06;
      dy += a * 0.04;
      roll += a * 0.012;
    }
    if (dx || dy) pos = [pos[0] + dx, pos[1] + dy, pos[2]];
  }
  return { pos, look, fov, roll };
}

/** ¿Se mueve la cámara en este cuadro? (para la medición: la meta es más del 80 % de los cuadros) */
export function camMoving(t: Toma, f: number): boolean {
  const a = camAt(t, f);
  const b = camAt(t, f + 1);
  const d = Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]) + Math.hypot(a.look[0] - b.look[0], a.look[1] - b.look[1], a.look[2] - b.look[2]) * 0.3;
  return d > 1e-4 || Math.abs(a.fov - b.fov) > 1e-3;
}
