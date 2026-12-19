# Banda sonora de "The Man Who Sold the Eiffel Tower" (paso 8 de la skill, opción A: todo sintetizado y original).
# Usa el kit de la skill (dsp.py, instruments.py, sfx_gen.py). Música: swing sigiloso de estafador en re menor,
# 112 bpm (contrabajo pizzicato caminando, escobillas, vibráfono), con secciones que siguen las tomas:
#   gancho y París | salón (entra el pad) | ALTO TOTAL en «Wait… what?» | pulso tenso | giro | huida al tren |
#   alivio | golpe de «Unluckily» | final lento en la celda con acorde en «salesman».
# Efectos: whoosh en cada movimiento fuerte de cámara y destello, impacto en cada cifra, ambiente por lugar,
# pasos, tren de vapor con silbato, gotas en la celda. Mezcla: voz al frente (solo ganancia), música -11 LU y
# efectos -12 LU bajo la voz, la música baja 3 dB mientras se habla; master a -14 LUFS y pico real <= -1 dBTP.
# Uso: python banda_lustig.py <carpeta del video> <salida.wav>
import json
import os
import sys

import numpy as np
from scipy import ndimage, signal

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dsp import (SR, ns, rng, pan, place, fades, dbg, st, lp, hp, bp, colored, make_ir, convolve_st,  # noqa: E402
                 integrated, true_peak, read_wav, write_wav)
import instruments as I  # noqa: E402
import sfx_gen as G  # noqa: E402

DIR = sys.argv[1]
OUT = sys.argv[2]
P = json.load(open(os.path.join(DIR, 'proyecto.json')))
FPS = P['fps']
DUR = P['total'] / FPS
N = ns(DUR)
TOMAS = {t['id']: t for t in P['tomas']}
PAL = json.load(open(os.path.join(DIR, 'palabras.json')))
F = I.m2f
R = rng(1925)


def r_():
    return rng(int(R.integers(1 << 30)))


def ta(tid):
    return TOMAS[tid]['a'] / FPS


def tb(tid):
    return TOMAS[tid]['b'] / FPS


def palabra(w, desde=0.0):
    for p in PAL:
        if p['t0'] >= desde and p['w'].lower().strip('.,?!…"').startswith(w):
            return p['t0']
    raise KeyError(w)


# ============================================================ música
BPM = 112
Q = 60 / BPM
BAR = 4 * Q
SW = 2 / 3  # corchea con swing
PROG = ['Dm', 'Bb7', 'Gm', 'A7']
BAJO = {'Dm': [38, 41, 45, 47], 'Bb7': [46, 50, 53, 44], 'Gm': [43, 46, 50, 44], 'A7': [45, 49, 52, 39]}
PADC = {'Dm': [62, 65, 69], 'Bb7': [58, 62, 65, 68], 'Gm': [55, 58, 62, 67], 'A7': [57, 61, 64, 67], 'D': [62, 66, 69]}
# motivo sigiloso del vibráfono, 4 compases: (compás, tiempo, duración en negras, midi)
MOTIVO = [(0, .5, .5, 74), (0, 1, .5, 77), (0, 1.5, .5, 79), (0, 2, .5, 80), (0, 2.5, 1, 81),
          (1, .5, .5, 81), (1, 1, .5, 80), (1, 1.5, .5, 79), (1, 2, 1, 77), (1, 3, 1, 74),
          (2, .5, .5, 74), (2, 1, .5, 77), (2, 1.5, .5, 79), (2, 2, .5, 80), (2, 2.5, .5, 81), (2, 3, .5, 84), (2, 3.5, .5, 82),
          (3, 0, 1.5, 81), (3, 2, .5, 76), (3, 2.5, .5, 73), (3, 3, 1, 74)]


class Pista:
    def __init__(self):
        self.capas = {}

    def capa(self, nombre):
        if nombre not in self.capas:
            self.capas[nombre] = np.zeros((2, N))
        return self.capas[nombre]

    def add(self, nombre, x, t, p=0.0, g=1.0):
        if t >= DUR:
            return
        place(self.capa(nombre), pan(x, p) if np.ndim(x) == 1 else x, t, g)


M = Pista()


def sw(beat):
    fl = np.floor(beat)
    return fl + (SW if abs(beat - fl - 0.5) < 1e-6 else beat - fl)


