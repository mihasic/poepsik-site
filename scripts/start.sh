#!/bin/sh
set -eu
uv run --offline --no-project --no-python-downloads python -B receiver.py &
receiver=$!
nginx -g 'daemon off;' &
web=$!
trap 'kill "$receiver" "$web" 2>/dev/null || true' EXIT TERM INT
wait -n
