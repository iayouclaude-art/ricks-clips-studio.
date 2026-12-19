#!/bin/bash
# Modelos 3D CC0 (KayKit, Kay Lousberg: «Free for personal and commercial use, no attribution required») para llenar
# los escenarios. No van en git (pesan): este script los baja de GitHub si faltan y copia solo .gltf/.bin/.png a
# public/modelos/<paquete>/. Seguro repetirlo: no hace nada si ya están.
set -e
cd "$(dirname "$0")/.."
ORIG=${ASSETS3D:-/home/user/assets3d}
mkdir -p "$ORIG" public/modelos
for p in furniture-bits city-builder-bits restaurant-bits halloween-bits medieval-hexagon-pack; do
  corto=${p%-bits}; corto=${corto%-pack}
  if [ ! -d "$ORIG/$p" ]; then
    nombre=$(echo "$p" | sed -E 's/(^|-)([a-z])/\1\U\2/g')
    git clone -q --depth 1 "https://github.com/KayKit-Game-Assets/KayKit-$nombre-1.0.git" "$ORIG/$p"
  fi
  dest=public/modelos/$corto
  if [ ! -f "$dest/.listo" ]; then
    mkdir -p "$dest"
    find "$ORIG/$p" -path '*gltf*' \( -name '*.gltf' -o -name '*.bin' -o -name '*.png' \) -exec cp {} "$dest/" \;
    touch "$dest/.listo"
  fi
  echo "$corto: $(ls $dest/*.gltf | wc -l) modelos"
done
