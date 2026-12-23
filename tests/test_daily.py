"""Run the packaged app helpers without a user library or external models."""

import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

tmp = tempfile.TemporaryDirectory()
os.environ["HOME"] = tmp.name
resources = Path("build/Moon Notes.app/Contents/Resources").resolve()
sys.path.insert(0, str(resources))
sys.dont_write_bytecode = True
import moon as m


def invoke(q):
    out = subprocess.check_output(
        ["/usr/bin/python3", "-I", str(resources / "moon.py")],
        input=json.dumps(q),
        text=True,
    )
    result = json.loads(out)
    assert "error" not in result, result
    return result["result"]


assert invoke(dict(op="sync"))["local"]
assert invoke(dict(op="scan"))["items"] == []
date = "2025-09-01"
news = "## 体育新闻\n\n明天举行城市接力跑。\n\n## 技术新闻\n\n离线地图如何复用本地缓存\n\n地图被切成小块，滑动时只加载缺失部分。"
tech = "## 缓存原理\n\n在地图上移动视野的时候，先从本机缓存中查找相邻的地图块，再向服务器请求本机缺失的数据，减少重复的网络传输。\n\n## 当天改动\n\n- 示例提交不可发送"
for key, body in [
    ("newsDir", news),
    ("workDir", "## 路线编辑器\n\n工作区的演示内容。"),
    ("techDir", tech),
]:
    m.dump(m.source_dir(key) / (date + ".md"), body)
q = dict(op="issue", day=date)
issue = invoke(q)
assert issue["sections"][0]["body"].index("技术新闻") < issue["sections"][0][
    "body"
].index("体育新闻")
assert "服务器" in issue["figureText"] and "提交" not in issue["figureText"]
assert not m.art_enabled()
assert not m.report_files()
m.dump(
    m.CACHE / (date + ".json"),
    json.dumps(
        dict(
            finger=m.digest("technology-v1" + issue["sections"][0]["body"]),
            provider="Demo",
            time="09:00",
            headline="地图缓存",
            tech="技术稿",
            sport="体育稿",
            net="互联网稿",
            flow="选区域|存地图|离线阅读",
        )
    ),
)
assert invoke(q)["picture"]
assert (m.CACHE / (date + ".png")).read_bytes().startswith(b"\x89PNG")
for tag in [
    "<script/>",
    "<image/>",
    '<path onclick="demo"/>',
    '<rect fill="url(https://example.org)"/>',
]:
    try:
        m.sanitize_svg('<svg viewBox="0 0 1120 656">' + tag + "</svg>")
        raise AssertionError(tag)
    except ValueError:
        pass
print("PASS local startup, news order, excerpt filter, PNG and SVG validation")
env = dict(os.environ)
env.pop("CODEX_HOME", None)
subprocess.run(
    ["/usr/bin/python3", "-I", "connect/install.py"],
    env=env,
    check=True,
    stdout=subprocess.DEVNULL,
)
for path, name in [
    (".codex/skills", "codex"),
    (".gemini/config/skills", "antigravity"),
]:
    s = (Path(tmp.name) / path / "moon-notes/SKILL.md").read_text()
    assert 'capture.py" ' + name in s
assert (m.BASE / "Tools/capture.py").exists()
print("PASS isolated skill installation")
