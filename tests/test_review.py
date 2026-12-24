"""Offline review tests, no real home, network or model access."""

import os, sys, tempfile, json, datetime as dt, sqlite3, subprocess
from pathlib import Path
from unittest.mock import patch

sys.path[:0] = [os.path.abspath("engine"), os.path.abspath("connect")]
sandbox = tempfile.TemporaryDirectory()
home = Path(sandbox.name)
os.environ["HOME"] = str(home)
import moon as m

date = m.review_day("") - dt.timedelta(days=2)
start = dt.datetime.combine(date, dt.time(), tzinfo=m.BJ)
day = date.isoformat()
repo = home / "Code/demo-project"
repo.mkdir(parents=True)
assert m.issue({})["review"] is None
try:
    m.run_review(day)
    raise AssertionError()
except m.ReviewError:
    pass
m.CONFIG.update(
    enableRecap=True,
    gitProject=str(repo),
    archiveReports=True,
    redactWords=["ExampleTeam"],
)
assert m.review_clean("ExampleTeam demo-project") == "项目 项目"


def git(*args):
    return subprocess.check_output(
        [
            "git",
            "-C",
            str(repo),
            "-c",
            "user.name=Demo",
            "-c",
            "user.email=a@example.org",
            *args,
        ],
        stderr=subprocess.DEVNULL,
        env=dict(
            os.environ,
            GIT_COMMITTER_DATE=start.isoformat(),
            GIT_AUTHOR_DATE=start.isoformat(),
        ),
    )


git("init")
(repo / "test_demo.py").write_text(
    'def test_case():\n    assert "NEVER_EXPOSE_SOURCE"\n'
)
git("add", ".")
git("commit", "-m", "增加队列测试")
(repo / "test_demo.py").write_text("UNCOMMITTED")
git("branch", "other")


def rollout(dirname, cwd, entries):
    p = home / ".codex/sessions/2026/01/01" / ("rollout-" + dirname + ".jsonl")
    p.parent.mkdir(parents=True, exist_ok=True)
    rows = [{"payload": {"cwd": str(cwd)}}]
    for seconds, role, phase, text in entries:
        rows.append(
            dict(
                type="response_item",
                timestamp=(start + dt.timedelta(seconds=seconds)).isoformat(),
                payload=dict(
                    type="message",
                    role=role,
                    phase=phase,
                    content=[
                        dict(
                            type="input_text" if role == "user" else "output_text",
                            text=text,
                        )
                    ],
                ),
            )
        )
    p.write_text("".join(json.dumps(r) + "\n" for r in rows))


rollout(
    "A",
    repo,
    [
        (-1, "user", None, "PREVIOUS"),
        (
            61,
            "user",
            None,
            "工作队列\npassword=xxxxxxxxxxx\n```\n源码\n```\nhttps://example.com/test",
        ),
        (62, "assistant", "commentary", "HIDDEN"),
        (63, "assistant", "final_answer", "讨论了重试"),
        (86400, "user", None, "AFTER"),
    ],
)
rollout("B", repo.parent / "demo-project-other", [(5, "user", None, "PERSONAL")])


def stamp(t):
    n = int(start.timestamp()) + t
    b = []
    while n > 127:
        b.append(n % 128 + 128)
        n >>= 7
    return bytes([10, len(b) + 2, 8, *b, n])


cid = "01234567-1234-1234-1234-012345678910"
for s in ["antigravity", "antigravity-cli"]:
    d = home / ".gemini" / s
    (d / "conversations").mkdir(parents=True)
    with sqlite3.connect(d / "conversation_summaries.db") as db:
        db.execute(
            "create table conversation_summaries(conversation_id, workspace_uris, nesting_depth,last_modified_time)"
        )
        db.execute(
            "insert into conversation_summaries values(?,?,0,?)",
            (
                cid,
                json.dumps([repo.as_uri()]),
                (start + dt.timedelta(hours=1)).isoformat(),
            ),
        )
        db.execute(
            "create table conversations_fts(conversation_id, chunk_index, user_body, user_step_byte_offsets, agent_body,agent_step_byte_offsets)"
        )
        db.execute(
            "insert into conversations_fts values(?,0,?,?,?,?)",
            (cid, "昨天\n今天目标", "[[0,0],[1,7]]", "验证待做", "[[2,0]]"),
        )
    with sqlite3.connect(d / "conversations" / (cid + ".db")) as db:
        db.execute("create table steps(idx,step_type,metadata)")
        db.executemany(
            "insert into steps values(?,?,?)",
            [(0, 14, stamp(-3)), (1, 14, stamp(90)), (2, 15, stamp(100))],
        )
packet, counts = m.review_material(day)
assert counts == {"Codex": 2, "Antigravity": 2, "Git": 1}, counts
for bad in (
    "PREVIOUS",
    "AFTER",
    "HIDDEN",
    "昨天",
    "PERSONAL",
    "password",
    "example.com",
    "源码",
    "NEVER_EXPOSE_SOURCE",
    "UNCOMMITTED",
):
    assert bad not in str(packet), bad
assert "今天目标" in str(packet) and "assert" in str(packet)
print(
    "PASS dates, work-only scope, visible dialog, SQLite byte offsets and deduplication, Git changes and redaction"
)
calls = []


def analyze(packet):
    calls.append("analysis")
    return {"work": "讨论", "tech": "队列"}


