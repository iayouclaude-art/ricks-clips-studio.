// Planos y movimientos de cámara con la gramática de la skill:
//  - la cámara nunca se queda quieta: dentro de cada toma hay un movimiento lento a velocidad constante,
//  - entre tomas de la misma escena la cámara viaja de un encuadre al otro arrancando rápido y frenando suave
//    (8–10 cuadros), sin cortes; al cambiar de lugar, fundido de 6 cuadros; los saltos grandes, destello de 4,
//  - cámara baja para el orgullo o la amenaza, alta para la derrota, primeros planos para el misterio.
import type { ClaveCam, V3 } from '../motor/tipos';
import type { Plano } from './estructura';

export type Mov = 'acercar' | 'alejar' | 'orbita' | 'grua' | 'lateral';
export type Angulo = 'normal' | 'bajo' | 'alto';

export interface Sujeto {
  x: number;
  z: number;
  /** estatura (m) */
  alto: number;
}

export interface Encuadre {
  plano: Plano;
  mov: Mov;
  angulo: Angulo;
  /** azimut alrededor del grupo (grados, 0 = de frente desde +z; nunca por detrás) */
  az: number;
  /** sentido del movimiento (orbita, lateral) */
  lado: 1 | -1;
}

const D2R = Math.PI / 180;
export const ASPECTO = 9 / 16;

/** cámara inicial y final de una toma para unos sujetos */
export function encuadrar(sujetos: Sujeto[], e: Encuadre): { ini: Omit<ClaveCam, 'f'>; fin: Omit<ClaveCam, 'f'> } {
  const xs = sujetos.map((s) => s.x);
  const zs = sujetos.map((s) => s.z);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cz = zs.reduce((a, b) => a + b, 0) / zs.length;
  const alto = Math.max(...sujetos.map((s) => s.alto));
  const halfW = (Math.max(...xs) - Math.min(...xs)) / 2 + 0.42; // media tarjeta + aire
  let fov: number;
  let hf: number; // alto del cuadro a la distancia del sujeto (m)
  let lookY: number;
  let camY: number;
  switch (e.plano) {
    case 'general':
      fov = 44;
      hf = Math.max(5.2, alto * 3);
      lookY = alto * 0.55;
      camY = 2.6;
      break;
    case 'primer_plano':
      fov = 32;
      hf = sujetos.length > 1 ? alto * 0.95 : alto * 0.62;
      lookY = alto * 0.8;
      camY = alto * 0.86;
      break;
    default:
      fov = 38;
      hf = alto * 1.55;
      lookY = alto * 0.52;
      camY = alto * 0.92;
  }
  const t = Math.tan((fov / 2) * D2R);
  let d = Math.max(hf / 2 / t, halfW / (t * ASPECTO));
  d = Math.max(d, e.plano === 'primer_plano' ? 1.7 : 2.6);
  if (e.angulo === 'bajo') camY = Math.min(camY, 0.55);
  if (e.angulo === 'alto') camY = Math.max(camY + 1.4, 2.6);
  if (e.plano === 'general') camY = Math.max(camY, d * 0.32);
  const look: V3 = [cx, lookY, cz];
  const at = (az: number, dist: number, y: number, dx = 0, dlook = 0): Omit<ClaveCam, 'f'> => {
    const a = az * D2R;
    // lateral (dx) perpendicular a la dirección de mirada
    const px = cx + Math.sin(a) * dist + Math.cos(a) * dx;
    const pz = cz + Math.cos(a) * dist - Math.sin(a) * dx;
    return { pos: [px, y, pz], look: [look[0] + Math.cos(a) * dlook, look[1], look[2] - Math.sin(a) * dlook], fov };
  };
  const az = Math.max(-38, Math.min(38, e.az));
  const L = e.lado;
  switch (e.mov) {
    // movimientos dentro de la toma, el doble o el triple que antes: la referencia recorre la escena (acercamientos de
    // +100 %, órbitas y grúas grandes); el desenfoque de movimiento del motor evita los tirones
    case 'acercar':
      return { ini: at(az, d * 1.55, camY + 0.3), fin: at(az, d * 0.82, camY - 0.08) };
    case 'alejar':
      return { ini: at(az, d * 0.8, camY - 0.1), fin: at(az, d * 1.5, camY + 0.45) };
    case 'orbita':
      return { ini: at(az - 24 * L, d * 1.05, camY + 0.2), fin: at(az + 20 * L, d * 0.92, camY) };
    case 'grua':
      return { ini: at(az, d * 1.15, camY - 0.6 * L), fin: at(az, d * 0.95, camY + 1.3 * L) };
    case 'lateral':
      return { ini: at(az, d * 1.05, camY, -1.5 * L, -0.5 * L), fin: at(az, d * 0.9, camY, 1.5 * L, 0.5 * L) };
  }
}

/** distancia entre dos cámaras (para decidir si el viaje es continuo o con destello) */
export function salto(a: Omit<ClaveCam, 'f'>, b: Omit<ClaveCam, 'f'>): number {
  const dp = Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]);
  const va = [a.look[0] - a.pos[0], a.look[2] - a.pos[2]];
  const vb = [b.look[0] - b.pos[0], b.look[2] - b.pos[2]];
  const ang = Math.abs(Math.atan2(va[0] * vb[1] - va[1] * vb[0], va[0] * vb[0] + va[1] * vb[1])) / D2R;
  return dp + ang / 15;
}
