# 深色竖屏 V20 · 可见充电插接修订

16 秒，9:16，1080×1920，60 fps。保留 V19 的两行结尾文案、镜头、场景和原 AAC；V20 只补充墙端常驻线、自由端握持、沿端口插接及接触后的反馈。接触源码时刻 1.62s，在60fps编码中首个完全接触帧为98（1.6333s）。远手2.38s前自然回位，不新增无意义肢体动作。

本次交付只重渲染前250帧（0–4.1667s）；从旧 V19 第250帧关键帧起的710帧保留，原 AAC 直接复用。完整技术验证在 validation.json；这不能替代完整正常速度审片、最终音轨实听或用户确认。V19 来源说明与验证另存 README-historical-v19.md、validation-historical-v19.json，V18 历史验证也保留。

安装 requirements.txt 且本机有 FFmpeg 后运行 `python3 build_video.py`，默认生成 source 目录中的 one-more-video-9x16-v20.mp4。完整重建会重编码全片，不能承诺与本次局部拼接二进制相同。animation/render.py 支持 --start / --end 供局部制作；默认完整16秒。字体许可位于 animation/assets/fonts/。本地待发布，尚未发布。
