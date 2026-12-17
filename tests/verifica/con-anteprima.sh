#!/bin/bash
# Avvia l'anteprima del sito solo per la durata del comando passato.
# Uso: npx vite build && tests/verifica/con-anteprima.sh node tests/verifica/roots.cjs
# Non lanciare due verifiche insieme: condividono la stessa porta.
cd "$(dirname "$0")/../.." && mkdir -p tests/out && (npx vite preview --host 127.0.0.1 --port 4174 >/dev/null 2>&1 &) ; sleep 2.5
"$@"; rc=$?
pkill -f "vite preview --host 127.0.0.1 --port 4174" ; exit $rc
