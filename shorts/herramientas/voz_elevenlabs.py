"""Voz del narrador con ElevenLabs (paso 3 de la skill, voz de pago): genera voz.wav, palabras.json y envolvente.json
con el mismo formato que voz.py, pero con los tiempos por palabra que da la propia API (endpoint with-timestamps:
inicio y fin de cada carácter), así voz y subtítulos quedan sincronizados sin estimar.

Uso: python voz_elevenlabs.py <carpeta del vídeo> <voice_id> [velocidad 0.7-1.2] [modelo]
     (ejemplo: src/videos/lustig cjVigY5qzO86Huf0OWal 1.1)

La clave NO va en el código ni en variables: el proxy del entorno la añade a las peticiones a api.elevenlabs.io.
Gasta créditos de la cuenta (≈ 1 crédito por carácter con eleven_multilingual_v2).
"""
import base64
import json
import os
import subprocess
import sys
import tempfile

import numpy as np
import soundfile as sf

FPS = 30
SR_OUT = 48000
INICIO = 0.07  # la voz arranca en el cuadro 2, como la referencia
# silencio máximo entre palabras (la skill pide voz de corrido, casi sin silencios): tras punto, tras coma, resto
PAUSA_MAX = {"fin": 0.34, "coma": 0.17, "nada": 0.07}
# PAUSAS=1.3 alarga todos los máximos (sin volver a llamar a la API: la respuesta está en caché)
PAUSA_MAX = {k: v * float(os.environ.get("PAUSAS", "1")) for k, v in PAUSA_MAX.items()}
PUNT = ".,;:!?…\"“”«»'’()"


def activos(x, umbral=35):
    """Por cada tramo de 10 ms: True si hay sonido (a menos de `umbral` dB del nivel alto de la voz)."""
    h = SR_OUT // 100
    n = len(x) // h
    e = np.sqrt((x[: n * h].reshape(n, h) ** 2).mean(1) + 1e-12)
    db = 20 * np.log10(e)
    return db > np.percentile(db, 99) - umbral


def recortar(act, a, b):
    """Ajusta la palabra [a, b] a su sonido: empieza 10 ms antes del primer tramo con sonido y acaba 30 ms después
    del último (la cola natural de la palabra)."""
    ia, ib = int(a * 100), min(len(act), int(np.ceil(b * 100)))
    idx = np.where(act[ia:ib])[0]
    if len(idx) == 0:
        return a, b
    na = max(a, (ia + idx[0]) / 100 - 0.01)
    nb = min(b, (ia + idx[-1] + 1) / 100 + 0.03)
    return (na, nb) if nb - na >= 0.05 else (a, b)


def cortes_silencio(act, a, b, maximo, margen=0.03):
    """Tramos a quitar del hueco [a, b] para que su silencio total no pase de `maximo`. Solo se corta dentro de los
    tramos callados (del más largo al más corto, por el centro, dejando `margen` a cada lado): una risa, un suspiro
    o una respiración que caiga en el hueco se queda entera."""
    ia, ib = int(np.ceil(a * 100)), min(len(act), int(b * 100))
    if ib - ia <= 0:
        return []
    tramos, ini = [], None
    for i in range(ia, ib):
        if not act[i] and ini is None:
            ini = i
        elif act[i] and ini is not None:
            tramos.append((ini / 100, i / 100))
            ini = None
    if ini is not None:
        tramos.append((ini / 100, ib / 100))
    exceso = sum(t1 - t0 for t0, t1 in tramos) + (ia / 100 - a) + (b - ib / 100) - maximo
    cortes = []
    for t0, t1 in sorted(tramos, key=lambda t: t[0] - t[1]):
        if exceso <= 0.02:
            break
        quita = min(exceso, (t1 - t0) - 2 * margen)
        if quita > 0.02:
            mid = (t0 + t1) / 2
            cortes.append((mid - quita / 2, mid + quita / 2))
            exceso -= quita
    return cortes


