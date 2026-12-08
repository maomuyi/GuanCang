"""Private source links, public topics and owner-scoped notifications."""

import json
import re
import time
import uuid

NAMES = ["造己", "观市", "朵怡", "其他"]
STAGES = ["收集中", "计划中", "开发中", "内测中", "暂缓", "已上线"]
SCHEMA = """
CREATE TABLE IF NOT EXISTS topics(id TEXT PRIMARY KEY,product INTEGER,title TEXT,detail TEXT,stage TEXT,public INTEGER,version TEXT,changed INTEGER);
CREATE TABLE IF NOT EXISTS completed_sources(message TEXT PRIMARY KEY,previous TEXT);
CREATE TABLE IF NOT EXISTS transitions(topic TEXT PRIMARY KEY,event TEXT);
CREATE TABLE IF NOT EXISTS sources(message TEXT PRIMARY KEY,topic TEXT);
CREATE TABLE IF NOT EXISTS supporters(topic TEXT,owner TEXT,PRIMARY KEY(topic,owner));
CREATE TABLE IF NOT EXISTS notices(owner TEXT,event TEXT,source TEXT,product INTEGER,title TEXT,created INTEGER,seen INTEGER DEFAULT 0,PRIMARY KEY(owner,event,source));
CREATE TABLE IF NOT EXISTS subscriptions(owner TEXT PRIMARY KEY,email TEXT,secret TEXT UNIQUE);
CREATE TABLE IF NOT EXISTS deliveries(owner TEXT,event TEXT,status TEXT,PRIMARY KEY(owner,event));
CREATE TABLE IF NOT EXISTS releases(product INTEGER,version TEXT,summary TEXT,created INTEGER,PRIMARY KEY(product,version));
CREATE INDEX IF NOT EXISTS sources_topic ON sources(topic);
CREATE INDEX IF NOT EXISTS notices_source ON notices(source);
"""


def check(ok):
    if not ok:
        raise ValueError()


def now():
    return time.time_ns() // 1000000


def config(db, i):
    return json.loads(
        db.execute("SELECT body FROM settings WHERE id=?", (i,)).fetchone()[0]
    )


def clean(s, n):
    check(
        isinstance(s, str)
        and len(s) <= n
        and not any(ord(c) < 32 and c not in "\n\r\t" for c in s)
    )
    s.encode()
    return s.strip()


def notify(db, owner, event, source, product, title):
    added = db.execute(
        "INSERT OR IGNORE INTO notices(owner,event,source,product,title,created) VALUES(?,?,?,?,?,?)",
        (owner, event, source, product, title, now()),
    )
    if not added.rowcount:
        return
    db.execute(
        "INSERT OR IGNORE INTO deliveries SELECT owner,?,'待发送' FROM subscriptions WHERE owner=?",
        (event, owner),
    )


def forget(db, source, owner=None):
    db.execute(
        "DELETE FROM notices WHERE source=? AND (? IS NULL OR owner=?)",
        (source, owner, owner),
    )
    prune(db)


def prune(db):
    db.execute(
        "DELETE FROM deliveries WHERE NOT EXISTS(SELECT 1 FROM notices n WHERE n.owner=deliveries.owner AND n.event=deliveries.event)"
    )


def complete(db, key):
    db.execute(
        "INSERT OR IGNORE INTO completed_sources SELECT id,status FROM messages WHERE id IN (SELECT message FROM sources WHERE topic=?)",
        (key,),
    )
    db.execute(
        "UPDATE messages SET status='已完成' WHERE id IN (SELECT message FROM sources WHERE topic=?)",
        (key,),
    )


def withdrawn(db, key):
    db.execute("DELETE FROM completed_sources WHERE message=?", (key,))
    db.execute("DELETE FROM sources WHERE message=?", (key,))
    forget(db, key)


def opened(db, i, old, new):
    if new["state"] not in ("live", "beta") or old["state"] == new["state"]:
        return
    label = "开放内测" if new["state"] == "beta" else "正式上线"
    for key, owner in db.execute(
        "SELECT id,owner FROM messages WHERE json_extract(body,'$.kind')='预约' AND json_extract(body,'$.product')=?",
        (NAMES[i],),
    ):
        notify(db, owner, f"open:{i}:{new['state']}", key, i, NAMES[i] + "已" + label)


