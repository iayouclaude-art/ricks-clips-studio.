// Plan de tomas (paso 4 de la skill): guion.json + palabras.json (voz real) → proyecto.json para el motor.
// Uso: node herramientas/plan.mjs src/videos/<nombre> [semilla]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { planificar } from '../src/plan/planificar';
import type { GuionEstructurado } from '../src/plan/estructura';
import type { ActorToma, ClaveCam, Toma } from '../src/motor/tipos';

const dir = process.argv[2];
const semilla = Number(process.argv[3] ?? 7);
const g = JSON.parse(readFileSync(join(dir, 'guion.json'), 'utf8')) as GuionEstructurado;
const pal = JSON.parse(readFileSync(join(dir, 'palabras.json'), 'utf8')) as { w: string; a: number; b: number }[];
const env = JSON.parse(readFileSync(join(dir, 'envolvente.json'), 'utf8')) as number[];
const p = planificar(g, { semilla, palabras: pal.map(({ w, a, b }) => ({ w, a, b })), id: basename(dir), idea: g.titulo });
p.envolvente = env.slice(0, p.total);
// retoques.json (opcional): cámaras puestas a mano por toma, como las llaves de story.ts de la skill.
// { "t1": { "camara": [{ "u": 0, "pos": [..], "look": [..], "fov": 44 }, ...], "dof": {...}, "actores": { "lustig": { ... } } } }
// u = 0..1 dentro de la toma (se convierte a cuadro).
const rp = join(dir, 'retoques.json');
if (existsSync(rp)) {
  const R = JSON.parse(readFileSync(rp, 'utf8')) as Record<string, { variante?: number; hora?: Toma['hora']; zoom?: Toma['zoom']; zooms?: Toma['zooms']; lineas?: Toma['lineas']; insertos?: Toma['insertos']; camara?: (ClaveCam & { u: number })[]; paso?: number; dof?: Toma['dof']; actores?: Record<string, Partial<ActorToma>>; quitarEfectos?: boolean; efectos?: (Toma['efectos'] extends (infer E)[] | undefined ? Omit<E, 'f'> & { u?: number; f?: number } : never)[] }>;
  // detalle de vestuario por personaje: { "_personajes": { "lustig": { "bow": "#b3262e", ... } } }
  const vest = (R as unknown as { _personajes?: Record<string, Record<string, unknown>> })._personajes ?? {};
  for (const pj of p.personajes) if (vest[pj.id]) Object.assign(pj.outfit, vest[pj.id]);
  for (const t of p.tomas) {
    const r = R[t.id];
    if (!r) continue;
    if (r.camara) t.camara = r.camara.map(({ u, ...k }) => ({ ...k, f: Math.round(t.a + u * (t.b - t.a)) }));
    // paso: cuadros que tarda el barrido de una toma continua (más cuadros = barrido más lento, sin tirón)
    if (r.paso && t.entrada === 'continua' && t.camara.length >= 3) t.camara[1].f = Math.min(t.a + r.paso, t.b - 3);
    if (r.dof) t.dof = r.dof;
    if (r.variante) t.variante = r.variante;
    if (r.hora) t.hora = r.hora;
    if (r.zooms) t.zooms = r.zooms;
    if (r.lineas) t.lineas = r.lineas;
    // planos detalle puestos a mano (cuadros absolutos); sustituyen a los que salen del guion
    if (r.insertos) t.insertos = r.insertos;
    if (r.zoom) t.zoom = r.zoom;
    if (r.actores) for (const a of t.actores) if (r.actores[a.personaje]) Object.assign(a, r.actores[a.personaje]);
    // efectos puestos a mano: cuadro absoluto (f) o relativo a la toma (u 0..1)
    if (r.quitarEfectos) t.efectos = [];
    if (r.efectos) t.efectos = [...(t.efectos ?? []), ...r.efectos.map(({ u, f, ...e }) => ({ ...e, f: f ?? Math.round(t.a + (u ?? 0) * (t.b - t.a)) }))];
  }
}
dinamizar(p.tomas);
writeFileSync(join(dir, 'proyecto.json'), JSON.stringify(p));
let mov = 0;
for (let f = 0; f < p.total; f++) {
  const t = p.tomas.find((x) => f >= x.a && f < x.b)!;
  const k = t.camara;
  if (k.length > 1 && f < k[k.length - 1].f) mov++;
}
console.log(`total ${p.total} cuadros (${(p.total / p.fps).toFixed(1)} s), ${p.tomas.length} tomas`);
for (const t of p.tomas) console.log(`${t.id} ${t.a}-${t.b} ${t.lugar}/${t.hora} ${t.entrada ?? 'fundido'} ${t.actores.map((a) => a.personaje + ':' + a.accion).join(',')} ${t.cifra ? 'cifra@' + t.cifra.f : ''}${(t.insertos ?? []).map((i) => ` inserto:${i.tipo}@${i.a}-${i.b}`).join('')}`);
const nIns = p.tomas.reduce((s, t) => s + (t.insertos?.length ?? 0), 0);
console.log(`insertos: ${nIns} (meta: uno cada 4–6 s, ${Math.round(p.total / p.fps / 5)} para este vídeo)`);

