# Banda sonora de "Emperor Norton" (paso 8 de la skill, opción A: todo sintetizado y original).
# Música: «tema imperial» original en fa mayor, 104 bpm, pomposo: tuba a tiempo, trompas a contratiempo, pífano
# con la melodía, tambor y plato. Sigue la historia:
#   gancho (fanfarria y tema) | muelle (se desinfla en menor, golpe en «crashed») | periódico (tema chiquito, prensa)
#   | «ordered Congress» (fanfarria) | «ignored him» (silencio y grillos) | «But San Francisco didn't» (tema completo con
#   la ciudad: vajilla, aplausos, monedas) | uniforme (redoble y plato) | «arrested» (golpe y silencio) | gentío
#   indignado | «Unluckily… so was his boss» (golpe) y el tema vuelve | casa (caja de música en vals) | 1872 (fanfarria)
#   | funeral (colchón grave, tambor apagado, campana) | remate: silencio en «And the bridge?», redoble y fanfarria final
#   en «they built it».
# Mezcla como banda_cerdo.py: voz al frente, música y efectos -10 LU bajo la voz, la música queda 6 dB y los efectos
# 4 dB bajo la voz mientras se habla; master -14 LUFS, pico <= -1 dBTP.
# Uso: python banda_norton.py <carpeta del video> <salida.wav>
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
R = rng(1880)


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
BPM = 104
Q = 60 / BPM
BAR = 4 * Q
PROG = ['F', 'F', 'C', 'F']
# tuba (raíz, quinta) y trompas a contratiempo
TUBA = {'F': (41, 48), 'C': (36, 43), 'Bb': (34, 41), 'Fm': (41, 48)}
TROMPAS = {'F': (57, 60, 65), 'C': (55, 58, 64), 'Bb': (53, 58, 62), 'Fm': (56, 60, 65)}
# melodía original del «tema imperial», 4 compases: (compás, tiempo, duración en negras, midi)
MELODIA = [(0, 0, 1.5, 77), (0, 1.5, .5, 79), (0, 2, 1, 81), (0, 3, 1, 77),
           (1, 0, 1, 82), (1, 1, .5, 81), (1, 1.5, .5, 79), (1, 2, 2, 81),
           (2, 0, 1.5, 84), (2, 1.5, .5, 82), (2, 2, 1, 81), (2, 3, 1, 79),
           (3, 0, .5, 81), (3, .5, .5, 79), (3, 1, 1, 77), (3, 2, 1, 72), (3, 3, 1, 77)]
SEGUNDA = {77: 74, 79: 76, 81: 77, 82: 79, 84: 81, 72: 69}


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


def imperial(t0, t1, capas, vel=1.0, lento=1.0, desde=0):
    """compases del tema imperial entre t0 y t1 con las capas pedidas"""
    q = Q * lento
    bar = 4 * q
    k = desde
    t = t0
    while t < t1 - 0.05:
        ch = PROG[k % 4]
        if 'tuba' in capas:
            for b, m in ((0, TUBA[ch][0]), (2, TUBA[ch][1])):
                if t + b * q < t1:
                    M.add('tuba', I.brass(F(m), min(q * 0.7, t1 - t - b * q), 0.65 * vel, r_(), 'tuba'), t + b * q, 0.0)
        if 'trompas' in capas:
            for b in (1, 3):
                if t + b * q < t1:
                    for i, m in enumerate(TROMPAS[ch]):
                        M.add('trompas', I.brass(F(m), q * 0.4, 0.4 * vel, r_(), 'horn'), t + b * q + i * 0.003, -0.3 + 0.3 * i)
        if 'tambor' in capas:
            for b, v in ((0, 0.8), (1, 0.35), (2, 0.6), (3, 0.35), (3.5, 0.3)):
                if t + b * q < t1:
                    M.add('tambor', I.snare(v * vel, r_(), dur=0.2, tune=0.8, snappy=0.6), t + b * q, -0.15)
        if 'plato' in capas and k % 4 == 0:
            M.add('plato', I.cymbal(0.3 * vel, r_(), dur=1.6, bright=0.7), t, 0.3)
        if 'banjo' in capas:
            notas = TROMPAS[ch]
            for e in range(8):
                te = t + e * q / 2
                if te < t1:
                    M.add('banjo', I.pluck(F(notas[[0, 1, 2, 1][e % 4]] + 12), 0.4 * vel, r_(), dur=0.3, bright=0.75), te, 0.3)
        if 'melodia' in capas:
            for (c, beat, d, m) in MELODIA:
                if c != k % 4:
                    continue
                tn = t + beat * q
                if tn < t1:
                    M.add('melodia', I.fife(F(m), min(d * q * 0.88, t1 - tn), 0.6 * vel, r_()), tn, 0.1)
                    if 'segunda' in capas:
                        M.add('melodia', I.fife(F(SEGUNDA.get(m, m - 3)), min(d * q * 0.88, t1 - tn), 0.36 * vel, r_()), tn + 0.006, -0.25)
        k += 1
        t += bar
    return t


