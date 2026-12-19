import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SITE_DIR = path.resolve(__dirname, '..');
export const SIBLING_DIR = path.resolve(SITE_DIR, '..');
export const PUBLIC_GAMES_DIR = path.join(SITE_DIR, 'public', 'games');
export const LOCK_FILE = path.join(SITE_DIR, 'games.lock.json');
export const GITHUB_OWNER = 'mihasic';

export function run(cmd, args, options = {}) {
  const { cwd = SITE_DIR, capture = false } = options;
  return execFileSync(cmd, args, {
    cwd,
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    encoding: 'utf8',
  });
}

export function parseFlags(argv) {
  const flags = {
    force: argv.includes('--force'),
    noPull: argv.includes('--no-pull'),
    noPush: argv.includes('--no-push'),
    noDeploy: argv.includes('--no-deploy'),
    skipTests: argv.includes('--skip-tests'),
  };
  const positional = argv.filter((a) => !a.startsWith('-'));
  return { flags, positional };
}

export function readLock() {
  if (!fs.existsSync(LOCK_FILE)) return {};
  return JSON.parse(fs.readFileSync(LOCK_FILE, 'utf8'));
}

export function writeLock(lock) {
  const sorted = Object.fromEntries(
    Object.keys(lock)
      .sort()
      .map((k) => [k, lock[k]]),
  );
  fs.writeFileSync(LOCK_FILE, JSON.stringify(sorted, null, 2) + '\n');
}

export function updateLockEntry(gameName, entry) {
  const lock = readLock();
  lock[gameName] = entry;
  writeLock(lock);
}

/**
 * Ensures the sibling repo exists next to poepsik-site and pulls latest if clean.
 * Returns { repoDir, commit, shortCommit, dirty, subject }.
 */
export function ensureSiblingRepo(repoName, { noPull = false } = {}) {
  const repoDir = path.join(SIBLING_DIR, repoName);
  const fullSlug = `${GITHUB_OWNER}/${repoName}`;

  if (!fs.existsSync(path.join(repoDir, '.git'))) {
    console.log(`[${repoName}] Cloning ${fullSlug} into ${repoDir}...`);
    try {
      run('gh', ['repo', 'clone', fullSlug, repoDir], { cwd: SIBLING_DIR });
    } catch {
      run('git', ['clone', `https://github.com/${fullSlug}.git`, repoDir], {
        cwd: SIBLING_DIR,
      });
    }
  } else if (!noPull) {
    const status = run('git', ['status', '--porcelain'], {
      cwd: repoDir,
      capture: true,
    }).trim();
    if (status) {
      console.log(
        `[${repoName}] Working tree has local edits; skipping git pull and using local state.`,
      );
    } else {
      console.log(`[${repoName}] Pulling latest in ${repoDir}...`);
      run('git', ['pull', '--ff-only'], { cwd: repoDir });
    }
  }

  const commit = run('git', ['rev-parse', 'HEAD'], {
    cwd: repoDir,
    capture: true,
  }).trim();
  const shortCommit = commit.slice(0, 7);
  const subject = run('git', ['log', '-1', '--pretty=%s'], {
    cwd: repoDir,
    capture: true,
  }).trim();
  const dirty =
    run('git', ['status', '--porcelain'], {
      cwd: repoDir,
      capture: true,
    }).trim().length > 0;

  return { repoDir, commit, shortCommit, dirty, subject };
}

/**
 * Returns true if npm ci is needed (missing node_modules or package-lock.json is newer).
 */
export function needsNpmInstall(repoDir) {
  const lockPath = path.join(repoDir, 'package-lock.json');
  const nmLock = path.join(repoDir, 'node_modules', '.package-lock.json');
  if (!fs.existsSync(nmLock)) return true;
  if (!fs.existsSync(lockPath)) return false;
  return fs.statSync(lockPath).mtimeMs > fs.statSync(nmLock).mtimeMs;
}

export function ensureNpmDeps(repoDir, label) {
  if (needsNpmInstall(repoDir)) {
    console.log(`[${label}] Installing npm dependencies (npm ci)...`);
    run('npm', ['ci'], { cwd: repoDir });
  }
}

function maxMtimeMs(targetPath) {
  if (!fs.existsSync(targetPath)) return 0;
  const stat = fs.statSync(targetPath);
  if (!stat.isDirectory()) return stat.mtimeMs;
  let newest = stat.mtimeMs;
  for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') {
      continue;
    }
    const childMax = maxMtimeMs(path.join(targetPath, entry.name));
    if (childMax > newest) newest = childMax;
  }
  return newest;
}

/**
 * Returns true if artifactPath is missing or older than any of inputPaths.
 */
export function isArtifactStale(artifactPath, inputPaths) {
  if (!fs.existsSync(artifactPath)) return true;
  const artifactTime = fs.statSync(artifactPath).mtimeMs;
  for (const p of inputPaths) {
    if (maxMtimeMs(p) > artifactTime) return true;
  }
  return false;
}

export function isAlreadySynced(gameName, repoInfo, destIndexFile, force) {
  if (force || repoInfo.dirty) return false;
  if (!fs.existsSync(destIndexFile)) return false;
  const entry = readLock()[gameName];
  return Boolean(entry && entry.commit === repoInfo.commit && !entry.dirty);
}

export function replaceDir(srcDir, destDir) {
  fs.rmSync(destDir, { recursive: true, force: true });
  fs.mkdirSync(destDir, { recursive: true });
  fs.cpSync(srcDir, destDir, { recursive: true });
}
