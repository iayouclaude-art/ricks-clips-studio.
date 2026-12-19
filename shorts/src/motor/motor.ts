// Motor del generador: dibuja cualquier cuadro de un Proyecto con el motor de la skill «shorts-animados-3d».
//
// En la skill cada short lleva su world.ts y su story.ts escritos a mano. Aquí salen del proyecto (JSON):
//  - el escenario es uno de los lugares de mundos/lugares.ts (piezas de paint.ts, sombreado de dos tonos de shade.ts),
//  - los personajes son tarjetas planas iluminadas dentro del 3D (toon.ts + troop.ts + cardshade.ts) con sombra,
//    contacto con el suelo, parpadeo, boca que habla y poses por acción (poses.ts),
//  - la cámara son llaves {f, pos, look, fov, glide} como en story.ts (camara.ts), con fundido de 6 cuadros entre tomas,
//  - la imagen pasa por la cadena de la skill (post.ts: tinta → desenfoque → bloom → tono NEUTRAL → color),
//  - la cifra importante va discreta arriba del cuadro (como Marks en Alex.tsx).
// El mismo código sirve para la vista previa del navegador, la exportación a MP4 y el render de PC con Remotion.
import * as THREE from 'three';
import { bodyFront, bodySide, fxBurst, fxPuff, fxSplash, fxStars, type Pen } from './skill/toon';
import { Actor, Fx, Pool, blob, light2D, tier, type Stage } from './skill/troop';
import { NOINK } from './skill/ink';
import { CadenaSkill } from './post';
import { camAt, insertoEn, velPantalla } from './camara';
import { EscenaInserto } from './insertos';
import { GRADE_OF, PRESETS, luzDe, solDeToma, type Luz } from './luz';
import { crearMundo } from './mundos/lugares';
import type { Mundo } from './mundos/base';
import { parpadeo, poseDe, SE_MUEVE, SIN_CONTACTO } from './poses';
import { dibujoGlobo } from './globos';
import type { ActorToma, Efecto, Inserto, Personaje, Proyecto, Toma } from './tipos';

/** efectos planos de toon.ts: tamaño del lienzo, duración (cuadros), ancho en el mundo (m) y altura (× estatura) */
const EFECTOS: Record<Efecto['tipo'], { cw: number; ch: number; dur: number; w: number; yk: number; y0?: number; loop?: boolean; soft?: boolean; draw: (p: Pen, t: number) => void }> = {
  impacto: { cw: 500, ch: 500, dur: 9, w: 1.1, yk: 0.7, draw: (p, t) => fxBurst(p, t) },
  polvo: { cw: 300, ch: 300, dur: 14, w: 1.0, yk: 0, y0: 0.32, soft: true, draw: (p, t) => fxPuff(p, t) },
  estrellas: { cw: 420, ch: 210, dur: 60, w: 0.75, yk: 1.02, loop: true, draw: (p, t) => fxStars(p, t) },
  chapuzon: { cw: 800, ch: 800, dur: 18, w: 1.8, yk: 0, y0: 0.8, draw: (p, t) => fxSplash(p, t) },
};

/** fundido entre tomas (cuadros), como XFADE de story.ts */
export const XFADE = 6;
export { ESTATURA } from './reparto';
import { ESTATURA } from './reparto';
import { cerdoLado, perroLado, poseCerdo, posePerro } from './animales';

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

interface Escenario {
  key: string;
  mundo: Mundo;
  actores: Actor[];
  fxs: Fx[];
  usado: number;
}

interface Ficha {
  p: Personaje;
  semilla: number;
  sig: string;
  n: number;
}

/** Capas de un cuadro: una toma, o dos durante el fundido (la nueva entra encima) */
export function capasEn(p: Proyecto, f: number): { i: number; alpha: number }[] {
  const T = p.tomas;
  for (let i = T.length - 1; i > 0; i--) {
    const a = T[i].a;
    // la toma continua también se funde: la cámara sigue igual, pero los personajes cambian de sitio y de pose, y sin
    // fundido saltaban de golpe en un cuadro (se veía como un tirón)
    const e = T[i].entrada ?? 'fundido';
    const fundido = e === 'fundido' || e === 'continua';
    if (f >= a + XFADE || (f >= a && !fundido)) return [{ i, alpha: 1 }];
    if (f >= a) return [{ i: i - 1, alpha: 1 }, { i, alpha: (f - a + 1) / (XFADE + 1) }];
  }
  return [{ i: 0, alpha: 1 }];
}

