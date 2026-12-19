# Banda sonora de "The Fake Town That Became Real" (Agloe; paso 8 de la skill, opción A: todo sintetizado y original).
# Música: ragtime de pueblo original en fa mayor, 4/4 a 116 bpm: bajo pulsado, piano, escobillas y banjo.
# Sigue la historia:
#   gancho (pizzicato de puntillas y lápiz; golpe en «town»; campanilla y caja registradora en «store») |
#   Nueva York, años 30 (ragtime) | la trampa (pizzicato, lápiz en «Agloe») | «No houses. No people. Just a name.»
#   (viento, grillos y una nota sola por frase) | «shows up» y «Caught red-handed» (golpes, teléfono, puñetazo en la
#   mesa) | «Luckily» (caja de música) | «Unluckily… it's not» (silencio y golpe grave; martillazos y campanilla de
#   la tienda; vuelve el ragtime) | «nobody copied anything» (trombón burlón) | remate (caja de música en menor,
#   portazo en «closed», acorde final en «fake»).
# Mezcla como banda_monedas.py: voz al frente, música y efectos -10 LU bajo la voz, la música queda 6 dB y los
# efectos 4 dB bajo la voz mientras se habla; master -14 LUFS, pico <= -1 dBTP.
# Uso: python banda_agloe.py <carpeta del video> <salida.wav>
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
R = rng(1930)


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
BPM = 116
Q = 60 / BPM
BAR = 4 * Q
PROG = ['F', 'D7', 'Gm7', 'C7']
BAJO = {'F': 41, 'D7': 38, 'Gm7': 43, 'C7': 36, 'Fm': 41, 'Db': 37}
ACORDE = {'F': (65, 69, 72), 'D7': (66, 69, 72), 'Gm7': (65, 67, 70), 'C7': (64, 67, 70), 'Fm': (65, 68, 72), 'Db': (65, 68, 73)}
# melodía original (ragtime de pueblo, 4 compases de 4/4): (compás, tiempo, duración en negras, midi)
MELODIA = [(0, 0, 1, 72), (0, 1, .5, 74), (0, 1.5, .5, 76), (0, 2, 1, 77), (0, 3, 1, 76),
           (1, 0, .5, 74), (1, .5, .5, 72), (1, 1, 1, 69), (1, 2, 1, 66), (1, 3, 1, 69),
           (2, 0, 1, 70), (2, 1, .5, 72), (2, 1.5, .5, 74), (2, 2, 1, 70), (2, 3, 1, 67),
           (3, 0, 1.5, 72), (3, 1.5, .5, 70), (3, 2, 1, 67), (3, 3, 1, 64)]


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


def banjo(f, vel, dur=0.6):
    """banjo: cuerda pulsada muy brillante, cerca del puente"""
    return I.pluck(f, vel, r_(), dur=dur, bright=0.95, pos=0.07)


def ragtime(t0, t1, capas, vel=1.0, desde=0):
    """bajo en 1 y 3, acordes de piano en 2 y 4, escobillas, melodía de banjo o caja de música"""
    k = desde
    t = t0
    while t < t1 - 0.05:
        ch = PROG[k % 4]
        for b in range(4):
            tb_ = t + b * Q
            if tb_ >= t1:
                break
            if 'bajo' in capas and b in (0, 2):
                M.add('bajo', I.pluck(F(BAJO[ch] - (0 if b == 0 else -7)), 0.75 * vel, r_(), dur=0.5, bright=0.35), tb_, -0.1)
            if 'piano' in capas and b in (1, 3):
                for i, m in enumerate(ACORDE[ch]):
                    M.add('piano', I.pluck(F(m), 0.3 * vel, r_(), dur=0.35, bright=0.55, pos=0.13), tb_ + i * 0.006, -0.3 + 0.3 * i)
            if 'escobillas' in capas:
                M.add('escobillas', I.brush(0.5 * vel if b in (1, 3) else 0.25 * vel, r_(), dur=0.3, swish=b in (0, 2)), tb_, 0.2)
        for nombre in ('melodia', 'cajita'):
            if nombre not in capas:
                continue
            for (c, beat, d, m) in MELODIA:
                if c != k % 4:
                    continue
                tn = t + beat * Q
                if tn < t1:
                    if nombre == 'melodia':
                        M.add('melodia', banjo(F(m), 0.55 * vel, dur=max(0.35, d * Q * 1.3)), tn, 0.15)
                        M.add('melodia', banjo(F(m + 12), 0.2 * vel, dur=0.3), tn + 0.012, 0.25)
                    else:
                        M.add('cajita', I.musicbox(F(m + 12), 0.5 * vel, r_(), dur=1.2), tn, 0.2)
        k += 1
        t += BAR
    return t


