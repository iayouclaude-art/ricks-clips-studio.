// Cuadros reales de dominio público que salen en los vídeos: por ahora la Mona Lisa (Leonardo da Vinci, Louvre).
// El archivo va en public/cuadros/monalisa.jpg y se carga antes del primer cuadro, junto con los modelos 3D.
// Si falta, el motor dibuja la caricatura de toon.ts (lienzoMonaLisa).
import { staticFile } from 'remotion';
import { ponerFotoMonaLisa } from './skill/toon';
import type { Proyecto } from './tipos';

let pedida: Promise<void> | null = null;

export function precargarCuadros(proyecto: Proyecto): Promise<void> {
  const usa = proyecto.tomas.some(
    (t) =>
      t.lugar === 'museo' ||
      t.lugar === 'buhardilla' ||
      t.actores.some((a) => (a.lleva && a.lleva !== 'nada') || a.cambios?.some((c) => c.lleva && c.lleva !== 'nada')),
  );
  if (!usa) return Promise.resolve();
  if (!pedida)
    pedida = new Promise((listo) => {
      const img = new Image();
      img.onload = () => {
        ponerFotoMonaLisa(img);
        listo();
      };
      img.onerror = () => listo(); // sin foto: se queda la caricatura
      img.src = staticFile('cuadros/monalisa.jpg');
    });
  return pedida;
}
