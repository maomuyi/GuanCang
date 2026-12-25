"""Loopback-only Maps review. The exported file and journal never get the key.

The isolated renderer has its own origin, a referrer-bound browser key, and
a per-run URL. The main origin serves only the selected ENJOY preview.
"""
import argparse
from contextlib import closing
import http.client
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import sys
from threading import Thread
import time
from urllib.parse import urlencode
import webbrowser

ADDRESS = "127.0.0.1"
REVIEW, MAP = 18736, 18737
APP_ORIGIN = f"http://{ADDRESS}:{REVIEW}"
MAP_ORIGIN = f"http://{ADDRESS}:{MAP}"
SERVICE = "maps-backend.googleapis.com"
WEB_KEY = "enjoy-3d-web-local"
FLAT_MAP_DAILY_CAP = 40
ADMISSION_HOST = 'enjoy-food-atlas.maomuyi.chatgpt.site'
HEALTH = b'ENJOY.3D.2'


def configuration(project):
    """Check the flat-map safeguard and the exact local API/referrer restrictions."""
    cloud = shutil.which('gcloud')
    if not cloud or not re.fullmatch(r'[a-z][a-z0-9-]{4,28}[a-z0-9]', project):
        raise ValueError('Google Cloud CLI unavailable or project ID invalid')
    env = dict(os.environ, CLOUDSDK_CORE_DISABLE_PROMPTS='1', CLOUDSDK_CORE_DISABLE_FILE_LOGGING='1',
               CLOUDSDK_CORE_LOG_HTTP='false', CLOUDSDK_CORE_DISABLE_USAGE_REPORTING='1')
    output = subprocess.run([cloud, 'auth', 'print-access-token', '--quiet'], env=env,
                            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=30)
    if output.returncode or not output.stdout.strip():
        raise ValueError('gcloud authentication required')
    token = output.stdout.decode().strip()
    connections = {}

    def read(host, path):
        for attempt in range(3):
            try:
                if host not in connections:
                    connections[host] = http.client.HTTPSConnection(host + '.googleapis.com', timeout=14)
                conn = connections[host]
                conn.request('GET', path, headers={'Authorization': 'Bearer ' + token})
                result = conn.getresponse()
                data = result.read()
                if result.status != 200:
                    raise ValueError('Google Cloud configuration unavailable')
                return json.loads(data)
            except (OSError, http.client.HTTPException):
                if host in connections:
                    connections.pop(host).close()
                if attempt == 2:
                    raise
                time.sleep(.5)

    try:
        parent = f'/v1beta1/projects/{project}/services/{SERVICE}/consumerQuotaMetrics/'
        limit = read('serviceusage', parent + SERVICE + '%2Fbillable_default/limits/%2Fd%2Fproject?view=FULL')
        buckets = limit.get('quotaBuckets', [])
        if (limit.get('unit') != '1/d/{project}' or not buckets or
                not all(0 < int(b.get('effectiveLimit', -1)) <= FLAT_MAP_DAILY_CAP for b in buckets)):
            raise ValueError('Unexpected flat-map limit')
        key_path = f'/v2/projects/{project}/locations/global/keys/{WEB_KEY}'
        rules = read('apikeys', key_path + '?fields=restrictions')['restrictions']
        if (rules.get('browserKeyRestrictions', {}).get('allowedReferrers') != [MAP_ORIGIN + '/*'] or
                rules.get('apiTargets') != [{'service': SERVICE}]):
            raise ValueError('Unexpected map key restrictions')
        key = read('apikeys', key_path + '/keyString')['keyString']
        if not re.fullmatch('AIza[A-Za-z0-9_-]{35}', key):
            raise ValueError('Unexpected key format')
        return key
    finally:
        for conn in connections.values():
            conn.close()


def reserve_globe_load():
    """One admission per new Google loader. No redirects or retries on an uncertain result."""
    try:
        with closing(http.client.HTTPSConnection(ADMISSION_HOST, timeout=8)) as conn:
            conn.request('POST', '/atlas-admission', body=b'', headers={'X-Enjoy-Client': 'mac'})
            status = conn.getresponse().status
            return status if status in (204, 429) else 503
    except (OSError, http.client.HTTPException):
        return 503


