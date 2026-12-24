"""Build an offline walkthrough of the same V2 resources packaged by Xcode.
Usage: python3 tools/preview/build.py /path/to/ENJOY.html [--app /path/to/ENJOY.app]
Network access is disabled unless --live-rates or --maps-demo is selected. Embedded audio contains only the local script and synthetic examples.
"""
import argparse
import base64
import gzip
import hashlib
import subprocess
import shutil
from concurrent.futures import ThreadPoolExecutor
import json
import mimetypes
import plistlib
import re
import tempfile
from pathlib import Path

here = Path(__file__).resolve().parent
ios = here.parent.parent
parser = argparse.ArgumentParser()
parser.add_argument("output",type=Path)
parser.add_argument("--app",type=Path)
parser.add_argument("--voice",action="store_true",help="Start with a private dining voice rehearsal.")
parser.add_argument("--advisor",action="store_true",help="Open the editable private dining consultation and its review shortcuts.")
parser.add_argument("--host",action="store_true",help="Start at the host's editable dinner plan.")
parser.add_argument("--invitation",action="store_true",help="Open the bilingual guest invitation.")
parser.add_argument("--bilingual",action="store_true",help="Open an offline scan with both languages visible.")
parser.add_argument("--portions",action="store_true",help="Open the editable meal for two with five fried mantou.")
parser.add_argument("--figures",action="store_true",help="Show the six live number transitions, starting at the portion controls.")
parser.add_argument("--directory",action="store_true",help="Open All restaurants through the home card.")
parser.add_argument("--menu",action="store_true",help="Start with a branch menu and make All restaurants available on return.")
parser.add_argument("--awards",action="store_true",help="Start in the collection of dining badges.")
parser.add_argument("--earth",action="store_true",help="Open the journal on the interactive globe.")
parser.add_argument("--maps-demo",action="store_true",help="Allow an unbilled Google Maps Demo Key entered at runtime for web evaluation.")
parser.add_argument("--atlas",action="store_true",help="Open the globe with a multi-city sample journal in the main preview.")
parser.add_argument("--interiors",action="store_true",help="Open the dish page and feature detail and settings shortcuts.")
venues=("candle","amis","gallery","dempsey","pavilion","esplanade")
parser.add_argument("--cover",choices=venues,help="Show a specific home recommendation first.")
parser.add_argument("--venue",choices=venues,
                    help="Open a featured restaurant menu on first load.")
parser.add_argument("--widgets",type=Path,help="Optional directory of SwiftUI ImageRenderer widget proofs.")
quality=parser.add_mutually_exclusive_group()
quality.add_argument("--webp",action="store_true",help="Re-encode preview JPEGs with cwebp. Original app assets remain unchanged.")
quality.add_argument("--compact",action="store_true",help="Smaller offline HTML with AVIF, speech AAC and compressed page data.")
parser.add_argument('--live-rates',action='store_true',help='Allow the fixed public Frankfurter rates request in the preview.')
parser.add_argument('--rates-snapshot',type=Path,help='Optional Frankfurter v2 SGD JSON for offline startup.')
args=parser.parse_args()
if args.compact:
    missing=[tool for tool in ('avifenc','dwebp','ffmpeg') if not shutil.which(tool)]
    if missing:
        parser.error('--compact requires '+', '.join(missing))
snapshot=json.loads(args.rates_snapshot.read_text()) if args.rates_snapshot else None
folder=(args.app or ios)/"V2"
bundle=args.app or ios.parent

def read(path):
    return path.read_text(encoding="utf-8")

def json_text(data):
    return json.dumps(data,ensure_ascii=False,separators=(",",":")).replace("<","\\u003c")

def script(code):
    return "<script>"+code.replace("</script","<\\/script")+"</script>"

def patch(source,old,new):
    assert source.count(old)==1,old[:65]
    return source.replace(old,new)

def version():
    if not args.app:
        return {}
    info=plistlib.loads((args.app/"Info.plist").read_bytes())
    return {"version":info["CFBundleShortVersionString"],"build":info["CFBundleVersion"]}

# Rows retain their menu identifiers and the original artwork paths. Resolve
# them at display time, sharing the same binary bytes across all the views.
files={p.relative_to(folder).as_posix():p for p in sorted((folder/"images").glob("*.jpg"))}
for asset in sorted((folder/"images").glob("meal-*.webp")):
    files[asset.relative_to(folder).as_posix()]=asset
for path in ("taste.svg","mark.png","logo.png"):
    files[path]=folder/path
