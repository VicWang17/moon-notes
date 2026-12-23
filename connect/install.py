import os
from pathlib import Path

here = Path(__file__).resolve().parent
home = Path.home()
dest = home / "Library/Application Support/Moon Notes Open/Tools"
codex = Path(os.environ.get("CODEX_HOME") or home / ".codex") / "skills/moon-notes"
agy = home / ".gemini/config/skills/moon-notes"


def install(p, b):
    p.parent.mkdir(parents=True, exist_ok=True)
    if p.is_symlink():
        raise ValueError("不覆盖符号链接")
    temp = p.with_suffix(p.suffix + ".new")
    temp.write_bytes(b)
    temp.chmod(0o600)
    os.replace(temp, p)


for folder in (codex, agy):
    if folder.exists() and not (folder / ".installed-by-moon-notes-open").is_file():
        raise ValueError("已存在其他同名技能，保留不动 " + str(folder))
install(dest / "capture.py", (here / "capture.py").read_bytes())
for folder, source in ((codex, "codex"), (agy, "antigravity")):
    install(folder / ".installed-by-moon-notes-open", b"1")
    install(
        folder / "SKILL.md",
        (here / "skill.md").read_text().replace("SOURCE_ID", source).encode(),
    )
    if source == "codex":
        install(folder / "agents/openai.yaml", (here / "openai.yaml").read_bytes())
    print(folder)
