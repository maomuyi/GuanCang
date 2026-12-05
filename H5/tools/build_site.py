"""Prepare a clean Pages artifact without copying development files."""
import argparse
import json
import re
from pathlib import Path
from site_files import WEB, FILES

parser = argparse.ArgumentParser()
parser.add_argument('output', type=Path)
parser.add_argument('revision', help='40-character source commit')
args = parser.parse_args()
if not re.fullmatch('[0-9a-f]{40}', args.revision):
    parser.error('expected a full Git SHA')
out = args.output
out.mkdir(parents=True, exist_ok=False)
for name in FILES:
    source = WEB / name
    if source.is_symlink() or not source.is_file():
        raise ValueError(name)
    (out / name).write_bytes(source.read_bytes())

# The public entry URL stays fixed. Give changed assets a fresh CDN cache key.
html = (out / 'index.html').read_text()
for name in FILES:
    if name not in ('index.html', 'sw.js'):
        if f'"{name}"' not in html:
            raise ValueError(f'missing resource reference: {name}')
        html = html.replace(f'"{name}"', f'"{name}?v={args.revision}"')
(out / 'index.html').write_text(html)
worker = (out / 'sw.js').read_text().replace('guancang-web-v2', 'guancang-web-' + args.revision)
(out / 'sw.js').write_text(worker)
json.loads((out / 'app.webmanifest').read_text())
(out / 'version.json').write_text(json.dumps({'commit': args.revision}) + '\n')
