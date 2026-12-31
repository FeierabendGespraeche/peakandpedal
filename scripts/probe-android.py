"""Uses the finished app on an Android emulator: welcome, map, start a tour, lock the screen, walk, unlock, read the distance."""
import base64, io, re, subprocess, sys, time
import xml.etree.ElementTree as ET
ID = 'at.feierabendgespraeche.peakandpedal'
def adb(*a, out=True): r = subprocess.run(['adb', *a], capture_output=True, timeout=120); return r.stdout.decode('utf8', 'replace') if out else r.stdout
def sh(c): return adb('shell', c)
T = {a or b: c.replace("\\'", "'") for a, b, c in re.findall(r"(?:'([\w.]+)'|\b(\w+)): '((?:[^'\\]|\\.)*)'", open('src/i18n/en.ts', encoding='utf8').read())}
def nodes():
    for _ in range(4):
        sh('uiautomator dump /sdcard/u.xml'); x = sh('cat /sdcard/u.xml')
        try: return [((n.get('text') or n.get('content-desc') or '').strip(), n.get('bounds')) for n in ET.fromstring(x[x.index('<?xml'):]).iter('node')]
        except Exception: time.sleep(2)
    return []
def find(text, wait=40, exact=True):
    end = time.time() + wait
    while time.time() < end:
        seen = nodes()
        # a slow emulator reports its own launcher as stuck: that is not our app
        for t, b in seen:
            if t == 'Wait' and any("isn't responding" in x and 'Peak' not in x for x, _ in seen): q = list(map(int, re.findall(r'\d+', b))); sh(f'input tap {(q[0]+q[2])//2} {(q[1]+q[3])//2}'); time.sleep(3)
        for t, b in seen:
            if t.startswith(text) if exact == 'start' else (t == text) if exact else (text in t): return list(map(int, re.findall(r'\d+', b)))
        time.sleep(1.5)
    return None
def tap(text, wait=40, exact=True):
    b = find(text, wait, exact)
    if not b: fail(f'"{text}" ist nicht zu sehen')
    sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); print('getippt:', text, flush=True); time.sleep(1.5)
def tab(name):
    """A tab at the bottom. The map itself is called "Map" too, and it is as large as the screen."""
    end = time.time() + 40
    while time.time() < end:
        for t, b in nodes():
            q = list(map(int, re.findall(r'\d+', b)))
            if t == name and q[1] > 2 * (q[3] - q[1]) and q[1] > 1500: sh(f'input tap {(q[0]+q[2])//2} {(q[1]+q[3])//2}'); print('Reiter:', name, flush=True); time.sleep(2); return
        time.sleep(1.5)
    fail(f'Reiter "{name}" ist nicht zu sehen')
def picture(name):
    """Small picture in the log, so a run can be judged without downloads."""
    raw = adb('exec-out', 'screencap', '-p', out=False)
    try:
        from PIL import Image
        im = Image.open(io.BytesIO(raw)).convert('RGB'); im.thumbnail((360, 800)); o = io.BytesIO(); im.save(o, 'JPEG', quality=55); print(f'BILD {name} {base64.b64encode(o.getvalue()).decode()}', flush=True)
    except Exception as e: print('kein Bild:', e)
def crashes():
    """Only our own app counts: the test tool of Android crashes now and then too."""
    return [l for l in adb('logcat', '-d', '-v', 'brief').splitlines() if re.search(r'AndroidRuntime.*Process: at\.feier|Capacitor/Console.*Uncaught|ANR in at\.feier', l)]
def fail(m): picture('fehler'); print('\n'.join(t for t, _ in nodes() if t)); print('\n'.join(adb('logcat', '-d', '-t', '300').splitlines()[-80:])); sys.exit(f'FEHLER: {m}')