def bloque(t0, t1, capas, vel=1.0, motivo_desde=0, ocho=False):
    """compases desde t0 hasta t1 con las capas pedidas; las notas que pasan de t1 se cortan con un fade corto"""
    k = 0
    t = t0
    while t < t1 - 0.05:
        ch = PROG[k % 4]
        if 'bajo' in capas:
            for b, m in enumerate(BAJO[ch]):
                tt_ = t + b * Q
                if tt_ < t1:
                    M.add('bajo', I.pluck(F(m), 0.85 * vel, r_(), dur=0.75, bright=0.3), tt_, -0.05)
                if ocho and tt_ + SW * Q < t1:
                    M.add('bajo', I.pluck(F(m + 12), 0.45 * vel, r_(), dur=0.3, bright=0.4), tt_ + SW * Q, -0.05)
        if 'escobilla' in capas:
            for b in range(4):
                tt_ = t + b * Q
                if tt_ >= t1:
                    break
                if b in (0, 2):
                    M.add('bat', I.brush(0.5 * vel, r_(), dur=Q * 1.6, swish=True), tt_, -0.25)
                else:
                    M.add('bat', I.brush(0.85 * vel, r_()), tt_, 0.2)
                    if tt_ + SW * Q < t1:
                        M.add('bat', I.brush(0.45 * vel, r_()), tt_ + SW * Q, 0.25)
        if 'pad' in capas:
            M.add('pad', I.pad([F(m) for m in PADC[ch]], min(BAR, t1 - t), 0.5 * vel, r_(), att=0.35, rel=0.5, warm=1100), t)
        if 'vib' in capas:
            for (c, beat, d, m) in MOTIVO:
                if c != (k + motivo_desde) % 4:
                    continue
                tt_ = t + sw(beat) * Q
                if tt_ < t1:
                    M.add('vib', I.vibes(F(m), 0.6 * vel, r_(), dur=1.4, damp=d * Q * 1.05), tt_, 0.3)
        k += 1
        t += BAR
    return t


# --- secciones (siguen las tomas)
T_WAIT = ta('t8')                       # alto total en «Wait… what?»
T_LUSTIG2 = palabra('lustig', T_WAIT)   # vuelve un pulso tenso en «Lustig suddenly confesses…»
bloque(0.0, ta('t4'), {'bajo', 'escobilla', 'vib'})
M.add('plato', I.cymbal(0.35, r_(), dur=1.6, bright=0.8), ta('t2') - 0.02, 0.4)      # destello a París
bloque(ta('t4'), T_WAIT, {'bajo', 'escobilla', 'vib', 'pad'}, motivo_desde=2)
M.add('glock', I.glock(F(86), 0.55, r_()), ta('t6') + 0.12, 0.3)                       # corazón de Poisson
M.add('glock', I.glock(F(93), 0.45, r_()), ta('t6') + 0.12 + Q / 2, 0.3)
# pulso tenso: contrabajo en corcheas sobre re, pad grave
t = T_LUSTIG2
while t < ta('t9') - 0.1:
    M.add('bajo', I.pluck(F(38), 0.7, r_(), dur=0.28, bright=0.2), t, -0.05)
    t += Q / 2
M.add('pad', I.pad([F(50), F(57), F(62)], ta('t9') - T_LUSTIG2, 0.35, r_(), att=0.8, rel=0.3, warm=600), T_LUSTIG2)
# giro: «Here's the thing» — ligero, sin pad
bloque(ta('t9'), ta('t11'), {'bajo', 'escobilla', 'vib'}, vel=0.85)
# huida: corcheas en el bajo + redoble que crece hasta el tren
bloque(ta('t11'), ta('t13'), {'bajo', 'escobilla'}, vel=1.0, ocho=True)
for tt_, v in I.snare_roll(ta('t11') + 0.4, ta('t13') - 0.05, 0.12, 0.6, r_()):
    M.add('bat', I.snare(v, r_(), dur=0.14, buzz=True), tt_, 0.05)
M.add('plato', I.cymbal(0.55, r_(), dur=2.0), ta('t13') - 0.01, -0.3)
for m in (50, 57, 62, 65):
    M.add('vib', I.vibes(F(m + 12), 0.5, r_(), dur=2.2), ta('t13') + 0.004 * (m - 50), 0.2)
