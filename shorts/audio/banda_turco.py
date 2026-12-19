# Banda sonora de "The Mechanical Turk" (paso 8 de la skill, opción A: todo sintetizado y original).
# Música: minueto original en re menor, 3/4 a 126 bpm, de corte de palacio: clavecín (cuerda pulsada brillante),
# bajo pulsado y melodía de caja de música. Sigue la historia:
#   gancho (golpe de pieza, colchón tenso, golpe en «beat Napoleon») | «a man hiding in a box» (pizzicato sigiloso)
#   | Viena (minueto) | «rolls out the Turk» (ruedas, fanfarria corta, campanita en «wins») | puertas (crujido y
#   relojería) | Franklin (piezas) | Napoleón hace trampa (pizzicato sigiloso, mecanismo que niega, pieza que vuelve)
#   | «loses anyway» (golpe y silencio) | «Luckily» (caja de música) | «Unluckily… it isn't» (silencio, golpe grave,
#   dron, vela, asiento que se desliza) | giro (minueto juguetón, aplauso) | remate: tic-tac, silencio en «It's
#   called…» y acorde final mayor en «Mechanical Turk».
# Mezcla como banda_norton.py: voz al frente, música y efectos -10 LU bajo la voz, la música queda 6 dB y los
# efectos 4 dB bajo la voz mientras se habla; master -14 LUFS, pico <= -1 dBTP.
# Uso: python banda_turco.py <carpeta del video> <salida.wav>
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
R = rng(1770)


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
BPM = 126
Q = 60 / BPM
BAR = 3 * Q
PROG = ['Dm', 'Gm', 'A', 'Dm']
BAJO = {'Dm': 38, 'Gm': 43, 'A': 45, 'D': 38}
ACORDE = {'Dm': (62, 65, 69), 'Gm': (62, 67, 70), 'A': (61, 64, 69), 'D': (62, 66, 69)}
# melodía original del minueto, 4 compases de 3/4: (compás, tiempo, duración en negras, midi)
MELODIA = [(0, 0, 1, 69), (0, 1, 1, 74), (0, 2, 1, 77),
           (1, 0, 1.5, 79), (1, 1.5, .5, 77), (1, 2, 1, 74),
           (2, 0, 1, 76), (2, 1, 1, 73), (2, 2, 1, 69),
           (3, 0, 2, 74), (3, 2, .5, 76), (3, 2.5, .5, 77)]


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
    notas = [38, 41, 40, 39, 38, 45, 44, 43]
    t = t0
    k = 0
    while t < t1 - 0.05:
        M.add('bajo', I.pluck(F(notas[k % 8]), 0.75 * vel, r_(), dur=0.35, bright=0.5), t, -0.15 if k % 2 else 0.15)
        t += Q / 2 if k % 4 != 3 else Q
        k += 1


def golpe(t, m=(38, 45), vel=0.8):
    for i, n in enumerate(m):
        M.add('stab', I.brass(F(n), 0.6, vel - 0.1 * i, r_(), 'stab', fall=-2), t + i * 0.004, -0.1 + 0.2 * i)
    M.add('tim', I.timpani(F(38), vel + 0.1, r_()), t, 0.0)


def fanfarria(t, vel=0.45, final=False):
    notas = ((0, 0.16, (62, 69)), (0.2, 0.16, (66, 69)), (0.4, 0.75 if not final else 2.4, (62, 66, 69, 74)))
    for dt, d, acorde in notas:
        for i, m in enumerate(acorde):
            M.add('trompas', I.brass(F(m), d, vel, r_(), 'horn'), t + dt + i * 0.004, -0.3 + 0.2 * i)


