#!/usr/bin/env node
/**
 * Updates public/games/neon-slalom/ from the sibling ../neon-slalom repo.
 *
 * Game internals:
 * - Static HTML/PWA shell + single esbuild IIFE bundle at `dist/game.js`.
 * - `dist/game.js` is committed in git! When `dist/game.js` is already present
 *   and newer than `src/game.js`, we skip `npm ci` and `npm run build` entirely.
 * - Only runtime web assets are copied (excluding smoke.cjs, .command launcher,
 *   README, src/, and package*.json).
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
  run,
  updateLockEntry,
} from './lib.mjs';

const GAME = 'neon-slalom';
const ROOT_FILES = [
  'index.html',
  'manifest.webmanifest',
  'icon192.png',
  'icon512.png',
  'THREE-LICENSE.txt',
];

export function updateNeonSlalom(flags = {}) {
  const repo = ensureSiblingRepo(GAME, { noPull: flags.noPull });
  const destDir = path.join(PUBLIC_GAMES_DIR, GAME);
  const destIndex = path.join(destDir, 'index.html');

  if (isAlreadySynced(GAME, repo, destIndex, flags.force)) {
    console.log(`[${GAME}] Already up to date at ${repo.shortCommit} (${repo.subject}).`);
    return { game: GAME, updated: false, commit: repo.commit, shortCommit: repo.shortCommit };
  }

  const distBundle = path.join(repo.repoDir, 'dist', 'game.js');
  const sourceInputs = ['src/game.js', 'package.json', 'package-lock.json'].map(
    (f) => path.join(repo.repoDir, f),
  );

  // If dist/game.js is committed and already up to date with src/game.js, no build needed!
  const needsBuild = flags.force || isArtifactStale(distBundle, sourceInputs);

  if (needsBuild) {
    ensureNpmDeps(repo.repoDir, GAME);
    console.log(`[${GAME}] Rebuilding esbuild bundle (npm run build)...`);
    run('npm', ['run', 'build'], { cwd: repo.repoDir });
  } else {
    console.log(`[${GAME}] Committed dist/game.js is up to date; skipping build.`);
  }

  fs.rmSync(destDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(destDir, 'dist'), { recursive: true });
  for (const file of ROOT_FILES) {
    fs.copyFileSync(path.join(repo.repoDir, file), path.join(destDir, file));
  }
  fs.copyFileSync(distBundle, path.join(destDir, 'dist', 'game.js'));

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
  updateNeonSlalom(flags);
}
