# Banda sonora de "The Pig War (1859)" (paso 8 de la skill, opción A: todo sintetizado y original).
# Música: marcha original de pífano y tambor en sol mayor, 112 bpm, con bombo, tuba y laúd punteado. Sigue la historia:
#   gancho y granja (marcha ligera) | el cerdo en el huerto (punteado travieso) | ALTO en «So he shoots it» + disparo |
#   $10 / $100 (ostinato tenso en mi menor) | «send in the army» (redoble y marcha completa) | buques (golpe de metales)
#   | tensión creciente hasta 2,140 | «Luckily» (se aligera) | ALTO en «Unluckily» + golpe | «both armies just… stay»
#   (la marcha se vuelve lenta y perezosa) | explicación (punteado pensativo) | Káiser (fanfarria de trompas) |
#   «The British pack up» (la marcha se aleja) | remate: acorde celestial para el cerdo con alas.
# Efectos: whoosh en cada corte, impacto en cada cifra, disparo de rifle con eco, chillido y golpe del cerdo, gruñidos
# mientras hoza, botas al marchar, granja (brisa y pájaros), bahía (olas y gaviotas), reloj en el salón.
# Mezcla como banda_baile.py: voz al frente, música -10 LU y efectos -10 LU bajo la voz, la música baja 3 dB mientras
# se habla; master -14 LUFS, pico <= -1 dBTP.
# Uso: python banda_cerdo.py <carpeta del video> <salida.wav>
import json
import os
import sys

import numpy as np
from scipy import ndimage, signal

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dsp import (SR, ns, rng, pan, place, fades, dbg, st, lp, hp, bp, colored, make_ir, convolve_st,  # noqa: E402
                 integrated, true_peak, read_wav, write_wav, phase, curve, reson, smooth_noise)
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
R = rng(1859)


def r_():
    return rng(int(R.integers(1 << 30)))


def ta(tid):
    return TOMAS[tid]['a'] / FPS


def tb(tid):
    return TOMAS[tid]['b'] / FPS


def palabra(w, desde=0.0):
    for p in PAL:
        if p['t0'] >= desde and p['w'].lower().strip('.,?!…"\'').startswith(w):
            return p['t0']
    raise KeyError(w)


def fin_palabra(w, desde=0.0):
    for p in PAL:
        if p['t0'] >= desde and p['w'].lower().strip('.,?!…"\'').startswith(w):
            return p['t1']
    raise KeyError(w)


# ============================================================ música
BPM = 112
Q = 60 / BPM
BAR = 4 * Q
PROG = ['G', 'D', 'Em', 'G']
ACORDE = {'G': [43, 55, 59, 62], 'D': [38, 54, 57, 62], 'Em': [40, 55, 59, 64], 'C': [36, 55, 60, 64]}
# melodía original del pífano, 4 compases: (compás, tiempo, duración en negras, midi)
MELODIA = [(0, 0, 1, 79), (0, 1, .5, 83), (0, 1.5, .5, 81), (0, 2, 1, 79), (0, 3, 1, 86),
           (1, 0, .5, 84), (1, .5, .5, 83), (1, 1, 1, 81), (1, 2, 1, 78), (1, 3, 1, 81),
           (2, 0, 1, 83), (2, 1, .5, 86), (2, 1.5, .5, 84), (2, 2, 1, 83), (2, 3, 1, 88),
           (3, 0, .5, 86), (3, .5, .5, 83), (3, 1, 1, 81), (3, 2, 2, 79)]
SEGUNDA = {79: 76, 83: 79, 81: 78, 86: 83, 84: 81, 78: 74, 88: 84}
REDOBLE = ((0, 0.9), (1, 0.45), (1.5, 0.35), (2, 0.75), (3, 0.45), (3.25, 0.3), (3.5, 0.4))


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


