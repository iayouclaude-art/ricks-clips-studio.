// Vista previa: dibuja el proyecto con el motor de la skill y lo reproduce en tiempo real (salta cuadros si el equipo
// no llega, para no perder el ritmo de la voz).
import { useEffect, useRef, useState } from 'react';
import { Motor } from '../motor/motor';
import type { Proyecto } from '../motor/tipos';

export type Calidad = 'rapida' | 'normal' | 'alta';
const TAM: Record<Calidad, [number, number, number]> = {
  rapida: [360, 640, 0],
  normal: [540, 960, 4],
  alta: [1080, 1920, 4],
};

let motorCompartido: Motor | null = null;
/** un solo motor WebGL para toda la app (los navegadores limitan los contextos WebGL) */
export function motor(): Motor {
  if (!motorCompartido) motorCompartido = new Motor({ ancho: 540, alto: 960, msaa: 4 });
  return motorCompartido;
}

const tiempo = (f: number, fps: number) => {
  const s = f / fps;
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${String(Math.floor((s % 1) * 10))}`;
};

export function Reproductor({
  proyecto,
  alCambiarCuadro,
  salto,
}: {
  proyecto: Proyecto;
  alCambiarCuadro?: (f: number) => void;
  /** saltar a un cuadro desde fuera (n cambia en cada salto) */
  salto?: { f: number; n: number };
}) {
  const caja = useRef<HTMLDivElement>(null);
  const [f, setF] = useState(0);
  const [play, setPlay] = useState(false);
  const [calidad, setCalidad] = useState<Calidad>(() => (matchMedia('(max-width: 700px)').matches ? 'rapida' : 'normal'));
  const [preparando, setPreparando] = useState<string | null>('Preparando escenarios…');
  const [ms, setMs] = useState(0);
  const fRef = useRef(0);
  const total = proyecto.total;

  // motor: cargar proyecto y construir los escenarios por adelantado (uno por tarea, para no congelar la página)
  useEffect(() => {
    const m = motor();
    m.cargar(proyecto);
    if (fRef.current >= proyecto.total) {
      fRef.current = Math.max(0, proyecto.total - 1);
      setF(fRef.current);
    }
    const lista = [...new Map(proyecto.tomas.map((t) => [`${t.lugar}|${t.variante}|${t.hora === 'noche'}`, t])).values()];
    let vivo = true;
    let i = 0;
    setPreparando(`Preparando escenarios… 0/${lista.length}`);
    const paso = () => {
      if (!vivo) return;
      if (i >= lista.length) {
        setPreparando(null);
        m.dibujar(fRef.current);
        return;
      }
      const t = lista[i++];
      m.dibujar(t.a);
      setPreparando(`Preparando escenarios… ${i}/${lista.length}`);
      setTimeout(paso, 0);
    };
    setTimeout(paso, 30);
    return () => {
      vivo = false;
    };
  }, [proyecto]);

  // lienzo del motor dentro de la caja
  useEffect(() => {
    const m = motor();
    const el = caja.current!;
    m.canvas.className = 'lienzo';
    el.appendChild(m.canvas);
    return () => {
      if (m.canvas.parentElement === el) el.removeChild(m.canvas);
    };
  }, []);

  useEffect(() => {
    const [w, h] = TAM[calidad];
    motor().tamano(w, h);
    motor().dibujar(fRef.current);
  }, [calidad]);

  // reproducción en tiempo real
  useEffect(() => {
    if (!play || preparando) return;
    const m = motor();
    let raf = 0;
    const t0 = performance.now() - (fRef.current / proyecto.fps) * 1000;
    const tick = () => {
      const fr = Math.floor(((performance.now() - t0) / 1000) * proyecto.fps);
      if (fr >= total) {
        setPlay(false);
        return;
      }
      const a = performance.now();
      m.dibujar(fr);
      setMs(performance.now() - a);
      fRef.current = fr;
      setF(fr);
      alCambiarCuadro?.(fr);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [play, preparando, proyecto, total, alCambiarCuadro]);

  const ir = (n: number) => {
    const v = Math.max(0, Math.min(total - 1, n));
    fRef.current = v;
    setF(v);
    alCambiarCuadro?.(v);
    if (!preparando) {
      const a = performance.now();
      motor().dibujar(v);
      setMs(performance.now() - a);
    }
  };

  const irRef = useRef(ir);
  irRef.current = ir;
  useEffect(() => {
    if (!salto || !salto.n) return;
    setPlay(false);
    irRef.current(salto.f);
  }, [salto]);

  return (
    <div className="reproductor">
      <div className="pantalla" ref={caja}>
        {preparando && <div className="aviso">{preparando}</div>}
      </div>
      <div className="controles">
        <button className="btn grande" onClick={() => (f >= total - 1 ? (ir(0), setPlay(true)) : setPlay(!play))} disabled={!!preparando} aria-label={play ? 'Pausa' : 'Reproducir'}>
          {play ? '❚❚' : '▶'}
        </button>
        <input type="range" min={0} max={total - 1} value={f} onChange={(e) => (setPlay(false), ir(Number(e.target.value)))} aria-label="Posición" />
        <span className="tiempo">
          {tiempo(f, proyecto.fps)} / {tiempo(total, proyecto.fps)}
        </span>
      </div>
      <div className="controles pequeno">
        <button className="btn" onClick={() => (setPlay(false), ir(f - 1))} aria-label="Cuadro anterior">
          ◀︎ 1
        </button>
        <button className="btn" onClick={() => (setPlay(false), ir(f + 1))} aria-label="Cuadro siguiente">
          1 ▶︎
        </button>
        <label>
          Calidad{' '}
          <select value={calidad} onChange={(e) => setCalidad(e.target.value as Calidad)}>
            <option value="rapida">Rápida (360p)</option>
            <option value="normal">Normal (540p)</option>
            <option value="alta">Alta (1080p)</option>
          </select>
        </label>
        <span className="tiempo">cuadro {f} · {Math.round(ms)} ms</span>
      </div>
    </div>
  );
}
