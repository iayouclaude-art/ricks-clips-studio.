// Luces de la skill (lights.ts: día y atardecer) y las que la skill no trae, afinadas con el mismo método:
// sol fijo por toma y relativo a la cámara, luz y sombra de dos tonos, sombras frías (nunca cafés).
import * as THREE from 'three';
import { LIGHTS, LOOK, type LightPreset, type WorldLook } from './skill/lights';
import type { Clima, Hora, Lugar, Toma } from './tipos';
import { camAt } from './camara';

export type Luz = 'day' | 'golden' | 'night' | 'interior' | 'interior_golden' | 'interior_night' | 'storm' | 'space';

const NIGHT: LightPreset = {
  ...LIGHTS.day,
  az: 60, el: 38,
  // noche azul violeta (19-12-2026, medida contra las noches de la referencia: el suelo queda azul oscuro, no verde
  // claro; las caras siguen claras con charTint). Antes lit 0.98/1.04/1.42 y la hierba se veía de día.
  lit: [0.4, 0.47, 0.9], shade: [0.12, 0.13, 0.32], lift: [0.04, 0.05, 0.12], lambert: 0.35, sideK: 0.84, term: 0.18,
  charTint: [0.88, 0.92, 1.06], charShade: 0.84, charGrad: 0.09, bodyGrad: 0.22, sideTint: [0.86, 0.88, 1.0],
  blob: [0.55, 0.55, 0.7], actorShadow: false,
  top: '#152352', hor: '#3a55a8', fog: '#2e4288', fogNear: 30, fogFar: 260, sunCol: '#b4c4ff', sunI: 1.5,
};
const INTERIOR: LightPreset = {
  ...LIGHTS.day,
  az: 120, el: 40,
  // luz de salón con velas, como los interiores de la referencia (brillo medio 0.31-0.43): más cálida, menos fuerte
  // y con la sombra más abierta (menos contraste)
  lit: [1.24, 1.1, 0.9], shade: [0.5, 0.43, 0.46], lift: [0.06, 0.05, 0.07], term: 0.25,
  charTint: [1.0, 0.95, 0.88], charShade: 0.9,
  fog: '#d8cfc4', fogNear: 30, fogFar: 160,
};
const INTERIOR_GOLDEN: LightPreset = {
  ...LIGHTS.golden,
  az: 110, el: 18,
  lit: [1.4, 0.92, 0.55], shade: [0.3, 0.26, 0.4], lift: [0.05, 0.05, 0.1], term: 0.12,
  charTint: [1.0, 0.86, 0.72], charShade: 0.88, actorShadow: false,
  fog: '#d9a888', fogNear: 30, fogFar: 160,
};
const INTERIOR_NIGHT: LightPreset = {
  ...LIGHTS.golden,
  az: 120, el: 50,
  lit: [1.15, 0.9, 0.62], shade: [0.16, 0.15, 0.28], lift: [0.04, 0.04, 0.1], term: 0.2,
  charTint: [1.0, 0.85, 0.7], charShade: 0.82, actorShadow: false,
  fog: '#2a2230', fogNear: 20, fogFar: 120,
};
const STORM: LightPreset = {
  ...LIGHTS.day,
  az: 70, el: 50,
  lit: [0.95, 0.98, 1.05], shade: [0.3, 0.32, 0.42], lift: [0.04, 0.05, 0.09],
  charTint: [0.9, 0.92, 0.98], charShade: 0.9,
  fog: '#7d8794', fogNear: 15, fogFar: 160, sunI: 1.6,
};
const SPACE: LightPreset = {
  ...LIGHTS.day,
  az: 80, el: 30,
  lit: [1.55, 1.5, 1.42], shade: [0.1, 0.1, 0.2], lift: [0.02, 0.02, 0.06], term: 0.1,
  charTint: [1.0, 0.97, 0.95], charShade: 0.8,
  fog: '#000000', fogNear: 400, fogFar: 1200,
};
export const PRESETS: Record<Luz, LightPreset> = {
  day: LIGHTS.day,
  golden: LIGHTS.golden,
  night: NIGHT,
  interior: INTERIOR,
  interior_golden: INTERIOR_GOLDEN,
  interior_night: INTERIOR_NIGHT,
  storm: STORM,
  space: SPACE,
};