# alivio: vibráfono suave y pad
bloque(ta('t13') + 0.6, ta('t14'), {'vib', 'pad'}, vel=0.7)
# «Unluckily»: la música se va; golpe en el impacto
T_GOLPE = TOMAS['t14']['golpes'][0] / FPS  # cuadro del golpe que puso el plan
M.add('stab', I.brass(F(38), 0.5, 0.9, r_(), 'stab'), T_GOLPE, -0.1)
M.add('stab', I.brass(F(45), 0.5, 0.8, r_(), 'stab'), T_GOLPE + 0.004, 0.1)
M.add('tim', I.timpani(F(38), 0.9, r_()), T_GOLPE, 0.0)
M.add('plato', I.cymbal(0.6, r_(), dur=2.0), T_GOLPE, 0.2)
# final lento en la celda: Dm - Gm - A7 (pad + vibráfono) y acorde de re menor con glock en «salesman»
T_FIN = palabra('vendedor') if any(p['w'].lower().startswith('vendedor') for p in PAL) else palabra('salesman')
ts = ta('t15')
for ch, d in (('Dm', 1.4), ('Gm', 1.4), ('A7', T_FIN - ts - 2.8)):
    M.add('pad', I.pad([F(m - 12) for m in PADC[ch]] + [F(PADC[ch][0])], d, 0.45, r_(), att=0.5, rel=0.4, warm=800), ts)
    M.add('vib', I.vibes(F(PADC[ch][-1] + 12), 0.4, r_(), dur=1.8), ts + 0.05, 0.3)
    ts += d
M.add('pad', I.pad([F(50), F(57), F(62), F(65), F(69)], DUR - T_FIN, 0.55, r_(), att=0.05, rel=0.3, warm=1200), T_FIN)
for m in (74, 77, 81, 86):
    M.add('glock', I.glock(F(m), 0.5, r_(), dur=2.0), T_FIN + 0.006 * (m - 74), 0.25)
M.add('bajo', I.pluck(F(38), 0.9, r_(), dur=1.5, bright=0.3), T_FIN, -0.05)


def mezcla_musica():
    sala = make_ir(1.1, 7, hf=0.6)
    envio = {'bajo': 0.08, 'bat': 0.12, 'pad': 0.25, 'vib': 0.3, 'glock': 0.3, 'plato': 0.2, 'stab': 0.2, 'tim': 0.15}
    nivel = {'bajo': 1.0, 'bat': 0.55, 'pad': 0.5, 'vib': 0.6, 'glock': 0.45, 'plato': 0.4, 'stab': 0.6, 'tim': 0.8}
    seco = np.zeros((2, N))
    hum = np.zeros((2, N))
    for k, x in M.capas.items():
        seco += x * nivel[k]
        hum += x * nivel[k] * envio[k]
    seco += convolve_st(hum, sala)[:, :N] * 0.6
    # alto total en «Wait… what?»: silencio limpio hasta «Lustig»
    g = np.ones(N)
    a, b = ns(T_WAIT - 0.03), ns(T_LUSTIG2 - 0.02)
    g[a:b] = 0.0
    g[a - ns(0.03):a] = np.linspace(1, 0, ns(0.03))
    # «Unluckily»: fuera la música (menos el golpe) hasta la celda
    a2, b2 = ns(ta('t14') - 0.05), ns(ta('t15'))
    seco2 = seco.copy()
    seco2[:, a2:b2] = 0.0
    for k in ('stab', 'tim', 'plato'):
        seco2[:, a2:b2] += M.capas.get(k, np.zeros((2, N)))[:, a2:b2] * nivel[k]
    return seco2 * g[None, :]


# ============================================================ efectos
S = np.zeros((2, N))
AMB = np.zeros((2, N))


def sfx(x, t, p=0.0, g=1.0):
    if t < DUR:
        place(S, pan(x, p) if np.ndim(x) == 1 else x, t, g)


def impacto(t, g=1.0):
    r = r_()
    d = 0.9
    n = ns(d)
    tt_ = np.arange(n) / SR
    thump = lp(r.standard_normal(n), 180, 2) * np.exp(-tt_ / 0.09) * 1.4
    boom = np.sin(2 * np.pi * 52 * tt_ * (1 - 0.15 * tt_)) * np.exp(-tt_ / 0.25)
    crack = bp(r.standard_normal(n), 800, 5000, 1) * np.exp(-tt_ / 0.012) * 0.5
    sfx(fades(thump + boom + crack, 0.0005, 0.1), t - 0.01, 0.0, g)


def whoosh(t_pico, g=1.0, lento=False):
    d = 0.9 if lento else 0.55
    pk = 0.55 if lento else 0.3
    x = G.whoosh(d, r_(), peak=pk, f_lo=250 if lento else 400, f_hi=1500 if lento else 2600, tail=0.22)
    sfx(np.stack([x, np.roll(x, 90)]), t_pico - pk, 0.0, g)