for p in sorted(bundle.glob("*.jpg")):
    if re.fullmatch(r"(?:[0-7]|sg-[a-z-]+)\.jpg",p.name):
        files["../"+p.name]=p
if args.widgets:
    for language in ("zh","en"):
        for size in ("small","medium"):
            name=f"widget-{language}-{size}-photo.png"
            files[name]=args.widgets/name
paths={}

def compact_image(source,output):
    # Keep the original dimensions throughout. Use a higher quality setting
    # for large restaurant covers and the guest invitation exported to JPEG.
    quality=39
    if source.name.startswith('salon-'):
        quality=50
    elif source.name.startswith('ref-'):
        quality=34
    elif source.name.startswith(('menuitem-','menu-','social-')):
        quality=36
    cmd=['avifenc','-j','1','-s','5','-q',str(quality),'--ignore-exif','--ignore-xmp']
    if source.suffix=='.webp':
        # The transparent plate cutouts need the alpha channel.
        png=subprocess.check_output(['dwebp','-quiet',str(source),'-o','-'])
        subprocess.run(cmd+['--stdin','--input-format','png',str(output)],input=png,check=True,stdout=subprocess.DEVNULL)
    else:
        subprocess.run(cmd+[str(source),str(output)],check=True,stdout=subprocess.DEVNULL)
    return output.read_bytes()

def encode(item):
    digest,source=item
    data=source.read_bytes()
    mime=mimetypes.guess_type(source.name)[0]
    if args.compact and mime in ('image/jpeg','image/webp'):
        compressed=compact_image(source,Path(scratch)/(digest+'.avif'))
        if len(compressed)<len(data):
            mime="image/avif"
            data=compressed
    elif args.compact and source.name in ('logo.png','mark.png') and shutil.which('cwebp'):
        smaller=subprocess.check_output(['cwebp','-quiet','-lossless','-m','6',str(source),'-o','-'])
        if len(smaller)<len(data):
            mime="image/webp"
            data=smaller
    elif args.webp and (mime=="image/jpeg" or source.name.startswith("widget-")):
        compressed=subprocess.check_output(['cwebp','-quiet','-q','82',str(source),'-o','-'])
        if len(compressed)<len(data):
            mime="image/webp"
            data=compressed
    return mime,data

unique={}
for path,source in files.items():
    digest=hashlib.sha256(source.read_bytes()).hexdigest()[:20]
    unique[digest]=source
    paths[path]=digest
    if path.startswith("../"):
        paths["/images/"+source.name]=digest
    else:
        paths["/"+path]=digest

# Speech is resolved by the complete spoken sentence, never by seat or
# restaurant alone. Keep it separate from the image/object URL cache.
clips={}
for take in range(1,6):
    sample=here/'guests'/f'turn-{take}.m4a'
    clips[f'@guest-{take}']=(sample,False)
index=folder/'speech/index.json'
if index.is_file():
    for line,stem in json.loads(read(index)).items():
        if not re.fullmatch(r'[a-z0-9-]+',stem):
            raise ValueError('Invalid local voice clip name')
        source=folder/'speech'/(stem+'.m4a')
        clips[line]=(source,False)
        # The speaking examples share the app's voice. atempo stretches
        # the preview audio without changing pitch. iOS uses AVAudioPlayer.
        if args.voice and shutil.which('ffmpeg') and stem in {
                'tomorrow-06','odette','solo','cost-2888','cost-tight','guest-count-08',
                'move-1930','same','cost-3884','up-0996','cost-over','return-06','keep-1930','cost-extra'}:
            clips['@slow-'+line]=(source,True)

def speech(item):
    number,(source,slow)=item
    if not args.compact and not slow:
        return source.read_bytes()
    output=Path(scratch)/f'clip-{number}.m4a'
    cmd=['ffmpeg','-nostdin','-loglevel','error','-i',str(source),'-map_metadata','-1']
    if slow:
        cmd+=['-af','atempo=0.88']
    if args.compact:
        cmd+=['-ac','1','-ar','24000']
    subprocess.run(cmd+['-c:a','aac','-b:a','36k' if args.compact else '94k',str(output)],check=True)
    return output.read_bytes()

# Store the small lookup tables separately. The viewer can decode any single
# file synchronously without parsing the rest of the media as one JSON value.
media=bytearray()
def add_media(data):
    start=len(media)
    # Keep the new offline map layers within the compact preview's budget.
    # Pad the last word for on-demand decoding. No '<' in an HTML script tag.
    if args.compact:
        media.extend(base64.b85encode(data,pad=True).replace(b'<',b':'))
        return [start,len(media),len(data)]
    media.extend(base64.b64encode(data))
    return [start,len(media)]

