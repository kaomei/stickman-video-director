# 深色竖屏两行字幕修订：编码局部复核

本次只检查新片实际编码帧与拼接附近连续帧，不代表全片1×视觉/音轨听审通过。

SHA256：`8ab711ea5a8200c6b6012d74d01100e8ed4eeec54fdbc6fcd3ec32a0c06211b4`。

- 13.70s HUD 正在退出，13.90s 已清空；没有残留旧三行字幕。
- 14.20、14.50、15.50、15.9833s 均为两行：`A better tomorrow begins` / `with one small choice tonight.`；语义完整、金色重点保留，字幕在天空，不遮人物。
- 第747–753帧（12.45–12.55s）逐帧观察，人物/手机接触、墙面与镜头边缘连续，未见拼接处突跳；正常速度流畅感仍未据此盖章。
- 最后一帧文字完整、场景可见，没有黑尾。

编码画面白/金色字形内缘量测（不含柔光/阴影；字母下伸部归入同行）：
- 14.2000s：2 行；各行左右边距 175/174px、103/122px。
- 14.5000s：2 行；各行左右边距 175/174px、103/122px。
- 15.5000s：2 行；各行左右边距 175/174px、103/122px。
- 15.9833s：2 行；各行左右边距 175/174px、103/122px。

[结尾全幅拼板](historical-project/work/b10-final-review-20261115/dark/revision/ending-board.jpg) · [字幕细节拼板](historical-project/work/b10-final-review-20261115/dark/revision/caption-board.jpg) · [拼接连续帧](historical-project/work/b10-final-review-20261115/dark/revision/join-board.jpg)

详细记录见 [review.json](historical-project/work/b10-final-review-20261115/dark/revision/review.json)。此项只确认局部字幕硬伤在所审编码帧中修正，未把其余六项缺证据自动升级为 pass。
