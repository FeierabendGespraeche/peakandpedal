"""Adds country outlines to src/data/laender.json: python3 scripts/laender-nord.py ne_10m_admin_0_countries.geojson
Borders: Natural Earth (public domain). Coasts get a belt of water, so that fjords, ferries and small islands belong to their country and the file stays small.
"""
import json, sys, math
from shapely.geometry import shape, box
from shapely.affinity import scale
from shapely.ops import unary_union
ne = json.load(open(sys.argv[1])); F = 'src/data/laender.json'; out = json.load(open(F))
raw = {}
for f in ne['features']: raw[f['properties']['ADM0_A3']] = shape(f['geometry']).buffer(0)
WANT = {'NO': ['NOR'], 'SE': ['SWE'], 'FI': ['FIN', 'ALD'], 'DK': ['DNK'], 'GB': ['GBR'], 'IE': ['IRL']}
AREA = box(-11.5, 49, 32.5, 71.6) # Europe without Svalbard and Jan Mayen
for c, parts in WANT.items():
    g = unary_union([raw[p] for p in parts]).intersection(AREA); k = math.cos(math.radians(g.centroid.y))
    belt = scale(scale(g, k, 1, origin=(0, 0)).buffer(.045, quad_segs=2), 1 / k, 1, origin=(0, 0)) # about 5 km
    others = unary_union([v for a, v in raw.items() if a not in parts and v.intersects(belt)])
    g = belt.difference(others).buffer(0).simplify(.006, preserve_topology=True); rings = []
    for p in (g.geoms if hasattr(g, 'geoms') else [g]):
        if p.area < .004: continue
        pts = [(round(x * 1000), round(y * 1000)) for x, y in p.exterior.coords[:-1]]; r = []; px = py = 0
        for i, (x, y) in enumerate(pts):
            if i and (x, y) == (px, py): continue
            r += [x - px, y - py] if i else [x, y]; px, py = x, y
        rings.append(r)
    out[c] = rings; print(c, len(rings), sum(len(r) // 2 for r in rings))
json.dump(out, open(F, 'w'), separators=(',', ':'))