T_BEAT = palabra('beat')
T_BOX = palabra('box')
T_ROLLS = palabra('rolls')
T_WINS = palabra('wins')
T_OPENS = palabra('opens')
T_NOTHING = palabra('nothing')
T_BEATS = palabra('beats')
T_PLAYS = palabra('plays', ta('t7'))
T_CHEATS = palabra('cheats')
T_SHAKES = palabra('shakes')
T_BACK = palabra('back', T_SHAKES)
T_LOSES = TOMAS['t9']['golpes'][0] / FPS if TOMAS['t9'].get('golpes') else palabra('loses')
T_LUCK = palabra('luckily')
T_UNLUCK = palabra('unluckily')
T_ISNT = palabra("isn't")
T_SLIDING = palabra('sliding')
T_HERES = palabra("here's")
T_EVERYONE = palabra('everyone')
T_HAND = palabra('hand')
T_CALLED = palabra('called')
T_MECH = palabra('mechanical')

# gancho: colchón tenso y golpe en «beat Napoleon»
M.add('pad', I.pad([F(38), F(45), F(50)], ta('t2') + 0.2, 0.35, r_(), att=0.05, rel=0.3, warm=500), 0.0)
golpe(T_BEAT - 0.02, (38, 44), 0.75)
# «and the robot was a man hiding in a box»: pizzicato de puntillas y golpe en «box»
sigilo(ta('t2') + 0.05, T_BOX)
M.add('cajita', I.musicbox(F(81), 0.5, r_(), dur=1.4), T_BOX, 0.2)
M.add('stab', I.brass(F(50), 0.35, 0.5, r_(), 'stab'), T_BOX, 0.0)
# Viena: minueto de corte
minueto(ta('t3'), ta('t4'), {'bajo', 'clave', 'melodia'}, vel=0.85)
# «rolls out the Turk»: fanfarria corta y el minueto sigue; campanita en «wins»
fanfarria(T_ROLLS - 0.42, 0.42)
minueto(T_ROLLS + 0.5, ta('t5'), {'bajo', 'clave', 'melodia'}, vel=0.85, desde=0)
M.add('cajita', I.glock(F(86), 0.6, r_(), dur=1.4), T_WINS, 0.2)
M.add('cajita', I.glock(F(93), 0.45, r_(), dur=1.4), T_WINS + 0.09, 0.2)
# puertas: el minueto sin melodía bajo la relojería
minueto(ta('t5'), ta('t7'), {'bajo', 'clave'}, vel=0.7, desde=1)
# Napoleón: pizzicato de trampa
sigilo(ta('t7') + 0.05, ta('t9') - 0.05, vel=0.75)
M.add('stab', I.brass(F(57), 0.25, 0.45, r_(), 'stab'), T_CHEATS, 0.1)
# «loses anyway»: golpe y silencio
golpe(T_LOSES - 0.02, (38, 41), 0.85)
# «Luckily, it's just a machine»: caja de música
minueto(T_LUCK - 0.05, T_UNLUCK - 0.1, {'cajita'}, vel=0.8, desde=0)
# «Unluckily… it isn't»: silencio, golpe grave en «isn't», dron
golpe(T_ISNT - 0.02, (26, 33), 0.8)
M.add('pad', I.pad([F(38), F(45), F(53)], ta('t12') - T_ISNT, 0.4, r_(), att=0.8, rel=0.4, warm=450,
                   trem=lambda t: 1 + 0.12 * np.sin(2 * np.pi * 1.2 * t)), T_ISNT + 0.1)
for b in range(int((ta('t12') - T_ISNT - 0.6) / 0.9)):
    M.add('tim', I.timpani(F(38), 0.25, r_(), dur=0.8), T_ISNT + 0.6 + b * 0.9, 0.0)