def redoble(t0, t1, v0, v1):
    for tt_, v in I.snare_roll(t0, t1, v0, v1, r_()):
        M.add('tambor', I.snare(v, r_(), dur=0.12, tune=0.9, buzz=True), tt_, 0.05)


def fanfarria(t, vel=0.5, final=False):
    """llamada de trompas original: do-fa-la... fa (acorde largo si es la final)"""
    notas = ((0, 0.18, (60, 65)), (0.22, 0.18, (65, 69)), (0.44, 0.18, (69, 72)), (0.66, 0.9 if not final else 2.2, (65, 69, 72, 77)))
    for dt, d, acorde in notas:
        for i, m in enumerate(acorde):
            M.add('trompas', I.brass(F(m), d, vel, r_(), 'horn'), t + dt + i * 0.004, -0.3 + 0.2 * i)
    M.add('tim', I.timpani(F(41), 0.6 * vel / 0.5, r_()), t + 0.66, 0.0)


T_CRASH = TOMAS['t2']['golpes'][0] / FPS
T_SO = palabra('so', ta('t3'))
T_PRINTED = palabra('printed')
T_ORDERED = palabra('ordered', ta('t5'))
T_IGNORED = palabra('ignored')
T_BUT = palabra('but', ta('t6'))
T_UNIFORM = palabra('uniform')
T_ARREST = TOMAS['t8']['golpes'][0] / FPS
T_LUCKY = palabra('luckily', ta('t9'))
T_UNLUCK = palabra('unluckily')
T_CHIEF = palabra('chief', T_UNLUCK)
T_SALUTED = palabra('saluted')
T_HERES = palabra("here's")
T_CROWN = palabra('crown')
T_1872 = TOMAS['t12']['cifra']['f'] / FPS
T_DIED = palabra('died')
T_BRIDGE = fin_palabra('bridge', ta('t14'))
T_SIXTY = palabra('sixty', ta('t14'))
T_BUILT = palabra('built', T_SIXTY)

# gancho: fanfarria pomposa y tema imperial
fanfarria(0.05, 0.5)
imperial(0.05 + 0.66 + 0.9, ta('t2'), {'tuba', 'trompas', 'melodia', 'tambor'}, vel=0.8)
# el muelle: el tema se desinfla en menor (tuba que baja, colchón triste); impacto en «crashed»
t = ta('t2') + 0.1
for m in (48, 46, 44, 43, 41):
    if t > T_CRASH - 0.1:
        break
    M.add('tuba', I.brass(F(m), Q * 1.6, 0.45, r_(), 'soft'), t, 0.0)
    t += Q * 2
