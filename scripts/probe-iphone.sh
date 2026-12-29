#!/bin/bash
# Installs the app on a simulated iPhone, grants location, starts it and puts small pictures into the log.
set -eo pipefail
trap 'echo "FEHLER in Zeile $LINENO: $BASH_COMMAND"' ERR
set -E
ID=at.feierabendgespraeche.peakandpedal
DEV=$(xcrun simctl list devices available -j | python3 -c "import json,sys; d=json.load(sys.stdin)['devices']; print(next(x['udid'] for k in sorted(d, reverse=True) if 'iOS' in k for x in d[k] if x['name'].startswith('iPhone')))")
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release -destination "id=$DEV" -derivedDataPath out/sim CODE_SIGNING_ALLOWED=NO build | tail -3
APP=$(find out/sim/Build/Products -name App.app -maxdepth 2 | head -1)
xcrun simctl boot "$DEV" || true; xcrun simctl bootstatus "$DEV" -b >/dev/null
xcrun simctl install "$DEV" "$APP"; xcrun simctl privacy "$DEV" grant location-always "$ID"; xcrun simctl location "$DEV" set 47.3,13.78
# a missing picture is a pity, but no reason to fail: the check is whether the app runs
picture() {
  local P="$PWD/out/$1.png"; rm -f "$P"
  xcrun simctl io "$DEV" screenshot "$P" || xcrun simctl io "$DEV" screenshot --type=png --display=1 "$P" || xcrun simctl io "$DEV" screenshot - > "$P" || true
  if [ -s "$P" ]; then sips -s format jpeg -s formatOptions 50 -Z 780 "$P" --out "out/$1.jpg" >/dev/null && echo "BILD $1 $(base64 -i "out/$1.jpg" | tr -d '\n')"; else echo "Kein Bildschirmfoto für $1"; fi
}
# grep must read to the end: with -q it stops early, and pipefail then reports a crash that never happened
for L in de nb; do
  xcrun simctl launch "$DEV" "$ID" -AppleLanguages "($L)" -AppleLocale "$L"; sleep 25; picture "$L"; sleep 5
  xcrun simctl spawn "$DEV" launchctl list | grep "$ID" >/dev/null || { echo "Die App ist abgestürzt"; exit 1; }
  xcrun simctl terminate "$DEV" "$ID"
done
echo "BESTANDEN: Die App startet auf dem iPhone-Simulator."
