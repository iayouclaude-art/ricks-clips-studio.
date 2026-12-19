// Historias y ajustes. Las historias se guardan en este navegador y, si la app se abre dentro de Claude, también en la
// cuenta de la persona (privadas: nadie más las lee). La clave de Gemini se queda siempre solo en este navegador.
import type { GuionEstructurado } from '../generador/estructura';
import { planificar } from '../generador/planificar';
import type { Proyecto } from '../motor/tipos';
import { almacenCuenta } from './plataforma';

export interface Guardado {
  id: string;
  idea: string;
  segundos: number;
  semilla: number;
  guion: GuionEstructurado;
  /** texto del guion tal como lo escribió la persona o la IA */
  texto: string;
  creado: number;
  modificado: number;
}

const K_LISTA = 'gs.proyectos';
const K_AJUSTES = 'gs.ajustes';
/** ids que ya están en la cuenta de Claude (si faltan allí, se borraron desde otro equipo) */
const K_EN_CUENTA = 'gs.enCuenta';

export interface Ajustes {
  claveGemini: string;
  modeloGemini: string;
  /** palabras por segundo de la voz (3,2–3,8) */
  ritmo: number;
}
const AJUSTES0: Ajustes = { claveGemini: '', modeloGemini: '', ritmo: 3.5 };

const leer = <T,>(k: string, def: T): T => {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : def;
  } catch {
    return def;
  }
};
const escribir = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* sin almacenamiento local: se sigue en memoria */
  }
};

// los ajustes (con la clave de Gemini) se quedan SOLO en este navegador, nunca en la cuenta
export const ajustes = (): Ajustes => ({ ...AJUSTES0, ...leer<Partial<Ajustes>>(K_AJUSTES, {}) });
export const guardarAjustes = (a: Ajustes) => escribir(K_AJUSTES, a);

// ---- historias: en memoria + este navegador + (dentro de Claude) la cuenta de la persona ----
let memo: Guardado[] = leer<Guardado[]>(K_LISTA, []);
let enCuenta = new Set(leer<string[]>(K_EN_CUENTA, []));
let donde: 'navegador' | 'cuenta' = 'navegador';
const oyentes = new Set<() => void>();
export const alCambiarLista = (fn: () => void) => {
  oyentes.add(fn);
  return () => void oyentes.delete(fn);
};
const avisar = () => oyentes.forEach((f) => f());
const local = () => {
  escribir(K_LISTA, memo.slice(0, 60));
  escribir(K_EN_CUENTA, [...enCuenta]);
};
/** dónde se están guardando las historias */
export const guardadoEn = () => donde;

export const lista = (): Guardado[] => [...memo].sort((a, b) => b.modificado - a.modificado);

export function guardar(g: Guardado) {
  const n = { ...g, modificado: Date.now() };
  memo = [n, ...memo.filter((x) => x.id !== g.id)].slice(0, 60);
  local();
  subir(n.id, n);
  avisar();
}

export function borrar(id: string) {
  memo = memo.filter((x) => x.id !== id);
  local();
  subir(id, null);
  avisar();
}

// escrituras a la cuenta: una a la vez por historia, siempre la última versión
const pendientes = new Map<string, Guardado | null>();
const ocupados = new Set<string>();
function subir(id: string, g: Guardado | null) {
  pendientes.set(id, g);
  void sincronizar(id);
}
async function sincronizar(id: string) {
  if (ocupados.has(id)) return;
  ocupados.add(id);
  try {
    const c = await almacenCuenta();
    if (!c) return void pendientes.delete(id);
    while (pendientes.has(id)) {
      const v = pendientes.get(id)!;
      pendientes.delete(id);
      const d = c.db.doc(`${c.ruta}/${id}`);
      try {
        if (v) {
          await d.set(JSON.parse(JSON.stringify(v)));
          enCuenta.add(id);
        } else {
          await d.delete();
          enCuenta.delete(id);
        }
        local();
      } catch (e) {
        console.warn('No se pudo guardar en la cuenta', e);
      }
    }
  } finally {
    ocupados.delete(id);
  }
}

/** Dentro de Claude: trae las historias de la cuenta y las junta con las de este navegador */
export async function cargarDeCuenta(): Promise<boolean> {
  const c = await almacenCuenta();
  if (!c) return false;
  try {
    const snap = await Promise.race([c.db.collection(c.ruta).get(), new Promise<never>((_, no) => setTimeout(() => no(new Error('tiempo')), 10000))]);
    const remotos = snap.docs.map((d) => structuredClone(d.data()) as Guardado).filter((g) => g && g.id && g.guion);
    const ids = new Set(remotos.map((r) => r.id));
    const m = new Map<string, Guardado>();
    for (const l of memo) {
      if (ids.has(l.id)) m.set(l.id, l);
      else if (!enCuenta.has(l.id)) {
        // solo estaba en este navegador: se sube
        m.set(l.id, l);
        subir(l.id, l);
      } // estaba en la cuenta y ya no: se borró desde otro equipo
    }
    for (const r of remotos) {
      const l = m.get(r.id);
      if (!l || r.modificado >= l.modificado) m.set(r.id, r);
      else subir(l.id, l); // la copia de este navegador es más nueva
    }
    memo = [...m.values()];
    enCuenta = new Set([...ids, ...enCuenta].filter((id) => m.has(id)));
    donde = 'cuenta';
    local();
    avisar();
    return true;
  } catch (e) {
    console.warn('No se pudo leer la cuenta', e);
    return false;
  }
}

export const nuevoId = () => `h${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;

/** proyecto listo para el motor a partir de lo guardado */
export function proyectoDe(g: Guardado): Proyecto {
  return planificar(g.guion, { semilla: g.semilla, id: g.id, idea: g.idea, ritmo: ajustes().ritmo });
}