# whoosh en cada destello y en cada arranque fuerte de cámara (curva 'salida'), whoosh lento en los fundidos
for t in P['tomas']:
    if t.get('entrada') in ('destello', 'corte'):
        whoosh(t['a'] / FPS, 1.0)
    elif t.get('entrada', 'fundido') == 'fundido' and t['a'] > 0:
        whoosh(t['a'] / FPS + 0.05, 0.5, lento=True)
    k = t['camara']
    for i in range(1, len(k)):
        if k[i].get('curva') == 'salida':
            whoosh(k[i - 1]['f'] / FPS + 0.3, 0.8)
# whoosh en cada zoom grande de toma (arranca rápido: el pico cae a los ~6 cuadros)
for t in P['tomas']:
    if t.get('zoom'):
        whoosh(t['a'] / FPS + 0.4, 0.85)
# whoosh corto en cada zoom de golpe sobre una palabra
for t in P['tomas']:
    for z in t.get('zooms', []):
        whoosh(z['f'] / FPS + 0.18, 0.7)
# impacto en cada cifra y en cada golpe
for t in P['tomas']:
    if t.get('cifra'):
        impacto(t['cifra']['f'] / FPS + 0.03, 0.9)
impacto(T_GOLPE, 1.1)
# foco de la idea: un «ding» limpio de glock (nada de pops de burbuja)
for t in P['tomas']:
    for a in t['actores']:
        if a.get('globo') == 'idea' and a.get('globoF') is not None:
            sfx(I.glock(F(88), 0.5, r_(), dur=1.2), a['globoF'] / FPS + 0.08, 0.2, 0.35)
            sfx(I.glock(F(95), 0.4, r_(), dur=1.2), a['globoF'] / FPS + 0.16, 0.2, 0.3)


# pasos (tacones sobre piedra): caminan en t4, corre Lustig en t12, corre el policía en t14
def pasos(t0, t1, paso, g, p):
    t = t0
    while t < t1:
        x = G.boot(r_(), 0.8)
        x = hp(x, 140)
        sfx(x, t, p, g * R.uniform(0.85, 1.05))
        t += paso * R.uniform(0.95, 1.05)


pasos(ta('t4') + 0.1, tb('t4'), 0.5, 0.18, -0.3)
pasos(ta('t4') + 0.35, tb('t4'), 0.52, 0.15, 0.2)
pasos(ta('t12') + 0.05, tb('t12'), 0.27, 0.22, 0.0)
pasos(ta('t14') + 0.05, T_GOLPE, 0.26, 0.2, -0.4)


# tren de vapor: resoplidos y silbato
def silbato(t, d=1.3):
    n = ns(d)
    tt_ = np.arange(n) / SR
    env = np.clip(tt_ / 0.08, 0, 1) * np.clip((d - tt_) / 0.25, 0, 1)
    y = sum(np.sin(2 * np.pi * f * tt_ * (1 + 0.004 * np.sin(2 * np.pi * 5 * tt_))) * a for f, a in ((523, 1), (659, .8), (784, .6)))
    y = y * env * 0.4 + bp(rng(3).standard_normal(n), 400, 3000, 1) * env * 0.25
    sfx(y, t, 0.5, 0.35)


t = ta('t12')
while t < tb('t12'):
    n = ns(0.22)
    tt_ = np.arange(n) / SR
    chuff = lp(colored(n, r_(), 0.3), 1400) * np.exp(-tt_ / 0.06)
    sfx(chuff, t, 0.6, 0.4)
    t += 0.36
silbato(ta('t12') + 0.35)


# ambientes por lugar (camas suaves): calle de día con murmullo lejano, salón con charla de fiesta,
# calle de noche con viento, estación con vapor, celda con gotas
def cama(t0, t1, kind):
    d = t1 - t0
    n = ns(d)
    r = r_()
    if kind in ('calle', 'salon'):
        y = np.zeros((2, n))
        for k in range(5 if kind == 'calle' else 4):
            b = G.babble(d, r_(), r.uniform(95, 210), r.uniform(0.9, 1.15), r.uniform(3.6, 4.6), 0.7, fmax=3000)
            y += pan(lp(b, 2400), r.uniform(-0.8, 0.8)) * r.uniform(0.25, 0.5)
        y += st(lp(colored(n, r, 0.8), 500)) * 0.15
    elif kind == 'noche':
        w = lp(colored(n, r, 1.0), 700) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.15 * np.arange(n) / SR))
        y = np.stack([w, np.roll(w, 400)]) * 0.5
    elif kind == 'estacion':
        h = hp(colored(n, r, 0.2), 2500) * 0.25 + lp(colored(n, r, 1.0), 300) * 0.5
        y = np.stack([h, np.roll(h, 300)])
    else:  # celda
        y = st(lp(colored(n, r, 1.0), 250)) * 0.3
        t = 0.4
        while t < d - 0.3:
            m = ns(0.12)
            tm = np.arange(m) / SR
            gota = np.sin(2 * np.pi * (1400 - 2500 * tm) * tm) * np.exp(-tm / 0.025)
            place(y, pan(gota, 0.4), t, 0.5)
            t += r.uniform(1.1, 1.7)
    edge = ns(0.25)
    env = np.ones(n)
    env[:edge] = np.linspace(0, 1, edge)
    env[-edge:] = np.linspace(1, 0, edge)
    place(AMB, y * env[None, :], t0)


