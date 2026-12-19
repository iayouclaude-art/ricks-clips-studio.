# Banda sonora de "The Dancing Plague of 1518" (paso 8 de la skill, opción A: todo sintetizado y original).
# Música: danza renacentista original en re dórico, 126 bpm: pífano con la melodía, tamboril, laúd punteado y un
# bordón grave de gaita. Sigue la historia:
#   gancho y plaza (danza que crece con el gentío) | sala de los médicos (solo bordón y laúd, pensativo) |
#   vuelve la danza de golpe en «more dancing» | banda contratada a tope | ALTO en «Unluckily» + golpe | la danza
#   sigue apagada y lenta mientras caen | giro: bordón grave | ermita: campana y pífano lento, silencio en «stops» |
#   remate: la banda vuelve un momento y se corta antes de «banning music»; una nota triste en «music».
# Efectos: whoosh en cada corte y movimiento fuerte de cámara, impacto en cada cifra y golpe, pisotones de baile,
# gentío, caída, chimenea en la sala, pájaros y campana en la ermita. Mezcla como banda_lustig.py: voz al frente,
# música -10 LU y efectos -10 LU bajo la voz, la música baja 3 dB mientras se habla; master -14 LUFS, pico <= -1 dBTP.
# Uso: python banda_baile.py <carpeta del video> <salida.wav>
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
R = rng(1518)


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


# ============================================================ música
BPM = 126
Q = 60 / BPM
BAR = 4 * Q
PROG = ['Dm', 'C', 'Dm', 'Am']
LAUD = {'Dm': [50, 57, 62, 65], 'C': [48, 55, 60, 64], 'Am': [45, 52, 57, 60]}
# melodía original del pífano, 4 compases: (compás, tiempo, duración en negras, midi)
MELODIA = [(0, 0, 1, 74), (0, 1, .5, 77), (0, 1.5, .5, 76), (0, 2, 1, 74), (0, 3, 1, 81),
           (1, 0, .5, 79), (1, .5, .5, 77), (1, 1, 1, 76), (1, 2, 1, 72), (1, 3, 1, 76),
           (2, 0, 1, 74), (2, 1, .5, 77), (2, 1.5, .5, 79), (2, 2, 1, 81), (2, 3, .5, 84), (2, 3.5, .5, 81),
           (3, 0, .5, 79), (3, .5, .5, 76), (3, 1, 1, 77), (3, 2, 2, 74)]
# segunda voz (tercera abajo) para cuando la banda va a tope
SEGUNDA = {74: 70, 77: 74, 76: 72, 81: 77, 79: 76, 72: 69, 84: 81}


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


def tamboril(t, vel):
    M.add('tambor', I.snare(vel, r_(), dur=0.22, tune=0.62, snappy=0.25), t, -0.15)


def danza(t0, t1, capas, vel=1.0, lento=1.0, desde=0):
    """compases de danza entre t0 y t1 con las capas pedidas (lento > 1 estira el tiempo: danza que se apaga)"""
    q = Q * lento
    bar = 4 * q
    k = desde
    t = t0
    while t < t1 - 0.05:
        ch = PROG[k % 4]
        if 'bordon' in capas:
            M.add('bordon', I.pad([F(38), F(45), F(50)], min(bar, t1 - t) + 0.05, 0.55 * vel, r_(), att=0.05, rel=0.08, warm=700, detune=3), t)
        if 'tambor' in capas:
            for b, v in ((0, 0.9), (1.5, 0.45), (2, 0.75), (3, 0.5), (3.5, 0.4)):
                if t + b * q < t1:
                    tamboril(t + b * q, v * vel)
        if 'laud' in capas:
            notas = LAUD[ch]
            for e in range(8):
                te = t + e * q / 2
                if te < t1:
                    M.add('laud', I.pluck(F(notas[[0, 2, 1, 3, 2, 1, 3, 2][e]]), 0.55 * vel, r_(), dur=0.6, bright=0.55), te, 0.25)
        if 'pifano' in capas:
            for (c, beat, d, m) in MELODIA:
                if c != k % 4:
                    continue
                tn = t + beat * q
                if tn < t1:
                    M.add('pifano', I.fife(F(m), min(d * q * 0.92, t1 - tn), 0.6 * vel, r_()), tn, 0.1)
                    if 'segunda' in capas:
                        M.add('pifano', I.fife(F(SEGUNDA.get(m, m - 3)), min(d * q * 0.92, t1 - tn), 0.38 * vel, r_()), tn + 0.006, -0.25)
        k += 1
        t += bar
    return t


