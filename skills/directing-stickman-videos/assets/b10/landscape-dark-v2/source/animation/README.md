# V18 动画源文件

保留 V17 冷白色主体，增强紧贴轮廓的淡青柔光。两层柔光模糊半径为10和4个人物坐标单位，夜间强度为0.16和0.38，白天保留70%柔光强度。主体颜色与亮度不变。

`python3 -B render.py` 渲染16秒、1080 × 1920、60 fps无声画面。上一级 `build_video.py` 可合成保留的原音轨。

`python3 -B render.py --frame 15.9 --output ending.png` 输出静帧。字体许可见 assets/fonts/OFL-Poppins.txt。
