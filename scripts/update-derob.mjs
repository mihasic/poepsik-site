#!/usr/bin/env node
/**
 * Updates public/games/derob/ from the sibling ../derob repo.
 *
 * Game internals:
 * - React 19 + Three.js + Rapier3D + Tailwind v4 built via `tsc && vite build`.
 * - vite.config.ts already configures `base: './'`, so `npm run build` produces
 *   subpath-safe static assets in `dist/`.
 * - 3D models/HDRI live in `public/assets/`; if missing on a fresh clone,
 *   `npm run fetch-assets` downloads them first.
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

const GAME = 'derob';

export function updateDerob(flags = {}) {
  const repo = ensureSiblingRepo(GAME, { noPull: flags.noPull });
  const destDir = path.join(PUBLIC_GAMES_DIR, GAME);
  const destIndex = path.join(destDir, 'index.html');

  if (isAlreadySynced(GAME, repo, destIndex, flags.force)) {
    console.log(`[${GAME}] Already up to date at ${repo.shortCommit} (${repo.subject}).`);
    return { game: GAME, updated: false, commit: repo.commit, shortCommit: repo.shortCommit };
  }

  const assetsDir = path.join(repo.repoDir, 'public', 'assets', 'models');
  if (!fs.existsSync(assetsDir)) {
    ensureNpmDeps(repo.repoDir, GAME);
    console.log(`[${GAME}] Missing public/assets/models; running npm run fetch-assets...`);
    run('npm', ['run', 'fetch-assets'], { cwd: repo.repoDir });
  }

  const distIndex = path.join(repo.repoDir, 'dist', 'index.html');
  const sourceInputs = [
    'index.html',
    'src',
    'public',
    'vite.config.ts',
    'tsconfig.json',
    'package.json',
    'package-lock.json',
  ].map((f) => path.join(repo.repoDir, f));

  const needsBuild = flags.force || isArtifactStale(distIndex, sourceInputs);

  if (needsBuild) {
    ensureNpmDeps(repo.repoDir, GAME);
    console.log(`[${GAME}] Building TypeScript + Vite bundle (npm run build)...`);
    run('npm', ['run', 'build'], { cwd: repo.repoDir });
  } else {
    console.log(`[${GAME}] dist/ is already fresh; skipping build.`);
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
  updateDerob(flags);
}