with tempfile.TemporaryDirectory(prefix='enjoy-preview-') as scratch, ThreadPoolExecutor(max_workers=8 if args.compact else 4) as pool:
    art={key:[mime,add_media(data)] for key,(mime,data) in zip(unique,pool.map(encode,unique.items()))}
    voices={line:add_media(data) for line,data in zip(clips,pool.map(speech,enumerate(clips.values())))}

policy=('<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; '
        'img-src data: blob:; media-src data: blob:; style-src \'unsafe-inline\'; '
        'script-src \'unsafe-inline\'; connect-src \'none\'; form-action \'none\'; base-uri \'none\'">')

# Only the explicitly requested demo can load Maps. The normal offline
# export and iOS document retain their original no-network policies.
def map_permissions(document):
    if not args.maps_demo:
        return document
    document=patch(document,"script-src 'unsafe-inline';",
        "script-src 'unsafe-inline' 'wasm-unsafe-eval' https://maps.googleapis.com https://maps.gstatic.com blob:;")
    document=patch(document,"style-src 'unsafe-inline';",
        "style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; worker-src blob:;")
    document=patch(document,'img-src ', 'img-src https://*.googleapis.com https://*.google.com https://*.gstatic.com https://*.googleusercontent.com ')
    hosts='https://*.googleapis.com https://*.gstatic.com https://*.google.com data: blob:'
    document=document.replace("connect-src 'none'","connect-src "+hosts).replace(
        "connect-src https://api.frankfurter.dev/v2/rates","connect-src "+hosts+" https://api.frankfurter.dev/v2/rates")
    if 'frame-src ' in document:
        return patch(document,'frame-src ','frame-src http://127.0.0.1:18737 https://*.google.com ')
    return patch(document,"form-action 'none'", "frame-src 'self' about: blob: http://127.0.0.1:18737 https://*.google.com; form-action 'none'")

def adapt(source,guest=False):
    source=re.sub(r'<meta\s+http-equiv="Content-Security-Policy"[^>]*>',policy if guest else map_permissions(policy),source,flags=re.S)
    source=patch(source,'</head>', '<style>'+read(here/'insets.css')+'</style></head>')
    source=patch(source,'<body>','<body>'+script(read(here/'media.js')))
    if guest:
        figures=folder/'figures.js'
        if figures.is_file():
            source=source.replace('<!-- ENJOY:figures -->',script(read(figures)))
        source=patch(source,"const key = new URLSearchParams(location.hash.slice(1)).get('key') || ''",
                     'const key = parent.studio.guestKey()')
        source=patch(source,"await fetch('/table', {","await parent.studio.relay('/table', {")
        source=source.replace('sessionStorage.','parent.studio.guestStorage.')
        source=patch(source,'let english = !navigator.language.toLowerCase().startsWith(\'zh\')',
                     "let english = parent.studio.language()==='en'")
        source=patch(source,'</body>',script('parent.studio.guestReady()')+'</body>')
    else:
        def load_js(match):
            name=match.group(1)
            body=read(folder/name)
            if name=='earth-live.js' and args.maps_demo:
                body=read(here/'earth-frame.js')+'\n'+read(here/'earth-demo.js')+'\n'+body
            if name=='core.js' and args.maps_demo:
                # Park a loaded iframe before replacing #app. Keeping its
                # document alive avoids a map load on every journal return.
                body=patch(body,'  transitions.before()', '  window.enjoyGlobeDemo?.park()\n  transitions.before()')
            if name=='rehearsal.js' and args.atlas:
                # The demo and iOS share the sample records and initialisation.
                body+='\n'+read(here/'atlas.js')
            if name=="table-party.js":
                # A real QR would contain a network address. Do not manufacture
                # a scannable code for a demo that never leaves this document.
                i=body.index("        '<button type=\"button\" class=\"party-qr\"")
                j=body.index("        '<div class=\"party-art\"",i)
                body=body[:i]+"""        '<div class="preview-guest">'+icon('people')+
          '<button class="primary" onclick="parent.studio.guest()">'+t('以客人身份加入','Join as guest')+'</button></div>'+
          '<small>'+t('仅在这份演示里有效','Only within this preview')+'</small>' :
"""+body[j:]
            if name=='exchange.js' and args.live_rates:
                # Only this module's public quotes persist across preview reloads.
                body=patch(body,"'enjoy.fx.v1'","'enjoy.preview.fx.v1'")
            else:
                body=body.replace('localStorage.', 'parent.studio.storage.')
            if name=='exchange.js' and snapshot:
                body='window.enjoyFXSnapshot='+json_text(snapshot)+';'+body
            if name=="art-library.js":
                body=patch(body,"const open = indexedDB.open(key+'.illustrations',1)",
                           "resolve(null);return")
            return script(body)
        source=re.sub(r'<link rel="stylesheet" href="([^"]+\.css)"\s*/?>',
                      lambda m:"<style>"+read(folder/m.group(1))+"</style>",source)
        source=re.sub(r'<script src="([^"]+\.js)"></script>',load_js,source)
        focus='\n      current().p.focus='+json_text(args.cover) if args.cover else ''
        source=patch(source,'<script>\n      rehearsal?.populate()',script(read(here/'walkthrough.js'))+
                     '\n<script>\n      rehearsal?.populate()'+focus)
        source=patch(source,'</body>',script("window.enjoyApp=Object.freeze("+json_text(version())+");tour.ready()")+'</body>')
    return source