def topic_notice(db, key, stage, i, version, only=None):
    prior = db.execute("SELECT event FROM transitions WHERE topic=?", (key,)).fetchone()
    if only and prior:
        event = prior[0]
    else:
        event = "topic:" + key + ":" + uuid.uuid4().hex
        db.execute("INSERT OR REPLACE INTO transitions VALUES(?,?)", (key, event))
    title, public = db.execute(
        "SELECT title,public FROM topics WHERE id=?", (key,)
    ).fetchone()
    msg = (
        NAMES[i]
        + (" · " + title if public else "")
        + (" " + version + " 已上线" if version else " · " + stage)
    )
    for owner, source in db.execute(
        "SELECT owner,message FROM sources JOIN messages ON message=id WHERE topic=?",
        (key,),
    ):
        if only is None or source == only:
            notify(db, owner, event, source, i, "你反馈的需求有进展：" + msg)
    if only:
        return
    for (owner,) in db.execute("SELECT owner FROM supporters WHERE topic=?", (key,)):
        notify(db, owner, event, "follow:" + key, i, "你支持的需求有进展：" + msg)


def handle(db, path, p, admin):
    owner = p.get("owner", "")
    key = p.get("id", "")
    if path not in ("board", "support", "supplement", "read", "subscribe"):
        if not admin:
            raise PermissionError()
    else:
        check(re.fullmatch("[a-f0-9]{64}", owner))
    db.execute("BEGIN" if path in ("board", "manage") else "BEGIN IMMEDIATE")
    if path in ("board", "manage"):
        manage = path == "manage"
        topics = [
            dict(
                id=k,
                product=i,
                title=t,
                detail=d,
                stage=s,
                public=bool(pub),
                version=v,
                count=n,
                supported=bool(m),
            )
            for k, i, t, d, s, pub, v, n, m in db.execute(
                """SELECT t.id,t.product,t.title,t.detail,t.stage,t.public,t.version,(SELECT count(*) FROM supporters WHERE topic=t.id),EXISTS(SELECT 1 FROM supporters WHERE topic=t.id AND owner=?) FROM topics t WHERE public=1 OR ? ORDER BY changed DESC""",
                (owner, manage),
            )
        ]
        versions = [
            dict(product=i, version=v, summary=s, created=c)
            for i, v, s, c in db.execute("SELECT * FROM releases ORDER BY created DESC")
        ]
        if manage:
            return dict(
                topics=topics,
                versions=versions,
                links=dict(db.execute("SELECT message,topic FROM sources")),
                comments=dict(
                    db.execute(
                        "SELECT topic,count(*) FROM editorial WHERE topic!='' GROUP BY topic"
                    )
                ),
                mail=dict(
                    db.execute("SELECT status,count(*) FROM deliveries GROUP BY status")
                ),
            )
        notices = [
            dict(id=e, product=i, title=t, seen=bool(seen), created=c)
            for e, i, t, seen, c in db.execute(
                "SELECT event,product,min(title),min(seen),max(created) FROM notices WHERE owner=? GROUP BY event ORDER BY max(created) DESC",
                (owner,),
            )
        ]
        email = db.execute(
            "SELECT email FROM subscriptions WHERE owner=?", (owner,)
        ).fetchone()
        return dict(
            topics=topics,
            versions=versions,
            notices=notices,
            email=email[0] if email else "",
        )
    if path == "read":
        check(isinstance(p["ids"], list))
        for event in p["ids"]:
            db.execute(
                "UPDATE notices SET seen=1 WHERE owner=? AND event=?", (owner, event)
            )
    elif path == "subscribe":
        email = clean(p["email"], 254)
        check(not email or re.fullmatch(r"[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+", email))
        if db.execute(
            "SELECT 1 FROM subscriptions WHERE owner=? AND email=?", (owner, email)
        ).fetchone():
            return {"ok": True}
        db.execute("DELETE FROM subscriptions WHERE owner=?", (owner,))
        db.execute(
            "DELETE FROM deliveries WHERE owner=? AND status!='已发送'", (owner,)
        )
        if email:
            db.execute(
                "INSERT INTO subscriptions VALUES(?,?,?)",
                (owner, email, uuid.uuid4().hex),
            )
    elif path == "link":
        msg = p["message"]
        check(
            db.execute(
                "SELECT 1 FROM messages WHERE id=? AND json_extract(body,'$.kind')='想法'",
                (msg,),
            ).fetchone()
        )
        old = db.execute("SELECT topic FROM sources WHERE message=?", (msg,)).fetchone()
        if old and old[0] == key:
            return {"ok": True}
        previous = db.execute(
            "SELECT previous FROM completed_sources WHERE message=?", (msg,)
        ).fetchone()
        if previous:
            db.execute(
                "UPDATE messages SET status=? WHERE id=? AND status='已完成'",
                (previous[0], msg),
            )
            db.execute("DELETE FROM completed_sources WHERE message=?", (msg,))
        db.execute("DELETE FROM sources WHERE message=?", (msg,))
        db.execute(
            "DELETE FROM notices WHERE source=? AND event LIKE 'topic:%'", (msg,)
        )
        prune(db)
        if key:
            row = db.execute(
                "SELECT stage,product,version FROM topics WHERE id=?", (key,)
            ).fetchone()
            check(row)
            db.execute("INSERT INTO sources VALUES(?,?)", (msg, key))
            if row[0] != "收集中":
                topic_notice(db, key, *row, only=msg)
            if row[0] == "已上线":
                db.execute(
                    "INSERT OR IGNORE INTO completed_sources SELECT id,status FROM messages WHERE id=?",
                    (msg,),
                )
                db.execute("UPDATE messages SET status='已完成' WHERE id=?", (msg,))
    elif path == "topic":
        i = p["product"]
        title = clean(p["title"], 80)
        detail = clean(p["detail"], 1000)
        stage = p["stage"]
        public = p["public"]
        check(
            type(i) is int
            and i in range(4)
            and title
            and stage in STAGES
            and type(public) is bool
        )
        old = db.execute(
            "SELECT stage,public,product,version FROM topics WHERE id=?", (key,)
        ).fetchone()
        check(not key or old)
        key = key or uuid.uuid4().hex
        version = ""
        if stage == "已上线":
            check(i < 3)
            r = config(db, i)
            version = clean(p.get("version", ""), 64)
            check(
                version
                and (
                    (old and old[0] == stage and old[2:] == (i, version))
                    or (
                        r["state"] == "live"
                        and r.get("version") == version
                        and r["url"]
                    )
                )
            )
            summary = clean(p.get("summary", ""), 500)
            check(
                summary
                or db.execute(
                    "SELECT 1 FROM releases WHERE product=? AND version=?", (i, version)
                ).fetchone()
            )
            db.execute(
                "INSERT OR IGNORE INTO releases VALUES(?,?,?,?)",
                (i, version, summary, now()),
            )
        if old and old[0] == "已上线":
            check(stage == old[0] and (i, version) == old[2:])
        db.execute(
            "INSERT OR REPLACE INTO topics VALUES(?,?,?,?,?,?,?,?)",
            (key, i, title, detail, stage, public, version, now()),
        )
        if version:
            release = db.execute(
                "SELECT summary FROM releases WHERE product=? AND version=?",
                (i, version),
            ).fetchone()[0]
            if r.get("version") == version and not r.get("update"):
                r["update"] = release
                db.execute("UPDATE settings SET body=? WHERE id=?", (json.dumps(r), i))
        if not public:
            db.execute("DELETE FROM supporters WHERE topic=?", (key,))
            forget(db, "follow:" + key)
        if old and old[1] and not public:
            db.execute(
                "UPDATE notices SET title=? WHERE event LIKE ?",
                ("你反馈的需求有进展，请查看我的反馈", "topic:" + key + ":%"),
            )
        if old and old[0] != stage:
            topic_notice(db, key, stage, i, version)
        if version and old and old[0] != "已上线":
            complete(db, key)
        return dict(ok=True, id=key)
    elif path in ("support", "supplement"):
        row = db.execute(
            "SELECT product,stage FROM topics WHERE id=? AND public=1", (key,)
        ).fetchone()
        if not row or row[1] == "已上线":
            raise PermissionError()
        if path == "support":
            check(type(p["value"]) is bool)
            if p["value"]:
                db.execute("INSERT OR IGNORE INTO supporters VALUES(?,?)", (key, owner))
            else:
                db.execute(
                    "DELETE FROM supporters WHERE topic=? AND owner=?", (key, owner)
                )
                forget(db, "follow:" + key, owner)
        else:
            note = clean(p["note"], 2000)
            msg = p["message"]
            check(note and re.fullmatch("[a-f0-9-]{36}", msg))
            body = json.dumps(
                dict(product=NAMES[row[0]], note=note, email="", files=[], kind="想法")
            )
            added = db.execute(
                "INSERT OR IGNORE INTO messages VALUES(?,?,?,?,?,?)",
                (msg, owner, now(), body, "新收", ""),
            )
            if added.rowcount:
                db.execute("INSERT INTO sources VALUES(?,?)", (msg, key))
            else:
                check(
                    db.execute(
                        "SELECT 1 FROM messages JOIN sources ON message=id WHERE id=? AND owner=? AND body=? AND topic=?",
                        (msg, owner, body, key),
                    ).fetchone()
                )
    else:
        raise ValueError()
    return {"ok": True}
