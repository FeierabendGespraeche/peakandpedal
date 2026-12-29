"""Outlines of the Italian regions for MeteoAlarm's codes: python3 scripts/warnregionen.py ne_10m_admin_1_states_provinces.geojson
Borders: Natural Earth (public domain). MeteoAlarm publishes outlines of its own, but without a licence. Format as in laender.json.
"""
import json, sys
from shapely.geometry import shape
from shapely.ops import unary_union
CODE = {'Calabria': 'IT001', 'Trentino-Alto Adige': 'IT002', 'Lombardia': 'IT003', "Valle d'Aosta": 'IT004', 'Piemonte': 'IT005', 'Veneto': 'IT006', 'Liguria': 'IT007', 'Emilia-Romagna': 'IT008', 'Toscana': 'IT009', 'Umbria': 'IT010', 'Marche': 'IT011', 'Lazio': 'IT012', 'Abruzzo': 'IT013', 'Molise': 'IT014', 'Apulia': 'IT015', 'Campania': 'IT016', 'Basilicata': 'IT017', 'Sicily': 'IT018', 'Sardegna': 'IT019', 'Friuli-Venezia Giulia': 'IT020'}
parts = {}
for f in json.load(open(sys.argv[1]))['features']:
    if f['properties']['adm0_a3'] == 'ITA': parts.setdefault(f['properties']['region'], []).append(shape(f['geometry']).buffer(0))
assert set(parts) == set(CODE), set(parts) ^ set(CODE)
out = {}
for name, code in CODE.items():
    g = unary_union(parts[name]).buffer(.002).simplify(.004, preserve_topology=True); rings = []
    for p in (g.geoms if hasattr(g, 'geoms') else [g]):
        if p.area < .0005: continue
        r, px, py = [], 0, 0
        for x, y in ((round(x * 1000), round(y * 1000)) for x, y in p.exterior.coords[:-1]): r += [x - px, y - py]; px, py = x, y
        rings.append(r)
    out[code] = rings
json.dump(dict(sorted(out.items())), open('src/data/warnregionen.json', 'w'), separators=(',', ':'))
print({k: sum(len(r) // 2 for r in v) for k, v in out.items()})
