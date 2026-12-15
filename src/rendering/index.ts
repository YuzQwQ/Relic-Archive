import { allCells, getCells } from '../core/grid'
import { activeLowHpDirectDamage } from '../core/passiveRules'
import type { BattleEvent, BattleTelegraph, BattleUnit, Cell, CombatVisual, FocusMarkView, StatusDefinition, Team } from '../core/types'
import { combatNumberAtlases, drawCombatNumber } from './floatingNumbers'

export type AssetKind = 'characters' | 'enemies' | 'bosses' | 'equipment' | 'skills' | 'status' | 'backgrounds' | 'tiles' | 'maps' | 'hud'

export function assetUrl(kind: AssetKind, id: string): string {
  return `${import.meta.env.BASE_URL}assets/${kind}/${encodeURIComponent(id)}.png`
}

export interface BattleScene {
  readonly units: readonly BattleUnit[]
  readonly events: readonly BattleEvent[]
  getTelegraphs?: () => readonly BattleTelegraph[]
  getFocusMarks?: () => readonly FocusMarkView[]
  readonly statuses?: Readonly<Record<string, StatusDefinition>>
}

interface Animation {
  event: BattleEvent
  startedAt: number
  duration: number
}

interface Point {
  x: number
  y: number
}

const WIDTH = 480
const HEIGHT = 220
const CELL_WIDTH = 40
const CELL_HEIGHT = 46
const characterCutoutScale = 1 / 9
const characterCutouts = new Set([
  'grant', 'reina', 'leon', 'sylvie', 'fia', 'elsa', 'lucien', 'vesper',
  'bran', 'marta', 'nora', 'hettie', 'mira', 'sera', 'herd', 'liv', 'oren',
])
const characterFeetPadding = 1
// Effect positions are measured in pixels from the top left of each source PNG.
const martaBladeStitches = [[260, 71], [247, 92], [229, 114]] as const
const seraBottleLight = { x: 214, y: 145 }
const herdSpearFoot = { x: 173, y: 238 }
const teams: Team[] = ['ally', 'enemy']
const visualColors: Record<CombatVisual, string> = {
  attack: '#ed996b', heal: '#afe687', shield: '#91ceec', buff: '#efce78', debuff: '#db98c5', magic: '#caa7ef',
}
const animationTimes: Partial<Record<BattleEvent['type'], number>> = {
  revive: 1250,
  attackBefore: 230, skillBefore: 610, damage: 800, damageAvoided: 630, heal: 800, shield: 660, death: 620, focusFollowUp: 280, intercept: 540,
}

interface FloatingLabel {
  word?: string
  number?: string
}

function floatText(event: BattleEvent): FloatingLabel | undefined {
  if (event.type === 'revive') return { word: '复活', number: `+${Math.round(event.amount ?? 0)}` }
  if (event.type === 'intercept') return { word: '截击' }
  if (event.type === 'damageAvoided') return { word: event.calculation?.outcome === 'immune' ? '免疫' : '闪避' }
  if (event.type === 'damage') {
    const word = event.calculation?.blocked ? '格挡' : undefined
    if (event.amount) return { word, number: `-${Math.round(event.amount)}` }
    if (word) return { word }
    if (event.calculation?.absorbed) return { word: '吸收' }
  }
  if ((event.type === 'heal' || event.type === 'shield') && event.amount) return { number: `+${Math.round(event.amount)}` }
}

function center(team: Team, cell: Cell): Point {
  const x = 176 - 46 * cell.depth
  return { x: team === 'ally' ? x : WIDTH - x, y: 57 + 55 * cell.lane }
}

function unitCenter(unit: BattleUnit): Point {
  const cells = getCells(unit.cell, unit.footprint)
  const points = cells.map((cell) => center(unit.team, cell))
  return {
    x: Math.round(points.reduce((sum, point) => sum + point.x, 0) / points.length),
    y: Math.round(points.reduce((sum, point) => sum + point.y, 0) / points.length),
  }
}