/** destello blanco de 4 cuadros que tapa el cambio de toma (la mayoría de los «cortes» de la referencia) */
export function destelloEn(p: Proyecto, f: number): number {
  for (const t of p.tomas) {
    if (t.entrada !== 'destello') continue;
    const k = f - t.a;
    if (k >= -2 && k <= 1) return [0.45, 0.9, 0.9, 0.45][k + 2];
  }
  return 0;
}

/** Destello de relámpago (tormenta): dos golpes de luz cada 4–7 s, siempre en los mismos cuadros */
export function relampago(f: number, fps: number): number {
  const per = Math.round(fps * 5.5);
  const n = Math.floor(f / per);
  const off = Math.round(((Math.sin(n * 91.7) * 43758.5) % 1 + 1) % 1 * per * 0.6);
  const k = f - n * per - off;
  if (k === 0 || k === 1) return 1 - k * 0.4;
  if (k === 4) return 0.7;
  if (k === 5) return 0.3;
  return 0;
}

export interface OpcMotor {
  ancho: number;
  alto: number;
  /** muestras MSAA (4 como la skill; 0 en equipos lentos) */
  msaa?: number;
  /** cuántos escenarios guardar construidos */
  cache?: number;
}

/** tiempo de obturación del desenfoque de movimiento, en cuadros (0.5 = media vuelta, como el cine) */
const OBTURADOR = 0.5;

export class Motor {
  /** lienzo final (2D): imagen 3D + fundidos + cifra */
  readonly canvas: HTMLCanvasElement;
  readonly gl: THREE.WebGLRenderer;
  readonly cam = new THREE.PerspectiveCamera(40, 9 / 16, 0.2, 3000);
  private ctx: CanvasRenderingContext2D;
  private cadena: CadenaSkill;
  private escenarios = new Map<string, Escenario>();
  private pools = [new Pool(), new Pool()];
  private soles = new Map<string, THREE.Vector3>();
  private fichas = new Map<string, Ficha>();
  private proyecto: Proyecto | null = null;
  private reloj = 0;
  W: number;
  H: number;

  constructor(private opc: OpcMotor) {
    this.W = opc.ancho;
    this.H = opc.alto;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.ctx = this.canvas.getContext('2d')!;
    const glCanvas = document.createElement('canvas');
    this.gl = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    this.gl.setPixelRatio(1);
    this.gl.setSize(this.W, this.H, false);
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.outputColorSpace = THREE.SRGBColorSpace;
    this.cam.layers.enable(NOINK);
    this.cadena = new CadenaSkill(this.gl, this.cam, opc.msaa ?? 4);
  }

  /** cambia la resolución (vista previa rápida ↔ exportación) */
  tamano(ancho: number, alto: number) {
    if (ancho === this.W && alto === this.H) return;
    this.W = ancho;
    this.H = alto;
    this.canvas.width = ancho;
    this.canvas.height = alto;
    this.gl.setSize(ancho, alto, false);
  }

  cargar(p: Proyecto) {
    this.proyecto = p;
    this.soles.clear();
    this.fichas.clear();
    p.personajes.forEach((c, n) => {
      const h = hash(c.id);
      // la complexión manda en el dibujo (toon.ts lee outfit.build)
      const pc: Personaje = { ...c, outfit: { ...c.outfit, build: c.build } };
      this.fichas.set(c.id, { p: pc, semilla: (h % 7) + 1, sig: `${c.id}#${hash(JSON.stringify(pc.outfit)).toString(36)}`, n });
    });
  }

  get actual() {
    return this.proyecto;
  }

  /** escenario construido (y guardado) para un lugar, variante y luz */
  private escenario(t: Toma): Escenario {
    const noche = t.hora === 'noche';
    const key = `${t.lugar}|${t.variante}|${noche ? 'n' : 'd'}`;
    let e = this.escenarios.get(key);
    if (!e) {
      const mundo = crearMundo(t.lugar, t.variante, noche);
      e = { key, mundo, actores: [], fxs: [], usado: 0 };
      this.escenarios.set(key, e);
      const max = this.opc.cache ?? 6;
      if (this.escenarios.size > max) {
        const viejo = [...this.escenarios.values()].sort((a, b) => a.usado - b.usado)[0];
        if (viejo !== e) {
          viejo.mundo.dispose();
          this.escenarios.delete(viejo.key);
        }
      }
    }
    e.usado = ++this.reloj;
    return e;
  }

