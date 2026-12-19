# Vídeo diario: Clumsy Centuries (@clumsycenturies)

La tarea programada lo sigue cada día. Rutas relativas a `shorts/`.

- Python de la voz y las comprobaciones: `V=/opt/voz/venv/bin/python` (lo instala el setup script del entorno).
- Render: `CHROME=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell`.

## 1. Historia
1. Coger la primera **pendiente** de `HISTORIAS.md`.
2. Buscar en la web al menos dos fuentes serias por cada dato. Si las cifras no coinciden, usar la estimación
   moderna o no dar la cifra.
3. Comprobar que el tema no está en la lista «Temas que no se usan».

## 2. Guion (`src/videos/<id>/guion.json`, mismo formato que `src/videos/lustig/guion.json`)
- **Lo que dijo la auditoría del canal (18-12-2026):** solo el 53 % de las visitas pasaba del primer segundo y se veía
  el 55 % de cada vídeo (27 s de ~50). Los cuatro primeros vídeos empezaban todos con «In 18xx…».
  - El gancho **nunca empieza por el año**: la primera palabra ya es el dato absurdo («A chess robot beat
    Napoleon…»). El año va en la segunda o tercera frase.
  - Partir el gancho en dos frases con corte (el dato / el giro) para que haya un cambio de plano antes de 2 s.
  - El primer cuadro es un plano medio-corto con la cara del protagonista y una emoción fuerte (globo de enfado,
    susto…), con la cámara entrando rápido (`curva: 'salida'`) en los primeros 10 cuadros.
  - Que el final enlace con el principio (el vídeo se repite solo en Shorts y eso cuenta como más visualización).
- 11–13 frases y unas **105–120 palabras**, para **35–40 s**. La voz emocionada (Liam v3 con atempo 1.2) va a
  ≈3.0 palabras/s: con 140 palabras Agloe salió de 49 s. El 19-12-2026 el canal tenía 4 Shorts con 1,1–1,2 mil
  visitas cada uno (todos se paran en la primera tanda) y la auditoría daba un 55 % visto: más corto = más % visto
  y más repeticiones.
