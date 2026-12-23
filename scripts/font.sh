#!/usr/bin/env bash
# Use the unmodified release files. Cache only verified downloads.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build
temp=$(mktemp -d build/fonts.XXXXXX)
trap 'rm -rf "$temp"' EXIT
check_font() {
  echo "$1  $2" | shasum -a 256 -c -
}
fetch_font() {
  local file=$1 sha=$2 url=$3
  if [[ ! -f "build/$file" ]]; then
    curl --fail --location --retry 2 --silent --show-error "$url" -o "$temp/download"
    if [[ "$url" == *.zip ]]; then
      check_font "$4" "$temp/download"
      unzip -p "$temp/download" "$file" > "$temp/$file"
    else
      mv "$temp/download" "$temp/$file"
    fi
    check_font "$sha" "$temp/$file"
    mv "$temp/$file" "build/$file"
  else
    check_font "$sha" "build/$file"
  fi
}
fetch_font LXGWNeoZhiSong.ttf \
  fd5856f9e43513ab1ed6e50abd057b37b50f15faae1ff292c028049f168cb44f \
  https://github.com/lxgw/LxgwNeoZhiSong/releases/download/v1.071/LXGWNeoZhiSong.ttf
fetch_font ZhuqueFangsong-Regular.ttf \
  558c62730844fe54ba220146ed62f859d4e2880188d92d985f8921c6e3743bc4 \
  https://github.com/TrionesType/zhuque/releases/download/v0.212/ZhuqueFangsong-v0.212.zip \
  bb8b661a7643d2296a72d9d10530a00949419c4e527fb61783f73c2ba1a8c062