T_DANCING = palabra('dancing', ta('t5'))        # «…is more dancing»: vuelve la danza
T_UNLUCK = palabra('unluckily')                 # alto total
T_GOLPE = TOMAS['t9']['golpes'][0] / FPS if TOMAS['t9'].get('golpes') else palabra('problem', T_UNLUCK)
T_MUSIC = palabra('music', T_GOLPE)             # «The music pulls in…»: la danza vuelve apagada y lenta
T_STOPS = palabra('stops', ta('t12'))           # «the dancing stops»
T_CURED = palabra('cured', ta('t13') + 1.0)     # «…cured it by banning music»
T_FIN = palabra('music', T_CURED)

# gancho y plaza: la danza crece con el gentío
danza(0.0, ta('t2'), {'bordon', 'tambor', 'pifano'}, vel=0.9)
danza(ta('t2'), ta('t3'), {'bordon', 'tambor', 'pifano', 'laud'}, vel=0.95, desde=2)
danza(ta('t3'), ta('t4'), {'bordon', 'tambor', 'pifano', 'laud', 'segunda'}, vel=1.05)
M.add('plato', I.cymbal(0.4, r_(), dur=1.8, bright=0.7), TOMAS['t3']['cifra']['f'] / FPS, 0.3)
# sala de los médicos: bordón grave y laúd lento (pensativo)
t = ta('t4')
k = 0
while t < T_DANCING - 0.1:
    M.add('bordon', I.pad([F(38), F(45)], min(2 * Q, T_DANCING - t), 0.35, r_(), att=0.3, rel=0.2, warm=500), t)
    M.add('laud', I.pluck(F([62, 65, 64, 60][k % 4]), 0.45, r_(), dur=1.2, bright=0.35), t + Q * 0.02, 0.2)
    t += 2 * Q
    k += 1
# «more dancing»: redoble corto y la banda entera hasta «Unluckily»
for tt_, v in I.snare_roll(T_DANCING - 0.45, T_DANCING - 0.02, 0.15, 0.55, r_()):
    M.add('tambor', I.snare(v, r_(), dur=0.12, tune=0.8, buzz=True), tt_, 0.05)
danza(T_DANCING, T_UNLUCK - 0.04, {'bordon', 'tambor', 'pifano', 'laud', 'segunda'}, vel=1.05)
# golpe en «Unluckily… that's exactly the problem»
M.add('stab', I.brass(F(38), 0.5, 0.9, r_(), 'stab'), T_GOLPE, -0.1)
M.add('stab', I.brass(F(44), 0.5, 0.75, r_(), 'stab'), T_GOLPE + 0.004, 0.1)
M.add('tim', I.timpani(F(38), 0.9, r_()), T_GOLPE, 0.0)
M.add('plato', I.cymbal(0.5, r_(), dur=2.0), T_GOLPE, 0.2)
# la danza sigue, apagada y cada vez más lenta, mientras caen
danza(T_MUSIC, ta('t10'), {'bordon', 'tambor', 'pifano'}, vel=0.55, lento=1.25)
# giro: bordón grave en re menor y laúd suelto
M.add('bordon', I.pad([F(38), F(45), F(53)], tb('t10') - ta('t10'), 0.4, r_(), att=0.9, rel=0.6, warm=450), ta('t10'))
t = ta('t10') + 0.3
for m in (62, 65, 69, 67, 65, 64, 62, 57):
    if t > tb('t10') - 0.4:
        break
    M.add('laud', I.pluck(F(m), 0.4, r_(), dur=1.6, bright=0.3), t, 0.2)
    t += 0.95
