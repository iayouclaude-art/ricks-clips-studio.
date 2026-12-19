// Crear una historia: con IA (Gemini, opcional), escribiendo el guion, con el formulario guiado de la fórmula o
// partiendo de un ejemplo. El resultado es un guion estructurado que luego se puede corregir frase a frase.
import { useEffect, useState } from 'react';
import { analizar } from '../generador/analizar';
import { EJEMPLOS } from '../generador/ejemplos';
import { BEATS, type GuionEstructurado } from '../generador/estructura';
import { guionConClaude, guionConIA } from '../generador/ia';
import { ajustes, guardarAjustes, nuevoId, type Guardado } from './almacen';
import { claudeTexto, enClaude } from './plataforma';

type Modo = 'ia' | 'escribir' | 'formula' | 'ejemplo';

const PLANTILLA = `Personajes: Tomás (panadero), Lucía (científica)
Escribe aquí tu guion, una frase por línea, siguiendo la fórmula:
gancho, lugar, escalada, «Espera… ¿qué?», «Fíjate: …», «Por suerte…», «Por desgracia…» y remate.`;

const CAMPOS_FORMULA: { k: string; titulo: string; ayuda: string; lineas: number; inicio?: string }[] = [
  { k: 'personajes', titulo: 'Personajes', ayuda: 'Nombre (papel), separados por comas. Papeles: panadero, rey, soldado, científica, gato, niño…', lineas: 1 },
  ...BEATS.map((b) => ({
    k: b.id,
    titulo: b.nombre,
    ayuda: b.ayuda,
    lineas: b.id === 'escalada' ? 5 : b.id === 'giro' ? 3 : b.id === 'lugar' ? 2 : 1,
    inicio: b.id === 'misterio' ? 'Espera… ¿qué?' : b.id === 'giro' ? 'Fíjate: ' : b.id === 'suerte' ? 'Por suerte, ' : b.id === 'desgracia' ? 'Por desgracia, ' : undefined,
  })),
];

