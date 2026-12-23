---
name: moon-notes
description: 当用户明确说“沉淀一下”“把刚才的方案沉淀下来”“把这个坑记到 Moon Notes”或要求将当前讨论存为 Moon Notes 知识笔记时使用。仅主动沉淀当前对话，由 Gemini 最终执笔，草稿进入本机待确认。询问流程、讨论实现或引用这些话不触发。
---

# 沉淀一下

1. 只提取当前对话里用户指定的讨论。没有指定时选最近一个有明确结论的主题。事实不足时只询问缺失的主题或结论。没有用户要求时不读取历史会话、仓库、日记或其他笔记。若是 Moon Desk 明确要求只输出事实 JSON，由宿主接管投递，勿重复调用脚本。
2. 自己只提取简短事实，不执笔成稿。将项目名、内部标识、提交号、路径、链接、源码、凭证、工具输出、人员和客户信息从事实字段中去除，尤其留意中文专名。工作资料只允许提炼可脱离项目讲解的通用技术原理，scope 填 work。敏感信息无法安全抽离就停下说明。只在明确是个人内容时填 personal。project 是可选的本地简称，工作项目写“工作技术”即可。verified 要区分已验证、仅阅读和未验证。没有依据的字段留空。
3. 用下方命令执行一次。按实际事实替换 JSON。用字面量 heredoc 将有效 JSON 传入标准输入，避免脚本插值。不可传入聊天记录。若未安装或客户端缺权限，说明原因，不更改权限，不改用其他模型。

```sh
/usr/bin/python3 -I "$HOME/Library/Application Support/Moon Notes Open/Tools/capture.py" SOURCE_ID <<'MOON_FACTS'
{"scope":"work","project":"","topic":"主题","problem":"现象或背景","decision":"决定或学到的原理","why":"理由与取舍","verified":"验证情况","next":"下一步"}
MOON_FACTS
```

4. 以脚本返回的 JSON 为准。ready 表示 Gemini 完成草稿，告知标题和 Moon Notes → 待确认。accepted 表示该条已入库。failed 请提示在「待确认」重试，输入被拒绝或命令未运行则不可声称已存草稿。不要自己代写。用户要求展示笔记时逐字引用返回的 markdown，不再润色。默认只报状态，勿替用户采纳、上传或覆盖原笔记。
