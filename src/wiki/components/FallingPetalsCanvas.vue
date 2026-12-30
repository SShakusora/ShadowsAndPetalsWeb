<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref, watch} from 'vue'
import {canopyArchOffset, canopyBottomY, computeCanopyDimensions} from '../canopy'
import {getPetalSpritesForPlank} from '../theme'
import type {WikiPlankBg} from '../theme'
import {loadPetalSpriteSheet} from '../petalSprites'
import type {PetalSpriteSheet} from '../petalSprites'

const props = withDefaults(defineProps<{
  plankId: WikiPlankBg['id']
  baseHeight?: number
  footerEl?: HTMLElement | null
}>(), {
  baseHeight: 60,
  footerEl: null,
})

const canvas = ref<HTMLCanvasElement>()
let frame = 0
let resizeObserver: ResizeObserver | undefined
let disposed = false
let lastTime = 0
let spriteSheet: PetalSpriteSheet | null = null
let weightedPool: number[] = [0]

interface Petal {
  x: number
  y: number
  spawnY: number
  vy: number
  vx: number
  phase: number
  sway: number
  size: number
  angle: number
  spin: number
  alpha: number
  sprite: number
  state: 'falling' | 'settled'
  settleAge: number
  settleDuration: number
  landingDepth: number
  settledRelY: number
}

let petals: Petal[] = []

const PETAL_SIZES = [24, 30, 36]
const PETAL_COUNT = 28

function pickSpriteIndex(): number {
  const pool = weightedPool.length ? weightedPool : [0]
  return pool[Math.floor(Math.random() * pool.length)]!
}

function spawnPetal(width: number, height: number, initial: boolean): Petal {
  const dims = computeCanopyDimensions(width, props.baseHeight)
  const x = initial ? Math.random() * width : Math.random() * (width + 18) - 18
  const clampedX = Math.min(width, Math.max(0, x))
  const edgeY = canopyBottomY(clampedX, dims)
  const spawnY = edgeY - 6 - Math.random() * 14

  let maxY = height
  if (initial && props.footerEl) {
    const footerRect = props.footerEl.getBoundingClientRect()
    if (footerRect.top - dims.archDrop < height && footerRect.bottom > 0) {
      const footerEdgeY = footerRect.top - canopyArchOffset(clampedX, dims)
      maxY = Math.max(edgeY + 20, footerEdgeY - 4)
    }
  }

  const y = initial
      ? edgeY - 4 + Math.random() * Math.max(120, maxY - edgeY)
      : spawnY

  return {
    x,
    y,
    spawnY,
    vy: 18 + Math.random() * 24,
    vx: 10 + Math.random() * 14,
    phase: Math.random() * Math.PI * 2,
    sway: 14 + Math.random() * 20,
    size: PETAL_SIZES[Math.floor(Math.random() * PETAL_SIZES.length)]!,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 1.1,
    alpha: 0.65 + Math.random() * 0.3,
    sprite: pickSpriteIndex(),
    state: 'falling',
    settleAge: 0,
    settleDuration: 3.2 + Math.random() * 2.8,
    landingDepth: -2 + Math.random() * 14,
    settledRelY: 0,
  }
}

function stop() {
  if (frame) {
    cancelAnimationFrame(frame)
    frame = 0
  }
}

function resize() {
  const el = canvas.value
  if (!el) return
  const width = Math.max(1, el.clientWidth)
  const height = Math.max(1, el.clientHeight)
  el.width = width
  el.height = height
  if (!petals.length && spriteSheet) {
    petals = Array.from({length: PETAL_COUNT}, () => spawnPetal(width, height, true))
  }
}

