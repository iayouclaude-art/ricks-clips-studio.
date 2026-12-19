# Banda sonora de "The Theft That Made the Mona Lisa Famous" (paso 8 de la skill, opción A: todo sintetizado y original).
# Música original: vals musette de París (acordeón de dos lengüetas desafinadas, bajo y acorde «um-pa-pa») en re menor
# y fa mayor a 168 bpm (3/4), y pizzicato de puntillas para el golpe nocturno.
# Sigue la historia:
#   gancho (pizzicato; golpe en «stole») | «Paris, 1911» (floritura de acordeón) | el escondite y el robo (pizzicato de
#   puntillas, chirrido de la puerta del almacén, ganchos que suenan) | «The door is locked» (picaporte, golpe y
#   silencio) | el fontanero (acordeón alegre, llaves y chirrido) | «Nobody notices…» (reloj y caja de música lenta) |
#   «the newspapers EXPLODE» (golpe, platillo, vals completo y gentío en la cola; trombón burlón en «empty wall») |
#   «PICASSO» (golpe) | «Luckily…» (caja de música, llaman a la puerta) | «Unluckily…» (silencio hasta «with», golpe y
#   trombón burlón) | Florencia (pizzicato y golpe en «caught») | remate (caja de música en menor tras el suspiro, vals
#   y aplausos en «famous», acorde final en «world»).
# Mezcla como banda_agloe.py: voz al frente, música -7 LU y efectos -10 LU bajo la voz, la música queda 5 dB y los
# efectos 4 dB bajo la voz mientras se habla; master -14 LUFS, pico <= -1 dBTP.
# Uso: python banda_monalisa.py <carpeta del video> <salida.wav>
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
R = rng(1911)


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
BPM = 168
Q = 60 / BPM
BAR = 3 * Q
# vals musette: (acorde, bajo midi) por compás
PROG_V = [('Dm', 38), ('A7', 33), ('A7', 33), ('Dm', 38), ('Gm', 43), ('Dm', 38), ('A7', 33), ('Dm', 38)]
PROG_F = [('F', 41), ('C7', 36), ('C7', 36), ('F', 41), ('Bb', 46), ('F', 41), ('C7', 36), ('F', 41)]
ACORDE = {'Dm': (62, 65, 69), 'A7': (61, 64, 67), 'Gm': (62, 67, 70), 'F': (65, 69, 72), 'C7': (64, 67, 70), 'Bb': (65, 70, 74)}
# melodía original del vals (8 compases de 3/4): (compás, tiempo, negras, midi)
MEL_V = [(0, 0, 1, 74), (0, 1, 1, 76), (0, 2, 1, 77), (1, 0, 2, 76), (1, 2, 1, 73), (2, 0, 1, 69), (2, 1, 1, 73), (2, 2, 1, 76),
         (3, 0, 3, 74), (4, 0, 1, 79), (4, 1, 1, 77), (4, 2, 1, 74), (5, 0, 2, 77), (5, 2, 1, 74), (6, 0, 1, 73), (6, 1, 1, 76),
         (6, 2, 1, 79), (7, 0, 3, 74)]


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


def acordeon(fs, dur, vel=0.5):
    """acordeón musette: lengüetas desafinadas (~11 cents) que baten, fuelle con un poco de trémolo"""
    return I.pad(fs, dur, vel, r_(), att=0.025, rel=0.09, warm=2600, detune=11.0,
                 trem=lambda t: 1 + 0.1 * np.sin(2 * np.pi * 5.6 * t))


def vals(t0, t1, mayor=False, capas=('bajo', 'acordes', 'melodia'), vel=1.0, desde=0):
    """um-pa-pa: bajo en 1, acorde de acordeón corto en 2 y 3, melodía de acordeón"""
    prog = PROG_F if mayor else PROG_V
    sube = 3 if mayor else 0
    k = desde
    t = t0
    while t < t1 - 0.05:
        ch, b = prog[k % 8]
        for beat in range(3):
            tb_ = t + beat * Q
            if tb_ >= t1:
                break
            if 'bajo' in capas and beat == 0:
                M.add('bajo', I.pluck(F(b), 0.8 * vel, r_(), dur=0.45, bright=0.3), tb_, -0.1)
            if 'acordes' in capas and beat > 0:
                M.add('acordes', acordeon([F(m) for m in ACORDE[ch]], Q * 0.45, 0.32 * vel), tb_, -0.25)
        if 'melodia' in capas:
            for (c, beat, d, m) in MEL_V:
                if c != k % 8:
                    continue
                tn = t + beat * Q
                if tn < t1:
                    M.add('melodia', acordeon([F(m + sube)], min(d * Q * 0.92, t1 - tn), 0.55 * vel), tn, 0.2)
        if 'cajita' in capas:
            for (c, beat, d, m) in MEL_V:
                if c == k % 8 and t + beat * Q < t1:
                    M.add('cajita', I.musicbox(F(m + sube + 12), 0.5 * vel, r_(), dur=1.2), t + beat * Q, 0.2)
        k += 1
        t += BAR
    return t


