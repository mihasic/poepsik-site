#!/usr/bin/env node
/**
 * Updates one, several, or all games from sibling repos next to poepsik-site.
 *
 * Usage:
 *   node scripts/update-games.mjs                        # update all games
 *   node scripts/update-games.mjs poepsik-stars          # update only poepsik-stars
 *   node scripts/update-games.mjs derob --force          # force rebuild + sync
 *   node scripts/update-games.mjs --no-pull              # skip git pull, use local checkouts
 */
import { fileURLToPath } from 'node:url';
import { parseFlags } from './lib.mjs';
import { updatePoepsikStars } from './update-poepsik-stars.mjs';
import { updateDerob } from './update-derob.mjs';
import { updateNeonSlalom } from './update-neon-slalom.mjs';

export const UPDATERS = {
  'poepsik-stars': updatePoepsikStars,
  derob: updateDerob,
  'neon-slalom': updateNeonSlalom,
};

export function updateGames(names, flags = {}) {
  const targets = names.length > 0 ? names : Object.keys(UPDATERS);
  for (const name of targets) {
    if (!UPDATERS[name]) {
      throw new Error(
        `Unknown game "${name}". Available: ${Object.keys(UPDATERS).join(', ')}`,
      );
    }
  }

  const results = [];
  for (const name of targets) {
    results.push(UPDATERS[name](flags));
  }
  return results;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { flags, positional } = parseFlags(process.argv.slice(2));
  const results = updateGames(positional, flags);
  const changed = results.filter((r) => r.updated);
  console.log(
    `\nSummary: ${changed.length}/${results.length} game(s) updated` +
      (changed.length
        ? ` (${changed.map((r) => `${r.game}@${r.shortCommit}`).join(', ')})`
        : '') +
      '.',
  );
}
