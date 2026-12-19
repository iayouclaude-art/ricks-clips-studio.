// Un short: cada cuadro lo dibuja el motor (la cadena de la skill: tinta → desenfoque → bloom → tono NEUTRAL →
// color, personajes de toon.ts con su sombreado). El audio se junta después con ffmpeg (Remotion deja la pista muda).
// Antes del primer cuadro se cargan los modelos 3D que usan los lugares del proyecto (modelos.ts) y los cuadros
// reales que salgan (cuadros.ts).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender, useCurrentFrame } from 'remotion';
import { Motor } from './motor/motor';
import { precargarCuadros } from './motor/cuadros';
import { modelosDelProyecto, precargar } from './motor/modelos';
import type { Proyecto } from './motor/tipos';

let motor: Motor | null = null;
let cargado: Proyecto | null = null;
const precargas = new WeakMap<Proyecto, Promise<void>>();
const listos = new WeakSet<Proyecto>();

export const Short: React.FC<{ proyecto: Proyecto; escala?: number }> = ({ proyecto, escala = 1 }) => {
  const f = useCurrentFrame();
  const ref = useRef<HTMLCanvasElement>(null);
  const W = Math.round(1080 * escala);
  const H = Math.round(1920 * escala);
  const [listo, setListo] = useState(() => listos.has(proyecto));
  const [espera] = useState(() => (listos.has(proyecto) ? null : delayRender('modelos 3D')));
  useEffect(() => {
    if (listos.has(proyecto)) return;
    let p = precargas.get(proyecto);
    if (!p) {
      p = Promise.all([precargar(modelosDelProyecto(proyecto.tomas.map((t) => t.lugar))), precargarCuadros(proyecto)]).then(() => undefined);
      precargas.set(proyecto, p);
    }
    p.then(() => {
      listos.add(proyecto);
      setListo(true);
      if (espera !== null) continueRender(espera);
    });
  }, [proyecto, espera]);
  useLayoutEffect(() => {
    if (!listo) return;
    if (!motor) motor = new Motor({ ancho: W, alto: H, msaa: 4 });
    if (cargado !== proyecto) {
      motor.cargar(proyecto);
      cargado = proyecto;
    }
    motor.dibujar(f);
    const g = ref.current!.getContext('2d')!;
    g.drawImage(motor.canvas, 0, 0, ref.current!.width, ref.current!.height);
  }, [f, proyecto, W, H, listo]);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <canvas ref={ref} width={W} height={H} style={{ width: '100%', height: '100%' }} />
    </AbsoluteFill>
  );
};