def sigilo(t0, t1, vel=0.8):
    """pizzicato de puntillas (la trampa)"""
    notas = [41, 44, 43, 42, 41, 48, 47, 46]
    t = t0
    k = 0
    while t < t1 - 0.05:
        M.add('bajo', I.pluck(F(notas[k % 8]), 0.75 * vel, r_(), dur=0.35, bright=0.5), t, -0.15 if k % 2 else 0.15)
        t += Q / 2 if k % 4 != 3 else Q
        k += 1


def golpe(t, m=(29, 36), vel=0.8):
    for i, n in enumerate(m):
        M.add('stab', I.brass(F(n), 0.6, vel - 0.1 * i, r_(), 'stab', fall=-2), t + i * 0.004, -0.1 + 0.2 * i)
    M.add('tim', I.timpani(F(41), vel + 0.1, r_()), t, 0.0)


def wahwah(t, vel=0.45):
    """trombón burlón que cae: «ups»"""
    for k, m in enumerate((53, 52, 51, 50)):
        M.add('trompas', I.brass(F(m), 0.32 if k < 3 else 0.9, vel, r_(), 'soft', fall=-3 if k == 3 else 0), t + k * 0.34, 0.1)


def ding(t, m, vel=0.6):
    M.add('cajita', I.glock(F(m), vel, r_(), dur=1.6), t, 0.2)


T_TOWN = palabra('town')
T_EXIST = palabra('exist')
T_STORE1 = palabra('store')
T_NEWYORK = palabra('new')
T_RIVALS = palabra('rivals')
T_SO = palabra('so', T_RIVALS)
T_AGLOE1 = palabra('agloe')
T_NO1 = palabra('no', T_AGLOE1)
T_PEOPLE = palabra('people')
T_NAME = palabra('name')
T_IF = palabra('if')
T_STOLEN = palabra('stolen')
T_YEARS = palabra('years')
T_SHOWS = palabra('shows')
T_RAND1 = palabra('rand')
T_CAUGHT = palabra('caught')
T_THREATEN = palabra('threaten')
T_SUE = palabra('sue')
T_LUCK = palabra('luckily')
T_UNLUCK = palabra('unluckily')
T_NOT = palabra('not', T_UNLUCK)
T_BUILT = palabra('built')
T_STORE2 = palabra('store', T_BUILT)
T_NAMED = palabra('named')
T_HERES = palabra("here's")
T_COPIED1 = palabra('copied')
T_SO2 = palabra('so', T_COPIED1)
T_NOBODY = palabra('nobody')
T_THEN = palabra('then', T_NOBODY)
T_CLOSED = palabra('closed')
T_FAKE_FIN = palabra('fake', T_CLOSED)

# gancho: pizzicato de puntillas (la trampa), golpe en «town», campanilla de tienda en «store»
M.add('pad', I.pad([F(41), F(48), F(53)], ta('t3') + 0.2, 0.3, r_(), att=0.05, rel=0.3, warm=500), 0.0)
sigilo(0.05, T_TOWN - 0.1)
golpe(T_TOWN - 0.02, (29, 36), 0.75)
golpe(T_STORE1 - 0.02, (41, 48), 0.7)
# Nueva York, años 30: el ragtime completo
ragtime(T_NEWYORK - 0.05, T_SO - 0.1, {'bajo', 'piano', 'escobillas', 'melodia'}, vel=0.85)
# la trampa: pizzicato de puntillas
sigilo(T_SO - 0.05, T_NO1 - 0.1, vel=0.8)
ding(T_AGLOE1, 84, 0.55)
# «No houses. No people. Just a name.»: casi silencio, una nota sola por frase
for t_, m in ((T_NO1, 77), (T_PEOPLE - 0.25, 74), (T_NAME - 0.05, 72)):
    ding(t_, m, 0.55)