# giro: el minueto vuelve juguetón
minueto(T_HERES - 0.05, ta('t13'), {'bajo', 'clave', 'melodia', 'cajita'}, vel=0.8)
# remate: colchón y tic-tac; silencio en «It's called…»; acorde final mayor en «Mechanical Turk»
M.add('pad', I.pad([F(38), F(50), F(53)], T_CALLED - ta('t13') - 0.2, 0.3, r_(), att=0.4, rel=0.2, warm=500), ta('t13'))
fanfarria(T_MECH - 0.42, 0.5, final=True)
M.add('tim', I.timpani(F(38), 0.8, r_()), T_MECH - 0.02, 0.0)
M.add('cajita', I.glock(F(86), 0.6, r_(), dur=2.0), T_MECH + 0.0, 0.2)
M.add('cajita', I.glock(F(90), 0.5, r_(), dur=2.0), T_MECH + 0.12, 0.2)
M.add('cajita', I.glock(F(93), 0.5, r_(), dur=2.0), T_MECH + 0.24, 0.2)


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
    # silencios: tras «loses anyway» (solo el golpe), en «Unluckily…» hasta «isn't», en «It's called…»
    for t0, t1, con_golpe in ((T_LOSES - 0.02, T_LUCK - 0.05, True), (T_UNLUCK - 0.05, T_ISNT - 0.02, False),
                              (T_CALLED - 0.1, T_MECH - 0.45, False)):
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


def pieza(t, g=0.6, p=0.0, fuerte=1.0):
    """pieza de ajedrez de madera que golpea el tablero"""
    r = r_()
    n = ns(0.18)
    tt_ = np.arange(n) / SR
    f0 = r.uniform(820, 1100)
    tono = sum(a * np.sin(2 * np.pi * f0 * k * tt_) * np.exp(-tt_ / d) for k, a, d in ((1, 1.0, 0.018), (2.3, 0.45, 0.01), (3.9, 0.2, 0.006)))
    clic = bp(r.standard_normal(n), 1500, 6000, 1) * np.exp(-tt_ / 0.003) * 0.8 * fuerte
    golpe_ = lp(r.standard_normal(n), 400, 2) * np.exp(-tt_ / 0.02) * 0.6 * fuerte
    sfx(fades(tono + clic + golpe_, 0.0003, 0.03), t, p, g)


def mecanismo(t, dur=0.45, g=0.4, p=0.0):
    """giro del autómata: engranajes (nube de clics metálicos) y crujido de madera"""
    sfx(bp(G.rattle(dur, r_(), density=70, heavy=True), 600, 6000), t, p, g * 0.7)
    sfx(G.creak(dur, r_(), rate0=140, rate1=90, scale=1.4), t, p, g)


def tictac(t0, t1, g=0.25, paso=0.5):
    k = 0
    t = t0
    while t < t1:
        sfx(G.clink(r_(), f0=2600 if k % 2 == 0 else 2100, dur=0.08, bright=0.4), t, 0.25 if k % 2 == 0 else -0.25, g)
        t += paso
        k += 1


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

# gancho: pieza golpeada de entrada y otra en «beat»
pieza(0.03, 0.9, 0.1, 1.3)
pieza(T_BEAT - 0.03, 0.8, -0.1, 1.2)
impacto(T_BEAT - 0.02, 0.6)
# la caja: crujido de madera al abrirse el corte
sfx(G.creak(0.5, r_(), rate0=90, rate1=150), ta('t2') + 0.05, 0.0, 0.5)
# «rolls out the Turk»: ruedas sobre el mármol
n = ns(1.6)
tt_ = np.arange(n) / SR
rueda = lp(colored(n, r_(), 1.2), 260) * (0.6 + 0.4 * np.sin(2 * np.pi * 7 * tt_)) * np.clip(tt_ / 0.2, 0, 1) * np.clip((1.6 - tt_) / 0.4, 0, 1)
sfx(st(rueda) * 1.2, T_ROLLS - 0.1, 0.0, 0.5)
sfx(G.creak(1.2, r_(), rate0=60, rate1=70, scale=0.8), T_ROLLS, -0.3, 0.25)
# la corte se asombra en «wins»
for k in range(4):
    sfx(G.whoa(r_(), base=R.uniform(110, 220)), T_WINS + 0.15 + k * 0.07, R.uniform(-0.7, 0.7), 0.16)