function spritePath(unit: BattleUnit): [AssetKind, string] {
  if (unit.sprite.startsWith('bosses/')) return ['bosses', unit.sprite.slice(7)]
  return [unit.team === 'ally' ? 'characters' : 'enemies', unit.sprite]
}

export class BattlePainter {
  private readonly context: CanvasRenderingContext2D
  private readonly images = new Map<string, HTMLImageElement>()
  private battle?: BattleScene
  private seenSequence = -1
  private animations: Animation[] = []

  constructor(private readonly canvas: HTMLCanvasElement) {
    canvas.width = WIDTH
    canvas.height = HEIGHT
    canvas.style.imageRendering = 'pixelated'
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas 2D unavailable')
    context.imageSmoothingEnabled = false
    this.context = context
  }

  draw(battle: BattleScene, background: string, now = performance.now()): void {
    this.resizeToDisplay()
    if (this.battle !== battle) {
      this.battle = battle
      this.seenSequence = -1
      this.animations = []
    }
    // Visuals may lag or coalesce at high speed. The simulator's clock and event queue are unchanged.
    const recent = battle.events.slice(-192)
    for (const event of recent) {
      if (event.seq <= this.seenSequence) continue
      this.seenSequence = event.seq
      const duration = animationTimes[event.type]
      if (duration) this.animations.push({ event, startedAt: now, duration })
    }
    this.animations = this.animations.filter((animation) => now - animation.startedAt < animation.duration).slice(-120)

    this.drawField(background)
    for (const warning of battle.getTelegraphs?.() ?? []) this.drawTelegraph(warning, battle.units, now)
    for (const animation of this.animations) {
      if (animation.event.type === 'skillBefore') this.drawArea(animation, now)
    }
    for (const unit of battle.units) this.drawUnit(unit, battle, now)
    for (const mark of battle.getFocusMarks?.() ?? []) this.drawFocusMark(mark, battle.units)
    for (const animation of this.animations) {
      if (animation.event.type === 'focusFollowUp') this.drawFollowUpTrail(animation, battle.units, now)
      if (animation.event.type === 'intercept') this.drawInterception(animation, battle.units, now)
    }
    const visiblePerTarget = new Map<string, number>()
    for (const animation of [...this.animations].reverse()) {
      const { targetId } = animation.event
      const label = floatText(animation.event)
      if (!targetId || !label) continue
      const count = visiblePerTarget.get(targetId) ?? 0
      if (count >= 3) continue
      // Don't draw the lethal hit on top of the resurrection message.
      visiblePerTarget.set(targetId, animation.event.type === 'revive' ? 3 : count + 1)
      this.drawEffect(animation, battle.units, now, label)
    }
  }

  private resizeToDisplay(): void {
    const { canvas, context } = this
    const { width, height } = canvas.getBoundingClientRect()
    if (!width || !height) return
    const density = globalThis.devicePixelRatio || 1
    const pixelWidth = Math.max(WIDTH, Math.round(width * density))
    const pixelHeight = Math.max(HEIGHT, Math.round(height * density))
    if (canvas.width === pixelWidth && canvas.height === pixelHeight) return
    canvas.width = pixelWidth
    canvas.height = pixelHeight
    // Resizing clears the context state. Keep layout in logical battle coordinates.
    context.setTransform(pixelWidth / WIDTH, 0, 0, pixelHeight / HEIGHT, 0, 0)
    context.imageSmoothingEnabled = false
  }

  private image(kind: AssetKind, id: string): HTMLImageElement | undefined {
    return this.loadImage(assetUrl(kind, id))
  }

  private loadImage(url: string): HTMLImageElement | undefined {
    let image = this.images.get(url)
    if (!image) {
      image = new Image()
      image.src = url
      this.images.set(url, image)
    }
    return image.complete && image.naturalWidth > 0 ? image : undefined
  }

