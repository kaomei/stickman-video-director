# B10 原生横屏可编辑工程

1920×1080 · 60fps · 16 秒。V3 保留人物焦点：原生单卧室近景，以人物与手机动作为主视觉，增加克制的墙纹、窗帘、墙板和地板质感，低对比窗景只交代夜到晨。保留原故事、动作时间和 AAC 混音；未添加旁白。

安装 Pillow、NumPy 并确保本机有 FFmpeg 后，在此目录运行：

```sh
python3 build_landscape.py
```

仅修改画面时继续复用 audio.m4a；字幕、动作和声音 cue 见 timeline.json。animation/landscape.py 是横屏构图入口；原竖屏 renderer 作为来源资料保留。字体许可保存在 assets/fonts/。本地待审版本，尚未发布。
