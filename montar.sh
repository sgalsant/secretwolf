#!/bin/sh
# Prepara la web que se publica: sh montar.sh <carpeta> <versión>
set -eu
version=$(printf %s "$2" | tr -cd 'A-Za-z0-9._-')
mkdir -p "$1/servidor"
cp -r index.html manifest.webmanifest css js audio iconos prueba "$1/"
cp servidor/sala.mjs "$1/servidor/"
sed "s/^const VERSION = 'desarrollo'/const VERSION = '$version'/" sw.js > "$1/sw.js"
grep -q "^const VERSION = '$version'" "$1/sw.js"
