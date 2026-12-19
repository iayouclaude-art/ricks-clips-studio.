#!/bin/bash
# acabar.sh <id> <Comp> <carpeta snapshot> : color, subtítulos, montaje, versión móvil y comprobaciones
set -e
ID=$1; C=$2; SNAP=$3
V=/opt/voz/venv/bin/python
cd "$(dirname "$0")/.."
mkdir -p out/$ID entregas/$ID
cp "$SNAP/out/${C}_mudo.mp4" out/${C}_mudo.mp4
$V herramientas/color.py out/${C}_mudo.mp4 out/${C}_mudo_color.mp4 --ref
$V herramientas/subtitulos.py src/videos/$ID/palabras.json out/$ID/subs.ass --video out/${C}_mudo.mp4
bash herramientas/montar.sh out/${C}_mudo_color.mp4 out/$ID/mezcla.wav out/$ID/subs.ass entregas/$ID/$ID
ffmpeg -y -loglevel error -i entregas/$ID/${ID}_subtitulos.mp4 -c:v libx264 -crf 23 -preset slow -profile:v high -level 4.1 \
  -pix_fmt yuv420p -maxrate 3.5M -bufsize 7M -c:a aac -b:a 160k -movflags +faststart entregas/$ID/${ID}_movil.mp4
echo "== archivos"; ls -la entregas/$ID/
echo "== formato"; ffprobe -v error -show_entries stream=codec_type,width,height,r_frame_rate -show_entries format=duration -of compact entregas/$ID/${ID}_subtitulos.mp4
echo "== repetidos"; $V herramientas/difs.py entregas/$ID/$ID.mp4 | tail -3
echo "== volumen"; ffmpeg -nostats -i entregas/$ID/${ID}_subtitulos.mp4 -af loudnorm=print_format=summary -f null - 2>&1 | grep -E "Input Integrated|Input True Peak"
echo "== medida"; $V ~/.claude/skills/shorts-animados-3d/herramientas/medir_30fps.py entregas/$ID/$ID.mp4 out/$ID/medida 2>&1 | tail -12
