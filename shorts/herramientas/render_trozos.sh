#!/usr/bin/env bash
# Render por trozos (reanudable): cada trozo es un MP4 aparte; si se corta, vuelve a correrlo y sigue donde iba.
# Uso: bash herramientas/render_trozos.sh <Composición> <total_cuadros> [trozo=300]
set -u
cd "$(dirname "$0")/.."
C=$1; T=$2; N=${3:-300}
B=${REMOTION_CHROME:-/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell}
mkdir -p out/trozos
: > out/trozos/lista.txt
for ((a=0; a<T; a+=N)); do
  b=$((a+N-1)); [ $b -ge $T ] && b=$((T-1))
  f=out/trozos/${C}_$(printf %05d $a).mp4
  echo "file '$(basename $f)'" >> out/trozos/lista.txt
  if [ -s "$f" ]; then echo "ya está $f"; continue; fi
  echo "render $a-$b $(date +%T)"
  npx remotion render src/index.ts "$C" "$f.tmp.mp4" --frames=$a-$b --codec h264 --crf 16 \
    --browser-executable="$B" --gl=swangle --concurrency=4 --timeout=300000 --log=error || { echo "falló $a-$b"; exit 1; }
  mv "$f.tmp.mp4" "$f"
done
# Remotion mete una pista de audio muda un poco más larga que el vídeo (10.048 s contra 10.000 s): si se junta tal
# cual, cada unión deja un hueco de 0.048 s que se ve como un cuadro repetido y desfasa la voz. Se juntan solo los vídeos.
mkdir -p out/trozos/v
: > out/trozos/v/lista.txt
while read -r _ q; do q=${q//\'/}
  ffmpeg -nostdin -y -loglevel error -i "out/trozos/$q" -map 0:v:0 -c copy "out/trozos/v/$q" || { echo "falló quitar audio $q"; exit 1; }
  echo "file '$q'" >> out/trozos/v/lista.txt
done < out/trozos/lista.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i out/trozos/v/lista.txt -c copy out/${C}_mudo.mp4 && echo "listo out/${C}_mudo.mp4 $(date +%T)"
