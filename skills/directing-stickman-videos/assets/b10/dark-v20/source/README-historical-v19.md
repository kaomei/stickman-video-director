# 深色竖屏 · 两行结尾字幕修订（本地待确认）

16 秒，9:16，1080 × 1920，60 fps。该目录是 V18 的局部代码修订；原版和原验证记录保留在候选仓库以及 `validation-original-v18.json`。

只修改13.90–16.00秒结尾断行与两行位置：

> A better tomorrow begins
> with one small choice tonight.

保留字体、字号、金色重点、进退场、人物、场景与原16秒AAC。交付成片前750帧（0–12.5秒）解码像素与原版一致；末段从原关键帧12.5秒开始重新编码，避免非关键帧拼接缺帧。960帧、16秒和AAC payload已复核。

`animation/render.py` 是修订代码；`animation/timeline.json` 为对应时间线。`audio.m4a` 沿用原音。`validation.json` 仅记录本次技术验证，完整正常速度审片、最终音轨实听与用户确认尚未通过。

完整代码重建仍可安装 `requirements.txt` 后运行 `python3 build_video.py`；该重建会重编码整片，和本次仅重算末段的成片哈希不同。本次局部拼接的验证见 `../revision-verification.json`；源码命令用于完整重建，不能承诺与局部拼接版本二进制相同。
