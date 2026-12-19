// IA opcional (Google Gemini, tiene nivel gratuito): de una idea a un guion estructurado con la fórmula de la skill.
// La clave la escribe la persona en Ajustes y se guarda solo en este navegador. Sin clave, la app funciona igual con
// el guion escrito a mano, el formulario guiado o los ejemplos.
import type { Expr } from '../motor/skill/toon';
import { PAPELES } from '../motor/reparto';
import type { Accion, Clima, Globo, Hora, Lugar } from '../motor/tipos';
import type { ActuaGuion, Beat, FraseGuion, GuionEstructurado, PersonajeGuion, Plano } from './estructura';

const LUGARES: Lugar[] = ['pueblo', 'campo', 'bosque', 'playa', 'casa', 'ciudad', 'desierto', 'montana', 'espacio', 'castillo'];
const HORAS: Hora[] = ['dia', 'atardecer', 'noche'];
const CLIMAS: Clima[] = ['despejado', 'lluvia', 'nieve', 'niebla'];
const ACCIONES: Accion[] = ['quieto', 'hablar', 'caminar', 'correr', 'saltar', 'sentado', 'celebrar', 'saludar', 'senalar', 'pensar', 'encogerse', 'asustarse', 'caer', 'tumbado', 'pelear', 'bailar', 'llorar'];
const EXPRS: Expr[] = ['smile', 'smile_closed', 'laugh', 'grin', 'shock', 'nervous', 'stern', 'sad', 'cry', 'angry', 'furious', 'scared', 'think', 'confused', 'evil', 'love', 'tired', 'bored', 'shy', 'proud', 'determined', 'pained', 'dazed', 'relief', 'shout'];
const GLOBOS: Globo[] = ['ninguno', 'exclamacion', 'interrogacion', 'corazon', 'enfado', 'idea', 'sudor', 'zzz', 'musica', 'puntos'];
const BEATS: Beat[] = ['gancho', 'lugar', 'escalada', 'misterio', 'giro', 'suerte', 'desgracia', 'remate'];
const PLANOS: Plano[] = ['general', 'medio', 'primer_plano'];

const uno = <T extends string>(v: unknown, lista: readonly T[], def: T): T => (lista.includes(v as T) ? (v as T) : def);
const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '') || 'p';