// ---------------------------------------------------------------- cámara como la referencia (medida con medir_30fps)
// La referencia hace zooms grandes (+60…+160 % en ~30 cuadros, curva que arranca rápido y frena) y casi no corta.
// Aquí: el destello blanco pasa a corte seco, y las tomas con `zoom` hacen su zoom grande hacia (o desde) la cara del
// personaje en foco, cerrando el fov y llevando la mirada a la cara. Si la toma siguiente es continua, arranca donde
// termina esta.
type V3 = [number, number, number];
function dinamizar(T: Toma[]) {
  const lerp3 = (a: V3, b: V3, u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (let i = 0; i < T.length; i++) {
    const t = T[i];
    if (t.entrada === 'destello') t.entrada = 'corte';
    if (t.entrada === 'continua' && i > 0) {
      const prev = T[i - 1].camara[T[i - 1].camara.length - 1];
      t.camara[0] = { ...t.camara[0], pos: prev.pos, look: prev.look, fov: prev.fov };
    }
    if (!t.zoom || t.camara.length !== 2) continue;
    const [K0, K1] = t.camara;
    const len = t.b - t.a;
    // cara del personaje en foco (el más cercano al punto de foco); sentado, la cara queda más abajo
    const foco = (t.dof.foco ?? K0.look) as V3;
    let act = t.actores[0];
    for (const a of t.actores) if (Math.abs(a.x - foco[0]) < Math.abs(act.x - foco[0])) act = a;
    const cara: V3 = [act.x, act.accion === 'sentado' ? 1.02 : 1.36, act.z];
    const mira: V3 = [cara[0], cara[1] - 0.12, cara[2]];
    const fovCara = (pos: V3, fov: number) => {
      const d = dist(pos, cara);
      const f = (2 * Math.atan(0.8 / d) * 180) / Math.PI; // ~1.6 m visibles: cara y pecho
      return Math.min(fov * 0.62, Math.max(fov * 0.38, f));
    };
    if (t.zoom === 'in') {
      const dz = Math.round(Math.min(38, Math.max(22, len * 0.45)));
      const pz = lerp3(K0.pos as V3, K1.pos as V3, dz / len);
      const fz = fovCara(pz, K0.fov);
      t.camara = [
        K0,
        { f: t.a + dz, pos: pz, look: mira, fov: fz, curva: 'salida' },
        { f: K1.f, pos: K1.pos, look: mira, fov: fz * 0.93 },
      ];
    } else {
      const dz = Math.round(Math.min(54, Math.max(26, len * 0.55)));
      const u = dz / len;
      const fz = fovCara(K0.pos as V3, K0.fov);
      t.camara = [
        { f: K0.f, pos: K0.pos, look: mira, fov: fz },
        { f: t.a + dz, pos: lerp3(K0.pos as V3, K1.pos as V3, u), look: lerp3(K0.look as V3, K1.look as V3, u), fov: K0.fov + (K1.fov - K0.fov) * u, curva: 'salida' },
        K1,
      ];
    }
    t.dof = { cInf: Math.max(t.dof.cInf, t.id === 't1' ? 6 : 16), foco: cara };
  }
}