# puertas que crujen y relojería a la vista
sfx(G.creak(0.6, r_(), rate0=120, rate1=200, scale=1.1), T_OPENS + 0.05, -0.4, 0.45)
sfx(G.creak(0.6, r_(), rate0=130, rate1=210, scale=1.0), T_OPENS + 0.25, 0.4, 0.4)
tictac(T_NOTHING - 0.3, ta('t6'), 0.3, 0.13)
sfx(bp(G.rattle(ta('t6') - T_NOTHING, r_(), density=25), 1500, 7000), T_NOTHING, 0.0, 0.25)
# Franklin: dos jugadas
pieza(T_BEATS - 0.25, 0.55, 0.3)
pieza(T_BEATS + 0.1, 0.65, -0.2)
sfx(G.oof(r_(), 'oh', base=120), palabra('franklin') + 0.45, 0.3, 0.25)
# Napoleón hace trampa (pieza que se arrastra), el Turco niega y la devuelve
pieza(T_CHEATS - 0.05, 0.5, 0.35, 0.8)
mecanismo(T_SHAKES, 0.35, 0.45, -0.2)
mecanismo(T_SHAKES + 0.4, 0.35, 0.4, 0.2)
pieza(T_BACK + 0.02, 0.75, -0.1, 1.2)
sfx(G.whoa(r_(), base=130), T_BACK + 0.35, 0.3, 0.22)
# «loses anyway»: piezas que caen y gruñido
impacto(T_LOSES - 0.02, 0.8)
sfx(G.rattle(0.5, r_(), density=40, heavy=True), T_LOSES + 0.02, 0.0, 0.35)
sfx(G.oof(r_(), 'ugh', base=125), T_LOSES + 0.35, 0.2, 0.3)
# «Luckily, it's just a machine»: tic-tac
tictac(T_LUCK, T_UNLUCK - 0.2, 0.2, 0.25)
# dentro de la caja: vela que chisporrotea y el asiento que se desliza
n = ns(ta('t12') - T_ISNT)
chis = np.zeros(n)
r = r_()
for tm in np.sort(r.uniform(0, n / SR, int(n / SR * 6))):
    k = ns(tm)
    m = min(ns(0.01), n - k)
    chis[k:k + m] += hp(r.standard_normal(m), 2500) * np.exp(-np.arange(m) / SR / 0.002) * r.uniform(0.2, 1.0)
sfx(st(chis), T_ISNT + 0.1, 0.0, 0.2)
sfx(G.creak(0.7, r_(), rate0=70, rate1=120, scale=0.9), T_SLIDING, 0.0, 0.5)
sfx(lp(colored(ns(0.7), r_(), 1.0), 500) * 0.6, T_SLIDING, 0.0, 0.4)
# giro: la corte aplaude al «títere»
sfx(G.applause(1.6, r_(), people=18), T_EVERYONE + 0.1, 0.0, 0.3)
# remate: tic-tac hasta el silencio
tictac(ta('t13') + 0.1, T_CALLED - 0.1, 0.25, 0.5)


def cama(t0, t1, kind):
    d = t1 - t0
    n = ns(d)
    r = r_()
    y = st(lp(colored(n, r, 1.0), 300)) * 0.12
    if kind == 'corte':
        for _ in range(3):
            b = G.babble(d, r_(), r.uniform(100, 230), r.uniform(0.9, 1.15), r.uniform(3.2, 4.2), 0.45, fmax=2600)
            y += pan(lp(b, 1800), r.uniform(-0.8, 0.8)) * r.uniform(0.06, 0.12)
    edge = ns(0.25)
    env = np.ones(n)
    env[:edge] = np.linspace(0, 1, edge)
    env[-edge:] = np.linspace(1, 0, edge)
    place(AMB, y * env[None, :], t0)


# la corte murmura salvo dentro de la caja (t2, t11) y en el remate
grupos = []
for t in P['tomas']:
    k = 'caja' if t['id'] in ('t2', 't11', 't13') else 'corte'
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
print(f'beat {T_BEAT:.2f} | rolls {T_ROLLS:.2f} | loses {T_LOSES:.2f} | unluckily {T_UNLUCK:.2f} | isn\'t {T_ISNT:.2f} | mechanical {T_MECH:.2f}')
