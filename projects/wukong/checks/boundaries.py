"""Exercise the HTTP boundary and upgrade a legacy database in an isolated directory."""

import base64
import concurrent.futures
import json
import os
import pathlib
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import uuid

root = pathlib.Path(__file__).resolve().parents[1]
owner = "a" * 64
other = "b" * 64
photo = (
    "data:image/png;base64,"
    + base64.b64encode((root / "logo.png").read_bytes()).decode()
)
body = dict(product="其他", note='换行\n引号" 🐒', email="", files=[photo], kind="想法")
legacy = str(uuid.uuid4())
with tempfile.TemporaryDirectory() as tmp:
    db = sqlite3.connect(pathlib.Path(tmp) / "studio.sqlite")
    db.execute(
        "CREATE TABLE messages(id TEXT PRIMARY KEY,owner TEXT,created INTEGER,body TEXT,status TEXT,reply TEXT)"
    )
    db.execute(
        "INSERT INTO messages VALUES(?,?,?,?,?,?)",
        (legacy, owner, 1, json.dumps(body), "新收", ""),
    )
    db.commit()
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    origin = f"http://127.0.0.1:{port}"
    proc = subprocess.Popen(
        [sys.executable, root / "serve.py"],
        env=dict(os.environ, WUKONG_DATA=tmp, PORT=str(port)),
        stderr=subprocess.DEVNULL,
    )
    try:
        for _ in range(150):
            try:
                with urllib.request.urlopen(origin + "/api/products") as r:
                    config = json.load(r)[0]
                break
            except OSError:
                time.sleep(0.02)
        token = (pathlib.Path(tmp) / "admin-key").read_text().strip()

        def post(path, p, admin=False, status=200, source=origin):
            headers = {"Content-Type": "application/json", "Origin": source}
            if admin:
                headers["Authorization"] = "Bearer " + token
            try:
                with urllib.request.urlopen(
                    urllib.request.Request(
                        origin + "/api/" + path, json.dumps(p).encode(), headers
                    ),
                    timeout=10,
                ) as r:
                    assert status == r.status, (path, status, r.status)
                    return json.load(r)
            except urllib.error.HTTPError as e:
                assert status == e.code, (path, status, e.code)

        full = post("mine", dict(owner=owner))[0]
        brief = post("mine", dict(owner=owner, summary=True))[0]
        assert brief == dict(full, files=[], fileCount=1)
        assert post("mine", dict(owner=other, summary=True)) == []
        post("inbox", dict(summary=True), status=403)
        post("files", dict(id=legacy, owner=other), status=403)
        post(
            "files",
            dict(id=legacy, owner=owner),
            status=403,
            source="https://example.org",
        )
        assert post("files", dict(id=legacy), True) == [photo]
        post("withdraw", dict(id=legacy, owner=other))
        assert post("files", dict(id=legacy, owner=owner)) == [photo]
        post("reply", dict(id=legacy, status="待澄清", reply="请补充"), True)
        assert post("inbox", dict(summary=True), True)[0]["reply"] == "请补充"
        post("withdraw", dict(id=legacy, owner=owner))
        post("files", dict(id=legacy, owner=owner), status=403)
        entry = dict(body, id=str(uuid.uuid4()), owner=owner)
        with concurrent.futures.ThreadPoolExecutor(8) as pool:
            assert all(
                x["ok"] for x in pool.map(lambda _: post("send", entry), range(16))
            )
        assert len(post("mine", dict(owner=owner))) == 1
        assert post("stats", {}, True) == {"start": 1, "success": 1}
        post("send", dict(entry, owner=other), status=400)
        post("send", dict(entry, note="changed"), status=400)
        for patch in [
            dict(files=["data:image/png;base64,YWJj"]),
            dict(note="\ud800"),
            dict(files=[photo] * 4),
            dict(files=["data:image/png;base64,?"]),
            dict(note="", files=[]),
            dict(kind="预约", email=""),
        ]:
            post("send", dict(entry, id=str(uuid.uuid4()), **patch), status=400)
        for url in [
            "http://example.org",
            "https://user@example.org",
            "https://example.org:bad",
            "https://bad host",
            "",
        ]:
            post("product", dict(config, id=0, state="live", url=url), True, 400)
        for patch in [
            dict(order=True),
            dict(order=0),
            dict(images=""),
            dict(description=["x"]),
        ]:
            post("product", dict(config, id=0, **patch), True, 400)
        # Public moderation is independent of private messages and author credentials.
        feed = dict(product=0, owner=other)
        assert post("comments/list", feed)["items"] == []
        ids = [str(uuid.uuid4()) for _ in range(2)]
        for key in ids:
            payload = dict(product=0, owner=owner, id=key, note=key, files=[photo])
            for invalid in ["官方回复", "a" * 17, "a\nb", 42]:
                post("comments/post", dict(payload, nickname=invalid), status=400)
            if key == ids[0]:
                payload["nickname"] = "小禾"
                post("comments/post", dict(payload, avatar="https://example.org/avatar"), status=400)
            else:
                payload.update(anonymous=True, nickname="不可公开", avatar="不可公开")
            for _ in range(2):
                post("comments/post", payload)
            post("comments/post", dict(payload, anonymous=False, avatar="", nickname="换名"), status=400)
            assert not any(x["id"] == key for x in post("comments/list", feed)["items"])
            own = post("mine", dict(owner=owner, summary=True, includePublic=True))
            assert any(x["id"] == key and x["kind"] == "公开反馈" and x["status"] == "待审核" for x in own)
            assert not any(x["id"] == key for x in post("mine", dict(owner=other, includePublic=True)))
            post("comments/images", dict(owner=other, id=key), status=403)
            post(
                "comments/moderate",
                dict(owner=owner, id=key, state="已公开", reply=""),
                status=403,
            )
            post("comments/moderate", dict(id=key, state="已公开", reply="收到"), True)
            time.sleep(0.005)
        latest = post("comments/list", feed)["items"]
        assert [x["id"] for x in latest] == ids[::-1]
        assert [x["nickname"] for x in latest] == ["", "小禾"]
        assert latest[0]["avatar"] == ""
        assert all(
            "owner" not in x and "author" not in x and "email" not in x for x in latest
        )
        assert post("comments/list", dict(feed, product=1))["items"] == []
        for _ in range(2):
            post("comments/like", dict(owner=other, id=ids[0], liked=True))
        hot = post("comments/list", dict(feed, hot=True))["items"]
        assert hot[0]["id"] == ids[0] and hot[0]["likes"] == 1 and hot[0]["liked"]
        post("comments/delete", dict(owner=owner, id=ids[1]))
        assert not any(x["id"] == ids[1] for x in post("mine", dict(owner=owner, includePublic=True)))
        post("comments/post", payload, status=400)
        post("comments/images", dict(owner=owner, id=ids[1]), status=403)
        assert len(post("mine", dict(owner=owner))) == 1
        print(
            "PASS comment visibility, isolation, moderation, sorting, idempotency and deletion"
        )
        sys.path.insert(0, str(root))
        from mail_queue import dispatch

        def work(path, **values):
            return post("workshop/" + path, values, True)

        def board(who):
            return post("workshop/board", dict(owner=who))

        third = "c" * 64
        topic = dict(
            product=0, title="内部标题", detail="内部备注", stage="收集中", public=False
        )
        tid = work("topic", **topic)["id"]
        topic["id"] = tid
        assert not board(owner)["topics"]
        post("workshop/manage", {}, status=403)
        post("workshop/support", dict(owner=owner, id=tid, value=True), status=403)
        work("link", message=entry["id"], id=tid)
        topic.update(stage="计划中")
        work("topic", **topic)
        assert "内部" not in str(board(owner)) and not board(other)["notices"]
        topic.update(public=True, title="周回顾", detail="整理每周记录")
        work("topic", **topic)
        for who in (owner, other, third):
            for _ in range(2):
                post("workshop/support", dict(owner=who, id=tid, value=True))
        assert board(owner)["topics"][0]["count"] == 3
        post("workshop/support", dict(owner=third, id=tid, value=False))
        for who in (owner, other):
            post("workshop/subscribe", dict(owner=who, email=who[:1] + "@example.org"))
        suggestion = dict(
            owner=other, id=tid, message=str(uuid.uuid4()), note="私密补充"
        )
        for _ in range(2):
            post("workshop/supplement", suggestion)
        assert "私密补充" not in str(board(owner))
        assert len(post("mine", dict(owner=other))) == 1
        topic.update(stage="已上线", version="1.0", summary="发布周回顾")
        post("workshop/topic", topic, True, 400)
        reservation = dict(
            entry,
            id=str(uuid.uuid4()),
            owner=third,
            kind="预约",
            product="造己",
            email="c@example.org",
            files=[],
        )
        post("send", reservation)
        for state in ("beta", "live", "live"):
            post(
                "product",
                dict(
                    config, id=0, state=state, version="1.0", url="https://example.org"
                ),
                True,
            )
        assert len(board(third)["notices"]) == 2
        for _ in range(2):
            work("topic", **topic)
        assert len(board(owner)["notices"]) == 2 and len(board(other)["notices"]) == 1
        assert len(board(third)["versions"]) == 1 and len(board(third)["notices"]) == 2
        assert post("mine", dict(owner=other))[0]["status"] == "已完成"
        post("workshop/read", dict(owner=other, ids=[board(other)["notices"][0]["id"]]))
        assert (
            board(other)["notices"][0]["seen"]
            and not board(owner)["notices"][0]["seen"]
        )
        post("workshop/subscribe", dict(owner=other, email=""))
        sent = []
        assert dispatch(db, lambda *x: sent.append(x), set()) == 0
        for _ in range(2):
            dispatch(db, lambda *x: sent.append(x), {"a@example.org", "b@example.org"})
        assert len(sent) == 1 and sent[0][0] == "a@example.org"
        post("withdraw", dict(owner=third, id=reservation["id"]))
        assert not board(third)["notices"]
        print(
            "PASS private links, unique support, release gate, reservation, notices, opt-out and simulated delivery"
        )
        work("link", message=suggestion["message"], id="")
        assert post("mine", dict(owner=other))[0]["status"] == "新收"
        work("link", message=suggestion["message"], id=tid)
        post(
            "reply",
            dict(id=suggestion["message"], status="待澄清", reply="需补充"),
            True,
        )
        work("link", message=suggestion["message"], id="")
        assert post("mine", dict(owner=other))[0]["status"] == "待澄清"
        assert db.execute("pragma integrity_check").fetchone() == ("ok",)
        print(
            "PASS migration, parity, authorization, withdrawal, reply, concurrency, validation, integrity"
        )
    finally:
        proc.terminate()
        proc.wait()
        db.close()
