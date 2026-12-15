# 《万象遗典》V0.1 像素素材

素材存放在 `public/assets/`。配置按目录和素材 ID 引用 PNG，例如 `forest` 解析为 `public/assets/backgrounds/forest.png`。素材 ID 建议使用小写字母、数字和连字符。

| 目录 | 原始尺寸 | 示例 ID |
| --- | --- | --- |
| `characters/` | 正式角色为四周留白 8 像素的透明裁切图，旧占位为 32 × 32 | `grant`、`leon`、`elsa`、`bran`、`marta`、`nora`、`hettie`、`mira`、`sera`、`herd`、`liv`、`oren` |
| `enemies/` | 16 × 16，大型敌人 32 × 32 | `slime`、`raider`、`brute`、`moss-guard`、`thorn-archer`、`spore-tender`、`mist-caster` |
| `bosses/` | 32 × 32、48 × 48 或更大，首版守卫 48 × 48 | `guardian` |
| `equipment/` | 防具、饰品、武器与空槽均为 64 × 64 | `head`（空槽）、`vanguard-head`、`archive-seal`、`weapon-standard-sword` |
| `skills/` | 16 × 16 或 32 × 32 | `attack`、`heal`、`shield`、`buff`、`debuff`、`magic` |
| `status/` | 16 × 16 | `buff`、`debuff`、`shield` |
| `tiles/` | 16 × 16 | `ground` |
| `backgrounds/` | 首版 484 × 220，可沿用约 2.2 ∶ 1 的宽高比 | `forest`、`ruins` |
| `maps/` | 主线 1448 × 1086，高塔 1672 × 941 | `forest`、`archive`、`crystal`、`railway`、`harbor`、`tower` |
| `hud/` | 24 × 24 透明像素图标 | `relic`、`adventure`、`records`、`ticket`、`dust` |

## 替换已有素材

1. 使用相同路径和文件名覆盖对应 PNG。小人、装备和状态图标使用透明背景，角色脚底靠近图像下缘，地砖四边可平铺。
2. 如果使用新文件名，将角色或敌人的 `sprite`，装备、技能或状态的 `icon`，或关卡的 `background` 改为对应 ID。为新增 Boss 指定 `sprite: 'bosses/新素材ID'`。
3. 战斗场景使用 `backgrounds/`，可进入战斗检查站位、头像、轮廓和护盾可读性。冒险地图使用 `maps/章节ID.png`，每章在 `src/ui/chapterRoutes.ts` 中单独配置路线。坐标是相对整张地图的横纵百分比，后面可选填队长站位和通往下一关的 SVG 路径指令。桌面端关卡简报位于地图右侧，窄屏竖向布局时移到地图下方。详见[五章地图与绘制记录](artifacts/campaign-maps/art.md)。

角色栏、配装页和编队按原始宽高比复用 `public/assets/characters/` 中的透明 PNG。战斗布局使用 480 × 220 逻辑坐标，画布按实际显示尺寸和屏幕像素密度绘制，关闭图像平滑。十七名正式角色的裁切图统一缩放至原图的 1/9，脚底对齐同一基线，实际占位由战斗配置决定。

在[角色图鉴](artifacts/character-redraw/index.html)中可切换透明底并查看每名角色的原图。新增同规格立绘时，将素材 ID 加入 `src/rendering/index.ts` 中的 `characterCutouts`。玛尔塔、塞拉和赫德的战斗特效坐标以各自 PNG 左上角为原点，更改构图时需同步校准。参见[七名新增角色的绘制记录](artifacts/character-redraw/prompts.md)和[莉芙与奥伦的绘制记录](artifacts/ssr-companions/prompts.md)。

战斗数字直接引用 `resources/PixelFloatingText/Fonts/` 中的 Regular 位图字形和字距表。普通伤害、暴击、治疗、护盾分别使用 Damage、Critical、Heal、Mana 的配色。素材包附带 CC0 许可。

## 重新生成占位图

运行 `node src/rendering/world-icons.mjs` 可从调色板和像素矩阵重新生成 `public/assets/hud/` 下的菜单、资源及书本图标，包括高塔入口 `tower.png`。

[回响之塔场景](public/assets/maps/tower.png)的六段塔身分别对应五层。桌面与移动端使用同一张全景图，交互区域见 `src/ui/tower.css`。[场景绘制记录](artifacts/tower/art.md)

在仓库根目录运行 `node src/rendering/generate-assets.mjs`。生成器使用固定种子，将占位 PNG 写回对应的路径。`node src/rendering/generate-assets.mjs --characters` 会重绘 `tank`、`melee` 等旧占位素材。正式角色采用独立素材 ID。

## 装备图标

[重绘前后对照](artifacts/equipment-restyle/comparison.png) · [本次重绘图鉴](artifacts/equipment-restyle/gallery.png) · [仓库实机](artifacts/equipment-restyle/warehouse.png) · [手机端](artifacts/equipment-restyle/warehouse-mobile.png)

在根目录执行 `node src/rendering/generate-assets.mjs --equipment` 可以只重绘装备目录。105 张透明 PNG 均从 32 × 32 逻辑像素等比放大两倍，四周至少保留一格透明边。装备模板的 `icon` 指向文件名，空槽和随机部位预览使用部位 ID。品质边框、星级和强化等级由界面另行绘制。

| 生成参数 | 范围 | 绘制文件 |
| --- | --- | --- |
| `--armor` | 16 套共 64 件防具 | `equipment-palettes.mjs` 统一色阶，`equipment-heads.mjs`、`equipment-chests.mjs`、`equipment-limbs.mjs` 分别绘制头部、胸甲、护腕与靴子 |
| `--accessories` | 14 件早期饰品，含断轨转运站四件紫饰 | `accessory-art.mjs` |
| `--hard-charms` | [困难主线四件专属饰品](artifacts/hard-mode/charms.png) | `hard-charms.mjs` |
| `--weapons` | 12 件主线武器及 6 件测试场样板 | `weapon-art.mjs` |
| `--empty-slots` | 5 个空槽与随机部位图标 | `equipment-slots.mjs` |

按部位重绘可使用 `--armor-head`、`--armor-chest`、`--armor-wrists` 或 `--armor-feet`。按章节重绘可使用 `--epic-armor` 生成第四章四套防具，或用 `--legendary-armor` 生成潮汐灯港的沉锚、逐帆、潮咏和引航。高阶防具的史诗与传说品质沿用同一张图。

使用 `--railway` 单独生成断轨转运站的场景、敌人、首领及四张紫饰图标。使用 `--harbor` 生成潮汐灯港的两张战斗场景、四种普通敌人与两名首领。冒险地图独立保存在 `public/assets/maps/`。