  /** construye por adelantado los escenarios del proyecto (para que la reproducción no se trabe) */
  precargar(alAvanzar?: (hechos: number, total: number) => void) {
    const p = this.proyecto;
    if (!p) return;
    const vistos = new Set<string>();
    const lista = p.tomas.filter((t) => {
      const k = `${t.lugar}|${t.variante}|${t.hora === 'noche'}`;
      if (vistos.has(k)) return false;
      vistos.add(k);
      return true;
    });
    lista.forEach((t, i) => {
      this.escenario(t);
      alAvanzar?.(i + 1, lista.length);
    });
  }

  private sol(t: Toma, luz: Luz): THREE.Vector3 {
    const key = `${t.id}|${luz}|${t.variante}|${JSON.stringify(t.camara)}`;
    let s = this.soles.get(key);
    if (!s) {
      s = solDeToma(t, PRESETS[luz]);
      this.soles.set(key, s);
    }
    return s;
  }

  /** dibuja el cuadro f del proyecto en this.canvas */
  dibujar(f: number) {
    const p = this.proyecto;
    const g = this.ctx;
    if (!p || !p.tomas.length) {
      g.fillStyle = '#1b1d2a';
      g.fillRect(0, 0, this.W, this.H);
      return;
    }
    const capas = capasEn(p, f);
    // desenfoque de movimiento: si la cámara corre, el cuadro es la media de varias tomas dentro del tiempo de
    // obturación (media vuelta: de f-0.25 a f+0.25), como una cámara de verdad. Así los movimientos rápidos de la
    // referencia (100–230 px/cuadro) se ven suaves y no a tirones.
    const n = this.muestras(p.tomas[capas[capas.length - 1].i], f);
    if (n <= 1) this.dibujarCapas(p, capas, f, g);
    else {
      if (!this.acum) {
        this.acum = document.createElement('canvas');
        this.acum.width = this.W;
        this.acum.height = this.H;
      }
      const a = this.acum.getContext('2d')!;
      for (let i = 0; i < n; i++) {
        const fi = f + (i / (n - 1) - 0.5) * OBTURADOR;
        a.clearRect(0, 0, this.W, this.H);
        this.dibujarCapas(p, capas, f, a, fi);
        g.save();
        g.globalAlpha = 1 / (i + 1);
        g.drawImage(this.acum, 0, 0);
        g.restore();
      }
    }
    const top = p.tomas[capas[capas.length - 1].i];
    this.ambiente(top, f);
    this.lineasVelocidad(top, f);
    const blanco = destelloEn(p, f);
    if (blanco > 0) {
      g.save();
      g.globalAlpha = blanco;
      g.fillStyle = '#fffaf0';
      g.fillRect(0, 0, this.W, this.H);
      g.restore();
    }
    // cifra arriba del cuadro (de la toma que está encima)
    for (const c of capas) this.cifra(p.tomas[c.i], f, c.alpha);
  }

  private acum: HTMLCanvasElement | null = null;

  /** fc: instante de la cámara (puede ser fraccionario para el desenfoque); el resto del cuadro va con f */
  private dibujarCapas(p: Proyecto, capas: ReturnType<typeof capasEn>, f: number, g: CanvasRenderingContext2D, fc = f) {
    capas.forEach((c, k) => {
      this.dibujarToma(p, p.tomas[c.i], f, k, fc);
      g.save();
      g.globalAlpha = c.alpha;
      // color de la referencia (medido): más saturación (.38 → .42) y algo menos de contraste (.21 → .18)
      g.filter = 'saturate(1.16) contrast(0.93) brightness(1.02)';
      g.drawImage(this.gl.domElement, 0, 0, this.W, this.H);
      g.restore();
    });
  }

  /** cuántas muestras de desenfoque de movimiento necesita el cuadro: 1 si la cámara va despacio; hasta 6 si corre */
  private muestras(t: Toma, f: number): number {
    const a = camAt(t, f - OBTURADOR / 2);
    const b = camAt(t, f + OBTURADOR / 2);
    const v = velPantalla(a, b) / OBTURADOR; // px por cuadro a 1080x1920
    if (!(v > 7)) return 1;
    return Math.min(6, Math.max(3, Math.ceil(v / 10) + 1));
  }

