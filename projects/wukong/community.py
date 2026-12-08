"""Public comments are isolated from private messages, including their author identifiers."""

import hashlib, json, re, time

SCHEMA = """
CREATE TABLE IF NOT EXISTS comments(
 id TEXT PRIMARY KEY, product INTEGER NOT NULL, author TEXT NOT NULL, created INTEGER NOT NULL,
 note TEXT NOT NULL, state TEXT NOT NULL DEFAULT '待审核', reply TEXT NOT NULL DEFAULT '',
 count INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS comments_author ON comments(author,created DESC);
CREATE INDEX IF NOT EXISTS comments_feed ON comments(product,state,created DESC);
CREATE TABLE IF NOT EXISTS comment_images(id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS editorial(comment TEXT PRIMARY KEY,featured INTEGER,topic TEXT);
CREATE TABLE IF NOT EXISTS portraits(id TEXT PRIMARY KEY, image TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS signatures(id TEXT PRIMARY KEY, nickname TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS likes(id TEXT, author TEXT, PRIMARY KEY(id,author));
"""


def require(ok):
    if not ok:
        raise ValueError()


def author_key(owner):
    return hashlib.sha256(("comment:" + owner).encode()).hexdigest()


def own_posts(db, owner):
    rows = db.execute(
        """SELECT id,product,created,note,state,reply,count FROM comments
        WHERE author=? AND state!='已删除' ORDER BY created DESC""", (author_key(owner),)
    )
    return [dict(id=key, product=("造己", "观市", "朵怡")[product], created=created,
                 note=note, status=state, reply=reply, fileCount=count, files=[],
                 email="", kind="公开反馈") for key, product, created, note, state, reply, count in rows]


