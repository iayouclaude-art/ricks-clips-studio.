// Acciones de los personajes → opciones de dibujo de la skill (bodyFront / bodySide de toon.ts).
// Todo depende solo del cuadro, la semilla del personaje y la acción: el mismo cuadro sale siempre igual.
// Los valores se redondean muy fino (fase a 1/240, ángulos a 0,05–0,25°): con pasos gruesos (1/16, 1° y 3°) el cuerpo,
// la cabeza y los brazos saltaban de golpe cada pocos cuadros y en los primeros planos se veía como vídeo trabado.
import type { ArmPose, Expr, FrontOpts, SideOpts } from './skill/toon';
import type { Accion } from './tipos';

const TAU = Math.PI * 2;
const q = (v: number, step: number) => Math.round(v / step) * step;
const fr = (x: number) => ((x % 1) + 1) % 1;
const s01 = (x: number) => 0.5 + 0.5 * Math.sin(x);
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

/** Parpadeo de la skill (world.ts, lidAt): parpadeos de 4 cuadros cada 0,5–2,3 s, distintos por personaje */
export function parpadeo(f: number, semilla: number): number {
  const hh = (i: number, s: number) => {
    const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  let s = Math.round(-60 * hh(semilla, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return [0.5, 1, 1, 0.5][k];
    s += Math.round(15 + 54 * hh(semilla * 31 + n, 13));
  }
  return 0;
}

export interface PoseCuadro {
  /** dibujar de perfil (bodySide) en vez de frente */
  perfil: boolean;
  front: FrontOpts;
  side: SideOpts;
  /** elevación de la tarjeta (m): saltos */
  lift: number;
  /** giro de la tarjeta sobre los pies (rad, + = horario en pantalla): caídas, tumbado */
  roll: number;
  /** temblor lateral (m) */
  dx: number;
}

export interface EntradaPose {
  accion: Accion;
  expr: Expr;
  /** cuadro absoluto y cuadro dentro de la toma */
  f: number;
  fl: number;
  fps: number;
  semilla: number;
  /** apertura de la boca (0..1) si está hablando */
  habla: number;
  /** hacia dónde mira en pantalla (-1..1) */
  mira: number;
  /** si se desplaza: hacia qué lado de la pantalla (+1 derecha) y si va sobre todo de lado (perfil) */
  dir: number;
  deLado: boolean;
}

/** Pose de un personaje en un cuadro */
export function poseDe(e: EntradaPose): PoseCuadro {
  const t = e.f / e.fps + e.semilla * 0.37; // reloj propio (cada personaje desfasado)
  const tl = e.fl / e.fps;
  const mira = Math.max(-1, Math.min(1, e.mira));
  const facing = (mira > 0.3 ? 1 : mira < -0.3 ? -1 : 0) as -1 | 0 | 1;
  const talk = q(Math.max(0, Math.min(1, e.habla)), 0.2);
  const front: FrontOpts = {
    mode: 'stand',
    expr: e.expr,
    facing,
    look: q(mira * 0.6, 0.02),
    talk,
    lift: 60,
    // respiración: el cuerpo y la cabeza nunca quedan congelados
    tilt: q(1.2 * Math.sin(t * 1.7), 0.05),
    headTilt: q(2.5 * Math.sin(t * 1.1 + 1), 0.05),
  };
  const side: SideOpts = { mode: 'stand', expr: e.expr, talk };
  const out: PoseCuadro = { perfil: false, front, side, lift: 0, roll: 0, dx: 0 };
  const arms = (a: ArmPose) => {
    const r = (v?: [number, number, boolean?]) => (v ? ([q(v[0], 0.25), q(v[1], 0.25), v[2]] as [number, number, boolean?]) : undefined);
    front.arms = { l: r(a.l), r: r(a.r) };
  };

  // gesto al hablar: una mano explica (sube y baja con la voz)
  const gesto = () => {
    if (e.habla <= 0.05) return;
    const k = Math.sin(t * 5.3) * 0.5 + e.habla * 0.5;
    const lado = facing < 0 ? 'l' : 'r';
    arms({ [lado]: [18 + 10 * k, -95 - 35 * k, true] });
  };

  switch (e.accion) {
    case 'quieto':
      gesto();
      break;
    case 'hablar': {
      const k = Math.sin(t * 4.1) * 0.5 + 0.5;
      const lado = facing < 0 ? 'l' : 'r';
      arms({ [lado]: [20 + 12 * k, -90 - 45 * k, true] });
      front.tilt = q(3 * Math.sin(t * 2.3), 0.05);
      break;
    }
    case 'caminar':
    case 'correr': {
      const run = e.accion === 'correr';
      const hz = run ? 1.55 : 0.95; // ciclos de paso por segundo (2 pasos/ciclo)
      const phase = q(fr(t * hz), 1 / 240);
      if (e.deLado) {
        out.perfil = true;
        Object.assign(side, { mode: 'march', phase, stride: run ? 1.25 : 0.9, stomp: run ? 1.3 : 1 } as SideOpts);
      } else {
        front.mode = run ? 'march' : 'stroll';
        front.phase = phase;
        front.lift = run ? 80 : 60;
      }
      break;
    }
    case 'saltar': {
      const p = fr(t * 1.4);
      const h = Math.max(0, Math.sin(p * Math.PI * 1.25));
      out.lift = 0.42 * h * h;
      const up = h > 0.15;
      arms(up ? { l: [150, 170], r: [150, 170] } : { l: [30, 20], r: [30, 20] });
      if (e.expr === 'neutral' || e.expr === 'smile') front.expr = 'laugh';
      break;
    }
    case 'sentado':
      front.mode = 'sit';
      gesto();
      break;
    case 'celebrar': {
      const a = 150 + 12 * Math.sin(t * 9);
      const b = 150 + 12 * Math.sin(t * 9 + 2);
      arms({ l: [a, a + 15], r: [b, b + 15] });
      out.lift = 0.1 * Math.abs(Math.sin(t * 6));
      break;
    }
    case 'saludar':
      front.wave = q(s01(t * 9), 1 / 64);
      break;
    case 'senalar': {
      const lado = facing < 0 ? 'l' : 'r';
      const k = smooth(tl / 0.3);
      arms({ [lado]: [20 + 64 * k, 20 + 70 * k] });
      break;
    }
    case 'pensar': {
      const lado = facing < 0 ? 'l' : 'r';
      arms({ [lado]: [12, -150, true] });
      front.headTilt = q(7 + 2 * Math.sin(t * 1.3), 0.05);
      break;
    }
    case 'encogerse': {
      const k = smooth(tl / 0.25);
      arms({ l: [18 + 14 * k, 30 + 90 * k], r: [18 + 14 * k, 30 + 90 * k] });
      front.headTilt = q(8 * k, 0.05);
      break;
    }
    case 'asustarse': {
      arms({ l: [38, -150, true], r: [38, -150, true] });
      out.dx = 0.012 * Math.sin(e.f * 2.7);
      front.tilt = q(-4 + 2 * Math.sin(e.f * 1.9), 0.05);
      break;
    }
    case 'caer': {
      // cae hacia atrás durante 12 cuadros y se queda tumbado
      const k = smooth(e.fl / 12);
      front.mode = e.fl < 12 ? 'fall' : 'stand';
      out.roll = (e.dir >= 0 ? -1 : 1) * 1.45 * k;
      // la tarjeta gira sobre los pies: se levanta medio cuerpo para que el tronco no quede bajo el suelo
      out.lift = 0.25 * Math.sin(Math.min(1, e.fl / 12) * Math.PI) + 0.16 * k;
      if (e.fl >= 12) front.expr = e.expr === 'neutral' ? 'dazed' : e.expr;
      break;
    }
    case 'tumbado':
      out.roll = (e.dir >= 0 ? -1 : 1) * 1.45;
      out.lift = 0.16;
      front.headTilt = q(3 * Math.sin(t * 0.9), 0.05);
      break;
    case 'pelear': {
      const p = fr(t * 2.2);
      const golpe = p < 0.3 ? Math.sin((p / 0.3) * Math.PI) : 0;
      const izq = Math.floor(t * 2.2) % 2 === 0;
      const guard: [number, number, boolean] = [34, -160, true];
      const punch: [number, number, boolean] = [34 + 50 * golpe, -160 + 255 * golpe, golpe < 0.5];
      arms(izq ? { l: punch, r: guard } : { l: guard, r: punch });
      front.tilt = q((izq ? -1 : 1) * 4 * golpe, 0.05);
      out.dx = 0.02 * Math.sin(t * 4.4);
      break;
    }
    case 'bailar': {
      const b = t * 2.2 * TAU * 0.5;
      const a = Math.sin(b);
      arms({ l: [95 + 55 * a, 140 + 30 * a], r: [95 - 55 * a, 140 - 30 * a] });
      front.tilt = q(9 * Math.sin(b), 0.05);
      front.headTilt = q(-6 * Math.sin(b), 0.05);
      out.lift = 0.06 * Math.abs(Math.cos(b));
      break;
    }
    case 'llorar':
      arms({ l: [22, -165, true], r: [22, -165, true] });
      out.dx = 0.006 * Math.sin(e.f * 1.3);
      front.headTilt = q(-6 + 2 * Math.sin(t * 6), 0.05);
      if (e.expr === 'neutral' || e.expr === 'smile') front.expr = 'cry';
      break;
  }
  return out;
}

/** Acciones que llevan al personaje de un punto a otro */
export const SE_MUEVE: Accion[] = ['caminar', 'correr'];
/** Acciones sin sombra de contacto (en el aire o tumbado: la sombra de la tarjeta ya basta) */
export const SIN_CONTACTO: Accion[] = ['saltar', 'caer', 'tumbado'];
