// Puente con la página de Claude (cuando la app se abre como artefacto en claude.ai). Fuera de Claude todo devuelve
// null y la app funciona igual: guarda en este navegador y usa Gemini con clave.
type Uso = (nombre: string) => Promise<unknown>;

const uso = (): Uso | null => {
  const c = (globalThis as { claude?: { use?: Uso } }).claude;
  return c && typeof c.use === 'function' ? c.use.bind(c) : null;
};

const memo = new Map<string, Promise<unknown>>();
/** el espacio de una capacidad de la página, o null si aquí no existe */
export function capacidad<T>(nombre: string, espera = 8000): Promise<T | null> {
  if (!memo.has(nombre)) {
    const u = uso();
    memo.set(
      nombre,
      u
        ? Promise.race([u(nombre).catch(() => null), new Promise((r) => setTimeout(() => r(null), espera))])
        : Promise.resolve(null),
    );
  }
  return memo.get(nombre) as Promise<T | null>;
}

export const enClaude = () => uso() !== null;

// ---- pedir texto a Claude (capacidad «sample») ----
interface Sample {
  (entrada: string | { role: 'user' | 'assistant'; content: string }[], op?: { modelTier?: 'quick' | 'default' | 'complex'; cache?: boolean; onText?: (x: { text: string }) => void }): Promise<{
    text: string;
    truncated?: boolean;
  }>;
}
export const claudeTexto = () => capacidad<Sample>('sample');

// ---- guardar en la cuenta (capacidades «db» y «user») ----
interface Snap {
  exists: boolean;
  data(): unknown;
}
interface Doc {
  get(): Promise<Snap>;
  set(v: unknown): Promise<void>;
  delete(): Promise<void>;
}
interface Col {
  get(): Promise<{ docs: Snap[] }>;
}
export interface Db {
  doc(p: string): Doc;
  collection(p: string): Col;
}
interface Usuario {
  id(): Promise<string>;
}

let cuenta: Promise<{ db: Db; ruta: string } | null> | null = null;
/** colección privada de esta persona (nadie más la lee), o null fuera de Claude */
export function almacenCuenta(): Promise<{ db: Db; ruta: string } | null> {
  if (!cuenta)
    cuenta = (async () => {
      const [db, u] = await Promise.all([capacidad<Db>('db'), capacidad<Usuario>('user')]);
      if (!db || !u) return null;
      try {
        const id = await u.id();
        return id ? { db, ruta: `data/users/${id}` } : null;
      } catch {
        return null;
      }
    })();
  return cuenta;
}
