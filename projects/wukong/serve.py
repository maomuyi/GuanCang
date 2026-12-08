"""Local studio. Private data lives outside the public repository."""

import workshop
import uuid
import community
import base64
import json
import os
import re
import secrets
import sqlite3
import time
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
HOME = Path(
    os.environ.get(
        "WUKONG_DATA", Path.home() / "Library/Application Support/WukongStudio"
    )
)
HOME.mkdir(mode=0o700, parents=True, exist_ok=True)
os.umask(0o077)
key = HOME / "admin-key"
if not key.exists():
    key.write_text(secrets.token_urlsafe(32))
TOKEN = key.read_text().strip()
if not TOKEN:
    raise RuntimeError("管理密钥为空")
PORT = int(os.environ.get("PORT", 8411))
STATES = ["新收", "待澄清", "已采纳", "已完成", "已归档"]
DB = HOME / "studio.sqlite"
# Keep list reads on the covering index. Original bodies remain readable by older clients.
SUMMARY = "json_object('product',json_extract(body,'$.product'),'kind',json_extract(body,'$.kind'),'email',json_extract(body,'$.email'),'note',json_extract(body,'$.note'),'fileCount',json_array_length(body,'$.files'),'files',json('[]'))"
with closing(sqlite3.connect(DB)) as db, db:
    db.executescript(community.SCHEMA + workshop.SCHEMA)
    db.executescript(f"""
    CREATE TABLE IF NOT EXISTS messages(id TEXT PRIMARY KEY,owner TEXT,created INTEGER,body TEXT,status TEXT,reply TEXT);
    CREATE INDEX IF NOT EXISTS message_list ON messages(owner,created DESC,id,status,reply,{SUMMARY});
    CREATE TABLE IF NOT EXISTS events(kind TEXT, key TEXT, PRIMARY KEY(kind,key));
    CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY,body TEXT);
    """)
    for i in range(3):
        product = dict(
            order=i + 1,
            state="building" if i == 2 else "pending",
            url="",
            description="",
            update="",
            images=[],
            cover="",
        )
        db.execute(
            "INSERT OR IGNORE INTO settings VALUES(?,?)", (i, json.dumps(product))
        )


def check(ok):
    if not ok:
        raise ValueError()


def text(value):
    if not isinstance(value, str) or "\0" in value:
        return False
    value.encode(
        "utf-8"
    )  # reject unpaired surrogates before they reach persistent JSON
    return True


def media(value, image=False):
    head, encoded = value.split(",", 1)
    check(
        re.fullmatch(
            r"data:(image/(png|jpeg|webp|gif)|audio/(webm|mp4|mpeg|wav|ogg|x-m4a)|video/(mp4|webm|quicktime));base64",
            head,
        )
    )
    check(not image or head.startswith("data:image/"))
    data = base64.b64decode(encoded, validate=True)
    check(0 < len(data) <= (3 if image else 24) * 1024**2)
    # Reject mislabeled containers early. This is not a decoder or a duration check.
    kind = head.split("/")[1].split(";")[0]
    signatures = {
        "png": b"\x89PNG\r\n\x1a\n",
        "jpeg": b"\xff\xd8\xff",
        "gif": (b"GIF87a", b"GIF89a"),
        "webm": b"\x1aE\xdf\xa3",
        "ogg": b"OggS",
    }
    if kind in signatures:
        check(data.startswith(signatures[kind]))
    elif kind in ("webp", "wav"):
        check(
            data[:4] == b"RIFF"
            and data[8:12] == (b"WEBP" if kind == "webp" else b"WAVE")
        )
    elif kind == "mpeg":
        check(
            data.startswith(b"ID3")
            or (len(data) > 1 and data[0] == 255 and data[1] >= 224)
        )
    else:
        check(data[4:8] in (b"ftyp", b"moov", b"mdat", b"wide", b"free"))


class Server(ThreadingHTTPServer):
    request_queue_size = 128