  private drawField(background: string): void {
    const ctx = this.context
    ctx.fillStyle = '#182321'
    ctx.fillRect(0, 0, WIDTH, HEIGHT)
    const scene = this.image('backgrounds', background)
    if (scene) {
      const scale = Math.max(1, Math.ceil(Math.max(WIDTH / scene.naturalWidth, HEIGHT / scene.naturalHeight)))
      const width = scene.naturalWidth * scale
      const height = scene.naturalHeight * scale
      ctx.drawImage(scene, Math.floor((WIDTH - width) / 2), Math.floor((HEIGHT - height) / 2), width, height)
    }
    ctx.fillStyle = '#0a1614a8'
    ctx.fillRect(0, 0, WIDTH, HEIGHT)
    const tile = this.image('tiles', 'ground')
    const pattern = tile && ctx.createPattern(tile, 'repeat')
    for (const team of teams) {
      for (const cell of allCells()) {
        const { x, y } = center(team, cell)
        const left = x - CELL_WIDTH / 2
        const top = y - CELL_HEIGHT / 2
        ctx.fillStyle = '#101c1add'
        ctx.fillRect(left, top, CELL_WIDTH, CELL_HEIGHT)
        ctx.globalAlpha = .53
        ctx.fillStyle = pattern || '#34453d'
        ctx.fillRect(left + 1, top + 1, CELL_WIDTH - 2, CELL_HEIGHT - 2)
        ctx.globalAlpha = 1
        ctx.strokeStyle = team === 'ally' ? '#81936e80' : '#9a826a88'
        ctx.strokeRect(left + .5, top + .5, CELL_WIDTH - 1, CELL_HEIGHT - 1)
        ctx.fillStyle = team === 'ally' ? '#a5b68a' : '#bc9977'
        ctx.fillRect(left, top, 2, 2)
        ctx.fillRect(left + CELL_WIDTH - 2, top + CELL_HEIGHT - 2, 2, 2)
        ctx.fillStyle = '#d0b78d32'
        ctx.fillRect(x - 1, y - 1, 2, 2)
      }
      ctx.font = '8px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillStyle = team === 'ally' ? '#d2dec4' : '#e8c6a4'
      ctx.fillText(team === 'ally' ? '我方阵地' : '敌方阵地', center(team, { lane: 0, depth: 1 }).x, 17)
    }
    for (let y = 37; y < 191; y += 8) {
      if (y > 98 && y < 130) continue
      ctx.fillStyle = '#ddba7757'
      ctx.fillRect(WIDTH / 2, y, 1, 3)
    }
    ctx.save()
    ctx.translate(WIDTH / 2, HEIGHT / 2)
    ctx.rotate(Math.PI / 4)
    ctx.strokeStyle = '#d4b97988'
    ctx.strokeRect(-7, -7, 14, 14)
    ctx.strokeRect(-3, -3, 6, 6)
    ctx.restore()
    ctx.font = '7px monospace'
    ctx.fillStyle = '#cad2af9c'
    for (const team of teams) {
      ctx.fillText('前', center(team, { lane: 2, depth: 0 }).x, 209)
      ctx.fillText('中', center(team, { lane: 2, depth: 1 }).x, 209)
      ctx.fillText('后', center(team, { lane: 2, depth: 2 }).x, 209)
    }
  }

  private drawArea({ event, startedAt, duration }: Animation, now: number): void {
    if (!event.area) return
    const ctx = this.context
    const strength = 1 - (now - startedAt) / duration
    const color = visualColors[event.visual ?? 'magic']
    ctx.save()
    for (const cell of event.area.cells) {
      const { x, y } = center(event.area.team, cell)
      const left = x - CELL_WIDTH / 2
      const top = y - CELL_HEIGHT / 2
      ctx.fillStyle = color
      ctx.globalAlpha = strength * .23
      ctx.fillRect(left, top, CELL_WIDTH, CELL_HEIGHT)
      ctx.strokeStyle = color
      ctx.globalAlpha = strength
      ctx.strokeRect(left + .5, top + .5, CELL_WIDTH - 1, CELL_HEIGHT - 1)
      const radius = 4 + Math.floor(12 * (1 - strength))
      ctx.strokeRect(x - radius + .5, y - radius + .5, radius * 2 - 1, radius * 2 - 1)
    }
    ctx.restore()
  }

