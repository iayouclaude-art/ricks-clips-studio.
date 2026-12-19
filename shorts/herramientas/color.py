"""Iguala el color del vídeo mudo con la referencia (reportes_en/grade.md) antes de montar.

Mide 30 cuadros, arma una curva que lleva sus negros, medios y luces a los de la referencia de día
(Y' p5 0.19 · p50 0.575 · p95 0.895) y busca la saturación que deja el croma cerca de 34 sin pasar de
0.45 de saturación HSV. Escribe el vídeo corregido y deja las medidas de antes y después.

Uso: python herramientas/color.py out/<Comp>_mudo.mp4 out/<Comp>_mudo_color.mp4 [p50_meta]
"""
import glob, json, os, subprocess, sys, tempfile

import cv2
import numpy as np

META = {'p5': 0.19, 'p50': 0.575, 'p95': 0.895, 'croma': 34.0, 'sat_max': 0.45}


def medir(carpeta):
    filas = []
    for p in sorted(glob.glob(carpeta + '/*.png')):
        f = cv2.imread(p).astype(np.float32) / 255
        Y = 0.299 * f[..., 2] + 0.587 * f[..., 1] + 0.114 * f[..., 0]
        hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)
        lab = cv2.cvtColor(f, cv2.COLOR_BGR2LAB)
        L, C = lab[..., 0], np.hypot(lab[..., 1], lab[..., 2])
        m = (L > 40) & (L < 85)
        filas.append([np.percentile(Y, 5), np.median(Y), np.percentile(Y, 95),
                      np.median(hsv[..., 1][hsv[..., 2] > 0.15]), np.median(C[m]) if m.any() else np.nan])
    v = np.nanmedian(np.array(filas), 0)
    return dict(zip(['p5', 'p50', 'p95', 'sat', 'croma'], [round(float(x), 3) for x in v]))


def ff(*a):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *a], check=True)


# Look «vivo» que pidió el usuario (como cuando él lo mejoraba con CapCut): negros más hondos, menos niebla en los
# medios, más color y algo de nitidez. Se usa con --vivo en lugar de la curva medida contra la referencia.
VIVO = "curves=all='0/0.02 0.103/0.15 0.241/0.47 0.6/0.8 0.802/0.94 1/1',eq=saturation=1.22:contrast=1.04,unsharp=5:5:0.9:5:5:0.0"


# Medido el 19-12-2026 en un short de la referencia de 1,2 M de visitas: p5 0.15 · p50 0.40 · p95 0.84 · saturación
# 0.375. «vivo» dejaba nuestro vídeo en p50 0.82 y saturación 0.22 (pálido, lavado): el usuario lo vio «brillante».
# El motor ya saca el mundo más oscuro y saturado (LOOK en mundos/base.ts): --ref solo asienta negros y medios
# (p50 0.50; la referencia baja a 0.40 porque casi todo son interiores de noche) y nunca quita color (sat fija 1.08).
# Probado en fotos: con la búsqueda de croma de abajo la saturación bajaba a 0.8 y se veía apagado.
META_REF = {'p5': 0.12, 'p50': 0.50, 'p95': 0.90, 'croma': 0.0, 'sat_max': 9.0}
SAT_REF = 1.08


def main():
    if '--ref' in sys.argv:
        global META
        META = META_REF
        sys.argv = [a for a in sys.argv if a != '--ref']
    if '--vivo' in sys.argv:
        ent, sal = [a for a in sys.argv[1:] if a != '--vivo'][:2]
        ff('-i', ent, '-vf', VIVO, '-c:v', 'libx264', '-crf', '12', '-preset', 'medium', '-pix_fmt', 'yuv420p', sal)
        print(json.dumps({'filtro': VIVO}))
        return
    ent, sal = sys.argv[1], sys.argv[2]
    meta = dict(META)
    if len(sys.argv) > 3:
        meta['p50'] = float(sys.argv[3])
    tmp = tempfile.mkdtemp(prefix='color_')
    n = int(cv2.VideoCapture(ent).get(cv2.CAP_PROP_FRAME_COUNT))
    paso = max(1, n // 30)
    ff('-i', ent, '-vf', f"select='not(mod(n\\,{paso}))'", '-vsync', '0', f'{tmp}/f_%03d.png')
    antes = medir(tmp)
    # Curva monótona: 0 → 0.07 (sin negros aplastados), p5/p50/p95 → meta, 1 → 1.
    xs = [antes['p5'], antes['p50'], antes['p95']]
    ys = [meta['p5'], meta['p50'], meta['p95']]
    pts = [(0.0, 0.07)] + [(x, y) for x, y in zip(xs, ys) if 0.02 < x < 0.98] + [(1.0, 1.0)]
    pts = [p for i, p in enumerate(pts) if i == 0 or (p[0] > pts[i - 1][0] + 0.02 and p[1] >= pts[i - 1][1])]
    curva = ' '.join(f'{x:.3f}/{y:.3f}' for x, y in pts)
    mejor = None
    for s in ([SAT_REF] if meta is META_REF or meta == META_REF else [1.2, 1.35, 1.5, 1.6, 1.7, 1.8, 1.95, 2.1]):
        d = f'{tmp}/s{s}'
        os.makedirs(d)
        for p in sorted(glob.glob(tmp + '/f_*.png')):
            ff('-i', p, '-vf', f"curves=all='{curva}',eq=saturation={s}", f'{d}/{os.path.basename(p)}')
        m = medir(d)
        if m['sat'] > meta['sat_max'] + 0.01:
            break
        mejor = (s, m)
        if m['croma'] >= meta['croma']:
            break
    if mejor is None:
        # vídeo ya muy saturado (p. ej. mucho pasto verde): se baja la saturación hasta quedar dentro del límite
        for s in [1.1, 1.0, 0.9, 0.8, 0.7, 0.6]:
            d = f'{tmp}/b{s}'
            os.makedirs(d)
            for p in sorted(glob.glob(tmp + '/f_*.png')):
                ff('-i', p, '-vf', f"curves=all='{curva}',eq=saturation={s}", f'{d}/{os.path.basename(p)}')
            m = medir(d)
            mejor = (s, m)
            if m['sat'] <= meta['sat_max'] + 0.01:
                break
    s, despues = mejor
    filtro = f"curves=all='{curva}',eq=saturation={s}"
    ff('-i', ent, '-vf', filtro, '-c:v', 'libx264', '-crf', '12', '-preset', 'medium', '-pix_fmt', 'yuv420p', sal)
    info = {'antes': antes, 'despues': despues, 'meta': meta, 'filtro': filtro}
    with open(os.path.splitext(sal)[0] + '_color.json', 'w') as f:
        json.dump(info, f, indent=1)
    print(json.dumps(info, indent=1))


if __name__ == '__main__':
    main()
