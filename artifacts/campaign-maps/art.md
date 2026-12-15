# 五章主线地图

五幅图均用内置 imagegen 从文字独立生成。正式资源采用 1448 × 1086 的 4∶3 PNG。图中只绘制环境，游戏在上面叠加队长、路线、关卡和狩猎入口。各章坐标与转弯控制点在 [chapterRoutes.ts](../../src/ui/chapterRoutes.ts)，单位为整幅画的百分比。

| 章节 | 行进方向 | 正式原图 | 桌面实机 | 手机实机 |
| --- | --- | --- | --- | --- |
| 迷雾林径 | 从左下方的水车村上山，经瀑布吊桥抵达巨树根部 | [forest.png](../../public/assets/maps/forest.png) | [1-5](forest.png) | [1-5](forest390.png) |
| 旧档回廊 | 从右下方向左穿过底层书架，沿楼梯折返，再登上右侧金库 | [archive.png](../../public/assets/maps/archive.png) | [2-7](archive.png) | [2-7](archive390.png) |
| 裂晶沉井 | 从右上方矿井口横移到吊笼，向下穿越断桥，深入炉心 | [crystal.png](../../public/assets/maps/crystal.png) | [3-4](crystal.png) | [3-4](crystal390.png) |
| 断轨转运站 | 绕过左下的转盘，沿蒸汽机车两侧的道岔折返钟楼 | [railway.png](../../public/assets/maps/railway.png) | [4-6](railway.png) | [4-6](railway390.png) |
| 潮汐灯港 | 从左岸货栈沿礁石绕过海湾，经渡船、水闸与海桥登塔 | [harbor.png](../../public/assets/maps/harbor.png) | [5-5](harbor.png) | [5-5](harbor390.png) |

[章节切换](chapters.png) · [回光潮狩猎](hunt.png) · [守灯人战斗](tide.png)

## 可复用的绘制提示词

以下按最终画面整理。每次只取一个场景，配合通用要求生成整幅地图。更换原图时需要按新地形重新核对关卡落点。

### 通用要求

Create one original production pixel art environment illustration for the playable chapter map of a handcrafted high-end 16-bit fantasy adventure RPG. A 4:3 landscape format composed to occupy the entire screen, one single full-bleed scene. Visible deliberate square pixel clusters, clean stepped edges and selective dithering, architectural miniature details, vibrant atmospheric depth, dynamic light and shadows, like an exquisite native 480×360 pixel background enlarged nearest-neighbor. Clear silhouettes and generous space around landmarks. Absolutely no text, letters, numbers, markers, bezels, HUD, location pins, UI elements, dotted trails, characters or illustrations of people. No borders. I am adding the little player sprites and level icons myself afterward, so only paint the game world. All four edges continue into the landscape. Keep the upper left corner visually quiet, in shadow, for the chapter title.

### 迷雾林径

The Mistwood Path. A high diagonal view across a sunlit alpine valley in bloom. A tiny red-roofed hamlet and a working waterwheel in the lower left, a footpath through meadows toward a tall spreading tree. A single rope bridge over the central turquoise waterfall gorge connects the cliff edges. From the far bank, stone stairs ascend to a mossy ancient arch with a magical blue gate in the roots of a monumental tree in the upper right. Distant waterfalls and snowy peaks recede into cool mist.

### 旧档回廊

A beautiful original 16-bit pixel art RPG environment map, 4:3 landscape. SIDE VIEW, a dollhouse cutaway of a vast ornate fantasy subterranean library with THREE complete connected balcony floors viewed front-on, like a side-scrolling adventure. Broad horizontal walkways on three levels, tall walls of colorful books, luminous sapphire stained-glass arches, a large floating brass planetary orrery in the center suspended in the air, warm amber candles and oil lamps. Small staircases and ladders connect the staggered horizontally scrolling gallery floors on alternating sides. A round magical brass vault door high on the right with a glowing book on it marks the destination. Upper left in deep shadow. Clear blue and gold, painterly lighting with crisp intentional square pixel clusters, rich architectural details. No text, words, numbers, icons, interface, lines that indicate a route, people or monsters. One coherent architectural scene filling the whole picture.

### 裂晶沉井

The Riven Crystal Shaft. Strong vertical descent into a deep mining sinkhole, violet amethyst and cyan crystals embedded in sheer cavern walls. A wooden minehead on the top right leads to a winch with a suspended cage descending in the middle. Broken catwalks and narrow bridges step down the cliffs, crossing the chasm above a magma furnace at the bottom center. Contrast the cold upper galleries with reflected firelight below.

### 断轨转运站

Broken Rail Junction. A dramatic oblique view of an aging steam marshalling yard. A massive copper railway turntable at the lower left, a black and red steam locomotive in the middle. Curving tracks branch around the train and switch back to the vaulted clock station at the top center. A railway bridge and final triple steel switch lead to the upper right. Weathered metal, heavy steam, industrial masonry and amber light.

### 潮汐灯港

Tidelight Harbor. A wide turquoise lagoon under an orange and peach sunset horizon. Red-roofed warehouses at a rail wharf on the left, ships with great ivory sails. Stepping-stone reefs form a broad arc around the bottom foreground to a beached wreck on the right. A stone sea wall with sluice gates and a raised causeway curve up from the right to a striped lighthouse high on a rocky island in the upper right. Keep the center open so the sea and the reflection of the light are clearly visible.
