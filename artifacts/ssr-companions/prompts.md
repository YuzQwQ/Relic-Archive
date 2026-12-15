# 引渡铃医莉芙与领旗手奥伦

![两人立绘](pair.png)

使用内置 image_gen 模式绘制透明双人图。按顺序提供的参考图来自本项目的 `public/assets/characters/` 目录，分别为塞拉、赫蒂、莱昂、赫德、艾尔莎。

- [透明原稿](liv-oren.png)
- [莉芙 · 220 × 240](../../public/assets/characters/liv.png)
- [奥伦 · 276 × 249](../../public/assets/characters/oren.png)
- [角色图鉴](../character-redraw/index.html#companions)

以原图宽度的 46% 为分界，按透明度通道值至少 25 的像素确定每个角色的裁切边界。最近邻缩放让角色主体高度分别为 224 和 233 像素，四边各留 8 像素透明区域。角色页和战斗共用同一套 PNG。

## 生成提示词

```text
Create a single production-ready transparent PNG sprite atlas for the same original fantasy pixel RPG as these five style references. This is one 2:1 landscape horizontal strip of EXACTLY TWO separate full-body new party heroes, aligned to a common baseline at the SAME scale. One in each half. Transparent border and clear generous transparent gutter between the two figures. Study the five initial individual images: match the visual style EXACTLY. Tiny retro pixel chibis facing RIGHT in front three-quarter view, 1.65 heads tall. Huge broad fluffy heads roughly 62% of their height, teeny block bodies, little leather boots barely peeking out, mitten hands. Extremely simple pale warm square-peach faces with TWO tiny flat dark plum vertical rectangular slit eyes, NO mouth or nose, no anime eye shines. Dark blackberry near-black thick stepped outline, visibly chunky low-resolution square color clusters roughly 48 pixels high per whole sprite magnified, warm soft painterly pixel shading inside, few colors, bold patches of creamy light on top-left of chunky hair locks, very clear simple silhouette. Standing neutral combat idle pose, faces unobstructed, viewed at eye level. No text or labels, no borders or card frames, no ground, no shadows, no background, no extra decorations. Absolutely transparent alpha. All hair, props and feet in frame.
LEFT — Liv, a young adult woman healer. Soft seafoam mint-green bob with big fluffy curled ends and parted bangs. In her hair on the left, one tiny sprig of WHITE lily-of-the-valley blossoms. Ivory dress, short dark teal capelet with gold border and a little coral-red ribbon collar, brown boots. In one hand out on her RIGHT she holds a single clearly visible flared golden HAND BELL with tiny gold clapper and a coral-red bow at the handle. Let the bell read cleanly outside her silhouette, like the lantern of reference 5. No hat or hood.
RIGHT — Oren, a young adult male flag bearer. Thick tousled auburn red short hair with chunky lighter copper highlights, swept windswept bangs. Dark navy-blue officer's short coat with gold piping and brass clasp, cream sleeves, brown leather gloves and boots. Firmly holds an upright dark brown FLAGPOLE on his right side with a round golden knob. A small bright vermilion-red swallowtail banner with a single clearly readable golden SUN emblem flies OUT toward the right from the upper half of the pole. Flag top level with top of hair, bottom of staff by his right boot. Keep the flag off his face. Match the pose and proportions of reference 3. No other props.
```
