#!/bin/bash
set -e
cd "$(dirname "$0")"
/usr/bin/python3 -I install.py
echo '已安装 Codex 和 Antigravity 技能。请在新对话里使用「沉淀一下」。'
