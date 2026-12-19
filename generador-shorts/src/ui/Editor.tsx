// Editor de una historia: vista previa a la izquierda; a la derecha el guion frase a frase, el reparto, las tomas,
// el texto completo y las fuentes. Cada cambio se replanifica solo (tomas, cámara y tiempos).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { analizar } from '../generador/analizar';
import { BEATS, type ActuaGuion, type Beat, type FraseGuion, type GuionEstructurado, type PersonajeGuion } from '../generador/estructura';
import { LUGARES } from '../motor/mundos/lugares';
import { PAPELES, rasgosDe, type Rasgos } from '../motor/reparto';
import type { Lugar } from '../motor/tipos';
import { guardar, proyectoDe, type Guardado } from './almacen';
import { Miniatura } from './Miniatura';
import * as N from './nombres';
import { Reproductor } from './Reproductor';

type Pestana = 'guion' | 'personajes' | 'tomas' | 'texto' | 'fuentes';

const Sel = <T extends string>({ v, op, al, titulo }: { v: T; op: [T, string][]; al: (v: T) => void; titulo?: string }) => (
  <select value={v} onChange={(e) => al(e.target.value as T)} title={titulo} aria-label={titulo}>
    {op.map(([k, t]) => (
      <option key={k} value={k}>
        {t}
      </option>
    ))}
  </select>
);

