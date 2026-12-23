import json
import os
import subprocess as sp
import sys
import tempfile
import uuid
from pathlib import Path

sys.path[:0] = [os.path.abspath("engine"), os.path.abspath("connect")]
tmp = tempfile.TemporaryDirectory()
root = Path(tmp.name)
os.environ["HOME"] = str(root)
import capture
import moon as m


def offline(card):
    raise RuntimeError("Offline test")


capture.gemini_write = offline
assert m.main({"op": "sync"}) == {"local": True}
m.REPO = "example/notes"
m.CONFIG.update(archiveReports=True)

server = root / "origin.git"


def run(*args, cwd=None):
    return sp.run(
        ["git", "-c", "user.name=Test", "-c", "user.email=t@example.com", *args],
        check=True,
        cwd=cwd,
        capture_output=True,
    )


run("init", "--bare", "--initial-branch=main", str(server))
run("clone", str(server), str(root / "init"))
(root / "init/README.md").write_text("sample")
run("add", ".", cwd=root / "init")
run("commit", "-m", "root", cwd=root / "init")
run("push", "origin", "HEAD:main", cwd=root / "init")
m.URL = str(server)
m.gh = lambda *args: "true"


def select(x):
    m.HOME = root / x
    m.BASE = m.HOME / "vault"
    m.BASE.mkdir(parents=True, exist_ok=True)
    m.PRIVATE = m.BASE / "personal"
    m.LOCAL = m.BASE / "local"
    m.ROOT = {"个人同步": m.PRIVATE, "仅本机": m.LOCAL}
    m.CACHE = m.BASE / "报刊"
    m.INBOX = capture.INBOX = m.BASE / "待确认"
    m.CONFIG.update(
        workDir=str(m.HOME / "demo/work"), techDir=str(m.HOME / "demo/tech")
    )


def sync(x, task, base=None):
    select(x)
    return copy(m.main(dict(op="sync", todo=task, todoBase=base))["todo"])


def copy(t):
    return json.loads(json.dumps(t))


select("a")
for d in ("tech", "work"):
    (m.HOME / "demo" / d).mkdir(parents=True)
(m.HOME / "demo/tech/2026-12-17.md").write_text("初次运行时的技术说明")
(m.HOME / "demo/work/20261221-212359-example.md").write_text("今天完成的工作任务")
a = dict(
    tasks=[
        dict(
            id=uuid.uuid4().hex,
            title="测试",
            done=False,
            star=True,
            note="",
            due="2026-12-23",
            group="开发",
        )
    ],
    groups=["未分类", "开发"],
)
empty = dict(tasks=[], groups=["未分类"])
base = sync("a", a)
m.dump(m.PRIVATE / "日记/2026-12-23.md", "# journal")
m.dump(m.PRIVATE / "笔记/test.md", "# abc")
sync("a", base, base)
b = sync("b", empty)
assert b == base
assert len(m.scan()["items"]) == 5
assert (m.PRIVATE / "笔记/每日技术点/2026-12-17 · 技术手记.md").exists()
assert (m.PRIVATE / "笔记/工作总结/2026-12-21 · 工作记录.md").exists()
b["tasks"][0]["done"] = True
a["tasks"][0]["note"] = "完善备注"
a["groups"].append("阅读")
b2 = sync("b", b, base)
a2 = sync("a", a, base)
assert a2["tasks"][0]["done"] and a2["tasks"][0]["note"] == "完善备注"
b3 = sync("b", b2, b2)
assert a2 == b3
print("PASS clone, two-way task merge, categories, notes, journal and reports")
l, r = copy(a2), copy(a2)
l["tasks"][0]["title"] = "修改一"
r["tasks"][0]["title"] = "修改二"
b4 = sync("b", r, b3)
a3 = sync("a", l, a2)
assert len(a3["tasks"]) == 2 and len(sync("b", b4, b4)["tasks"]) == 2
assert sync("b", empty, a3) == empty
assert sync("a", a3, a3) == empty
print("PASS simultaneous title conflict, delete propagation")
m.dump(m.PRIVATE / "笔记/每日技术点/2026-12-17 · 技术手记.md", "保存的本机修改")
(m.HOME / "demo/tech/2026-12-17.md").write_text("来源的新版本需要保留")
sync("a", empty, empty)
assert len(list((m.PRIVATE / "笔记/每日技术点").glob("*.md"))) == 2
sync("a", empty, empty)
assert len(list((m.PRIVATE / "笔记/每日技术点").glob("*.md"))) == 2
print("PASS source deduplication and preserving manual edits")
# Deletion from the Mac without a local source should stay deleted.
sync("b", empty, empty)
report = "个人同步/笔记/工作总结/2026-12-21 · 工作记录.md"
m.main(dict(op="trash", file=report))
sync("b", empty, empty)
sync("a", empty, empty)
(m.HOME / "demo/work/20261221-212359-example.md").write_text("# 这是另一版工作总结")
sync("a", empty, empty)
assert not list((m.PRIVATE / "笔记/工作总结").glob("*.md"))
select("b")
item = m.main(dict(op="trashList"))[0]
assert item["file"] == report
m.main(dict(op="restore", **item))
sync("b", empty, empty)
sync("a", empty, empty)
sync("a", empty, empty)
assert len(list((m.PRIVATE / "笔记/工作总结").glob("*.md"))) == 1
assert (m.PRIVATE / "笔记/工作总结/2026-12-21 · 这是另一版工作总结.md").exists()
print(
    "PASS delete on Mac B, update on A, no resurrection, restore, retitle without duplicates"
)