class Viewer(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # Request paths and query strings must not be logged.

    def reply(self, body=b'', mime='text/plain', status=200, **headers):
        self.send_response(status)
        self.send_header('Content-Type', mime + '; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'origin')
        for name, value in headers.items():
            self.send_header(name.replace('_', '-'), value)
        self.end_headers()
        try:
            self.wfile.write(body)
        except (ConnectionError, TimeoutError):
            pass

    def do_GET(self):
        port = self.server.server_port
        if self.client_address[0] != ADDRESS or self.headers.get('Host') != f'{ADDRESS}:{port}':
            return self.reply(status=403)
        if port == REVIEW:
            if self.path == '/':
                return self.reply(self.server.page, 'text/html', X_Frame_Options='DENY',
                                  Content_Security_Policy="frame-ancestors 'none'")
            if self.path == '/health':
                return self.reply(HEALTH)
        else:
            prefix = self.server.route
            dest = self.headers.get('Sec-Fetch-Dest')
            if self.path == prefix + 'map' and dest in ('iframe', None):
                if self.headers.get('Referer') != APP_ORIGIN + '/':
                    return self.reply(status=403)
                return self.reply(self.server.page, 'text/html', Content_Security_Policy=(
                    f"default-src 'none'; frame-ancestors {APP_ORIGIN}; base-uri 'none'; "
                    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://maps.googleapis.com https://maps.gstatic.com blob:; "
                    "style-src 'unsafe-inline' https://fonts.googleapis.com; worker-src blob:; "
                    "connect-src 'self' https://*.googleapis.com https://*.google.com https://*.gstatic.com data: blob:; "
                    "img-src https://*.googleapis.com https://*.google.com https://*.gstatic.com https://*.googleusercontent.com data: blob:; "
                    "font-src https://fonts.gstatic.com; frame-src https://*.google.com; form-action 'none'"))
            for language in ('en', 'zh-CN'):
                if self.path != prefix + 'loader-' + language + '.js':
                    continue
                if (dest not in ('script', None) or self.headers.get('Referer') != MAP_ORIGIN + '/' or
                        self.headers.get('Sec-Fetch-Site', 'same-origin') != 'same-origin'):
                    return self.reply(status=403)
                admission = reserve_globe_load()
                if admission != 204:
                    # The renderer's script.onerror returns the journal to its offline globe.
                    return self.reply(status=admission)
                query = urlencode(dict(key=self.server.credential, callback='loadGlobe', loading='async',
                                       v='weekly', libraries='maps3d,marker', language=language))
                return self.reply(status=302, Location='https://maps.googleapis.com/maps/api/js?' + query)
        return self.reply(status=404)


def serve(html, project, launch):
    route = '/' + secrets.token_hex(24) + '/'
    source = html.read_bytes()
    if b'http://127.0.0.1:18737' not in source or b'<meta charset="utf-8">' not in source:
        raise ValueError('Use a preview containing the Maps renderer')
    renderer = Path(__file__).with_name('earth-frame.js').read_text(encoding='utf-8')
    with ThreadingHTTPServer((ADDRESS, REVIEW), Viewer) as app, ThreadingHTTPServer((ADDRESS, MAP), Viewer) as maps:
        print('正在核对 Google Cloud 平面地图额度和密钥限制…', flush=True)
        maps.credential = configuration(project)
        maps.route = route
        maps.page = ('<!doctype html><meta charset="utf-8"><meta name="referrer" content="origin">'
                     '<style>html,body,gmp-map-3d{width:100%;height:100%;display:block;margin:0;overflow:hidden;background:#07111e}</style>'
                     '<body><script>' + renderer + '\nmountReviewGlobe()</script>').encode()
        app.page = source.replace(b'<meta charset="utf-8">', (
            '<meta charset="utf-8"><meta name="enjoy-local-globe" content="' + route + 'map">').encode(), 1)
        Thread(target=maps.serve_forever, daemon=True).start()
        print('ENJOY · ' + APP_ORIGIN + '/  按 Control-C 停止', flush=True)
        if launch:
            webbrowser.open(APP_ORIGIN + '/')
        try:
            app.serve_forever()
        finally:
            maps.shutdown()


def main():
    parser = argparse.ArgumentParser(description='ENJOY Google Maps local review')
    parser.add_argument('preview', type=Path)
    parser.add_argument('--project', required=True)
    parser.add_argument('--open', action='store_true')
    args = parser.parse_args()
    if args.open:
        try:
            with closing(http.client.HTTPConnection(ADDRESS, REVIEW, timeout=1)) as conn:
                conn.request('GET', '/health')
                health = conn.getresponse().read(30)
                if health == HEALTH:
                    webbrowser.open(APP_ORIGIN + '/')
                    return 0
                if health == b'ENJOY.3D.1':
                    print('旧版实景预览仍在运行。请在原终端按 Control-C 停止，再打开新版。', file=sys.stderr)
                    return 1
        except (OSError, http.client.HTTPException):
            pass
    try:
        serve(args.preview, args.project, args.open)
    except KeyboardInterrupt:
        return 0
    except Exception as exc:
        print('无法启动实景预览，请检查网络、gcloud 登录、平面地图额度、密钥限制或本地端口。', type(exc).__name__, file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
