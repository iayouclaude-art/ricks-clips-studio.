// Inicio: las historias guardadas en este navegador.
import { useEffect, useState } from 'react';
import { alCambiarLista, borrar, guardadoEn, guardar, lista, nuevoId, type Guardado } from './almacen';
import { Miniatura } from './Miniatura';

const fecha = (t: number) => new Date(t).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function Inicio({ alAbrir, alNueva, alDemo }: { alAbrir: (g: Guardado) => void; alNueva: () => void; alDemo: () => void }) {
  const [items, setItems] = useState(lista);
  const [donde, setDonde] = useState(guardadoEn);
  const [porBorrar, setPorBorrar] = useState<string | null>(null);
  useEffect(
    () =>
      alCambiarLista(() => {
        setItems(lista());
        setDonde(guardadoEn());
      }),
    [],
  );
  return (
    <div className="panel inicio">
      <div className="fila">
        <h2>Mis historias</h2>
        <span className="espacio" />
        <button className="btn primario" onClick={alNueva}>
          ＋ Nueva historia
        </button>
      </div>
      {!items.length && (
        <div className="vacio">
          <p>Todavía no hay historias.</p>
          <p className="nota">
            Crea una desde una idea (con IA), escribiendo el guion, con el formulario guiado de la fórmula o a partir de un ejemplo.
          </p>
        </div>
      )}
      <ul className="historias">
        {items.map((g) => {
          const p = g.guion.personajes[0];
          return (
            <li key={g.id}>
              <button className="historia" onClick={() => alAbrir(g)}>
                {p && <Miniatura papel={p.papel} rasgos={p.rasgos} alto={84} />}
                <span>
                  <strong>{g.guion.titulo || 'Sin título'}</strong>
                  <span className="nota">
                    {g.guion.frases.length} frases · {g.guion.personajes.map((x) => x.nombre).join(', ')}
                  </span>
                  <span className="nota">{fecha(g.modificado)}</span>
                </span>
              </button>
              <div className="acciones">
                <button
                  className="btn mini"
                  title="Duplicar"
                  aria-label="Duplicar"
                  onClick={() => {
                    const ahora = Date.now();
                    guardar({ ...structuredClone(g), id: nuevoId(), guion: { ...structuredClone(g.guion), titulo: `${g.guion.titulo} (copia)` }, creado: ahora, modificado: ahora });
                  }}
                >
                  ⧉
                </button>
                {porBorrar === g.id ? (
                  <>
                    <button className="btn mini peligro" onClick={() => (borrar(g.id), setPorBorrar(null))}>
                      Borrar
                    </button>
                    <button className="btn mini" onClick={() => setPorBorrar(null)}>
                      No
                    </button>
                  </>
                ) : (
                  <button className="btn mini" title="Borrar" aria-label="Borrar" onClick={() => setPorBorrar(g.id)}>
                    🗑
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="nota">
        {donde === 'cuenta' ? 'Tus historias se guardan en tu cuenta de Claude (solo tú las ves).' : 'Tus historias se guardan en este navegador.'}{' '}
        <button className="enlace" onClick={alDemo}>
          Ver los 10 escenarios del motor (demostración)
        </button>
      </p>
    </div>
  );
}