M.add('pad', I.pad([F(53), F(60)], T_IF - T_NO1, 0.25, r_(), att=0.4, rel=0.4, warm=500), T_NO1)
# «If Agloe appears…»: pizzicato y golpe en «stolen»
sigilo(T_IF - 0.05, T_STOLEN - 0.1, vel=0.7)
golpe(T_STOLEN - 0.02, (36, 43), 0.6)
# «Years later, it shows up…»: tensión, golpe en «shows», otro en «Rand»
M.add('pad', I.pad([F(41), F(47), F(53)], T_CAUGHT - T_YEARS, 0.35, r_(), att=0.3, rel=0.2, warm=450,
                   trem=lambda t: 1 + 0.15 * np.sin(2 * np.pi * 4 * t)), T_YEARS)
golpe(T_SHOWS - 0.02, (29, 35), 0.85)
golpe(T_RAND1 - 0.02, (36, 42), 0.6)
# «Caught red-handed!»: golpe fuerte; ragtime enfadado hasta «sue»
golpe(T_CAUGHT - 0.02, (29, 36), 0.9)
ragtime(T_CAUGHT + 0.3, T_LUCK - 0.05, {'bajo', 'piano', 'escobillas'}, vel=0.8, desde=2)
# «Luckily, Agloe is fake. Easy case.»: caja de música alegre
ragtime(T_LUCK - 0.05, T_UNLUCK - 0.1, {'cajita', 'bajo'}, vel=0.7)
# «Unluckily… it's not fake anymore»: silencio y golpe grave en «not»; vuelve el ragtime con la tienda
golpe(T_NOT - 0.02, (24, 31), 0.85)
M.add('pad', I.pad([F(41), F(48), F(56)], T_NAMED - T_NOT, 0.35, r_(), att=0.4, rel=0.3, warm=450), T_NOT + 0.1)
ragtime(T_NAMED - 0.05, T_HERES - 0.05, {'bajo', 'piano', 'escobillas', 'melodia'}, vel=0.8)
# «Here's the thing…»: pizzicato pensativo; golpe en «copied»
sigilo(T_HERES - 0.05, T_COPIED1 - 0.1, vel=0.6)
golpe(T_COPIED1 - 0.02, (36, 43), 0.6)
# «So Rand McNally says the town is real now… and nobody copied anything.»: ragtime suave y trombón burlón
ragtime(T_SO2 - 0.05, T_NOBODY - 0.1, {'bajo', 'piano'}, vel=0.6)
wahwah(T_NOBODY - 0.05, 0.5)
# remate: caja de música en menor, puerta que se cierra en «closed», acorde final en «fake»
for k, (m, dt) in enumerate(((72, 0.0), (68, 0.5), (65, 1.0), (60, 1.5))):
    M.add('cajita', I.musicbox(F(m + 12), 0.45, r_(), dur=1.4), T_THEN + dt, 0.2)
M.add('pad', I.pad([F(41), F(48), F(56)], DUR - T_THEN + 0.5, 0.3, r_(), att=0.5, rel=0.6, warm=500), T_THEN)
golpe(T_FAKE_FIN - 0.02, (29, 36), 0.7)
for i, m in enumerate((53, 56, 60, 65)):
    M.add('trompas', I.brass(F(m), 1.6, 0.4, r_(), 'horn'), T_FAKE_FIN + i * 0.004, -0.3 + 0.2 * i)


