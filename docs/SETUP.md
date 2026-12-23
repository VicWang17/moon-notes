# MoonNotes · 月笺使用指南

## 本地文件

点左下角同步状态 →「打开数据目录」。应用数据位于 `~/Library/Application Support/Moon Notes Open/`。在 Finder 中按 `⇧⌘G` 也能定位。

| 目录或文件 | 用途 |
| --- | --- |
| `个人同步/` | 默认写作区域。未启用 GitHub 时只保存在本机 |
| `本机笔记/` | 侧栏「仅本机」，导入外部文件默认放在这里 |
| `稿件/新闻`、`稿件/工作`、`稿件/技术` | 日报的三个输入目录 |
| `报刊/`、`待确认/` | 本机版面、插图与对话草稿 |
| `library.json` | 本机索引、待办和偏好设置，可能包含笔记全文 |
| `config.json` | 本机选项。请勿在其中填写令牌或密码 |

侧栏点「日记」直接进入当天的写作页。点「全部笔记」选择目录，右键文件可移动、改名或放入回收站。「待办事项」支持分类、星标、日期、备注与完成状态。`⌘1` 至 `⌘6` 切换主要页面。`⌥⌘S` 切换侧栏。

## 私有同步

1. 在 GitHub 建一个**专用私有仓库**，可以为空。安装 GitHub CLI，执行 `gh auth login`。应用检查 `/opt/homebrew/bin/gh`、`/usr/local/bin/gh` 和 `~/.local/bin/gh`。
2. 打开数据目录中的 `config.json`，修改 `privateRepo` 与 `branch`。用自己的账户名、仓库名和默认分支替换示例。无需同步时把 `privateRepo` 留空。
3. 点「立即同步」。另一台 Mac 填好同样的仓库和分支，各自登录 GitHub。首次接入有同名不同内容的文件时先改名再重试。

```json
{
  "privateRepo": "YOUR_ACCOUNT/YOUR_PRIVATE_REPO",
  "branch": "main",
  "newsDir": "",
  "workDir": "",
  "techDir": "",
  "gitProject": "",
  "archiveReports": false,
  "redactWords": []
}
```

- 启用后，打开时及每 5 分钟检查远端，修改后约 23 秒尝试推送。同步期间应用须保持运行。每轮检查仓库私有性、远端地址和分支。
- 个人同步区的 Markdown 和 `待办/清单.json` 会上传。两个设备修改待办的不同字段时尝试合并。同一字段的冲突保留两条，请核对「并行修订」。一端删除、一端修改时保留修改。
- Markdown 合并冲突会中止合并并保留提交。先备份，在「个人同步」目录用 Git 检查双方版本并解决后再同步。不要直接把整个应用数据目录作为 Git 仓库。

## 对话整理

先安装并登录 Antigravity CLI（`agy`）。将它安装在 `~/.local/bin`、`/opt/homebrew/bin`、`/usr/local/bin` 或 `~/.config/moon-desk/bin`。成稿组件使用 `gemini-4-neon-medium`，需要账号可以使用该模型和相应的无界面 CLI 功能。

在源码根目录或连接工具解压后的 `Moon-Notes-Connect` 目录运行下方命令。也可以双击 `connect/安装.command`。

```sh
/usr/bin/python3 -I connect/install.py
```

安装器写入 `~/.codex/skills/moon-notes`（支持 `CODEX_HOME`）、`~/.gemini/config/skills/moon-notes` 和应用数据目录的 `Tools/capture.py`。遇到其他来源的同名技能会停止。开启新对话后使用「沉淀一下」，也可在 Codex 指定 `$moon-notes`。客户端可能要求先批准运行本机脚本。

- 已提取有效要点但 Gemini 失败时，打开「待确认」重试。命令未获准执行或要点未通过检查时不会产生草稿。
- 个人草稿可选择采纳到个人同步区或仅本机。工作对话的草稿只能采纳到仅本机。采纳为新笔记时放在「笔记 / 对话沉淀」。
- **可选接入 Moon Desk**。先安装上述技能，再执行 `/usr/bin/python3 -I connect/patch_desk.py "$HOME/.config/moon-desk/lua"`。脚本检查版本、备份并修改 `moondesk.lua`、`moonhub.lua`，添加 `moonnotes.lua`。用 `/restart` 重新载入。在主对话中输入 `/save` 或 `/save 主题`。恢复时用脚本打印的备份还原两个入口文件并移除新增模块。

## 日报和配图

在稿件的三个子目录内放入 `YYYY-MM-DD.md` 文件。也支持 `YYYYMMDD-HHMMSS-标识.md`。点击「刷新原稿」即可阅读。下例是新闻稿的一种组织方式。

```md
# 周末速读

## 技术新闻

离线地图如何按需加载

将地图切成小块，移动时只请求刚进入视野的部分。

## 互联网

社区图书馆正在征集读者的散步路线。

## 体育新闻

周末的环湖跑增加了亲子组。
```

- 自定义 `newsDir`、`workDir`、`techDir` 可以指向已有的稿件目录，使用绝对路径或 `~/` 开头。应用读取直接子文件。设置 `gitProject` 后，缺少技术稿时可从该本地仓库的提交记录补录。
- `archiveReports` 默认关闭。开启后在同步检查时复制工作和技术稿原文到「个人同步 / 笔记 / 工作总结」和「每日技术点」。开启私有同步后这些副本也会上传，原文中的内部链接和路径会保留。来源和笔记均有修改时会保留「来源修订」。变更配置后可点击「立即同步」。
- 「重新编排」需要当日新闻稿和已登录的 Codex CLI 或 Antigravity CLI。技术版可查看将发送的讲解、手动生成静态 SVG 或重画。`redactWords` 是配图前额外删除的词语列表。偏好设置可开启自动配图。整版 PNG 含工作内容，分享前请检查。
- **定时任务需要主动安装**。以下脚本使用 macOS LaunchAgent，在工作日编排已有稿件。请先把应用放在稳定的位置。任务不会采集外部新闻。机器休眠或模型不可用时，打开应用手动重试。

```sh
/usr/bin/python3 -I scripts/schedule.py --app "/Applications/Moon Notes.app" --time 08:30
# 如需停止并移除该任务
/usr/bin/python3 -I scripts/schedule.py --remove
```

## 数据边界

- 本机数据和 Git 仓库以明文保存。移出同步区不会删除 Git 历史。常见凭据格式检查无法识别全部敏感内容。请勿存入密码、访问密钥或未经许可外发的资料。
- 对话整理请求当前模型提取要点，由本机辅助程序筛查后发送给 Gemini。编辑器的 AI 按钮会发送预览内容。日报编排会提交新闻材料，自动配图会提交筛选后的技术讲解。CLI 可能通过本机进程参数接收文本。各模型服务可能联网和计费。
- 复杂 Markdown 的表格、嵌套排版与附件可能无法无损往返。重要文件请留原件，并定期备份。导入单个文件的上限为 1 MB，应用读取单份笔记的上限为 1.5 MB。