  private drawTelegraph(warning: BattleTelegraph, units: readonly BattleUnit[], now: number) {
    const ctx = this.context
    const { area, targetId } = warning
    const target = units.find(unit => unit.id === targetId && unit.alive)
    const intensity = warning.paused ? .45 : .75 + .23 * Math.sin(now / 130)
    ctx.save()
    for (const cell of area.cells) {
      const { x, y } = center(area.team, cell)
      const left = x - CELL_WIDTH / 2
      const top = y - CELL_HEIGHT / 2
      ctx.fillStyle = '#e67946'
      ctx.globalAlpha = intensity * .26
      ctx.fillRect(left + 1, top + 1, CELL_WIDTH - 2, CELL_HEIGHT - 2)
      ctx.globalAlpha = intensity
      ctx.strokeStyle = '#f2a66c'
      ctx.strokeRect(left + .5, top + .5, CELL_WIDTH - 1, CELL_HEIGHT - 1)
    }
    if (target) {
      const { x, y } = unitCenter(target)
      ctx.globalAlpha = intensity
      ctx.strokeStyle = '#ffcd83'
      ctx.strokeRect(x - 10.5, y - 13.5, 21, 22)
    }
    ctx.restore()
  }

  private drawFocusMark(mark: FocusMarkView, units: readonly BattleUnit[]) {
    const target = units.find(unit => unit.id === mark.targetId && unit.alive)
    if (!target) return
    const ctx = this.context
    ctx.save()
    ctx.strokeStyle = '#76d7cf'
    for (const cell of getCells(target.cell, target.footprint)) {
      const { x, y } = center(target.team, cell)
      ctx.strokeRect(x - CELL_WIDTH / 2 + 1.5, y - CELL_HEIGHT / 2 + 1.5, CELL_WIDTH - 3, CELL_HEIGHT - 3)
    }
    const { x, y } = center(target.team, target.cell)
    const left = x + CELL_WIDTH / 2 - 20
    const top = y - CELL_HEIGHT / 2 + 2
    ctx.fillStyle = '#142d2d'
    ctx.fillRect(left, top, 18, 10)
    ctx.font = 'bold 8px monospace'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#b8f5e3'
    ctx.fillText(`${mark.responders.length}/${mark.requiredAllies}`, left + 9, top + 8)
    ctx.restore()
  }

  private drawInterception({ event, startedAt, duration }: Animation, units: readonly BattleUnit[], now: number) {
    const from = units.find(unit => unit.id === event.interception?.attackerId)
    const original = units.find(unit => unit.id === event.targetId)
    const guard = units.find(unit => unit.id === event.sourceId)
    if (!from || !original || !guard) return
    const start = unitCenter(from)
    const bend = unitCenter(original)
    const end = unitCenter(guard)
    const progress = (now - startedAt) / duration
    const reach = Math.min(1, progress * 3)
    const ctx = this.context
    ctx.save()
    ctx.strokeStyle = '#eec580'
    ctx.globalAlpha = 1 - progress
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(start.x, start.y - 6)
    ctx.lineTo(bend.x, bend.y - 6)
    ctx.lineTo(bend.x + (end.x - bend.x) * reach, bend.y - 6 + (end.y - bend.y) * reach)
    ctx.stroke()
    ctx.restore()
  }

