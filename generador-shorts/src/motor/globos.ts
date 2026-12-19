// Globos de emoción encima de la cabeza, con el mismo trazo de la skill (Pen de toon.ts, contorno de tinta).
import { fxNote, INK, type Pen } from './skill/toon';
import type { Globo } from './tipos';

export const dibujoGlobo = (e: Globo) => (p: Pen) => {
  const g = p.g;
  const text = (s: string, col: string, size: number) => {
    g.font = `900 ${size}px Arial, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 18;
    g.strokeStyle = INK;
    g.strokeText(s, 128, 136);
    g.fillStyle = col;
    g.fillText(s, 128, 136);
  };
  switch (e) {
    case 'exclamacion':
      text('!', '#ff4b3a', 210);
      break;
    case 'interrogacion':
      text('?', '#ffd23f', 200);
      break;
    case 'zzz':
      text('Zz', '#cfe3ff', 130);
      break;
    case 'puntos':
      for (const k of [-1, 0, 1]) p.ell(128 + k * 62, 128, 22, 22, '#ffffff', 8);
      break;
    case 'corazon':
      p.poly(
        Array.from({ length: 40 }, (_, i) => {
          const t = (i / 40) * Math.PI * 2;
          return [128 + 92 * Math.pow(Math.sin(t), 3) * 0.95, 120 - 6 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.95] as [number, number];
        }),
        '#ff4f7a',
        9,
      );
      break;
    case 'enfado':
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
        p.line([[128 + a * 28, 128 + b * 80], [128 + a * 40, 128 + b * 40], [128 + a * 80, 128 + b * 28]], '#ff3b30', 16);
      break;
    case 'idea':
      p.ell(128, 110, 64, 66, '#ffe45a', 9);
      p.poly([[100, 168], [156, 168], [150, 212], [106, 212]], '#c9ccd2', 8);
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k - 2) * 0.55;
        p.stroke([[128 + Math.cos(a) * 82, 110 + Math.sin(a) * 82], [128 + Math.cos(a) * 112, 110 + Math.sin(a) * 112]], 10);
      }
      break;
    case 'sudor':
      p.poly([[128, 30], [176, 140], [168, 190], [128, 214], [88, 190], [80, 140]], '#8fd0ff', 9);
      break;
    case 'musica':
      g.translate(-8, 0);
      fxNote(p, 0, '#1f2a44');
      break;
    default:
      break;
  }
};
