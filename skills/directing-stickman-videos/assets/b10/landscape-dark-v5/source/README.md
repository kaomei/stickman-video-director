# 深色原生横屏 V5 · 可见充电插接修订

16 秒，16:9，1920×1080，60 fps。沿用原 V4 的单卧室近景、宽窗夜晚至太阳升起、人物位置与比例、两行结尾文字和原 AAC；保留这些内容不等于本次 V5 继承了 V4 成片的精确版本批准。V5 只补墙端常驻线、自由插头握持、沿底端插接与接触后的反馈。源码接触点1.62s，60fps首个完全接触帧98（1.6333s）。

本次交付仅重渲染前250帧；旧 V4 从第250帧关键帧起的710帧保留，原AAC直接复用。本次局部插接修复属于已授权维护，不新增创意确认步骤，也不声称新输出已获用户批准。技术验证在 validation.json；针对当前完整输出的正常速度审片与最终编码音轨听审仍待完成，不能由局部帧检查或旧版审查代替。README-historical-v4.md 保留原来源说明；animation/timeline.json 标为历史竖版来源档案，当前横屏时间线是 timeline.json。

安装 Pillow、NumPy 且本机有 FFmpeg 后运行 `python3 build_landscape.py`，默认生成 source 目录中的 one-more-video-16x9-v5.mp4。主建默认完整16秒；animation/render_landscape.py 新增 --start / --end，供局部重算，不能把局部输出当完整重建。全片重建与本次局部拼接的二进制可能不同。字体与许可在 animation/assets/fonts/。原音无需重混，本地待发布，尚未发布。