def main():
    carpeta = sys.argv[1]
    voz = sys.argv[2]
    vel = float(sys.argv[3]) if len(sys.argv) > 3 else 1.1
    modelo = sys.argv[4] if len(sys.argv) > 4 else "eleven_multilingual_v2"
    g = json.load(open(os.path.join(carpeta, "guion.json")))
    # con eleven_v3 cada frase puede llevar "voz": el mismo texto con etiquetas de emoción de una palabra
    # ([excited], [curious], [dramatic]…): se mandan a la API pero no son palabras (ni subtítulos ni tiempos)
    tokens = [t for f in g["frases"] for t in f.get("voz", f["texto"]).split() if t]
    es_tag = lambda t: t.startswith("[") and t.endswith("]")
    palabras_guion = [t for f in g["frases"] for t in f["texto"].split() if t]
    if [t for t in tokens if not es_tag(t)] != palabras_guion:
        sys.exit('el campo "voz" de alguna frase no coincide con su "texto" (quitando las etiquetas)')
    texto = " ".join(tokens)
    tmp = tempfile.mkdtemp()
    lineas = os.environ.get("LINEAS")
    if lineas:
        # LINEAS=<carpeta>: la voz ya está grabada (p. ej. la de vidIQ), un archivo por frase (linea_00.mp3, …),
        # en el orden de guion.json. No se llama a la API: los tiempos por palabra salen de alinear.py.
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        from alinear import alinear
        archivos = sorted(f for f in os.listdir(lineas) if f.startswith("linea_"))
        if len(archivos) != len(g["frases"]):
            sys.exit(f"{len(archivos)} archivos en {lineas} y {len(g['frases'])} frases en el guion")
        trozos, pal, t = [], [], 0.0
        for f, fr in zip(archivos, g["frases"]):
            y48 = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(lineas, f), "-ac", "1", "-ar", str(SR_OUT),
                                  "-f", "f32le", "-"], capture_output=True, check=True).stdout
            y16 = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(lineas, f), "-ac", "1", "-ar", "16000",
                                  "-f", "f32le", "-"], capture_output=True, check=True).stdout
            y48, y16 = np.frombuffer(y48, np.float32), np.frombuffer(y16, np.float32)
            pal += [(w, t + a, t + b) for w, a, b in alinear(y16, fr["texto"].split())]
            trozos.append(y48)
            t += len(y48) / SR_OUT
        x = np.concatenate(trozos).astype(np.float32)
        texto = " ".join(palabras_guion)
        # el alineador estira la última palabra de cada línea hasta el final del archivo (y a veces otras sobre un
        # silencio): se recorta cada palabra a su sonido real para que el silencio quede en el hueco y se pueda acortar
        act = activos(x)
        pal = [(w, *recortar(act, a, b)) for w, a, b in pal]
        # para los huecos, umbral más estricto: la cola de reverberación (-30…-40 dB) cuenta como silencio
        act = activos(x, float(os.environ.get("UMBRAL_HUECO", 30)))
    else:
        if modelo == "eleven_v3":
            # v3 actúa las etiquetas; solo admite estabilidad (0 creativa, 0.5 natural, 1 robusta)
            ajustes = {"stability": float(os.environ.get("ESTABILIDAD", 0.5))}
        else:
            # narrador expresivo como el de la referencia: poca estabilidad y algo de estilo
            ajustes = {"stability": float(os.environ.get("ESTABILIDAD", 0.38)), "similarity_boost": 0.8,
                       "style": float(os.environ.get("ESTILO", 0.35)), "use_speaker_boost": True, "speed": vel}
        cuerpo = {"text": texto, "model_id": modelo, "voice_settings": ajustes}
        tmp = tempfile.mkdtemp()
        # la respuesta se guarda en out/ (con el texto, la voz y los ajustes en el nombre): repetir no gasta créditos
        import hashlib
        clave = hashlib.sha1(json.dumps([cuerpo, voz], sort_keys=True).encode()).hexdigest()[:12]
        os.makedirs("out/elevenlabs", exist_ok=True)
        resp = os.path.join("out/elevenlabs", f"{os.path.basename(carpeta.rstrip('/'))}_{clave}.json")
        if not os.path.exists(resp):
            req = os.path.join(tmp, "req.json")
            json.dump(cuerpo, open(req, "w"), ensure_ascii=False)
            url = f"https://api.elevenlabs.io/v1/text-to-speech/{voz}/with-timestamps?output_format=mp3_44100_128"
            code = subprocess.run(["curl", "-s", "-m", "180", "-o", resp + ".tmp", "-w", "%{http_code}", "-X", "POST", url,
                                   "-H", "Content-Type: application/json", "--data-binary", "@" + req],
                                  capture_output=True, text=True).stdout
            d = json.load(open(resp + ".tmp"))
            if code != "200" or "audio_base64" not in d:
                sys.exit(f"ElevenLabs respondió {code}: {json.dumps(d)[:400]}")
            os.replace(resp + ".tmp", resp)
        d = json.load(open(resp))
        mp3 = os.path.join(tmp, "voz.mp3")
        open(mp3, "wb").write(base64.b64decode(d["audio_base64"]))
        wav = os.path.join(tmp, "voz48.wav")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", mp3, "-ac", "1", "-ar", str(SR_OUT), wav], check=True)
        x, _ = sf.read(wav, dtype="float32")

        al = d["alignment"]
        chars, c0, c1 = al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]
        if "".join(chars) != texto:
            sys.exit("la alineación no coincide con el texto enviado")
        # palabras: tramos de caracteres entre espacios; el tiempo va de la primera a la última letra (sin puntuación)
        pal, i = [], 0
        for tok in tokens:
            if es_tag(tok):
                i += len(tok) + 1
                continue
            idx = list(range(i, i + len(tok)))
            letras = [k for k in idx if chars[k] not in PUNT] or idx
            pal.append((tok, c0[letras[0]], c1[letras[-1]]))
            i += len(tok) + 1
    # acortar silencios largos entre palabras: se quita el exceso del centro del hueco (fundido de 8 ms)
    cortes = []
    for k in range(len(pal) - 1):
        tok, a, b = pal[k]
        hueco = pal[k + 1][1] - b
        tipo = "fin" if tok.rstrip("\"”»'").endswith((".", "?", "!", "…")) else "coma" if tok.rstrip("\"”»'").endswith((",", ";", ":")) else "nada"
        if lineas:
            # voz con etiquetas ([laughs], [sighs]…): la risa o el suspiro caen en el hueco entre palabras. Solo se
            # quita silencio de verdad (los tramos callados del hueco, empezando por el más largo), nunca el sonido.
            cortes += cortes_silencio(act, b, pal[k + 1][1], PAUSA_MAX[tipo])
            continue
        exceso = hueco - PAUSA_MAX[tipo]
        if exceso > 0.02:
            mid = b + hueco / 2
            cortes.append((mid - exceso / 2, mid + exceso / 2))
    cortes.sort()
    if cortes:
        # FUNDIDO (ms, opcional): fundido en cada silencio acortado; más largo = uniones menos bruscas
        fade = int(float(os.environ.get("FUNDIDO", 8)) / 1000 * SR_OUT)
        trozos, ult = [], 0
        for ca, cb in cortes:
            ia, ib = int(ca * SR_OUT), int(cb * SR_OUT)
            t = x[ult:ia].copy()
            if len(t) > fade:
                t[-fade:] *= np.linspace(1, 0, fade)
            if ult > 0 and len(t) > fade:
                t[:fade] *= np.linspace(0, 1, fade)
            trozos.append(t)
            ult = ib
        t = x[ult:].copy()
        if len(t) > fade:
            t[:fade] *= np.linspace(0, 1, fade)
        trozos.append(t)
        x = np.concatenate(trozos)

        def mover(t):
            return t - sum(min(cb, max(ca, t)) - ca for ca, cb in cortes)

        pal = [(tok, mover(a), mover(b)) for tok, a, b in pal]
    # TEMPO (opcional): acelera la voz sin cambiar el tono cuando el narrador habla despacio.
    # ESTIRADOR=atempo usa el filtro atempo de ffmpeg (suena más natural en voz que rubberband con ventana corta,
    # que a 1.3 dejó la voz robótica en el Turco). Mejor no pasar de 1.15.
    tempo = float(os.environ.get("TEMPO", 1.0))
    if abs(tempo - 1.0) > 1e-3:
        a_ = os.path.join(tmp, "lento.wav")
        b_ = os.path.join(tmp, "rapido.wav")
        sf.write(a_, x, SR_OUT, subtype="FLOAT")
        filtro = (f"atempo={tempo}" if os.environ.get("ESTIRADOR") == "atempo"
                  else f"rubberband=tempo={tempo}:pitchq=quality:window=short")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a_, "-af", filtro, "-ar", str(SR_OUT), b_], check=True)
        x, _ = sf.read(b_, dtype="float32")
        pal = [(tok, a / tempo, b / tempo) for tok, a, b in pal]
    # que la primera palabra empiece en INICIO: recorta o añade silencio al principio
    desp = INICIO - pal[0][1]
    if desp < 0:
        x = x[int(-desp * SR_OUT):]
    else:
        x = np.concatenate([np.zeros(int(desp * SR_OUT), dtype=np.float32), x])
    x /= max(1e-6, np.abs(x).max()) / 0.9
    sf.write(os.path.join(carpeta, "voz.wav"), x, SR_OUT, subtype="PCM_24")

    palabras = []
    for tok, a, b in pal:
        t0, t1 = a + desp, b + desp
        fa = int(round(t0 * FPS))
        palabras.append({"w": tok, "t0": round(t0, 3), "t1": round(t1, 3), "a": fa, "b": max(fa + 1, int(round(t1 * FPS)))})
    n = int(np.ceil(len(x) / SR_OUT * FPS)) + 2
    env = []
    for f in range(n):
        seg = x[int(f / FPS * SR_OUT):int((f + 1) / FPS * SR_OUT)]
        env.append(float(np.sqrt(np.mean(seg**2))) if len(seg) else 0.0)
    env = np.array(env)
    env = np.clip(env / (np.percentile(env[env > 0], 95) + 1e-9), 0, 1)
    json.dump(palabras, open(os.path.join(carpeta, "palabras.json"), "w"), ensure_ascii=False, indent=0)
    json.dump([round(v, 3) for v in env.tolist()], open(os.path.join(carpeta, "envolvente.json"), "w"))
    hablado = palabras[-1]["t1"] - palabras[0]["t0"]
    print(f"voz: {len(x) / SR_OUT:.2f} s, {len(palabras)} palabras, {len(palabras) / hablado:.2f} palabras/s, {len(texto)} caracteres, {len(cortes)} silencios acortados")


if __name__ == "__main__":
    main()
