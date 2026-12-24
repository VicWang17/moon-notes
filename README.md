<div align="center">
  <img src="assets/Moon.svg" width="94" alt="MoonNotes">
  <h1>MoonNotes · 月笺</h1>
  <p>打开 Mac 看今天的日报，按 ⌘J 写下今天。</p>
  <p>本地 Markdown · 日记与待办 · GitHub 私有同步 · AI 对话整理</p>
  <p><a href="https://github.com/VicWang17/moon-notes/releases/latest">下载 macOS 版</a> · <a href="docs/SETUP.md">配置指南</a> · <a href="#从源码构建">从源码构建</a> · <a href="LICENSE">MIT</a></p>
</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/night.png">
  <img alt="MoonNotes 首页，左侧为笔记目录，右侧是月光日报和今日待办" src="docs/images/today.png" width="100%">
</picture>

[纸间 · 浅色](docs/images/today.png)　/　[终端 · 深色](docs/images/night.png)

MoonNotes（中文名「月笺」）是一款 macOS 个人笔记应用。把散落在文件夹里的技术笔记、今天的事和一段值得记住的对话放在同一处。日记、随笔和笔记保留为 Markdown 文件，在 Finder 里也能打开。**写作和阅读无需账号。** 同步、模型调用和定时编排都可按需启用。

> 截图使用[演示脚本](scripts/screenshots.cjs)生成。所有稿件、笔记、待办、日期和 AI 草稿均为虚构示例。截图展示应用前端，桌面版顶部使用 macOS 原生工具栏。

