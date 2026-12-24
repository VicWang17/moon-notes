"""Guard the evening LaunchAgent. Idle checks never read chats or call a model."""

import datetime as dt
import json
import os
from pathlib import Path
import sys

BEIJING = dt.timezone(dt.timedelta(hours=8))


def due(now, base, hour=21, minute=10):
    slot = now.replace(hour=hour, minute=minute, second=0, microsecond=0)
    if now.weekday() >= 5 or now < slot:
        return False
    status = base / "报刊" / "月笺复盘" / (now.date().isoformat() + ".status")
    try:
        record = json.loads(status.read_text(encoding="utf8"))
    except FileNotFoundError:
        return True
    # A manual run after the deadline counts, even if the user closed the app.
    # Leave model failures visible for manual retry instead of spending quota.
    if record.get("started", 0) >= slot.timestamp():
        return False
    if record.get("phase") in ("collect", "analysis", "writing", "archive"):
        if now.timestamp() - record.get("started", 0) < 600:
            return False
    return True


if __name__ == "__main__":
    engine = Path(__file__).with_name("moon.py")
    if sys.argv[1:2] != ["--recap"] or len(sys.argv) not in (2, 3):
        raise SystemExit("Expected --recap [HH:MM]")
    slot = dt.datetime.strptime(sys.argv[2] if len(sys.argv) == 3 else "21:10", "%H:%M")
    base = Path.home() / "Library/Application Support/Moon Notes Open"
    now = dt.datetime.now(BEIJING)
    if due(now, base, slot.hour, slot.minute):
        os.execv(
            "/usr/bin/python3",
            ["/usr/bin/python3", "-I", str(engine), "--recap", now.date().isoformat()],
        )