def floritura(t, vel=0.7):
    """subida rápida de acordeón (París)"""
    for i, m in enumerate((62, 65, 69, 74, 77, 81)):
        M.add('melodia', acordeon([F(m)], 0.09 if i < 5 else 0.5, vel), t + i * 0.055, 0.15)
    M.add('acordes', acordeon([F(m) for m in (62, 65, 69)], 0.55, 0.3 * vel), t + 0.3, -0.25)


def sigilo(t0, t1, vel=0.8):
    """pizzicato de puntillas (el golpe nocturno)"""
    notas = [38, 41, 40, 39, 38, 45, 44, 43]
    t = t0
    k = 0
    q = 60 / 132
    while t < t1 - 0.05:
        M.add('bajo', I.pluck(F(notas[k % 8]), 0.75 * vel, r_(), dur=0.35, bright=0.5), t, -0.15 if k % 2 else 0.15)
        t += q / 2 if k % 4 != 3 else q
        k += 1


def golpe(t, m=(26, 33), vel=0.8):
    for i, n in enumerate(m):
        M.add('stab', I.brass(F(n), 0.6, vel - 0.1 * i, r_(), 'stab', fall=-2), t + i * 0.004, -0.1 + 0.2 * i)
    M.add('tim', I.timpani(F(38), vel + 0.1, r_()), t, 0.0)


def wahwah(t, vel=0.45):
    """trombón burlón que cae: «ups»"""
    for k, m in enumerate((53, 52, 51, 50)):
        M.add('trompas', I.brass(F(m), 0.32 if k < 3 else 0.9, vel, r_(), 'soft', fall=-3 if k == 3 else 0), t + k * 0.34, 0.1)


def ding(t, m, vel=0.6):
    M.add('cajita', I.glock(F(m), vel, r_(), dur=1.6), t, 0.2)


T_STOLE = palabra('stole')
T_PARIS = palabra('paris')
T_WORKER = palabra('worker')
T_CLOSET = palabra('closet')
T_DAWN = palabra('dawn')
T_LIFTS = palabra('lifts')
T_SMOCK = palabra('smock')
T_DOOR = palabra('door')
T_LOCKED = palabra('locked')
T_SO = palabra('so', T_LOCKED)
T_PLUMBER = palabra('plumber')
T_NOBODY1 = palabra('nobody', T_PLUMBER)
T_DAY = palabra('day', T_NOBODY1)
T_NEWS = palabra('newspapers')
T_EXPLODE = palabra('explode')
T_THOUSANDS = palabra('thousands')
T_EMPTY = palabra('empty')
T_POLICE1 = palabra('police', T_EMPTY)
T_PICASSO = palabra('picasso')
T_LUCK = palabra('luckily')
T_VISIT = palabra('visit')
T_UNLUCK = palabra('unluckily')
T_TRUNK = palabra('trunk')
T_WITH = palabra('with', T_TRUNK)
T_TWO = palabra('two')
T_FLORENCE = palabra('florence')
T_CAUGHT = palabra('caught')
T_AND = palabra('and', T_CAUGHT + 0.3)
T_FAMOUS = palabra('famous', T_AND)
T_WORLD = palabra('world', T_FAMOUS)