def mezcla_musica():
    sala = make_ir(1.2, 7, hf=0.6)
    envio = {'bajo': 0.15, 'piano': 0.25, 'escobillas': 0.15, 'melodia': 0.25, 'cajita': 0.45, 'stab': 0.2, 'tim': 0.15, 'pad': 0.3, 'trompas': 0.25}
    nivel = {'bajo': 0.55, 'piano': 0.4, 'escobillas': 0.35, 'melodia': 0.55, 'cajita': 0.55, 'stab': 0.4, 'tim': 0.5, 'pad': 0.45, 'trompas': 0.45}
    seco = np.zeros((2, N))
    hum = np.zeros((2, N))
    for k, x in M.capas.items():
        seco += x * nivel[k]
        hum += x * nivel[k] * envio[k]
    seco += convolve_st(hum, sala)[:, :N] * 0.6
    out = seco
    # silencio: de «Unluckily…» a «not»
    a, b = ns(T_UNLUCK - 0.05), ns(T_NOT - 0.03)
    cola = out[:, a - ns(0.05):a].copy()
    out[:, a:b] = 0.0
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


def lapiz(t, n=5, g=0.4, p=0.1):
    """lápiz rascando el papel del mapa: trazos cortos"""
    for k in range(n):
        d = R.uniform(0.12, 0.25)
        m = ns(d)
        tt_ = np.arange(m) / SR
        x = bp(R.standard_normal(m), 3000, 9000, 2) * np.sin(np.pi * tt_ / d) ** 1.2 * (1 + 0.6 * np.sin(2 * np.pi * R.uniform(25, 45) * tt_))
        sfx(x * 0.35, t + k * 0.22, p, g)


def campanilla(t, g=0.45):
    """campanilla de la puerta de la tienda"""
    for k, f0 in enumerate((2637, 3136, 2637, 3136)):
        sfx(G.clink(r_(), f0=f0, dur=0.5, bright=0.7), t + k * 0.07, 0.25, g * (1 - 0.15 * k))


def caja_registradora(t, g=0.5):
    sfx(G.clink(r_(), f0=1500, dur=0.08, bright=0.5), t, -0.2, g * 0.6)
    sfx(bp(G.rattle(0.15, r_(), density=80), 1500, 6000), t + 0.05, -0.2, g * 0.5)
    sfx(I.glock(F(96), 0.8, r_(), dur=1.0), t + 0.2, -0.2, g * 0.6)


def telefono(t, g=0.4, rings=2):
    """timbre de teléfono de los años 30: martillo que golpea dos campanas muy rápido"""
    for k in range(rings):
        t0 = t + k * 0.9
        for j in range(int(0.55 / 0.04)):
            sfx(G.clink(r_(), f0=1900 if j % 2 else 2300, dur=0.09, bright=0.8), t0 + j * 0.04, 0.3, g)


def portazo(t, g=0.6):
    sfx(G.creak(0.6, r_(), rate0=90, rate1=150), t - 0.6, 0.2, g * 0.5)
    sfx(G.push_thump(r_()), t, 0.1, g)
    impacto(t, g * 0.4)


for t in P['tomas']:
    if t.get('entrada') in ('destello', 'corte'):
        whoosh(t['a'] / FPS, 0.9)
    elif t.get('entrada', 'fundido') == 'fundido' and t['a'] > 0:
        whoosh(t['a'] / FPS + 0.05, 0.5, lento=True)
    if t.get('zoom'):
        whoosh(t['a'] / FPS + 0.4, 0.7)
    for z in t.get('zooms', []):
        # el zoom con foco arranca muy rápido (curva 'salida', ~15 cuadros): el pico del whoosh va a +0.1 s
        whoosh(z['f'] / FPS + (0.1 if z.get('foco') else 0.18), 0.8 if z.get('foco') else 0.7)
    for l in t.get('lineas', []):
        # líneas de velocidad: whoosh corto y golpe seco
        whoosh(l['f'] / FPS + 0.06, 0.6)
        impacto(l['f'] / FPS + 0.03, 0.35)
    if t.get('cifra'):
        impacto(t['cifra']['f'] / FPS + 0.03, 0.7)
    # planos detalle: latigazo de entrada con roce de papel, sello que cae (golpe seco), raya de rotulador
    for ins in t.get('insertos', []):
        t0 = ins['a'] / FPS
        whoosh(t0 + 0.12, 0.75)
        if ins['tipo'] in ('papel', 'mapa', 'periodico', 'telegrama'):
            sfx(bp(G.rattle(0.35, r_(), density=30), 900, 7000), t0 + 0.02, 0.15, 0.3)
        for p_ in ins['pasos']:
            tp = p_['f'] / FPS
            if p_.get('sello'):
                sfx(G.hammer_hit(r_(), big=0.9), tp + 3 / FPS, 0.0, 0.5)
                impacto(tp + 3 / FPS, 0.45)
            if p_.get('tachar'):
                lapiz(tp, 1, 0.55)
            if p_.get('texto') and p_['f'] > ins['a'] + 3:
                whoosh(tp + 0.08, 0.35)

