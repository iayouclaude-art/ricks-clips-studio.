# Banda sonora de "Why Coins Have Ridges" (paso 8 de la skill, opción A: todo sintetizado y original).
# Música: danza original de época en la menor, 3/4 a 132 bpm: clavecín, bajo pulsado, melodía y caja de música.
# Sigue la historia:
#   gancho (pizzicato de ladrón, golpe en «crime», trompas en «Newton») | Londres, 1690s (danza) | el limador
#   (pizzicato de puntillas, lima, monedas, campanita en «silver») | «almost half» (golpe y colchón tenso) | monedas
#   nuevas (danza orgullosa, prensa de acuñar, golpe en «give you away») | «Luckily» (caja de música) | «Unluckily…
#   it's Isaac Newton» (silencio, golpe grave, dron y timbales; taberna; mazo en «convicted») | la pizza (danza
#   juguetona, mordisco, gemido del perro) | remate en mayor con acorde final en «apart».
# Mezcla como banda_turco.py: voz al frente, música y efectos -10 LU bajo la voz, la música queda 6 dB y los
# efectos 4 dB bajo la voz mientras se habla; master -14 LUFS, pico <= -1 dBTP.
# Uso: python banda_monedas.py <carpeta del video> <salida.wav>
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
R = rng(1696)


def r_():
    return rng(int(R.integers(1 << 30)))


def ta(tid):
    return TOMAS[tid]['a'] / FPS


def tb(tid):
    return TOMAS[tid]['b'] / FPS


def limpia(w):
    return w.lower().strip('.,?!…:"\'')


def palabra(w, desde=0.0):
    for p in PAL:
        if p['t0'] >= desde and limpia(p['w']).startswith(w):
            return p['t0']
    raise KeyError(w)


def fin_palabra(w, desde=0.0):
    for p in PAL:
        if p['t0'] >= desde and limpia(p['w']).startswith(w):
            return p['t1']
    raise KeyError(w)


# ============================================================ música
BPM = 132
Q = 60 / BPM
BAR = 3 * Q
PROG = ['Am', 'Dm', 'E', 'Am']
BAJO = {'Am': 45, 'Dm': 38, 'E': 40, 'A': 45}
ACORDE = {'Am': (64, 69, 72), 'Dm': (62, 65, 69), 'E': (64, 68, 71), 'A': (64, 69, 73)}
# melodía original de la danza, 4 compases de 3/4: (compás, tiempo, duración en negras, midi)
MELODIA = [(0, 0, 1, 76), (0, 1, 1, 81), (0, 2, .5, 79), (0, 2.5, .5, 77),
           (1, 0, 1.5, 77), (1, 1.5, .5, 76), (1, 2, 1, 74),
           (2, 0, 1, 71), (2, 1, 1, 74), (2, 2, 1, 80),
           (3, 0, 2, 81), (3, 2, .5, 76), (3, 2.5, .5, 77)]


class Pista:
    def __init__(self):
        self.capas = {}

    def capa(self, nombre):
        if nombre not in self.capas:
            self.capas[nombre] = np.zeros((2, N))
        return self.capas[nombre]

    def add(self, nombre, x, t, p=0.0, g=1.0):
        if t >= DUR or t < 0:
            return
        place(self.capa(nombre), pan(x, p) if np.ndim(x) == 1 else x, t, g)


M = Pista()


def clave(f, vel, dur=0.7):
    """clavecín: cuerda pulsada muy brillante y corta"""
    return I.pluck(f, vel, r_(), dur=dur, bright=0.9, pos=0.08)


