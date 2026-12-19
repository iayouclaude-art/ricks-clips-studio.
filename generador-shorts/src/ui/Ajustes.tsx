// Ajustes: clave de Gemini (opcional, gratis con límites), modelo y ritmo de la voz. Todo se queda en este navegador.
import { useState } from 'react';
import { elegirModelo } from '../generador/ia';
import { ajustes, guardarAjustes } from './almacen';
import { enClaude } from './plataforma';

export function Ajustes({ alVolver }: { alVolver: () => void }) {
  const [a, setA] = useState(ajustes);
  const [ver, setVer] = useState(false);
  const [estado, setEstado] = useState('');
  const guardarYVolver = () => {
    guardarAjustes({ ...a, claveGemini: a.claveGemini.trim(), modeloGemini: a.modeloGemini.trim() });
    alVolver();
  };
  const probar = async () => {
    setEstado('Probando…');
    try {
      const m = await elegirModelo(a.claveGemini.trim());
      setEstado(`La clave funciona. Modelo elegido: ${m}`);
      if (!a.modeloGemini) setA({ ...a, modeloGemini: m });
    } catch (e) {
      setEstado(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <div className="panel ajustes">
      <h2>Ajustes</h2>
      <div className="campos">
        <h3>IA para escribir guiones (opcional)</h3>
        {enClaude() && (
          <p className="aviso-texto">
            Estás usando la app dentro de Claude: aquí el guion lo escribe Claude y no hace falta ninguna clave. La clave de Gemini solo sirve cuando abres la app
            fuera de Claude (por ejemplo, en tu PC).
          </p>
        )}
        <p className="nota">
          La app funciona sin IA: puedes escribir el guion tú, usar el formulario guiado o partir de un ejemplo. Con una clave de Google Gemini, la app
          escribe el guion a partir de una idea.
        </p>
        <ul className="nota">
          <li>
            Cómo conseguirla: entra en <strong>aistudio.google.com</strong> con tu cuenta de Google y pulsa «Get API key».
          </li>
          <li>Costo: Gemini tiene un nivel gratuito con límites de uso por minuto y por día. Si activas la facturación en Google, el uso se cobra.</li>
          <li>La clave se guarda solo en este navegador y se envía únicamente a Google al pedir un guion. No la compartas.</li>
        </ul>
        <label>
          Clave de Gemini
          <div className="fila">
            <input type={ver ? 'text' : 'password'} value={a.claveGemini} onChange={(e) => setA({ ...a, claveGemini: e.target.value })} autoComplete="off" spellCheck={false} placeholder="Pega aquí tu clave" />
            <button className="btn" onClick={() => setVer(!ver)}>
              {ver ? 'Ocultar' : 'Ver'}
            </button>
            <button className="btn" onClick={probar} disabled={!a.claveGemini.trim()}>
              Probar
            </button>
          </div>
        </label>
        {estado && <p className="nota">{estado}</p>}
        <label>
          Modelo (vacío = el «flash» más nuevo, se elige solo)
          <input value={a.modeloGemini} onChange={(e) => setA({ ...a, modeloGemini: e.target.value })} placeholder="automático" spellCheck={false} />
        </label>

        <h3>Voz</h3>
        <label>
          Ritmo de la narración: {a.ritmo.toFixed(1)} palabras por segundo
          <input type="range" min={3.2} max={3.8} step={0.1} value={a.ritmo} onChange={(e) => setA({ ...a, ritmo: Number(e.target.value) })} />
        </label>
        <p className="nota">El estilo pide 3,2–3,8 palabras por segundo, de corrido. Se usa para calcular los tiempos de cada toma.</p>
      </div>
      <div className="fila">
        <button className="btn" onClick={alVolver}>
          Cancelar
        </button>
        <span className="espacio" />
        <button className="btn primario" onClick={guardarYVolver}>
          Guardar
        </button>
      </div>
    </div>
  );
}
