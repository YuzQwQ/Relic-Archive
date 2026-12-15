# 内容配置指南

V0.1 包含十七名可用角色、可重复编组的敌人，以及「迷雾林径」「旧档回廊」「裂晶沉井」「断轨转运站」「潮汐灯港」五章普通主线五十关，另有前两章的困难主线二十关。角色、敌人、技能与关卡均在 `src/content/` 登记，战斗模拟会从配置读取这些数据。配置对象的键与 `id` 保持一致。使用小写英文字母、数字及连字符，并在已有存档发布后保留原 ID。

## 新增角色

在 `src/content/characters.ts` 的 `characters` 中登记 `CharacterDefinition`。填写中英文名、称号、性别、职能、角色稀有度、武器类别、背景故事、外观主题、战斗简介、素材 `sprite`、基础属性、普攻 ID、可选主动技能 ID 和被动列表。基础属性是最大生命、攻击、物防、魔抗和攻速。其余属性和省略字段采用 `src/core/attributes.ts` 中的统一默认值。

角色档案中的稀有度使用 `characterRarities`，目前角色分布于 R、SR、SSR。角色的武器类别使用 `characterWeaponTypes`，包括单手剑、双手剑、长柄武器、射具和法器。武器类别约束独立武器槽的穿戴资格，现有角色的具体适配见 [武器配置指南](WEAPON_GUIDE.md)。

```ts
'test-scout': {
  id: 'test-scout',
  name: '测试斥候',
  englishName: 'Scout',
  title: '先行者',
  gender: '女性',
  rarity: 'R',
  acquisition: 'sandbox',
  weaponType: 'ranged',
  biography: '负责探明路线并记录沿途动静。',
  visualTheme: '短披风、轻皮甲、短弓。',
  role: '远程输出',
  description: '测试远距索敌。',
  sprite: 'ranged',
  stats: { maxHp: 480, attack: 56, defense: 18, resistance: 24, attackSpeed: 1.1 },
  attack: 'ranged-strike',
  skills: ['marked-shot', 'volley'],
  passives: [{
    id: 'scout-focus',
    name: '专注',
    description: '暴击率提高 5 个百分点。',
    modifiers: [{ stat: 'critRate', mode: 'flat', value: 0.05 }],
  }],
},
```

`acquisition` 为 `starter` 时新档赠送且进入常驻池，`recruit` 通过常驻招募获得，`sandbox` 仅供测试场使用。测试场读档时自动加入新角色。`skills` 第一项为默认主动，新获得的 R 角色三星解锁第二项。已有存档沿用角色 ID、拥有清单及携带技能 ID，改名可以直接更新展示字段。默认阵容位于 `src/systems/save.ts`。

`src/content/liv.ts` 与 `src/content/oren.ts` 分别示范复活和施法前增伤。角色在 `characters.ts` 注册，技能和状态在 `skills.ts` 注册。`revive` 必须是有限次 `death` 反应的首个效果，目标为 `eventTarget`，`hpRatio` 取值大于 0 且不超过 1。

概率、重复返还和升星费用见 `src/systems/recruitment.ts`。招募券与自选包由 `src/content/recruitRewards.ts` 按关号加入普通主线首通。残页、券和自选包仅能进一次性奖励，重复掉落表会触发配置校验错误。详见[首轮实测](RECRUITMENT_BALANCE.md)。

被动可以直接提供属性修正，也可以通过 `reactions` 监听战斗事件。反应可指定事件相对自身的作用域、冷却、触发条件、效果目标及效果列表。例如监听自己产生的 `crit`，以 `eventTarget` 为目标施加负面状态。

## 新增技能和状态

在 `src/content/skills.ts` 的 `skills` 中配置 `SkillDefinition`，在同一文件的 `statuses` 中登记可复用的状态。

