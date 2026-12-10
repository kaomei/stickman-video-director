# B10 原生横屏可编辑工程

1920×1080 · 60fps · 16 秒。V4 保留单卧室人物近景、统一材质与柔和光影；扩大左侧窗外视野，使黑夜、黎明和太阳升起清楚可见。人物位置与比例不变，不添加无关第二房间。保留原故事、动作时间和 AAC 混音；未添加旁白。

安装 Pillow、NumPy 并确保本机有 FFmpeg 后，在此目录运行：

```sh
python3 build_landscape.py
```

仅修改画面时继续复用 audio.m4a；字幕、动作和声音 cue 见 timeline.json。animation/landscape.py 是横屏构图入口；原竖屏 renderer 作为来源资料保留。字体许可保存在 animation/assets/fonts/。V4 画面已获用户确认；完整影音验收按独立记录，尚未发布。
