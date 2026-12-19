// Guion estructurado: el paso intermedio entre la idea y el proyecto. Lo escribe la IA (opcional) o el analizador
// local a partir de un guion escrito a mano; el planificador lo convierte en tomas, cámara y tiempos.
import type { Expr } from '../motor/skill/toon';
import type { Accion, Clima, Globo, Hora, Lugar } from '../motor/tipos';
import type { Rasgos } from '../motor/reparto';

/** papel de cada frase en la fórmula de la skill (BIBLIA_DE_ESTILO) */
export type Beat = 'gancho' | 'lugar' | 'escalada' | 'misterio' | 'giro' | 'suerte' | 'desgracia' | 'remate';
export type Plano = 'general' | 'medio' | 'primer_plano';

export interface PersonajeGuion {
  id: string;
  nombre: string;
  /** uno de PAPELES de reparto.ts (panadero, rey, gato…) */
  papel: string;
  rasgos?: Partial<Rasgos>;
}

export interface ActuaGuion {
  id: string;
  accion: Accion;
  expr: Expr;
  globo?: Globo;
  /** dice en voz alta lo que va entre comillas en la frase */
  habla?: boolean;
}

export interface FraseGuion {
  texto: string;
  beat: Beat;
  lugar: Lugar;
  hora: Hora;
  clima: Clima;
  actuan: ActuaGuion[];
  cifra?: { texto: string; sub?: string };
  plano?: Plano;
  /** impacto: sacudida de cámara y destello de impacto en el personaje principal */
  golpe?: boolean;
}

export interface GuionEstructurado {
  titulo: string;
  personajes: PersonajeGuion[];
  frases: FraseGuion[];
  /** datos reales en que se basa la historia, con su fuente (regla de la skill) */
  fuentes?: string[];
}

export const BEATS: { id: Beat; nombre: string; ayuda: string }[] = [
  { id: 'gancho', nombre: 'Gancho', ayuda: 'Una paradoja dicha como hecho, 10–16 palabras, sin introducción.' },
  { id: 'lugar', nombre: 'Lugar y época', ayuda: 'Año, lugar, una persona común con nombre y números concretos.' },
  { id: 'escalada', nombre: 'Escalada', ayuda: '3–6 momentos: se ríen, dudan o se burlan; sube lo que está en juego.' },
  { id: 'misterio', nombre: 'Misterio', ayuda: '«Espera… ¿qué?» o una pregunta.' },
  { id: 'giro', nombre: 'Giro', ayuda: 'Empieza con «Fíjate…»: el mecanismo real con una comparación cotidiana.' },
  { id: 'suerte', nombre: 'Por suerte…', ayuda: 'Primera mitad de la doble línea seca.' },
  { id: 'desgracia', nombre: 'Por desgracia…', ayuda: 'Segunda mitad de la doble línea seca.' },
  { id: 'remate', nombre: 'Remate', ayuda: 'Final irónico. El video termina en la última palabra.' },
];