sh('settings put global hide_error_dialogs 1'); sh('settings put system screen_off_timeout 1800000')
adb('uninstall', ID); print(adb('install', '-g', sys.argv[1])); sh('settings put secure location_mode 3'); adb('emu', 'geo', 'fix', '13.7800', '47.3000', '1000'); time.sleep(20); sh('input keyevent 3'); adb('logcat', '-c')
sh(f'am start -W -n {ID}/.MainActivity')
tap(T['on.next'], 90); tap(T['on.next']); picture('start'); tap(T['on.go'])
if not find(T['map.search'], 60, False): fail('Die Karte öffnet sich nicht')
time.sleep(12); picture('karte')
# pictures of places: search, open the card, wait for the line that names the photographer
def photo_of(query, hit):
    b = find(T['map.search'], 20, False)
    if not b: return None
    sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); time.sleep(2); sh(f"input text '{query}'"); 'mInputShown=true' in adb('shell', 'dumpsys', 'input_method') and sh('input keyevent 111'); time.sleep(6) # without a keyboard, Escape would mean Back and leave the app
    b = find(hit, 25, 'start')
    if not b: print('nicht gefunden:', query); picture('suche'); sh('input keyevent 4'); return None
    sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); time.sleep(20); picture('kaertchen'); b = find(hit, 20, 'start')
    if not b: return None
    sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); by = tuple(T[k].split('{')[0].strip() for k in ('photo.by', 'photo.street', 'photo.here', 'photo.sceneLong', 'photo.artLong')); end = time.time() + 60; line = None
    while time.time() < end and not line: line = next((t for t, _ in nodes() if t.startswith(by)), None); time.sleep(1)
    time.sleep(2); picture('ort'); print('Bild zu', query, ':', line or 'KEINS', flush=True)
    if not line: print('\n'.join(l for l in adb('logcat', '-d', '-t', '600').splitlines() if re.search(r'chromium|Capacitor|wikimedia|panoramax', l))[-6000:])
    sh('input keyevent 4'); time.sleep(2); return line
