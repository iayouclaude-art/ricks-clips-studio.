// Planos detalle (insertos) con gráficos animados, como los de la referencia (pantallas con cuenta atrás, móviles
// con «No GPS», radares con «LOCK»): un objeto con texto que cambia con la voz, en su propio escenario pequeño
// (el objeto encima de un fondo: mesa, consola o pared), con la misma cadena de la skill (tinta, desenfoque, bloom,
// tono y color). Todo se pinta con Canvas2D y es determinista por cuadro.
//
// Tipos: papel (carta o documento), mapa, periodico, telegrama, pantalla (consola con texto que brilla) y cartel
// (tablas de madera pintadas). Cada paso puede traer texto, sub, sello (cae de golpe), tachar (raya roja) y color.
import * as THREE from 'three';
import { ASPECTO, salida } from './camara';
import type { Hora, Inserto, PasoGrafico } from './tipos';

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

type G = CanvasRenderingContext2D;
const SERIF = '"Liberation Serif", "DejaVu Serif", "FreeSerif", serif';
const SERIF2 = '"DejaVu Serif", "Liberation Serif", serif';
const MAQUINA = '"Courier 10 Pitch", "FreeMono", "Liberation Mono", monospace';
const MONO = '"JetBrains Mono", "DejaVu Sans Mono", monospace';
const SANS = '"Inter", "Liberation Sans", "DejaVu Sans", sans-serif';

/** reparte el texto en líneas y busca el mayor tamaño que cabe en la caja */
function ajustar(g: G, texto: string, maxW: number, maxH: number, fuente: (px: number) => string, maxPx: number, interl = 1.05) {
  const palabras = texto.split(/\s+/).filter(Boolean);
  for (let px = maxPx; px >= 16; px -= 3) {
    g.font = fuente(px);
    const lineas: string[] = [];
    let cur = '';
    let ok = true;
    for (const w of palabras) {
      const prueba = cur ? `${cur} ${w}` : w;
      if (g.measureText(prueba).width <= maxW) cur = prueba;
      else {
        if (!cur) {
          ok = false;
          break;
        }
        lineas.push(cur);
        cur = w;
        if (g.measureText(w).width > maxW) {
          ok = false;
          break;
        }
      }
    }
    if (cur) lineas.push(cur);
    if (ok && lineas.length * px * interl <= maxH) return { px, lineas };
  }
  g.font = fuente(16);
  return { px: 16, lineas: [texto] };
}

/** escribe líneas centradas en (cx, cy) con un «pop» (entra grande y se asienta en 6 cuadros) */
function bloque(g: G, lineas: string[], px: number, cx: number, cy: number, k: number, pinta: (l: string, x: number, y: number) => void, interl = 1.05) {
  if (k < 0) return;
  const s = 1 + 0.38 * (1 - salida(k / 6));
  g.save();
  g.globalAlpha *= clamp01((k + 1) / 3);
  g.translate(cx, cy);
  g.scale(s, s);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const h = lineas.length * px * interl;
  lineas.forEach((l, i) => pinta(l, 0, -h / 2 + px * interl * (i + 0.5)));
  g.restore();
}