# ermita: campana, bordón y pífano lento; silencio en «stops»
FRASE_LENTA = [(0, 2, 74), (2, 1, 77), (3, 1, 76), (4, 2, 74), (6, 2, 69)]
for (b, d, m) in FRASE_LENTA:
    tn = ta('t11') + 0.4 + b * Q * 1.4
    if tn < T_STOPS - 0.1:
        M.add('pifano', I.fife(F(m), min(d * Q * 1.3, T_STOPS - tn), 0.4, r_()), tn, 0.15)
M.add('bordon', I.pad([F(38), F(45), F(50)], T_STOPS - ta('t11'), 0.3, r_(), att=0.8, rel=0.15, warm=600), ta('t11'))
# remate: la banda vuelve un momento y se corta antes de «cured»; nota triste en «music»
danza(ta('t13') + 0.05, T_CURED - 0.06, {'tambor', 'pifano', 'laud'}, vel=0.75)
M.add('pifano', I.fife(F(74), 0.5, 0.45, r_()), T_FIN, 0.0)
M.add('pifano', I.fife(F(73), 0.9, 0.4, r_()), T_FIN + 0.42, 0.0)
M.add('laud', I.pluck(F(50), 0.6, r_(), dur=1.5, bright=0.3), T_FIN, -0.1)


def mezcla_musica():
    sala = make_ir(1.0, 7, hf=0.6)
    envio = {'bordon': 0.15, 'tambor': 0.15, 'laud': 0.25, 'pifano': 0.3, 'plato': 0.2, 'stab': 0.2, 'tim': 0.15}
    nivel = {'bordon': 0.45, 'tambor': 0.6, 'laud': 0.7, 'pifano': 0.75, 'plato': 0.4, 'stab': 0.6, 'tim': 0.8}
    seco = np.zeros((2, N))
    hum = np.zeros((2, N))
    for k, x in M.capas.items():
        seco += x * nivel[k]
        hum += x * nivel[k] * envio[k]
    seco += convolve_st(hum, sala)[:, :N] * 0.6
    # alto en «Unluckily» hasta «The music…» (solo suena el golpe)
    g = np.ones(N)
    a, b = ns(T_UNLUCK - 0.03), ns(T_MUSIC - 0.02)
    g[a:b] = 0.0
    g[a - ns(0.03):a] = np.linspace(1, 0, ns(0.03))
    golpe = sum(M.capas.get(k, np.zeros((2, N))) * nivel[k] for k in ('stab', 'tim', 'plato'))
    out = seco * g[None, :]
    out[:, a:b] += golpe[:, a:b]
    # silencio en «stops» y antes de «cured»
    for t0, t1 in ((T_STOPS + 0.25, ta('t13')), (T_CURED - 0.05, T_FIN - 0.01)):
        a, b = ns(t0), ns(t1)
        out[:, a:b] = 0.0
        out[:, a - ns(0.06):a] *= np.linspace(1, 0, ns(0.06))[None, :]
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
        impacto(t['cifra']['f'] / FPS + 0.03, 0.9)
impacto(T_GOLPE, 1.1)
for t in P['tomas']:
    for a in t['actores']:
        if a.get('globo') == 'idea' and a.get('globoF') is not None:
            sfx(I.glock(F(88), 0.5, r_(), dur=1.2), a['globoF'] / FPS + 0.08, 0.2, 0.35)
            sfx(I.glock(F(95), 0.4, r_(), dur=1.2), a['globoF'] / FPS + 0.16, 0.2, 0.3)


# pisotones de baile sobre adoquines, a tempo, en las tomas donde se baila
def pisotones(t0, t1, gente, g, q=Q):
    t = t0
    while t < t1:
        for _ in range(gente):
            sfx(hp(G.boot(r_(), R.uniform(0.6, 1.0)), 160), t + R.uniform(-0.03, 0.03), R.uniform(-0.6, 0.6), g * R.uniform(0.7, 1.0))
        t += q


for tid, gente, g in (('t1', 1, 0.25), ('t2', 1, 0.25), ('t3', 4, 0.2), ('t6', 1, 0.2), ('t7', 2, 0.2), ('t8', 2, 0.2)):
    pisotones(ta(tid) + 0.05, tb(tid), gente, g)
