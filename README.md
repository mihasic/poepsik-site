# Poepsik Arcade

[Play the arcade](https://poepsik.fly.dev/). Nginx serves the site and Neon Slalom.
Derob, Poepsik Stars and Highline (hard-parkour) publish independently from their own public GitHub repos.

## Push releases

1. A main push runs each game's .github/workflows/arcade.yml. A read-only job
   builds and tests the game. A fresh runner publishes game.zip at arcade-<commit>
   using its own repository's temporary contents-write GITHUB_TOKEN.
2. A separate job signs the game name and timestamp with ARCADE_HOOK_KEY and
   posts to /hooks/<game>. Each repo has a different key. Neither has a site
   token or Fly credentials. GitHub contents-write is repository-wide inside
   the publishing repo. Only the receiver controls the site destination.
3. The receiver checks the signature and resolves the latest published matching
   release from the fixed repository over HTTPS. It ignores request bodies.
   It verifies GitHub's SHA-256, bounds the download and extracted sizes, rejects
   links, unsafe paths and unsupported files, and checks the relative entry script.
   A symlink swap activates the staged tree without restarting Nginx.
4. A single Fly machine serves all games. Each start serves the verified image
   baseline immediately and checks releases once in the background. No timer
   runs. A failed refresh leaves the existing tree active. GitHub API rate limits
   or outages on cold start can leave the baseline active until another push,
   a successful notification retry, or restart. Multi-machine hosting would
   require fan-out. Re-run the notify job to retry a delivery.

## Operations

Keep HOOK_DEROB, HOOK_POEPSIK_STARS and HOOK_HARD_PARKOUR in Fly secrets. Match each to the
corresponding GitHub Actions ARCADE_HOOK_KEY. Use independent random 32-byte
hex strings. Rotate both ends together. Local containers without keys reject hooks.

Run `uv run --no-project python scripts/pin.py derob` (or poepsik-stars or hard-parkour) to
verify and update the next image baseline. Review and commit games.lock.json.
To roll back, restore a known good commit and sha256 there and set "pinned"
to true for that game, then redeploy. Remove the flag to follow releases again.
Keep baseline release assets available for image rebuilds. Release digests
provide integrity, not protection against a compromised publishing repository.
Games share one browser origin and storage. Only publish trusted game code.

Run `uv run --no-project python -B -m unittest discover -s scripts` and
`bash scripts/smoke.sh`. Deploy harness changes using
`flyctl deploy --app poepsik --remote-only --ha=false`.
For Neon Slalom only, run `node scripts/update-neon-slalom.mjs`, review and
commit the static files and lock entry, then deploy the harness manually.

Check the active versions at [/versions/derob.json](https://poepsik.fly.dev/versions/derob.json), [/versions/hard-parkour.json](https://poepsik.fly.dev/versions/hard-parkour.json) and [/versions/poepsik-stars.json](https://poepsik.fly.dev/versions/poepsik-stars.json).