| 字段 | 用途 |
| --- | --- |
| `type` / `energy` / `energyCap` | 区分普攻 `attack` 和主动 `active`。主动技能有消耗和可选能量上限，时间轴和生命阈值触发可以直接结算。 |
| `target` / `rule` / `fallback` | 选择敌方、友方或自身，再配置索敌和同路缺少目标时的备选规则。`highestEnergy` 选择当前实际能量最多的有效目标，同值按部署顺序。 |
| `positions` / `conditions` | 限制施法者深度、生命比例、状态层数等。省略时不附加限制。 |
| `area` | 指定范围形状与中心来源。`center: 'cell'` 需要 `cell`。`hitPerCell` 可按多格实体占据的被覆盖格子逐格结算。 |
| `effects` | 依次执行伤害、治疗、状态、护盾、能量、净化或层数消耗等组件。 |
| `icon` / `visual` | 分别用于界面图标和战斗表现。素材替换说明见 [ASSET_GUIDE.md](ASSET_GUIDE.md)。 |

`skewer` 演示按命中顺序使用 `[1, 0.4, 0.2]` 贯穿倍率。`wildfire` 演示选中覆盖敌人最多的 2×2 区域并附加持续伤害。`mend` 演示生命比例条件与持续治疗。另有护盾、净化、三段攻击、分担、眩晕和叠层消耗的配置范例。

伤害组件的 `damageType` 有 `physical`、`magic` 和 `true`，缺省按物理结算。来源通常由普攻、主动技能、被动或周期结算决定，特殊效果可通过 `source` 指定。周期伤害可用 `inheritSourceBonus` 继承施加该状态时的来源增伤。通过 `canCrit`、`canDodge`、`canBlock`、`canLifeSteal` 或 `ignoreImmunity` 显式修改一次效果的判定。`visual` 用于选择表现资源。

伤害、治疗和护盾可以使用 `scale` 与 `flat`，或用 `terms` 组合多项属性倍率并添加固定数值。`bulwark` 按物防和最大生命生成护盾，使用 `duration` 控制持续时间，并为同组护盾设置 `stacking: 'strongest'`。`clarify` 的能量组件设置 `useRecharge: false`，会发放固定能量。关卡也可用 `energyRules` 配置普攻、受击、自然恢复和效果的默认规则。

状态可组合 `duration`、`maxStacks`、`stacking`、`refresh`、`modifiers`、`period`、`tags`、`cleansable`、`stun`、`share`、`endsWhen` 与战斗事件反应。比如 `exposed` 按 `add` 叠加，达到三层后以 `reset` 刷新持续时间，`tags` 和 `cleansable` 允许净化组件选中它。机制与默认值见 [BATTLE_RULES.md](BATTLE_RULES.md)。特殊机制可通过 `BattleConfig.customEffects` 注册，复用 `Effect` 的 `custom` 组件。

施加敌对状态时使用 `chance` 指定基础概率，例如 `0.75` 表示 75%。`ignoreResistance` 忽略目标抵抗，`guaranteed` 跳过概率判定。角色、敌人和状态可以用 `statusImmunities` 或 `damageImmunities` 声明免疫，沉眠守卫演示了按状态 ID 免疫眩晕。

## 回响之塔

`src/content/tower.ts` 中的 `encounters` 按层登记敌阵、场景、简报与对策。`floorStage` 从层数生成 `tower-N`、`T-N`、前置关卡和首通奖励。第一层前置为主线 3-10，后续只依赖上一层。每五层一个塔区，最后一层显示在奖励列表中。塔层加入 `stages`，不进入主线或狩猎列表。存档复用 `clears`，只在第一次胜利时领取 `firstClear`，常规掉落池为 `tower-empty`。

守层敌人配置在 `towerEnemies`，独立技能和状态见 `src/content/towerSkills.ts`。需要战斗提醒的楼层通过 `warning` 选择封印、分担、点名或铁路预警。新增层数时同步核对塔区入口与场景定位，并运行内容、系统和界面测试。

## 新增敌人和关卡

在 `src/content/stages.ts` 的 `enemies` 中登记敌人模板。一套敌人模板可重复用于不同格子或关卡。敌人使用与角色相同的属性和技能目录，可通过 `skills` 自动施放主动技能。`triggers` 支持 `when: { at: 5, every: 10 }` 这类时间轴触发，也支持 `when: { hpBelow: 0.47 }` 这类一次性生命阈值触发。

