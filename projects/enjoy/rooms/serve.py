"""Optional short-lived rooms. No disk storage, analytics or third-party scripts."""
import argparse
import json
import secrets
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

rooms = {}
admin = secrets.token_urlsafe(32)
page = Path(__file__).with_name("room.html").read_bytes()


def require(ok):
    if not ok:
        raise ValueError()


def dispatch(q):
    now = time.monotonic()
    for key in list(rooms):
        if rooms[key]["until"] <= now:
            del rooms[key]
    op = q["op"]
    if op == "create":
        require(secrets.compare_digest(q["admin"], admin) and len(rooms) < 100)
        packet = q["packet"]
        require(packet["kind"] in ("ENJOY-vote", "ENJOY-meal"))
        require(isinstance(packet["shop"], str) and 0 < len(packet["dishes"]) <= 600)
        for x in packet["dishes"]:
            require(isinstance(x["name"], str) and isinstance(x["raw"], str))
            if packet["kind"] == "ENJOY-vote":
                require(type(x["id"]) is int)
        key, owner = secrets.token_urlsafe(24), secrets.token_urlsafe(32)
        rooms[key] = dict(owner=owner, packet=packet, votes={}, until=now+7200)
        return dict(key=key, owner=owner)
    key = q["key"]
    room = rooms[key]
    owner = secrets.compare_digest(q.get("owner", ""), room["owner"])
    votes = room["votes"]
    packet = room["packet"]
    if op == "view":
        return dict(packet=packet, owner=owner, rows=list(votes.values()) if owner else [],
                    minutes=int((room["until"]-now)/60)+1)
    if op == "close":
        require(owner)
        del rooms[key]
    elif op == "withdraw":
        del votes[q["secret"]]
    elif op == "vote":
        require(packet["kind"] == "ENJOY-vote")
        alias = q["alias"].strip()
        require(0 < len(alias) <= 32)
        valid = {x["id"] for x in packet["dishes"]}
        yes, no = set(q["yes"]), set(q["no"])
        require(yes <= valid and no <= valid and not yes & no)
        secret = q.get("secret") or secrets.token_urlsafe(24)
        require(len(secret) >= 30 and (secret in votes or len(votes)<50))
        require(not any(v["alias"] == alias and k != secret for k,v in votes.items()))
        votes[secret] = dict(alias=alias, yes=sorted(yes), no=sorted(no))
        return dict(secret=secret)
    else:
        raise ValueError()
    return dict(ok=True)


class Handler(BaseHTTPRequestHandler):
    timeout=10

    def log_message(self,*args):
        pass

    def send(self,status,body,mime="application/json"):
        self.send_response(status)
        self.send_header("Content-Type",mime)
        self.send_header("Cache-Control","no-store")
        self.send_header("Referrer-Policy","no-referrer")
        self.send_header("Content-Security-Policy","default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path != "/":
            return self.send(404,b"{}")
        self.send(200,page,"text/html; charset=utf-8")

    def do_POST(self):
        try:
            require(self.path=="/room" and self.headers.get_content_type()=="application/json")
            require(self.headers.get("Origin") in ("http://"+self.headers["Host"],"https://"+self.headers["Host"]))
            size=int(self.headers["Content-Length"])
            require(0<size<=300000)
            result=dispatch(json.loads(self.rfile.read(size)))
        except (ValueError,KeyError,TypeError,AttributeError,RecursionError):
            return self.send(400,b"{}")
        self.send(200,json.dumps(result).encode())


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--bind",default="127.0.0.1")
    parser.add_argument("--port",type=int,default=8413)
    args=parser.parse_args()
    http=HTTPServer((args.bind,args.port),Handler)
    print(f"仅自己打开 http://{args.bind}:{http.server_port}/#admin={admin}",flush=True)
    # Purge expired rooms even if nobody requests another page.
    http.timeout=30
    while True:
        http.handle_request()
        for key in list(rooms):
            if rooms[key]["until"]<=time.monotonic():
                del rooms[key]
