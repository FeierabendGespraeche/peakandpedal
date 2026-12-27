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
        for t, b in nodes():
            if (t == text) if exact else (text in t): return list(map(int, re.findall(r'\d+', b)))
        time.sleep(1.5)
    return None
def tap(text, wait=40, exact=True):
    b = find(text, wait, exact)
    if not b: fail(f'"{text}" ist nicht zu sehen')
    sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); print('getippt:', text, flush=True); time.sleep(1.5)
def picture(name):
    """Small picture in the log, so a run can be judged without downloads."""
    raw = adb('exec-out', 'screencap', '-p', out=False)
    try:
        from PIL import Image
        im = Image.open(io.BytesIO(raw)).convert('RGB'); im.thumbnail((360, 800)); o = io.BytesIO(); im.save(o, 'JPEG', quality=55); print(f'BILD {name} {base64.b64encode(o.getvalue()).decode()}', flush=True)
    except Exception as e: print('kein Bild:', e)
def crashes(): return [l for l in adb('logcat', '-d', '-v', 'brief').splitlines() if re.search(r'FATAL EXCEPTION|Uncaught|ANR in at\.feier', l)]
def fail(m): picture('fehler'); print('\n'.join(t for t, _ in nodes() if t)); print('\n'.join(adb('logcat', '-d', '-t', '300').splitlines()[-80:])); sys.exit(f'FEHLER: {m}')

subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', '--break-system-packages', 'pillow'])
print(adb('install', '-g', sys.argv[1])); sh('settings put secure location_mode 3'); adb('emu', 'geo', 'fix', '13.7800', '47.3000', '1000'); adb('logcat', '-c')
sh(f'am start -W -n {ID}/.MainActivity')
tap(T['on.next'], 90); tap(T['on.next']); picture('start'); tap(T['on.go'])
if not find(T['map.search'], 60, False): fail('Die Karte öffnet sich nicht')
time.sleep(12); picture('karte')
tap(T['tab.go']); time.sleep(2); tap(T['go.start'])
for _ in range(3):
    for p in ('While using the app', 'Allow'):
        b = find(p, 2)
        if b: sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); time.sleep(1)
if not find(T['rec.sos'], 40): fail('Die Aufzeichnung startet nicht')
walk = lambda a, b: [(adb('emu', 'geo', 'fix', '13.7800', f'{47.3 + i * 4e-5:.6f}', '1000'), time.sleep(2)) for i in range(a, b)]
walk(0, 8); print('Bildschirm aus'); sh('input keyevent 223'); time.sleep(1); print(re.findall(r'mWakefulness=\w+', sh('dumpsys power'))); walk(8, 48); sh('input keyevent 224'); sh('wm dismiss-keyguard'); sh('input keyevent 82'); time.sleep(4); picture('unterwegs')
seen = [t for t, _ in nodes() if t]; print(seen); m = [float(x) for t in seen for x in re.findall(r'^(\d{2,3})\s*m?$', t)]
note = sh('dumpsys notification --noredact'); print('Benachrichtigung sichtbar:', ID in note)
if not any(100 <= x <= 260 for x in m): fail(f'Mit gesperrtem Bildschirm wurden keine 190 m aufgezeichnet: {m}')
bad = crashes(); print('\n'.join(bad))
if any('FATAL' in x or 'ANR' in x for x in bad): fail('Die App ist abgestürzt')
print('BESTANDEN: Die App startet, zeigt die Karte und zeichnet mit gesperrtem Bildschirm auf.')