**[0.6.3 更新](https://github.com/VicWang17/moon-notes/releases/tag/v0.6.3)**　工作总结可按发版说明分条写。日报里能看到复盘进度、成稿时间和失败原因。已安装旧版定时任务的用户，请[重新安装晚间任务](docs/SETUP.md#工作总结与每日技术点)以启用漏跑检查。

## 一天里的四个场景

| 看日报 | 写笔记 |
| :--- | :--- |
| [![月光日报的技术头条和三个版面](docs/images/daily.png)](docs/images/daily.png) | [![带有小标题、引用与列表的编辑器](docs/images/editor.png)](docs/images/editor.png) |
| 从本地稿件读取新闻、工作和技术三版。可按当天文章生成 SVG 技术插图。 | 直接编辑标题、列表、引用和正文。按 `⇧⌘F` 收起侧栏，专注写作。 |
| **整理文件** | **确认 AI 草稿** |
| [![笔记文件树、搜索与排序](docs/images/library.png)](docs/images/library.png) | [![由 Gemini 成稿的待确认笔记](docs/images/draft.png)](docs/images/draft.png) |
| 按目录浏览、搜索、移动和改名。导入文件默认留在本机。 | 核对要点，修改标题或正文，采纳为新笔记或追加到相似笔记。 |

## 开始使用

1. 从 [Releases](https://github.com/VicWang17/moon-notes/releases/latest) 下载应用，解压后放进「应用程序」。预编译包面向 Apple 芯片，部署目标为 macOS 14，使用本地临时签名，未经 Apple 公证。也可以[自行编译](#从源码构建)。
2. 需要 Apple 命令行工具提供的 `/usr/bin/python3`。缺少时运行 `xcode-select --install`。打开应用后按 `⌘J` 写日记、`⇧⌘N` 记随笔、`⌘T` 加待办、`⌘K` 搜索。
3. 首次启动默认本机模式。点左下角同步状态 →「打开数据目录」，可以查看 Markdown 和 `config.json`。要用第二台 Mac，可以[连接自己的 GitHub 私有仓库](docs/SETUP.md#私有同步)。

## 纸间与终端

默认按 Mac 本地时间，07:00 切到亮色「纸间」，19:00 切到暗色「终端」。在偏好设置中可以修改时间或关闭自动切换。手动点侧栏的月亮或太阳，临时选择会保持到下个切换点。

日记只到今天。翻看空白日期时不会创建文件，开始写作后自动保存。随笔列表、日记历史和编辑器都有文件菜单。误删后，可在执行删除的 Mac 上从回收站还原。

## 让月笺写今天的复盘

[按项目开启复盘](docs/SETUP.md#工作总结与每日技术点)后，在「日报操作」里点「生成复盘」。Codex 从指定项目当天的 Codex 和 Antigravity 对话、Git 变更中提炼事实，Gemini 分别写成工作总结和每日技术点。归档后的文件名会带上日期和短标题。

**工作总结**默认用简短的段落。设置 `"numberedWorkSummary": true` 后，会按发版说明列出结果、验证情况和待办。下面是虚构的地图应用示例。

> 1. **恢复离线路线显示**。修复断网后路线消失的问题，12 条测试路线均能正常打开。
> 2. **缩短地图加载时间**。在同一台测试机上，首次加载从 2.4 秒降至 1.1 秒。
> 3. **旧设备仍待验证**。明天补测低内存设备，确认切换城市后能否保留路线。

**每日技术点**用日常语言讲清一个问题，比如「断网后路线还在，地图怎么白了？」。工作总结的格式设置不会改变技术手记的写法。

**定时复盘**可选。默认时段为工作日 21:10，晚间任务每 5 分钟检查一次当天是否漏跑。日报打开时可以看到进度和成稿时间。若生成失败，保留上一次的稿件，可手动重试。另可安装次日 00:05 的任务，检查有无新增材料。

复盘默认关闭。开启后，筛选过的对话和提交摘要会发送给模型服务。把两篇成稿归档到个人同步区需要单独启用。

## 阅读与编辑

笔记和日报支持 Markdown 表格、编号列表、分隔线、斜体和代码块。编辑器里按住 ⌘ 点击本地文件链接，即可在 Finder 中定位文件。阅读日报时直接点击即可。随笔和日记使用朱雀仿宋，笔记使用霞鹜新致宋。日报的标题用霞鹜新致宋，正文用朱雀仿宋。代码保留等宽字体。

## 把对话变成笔记

在 Codex 或 Antigravity 中安装[连接工具](docs/SETUP.md#对话整理)后，可以这样试用。

> 沉淀一下刚才那个搜索框的例子，尤其要记住防抖解决不了什么。

当前模型从这次讨论提取问题、决定、理由和验证情况。Gemini 负责成稿。你可以在「待确认」核对材料、编辑、重试或放弃。确认前不会写入正式笔记。可选的 [Moon Desk](https://github.com/VicWang17/moon-desk) 接入支持 `/save 主题`。

本机客户端会把输入发送到相应模型服务，可能产生费用。对话整理、日报配图都有内容筛选，仍需自行判断材料是否适合外发。详见[数据边界和已知限制](docs/SETUP.md#数据边界)。

## 从源码构建

在 macOS 上安装 Swift 工具链和 Node.js，开发时使用 Node.js 22。构建脚本会编译原生窗口、日报图片渲染器和 SVG 检查器，并将前端与 Python 组件打进应用包。

```sh
git clone https://github.com/VicWang17/moon-notes.git
cd moon-notes
npm ci
npm run build
npm test
open "build/Moon Notes.app"
```

首次构建会下载并校验[霞鹜新致宋与朱雀仿宋](docs/Fonts.md)，之后复用本地缓存。

公开仓库可以独立构建。[开发约定](AGENTS.md)说明如何共用源码、隔离本机配置和检查发布包。`npm run build:all` 和 `npm run test:all` 仅在有本地定制脚本时额外构建和验证定制版。

测试使用临时目录、独立的 Git 仓库和模拟 AI，覆盖首次同步、跨副本修改与冲突、草稿确认、日报和原生窗口。重新生成截图可运行 `npx playwright install chromium` 后执行 `npm run screenshots`，已安装 Chrome 时可直接运行 `MOON_CHROME=1 npm run screenshots`。构建完成后使用同一浏览器配置运行 `npm run test:ui`，检查定时换肤、文件还原、日记日期、复盘重试和 Markdown 编辑。

| 路径 | 内容 |
| --- | --- |
| [mac/](mac/) | Swift、AppKit、WKWebView、原生菜单与渲染工具 |
| [app/](app/) | 编辑器、日报、待办、文件管理、两套主题与手绘风景 |
| [engine/](engine/) | 本地文件、私有同步、稿件编排与 SVG 检查 |
| [connect/](connect/) | Codex 和 Antigravity 技能、Gemini 成稿、Moon Desk 接入 |
| [scripts/](scripts/) · [tests/](tests/) | 构建、截图、定时编排、发布和测试 |

## 许可

项目使用 [MIT License](LICENSE)。图标来自 [Lucide](https://lucide.dev)，其[许可声明](docs/LICENSE-lucide)随应用分发。构建产物包含 [markdown-it 及依赖](docs/LICENSE-markdown)和[两款中文字体及其许可与替换说明](docs/Fonts.md)。第三方 CLI 与模型服务需单独安装和授权。