/** cielo pintado por elevación (5 paradas) para cada luz; las de noche y tormenta no están en la skill */
export const SKIES: Record<Luz, WorldLook['sky']> = {
  day: LOOK.day.sky,
  golden: LOOK.golden.sky,
  night: { c: ['#4a68c0', '#3a55a8', '#2c4290', '#1f3170', '#152352'], e: [0, 4, 10, 22, 45] },
  interior: LOOK.day.sky,
  interior_golden: LOOK.golden.sky,
  interior_night: { c: ['#4a68c0', '#3a55a8', '#2c4290', '#1f3170', '#152352'], e: [0, 4, 10, 22, 45] },
  storm: { c: ['#9aa3ae', '#8a939f', '#77808d', '#656d7b', '#4f5664'], e: [0, 4, 10, 20, 40] },
  space: { c: ['#05060c', '#04050a', '#030409', '#020307', '#010205'], e: [0, 4, 10, 20, 40] },
};
export const CLOUDS: Record<Luz, { lit: string; mid: string; shade: string } | null> = {
  day: LOOK.day.cloud,
  golden: LOOK.golden.cloud,
  night: { lit: '#7086c8', mid: '#54689f', shade: '#3c4c84' },
  interior: LOOK.day.cloud,
  interior_golden: LOOK.golden.cloud,
  interior_night: null,
  storm: { lit: '#b9bec7', mid: '#9aa0ab', shade: '#727986' },
  space: null,
};

/** Etalonaje de la skill (grade.ts solo trae día y atardecer) y cuánto se aplica */
export const GRADE_OF: Record<Luz, { light: 'day' | 'golden'; amount: number }> = {
  day: { light: 'day', amount: 1 },
  golden: { light: 'golden', amount: 1 },
  night: { light: 'day', amount: 0.8 },
  interior: { light: 'day', amount: 0.85 },
  interior_golden: { light: 'golden', amount: 0.85 },
  interior_night: { light: 'golden', amount: 0.6 },
  storm: { light: 'day', amount: 0.6 },
  space: { light: 'day', amount: 0.5 },
};

export const INTERIORES: Lugar[] = ['casa', 'salon', 'carcel', 'sala', 'turco', 'ceca', 'pizza', 'hoy', 'mapas', 'museo', 'buhardilla'];

export function luzDe(lugar: Lugar, hora: Hora, clima: Clima): Luz {
  if (lugar === 'espacio') return 'space';
  // el museo de noche, a oscuras: luz de luna azul por la claraboya (el golpe del ladrón), no luz de velas
  if (lugar === 'museo' && hora === 'noche') return 'night';
  if (INTERIORES.includes(lugar)) return hora === 'noche' ? 'interior_night' : hora === 'atardecer' ? 'interior_golden' : 'interior';
  if (hora === 'noche') return 'night';
  if (clima === 'lluvia') return 'storm';
  return hora === 'atardecer' ? 'golden' : 'day';
}

/** Sol relativo a la cámara y fijo en toda la toma (shotSun de la skill): az desde la dirección media de la cámara */
export function solDeToma(t: Toma, L: LightPreset): THREE.Vector3 {
  let fx = 0;
  let fz = 0;
  for (let f = t.a; f < t.b; f += 3) {
    const c = camAt(t, f);
    const x = c.look[0] - c.pos[0];
    const z = c.look[2] - c.pos[2];
    const n = Math.hypot(x, z) || 1;
    fx += x / n;
    fz += z / n;
  }
  const n = Math.hypot(fx, fz) || 1;
  fx /= n;
  fz /= n;
  const sign = t.variante % 2 === 0 ? 1 : -1;
  const az = THREE.MathUtils.degToRad(L.az * sign);
  const el = THREE.MathUtils.degToRad(L.el);
  const hx = fx * Math.cos(az) - fz * Math.sin(az);
  const hz = fz * Math.cos(az) + fx * Math.sin(az);
  return new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
}