def bombo(t, vel):
    r = r_()
    n = ns(0.5)
    tt_ = np.arange(n) / SR
    x = np.sin(2 * np.pi * 58 * tt_ * (1 - 0.18 * tt_)) * np.exp(-tt_ / 0.16) + lp(r.standard_normal(n), 250, 2) * np.exp(-tt_ / 0.04) * 0.6
    M.add('bombo', fades(x * vel, 0.001, 0.05), t, 0.0)


def marcha(t0, t1, capas, vel=1.0, lento=1.0, desde=0):
    """compases de marcha entre t0 y t1 con las capas pedidas (lento > 1 estira el tiempo: marcha perezosa)"""
    q = Q * lento
    bar = 4 * q
    k = desde
    t = t0
    while t < t1 - 0.05:
        ch = PROG[k % 4]
        notas = ACORDE[ch]
        if 'tambor' in capas:
            for b, v in REDOBLE:
                if t + b * q < t1:
                    M.add('tambor', I.snare(v * vel, r_(), dur=0.2, tune=0.85, snappy=0.7), t + b * q, -0.15)
        if 'bombo' in capas:
            for b in (0, 2):
                if t + b * q < t1:
                    bombo(t + b * q, 0.8 * vel)
        if 'tuba' in capas:
            for b, m in ((0, notas[0]), (2, notas[0] + 7 if ch != 'D' else notas[0] + 7)):
                if t + b * q < t1:
                    M.add('tuba', I.brass(F(m - 12 if m > 47 else m), min(q * 0.8, t1 - t - b * q), 0.6 * vel, r_(), 'tuba'), t + b * q, 0.0)
        if 'laud' in capas:
            for e in range(4):
                te = t + e * q + q / 2
                if te < t1:
                    M.add('laud', I.pluck(F(notas[1 + e % 3]), 0.45 * vel, r_(), dur=0.35, bright=0.5), te, 0.25)
        if 'pifano' in capas:
            for (c, beat, d, m) in MELODIA:
                if c != k % 4:
                    continue
                tn = t + beat * q
                if tn < t1:
                    M.add('pifano', I.fife(F(m), min(d * q * 0.85, t1 - tn), 0.6 * vel, r_()), tn, 0.1)
                    if 'segunda' in capas:
                        M.add('pifano', I.fife(F(SEGUNDA.get(m, m - 3)), min(d * q * 0.85, t1 - tn), 0.38 * vel, r_()), tn + 0.006, -0.25)
        k += 1
        t += bar
    return t


def redoble(t0, t1, v0, v1):
    for tt_, v in I.snare_roll(t0, t1, v0, v1, r_()):
        M.add('tambor', I.snare(v, r_(), dur=0.12, tune=0.9, buzz=True), tt_, 0.05)


T_SO = palabra('so', ta('t4'))                  # «So he shoots it»: alto
T_SHOT = TOMAS['t4']['golpes'][0] / FPS         # el disparo (cuadro del golpe)
T_ARMY = palabra('army', ta('t7'))
T_WARSHIPS = palabra('warships', ta('t8'))
T_LUCKY = palabra('luckily', ta('t10'))
T_UNLUCK = palabra('unluckily')
T_SO2 = palabra('so', T_UNLUCK)                 # «So both armies just… stay»
T_WAR = fin_palabra('war', ta('t16'))           # «…of the entire war…»
T_PIG = palabra('pig', T_WAR)                   # última palabra