seen = [photo_of('Gollingh', 'Gollinghütte'), photo_of('Greifenb', 'Greifenberg'), photo_of('Fiakerw%sFilzmoos', 'Fiakerwirt'), photo_of('Schladming%sApotheke%sEdel', 'Edelweiss'), photo_of('Schladming%sWehrhofalm%sPark', 'Wehrhofalm'), photo_of('Steinkarzin', 'Steinkarzinken'), photo_of('Klaffertu', 'Klafferturm')]; print('BILDER AUF ANDROID:', sum(bool(x) for x in seen), 'von', len(seen))
# route ideas in planning: at least one with length, and its map picture
tap(T['tab.plan']); time.sleep(2); w, h = map(int, re.findall(r'(\d+)x(\d+)', sh('wm size'))[-1]); t0 = time.time(); ideas = []
edge = int(w * .02) # at the edge nothing gets moved but the page: no slider, and not the title, which makes the sheet fill the screen
sh(f'input swipe {edge} {int(h*.75)} {edge} {int(h*.36)} 400')
while time.time() - t0 < 90 and not ideas: ideas = [t for t, _ in nodes() if re.search(r'\d\s?(mi|km)\b.*\d:\d\d', t)]; time.sleep(1)
print('VORSCHLAEGE AUF ANDROID:', len(ideas), f'nach {time.time() - t0:.0f} s', ideas[:6], flush=True); time.sleep(15); sh(f'input swipe {edge} {int(h*.75)} {edge} {int(h*.45)} 600'); time.sleep(3); picture('vorschlaege')
# the first idea becomes the route: how much room it needs, how much is free (asked from Android itself), and then it is saved
def offline():
    # one whose lower half is really on the screen: the list goes on above and below
    b = next((x for x in (list(map(int, re.findall(r'\d+', q))) for t, q in nodes() if re.search(r'\d\s?(mi|km)\b.*\d:\d\d', t)) if x[3] - x[1] > h * .1 and h * .58 < (x[1] + x[3]) / 2 < h * .84), None)
    if not b: return print('OFFLINE AUF ANDROID: kein Vorschlag zum Antippen')
    sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); time.sleep(12); picture('route'); r = None
    # the sheet over the whole screen, and the back key that brings the map and the tab bar back
    q = find(T['sheet.full'], 5)
    if q: sh(f'input tap {(q[0]+q[2])//2} {(q[1]+q[3])//2}'); time.sleep(2); picture('vollbild'); gone = not find(T['tab.plan'], 2); sh('input keyevent 4'); time.sleep(2); print('VOLLBILD AUF ANDROID:', 'Leiste weg' if gone else 'LEISTE NOCH DA', ', zurück:', 'Planen' if find(T['tab.plan'], 3) else 'NICHT GEFUNDEN', flush=True)
    for _ in range(9):
        r = find(T['plan.offline'], 2)
        if r and r[3] - r[1] > 60 and r[3] < h * .8: break
        sh(f'input swipe {w//2} {int(h*.72)} {w//2} {int(h*.3)} 350'); time.sleep(1.5)
    if not r: picture('kein-offline'); return print('OFFLINE AUF ANDROID: Schaltfläche nicht gefunden')
    sh(f'input tap {(r[0]+r[2])//2} {(r[1]+r[3])//2}'); find(T['off.free'], 30); time.sleep(12); picture('offline'); seen = [t for t, _ in nodes() if t]; i = seen.index(T['off.free']) if T['off.free'] in seen else -1
    print('FREIER SPEICHER AUF ANDROID:', seen[max(0, i - 3):i] if i >= 0 else 'NICHT GEFUNDEN', flush=True); r = None
    for _ in range(6):
        r = find(T['save'], 2); q = find(T['off.photos'], 2, 'start')
        if r and r[3] - r[1] > 60 and r[3] < h * .95 and q and q[1] > h * .1: sh(f'input tap {(q[0]+q[2])//2} {(q[1]+q[3])//2}'); time.sleep(1.5); picture('mit-fotos'); break
        sh(f'input swipe {w//2} {int(h*.75)} {w//2} {int(h*.3)} 350'); time.sleep(1.5)
    if not r: return print('OFFLINE AUF ANDROID: Speichern nicht gefunden')
    sh(f'input tap {(r[0]+r[2])//2} {(r[1]+r[3])//2}'); end = time.time() + 150; line = None
    while time.time() < end and not line: line = next((t for t, _ in nodes() if t.startswith(T['off.map']) and 'B' in t), None); time.sleep(2)
    picture('gespeichert'); print('OFFLINE AUF ANDROID:', line or 'NICHT FERTIG', flush=True); sh('input keyevent 4'); time.sleep(2)
offline()
if 'bilder' in sys.argv: sys.exit(0)
tab(T['tab.map']); tab(T['tab.go']); tap(T['go.start'])
for _ in range(3):
    for p in ('While using the app', 'Allow'):
        b = find(p, 2)
        if b: sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); time.sleep(1)
if not find(T['rec.sos'], 40): fail('Die Aufzeichnung startet nicht')
walk = lambda a, b: [(adb('emu', 'geo', 'fix', '13.7800', f'{47.3 + i * 4e-5:.6f}', '1000'), time.sleep(2)) for i in range(a, b)]
walk(0, 8); print('Bildschirm aus'); sh('input keyevent 223'); time.sleep(1); print(re.findall(r'mWakefulness=\w+', sh('dumpsys power'))); walk(8, 48); sh('input keyevent 224'); sh('wm dismiss-keyguard'); sh('input keyevent 82'); time.sleep(4); picture('unterwegs')
seen = [t for t, _ in nodes() if t]; print(seen); m = [float(x) * (.3048 if u == 'ft' else 1) for t in seen for x, u in re.findall(r'^(\d{2,4})\s*(m|ft)$', t)]
note = sh('dumpsys notification --noredact'); print('Benachrichtigung sichtbar:', ID in note)
if not any(100 <= x <= 260 for x in m): fail(f'Mit gesperrtem Bildschirm wurden keine 190 m aufgezeichnet: {m}')
bad = crashes(); print('\n'.join(bad))
if any('Process:' in x or 'ANR' in x for x in bad): fail('Die App ist abgestürzt')
print('BESTANDEN: Die App startet, zeigt die Karte und zeichnet mit gesperrtem Bildschirm auf.')
