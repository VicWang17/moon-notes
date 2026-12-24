#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
app="build/Moon Notes.app"
res="$app/Contents/Resources"
mkdir -p "$app/Contents/MacOS" "$res"
bash scripts/font.sh
rm -f "$res/LXGWWenKai-Regular.ttf" "$res/OFL-WenKai.txt"
cp build/{LXGWNeoZhiSong,ZhuqueFangsong-Regular}.ttf docs/{IPA-ZhiSong.md,OFL-Zhuque.txt,Fonts.md} "$res/"
node --check app/app.js
node scripts/web.cjs
node scripts/icon.cjs
iconutil -c icns build/Moon.iconset -o "$res/Moon.icns"
export MACOSX_DEPLOYMENT_TARGET=14.0
compile() {
  xcrun swiftc -swift-version 5 -O -file-prefix-map "$PWD"=. -framework Cocoa -framework WebKit "$1" -o "$2"
}
compile mac/main.swift "$app/Contents/MacOS/MoonNotes"
compile mac/checksvg.swift "$res/checksvg"
compile mac/press.swift "$res/press"
cp build/index.html engine/moon.py engine/recap_due.py connect/capture.py "$res/"
cp mac/Info.plist "$app/Contents/"
cp LICENSE "$res/LICENSE"
cp node_modules/lucide/LICENSE "$res/LICENSE-lucide"
cp docs/LICENSE-markdown "$res/"
codesign --force --sign - "$app"
codesign --verify --deep --strict "$app"
echo "Built $app"
