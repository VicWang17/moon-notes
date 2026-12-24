"""Opt-in weekday jobs for the local edition or project review."""

import argparse
import os
import plistlib
import subprocess
from pathlib import Path

arg = argparse.ArgumentParser()
arg.add_argument("--app", type=Path, default=Path("/Applications/Moon Notes.app"))
arg.add_argument("--time", type=str)
arg.add_argument("--job", choices=("daily", "recap", "recap-previous"), default="daily")
arg.add_argument("--remove", action="store_true")
opts = arg.parse_args()
label = "org.moonnotes.open." + opts.job
opts.time = (
    opts.time
    or {"daily": "08:30", "recap": "21:10", "recap-previous": "00:05"}[opts.job]
)
path = Path.home() / "Library/LaunchAgents" / (label + ".plist")
domain = "gui/" + str(os.getuid())
if not opts.remove:
    engine = opts.app.resolve() / "Contents/Resources/moon.py"
    if not engine.is_file():
        arg.error("请用 --app 指向已安装的 Moon Notes.app")
    import datetime

    t = datetime.datetime.strptime(opts.time, "%H:%M")
    plan = [
        dict(Weekday=i, Hour=t.hour, Minute=t.minute)
        for i in (range(2, 7) if opts.job == "recap-previous" else range(1, 6))
    ]
    config = dict(
        Label=label,
        ProgramArguments=["/usr/bin/python3", "-I", str(engine), "--" + opts.job],
        StartCalendarInterval=plan,
        ProcessType="Background",
    )
    if opts.job == "recap":
        guard = engine.with_name("recap_due.py")
        if not guard.is_file():
            arg.error("当前安装包缺少复盘检查程序，请先更新应用")
        config["ProgramArguments"] = [
            "/usr/bin/python3",
            "-I",
            str(guard),
            "--recap",
            opts.time,
        ]
        config.update(StartInterval=300, RunAtLoad=True)
if path.exists():
    if path.is_symlink() or plistlib.loads(path.read_bytes()).get("Label") != label:
        raise SystemExit("检测到其他配置，已保留原文件。")
    subprocess.run(["launchctl", "bootout", domain + "/" + label], capture_output=True)
    path.unlink()
if not opts.remove:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(plistlib.dumps(config))
    subprocess.run(["launchctl", "bootstrap", domain, str(path)], check=True)
print("已移除定时编排" if opts.remove else "已配置工作日编排 " + opts.time)
