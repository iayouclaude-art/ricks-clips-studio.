// Retrato de un personaje con el mismo dibujo de la skill (toon.ts), para las fichas del reparto.
import { useEffect, useRef } from 'react';
import { bodyFront, Pen, type Expr } from '../motor/skill/toon';
import { rasgosDe, vestuario, type Rasgos } from '../motor/reparto';

export function Miniatura({ papel, rasgos, expr = 'smile', alto = 150 }: { papel: string; rasgos?: Partial<Rasgos>; expr?: Expr; alto?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const ancho = Math.round(alto * 0.6);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = ancho * dpr;
    c.height = alto * dpr;
    const g = c.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    const k = (alto * dpr) / 1000;
    g.setTransform(k, 0, 0, k, 0, 0);
    const { outfit, build } = vestuario(rasgosDe(papel, rasgos));
    bodyFront(new Pen(g), { ...outfit, build }, { mode: 'stand', expr, seed: 3 });
  }, [papel, rasgos, expr, alto, ancho]);
  return <canvas ref={ref} style={{ width: ancho, height: alto }} className="miniatura" />;
}
