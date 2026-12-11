"""Refresh the bundled NEA directory. Only public location and closure fields are used."""
import csv, datetime as dt, io, json, pathlib, subprocess, sys
root=pathlib.Path(__file__).resolve().parent.parent
dataset="d_bda4baa634dd1cc7a6c7cad5f19e2d68"
def download(url):
    return subprocess.check_output(["curl","-fsSL","--max-time","45",url])
if len(sys.argv)>1:
    raw=pathlib.Path(sys.argv[1]).read_bytes()
else:
    info=json.loads(download("https://api-open.data.gov.sg/v1/public/api/datasets/"+dataset+"/poll-download"))
    raw=download(info["data"]["url"])
rows=[]
for x in csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))):
    if not x["status"].startswith("Existing"):continue
    lat,lon=float(x["latitude_hc"]),float(x["longitude_hc"])
    if not (1.15<lat<1.49 and 103.59<lon<104.1):raise ValueError(x["name"])
    dates=[]
    for k in ["q1_cleaning","q2_cleaning","q3_cleaning","q4_cleaning","other_works_"]:
        a,b=x[k+"startdate"],x[k+"enddate"]
        if a in ("","NA","nil") or b in ("","NA","nil"):continue
        try:
            start,end=[dt.datetime.strptime(v.strip(),"%d/%m/%Y").date().isoformat() for v in (a,b)]
        except ValueError:
            print("Unparsed interval",x["name"],a,b);continue
        if start<=end:dates.append([start,end,"工程" if k.startswith("other") else "清洁"])
    rows.append(dict(name=x["name"],address=x["address_myenv"],lat=lat,lon=lon,closures=sorted(dates)))
if not rows or len(set(x["name"] for x in rows))!=len(rows):raise ValueError("Unexpected directory")
stamp=dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).date().isoformat()
text="// NEA, Dates of Hawker Centres Closure. Singapore Open Data Licence. See singapore/README.md.\nconst sgUpdated="+json.dumps(stamp)+",sgCentres=[\n"+",\n".join(json.dumps(x,ensure_ascii=False) for x in rows)+"\n];\n"
(root/"singapore.js").write_text(text)
print(stamp,len(rows),"centres",sum(len(x["closures"]) for x in rows),"intervals")