首批单格怪物覆盖四种用途。苔岩盾卫可以保护同路后排，荆棘投手向远处目标施压，孢菇医师延长队伍续航，雾芯术士用同路魔法伤害考验站位。`description` 可填写供测试场展示的行为说明。组合演练可在「设置 → 测试场 → 载入基础怪物演练」开启。

多格敌人设置 `footprint`，单位从配置的上方、前排锚点向更大的 `lane`、`depth` 延展。两项坐标都从 `0` 到 `2`，`depth: 0` 朝向战场中央。占用 `3 × 3` 的单位从 `{ lane: 0, depth: 0 }` 部署，整块战场共享一个实体 ID。战斗开始时会检查越界与重叠。

在所属章节中按游玩顺序登记关卡，再将该章节纳入 `campaignChapters`。填写稳定的 `id`、展示编号 `number`、`kind`、`background`、`timeLimit`、`enemies`、`lootTable`、`forgeDust` 和 `firstClear`。线性章节的 `requires` 指向上一关 ID，2-1、3-1、4-1、5-1 的前置关卡分别为 `ruins`、`archive-2-10`、`crystal-3-10`、`railway-4-10`。第四章的敌人与关卡集中在 `src/content/railway.ts`，预警技能和首领状态在 `src/content/railwaySkills.ts`。第五章对应的文件为 `src/content/harbor.ts` 和 `src/content/harborSkills.ts`。在 `src/ui/chapterRoutes.ts` 中按相同的顺序登记地图坐标。敌方配置中的 `statScale` 缩放生命、攻击力、物防和魔抗，`stats` 可在缩放后覆盖单项属性。配置掉落及首通奖励的方法见 [EQUIPMENT_GUIDE.md](EQUIPMENT_GUIDE.md)。

运行 `pnpm test` 校验配置引用、站位和结算，再用调试界面设置固定种子并运行战斗。重点检查技能触发、状态日志、范围命中，以及战斗限时内能否完成预期流程。

## 新增困难主线

从普通第四章开始，每增加一章普通主线，就在 `src/content/hardEncounters.ts` 补齐早三章的困难敌阵、简报和对策。在 `src/content/loot.ts` 的 `hardLoot` 追加四套防具、两件首领饰品和起始锻造砂。传给 `hardRewards(chapter, step)` 的章号与关号均从 1 开始。

`src/content/stages.ts` 用 `HARD_CHAPTER_OFFSET = 3` 确定同时开放的普通章节。困难关复用原章节的地图和名称，沿用同时开放的普通章节的限时与能量规则。每章第一关与对应普通章节共用解锁条件，后续关卡只要求本章上一关。用 `hard-2-1` 这样的独立关卡 ID 保存进度，避免计入普通主线经验。用相同队伍和装备对照两个难度，检查通关率和耗时。

## 新增章节狩猎

在 `src/content/hunts.ts` 的 `huntingStages` 注册 `HuntingStage`，并将敌人与技能分别合入 `huntEnemies`、`huntSkills` 和 `huntStatuses`。第一、二章的配置见 `earlyHunts.ts`，第四章见 `railwayHunt.ts`。第五章的狩猎首领与主线共用 `harbor.ts` 里的潮汐周期，只有狩猎版会在涨潮时受到主动技能伤害后回血。沿用既有的关卡 ID 可保留通关次数和待领奖励。展示编号使用唯一的 `H-数字`。

- `chapterId` 对应主线章节及其地图。地图入口优先打开本章已解锁且尚未通关的猎场。用 `requires` 指定主线解锁节点，`tactic` 概括操作要点，`recommendation` 解释应对时机。
- 在 `src/content/loot.ts` 的 `huntSetRewards` 配置套装品质。关卡的 `rewardSets` 列出允许定向的套装，切换关卡时优先沿用可选的当前套装，否则默认第一套。战前选择、战后领取和读档共用这份名单。
- 常规狩猎使用 `lootTable: 'hunt-cache'` 和空的 `firstClear`。定向防具由 `rewardVictory` 额外发放，锻造砂由 `forgeDust` 设置。狩猎独立于 `campaignStages`，无需在主线路线登记。