  /** Líneas de velocidad de manga (la referencia las usa cuando alguien se asusta): cuñas blancas finas que entran
   *  desde los bordes hacia el centro, distintas en cada cuadro (parpadean), con entrada y salida rápidas. */
  private lineasVelocidad(t: Toma, f: number) {
    for (const l of t.lineas ?? []) {
      const d = l.d ?? 22;
      const u = f - l.f;
      if (u < 0 || u >= d) continue;
      const a = Math.min(1, (u + 1) / 3) * Math.min(1, (d - u) / 6);
      const g = this.ctx;
      const W = this.W;
      const H = this.H;
      const cx = W / 2;
      const cy = H * 0.42;
      const R = Math.hypot(W, H);
      let sem = (f * 9301 + 49297) % 233280;
      const rnd = () => ((sem = (sem * 9301 + 49297) % 233280) / 233280);
      g.save();
      g.fillStyle = `rgba(255,255,255,${0.72 * a})`;
      const n = 70;
      for (let k = 0; k < n; k++) {
        const ang = ((k + rnd() * 0.8) / n) * Math.PI * 2;
        const r0 = H * (0.3 + rnd() * 0.16);
        const w = (0.004 + rnd() * 0.01) * (H / 1920) * 1.0;
        g.beginPath();
        g.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
        g.lineTo(cx + Math.cos(ang - w * 8) * R, cy + Math.sin(ang - w * 8) * R);
        g.lineTo(cx + Math.cos(ang + w * 8) * R, cy + Math.sin(ang + w * 8) * R);
        g.closePath();
        g.fill();
      }
      g.restore();
    }
  }

