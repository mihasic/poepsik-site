"""Loopback-only release receiver. Nginx serves the current validated tree."""
import hashlib
import hmac
import json
import os
import shutil
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import urlopen

from arcade import GAMES, download, require

ROOT = Path('/srv')
locks = {game: threading.Lock() for game in GAMES}
baseline = json.loads(Path('games.lock.json').read_text())


def latest(game):
    with urlopen(f'https://api.github.com/repos/mihasic/{game}/releases?per_page=100', timeout=12) as res:
        releases = json.loads(res.read(4 * 2**20))
    # GitHub's listing may follow commit chronology instead of publication order.
    releases.sort(key=lambda r: (r['published_at'] or '', r['id']), reverse=True)
    for release in releases:
        commit = release['target_commitish']
        if release['draft'] or release['prerelease'] or release['tag_name'] != 'arcade-' + commit:
            continue
        assets = [a for a in release['assets'] if a['name'] == 'game.zip' and a['state'] == 'uploaded']
        if len(assets) == 1 and assets[0]['digest']:
            return {'commit': commit, 'sha256': assets[0]['digest'].removeprefix('sha256:')}
    raise ValueError('no published arcade release')


def activate(game, release):
    home = ROOT / game
    current = home / 'current'
    existing = json.loads((current / 'version.json').read_text())
    if existing['commit'] == release['commit']:
        require(existing['sha256'] == release['sha256'])
        return
    with tempfile.TemporaryDirectory(dir=home) as tmp:
        stage = Path(tmp)
        dest = stage / 'games' / game
        dest.mkdir(parents=True)
        download(game, release['commit'], release['sha256'], dest)
        (stage / 'version.json').write_text(json.dumps(release))
        stage.chmod(0o755)
        # Keep one previous tree for requests already in flight.
        previous = current.resolve()
        new = home / ('build-' + stage.name)
        stage.rename(new)
        pending = home / 'next'
        pending.unlink(missing_ok=True)
        pending.symlink_to(new)
        pending.replace(current)
        for old in home.glob('build-*'):
            if old not in (new, previous):
                shutil.rmtree(old)
    print('Activated', game, release['commit'], flush=True)


def secret(game):
    return os.environ.get('HOOK_' + game.upper().replace('-', '_'), '')


def authorized(game, stamp, signature):
    key = secret(game)
    if game not in GAMES or not key or not stamp.isascii() or not stamp.isdigit() or len(stamp) > 12:
        return False
    expected = hmac.new(key.encode(), f'{game}:{stamp}'.encode(), hashlib.sha256).hexdigest()
    return abs(time.time() - int(stamp)) < 180 and hmac.compare_digest(expected.encode(), signature.encode())


def refresh(game, expected=None):
    with locks[game]:
        try:
            if not baseline[game].get('pinned'):
                release = latest(game)
                if expected and release['commit'] != expected:
                    return False
                activate(game, release)
            return True
        except Exception as exc:
            print('Refresh failed', game, type(exc).__name__, flush=True)
            return False


class Receiver(BaseHTTPRequestHandler):
    def do_POST(self):
        game = self.path.removeprefix('/hooks/')
        if not authorized(game, self.headers.get('X-Time', ''), self.headers.get('X-Signature', '')):
            self.send_error(403)
            return
        self.send_response(204 if refresh(game, self.headers.get('X-Commit')) else 503)
        self.end_headers()


if __name__ == '__main__':
    for game in GAMES:
        if secret(game):
            threading.Thread(target=refresh, args=(game,), daemon=True).start()
    ThreadingHTTPServer(('127.0.0.1', 8090), Receiver).serve_forever()