M.add('pad', I.pad([F(53), F(56), F(60)], T_CRASH - ta('t2'), 0.3, r_(), att=0.6, rel=0.3, warm=600), ta('t2'))
M.add('stab', I.brass(F(41), 0.7, 0.8, r_(), 'stab', fall=-3), T_CRASH, -0.1)
M.add('stab', I.brass(F(44), 0.7, 0.65, r_(), 'stab', fall=-3), T_CRASH + 0.004, 0.1)
M.add('tim', I.timpani(F(41), 0.8, r_()), T_CRASH, 0.0)
# «So he walked into a newspaper…»: el tema vuelve chiquito (banjo y tambor)
imperial(T_SO, ta('t4'), {'banjo', 'tambor', 'melodia'}, vel=0.6)
M.add('stab', I.brass(F(53), 0.3, 0.6, r_(), 'stab'), T_PRINTED, 0.0)
# «ordered Congress to shut down»: fanfarria; «ignored him»: silencio (grillos)
fanfarria(T_ORDERED - 0.1, 0.45)
# «But San Francisco didn't»: tema imperial completo con la ciudad
imperial(T_BUT, ta('t8'), {'tuba', 'trompas', 'melodia', 'segunda', 'tambor', 'banjo', 'plato'}, vel=0.85)
redoble(T_UNIFORM - 0.9, T_UNIFORM - 0.02, 0.15, 0.7)
M.add('plato', I.cymbal(0.5, r_(), dur=2.0), T_UNIFORM, 0.2)
# «arrested him»: golpe y silencio
M.add('stab', I.brass(F(40), 0.5, 0.9, r_(), 'stab'), T_ARREST, -0.1)
M.add('stab', I.brass(F(46), 0.5, 0.75, r_(), 'stab'), T_ARREST + 0.004, 0.1)
M.add('tim', I.timpani(F(40), 0.9, r_()), T_ARREST, 0.0)
# «the whole city was outraged»: metales graves que suben
for i, m in enumerate((36, 37, 38, 39)):
    M.add('tuba', I.brass(F(m), 0.28, 0.55 + 0.08 * i, r_(), 'stab'), T_LUCKY + 0.35 + i * 0.3, 0.0)
