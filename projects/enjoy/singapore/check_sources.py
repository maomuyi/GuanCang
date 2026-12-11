"""Read-only drift audit. Never writes vendor PDFs or photos into the application."""
import concurrent.futures
import hashlib
import html
import json
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import urljoin

HERE = Path(__file__).resolve().parent
DATA = json.loads((HERE.parent / "sg-menu-data.js").read_text().split(" = ", 1)[1].strip().rstrip(";"))
HASHES = json.loads((HERE / "source-hashes.json").read_text())
LANDING = {
    "br": "https://www.thecoconutclub.sg/beach-road",
    "rv": "https://www.thecoconutclub.sg/new-bahru",
    "sl": "https://www.thecoconutclub.sg/siglap",
    "nk": "https://violetoon.com/national-kitchen-by-violet-oon-national-gallery-singapore/",
    "jumbo": "https://www.jumboseafood.com.sg/en/menus",
}


def fetch(url, *args):
    return subprocess.check_output(
        ["curl", "-fsSL", "--proto", "=https", "--max-time", "90", "--retry", "1", *args, url]
    )


def check(job):
    key, url = job
    if key.startswith("image "):
        mime = fetch(url, "-I", "-o", "/dev/null", "-w", "%{content_type}").decode()
        if not mime.startswith("image/"):
            raise ValueError(mime)
    elif key in HASHES:
        data = fetch(url)
        if not data.startswith(b"%PDF") or hashlib.sha256(data).hexdigest() != HASHES[key]:
            raise ValueError("PDF changed, review names, prices, sizes and page references")
    elif key.startswith("landing "):
        key=key.split()[1]
        links = {urljoin(url, html.unescape(s)).split("?")[0] for s in
                 re.findall(r'href=["\x27]([^"\x27]+)', fetch(url).decode())}
        codes = ["GA","JR","IO","DM","JE"] if key=="jumbo" else [key]
        if any(DATA["sources"][k] not in links for k in codes):
            raise ValueError("menu link changed")
    else:
        page = html.unescape(fetch(url).decode()).replace("\\/","/")
        text = " ".join(re.sub("<[^>]+>", " ", page).split())
        for row in DATA["menus"][key]:
            if row["raw"] not in text or row["brandImage"].removeprefix("https:") not in page:
                raise ValueError("check "+row["raw"])


jobs = list(DATA["sources"].items()) + [("landing "+k,v) for k,v in LANDING.items()]
jobs += [("image "+x["raw"],x["brandImage"]) for rows in DATA["menus"].values() for x in rows if x.get("brandImage")]
failed = 0
with concurrent.futures.ThreadPoolExecutor(4) as pool:
    tasks = {pool.submit(check, job):job for job in jobs}
    for task in concurrent.futures.as_completed(tasks):
        if task.exception():
            failed += 1
            print("REVIEW",tasks[task][0],task.exception(),flush=True)
print(len(jobs)-failed,"passed,",failed,"require review")
sys.exit(int(bool(failed)))