# gancho: pizzicato de puntillas desde el primer cuadro; golpe en «stole»
M.add('pad', I.pad([F(38), F(45), F(50)], T_PARIS - 0.1, 0.28, r_(), att=0.05, rel=0.3, warm=500), 0.0)
sigilo(0.05, T_STOLE - 0.1)
golpe(T_STOLE - 0.02, (26, 33), 0.85)
# «Paris, 1911»: floritura de acordeón y un compás de vals
floritura(T_PARIS - 0.32, 0.6)
vals(T_PARIS + 0.25, T_WORKER - 0.05, capas=('bajo', 'acordes'), vel=0.8)
# el escondite y el robo: pizzicato de puntillas con un pedal grave
sigilo(T_WORKER - 0.05, T_DOOR - 0.1, vel=0.8)
M.add('pad', I.pad([F(38), F(44)], T_DOOR - T_WORKER, 0.3, r_(), att=0.4, rel=0.2, warm=420,
                   trem=lambda t: 1 + 0.15 * np.sin(2 * np.pi * 4 * t)), T_WORKER)
ding(T_SMOCK, 81, 0.5)
# «The door is LOCKED.»: golpe grave y silencio
golpe(T_LOCKED - 0.02, (24, 31), 0.85)
# el fontanero: vals alegre en mayor
vals(T_PLUMBER - 0.15, T_NOBODY1 - 0.05, mayor=True, capas=('bajo', 'acordes', 'melodia'), vel=0.75)
# «Nobody notices for a WHOLE day.»: caja de música lenta
for k, m in enumerate((74, 73, 69, 62)):
    M.add('cajita', I.musicbox(F(m + 12), 0.42, r_(), dur=1.4), T_NOBODY1 + k * 0.42, 0.2)
# «Then the newspapers EXPLODE!»: golpe y vals completo hasta la cola
golpe(T_EXPLODE - 0.02, (26, 33), 0.95)
M.add('tim', I.cymbal(0.6, r_(), dur=2.0), T_EXPLODE - 0.01, 0.1)
vals(T_EXPLODE + 0.25, T_EMPTY - 0.1, capas=('bajo', 'acordes', 'melodia'), vel=0.9)
wahwah(T_EMPTY - 0.05, 0.5)
# «Police even question PICASSO!»
M.add('pad', I.pad([F(38), F(44), F(50)], T_LUCK - T_POLICE1, 0.32, r_(), att=0.2, rel=0.2, warm=450,
                   trem=lambda t: 1 + 0.2 * np.sin(2 * np.pi * 6 * t)), T_POLICE1)
golpe(T_PICASSO - 0.02, (29, 35), 0.8)
# «Luckily…»: caja de música alegre; «Unluckily…» silencio hasta «with»
vals(T_LUCK - 0.05, T_UNLUCK - 0.1, mayor=True, capas=('cajita', 'bajo'), vel=0.7)
golpe(T_WITH - 0.02, (24, 31), 0.8)
wahwah(T_WITH + 0.5, 0.45)
# Florencia: pizzicato y golpe en «caught»
sigilo(T_TWO - 0.05, T_CAUGHT - 0.1, vel=0.75)
golpe(T_CAUGHT - 0.02, (26, 33), 0.95)
# remate: tras el suspiro, caja de música en menor; vals en mayor en «famous» y acorde final en «world»
for k, (m, dt) in enumerate(((74, 0.0), (69, 0.45), (65, 0.9), (62, 1.35))):
    M.add('cajita', I.musicbox(F(m + 12), 0.42, r_(), dur=1.4), T_AND + dt, 0.2)
vals(T_FAMOUS - 0.6, DUR, mayor=True, capas=('bajo', 'acordes', 'melodia'), vel=0.85, desde=4)
for i, m in enumerate((53, 57, 60, 65)):
    M.add('trompas', I.brass(F(m), 1.4, 0.4, r_(), 'horn'), T_WORLD + i * 0.004, -0.3 + 0.2 * i)


def mezcla_musica():
    sala = make_ir(1.6, 7, hf=0.6)
    envio = {'bajo': 0.15, 'acordes': 0.25, 'melodia': 0.3, 'cajita': 0.45, 'stab': 0.2, 'tim': 0.15, 'pad': 0.3, 'trompas': 0.25}
    nivel = {'bajo': 0.55, 'acordes': 0.35, 'melodia': 0.45, 'cajita': 0.55, 'stab': 0.4, 'tim': 0.5, 'pad': 0.45, 'trompas': 0.45}
    seco = np.zeros((2, N))
    hum = np.zeros((2, N))
    for k, x in M.capas.items():
        seco += x * nivel[k]
        hum += x * nivel[k] * envio[k]
    seco += convolve_st(hum, sala)[:, :N] * 0.6
    out = seco
    # silencios: tras «locked» hasta «So», y de «Unluckily…» a «with»
    for t_a, t_b in ((T_LOCKED + 0.55, T_SO - 0.05), (T_UNLUCK - 0.05, T_WITH - 0.03)):
        a, b = ns(t_a), ns(t_b)
        if b <= a:
            continue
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