def minueto(t0, t1, capas, vel=1.0, desde=0):
    k = desde
    t = t0
    while t < t1 - 0.05:
        ch = PROG[k % 4]
        if 'bajo' in capas:
            M.add('bajo', I.pluck(F(BAJO[ch]), 0.7 * vel, r_(), dur=0.9, bright=0.35), t, -0.1)
        if 'clave' in capas:
            for b in (1, 2):
                if t + b * Q < t1:
                    for i, m in enumerate(ACORDE[ch]):
                        M.add('clave', clave(F(m), 0.32 * vel), t + b * Q + i * 0.012, -0.35 + 0.3 * i)
        for nombre in ('melodia', 'cajita'):
            if nombre not in capas:
                continue
            for (c, beat, d, m) in MELODIA:
                if c != k % 4:
                    continue
                tn = t + beat * Q
                if tn < t1:
                    if nombre == 'melodia':
                        M.add('melodia', clave(F(m + 12), 0.5 * vel, dur=max(0.4, d * Q * 1.2)), tn, 0.15)
                    else:
                        M.add('cajita', I.musicbox(F(m + 12), 0.5 * vel, r_(), dur=1.2), tn, 0.2)
        k += 1
        t += BAR
    return t


def sigilo(t0, t1, vel=0.8):
    """pizzicato grave de puntillas (re menor cromático)"""
    notas = [45, 48, 47, 46, 45, 52, 51, 50]
    t = t0
    k = 0
    while t < t1 - 0.05:
        M.add('bajo', I.pluck(F(notas[k % 8]), 0.75 * vel, r_(), dur=0.35, bright=0.5), t, -0.15 if k % 2 else 0.15)
        t += Q / 2 if k % 4 != 3 else Q
        k += 1


def golpe(t, m=(38, 45), vel=0.8):
    for i, n in enumerate(m):
        M.add('stab', I.brass(F(n), 0.6, vel - 0.1 * i, r_(), 'stab', fall=-2), t + i * 0.004, -0.1 + 0.2 * i)
    M.add('tim', I.timpani(F(45), vel + 0.1, r_()), t, 0.0)


def fanfarria(t, vel=0.45, final=False):
    notas = ((0, 0.16, (57, 64)), (0.2, 0.16, (61, 64)), (0.4, 0.75 if not final else 2.4, (57, 61, 64, 69)))
    for dt, d, acorde in notas:
        for i, m in enumerate(acorde):
            M.add('trompas', I.brass(F(m), d, vel, r_(), 'horn'), t + dt + i * 0.004, -0.3 + 0.2 * i)


T_CRIME = palabra('crime')
T_NEWTON1 = palabra('newton')
T_HUNTED = palabra('hunted')
T_SILVER1 = palabra('silver')
T_SHAVING = palabra('shaving')
T_COIN = palabra('coin', ta('t5'))
T_THOUSAND = palabra('thousand')
T_BAR = palabra('bar', T_THOUSAND)
T_SILVER2 = palabra('silver', T_BAR)
T_HALF = palabra('half')
T_MAKES = palabra('makes')
T_RIDGES1 = palabra('ridges', ta('t7'))
T_SHAVE = palabra('shave')
T_AWAY = palabra('away')
T_LUCK = palabra('luckily')
T_UNLUCK = palabra('unluckily')
T_NEWTON2 = palabra('newton', T_UNLUCK)
T_28 = palabra('twenty')
T_CONVICTED = palabra('convicted')
T_HERES = palabra("here's")
T_BITE = palabra('bite')
T_NOTICES2 = palabra('notices', T_BITE)
T_TODAY = palabra('today')
T_COINS3 = palabra('coins', T_TODAY)
T_RIDGES3 = palabra('ridges', T_TODAY)
T_APART = palabra('apart')

# gancho: colchón tenso con pizzicato de ladrón, golpe en «crime», trompas en «Newton» y golpe en «hunted»
M.add('pad', I.pad([F(45), F(52), F(57)], ta('t3') + 0.2, 0.35, r_(), att=0.05, rel=0.3, warm=500), 0.0)
sigilo(0.05, T_CRIME - 0.1)
golpe(T_CRIME - 0.02, (33, 39), 0.75)
for i, m in enumerate((57, 64)):
    M.add('trompas', I.brass(F(m), 0.5, 0.5, r_(), 'horn'), T_NEWTON1 - 0.05 + i * 0.004, -0.2 + 0.4 * i)
