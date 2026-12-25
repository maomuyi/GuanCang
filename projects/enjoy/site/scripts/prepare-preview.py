"""Turn the compact ENJOY iOS preview into same-origin, on-demand media."""
import argparse
import base64
import gzip
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent
EXPORTER = ROOT.parent / "iOS" / "tools" / "preview" / "build.py"
EXTENSIONS = {
    "image/avif": "avif", "image/webp": "webp", "image/svg+xml": "svg",
    "image/jpeg": "jpg", "image/png": "png",
}


def replace_once(source, old, new):
    if source.count(old) != 1:
        raise ValueError("Incompatible preview near " + old[:80])
    return source.replace(old, new, 1)


def image_policy(html):
    start = html.index('<meta http-equiv="Content-Security-Policy"')
    end = html.index(">", start)
    policy = html[start:end].replace("img-src ", "img-src 'self' ")
    return html[:start] + policy.replace("http://127.0.0.1:18737 ", "") + html[end:]


def extract(source, output):
    media = re.search(b'<script id="media" type="application/octet-stream">([^<]+)</script>', source)
    if not media:
        raise ValueError("Expected an offline preview with embedded media")
    text = (source[:media.start()] + source[media.end():]).decode()
    payload = re.search('<script id="docs" type="application/gzip">([^<]+)</script>', text)
    if not payload or 'data-atlas' not in text:
        raise ValueError("Build the preview with --compact --atlas --maps-demo")
    doc, paths, images, audio = json.loads(gzip.decompress(base64.b64decode(payload[1])))
    if 'window.enjoyGlobeDemo=' not in doc['main'] or set(paths.values()) != set(images):
        raise ValueError("Missing Google Maps adapter or incomplete preview index")
    if re.search(r'AIza[\w-]{35}', text + ''.join(doc.values())):
        raise ValueError("Refusing to package an embedded Google key")

    raw = media[1]
    assets = output / 'media'
    assets.mkdir(parents=True, exist_ok=True)

    def write_asset(ext, span):
        start, end, size = span
        if not (0 <= start < end <= len(raw) and end - start == (size + 3) // 4 * 5):
            raise ValueError("Invalid preview media range")
        # build.py escapes '<' in its padded Base85 stream for HTML script tags.
        encoded = raw[start:end].replace(b':', b'<')
        data = base64.b85decode(encoded)[:size]
        if len(data) != size or base64.b85encode(data, pad=True) != encoded:
            raise ValueError("Corrupt media stream")
        path = assets / (hashlib.sha256(data).hexdigest()[:28] + '.' + ext)
        if not path.exists():
            path.write_bytes(data)
        elif path.read_bytes() != data:
            raise ValueError("Unexpected media contents at " + path.name)
        return path.relative_to(output).as_posix()

    pictures = {key: write_asset(EXTENSIONS[kind], span) for key, (kind, span) in images.items()}
    voices = {line: write_asset('m4a', span) for line, span in audio.items()}
    for name in ('main', 'guest'):
        doc[name] = image_policy(doc[name])
    doc['main'] = replace_once(doc['main'],
        'const buffers=await Promise.all(bank.map(bytes=>context.decodeAudioData(bytes)))',
        '''const fetched=await Promise.all(bank)
    if(!timers.has(id))return true
    const buffers=await Promise.all(fetched.map(bytes=>context.decodeAudioData(bytes)))''')
    doc['main'] = replace_once(doc['main'],
        "const bytes=window.enjoyLineAudio('@guest-'+round)",
        """const bytes=await window.enjoyLineAudio('@guest-'+round)
        if(!timers.has(id))return""")

    pack = json.dumps([doc, paths, pictures, voices], ensure_ascii=False, separators=(',', ':')).encode()
    text = text[:payload.start(1)] + base64.b64encode(gzip.compress(pack, mtime=0)).decode() + text[payload.end(1):]
    text = replace_once(image_policy(text), 'connect-src https:', "connect-src 'self' https:")
    text = text[:text.index("  const media=$('media')")] + text[text.index("  const urls=new Map(),misses="):]
    text = text[:text.index('  function voiceBytes(line){')] + '''  function voiceBytes(line){
    if(!Object.hasOwn(voices,line))return
    return fetch(new URL(voices[line],location.href),{mode:'same-origin',signal:AbortSignal.timeout(8000)}).then(response=>{
      if(!response.ok)throw new Error('Audio unavailable')
      return response.arrayBuffer()
    })
  }
''' + text[text.index('  function art(path){'):]
    text = replace_once(text, '''      const [type,range]=binaries[id]
      urls.set(id,URL.createObjectURL(new Blob([unpack(range)],{type})))''',
        '''      urls.set(id,new URL(binaries[id],location.href).href)''')
    (output / 'index.html').write_text(text, encoding='utf-8')
    print(f"Prepared {len(pictures)} images and {len(voices)} audio clips")


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    inputs = parser.add_mutually_exclusive_group()
    inputs.add_argument('--html', type=Path, help='An existing compact ENJOY atlas preview')
    inputs.add_argument('--app', type=Path, help='Use a built ENJOY.app instead of the source tree')
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix='enjoy-site-') as temp:
        preview = args.html or Path(temp) / 'preview.html'
        if not args.html:
            command = [sys.executable, str(EXPORTER), str(preview), '--compact', '--atlas', '--maps-demo']
            if args.app:
                command.extend(['--app', str(args.app.resolve())])
            subprocess.run(command, check=True)
        extract(preview.read_bytes(), ROOT / 'public')