class Handler(BaseHTTPRequestHandler):
    timeout = 30

    def send(self, status, value, mime="application/json"):
        data = (
            value
            if isinstance(value, bytes)
            else json.dumps(value, ensure_ascii=False).encode()
        )
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        self.wfile.write(data)

    def valid(self):
        return self.headers.get("Host") in (f"127.0.0.1:{PORT}", f"localhost:{PORT}")

    def do_GET(self):
        if not self.valid():
            return self.send(403, {})
        name = urlsplit(self.path).path.strip("/") or "index.html"
        if re.fullmatch(r"preview-[0-2]-[0-2]\.png", name):
            return self.send(
                200, (ROOT / "iOS" / "App" / name).read_bytes(), "image/png"
            )
        if name == "api/products":
            with closing(sqlite3.connect(DB)) as db, db:
                return self.send(
                    200,
                    [
                        json.loads(row[0])
                        for row in db.execute("SELECT body FROM settings ORDER BY id")
                    ],
                )
        name = {"favicon.ico": "logo.png", "admin": "admin.html"}.get(name, name)
        if name not in {
            "index.html",
            "admin.html",
            "studio.js",
            "detail.js",
            "workshop.js",
            "detail.css",
            "motion.js",
            "offline.js",
            "motion.css",
            "editorial.css",
            "logo.png",
            "cover-0.jpg",
            "cover-1.jpg",
            "cover-2.jpg",
        }:
            return self.send(404, {})
        mime = {
            "html": "text/html; charset=utf-8",
            "js": "text/javascript; charset=utf-8",
            "css": "text/css",
            "png": "image/png",
            "jpg": "image/jpeg",
        }
        self.send(200, (ROOT / name).read_bytes(), mime[name.split(".")[-1]])

    def do_POST(self):
        if (
            not self.valid()
            or self.headers.get("Origin") != "http://" + self.headers["Host"]
            or self.headers.get_content_type() != "application/json"
        ):
            return self.send(403, {})
        try:
            size = int(self.headers["Content-Length"])
            check(0 < size <= 40 * 1024**2)
            raw = self.rfile.read(size)
            check(len(raw) == size)
            p = json.loads(raw)
            del raw
            check(isinstance(p, dict))
            with closing(sqlite3.connect(DB)) as db, db:
                result = self.handle_data(db, p)
            self.send(200, result)
        except (
            ValueError,
            TypeError,
            KeyError,
            AttributeError,
            OverflowError,
            RecursionError,
        ):
            self.send(400, {"error": "请检查内容和附件大小"})
        except PermissionError:
            self.send(403, {"error": "请核对访问密钥"})
        except sqlite3.Error:
            self.send(503, {"error": "保存失败，请稍后重试"})

    def handle_data(self, db, p):
        if self.path == "/api/event":
            check(p["kind"] in ("visible", "open", "launch", "start"))
            check(re.fullmatch("[a-f0-9-]{36}", p["key"]))
            db.execute(
                "INSERT OR IGNORE INTO events VALUES(?,?)", (p["kind"], p["key"])
            )
            return {"ok": True}
        admin = secrets.compare_digest(
            self.headers.get("Authorization", "").encode(), ("Bearer " + TOKEN).encode()
        )
        if self.path.startswith("/api/workshop/"):
            return workshop.handle(
                db, self.path.removeprefix("/api/workshop/"), p, admin
            )
        if self.path.startswith("/api/comments/"):
            return community.handle(
                db, self.path.removeprefix("/api/comments/"), p, admin, media, text
            )
        owner = p.get("owner", "")
        if self.path in ("/api/send", "/api/mine", "/api/withdraw") or (
            self.path == "/api/files" and not admin
        ):
            check(re.fullmatch("[a-f0-9]{64}", owner))
        elif not admin:
            raise PermissionError()
        if self.path == "/api/files":
            row = db.execute(
                "SELECT json_extract(body,'$.files') FROM messages WHERE id=? AND (owner=? OR ?)",
                (p["id"], owner, admin),
            ).fetchone()
            if not row:
                raise PermissionError()
            return json.loads(row[0])
        if self.path == "/api/send":
            check(re.fullmatch("[a-f0-9-]{36}", p["id"]))
            body = {k: p[k] for k in ("product", "note", "email", "files", "kind")}
            check(
                body["kind"] in ["想法", "预约"]
                and body["product"] in ["造己", "观市", "朵怡", "其他"]
            )
            check(all(text(body[k]) for k in ("note", "email", "kind", "product")))
            if body["kind"] == "预约" or body["email"]:
                check(re.fullmatch(r"[^@\s]+@[^@\s]+", body["email"]))
            check(
                len(body["note"]) <= 10000
                and len(body["email"]) <= 320
                and (body["note"].strip() or body["files"])
            )
            check(isinstance(body["files"], list) and len(body["files"]) <= 5)
            for f in body["files"]:
                media(f)
            for kind, limit in [("image", 3), ("audio", 1), ("video", 1)]:
                check(
                    sum(f.startswith("data:" + kind + "/") for f in body["files"])
                    <= limit
                )
            encoded = json.dumps(body)
            inserted = db.execute(
                "INSERT OR IGNORE INTO messages VALUES(?,?,?,?,?,?)",
                (
                    p["id"],
                    owner,
                    int(time.time() * 1000),
                    encoded,
                    STATES[0],
                    "",
                ),
            )
            if not inserted.rowcount:
                check(
                    db.execute(
                        "SELECT 1 FROM messages WHERE id=? AND owner=? AND body=?",
                        (p["id"], owner, encoded),
                    ).fetchone()
                )
            if body["kind"] == "想法":
                for kind in ("start", "success"):
                    db.execute(
                        "INSERT OR IGNORE INTO events VALUES(?,?)", (kind, p["id"])
                    )
            return {"ok": True}
        if self.path == "/api/withdraw":
            if db.execute(
                "DELETE FROM messages WHERE id=? AND owner=?", (p["id"], owner)
            ).rowcount:
                workshop.withdrawn(db, p["id"])
            return {"ok": True}
        if self.path == "/api/stats":
            return dict(db.execute("SELECT kind,count(*) FROM events GROUP BY kind"))
        if self.path == "/api/product":
            i = p["id"]
            check(type(i) is int and i in range(3))
            fields = (
                "order",
                "state",
                "url",
                "description",
                "update",
                "images",
                "cover",
            )
            config = {k: p[k] for k in fields}
            check(
                all(
                    text(p[k])
                    for k in ("state", "url", "description", "update", "cover")
                )
            )
            check(p["state"] in ("live", "beta", "pending", "building"))
            check(type(p["order"]) is int and 1 <= p["order"] <= 99)
            check(isinstance(p["images"], list) and len(p["images"]) <= 5)
            if p["url"]:
                url = urlsplit(p["url"])
                check(
                    url.scheme == "https"
                    and url.hostname
                    and url.username is None
                    and url.port != 0
                )
                check(not re.search(r"[\s\x00-\x1f\x7f\\]", p["url"]))
            else:
                check(p["state"] not in ("live", "beta"))
            for f in p["images"] + ([p["cover"]] if p["cover"] else []):
                media(f, True)
            db.execute("BEGIN IMMEDIATE")
            previous = json.loads(
                db.execute("SELECT body FROM settings WHERE id=?", (i,)).fetchone()[0]
            )
            for k in (
                "version",
                "platform",
                "updated",
                "why",
                "features",
                "history",
                "developer",
                "privacy",
                "icon",
            ):
                value = p.get(k, previous.get(k, ""))
                check(text(value))
                if k == "icon":
                    if value:
                        media(value, True)
                else:
                    check(len(value) <= 10000)
                config[k] = value
            if config["privacy"]:
                u = urlsplit(config["privacy"])
                check(
                    u.scheme == "https"
                    and u.hostname
                    and u.username is None
                    and u.port != 0
                    and not re.search(r"[\s\x00-\x1f\\]", config["privacy"])
                )
            workshop.opened(db, i, previous, config)
            db.execute("UPDATE settings SET body=? WHERE id=?", (json.dumps(config), i))
            return {"ok": True}
        if self.path == "/api/reply":
            db.execute("BEGIN IMMEDIATE")
            prior = db.execute(
                "SELECT owner,json_extract(body,'$.product'),status,reply FROM messages WHERE id=?",
                (p["id"],),
            ).fetchone()
            check(
                p["status"] in STATES and text(p["reply"]) and len(p["reply"]) <= 4000
            )
            check(
                db.execute(
                    "UPDATE messages SET status=?,reply=? WHERE id=?",
                    (p["status"], p["reply"], p["id"]),
                ).rowcount
            )
            if prior and prior[2] != p["status"]:
                db.execute("DELETE FROM completed_sources WHERE message=?", (p["id"],))
            if prior and prior[2:] != (p["status"], p["reply"]):
                workshop.notify(
                    db,
                    prior[0],
                    "reply:" + uuid.uuid4().hex,
                    p["id"],
                    workshop.NAMES.index(prior[1]),
                    prior[1] + " · 团队更新了反馈：" + p["status"],
                )
            return {"ok": True}
        check(self.path in ("/api/mine", "/api/inbox"))
        summary = p.get("summary") is True
        fields = SUMMARY if summary else "body"
        source = "messages INDEXED BY message_list" if summary else "messages"
        mine = self.path == "/api/mine"
        where = "WHERE owner=?" if mine else ""
        rows = db.execute(
            f"SELECT id,created,{fields},status,reply FROM {source} {where} ORDER BY created DESC,id",
            (owner,) if mine else (),
        )
        result = [
            dict(id=i, created=t, status=s, reply=r, **json.loads(b))
            for i, t, b, s, r in rows
        ]
        if mine and p.get("includePublic") is True:
            result.extend(community.own_posts(db, owner))
            result.sort(key=lambda item: item["created"], reverse=True)
        return result


if __name__ == "__main__":
    Server(("127.0.0.1", PORT), Handler).serve_forever()