golpe(T_HUNTED - 0.02, (45, 52), 0.7)
# Londres, 1690s: la danza de época
minueto(ta('t3'), ta('t4'), {'bajo', 'clave', 'melodia'}, vel=0.85)
# el limador: pizzicato de puntillas; campanita en «silver»
sigilo(ta('t4') + 0.05, ta('t6') - 0.05, vel=0.8)
M.add('cajita', I.glock(F(88), 0.6, r_(), dur=1.4), T_SILVER2, 0.2)
M.add('cajita', I.glock(F(93), 0.5, r_(), dur=1.4), T_SILVER2 + 0.09, 0.2)
# «almost half their silver»: golpe y colchón disonante
golpe(T_HALF - 0.02, (33, 39), 0.85)
M.add('pad', I.pad([F(45), F(51), F(56)], ta('t7') - T_HALF, 0.35, r_(), att=0.3, rel=0.3, warm=450), T_HALF + 0.1)
# monedas nuevas: la danza orgullosa; golpe en «give you away»
minueto(ta('t7'), T_AWAY - 0.1, {'bajo', 'clave', 'melodia'}, vel=0.85)
golpe(T_AWAY - 0.02, (45, 52), 0.7)
# «Luckily… a scientist»: caja de música
minueto(T_LUCK - 0.05, T_UNLUCK - 0.1, {'cajita'}, vel=0.8)
# «Unluckily… it's Isaac Newton»: silencio, golpe grave, dron y timbales; mazo en «convicted»
golpe(T_NEWTON2 - 0.02, (21, 28), 0.85)
M.add('pad', I.pad([F(45), F(52), F(60)], ta('t10') - T_NEWTON2, 0.4, r_(), att=0.6, rel=0.4, warm=450,
                   trem=lambda t: 1 + 0.12 * np.sin(2 * np.pi * 1.2 * t)), T_NEWTON2 + 0.1)
for b in range(int((ta('t10') - T_NEWTON2 - 0.6) / 0.9)):
    M.add('tim', I.timpani(F(45), 0.25, r_(), dur=0.8), T_NEWTON2 + 0.6 + b * 0.9, 0.0)
golpe(T_CONVICTED - 0.02, (33, 40), 0.7)
# la pizza: la danza juguetona con caja de música
minueto(T_HERES - 0.05, ta('t11'), {'bajo', 'clave', 'cajita'}, vel=0.75)
M.add('stab', I.brass(F(57), 0.25, 0.45, r_(), 'stab'), T_BITE, 0.1)
# remate: colchón en la mayor y acorde final en «apart»
M.add('pad', I.pad([F(45), F(57), F(61), F(64)], T_APART - ta('t11') + 0.8, 0.3, r_(), att=0.6, rel=0.5, warm=600), ta('t11'))
minueto(ta('t11') + 0.1, T_APART - 0.5, {'cajita'}, vel=0.6, desde=0)
fanfarria(T_APART - 0.42, 0.45, final=True)
M.add('cajita', I.glock(F(81), 0.6, r_(), dur=2.0), T_APART, 0.2)
M.add('cajita', I.glock(F(85), 0.5, r_(), dur=2.0), T_APART + 0.12, 0.2)
M.add('cajita', I.glock(F(88), 0.5, r_(), dur=2.0), T_APART + 0.24, 0.2)


