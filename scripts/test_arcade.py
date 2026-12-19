import hashlib
import stat
import tempfile
import unittest
import zipfile
from pathlib import Path

from arcade import unpack, download


class TestArchive(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.dest = self.root / 'game'
        self.archive = self.root / 'game.zip'

    def bundle(self, extra=None):
        with zipfile.ZipFile(self.archive, 'w') as bundle:
            bundle.writestr('index.html', '<script src="./assets/game.js"></script>')
            bundle.writestr('assets/game.js', 'test')
            if extra:
                bundle.writestr(extra, '../other')
        return hashlib.sha256(self.archive.read_bytes()).hexdigest()

    def test_valid(self):
        unpack(self.archive, self.dest, self.bundle())
        self.assertEqual((self.dest / 'assets/game.js').read_text(), 'test')

    def test_invalid(self):
        for name in ('../other.js', '/other.js', 'a/../b.js', 'a\\b.js', '.git/config', 'other.html'):
            with self.subTest(name=name), self.assertRaises(ValueError):
                unpack(self.archive, self.dest / str(len(list(self.root.rglob('*')))), self.bundle(name))
        self.assertFalse((self.root / 'other.js').exists())

    def test_link(self):
        link = zipfile.ZipInfo('link.js')
        link.external_attr = stat.S_IFLNK << 16
        with self.assertRaises(ValueError):
            unpack(self.archive, self.dest, self.bundle(link))

    def test_checksum(self):
        self.bundle()
        with self.assertRaises(ValueError):
            unpack(self.archive, self.dest, '0' * 64)

    def test_game(self):
        with self.assertRaises(ValueError):
            download('neon-slalom', '0' * 40, '0' * 64, self.dest)


class TestReceiver(unittest.TestCase):
    def test_scoped_signatures(self):
        import hmac
        import os
        import time
        from unittest.mock import patch
        from receiver import authorized
        with patch.dict(os.environ, HOOK_DEROB='one', HOOK_POEPSIK_STARS='two', HOOK_HARD_PARKOUR='three'):
            def sign(game, stamp):
                return hmac.digest(b'one', f'{game}:{stamp}'.encode(), 'sha256').hex()
            now = str(int(time.time()))
            self.assertTrue(authorized('derob', now, sign('derob', now)))
            self.assertFalse(authorized('poepsik-stars', now, sign('poepsik-stars', now)))
            self.assertFalse(authorized('hard-parkour', now, sign('hard-parkour', now)))
            parkour = hmac.digest(b'three', f'hard-parkour:{now}'.encode(), 'sha256').hex()
            self.assertTrue(authorized('hard-parkour', now, parkour))
            self.assertFalse(authorized('derob', now, parkour))
            self.assertFalse(authorized('derob', '1', sign('derob', '1')))
            self.assertFalse(authorized('neon-slalom', now, ''))

    def test_atomic_update(self):
        from unittest.mock import patch
        import receiver
        with tempfile.TemporaryDirectory() as tmp, patch.object(receiver, 'ROOT', Path(tmp).resolve()):
            home = Path(tmp) / 'derob'
            (home / 'initial').mkdir(parents=True)
            (home / 'initial/version.json').write_text('{"commit":"old"}')
            (home / 'current').symlink_to('initial')
            release = {'commit': 'new', 'sha256': 'check'}
            with patch.object(receiver, 'download', side_effect=ValueError), self.assertRaises(ValueError):
                receiver.activate('derob', release)
            self.assertEqual((home / 'current').resolve(), (home / 'initial').resolve())
            with patch.object(receiver, 'download') as get:
                receiver.activate('derob', release)
                receiver.activate('derob', release)
                get.assert_called_once()
            self.assertTrue((home / 'current/games/derob').is_dir())

    def test_release_metadata(self):
        import io
        import json
        from unittest.mock import patch
        import receiver
        commit = 'a' * 40
        release = dict(target_commitish=commit, draft=False, prerelease=False,
                       id=2, published_at='2026-12-19T15:10:57Z',
                       tag_name='arcade-' + commit,
                       assets=[dict(name='game.zip', state='uploaded', digest='sha256:' + 'b' * 64)])
        old = dict(release, id=1, published_at='2026-12-19T15:03:36Z',
                   target_commitish='c' * 40, tag_name='arcade-' + 'c' * 40)
        response = io.BytesIO(json.dumps([old, release]).encode())
        with patch.object(receiver, 'urlopen', return_value=response):
            self.assertEqual(receiver.latest('derob'), dict(commit=commit, sha256='b' * 64))