/** Comprueba y corrige un guion estructurado venido de fuera (IA o archivo): nada fuera de lo que el motor sabe dibujar */
export function sanear(x: unknown): GuionEstructurado {
  const o = (x ?? {}) as Record<string, unknown>;
  const pjs = (Array.isArray(o.personajes) ? o.personajes : []) as Record<string, unknown>[];
  const personajes: PersonajeGuion[] = pjs.slice(0, 5).map((p, i) => {
    const nombre = String(p.nombre ?? `Personaje ${i + 1}`).slice(0, 30);
    const papel = PAPELES[String(p.papel)] ? String(p.papel) : 'persona';
    const r = (p.rasgos ?? {}) as Record<string, unknown>;
    const rasgos: PersonajeGuion['rasgos'] = {};
    for (const k of ['piel', 'colorPelo', 'colorSombrero', 'chaqueta', 'pantalon', 'zapatos', 'colorExtra'] as const) if (typeof r[k] === 'string' && /^#[0-9a-f]{6}$/i.test(r[k] as string)) rasgos[k] = r[k] as string;
    return { id: slug(String(p.id ?? nombre)), nombre, papel, rasgos };
  });
  if (!personajes.length) personajes.push({ id: 'prota', nombre: 'Protagonista', papel: 'hombre' });
  const ids = new Set(personajes.map((p) => p.id));
  const frs = (Array.isArray(o.frases) ? o.frases : []) as Record<string, unknown>[];
  const frases: FraseGuion[] = frs
    .filter((f) => typeof f.texto === 'string' && (f.texto as string).trim())
    .map((f, i, all) => {
      const act = (Array.isArray(f.actuan) ? f.actuan : []) as Record<string, unknown>[];
      const actuan: ActuaGuion[] = act
        .map((a) => ({
          id: slug(String(a.id ?? '')),
          accion: uno(a.accion, ACCIONES, 'quieto'),
          expr: uno(a.expr, EXPRS, 'smile'),
          globo: a.globo ? uno(a.globo, GLOBOS, 'ninguno') : undefined,
          habla: !!a.habla,
        }))
        .filter((a) => ids.has(a.id))
        .slice(0, 4);
      if (!actuan.length) actuan.push({ id: personajes[0].id, accion: 'quieto', expr: 'smile' });
      const c = f.cifra as Record<string, unknown> | undefined;
      return {
        texto: String(f.texto).trim(),
        beat: uno(f.beat, BEATS, i === 0 ? 'gancho' : i === all.length - 1 ? 'remate' : 'escalada'),
        lugar: uno(f.lugar, LUGARES, 'pueblo'),
        hora: uno(f.hora, HORAS, 'dia'),
        clima: uno(f.clima, CLIMAS, 'despejado'),
        actuan,
        cifra: c && typeof c.texto === 'string' && c.texto.trim() ? { texto: String(c.texto).slice(0, 14), sub: c.sub ? String(c.sub).slice(0, 24) : undefined } : undefined,
        plano: f.plano ? uno(f.plano, PLANOS, 'medio') : undefined,
        golpe: !!f.golpe,
      };
    });
  return {
    titulo: String(o.titulo ?? 'Historia').slice(0, 80),
    personajes,
    frases,
    fuentes: Array.isArray(o.fuentes) ? o.fuentes.map(String).slice(0, 6) : undefined,
  };
}

/** Instrucciones para la IA: la fórmula de la skill (referencias/BIBLIA_DE_ESTILO.md) y lo que el motor sabe dibujar */
export function instrucciones(segundos: number): string {
  const palabras = Math.round(segundos * 3.5);
  return `Eres guionista de shorts verticales animados en español (caricatura: personajes 2D planos en mundos 3D).
Escribe UNA historia real y sorprendente, con causa y efecto que se pueda ver, de unas ${palabras} palabras en total
(${segundos} segundos a 3,5 palabras por segundo, una sola voz de narrador, de corrido).

FÓRMULA (obligatoria, en este orden):
1. gancho: una paradoja dicha como hecho, primera frase, sin introducción (10–16 palabras).
2. lugar: 1–2 frases en presente con detalles concretos: año, lugar, una persona común con nombre, números.
3. escalada: 3–6 momentos; los demás se ríen, dudan o se burlan (diálogos cortos entre «comillas»); sube lo que está en juego. 1–2 exageraciones con humor.
4. misterio: «Espera… ¿qué?» o una pregunta corta (una vez).
5. giro: empieza con «Fíjate:» y explica el mecanismo real con una comparación cotidiana.
6. suerte y desgracia: doble línea seca, «Por suerte, …» y luego «Por desgracia, …».
7. remate: final irónico en 1–2 frases. El video termina en la última palabra.
REGLAS: frases de unas 13 palabras, lenguaje hablado y sencillo. Nunca describas con la voz lo que ya se ve.
Sin preguntas al espectador, sin «suscríbete», sin saludos ni despedidas. Solo hechos reales; si las cifras
varían entre fuentes, usa la estimación moderna y dilo así. Nunca menciones ni imites a ningún canal ni creador.

ESCENA de cada frase (solo estos valores):
- lugar: ${LUGARES.join(', ')} (antes de 1900 no uses "ciudad": tiene coches).
- hora: ${HORAS.join(', ')}. La luz cambia con la historia: día al principio, atardecer en la escalada final, noche en la explicación.
- clima: ${CLIMAS.join(', ')}.
- plano (opcional): ${PLANOS.join(', ')}.
- golpe: true en los impactos (algo cae, choca, explota).
PERSONAJES (máximo 4, siempre los mismos): id corto sin tildes, nombre, papel de esta lista:
${Object.keys(PAPELES).join(', ')}.
rasgos opcionales con colores #rrggbb: piel, colorPelo, chaqueta, pantalon, colorSombrero.
En cada frase, "actuan" son los personajes que se ven (1–3), cada uno con:
- accion: ${ACCIONES.join(', ')}.
- expr: ${EXPRS.join(', ')}.
- globo (opcional): ${GLOBOS.join(', ')}.
- habla: true solo si dice el texto entre comillas de esa frase.
Ilustra cada frase de forma literal con las acciones y expresiones. Una cifra importante por frase como mucho
("cifra": {"texto": "47.000", "sub": "soldados"}), solo cuando sea un número que importe.

Responde SOLO con JSON:
{"titulo": "...", "fuentes": ["fuente 1", "..."], "personajes": [{"id": "...", "nombre": "...", "papel": "...", "rasgos": {}}],
 "frases": [{"texto": "...", "beat": "gancho|lugar|escalada|misterio|giro|suerte|desgracia|remate", "lugar": "...", "hora": "...",
 "clima": "...", "plano": "...", "golpe": false, "cifra": null, "actuan": [{"id": "...", "accion": "...", "expr": "...", "globo": "ninguno", "habla": false}]}]}`;
}

const BASE = 'https://generativelanguage.googleapis.com/v1beta';

/** El mejor modelo «flash» de texto disponible para esta clave (los nombres cambian a menudo) */
export async function elegirModelo(clave: string): Promise<string> {
  const r = await fetch(`${BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': clave } });
  if (!r.ok) throw new Error(r.status === 400 || r.status === 403 ? 'La clave de Gemini no es válida.' : `Gemini respondió ${r.status}.`);
  const j = (await r.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
  const nums = (n: string) => (n.match(/(\d+(?:\.\d+)?)/)?.[1] ?? '0').split('.').map(Number);
  const cands = (j.models ?? [])
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => m.name.replace(/^models\//, ''))
    .filter((n) => /^gemini-[\d.]+-flash(-lite)?$/.test(n) || /^gemini-[\d.]+-flash-latest$/.test(n));
  cands.sort((a, b) => {
    const [a1, a2 = 0] = nums(a);
    const [b1, b2 = 0] = nums(b);
    const lite = Number(a.includes('lite')) - Number(b.includes('lite'));
    return b1 - a1 || b2 - a2 || lite;
  });
  if (!cands.length) throw new Error('No encontré ningún modelo Gemini «flash» disponible para esta clave.');
  return cands[0];
}

export interface PeticionIA {
  idea: string;
  segundos: number;
  clave: string;
  modelo?: string;
  /** personajes que la persona quiere sí o sí («Tomás, un panadero») */
  personajes?: string;
}

/** Pide el guion a Gemini y lo devuelve saneado */
export async function guionConIA(p: PeticionIA): Promise<{ guion: GuionEstructurado; modelo: string }> {
  const modelo = p.modelo?.trim() || (await elegirModelo(p.clave));
  const pedido = `Idea: ${p.idea.trim()}${p.personajes?.trim() ? `\nPersonajes que deben salir: ${p.personajes.trim()}` : ''}`;
  const r = await fetch(`${BASE}/models/${encodeURIComponent(modelo)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': p.clave },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: instrucciones(p.segundos) }] },
      contents: [{ role: 'user', parts: [{ text: pedido }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.9 },
    }),
  });
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    if (r.status === 429) throw new Error('Gemini dice que se acabó la cuota gratuita por ahora. Espera un poco o escribe el guion a mano.');
    if (r.status === 404) throw new Error(`El modelo «${modelo}» ya no existe. Borra el modelo en Ajustes para que la app elija uno nuevo.`);
    throw new Error(`Gemini respondió ${r.status}. ${t.slice(0, 200)}`);
  }
  const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const texto = j.candidates?.[0]?.content?.parts?.map((x) => x.text ?? '').join('') ?? '';
  return { guion: leerGuion(texto), modelo };
}