def mezcla_musica():
    sala = make_ir(1.4, 7, hf=0.6)
    envio = {'bajo': 0.15, 'clave': 0.3, 'melodia': 0.3, 'cajita': 0.45, 'stab': 0.2, 'tim': 0.15, 'pad': 0.3, 'trompas': 0.25}
    nivel = {'bajo': 0.55, 'clave': 0.45, 'melodia': 0.6, 'cajita': 0.55, 'stab': 0.4, 'tim': 0.5, 'pad': 0.45, 'trompas': 0.45}
    seco = np.zeros((2, N))
    hum = np.zeros((2, N))
    for k, x in M.capas.items():
        seco += x * nivel[k]
        hum += x * nivel[k] * envio[k]
    seco += convolve_st(hum, sala)[:, :N] * 0.6
    out = seco
    golpes = sum(M.capas.get(k, np.zeros((2, N))) * nivel[k] for k in ('stab', 'tim'))
    # silencio: en «Unluckily…» hasta «Newton»
    for t0, t1, con_golpe in ((T_UNLUCK - 0.05, T_NEWTON2 - 0.02, False),):
        a, b = ns(t0), ns(t1)
        cola = out[:, a - ns(0.05):a].copy()
        out[:, a:b] = golpes[:, a:b] if con_golpe else 0.0
        out[:, a - ns(0.05):a] = cola * np.linspace(1, 0, ns(0.05))[None, :]
    return out


# ============================================================ efectos
S = np.zeros((2, N))
AMB = np.zeros((2, N))


def sfx(x, t, p=0.0, g=1.0):
    if 0 <= t < DUR:
        place(S, pan(x, p) if np.ndim(x) == 1 else x, t, g)


def impacto(t, g=1.0):
    r = r_()
    n = ns(0.9)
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


def tictac(t0, t1, g=0.25, paso=0.5):
    k = 0
    t = t0
    while t < t1:
        sfx(G.clink(r_(), f0=2600 if k % 2 == 0 else 2100, dur=0.08, bright=0.4), t, 0.25 if k % 2 == 0 else -0.25, g)
        t += paso
        k += 1


def moneda(t, g=0.5, p=0.0):
    """moneda de plata que cae sobre la mesa: tintineo agudo y golpecito"""
    sfx(G.clink(r_(), f0=R.uniform(3200, 4200), dur=0.25, bright=0.9), t, p, g)
    sfx(G.clink(r_(), f0=R.uniform(2600, 3400), dur=0.15, bright=0.7), t + 0.06, p, g * 0.6)


def monton(t, dur=0.8, g=0.5):
    """un montón de monedas que suenan"""
    sfx(bp(G.rattle(dur, r_(), density=60), 1800, 9000), t, 0.0, g * 0.8)
    for k in range(8):
        moneda(t + R.uniform(0, dur * 0.8), g * 0.45, R.uniform(-0.6, 0.6))


def lima(t, n=4, g=0.45, p=0.0):
    """tijeras y lima sobre el canto de la plata: raspados cortos"""
    for k in range(n):
        d = 0.22
        m = ns(d)
        tt_ = np.arange(m) / SR
        x = bp(R.standard_normal(m), 2500, 9000, 2) * np.sin(np.pi * tt_ / d) ** 1.5 * (1 + 0.5 * np.sin(2 * np.pi * 60 * tt_))
        sfx(x * 0.5, t + k * 0.27, p, g)


def prensa(t, g=0.8):
    """prensa de acuñar: golpe grave de hierro y anillo metálico"""
    sfx(G.hammer_hit(r_(), big=1.4), t, 0.0, g)
    impacto(t, g * 0.6)
    sfx(G.clink(r_(), f0=1800, dur=0.9, bright=0.6), t + 0.01, 0.1, g * 0.5)


def mazo(t, g=0.7):
    sfx(G.hammer_hit(r_(), big=1.0), t, 0.0, g)
    sfx(G.hammer_hit(r_(), big=1.0), t + 0.32, 0.0, g * 0.8)


def gemido(t, g=0.35, p=0.3):
    """el perro culpable: gemidito agudo que baja"""
    d = 0.55
    m = ns(d)
    tt_ = np.arange(m) / SR
    f = 950 - 380 * (tt_ / d) + 25 * np.sin(2 * np.pi * 7 * tt_)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = (np.sin(ph) + 0.3 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph)) * np.sin(np.pi * tt_ / d) ** 0.8
    x += bp(R.standard_normal(m), 1500, 4000, 1) * 0.05 * np.sin(np.pi * tt_ / d)
    sfx(fades(x * 0.5, 0.02, 0.08), t, p, g)