# gancho: el lápiz dibuja el pueblo; golpe en «town»; la tienda abre (campanilla y caja) en «store»
lapiz(0.1, 6, 0.45)
impacto(T_TOWN - 0.02, 0.6)
impacto(T_STORE1 - 0.02, 0.5)
campanilla(T_STORE1 + 0.05)
caja_registradora(T_STORE1 + 0.35, 0.45)
# la trampa: el lápiz pone Agloe en el mapa
lapiz(T_AGLOE1 - 0.15, 4, 0.5)
# Rand McNally: papel que se despliega
sfx(bp(G.rattle(0.5, r_(), density=25), 800, 6000), T_SHOWS - 0.3, 0.1, 0.35)
impacto(T_SHOWS - 0.02, 0.7)
# «Caught red-handed! They threaten to sue.»: golpe, teléfono, puñetazo en la mesa
impacto(T_CAUGHT - 0.02, 0.8)
telefono(T_THREATEN - 0.25, 0.3, 1)
sfx(G.hammer_hit(r_(), big=1.2), T_SUE + 0.05, 0.0, 0.6)
# «Unluckily… it's not fake anymore»: golpe; martillazos al construir la tienda; campanilla en «store»
impacto(T_NOT - 0.02, 0.8)
for k in range(3):
    sfx(G.hammer_hit(r_(), big=0.8), T_BUILT - 0.1 + k * 0.18, R.uniform(-0.4, 0.4), 0.45)
campanilla(T_STORE2 + 0.05, 0.4)
# «nobody copied anything»
sfx(G.oof(r_(), 'oh', base=150), T_NOBODY + 0.9, -0.3, 0.15)
# remate: la puerta de la tienda se cierra en «closed»
portazo(T_CLOSED + 0.1, 0.6)


def cama(t0, t1, kind):
    d = t1 - t0
    n = ns(d)
    r = r_()
    y = st(lp(colored(n, r, 1.0), 300)) * 0.12
    if kind == 'campo':
        y += st(G.breeze(d, r_(), level=0.7)) * 0.45
        y += st(G.bird_chirps(d, r_(), density=0.35)) * 0.35
    if kind == 'vacio':
        y += st(G.breeze(d, r_(), level=1.0, gust=0.3)) * 0.6
        y += st(G.crickets(d, r_(), voices=3)) * 0.25
    if kind == 'oficina':
        tic = np.zeros(n)
        for k in range(int(d / 0.5)):
            i = ns(k * 0.5)
            m = min(ns(0.02), n - i)
            tic[i:i + m] += hp(r.standard_normal(m), 3000) * np.exp(-np.arange(m) / SR / 0.003) * (0.6 if k % 2 else 0.4)
        y += st(tic) * 0.4
    edge = ns(0.25)
    env = np.ones(n)
    env[:edge] = np.linspace(0, 1, edge)
    env[-edge:] = np.linspace(1, 0, edge)
    place(AMB, y * env[None, :], t0)


AMBIENTE = {t['id']: ('oficina' if t['lugar'] == 'mapas' else 'campo') for t in P['tomas']}
AMBIENTE['t5'] = 'vacio'
grupos = []
for t in P['tomas']:
    k = AMBIENTE.get(t['id'], 'oficina')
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
mus *= dbg(Lv - 7.0 - integrated(mus))  # más presente: la voz emocionada pide música con energía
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


mus = bajo_voz(mus, 5.0)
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
print(f'town {T_TOWN:.2f} | store {T_STORE1:.2f} | shows {T_SHOWS:.2f} | caught {T_CAUGHT:.2f} | unluckily {T_UNLUCK:.2f} | not {T_NOT:.2f} | closed {T_CLOSED:.2f}')
