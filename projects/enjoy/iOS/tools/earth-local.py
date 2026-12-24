"""Generate offline planning areas / prefectures. See EARTH-LOCAL.md for inputs.
Use Python 3.11+, Shapely 2.2+ (GEOS 3.14+). Nothing is fetched at run time.
"""
import gzip
import hashlib
import json
import sqlite3
import sys
from collections import defaultdict
from pathlib import Path

import shapely as geo
from shapely.geometry import shape
from shapely.ops import polylabel

SG_NAMES = {
    'CR':'中区', 'ER':'东区', 'NR':'北区', 'NER':'东北区', 'WR':'西区',
    'BD':'勿洛', 'BL':'文礼', 'BK':'武吉巴督', 'BM':'红山', 'BP':'武吉班让', 'BT':'武吉知马',
    'CC':'中央集水区', 'CH':'樟宜', 'CK':'蔡厝港', 'CL':'金文泰', 'HG':'后港', 'JE':'裕廊东',
    'JW':'裕廊西', 'PR':'巴西立', 'PN':'先驱', 'PG':'榜鹅', 'QT':'女皇镇', 'SL':'实里达',
    'SB':'三巴旺', 'SE':'盛港', 'SG':'实龙岗', 'KL':'加冷', 'LK':'林厝港', 'NE':'东北群岛',
    'NV':'诺维娜', 'SM':'新邦', 'SI':'南部群岛', 'SK':'双溪加株', 'TP':'大巴窑', 'TS':'大士',
    'WI':'西部群岛', 'WC':'西部集水区', 'WD':'兀兰', 'RV':'河谷', 'RC':'梧槽', 'SR':'新加坡河',
    'SV':'海峡景', 'CB':'樟宜湾', 'MP':'马林百列', 'DT':'市中心', 'ME':'滨海东', 'MS':'滨海南',
    'MU':'博物馆区', 'NT':'纽顿', 'OR':'乌节', 'OT':'欧南', 'TM':'淡滨尼', 'TN':'东陵',
    'TH':'登加', 'MD':'万礼', 'BS':'碧山', 'AM':'宏茂桥', 'GL':'芽笼', 'PL':'巴耶利峇', 'YS':'义顺',
}
EN = {
    'Neimenggu':'Inner Mongolia', 'Taiwansheng':'Taiwan', 'HongKong':'Hong Kong',
    'Xian':"Xi’an", 'Haerbin':'Harbin', 'Huhehaote':'Hohhot', 'Wulumuqi':'Ürümqi',
    'Kashi':'Kashgar', 'Lasa':'Lhasa', 'Eerduosi':'Ordos',
    'Puer':'Pu’er', 'Qiqihaer':'Qiqihar', 'Xishuangbannadaizu':'Xishuangbanna',
    'Dalibaizu':'Dali', 'Yanan':'Yan’an', 'Taian':'Tai’an', 'Dingan':'Ding’an',
    'Maanshan':'Ma’anshan', 'Huaian':'Huai’an', 'Jian':'Ji’an', 'Guangan':'Guang’an',
}


def singapore(path):
    for feature in json.loads(path.read_bytes())['features']:
        p = feature['properties']
        city, region = p['PLN_AREA_C'], p['REGION_C']
        yield (city, SG_NAMES[city], p['PLN_AREA_N'].title()), (
            region, SG_NAMES[region], p['REGION_N'].title()), shape(feature['geometry'])


def china(path):
    query = ('SELECT 区划码,地名,ENG_NAME,省级码,省级,NAME_1,geom '
             'FROM T2026_prefecture ORDER BY 区划码')
    with sqlite3.connect(path.resolve().as_uri()+'?mode=ro', uri=True) as db:
        for code, zh, en, province, name, eng, blob in db.execute(query):
            # This GeoPackage has a little-endian header and 2D envelope.
            assert blob[:8] == bytes.fromhex('47500003E6100000')
            yield (code, zh, EN.get(en, en)), (
                province[:2], name, EN.get(eng, eng)), geo.from_wkb(blob[40:])


