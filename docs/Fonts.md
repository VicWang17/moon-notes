# 月笺的中文字体

笔记和日报标题使用 [霞鹜新致宋 v1.071](https://github.com/lxgw/LxgwNeoZhiSong/releases/tag/v1.071)，原文件 LXGWNeoZhiSong.ttf 随应用提供，适用 [IPA Font License 1.0](IPA-ZhiSong.md)。随笔、日记和日报正文使用 [朱雀仿宋 v0.212](https://github.com/TrionesType/zhuque/releases/tag/v0.212)，适用 [SIL Open Font License 1.1](OFL-Zhuque.txt)。两款字体均未修改，仅在应用内加载。

## 将霞鹜新致宋换回 IPA 原始字体

在 Finder 中复制一份 Moon Notes.app，对副本选择「显示包内容」。从 [IPA 字体下载页](https://moji.or.jp/ipafont/ipafontdownload/)下载并解压 IPAex 明朝，将其中的 ipaexm.ttf 复制到副本的 Contents/Resources，替换 LXGWNeoZhiSong.ttf，保留 LXGWNeoZhiSong.ttf 这个文件名。应用使用文件内容识别字体。修改应用资源后，在终端中对副本运行 `codesign --force --sign - "/实际路径/Moon Notes.app"` 重新签名，再打开副本。
