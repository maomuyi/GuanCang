"""Loopback HTTP benchmark. Always uses a fresh database, never the user's inbox."""

import argparse
import base64
import json
import os
import pathlib
import socket
import statistics
import subprocess
import sys
import tempfile
import time
import urllib.request
import uuid

root = pathlib.Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("--server", type=pathlib.Path, default=root / "serve.py")
parser.add_argument("--legacy", action="store_true")
args = parser.parse_args()
with tempfile.TemporaryDirectory() as directory:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    origin = f"http://127.0.0.1:{port}"
    process = subprocess.Popen(
        [sys.executable, args.server],
        env=dict(os.environ, PORT=str(port), WUKONG_DATA=directory),
        stderr=subprocess.DEVNULL,
    )

    def post(path, body):
        req = urllib.request.Request(
            origin + "/api/" + path,
            json.dumps(body).encode(),
            {"Origin": origin, "Content-Type": "application/json"},
        )
        with urllib.request.urlopen(req, timeout=20) as response:
            data = response.read()
            return json.loads(data), len(data)

    try:
        for _ in range(150):
            if (pathlib.Path(directory) / "studio.sqlite").exists():
                try:
                    urllib.request.urlopen(origin + "/api/products").close()
                    break
                except OSError:
                    pass
            time.sleep(0.02)
        # Use real JPEG bytes, repeated as separate records.
        image = (
            "data:image/jpeg;base64,"
            + base64.b64encode((root / "cover-0.jpg").read_bytes()).decode()
        )
        for count, media in [(40, False), (1, True), (40, True)]:
            owner = uuid.uuid4().hex + uuid.uuid4().hex
            for n in range(count):
                post(
                    "send",
                    dict(
                        owner=owner,
                        id=str(uuid.uuid4()),
                        kind="想法",
                        product="其他",
                        note=str(n),
                        email="",
                        files=[image] if media else [],
                    ),
                )
            for mode in ["full"] if args.legacy else ["list", "full", "all"]:
                samples = []
                for _ in range(13):
                    start = time.perf_counter()
                    rows, size = post("mine", dict(owner=owner, summary=mode != "full"))
                    if mode == "all" and media:
                        for row in rows:
                            row["files"], length = post("files", dict(owner=owner, id=row["id"]))
                            size += length
                    samples.append(1000 * (time.perf_counter() - start))
                    assert len(rows) == count and {r["note"] for r in rows} == set(
                        map(str, range(count))
                    )
                    for row in rows:
                        if mode == "list":
                            assert row["fileCount"] == int(media) and not row["files"]
                        else:
                            assert row["files"] == ([image] if media else [])
                print(
                    count,
                    "image" if media else "text",
                    mode,
                    size,
                    round(statistics.median(samples[2:]), 3),
                    "ms",
                    flush=True,
                )
    finally:
        process.terminate()
        process.wait()
