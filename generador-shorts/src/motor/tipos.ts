// Modelo de un short: todo lo que el motor necesita para dibujar cualquier cuadro (es una función pura del proyecto y
// del número de cuadro, como story.ts + world.ts de la skill). El generador (src/generador) lo escribe solo a partir
// de una idea; la app lo guarda como JSON y el render de PC (pc/) lee el mismo archivo.
import type { Build, Expr, Outfit } from './skill/toon';
import type { Rasgos } from './reparto';

export type V3 = [number, number, number];

export type Lugar = 'pueblo' | 'campo' | 'bosque' | 'playa' | 'casa' | 'ciudad' | 'desierto' | 'montana' | 'espacio' | 'castillo';
export type Hora = 'dia' | 'atardecer' | 'noche';
export type Clima = 'despejado' | 'lluvia' | 'nieve' | 'niebla';

export type Accion =
  | 'quieto'
  | 'hablar'
  | 'caminar'
  | 'correr'
  | 'saltar'
  | 'sentado'
  | 'celebrar'
  | 'saludar'
  | 'senalar'
  | 'pensar'
  | 'encogerse'
  | 'asustarse'
  | 'caer'
  | 'tumbado'
  | 'pelear'
  | 'bailar'
  | 'llorar';

export type Globo = 'ninguno' | 'exclamacion' | 'interrogacion' | 'corazon' | 'enfado' | 'idea' | 'sudor' | 'zzz' | 'musica' | 'puntos';

export interface Personaje {
  id: string;
  nombre: string;
  /** vestuario de la skill (toon.ts): el mismo en todas las tomas */
  outfit: Outfit;
  build: Build;
  /** descripción corta para la ficha («soldado», «gata astronauta»…) */
  papel: string;
  /** rasgos en palabras sencillas (para editar la ficha); el vestuario sale de aquí */
  rasgos?: Rasgos;
}

export interface ActorToma {
  personaje: string;
  /** posición en el suelo (m); la cámara se planifica alrededor de esta zona */
  x: number;
  z: number;
  /** si camina o corre: hasta dónde llega al final de la toma */
  hastaX?: number;
  hastaZ?: number;
  accion: Accion;
  expr: Expr;
  /** hacia dónde mira en pantalla: -1 izquierda, 0 de frente, 1 derecha */
  mira: -1 | 0 | 1;
  globo?: Globo;
  /** cuadro (absoluto) en que aparece el globo */
  globoF?: number;
  /** la boca se mueve con la voz cuando dice una frase entre comillas */
  habla?: { a: number; b: number }[];
}

/** Llave de cámara, igual que en story.ts de la skill: glide = deslizamiento suave (smootherstep) */
export interface ClaveCam {
  f: number;
  pos: V3;
  look: V3;
  fov: number;
  glide?: boolean;
  /** curva del tramo que llega a esta llave: 'salida' arranca rápido y frena suave (~8–10 cuadros), como la
   *  referencia; sin curva y sin glide = velocidad constante (acercamiento lento que nunca se detiene) */
  curva?: 'salida';
}

/** efecto 2D plano dentro de la escena (dibujos fx* de toon.ts) */
export interface Efecto {
  tipo: 'impacto' | 'polvo' | 'estrellas' | 'chapuzon';
  /** cuadro absoluto en que empieza */
  f: number;
  /** personaje sobre el que sale (cabeza para impacto/estrellas, pies para polvo) o punto fijo */
  personaje?: string;
  pos?: V3;
}

export interface Toma {
  id: string;
  /** cuadros [a, b) */
  a: number;
  b: number;
  lugar: Lugar;
  hora: Hora;
  clima: Clima;
  variante: number;
  actores: ActorToma[];
  camara: ClaveCam[];
  /** desenfoque de lente (px a 1080x1920) y punto de enfoque */
  dof: { cInf: number; foco?: V3 };
  /** cifra importante: discreta, arriba del cuadro, sin tapar a nadie */
  cifra?: { texto: string; sub?: string; f: number };
  /** golpes de cámara (impactos): cuadros absolutos */
  golpes?: number[];
  /** cómo entra la toma: fundido de 6 cuadros (por defecto), cámara continua (misma escena, sin corte) o
   *  destello de 4 cuadros */
  entrada?: 'fundido' | 'continua' | 'destello';
  efectos?: Efecto[];
  /** texto de la narración que cubre la toma (para la ficha de la toma) */
  texto: string;
  /** papel en la fórmula del guion (gancho, lugar, escalada…) */
  beat?: string;
}

export interface Palabra {
  w: string;
  /** cuadros [a, b) */
  a: number;
  b: number;
}

export interface Proyecto {
  version: 1;
  id: string;
  titulo: string;
  idea: string;
  guion: string;
  fps: number;
  total: number;
  ancho: number;
  alto: number;
  personajes: Personaje[];
  tomas: Toma[];
  palabras: Palabra[];
  /** nivel de la voz por cuadro (0..1), para mover las bocas; sin voz, se simula con las palabras */
  envolvente?: number[];
  creado: number;
  modificado: number;
}
