"""Bake ENJOY's offline world boundaries with Python 3, pyshp 3.2 and Shapely 2.2.

python3 tools/earth-borders.py /path/to/ne_10m_admin_0_countries.shp \
  /path/to/ne_10m_admin_1_states_provinces.shp /path/to/ne_10m_populated_places.json
Natural Earth v5.1.1 administrative polygons and labels; same populated places
as tools/earth-cities.cjs. Public domain: https://naturalearthdata.com/about/terms-of-use/
Input archives: https://naturalearth.s3.amazonaws.com/10m_cultural/{basename}.zip
"""
from collections import defaultdict
from itertools import pairwise, groupby
from math import floor, ceil
from pathlib import Path
import gzip
import json
import sys

import shapefile
from shapely.geometry import LineString, Point, shape
from shapely.strtree import STRtree

# Keep region codes consistent with the city's country/region selector. Natural
# Earth's French overseas departments, Svalbard and Tokelau share an ADM0_A3
# with their parent. Separating them also keeps their viewports local.
regions = dict(GUF='GF', MTQ='MQ', GLP='GP', REU='RE', MYT='YT', NSV='SJ',
               BVT='BV', TKL='TK', CCK='CC', CXR='CX')
country_names = dict(CN=('China', '中国'), TW=('Taiwan', '中国台湾'),
                     US=('United States', '美国'), KR=('South Korea', '韩国'),
                     KP=('North Korea', '朝鲜'), AE=('UAE', '阿联酋'), PGA=('Spratly Islands', '南沙群岛'))
province_names = {'JPN-1860': ('Tokyo Metropolis', '东京都'), 'SGP-4871': ('Central Singapore', '中区'),
                  'SGP-4872': ('South West', '西南区'), 'SGP-4873': ('North West', '西北区'),
                  'SGP-4874': ('North East', '东北区'), 'SGP-4875': ('South East', '东南区')}
alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
precision = 1200


def code(value):
    """Signed varint with five data bits in each URL-safe character."""
    value = -2 * value - 1 if value < 0 else 2 * value
    out = ''
    while value >= 32:
        out += alphabet[32 + (value & 31)]
        value >>= 5
    return out + alphabet[value]


def quantize(point):
    return tuple(round(v * precision) for v in point)


def encode_points(points):
    x = y = 0
    pieces = []
    for a, b in points:
        pieces.extend((code(a - x), code(b - y)))
        x, y = a, b
    return ''.join(pieces)


def bounds(points):
    """Use a continuous longitude interval for the Aleutians, Fiji etc."""
    xs, ys = zip(*points)
    west, east = min(xs), max(xs)
    if east - west > 180 * precision:
        rotated = [x % (360 * precision) for x in xs]
        if max(rotated) - min(rotated) < 180 * precision:
            west, east = min(rotated), max(rotated)
    return (floor(west), floor(min(ys))), (ceil(east), ceil(max(ys)))


def read_cities(path, provinces, parents, shapes):
    """Use the original polygons before simplification. No nearest-province guesses."""
    tree = STRtree(shapes)
    counts = defaultdict(int)
    by_name = defaultdict(set)
    for i, (r, c) in enumerate(zip(provinces, parents)):
        counts[c] += 1
        for n in (r.name, r.name_en, r.woe_name):
            if n:
                by_name[c, n].add(i)
    rows = []
    for f in json.loads(Path(path).read_bytes())['features']:
        p = f['properties']
        a3 = p['ADM0_A3']
        c = {'NIU': 'NU', 'TKL': 'TK', 'KOS': 'XK'}.get(a3, a3 if p['ISO_A2'] == '-99' else p['ISO_A2'])
        assert counts[c], (c, p['NAME'])
        i = None
        # A city centre in Singapore or Hong Kong cannot place a visit in
        # one of that city's districts. Only known store coordinates can.
        if counts[c] > 1 and c not in ('SG', 'HK'):
            hits = [int(j) for j in tree.query(Point(f['geometry']['coordinates']), predicate='intersects')
                    if parents[j] == c]
            if len(hits) == 1:
                i = hits[0]
            else:
                # Generalized coastlines can omit a city on a pier/islet.
                keys = by_name[c, p['ADM1NAME']]
                if len(keys) == 1 and (not hits or keys.intersection(hits)):
                    i = next(iter(keys))
        rows.append((p['NE_ID'], c, i))
    return sorted(rows)