main=adapt(read(folder/'index.html'))
guest=adapt(read(folder/'join.html'),True)
shell=read(here/'stage.html')
if args.live_rates:
    shell=patch(shell,"connect-src 'none'","connect-src https://api.frankfurter.dev/v2/rates")
    shell=patch(shell,'</head>',script(read(here/'rates.js'))+'</head>')
shell=map_permissions(shell)
if args.atlas:
    entry=' data-venues' if args.directory else ' data-awards' if args.awards else ' data-earth' if args.earth else ''
    shell=patch(shell,'<html lang="zh-CN">',f'<html lang="zh-CN"{entry} data-atlas>')
elif args.earth or args.maps_demo:
    shell=patch(shell,'<html lang="zh-CN">','<html lang="zh-CN" data-earth>')
elif args.awards:
    shell=patch(shell,'<html lang="zh-CN">','<html lang="zh-CN" data-awards>')
elif args.menu:
    shell=patch(shell,'<html lang="zh-CN">','<html lang="zh-CN" data-venues data-menu>')
elif args.directory:
    shell=patch(shell,'<html lang="zh-CN">','<html lang="zh-CN" data-venues>')
elif args.figures:
    first='H01' if args.cover else 'H07'
    shell=patch(shell,'<html lang="zh-CN">',f'<html lang="zh-CN" data-figures="{first}">')
elif args.voice:
    shell=patch(shell,'<html lang="zh-CN">','<html lang="zh-CN" data-voice>')
elif args.bilingual:
    shell=patch(shell,'<html lang="zh-CN">','<html lang="zh-CN" data-bilingual>')
elif args.portions:
    shell=patch(shell,'<html lang="zh-CN">','<html lang="zh-CN" data-portions>')
elif args.host or args.invitation:
    scene='G01' if args.invitation else 'Host'
    shell=patch(shell,'<html lang="zh-CN">',f'<html lang="zh-CN" data-advisor="{scene}">')
elif args.advisor:
    shell=patch(shell,'<html lang="zh-CN">','<html lang="zh-CN" data-advisor>')
elif args.interiors:
    shell=patch(shell,'<html lang="zh-CN">','<html lang="zh-CN" data-interiors>')
elif args.venue:
    shell=patch(shell,'<html lang="zh-CN">',f'<html lang="zh-CN" data-venue="{args.venue}">')
documents={'main':main,'guest':guest,'examples':read(here/'examples.js')}
manifest=json_text([documents,paths,art,voices])
if args.compact:
    manifest=base64.b64encode(gzip.compress(manifest.encode(),mtime=0)).decode()
    shell=patch(shell,'id="docs" type="application/json"','id="docs" type="application/gzip"')
for key,value in [
        ('CSS',read(here/'stage.css')),
        ('RESEARCH',read(here/'research.js')),
        ('TOUR',read(here/'scenes.js')),
        ('APP',read(here/'stage.js')),
        ('DOCUMENTS',manifest)]:
    shell=patch(shell,'@@'+key+'@@',value)
before,after=shell.split('@@MEDIA@@')
assert '@@' not in before and '@@' not in after
args.output.parent.mkdir(parents=True,exist_ok=True)
with args.output.open('wb') as output:
    output.write(before.encode())
    output.write(media)
    output.write(after.encode())
print(f'{args.output.name} · {args.output.stat().st_size:,} bytes · {len(files)} files · {len(art)} distinct assets')

