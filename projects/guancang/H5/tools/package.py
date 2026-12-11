"""Package the static site and an offline, single-file preview. No network required."""
from pathlib import Path
from base64 import b64encode
from zipfile import ZipFile,ZIP_DEFLATED
import sys
from site_files import WEB as web, FILES as files
root=web.parent
out=Path(sys.argv[1]) if len(sys.argv)>1 else root/'观仓·汇报'
out.mkdir(parents=True,exist_ok=True)
with ZipFile(out/'观仓-H5.zip','w',ZIP_DEFLATED) as z:
    for f in files:z.write(web/f,f)
html=(web/'index.html').read_text().replace('<link rel="manifest" href="app.webmanifest" />','')
html=html.replace('<link rel="stylesheet" href="style.css" />','<style>'+(web/'style.css').read_text()+'</style>')
for f in files:
    if not f.endswith('.js') or f == 'sw.js':
        continue
    js=(web/f).read_text().replace('</script','<\\/script')
    html=html.replace('<script src="'+f+'"></script>','<script>'+js+'</script>')
for f,mime in [('logo.svg','image/svg+xml'),('icon.png','image/png')]:
    html=html.replace(f,'data:'+mime+';base64,'+b64encode((web/f).read_bytes()).decode())
(out/'观仓-H5.html').write_text(html)