- Beats en este orden:
  1. `gancho`: el dato absurdo en una frase.
  2. `lugar`: año, lugar y orgullo.
  3. `escalada`: 3–4 frases, cada una más grande.
  4. El momento en que se rompe.
  5. `suerte` / `desgracia`: «Luckily… / Unluckily…».
  6. `giro`: la explicación con una comparación cotidiana, empezando con un giro fijo («Here's the thing…»).
  7. `remate`: sorpresa final. El vídeo termina en la última palabra.
- La voz nunca describe lo que ya se ve.
- Cada frase lleva:
  - `lugar`, `hora`, `clima`;
  - `actuan`, con `accion` y `expr` de `src/motor/tipos.ts` y `skill/toon.ts`, y opcionalmente `globo`;
  - si hace falta: `plano`, `corte`, `golpe` y `cifra` (`texto`, `sub`, `palabra`).
- **Movimiento como la referencia (19-12-2026):** la cara y el gesto cambian de golpe 2–4 veces por frase, en su
  palabra: `"cambios": [{"palabra": "stole", "expr": "grin", "accion": "senalar"}]` dentro de cada actor (también
  `mira` y `lleva`). Un actor sin cambios en una frase larga se ve congelado.
- **Objetos en las manos:** `"lleva": "cuadro"` (un cuadro con marco delante del pecho, la Mona Lisa) o
  `"cuadro_oculto"` (bulto rectangular bajo la ropa con la esquina del marco asomando); `"nada"` lo suelta en un cambio.
- **Público:** para «miles de personas», 4–6 figurantes en el reparto (`gente1`…`gente5`, ropa de la época), cada uno
  con su gesto; en los retoques se colocan en fila o en corro.
- Lugares nuevos: `museo` (Louvre 1911; variantes 4 con la Mona Lisa, 1 pared vacía con los cuatro ganchos, 2/3 con
  la puerta del almacén entreabierta; de noche, luz de luna azul) y `buhardilla` (cuarto del ladrón con el baúl y la
  Mona Lisa asomando).
- **Cuadros reales:** la Mona Lisa que sale en la pared, en las manos, en el baúl y en los insertos es la foto del
  original (dominio público, Wikimedia Commons) en `public/cuadros/monalisa.jpg`; `src/motor/cuadros.ts` la carga antes
  del primer cuadro. Si el archivo falta, se dibuja la caricatura de `toon.ts`. Al usuario la versión pintada a mano
  realista le dio miedo: para un cuadro famoso, mejor la foto del original.
- Personajes con `papel` y `rasgos` de `src/motor/reparto.ts`. Cada protagonista tiene un vestuario reconocible y
  la ropa es de su época.
- `fuentes`: cada dato con su enlace.

## 3. Voz
- ElevenLabs, **Liam con emoción** (modelo `eleven_v3`) desde el 18-12-2026. El usuario pidió «casi la misma voz
  que Ricks Clips, con emoción»; medido sobre un short suyo: su narrador habla unos 5 semitonos más agudo que nuestro
  Liam de antes, con más subidas y bajadas (rango ~14 semitonos) y casi sin pausas. Liam en v3 es lo más parecido.
  1. En `guion.json`, cada frase que lo necesite lleva `"voz"`: el mismo texto con etiquetas de emoción de UNA
     palabra delante (`[excited]`, `[dramatic]`, `[shocked]`, `[curious]`, `[warmly]`), unas 6–8 por vídeo.
     Las etiquetas cuestan créditos (cada carácter cuenta) y no salen en subtítulos ni en `palabras.json`.
  2. `ESTIRADOR=atempo FUNDIDO=25 ESTABILIDAD=0.0 PAUSAS=0.6 TEMPO=1.15 $V herramientas/voz_elevenlabs.py src/videos/<id> TX3LPaxmHKxFdv7VOQHJ 1.0 eleven_v3`
     (v3 habla despacio y con pausas: PAUSAS las acorta y TEMPO acelera sin cambiar el tono; la respuesta queda en
     caché y repetir con otros PAUSAS/TEMPO no gasta).
     **No pasar de TEMPO=1.15 ni bajar PAUSAS de 0.6, y siempre con `ESTIRADOR=atempo FUNDIDO=25`**: el 18-12-2026 el
     Turco con rubberband a 1.3 y PAUSAS 0.45 sonó «robótico» (lo dijo el usuario). Mejor una voz algo más lenta
     (2.8 palabras/s) que una voz robótica.
  Antes: Liam v2 (`ESTABILIDAD=0.3 ESTILO=0.55 TEMPO=1.1 … 1.15`), y antes Eric (`cjVigY5qzO86Huf0OWal`).
  Gasta unos 900 créditos. Antes mirar los créditos con `curl -s https://api.elevenlabs.io/v1/user/subscription`.
  Si el plan es `free`, la descripción lleva «Voice: ElevenLabs (elevenlabs.io)».
- Si no quedan créditos de ElevenLabs, la misma voz (Liam, con etiquetas de emoción) sale por **vidIQ**
  (`vidiq_voiceover_generate`, unos 14 créditos de vidIQ por 800–900 caracteres). Gasta créditos: **pedir antes el sí
  del usuario** (primero `vidiq_daily_credits_claim`, que es gratis, y `quoteOnly` para el precio). Así se hizo Agloe
  el 19-12-2026:
  1. `scriptLines`: una línea por frase de `guion.json`, en orden, con sus etiquetas. **Tono emocionado, no
     curioso**: con `[curious]` en casi todo, el usuario la encontró «aburrida, no atrae» (él pedía una voz
     *llamativa*). Lo que se usó después: `[excited]` en casi todas las líneas, `[mischievously]` en la trampa,
     `[shouts]` en el momento fuerte («CAUGHT RED-HANDED!»), `[laughs]` en «Luckily…», `[whispers]` en «Unluckily…»
     seguido de `[excited]` en el giro, `[sarcastic]` en la ironía y `[sighs]` antes de la última frase.
     MAYÚSCULAS en 1–3 palabras clave por línea y «!» en las frases fuertes. **No añadir ni quitar palabras** respecto
     a `texto` (el alineador usa el texto de `guion.json`): solo etiquetas, mayúsculas y puntuación.
  2. Bajar cada `lines[i].audioUrl` (assets.vidiq.com) a `out/<id>/vidiq/linea_00.mp3`, `linea_01.mp3`, …
  3. `LINEAS=out/<id>/vidiq ESTIRADOR=atempo FUNDIDO=25 PAUSAS=0.6 TEMPO=1.2 $V herramientas/voz_elevenlabs.py src/videos/<id> TX3LPaxmHKxFdv7VOQHJ 1.0`
     (no llama a ElevenLabs: los tiempos por palabra salen de `herramientas/alinear.py`, sin red ni créditos; si una
     palabra no está en su diccionario, añadir sus fonemas en `EXTRA` o el número en `NUM`). En este modo cada
     palabra se recorta a su sonido real y de los huecos solo se quita silencio: la risa y el suspiro se quedan
     enteros. La voz emocionada habla más despacio (≈2.5 palabras/s en bruto): con atempo 1.2 queda en ≈3.0.
     (atempo a 1.2 es otra cosa que rubberband a 1.3, que fue lo que sonó robótico; si el usuario dice que suena
     acelerada, volver a 1.15.)
  4. Si el vídeo ya estaba planificado con otra voz: plan, `$V herramientas/remap_zooms.py <palabras viejas> <retoques viejos> src/videos/<id>` (con los retoques viejos puestos), y plan otra vez.
- Si no hay créditos de nada: `KOKORO_DIR=/opt/voz $V herramientas/voz.py src/videos/<id> am_eric 1.2` (gratis,
  pero sin emoción).
- Meta: 3.2–3.8 palabras/s y que ningún silencio pase de 0.35 s.

## 4. Plan y escenas
1. Generar el plan:
   `npx esbuild herramientas/plan.ts --bundle --platform=node --format=esm --outfile=out/plan.mjs --log-level=warning && node out/plan.mjs src/videos/<id> 7`
2. Registrar la composición en `src/Root.tsx` (copiar la de `Lustig`).
3. Sacar fotos sueltas de cada toma y mirarlas todas:
   `node herramientas/fotos.mjs <Comp> out/<id>_ <cuadros> 0.5`
4. Zooms de golpe (estilo referencia) en la palabra clave de cada toma: en `retoques.json`,
   `"zooms": [{"f": <cuadro de la palabra − 1>, "k": 0.12–0.22, "foco": "cara:<personaje>"}]` (con `hasta` si en la
   misma toma hay otro). **Siempre con `foco`** (desde el 19-12-2026, el usuario pidió «hazlo igual que Ricks
   Clips»): la cámara se lanza en ~15 cuadros a la cara del personaje que reacciona o a un objeto `[x, y, z]`
   (letrero, mapa) y el desenfoque sigue al foco. `camara.ts` multiplica k por 2.4 (tope 0.55 = ×2.2).
   Si el foco es un letrero, k ≤ 0.11 y foco un poco por debajo del letrero para que se vea el contexto.
   Líneas de velocidad (manga) en los 2–3 momentos más fuertes: `"lineas": [{"f": <cuadro>, "d": 18–24}]`.
   Globos `sudor`, `enfado`, `idea`, `exclamacion`… en las reacciones (`actores.<id>.globo` y `globoF`).
   **Variedad como la referencia:** no todo de día. En `retoques.json`, `"hora": "noche"` en las escenas de secreto,
   plan o vacío (noche azul con un farol o antorcha encendida) y `"atardecer"` en el final triste o tranquilo.
   Al menos un plano desde abajo (cámara a ~0.7 m mirando arriba) en el momento de enfado o poder y un picado
   (cámara a ~3 m mirando abajo) en el de sentirse pequeño. Piel del reparto clara (`piel: #f8f3ee`).
   Sacudida (`golpe` en la frase del guion) en los 2–3 impactos más fuertes; `quitarEfectos` si la estrella de
   impacto cae encima de un personaje.
   **Planos detalle con gráficos (desde el 19-12-2026, medido en un short de la referencia que mandó el usuario):**
   la referencia corta cada 1–2 s a un objeto con texto que cambia con la voz (pantalla con cuenta atrás, móvil con
   «No GPS», radar con «LOCK»). Aquí: **8–10 por vídeo, uno cada 4–6 s**, con `grafico` en la frase de `guion.json`:
   `"grafico": {"tipo": "mapa", "titulo": "New York State", "desde": "fake", "pasos": [{"palabra": "fake"},
   {"palabra": "Agloe", "texto": "Agloe", "sub": "(fake town)"}, {"palabra": "stolen", "sello": "STOLEN!"}]}`.
   - Tipos: `papel` (carta, aviso, expediente), `mapa` (punto rojo con nombre), `periodico` (titular), `telegrama`
     (máquina de escribir), `cartel` (tablas pintadas) para historias antiguas; `pantalla` (texto verde que brilla,
     alerta roja con `sello`) para historias modernas o de ciencia.
   - Cada paso cae en su `palabra`: `texto` (1–5 palabras, entra con un pop), `sello` (cae de golpe y tiembla la
     cámara: la palabra fuerte), `tachar: true` (raya roja: «fake», «gone», «closed»), `color`.
   - Corta en `desde` y vuelve a la escena ~1 s después del último paso (o en `hasta`). Mejor en la frase que
     explica algo (el mapa, la carta, la noticia) y nunca en la reacción de un personaje con zoom a su cara.
   - **Nunca nombres de marcas o empresas reales** en `titulo` ni en los textos: títulos genéricos («Road Atlas
     1937», «The Daily Courier»).
   - A mano en `retoques.json`: `"insertos": [{"a": <cuadro>, "b": <cuadro>, "tipo": "papel", "titulo": "Notice",
     "pasos": [{"f": <cuadro>, "texto": "..."}, {"f": <cuadro>, "sello": "..."}]}]` (sustituye al del guion).
   - El sonido: `banda_<id>.py` pone whoosh al entrar, roce de papel, golpe en cada sello y rotulador al tachar
     (copiar el bloque «planos detalle» de `audio/banda_agloe.py`).
   **Cámara holandesa** en 2–3 momentos de tensión o desconcierto: `"giro": 6–8` (grados) en las llaves de cámara de
   `retoques.json`, bajando a 3–4 en la última llave (signo alterno entre tomas).
5. Buscar y corregir con `retoques.json` (cámaras con `u` 0..1, `dof`, `zooms`, `variante`, `_personajes`):
   - cámaras metidas en paredes;
   - objetos delante de las caras;
   - personajes cortados;
   - lugares vacíos o pobres: si falta detalle, añadir props de `src/motor/mundos/rico.ts`;
   - cifras que se salen del cuadro.
6. Si un lugar no existe, construirlo con el mismo nivel de detalle que `paris.ts` antes de renderizar.
   - **Muebles 3D CC0 (KayKit)**: `bash herramientas/modelos.sh` (una vez por sesión, antes de fotos y render) los
     deja en `public/modelos/`. Se ponen con `poner(R, 'furniture/lamp_standing', x, y, z, giro, {alto})` de
     `src/motor/modelos.ts` y se añaden a `MODELOS_DE[<lugar>]` para que se precarguen.
   - **Los muebles van donde mira la cámara** (a los lados y encima de lo que se encuadra, no en paredes lejanas
     tapadas). Lámparas encendidas con `halo()` para luz cálida en el cuadro, como la referencia.
   - Vestuario de época en `guion.json` (`rasgos`): `sombrero: fedora`, `cuello`, `solapas`, `corbata`,
     `pajarita`, `panuelo`, `delantal`. Personajes sin ningún detalle se ven pobres.
7. **Los animales se dibujan como animales** (lo pidió el usuario): nunca un cuerpo de persona con cabeza de animal.
   Ya hay perro (`papel: perro`) y cerdo (`papel: cochino` o `cerdo`) a cuatro patas en `src/motor/animales.ts`.
   Para otro animal (gato, caballo…), dibujarlo allí con el mismo estilo antes de usarlo. El animal entero tiene que
   caber en el cuadro (los de cuatro patas son largos: cámara un poco más lejos).

## 5. Render (unas 2–3 h con desenfoque de movimiento)
Renderizar desde una copia congelada para poder seguir editando `src/` mientras tanto:
`rm -rf /home/user/render_<id> && mkdir -p /home/user/render_<id> && cp -r src herramientas package.json tsconfig.json /home/user/render_<id>/ && cp -rL public /home/user/render_<id>/ && ln -s $PWD/node_modules /home/user/render_<id>/node_modules`
`cd /home/user/render_<id> && TEMP=/home/user/tmp TMP=/home/user/tmp nohup bash herramientas/render_trozos.sh <Comp> <total> 300 > out_render.log 2>&1 &`
Al terminar, copiar `out/<Comp>_mudo.mp4` al proyecto y borrar `/home/user/tmp/remotion-webpack-bundle-*`.

## 6. Sonido, subtítulos y montaje
1. Banda sonora original con el kit (`audio/dsp.py`, `instruments.py`, `sfx_gen.py`). Se escribe
   `audio/banda_<id>.py` tomando `audio/banda_lustig.py` como modelo:
   - música con secciones que siguen las tomas;
   - whoosh en los movimientos de cámara, impacto en las cifras y ambiente por lugar;
   - música y efectos 5–10 dB bajo la voz; master −14 LUFS, pico ≤ −1 dBTP.
2. Subtítulos:
   `$V herramientas/subtitulos.py src/videos/<id>/palabras.json out/<id>/subs.ass --video out/<Comp>_mudo.mp4`
   El detector solo ve caras humanas: si sale un animal, mirar cuadros de su toma y, si el subtítulo le tapa la
   cabeza, añadir `--fijo <seg inicio>-<seg fin>:1480` (o 880 para subirlo) y volver a montar.
3. Color como la referencia (petición del 14-12-2026: «que se parezca al de Ricks Clips»; así no hace falta
   tocar nada en CapCut):
   `$V herramientas/color.py out/<Comp>_mudo.mp4 out/<Comp>_mudo_color.mp4 --ref` (desde el 19-12-2026. `--vivo`
   dejaba el vídeo lavado: brillo 0.72 y saturación 0.22 contra 0.42/0.38 de un short de la referencia con 1,2 M de
   visitas; el usuario lo vio «el brillo y todo» mal. El mundo ya sale más oscuro y saturado del motor: `LOOK` en
   `src/motor/mundos/base.ts`). `bash herramientas/acabar.sh <id> <Comp> <carpeta>` hace color, subtítulos,
   montaje, versión móvil y comprobaciones de una vez.
   Lleva negros/medios/luces a Y' 0.19 / 0.575 / 0.895 y sube la saturación hasta croma ~34 (sin pasar de 0.45).
   Mirar un antes/después de 6 cuadros: si una escena de noche queda lavada, repetir con un p50 menor
   (tercer argumento, p. ej. 0.5).
4. Montaje (con el mudo ya corregido):
   `bash herramientas/montar.sh out/<Comp>_mudo_color.mp4 out/<id>/mezcla.wav out/<id>/subs.ass entregas/<id>/<id>`

## 7. Comprobaciones (no se entrega si alguna falla)
- `ffmpeg -i <final> -vf mpdecimate -f null -`: 0 cuadros repetidos.
- `ffmpeg -i <final> -af ebur128 -f null -`: −14 ±0.5 LUFS.
- `$V ~/.claude/skills/shorts-animados-3d/herramientas/medir_30fps.py <final> out/<id>/medida`: cámara en movimiento
  más del 80 % del tiempo y brillo cerca de la referencia (Y' p50 ~0.57 de día).
- **Fluidez (sin tirones):** desde el 19-12-2026 la cámara va rápida como la referencia (100–230 px/cuadro en los
  golpes) y el motor promedia 3–6 tomas por cuadro cuando corre (desenfoque de movimiento, `motor.ts`). Lo que se
  comprueba ahora: 0 cuadros repetidos y, en los cuadros rápidos, que se vea estela y no imagen doble.
- Mirar 8 cuadros repartidos por todo el vídeo y escuchar el principio y el final.
- 1080x1920, menos de 60 s, imagen y audio presentes.

## 8. Entregar (el usuario lo sube él mismo)
Desde el 13-12-2026 el usuario sube los vídeos a @clumsycenturies. No se publica con vidIQ.
1. Dejar en `entregas/<id>/`:
   - `<id>_subtitulos.mp4` (el que se sube);
   - `<id>.mp4` (sin subtítulos);
   - `<id>_movil.mp4` (más ligero, para pasarlo al móvil);
   - `SUBIR.txt` con el título (menos de 60 caracteres, en inglés, con gancho), la descripción y las etiquetas.
     **La descripción va sin créditos ni fuentes** (lo pidió el usuario el 14-12-2026): 1–2 frases con el gancho y
     los hashtags con #Shorts. Las fuentes se quedan en `guion.json`. Si la voz es de ElevenLabs gratis, avisar al
     usuario de que ese plan exige el crédito «Voice: ElevenLabs (elevenlabs.io)» y no permite monetizar.
2. Enviar los archivos al usuario con `SendUserFile` y pegar en el mensaje el título y la descripción para copiar.
3. Recordarle que lo suba desde la app de YouTube (botón «+», «Crear un Short» o «Subir vídeo»): en vertical y con
   menos de 3 min, YouTube lo trata como Short.
4. Mover la historia a «Hechas» en `HISTORIAS.md`, hacer commit y push.

## Errores ya vistos (no repetir)
- La alfombra con medallón gigante se ve mal en primeros planos: usar `alfombra()` con campo fino.
- Interiores demasiado claros y saturados: buscar un brillo de 0.25–0.4.
- La hora dorada en exteriores pone las sombras violetas.
- Rayos de luna sólidos: usar `rayo()` del kit.
- Cifras largas: `motor.cifra` ya las encoge.
- ElevenLabs hace pausas largas: `voz_elevenlabs.py` las comprime.
- Vídeo 1 se veía «a tirones»: la cámara llegaba a 95–115 px/cuadro (barridos con teleobjetivo) y las sacudidas
  movían la imagen ~30 px. Arreglado en `camara.ts` (límite de 24 px/cuadro, sacudidas de ~4,5 px).
