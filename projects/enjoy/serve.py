"""Serve ENJOY and run Apple Vision / MapKit locally."""

import json, os, subprocess, tempfile
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
PORT = int(os.environ.get("PORT", 8412))


class LocalServer(ThreadingHTTPServer):
    # WebKit and Chromium open several asset connections at once per tab.
    request_queue_size = 128


class Handler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def send(self, status, data, mime="application/json"):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        name = urlsplit(self.path).path.strip("/") or "index.html"
        p = ROOT / name
        mime = {
            ".js": "text/javascript",
            ".css": "text/css",
            ".html": "text/html; charset=utf-8",
            ".jpg": "image/jpeg",
            ".png": "image/png",
        }.get(p.suffix)
        if p.parent != ROOT or not mime or not p.is_file():
            return self.send(404, b"{}")
        self.send(200, p.read_bytes(), mime)

    def do_POST(self):
        host = self.headers.get("Host")
        if (
            host not in (f"localhost:{PORT}", f"127.0.0.1:{PORT}")
            or self.headers.get("Origin") != "http://" + host
        ):
            return self.send(403, b"{}")
        try:
            size = int(self.headers["Content-Length"])
            if not 0 < size <= 12 * 1024**2:
                raise ValueError()
            data = self.rfile.read(size)
            if self.path == "/api/coordinates":
                args = ["coordinates"]
            elif self.path == "/api/read":
                args = ["read"]
            elif self.path == "/api/illustrate":
                args = ["illustrate", str(json.loads(data)["dish"])[:180]]
                data = b""
            elif self.path == "/api/translate":
                q = json.loads(data)
                args = ["translate", q["language"], q.get("target", "zh-Hans")]
                data = json.dumps(q["lines"]).encode()
            elif self.path == "/api/search":
                q = json.loads(data)
                args = ["search", str(q["query"])[:180]]
                if q.get("lat") is not None:
                    args.extend([str(float(q["lat"])), str(float(q["lon"]))])
                data = b""
            else:
                return self.send(404, b"{}")
            result = subprocess.run(
                [binary, *args], input=data, capture_output=True, timeout=120 if args[0] == "illustrate" else 25, check=True
            )
            self.send(200, result.stdout)
        except (ValueError, KeyError, TypeError, OSError, subprocess.SubprocessError):
            self.send(503, b"{}")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        binary = str(Path(tmp) / "LocalTools")
        subprocess.run(["swiftc", ROOT / "LocalTools.swift", "-o", binary], check=True)
        LocalServer(("127.0.0.1", PORT), Handler).serve_forever()