def layers(features, scale, tolerance):
    # Repair invalid source rings, then simplify *shared* borders together.
    # Derive the parent from its children so outlines match at either depth.
    names, parents, geometries = zip(*features)
    raw = geo.set_precision(geo.buffer(geometries, 0), 1 / scale)
    shapes = geo.coverage_simplify(geo.coverage_clean(raw), tolerance)
    assert geo.coverage_is_valid(shapes) and geo.is_valid(shapes).all()
    groups = defaultdict(list)
    for name, parent, geometry in zip(names, parents, shapes):
        groups[parent].append(geometry)
        yield name, parent[0], geometry
    for parent, parts in groups.items():
        yield parent, '', geo.coverage_union_all(parts)


ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'


def encode(num):
    num = num * 2 if num >= 0 else -num * 2 - 1
    out = ''
    while num >= 32:
        out += ABC[32 + (num & 31)]
        num >>= 5
    return out + ABC[num]


def encode_arc(points):
    x = y = 0
    out = [encode(len(points))]
    for u, v in points:
        out.extend((encode(u - x), encode(v - y)))
        x, y = u, v
    return ''.join(out)


def pack(features, scale, tolerance):
    records = []
    neighbours = defaultdict(set)
    for name, region, shape in layers(features, scale, tolerance):
        rings = []
        for poly in geo.get_parts(shape):
            for ring in geo.get_rings(poly):
                # Coverage repair can insert sub-grid vertices at the coast.
                points = []
                for x, y in ring.coords[:-1]:
                    vertex = round(x * scale), round(y * scale)
                    if not points or vertex != points[-1]:
                        points.append(vertex)
                if points[-1] == points[0]:
                    points.pop()
                if len(set(points)) < 3:
                    continue
                for i, vertex in enumerate(points):
                    neighbours[vertex].add(points[i-1])
                    neighbours[points[i-1]].add(vertex)
                rings.append(points)
        label = polylabel(max(geo.get_parts(shape), key=lambda g: g.area), tolerance / 4)
        records.append(([*name, region, round(label.x * scale), round(label.y * scale)], rings))

    # Split rings at junctions. Adjacent polygons reuse either direction of
    # each arc, and parent boundaries reference exactly the same coordinates.
    indices, arcs, rows = {}, [], []
    for fields, rings in records:
        paths = [encode(len(rings))]
        for ring in rings:
            cuts = [i for i, point in enumerate(ring) if len(neighbours[point]) != 2]
            if not cuts:
                cuts = [ring.index(min(ring))]
            paths.append(encode(len(cuts)))
            for i, start in enumerate(cuts):
                end = cuts[(i+1) % len(cuts)]
                arc = tuple(ring[start:end+1] if start < end else ring[start:]+ring[:end+1])
                if arc not in indices:
                    indices[arc] = len(arcs)
                    indices[arc[::-1]] = ~len(arcs)
                    arcs.append(encode_arc(arc))
                paths.append(encode(indices[arc]))
        rows.append('|'.join(map(str, fields+[''.join(paths)])))
    return [scale, ''.join(arcs), '\n'.join(rows)]


def build(sg, cn):
    args = {'SG': pack(singapore(sg), 100000, .00010), 'CN': pack(china(cn), 1000, .012)}
    for code, (_, arcs, rows) in args.items():
        print(code, len(rows.splitlines()), 'rows,', len(arcs), 'arc chars')
    template = Path(__file__).with_suffix('.js').read_text(encoding='utf-8')
    values = json.dumps(args, ensure_ascii=False, separators=(',', ':'))
    assert '<' not in values and '>' not in values
    data = ('// Generated by tools/earth-local.py. See EARTH-LOCAL.md for sources.\n'
            + ''.join('// SHA256 ' + hashlib.sha256(p.read_bytes()).hexdigest() + '\n' for p in (sg,cn))
            + template.replace('/*PACKED*/', values)).encode()
    output = Path(__file__).resolve().parents[1] / 'V2' / 'earth-local.js'
    output.write_bytes(data)
    print(output, len(data), 'bytes,', len(gzip.compress(data)), 'gzip bytes')


if __name__ == '__main__':
    build(*(Path(arg) for arg in sys.argv[1:]))