# «Unluckily for the policeman… so was his boss»: golpe; el tema vuelve en «The chief…»
M.add('stab', I.brass(F(41), 0.4, 0.7, r_(), 'stab'), T_UNLUCK, 0.0)
imperial(T_CHIEF, ta('t11'), {'tuba', 'trompas', 'melodia', 'tambor'}, vel=0.7)
# casa: caja de música en vals («birthday kid»)
t = ta('t11') + 0.1
VALS = [(65, 69, 72), (64, 67, 72), (62, 65, 70), (60, 64, 67)]
k = 0
while t < ta('t12') - 0.2:
    acorde = VALS[(k // 3) % 4]
    m = acorde[0] + 12 if k % 3 == 0 else acorde[1 + (k % 3) - 1] + 12
    M.add('cajita', I.musicbox(F(m), 0.5, r_(), dur=1.2), t, 0.15)
    if k % 3 == 0:
        M.add('banjo', I.pluck(F(acorde[0] - 12), 0.35, r_(), dur=0.8, bright=0.3), t, -0.2)
    t += Q * 0.75
    k += 1
# 1872: fanfarria y plato
fanfarria(ta('t12') + 0.05, 0.5)
M.add('plato', I.cymbal(0.45, r_(), dur=2.0), T_1872 + 0.02, 0.2)
# funeral: colchón grave y tambor apagado
M.add('pad', I.pad([F(41), F(48), F(56)], tb('t13') - ta('t13') + 0.2, 0.35, r_(), att=0.5, rel=0.4, warm=500), ta('t13'))
for b in range(4):
    t = ta('t13') + 0.2 + b * Q * 1.3
    if t < tb('t13') - 0.1:
        M.add('tambor', I.snare(0.35, r_(), dur=0.3, tune=0.55, snappy=0.1), t, 0.0)
# remate: silencio en «And the bridge?», redoble en «Sixty-four years later…», tema final en «they built it»
redoble(T_SIXTY, T_BUILT - 0.25, 0.1, 0.8)
fanfarria(T_BUILT - 0.66 - 0.02, 0.55, final=True)
M.add('plato', I.cymbal(0.6, r_(), dur=2.2), T_BUILT - 0.02, 0.2)


def mezcla_musica():
    sala = make_ir(1.2, 7, hf=0.6)
    envio = {'tuba': 0.12, 'trompas': 0.25, 'melodia': 0.3, 'tambor': 0.15, 'plato': 0.2, 'banjo': 0.2, 'stab': 0.2,
             'tim': 0.15, 'pad': 0.3, 'cajita': 0.4}
    nivel = {'tuba': 0.45, 'trompas': 0.45, 'melodia': 0.7, 'tambor': 0.5, 'plato': 0.3, 'banjo': 0.6, 'stab': 0.4,
             'tim': 0.5, 'pad': 0.45, 'cajita': 0.6}
    seco = np.zeros((2, N))
    hum = np.zeros((2, N))
    for k, x in M.capas.items():
        seco += x * nivel[k]
        hum += x * nivel[k] * envio[k]
    seco += convolve_st(hum, sala)[:, :N] * 0.6
    out = seco
    golpe = sum(M.capas.get(k, np.zeros((2, N))) * nivel[k] for k in ('stab', 'tim', 'plato'))
    # silencios con solo el golpe: tras «crashed», en «ignored him», tras «arrested», en «And the bridge?»
    for t0, t1, con_golpe in ((T_CRASH - 0.02, T_SO - 0.02, True), (T_IGNORED - 0.05, T_BUT - 0.02, False),
                              (T_ARREST - 0.02, T_LUCKY + 0.3, True), (ta('t14'), T_SIXTY - 0.02, False)):
        a, b = ns(t0), ns(t1)
        cola = out[:, a - ns(0.05):a].copy()
        out[:, a:b] = golpe[:, a:b] if con_golpe else 0.0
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
impacto(T_CRASH, 0.9)
impacto(T_ARREST, 0.9)


def imprenta(t, g=0.6):
    """prensa de imprenta: golpe de platina metálico y crujido de papel"""
    r = r_()
    n = ns(0.4)
    tt_ = np.arange(n) / SR
    golpe = bp(r.standard_normal(n), 300, 3000, 2) * np.exp(-tt_ / 0.03) + np.sin(2 * np.pi * 140 * tt_) * np.exp(-tt_ / 0.06) * 0.6
    metal = sum(np.sin(2 * np.pi * f * tt_) * np.exp(-tt_ / d) * a for f, d, a in ((1250, 0.08, 0.2), (2310, 0.05, 0.12)))
    papel = hp(r.standard_normal(n), 2000, 2) * np.clip((tt_ - 0.12) / 0.05, 0, 1) * np.exp(-np.clip(tt_ - 0.17, 0, None) / 0.05) * 0.3
    sfx(fades(golpe + metal + papel, 0.0005, 0.05), t, 0.2, g)


imprenta(T_PRINTED - 0.05, 0.7)
imprenta(T_PRINTED + 0.6, 0.45)
# grillos en «Congress ignored him»
sfx(st(G.crickets(T_BUT - T_IGNORED + 0.2, r_(), voices=3)) * 0.8, T_IGNORED + 0.1, 0.0, 0.35)
# restaurante (vajilla), teatro (aplausos), tiendas (monedas)
for dt in (0.0, 0.15, 0.4):
    sfx(G.clink(r_(), f0=R.uniform(2400, 3600), dur=0.15, bright=0.8), palabra('restaurants') + 0.2 + dt, -0.4, 0.4)
sfx(G.applause(1.3, r_(), people=24), palabra('theaters') + 0.1, 0.0, 0.35)
for dt in (0.0, 0.08, 0.17, 0.24):
    sfx(G.clink(r_(), f0=R.uniform(3800, 5200), dur=0.2, bright=1.0), palabra('money') + dt, 0.4, 0.4)
# gentío indignado
for k in range(6):
    sfx(G.hurrah(r_(), R.uniform(110, 230), R.uniform(0.85, 1.15)), T_LUCKY + 0.3 + k * 0.22, R.uniform(-0.7, 0.7), 0.22)
sfx(st(lp(G.babble(tb('t9') - ta('t9'), r_(), 150, 1.0, 5.0, 0.9, fmax=3000), 2600)), ta('t9'), 0.0, 0.3)


# taconazo del saludo de los policías
def taconazo(t, g=0.5):
    sfx(hp(G.boot(r_(), 1.0), 150), t, -0.2, g)
    sfx(hp(G.boot(r_(), 0.9), 150), t + 0.03, 0.2, g * 0.8)


taconazo(T_SALUTED - 0.05)
taconazo(ta('t10') + 0.15, 0.4)
# casa: risas de niño
for k in range(3):
    sfx(G.hurrah(r_(), R.uniform(260, 330), R.uniform(1.3, 1.5), kid=True), ta('t11') + 0.4 + k * 0.9, 0.3, 0.18)


def campana(t, g=0.5, f0=196.0):
    n = ns(4.0)
    tt_ = np.arange(n) / SR
    y = sum(a * np.sin(2 * np.pi * f0 * k * tt_) * np.exp(-tt_ / d) for k, a, d in ((0.5, 0.6, 2.2), (1.0, 1.0, 1.6), (1.19, 0.5, 1.0), (1.5, 0.35, 0.8), (2.0, 0.3, 0.6), (2.74, 0.2, 0.4)))
    sfx(fades(y * 0.35, 0.002, 0.3), t, 0.3, g)


# funeral: campana que dobla
campana(ta('t13') + 0.1, 0.5)
campana(ta('t13') + 1.3, 0.4)


def gaviota(t, g=0.3):
    r = r_()
    d = r.uniform(0.35, 0.5)
    n = ns(d)
    f0 = curve(n, [(0, 1100), (d * 0.3, 1650), (d, 900)])
    ph = phase(f0)
    x = sum(np.sin(k * ph) * a for k, a in ((1, 1.0), (2, 0.5), (3, 0.25)))
    x = bp(x, 800, 4000, 1) * curve(n, [(0, 0), (0.03, 1), (d * 0.7, 0.6), (d, 0)])
    sfx(fades(x, 0.003, 0.03), t, r.uniform(-0.7, 0.7), g)


def cascos(t0, t1, g=0.12):
    """caballo al paso que pasa por la calle"""
    r = r_()
    t = t0 + r.uniform(0, 0.3)
    k = 0
    while t < t1:
        m = ns(0.06)
        c = bp(r.standard_normal(m), 600, 3500, 2) * np.exp(-np.arange(m) / SR / 0.01)
        sfx(c, t, -0.5 + 0.2 * np.sin(k * 0.3), g * r.uniform(0.7, 1.0))
        t += (0.18, 0.32)[k % 2]
        k += 1


# ambientes por lugar
def cama(t0, t1, kind):
    d = t1 - t0
    n = ns(d)
    r = r_()
    if kind == 'calle':
        y = np.zeros((2, n))
        for _ in range(3):
            b = G.babble(d, r_(), r.uniform(100, 220), r.uniform(0.9, 1.15), r.uniform(3.6, 4.6), 0.6, fmax=3000)
            y += pan(lp(b, 2200), r.uniform(-0.8, 0.8)) * r.uniform(0.12, 0.25)
        y += st(lp(colored(n, r, 0.8), 500)) * 0.1
        if d > 2.5:
            cascos(t0 + 0.3, t0 + min(d, 4.0) - 0.2)
    elif kind == 'muelle':
        tt_ = np.arange(n) / SR
        swell = 0.55 + 0.45 * np.sin(2 * np.pi * 0.16 * tt_ + r.uniform(0, 6))
        olas = lp(colored(n, r, 1.0), 700) * swell + hp(r.standard_normal(n), 2500, 2) * 0.05 * swell ** 3
        y = np.stack([olas, np.roll(olas, 700)]) * 0.5 + st(G.breeze(d, r_(), level=0.5)) * 0.3
        tg = r.uniform(0.3, 1.2)
        while tg < d - 0.6:
            gaviota(t0 + tg, 0.12)
            tg += r.uniform(1.8, 3.5)
    else:  # casa
        y = st(lp(colored(n, r, 1.0), 300)) * 0.12
    edge = ns(0.25)
    env = np.ones(n)
    env[:edge] = np.linspace(0, 1, edge)
    env[-edge:] = np.linspace(1, 0, edge)
    place(AMB, y * env[None, :], t0)


LUGAR_CAMA = {'sanfran': 'calle', 'muellesf': 'muelle', 'casa': 'casa'}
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
print(f'crashed {T_CRASH:.2f} | ignored {T_IGNORED:.2f} | arrested {T_ARREST:.2f} | unluckily {T_UNLUCK:.2f} | sixty {T_SIXTY:.2f} | built {T_BUILT:.2f}')