/** JSON de la respuesta de la IA → guion saneado */
export function leerGuion(texto: string): GuionEstructurado {
  const a = texto.indexOf('{');
  const b = texto.lastIndexOf('}');
  let datos: unknown;
  try {
    datos = JSON.parse(a >= 0 && b > a ? texto.slice(a, b + 1) : texto);
  } catch {
    throw new Error('La IA no devolvió un guion válido. Prueba otra vez.');
  }
  const guion = sanear(datos);
  if (guion.frases.length < 4) throw new Error('La IA devolvió un guion demasiado corto. Prueba otra vez.');
  return guion;
}

/** Pide el guion a Claude (dentro de claude.ai, sin clave): `pedir` manda el texto y devuelve la respuesta */
export async function guionConClaude(p: Omit<PeticionIA, 'clave' | 'modelo'>, pedir: (texto: string) => Promise<string>): Promise<GuionEstructurado> {
  const pedido = `${instrucciones(p.segundos)}\n\nIdea: ${p.idea.trim()}${p.personajes?.trim() ? `\nPersonajes que deben salir: ${p.personajes.trim()}` : ''}`;
  let texto: string;
  try {
    texto = await pedir(pedido);
  } catch (e) {
    const c = (e as { code?: string })?.code;
    if (c === 'not_granted') throw new Error('Claude no tiene permiso para escribir aquí. Escribe el guion a mano o usa un ejemplo.');
    if (c === 'rate_limited') throw new Error('Demasiadas peticiones seguidas. Espera un momento y vuelve a probar.');
    throw new Error(`Claude no pudo escribir el guion: ${(e as { message?: string })?.message ?? String(e)}`);
  }
  return leerGuion(texto);
}