function tick(now: number) {
  frame = 0
  if (disposed || document.hidden || !canvas.value || !spriteSheet) return
  const el = canvas.value
  const ctx = el.getContext('2d')
  if (!ctx) return

  const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016
  lastTime = now

  ctx.clearRect(0, 0, el.width, el.height)
  ctx.imageSmoothingEnabled = false

  const dims = computeCanopyDimensions(el.width, props.baseHeight)
  const footerRect = props.footerEl?.getBoundingClientRect() ?? null
  const hasVisibleFooter = !!footerRect && footerRect.top - dims.archDrop < el.height + 40 && footerRect.bottom > 0

  for (let i = 0; i < petals.length; i++) {
    const p = petals[i]!

    if (p.state === 'falling') {
      p.phase += dt * 1.4
      p.y += p.vy * dt
      p.x += (p.vx + Math.sin(p.phase) * p.sway) * dt
      p.angle += p.spin * dt

      if (hasVisibleFooter && footerRect) {
        const clampedX = Math.min(el.width, Math.max(0, p.x))
        const footerEdgeY = footerRect.top - canopyArchOffset(clampedX, dims)
        const landingY = footerEdgeY + p.landingDepth
        if (p.y >= landingY && p.y <= landingY + Math.max(28, p.vy * dt * 2 + 14)) {
          p.state = 'settled'
          p.y = landingY
          p.settledRelY = landingY - footerRect.top
          p.settleAge = 0
        }
      }

      if (p.state === 'falling' && (p.y > el.height + 48 || p.x > el.width + 48)) {
        petals[i] = spawnPetal(el.width, el.height, false)
        continue
      }
    } else {
      if (footerRect) {
        p.y = footerRect.top + p.settledRelY
      }
      p.settleAge += dt
      if (p.settleAge >= p.settleDuration || !footerRect || p.y < -48 || p.y > el.height + 64) {
        petals[i] = spawnPetal(el.width, el.height, false)
        continue
      }
    }

    const petalFrame = spriteSheet.frames[p.sprite]
    if (!petalFrame) continue
    const fade = p.state === 'falling'
        ? Math.min(1, Math.max(0.25, (p.y - p.spawnY) / 18))
        : Math.min(1, Math.max(0, (p.settleDuration - p.settleAge) / 0.9))
    ctx.save()
    ctx.globalAlpha = p.alpha * fade
    ctx.translate(Math.round(p.x), Math.round(p.y))
    ctx.rotate(p.angle)
    ctx.drawImage(
        spriteSheet.image,
        petalFrame.x,
        petalFrame.y,
        petalFrame.w,
        petalFrame.h,
        -p.size / 2,
        -p.size / 2,
        p.size,
        p.size,
    )
    ctx.restore()
  }

  frame = requestAnimationFrame(tick)
}

function start() {
  if (disposed || document.hidden || !spriteSheet || frame) return
  lastTime = 0
  frame = requestAnimationFrame(tick)
}

function onVisibilityChange() {
  if (document.hidden) stop()
  else start()
}

watch(() => props.plankId, (nextPlank) => {
  weightedPool = getPetalSpritesForPlank(nextPlank).weightedIndices
  for (const p of petals) {
    p.sprite = pickSpriteIndex()
  }
})

onMounted(async () => {
  const {weightedIndices} = getPetalSpritesForPlank(props.plankId)
  weightedPool = weightedIndices
  const loaded = await loadPetalSpriteSheet()
  if (disposed || !loaded) return
  spriteSheet = loaded
  resize()

  if (canvas.value) {
    resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas.value)
  }
  document.addEventListener('visibilitychange', onVisibilityChange)
  start()
})

onBeforeUnmount(() => {
  disposed = true
  stop()
  resizeObserver?.disconnect()
  document.removeEventListener('visibilitychange', onVisibilityChange)
})
</script>

<template>
  <canvas ref="canvas" class="falling-petals" aria-hidden="true"/>
</template>

<style scoped>
.falling-petals {
  position: fixed;
  inset: 0;
  z-index: 2;
  width: 100%;
  height: 100%;
  pointer-events: none;
  image-rendering: pixelated;
}
</style>
