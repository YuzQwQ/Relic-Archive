import { COMBAT_RULES, DEFAULT_ENERGY_RULES, falloffMultiplier, isStatKey } from '../core/attributes'
import type { BaseStats, BattleUnitConfig, CombatReaction, Condition, DamageSource, DamageType, Effect, Falloff, Modifier, PassiveRules, SkillDefinition } from '../core/types'
import { accessoryEffects } from './accessories'
import type { AccessoryEffect } from './accessories'
import { characterRarities, characters, characterWeaponTypes } from './characters'
import { equipmentAffixValues, equipmentArmorSlots, equipmentMainStatPools, equipmentRarities, equipmentSlots, equipmentTemplates, getEquipmentAffixRolls, isEquipmentMainStatAllowed, sets } from './equipment'
import type { EquipmentRarity, EquipmentSetKind, ModifierRoll } from './equipment'
import { getGearDropCandidates, huntSetRewards, lootTables, resourceNames } from './loot'
import type { LootItem, RarityWeights } from './loot'
import { isRecruitmentResource } from './recruitRewards'
import { skills, statuses } from './skills'
import { campaignChapters, crystalStages, enemies, getHardChapter, getTowerStage, HARD_CHAPTER_OFFSET, hardChapters, huntingStages, isHuntStage, stages, towerStages } from './stages'
import { upgradeGrowth, upgradeStatGrowth } from './upgradeGrowth'
import { getWeaponEffect, weaponMaxRefinement, weaponRarities, weaponSecondaryValues, weaponTemplates, weaponTypes } from './weapons'

const damageTypes: readonly DamageType[] = ['physical', 'magic', 'true']
const damageSources: readonly DamageSource[] = ['normal', 'skill', 'passive', 'accessory', 'weapon', 'set', 'periodic', 'reflect', 'special']
const setMinimumRarity: Readonly<Record<EquipmentSetKind, EquipmentRarity>> = {
  stats: 'common',
  trigger: 'epic',
  build: 'legendary',
}
const accessoryMinimumRarity: Readonly<Record<AccessoryEffect['kind'], EquipmentRarity>> = {
  fixed: 'fine',
  once: 'fine',
  conditional: 'rare',
  tactical: 'epic',
  unique: 'legendary',
}

function checkBooleanFlags(flags: (boolean | undefined)[], owner: string, errors: string[]) {
  if (flags.some(flag => flag !== undefined && typeof flag !== 'boolean')) errors.push(`${owner} 的效果开关必须为布尔值`)
}

function validFalloff(falloff: Falloff): boolean {
  const valid = (value: number) => Number.isFinite(value) && value >= 0
  switch (falloff.mode) {
    case 'list': return falloff.values.length > 0 && falloff.values.every(valid)
    case 'fixed': return valid(falloff.step)
    case 'multiply': return valid(falloff.factor)
  }
}

function checkEffects(effects: Effect[], owner: string, errors: string[], spentStatus?: string, reaction?: CombatReaction) {
  for (const effect of effects) {
    if (effect.type === 'revive') {
      if (!(effect.hpRatio > 0 && effect.hpRatio <= 1)) errors.push(`${owner} 的复活生命比例无效`)
      if (reaction?.event !== 'death' || reaction.target !== 'eventTarget' || effects[0] !== effect || !reaction.limit) {
        errors.push(`${owner} 的复活须为有次数限制的阵亡反应，且首个效果须指向阵亡者`)
      }
    }
    if ((effect.type === 'status' || effect.type === 'consume') && !statuses[effect.status]) {
      errors.push(`${owner} 引用了未知状态 ${effect.status}`)
    }
    if (effect.type === 'damage' || effect.type === 'heal' || effect.type === 'shield') {
      if ((effect.scale !== undefined && !Number.isFinite(effect.scale)) || (effect.flat !== undefined && !Number.isFinite(effect.flat)) ||
        (effect.terms !== undefined && (!effect.terms.length || effect.terms.some(term => !isStatKey(term.stat) || !Number.isFinite(term.scale) ||
          (term.perStack !== undefined && (!spentStatus || !Number.isFinite(term.perStack))))))) {
        errors.push(`${owner} 的效果数值来源无效`)
      }
    }
    if (effect.type === 'damage') {
      if (effect.damageType !== undefined && !damageTypes.includes(effect.damageType)) errors.push(`${owner} 的伤害类型无效`)
      if (effect.source !== undefined && !damageSources.includes(effect.source)) errors.push(`${owner} 的伤害来源无效`)
      if (effect.hits !== undefined && (!Number.isInteger(effect.hits) || effect.hits < 1 || effect.hits > COMBAT_RULES.maxEffectHits)) errors.push(`${owner} 的伤害段数无效`)
      if (effect.interval !== undefined && (!Number.isFinite(effect.interval) || effect.interval < 0)) errors.push(`${owner} 的伤害间隔无效`)
      if (effect.falloff && !validFalloff(effect.falloff)) errors.push(`${owner} 的贯穿倍率无效`)
      if (effect.specialMultiplier !== undefined && (!Number.isFinite(effect.specialMultiplier) || effect.specialMultiplier < 0)) errors.push(`${owner} 的伤害独立倍率无效`)
      if (effect.healFromDamage !== undefined && !(effect.healFromDamage > 0 && effect.healFromDamage <= 1)) {
        errors.push(`${owner} 的伤害转化回复比例无效`)
      }
      checkBooleanFlags([effect.canCrit, effect.canDodge, effect.canBlock, effect.canLifeSteal, effect.lifeStealUsesHealingBonus, effect.ignoreImmunity, effect.inheritSourceBonus], owner, errors)
    }
    if (effect.type === 'heal') checkBooleanFlags([effect.canCrit, effect.applyHealingBonus, effect.applyReceivedHealingBonus], owner, errors)
    if (effect.type === 'shield') {
      if (effect.duration !== undefined && (!Number.isFinite(effect.duration) || effect.duration <= 0)) errors.push(`${owner} 的护盾持续时间无效`)
      if (effect.stacking !== undefined && !['stack', 'replace', 'strongest'].includes(effect.stacking)) errors.push(`${owner} 的护盾叠加规则无效`)
      if (effect.falloff && !validFalloff(effect.falloff)) errors.push(`${owner} 的护盾范围倍率无效`)
      if (effect.groupScope !== undefined && (effect.groupScope !== 'caster' || !effect.group?.trim())) errors.push(`${owner} 的护盾分组范围无效`)
      checkBooleanFlags([effect.canCrit], owner, errors)
      if (effect.onBreak) checkEffects(effect.onBreak, owner, errors)
    }
    if (effect.type === 'status') {
      if (effect.chance !== undefined && !(effect.chance >= 0 && effect.chance <= 1)) errors.push(`${owner} 的状态基础概率须使用 0～1 小数`)
      checkBooleanFlags([effect.guaranteed, effect.ignoreResistance], owner, errors)
    }
    if (effect.type === 'energy') {
      if (!Number.isFinite(effect.amount)) errors.push(`${owner} 的能量数值无效`)
      checkBooleanFlags([effect.useRecharge], owner, errors)
    }
  }
}

