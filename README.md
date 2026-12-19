# Poepsik Arcade (`poepsik.fly.io`)

A non-commercial static website hosting browser games made for fun with kids.

## Included Games

- **Poepsik Stars** (`/games/poepsik-stars/`) — from `mihasic/poepsik-stars`
- **Derob Driving Empire** (`/games/derob/`) — from `mihasic/derob`
- **Neon Slalom** (`/games/neon-slalom/`) — from `mihasic/neon-slalom`

## Updating Games

Run `./scripts/sync-games.sh` to clone/pull the latest game repos into `~/dev`, build them, and copy their static outputs into `public/games/`:

```bash
./scripts/sync-games.sh
git add public/games
git commit -m "Update games"
git push
flyctl deploy
```
