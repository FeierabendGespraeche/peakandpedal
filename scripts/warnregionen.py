"""Outlines of the warning regions for MeteoAlarm's codes, one file per country in src/data/warn/. Run where the internet is open:
  pip install shapely pyshp pyproj && python3 scripts/warnregionen.py [IT FR …]
MeteoAlarm publishes outlines of its own, but its terms do not allow passing them on. They serve here only to find out which districts a code
stands for and to measure the result; every outline that is written comes from a free source:
  Natural Earth (public domain): IT FR BE HU HR RS IE PT ME BA DK    ČÚZK RÚIAN (CC BY 4.0): CZ    Statistics Finland (CC BY 4.0): FI
  AEMET (use allowed, name AEMET as the author): ES                  OpenStreetMap (ODbL): SK PL
"""
import csv, io, json, os, sys, tempfile, time, urllib.parse, urllib.request, zipfile
from shapely.geometry import shape, LineString
from shapely.ops import unary_union, polygonize, linemerge
from shapely.strtree import STRtree
UA = {'User-Agent': 'PeakAndPedal/1.0 (+https://github.com/FeierabendGespraeche/peakandpedal)'}
def get(u, data=None):
    for k in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u, data=data, headers=UA), timeout=300).read()
        except Exception as e: err = e; time.sleep(20 * (k + 1))
    raise err
DOC = 'https://gitlab.com/meteoalarm-pm-group/documents/-/raw/master/MeteoAlarm_Geocodes'
NE = {'IT': ['ITA'], 'FR': ['FRA'], 'BE': ['BEL'], 'HU': ['HUN'], 'HR': ['HRV'], 'RS': ['SRB', 'KOS'], 'IE': ['IRL'], 'PT': ['PRT'], 'ME': ['MNE'], 'BA': ['BIH'], 'DK': ['DNK']}
ALL = [*NE, 'CZ', 'FI', 'ES', 'SK', 'PL']; want = sys.argv[1:] or ALL
official = json.loads(get(DOC + '_2026_11_13.json'))['features']
alias = list(csv.DictReader(io.StringIO(get(DOC + '-Aliases_2026_11_13.csv').decode('utf-8-sig'))))
ne = json.loads(get('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson'))['features'] if any(c in NE for c in want) else []
def pieces(g): return list(g.geoms) if hasattr(g, 'geoms') else [g]
def units(c):
    if c in NE: return [p for f in ne if f['properties']['adm0_a3'] in NE[c] for p in pieces(shape(f['geometry']).buffer(0))]
    if c == 'CZ':
        out = []
        for layer, where in ((14, '1=1'), (17, "nazev like '%Praha%'")):
            q = urllib.parse.urlencode({'where': where, 'outFields': 'nazev', 'outSR': 4326, 'maxAllowableOffset': .002, 'geometryPrecision': 4, 'f': 'geojson'}); out += [shape(f['geometry']).buffer(0) for f in json.loads(get(f'https://ags.cuzk.gov.cz/arcgis/rest/services/RUIAN/MapServer/{layer}/query?{q}'))['features']]
        return out
    if c == 'FI': return [shape(f['geometry']).buffer(0) for f in json.loads(get('https://geo.stat.fi/geoserver/tilastointialueet/wfs?service=WFS&request=GetFeature&version=2.0.0&typeNames=tilastointialueet:kunta4500k_2026&outputFormat=application/json&srsName=EPSG:4326'))['features']]
    if c == 'ES':
        import shapefile, pyproj; from shapely.ops import transform; deg = pyproj.Transformer.from_crs(32630, 4326, always_xy=True).transform
        d = tempfile.mkdtemp(); zipfile.ZipFile(io.BytesIO(get('https://www.aemet.es/documentos/es/eltiempo/prediccion/avisos/plan_meteoalerta/AEMET-meteoalerta-delimitacion-zonas.zip'))).extractall(d); out = []
        for root, _, files in os.walk(d):
            for f in files:
                if f.lower().endswith('.shp'): out += [transform(deg, shape(x.__geo_interface__).simplify(150)).buffer(0) for x in shapefile.Reader(os.path.join(root, f), encoding='latin-1').shapes()]
        return out
    level, iso = {'SK': (8, 'SK'), 'PL': (6, 'PL')}[c]
    town = 'rel(area.a)[boundary=administrative][name~"^(Bratislava|Košice)$"];' if c == 'SK' else '' # these two are split into districts of their own
    q = f'[out:json][timeout:280];area["ISO3166-1"="{iso}"][admin_level=2]->.a;(rel(area.a)[boundary=administrative][admin_level={level}];{town});out geom;'
    out = []
    for r in json.loads(get('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': q}).encode()))['elements']:
        ways = [LineString([(p['lon'], p['lat']) for p in m['geometry']]) for m in r.get('members', []) if m['type'] == 'way' and m.get('role') in ('outer', '') and len(m.get('geometry', [])) > 1]
        if ways: out.append(unary_union(list(polygonize(linemerge(ways)))).simplify(.001).buffer(0))
    return out
os.makedirs('src/data/warn', exist_ok=True)
for c in want:
    U = [u for u in units(c) if not u.is_empty and u.area > 1e-5]; tree = STRtree(U); out, bad, worst = {}, [], 1
    for f in official:
        code = f['properties']['code']
        if not code.startswith(c): continue
        # rather a district too many than one too few: where the free districts are coarser than the warning regions, a place gets the warnings of both, each with its name
        o = shape(f['geometry']).buffer(0); near = [(U[i], U[i].intersection(o).area) for i in tree.query(o)]
        mine = [u for u, x in near if x > {'FI': .5, 'DK': .1, 'RS': .1, 'BA': .1, 'ME': .1}.get(c, .2) * u.area] or [u for u, x in near if x > .5 * o.area]
        g = unary_union(mine) if mine else None; cover = g.intersection(o).area / o.area if g else 0; extra = g.difference(o).area / o.area if g else 0
        if not g or cover < .3: bad.append(f"{code} {f['properties']['name']} {cover:.2f}"); continue
        if cover < .9 or extra > .25: bad.append(f"({code} {f['properties']['name']} {cover:.2f} +{extra:.2f})")
        worst = min(worst, cover); rings = []
        for p in pieces(g.buffer(.002).simplify(.004, preserve_topology=True)):
            if p.area < .0003 and len(rings): continue
            r, px, py = [], 0, 0
            for x, y in ((round(x * 1000), round(y * 1000)) for x, y in p.exterior.coords[:-1]):
                if r and (x, y) == (px, py): continue
                r += [x - px, y - py]; px, py = x, y
            if len(r) >= 6: rings.append(r)
        out[code] = rings
    a = {x['ALIAS_CODE']: x['CODE'] for x in alias if x['CODE'] in out and x['ALIAS_TYPE'] in ('NUTS2', 'NUTS3', 'FIPS') and c in ('FR', 'BE', 'HU', 'HR', 'IE')} # elsewhere one alias covers several regions
    s = json.dumps({'r': dict(sorted(out.items())), 'a': a}, separators=(',', ':')); open(f'src/data/warn/{c.lower()}.json', 'w').write(s)
    print(f'{c}: {len(U)} Bezirke, {len(out)} Regionen, {len(a)} Zweitcodes, {len(s) // 1024} KB, schlechteste Deckung {worst:.2f}; ohne oder ungenau: {"; ".join(bad)}', flush=True)