m.gh = lambda *args: "false"
try:
    sync("a", empty, empty)
    assert False
except ValueError as e:
    assert "私有" in str(e)
for s in ("api_key=abcdefghij", "-----BEGIN PRIVATE KEY-----"):
    try:
        m.ensure_clean(s)
        assert False
    except ValueError:
        pass
print("PASS private guard + common credential checks")
row = capture.submit_card(
    dict(
        dict(topic="测试消息队列", decision="用虚构的测试数据验证重复消息不会多次写入"),
        scope="work",
    ),
    "desk-agy",
)
assert row["state"] == "failed"
capture.gemini_write = lambda c: ("通俗解释", "这是整理的文本")


def draft(op, row, **kwargs):
    return m.main(
        dict(
            op=op,
            id=row["id"],
            rev=m.finger(row),
            title="技术讲解",
            body="可读的正文",
            **kwargs,
        )
    )


draft("draftRetry", row)
row = capture.submit_card(
    dict(
        dict(topic="测试消息队列", decision="用虚构的测试数据验证重复消息不会多次写入"),
        scope="work",
    ),
    "codex",
)
assert row["state"] == "ready" and len(m.inbox(dict(op="draftList"))) == 1
for args in [
    dict(sync=True),
    dict(append="仅本机/../x.md"),
    dict(append="仅本机/test.md", targetRev="stale"),
]:
    m.dump(m.LOCAL / "test.md", "原文")
    try:
        draft("draftAccept", row, **args)
        assert False
    except ValueError:
        pass
assert draft("draftAccept", row) == draft("draftAccept", row)
assert not m.inbox(dict(op="draftList"))
print("PASS work boundary, duplicate, retry, stale append, repeat acceptance")
m.gh = lambda *args: "true"
sync("a", base, empty)
sync("b", base, empty)
select("a")
other = copy(base)
other["tasks"][0]["title"] = "本机未推送的修改"
m.sync_todos(dict(todo=other, todoBase=base))
b = copy(base)
b["tasks"][0]["note"] = "另一台的备注"
sync("b", b, base)
out = sync("a", other, base)
assert (
    out["tasks"][0]["title"] == other["tasks"][0]["title"]
    and out["tasks"][0]["note"] == b["tasks"][0]["note"]
)
assert sync("b", b, b) == out
print("PASS Git divergence recovery after interrupted push")

server2 = root / "empty.git"
run("init", "--bare", "--initial-branch=main", str(server2))
m.URL = str(server2)
assert sync("new", empty) == empty
select("offline")
m.dump(m.PRIVATE / "笔记/离线.md", "# Example")
sync("offline", empty)
sync("new", empty, empty)
assert m.read(m.PRIVATE / "笔记/离线.md") == "# Example"
print("PASS empty private remote and first sync with existing offline files")