export function Editor({ inicial, alVolver }: { inicial: Guardado; alVolver: () => void }) {
  const [g, setG] = useState<Guardado>(inicial);
  const [pestana, setPestana] = useState<Pestana>('guion');
  const [actual, setActual] = useState(0);
  const [salto, setSalto] = useState<{ f: number; n: number }>({ f: 0, n: 0 });
  // el proyecto se rehace (con una pausa corta) cuando cambia el guion
  const [plan, setPlan] = useState(() => proyectoDe(inicial));
  // si se sale del editor antes de la pausa, se guarda igual
  const pendiente = useRef<Guardado | null>(null);
  useEffect(
    () => () => {
      if (pendiente.current) guardar(pendiente.current);
    },
    [],
  );
  const primera = useRef(true);
  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    pendiente.current = g;
    const t = setTimeout(() => {
      setPlan(proyectoDe(g));
      guardar(g);
      pendiente.current = null;
    }, 500);
    return () => clearTimeout(t);
  }, [g]);

  const cambiaGuion = (fn: (gu: GuionEstructurado) => GuionEstructurado) => setG((x) => ({ ...x, guion: fn(structuredClone(x.guion)) }));
  const cambiaFrase = (i: number, fn: (fr: FraseGuion) => void) =>
    cambiaGuion((gu) => {
      fn(gu.frases[i]);
      return gu;
    });
  // solo cambia el estado cuando cambia la toma (no en cada cuadro), para no redibujar todo el panel a 30 fps
  const tomasRef = useRef(plan.tomas);
  tomasRef.current = plan.tomas;
  const alCuadro = useCallback((n: number) => setActual(tomasRef.current.findIndex((t) => n >= t.a && n < t.b)), []);
  const irAFrase = (i: number) => {
    const t = plan.tomas[i];
    if (t) setSalto((s) => ({ f: t.a + 2, n: s.n + 1 }));
  };
  const nombreDe = useMemo(() => new Map(g.guion.personajes.map((p) => [p.id, p.nombre])), [g.guion.personajes]);

  return (
    <div className="cuerpo">
      <section className="col-video">
        <Reproductor proyecto={plan} alCambiarCuadro={alCuadro} salto={salto} />
      </section>
      <section className="col-panel">
        <div className="fila">
          <button className="btn" onClick={alVolver}>
            ← Mis historias
          </button>
          <input className="titulo" value={g.guion.titulo} onChange={(e) => cambiaGuion((gu) => ({ ...gu, titulo: e.target.value }))} aria-label="Título" />
        </div>
        <p className="nota">
          {g.guion.personajes.length} personajes · {plan.tomas.length} tomas · {(plan.total / plan.fps).toFixed(1)} s · {plan.palabras.length} palabras
        </p>
        <div className="pestanas" role="tablist">
          {(
            [
              ['guion', 'Guion'],
              ['personajes', 'Personajes'],
              ['tomas', 'Tomas'],
              ['texto', 'Texto'],
              ['fuentes', 'Fuentes'],
            ] as [Pestana, string][]
          ).map(([k, t]) => (
            <button key={k} role="tab" aria-selected={pestana === k} className={pestana === k ? 'pestana activa' : 'pestana'} onClick={() => setPestana(k)}>
              {t}
            </button>
          ))}
        </div>

        {pestana === 'guion' && (
          <div className="frases">
            <div className="fila">
              <button className="btn" onClick={() => setG((x) => ({ ...x, semilla: Math.floor(Math.random() * 1e9) }))} title="Otra planificación de cámara y escenarios">
                🎲 Variar cámara
              </button>
            </div>
            {g.guion.frases.map((fr, i) => (
              <Frase
                key={i}
                i={i}
                fr={fr}
                activa={i === actual}
                personajes={g.guion.personajes}
                nombreDe={nombreDe}
                al={(fn) => cambiaFrase(i, fn)}
                ir={() => irAFrase(i)}
                mover={(d) =>
                  cambiaGuion((gu) => {
                    const j = i + d;
                    if (j < 0 || j >= gu.frases.length) return gu;
                    [gu.frases[i], gu.frases[j]] = [gu.frases[j], gu.frases[i]];
                    return gu;
                  })
                }
                borrar={() =>
                  cambiaGuion((gu) => {
                    if (gu.frases.length > 2) gu.frases.splice(i, 1);
                    return gu;
                  })
                }
                anadir={() =>
                  cambiaGuion((gu) => {
                    const base = gu.frases[i];
                    gu.frases.splice(i + 1, 0, { ...structuredClone(base), texto: 'Nueva frase.', cifra: undefined, golpe: false, beat: 'escalada' });
                    return gu;
                  })
                }
              />
            ))}
          </div>
        )}

        {pestana === 'personajes' && (
          <Reparto
            personajes={g.guion.personajes}
            al={(ps) => cambiaGuion((gu) => ({ ...gu, personajes: ps }))}
            quitar={(id) =>
              cambiaGuion((gu) => {
                if (gu.personajes.length <= 1) return gu;
                gu.personajes = gu.personajes.filter((p) => p.id !== id);
                for (const fr of gu.frases) {
                  fr.actuan = fr.actuan.filter((a) => a.id !== id);
                  if (!fr.actuan.length) fr.actuan.push({ id: gu.personajes[0].id, accion: 'quieto', expr: 'smile' });
                }
                return gu;
              })
            }
          />
        )}

        {pestana === 'tomas' && (
          <ol className="tomas">
            {plan.tomas.map((t, i) => (
              <li key={t.id} className={i === actual ? 'activa' : ''} onClick={() => irAFrase(i)}>
                <strong>{i + 1}.</strong> {LUGARES.find((l) => l.id === t.lugar)?.nombre} · {N.HORAS.find((h) => h[0] === t.hora)?.[1]}
                {t.clima !== 'despejado' ? ` · ${N.CLIMAS.find((c) => c[0] === t.clima)?.[1]}` : ''}
                <span className="nota">
                  {' '}
                  ({((t.b - t.a) / plan.fps).toFixed(1)} s · entra con {t.entrada === 'continua' ? 'cámara continua' : t.entrada === 'destello' ? 'destello' : 'fundido'})
                </span>
                <div className="nota">{t.texto}</div>
              </li>
            ))}
          </ol>
        )}

        {pestana === 'texto' && <Texto g={g} al={(nuevo) => setG(nuevo)} />}

        {pestana === 'fuentes' && (
          <div className="campos">
            <p className="nota">Regla de la skill: los datos de la historia son hechos reales, cada uno con su fuente.</p>
            <textarea
              rows={8}
              value={(g.guion.fuentes ?? []).join('\n')}
              onChange={(e) => cambiaGuion((gu) => ({ ...gu, fuentes: e.target.value.split('\n') }))}
              placeholder="Una fuente por línea (libro, artículo o página)."
            />
          </div>
        )}
      </section>
    </div>
  );
}

