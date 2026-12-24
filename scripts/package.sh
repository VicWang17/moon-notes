#!/usr/bin/env bash
# Run from a clean checkout after npm run build and npm test.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -n "$(git ls-files -- personal)" ]]; then
  echo "Refusing to package tracked personal files" >&2
  exit 1
fi
bundle="build/Moon Notes.app/Contents/Info.plist"
[[ "$(plutil -extract CFBundleIdentifier raw "$bundle")" == "org.moonnotes.open" ]] || {
  echo "Expected the public build" >&2
  exit 1
}
codesign --verify --deep --strict "build/Moon Notes.app"
version=$(plutil -extract CFBundleShortVersionString raw mac/Info.plist)
arch=$(uname -m)
mkdir -p build/packages
cd build
archive="packages/Moon-Notes-$version-macOS-$arch.zip"
bridge="packages/Moon-Notes-Connect-$version.zip"
test ! -e "$archive" && test ! -e "$bridge" || { echo 'Package already exists' >&2; exit 1; }
COPYFILE_DISABLE=1 /usr/bin/zip -X -q -r "$archive" "Moon Notes.app" -x '*/.DS_Store' '*/__pycache__/*'
(cd .. && git archive --format=zip --prefix=Moon-Notes-Connect/ -o "build/$bridge" HEAD connect LICENSE docs/SETUP.md)
cd packages
shasum -a 256 "$(basename "$archive")" "$(basename "$bridge")" > SHA256SUMS
