// Aplicación: crea historias animadas con el motor de la skill «shorts-animados-3d».
// Vistas: inicio (mis historias) → crear (idea, guion, fórmula o ejemplo) → editor (guion frase a frase, reparto,
// tomas y vista previa) · ajustes · demostración de los escenarios.
import { useEffect, useMemo, useState } from 'react';
import { proyectoDemo } from '../demo';
import { LUGARES } from '../motor/mundos/lugares';
import { Ajustes } from './Ajustes';
import { cargarDeCuenta, guardar, lista, type Guardado } from './almacen';
import { Crear } from './Crear';
import { Editor } from './Editor';
import { Inicio } from './Inicio';
import { Reproductor } from './Reproductor';

type Vista = { v: 'inicio' } | { v: 'crear' } | { v: 'editor'; g: Guardado } | { v: 'ajustes' } | { v: 'demo' };

/** la vista va en la dirección (#nueva, #historia-<id>…) para que el botón «atrás» del móvil funcione;
 *  nombres simples (letras, números y guiones) para que también pasen por la página de Claude */
function vistaDeHash(): Vista {
  const h = location.hash.replace(/^#\/?/, '');
  if (h === 'nueva') return { v: 'crear' };
  if (h === 'ajustes') return { v: 'ajustes' };
  if (h === 'demo') return { v: 'demo' };
  const m = /^historia-(.+)$/.exec(h);
  if (m) {
    const g = lista().find((x) => x.id === m[1]);
    if (g) return { v: 'editor', g };
  }
  return { v: 'inicio' };
}
const hashDe = (v: Vista) => (v.v === 'crear' ? '#nueva' : v.v === 'ajustes' ? '#ajustes' : v.v === 'demo' ? '#demo' : v.v === 'editor' ? `#historia-${v.g.id}` : '');

export function App() {
  const [vista, setVista] = useState<Vista>(vistaDeHash);
  useEffect(() => {
    const al = () => setVista(vistaDeHash());
    addEventListener('hashchange', al);
    // dentro de Claude: traer las historias guardadas en la cuenta
    void cargarDeCuenta().then((ok) => {
      if (ok && /^#historia-/.test(location.hash)) setVista(vistaDeHash());
    });
    return () => removeEventListener('hashchange', al);
  }, []);
  const ir = (v: Vista) => {
    const h = hashDe(v);
    setVista(v);
    try {
      if (location.hash.replace(/^#$/, '') !== h) location.hash = h;
    } catch {
      /* sin dirección: la vista cambia igual */
    }
    scrollTo(0, 0);
  };
  const inicio = () => ir({ v: 'inicio' });

  return (
    <div className="app">
      <header className="cabecera">
        <button className="marca" onClick={inicio}>
          <h1>Generador de Shorts</h1>
        </button>
        <span className="sub">Caricatura animada · personajes 2D en mundos 3D</span>
        <span className="espacio" />
        <nav className="menu">
          <button className={`btn ${vista.v === 'inicio' ? 'activo' : ''}`} onClick={inicio}>
            Mis historias
          </button>
          <button className={`btn ${vista.v === 'crear' ? 'activo' : ''}`} onClick={() => ir({ v: 'crear' })}>
            Nueva
          </button>
          <button className={`btn ${vista.v === 'ajustes' ? 'activo' : ''}`} onClick={() => ir({ v: 'ajustes' })} aria-label="Ajustes">
            ⚙︎
          </button>
          {/* botón «Compartir» de Claude: solo aparece cuando la app está dentro de claude.ai */}
          <claude-share></claude-share>
        </nav>
      </header>
      <main>
        {vista.v === 'inicio' && <Inicio alAbrir={(g) => ir({ v: 'editor', g })} alNueva={() => ir({ v: 'crear' })} alDemo={() => ir({ v: 'demo' })} />}
        {vista.v === 'crear' && (
          <Crear
            alCrear={(g) => {
              guardar(g);
              ir({ v: 'editor', g });
            }}
            alCancelar={inicio}
          />
        )}
        {vista.v === 'editor' && <Editor key={vista.g.id} inicial={vista.g} alVolver={inicio} />}
        {vista.v === 'ajustes' && <Ajustes alVolver={inicio} />}
        {vista.v === 'demo' && <Demo alVolver={inicio} />}
      </main>
    </div>
  );
}

function Demo({ alVolver }: { alVolver: () => void }) {
  const proyecto = useMemo(() => proyectoDemo(), []);
  return (
    <div className="cuerpo">
      <section className="col-video">
        <Reproductor proyecto={proyecto} />
      </section>
      <section className="col-panel">
        <div className="fila">
          <button className="btn" onClick={alVolver}>
            ← Mis historias
          </button>
        </div>
        <h2>{proyecto.titulo}</h2>
        <p className="nota">Los diez escenarios del motor, con sus luces y climas.</p>
        <ol className="tomas">
          {proyecto.tomas.map((t, i) => (
            <li key={t.id}>
              <strong>{i + 1}.</strong> {LUGARES.find((l) => l.id === t.lugar)?.nombre} · {t.hora} {t.clima !== 'despejado' ? `· ${t.clima}` : ''}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