LUGAR_CAMA = {'paris': lambda t: 'noche' if t['hora'] == 'noche' else 'calle', 'salon': lambda t: 'salon',
              'estacion': lambda t: 'estacion', 'carcel': lambda t: 'celda'}
grupos = []
for t in P['tomas']:
    k = LUGAR_CAMA[t['lugar']](t)
    if grupos and grupos[-1][2] == k and abs(grupos[-1][1] - t['a'] / FPS) < 0.02:
        grupos[-1][1] = t['b'] / FPS
    else:
        grupos.append([t['a'] / FPS, t['b'] / FPS, k])
for a, b, k in grupos:
    cama(a, b, k)

# ============================================================ mezcla
x, sr = read_wav(os.path.join(DIR, 'voz.wav'))
assert sr == SR, sr
v = x[0] if x.shape[0] == 1 else x.mean(0)
voz = np.zeros(N)
voz[:min(N, len(v))] = v[:N]
VOZ = st(voz)
Lv = integrated(VOZ)

mus = mezcla_musica()
# la música baja 3 dB mientras se habla (llave = palabras.json)
ctrl = 1000
nc = int(DUR * ctrl) + 2
va = np.zeros(nc)
for p in PAL:
    va[max(0, int((p['t0'] - 0.08) * ctrl)):int((p['t1'] + 0.12) * ctrl)] = 1
env = np.zeros(nc)
e = 0.0
ka, kr = 1 - np.exp(-1 / (0.07 * ctrl)), 1 - np.exp(-1 / (0.45 * ctrl))
for i in range(nc):
    e += (va[i] - e) * (ka if va[i] > e else kr)
    env[i] = e
duck = dbg(np.interp(np.arange(N) / SR, np.arange(nc) / ctrl, -3.0 * env))
mus = mus * duck[None, :]
mus *= dbg(Lv - 10.0 - integrated(mus))
amb = AMB * dbg(Lv - 20.0 - integrated(AMB))
efx = S * dbg(Lv - 10.0 - integrated(S))
efx += amb
mix0 = VOZ + mus + efx
c = dbg(-1.2)


def limitar(x):
    up = np.abs(signal.resample_poly(x, 4, 1, axis=-1)).max(0)
    pk = np.pad(up, (0, max(0, 4 * N - len(up))))[:4 * N].reshape(N, 4).max(1)
    gr = np.minimum(1.0, c / np.maximum(pk, 1e-12))
    gr = ndimage.minimum_filter1d(gr, 2 * ns(0.003) + 1)
    gr = ndimage.uniform_filter1d(gr, 2 * ns(0.003) + 1)
    gr = np.minimum(gr, ndimage.minimum_filter1d(gr, ns(0.08)))  # soltar despacio
    return x * gr[None, :]


# master: -14 LUFS integrado, limitador con detección 4x para pico real <= -1 dBTP (se repite hasta clavar el nivel)
gan = -14.0 - integrated(mix0)
for _ in range(5):
    mix = limitar(mix0 * dbg(gan))
    err = -14.0 - integrated(mix)
    if abs(err) < 0.05:
        break
    gan += err
mix[:, -ns(0.15):] *= np.linspace(1, 0, ns(0.15))[None, :]
write_wav(OUT, mix, 24)
base = os.path.splitext(OUT)[0]
for nombre, s in (('voz', VOZ), ('musica', mus), ('efectos', efx)):
    write_wav(f'{base}_{nombre}.wav', s * dbg(gan), 24)
print(f'voz {integrated(VOZ):.1f} | música {integrated(mus):.1f} | efectos {integrated(S * dbg(Lv - 10.0 - integrated(S))):.1f} | '
      f'ambiente {integrated(amb):.1f} LUFS (antes del master)')
print(f'mezcla {integrated(mix):.2f} LUFS, pico real {true_peak(mix):.2f} dBTP, {N / SR:.3f} s')
