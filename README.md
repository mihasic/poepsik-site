# Poepsik Arcade (`poepsik.fly.dev`)

A non-commercial static website hosting browser games made for fun with kids.

## Included Games

- **Poepsik Stars** (`/games/poepsik-stars/`) — from `mihasic/poepsik-stars`
- **Derob Driving Empire** (`/games/derob/`) — from `mihasic/derob`
- **Neon Slalom** (`/games/neon-slalom/`) — from `mihasic/neon-slalom`

## Updating & Releasing Games

Each game has a dedicated updater script in `scripts/` that clones/pulls its repository **next to this repo** (`../<game>`), knows that game's build internals, skips unnecessary installs/builds when outputs or `games.lock.json` are already current, and syncs static files into `public/games/`:

```bash
# Update a single game (or all games if omitted)
node scripts/update-games.mjs poepsik-stars
node scripts/update-games.mjs derob
node scripts/update-games.mjs neon-slalom
node scripts/update-games.mjs

# Or run an individual game script directly
./scripts/update-poepsik-stars.mjs
./scripts/update-derob.mjs
./scripts/update-neon-slalom.mjs

# Update, commit, push to GitHub, and deploy to Fly.io in one command
node scripts/release.mjs poepsik-stars
node scripts/release.mjs
```

Supported flags: `--force` (rebuild even if commit matches `games.lock.json`), `--no-pull` (use local sibling checkout without `git pull`), `--skip-tests` (skip `poepsik-stars` unit tests), `--no-push`, `--no-deploy`.