def mordisco(t, g=0.6):
    m = ns(0.18)
    tt_ = np.arange(m) / SR
    x = bp(R.standard_normal(m), 900, 6000, 2) * np.exp(-tt_ / 0.05) * (1 + (R.random(m) > 0.97) * 3)
    sfx(x * 0.6, t, 0.0, g)
    sfx(x * 0.4, t + 0.16, 0.0, g * 0.7)


for t in P['tomas']:
    if t.get('entrada') in ('destello', 'corte'):
        whoosh(t['a'] / FPS, 0.9)
    elif t.get('entrada', 'fundido') == 'fundido' and t['a'] > 0:
        whoosh(t['a'] / FPS + 0.05, 0.5, lento=True)
    if t.get('zoom'):
        whoosh(t['a'] / FPS + 0.4, 0.7)
    for z in t.get('zooms', []):
        whoosh(z['f'] / FPS + 0.18, 0.7)
    if t.get('cifra'):
        impacto(t['cifra']['f'] / FPS + 0.03, 0.7)

# gancho: el limador raspa monedas; moneda que cae en «crime»
lima(0.05, 5, 0.45)
moneda(T_CRIME + 0.05, 0.55)
impacto(T_CRIME - 0.02, 0.6)
impacto(T_HUNTED - 0.02, 0.5)
# Londres: monedas que pasan de mano en mano en «silver»
moneda(T_SILVER1 + 0.02, 0.5, 0.3)
moneda(T_SILVER1 + 0.2, 0.4, -0.2)
# el limador: raspa el canto; las virutas caen
lima(T_SHAVING - 0.05, 6, 0.5)
sfx(bp(G.rattle(0.6, r_(), density=35), 4000, 10000), T_SHAVING + 1.2, 0.2, 0.3)
moneda(T_COIN + 0.05, 0.55)
monton(T_THOUSAND, 0.9, 0.55)
sfx(G.hammer_hit(r_(), big=0.6), T_BAR + 0.05, 0.2, 0.4)
sfx(G.clink(r_(), f0=2400, dur=0.6, bright=0.5), T_BAR + 0.06, 0.2, 0.35)
# «almost half»: la gente se asusta
for k in range(4):
    sfx(G.whoa(r_(), base=R.uniform(110, 220)), T_HALF + 0.15 + k * 0.07, R.uniform(-0.7, 0.7), 0.18)
sfx(G.oof(r_(), 'oh', base=120), T_HALF + 0.5, 0.3, 0.25)
# la ceca: prensa de acuñar, la moneda nueva gira, y la que está limada se delata
prensa(T_MAKES - 0.02)
prensa(T_MAKES + 0.9, 0.6)
sfx(G.clink(r_(), f0=3400, dur=1.2, bright=0.8), T_RIDGES1, -0.2, 0.4)
lima(T_SHAVE, 2, 0.45)
# castillo: viento suave y reloj
tictac(T_LUCK, T_UNLUCK - 0.2, 0.2, 0.25)
# «it's Isaac Newton»: golpe; jarras en la taberna; mazo del juez en «convicted»
impacto(T_NEWTON2 - 0.02, 0.8)
for k in range(5):
    moneda(T_NEWTON2 + 0.8 + k * 0.7 + R.uniform(0, 0.3), 0.18, R.uniform(-0.7, 0.7))
mazo(T_CONVICTED + 0.05)
# la pizza: mordisco, y el perro culpable gime
mordisco(T_BITE + 0.02)
gemido(T_NOTICES2 + 0.1)
sfx(G.oof(r_(), 'ugh', base=200), T_BITE + 0.55, -0.3, 0.2)
# hoy: moneda que cae y dedos que notan las estrías
moneda(T_COINS3 + 0.03, 0.5)
lima(T_RIDGES3 + 0.05, 2, 0.25)