function checkConditions(conditions: Condition[] = [], owner: string, errors: string[]) {
  for (const condition of conditions) {
    if ('status' in condition && !statuses[condition.status]) errors.push(`${owner} 引用了未知状态 ${condition.status}`)
    if (condition.type === 'targetDepth' && ![0, 1, 2].includes(condition.depth)) errors.push(`${owner} 的目标列无效`)
    if ('ratio' in condition) {
      if (!(condition.ratio >= 0 && condition.ratio <= 1)) errors.push(`${owner} 的目标生命比例无效`)
      checkBooleanFlags([condition.inclusive], owner, errors)
    }
    if (condition.type === 'targetInSameLane') checkBooleanFlags([condition.excludeCaster], owner, errors)
  }
}

function checkReactions(reactions: CombatReaction[] = [], owner: string, errors: string[]) {
  for (const reaction of reactions) {
    if (reaction.cooldown !== undefined && (!Number.isFinite(reaction.cooldown) || reaction.cooldown < 0)) errors.push(`${owner} 的事件冷却无效`)
    if (reaction.limit !== undefined && (!Number.isSafeInteger(reaction.limit) || reaction.limit <= 0)) errors.push(`${owner} 的事件触发次数无效`)
    const match = reaction.match
    if (match) {
      if ((match.source !== undefined && !damageSources.includes(match.source)) ||
        (match.damageType !== undefined && !damageTypes.includes(match.damageType)) ||
        [match.sourceTeam, match.targetTeam].some(team => team !== undefined && team !== 'ally' && team !== 'enemy') ||
        (match.statusTag !== undefined && (typeof match.statusTag !== 'string' || !match.statusTag.trim()))) {
        errors.push(`${owner} 的事件筛选条件无效`)
      }
      checkBooleanFlags([match.blocked, match.positiveAmount, match.cleansable], owner, errors)
    }
    checkEffects(reaction.effects, owner, errors, undefined, reaction)
    checkConditions(reaction.conditions, owner, errors)
  }
}

