#!/bin/bash
# Installs the app on a simulated iPhone, grants location, starts it and puts small pictures into the log.
set -eo pipefail
ID=at.feierabendgespraeche.peakandpedal
DEV=$(xcrun simctl list devices available -j | python3 -c "import json,sys; d=json.load(sys.stdin)['devices']; print(next(x['udid'] for k in sorted(d, reverse=True) if 'iOS' in k for x in d[k] if x['name'].startswith('iPhone')))")
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release -destination "id=$DEV" -derivedDataPath out/sim CODE_SIGNING_ALLOWED=NO build | tail -3
APP=$(find out/sim/Build/Products -name App.app -maxdepth 2 | head -1)
xcrun simctl boot "$DEV" || true; xcrun simctl bootstatus "$DEV" -b >/dev/null
xcrun simctl install "$DEV" "$APP"; xcrun simctl privacy "$DEV" grant location-always "$ID"; xcrun simctl location "$DEV" set 47.3,13.78
picture() { xcrun simctl io "$DEV" screenshot -t png out/$1.png >/dev/null 2>&1; sips -s format jpeg -s formatOptions 50 -Z 780 out/$1.png --out out/$1.jpg >/dev/null; echo "BILD $1 $(base64 -i out/$1.jpg | tr -d '\n')"; }
for L in de tr; do
  xcrun simctl launch "$DEV" "$ID" -AppleLanguages "($L)" -AppleLocale "$L"; sleep 25; picture "$L"
  xcrun simctl spawn "$DEV" launchctl list | grep -q "$ID" || { echo "Die App ist abgestürzt"; exit 1; }
  xcrun simctl terminate "$DEV" "$ID"
done
echo "BESTANDEN: Die App startet auf dem iPhone-Simulator."
