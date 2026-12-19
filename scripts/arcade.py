"""Install only public, commit-addressed arcade releases into fixed game roots."""
import hashlib
import re
import shutil
import stat
import tempfile
import zipfile
from pathlib import Path
from urllib.request import urlopen

GAMES = ('derob', 'poepsik-stars', 'hard-parkour')
LIMIT = 64 * 1024**2
EXTENSIONS = set('js css glb hdr txt jpg jpeg png webp svg import wasm webmanifest woff woff2 mp3 ogg'.split())


def require(condition):
    if not condition:
        raise ValueError('invalid arcade release')


def unpack(archive, dest, digest):
    require(archive.stat().st_size <= LIMIT)
    with archive.open('rb') as stream:
        require(hashlib.file_digest(stream, 'sha256').hexdigest() == digest)
    with zipfile.ZipFile(archive) as bundle:
        require(len(bundle.filelist) <= 5000)
        require(sum(entry.file_size for entry in bundle.filelist) <= 200 * 1024**2)
        for entry in bundle.filelist:
            name = entry.filename
            parts = name.removesuffix('/').split('/')
            require(len(parts) <= 16 and len(name) < 512)
            require(all(re.fullmatch(r'[a-zA-Z0-9_][a-zA-Z0-9_. -]*', p) for p in parts))
            kind = stat.S_IFMT(entry.external_attr >> 16)
            if entry.is_dir():
                require(kind in (0, stat.S_IFDIR))
                continue
            require(kind in (0, stat.S_IFREG))
            target = dest.joinpath(*parts)
            require(name == 'index.html' or target.suffix[1:].lower() in EXTENSIONS)
            target.parent.mkdir(parents=True, exist_ok=True)
            with bundle.open(entry) as src, target.open('xb') as out:
                shutil.copyfileobj(src, out)
    index = dest / 'index.html'
    require(index.stat().st_size <= 1024**2)
    scripts = re.findall(r'<script\b[^>]*\bsrc="([^"]+)"', index.read_text())
    require(len(scripts) == 1 and re.fullmatch(r'\./assets/[\w-]+\.js', scripts[0]))
    require((dest / scripts[0]).is_file() and (dest / scripts[0]).stat().st_size > 0)


def download(game, commit, digest, dest):
    require(game in GAMES and re.fullmatch('[0-9a-f]{40}', commit))
    require(re.fullmatch('[0-9a-f]{64}', digest))
    url = f'https://github.com/mihasic/{game}/releases/download/arcade-{commit}/game.zip'
    with tempfile.TemporaryDirectory() as tmp:
        archive = Path(tmp) / 'game.zip'
        with urlopen(url, timeout=30) as response, archive.open('wb') as stream:
            while chunk := response.read(1024**2):
                require(stream.tell() + len(chunk) <= LIMIT)
                stream.write(chunk)
        unpack(archive, dest, digest)