# gancho y granja: marcha ligera
marcha(0.0, ta('t2'), {'tambor', 'pifano', 'laud', 'bombo'}, vel=0.85)
marcha(ta('t2'), ta('t3'), {'tambor', 'pifano', 'laud'}, vel=0.7, desde=2)
# el cerdo en el huerto: punteado travieso con tuba suave a saltitos
t = ta('t3')
k = 0
TRAVIESO = [55, 59, 62, 59, 57, 60, 59, 55]
while t < T_SO - 0.08:
    M.add('laud', I.pluck(F(TRAVIESO[k % 8] + 12), 0.5, r_(), dur=0.25, bright=0.6), t, 0.2)
    if k % 2 == 0:
        M.add('tuba', I.brass(F([43, 38][(k // 2) % 2]), Q * 0.4, 0.45, r_(), 'soft'), t, -0.1)
    t += Q / 2
    k += 1
# $10 / $100: ostinato tenso en mi menor con timbal
t = ta('t5')
k = 0
while t < ta('t7') - 0.05:
    alto = t >= ta('t6')
    base = [52, 59, 55, 59] if not alto else [64, 71, 67, 71]
    M.add('laud', I.pluck(F(base[k % 4]), 0.5, r_(), dur=0.3, bright=0.45), t, 0.2)
    if k % 4 == 0:
        M.add('tim', I.timpani(F(40), 0.45 if not alto else 0.6, r_(), dur=1.2), t, 0.0)
    t += Q / 2 if not alto else Q / 3
    k += 1
# «So the Americans send in the army»: redoble y marcha completa
redoble(ta('t7') + 0.02, T_ARMY - 0.03, 0.2, 0.7)
t_m = marcha(T_ARMY, ta('t10'), {'tambor', 'pifano', 'segunda', 'bombo', 'tuba'}, vel=0.8)
# buques: golpe de metales y timbal
for m, p in ((43, -0.1), (50, 0.1), (55, 0.0)):
    M.add('stab', I.brass(F(m), 0.6, 0.85, r_(), 'stab'), T_WARSHIPS, p)
M.add('tim', I.timpani(F(43), 0.95, r_()), T_WARSHIPS, 0.0)
# tensión hasta la cifra 2,140
f_cifra = TOMAS['t9']['cifra']['f'] / FPS
redoble(f_cifra - 1.6, f_cifra - 0.02, 0.15, 0.85)
M.add('plato', I.cymbal(0.6, r_(), dur=2.2), f_cifra + 0.02, 0.2)
M.add('tim', I.timpani(F(43), 0.9, r_()), f_cifra + 0.02, 0.0)
# «Luckily»: se aligera (punteado y pífano suave)
marcha(ta('t10'), T_UNLUCK - 0.04, {'pifano', 'laud'}, vel=0.55)
# golpe en «Unluckily»
M.add('stab', I.brass(F(40), 0.5, 0.9, r_(), 'stab'), T_UNLUCK, -0.1)
M.add('stab', I.brass(F(46), 0.5, 0.75, r_(), 'stab'), T_UNLUCK + 0.004, 0.1)
M.add('tim', I.timpani(F(40), 0.9, r_()), T_UNLUCK, 0.0)
# «So both armies just… stay. For twelve years»: la marcha se vuelve perezosa
marcha(T_SO2, ta('t12'), {'pifano', 'tambor', 'tuba'}, vel=0.45, lento=1.7)
f12 = TOMAS['t11']['cifra']['f'] / FPS
M.add('pifano', I.fife(F(79), 0.9, 0.35, r_()), f12 + 0.05, 0.0)
M.add('pifano', I.fife(F(78), 1.1, 0.3, r_()), f12 + 0.55, 0.0)
# explicación: punteado pensativo con colchón suave
t = ta('t12') + 0.05
k = 0
PENSIVO = ['G', 'Em', 'C', 'D']
while t < ta('t14') - 0.1:
    ch = PENSIVO[(k // 8) % 4]
    notas = ACORDE[ch]
    if k % 8 == 0:
        M.add('pad', I.pad([F(m) for m in notas[1:]], min(8 * Q / 2, ta('t14') - t), 0.3, r_(), att=0.4, rel=0.4, warm=700), t)
    M.add('laud', I.pluck(F(notas[1 + [0, 1, 2, 1][k % 4]] + 12), 0.38, r_(), dur=0.6, bright=0.4), t, 0.2)
    t += Q / 2
    k += 1
# Káiser: fanfarria de trompas y timbal; plato en 1872
tf = ta('t14') + 0.25
for (dt, acorde, d) in ((0, (67, 71, 74), 0.35), (0.4, (67, 71, 74), 0.35), (0.8, (62, 66, 69, 74), 0.7), (1.6, (67, 71, 74, 79), 1.2)):
    for i, m in enumerate(acorde):
        M.add('stab', I.brass(F(m - 12), d, 0.45, r_(), 'horn'), tf + dt + i * 0.004, -0.3 + 0.2 * i)
M.add('tim', I.timpani(F(43), 0.7, r_()), tf + 1.6, 0.0)
f1872 = TOMAS['t14']['cifra']['f'] / FPS
M.add('plato', I.cymbal(0.45, r_(), dur=2.0), f1872 + 0.02, 0.2)
M.add('pad', I.pad([F(55), F(59), F(62)], ta('t15') - f1872, 0.3, r_(), att=0.3, rel=0.3, warm=800), f1872)
# «The British pack up and leave»: la marcha se aleja
marcha(ta('t15'), ta('t16') - 0.02, {'tambor', 'pifano'}, vel=0.5, desde=1)
# remate celestial: arpa que sube, coro agudo y campanita en «pig»
t = ta('t16') + 0.05
for m in (67, 71, 74, 79, 83, 86, 91):
    M.add('arpa', I.pluck(F(m), 0.45, r_(), dur=2.2, bright=0.7), t, 0.1)
    t += 0.07
M.add('coro', I.pad([F(79), F(83), F(86), F(91)], DUR - ta('t16'), 0.35, r_(), att=0.8, rel=0.2, warm=2600, detune=9, trem=lambda t: 1 + 0.12 * np.sin(2 * np.pi * 5.5 * t)), ta('t16') + 0.05)
for m, dt in ((91, 0), (98, 0.12)):
    M.add('arpa', I.glock(F(m), 0.5, r_(), dur=1.6), T_PIG + dt, 0.2)


def mezcla_musica():
    sala = make_ir(1.2, 7, hf=0.6)
    envio = {'bombo': 0.1, 'tambor': 0.15, 'tuba': 0.15, 'laud': 0.25, 'pifano': 0.3, 'plato': 0.2, 'stab': 0.2,
             'tim': 0.15, 'pad': 0.3, 'arpa': 0.45, 'coro': 0.5}
    nivel = {'bombo': 0.45, 'tambor': 0.5, 'tuba': 0.42, 'laud': 0.7, 'pifano': 0.7, 'plato': 0.3, 'stab': 0.36,
             'tim': 0.5, 'pad': 0.45, 'arpa': 0.7, 'coro': 0.55}
    seco = np.zeros((2, N))
    hum = np.zeros((2, N))
    for k, x in M.capas.items():
        seco += x * nivel[k]
        hum += x * nivel[k] * envio[k]
    seco += convolve_st(hum, sala)[:, :N] * 0.6
    out = seco
    # silencios: del «So he shoots it» hasta la toma siguiente (solo el disparo) y en «Unluckily» hasta «So»
    golpe = sum(M.capas.get(k, np.zeros((2, N))) * nivel[k] for k in ('stab', 'tim', 'plato'))
    for t0, t1, con_golpe in ((T_SO - 0.03, ta('t5'), False), (T_UNLUCK - 0.03, T_SO2 - 0.02, True)):
        a, b = ns(t0), ns(t1)
        cola = out[:, a - ns(0.05):a].copy()
        out[:, a:b] = golpe[:, a:b] if con_golpe else 0.0
        out[:, a - ns(0.05):a] = cola * np.linspace(1, 0, ns(0.05))[None, :]
    # «…the entire war…»: el coro se queda solo y sube en «was the pig»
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


def disparo(t, g=1.0):
    """rifle de avancarga al aire libre: chasquido, estampido grave, cola con eco en el bosque"""
    r = r_()
    n = ns(2.4)
    tt_ = np.arange(n) / SR
    crack = hp(r.standard_normal(n), 1200, 2) * np.exp(-tt_ / 0.006) * 1.6
    boom = lp(r.standard_normal(n), 380, 2) * np.exp(-tt_ / 0.11) * 2.2
    cuerpo = bp(r.standard_normal(n), 300, 2500, 1) * np.exp(-tt_ / 0.035)
    seco = fades(crack + boom + cuerpo, 0.0003, 0.2)
    ir = make_ir(1.8, 31, hf=0.35, early=[(0.33, 0.5, -0.6), (0.61, 0.3, 0.5)])
    hum = convolve_st(st(seco), ir)[:, :n] * 0.18
    sfx(st(seco) + hum, t - 0.005, 0.0, g)


def voz_cerdo(dur, f_pts, forms, amp_pts, r, ruido=0.25):
    """voz sintetizada de cerdo: fuente armónica áspera por resonancias nasales"""
    n = ns(dur)
    f0 = curve(n, f_pts) * (1 + 0.04 * smooth_noise(n, r, 30.0))
    ph = phase(f0)
    x = sum(np.sin(k * ph) / k ** 0.8 for k in range(1, 16))
    x += r.standard_normal(n) * ruido * (1 + smooth_noise(n, r, 60.0))
    y = sum(reson(x, f, q) * a for f, q, a in forms)
    y = hp(y, 150, 2)
    env = curve(n, amp_pts)
    return fades(y * env / (np.abs(y).max() + 1e-9), 0.004, 0.03)


def chillido(t, g=1.0):
    r = r_()
    x = voz_cerdo(0.42, [(0, 700), (0.08, 1250), (0.3, 1050), (0.42, 650)], [(1400, 5, 1.0), (2900, 6, 0.6), (900, 4, 0.5)],
                  [(0, 0), (0.03, 1), (0.3, 0.8), (0.42, 0)], r, ruido=0.15)
    sfx(x, t, 0.15, g)


def grunido(t, g=1.0):
    r = r_()
    d = r.uniform(0.16, 0.26)
    f = r.uniform(95, 130)
    x = voz_cerdo(d, [(0, f * 1.1), (d * 0.4, f), (d, f * 0.8)], [(420, 4, 1.0), (1100, 5, 0.7), (2300, 6, 0.3)],
                  [(0, 0), (0.02, 1), (d * 0.6, 0.7), (d, 0)], r, ruido=0.6)
    sfx(x, t, r.uniform(-0.2, 0.2), g)


def mastica(t0, t1, g=0.4):
    """mordiscos de patata: chasquidos húmedos cortos"""
    r = r_()
    t = t0
    while t < t1:
        m = ns(0.05)
        c = bp(r.standard_normal(m), 700, 3500, 1) * np.exp(-np.arange(m) / SR / 0.012)
        sfx(c, t, 0.1, g * r.uniform(0.6, 1.0))
        t += r.uniform(0.18, 0.32)


def golpe_suelo(t, g=0.6):
    r = r_()
    n = ns(0.5)
    tt_ = np.arange(n) / SR
    sfx(lp(r.standard_normal(n), 220, 2) * np.exp(-tt_ / 0.07) * 1.2 + np.sin(2 * np.pi * 70 * tt_) * np.exp(-tt_ / 0.12), t, 0.1, g)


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
    for a in t['actores']:
        if a.get('globo') == 'idea' and a.get('globoF') is not None:
            sfx(I.glock(F(88), 0.5, r_(), dur=1.2), a['globoF'] / FPS + 0.08, 0.2, 0.35)
            sfx(I.glock(F(95), 0.4, r_(), dur=1.2), a['globoF'] / FPS + 0.16, 0.2, 0.3)

# el disparo, el chillido y el cerdo patas arriba
disparo(T_SHOT, 0.85)
chillido(T_SHOT + 0.12, 0.45)
golpe_suelo(T_SHOT + 0.45, 0.6)
# el cerdo hozando y comiendo patatas
for dt in (0.5, 1.9, 3.0):
    grunido(ta('t1') + dt, 0.35)
for dt in (0.3, 1.2, 2.1, 2.9):
    grunido(ta('t3') + dt, 0.45)
mastica(ta('t3') + 0.1, T_SO - 0.1, 0.3)


# botas al marchar (soldados que caminan en t7 y t15)
def botas(t0, t1, gente, g, q=Q):
    t = t0
    pie = 0
    while t < t1:
        x, pre = G.column_stomp(r_(), intensity=0.6, foot=pie % 2, boots=gente, width=0.5, boom_gain=0.3)
        sfx(x, t - pre, 0.0, g)
        pie += 1
        t += q


botas(ta('t7') + 0.1, tb('t7'), 4, 0.35)
botas(ta('t15') + 0.05, tb('t15'), 2, 0.3)


def gaviota(t, g=0.3):
    r = r_()
    d = r.uniform(0.35, 0.5)
    n = ns(d)
    f0 = curve(n, [(0, 1100), (d * 0.3, 1650), (d, 900)])
    ph = phase(f0)
    x = sum(np.sin(k * ph) * a for k, a in ((1, 1.0), (2, 0.5), (3, 0.25)))
    x = bp(x, 800, 4000, 1) * curve(n, [(0, 0), (0.03, 1), (d * 0.7, 0.6), (d, 0)])
    sfx(fades(x, 0.003, 0.03), t, r.uniform(-0.7, 0.7), g)


def tictac(t0, t1, g=0.25):
    t = t0
    k = 0
    while t < t1:
        m = ns(0.03)
        c = bp(rng(k).standard_normal(m), 2500 if k % 2 else 1800, 6000, 2) * np.exp(-np.arange(m) / SR / 0.004)
        sfx(c, t, 0.4, g)
        t += 0.5
        k += 1


# ambientes por lugar
def cama(t0, t1, kind):
    d = t1 - t0
    n = ns(d)
    r = r_()
    if kind == 'granja':
        y = st(G.breeze(d, r_(), level=0.7)) * 0.5 + st(G.bird_chirps(d, r_(), density=0.5)) * 0.3
    elif kind == 'bahia':
        tt_ = np.arange(n) / SR
        swell = 0.55 + 0.45 * np.sin(2 * np.pi * 0.16 * tt_ + r.uniform(0, 6))
        olas = lp(colored(n, r, 1.0), 700) * swell + hp(r.standard_normal(n), 2500, 2) * 0.05 * swell ** 3
        y = np.stack([olas, np.roll(olas, 700)]) * 0.5 + st(G.breeze(d, r_(), level=0.5)) * 0.3
        tg = r.uniform(0.3, 1.2)
        while tg < d - 0.6:
            gaviota(t0 + tg, 0.12)
            tg += r.uniform(1.8, 3.5)
    else:  # salón
        y = st(lp(colored(n, r, 1.0), 300)) * 0.15
        tictac(t0 + 0.2, t1, 0.12)
    edge = ns(0.25)
    env = np.ones(n)
    env[:edge] = np.linspace(0, 1, edge)
    env[-edge:] = np.linspace(1, 0, edge)
    place(AMB, y * env[None, :], t0)


LUGAR_CAMA = {'isla': 'granja', 'bahia': 'bahia', 'salon': 'salon'}
grupos = []
for t in P['tomas']:
    k = LUGAR_CAMA[t['lugar']]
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
print(f'so {T_SO:.2f} | disparo {T_SHOT:.2f} | army {T_ARMY:.2f} | warships {T_WARSHIPS:.2f} | unluckily {T_UNLUCK:.2f} | '
      f'so2 {T_SO2:.2f} | war {T_WAR:.2f} | pig {T_PIG:.2f}')
