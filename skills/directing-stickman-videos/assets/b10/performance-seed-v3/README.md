# 先种下，再等待 V3 · B10 补充制作参考

本版人物动作、镜头节奏、字幕与放大的时间流逝效果已获用户确认。作为内部制作参考，不增加主页展示，不替换原深色/暖色横竖样片、雨站参考或各自音轨。新故事沿用方法和质量，独立设计场景、配色、文字与动作。

- `reference.mp4`：18秒、1080×1920、60fps，默认无旁白；V3沿用V2原AAC与同一音乐，音频复用证据见 `audio/reuse-v3.json`。
- `source/`：实际画面、字幕、动作、渲染与声音补丁源码，附Poppins字体/OFL和依赖版本。`audio/` 保留全长 music/effects/ambience/mix、最终AAC、cue与原始合成基底。历史报告可能指向原工程，不能冒称已在新输出完成实听。
- `review/user-acceptance.json`：当前MP4指纹与范围明确的用户认可。抽帧、几何与字形检查只证明所列机械范围；独立完整1×感官记录和最终编码听审未由此次认可自动补齐，发布仍未授权。

## 怎样研究与复用

先看 `review/encoded-storyboard.jpg` 定位，再看完整成片：犹豫—落步—播种—拿起浇水壶—浇水—生长—触叶回位形成因果；细节插入仍保留接触关系；短字幕有主副层级与有限入场安定；大日数与有限日夜、植物成长互相印证。参考值不构成新故事的固定天数、时长、镜头数或字号模板。

将本目录复制到已安装Skill之外的工程，检查源码与依赖后运行：

```sh
python3 -m pip install -r source/requirements.txt
python3 source/build_video.py --render
```

需Python3、Pillow、NumPy、SciPy及FFmpeg/FFprobe；正常画面回放直接复用随包最终AAC，不重新合成声音。输出到外部副本根目录的 `B10-先种下再等待-V3-竖屏预览.mp4`，不会覆盖 `reference.mp4`。只复现这条参考，不是任意脚本生成器。重编码后重新绑定输出指纹，不承诺MP4二进制完全相同。声音编辑须保持来源与实际分轨，不无故重谱已确认配乐。

制作与验收见 [动作、镜头、字幕与时间标准](../../../references/b10-performance-direction.md) 和 [六项验收](../../../references/b10-scene-storytelling-acceptance.md)。
