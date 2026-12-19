#!/usr/bin/env bash
set -euo pipefail
image=$(docker build -q .)
container=$(docker run -d -p 127.0.0.1::8080 "$image")
trap 'docker rm -f "$container" >/dev/null' EXIT
url=http://$(docker port "$container" 8080/tcp | head -1)
curl --retry 5 --retry-all-errors -fsS "$url/" >/dev/null
for path in / /games/{derob,poepsik-stars,hard-parkour,neon-slalom}/ /poepsik-mascot.png /missing /.git/config; do
  headers=$(curl -sSI -H 'Origin: https://example.org' "$url$path")
  case "$path" in
    /missing|/.git/config) status=404 ;;
    *) status=200 ;;
  esac
  grep -q "HTTP/1.1 $status " <<<"$headers"
  grep -qi 'Cross-Origin-Resource-Policy: same-origin' <<<"$headers"
  grep -qi "frame-ancestors 'none'" <<<"$headers"
  if grep -qi 'Access-Control-Allow-Origin:' <<<"$headers"; then exit 1; fi
  if [[ $path == /games/* ]]; then
    script=$(curl -fsS "$url$path" | sed -n 's/.*<script[^>]*src="\([^"]*\)".*/\1/p')
    [[ $script == *.js && $script != /* && $script != *:* && $script != *..* ]]
    curl -fsSI "$url$path$script" | grep -i 'Content-Type: application/javascript'
  fi
done
[[ $(curl -s -X OPTIONS -o /dev/null -w '%{http_code}' "$url/") == 405 ]]
for game in derob poepsik-stars hard-parkour; do
  curl -fsS "$url/versions/$game.json" | grep -q sha256
  [[ $(curl -s -X POST -o /dev/null -w '%{http_code}' "$url/hooks/$game") == 403 ]]
done
