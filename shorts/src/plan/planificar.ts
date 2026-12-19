// Planificador: guion estructurado → proyecto (tomas, personajes en escena, cámara, cifras, efectos y tiempos).
// Sigue el proceso de la skill (paso 4, plan de tomas en story.ts) de forma automática:
//  - cada frase se ilustra; las reacciones caen 0–3 cuadros antes de su palabra,
//  - escenas = frases seguidas en el mismo lugar; mismo reparto y mismas posiciones durante la escena,
//  - cámara continua dentro de la escena, fundido al cambiar de lugar, destello en los saltos grandes,
//  - una cifra importante, discreta, arriba del cuadro; sacudida y destello en los impactos.
import type { Expr } from '../motor/skill/toon';
import { crearPersonaje, ESTATURA } from '../motor/reparto';
import { INTERIORES } from '../motor/luz';
import type { ActorToma, ClaveCam, Efecto, Palabra, Proyecto, Toma } from '../motor/tipos';
import type { Beat, FraseGuion, GuionEstructurado, Plano } from './estructura';
import { encuadrar, salto, type Angulo, type Encuadre, type Mov, type Sujeto } from './camaras';
import { estimarTiempos, repartirEnFrases, type PalabraFrase } from './tiempos';

export interface OpcPlan {
  fps?: number;
  /** palabras por segundo de la voz estimada */
  ritmo?: number;
  /** semilla para variar la cámara y los escenarios */
  semilla?: number;
  /** tiempos reales de la voz (Fase C); sin ellos se estiman */
  palabras?: Palabra[];
  id?: string;
  idea?: string;
}

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

const IMPACTO = /(cay[óo]|\bcae\b|explot|estall|revent|choc|golpe|derrumb|derrib|atasc|hundi[óo]|se hunde|romp|¡pum|¡bum|boom|crash|crac|destroz|aplast)/i;
const SPEED = { caminar: 1.2, correr: 3.0 };
/** expresiones que piden cámara baja (poder) o alta (derrota) */
const BAJO: Expr[] = ['proud', 'determined', 'evil', 'furious', 'stern'];
const ALTO: Expr[] = ['sad', 'cry', 'tired', 'bored', 'shy', 'pained', 'dazed'];

/** plano por defecto según el papel de la frase en la fórmula */
const PLANOS: Record<Beat, Plano[]> = {
  gancho: ['medio', 'primer_plano'],
  lugar: ['general'],
  escalada: ['medio', 'primer_plano', 'medio', 'general'],
  misterio: ['primer_plano'],
  giro: ['medio', 'general'],
  suerte: ['medio'],
  desgracia: ['primer_plano', 'medio'],
  remate: ['primer_plano', 'medio'],
};
const MOVS: Record<Plano, Mov[]> = {
  general: ['alejar', 'grua', 'lateral', 'orbita'],
  medio: ['acercar', 'orbita', 'lateral', 'acercar', 'grua'],
  primer_plano: ['acercar', 'orbita', 'acercar'],
};
/** desenfoque de la skill por plano: primeros planos 12–16 px, medios 10–12, abiertos 0 */
const DOF: Record<Plano, number> = { general: 0, medio: 11, primer_plano: 14 };

interface Escena {
  i0: number;
  i1: number;
  lugar: FraseGuion['lugar'];
  hora: FraseGuion['hora'];
  clima: FraseGuion['clima'];
  reparto: string[];
}