function checkPassiveRules(rules: PassiveRules | undefined, owner: string, errors: string[]) {
  if (!rules) return
  const positive = (value: number) => Number.isFinite(value) && value > 0
  const { lowHpDirectDamage, lowHpSupport, focusMark, clearLaneDamage, arcaneCharges, bridgeGuard, normalVolley, ...timedRules } = rules
  if (normalVolley && (!Number.isSafeInteger(normalVolley.attacks) || normalVolley.attacks < 1 || !positive(normalVolley.scale))) {
    errors.push(`${owner} 的普攻追击配置无效`)
  }
  if (rules.rallyAlly) {
    const status = statuses[rules.rallyAlly.status]
    if (status?.stacking !== 'replace' || status.duration === null || (status.refresh ?? 'reset') !== 'reset' ||
      !status.modifiers?.some(mod => mod.stat === 'damageBonus' && mod.mode === 'flat' && positive(mod.value))) {
      errors.push(`${owner} 的友军增伤状态配置无效`)
    }
  }
  if (lowHpDirectDamage && (!(lowHpDirectDamage.hpAtMost >= 0 && lowHpDirectDamage.hpAtMost <= 1) || !positive(lowHpDirectDamage.bonus))) {
    errors.push(`${owner} 的低血直伤配置无效`)
  }
  if (clearLaneDamage && !positive(clearLaneDamage.bonus)) errors.push(`${owner} 的空路直伤配置无效`)
  if (bridgeGuard) {
    const stance = statuses[bridgeGuard.stance]
    const posture = statuses[bridgeGuard.posture]
    if (!(bridgeGuard.reduction > 0 && bridgeGuard.reduction <= 1) ||
      !stance || stance.duration === null || stance.stacking !== 'replace' ||
      posture?.duration !== null || posture.stacking !== 'add' || !Number.isSafeInteger(posture.maxStacks) || (posture.maxStacks ?? 0) < 1 ||
      stance.cleansable !== false || posture.cleansable !== false) {
      errors.push(`${owner} 的跨路截击状态或减免配置无效`)
    }
  }
  if (arcaneCharges) {
    const status = statuses[arcaneCharges.status]
    if (!Number.isSafeInteger(arcaneCharges.attacksPerCharge) || arcaneCharges.attacksPerCharge < 1 ||
      status?.duration !== null || status.stacking !== 'add' || status.cleansable !== false || status.endsWhen ||
      !Number.isSafeInteger(status.maxStacks) || (status.maxStacks ?? 0) < 1) {
      errors.push(`${owner} 的魔法蓄层配置无效`)
    }
  }
  if (lowHpSupport) {
    if (!(lowHpSupport.hpAtMost >= 0 && lowHpSupport.hpAtMost <= 1) || !positive(lowHpSupport.bonus) ||
      !lowHpSupport.skills.length || new Set(lowHpSupport.skills).size !== lowHpSupport.skills.length) {
      errors.push(`${owner} 的低血救援配置无效`)
    }
    for (const id of lowHpSupport.skills) {
      checkSkill(id, 'active', owner, errors)
      if (!skills[id]?.effects.some(effect => effect.type === 'heal' || effect.type === 'shield')) {
        errors.push(`${owner} 的低血救援需要治疗或护盾技能 ${id}`)
      }
    }
  }
  for (const rule of Object.values(timedRules)) {
    if (!positive(rule.cooldown) ||
      ('fraction' in rule && !(rule.fraction > 0 && rule.fraction <= 1)) ||
      ('cap' in rule && !positive(rule.cap)) ||
      ('delay' in rule && !positive(rule.delay)) ||
      ('duration' in rule && !positive(rule.duration)) ||
      ('bonus' in rule && !positive(rule.bonus)) ||
      ('amount' in rule && !positive(rule.amount)) ||
      ('hpAtMost' in rule && !(rule.hpAtMost > 0 && rule.hpAtMost <= 1)) ||
      ('hpBelow' in rule && !(rule.hpBelow > 0 && rule.hpBelow <= 1)) ||
      ('scale' in rule && !positive(rule.scale)) ||
      ('minTargets' in rule && (!Number.isSafeInteger(rule.minTargets) || rule.minTargets < 1 || rule.minTargets > 9))) {
      errors.push(`${owner} 的战术规则数值无效`)
    }
  }
  if ((rules.cleanseWard && !statuses[rules.cleanseWard.status]?.preventCleansableHarmful) ||
    (rules.triageWard && !statuses[rules.triageWard.status]?.firstDirectHitReduction) ||
    (rules.fractureFocus && !Object.hasOwn(statuses, rules.fractureFocus.status))) {
    errors.push(`${owner} 的战术规则引用了无效状态`)
  }
  const momentum = rules.hitMomentum
  if (momentum && (statuses[momentum.status]?.stacking !== 'add' ||
    !Number.isSafeInteger(momentum.stacks) || momentum.stacks < 1 ||
    !Number.isSafeInteger(momentum.blockedStacks) || momentum.blockedStacks < 1)) {
    errors.push(`${owner} 的受击叠层配置无效`)
  }
  if (focusMark) {
    const followUp = skills[focusMark.followUp]
    if (!positive(focusMark.duration) || !Number.isSafeInteger(focusMark.requiredAllies) ||
      focusMark.requiredAllies < 1 || focusMark.requiredAllies > 4 || !focusMark.skills.length ||
      new Set(focusMark.skills).size !== focusMark.skills.length) {
      errors.push(`${owner} 的哨标规则数值无效`)
    }
    for (const id of focusMark.skills) checkSkill(id, 'active', owner, errors)
    if (!followUp || followUp.type !== 'passive' || followUp.target !== 'enemy' ||
      (followUp.area?.shape ?? 'single') !== 'single' || followUp.effects.length !== 1 || followUp.effects[0].type !== 'damage' ||
      (followUp.effects[0].hits ?? 1) !== 1) {
      errors.push(`${owner} 的哨标补射需要单次伤害被动技能 ${focusMark.followUp}`)
    }
  }
}

function checkSkill(id: string, kind: SkillDefinition['type'], owner: string, errors: string[]) {
  if (skills[id]?.type !== kind) errors.push(`${owner} 需要 ${kind} 技能 ${id}`)
}