def topology(polygons):
    """Break rings where the adjoining polygon changes. Each common line
    has one shape, one simplification and two opposite signed references."""
    owners, junctions = {}, set()
    for i, rings in enumerate(polygons):
        seen = set()
        for ring in rings:
            for a, b in pairwise(ring):
                if a in seen:
                    junctions.add(a)
                seen.add(a)
                owners[a, b] = i
    lines, refs, cache = [], [], {}
    for i, rings in enumerate(polygons):
        parts = []
        for ring in rings:
            opposite = [owners.get((b, a)) for a, b in pairwise(ring)]
            cuts = [j for j, n in enumerate(opposite) if opposite[j - 1] != n or ring[j] in junctions]
            if not cuts:
                # Enclaves can begin on different vertices in the adjoining
                # polygon. Rotate both traversals to a canonical endpoint.
                cuts = [ring.index(min(ring)) if opposite[0] is not None else 0]
            ring_refs = []
            for start, end in pairwise(cuts + [cuts[0] + len(opposite)]):
                line = ring[start:end+1] if end <= len(opposite) else ring[start:] + ring[1:end-len(opposite)+1]
                j = opposite[start]
                if j is not None and tuple(reversed(line)) in cache:
                    ref = -cache[tuple(reversed(line))]
                else:
                    ref = len(lines) + 1
                    lines.append((i, j, line))
                    if j is not None:
                        cache[tuple(line)] = ref
                ring_refs.append(ref)
            parts.append(ring_refs)
        refs.append(parts)
    return lines, refs


def area(points):
    return sum((a - x) * (y + b) for (a, b), (x, y) in pairwise(points))


def simplify(lines, parents, factor=1):
    points = []
    # Small coasts and dense East Asian regions need extra detail. Preserve
    # tiny standalone islands even if a full simplification would erase them.
    tolerances = dict(SG=.0007, HK=.001, MO=.001, CN=.017, MY=.009, JP=.012,
                      KR=.012, TW=.012, TH=.023, FR=.024, GB=.024, IT=.022,
                      RU=.065, CA=.063, GL=.12, AQ=.15, SJ=.1)
    for i, j, line in lines:
        eps = min(tolerances.get(parents[k], .045) for k in (i, j) if k is not None)
        path = LineString(line)
        if path.length < .55:
            eps = min(eps, path.length * .028)
        while True:
            pts = [p for p, _ in groupby(map(quantize, path.simplify(eps * factor, preserve_topology=True).coords))]
            if line[0] != line[-1]:
                break
            if len(pts) >= 4 or eps <= .0002:
                break
            eps /= 3
        points.append(pts)
    return points


