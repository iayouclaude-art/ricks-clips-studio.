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
  lit: [0.5, 0.6, 1.0], shade: [0.07, 0.08, 0.2], lift: [0.02, 0.03, 0.09], lambert: 0.35, sideK: 0.84, term: 0.18,
  charTint: [0.66, 0.74, 1.0], charShade: 0.8, charGrad: 0.09, bodyGrad: 0.22, sideTint: [0.82, 0.84, 1.0],
  blob: [0.55, 0.55, 0.7], actorShadow: false,
  top: '#070b1e', hor: '#1d2a5a', fog: '#141a38', fogNear: 14, fogFar: 140, sunCol: '#9fb3ff', sunI: 1.2,
};
const INTERIOR: LightPreset = {
  ...LIGHTS.day,
  az: 120, el: 40,
  lit: [1.36, 1.28, 1.12], shade: [0.46, 0.42, 0.5], lift: [0.05, 0.05, 0.08], term: 0.25,
  charTint: [1.0, 0.96, 0.92], charShade: 0.9,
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
  night: { c: ['#26356a', '#1d2a5a', '#141e46', '#0c1433', '#070b1e'], e: [0, 4, 10, 22, 45] },
  interior: LOOK.day.sky,
  interior_golden: LOOK.golden.sky,
  interior_night: { c: ['#26356a', '#1d2a5a', '#141e46', '#0c1433', '#070b1e'], e: [0, 4, 10, 22, 45] },
  storm: { c: ['#9aa3ae', '#8a939f', '#77808d', '#656d7b', '#4f5664'], e: [0, 4, 10, 20, 40] },
  space: { c: ['#05060c', '#04050a', '#030409', '#020307', '#010205'], e: [0, 4, 10, 20, 40] },
};
export const CLOUDS: Record<Luz, { lit: string; mid: string; shade: string } | null> = {
  day: LOOK.day.cloud,
  golden: LOOK.golden.cloud,
  night: { lit: '#4a5a8c', mid: '#34416e', shade: '#222c52' },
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
  night: { light: 'day', amount: 0.55 },
  interior: { light: 'day', amount: 0.85 },
  interior_golden: { light: 'golden', amount: 0.85 },
  interior_night: { light: 'golden', amount: 0.6 },
  storm: { light: 'day', amount: 0.6 },
  space: { light: 'day', amount: 0.5 },
};

export const INTERIORES: Lugar[] = ['casa'];

export function luzDe(lugar: Lugar, hora: Hora, clima: Clima): Luz {
  if (lugar === 'espacio') return 'space';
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
