"""Seed only the isolated local gallery. Run with its directory and demo portrait directory."""
import base64
import hashlib
from pathlib import Path
import sqlite3
import sys
import time
import uuid

# Each identity uses the same portrait across products. None represents anonymous feedback.
people = {"阿岚": "face0-627.jpg", "周末骑车": "face627-0.jpg", "小禾": "face627-627.jpg"}
feeds = [
    [
        ("小禾", "早餐经常是同一套，能不能直接复制昨天的，再把牛奶换成咖啡？", 18, "这个需求已采纳，会保留份量编辑。"),
        ("周末骑车", "晚上才想起来补午饭，希望选相册照片时能读拍摄时间。", 7, ""),
        (None, "不太想每天看热量，只看三餐照片就挺好。", 24, ""),
        ("阿岚", "周回顾里点一下日期就能看当天吃了什么，这个我会常用。", 4, ""),
    ],
    [
        ("阿岚", "想在曲线上标一下买入那天，顺手记一句当时为什么买。", 16, "已经放进共创议题了。你更常按日期看，还是按每笔记录看？"),
        ("周末骑车", "两条线挨得近的时候有点难分，能把其中一条改成虚线吗？", 8, ""),
        (None, "分享给朋友时，希望只显示涨跌幅，隐藏持仓金额。", 31, ""),
        ("小禾", "我一般周末才复盘。如果切到近一个月，下次打开还能记住这个范围就好了。", 3, ""),
    ],
    [
        ("周末骑车", "带爸妈吃饭最在意停车和有没有电梯，希望选餐厅时能一起筛。", 12, "收到，我们会把出行便利和用餐环境分开整理。"),
        ("小禾", "约朋友聊天，想找那种桌子隔得远、音乐也轻一点的店。", 21, ""),
        (None, "两个人吃和六个人聚餐的人均差挺多，预算能按人数算吗？", 6, ""),
        ("阿岚", "收藏餐厅时想加一句备注，比如靠窗那排下午会晒。下次订位就不用再翻聊天记录了。", 0, ""),
    ],
]


def seed(root, portraits):
    dbfile = root / "data/studio.sqlite"
    if not any((root / marker).is_file() for marker in ("fixture.json", ".feedback-demo")) or not dbfile.is_file() or dbfile.is_symlink():
        raise SystemExit("需要独立演示目录、演示标记和已有演示数据库")
    images = {name: "data:image/jpeg;base64," + base64.b64encode((portraits / f).read_bytes()).decode()
              for name, f in people.items() if (portraits / f).is_file()}
    now = int(time.time() * 1000)
    with sqlite3.connect(dbfile) as db:
        previews = [
            (3, "拾页", "把随手收藏的文章和摘录，整理成每周可以慢慢读完的一页。", "开发中"),
            (3, "小聚", "朋友各自选出有空的时间，一起定下见面的日子。", "计划中"),
            (0, "一键复用常吃的早餐", "复制上一次的搭配，只改今天的份量。", "计划中"),
            (1, "在走势上标记买入日期", "回看当时的价格和自己的判断。", "内测中"),
            (2, "按用餐场景选餐厅", "带父母吃饭时，优先考虑安静、有包间的地方。", "开发中"),
        ]
        for index, (product, title, detail, stage) in enumerate(previews):
            key = uuid.uuid5(uuid.NAMESPACE_URL, "wkpreview" + title).hex
            db.execute("INSERT OR IGNORE INTO topics SELECT ?,?,?,?,?,1,'',? WHERE NOT EXISTS "
                       "(SELECT 1 FROM topics WHERE product=? AND title=?)",
                       (key, product, title, detail, stage, now-index, product, title))
        for product, rows in enumerate(feeds):
            for index, (name, note, votes, reply) in enumerate(rows):
                key = str(uuid.uuid5(uuid.NAMESPACE_URL, f"wukong/demo/{product}/{index}"))
                author = hashlib.sha256(f"demo/{name or key}".encode()).hexdigest()
                created = now - [27, 186, 1540, 4500][index] * 60000
                added = db.execute("INSERT OR IGNORE INTO comments VALUES(?,?,?,?,?,?,?,0)",
                                   (key, product, author, created, note, "已公开", reply))
                if not added.rowcount:
                    continue
                if name:
                    db.execute("INSERT INTO signatures VALUES(?,?)", (key, name))
                    if name in images:
                        db.execute("INSERT INTO portraits VALUES(?,?)", (key, images[name]))
                db.executemany("INSERT INTO likes VALUES(?,?)",
                               ((key, hashlib.sha256(f"demo/voter/{i}".encode()).hexdigest()) for i in range(votes)))


if __name__ == "__main__":
    seed(Path(sys.argv[1]), Path(sys.argv[2]))
