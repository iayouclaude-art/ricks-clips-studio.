#!/usr/bin/env bash
# Junta el vídeo mudo de Remotion con la mezcla (paso 11 de la skill: -map 0:v:0 -map 1:a:0) y hace la versión
# con subtítulos aparte. Codifica para que se reproduzca fluido en el móvil (H.264 high, 30 fps fijos, ~8 Mbps).
# Uso: bash herramientas/montar.sh <video_mudo.mp4> <mezcla.wav> <subs.ass> <salida_sin_extension>
set -euo pipefail
V=$1; A=$2; S=$3; O=$4
# setpts numera los cuadros de nuevo (0, 1/30, 2/30…): así nunca se repite ni se salta uno al pasar a 30 fps fijos.
X=(-c:v libx264 -crf 19 -preset medium -profile:v high -pix_fmt yuv420p -r 30 -g 60 -maxrate 10M -bufsize 20M)
ffmpeg -y -loglevel error -i "$V" -i "$A" -map 0:v:0 -map 1:a:0 -vf "setpts=N/30/TB" "${X[@]}" -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart "$O.mp4"
ffmpeg -y -loglevel error -i "$V" -i "$A" -map 0:v:0 -map 1:a:0 -vf "setpts=N/30/TB,ass=$S" "${X[@]}" -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart "${O}_subtitulos.mp4"
for f in "$O.mp4" "${O}_subtitulos.mp4"; do
  ffprobe -v error -show_entries stream=codec_type,width,height,duration -of compact=p=0 "$f" | tr '\n' ' '; echo " <- $f"
done