  /** Brillos y profundidad de la referencia: luz cálida que entra desde arriba, motas de luz desenfocadas a varias
   *  distancias (las grandes, cerca del lente) y una viñeta suave. Todo determinista por cuadro. */
  private ambiente(t: Toma, f: number) {
    const g = this.ctx;
    const W = this.W;
    const H = this.H;
    const noche = t.hora === 'noche';
    const interior = t.lugar === 'salon' || t.lugar === 'carcel' || t.lugar === 'casa' || t.lugar === 'sala' || t.lugar === 'turco' || t.lugar === 'ceca' || t.lugar === 'pizza' || t.lugar === 'hoy' || t.lugar === 'mapas' || t.lugar === 'museo' || t.lugar === 'buhardilla';
    const tono = noche ? (interior ? [255, 205, 140] : [190, 210, 255]) : t.hora === 'atardecer' ? [255, 190, 120] : [255, 236, 190];
    g.save();
    g.globalCompositeOperation = 'lighter';
    // luz que entra (arriba, del lado del sol): de día más fuerte
    const fuga = g.createRadialGradient(W * 0.18, -H * 0.05, 0, W * 0.18, -H * 0.05, H * 0.85);
    const k0 = noche ? 0.07 : 0.13;
    fuga.addColorStop(0, `rgba(${tono[0]},${tono[1]},${tono[2]},${k0})`);
    fuga.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fuga;
    g.fillRect(0, 0, W, H);
    // motas de luz (bokeh) que flotan despacio
    const n = 26;
    const sem = (t.a * 7919) % 1000;
    const hh = (k: number) => {
      const x = Math.sin((k + sem) * 127.1) * 43758.5453;
      return x - Math.floor(x);
    };
    for (let k = 0; k < n; k++) {
      const z = hh(k * 3 + 1); // 0 = pegada al lente
      const r = (H / 1920) * (5 + 34 * (1 - z) ** 2);
      const vy = (0.0006 + 0.0012 * (1 - z)) * H;
      const x = (hh(k * 3 + 2) * 1.2 - 0.1) * W + Math.sin(f * 0.02 + k) * 18 * (H / 1920);
      const y = ((hh(k * 3 + 3) * H - f * vy) % (H * 1.1) + H * 1.1) % (H * 1.1) - H * 0.05;
      const a = (0.06 + 0.16 * hh(k * 5 + 7)) * (0.7 + 0.3 * Math.sin(f * 0.08 + k * 2.1)) * (noche ? 0.8 : 1);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${tono[0]},${tono[1]},${tono[2]},${a})`);
      gr.addColorStop(0.55, `rgba(${tono[0]},${tono[1]},${tono[2]},${a * 0.55})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    // viñeta suave
    const v = g.createRadialGradient(W / 2, H * 0.48, H * 0.32, W / 2, H * 0.48, H * 0.78);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, `rgba(10,8,20,${noche ? 0.32 : 0.22})`);
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
    g.restore();
  }

  private hablaEn(p: Proyecto, a: ActorToma, f: number, semilla: number): number {
    if (!a.habla?.some((h) => f >= h.a && f < h.b)) return 0;
    const env = p.envolvente;
    if (env && env.length > f) return Math.min(1, env[f] * 1.6);
    // sin voz: sílabas simuladas (≈ 5 por segundo) solo mientras hay palabras
    const w = p.palabras.find((x) => f >= x.a && f < x.b);
    if (!w) return 0;
    const s = Math.sin(((f - w.a) / p.fps) * Math.PI * 2 * 5 + semilla);
    return Math.max(0, 0.35 + 0.65 * s);
  }

  private inserto: EscenaInserto | null = null;

  /** plano detalle: el objeto con su texto en su propio escenario, con la misma cadena de la skill */
  private dibujarInserto(t: Toma, ins: Inserto, f: number, fc: number) {
    const st = (this.inserto ??= new EscenaInserto());
    st.preparar(ins, f, t.hora);
    const cam = this.cam;
    const cf = camAt(t, fc);
    cam.position.set(...cf.pos);
    cam.fov = cf.fov;
    cam.aspect = this.W / this.H;
    cam.near = 0.05;
    cam.far = 50;
    cam.up.set(0, 1, 0);
    cam.lookAt(...cf.look);
    if (cf.roll) cam.rotateZ(cf.roll);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const fwd = new THREE.Vector3();
    cam.getWorldDirection(fwd);
    const focus = Math.max(0.3, new THREE.Vector3(0, 0, 0).sub(cam.position).dot(fwd));
    const gr = GRADE_OF[luzDe(t.lugar, t.hora, t.clima)];
    this.cadena.render(st.scene, { cInf: 9, focus, grade: gr.light, gradeAmount: gr.amount });
  }

  private dibujarToma(p: Proyecto, t: Toma, f: number, capa: number, fc = f) {
    const ins = insertoEn(t, f);
    if (ins) return this.dibujarInserto(t, ins, f, fc);
    const fps = p.fps;
    const esc = this.escenario(t);
    const M = esc.mundo;
    const cam = this.cam;
    // ---- cámara ----
    const cf = camAt(t, fc);
    cam.position.set(...cf.pos);
    cam.fov = cf.fov;
    cam.aspect = this.W / this.H;
    cam.near = 0.2;
    cam.far = 3000;
    cam.up.set(0, 1, 0);
    cam.lookAt(...cf.look);
    if (cf.roll) cam.rotateZ(cf.roll);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    // ---- luz y mundo ----
    const luz = luzDe(t.lugar, t.hora, t.clima);
    const L = PRESETS[luz];
    const sun = this.sol(t, luz);
    const foco = new THREE.Vector3(...(cf.enfoque ?? t.dof.foco ?? cf.look));
    const flash = luz === 'storm' || (t.clima === 'lluvia' && t.hora === 'noche') ? relampago(f, fps) : 0;
    M.aplicar(cam, foco, sun, luz, t.clima, f / fps, flash);

    // ---- personajes: tarjetas iluminadas ----
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    const fwd = new THREE.Vector3();
    cam.getWorldDirection(fwd);
    const light = light2D(sun, right);
    const st: Stage = { places: [], fx: [] };
    type Puesto = { key: string; draw: (pen: Pen) => void; x: number; y: number; z: number; mirror: boolean; roll: number; size: [number, number, number]; escala?: number };
    const puestos: Puesto[] = [];
    const dur = Math.max(1, t.b - t.a);
    const donde = new Map<string, { x: number; z: number; y: number; alto: number }>();
    for (const a of t.actores) {
      const ficha = this.fichas.get(a.personaje);
      if (!ficha) continue;
      const o = ficha.p.outfit;
      const build = ficha.p.build ?? 'adult';
      const alto = ESTATURA[build];
      // posición: los que caminan van de (x,z) a (hastaX,hastaZ) a velocidad constante (siguen durante el fundido)
      const mueve = SE_MUEVE.includes(a.accion) && (a.hastaX !== undefined || a.hastaZ !== undefined);
      const u = Math.max(0, (f - t.a) / dur);
      const x1 = a.hastaX ?? a.x;
      const z1 = a.hastaZ ?? a.z;
      const x = mueve ? a.x + (x1 - a.x) * u : a.x;
      const z = mueve ? a.z + (z1 - a.z) * u : a.z;
      const mx = x1 - a.x;
      const mz = z1 - a.z;
      const len = Math.hypot(mx, mz);
      const lat = len > 1e-3 ? (mx * right.x + mz * right.z) / len : 0;
      // al caer o tumbarse, la cabeza va hacia el centro del cuadro (si no, el cuerpo sale de la imagen)
      const cae = a.accion === 'caer' || a.accion === 'tumbado';
      const ladoPantalla = (x - cam.position.x) * right.x + (z - cam.position.z) * right.z >= 0 ? 1 : -1;
      const dir = mueve ? (lat >= 0 ? 1 : -1) : cae ? ladoPantalla : a.mira || 1;
      const deLado = mueve && Math.abs(lat) > 0.55;
      // cerdo a cuatro patas (animales.ts): su propio dibujo de perfil, sin globos ni boca que habla
      if (ficha.p.rasgos?.especie === 'cochino' || ficha.p.papel === 'cochino' || ficha.p.rasgos?.especie === 'cerdo') {
        const dc = cam.position.distanceTo(new THREE.Vector3(x, 0.4, z));
        const pc = poseCerdo(a.accion, a.expr, f - t.a, fps, ficha.semilla, dc < 25 ? parpadeo(f, ficha.semilla * 13 + ficha.n * 7) : 0);
        const colores = { fur: o.animal?.fur ?? '#f2a8b4', points: o.hair ?? '#f6d4da' };
        const dirC = mueve ? (lat >= 0 ? 1 : -1) : a.mira || 1;
        puestos.push({ key: `C|${ficha.sig}|${JSON.stringify(pc)}|${light}`, draw: (pen) => cerdoLado(pen, colores, pc, light), x, y: pc.lift, z, mirror: dirC < 0, roll: 0, size: tier(dc), escala: 1.25 });
        donde.set(a.personaje, { x, z, y: pc.lift, alto: 0.85 });
        if (pc.alas === 0 && dc < 60) blob(st, sun, x, 0, z, 0.8, 1);
        continue;
      }
      // perro a cuatro patas (animales.ts): los animales se dibujan como animales, no con cuerpo de persona
      if (ficha.p.rasgos?.especie === 'perro' || ficha.p.papel === 'perro') {
        const dc = cam.position.distanceTo(new THREE.Vector3(x, 0.5, z));
        const pp = posePerro(a.accion, a.expr, f - t.a, fps, ficha.semilla, dc < 25 ? parpadeo(f, ficha.semilla * 13 + ficha.n * 7) : 0);
        const colores = { fur: o.animal?.fur ?? '#c9965a', collar: ficha.p.rasgos?.chaqueta ?? '#c25a3a' };
        const dirP = mueve ? (lat >= 0 ? 1 : -1) : a.mira || 1;
        const kp = 0.7 * (a.escala ?? 1);
        const yp = pp.lift + (a.alzado ?? 0);
        puestos.push({ key: `P|${ficha.sig}|${JSON.stringify(pp)}|${light}`, draw: (pen) => perroLado(pen, colores, pp, light), x, y: yp, z, mirror: dirP < 0, roll: 0, size: tier(dc), escala: kp });
        donde.set(a.personaje, { x, z, y: yp, alto: 1.0 * kp });
        if (!a.alzado && dc < 60) blob(st, sun, x, 0, z, 0.75, 1);
        if (a.globo && a.globo !== 'ninguno') {
          const gf = a.globoF ?? t.a + 4;
          const k0 = (f - gf) / (0.25 * fps);
          if (k0 > 0) {
            const pop = Math.min(1, k0);
            const sg = (pop < 1 ? 1.25 - 0.25 * pop : 1) * pop;
            const w = 0.36 * sg;
            st.fx.push({ key: `globo|${a.globo}`, cw: 256, ch: 256, draw: dibujoGlobo(a.globo), x: x + right.x * 0.3 * dirP, y: yp + 1.25 * kp + Math.sin((f / fps) * 3 + ficha.semilla) * 0.03, z: z + right.z * 0.3 * dirP, w, h: w });
          }
        }
        continue;
      }
      const habla = this.hablaEn(p, a, f, ficha.semilla);
      // cambios de cara y gesto en su palabra (de golpe, como la referencia); el gesto nuevo arranca de cero
      let accion = a.accion;
      let expr = a.expr;
      let miraC = a.mira;
      let lleva = a.lleva ?? 'nada';
      let f0 = t.a;
      for (const c of a.cambios ?? []) {
        if (c.f > f) continue;
        if (c.expr) expr = c.expr;
        if (c.lleva) lleva = c.lleva;
        if (c.mira !== undefined) miraC = c.mira;
        if (c.accion && c.accion !== accion) {
          accion = c.accion;
          f0 = c.f;
        }
      }
      const pose = poseDe({
        accion,
        expr,
        f,
        fl: f - f0,
        fps,
        semilla: ficha.semilla + ficha.n * 3,
        habla,
        mira: mueve && !deLado ? 0 : mueve ? dir : miraC,
        dir,
        deLado,
      });
      const d = cam.position.distanceTo(new THREE.Vector3(x, alto * 0.8, z));
      const size = tier(d);
      const blink = d < 25 ? parpadeo(f, ficha.semilla * 13 + ficha.n * 7) : 0;
      const ks = a.escala ?? 1;
      const y = pose.lift + (a.alzado ?? 0);
      const px = x + right.x * pose.dx;
      const pz = z + right.z * pose.dx;
      donde.set(a.personaje, { x: px, z: pz, y, alto: alto * ks });
      if (pose.perfil) {
        const opts = { ...pose.side, light, seed: ficha.semilla, blink };
        puestos.push({ key: `S|${ficha.sig}|${JSON.stringify(opts)}`, draw: (pen) => bodySide(pen, o, opts), x: px, y, z: pz, mirror: dir < 0, roll: pose.roll, size, escala: ks });
      } else {
        const opts = { ...pose.front, light, seed: ficha.semilla, blink, ...(lleva !== 'nada' ? { prop: lleva === 'cuadro' ? ('painting' as const) : ('painting_hidden' as const) } : {}) };
        puestos.push({ key: `F|${ficha.sig}|${JSON.stringify(opts)}`, draw: (pen) => bodyFront(pen, o, opts), x: px, y, z: pz, mirror: false, roll: pose.roll, size, escala: ks });
      }
      // sombra de contacto (blob de la skill) bajo los pies, salvo en el aire o tumbado
      if (!SIN_CONTACTO.includes(a.accion) && d < 60 && !a.alzado) blob(st, sun, px, 0, pz, (alto * ks) / 1.68, 1);
      // globo de emoción
      if (a.globo && a.globo !== 'ninguno') {
        const gf = a.globoF ?? t.a + 4;
        const k0 = (f - gf) / (0.25 * fps);
        if (k0 > 0) {
          const pop = Math.min(1, k0);
          const s = (pop < 1 ? 1.25 - 0.25 * pop : 1) * pop;
          const w = 0.42 * s;
          const side = pose.perfil ? dir : a.mira || 1;
          st.fx.push({ key: `globo|${a.globo}`, cw: 256, ch: 256, draw: dibujoGlobo(a.globo), x: px + right.x * 0.2 * side, y: y + alto * ks * 1.08 + Math.sin((f / fps) * 3 + ficha.semilla) * 0.03, z: pz + right.z * 0.2 * side, w, h: w });
        }
      }
    }

    // ---- efectos 2D de la skill (impacto, polvo, estrellas, chapuzón) ----
    for (const ef of t.efectos ?? []) {
      const k = f - ef.f;
      const D = EFECTOS[ef.tipo];
      if (k < 0 || k >= D.dur) continue;
      const w0 = ef.personaje ? donde.get(ef.personaje) : undefined;
      const base = w0 ? [w0.x, w0.y, w0.z] : ef.pos;
      if (!base) continue;
      const alto = w0?.alto ?? 1.68;
      const u = D.loop ? (k / D.dur) * 3 % 1 : k / D.dur;
      // 120 pasos: con 12 el efecto avanzaba a saltos de casi 2 cuadros
      const q = Math.round(u * 120) / 120;
      // un poco delante del personaje (hacia la cámara) para que no lo tape su propia tarjeta
      const hacia = new THREE.Vector3(cam.position.x - base[0], 0, cam.position.z - base[2]).normalize().multiplyScalar(0.12);
      st.fx.push({
        key: `ef|${ef.tipo}|${q}`, cw: D.cw, ch: D.ch, draw: (pen) => D.draw(pen, q),
        x: base[0] + hacia.x, y: base[1] + alto * D.yk + (D.y0 ?? 0), z: base[2] + hacia.z, w: D.w, h: (D.w * D.ch) / D.cw, soft: D.soft,
      });
    }

    // ---- enlazar tarjetas (pool por capa: durante el fundido las dos tomas no se pisan las texturas) ----
    const pool = this.pools[capa] ?? this.pools[0];
    puestos.forEach((pl, i) => {
      while (esc.actores.length <= i) esc.actores.push(new Actor(M.cast));
      const c = esc.actores[i];
      const [w, h, k] = pl.size;
      c.r = pool.req(pl.key, w, h, k, pl.draw);
      c.mesh.visible = true;
      c.mesh.castShadow = L.actorShadow !== false;
      c.mesh.position.set(pl.x, pl.y, pl.z);
      c.mesh.rotation.set(0, Math.atan2(cam.position.x - pl.x, cam.position.z - pl.z), -pl.roll);
      const ks = pl.escala ?? 1;
      c.mesh.scale.set((pl.mirror ? -1 : 1) * ks, ks, 1);
    });
    for (let i = puestos.length; i < esc.actores.length; i++) esc.actores[i].mesh.visible = false;
    let fi = 0;
    for (const q of st.fx) {
      while (esc.fxs.length <= fi) esc.fxs.push(new Fx(M.cast));
      const e = esc.fxs[fi++];
      e.r = pool.req(q.key, q.cw, q.ch, 1, q.draw);
      e.use(!!q.soft);
      e.mesh.visible = true;
      e.mesh.position.set(q.x, q.y, q.z);
      if (q.flat) e.mesh.rotation.set(-Math.PI / 2, 0, q.rot ?? 0);
      else {
        e.mesh.rotation.order = 'YXZ';
        e.mesh.rotation.set(0, Math.atan2(cam.position.x - q.x, cam.position.z - q.z), 0);
      }
      e.mesh.scale.set(q.w, q.h, 1);
    }
    for (let i = fi; i < esc.fxs.length; i++) esc.fxs[i].mesh.visible = false;
    pool.flush();
    for (let i = 0; i < puestos.length; i++) esc.actores[i].bind();
    for (let i = 0; i < fi; i++) esc.fxs[i].bind();

    // ---- cadena de la skill ----
    const focus = Math.max(0.5, foco.clone().sub(cam.position).dot(fwd));
    const gr = GRADE_OF[luz];
    this.cadena.render(M.scene, { cInf: t.dof.cInf, focus, grade: gr.light, gradeAmount: gr.amount });
  }

  /** cifra importante: discreta, arriba del cuadro, sin caja (Marks de Alex.tsx: y 300 de 1920, 88 px + 42 px) */
  private cifra(t: Toma, f: number, alpha: number) {
    const c = t.cifra;
    if (!c || f < c.f) return;
    const pop = smooth((f - c.f) / 6);
    const out = 1 - smooth((f - (t.b - 6)) / 6);
    if (pop <= 0 || out <= 0) return;
    const g = this.ctx;
    const k = this.H / 1920;
    g.save();
    g.globalAlpha = pop * out * alpha;
    g.translate(this.W / 2, 300 * k);
    g.scale(k * (0.85 + 0.15 * pop), k * (0.85 + 0.15 * pop));
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    g.font = `900 88px "Arial Rounded MT Bold", "Nunito", "Arial Black", Arial, sans-serif`;
    // textos largos («APRENDIZ DE VENDEDOR»): se encogen para dejar margen a los lados (como mucho 86 % del ancho)
    const ancho = g.measureText(c.texto).width + 16;
    if (ancho > 1080 * 0.86) g.font = `900 ${Math.floor((88 * 1080 * 0.86) / ancho)}px "Arial Rounded MT Bold", "Nunito", "Arial Black", Arial, sans-serif`;
    g.lineWidth = 16;
    g.strokeStyle = '#1a1010';
    g.strokeText(c.texto, 0, 0);
    g.fillStyle = '#ffd84a';
    g.fillText(c.texto, 0, 0);
    if (c.sub) {
      g.font = `800 42px "Arial Rounded MT Bold", "Nunito", "Arial Black", Arial, sans-serif`;
      g.lineWidth = 14;
      g.strokeText(c.sub, 0, 52);
      g.fillStyle = '#ffffff';
      g.fillText(c.sub, 0, 52);
    }
    g.restore();
  }

  dispose() {
    for (const e of this.escenarios.values()) e.mundo.dispose();
    this.escenarios.clear();
    this.inserto?.dispose();
    this.cadena.dispose();
    this.gl.dispose();
  }
}
