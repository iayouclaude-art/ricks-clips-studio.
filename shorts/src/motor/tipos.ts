// Modelo de un short: todo lo que el motor necesita para dibujar cualquier cuadro (es una función pura del proyecto y
// del número de cuadro, como story.ts + world.ts de la skill). El generador (src/generador) lo escribe solo a partir
// de una idea; la app lo guarda como JSON y el render de PC (pc/) lee el mismo archivo.
import type { Build, Expr, Outfit } from './skill/toon';
import type { Rasgos } from './reparto';

export type V3 = [number, number, number];

export type Lugar = 'pueblo' | 'campo' | 'bosque' | 'playa' | 'casa' | 'ciudad' | 'desierto' | 'montana' | 'espacio' | 'castillo' | 'paris' | 'salon' | 'estacion' | 'carcel' | 'medieval' | 'sala' | 'ermita' | 'isla' | 'bahia' | 'sanfran' | 'muellesf' | 'turco' | 'ceca' | 'pizza' | 'hoy' | 'mapas' | 'agloe' | 'museo' | 'buhardilla';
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
  /** tamaño de la tarjeta (1 = normal; p. ej. 0.55 para alguien apretujado dentro de una caja) */
  escala?: number;
  /** cuánto se eleva sobre el suelo (m), p. ej. sentado sobre algo */
  alzado?: number;
  /** cambios de cara y gesto dentro de la toma, en su palabra (como la referencia: la cara cambia de golpe 2–4 veces
   *  por frase, ojos que se abren, cejas, boca). Cuadros absolutos; la posición no cambia. */
  cambios?: { f: number; expr?: Expr; accion?: Accion; mira?: -1 | 0 | 1; lleva?: Lleva }[];
  /** objeto en las manos: un cuadro delante del pecho o escondido bajo la ropa ('nada' lo suelta en un cambio) */
  lleva?: Lleva;
}

export type Lleva = 'nada' | 'cuadro' | 'cuadro_oculto';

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
  /** cámara holandesa: giro sobre su eje en grados (+ = horario), se interpola entre llaves como pos y look */
  giro?: number;
}

/** Un paso del contenido de un gráfico: empieza en su cuadro (absoluto) y dura hasta el siguiente paso */
export interface PasoGrafico {
  f: number;
  /** texto grande: titular, palabra de la pantalla, nombre en el mapa, letras del cartel */
  texto?: string;
  /** línea pequeña debajo */
  sub?: string;
  /** sello que cae de golpe encima (COPIED!, FAKE, APPROVED…) */
  sello?: string;
  /** color del texto (pantalla) o del sello */
  color?: string;
  /** tacha el texto con una raya roja que se dibuja en 6 cuadros */
  tachar?: boolean;
}

/** Plano detalle (inserto) de un objeto con texto, como las pantallas, móviles y radares de la referencia: dentro de
 *  la toma, la imagen corta a un primer plano del objeto, el contenido cambia con la voz y se vuelve a la escena. */
export interface Inserto {
  /** cuadros absolutos [a, b) dentro de la toma (lejos de sus fundidos) */
  a: number;
  b: number;
  tipo: 'papel' | 'mapa' | 'periodico' | 'telegrama' | 'pantalla' | 'cartel';
  /** rótulo fijo: cabecera del periódico, título del mapa o del documento */
  titulo?: string;
  pasos: PasoGrafico[];
  /** inclinación holandesa (grados); por defecto ±6, alternando */
  giro?: number;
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
  /** líneas de velocidad (rayas blancas hacia el centro, en pantalla) en los momentos de susto: desde f, d cuadros */
  lineas?: { f: number; d?: number }[];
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
  /** zoom de golpe sobre una palabra (estilo referencia): el fov se cierra un k (0..1) en 8 cuadros con curva
   *  'salida' y se mantiene; con `hasta` vuelve suave en 12 cuadros (para tomas que siguen en continuo) */
  /** foco: adónde se lanza la cámara durante el golpe (como la referencia: de plano medio a la cara o al objeto en
   *  ~15 cuadros). Un punto [x, y, z] del mundo o 'cara:<personaje>' para la cara de un actor de la toma. */
  zooms?: { f: number; k: number; hasta?: number; foco?: V3 | string }[];
  /** zoom grande de la toma (medido en la referencia: +60…+160 % en ~30 cuadros): 'in' acerca a la cara del foco,
   *  'out' arranca en la cara y abre hasta el plano planeado */
  zoom?: 'in' | 'out';
  /** cómo entra la toma: fundido de 6 cuadros (por defecto), cámara continua (misma escena, sin corte) o
   *  destello de 4 cuadros */
  entrada?: 'fundido' | 'continua' | 'destello' | 'corte';
  efectos?: Efecto[];
  /** planos detalle de objetos con texto animado (papel, mapa, periódico, telegrama, pantalla, cartel) */
  insertos?: Inserto[];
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
