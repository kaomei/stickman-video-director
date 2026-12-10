# Warm Dinner V7 — no voice-over, sound and picture together

16秒，9:16，1080×1920，60fps。V7仅按确认预览减轻顶部遮罩：峰值透明度171→90，范围286→220逻辑单位，并改为暖褐色渐变。没有配音；成片含原创背景乐、同步音效及低电平室内环境声。

叙事沿用“再看一条 → 三次滑动，饭菜变凉 → 放下手机 → 收尾文案”。人物保留柔白色、固定躯干/手臂比例和坐姿支撑；增加了看向碗的反应及滑动时的点头。局部动作线、钟表提示、信息框和字幕强调共用声音的时间节点。

音乐使用本项目既有的原创代码乐器音色，按本片动作重新编排。三次递进滑动相隔一个音乐小节；饭凉时收掉节奏，扣手机时突出塑料/玻璃与木桌的接触，随后用温和和弦支持结尾。所有音效在本地合成，无外部录音、歌曲采样或云端调用。

- `warm-dinner-no-vo-16s.mp4`：带音乐和音效的成片
- `audio.wav`：48kHz/24-bit立体声母带
- `audio/music.wav`、`effects.wav`、`ambience.wav`：对齐的混音前分轨
- `script.md`、`storyboard.jpg`：脚本和实际视频抽帧
- `timeline.json`：字幕、动作、音乐及接触点的公共时间线
- `audio-cues.json`、`audio-contract.json`、`audio-sources.json`：音效点、混音约定和素材来源
- `validation.json`、`audio/audio-report.json`：画面及音频测量记录
- `sound-captions.srt`：可选音效字幕，不烧入画面
- `source.zip`：源码、字体、时间线及文档

重建需要Python 3、FFmpeg，以及Python依赖：

```sh
python3 -m pip install -r requirements.txt
python3 build_video.py
```

视频绘制和声音可单独生成：

```sh
python3 animation/render.py --output picture.mp4
python3 make_audio.py
python3 build_video.py --reuse-picture --reuse-audio
```

混音前分轨从零秒开始，长度一致，求和得到 `audio/mix-unmastered.wav`。母带另外做响度归一化；这些分轨可用于继续调整音乐和音效的比例。V7逐字节复用V6的音乐、音效、环境声和母带；音频测量记录沿用这些相同素材的V6结果，成片会核对AAC音频包指纹一致。项目采用约-16 LUFS、峰值低于-2 dBTP的工作目标，不宣称是平台强制标准。测量和同步检查可自动完成，手机外放或耳机的实际听感仍需人工审片。

Poppins字体授权见 `animation/assets/fonts/OFL-Poppins.txt`。
