"""Serve only the H5 application files. Defaults to loopback."""
import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from site_files import WEB as root, FILES
from urllib.parse import urlsplit

allowed = {'/', *('/' + name for name in FILES)}

class PreviewServer(ThreadingHTTPServer):
    # Browsers request scripts, icons and the offline cache in parallel.
    request_queue_size = 128

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(root), **kwargs)

    def send_head(self):
        if urlsplit(self.path).path not in allowed:
            self.send_error(404)
            return None
        return super().send_head()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('X-Content-Type-Options', 'nosniff')
        super().end_headers()

    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js':'text/javascript',
                      '.webmanifest':'application/manifest+json', '.svg':'image/svg+xml'}

parser=argparse.ArgumentParser()
parser.add_argument('--host',default='127.0.0.1')
parser.add_argument('--port',type=int,default=8756)
args=parser.parse_args()
server=PreviewServer((args.host,args.port),Handler)
print(f'http://{args.host}:{args.port}/',flush=True)
server.serve_forever()