def main(countries_path, provinces_path, cities_path):
    countries = {r.ADM0_A3: r for r in shapefile.Reader(countries_path).iterRecords()}
    reader = shapefile.Reader(provinces_path)
    records = list(reader.iterRecords())
    shapes = [shape(p.__geo_interface__) for p in reader.iterShapes()]
    shapes = [g if g.is_valid else g.buffer(0) for g in shapes]
    parents, names, labels, polygons = [], {}, {}, []
    for r, geom in zip(records, shapes):
        c = regions.get(r.gu_a3, r.iso_a2 if r.iso_a2 != '-1' else r.adm0_a3)
        parents.append(c)
        a = countries[r.adm0_a3]
        if r.gu_a3 in regions:
            names[c], labels[c] = (r.name_en, r.name_zh), (r.longitude, r.latitude)
        else:
            names[c] = country_names.get(c, (a.NAME_EN, a.NAME_ZH))
            labels[c] = (a.LABEL_X, a.LABEL_Y)
        rings = []
        for polygon in (geom.geoms if geom.geom_type == 'MultiPolygon' else [geom]):
            for ring in [polygon.exterior, *polygon.interiors]:
                vertices = [(round(x, 7), round(y, 7)) for x, y in ring.coords]
                rings.append([vertices[0]] + [b for a, b in pairwise(vertices) if a != b])
        polygons.append(rings)
    cities = read_cities(cities_path, records, parents, shapes)
    lines, refs = topology(polygons)
    arcs = simplify(lines, parents)
    # A narrow strip bounded by different neighbours can otherwise fold
    # over itself. Refine only affected rings, always on the shared arc.
    tiny = set()
    for scale in (.5, .2, .08, .02, 0):
        refine = set()
        for parts in refs:
            for part in parts:
                path = [p for n in part for p in (arcs[n-1] if n > 0 else reversed(arcs[-n-1]))]
                if len(path) >= 4 and area(path) and LineString(path).is_simple:
                    continue
                if len(part) == 1 and lines[abs(part[0])-1][1] is None:
                    i = abs(part[0])-1
                    tiny.add(i)
                    arcs[i] = [(x * precision, y * precision) for x, y in lines[i][2]]
                else:
                    refine.update(abs(n)-1 for n in part)
        if not refine:
            break
        assert scale > 0, 'An invalid boundary remained after refinement'
        for i in refine:
            arcs[i] = simplify([lines[i]], parents, scale)[0]
    province_rows, country_rows, city_rows, arc_rows = [], [], [], []
    extent = defaultdict(list)
    for (i, j, _), pts in zip(lines, arcs):
        kind = 0 if j is None else 1 if parents[i] != parents[j] else 2
        if len(arc_rows) in tiny:
            kind = 3
            pts = [(round(x * 100), round(y * 100)) for x, y in pts]
        arc_rows.append(str(kind) + encode_points(pts))
    for i, (r, c, parts) in enumerate(zip(records, parents, refs)):
        en, zh = province_names.get(r.adm1_code, (r.name_en or names[c][0], r.name_zh or names[c][1]))
        # Some small Latvian units have inherited Valmiera’s translations.
        if c == 'LV' and en == 'Valmiera' and not r.name.startswith('Valmiera'):
            en = zh = r.name
        coord = (r.longitude, r.latitude)
        if any(v is None for v in coord) or not shapes[i].covers(Point(coord)):
            coord = shapes[i].representative_point().coords[0]
        points = [p for part in parts for n in part for p in arcs[abs(n)-1]]
        extent[c].extend(points)
        data = encode_points([quantize(coord), *bounds(points)])
        paths = 'A'.join(''.join(map(code, ring)) for ring in parts)
        province_rows.append('|'.join((r.adm1_code, c, en, zh, data + paths)))
    for c in sorted(extent):
        coords = encode_points([quantize(labels[c]), *bounds(extent[c])])
        country_rows.append('|'.join((c, *names[c], coords)))
    codes = sorted(extent)
    last = 0
    for city, c, i in cities:
        city_rows.extend((code(city - last), code(i + 1 if i is not None else -1 - codes.index(c))))
        last = city
    arrays = ['\n'.join(country_rows), '\n'.join(province_rows), ''.join(city_rows), '\n'.join(arc_rows)]
    assert not any(x in s for x in '`$<>\\\r' for s in arrays)
    source = Path(__file__).with_suffix('.js').read_text()
    source = source.replace('/*PRECISION*/1200', str(precision))
    result = source.replace('/*PACKED*/', ',\n'.join('`' + s + '`' for s in arrays))
    out = Path(__file__).resolve().parents[1] / 'V2/earth-borders.js'
    out.write_text(result)
    print(len(codes), 'regions,', len(records), 'divisions,', len(cities), 'cities,',
          len(arcs), 'arcs,', sum(map(len, arcs)), 'points,', len(result.encode()), 'bytes,',
          len(gzip.compress(result.encode())), 'gzip bytes')


if __name__ == '__main__':
    main(*sys.argv[1:])
