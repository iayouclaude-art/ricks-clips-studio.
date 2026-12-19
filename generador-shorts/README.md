# Generador de Shorts (caricatura animada)

Aplicación nueva, separada de Clips Studio, que crea shorts verticales con el motor de la skill original
**shorts-animados-3d**, guardada en `../.claude/skills/shorts-animados-3d/`. El estilo es caricatura animada:
personajes 2D dibujados dentro de escenarios 3D.

## Cómo abrirla

```
cd generador-shorts
npm install
npm run dev        # abre http://localhost:5173 en el móvil o el PC
npm run build      # versión para publicar (carpeta dist/)
```

La app también está publicada como página privada de Claude (solo la ve su dueño hasta que la comparta):
https://claude.ai/artifact/THJfCkw7bjjMs6UfskP1Bu. Para actualizarla, se publica de nuevo la carpeta `dist/`.

Cuando la app se abre dentro de Claude:
- el guion con IA lo escribe Claude, sin clave;
- las historias se guardan en la cuenta de la persona y solo ella las ve.

Cuando se abre fuera de Claude:
- la IA es Google Gemini, con una clave gratuita que se pone en Ajustes y se queda en ese navegador;
- las historias se guardan en ese navegador.

## Cómo se crea una historia

1. **Crear**, de una de cuatro formas:
   - una idea que la IA convierte en guion;
   - un guion escrito a mano;
   - el formulario guiado de la fórmula;
   - un ejemplo.

   Los tres ejemplos son historias reales con sus fuentes.
2. **Analizar.** `src/generador/analizar.ts` lee el guion y saca para cada frase su papel en la fórmula, el lugar,
   la hora, el clima, quién actúa, qué hace, con qué cara y la cifra importante.
3. **Planificar.** `src/generador/planificar.ts` lo convierte en proyecto:
   - una toma por frase;
   - tiempos de voz a 3,2–3,8 palabras por segundo;
   - cámara con planos según la fórmula: deslizamientos que frenan, destellos en saltos grandes y fundido al cambiar
     de lugar;
   - desenfoque y enfoque;
   - personajes que caminan hasta su sitio;
   - golpes de cámara e impactos.
4. **Editor** (`src/ui/Editor.tsx`). Se corrige cada frase, cada personaje y sus rasgos. Se ven las tomas, el
   texto completo y las fuentes. Cada cambio se planifica de nuevo y se guarda solo.

## De dónde sale cada parte

Los archivos de `src/motor/skill/` son copias exactas de `plantillas/alejandro/` de la skill:
`ink`, `lensblur`, `grade`, `cardshade`, `shade`, `lights`, `paint` y `troop`.

`toon.ts` es la única excepción. Lleva añadidos marcados con `[generador]`:
- peinados, gafas y animales;
- 14 expresiones nuevas;
- boca que habla;
- brazos en pose libre.

| Archivo | Qué hace |
|---|---|
| `src/motor/tipos.ts` | Modelo del proyecto (JSON): personajes, tomas, cámara, palabras. |
| `src/motor/camara.ts` | Llaves de cámara `{f, pos, look, fov, glide}` como `story.ts`. La cámara nunca se queda quieta y tiene sacudidas. |
| `src/motor/luz.ts` | Luces de la skill (día, atardecer) más noche, interior, tormenta y espacio. El sol es fijo en cada toma. |
| `src/motor/mundos/` | Diez lugares: pueblo, campo, bosque, playa, casa, ciudad, desierto, montaña, espacio y castillo. Usan las texturas pintadas y el agua de la skill. |
| `src/motor/poses.ts` | 17 acciones (hablar, caminar, correr, saltar, señalar, caer…) traducidas al dibujo de la skill. |
| `src/motor/reparto.ts` | Fichas de personaje en palabras sencillas, traducidas al vestuario de la skill. Hay unos 40 papeles listos. |
| `src/motor/post.ts` | Cadena de imagen de la skill: tinta, desenfoque, bloom, tono NEUTRAL y color. |
| `src/motor/motor.ts` | Dibuja cualquier cuadro de un proyecto. Hace fundidos de 6 cuadros entre tomas y pone la cifra discreta arriba. |

## Fases

- **A. Motor y vista previa** (hecha): escenarios, personajes, cámara, luz y reproductor.
- **B. Generador de historias** (hecha): de una idea a un guion con la fórmula de la skill, personajes, tomas y cámara.
- **C. Voz, música y efectos:** voz masculina en español, música y efectos sintetizados, mezcla a −14 LUFS.
- **D. Exportar:** MP4 desde el navegador y proyecto de Remotion para renderizar en el PC
  (`RENDERIZAR.bat` / `RENDERIZAR.command`).
- **E. Control de calidad:** medición a 30 fps. La cámara debe moverse en más del 80 % de los cuadros y debe haber
  0–1 cortes duros.

`prueba.html` es una página solo para desarrollo: saca fotos del motor desde las pruebas automáticas.
