#!/usr/bin/env node
/**
 * Updates game(s), commits changes to this repo, pushes to GitHub, and deploys to Fly.io.
 *
 * Usage:
 *   node scripts/release.mjs                      # update all games & release
 *   node scripts/release.mjs poepsik-stars        # update only poepsik-stars & release
 *   node scripts/release.mjs --no-deploy          # commit & push only
 *   node scripts/release.mjs --no-push            # commit & deploy without git push
 *   node scripts/release.mjs --force              # force rebuild even if commit matches
 */
import { SITE_DIR, parseFlags, run } from './lib.mjs';
import { updateGames } from './update-games.mjs';

const { flags, positional } = parseFlags(process.argv.slice(2));
const results = updateGames(positional, flags);
const changed = results.filter((r) => r.updated);

const gitStatus = run('git', ['status', '--porcelain'], {
  cwd: SITE_DIR,
  capture: true,
}).trim();

if (!gitStatus) {
  console.log('\nNo changes to commit.');
  if (!flags.force) {
    process.exit(0);
  }
} else {
  const summary = changed.length
    ? `Update ${changed.map((r) => `${r.game} (${r.shortCommit})`).join(', ')}`
    : 'Update site assets';
  console.log(`\n==> Committing: ${summary}`);
  run('git', ['add', '-A'], { cwd: SITE_DIR });
  run('git', ['commit', '-m', summary], { cwd: SITE_DIR });
}

if (!flags.noPush) {
  console.log('\n==> Pushing to GitHub...');
  run('git', ['push', 'origin', 'main'], { cwd: SITE_DIR });
}

if (!flags.noDeploy) {
  console.log('\n==> Deploying to Fly.io...');
  run('flyctl', ['deploy', '--ha=false'], { cwd: SITE_DIR });
}