# el escondite: puerta del almacén que chirría en «closet»
sfx(G.creak(0.7, r_(), rate0=80, rate1=140), T_CLOSET - 0.1, 0.3, 0.35)
# «he lifts it off the wall»: los ganchos de hierro tintinean; tela del blusón en «smock»
for k in range(2):
    sfx(G.clink(r_(), f0=1800 + 300 * k, dur=0.15, bright=0.6), T_LIFTS + 0.1 + k * 0.12, -0.2, 0.35)
sfx(bp(G.rattle(0.4, r_(), density=40), 600, 4000), T_SMOCK - 0.1, 0.0, 0.3)
# «The door is LOCKED.»: picaporte que no cede y golpe
for k in range(3):
    sfx(G.rattle(0.12, r_(), density=60, heavy=True), T_DOOR + k * 0.16, 0.2, 0.45)
impacto(T_LOCKED - 0.02, 0.7)
# el fontanero abre: llaves y chirrido
for k in range(4):
    sfx(G.clink(r_(), f0=2400 + 200 * (k % 2), dur=0.1, bright=0.8), T_PLUMBER + 0.25 + k * 0.06, 0.2, 0.3)
sfx(G.creak(0.8, r_(), rate0=70, rate1=120), T_PLUMBER + 0.6, 0.2, 0.4)
# «the newspapers EXPLODE»: periódicos que se abren y golpe
sfx(bp(G.rattle(0.5, r_(), density=25), 800, 6000), T_NEWS - 0.2, 0.1, 0.4)
impacto(T_EXPLODE - 0.02, 0.9)
# la cola: gentío que murmura y pasos
for k in range(6):
    sfx(G.babble(T_POLICE1 - T_THOUSANDS, r_(), base=R.uniform(110, 220), scale=R.uniform(0.9, 1.2)), T_THOUSANDS, R.uniform(-0.6, 0.6), 0.09)
sfx(G.oof(r_(), 'oh', base=180), T_EMPTY + 0.3, -0.2, 0.25)
# «PICASSO»
impacto(T_PICASSO - 0.02, 0.7)
# «police visit»: llaman a la puerta dos veces
for k in range(2):
    sfx(G.push_thump(r_()), T_VISIT + k * 0.18, 0.2, 0.55)
# el baúl: chirrido de tapa en «trunk» y golpe en «with»
sfx(G.creak(0.45, r_(), rate0=120, rate1=200), T_TRUNK - 0.05, -0.2, 0.3)
impacto(T_WITH - 0.02, 0.75)
# «and gets CAUGHT»: golpe y esposas
impacto(T_CAUGHT - 0.02, 0.85)
sfx(G.clink(r_(), f0=2100, dur=0.2, bright=0.8), T_CAUGHT + 0.2, 0.1, 0.4)
sfx(G.clink(r_(), f0=2600, dur=0.15, bright=0.8), T_CAUGHT + 0.32, 0.1, 0.35)
# remate: aplausos y gentío en «famous»
sfx(G.applause(DUR - T_FAMOUS + 0.2, r_(), people=40), T_FAMOUS - 0.1, 0.0, 0.35)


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
    if kind == 'museo_noche':
        y += st(G.crickets(d, r_(), voices=2)) * 0.12
    if kind == 'gente':
        for k in range(5):
            y += st(G.babble(d, r_(), base=r.uniform(110, 230), scale=r.uniform(0.9, 1.2))) * 0.08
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



def amb_de(t):
    if t['lugar'] == 'museo':
        return 'museo_noche' if t['hora'] == 'noche' else 'gente'
    if t['lugar'] == 'paris':
        return 'campo'
    return 'oficina'


AMBIENTE = {t['id']: amb_de(t) for t in P['tomas']}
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
print(f'stole {T_STOLE:.2f} | locked {T_LOCKED:.2f} | explode {T_EXPLODE:.2f} | empty {T_EMPTY:.2f} | with {T_WITH:.2f} | caught {T_CAUGHT:.2f} | famous {T_FAMOUS:.2f}')
