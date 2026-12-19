// Página de prueba del motor (solo desarrollo): window.__prueba.dibujar(f) devuelve el cuadro como PNG.
// ?ejemplo=emus|baile|tulipanes planifica un ejemplo; sin él, la demostración de lugares.
import { Motor } from './motor/motor';
import { proyectoDemo } from './demo';
import { EJEMPLOS } from './generador/ejemplos';
import { analizar } from './generador/analizar';
import { planificar } from './generador/planificar';

const q = new URLSearchParams(location.search);
const W = Number(q.get('w') ?? 540);
const H = Number(q.get('h') ?? 960);
const motor = new Motor({ ancho: W, alto: H, msaa: Number(q.get('msaa') ?? 4) });
const ej = EJEMPLOS.find((e) => e.id === q.get('ejemplo'));
const p = ej ? planificar(analizar(ej.guion, { titulo: ej.titulo })) : proyectoDemo();
motor.cargar(p);
document.body.appendChild(motor.canvas);
(window as unknown as Record<string, unknown>).__prueba = {
  total: p.total,
  proyecto: p,
  tomas: p.tomas.map((t) => [t.a, t.b, t.lugar]),
  dibujar(f: number) {
    const t0 = performance.now();
    motor.dibujar(f);
    const ms = performance.now() - t0;
    return { png: motor.canvas.toDataURL('image/png'), ms };
  },
};
(window as unknown as Record<string, unknown>).__listo = true;