export function planificar(g: GuionEstructurado, o: OpcPlan = {}): Proyecto {
  const fps = o.fps ?? 30;
  const ritmo = o.ritmo ?? 3.5;
  const semilla = o.semilla ?? hash(g.titulo + g.frases.map((f) => f.texto).join(' '));
  const R = rng(semilla);
  const pick = <T,>(a: T[]) => a[Math.floor(R() * a.length) % a.length];
  const textos = g.frases.map((f) => f.texto);
  const pal: PalabraFrase[] = o.palabras?.length ? repartirEnFrases(o.palabras, textos) : estimarTiempos(textos, { fps, ritmo });

  // ---- personajes (fichas fijas: el mismo dibujo en todas las tomas) ----
  const personajes = g.personajes.map((p) => crearPersonaje(p.id, p.nombre, p.papel, p.rasgos));
  const altoDe = (id: string) => {
    const pj = personajes.find((p) => p.id === id);
    // el cerdo a cuatro patas mide 0,7 m: la cámara lo encuadra a su altura
    return pj?.rasgos?.especie === 'cochino' ? 0.75 : ESTATURA[pj?.build ?? 'adult'];
  };

  // ---- escenas ----
  const escenas: Escena[] = [];
  g.frases.forEach((f, i) => {
    const e = escenas[escenas.length - 1];
    if (e && !f.corte && e.lugar === f.lugar && e.hora === f.hora && e.clima === f.clima) {
      e.i1 = i;
      for (const a of f.actuan) if (!e.reparto.includes(a.id)) e.reparto.push(a.id);
    } else escenas.push({ i0: i, i1: i, lugar: f.lugar, hora: f.hora, clima: f.clima, reparto: f.actuan.map((a) => a.id) });
  });
  // un lugar conserva su variante en todo el video (si volvemos, es el mismo sitio)
  const variantes = new Map<string, number>();
  const varianteDe = (l: string) => {
    if (!variantes.has(l)) variantes.set(l, (semilla + hash(l)) % 6);
    return variantes.get(l)!;
  };

  // ---- tiempos de cada frase ----
  const ini = g.frases.map((_, i) => pal.find((p) => p.frase === i)?.a ?? 0);
  const fin = g.frases.map((_, i) => {
    const ps = pal.filter((p) => p.frase === i);
    return ps.length ? ps[ps.length - 1].b : 0;
  });
  const ultimo = pal.length ? pal[pal.length - 1].b : fps * 3;
  const total = ultimo + 8; // el video termina en la última palabra (+ 8 cuadros de aire)

  const tomas: Toma[] = [];
  let camPrev: Omit<ClaveCam, 'f'> | null = null;
  let planoPrev: Plano | null = null;
  let azPrev = 0;

  for (const esc of escenas) {
    // posiciones de la escena: en fila, centrados, un poco escalonados en profundidad
    const pos = new Map<string, { x: number; z: number }>();
    const n = Math.max(1, esc.reparto.length);
    const sep = n > 3 ? 0.95 : 1.1;
    esc.reparto.forEach((id, k) => pos.set(id, { x: (k - (n - 1) / 2) * sep, z: k % 2 ? -0.35 : 0 }));
    const ultimaExpr = new Map<string, Expr>();
    const yaActuo = new Set<string>();

    for (let fi = esc.i0; fi <= esc.i1; fi++) {
      const fr = g.frases[fi];
      const primera = fi === esc.i0;
      const a = fi === 0 ? 0 : Math.max(0, ini[fi] - 3);
      const b = fi === g.frases.length - 1 ? total : Math.max(a + 6, ini[fi + 1] - 3);
      const durS = (b - a) / fps;
      const palF = pal.filter((p) => p.frase === fi);

      // ---- actores ----
      const actuan = new Map(fr.actuan.map((x) => [x.id, x]));
      const protas = fr.actuan.map((x) => x.id).filter((id) => pos.has(id));
      const sujetosIds = protas.length ? protas : esc.reparto;
      const centro = sujetosIds.reduce((s, id) => s + pos.get(id)!.x, 0) / Math.max(1, sujetosIds.length);
      const actores: ActorToma[] = [];
      const efectos: Efecto[] = [];
      for (const id of esc.reparto) {
        const p = pos.get(id)!;
        const ac = actuan.get(id);
        const accion = ac?.accion ?? 'quieto';
        const expr = ac?.expr ?? ultimaExpr.get(id) ?? 'smile';
        if (ac) ultimaExpr.set(id, ac.expr);
        // mira hacia el centro de los que actúan (o al frente si está solo)
        const mira: -1 | 0 | 1 = esc.reparto.length === 1 ? 0 : p.x < centro - 0.1 ? 1 : p.x > centro + 0.1 ? -1 : 0;
        const act: ActorToma = { personaje: id, x: p.x, z: p.z, accion, expr, mira };
        if (accion === 'caminar' || accion === 'correr') {
          // llega a su sitio si es su primera frase en la escena; si no, sale hacia su lado
          const dist = Math.min(SPEED[accion] * durS, accion === 'correr' ? 3.6 : 2.4);
          const lado = p.x >= 0 ? 1 : -1;
          if (!yaActuo.has(id)) {
            // entra desde fuera (su lado del cuadro): si venía desde el centro pasaba por delante de los demás
            act.x = p.x + lado * dist;
            act.hastaX = p.x;
          } else {
            act.hastaX = p.x + lado * dist;
            pos.set(id, { x: act.hastaX, z: p.z });
          }
          if (accion === 'correr') efectos.push({ tipo: 'polvo', f: a + 4, personaje: id });
        }
        if (ac?.globo && ac.globo !== 'ninguno') {
          act.globo = ac.globo;
          act.globoF = a + 4;
        }
        if (ac?.habla) {
          const citas = palF.filter((w) => w.cita);
          const tramo = citas.length ? citas : palF;
          if (tramo.length) act.habla = [{ a: tramo[0].a - 1, b: tramo[tramo.length - 1].b }];
        }
        if (accion === 'caer') {
          efectos.push({ tipo: 'polvo', f: a + 11, personaje: id });
          efectos.push({ tipo: 'estrellas', f: a + 16, personaje: id });
        }
        if (ac?.lleva && ac.lleva !== 'nada') act.lleva = ac.lleva;
        if (ac?.cambios?.length) {
          const limpia = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
          let desde = 0;
          act.cambios = [];
          for (const c of ac.cambios) {
            const k = limpia(c.palabra);
            const j = palF.findIndex((w, n) => n >= desde && limpia(w.w).startsWith(k));
            if (j < 0) continue;
            desde = j + 1;
            const { palabra: _p, ...resto } = c;
            void _p;
            // la cara cambia 2 cuadros antes de la palabra (las reacciones caen 0–3 cuadros antes, regla de la skill)
            act.cambios.push({ ...resto, f: Math.max(a, palF[j].a - 2) });
          }
        }
        if (ac) yaActuo.add(id);
        actores.push(act);
      }

      // ---- cámara ----
      let plano: Plano = fr.plano ?? pick(PLANOS[fr.beat]);
      if (plano === 'primer_plano' && sujetosIds.length > 2) plano = 'medio';
      if (primera && !fr.plano && esc.i1 > esc.i0 && fr.beat !== 'gancho') plano = 'general'; // presentar el lugar
      if (plano === planoPrev && plano !== 'medio' && !fr.plano) plano = 'medio';
      const exprs = fr.actuan.map((x) => x.expr);
      const angulo: Angulo = exprs.some((e) => BAJO.includes(e)) ? 'bajo' : exprs.some((e) => ALTO.includes(e)) && R() < 0.6 ? 'alto' : 'normal';
      const mov: Mov = pick(MOVS[plano]);
      // azimut: alterna de lado para que cada encuadre se vea distinto, sin pasar por detrás
      let az = (R() * 2 - 1) * 26;
      if (Math.abs(az - azPrev) < 12) az = azPrev > 0 ? -12 - R() * 14 : 12 + R() * 14;
      const enc: Encuadre = { plano, mov, angulo, az, lado: R() < 0.5 ? 1 : -1 };
      // en primer plano, el sujeto es el primero que actúa
      const ids = plano === 'primer_plano' && sujetosIds.length > 1 ? sujetosIds.slice(0, 1) : sujetosIds;
      const camina = actores.some((ac) => ac.hastaX !== undefined && ids.includes(ac.personaje));
      // quien camina o corre: plano medio y la cámara lo acompaña (encuadre al principio → encuadre al final)
      if (camina && plano !== 'medio') enc.plano = plano = 'medio';
      if (camina) enc.mov = 'acercar';
      const sujetos = (alFinal: boolean): Sujeto[] => {
        const out = ids.map((id) => {
          const ac = actores.find((x) => x.personaje === id)!;
          return { x: alFinal && ac.hastaX !== undefined ? ac.hastaX : ac.x, z: ac.z, alto: altoDe(id) };
        });
        return out.length ? out : [{ x: 0, z: 0, alto: 1.68 }];
      };
      const suj = sujetos(false);
      const cI = encuadrar(suj, enc).ini;
      const cF = encuadrar(sujetos(true), enc).fin;
      let entrada: Toma['entrada'] = 'fundido';
      const camara: ClaveCam[] = [];
      if (!primera && camPrev) {
        // los saltos grandes se tapan con un destello de 4 cuadros (nunca dos seguidos: la cámara viaja)
        if (salto(camPrev, cI) > 9 && tomas[tomas.length - 1]?.entrada !== 'destello') {
          entrada = 'destello';
          camara.push({ f: a, ...cI }, { f: b, ...cF });
        } else {
          entrada = 'continua';
          const T = Math.max(3, Math.min(Math.round(Math.max(18, (b - a) * 0.35)), 28, b - a - 3));
          camara.push({ f: a, ...camPrev }, { f: a + T, ...cI, curva: 'salida' }, { f: b, ...cF });
        }
      } else {
        camara.push({ f: a, ...cI }, { f: b, ...cF });
        // escena nueva en el mismo lugar: corte con destello (el fundido se guarda para los cambios de lugar)
        const prev = tomas[tomas.length - 1];
        if (prev && prev.lugar === fr.lugar && prev.hora === fr.hora) entrada = 'destello';
      }
      if (fi === 0) entrada = 'fundido';
      camPrev = cF;
      planoPrev = plano;
      azPrev = az;

      // ---- cifra (discreta, arriba), golpes e impactos ----
      let cifra: Toma['cifra'];
      if (fr.cifra) {
        const sinPuntos = fr.cifra.texto.replace(/[.,\s]/g, '');
        const limpia = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
        const clave = fr.cifra.palabra ? limpia(fr.cifra.palabra) : '';
        const w =
          (clave ? palF.find((p) => limpia(p.w) === clave) : undefined) ??
          palF.find((p) => p.w.replace(/[.,\s«»"“”¡!¿?]/g, '').includes(sinPuntos)) ??
          palF[Math.floor(palF.length / 3)];
        cifra = { texto: fr.cifra.texto, sub: fr.cifra.sub, f: Math.max(a, (w?.a ?? a + 6) - 2) };
      }
      const golpes: number[] = [];
      if (fr.golpe || IMPACTO.test(fr.texto)) {
        const exacta = typeof fr.golpe === 'string' ? palF.find((p) => p.w.toLowerCase().replace(/[^a-z0-9áéíóúñü']/g, '').startsWith((fr.golpe as string).toLowerCase())) : undefined;
        const w = exacta ?? palF.find((p) => IMPACTO.test(p.w)) ?? palF[Math.floor(palF.length * 0.6)];
        const gf = Math.max(a + 2, (w?.a ?? a + 10) - 1);
        golpes.push(gf);
        // el impacto sale sobre quien lo recibe (el que cae), si no sobre el protagonista
        const quien = fr.actuan.find((x) => x.accion === 'caer')?.id ?? sujetosIds[0];
        if (quien) efectos.push({ tipo: 'impacto', f: gf, personaje: quien });
      }
      if (cifra) golpes.push(cifra.f + 1);

      // ---- plano detalle con gráfico (inserto) ----
      let insertos: Toma['insertos'];
      if (fr.grafico?.pasos.length) {
        const gr = fr.grafico;
        const limpia = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
        let desdeIdx = 0;
        const buscar = (w?: string) => {
          if (!w) return undefined;
          const c = limpia(w);
          const j = palF.findIndex((p, n) => n >= desdeIdx && limpia(p.w).startsWith(c));
          if (j < 0) return undefined;
          desdeIdx = j + 1;
          return palF[j];
        };
        const w0 = buscar(gr.desde);
        if (gr.desde) desdeIdx = Math.max(0, palF.indexOf(w0!));
        const pasos = gr.pasos.map(({ palabra, ...p }) => ({ ...p, f: (buscar(palabra)?.a ?? -1) - 1 }));
        const ia = Math.max(a + 10, (w0?.a ?? (pasos[0].f >= 0 ? pasos[0].f + 1 : a + 12)) - 3);
        pasos.forEach((p, n) => {
          if (p.f < ia) p.f = n === 0 ? ia + 1 : Math.max(ia + 1, pasos[n - 1].f + 8);
        });
        const wh = buscar(gr.hasta);
        const ultimo = pasos[pasos.length - 1].f;
        const ib = Math.min(b - 5, wh ? wh.b + 3 : ultimo + Math.round(fps * 1.0));
        if (ib - ia >= 18) insertos = [{ a: ia, b: ib, tipo: gr.tipo, titulo: gr.titulo, pasos, giro: gr.giro }];
      }

      const foco = suj[0];
      tomas.push({
        insertos,
        id: `t${fi + 1}`,
        a,
        b,
        lugar: fr.lugar,
        hora: fr.hora,
        clima: fr.clima,
        variante: varianteDe(fr.lugar),
        actores,
        camara,
        dof: { cInf: DOF[plano], foco: [foco.x, foco.alto * 0.86, foco.z] },
        cifra,
        golpes: golpes.length ? golpes : undefined,
        entrada,
        efectos: efectos.length ? efectos : undefined,
        texto: fr.texto,
        beat: fr.beat,
      });
    }
  }

  return {
    version: 1,
    id: o.id ?? `p${Date.now().toString(36)}`,
    titulo: g.titulo,
    idea: o.idea ?? '',
    guion: textos.join(' '),
    fps,
    total,
    ancho: 1080,
    alto: 1920,
    personajes,
    tomas,
    palabras: pal.map(({ w, a, b }) => ({ w, a, b })),
    creado: Date.now(),
    modificado: Date.now(),
  };
}

export const esInterior = (l: string) => (INTERIORES as string[]).includes(l);
