"""Voz del narrador (paso 3 de la skill): genera voz.wav con Kokoro (voz neuronal local y gratuita) y saca los tiempos
por palabra a palabras.json, más el volumen de la voz por cuadro (envolvente.json) para mover las bocas.

Uso: python voz.py <carpeta del vídeo> [voz] [velocidad]
     (la carpeta tiene guion.json; ejemplo: src/videos/lustig am_michael 1.25)

Cómo saca los tiempos (Kokoro no los da):
  1. Sintetiza oración por oración (frases que acaban en coma se juntan con la siguiente, para que suene natural).
  2. Dentro de cada oración busca los silencios reales del audio y los asigna a las palabras con puntuación.
  3. Entre silencios reparte el tiempo según el número de fonemas de cada palabra.
La skill pide corregir los tiempos a mano si hace falta: palabras.json se puede editar y volver a planificar.
"""
import json
import os
import re
import sys

import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
VOZ_DIR = os.environ.get("KOKORO_DIR", "/opt/voz")
FPS = 30
SR_OUT = 48000
INICIO = 0.07  # la voz arranca en el cuadro 2, como la referencia
GAP = 0.10  # silencio entre oraciones: casi de corrido, como pide la skill

# palabras que se leen distinto de como se escriben (misma cantidad de palabras)
LECTURA = {
    "1925,": "nineteen-twenty-five,",
    "1925": "nineteen-twenty-five",
}
LECTURA_ES = {
    "1925,": "mil-novecientos-veinticinco,",
    "1925": "mil-novecientos-veinticinco",
}


def tokens(texto):
    return [t for t in texto.split() if t]


def fin_de_oracion(texto):
    return bool(re.search(r"[.!?…\"”»]\s*$", texto.strip()))


