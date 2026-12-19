// Tiempos por palabra. Sin voz grabada se estiman (3,5 palabras por segundo, casi sin pausas, como pide la skill);
// cuando hay voz (Fase C) se usan los tiempos reales y el plan se rehace con ellos.
import type { Palabra } from '../motor/tipos';

export interface PalabraFrase extends Palabra {
  /** índice de la frase a la que pertenece */
  frase: number;
  /** va entre comillas (lo dice un personaje) */
  cita: boolean;
}

/** sílabas aproximadas de una palabra en español (grupos de vocales) */
export function silabas(w: string): number {
  const v = w.toLowerCase().replace(/[^a-záéíóúüñ0-9]/g, '');
  if (/^\d+([.,]\d+)*$/.test(v)) return Math.max(2, v.replace(/\D/g, '').length); // cifras: se leen largas
  const g = v.match(/[aeiouáéíóúü]+/g);
  return Math.max(1, g ? g.length : 1);
}

/** separa una frase en palabras, marcando las que van entre comillas */
export function palabrasDe(texto: string): { w: string; cita: boolean }[] {
  const out: { w: string; cita: boolean }[] = [];
  let cita = false;
  for (const tok of texto.split(/\s+/).filter(Boolean)) {
    const abre = /^[«“"]/.test(tok);
    const cierra = /[»”"][.,!?…;:]*$/.test(tok) && !(abre && tok.length === 1);
    if (abre) cita = true;
    out.push({ w: tok, cita });
    if (cierra) cita = false;
  }
  return out;
}

export interface OpcTiempos {
  fps: number;
  /** palabras por segundo (3,2–3,8) */
  ritmo: number;
  /** cuadro en que empieza la voz (la referencia empieza en el 1–4) */
  inicio?: number;
}

/** Tiempos estimados de todas las frases */
export function estimarTiempos(frases: string[], o: OpcTiempos): PalabraFrase[] {
  const out: PalabraFrase[] = [];
  const todas = frases.map((t) => palabrasDe(t));
  const nPal = todas.reduce((s, x) => s + x.length, 0);
  const nSil = todas.reduce((s, x) => s + x.reduce((k, p) => k + silabas(p.w), 0), 0);
  if (!nPal) return out;
  // segundos por sílaba para que la media salga al ritmo pedido (descontando las pausas cortas)
  const pausas = frases.length * 0.14 + todas.reduce((s, x) => s + x.filter((p) => /[,;:]$/.test(p.w)).length, 0) * 0.06;
  const durVoz = nPal / o.ritmo;
  const sps = Math.max(0.05, (durVoz - pausas - 0.02 * nPal) / nSil);
  let t = (o.inicio ?? 2) / o.fps;
  todas.forEach((ps, fi) => {
    ps.forEach((p) => {
      const d = silabas(p.w) * sps + 0.02;
      out.push({ w: p.w, a: Math.round(t * o.fps), b: Math.round((t + d) * o.fps), frase: fi, cita: p.cita });
      t += d;
      if (/[,;:]$/.test(p.w)) t += 0.06;
    });
    t += 0.14;
  });
  return out;
}

/** Asigna a cada palabra de una voz real (Fase C) su frase, por orden */
export function repartirEnFrases(palabras: Palabra[], frases: string[]): PalabraFrase[] {
  const out: PalabraFrase[] = [];
  let k = 0;
  frases.forEach((t, fi) => {
    for (const p of palabrasDe(t)) {
      const real = palabras[k++];
      if (!real) return;
      out.push({ ...real, frase: fi, cita: p.cita });
    }
  });
  return out;
}