def cama(t0, t1, kind):
    d = t1 - t0
    n = ns(d)
    r = r_()
    y = st(lp(colored(n, r, 1.0), 300)) * 0.12
    if kind in ('calle', 'taberna'):
        for _ in range(3 if kind == 'calle' else 4):
            b = G.babble(d, r_(), r.uniform(100, 230), r.uniform(0.9, 1.15), r.uniform(3.2, 4.2), 0.45, fmax=2600)
            y += pan(lp(b, 1800), r.uniform(-0.8, 0.8)) * r.uniform(0.06, 0.12) * (1.3 if kind == 'taberna' else 1.0)
    if kind == 'taller':
        chis = np.zeros(n)
        for tm in np.sort(r.uniform(0, d, int(d * 6))):
            k = ns(tm)
            m = min(ns(0.01), n - k)
            chis[k:k + m] += hp(r.standard_normal(m), 2500) * np.exp(-np.arange(m) / SR / 0.002) * r.uniform(0.2, 1.0)
        y += st(chis) * 0.5
    if kind == 'castillo':
        y += st(G.breeze(d, r_(), level=0.6)) * 0.4
    edge = ns(0.25)
    env = np.ones(n)
    env[:edge] = np.linspace(0, 1, edge)
    env[-edge:] = np.linspace(1, 0, edge)
    place(AMB, y * env[None, :], t0)


AMBIENTE = {'t1': 'taller', 't2': 'castillo', 't3': 'calle', 't4': 'taller', 't5': 'taller', 't6': 'calle', 't7': 'casa',
            't8': 'castillo', 't9': 'taberna', 't10': 'casa', 't11': 'casa'}
grupos = []
for t in P['tomas']:
    k = AMBIENTE.get(t['id'], 'casa')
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


def bajo_voz(x, margen, ventana=0.3):
    """mientras se habla, x queda al menos `margen` dB debajo de la voz (ventanas de 0,3 s, ganancia suavizada)"""
    blq = ns(0.01)
    nb = N // blq
    k = max(1, int(ventana / 0.01))

    def nivel(y):
        e = (y[:, :nb * blq] ** 2).mean(0).reshape(nb, blq).mean(1)
        return 10 * np.log10(ndimage.uniform_filter1d(e, k) + 1e-12)
    lv, lx = nivel(VOZ), nivel(x)
    activa = lv > lv.max() - 30
    g = np.where(activa, np.minimum(0.0, (lv - margen) - lx), 0.0)
    g = ndimage.minimum_filter1d(g, 15)
    g = ndimage.uniform_filter1d(g, 10)
    gn = np.interp(np.arange(N), np.arange(nb) * blq + blq / 2, g)
    return x * dbg(gn)[None, :]


mus = bajo_voz(mus, 6.0)
efx = bajo_voz(efx, 4.0)
efx += amb
mix0 = VOZ + mus + efx
c = dbg(-1.2)


def limitar(x):
    up = np.abs(signal.resample_poly(x, 4, 1, axis=-1)).max(0)
    pk = np.pad(up, (0, max(0, 4 * N - len(up))))[:4 * N].reshape(N, 4).max(1)
    gr = np.minimum(1.0, c / np.maximum(pk, 1e-12))
    gr = ndimage.minimum_filter1d(gr, 2 * ns(0.003) + 1)
    gr = ndimage.uniform_filter1d(gr, 2 * ns(0.003) + 1)
    gr = np.minimum(gr, ndimage.minimum_filter1d(gr, ns(0.08)))
    return x * gr[None, :]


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
print(f'crime {T_CRIME:.2f} | half {T_HALF:.2f} | makes {T_MAKES:.2f} | unluckily {T_UNLUCK:.2f} | newton {T_NEWTON2:.2f} | bite {T_BITE:.2f} | apart {T_APART:.2f}')
