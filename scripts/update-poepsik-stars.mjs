#!/usr/bin/env node
/**
 * Updates public/games/poepsik-stars/ from the sibling ../poepsik-stars repo.
 *
 * Game internals:
 * - Pure JS + Three.js bundled by Vite 8 with no vite.config.* file.
 * - Because there is no vite.config, plain `npm run build` emits absolute `/assets/`
 *   paths that break under `/games/poepsik-stars/`. We explicitly build with
 *   `npx vite build --base=./` and verify the built index.html uses relative paths.
 * - Includes fast `node --test` unit tests (game.test.js).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PUBLIC_GAMES_DIR,
  ensureSiblingRepo,
  ensureNpmDeps,
  isAlreadySynced,
  isArtifactStale,
  parseFlags,
  replaceDir,
  run,
  updateLockEntry,
} from './lib.mjs';

const GAME = 'poepsik-stars';

export function updatePoepsikStars(flags = {}) {
  const repo = ensureSiblingRepo(GAME, { noPull: flags.noPull });
  const destDir = path.join(PUBLIC_GAMES_DIR, GAME);
  const destIndex = path.join(destDir, 'index.html');

  if (isAlreadySynced(GAME, repo, destIndex, flags.force)) {
    console.log(`[${GAME}] Already up to date at ${repo.shortCommit} (${repo.subject}).`);
    return { game: GAME, updated: false, commit: repo.commit, shortCommit: repo.shortCommit };
  }

  const distIndex = path.join(repo.repoDir, 'dist', 'index.html');
  const sourceInputs = [
    'index.html',
    'main.js',
    'game.js',
    'heroes.js',
    'terrain.js',
    'package.json',
    'package-lock.json',
  ].map((f) => path.join(repo.repoDir, f));

  const hasWrongBase =
    fs.existsSync(distIndex) &&
    /src="\/assets\//.test(fs.readFileSync(distIndex, 'utf8'));

  const needsBuild =
    flags.force || hasWrongBase || isArtifactStale(distIndex, sourceInputs);

  if (needsBuild) {
    ensureNpmDeps(repo.repoDir, GAME);
    if (!flags.skipTests) {
      console.log(`[${GAME}] Running unit tests (npm test)...`);
      run('npm', ['test'], { cwd: repo.repoDir });
    }
    console.log(`[${GAME}] Building with Vite (relative base ./)...`);
    run('npx', ['vite', 'build', '--base=./'], { cwd: repo.repoDir });
  } else {
    console.log(`[${GAME}] dist/ is already fresh with relative base; skipping build.`);
  }

  replaceDir(path.join(repo.repoDir, 'dist'), destDir);

  updateLockEntry(GAME, {
    commit: repo.commit,
    shortCommit: repo.shortCommit,
    dirty: repo.dirty,
    subject: repo.subject,
    updatedAt: new Date().toISOString(),
  });

  console.log(`[${GAME}] Synced ${repo.shortCommit} -> public/games/${GAME}/`);
  return { game: GAME, updated: true, commit: repo.commit, shortCommit: repo.shortCommit };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { flags } = parseFlags(process.argv.slice(2));
  updatePoepsikStars(flags);
}
