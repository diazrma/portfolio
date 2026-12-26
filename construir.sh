#!/bin/sh
# Junta src/ e three.js em app.js. Uso: ./construir.sh
cd "$(dirname "$0")" && npm install --silent && npx esbuild src/main.js --bundle --minify --format=esm --target=es2021 --outfile=app.js