function Frase(props: {
  i: number;
  fr: FraseGuion;
  activa: boolean;
  personajes: PersonajeGuion[];
  nombreDe: Map<string, string>;
  al: (fn: (fr: FraseGuion) => void) => void;
  ir: () => void;
  mover: (d: number) => void;
  borrar: () => void;
  anadir: () => void;
}) {
  const { i, fr, activa, personajes, al } = props;
  const ops = personajes.map((p) => [p.id, p.nombre] as [string, string]);
  const cambiaActor = (k: number, fn: (a: ActuaGuion) => void) => al((x) => fn(x.actuan[k]));
  return (
    <div className={`frase ${activa ? 'activa' : ''}`}>
      <div className="fila">
        <button className="btn mini" onClick={props.ir} title="Ver esta toma">
          ▶ {i + 1}
        </button>
        <Sel v={fr.beat} op={BEATS.map((b) => [b.id, b.nombre] as [Beat, string])} al={(v) => al((x) => (x.beat = v))} titulo="Parte de la fórmula" />
        <span className="espacio" />
        <button className="btn mini" onClick={() => props.mover(-1)} title="Subir" aria-label="Subir frase">
          ↑
        </button>
        <button className="btn mini" onClick={() => props.mover(1)} title="Bajar" aria-label="Bajar frase">
          ↓
        </button>
        <button className="btn mini" onClick={props.anadir} title="Añadir frase debajo" aria-label="Añadir frase">
          ＋
        </button>
        <button className="btn mini" onClick={props.borrar} title="Borrar frase" aria-label="Borrar frase">
          ✕
        </button>
      </div>
      <textarea rows={2} value={fr.texto} onChange={(e) => al((x) => (x.texto = e.target.value))} aria-label="Texto de la frase" />
      <div className="fila envuelve">
        <Sel v={fr.lugar} op={LUGARES.map((l) => [l.id, l.nombre] as [Lugar, string])} al={(v) => al((x) => (x.lugar = v))} titulo="Lugar" />
        <Sel v={fr.hora} op={N.HORAS} al={(v) => al((x) => (x.hora = v))} titulo="Hora" />
        <Sel v={fr.clima} op={N.CLIMAS} al={(v) => al((x) => (x.clima = v))} titulo="Clima" />
        <Sel v={fr.plano ?? ''} op={N.PLANOS} al={(v) => al((x) => (x.plano = v || undefined))} titulo="Plano" />
        <label className="check">
          <input type="checkbox" checked={!!fr.golpe} onChange={(e) => al((x) => (x.golpe = e.target.checked))} /> impacto
        </label>
      </div>
      <div className="fila envuelve">
        <input className="corto" value={fr.cifra?.texto ?? ''} placeholder="Cifra (47.000)" onChange={(e) => al((x) => (x.cifra = e.target.value ? { texto: e.target.value, sub: x.cifra?.sub } : undefined))} aria-label="Cifra" />
        <input className="corto" value={fr.cifra?.sub ?? ''} placeholder="debajo (soldados)" disabled={!fr.cifra} onChange={(e) => al((x) => x.cifra && (x.cifra.sub = e.target.value || undefined))} aria-label="Texto bajo la cifra" />
      </div>
      {fr.actuan.map((a, k) => (
        <div className="fila envuelve actor" key={k}>
          <Sel v={a.id} op={ops} al={(v) => cambiaActor(k, (x) => (x.id = v))} titulo="Personaje" />
          <Sel v={a.accion} op={N.ACCIONES} al={(v) => cambiaActor(k, (x) => (x.accion = v))} titulo="Acción" />
          <Sel v={a.expr} op={N.EXPRESIONES} al={(v) => cambiaActor(k, (x) => (x.expr = v))} titulo="Expresión" />
          <Sel v={a.globo ?? 'ninguno'} op={N.GLOBOS} al={(v) => cambiaActor(k, (x) => (x.globo = v === 'ninguno' ? undefined : v))} titulo="Globo" />
          <label className="check" title="Mueve la boca con lo que va entre comillas">
            <input type="checkbox" checked={!!a.habla} onChange={(e) => cambiaActor(k, (x) => (x.habla = e.target.checked))} /> habla
          </label>
          {fr.actuan.length > 1 && (
            <button className="btn mini" onClick={() => al((x) => x.actuan.splice(k, 1))} aria-label="Quitar personaje de la frase">
              ✕
            </button>
          )}
        </div>
      ))}
      {fr.actuan.length < 4 && (
        <button
          className="btn mini"
          onClick={() =>
            al((x) => {
              const libre = personajes.find((p) => !x.actuan.some((a) => a.id === p.id));
              if (libre) x.actuan.push({ id: libre.id, accion: 'quieto', expr: 'smile' });
            })
          }
        >
          ＋ personaje en esta frase
        </button>
      )}
    </div>
  );
}