pisotones(ta('t9') + 0.05, T_UNLUCK, 2, 0.2)
pisotones(T_MUSIC, tb('t9'), 2, 0.15, Q * 1.25)
# gentío que grita al bailar (toma 3)
for k in range(5):
    sfx(G.hurrah(r_(), R.uniform(150, 260), R.uniform(0.9, 1.2)), ta('t3') + 0.5 + k * 0.75, R.uniform(-0.6, 0.6), 0.25)
# caída del que se desploma (toma 9): golpe sordo cuando toca el suelo
for t in P['tomas']:
    for a in t['actores']:
        if a.get('accion') == 'caer':
            tc = (t['a'] + 11) / FPS
            r = r_()
            n = ns(0.5)
            tt_ = np.arange(n) / SR
            sfx(lp(r.standard_normal(n), 220, 2) * np.exp(-tt_ / 0.07) * 1.2 + np.sin(2 * np.pi * 70 * tt_) * np.exp(-tt_ / 0.12), tc, 0.1, 0.6)
            sfx(G.oof(r_(), 'oof'), tc - 0.18, 0.1, 0.35)


def campana(t, g=0.5, f0=392.0):
    n = ns(4.0)
    tt_ = np.arange(n) / SR
    y = sum(a * np.sin(2 * np.pi * f0 * k * tt_) * np.exp(-tt_ / d) for k, a, d in ((0.5, 0.6, 2.2), (1.0, 1.0, 1.6), (1.19, 0.5, 1.0), (1.5, 0.35, 0.8), (2.0, 0.3, 0.6), (2.74, 0.2, 0.4)))
    sfx(fades(y * 0.35, 0.002, 0.3), t, 0.3, g)


campana(ta('t11') + 0.2, 0.55)
campana(ta('t11') + 2.4, 0.45)
campana(T_STOPS + 0.3, 0.4)


# ambientes por lugar
def cama(t0, t1, kind):
    d = t1 - t0
    n = ns(d)
    r = r_()
    if kind == 'plaza':
        y = np.zeros((2, n))
        for _ in range(4):
            b = G.babble(d, r_(), r.uniform(100, 220), r.uniform(0.9, 1.15), r.uniform(3.6, 4.6), 0.7, fmax=3000)
            y += pan(lp(b, 2400), r.uniform(-0.8, 0.8)) * r.uniform(0.2, 0.4)
        y += st(G.bird_chirps(d, r_(), density=0.35)) * 0.15
        y += st(lp(colored(n, r, 0.8), 500)) * 0.12
    elif kind == 'tarde':
        y = st(G.breeze(d, r_(), level=0.8)) * 0.6
    elif kind == 'sala':
        # chimenea: chasquidos y rumor del fuego
        y = st(lp(colored(n, r, 1.0), 300)) * 0.35
        t = 0.1
        while t < d - 0.1:
            m = ns(0.03)
            c = bp(r.standard_normal(m), 900, 4000, 1) * np.exp(-np.arange(m) / SR / 0.006)
            place(y, pan(c, r.uniform(-0.7, -0.2)), t, r.uniform(0.2, 0.6))
            t += r.uniform(0.08, 0.5)
    else:  # ermita
        y = st(G.breeze(d, r_(), level=0.6)) * 0.4 + st(G.bird_chirps(d, r_(), density=0.6)) * 0.35
    edge = ns(0.25)
    env = np.ones(n)
    env[:edge] = np.linspace(0, 1, edge)
    env[-edge:] = np.linspace(1, 0, edge)
    place(AMB, y * env[None, :], t0)


LUGAR_CAMA = {'medieval': lambda t: 'tarde' if t['hora'] == 'atardecer' else 'plaza', 'sala': lambda t: 'sala', 'ermita': lambda t: 'ermita'}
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
print(f'more dancing {T_DANCING:.2f} | unluckily {T_UNLUCK:.2f} | golpe {T_GOLPE:.2f} | the music {T_MUSIC:.2f} | stops {T_STOPS:.2f} | cured {T_CURED:.2f} | music {T_FIN:.2f}')
