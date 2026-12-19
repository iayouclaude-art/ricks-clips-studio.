// Proyecto de demostración: un recorrido por los diez lugares con dos personajes, para probar el motor.
import { crearPersonaje } from './motor/reparto';
import { LUGARES } from './motor/mundos/lugares';
import type { Accion, Clima, Hora, Proyecto, Toma } from './motor/tipos';
import type { Expr } from './motor/skill/toon';

export function proyectoDemo(): Proyecto {
  const fps = 30;
  const per = 60;
  const personajes = [
    crearPersonaje('tomas', 'Tomás', 'panadero', { cara: 'bigote' }),
    crearPersonaje('lucia', 'Lucía', 'cientifica', { colorPelo: '#b5442a', piel: '#e8b48a' }),
    crearPersonaje('michi', 'Michi', 'gato'),
  ];
  const plan: { hora: Hora; clima: Clima; acciones: [Accion, Accion]; expr: [Expr, Expr] }[] = [
    { hora: 'dia', clima: 'despejado', acciones: ['hablar', 'quieto'], expr: ['smile', 'think'] },
    { hora: 'atardecer', clima: 'despejado', acciones: ['saludar', 'celebrar'], expr: ['laugh', 'smile_closed'] },
    { hora: 'dia', clima: 'niebla', acciones: ['asustarse', 'pensar'], expr: ['scared', 'think'] },
    { hora: 'dia', clima: 'despejado', acciones: ['bailar', 'saltar'], expr: ['laugh', 'grin'] },
    { hora: 'noche', clima: 'despejado', acciones: ['sentado', 'hablar'], expr: ['tired', 'smile'] },
    { hora: 'noche', clima: 'lluvia', acciones: ['correr', 'encogerse'], expr: ['shock', 'confused'] },
    { hora: 'dia', clima: 'despejado', acciones: ['senalar', 'llorar'], expr: ['angry', 'cry'] },
    { hora: 'dia', clima: 'nieve', acciones: ['pelear', 'caer'], expr: ['furious', 'pained'] },
    { hora: 'dia', clima: 'despejado', acciones: ['caminar', 'quieto'], expr: ['determined', 'love'] },
    { hora: 'atardecer', clima: 'despejado', acciones: ['quieto', 'hablar'], expr: ['proud', 'evil'] },
  ];
  const tomas: Toma[] = LUGARES.map((l, i) => {
    const a = i * per;
    const b = a + per;
    const pl = plan[i];
    const izq = i % 2 === 0;
    const corre = pl.acciones[0] === 'correr' || pl.acciones[0] === 'caminar';
    return {
      id: `t${i + 1}`,
      a,
      b,
      lugar: l.id,
      hora: pl.hora,
      clima: pl.clima,
      variante: i,
      actores: [
        {
          personaje: i === 3 || i === 8 ? 'michi' : 'tomas',
          x: corre ? -1.6 : -0.55,
          z: 0,
          hastaX: corre ? 1.0 : undefined,
          accion: pl.acciones[0],
          expr: pl.expr[0],
          mira: 1,
          globo: i === 2 ? 'exclamacion' : i === 9 ? 'idea' : undefined,
          globoF: a + 10,
          habla: pl.acciones[0] === 'hablar' ? [{ a, b }] : undefined,
        },
        {
          personaje: 'lucia',
          x: 0.55,
          z: -0.3,
          accion: pl.acciones[1],
          expr: pl.expr[1],
          mira: -1,
          globo: i === 4 ? 'zzz' : i === 6 ? 'sudor' : undefined,
          globoF: a + 14,
          habla: pl.acciones[1] === 'hablar' ? [{ a, b }] : undefined,
        },
      ],
      camara: [
        { f: a, pos: [izq ? -1.2 : 1.2, 1.6, 6.6], look: [0, 1.0, 0], fov: 38 },
        { f: b, pos: [izq ? 0.5 : -0.5, 1.45, 5.4], look: [0, 0.95, 0], fov: 36, glide: true },
      ],
      dof: { cInf: 11, foco: [0, 1.3, 0] },
      cifra: i === 1 ? { texto: '47.000', sub: 'panes al día', f: a + 12 } : undefined,
      golpes: i === 7 ? [a + 20] : undefined,
      texto: l.nombre,
    };
  });
  const total = tomas[tomas.length - 1].b;
  return {
    version: 1,
    id: 'demo',
    titulo: 'Demostración de lugares',
    idea: 'Recorrido por los diez escenarios',
    guion: '',
    fps,
    total,
    ancho: 1080,
    alto: 1920,
    personajes,
    tomas,
    palabras: [],
    creado: Date.now(),
    modificado: Date.now(),
  };
}
