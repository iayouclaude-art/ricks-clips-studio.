// Analizador local (sin IA): un guion escrito en español → guion estructurado. Detecta personajes (nombres y
// oficios), lugar, hora y clima de cada frase, acciones y emociones por verbos y palabras clave, cifras, diálogos
// entre comillas y el papel de cada frase en la fórmula de la skill. Todo se puede corregir después a mano.
import type { Expr } from '../motor/skill/toon';
import type { Accion, Clima, Globo, Hora, Lugar } from '../motor/tipos';
import type { ActuaGuion, Beat, FraseGuion, GuionEstructurado, PersonajeGuion } from './estructura';

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** separa el guion en frases (respeta las comillas y los puntos de las cifras: 47.000) */
export function frasesDe(texto: string): string[] {
  const limpio = texto.replace(/\r/g, '').replace(/^\s*(personajes|reparto)\s*:.*$/gim, '').replace(/\s+/g, ' ').trim();
  const out: string[] = [];
  let cur = '';
  let cita = 0;
  for (let i = 0; i < limpio.length; i++) {
    const c = limpio[i];
    cur += c;
    if (c === '«' || c === '“') cita++;
    if ((c === '»' || c === '”') && cita > 0) cita--;
    if (c === '"') cita = cita ? 0 : 1;
    const fin = /[.!?…]/.test(c) && !(c === '.' && /\d/.test(limpio[i - 1] ?? '') && /\d/.test(limpio[i + 1] ?? ''));
    if (fin && cita === 0) {
      // juntar «…» seguidos y cierres de comillas
      while (/[.!?…»”"]/.test(limpio[i + 1] ?? '')) cur += limpio[++i];
      if (limpio[i + 1] === ' ' || i === limpio.length - 1) {
        out.push(cur.trim());
        cur = '';
      }
    }
  }
  if (cur.trim()) out.push(cur.trim());
  // «Espera…» suelto se une a la frase siguiente («Espera… ¿qué?»)
  const res: string[] = [];
  for (const f of out) {
    const prev = res[res.length - 1];
    const corta = prev && prev.split(' ').length <= 3;
    if (corta && /…$|\.\.\.$/.test(prev)) res[res.length - 1] = prev + ' ' + f;
    // «Espera… ¿qué? ¿Nadie?»: la pregunta que sigue a otra corta va en la misma frase
    else if (prev && /^¿/.test(f) && /\?$/.test(prev) && /^(espera|¿)/i.test(prev) && prev.split(' ').length <= 4) res[res.length - 1] = prev + ' ' + f;
    else res.push(f);
  }
  return res.filter((f) => /[a-záéíóúñ0-9]/i.test(f));
}

// ------------------------------------------------------------ diccionarios
type Regla<T> = [RegExp, T];
// palabras completas (con plural): «costar» no es «costa». Fuertes = el lugar se ve aunque no lleven preposición.
const pal = (ws: string) => new RegExp(`\\b(?:${ws})(?:s|es)?\\b`);
const LUGARES: Regla<Lugar>[] = [
  [pal('espacio|luna|cohete|astronauta|planeta|nasa|orbita|marte|satelite|galaxia|estacion espacial'), 'espacio'],
  [pal('castillo|reino|princesa|caballero|medieval|dragon|palacio|corte real|muralla'), 'castillo'],
  [pal('desierto|piramide|egipto|faraon|camello|oasis|duna|sahara'), 'desierto'],
  [pal('montana|nieve|alpes|everest|cima|glaciar|esqui|cumbre|himalaya|santuario en las montana'), 'montana'],
  [pal('playa|mar|oceano|barco|isla|puerto|marinero|pirata|costa|naufragio|orilla del mar'), 'playa'],
  [pal('bosque|selva|lenador|cueva|jungla|lobo'), 'bosque'],
  [pal('granja|campo|vaca|cosecha|granjero|trigo|gallina|establo|huerto|molino|tractor|cultivo'), 'campo'],
  [pal('ciudad|calle|edificio|oficina|trafico|metro|rascacielos|avenida|fabrica|nueva york|londres|paris|tokio'), 'ciudad'],
  [/\b(?:en|a|hacia|dentro de)\s+(?:la |su |mi |una |el |un )?(?:casa|cocina|habitacion|salon|cama|sofa|dormitorio|bano|sotano|apartamento|hogar)\b/, 'casa'],
  [pal('pueblo|aldea|plaza|panaderia|mercado|iglesia|taberna|villa|subasta'), 'pueblo'],
];
const HORAS: Regla<Hora>[] = [
  [/\b(noche|medianoche|oscuras|de madrugada|luna llena|anochec)/, 'noche'],
  [/\b(atardecer|ocaso|puesta de sol|al caer la tarde|crepusculo|por la tarde)/, 'atardecer'],
  [/\b(por la manana|esa manana|una manana|cada manana|mediodia|amanec|de dia\b|al alba|sol radiante)/, 'dia'],
];
const CLIMAS: Regla<Clima>[] = [
  [/\b(lluvi|llovi|llueve|tormenta|diluvio|aguacero|relampag|trueno)/, 'lluvia'],
  [/\b(nieve|nevab|nevad|ventisca|nevo|nieva|invierno helado)/, 'nieve'],
  [/\b(niebla|bruma|neblina)/, 'niebla'],
  [/\b(sol\b|soleado|despejad|calor)/, 'despejado'],
];
const ACCIONES: Regla<Accion>[] = [
  [/\b(corr(e|io|ian|ieron|iendo|en)|huy(e|o|eron)|escap|persigu|se lanz|carrera)/, 'correr'],
  [/\b(camin|anda\b|andaba|paseo|pasea|marcha|se acerc|lleg(a|o|aron)\b(?! a [a-z]+r\b)|entr(a|o|aron)\b|sali(o|eron)\b(?! una| un)|viaj)/, 'caminar'],
  [/\b(salt(a|o|aron|ando)|brinc)/, 'saltar'],
  [/\b(cay(o|eron)|se cae|tropez|resbal|desmay|se derrumb)/, 'caer'],
  [/\b(dorm(ia|ido|ir)|duerme|durmi|se acost|tumbad|siesta)/, 'tumbado'],
  [/\b(sent(ado|ada|o|aron)|se sienta)/, 'sentado'],
  [/\b(pele(a|o|aron)|luch(a|o|aron)|golpe(o|a|aron)|batalla|ataca|combat|pego|punetazo)/, 'pelear'],
  [/\b(bail(a|o|aron|ando)|danz)/, 'bailar'],
  [/\b(llor(a|o|aron|ando)|sollozo|lagrimas)/, 'llorar'],
  [/\b(celebr|festej|aplaud|grito de alegria|victoria|gano|ganaron|brind)/, 'celebrar'],
  [/\b(salud(a|o|aron)\b|despidi|adios\b|hola\b)/, 'saludar'],
  [/\b(senal(a|o|aron)|apunt(a|o)|mira alli|indic(a|o))/, 'senalar'],
  [/\b(pens(o|aba|ando|amiento)|se pregunt|plan\b|idea|calcul|imagin)/, 'pensar'],
  [/\b(no sab(ia|e)|ni idea|se encogi|encoge|quien sabe|da igual)/, 'encogerse'],
  [/\b(asust|miedo|panico|grit(a|o|aron)|aterr|horror|temblab)/, 'asustarse'],
  [/\b(dij(o|eron)|dice|habl(a|o|aron)|explic|pregunt(a|o)|respond|contest|anunci|declar|se burl|se rie|se rien|rieron)/, 'hablar'],
];
const EXPRS: Regla<Expr>[] = [
  [/\b(llor|lagrima|sollozo)/, 'cry'],
  [/\b(furios|rabia|ira\b|colera)/, 'furious'],
  [/\b(enfad|enoj|molest|indign|harto)/, 'angry'],
  [/\b(aterr|miedo|panico|asust|horror)/, 'scared'],
  [/\b(sorpr|asombr|increible|de repente|no podia creer|boquiabiert|impact)/, 'shock'],
  [/\b(carcaj|se rie|se rien|rieron|risa|se burl|burla|chiste)/, 'laugh'],
  [/\b(triste|tristeza|deprim|pena\b|lament)/, 'sad'],
  [/\b(enamor|amor\b|ama\b|amaba|corazon|beso)/, 'love'],
  [/\b(cansad|agotad|exhaust|sueno\b|bostez)/, 'tired'],
  [/\b(aburr|monoton)/, 'bored'],
  [/\b(verguenza|avergonz|sonroj|timid)/, 'shy'],
  [/\b(orgull|presum|el mejor|la mejor|campeon)/, 'proud'],
  [/\b(decidid|determin|juro|jamas se rendi|no se rindi|empen)/, 'determined'],
  [/\b(nervios|preocup|ansios|sudaba)/, 'nervous'],
  [/\b(malvad|maligno|trampa|plan secreto|villano|malevol)/, 'evil'],
  [/\b(confund|confus|no entend|extran|raro\b|¿que\?)/, 'confused'],
  [/\b(pens|fijate|calcul|se pregunt)/, 'think'],
  [/\b(feliz|alegr|content|encant|sonri)/, 'smile_closed'],
];
const PAPELES_TXT: Regla<string>[] = [
  [/\bpanader[oa]s?\b/, 'panadero'],
  [/\bgranjer[oa]s?\b|\bcampesin[oa]s?\b/, 'granjero'],
  [/\breyes?\b|\bemperador\b|\bfaraon\b|\bsultan\b/, 'rey'],
  [/\breinas?\b|\bemperatriz\b|\bprincesas?\b/, 'reina'],
  [/\bsoldad[oa]s?\b|\bgeneral\b|\bsargento\b|\bcapitan\b|\bmilitar\b/, 'soldado'],
  [/\bguerrer[oa]s?\b|\bvikingos?\b|\bespartan[oa]s?\b|\bgladiador/, 'guerrero'],
  [/\bcaballer[oa]s?\b/, 'caballero'],
  [/\bpolicias?\b|\bdetective\b|\bguardia\b|\bsheriff\b/, 'policia'],
  [/\bbomber[oa]s?\b/, 'bombero'],
  [/\bchef\b|\bcociner[oa]s?\b/, 'chef'],
  [/\bcientific[oa]s?\b|\bingenier[oa]s?\b|\binventor[a]?\b|\bprofesor[a]?\b|\bmedic[oa]s?\b|\bdoctor[a]?\b|\bquimic[oa]\b|\bfisic[oa]\b/, 'cientifico'],
  [/\bastronautas?\b/, 'astronauta'],
  [/\bpiratas?\b/, 'pirata'],
  [/\bmag[oa]s?\b|\bbruj[oa]s?\b|\bhechicer/, 'mago'],
  [/\bestudiantes?\b|\balumn[oa]s?\b/, 'estudiante'],
  [/\bartistas?\b|\bpintor[a]?\b|\bmusic[oa]s?\b|\bescultor/, 'artista'],
  [/\bvaquer[oa]s?\b/, 'vaquero'],
  [/\balcalde(sa)?\b|\bpresidente\b|\bbanquero\b|\bmillonari[oa]\b|\bempresari[oa]\b|\bjefe\b/, 'rico'],
  [/\bnin[oa]s?\b|\bchic[oa]s?\b|\bhij[oa]s?\b|\bnieto/, 'nino'],
  [/\babuel[oa]s?\b|\banciano\b|\bviej[oa]\b/, 'abuelo'],
  [/\bgat[oa]s?\b/, 'gato'],
  [/\bperr[oa]s?\b/, 'perro'],
  [/\bconej[oa]s?\b/, 'conejo'],
  [/\bos[oa]s?\b/, 'oso'],
  [/\braton(es)?\b/, 'raton'],
  [/\bzorr[oa]s?\b/, 'zorro'],
  [/\bleon(es|a)?\b/, 'leon'],
  [/\bcerd[oa]s?\b/, 'cerdo'],
  [/\bmon[oa]s?\b(?! de)/, 'mono'],
  [/\bdinosaurios?\b|\btiranosaurio/, 'dinosaurio'],
  [/\bpajar[oa]s?\b|\bloro\b|\bpaloma\b/, 'pajaro'],
  [/\bmujer(es)?\b|\bsenora\b|\bvecinas?\b|\bmadre\b|\bmama\b/, 'mujer'],
  [/\bhombres?\b|\bsenor\b|\bvecinos?\b|\bpadre\b|\bpapa\b/, 'hombre'],
];
const FEM: Record<string, string> = { panadero: 'panadera', cientifico: 'cientifica', abuelo: 'abuela', nino: 'nina', hombre: 'mujer', rey: 'reina' };

const NO_NOMBRE = new Set(
  (
    'el la los las un una unos unas y o pero porque cuando como si en de del al por para con sin sobre entre hasta desde ' +
    'espera fijate por suerte desgracia asi ahora hoy ayer mañana entonces luego despues antes nadie todos todo nada ' +
    'imaginate imagina piensa alguna vez este esta estos estas ese esa eso aquel aquella su sus mi mis tu tus nuestro ' +
    'que quien cual donde cuanto mientras aunque tambien tampoco ademas incluso solo pues bueno claro vale sí no ' +
    'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre lunes martes miercoles jueves viernes sabado domingo ' +
    'dios señor señora don doña san santa rey reina'
  )
    .split(/\s+/)
    .map(sinTildes),
);

const primero = <T,>(t: string, reglas: Regla<T>[]): T | undefined => reglas.find(([r]) => r.test(t))?.[1];

const COLORES: Regla<string>[] = [
  [/\brojo|roja\b/, '#d23a2a'],
  [/\bazul/, '#3a6ac4'],
  [/\bverde/, '#4a8a3e'],
  [/\bamarill/, '#f2c94c'],
  [/\b(marron|cafe|castan)/, '#8a5a3a'],
  [/\bgris/, '#8d8a94'],
  [/\bnegr/, '#2a2530'],
  [/\bblanc/, '#f4f1ea'],
  [/\brosa/, '#f08aa8'],
  [/\b(morad|violeta|lila)/, '#7a4a9a'],
  [/\bnaranja/, '#e8833a'],
  [/\b(dorad|oro)\b/, '#e0b040'],
];
const ANIMALES = ['gato', 'perro', 'conejo', 'oso', 'raton', 'zorro', 'leon', 'cerdo', 'mono', 'dinosaurio', 'pajaro'];

/** nombres propios (con mayúscula, que no sean el inicio de frase ni lugares tras «en») */
function nombresDe(frases: string[]): string[] {
  const cuenta = new Map<string, number>();
  for (const f of frases) {
    const toks = f.split(/\s+/);
    toks.forEach((tok, i) => {
      const w = tok.replace(/^[«“"¡¿(—–-]+|[»”".,;:!?…)]+$/g, '');
      if (!/^[A-ZÁÉÍÓÚÑ][a-záéíóúñü]{2,}$/.test(w)) return;
      const base = sinTildes(w);
      if (NO_NOMBRE.has(base)) return;
      const ant = sinTildes((toks[i - 1] ?? '').replace(/[^a-záéíóúñ]/gi, ''));
      if (ant === 'en' || ant === 'de' || ant === 'desde' || ant === 'hasta' || ant === 'a') return; // «en Francia», «de Londres»
      const inicio = i === 0 || /[.!?…]$/.test(toks[i - 1] ?? '');
      cuenta.set(w, (cuenta.get(w) ?? 0) + (inicio ? 0.5 : 1));
    });
  }
  return [...cuenta.entries()].filter(([, n]) => n >= 1).sort((a, b) => b[1] - a[1]).map(([w]) => w).slice(0, 5);
}

const slug = (s: string) => sinTildes(s).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'p';

/** cifra importante de una frase (la más grande; los años solo en la frase del lugar) */
function cifraDe(f: string, beat: Beat): { texto: string; sub?: string } | undefined {
  const re = /(\d{1,3}(?:[.,\s]\d{3})+|\d+(?:[.,]\d+)?)(\s+(?:mil(?:lones)?|millón|billones))?(?:\s+(?:de\s+)?([a-záéíóúñ]+))?/gi;
  let mejor: { texto: string; sub?: string; v: number } | undefined;
  for (const m of f.matchAll(re)) {
    const num = m[1];
    let v = Number(num.replace(/[.,\s]/g, ''));
    const mult = (m[2] ?? '').trim().toLowerCase();
    if (mult === 'mil') v *= 1e3;
    if (mult.startsWith('millo') || mult === 'millón') v *= 1e6;
    const anio = !mult && /^\d{4}$/.test(num) && v >= 1000 && v <= 2100;
    if (anio && beat !== 'lugar') continue;
    if (!anio && v < 10) continue;
    let sub: string | undefined = m[3]?.toLowerCase();
    if (sub && /^(y|que|en|a|de|el|la|los|las|por|para|con|años?)$/.test(sub) && !anio) sub = sub === 'años' || sub === 'año' ? sub : undefined;
    const texto = `${num.replace(/\s/g, '.')}${mult ? ' ' + mult : ''}`;
    const cand = { texto, sub: anio ? undefined : sub, v: anio ? 1 : v };
    if (!mejor || cand.v > mejor.v) mejor = cand;
  }
  return mejor ? { texto: mejor.texto, sub: mejor.sub } : undefined;
}

export interface OpcAnalisis {
  titulo?: string;
  /** reparto fijado por la persona (si no, se detecta) */
  personajes?: PersonajeGuion[];
}

export function analizar(texto: string, o: OpcAnalisis = {}): GuionEstructurado {
  const frases = frasesDe(texto);
  const bajo = frases.map(sinTildes);
  const todo = bajo.join(' ');

  // ---- reparto ----
  let personajes: PersonajeGuion[] = o.personajes ? [...o.personajes] : [];
  // «Personajes: Tomás (panadero), Lucía (científica)»
  const linea = texto.match(/^\s*(?:personajes|reparto)\s*:\s*(.+)$/im);
  if (!personajes.length && linea) {
    for (const parte of linea[1].split(/[,;]/)) {
      const m = parte.trim().match(/^([^()]+?)\s*(?:\(([^)]+)\))?$/);
      if (!m) continue;
      const nombre = m[1].trim();
      const desc = sinTildes(m[2] ?? '');
      const papel = primero(desc, PAPELES_TXT) ?? (/a$/.test(sinTildes(nombre)) ? 'mujer' : 'hombre');
      // un color en la descripción: pelaje de los animales o ropa de las personas («Emú (pájaro marrón)»)
      const color = primero(desc, COLORES);
      const animal = ANIMALES.includes(papel);
      personajes.push({ id: slug(nombre), nombre, papel, rasgos: color ? (animal ? { piel: color, ...(papel === 'pajaro' || papel === 'dinosaurio' ? { chaqueta: color, pantalon: color } : {}) } : { chaqueta: color }) : undefined });
    }
  }
  if (!personajes.length) {
    for (const nombre of nombresDe(frases)) {
      const n = sinTildes(nombre);
      // oficio junto al nombre: «Tomás, un panadero» / «un panadero llamado Tomás» / «el panadero Tomás»
      const cerca = new RegExp(`(${n}[^.]{0,40})|([^.]{0,40}${n})`).exec(todo)?.[0] ?? '';
      let papel = primero(cerca, PAPELES_TXT) ?? (/a$/.test(n) ? 'mujer' : 'hombre');
      if (/a$/.test(n) && FEM[papel]) papel = FEM[papel];
      if (papel === 'rico') papel = 'hombre';
      personajes.push({ id: slug(nombre), nombre, papel, rasgos: papel === 'hombre' && /\b(alcalde|millonari|banquero|empresari)/.test(cerca) ? { sombrero: 'chistera', colorSombrero: '#2a2530' } : undefined });
    }
    // personajes sin nombre: «el rey», «un gato», «los soldados»
    for (const [re, papel] of PAPELES_TXT) {
      if (personajes.length >= 5) break;
      if (papel === 'hombre' || papel === 'mujer') continue;
      if (personajes.some((p) => p.papel === papel || p.papel === FEM[papel])) continue;
      const m = re.exec(todo);
      if (!m) continue;
      const w = m[0];
      const nombre = w.charAt(0).toUpperCase() + w.slice(1);
      personajes.push({ id: slug(w), nombre: `El ${nombre}`.replace(/^El (.*a)$/, 'La $1'), papel: papel === 'rico' ? 'hombre' : papel, rasgos: papel === 'rico' ? { sombrero: 'chistera', colorSombrero: '#2a2530', robusto: true } : undefined });
    }
  }
  if (!personajes.length) personajes.push({ id: 'prota', nombre: 'Protagonista', papel: 'hombre' });
  personajes = personajes.slice(0, 5);
  /** personajes mencionados en una frase, con la posición de su primera mención */
  const mencionesPos = (f: string): { id: string; i: number }[] => {
    const out: { id: string; i: number }[] = [];
    for (const p of personajes) {
      const claves = [sinTildes(p.nombre).replace(/^(el|la) /, '')];
      for (const [re, papel] of PAPELES_TXT) if (papel === p.papel || FEM[papel] === p.papel) claves.push(re.source);
      let i = -1;
      for (const c of claves) {
        const m = new RegExp(c.startsWith('\\b') ? c : `\\b${c}(s|es)?\\b`).exec(f);
        if (m && (i < 0 || m.index < i)) i = m.index;
      }
      if (i >= 0) out.push({ id: p.id, i });
    }
    return out.sort((a, b) => a.i - b.i);
  };
  const menciones = (f: string) => mencionesPos(f).map((x) => x.id);

  // ---- lugar, hora y clima ----
  // antes de 1900 no hay ciudades con coches ni semáforos: el escenario de ciudad pasa a pueblo
  const antiguo = [...todo.matchAll(/\b(1[0-8]\d{2})\b/g)].some((m) => Number(m[1]) < 1900) || /\b(medieval|siglo (x|v|i)|antigua? (roma|grecia|egipto)|romanos|vikingos)\b/.test(todo);
  const lugarDe = bajo.map((b) => {
    const l = primero(b, LUGARES);
    return antiguo && l === 'ciudad' ? 'pueblo' : l;
  });
  // el gancho es una frase general: va en el lugar de la historia (el primero que se nombre)
  const lugarGlobal: Lugar = lugarDe.slice(1).find((l) => l) ?? lugarDe[0] ?? 'pueblo';
  if (lugarDe[0] && lugarDe.slice(1).some((l) => l)) lugarDe[0] = lugarGlobal;
  const horaExplicita = HORAS.some(([r]) => r.test(todo));
  let lugar: Lugar = lugarGlobal;
  let hora: Hora = 'dia';
  let clima: Clima = 'despejado';

  // ---- beats ----
  const beats: Beat[] = frases.map((f, i) => {
    const b = bajo[i];
    if (i === 0) return 'gancho';
    if (i === frases.length - 1 && frases.length > 3) return 'remate';
    if (/^por suerte/.test(b)) return 'suerte';
    if (/^(por desgracia|desgraciadamente|lamentablemente|por mala suerte)/.test(b)) return 'desgracia';
    if (/^(fijate|resulta que|lo que pasa es que|la razon)/.test(b)) return 'giro';
    if (/^espera\b|¿que\?/.test(b)) return 'misterio';
    if (i <= 2 && (/\b(1[0-9]{3}|20[0-9]{2})\b/.test(b) || /^(en |era |es |hace )/.test(b))) return 'lugar';
    return 'escalada';
  });
  // tras «Fíjate», la explicación sigue siendo giro hasta la doble línea
  let enGiro = false;
  beats.forEach((b, i) => {
    if (b === 'giro') enGiro = true;
    else if (b === 'suerte' || b === 'desgracia' || b === 'remate') enGiro = false;
    else if (enGiro && b === 'escalada') beats[i] = 'giro';
  });

  let previos: string[] = [personajes[0].id];
  let cifras = 0;
  const out: FraseGuion[] = frases.map((f, i) => {
    const b = bajo[i];
    const beat = beats[i];
    const nuevoLugar = lugarDe[i];
    const comparacion = /^(es como|como cuando|imagina|piensa en|es igual que)/.test(b);
    const parecido = (a: Lugar, c: Lugar) => (a === 'pueblo' && c === 'ciudad') || (a === 'ciudad' && c === 'pueblo');
    if (nuevoLugar && nuevoLugar !== lugar && !comparacion && !(i > 0 && parecido(lugar, nuevoLugar))) {
      lugar = nuevoLugar;
      clima = 'despejado';
    }
    const h = primero(b, HORAS);
    if (h) hora = h;
    else if (!horaExplicita) {
      // la luz cambia con la historia: mediodía → atardecer → azul de noche para la explicación
      const k = i / Math.max(1, frases.length - 1);
      hora = beat === 'giro' || beat === 'suerte' || beat === 'desgracia' || (beat === 'remate' && hora === 'noche') ? 'noche' : k > 0.45 || beat === 'misterio' ? 'atardecer' : 'dia';
    }
    const c = primero(b, CLIMAS);
    if (c) clima = c;
    if (lugar === 'espacio' || lugar === 'casa') clima = 'despejado';

    // ---- quién actúa ----
    // lo que va entre comillas lo dice alguien: no cuenta para saber quién aparece ni qué hace
    const libre = b.replace(/[«“"][^»”"]*[»”"]/g, ' ');
    const pos = mencionesPos(libre);
    let ids = pos.map((x) => x.id);
    if (!ids.length) {
      // nadie nombrado: siguen los de la frase anterior, con el protagonista
      ids = [...new Set([...previos.slice(0, 2), personajes[0].id])].slice(0, 3);
    }
    const accRe = ACCIONES.find(([r]) => r.test(libre));
    const accion = accRe?.[1];
    // la acción es de quien se nombra justo antes del verbo (el sujeto); si no hay, del primero
    if (accRe && pos.length > 1) {
      const at = accRe[0].exec(libre)!.index;
      const despues = pos.find((x) => x.i > at && x.i - at < 28);
      const llegada = (accion === 'caminar' || accion === 'correr') && /^(llega|aparece|entra|sale|se acerca)/.test(libre.slice(at));
      const suj = (llegada && despues) || [...pos].reverse().find((x) => x.i < at) || pos[0];
      ids = [suj.id, ...ids.filter((id) => id !== suj.id)];
    }
    previos = ids;
    const expr = primero(b, EXPRS);
    const pregunta = /¿/.test(f);
    const exclam = /¡/.test(f) || /!/.test(f);
    const cita = /[«“"]/.test(f);
    // quién habla: «…», dijo X → X; si no, el primero mencionado fuera de la cita
    let quienHabla: string | undefined;
    if (cita) {
      const tras = /[»”"]\s*,?\s*(?:—|-)?\s*(?:dijo|grito|pregunto|respondio|contesto|exclamo|susurro)\s+([^\s,.]+(?:\s[^\s,.]+)?)/.exec(b);
      quienHabla = (tras && menciones(tras[1])[0]) || ids[0];
      if (quienHabla !== ids[0]) ids = [quienHabla, ...ids.filter((id) => id !== quienHabla)];
    }
    const actuan: ActuaGuion[] = ids.map((id, k) => {
      let a: Accion = k === 0 ? (accion ?? (cita ? 'hablar' : 'quieto')) : 'quieto';
      let e: Expr = expr ?? (beat === 'misterio' ? 'confused' : beat === 'giro' ? 'think' : beat === 'desgracia' ? 'shock' : beat === 'suerte' ? 'smile_closed' : 'smile');
      // los demás reaccionan: se ríen si hay burla, se sorprenden si hay exclamación
      if (k > 0) {
        if (/\b(se rie|se rien|rieron|se burl|carcaj)/.test(b)) e = 'laugh';
        else if (exclam && !expr) e = 'shock';
      }
      if (id === quienHabla && a === 'quieto') a = 'hablar';
      let globo: Globo | undefined;
      if (k === 0) {
        if (beat === 'misterio' || (pregunta && !cita)) globo = 'interrogacion';
        else if (beat === 'giro' && i === beats.indexOf('giro')) globo = 'idea';
        else if (e === 'love') globo = 'corazon';
        else if (e === 'angry' || e === 'furious') globo = 'enfado';
        else if (e === 'nervous' || e === 'scared') globo = 'sudor';
        else if (a === 'tumbado' && /dorm|duerme|siesta/.test(b)) globo = 'zzz';
        else if (/\b(cant|musica|cancion|melodia)/.test(b)) globo = 'musica';
        else if (exclam && (e === 'shock' || beat === 'gancho')) globo = 'exclamacion';
      }
      return { id, accion: a, expr: e, globo, habla: id === quienHabla };
    });

    let cifra = cifras < 4 ? cifraDe(f, beat) : undefined;
    if (cifra) cifras++;
    return { texto: f, beat, lugar, hora, clima, actuan, cifra };
  });

  const titulo = o.titulo ?? (frases[0] ?? 'Historia').replace(/[.!?…]+$/, '').split(' ').slice(0, 8).join(' ');
  return { titulo, personajes, frases: out };
}
