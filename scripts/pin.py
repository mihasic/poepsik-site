"""Refresh a verified image baseline from the latest published game.zip."""
import argparse
import json
import tempfile
from pathlib import Path
from arcade import GAMES, download
from receiver import latest

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('game', choices=GAMES)
game = parser.parse_args().game
release = latest(game)
with tempfile.TemporaryDirectory() as tmp:
    download(game, release['commit'], release['sha256'], Path(tmp))
lock = Path('games.lock.json')
entries = json.loads(lock.read_text())
entries[game] = release
lock.write_text(json.dumps(entries, indent=2) + '\n')
