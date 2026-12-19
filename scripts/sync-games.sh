#!/usr/bin/env bash
set -euo pipefail

DEV_DIR="${DEV_DIR:-$HOME/dev}"
SITE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
GAMES_DIR="$SITE_DIR/public/games"

sync_repo() {
  local name="$1"
  local repo="mihasic/$name"
  local dir="$DEV_DIR/$name"

  if [ -d "$dir/.git" ]; then
    echo "==> Pulling $name..."
    git -C "$dir" pull --ff-only
  else
    echo "==> Cloning $repo into $dir..."
    gh repo clone "$repo" "$dir"
  fi
}

sync_repo "poepsik-stars"
sync_repo "derob"
sync_repo "neon-slalom"

echo "==> Building poepsik-stars..."
(cd "$DEV_DIR/poepsik-stars" && npm ci && npx vite build --base=./)
rm -rf "$GAMES_DIR/poepsik-stars"
mkdir -p "$GAMES_DIR/poepsik-stars"
cp -R "$DEV_DIR/poepsik-stars/dist/." "$GAMES_DIR/poepsik-stars/"

echo "==> Building derob..."
(cd "$DEV_DIR/derob" && npm ci && npm run build)
rm -rf "$GAMES_DIR/derob"
mkdir -p "$GAMES_DIR/derob"
cp -R "$DEV_DIR/derob/dist/." "$GAMES_DIR/derob/"

echo "==> Building neon-slalom..."
(cd "$DEV_DIR/neon-slalom" && npm ci && npm run build)
rm -rf "$GAMES_DIR/neon-slalom"
mkdir -p "$GAMES_DIR/neon-slalom/dist"
cp "$DEV_DIR/neon-slalom/index.html" \
   "$DEV_DIR/neon-slalom/manifest.webmanifest" \
   "$DEV_DIR/neon-slalom/icon192.png" \
   "$DEV_DIR/neon-slalom/icon512.png" \
   "$DEV_DIR/neon-slalom/THREE-LICENSE.txt" \
   "$GAMES_DIR/neon-slalom/"
cp "$DEV_DIR/neon-slalom/dist/game.js" "$GAMES_DIR/neon-slalom/dist/game.js"

echo "Done! Static game files synced to $GAMES_DIR."
