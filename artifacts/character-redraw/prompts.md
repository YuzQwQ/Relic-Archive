# 《万象遗典》新增七人立绘

使用内置 image_gen，以项目已有角色为参考，输出两张透明背景的 PNG 图集。每次使用下方的通用段落，换行后接对应的分组段落。

[十五人对照图](roster.png) · [查看透明底与单人立绘](index.html)

## 导出参数

按图集行列从左到右、从上到下裁出每人 Alpha ≥ 25 的外接矩形，用最近邻采样等比缩放到表中净高。清除 Alpha 低于 25 的像素，四边各留 8 像素透明边距。游戏内保留原素材 ID。

| 角色 | 图集位置 | 净高（像素） | 最终文件 | 尺寸（像素） |
| --- | --- | ---: | --- | --- |
| 布兰 | A 左上 | 235 | [bran.png](../../public/assets/characters/bran.png) | 264 × 251 |
| 玛尔塔 | A 右上 | 226 | [marta.png](../../public/assets/characters/marta.png) | 281 × 242 |
| 诺拉 | A 左下 | 224 | [nora.png](../../public/assets/characters/nora.png) | 257 × 240 |
| 赫蒂 | A 右下 | 222 | [hettie.png](../../public/assets/characters/hettie.png) | 270 × 238 |
| 米菈 | B 左 | 224 | [mira.png](../../public/assets/characters/mira.png) | 255 × 240 |
| 塞拉 | B 中 | 224 | [sera.png](../../public/assets/characters/sera.png) | 253 × 240 |
| 赫德 | B 右 | 237 | [herd.png](../../public/assets/characters/herd.png) | 246 × 253 |

## 通用段落

```text
Create a production-ready transparent PNG sprite sheet for the SAME original game as the supplied initial party sprites. Study especially the first four full resolution individual images: copy their distinctive visual grammar EXACTLY for the NEW companions. NOT generic anime, not detailed modern glossy gacha artwork. These are very tiny retro pixel chibis facing RIGHT in a front three-quarter view, 1.65 heads tall. Huge broad fluffy heads about 62% of their height, teeny block bodies, little leather boots barely peeking out, mitten hands. Extremely simple pale warm square-peach faces with TWO tiny flat dark plum vertical rectangular slit eyes, NO mouth or nose, no anime eye shines. Dark blackberry near-black thick stepped outline, visibly chunky low-resolution square color clusters roughly 48 pixels high per whole sprite magnified, warm soft painterly pixel shading inside, few colors, bold patches of creamy light on top-left of chunky hair locks, very clear simple silhouette. Standing neutral combat idle pose, faces unobstructed, viewed at eye level. Match head size, eye size, lighting, pixel scale and roundness across the entire sheet. NO text, no labels, no borders, no card frames, no ground or shadows, no background, no extra decorations. Absolutely transparent alpha behind and around each sprite, including between feet and props. Never mix their designs.
```

## [图集 A](sheet-a.png)

依次参考项目中的 leon.png、reina.png、sylvie.png、elsa.png、grant.png。

```text
Sheet layout: exactly FOUR clearly separated whole-body heroes, 2 columns and 2 rows, centers at (25%,25%), (75%,25%), (25%,75%), (75%,75%). All four should have the same visual mass and same face size. Each hero completely within their own quadrant, generous transparent gutters between individual sprites, all hair, props and feet in frame. Horizontal 5:4 sheet. Draw four NEW characters in exactly the supplied reference style, chunky proportions, broad soft highlights, big heads, tiny bodies:
TOP LEFT — Bran the mountain guardian, masculine, thick Tousled dark chestnut brown shaggy hair with broad warm amber highlights, moss-green cape flowing back to the left, bright burnt-orange scarf, very plain brown leather outfit, stout boots. Holding a great big wide blunt silver-grey iron fantasy greatsword standing point-down next to him on his RIGHT, one hand resting on the hilt, with a short red ribbon tied at the brass crossguard.
TOP RIGHT — Marta the vampire forge maiden, warm cinnamon-brown skin, a thick fluffy bob of short SILVER WHITE curls, little pointy ears, rust-red copper blacksmith's apron, dark work gloves. Holds a very broad chunky dark charcoal iron greatsword diagonally UP toward the RIGHT, its dark blade has 3 small visible dull copper repair nicks along one edge. Sturdy and cute. No cape.
BOTTOM LEFT — Nora the seaside mist scout, woman with very dark navy-blue short tousled hair with a little flicked-up short braid on her left side. A sea-teal short rain cape flowing left, dark blue tunic. Both hands hold a small light honey-colored wooden fantasy crossbow with sky-blue ribbon aiming horizontally to the RIGHT at her chest, NOT covering the face.
BOTTOM RIGHT — Hettie the field medic, girl with chestnut brown bangs and a single extra thick long reddish-brown chunky braid draped over the near shoulder with a white tie. Mustard yellow coat, white cuff, medicine satchel at hip with cream cross. Holding a tall wood shepherd's crook with a broad curved pale hook on the right side.
```

## [图集 B](sheet-b.png)

依次参考 sylvie.png、elsa.png、leon.png、vesper.png 和第一批的 sheet-a.png。

```text
Image 5 is the last batch of new heroes from the same project to match. Draw ONLY these THREE NEW sprites, in ONE SINGLE HORIZONTAL ROW. Wide banner aspect ratio 3:1 landscape, three equally spaced characters side by side, centers at x=16%, x=50%, x=83%. Three completely separate cutouts, with consistent baseline and size, generous transparent gutters between the three. Keep all hair, props and feet in frame. Same simple stubby ultra cute one and two thirds head high proportions and minimalist eyes as the fourth and fifth references. All face to the RIGHT.
LEFT — Mira the woman valley messenger archer, golden wheat-blond hair in a low loose side ponytail flowing to her left, a little lavender bow tying it, swept flaxen bangs, NO HOOD. A short dusky lavender-purple vest over a cream blouse, a little belt, brown ankle boots. Holding a strikingly bright curved bone ivory longbow in front on her right raising it vertically with a brown arrow pointing horizontally right, following the FIRST reference's pose, smiling with eyes only.
MIDDLE — Sera the woman storm mage, misty pastel cornflower blue hair with soft voluminous swooping bangs, long hair pinned up into one prominent big low bun behind her on the left, ivory white short mantle with blue lining, navy skirt, antique gold belt clasp, boots. She levitates a single visible glass thunder bottle next to her ON THE RIGHT at waist level, an UPSIDE-DOWN flask: broad rounded pale aqua glass base on TOP, a narrow brass-stoppered golden neck pointing DOWN, a bright gold zigzag lightning spark inside. Like the lantern of reference 2 but upside down lightning glass bottle. No other props.
RIGHT — Herd the male watchman of the bridge, dark espresso brown long hair tied in a single low ponytail to the left, chunky swept bangs, slightly tanned face. Weathered ochre antique brass yellow hoodless rain poncho with gold clasp, umber tunic, sturdy brown gloves and boots. Holding one tall bridge-watch polearm planted slightly diagonally beside him on the RIGHT; wide leaf-shaped silver spearhead with brass base at the very top pointing up-right; brown wooden shaft ending in a visible SQUARE GREY IRON ferrule touching ground level next to his right boot. Feet on same baseline as others.
```
