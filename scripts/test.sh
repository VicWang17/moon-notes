#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
/usr/bin/python3 -I tests/test_sync.py
/usr/bin/python3 -I tests/test_daily.py
/usr/bin/python3 -I tests/test_review.py
result=$("build/Moon Notes.app/Contents/MacOS/MoonNotes" --smoke-test)
echo "$result"
grep -q 'test file true' <<<"$result"
grep -q 'Mock codex' <<<"$result"
grep -q '编辑测试' <<<"$result"