/** sello de goma que cae de golpe: grande y transparente → su sitio en 4 cuadros, tinta con huecos */
function sello(g: G, txt: string, cx: number, cy: number, ancho: number, color: string, k: number, rot = -0.2) {
  if (k < 0) return;
  const s = k < 4 ? 2.3 - 1.3 * (k / 4) ** 2 : 1;
  g.save();
  g.globalAlpha *= k < 4 ? 0.35 + 0.15 * k : 0.9;
  g.translate(cx, cy);
  g.rotate(rot);
  g.scale(s, s);
  const { px, lineas } = ajustar(g, txt.toUpperCase(), ancho * 0.82, ancho * 0.42, (p) => `900 ${p}px ${SANS}`, Math.round(ancho * 0.3));
  g.font = `900 ${px}px ${SANS}`;
  const tw = Math.max(...lineas.map((l) => g.measureText(l).width));
  const w = tw + px * 0.9;
  const h = lineas.length * px * 1.02 + px * 0.6;
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = px * 0.12;
  g.strokeRect(-w / 2, -h / 2, w, h);
  g.lineWidth = px * 0.05;
  g.strokeRect(-w / 2 + px * 0.16, -h / 2 + px * 0.16, w - px * 0.32, h - px * 0.32);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lineas.forEach((l, i) => g.fillText(l, 0, -((lineas.length - 1) * px * 1.02) / 2 + i * px * 1.02 + px * 0.04));
  // huecos de tinta (siempre los mismos para ese sello)
  const r = rng(hash(txt));
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 90; i++) {
    g.globalAlpha = 0.25 + r() * 0.5;
    g.beginPath();
    g.arc((r() - 0.5) * w, (r() - 0.5) * h, 1 + r() * px * 0.05, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** raya roja de rotulador que tacha, dibujada en 6 cuadros */
function tachar(g: G, x0: number, x1: number, y: number, grosor: number, k: number) {
  if (k < 0) return;
  const u = salida(k / 6);
  g.save();
  g.strokeStyle = '#d0242c';
  g.lineCap = 'round';
  g.lineWidth = grosor;
  g.globalAlpha = 0.92;
  g.beginPath();
  g.moveTo(x0, y + grosor * 0.4);
  g.lineTo(x0 + (x1 - x0) * u, y - grosor * 0.3);
  g.stroke();
  g.restore();
}

/** paso vigente y cuadros desde que empezó (sin paso aún: -1) */
function pasoEn(ins: Inserto, f: number): { p: PasoGrafico | null; k: number; i: number } {
  let i = -1;
  ins.pasos.forEach((p, j) => {
    if (p.f <= f) i = j;
  });
  if (i < 0) return { p: null, k: -1, i };
  return { p: ins.pasos[i], k: f - ins.pasos[i].f, i };
}

/** texto vigente: el del paso actual o el último que tenía texto (un paso con solo sello o tachar lo conserva) */
function textoEn(ins: Inserto, i: number): { texto?: string; sub?: string; desde: number; color?: string } {
  for (let j = i; j >= 0; j--) {
    const p = ins.pasos[j];
    if (p.texto !== undefined) return { texto: p.texto, sub: p.sub, desde: p.f, color: p.color };
  }
  return { desde: 0 };
}
/** sello y tachado vigentes (se quedan puestos hasta el final del inserto) */
function marcas(ins: Inserto, i: number) {
  let s: PasoGrafico | undefined;
  let t: PasoGrafico | undefined;
  for (let j = 0; j <= i; j++) {
    const p = ins.pasos[j];
    if (p.texto !== undefined && j > 0) t = undefined; // un texto nuevo borra la raya anterior
    if (p.sello) s = p;
    if (p.tachar) t = p;
  }
  return { s, t };
}

// ------------------------------------------------------------------------------------------- dibujos de cada objeto

function papel(g: G, W: number, H: number, ins: Inserto, f: number) {
  const { i } = pasoEn(ins, f);
  g.fillStyle = '#f4ecd6';
  g.fillRect(0, 0, W, H);
  const v = g.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, W * 0.9);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(120,90,40,0.28)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(70,110,170,0.22)';
  for (let y = H * 0.2; y < H * 0.95; y += H * 0.045) g.fillRect(W * 0.06, y, W * 0.88, 2);
  g.fillStyle = 'rgba(200,60,60,0.35)';
  g.fillRect(W * 0.13, H * 0.03, 2.5, H * 0.94);
  if (ins.titulo) {
    const a = ajustar(g, ins.titulo.toUpperCase(), W * 0.78, H * 0.09, (p) => `700 ${p}px ${SERIF}`, 64);
    bloque(g, a.lineas, a.px, W / 2, H * 0.1, 99, (l, x, y) => {
      g.font = `700 ${a.px}px ${SERIF}`;
      g.fillStyle = '#2b2622';
      g.fillText(l, x, y);
    });
  }
  const tx = textoEn(ins, i);
  const { s, t } = marcas(ins, i);
  let ancho = 0;
  const cy = H * 0.36;
  if (tx.texto) {
    const a = ajustar(g, tx.texto, W * 0.76, H * 0.27, (p) => `italic 700 ${p}px ${SERIF2}`, 170);
    g.font = `italic 700 ${a.px}px ${SERIF2}`;
    ancho = Math.max(...a.lineas.map((l) => g.measureText(l).width));
    bloque(g, a.lineas, a.px, W / 2, cy, f - tx.desde, (l, x, y) => {
      g.font = `italic 700 ${a.px}px ${SERIF2}`;
      g.fillStyle = tx.color ?? '#1d2a5e';
      g.fillText(l, x, y);
    });
    if (t) tachar(g, W / 2 - ancho / 2 - 20, W / 2 + ancho / 2 + 20, cy, a.px * 0.16, f - t.f);
  }
  if (tx.sub) {
    const a = ajustar(g, tx.sub, W * 0.76, H * 0.12, (p) => `400 ${p}px ${SERIF}`, 54);
    bloque(g, a.lineas, a.px, W / 2, H * 0.55, f - tx.desde - 3, (l, x, y) => {
      g.font = `400 ${a.px}px ${SERIF}`;
      g.fillStyle = '#3a332c';
      g.fillText(l, x, y);
    });
  }
  // firma garabateada
  g.save();
  g.strokeStyle = 'rgba(29,42,94,0.75)';
  g.lineWidth = 4;
  g.beginPath();
  const r = rng(hash(ins.titulo ?? 'firma'));
  g.moveTo(W * 0.56, H * 0.88);
  for (let k = 0; k < 7; k++) g.quadraticCurveTo(W * (0.58 + k * 0.045), H * (0.84 + r() * 0.06), W * (0.6 + k * 0.045), H * 0.88);
  g.stroke();
  g.restore();
  if (s) sello(g, s.sello!, W * 0.56, H * 0.71, W * 0.64, s.color ?? '#c8202a', f - s.f);
}

function mapa(g: G, W: number, H: number, ins: Inserto, f: number) {
  const { i } = pasoEn(ins, f);
  const r = rng(hash(ins.titulo ?? 'mapa') + 3);
  g.fillStyle = '#e8d6a8';
  g.fillRect(0, 0, W, H);
  const v = g.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, W * 0.85);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(110,70,20,0.38)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
  // cuadrícula
  g.strokeStyle = 'rgba(120,90,50,0.18)';
  g.lineWidth = 1.5;
  for (let x = W * 0.1; x < W; x += W * 0.16) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, H);
    g.stroke();
  }
  for (let y = H * 0.1; y < H; y += W * 0.16) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  // ríos y lago
  g.strokeStyle = 'rgba(70,130,190,0.75)';
  g.lineWidth = 7;
  for (let k = 0; k < 2; k++) {
    g.beginPath();
    let x = r() * W;
    g.moveTo(x, -10);
    for (let y = 0; y < H + 40; y += H / 6) {
      const nx = x + (r() - 0.5) * W * 0.25;
      g.quadraticCurveTo(x + (r() - 0.5) * W * 0.3, y + H / 12, nx, y + H / 6);
      x = nx;
    }
    g.stroke();
  }
  g.fillStyle = 'rgba(90,150,205,0.55)';
  g.beginPath();
  g.ellipse(W * (0.15 + r() * 0.2), H * (0.7 + r() * 0.15), W * 0.1, W * 0.06, r() * 3, 0, Math.PI * 2);
  g.fill();
  // bosques
  for (let k = 0; k < 40; k++) {
    g.fillStyle = 'rgba(80,120,60,0.35)';
    g.beginPath();
    g.arc(r() * W, r() * H, 6 + r() * 10, 0, Math.PI * 2);
    g.fill();
  }
  // carreteras: dos grandes rojas que se cruzan en el centro y caminos finos
  const cx = W / 2;
  const cy = H * 0.52;
  const camino = (x0: number, y0: number, x1: number, y1: number, ancho: number, color: string) => {
    g.strokeStyle = '#3a2a1a';
    g.lineWidth = ancho + 5;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo((x0 + x1) / 2 + (r() - 0.5) * 80, (y0 + y1) / 2 + (r() - 0.5) * 80, x1, y1);
    g.stroke();
    g.strokeStyle = color;
    g.lineWidth = ancho;
    g.stroke();
  };
  for (let k = 0; k < 7; k++) camino(r() * W, r() * H, r() * W, r() * H, 4, '#f6eed8');
  camino(-20, cy + (r() - 0.5) * 200, cx, cy, 13, '#d9473a');
  camino(cx, cy, W + 20, cy + (r() - 0.5) * 200, 13, '#d9473a');
  camino(cx + (r() - 0.5) * 200, -20, cx, cy, 11, '#e8b830');
  camino(cx, cy, cx + (r() - 0.5) * 200, H + 20, 11, '#e8b830');
  // pueblos sin nombre legible (barritas grises)
  for (let k = 0; k < 9; k++) {
    const x = W * (0.1 + r() * 0.8);
    const y = H * (0.1 + r() * 0.8);
    if (Math.hypot(x - cx, y - cy) < W * 0.2) continue;
    g.fillStyle = '#2a2018';
    g.beginPath();
    g.arc(x, y, 7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(42,32,24,0.55)';
    g.fillRect(x + 12, y - 5, 40 + r() * 60, 9);
  }
  // rosa de los vientos
  g.save();
  g.translate(W * 0.84, H * 0.12);
  g.fillStyle = '#3a2a1a';
  g.beginPath();
  g.moveTo(0, -48);
  g.lineTo(12, 0);
  g.lineTo(0, 48);
  g.lineTo(-12, 0);
  g.closePath();
  g.fill();
  g.font = `700 34px ${SERIF}`;
  g.textAlign = 'center';
  g.fillText('N', 0, -58);
  g.restore();
  if (ins.titulo) {
    g.font = `700 42px ${SERIF}`;
    g.fillStyle = '#3a2a1a';
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(ins.titulo.toUpperCase(), W * 0.06, H * 0.04);
  }
  // marca del sitio: punto rojo con un anillo que late y su nombre
  const tx = textoEn(ins, i);
  const { s, t } = marcas(ins, i);
  const k0 = f - (ins.pasos[0]?.f ?? ins.a);
  if (k0 >= 0) {
    const ring = ((f % 24) / 24) * 1;
    g.strokeStyle = `rgba(210,30,40,${0.7 * (1 - ring)})`;
    g.lineWidth = 5;
    g.beginPath();
    g.arc(cx, cy, 16 + ring * 60, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#d01e28';
    g.beginPath();
    g.arc(cx, cy, 15 * (1 + 0.6 * (1 - salida(k0 / 6))), 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#2a1010';
    g.lineWidth = 4;
    g.stroke();
  }
  if (tx.texto) {
    const a = ajustar(g, tx.texto.toUpperCase(), W * 0.8, H * 0.16, (p) => `900 ${p}px ${SERIF}`, 120);
    const ly = cy - H * 0.13;
    g.font = `900 ${a.px}px ${SERIF}`;
    const ancho = Math.max(...a.lineas.map((l) => g.measureText(l).width));
    bloque(g, a.lineas, a.px, cx, ly, f - tx.desde, (l, x, y) => {
      g.font = `900 ${a.px}px ${SERIF}`;
      g.lineJoin = 'round';
      g.lineWidth = a.px * 0.16;
      g.strokeStyle = '#f4e6c0';
      g.strokeText(l, x, y);
      g.fillStyle = tx.color ?? '#1a1410';
      g.fillText(l, x, y);
    });
    if (t) tachar(g, cx - ancho / 2 - 16, cx + ancho / 2 + 16, ly, a.px * 0.18, f - t.f);
    if (tx.sub) {
      const b = ajustar(g, tx.sub, W * 0.8, H * 0.08, (p) => `italic 700 ${p}px ${SERIF2}`, 50);
      bloque(g, b.lineas, b.px, cx, cy + H * 0.1, f - tx.desde - 3, (l, x, y) => {
        g.font = `italic 700 ${b.px}px ${SERIF2}`;
        g.lineWidth = b.px * 0.18;
        g.strokeStyle = '#f4e6c0';
        g.strokeText(l, x, y);
        g.fillStyle = '#2a2018';
        g.fillText(l, x, y);
      });
    }
  }
  if (s) sello(g, s.sello!, cx, H * 0.74, W * 0.66, s.color ?? '#c8202a', f - s.f, -0.16);
}

function periodico(g: G, W: number, H: number, ins: Inserto, f: number) {
  const { i } = pasoEn(ins, f);
  const r = rng(hash(ins.titulo ?? 'diario'));
  g.fillStyle = '#ebe4d0';
  g.fillRect(0, 0, W, H);
  const v = g.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, W * 0.9);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(110,90,50,0.3)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
  const tinta = '#1b1814';
  const cab = (ins.titulo ?? 'The Daily Courier').toUpperCase();
  const a0 = ajustar(g, cab, W * 0.9, H * 0.09, (p) => `700 ${p}px ${SERIF}`, 96);
  g.font = `700 ${a0.px}px ${SERIF}`;
  g.fillStyle = tinta;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(a0.lineas[0], W / 2, H * 0.065);
  g.fillRect(W * 0.04, H * 0.115, W * 0.92, 5);
  g.fillRect(W * 0.04, H * 0.124, W * 0.92, 2);
  g.font = `400 24px ${SERIF}`;
  g.fillText('VOL. XII  ·  LATE EDITION  ·  TWO CENTS', W / 2, H * 0.143);
  g.fillRect(W * 0.04, H * 0.158, W * 0.92, 2);
  const tx = textoEn(ins, i);
  const { s, t } = marcas(ins, i);
  if (tx.texto) {
    const a = ajustar(g, tx.texto.toUpperCase(), W * 0.9, H * 0.25, (p) => `900 ${p}px ${SERIF}`, 160, 1.0);
    g.font = `900 ${a.px}px ${SERIF}`;
    const ancho = Math.max(...a.lineas.map((l) => g.measureText(l).width));
    bloque(
      g,
      a.lineas,
      a.px,
      W / 2,
      H * 0.3,
      f - tx.desde,
      (l, x, y) => {
        g.font = `900 ${a.px}px ${SERIF}`;
        g.fillStyle = tx.color ?? tinta;
        g.fillText(l, x, y);
      },
      1.0,
    );
    if (t) tachar(g, W / 2 - ancho / 2, W / 2 + ancho / 2, H * 0.3, a.px * 0.14, f - t.f);
  }
  if (tx.sub) {
    const a = ajustar(g, tx.sub, W * 0.86, H * 0.07, (p) => `italic 400 ${p}px ${SERIF}`, 46);
    bloque(g, a.lineas, a.px, W / 2, H * 0.475, f - tx.desde - 3, (l, x, y) => {
      g.font = `italic 400 ${a.px}px ${SERIF}`;
      g.fillStyle = '#2a251e';
      g.fillText(l, x, y);
    });
  }
  // foto de grabado a la izquierda y columnas de texto gris
  const fy = H * 0.53;
  g.fillStyle = '#b9b19c';
  g.fillRect(W * 0.05, fy, W * 0.42, H * 0.3);
  g.fillStyle = 'rgba(40,34,26,0.55)';
  g.beginPath();
  g.moveTo(W * 0.05, fy + H * 0.3);
  g.lineTo(W * 0.16, fy + H * 0.15);
  g.lineTo(W * 0.25, fy + H * 0.22);
  g.lineTo(W * 0.36, fy + H * 0.1);
  g.lineTo(W * 0.47, fy + H * 0.3);
  g.fill();
  g.strokeStyle = tinta;
  g.lineWidth = 3;
  g.strokeRect(W * 0.05, fy, W * 0.42, H * 0.3);
  for (const [x0, x1, y0, y1] of [
    [0.52, 0.95, 0.53, 0.95],
    [0.05, 0.47, 0.86, 0.95],
  ]) {
    for (let y = H * y0; y < H * y1; y += 13) {
      g.fillStyle = 'rgba(40,34,26,0.42)';
      g.fillRect(W * x0, y, W * (x1 - x0) * (0.82 + r() * 0.18), 6);
    }
  }
  if (s) sello(g, s.sello!, W * 0.55, H * 0.66, W * 0.7, s.color ?? '#c8202a', f - s.f, -0.18);
}

function telegrama(g: G, W: number, H: number, ins: Inserto, f: number) {
  const { i } = pasoEn(ins, f);
  g.fillStyle = '#efdfa4';
  g.fillRect(0, 0, W, H);
  const v = g.createRadialGradient(W / 2, H / 2, W * 0.2, W / 2, H / 2, W * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(120,80,20,0.3)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#2a2420';
  g.fillRect(0, H * 0.04, W, H * 0.16);
  g.font = `900 ${Math.round(H * 0.11)}px ${SERIF}`;
  g.fillStyle = '#efdfa4';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText((ins.titulo ?? 'TELEGRAM').toUpperCase(), W / 2, H * 0.12);
  const tx = textoEn(ins, i);
  const { s, t } = marcas(ins, i);
  if (tx.texto) {
    // máquina de escribir: 1,6 letras por cuadro, cada línea en su tira de papel pegada
    const a = ajustar(g, tx.texto.toUpperCase(), W * 0.84, H * 0.56, (p) => `700 ${p}px ${MAQUINA}`, 96, 1.4);
    let quedan = Math.floor((f - tx.desde) * 1.6);
    const y0 = H * 0.58 - ((a.lineas.length - 1) * a.px * 1.4) / 2;
    g.font = `700 ${a.px}px ${MAQUINA}`;
    a.lineas.forEach((l, n) => {
      const y = y0 + n * a.px * 1.4;
      const w = g.measureText(l).width;
      g.fillStyle = '#f8f2dc';
      g.fillRect(W / 2 - w / 2 - 14, y - a.px * 0.62, w + 28, a.px * 1.24);
      const vis = l.slice(0, Math.max(0, quedan));
      quedan -= l.length;
      g.fillStyle = tx.color ?? '#191512';
      g.textAlign = 'left';
      g.fillText(vis, W / 2 - w / 2, y);
      if (t) tachar(g, W / 2 - w / 2 - 10, W / 2 + w / 2 + 10, y, a.px * 0.18, f - t.f - n * 3);
    });
  }
  if (s) sello(g, s.sello!, W * 0.68, H * 0.7, W * 0.45, s.color ?? '#c8202a', f - s.f, -0.14);
}

function pantalla(g: G, W: number, H: number, ins: Inserto, f: number) {
  const { i } = pasoEn(ins, f);
  // marco de la consola
  g.fillStyle = '#20242b';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#2e333c';
  g.fillRect(W * 0.02, H * 0.015, W * 0.96, H * 0.97);
  const x0 = W * 0.07;
  const y0 = H * 0.06;
  const sw = W * 0.86;
  const sh = H * 0.8;
  const fondo = g.createRadialGradient(W / 2, y0 + sh / 2, 10, W / 2, y0 + sh / 2, sw * 0.8);
  fondo.addColorStop(0, '#16584b');
  fondo.addColorStop(1, '#041a15');
  g.fillStyle = fondo;
  g.fillRect(x0, y0, sw, sh);
  // rejilla y líneas de barrido
  g.strokeStyle = 'rgba(90,255,180,0.08)';
  g.lineWidth = 2;
  for (let x = x0; x < x0 + sw; x += sw / 8) {
    g.beginPath();
    g.moveTo(x, y0);
    g.lineTo(x, y0 + sh);
    g.stroke();
  }
  for (let y = y0; y < y0 + sh; y += sw / 8) {
    g.beginPath();
    g.moveTo(x0, y);
    g.lineTo(x0 + sw, y);
    g.stroke();
  }
  g.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = y0; y < y0 + sh; y += 5) g.fillRect(x0, y, sw, 2);
  const tx = textoEn(ins, i);
  const { s, t } = marcas(ins, i);
  const col = tx.color ?? '#6dffb0';
  const brillo = (fn: () => void) => {
    g.save();
    g.shadowColor = col;
    g.shadowBlur = 26;
    fn();
    g.restore();
    fn();
  };
  if (ins.titulo) {
    g.font = `800 38px ${MONO}`;
    g.fillStyle = col;
    g.globalAlpha = 0.75;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(ins.titulo.toUpperCase(), x0 + 26, y0 + 40);
    g.fillRect(x0 + 26, y0 + 70, sw - 52, 3);
    g.globalAlpha = 1;
  }
  const cy = y0 + sh * 0.44;
  if (tx.texto) {
    const a = ajustar(g, tx.texto.toUpperCase(), sw * 0.86, sh * 0.5, (p) => `800 ${p}px ${MONO}`, 440, 1.05);
    g.font = `800 ${a.px}px ${MONO}`;
    const ancho = Math.max(...a.lineas.map((l) => g.measureText(l).width));
    bloque(g, a.lineas, a.px, W / 2, cy, f - tx.desde, (l, x, y) =>
      brillo(() => {
        g.font = `800 ${a.px}px ${MONO}`;
        g.fillStyle = col;
        g.fillText(l, x, y);
      }),
    );
    if (t) tachar(g, W / 2 - ancho / 2, W / 2 + ancho / 2, cy, a.px * 0.14, f - t.f);
  }
  if (tx.sub) {
    const a = ajustar(g, tx.sub.toUpperCase(), sw * 0.86, sh * 0.14, (p) => `700 ${p}px ${MONO}`, 56);
    bloque(g, a.lineas, a.px, W / 2, y0 + sh * 0.76, f - tx.desde - 3, (l, x, y) =>
      brillo(() => {
        g.font = `700 ${a.px}px ${MONO}`;
        g.fillStyle = col;
        g.fillText(l, x, y);
      }),
    );
  }
  // cursor que parpadea
  if (Math.floor(f / 8) % 2 === 0) {
    g.fillStyle = col;
    g.fillRect(x0 + sw - 70, y0 + sh - 60, 34, 40);
  }
  // alerta: banda roja que parpadea
  if (s) {
    const k = f - s.f;
    if (k >= 0 && (k < 12 ? Math.floor(k / 3) % 2 === 0 : true)) {
      const a = ajustar(g, s.sello!.toUpperCase(), sw * 0.8, sh * 0.16, (p) => `900 ${p}px ${MONO}`, 120);
      const by = y0 + sh * 0.66;
      g.fillStyle = s.color ?? '#ff3b3b';
      g.save();
      g.shadowColor = s.color ?? '#ff3b3b';
      g.shadowBlur = 30;
      g.fillRect(x0 + sw * 0.05, by - a.px * 0.75, sw * 0.9, a.px * 1.5);
      g.restore();
      g.font = `900 ${a.px}px ${MONO}`;
      g.fillStyle = '#fff6f0';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(a.lineas[0], W / 2, by);
    }
  }
  // brillo del cristal y luces de la consola
  const cr = g.createLinearGradient(x0, y0, x0 + sw, y0 + sh);
  cr.addColorStop(0, 'rgba(255,255,255,0.10)');
  cr.addColorStop(0.4, 'rgba(255,255,255,0)');
  g.fillStyle = cr;
  g.fillRect(x0, y0, sw, sh);
  const leds = ['#ff4848', '#ffcc33', '#59ff8a', '#59ff8a'];
  leds.forEach((c, n) => {
    const on = (Math.floor(f / (6 + n * 3)) + n) % 3 !== 0;
    g.fillStyle = on ? c : '#3a3f46';
    g.beginPath();
    g.arc(x0 + 30 + n * 46, y0 + sh + H * 0.065, 12, 0, Math.PI * 2);
    g.fill();
  });
}

function cartel(g: G, W: number, H: number, ins: Inserto, f: number) {
  const { i } = pasoEn(ins, f);
  const r = rng(hash(ins.titulo ?? 'cartel'));
  // tablas de madera
  const n = 4;
  for (let k = 0; k < n; k++) {
    const y = (k * H) / n;
    g.fillStyle = ['#7a5434', '#6e4a2c', '#835b38', '#734f30'][k % 4];
    g.fillRect(0, y, W, H / n);
    for (let j = 0; j < 14; j++) {
      g.strokeStyle = `rgba(40,24,12,${0.12 + r() * 0.15})`;
      g.lineWidth = 2;
      g.beginPath();
      const yy = y + r() * (H / n);
      g.moveTo(0, yy);
      g.bezierCurveTo(W * 0.3, yy + (r() - 0.5) * 12, W * 0.7, yy + (r() - 0.5) * 12, W, yy + (r() - 0.5) * 8);
      g.stroke();
    }
    g.fillStyle = 'rgba(25,14,6,0.6)';
    g.fillRect(0, y, W, 4);
  }
  g.strokeStyle = '#3b2514';
  g.lineWidth = 18;
  g.strokeRect(9, 9, W - 18, H - 18);
  for (const [x, y] of [
    [34, 34],
    [W - 34, 34],
    [34, H - 34],
    [W - 34, H - 34],
  ]) {
    g.fillStyle = '#2a2a2a';
    g.beginPath();
    g.arc(x, y, 9, 0, Math.PI * 2);
    g.fill();
  }
  const tx = textoEn(ins, i);
  const { s, t } = marcas(ins, i);
  if (tx.texto) {
    const a = ajustar(g, tx.texto.toUpperCase(), W * 0.84, H * (tx.sub ? 0.5 : 0.7), (p) => `900 ${p}px ${SERIF}`, 220, 1.0);
    const cy = H * (tx.sub ? 0.4 : 0.5);
    g.font = `900 ${a.px}px ${SERIF}`;
    const ancho = Math.max(...a.lineas.map((l) => g.measureText(l).width));
    bloque(
      g,
      a.lineas,
      a.px,
      W / 2,
      cy,
      f - tx.desde,
      (l, x, y) => {
        g.font = `900 ${a.px}px ${SERIF}`;
        g.fillStyle = 'rgba(20,10,4,0.55)';
        g.fillText(l, x + 4, y + 5);
        g.fillStyle = tx.color ?? '#f6e7b8';
        g.fillText(l, x, y);
      },
      1.0,
    );
    if (t) tachar(g, W / 2 - ancho / 2, W / 2 + ancho / 2, cy, a.px * 0.14, f - t.f);
    if (tx.sub) {
      const b = ajustar(g, tx.sub.toUpperCase(), W * 0.8, H * 0.22, (p) => `700 ${p}px ${SERIF}`, 80);
      bloque(g, b.lineas, b.px, W / 2, H * 0.75, f - tx.desde - 3, (l, x, y) => {
        g.font = `700 ${b.px}px ${SERIF}`;
        g.fillStyle = '#f6e7b8';
        g.fillText(l, x, y);
      });
    }
  }
  if (s) {
    // tabla clavada en diagonal con letras rojas
    const k = f - s.f;
    if (k >= 0) {
      const u = k < 4 ? 1.8 - 0.8 * (k / 4) ** 2 : 1;
      g.save();
      g.translate(W / 2, H / 2);
      g.rotate(-0.22);
      g.scale(u, u);
      g.fillStyle = '#e9dcc0';
      g.fillRect(-W * 0.52, -H * 0.17, W * 1.04, H * 0.34);
      g.strokeStyle = '#3b2514';
      g.lineWidth = 8;
      g.strokeRect(-W * 0.52, -H * 0.17, W * 1.04, H * 0.34);
      const a = ajustar(g, s.sello!.toUpperCase(), W * 0.9, H * 0.28, (p) => `900 ${p}px ${SANS}`, 180);
      g.font = `900 ${a.px}px ${SANS}`;
      g.fillStyle = s.color ?? '#c8202a';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(a.lineas[0], 0, 4);
      g.restore();
    }
  }
}

const DIBUJO: Record<Inserto['tipo'], (g: G, W: number, H: number, ins: Inserto, f: number) => void> = { papel, mapa, periodico, telegrama, pantalla, cartel };

// ------------------------------------------------------------------------------------------- fondos

type Fondo = 'mesa' | 'consola' | 'pared';
const FONDO_DE: Record<Inserto['tipo'], Fondo> = { papel: 'mesa', mapa: 'mesa', periodico: 'mesa', telegrama: 'mesa', pantalla: 'consola', cartel: 'pared' };
/** tamaño del fondo en el mundo (m): cubre el cuadro aunque la cámara llegue de lejos, girada y de lado */
const FW = 5.2;
const FH = 8.4;
const FZ = -0.22;

function fondo(g: G, W: number, H: number, tipo: Fondo, asp: number, hora: Hora, sem: number) {
  const r = rng(sem);
  const pm = W / FW; // px por metro
  const cx = W / 2;
  const cy = H / 2;
  if (tipo === 'mesa') {
    // tablero de madera oscura en tablas verticales con veta
    const tablas = 7;
    for (let k = 0; k < tablas; k++) {
      const x = (k * W) / tablas;
      g.fillStyle = ['#5b3b24', '#53351f', '#62412a', '#573822'][k % 4];
      g.fillRect(x, 0, W / tablas + 1, H);
      for (let j = 0; j < 26; j++) {
        g.strokeStyle = `rgba(25,12,4,${0.1 + r() * 0.18})`;
        g.lineWidth = 1.5 + r() * 2;
        g.beginPath();
        const xx = x + r() * (W / tablas);
        g.moveTo(xx, 0);
        g.bezierCurveTo(xx + (r() - 0.5) * 20, H * 0.3, xx + (r() - 0.5) * 20, H * 0.7, xx + (r() - 0.5) * 14, H);
        g.stroke();
      }
      g.fillStyle = 'rgba(15,8,3,0.7)';
      g.fillRect(x, 0, 4, H);
    }
    // otros papeles, lápiz, tintero y la marca de una taza
    for (let k = 0; k < 2; k++) {
      g.save();
      g.translate(cx + (k ? 1 : -1) * pm * (0.75 + r() * 0.2), cy + (k ? -1 : 1) * pm * (0.9 + r() * 0.3));
      g.rotate((r() - 0.5) * 0.7);
      g.fillStyle = k ? '#e9dfc6' : '#ddd2b6';
      g.fillRect(-pm * 0.45, -pm * 0.6, pm * 0.9, pm * 1.2);
      g.fillStyle = 'rgba(40,30,20,0.25)';
      for (let y = -pm * 0.45; y < pm * 0.5; y += pm * 0.07) g.fillRect(-pm * 0.35, y, pm * 0.7 * (0.6 + r() * 0.4), 5);
      g.restore();
    }
    g.save();
    g.translate(cx + pm * 0.62, cy + pm * (asp / 2 + 0.25));
    g.rotate(-0.5);
    g.fillStyle = '#e8b52c';
    g.fillRect(-pm * 0.5, -pm * 0.035, pm * 0.86, pm * 0.07);
    g.fillStyle = '#e88a8a';
    g.fillRect(pm * 0.36, -pm * 0.035, pm * 0.1, pm * 0.07);
    g.fillStyle = '#d9b48a';
    g.beginPath();
    g.moveTo(-pm * 0.5, -pm * 0.035);
    g.lineTo(-pm * 0.62, 0);
    g.lineTo(-pm * 0.5, pm * 0.035);
    g.fill();
    g.restore();
    g.fillStyle = '#16181f';
    g.beginPath();
    g.arc(cx - pm * 0.75, cy - pm * (asp / 2 + 0.1), pm * 0.17, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.arc(cx - pm * 0.8, cy - pm * (asp / 2 + 0.15), pm * 0.04, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(70,40,20,0.45)';
    g.lineWidth = 7;
    g.beginPath();
    g.arc(cx + pm * 0.7, cy - pm * (asp / 2 + 0.35), pm * 0.2, 0.3, 5.6);
    g.stroke();
  } else if (tipo === 'consola') {
    g.fillStyle = '#2a2f37';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += pm * 0.7) {
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(0, y, W, 3);
      g.fillStyle = 'rgba(255,255,255,0.05)';
      g.fillRect(0, y + 3, W, 2);
    }
    for (let k = 0; k < 160; k++) {
      const x = r() * W;
      const y = r() * H;
      if (Math.abs(x - cx) < pm * 0.62 && Math.abs(y - cy) < pm * (asp / 2 + 0.1)) continue;
      const c = ['#ff4848', '#ffcc33', '#59ff8a', '#59c8ff', '#3a3f46', '#3a3f46'][Math.floor(r() * 6)];
      g.save();
      if (c !== '#3a3f46') {
        g.shadowColor = c;
        g.shadowBlur = 16;
      }
      g.fillStyle = c;
      if (r() < 0.6) {
        g.beginPath();
        g.arc(x, y, 6 + r() * 6, 0, Math.PI * 2);
        g.fill();
      } else g.fillRect(x, y, 14 + r() * 30, 8);
      g.restore();
    }
  } else {
    // pared de tablas claras
    for (let y = 0; y < H; y += pm * 0.22) {
      g.fillStyle = r() < 0.5 ? '#bfa57c' : '#b69c72';
      g.fillRect(0, y, W, pm * 0.22);
      g.fillStyle = 'rgba(50,30,15,0.45)';
      g.fillRect(0, y + pm * 0.2, W, 4);
    }
  }
  // sombra suave del objeto
  g.save();
  g.filter = 'blur(22px)';
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(cx - pm * 0.5 + 18, cy - pm * asp * 0.5 + 26, pm, pm * asp);
  g.filter = 'none';
  g.restore();
  // luz: de día pareja y cálida; de noche, el círculo de una lámpara y lo demás a oscuras
  const noche = hora === 'noche';
  const L = g.createRadialGradient(cx - pm * 0.4, cy - pm * 0.5, pm * 0.2, cx, cy, pm * (noche ? 1.6 : 2.6));
  L.addColorStop(0, noche ? 'rgba(255,190,110,0.22)' : 'rgba(255,230,170,0.12)');
  L.addColorStop(0.6, 'rgba(0,0,0,0)');
  L.addColorStop(1, noche ? 'rgba(4,6,16,0.78)' : 'rgba(10,6,4,0.45)');
  g.fillStyle = L;
  g.fillRect(0, 0, W, H);
}

// ------------------------------------------------------------------------------------------- escenario del inserto

export class EscenaInserto {
  readonly scene = new THREE.Scene();
  private hoja: THREE.Mesh;
  private matHoja = new THREE.MeshBasicMaterial({ color: '#f0f0f0' });
  private matFondo = new THREE.MeshBasicMaterial({ color: '#e6e6e6' });
  private texHoja = new Map<number, { c: HTMLCanvasElement; t: THREE.CanvasTexture }>();
  private texFondo: { c: HTMLCanvasElement; t: THREE.CanvasTexture };
  private claveHoja = '';
  private claveFondo = '';

  constructor() {
    this.scene.background = new THREE.Color('#0b0a10');
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = Math.round((1024 * FH) / FW);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    this.texFondo = { c, t };
    this.matFondo.map = t;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH), this.matFondo);
    f.position.set(0, 0, FZ);
    this.scene.add(f);
    const borde = new THREE.MeshBasicMaterial({ color: '#2a2018' });
    this.hoja = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.012), [borde, borde, borde, borde, this.matHoja, borde]);
    this.scene.add(this.hoja);
  }

  /** deja el escenario listo para el cuadro f del inserto */
  preparar(ins: Inserto, f: number, hora: Hora) {
    const asp = ASPECTO[ins.tipo];
    this.hoja.scale.set(1, asp, 1);
    const tf = FONDO_DE[ins.tipo];
    const kf = `${tf}|${asp}|${hora}|${ins.a}`;
    if (kf !== this.claveFondo) {
      this.claveFondo = kf;
      const { c, t } = this.texFondo;
      const g = c.getContext('2d')!;
      g.clearRect(0, 0, c.width, c.height);
      fondo(g, c.width, c.height, tf, asp, hora, hash(kf));
      t.needsUpdate = true;
    }
    let th = this.texHoja.get(asp);
    if (!th) {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = Math.round(1024 * asp);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      th = { c, t };
      this.texHoja.set(asp, th);
    }
    if (this.matHoja.map !== th.t) {
      this.matHoja.map = th.t;
      this.matHoja.needsUpdate = true;
    }
    // el dibujo solo se repinta cuando cambia algo (animaciones de entrada, parpadeos, máquina de escribir)
    const { i, k } = pasoEn(ins, f);
    const anim = ins.tipo === 'pantalla' || ins.tipo === 'mapa' || ins.tipo === 'telegrama' ? f : `${i}|${Math.min(k, 14)}|${f - (ins.pasos.find((p) => p.sello)?.f ?? 1e9) < 14 ? f : ''}`;
    const kh = `${ins.a}|${ins.tipo}|${anim}`;
    if (kh !== this.claveHoja) {
      this.claveHoja = kh;
      const g = th.c.getContext('2d')!;
      g.save();
      g.clearRect(0, 0, th.c.width, th.c.height);
      DIBUJO[ins.tipo](g, th.c.width, th.c.height, ins, f);
      g.restore();
      th.t.needsUpdate = true;
    }
    const luz = ins.tipo === 'pantalla' ? '#ffffff' : hora === 'noche' ? '#c9bfae' : hora === 'atardecer' ? '#eadccb' : '#f2f2f2';
    this.matHoja.color.set(luz);
    this.matFondo.color.set(hora === 'noche' ? '#9a92a8' : hora === 'atardecer' ? '#e0c8b0' : '#ececec');
  }

  dispose() {
    for (const { t } of this.texHoja.values()) t.dispose();
    this.texFondo.t.dispose();
  }
}
