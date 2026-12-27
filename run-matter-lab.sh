#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 20 or newer is required." >&2
  exit 1
fi
(
  sleep 1
  if command -v xdg-open >/dev/null 2>&1; then xdg-open http://127.0.0.1:3180 >/dev/null 2>&1 || true
  elif command -v open >/dev/null 2>&1; then open http://127.0.0.1:3180 >/dev/null 2>&1 || true
  fi
) &
echo "Starting Matter Lab at http://127.0.0.1:3180"
echo "Press Ctrl+C to stop."
node tools/serve.mjs dist