function Reparto({ personajes, al, quitar }: { personajes: PersonajeGuion[]; al: (p: PersonajeGuion[]) => void; quitar: (id: string) => void }) {
  const cambia = (i: number, fn: (p: PersonajeGuion) => PersonajeGuion) => al(personajes.map((p, k) => (k === i ? fn(p) : p)));
  const rasgo = <K extends keyof Rasgos>(i: number, k: K, v: Rasgos[K]) => cambia(i, (p) => ({ ...p, rasgos: { ...(p.rasgos ?? {}), [k]: v } }));
  return (
    <div className="reparto">
      {personajes.map((p, i) => {
        const r = rasgosDe(p.papel, p.rasgos);
        return (
          <div className="ficha" key={p.id}>
            <Miniatura papel={p.papel} rasgos={p.rasgos} />
            <div className="campos">
              <div className="fila">
                <input value={p.nombre} onChange={(e) => cambia(i, (x) => ({ ...x, nombre: e.target.value }))} aria-label="Nombre" />
                <select value={p.papel} onChange={(e) => cambia(i, (x) => ({ ...x, papel: e.target.value, rasgos: {} }))} aria-label="Papel">
                  {Object.keys(PAPELES).map((k) => (
                    <option key={k} value={k}>
                      {N.PAPEL_NOMBRE[k] ?? k}
                    </option>
                  ))}
                </select>
                {personajes.length > 1 && (
                  <button className="btn mini" onClick={() => quitar(p.id)} aria-label="Quitar personaje">
                    ✕
                  </button>
                )}
              </div>
              <div className="fila envuelve">
                <Sel v={r.especie} op={N.ESPECIES} al={(v) => rasgo(i, 'especie', v)} titulo="Especie" />
                <Sel v={r.edad} op={N.EDADES} al={(v) => rasgo(i, 'edad', v)} titulo="Edad" />
                <label className="check">
                  <input type="checkbox" checked={r.robusto} onChange={(e) => rasgo(i, 'robusto', e.target.checked)} /> robusto
                </label>
                <label className="color" title="Piel o pelaje">
                  piel <input type="color" value={r.piel} onChange={(e) => rasgo(i, 'piel', e.target.value)} />
                </label>
              </div>
              <div className="fila envuelve">
                <Sel v={r.pelo} op={N.PELOS} al={(v) => rasgo(i, 'pelo', v)} titulo="Pelo" />
                <input type="color" value={r.colorPelo} onChange={(e) => rasgo(i, 'colorPelo', e.target.value)} aria-label="Color del pelo" />
                <Sel v={r.sombrero} op={N.SOMBREROS} al={(v) => rasgo(i, 'sombrero', v)} titulo="Sombrero" />
                <input type="color" value={r.colorSombrero} onChange={(e) => rasgo(i, 'colorSombrero', e.target.value)} aria-label="Color del sombrero" />
              </div>
              <div className="fila envuelve">
                <label className="color">
                  ropa <input type="color" value={r.chaqueta} onChange={(e) => rasgo(i, 'chaqueta', e.target.value)} />
                </label>
                <label className="color">
                  pantalón <input type="color" value={r.pantalon} onChange={(e) => rasgo(i, 'pantalon', e.target.value)} />
                </label>
                <label className="color">
                  zapatos <input type="color" value={r.zapatos} onChange={(e) => rasgo(i, 'zapatos', e.target.value)} />
                </label>
                <label className="check">
                  <input type="checkbox" checked={r.vestido} onChange={(e) => rasgo(i, 'vestido', e.target.checked)} /> vestido
                </label>
              </div>
              <div className="fila envuelve">
                <Sel v={r.cara} op={N.CARAS} al={(v) => rasgo(i, 'cara', v)} titulo="Cara" />
                <Sel v={r.extra} op={N.EXTRAS} al={(v) => rasgo(i, 'extra', v)} titulo="Complemento" />
                {r.extra !== 'nada' && <input type="color" value={r.colorExtra} onChange={(e) => rasgo(i, 'colorExtra', e.target.value)} aria-label="Color del complemento" />}
              </div>
            </div>
          </div>
        );
      })}
      {personajes.length < 5 && (
        <button
          className="btn"
          onClick={() => {
            let n = personajes.length + 1;
            while (personajes.some((p) => p.id === `p${n}`)) n++;
            al([...personajes, { id: `p${n}`, nombre: `Personaje ${n}`, papel: 'persona' }]);
          }}
        >
          ＋ Añadir personaje
        </button>
      )}
    </div>
  );
}

function Texto({ g, al }: { g: Guardado; al: (g: Guardado) => void }) {
  const [t, setT] = useState(g.texto || g.guion.frases.map((f) => f.texto).join('\n'));
  return (
    <div className="campos">
      <p className="nota">Edita el guion completo y vuelve a analizarlo. Se rehacen personajes, lugares, acciones y cifras: los cambios hechos a mano frase a frase se pierden.</p>
      <textarea rows={16} value={t} onChange={(e) => setT(e.target.value)} />
      <div className="fila">
        <span className="espacio" />
        <button
          className="btn primario"
          onClick={() => {
            const nuevo = analizar(t, { titulo: g.guion.titulo });
            nuevo.fuentes = g.guion.fuentes;
            al({ ...g, texto: t, guion: nuevo });
          }}
        >
          Volver a analizar
        </button>
      </div>
    </div>
  );
}