function checkFollowUp(skill: SkillDefinition, errors: string[]) {
  const followUp = skill.followUp
  if (!followUp) return
  if (skill.type !== 'active' || !Number.isFinite(followUp.after) || followUp.after <= 0) {
    errors.push(`${skill.id} 的追击触发时机无效`)
  }
  checkSkill(followUp.skill, 'active', skill.id, errors)
  const visited = new Set([skill.id])
  for (let next: string | undefined = followUp.skill; next; next = skills[next]?.followUp?.skill) {
    if (visited.has(next)) {
      errors.push(`${skill.id} 的追击技能存在循环`)
      break
    }
    visited.add(next)
  }
}

function checkRoll(roll: ModifierRoll, owner: string, errors: string[]) {
  checkModifiers([{ stat: roll.stat, mode: roll.mode, value: roll.min }], owner, errors)
  if (!Number.isFinite(roll.max) || roll.min > roll.max || (roll.step !== undefined && (!Number.isFinite(roll.step) || roll.step <= 0))) {
    errors.push(`${owner} 的词条区间无效`)
  }
}

function checkModifiers(modifiers: Modifier[] = [], owner: string, errors: string[]) {
  if (modifiers.some(mod => !isStatKey(mod.stat) || !['flat', 'percent', 'multiply'].includes(mod.mode) || !Number.isFinite(mod.value))) {
    errors.push(`${owner} 的属性修正无效`)
  }
}

function checkStats(stats: Partial<BaseStats>, owner: string, errors: string[]) {
  if (Object.entries(stats).some(([stat, value]) => !isStatKey(stat) || !Number.isFinite(value))) errors.push(`${owner} 的基础属性无效`)
}

function checkImmunities(owner: Pick<BattleUnitConfig, 'id' | 'damageImmunities' | 'statusImmunities'>, errors: string[]) {
  if (owner.damageImmunities?.some(type => !damageTypes.includes(type))) errors.push(`${owner.id} 的伤害免疫类型无效`)
  if (owner.statusImmunities?.some(id => !Object.hasOwn(statuses, id))) errors.push(`${owner.id} 的状态免疫含有未知状态`)
}

function checkLoot(item: LootItem, owner: string, errors: string[], weights?: RarityWeights, firstClear = false) {
  if (item.count !== undefined && (!Number.isSafeInteger(item.count) || item.count < 1)) errors.push(`${owner} 奖励数量无效`)
  if (item.type === 'resource') {
    if (!Object.hasOwn(resourceNames, item.resource)) errors.push(`${owner} 引用了未知资源 ${item.resource}`)
    if (!firstClear && isRecruitmentResource(item.resource)) errors.push(`${owner} 的重复掉落包含角色养成资源 ${item.resource}`)
    return
  }
  if (!getGearDropCandidates(item, weights).length) {
    const id = item.type === 'equipment' ? item.template : item.set
    errors.push(`${owner} 的装备掉落 ${id} 没有合法的部位、品质或主属性组合`)
  }
}