def handle(db, path, p, admin, media, text):
    owner = p.get("owner", "")
    if not admin:
        require(re.fullmatch("[a-f0-9]{64}", owner))
    author = author_key(owner)
    key = p.get("id", "")
    product = p.get("product")
    if path in ("list", "post"):
        require(type(product) is int and product in range(3))
    if path == "list":
        offset = p.get("offset", 0)
        require(type(offset) is int and 0 <= offset <= 10000000)
        order = "votes DESC," if p.get("hot") else ""
        rows = db.execute(
            f"""SELECT c.id,c.created,c.note,c.state,c.reply,c.count,c.author=?,
          (SELECT count(*) FROM likes WHERE id=c.id) votes,
          EXISTS(SELECT 1 FROM likes WHERE id=c.id AND author=?),coalesce((SELECT featured FROM editorial WHERE comment=c.id),0),CASE WHEN ? THEN (SELECT topic FROM editorial WHERE comment=c.id) END,coalesce((SELECT nickname FROM signatures WHERE id=c.id),''),coalesce((SELECT image FROM portraits WHERE id=c.id),'')
          FROM comments c WHERE product=? AND state!='已删除' AND (state='已公开' OR author=? OR ?)
          ORDER BY {order} created DESC,c.id LIMIT 21 OFFSET ?""",
            (author, author, admin, product, author, admin, offset),
        ).fetchall()
        return dict(
            more=len(rows) > 20,
            items=[
                dict(
                    id=i,
                    created=t,
                    note=n,
                    state=s,
                    reply=r,
                    count=c,
                    mine=bool(m),
                    likes=v,
                    liked=bool(l),
                    featured=bool(f) and s == "已公开",
                    topic=topic or "", nickname=nickname, avatar=avatar if nickname else "",
                )
                for i, t, n, s, r, c, m, v, l, f, topic, nickname, avatar in rows[:20]
            ],
        )
    require(re.fullmatch("[a-f0-9-]{36}", key))
    if path == "post":
        note = p["note"]
        files = p["files"]
        require(
            text(note)
            and len(note) <= 2000
            and isinstance(files, list)
            and len(files) <= 3
            and (note.strip() or files)
        )
        for f in files:
            media(f, True)
            require(
                f.startswith(
                    ("data:image/jpeg;", "data:image/png;", "data:image/webp;")
                )
            )
        anonymous = p.get("anonymous", False)
        require(type(anonymous) is bool)
        nickname = "" if anonymous else p.get("nickname", "")
        avatar = "" if anonymous else p.get("avatar", "")
        require(text(avatar) and len(avatar) <= 100000)
        if avatar:
            require(avatar.startswith("data:image/jpeg;base64,"))
            media(avatar, True)
        require(text(nickname) and len(nickname) <= 16 and nickname.isprintable())
        nickname = nickname.strip()
        require(not any(word in nickname for word in ("官方", "管理员", "悟空造物")))
        require(not avatar or nickname)
        encoded = json.dumps(files)
        added = db.execute(
            "INSERT OR IGNORE INTO comments(id,product,author,created,note,count) VALUES(?,?,?,?,?,?)",
            (key, product, author, int(time.time() * 1000), note.strip(), len(files)),
        )
        if added.rowcount:
            if avatar:
                db.execute("INSERT INTO portraits VALUES(?,?)", (key, avatar))
            db.execute("INSERT INTO signatures VALUES(?,?)", (key, nickname))
            db.execute("INSERT INTO comment_images VALUES(?,?)", (key, encoded))
        else:
            require(
                db.execute(
                    "SELECT 1 FROM comments JOIN comment_images USING(id) WHERE id=? AND product=? AND author=? AND note=? AND data=? AND coalesce((SELECT nickname FROM signatures WHERE id=?),'')=? AND coalesce((SELECT image FROM portraits WHERE id=?),'')=?",
                    (key, product, author, note.strip(), encoded, key, nickname, key, avatar),
                ).fetchone()
            )
        return {"ok": True}
    if path == "images":
        row = db.execute(
            "SELECT data FROM comment_images JOIN comments USING(id) WHERE id=? AND (state='已公开' OR author=? OR ?)",
            (key, author, admin),
        ).fetchone()
        if not row:
            raise PermissionError()
        return json.loads(row[0])
    db.execute("BEGIN IMMEDIATE")
    row = db.execute(
        "SELECT author,state FROM comments WHERE id=? AND state!='已删除'", (key,)
    ).fetchone()
    if not row:
        raise PermissionError()
    if path == "moderate" and admin:
        require(
            p["state"] in ("待审核", "已公开", "已隐藏")
            and text(p["reply"])
            and len(p["reply"]) <= 2000
        )
        if "featured" in p:
            topic = p.get("topic", "")
            require(
                type(p["featured"]) is bool
                and (
                    not topic
                    or db.execute(
                        "SELECT 1 FROM topics WHERE id=?", (topic,)
                    ).fetchone()
                )
            )
            db.execute(
                "INSERT OR REPLACE INTO editorial VALUES(?,?,?)",
                (key, p["featured"] and p["state"] == "已公开", topic),
            )
        db.execute(
            "UPDATE comments SET state=?,reply=? WHERE id=?",
            (p["state"], p["reply"], key),
        )
    elif path == "delete" and (admin or row[0] == author):
        db.execute("DELETE FROM portraits WHERE id=?", (key,))
        db.execute("DELETE FROM signatures WHERE id=?", (key,))
        db.execute("DELETE FROM editorial WHERE comment=?", (key,))
        db.execute("DELETE FROM likes WHERE id=?", (key,))
        db.execute("DELETE FROM comment_images WHERE id=?", (key,))
        db.execute(
            "UPDATE comments SET author='',note='',reply='',count=0,state='已删除' WHERE id=?",
            (key,),
        )
    elif path == "like" and row[1] == "已公开":
        require(type(p["liked"]) is bool)
        db.execute(
            "INSERT OR IGNORE INTO likes VALUES(?,?)"
            if p["liked"]
            else "DELETE FROM likes WHERE id=? AND author=?",
            (key, author),
        )
    else:
        raise PermissionError()
    return {"ok": True}