def silencios(x, sr, umbral_db=-38.0, minimo=0.07):
    """intervalos [a, b) en segundos donde la voz está por debajo del umbral (relativo al pico)"""
    hop = int(sr * 0.005)
    win = int(sr * 0.02)
    n = max(1, (len(x) - win) // hop)
    rms = np.array([np.sqrt(np.mean(x[i * hop : i * hop + win] ** 2) + 1e-12) for i in range(n)])
    db = 20 * np.log10(rms / (rms.max() + 1e-12))
    bajo = db < umbral_db
    out = []
    i = 0
    while i < n:
        if bajo[i]:
            j = i
            while j < n and bajo[j]:
                j += 1
            a, b = i * hop / sr + 0.01, j * hop / sr + 0.01
            if b - a >= minimo:
                out.append((a, b))
            i = j
        else:
            i += 1
    return out


def recortar(x, sr, umbral_db=-45.0):
    a = np.abs(x)
    th = a.max() * 10 ** (umbral_db / 20)
    idx = np.where(a > th)[0]
    if not len(idx):
        return x
    return x[max(0, idx[0] - int(0.01 * sr)) : min(len(x), idx[-1] + int(0.03 * sr))]


def main():
    carpeta = sys.argv[1]
    voz = sys.argv[2] if len(sys.argv) > 2 else "am_michael"
    vel = float(sys.argv[3]) if len(sys.argv) > 3 else 1.25
    lang = "en-gb" if voz.startswith("b") else "en-us" if voz.startswith("a") else "es"
    sys.path.insert(0, VOZ_DIR)
    from kokoro_onnx import Kokoro

    k = Kokoro(os.path.join(VOZ_DIR, "kokoro-v1.0.onnx"), os.path.join(VOZ_DIR, "voices-v1.0.bin"))
    g = json.load(open(os.path.join(carpeta, "guion.json")))
    frases = [f["texto"] for f in g["frases"]]

    # oraciones = frases unidas hasta un final de oración
    grupos, actual = [], []
    for i, t in enumerate(frases):
        actual.append(i)
        if fin_de_oracion(t) or i == len(frases) - 1:
            grupos.append(actual)
            actual = []

    pista = [np.zeros(int(INICIO * 24000), dtype=np.float32)]
    t0 = INICIO
    palabras = []
    for gr in grupos:
        disp = [tok for i in gr for tok in tokens(frases[i])]
        lect = LECTURA_ES if lang == "es" else LECTURA
        habl = [lect.get(tok, tok) for tok in disp]
        texto = " ".join(habl)
        audio, sr = k.create(texto, voice=voz, speed=vel, lang=lang)
        audio = recortar(audio.astype(np.float32), sr)
        dur = len(audio) / sr
        # fonemas por palabra (peso) y pausas esperadas tras la puntuación
        peso = []
        for tok in habl:
            limpio = re.sub(r"[^\w'\-]", "", tok)
            ph = k.tokenizer.phonemize(limpio, lang) if limpio else ""
            peso.append(max(1, len(re.sub(r"[ˈˌː\s]", "", ph))))
        pausa = [0.28 if re.search(r"[.!?…]\"?$", t) else 0.14 if re.search(r"[,;:]\"?$", t) else 0.0 for t in disp]
        pausa[-1] = 0.0
        sil = [s for s in silencios(audio, sr) if 0.05 < s[0] and s[1] < dur - 0.05]
        # tiempo esperado del final de cada palabra con pausa (reparto por pesos)
        total_p = sum(peso)
        habla_t = max(0.1, dur - sum(pausa))
        esperado, t = [], 0.0
        for w, p in zip(peso, pausa):
            t += habla_t * w / total_p
            esperado.append(t)
            t += p
        # anclas: palabra con puntuación -> silencio real más cercano (en orden)
        anclas = {}
        usados = 0
        for i, p in enumerate(pausa):
            if p <= 0:
                continue
            mejor, md = None, 0.4
            for j in range(usados, len(sil)):
                d = abs((sil[j][0] + sil[j][1]) / 2 - esperado[i])
                if d < md:
                    mejor, md = j, d
            if mejor is not None:
                anclas[i] = sil[mejor]
                usados = mejor + 1
        # reparto entre anclas
        tiempos = [None] * len(disp)
        ini, i0 = 0.0, 0
        cortes = sorted(anclas.items()) + [(len(disp) - 1, (dur, dur))]
        for fin_i, (sa, sb) in cortes:
            tramo = list(range(i0, fin_i + 1))
            if not tramo:
                continue
            w = np.array([peso[i] for i in tramo], dtype=float)
            fin_t = sa if fin_i in anclas else dur
            bordes = ini + np.concatenate([[0], np.cumsum(w)]) / w.sum() * max(0.05, fin_t - ini)
            for n, i in enumerate(tramo):
                tiempos[i] = (bordes[n], bordes[n + 1])
            ini = sb if fin_i in anclas else fin_t
            i0 = fin_i + 1
        for tok, (a, b) in zip(disp, tiempos):
            palabras.append({"w": tok, "t0": round(t0 + a, 3), "t1": round(t0 + b, 3), "a": int(round((t0 + a) * FPS)), "b": max(int(round((t0 + a) * FPS)) + 1, int(round((t0 + b) * FPS)))})
        pista.append(audio)
        pista.append(np.zeros(int(GAP * sr), dtype=np.float32))
        t0 += dur + GAP

    x = np.concatenate(pista)
    # 24 kHz -> 48 kHz (la mezcla de la skill trabaja a 48 kHz)
    from scipy.signal import resample_poly

    x48 = resample_poly(x, 2, 1).astype(np.float32)
    x48 /= max(1e-6, np.abs(x48).max()) / 0.9
    sf.write(os.path.join(carpeta, "voz.wav"), x48, SR_OUT, subtype="PCM_24")

    # volumen por cuadro (0..1) para mover la boca
    n = int(np.ceil(len(x48) / SR_OUT * FPS)) + 2
    env = []
    for f in range(n):
        a, b = int(f / FPS * SR_OUT), int((f + 1) / FPS * SR_OUT)
        seg = x48[a:b]
        env.append(float(np.sqrt(np.mean(seg**2))) if len(seg) else 0.0)
    env = np.array(env)
    env = np.clip(env / (np.percentile(env[env > 0], 95) + 1e-9), 0, 1)
    json.dump(palabras, open(os.path.join(carpeta, "palabras.json"), "w"), ensure_ascii=False, indent=0)
    json.dump([round(v, 3) for v in env.tolist()], open(os.path.join(carpeta, "envolvente.json"), "w"))
    dur = len(x48) / SR_OUT
    hablado = palabras[-1]["t1"] - palabras[0]["t0"]
    print(f"voz: {dur:.2f} s, {len(palabras)} palabras, {len(palabras) / hablado:.2f} palabras/s, oraciones: {len(grupos)}")


if __name__ == "__main__":
    main()
