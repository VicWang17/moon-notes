"""Install /save in a compatible Moon Desk tree. Back up both entry points first."""

import argparse
import shutil
import tempfile
from pathlib import Path


def patch(root):
    d, h, plugin = (
        root / name for name in ("moondesk.lua", "moonhub.lua", "moonnotes.lua")
    )
    if any(f.is_symlink() for f in (d, h, plugin)):
        raise ValueError("请直接指定实际配置目录")
    ui, hub = d.read_text(), h.read_text()
    extension = (Path(__file__).resolve().parent / "desk/moonnotes.lua").read_bytes()
    if "require('moonnotes').command" in ui:
        if plugin.is_file() and plugin.read_bytes() == extension:
            print("Moon Notes 已安装")
            return
        raise ValueError("发现其他版本的 /save，保留原配置")
    if plugin.exists():
        raise ValueError("moonnotes.lua 已存在，保留原配置")

    def change(s, key, new):
        if s.count(key) != 1:
            raise ValueError("Moon Desk 版本不匹配，未安装 /save")
        return s.replace(key, new)

    ui = change(
        ui,
        "local commands={",
        "local commands={\n  {'save','沉淀当前讨论到 Moon Notes · Gemini 成稿'},",
    )
    ui = change(
        ui,
        "    {'跨引擎接力",
        "    {'沉淀到 Moon Notes','/save [主题] 或 沉淀一下'},\n    {'跨引擎接力",
    )
    ui = change(
        ui,
        "  if cmd=='gemini' or cmd=='codex' then return require('moonrelay')",
        "  if cmd=='save' then return require('moonnotes').command(H,c,args) end\n  if cmd=='gemini' or cmd=='codex' then return require('moonrelay')",
    )
    ui = change(ui, "local mainOnly={", "local mainOnly={save=true,")
    ui = change(
        ui,
        "  local cmd,args=q:match",
        "  if q=='沉淀一下' or q=='沉淀一下。' then q='/save' end\n  local cmd,args=q:match",
    )
    ui = change(
        ui,
        "  if exact then\n",
        "  if exact then\n    if cmd=='save' then return D.command(c,cmd,args) end\n",
    )
    hub = change(
        hub,
        "function H.start(c,q,images,handoff)",
        "function H.start(c,q,images,handoff,display_q)",
    )
    hub = change(
        hub,
        "H.backend(c).start(c,q,images)",
        "H.backend(c).start(c,q,images,display_q)",
    )
    backup = Path(tempfile.mkdtemp(prefix="moon-notes-backup-", dir=root.parent))
    for f in (h, d):
        shutil.copy2(f, backup / f.name)
    print("备份目录", backup)
    try:
        with plugin.open("xb") as f:
            f.write(extension)
        h.write_text(hub)
        d.write_text(ui)
    except Exception:
        for f in (h, d):
            shutil.copy2(backup / f.name, f)
        if plugin.is_file() and plugin.read_bytes() == extension:
            plugin.unlink()
        raise
    print("已接入 Moon Notes。请在 Moon Desk 运行 /restart。")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("lua_directory", type=Path)
    patch(parser.parse_args().lua_directory)