  private drawFollowUpTrail({ event, startedAt, duration }: Animation, units: readonly BattleUnit[], now: number) {
    const source = units.find(unit => unit.id === event.sourceId)
    const target = units.find(unit => unit.id === event.targetId)
    if (!source || !target) return
    const from = unitCenter(source)
    const to = unitCenter(target)
    from.x += source.team === 'ally' ? 10 : -10
    from.y += 1
    to.y -= 7
    const progress = (now - startedAt) / duration
    const tail = Math.max(0, progress - .22)
    const dx = to.x - from.x
    const dy = to.y - from.y
    const ctx = this.context
    ctx.save()
    ctx.strokeStyle = '#b8f5e3'
    ctx.globalAlpha = 1 - progress * .5
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(from.x + dx * tail, from.y + dy * tail)
    ctx.lineTo(from.x + dx * progress, from.y + dy * progress)
    ctx.stroke()
    ctx.restore()
  }

  private drawUnit(unit: BattleUnit, battle: BattleScene, now: number): void {
    const recent = this.animations.filter(({ event }) => event.targetId === unit.id || event.sourceId === unit.id).reverse()
    const attack = recent.find(({ event }) => event.sourceId === unit.id && event.type === 'attackBefore')
    const cast = recent.find(({ event }) => event.sourceId === unit.id && event.type === 'skillBefore')
    const hit = recent.find(({ event, startedAt }) => event.targetId === unit.id && event.type === 'damage' && now - startedAt < 150)
    const death = !unit.alive && recent.find(({ event }) => event.targetId === unit.id && event.type === 'death')
    if (!unit.alive && !death) return

    const ctx = this.context
    const { x, y } = unitCenter(unit)
    const [folder, sprite] = spritePath(unit)
    const spriteImage = this.image(folder, sprite)
    const picture = spriteImage ?? this.image(unit.team === 'ally' ? 'characters' : 'enemies', unit.team === 'ally' ? 'support' : 'raider')
    const motion = Math.round(Math.sin(now / 180 + x * .1 + y * .13))
    const advance = attack ? Math.round(8 * Math.sin(Math.PI * (now - attack.startedAt) / attack.duration)) : 0
    const shake = hit ? Math.round(2 * Math.sin((now - hit.startedAt) * .13)) : 0
    const drawX = x + shake + (unit.team === 'ally' ? advance : -advance)
    const down = death ? Math.floor(8 * (now - death.startedAt) / death.duration) : 0
    const baseline = y + 6 + motion + down
    const width = unit.footprint?.depths ?? 1
    const height = unit.footprint?.lanes ?? 1
    const meterWidth = 28 + 16 * (width - 1)

    ctx.save()
    ctx.globalAlpha = death ? .77 - .77 * (now - death.startedAt) / death.duration : 1
    if (death) ctx.filter = 'grayscale(1)'
    ctx.fillStyle = '#050d0bac'
    ctx.beginPath()
    ctx.ellipse(drawX, y + 6, 12 + (width - 1) * 11, 3 + (width - 1), 0, 0, Math.PI * 2)
    ctx.fill()
    if (unit.alive && unit.statuses.some(status => status.id === 'liv-bell-guard')) {
      ctx.strokeStyle = '#99ffdc'
      ctx.beginPath()
      ctx.ellipse(drawX, baseline + 1, 15, 4, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = '#ffefb9'
      for (let i = 0; i < 5; i++) {
        const sparkleX = drawX + (i % 2 ? 14 : -15)
        const sparkleY = baseline - Math.floor((now / 36 + i * 6) % 30)
        ctx.fillRect(sparkleX - 1, sparkleY, 3, 1)
        ctx.fillRect(sparkleX, sparkleY - 1, 1, 3)
      }
    }
    if (unit.shield > 0) {
      ctx.strokeStyle = '#98d5efc9'
      ctx.beginPath()
      ctx.ellipse(drawX, baseline - 12 - (height - 1) * 10, 16 + (width - 1) * 12, 15 + (height - 1) * 12, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    if (picture) {
      const characterScale = folder === 'characters' && spriteImage && characterCutouts.has(sprite) ? characterCutoutScale : undefined
      const scale = characterScale ?? Math.max(1, Math.min(2, Math.floor(
        Math.min((34 + 32 * (width - 1)) / picture.naturalWidth, (39 + 31 * (height - 1)) / picture.naturalHeight),
      )))
      const spriteWidth = Math.round(scale * picture.naturalWidth)
      const spriteHeight = Math.round(scale * picture.naturalHeight)
      const padding = characterScale === undefined ? 0 : characterFeetPadding
      const spriteX = Math.floor(drawX - spriteWidth / 2)
      const spriteY = baseline - spriteHeight + (height - 1) * 16 + padding
      if (hit && unit.alive) ctx.filter = 'brightness(1.55) saturate(0.5)'
      if (cast && !hit && unit.alive) ctx.filter = 'brightness(1.28)'
      ctx.drawImage(picture, spriteX, spriteY, spriteWidth, spriteHeight)
      ctx.filter = 'none'
      const brace = sprite === 'herd' && spriteImage && unit.alive &&
        unit.passives?.find(passive => passive.rules?.bridgeGuard)?.rules?.bridgeGuard?.stance
      if (brace && unit.statuses.some(status => status.id === brace)) {
        const footX = spriteX + Math.round(herdSpearFoot.x * scale)
        const footY = spriteY + Math.round(herdSpearFoot.y * scale)
        ctx.fillStyle = '#eec580'
        ctx.fillRect(footX, footY - 1, 1, 2)
        ctx.fillRect(footX - 3, footY + 1, 7, 1)
      }
      const charges = sprite === 'sera' && spriteImage && unit.alive &&
        unit.passives?.find(passive => passive.rules?.arcaneCharges)?.rules?.arcaneCharges
      if (charges) {
        const lightX = spriteX + Math.round(seraBottleLight.x * scale)
        const lightY = spriteY + Math.round(seraBottleLight.y * scale)
        const layers = unit.statuses.find(status => status.id === charges.status)?.layers ?? 0
        const maxLayers = battle.statuses?.[charges.status]?.maxStacks ?? 1
        if (layers === maxLayers) {
          ctx.fillStyle = '#f7c96b'
          ctx.fillRect(lightX - 3, lightY, 7, 1)
          ctx.fillRect(lightX - 2, lightY + 1, 2, 1)
        }
        ctx.fillStyle = '#fff5cc'
        ctx.fillRect(lightX - 1, lightY, 2, 1)
      }
      if (folder === 'characters' && sprite === 'marta' && spriteImage && activeLowHpDirectDamage(unit)) {
        for (const [x, y] of martaBladeStitches) {
          const stitchX = spriteX + Math.round(x * scale)
          const stitchY = spriteY + Math.round(y * scale)
          ctx.fillStyle = '#a13d30'
          ctx.fillRect(stitchX - 1, stitchY, 2, 1)
          ctx.fillStyle = '#f98c55'
          ctx.fillRect(stitchX, stitchY, 1, 1)
        }
      }
    } else {
      ctx.fillStyle = unit.team === 'ally' ? '#9eb080' : '#bc916c'
      ctx.fillRect(drawX - 5, baseline - 17, 11, 15)
    }
    ctx.restore()
    if (!unit.alive) return

    const energyLimit = Math.max(1, unit.energyCap)
    const barX = x - Math.floor(meterWidth / 2)
    const barY = y + 9 + (height - 1) * 16
    const hpRatio = unit.hp / unit.attributes.maxHp
    this.drawMeter(barX, barY, meterWidth, hpRatio, unit.team === 'ally' ? '#a5c384' : '#d18976')
    this.drawMeter(barX, barY + 4, meterWidth, unit.energy / energyLimit, '#deb56e')
    if (unit.shield > 0) {
      this.drawMeter(barX, barY - 4, meterWidth, unit.shield / unit.attributes.maxHp, '#99d4ed')
    }
    ctx.font = '7px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#d7e1cd'
    ctx.fillText(unit.name, x, barY + 13, meterWidth + 11)

    const statusLimit = width === 1 ? 2 : 4
    for (const [index, status] of unit.statuses.slice(0, statusLimit).entries()) {
      const definition = battle.statuses?.[status.id]
      const debuff = definition?.modifiers?.some((modifier) => modifier.value < 0) || definition?.stun
      const iconId = definition?.icon ?? (debuff ? 'debuff' : 'buff')
      const icon = this.image('status', iconId)
      const left = x - 8 * Math.min(statusLimit, unit.statuses.length) + index * 16
      const top = y - 32 - (height - 1) * 14
      if (icon) ctx.drawImage(icon, left, top)
      else {
        ctx.fillStyle = visualColors[debuff ? 'debuff' : 'buff']
        ctx.fillRect(left + 5, top + 4, 6, 6)
      }
      if (status.layers > 1) {
        ctx.fillStyle = '#ffefc4'
        ctx.fillText(String(status.layers), left + 13, top + 14)
      }
    }
  }

  private drawMeter(x: number, y: number, width: number, ratio: number, color: string): void {
    const ctx = this.context
    ctx.fillStyle = '#071210'
    ctx.fillRect(x, y, width, 3)
    ctx.fillStyle = color
    ctx.fillRect(x + 1, y + 1, Math.floor((width - 2) * Math.min(1, Math.max(0, ratio))), 1)
  }

  private drawEffect({ event, startedAt, duration }: Animation, units: readonly BattleUnit[], now: number, label: FloatingLabel): void {
    const target = units.find((unit) => unit.id === event.targetId)
    if (!target) return
    const ctx = this.context
    const { x, y } = unitCenter(target)
    const progress = (now - startedAt) / duration
    const healing = event.type === 'heal' || event.type === 'revive'
    const visual = healing ? 'heal' : event.type === 'shield' ? 'shield'
      : event.calculation?.blocked || event.type === 'damageAvoided' ? 'shield'
      : event.calculation?.damageType === 'magic' ? 'magic' : 'attack'
    const color = event.type === 'intercept' || event.critical ? '#ffe3a1' : visualColors[visual]
    const spread = 6 + progress * 13
    ctx.save()
    ctx.fillStyle = color
    ctx.globalAlpha = Math.max(0, 1 - progress * 1.1)
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3 + event.seq
      const px = Math.round(x + Math.cos(angle) * spread)
      const py = Math.round(y + Math.sin(angle) * spread - 4)
      ctx.fillRect(px, py, 2, 2)
      if (healing) {
        ctx.fillRect(px - 1, py, 4, 1)
        ctx.fillRect(px, py - 1, 1, 4)
      }
    }
    ctx.font = event.critical ? 'bold 12px monospace' : 'bold 10px monospace'
    ctx.strokeStyle = '#15201a'
    ctx.lineWidth = 2
    const shift = event.type === 'revive' ? 0 : (event.seq % 5 - 2) * 5
    const top = event.type === 'revive' ? Math.round(y - 25 - 5 * progress) : Math.round(y - 13 - 22 * progress - (event.seq % 3) * 4)
    if (event.type === 'revive') ctx.globalAlpha = Math.min(1, (1 - progress) * 3)
    const style = healing ? 'heal' : event.type === 'shield' ? 'shield' : event.critical ? 'critical' : 'damage'
    const atlas = label.number ? this.loadImage(combatNumberAtlases[style]) : undefined
    if (!atlas || !label.number || !drawCombatNumber(ctx, atlas, label.number, x + shift, top, label.word)) {
      ctx.textAlign = 'center'
      const text = [label.word, label.number?.replace('-', '−')].filter(Boolean).join(' ')
      ctx.strokeText(text, x + shift, top)
      ctx.fillText(text, x + shift, top)
    }
    ctx.restore()
  }
}