export function validateContent(): string[] {
  const errors: string[] = []
  const catalogs = [characters, enemies, skills, statuses, equipmentTemplates, sets, stages, lootTables, weaponTemplates]
  for (const catalog of catalogs) {
    for (const [id, entry] of Object.entries(catalog)) {
      if (id !== entry.id || !/^[a-z0-9-]+$/.test(id)) errors.push(`配置 ID 不合法 ${id}`)
    }
  }
  if (Object.values(upgradeGrowth).some(rate => !Number.isFinite(rate) || rate <= 0) ||
    Object.values(upgradeStatGrowth).some(coefficient => !Number.isFinite(coefficient) || coefficient < 0 || coefficient > 1)) {
    errors.push('强化成长率或属性成长系数无效')
  }
  for (const [rarity, rule] of Object.entries(weaponRarities)) {
    if (rule.attackBudget <= 0 || Object.values(rule).some(value => !Number.isFinite(value) || value < 0)) {
      errors.push(`${rarity} 的武器成长配置无效`)
    }
  }
  for (const weapon of Object.values(weaponTemplates)) {
    if (!Object.hasOwn(weaponTypes, weapon.weaponType) || !Object.hasOwn(equipmentRarities, weapon.rarity) ||
      !weapon.name.trim() || !weapon.icon.trim() || !weapon.description.trim()) {
      errors.push(`${weapon.id} 的武器模板无效`)
      continue
    }
    if (weapon.rarity === 'common' ? weapon.secondaryStat !== undefined :
      !weapon.secondaryStat || !Object.hasOwn(weaponSecondaryValues, weapon.secondaryStat)) {
      errors.push(`${weapon.id} 的固定副属性无效`)
    }
    if (!weapon.effect) continue
    const values = weapon.effect.refinementValues
    if (equipmentRarities[weapon.rarity].stars < 3 || values.length !== weaponMaxRefinement ||
      values.some((value, index) => !Number.isFinite(value) || value < 0 || (index > 0 && value < values[index - 1]))) {
      errors.push(`${weapon.id} 的精炼配置无效`)
      continue
    }
    for (let rank = 1; rank <= weaponMaxRefinement; rank++) {
      const effect = getWeaponEffect(weapon, rank)!
      checkModifiers(effect.modifiers, effect.id, errors)
      checkReactions(effect.reactions, effect.id, errors)
      if (weapon.rarity === 'rare' && effect.reactions?.length) errors.push(`${effect.id} 的稀有武器效果须为常驻数值`)
    }
  }

  for (const character of Object.values(characters)) {
    if (!Object.hasOwn(characterRarities, character.rarity)) errors.push(`${character.id} 的角色稀有度未登记 ${character.rarity}`)
    if (!Object.hasOwn(characterWeaponTypes, character.weaponType)) errors.push(`${character.id} 的角色武器类别未登记 ${character.weaponType}`)
    if ([character.englishName, character.title, character.biography, character.visualTheme].some(value => !value.trim())) {
      errors.push(`${character.id} 的角色档案不完整`)
    }
    checkStats(character.stats, character.id, errors)
    checkImmunities(character, errors)
    checkSkill(character.attack, 'attack', character.id, errors)
    if (!character.skills.length) errors.push(`${character.id} 缺少可选技能`)
    for (const skill of character.skills) checkSkill(skill, 'active', character.id, errors)
    for (const [id, stars] of Object.entries(character.skillUnlockStars ?? {})) {
      if (!character.skills.includes(id) || stars === undefined || !Number.isSafeInteger(stars) || stars < 2 || stars > 6) {
        errors.push(`${character.id} 的技能星级规格无效 ${id}`)
      }
    }
    for (const passive of character.passives) {
      checkModifiers(passive.modifiers, passive.id, errors)
      checkReactions(passive.reactions, passive.id, errors)
      checkPassiveRules(passive.rules, passive.id, errors)
    }
  }
  for (const enemy of Object.values(enemies)) {
    checkStats(enemy.stats, enemy.id, errors)
    checkImmunities(enemy, errors)
    checkSkill(enemy.attack, 'attack', enemy.id, errors)
    for (const skill of enemy.skills ?? []) checkSkill(skill, 'active', enemy.id, errors)
    for (const trigger of enemy.triggers ?? []) {
      checkSkill(trigger.skill, 'active', enemy.id, errors)
      const when = trigger.when
      const valid = 'at' in when
        ? Number.isFinite(when.at) && when.at >= 0 && (when.every === undefined || (Number.isFinite(when.every) && when.every > 0))
        : when.hpBelow >= 0 && when.hpBelow <= 1
      if (!valid) errors.push(`${enemy.id} 的技能触发时机无效`)
      if (trigger.pauseWhileStatus?.some(id => !Object.hasOwn(statuses, id))) {
        errors.push(`${enemy.id} 的技能暂停条件包含未知状态`)
      }
    }
  }
  for (const skill of Object.values(skills)) {
    const cost = skill.energy ?? COMBAT_RULES.maxEnergy
    checkBooleanFlags([skill.allowManualAim, skill.interceptable, skill.autoNeedsInterception], skill.id, errors)
    if (skill.autoNeedsInterception && skill.type !== 'active') errors.push(`${skill.id} 的自动截击条件只支持主动技能`)
    if (skill.interceptable) {
      const [hit, ...attached] = skill.effects
      const hasDamage = hit?.type === 'damage' && falloffMultiplier(hit.falloff, 0) > 0 &&
        (hit.specialMultiplier ?? 1) > 0 && ((hit.flat ?? 0) > 0 ||
          (hit.terms?.some(term => term.scale > 0 || (term.perStack ?? 0) > 0) ?? (hit.scale ?? 1) > 0))
      if (skill.type !== 'active' || skill.target !== 'enemy' || skill.area?.shape !== 'lane' ||
        skill.area.maxTargets === 1 || skill.area.hitPerCell || !hasDamage || (hit.hits ?? 1) !== 1 ||
        (hit.source !== undefined && hit.source !== 'skill') || attached.some(effect => effect.type !== 'status')) {
        errors.push(`${skill.id} 的可截击贯穿需要单段纵向伤害，可在命中后附加状态`)
      }
    }
    if (!Number.isFinite(cost) || cost < 0) errors.push(`${skill.id} 的能量消耗无效`)
    if (skill.energyCap !== undefined && (!Number.isFinite(skill.energyCap) || skill.energyCap < cost)) errors.push(`${skill.id} 的能量上限无效`)
    if (skill.telegraph !== undefined && (skill.type !== 'active' || !Number.isFinite(skill.telegraph) || skill.telegraph <= 0)) {
      errors.push(`${skill.id} 的预警时长无效`)
    }
    checkFollowUp(skill, errors)
    if (skill.spendStatus !== undefined && (skill.type !== 'active' || !Object.hasOwn(statuses, skill.spendStatus))) {
      errors.push(`${skill.id} 的施放消耗状态无效`)
    }
    if (skill.hpCost && (skill.type !== 'active' || !(skill.hpCost.fraction > 0 && skill.hpCost.fraction <= 1) ||
      !Number.isFinite(skill.hpCost.minHp) || skill.hpCost.minHp < 1)) {
      errors.push(`${skill.id} 的生命消耗配置无效`)
    }
    checkEffects(skill.effects, skill.id, errors, skill.spendStatus)
    if (skill.selfEffects) checkEffects(skill.selfEffects, skill.id, errors, skill.spendStatus)
    if (skill.area?.center === 'cell' && !skill.area.cell) errors.push(`${skill.id} 缺少范围中心格`)
    if (skill.area?.maxTargets !== undefined && (!Number.isSafeInteger(skill.area.maxTargets) || skill.area.maxTargets <= 0)) {
      errors.push(`${skill.id} 的范围目标数量无效`)
    }
    if (skill.preferTargetStatus !== undefined && !Object.hasOwn(statuses, skill.preferTargetStatus)) {
      errors.push(`${skill.id} 的优先目标状态未知 ${skill.preferTargetStatus}`)
    }
    checkConditions(skill.conditions, skill.id, errors)
  }
  for (const status of Object.values(statuses)) {
    checkImmunities(status, errors)
    checkModifiers(status.modifiers, status.id, errors)
    if (status.duration !== null && (!Number.isFinite(status.duration) || status.duration <= 0)) errors.push(`${status.id} 持续时间必须为有限正数或全场持续`)
    if (status.maxStacks !== undefined && (!Number.isSafeInteger(status.maxStacks) || status.maxStacks <= 0)) errors.push(`${status.id} 的叠层上限无效`)
    if (status.firstDirectHitReduction !== undefined && !(status.firstDirectHitReduction > 0 && status.firstDirectHitReduction <= 1)) {
      errors.push(`${status.id} 的单次直伤减免无效`)
    }
    checkReactions(status.reactions, status.id, errors)
    if (status.period) {
      if (!Number.isFinite(status.period.every) || status.period.every <= 0) errors.push(`${status.id} 周期间隔必须为有限正数`)
      checkEffects(status.period.effects, status.id, errors)
    }
  }

  for (const [id, rarity] of Object.entries(equipmentRarities)) {
    if (rarity.upgradeCosts.length !== rarity.maxLevel || rarity.upgradeCosts.some(cost => !Number.isSafeInteger(cost) || cost <= 0)) {
      errors.push(`${id} 的强化经验曲线无效`)
    }
    if (!(Number.isFinite(rarity.baseBudget) && rarity.baseBudget > 0 &&
      Number.isFinite(rarity.mainBudget) && rarity.mainBudget > 0 &&
      rarity.refundRate >= 0 && rarity.refundRate <= 1 && Number.isSafeInteger(rarity.affixCount) && rarity.affixCount >= 0)) {
      errors.push(`${id} 的品质成长配置无效`)
    }
  }
  for (const roll of equipmentAffixValues) checkRoll(roll, '通用副词条', errors)
  if (new Set(equipmentAffixValues.map(roll => roll.stat)).size !== equipmentAffixValues.length) errors.push('通用副词条池有重复属性')

  const setRarityRanges = new Map<string, { min: number; max: number }>()
  for (const [id, set] of Object.entries(sets)) {
    const hasKind = Object.hasOwn(setMinimumRarity, set.kind)
    const min = Object.hasOwn(equipmentRarities, set.minRarity) ? equipmentRarities[set.minRarity] : undefined
    const max = Object.hasOwn(equipmentRarities, set.maxRarity) ? equipmentRarities[set.maxRarity] : undefined
    if (!hasKind) errors.push(`${id} 的套装机制类型无效`)
    if (!min || !max || min.stars > max.stars) {
      errors.push(`${id} 的套装品质区间无效`)
    } else {
      setRarityRanges.set(id, { min: min.stars, max: max.stars })
      if (hasKind) {
        const floor = equipmentRarities[setMinimumRarity[set.kind]]
        if (min.stars < floor.stars) errors.push(`${id} 的机制类型要求最低品质为 ${floor.name} 或更高`)
      }
    }
    const sizes = new Set(set.bonuses.map(bonus => bonus.pieces))
    if (sizes.size !== set.bonuses.length || [...sizes].some(size => !Number.isInteger(size) || size < 1 || size > equipmentArmorSlots.length)) {
      errors.push(`${id} 的套装件数无效`)
    }
    for (const bonus of set.bonuses) {
      checkModifiers(bonus.modifiers, id, errors)
      if (bonus.rules && (set.kind === 'stats' || !bonus.description.trim())) errors.push(`${id} 的套装触发规则缺少描述或品质不符`)
      checkPassiveRules(bonus.rules, id, errors)
    }
  }

  for (const template of Object.values(equipmentTemplates)) {
    if (!equipmentSlots.some(slot => slot.id === template.slot)) {
      errors.push(`${template.id} 的装备部位无效`)
      continue
    }
    if (!template.rarities.length || template.rarities.some(rarity => !Object.hasOwn(equipmentRarities, rarity)) || !template.rarities.includes(template.defaultRarity)) {
      errors.push(`${template.id} 的品质范围无效`)
      continue
    }
    if (template.set !== undefined) {
      if (template.slot === 'accessory') errors.push(`${template.id} 的饰品模板不能属于套装`)
      const range = setRarityRanges.get(template.set)
      if (!Object.hasOwn(sets, template.set)) {
        errors.push(`${template.id} 引用了未知套装 ${template.set}`)
      } else if (range && template.rarities.some(rarity => {
        const stars = equipmentRarities[rarity].stars
        return stars < range.min || stars > range.max
      })) {
        errors.push(`${template.id} 的装备品质超出套装 ${template.set} 的品质区间`)
      }
    }
    if (!isEquipmentMainStatAllowed(template, template.defaultMainStat)) errors.push(`${template.id} 的默认主属性无效`)
    for (const rarity of template.rarities) {
      if (equipmentMainStatPools[template.slot].some(stat => getEquipmentAffixRolls(rarity, stat).length < equipmentRarities[rarity].affixCount)) {
        errors.push(`${template.id} 的 ${rarity} 品质副词条池不足`)
      }
    }
  }
  for (const [templateId, effects] of Object.entries(accessoryEffects)) {
    const template = equipmentTemplates[templateId]
    if (!Object.hasOwn(equipmentTemplates, templateId) || template.slot !== 'accessory') {
      errors.push(`${templateId} 的饰品效果必须配置在饰品模板上`)
      continue
    }
    for (const [quality, effect] of Object.entries(effects)) {
      const rarity = quality as EquipmentRarity
      const name = `${templateId}/${rarity}`
      if (!Object.hasOwn(equipmentRarities, rarity) || !template.rarities.includes(rarity)) {
        errors.push(`${name} 的饰品效果品质超出模板范围`)
        continue
      }
      if (!effect || !Object.hasOwn(accessoryMinimumRarity, effect.kind) ||
        equipmentRarities[rarity].stars < equipmentRarities[accessoryMinimumRarity[effect.kind]].stars) {
        errors.push(`${name} 的饰品效果类型与品质不符`)
        continue
      }
      if (!effect.name.trim() || !effect.description.trim() || (!effect.modifiers?.length && !effect.reactions?.length && !effect.rules) ||
        (effect.rules && equipmentRarities[rarity].stars < 4) ||
        (effect.kind === 'fixed' && effect.reactions?.length) ||
        (effect.kind === 'once' && (effect.reactions?.length !== 1 || effect.reactions[0].limit !== 1))) {
        errors.push(`${name} 的饰品效果配置不完整或超出该类型限制`)
      }
      checkModifiers(effect.modifiers, name, errors)
      checkReactions(effect.reactions, name, errors)
      checkPassiveRules(effect.rules, name, errors)
    }
  }
  for (const table of Object.values(lootTables)) {
    if (Object.entries(table.rarityWeights ?? {}).some(([rarity, weight]) => !Object.hasOwn(equipmentRarities, rarity) || !Number.isFinite(weight) || weight <= 0)) {
      errors.push(`${table.id} 的掉落品质权重无效`)
    }
    for (const item of table.fixed ?? []) checkLoot(item, table.id, errors, table.rarityWeights)
    for (const entry of table.chances ?? []) {
      if (!(entry.chance >= 0 && entry.chance <= 1)) errors.push(`${table.id} 的奖励概率无效`)
      checkLoot(entry.item, table.id, errors, table.rarityWeights)
    }
    for (const pool of [table.weighted, table.bonusWeighted]) {
      if (!pool) continue
      if (!Number.isSafeInteger(pool.draws) || pool.draws < 1 || !pool.entries.length) {
        errors.push(`${table.id} 的权重池配置无效`)
      }
      for (const entry of pool.entries) {
        if (!Number.isFinite(entry.weight) || entry.weight <= 0) errors.push(`${table.id} 的掉落权重必须为正数`)
        checkLoot(entry.item, table.id, errors, table.rarityWeights)
      }
    }
  }
  for (const [set, rarity] of Object.entries(huntSetRewards)) {
    checkLoot({ type: 'set', set, rarity }, '深层狩猎', errors)
  }
  for (const [index, chapter] of campaignChapters.entries()) {
    const gate = campaignChapters[index - 1]?.stages.at(-1)
    if (gate && !chapter.stages[0]?.requires?.includes(gate.id)) errors.push(`${chapter.id} 需要先通关 ${gate.id}`)
    if (!huntingStages.some(hunt => hunt.chapterId === chapter.id)) errors.push(`${chapter.id} 缺少本章狩猎`)
    for (const [step, stage] of chapter.stages.entries()) {
      if (stage.number !== `${chapter.number}-${step + 1}` || stages[stage.id] !== stage) {
        errors.push(`${stage.id} 的主线编号无效或关卡 ID 重复`)
      }
    }
  }
  for (const [index, chapter] of hardChapters.entries()) {
    const normal = campaignChapters[index]
    if (chapter.stages.length !== normal.stages.length || chapter.counterpart !== campaignChapters[index + HARD_CHAPTER_OFFSET]) {
      errors.push(`困难${chapter.title} 的关卡数量或对应进度无效`)
    }
    for (const [step, stage] of chapter.stages.entries()) {
      const number = normal.stages[step]?.number
      const gate = step ? chapter.stages[step - 1].id : chapter.counterpart.stages[0].requires?.[0]
      if (stage.id !== `hard-${number}` || stage.number !== `困难 ${number}` || stages[stage.id] !== stage) {
        errors.push(`${stage.id} 的困难主线编号无效或关卡 ID 重复`)
      }
      if (stage.requires?.length !== 1 || stage.requires[0] !== gate) errors.push(`${stage.id} 需要先通关 ${gate}`)
    }
  }
  for (const hunt of huntingStages) {
    if (!campaignChapters.some(chapter => chapter.id === hunt.chapterId)) errors.push(`${hunt.id} 的狩猎章节不存在`)
    if (!hunt.rewardSets.length || new Set(hunt.rewardSets).size !== hunt.rewardSets.length ||
      hunt.rewardSets.some(id => !Object.hasOwn(huntSetRewards, id))) errors.push(`${hunt.id} 的狩猎目标套装无效或重复`)
  }
  for (const [index, stage] of towerStages.entries()) {
    const gate = index === 0 ? crystalStages.at(-1)?.id : towerStages[index - 1].id
    if (stage.floor !== index + 1 || stage.id !== `tower-${stage.floor}` || stages[stage.id] !== stage) {
      errors.push(`${stage.id} 的回响之塔层数或编号无效`)
    }
    if (stage.requires?.length !== 1 || stage.requires[0] !== gate) errors.push(`${stage.id} 需要先通关 ${gate}`)
    const pool = lootTables[stage.lootTable]
    if (stage.forgeDust || stage.weaponDrops?.length || pool?.fixed?.length || pool?.chances?.length ||
        pool?.weighted || pool?.bonusWeighted || !stage.firstClear.length) {
      errors.push(`${stage.id} 的回响之塔奖励必须仅配置在首通掉落中`)
    }
  }

  const stageNumbers = new Set<string>()
  for (const stage of Object.values(stages)) {
    const tower = getTowerStage(stage.id)
    const validNumber = tower ? stage.number === `T-${tower.floor}`
      : getHardChapter(stage.id) ? /^困难 [1-9]\d*-[1-9]\d*$/.test(stage.number)
      : (isHuntStage(stage.id) ? /^H-[1-9]\d*$/ : /^[1-9]\d*-[1-9]\d*$/).test(stage.number)
    if (!validNumber || stageNumbers.has(stage.number)) errors.push(`${stage.id} 的关卡编号无效或重复 ${stage.number}`)
    stageNumbers.add(stage.number)
    if (!lootTables[stage.lootTable]) errors.push(`${stage.id} 引用了未知掉落池 ${stage.lootTable}`)
    if (!Number.isSafeInteger(stage.forgeDust) || stage.forgeDust < 0) errors.push(`${stage.id} 的锻造砂产量无效`)
    if (!Number.isFinite(stage.timeLimit) || stage.timeLimit <= 0 || !stage.enemies.length) errors.push(`${stage.id} 需要有限正数限时及敌人编成`)
    for (const [source, rule] of Object.entries(stage.energyRules ?? {})) {
      if (!Object.hasOwn(DEFAULT_ENERGY_RULES, source) || (rule.amount !== undefined && (!Number.isFinite(rule.amount) || rule.amount < 0)) ||
        (rule.useRecharge !== undefined && typeof rule.useRecharge !== 'boolean')) errors.push(`${stage.id} 的能量来源配置无效`)
    }
    for (const item of stage.firstClear) checkLoot(item, stage.id, errors, lootTables[stage.lootTable]?.rarityWeights, true)
    for (const templateId of stage.weaponDrops ?? []) {
      if (!Object.hasOwn(weaponTemplates, templateId)) errors.push(`${stage.id} 引用了未知掉落武器 ${templateId}`)
    }
    checkPrerequisites(stage.id, [], errors)
    const occupied = new Set<string>()
    for (const placement of stage.enemies) {
      if (placement.stats) checkStats(placement.stats, stage.id, errors)
      if (placement.statScale !== undefined && (!Number.isFinite(placement.statScale) || placement.statScale <= 0)) errors.push(`${stage.id} 的敌方倍率无效`)
      const enemy = enemies[placement.enemyId]
      if (!enemy) {
        errors.push(`${stage.id} 引用了未知敌人 ${placement.enemyId}`)
        continue
      }
      const lanes = enemy.footprint?.lanes ?? 1
      const depths = enemy.footprint?.depths ?? 1
      if (placement.lane < 0 || placement.depth < 0 || placement.lane + lanes > 3 || placement.depth + depths > 3) {
        errors.push(`${stage.id} 的敌人 ${enemy.id} 超出战场`)
      }
      for (let lane = placement.lane; lane < placement.lane + lanes; lane++) {
        for (let depth = placement.depth; depth < placement.depth + depths; depth++) {
          const key = `${lane}:${depth}`
          if (occupied.has(key)) errors.push(`${stage.id} 的敌人站位重叠 ${key}`)
          occupied.add(key)
        }
      }
    }
  }
  return errors
}

function checkPrerequisites(id: string, path: string[], errors: string[]) {
  if (path.includes(id)) {
    errors.push(`关卡解锁条件存在循环 ${[...path, id].join(' → ')}`)
    return
  }
  if (!stages[id]) {
    errors.push(`${path.at(-1)} 引用了未知前置关卡 ${id}`)
    return
  }
  for (const required of stages[id].requires ?? []) checkPrerequisites(required, [...path, id], errors)
}