export function Crear({ alCrear, alCancelar }: { alCrear: (g: Guardado) => void; alCancelar: () => void }) {
  const aj = ajustes();
  const [modo, setModo] = useState<Modo>(aj.claveGemini || enClaude() ? 'ia' : 'ejemplo');
  // dentro de Claude, la IA es Claude (sin clave); fuera, Gemini con la clave de Ajustes
  const [claude, setClaude] = useState<Awaited<ReturnType<typeof claudeTexto>>>(null);
  useEffect(() => {
    let vivo = true;
    void claudeTexto().then((c) => vivo && setClaude(() => c));
    return () => {
      vivo = false;
    };
  }, []);
  const conIA = !!claude || !!aj.claveGemini;
  const [idea, setIdea] = useState('');
  const [segundos, setSegundos] = useState(45);
  const [personajes, setPersonajes] = useState('');
  const [texto, setTexto] = useState('');
  const [formula, setFormula] = useState<Record<string, string>>(() => Object.fromEntries(CAMPOS_FORMULA.map((c) => [c.k, c.inicio ?? ''])));
  const [ejemplo, setEjemplo] = useState(EJEMPLOS[0].id);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');

  const terminar = (guion: GuionEstructurado, textoGuion: string, ideaTxt: string) => {
    if (guion.frases.length < 2) {
      setError('El guion necesita al menos dos frases.');
      return;
    }
    const ahora = Date.now();
    alCrear({ id: nuevoId(), idea: ideaTxt, segundos, semilla: Math.floor(Math.random() * 1e9), guion, texto: textoGuion, creado: ahora, modificado: ahora });
  };

  const crear = async () => {
    setError('');
    try {
      if (modo === 'ia') {
        if (!idea.trim()) return setError('Escribe la idea de la historia.');
        if (claude) {
          setOcupado(true);
          const guion = await guionConClaude({ idea, segundos, personajes }, async (t) => (await claude(t, { modelTier: 'default', cache: false })).text);
          return terminar(guion, guion.frases.map((f) => f.texto).join('\n'), idea);
        }
        if (!aj.claveGemini) return setError('Falta la clave de Gemini: ponla en Ajustes o elige otra forma de crear.');
        setOcupado(true);
        const { guion, modelo } = await guionConIA({ idea, segundos, clave: aj.claveGemini, modelo: aj.modeloGemini, personajes });
        if (!aj.modeloGemini) guardarAjustes({ ...aj, modeloGemini: modelo });
        terminar(guion, guion.frases.map((f) => f.texto).join('\n'), idea);
      } else if (modo === 'escribir') {
        if (!texto.trim()) return setError('Escribe el guion.');
        terminar(analizar(texto), texto, idea || texto.split('\n')[0]);
      } else if (modo === 'formula') {
        const lineas = [formula.personajes.trim() ? `Personajes: ${formula.personajes.trim()}` : '', ...BEATS.map((b) => formula[b.id].trim()).filter((t) => t && !/^(Fíjate:|Por suerte,|Por desgracia,)\s*$/.test(t))].filter(Boolean);
        const t = lineas.map((l) => (/[.!?…»"]$/.test(l) || l.startsWith('Personajes:') ? l : l + '.')).join('\n');
        terminar(analizar(t), t, formula.gancho);
      } else {
        const e = EJEMPLOS.find((x) => x.id === ejemplo)!;
        const g = analizar(e.guion, { titulo: e.titulo });
        g.fuentes = e.fuentes;
        terminar(g, e.guion, e.titulo);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="panel crear">
      <h2>Nueva historia</h2>
      <div className="pestanas" role="tablist">
        {(
          [
            ['ia', 'Con IA (idea → guion)'],
            ['escribir', 'Escribo el guion'],
            ['formula', 'Formulario guiado'],
            ['ejemplo', 'Ejemplos'],
          ] as [Modo, string][]
        ).map(([m, t]) => (
          <button key={m} role="tab" aria-selected={modo === m} className={modo === m ? 'pestana activa' : 'pestana'} onClick={() => setModo(m)}>
            {t}
          </button>
        ))}
      </div>

      {modo === 'ia' && (
        <div className="campos">
          {claude ? (
            <p className="nota">Claude escribe el guion con la fórmula del estilo. La primera vez te pedirá permiso.</p>
          ) : (
            !conIA && (
              <p className="aviso-texto">
                {enClaude()
                  ? 'Conectando con Claude… Si no aparece, usa las otras tres formas.'
                  : 'Para escribir el guion con IA hace falta una clave gratuita de Google Gemini (en Ajustes). Sin clave puedes usar las otras tres formas.'}
              </p>
            )
          )}
          <label>
            Idea de la historia
            <textarea rows={3} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="Ej.: el día que Australia perdió una guerra contra unos pájaros" />
          </label>
          <label>
            Personajes (opcional)
            <input value={personajes} onChange={(e) => setPersonajes(e.target.value)} placeholder="Ej.: Tomás, un panadero; Lucía, una científica" />
          </label>
          <p className="nota">La IA puede equivocarse con los datos: revisa las fuentes antes de publicar.</p>
        </div>
      )}

      {modo === 'escribir' && (
        <div className="campos">
          <label>
            Guion (una frase por línea)
            <textarea rows={14} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={PLANTILLA} />
          </label>
          <p className="nota">
            La app detecta sola los personajes, los lugares (pueblo, campo, bosque, playa, casa, ciudad, desierto, montaña, espacio, castillo), la hora, el clima, las acciones, las emociones y las cifras. Después puedes corregir cada frase.
          </p>
        </div>
      )}

      {modo === 'formula' && (
        <div className="campos">
          {CAMPOS_FORMULA.map((c) => (
            <label key={c.k}>
              {c.titulo} <span className="nota">· {c.ayuda}</span>
              {c.lineas > 1 ? (
                <textarea rows={c.lineas} value={formula[c.k]} onChange={(e) => setFormula({ ...formula, [c.k]: e.target.value })} />
              ) : (
                <input value={formula[c.k]} onChange={(e) => setFormula({ ...formula, [c.k]: e.target.value })} />
              )}
            </label>
          ))}
        </div>
      )}

      {modo === 'ejemplo' && (
        <div className="campos">
          {EJEMPLOS.map((e) => (
            <label key={e.id} className={`opcion ${ejemplo === e.id ? 'activa' : ''}`}>
              <input type="radio" name="ejemplo" checked={ejemplo === e.id} onChange={() => setEjemplo(e.id)} />
              <strong>{e.titulo}</strong>
              <span className="nota">{e.guion.split('\n')[1]}</span>
            </label>
          ))}
        </div>
      )}

      <div className="fila">
        {modo === 'ia' && (
          <label>
            Duración{' '}
            <select value={segundos} onChange={(e) => setSegundos(Number(e.target.value))}>
              {[30, 45, 60, 75].map((s) => (
                <option key={s} value={s}>
                  {s} s
                </option>
              ))}
            </select>
          </label>
        )}
        <span className="espacio" />
        <button className="btn" onClick={alCancelar}>
          Cancelar
        </button>
        <button className="btn primario" onClick={crear} disabled={ocupado}>
          {ocupado ? 'Escribiendo…' : 'Crear historia'}
        </button>
      </div>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
