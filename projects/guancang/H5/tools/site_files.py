"""Only these files belong in the public site and the downloadable bundle."""
from pathlib import Path

WEB = Path(__file__).resolve().parents[1]
FILES = ('index.html', 'execution-replay.js', 'execution-btc-close.js', 'execution.js', 'app.js', 'style.css', 'data.js', 'logo.svg', 'icon.png',
         'app.webmanifest', 'sw.js')