def author(day, facts, counts):
    calls.append("writing")
    assert facts == {"work": "讨论", "tech": "队列"}
    return [
        "# 测试工作\n\n## 今日内容\n\n确认队列调整。",
        "# 技术讨论\n\n## 任务队列\n\n如何处理失败？",
    ]


with (
    patch.object(m, "analyze_review", analyze),
    patch.object(m, "compose_review", author),
):
    first = m.run_review(day)
    assert (
        first["phase"] == "ready"
        and not first["reused"]
        and first["trigger"] == "scheduled"
    )
    second = m.run_review(day)
    assert second["reused"] and second["checkedAt"] and second["time"] == first["time"]
    assert calls == ["analysis", "writing"]
    old = m.review_file(day)
    assert [x["body"] for x in m.issue({"day": day})["sections"][1:]] == old["parts"]
    notes = [
        next((m.PRIVATE / "笔记" / k).glob(day + " · *.md")) for k in m.REPORT_NAMES
    ]
    assert [f.read_text() for f in notes] == old["parts"]
    notes[0].write_text("我的修改")
    for target in ("analyze_review", "compose_review"):
        with patch.object(m, target, side_effect=m.ReviewError("模拟失败")):
            try:
                m.run_review(day, True)
                raise AssertionError()
            except m.ReviewError:
                pass
            assert (
                m.review_status(day)["phase"] == "failed" and m.review_file(day) == old
            )
    with patch.object(
        m, "compose_review", return_value=["# 新来源", "# 技术讨论\n新技术"]
    ):
        m.run_review(day, True)
        assert (
            notes[0].read_text() == "我的修改"
            and notes[1].read_text() == "# 技术讨论\n新技术"
        )
        assert len(list(notes[0].parent.glob("*.md"))) == 2
    with m.lock("recap.lock"):
        try:
            m.run_review(day)
            raise AssertionError()
        except m.ReviewError:
            pass
for bad in [
    "file:///Users/username/test",
    "https://example.com",
    "abc@example.com",
    "password=12345678",
    "ghp_" + "f" * 30,
]:
    try:
        m.check_report_text(bad, "模拟")
        raise AssertionError()
    except m.ReviewError:
        pass
print(
    "PASS Codex → Gemini, same input reuse, errors preserve both reports, retry, edits, double-run lock and publication guards"
)

sample = """# 完成离线地图测试

已完成 12 条路线的离线验证，缓存命中率为 98.5%。今日无 Git 提交。
<<<TECH>>>
# 地图怎么突然白了？

你试过把手机切到飞行模式吗？路线还在，背景却会变白，因为底图要联网下载。"""
with patch.object(m, "review_gemini", return_value=sample) as writer:
    work, tech = m.compose_review(day, {"work": "样例", "tech": "地图"}, {"Git": 0})
    prompt = writer.call_args.args[0]
    for term in ("稍正式的书面语", "阿拉伯数字", "同事之间聊天", "原有精度"):
        assert term in prompt
    assert "12 条" in work and "98.5%" in work and "底图" in tech
print("PASS different editorial styles, Arabic digits, timestamps and cache reuse")

from recap_due import due
from datetime import timedelta

slot = start.replace(hour=21, minute=10)
slot = slot - timedelta(days=slot.weekday())
file = m.review_paths(slot.date().isoformat())[1]
file.unlink(missing_ok=True)
assert due(slot, m.BASE)
assert not due(slot - timedelta(minutes=1), m.BASE)
assert not due(slot + timedelta(days=5), m.BASE)
assert due(slot.replace(hour=10), m.BASE, 10, 0)
for phase in ("analysis", "writing", "archive", "ready", "failed"):
    m.atomic_json(file, dict(started=slot.timestamp(), phase=phase))
    assert not due(slot + timedelta(minutes=5), m.BASE)
print("PASS scheduled checks, custom slot, weekend and duplicate prevention")

numbered = sample.replace(
    "已完成 12 条路线的离线验证，缓存命中率为 98.5%。",
    "1. **验证离线路线**。12 条路线都能打开。\n\n2. **检查地图缓存**。命中率为 98.5%。",
)
with patch.dict(m.CONFIG, numberedWorkSummary=True):
    with patch.object(m, "review_gemini", return_value=numbered) as writer:
        work, tech = m.compose_review(day, {}, {"Git": 0})
        assert "发版说明" in writer.call_args.args[0]
        assert "2. **检查地图缓存**" in work and "今日无 Git 提交。" in work
        assert tech.strip() == sample.split("<<<TECH>>>")[1].strip()
    for invalid in (
        sample,
        numbered.replace("2. **", "3. **"),
        numbered.replace("1. **", "1. "),
        numbered.replace("今日无", "\n今日无"),
        numbered.replace("你试过", "1. 你试过"),
        numbered.replace("今日无", "".join(
            f"\n{i}. **检查路线**。测试正常。" for i in range(3, 7)
        ) + "今日无"),
    ):
        with patch.object(m, "review_gemini", return_value=invalid):
            try:
                m.compose_review(day, {}, {"Git": 0})
            except m.ReviewError:
                pass
            else:
                raise AssertionError("invalid list accepted")
assert not m.CONFIG["numberedWorkSummary"]
m.check_review_body("0.41 秒后地图已显示。", False)
print("PASS opt-in numbered work, consecutive items, no lists in technical notes")
