"""Manual delivery. No network access unless explicitly run with --send."""

import argparse
import os
import sqlite3
import ssl
import smtplib
from email.message import EmailMessage
from email.utils import make_msgid
from pathlib import Path
from contextlib import closing


def dispatch(db, deliver, allowed):
    keys = db.execute(
        "SELECT owner,event FROM deliveries WHERE status='待发送'"
    ).fetchall()
    sent = 0
    for owner, event in keys:
        with db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute(
                """SELECT s.email,n.title FROM deliveries d JOIN subscriptions s USING(owner)
                JOIN notices n USING(owner,event) WHERE d.owner=? AND d.event=? AND d.status='待发送' LIMIT 1""",
                (owner, event),
            ).fetchone()
            if not row or row[0] not in allowed:
                continue
            db.execute(
                "UPDATE deliveries SET status='投递中' WHERE owner=? AND event=?",
                (owner, event),
            )
        # An interrupted or ambiguous delivery is never retried automatically.
        try:
            deliver(*row)
            status = "已发送"
            sent += 1
        except Exception:
            status = "需核对"
        with db:
            db.execute(
                "UPDATE deliveries SET status=? WHERE owner=? AND event=? AND status='投递中'",
                (status, owner, event),
            )
    return sent


def smtp(address, title):
    msg = EmailMessage()
    msg["From"] = os.environ["WUKONG_FROM"]
    msg["To"] = address
    msg["Subject"] = "悟空造物有新进展"
    msg["Message-ID"] = make_msgid()
    msg.set_content(
        title
        + "\n\n请在原设备打开悟空造物，进入「关于 → 我的反馈」查看详情。可在同一页面取消邮件提醒。"
    )
    with smtplib.SMTP_SSL(
        os.environ["WUKONG_SMTP_HOST"],
        int(os.getenv("WUKONG_SMTP_PORT", "465")),
        context=ssl.create_default_context(),
        timeout=20,
    ) as client:
        client.login(os.environ["WUKONG_SMTP_USER"], os.environ["WUKONG_SMTP_PASSWORD"])
        client.send_message(msg)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--send", action="store_true")
    args = parser.parse_args()
    home = Path(
        os.getenv(
            "WUKONG_DATA", Path.home() / "Library/Application Support/WukongStudio"
        )
    )
    with closing(
        sqlite3.connect((home / "studio.sqlite").as_uri() + "?mode=rw", uri=True)
    ) as db:
        if args.send:
            for k in (
                "WUKONG_FROM",
                "WUKONG_SMTP_HOST",
                "WUKONG_SMTP_USER",
                "WUKONG_SMTP_PASSWORD",
            ):
                if not os.getenv(k):
                    parser.error("缺少 " + k)
            allowed = set((home / "verified-emails.txt").read_text().splitlines())
            print("SMTP 已接受", dispatch(db, smtp, allowed))
        print(
            dict(db.execute("SELECT status,count(*) FROM deliveries GROUP BY status"))
        )
