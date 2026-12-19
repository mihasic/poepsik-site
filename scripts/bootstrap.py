import json
from pathlib import Path
from arcade import GAMES, download

lock = json.loads(Path('games.lock.json').read_text())
for game in GAMES:
    release = lock[game]
    home = Path('/srv') / game
    initial = home / 'initial'
    dest = initial / 'games' / game
    dest.mkdir(parents=True)
    download(game, release['commit'], release['sha256'], dest)
    (initial / 'version.json').write_text(json.dumps(release))
    (home / 'current').symlink_to('initial')
