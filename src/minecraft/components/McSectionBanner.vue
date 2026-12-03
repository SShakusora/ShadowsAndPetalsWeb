<script setup lang="ts">
import {computed, nextTick, onMounted, ref, watch} from 'vue'
import {prepareFont} from '../fonts/font'
import type {PreparedFont} from '../fonts/font'

const props = withDefaults(defineProps<{
  title: string
  scale?: number
  width?: number
  height?: number
  fill?: string
  sprite?: string
  color: string
  secondaryColor: string
  background?: string
  shadowColor?: string
}>(), {
  scale: 3,
  width: 162,
  height: 18,
})

const canvas = ref<HTMLCanvasElement>()
const fontReady = ref(false)
let preparedFont: PreparedFont | undefined
let spriteImage: HTMLImageElement | undefined
let loadedSpriteUrl = ''
let generation = 0

const pixelScale = computed(() => Number.isFinite(props.scale) ? Math.min(8, Math.max(1, Math.round(props.scale))) : 3)
const cssWidth = computed(() => props.width * pixelScale.value)
const cssHeight = computed(() => props.height * pixelScale.value)

async function loadSprite(url: string): Promise<HTMLImageElement | undefined> {
  if (!url) return undefined
  if (loadedSpriteUrl === url && spriteImage) return spriteImage
  return new Promise(resolve => {
    const img = new Image()
    img.onload = () => {
      loadedSpriteUrl = url
      spriteImage = img
      resolve(img)
    }
    img.onerror = () => resolve(undefined)
    img.src = url
  })
}

async function render() {
  const token = ++generation
  const target = canvas.value
  if (!target) return

  const [font, sprite] = await Promise.all([
    preparedFont ? Promise.resolve(preparedFont) : prepareFont([{text: props.title, style: {}}]).catch(() => undefined),
    props.sprite ? loadSprite(props.sprite) : Promise.resolve(undefined),
  ])
  if (token !== generation) return

  if (font) {
    preparedFont = font
    fontReady.value = true
  } else {
    fontReady.value = false
  }

  // Re-ensure glyphs if title changed after initial prepareFont.
  let activeFont = preparedFont
  if (activeFont && props.title) {
    const refreshed = await prepareFont([{text: props.title, style: {}}]).catch(() => activeFont)
    if (token !== generation) return
    activeFont = refreshed
    preparedFont = refreshed
  }

  const dpr = typeof devicePixelRatio === 'number' ? devicePixelRatio || 1 : 1
  const px = Math.max(2, pixelScale.value * dpr)
  const w = props.width
  const h = props.height
  const pw = Math.ceil(w * px)
  const ph = Math.ceil(h * px)

  if (target.width !== pw || target.height !== ph) {
    target.width = pw
    target.height = ph
  }
  const ctx = target.getContext('2d')
  if (!ctx) return

  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, pw, ph)
  ctx.setTransform(px, 0, 0, px, 0, 0)
  ctx.imageSmoothingEnabled = false

  // 1. Optional solid background fill
  if (props.fill) {
    ctx.fillStyle = props.fill
    ctx.fillRect(0, 0, w, h)
  }

  // 2. Optional banner sprite (e.g., creative_tab_sections/nature.png)
  if (sprite) {
    // Cover-crop horizontally centered when the grid has fewer than 9 columns to avoid squishing pixel art.
    const targetRatio = w / h
    const sourceRatio = sprite.width / sprite.height
    if (sourceRatio > targetRatio) {
      const cropW = sprite.height * targetRatio
      const sx = Math.max(0, (sprite.width - cropW) / 2)
      ctx.drawImage(sprite, sx, 0, cropW, sprite.height, 0, 0, w, h)
    } else {
      ctx.drawImage(sprite, 0, 0, w, h)
    }
  }

  if (!activeFont) return

  // 3. Optional title backdrop pill matching CreativeTabBannerRenderer.java
  const titleWidth = activeFont.measure([{text: props.title, style: {}}])
  if (props.background) {
    ctx.fillStyle = props.background
    ctx.fillRect(2, 2, Math.min(w - 4, titleWidth + 8), 14)
  }

  // 4. Shadow pass once, bottom-half secondaryColor pass, then clipped top-half color pass
  const textX = 5
  const textY = 5
  if (props.shadowColor !== 'transparent') {
    activeFont.draw(
      ctx,
      [{text: props.title, style: {color: props.secondaryColor}}],
      textX,
      textY,
      0,
      'only',
      props.shadowColor,
    )
  }
  activeFont.draw(ctx, [{text: props.title, style: {color: props.secondaryColor}}], textX, textY, 0, 'none')

  ctx.save()
  ctx.beginPath()
  ctx.rect(textX, textY, Math.ceil(titleWidth) + 1, 4)
  ctx.clip()
  activeFont.draw(ctx, [{text: props.title, style: {color: props.color}}], textX, textY, 0, 'none')
  ctx.restore()
}

onMounted(() => {
  void nextTick(render)
})

watch(
  () => [props.title, props.scale, props.width, props.height, props.fill, props.sprite, props.color, props.secondaryColor, props.background, props.shadowColor],
  () => { void render() },
)
</script>

<template>
  <div
    class="mc-banner"
    :style="{width: `${cssWidth}px`, height: `${cssHeight}px`}"
  >
    <canvas
      ref="canvas"
      class="mc-banner__canvas"
      :style="{width: `${cssWidth}px`, height: `${cssHeight}px`}"
      aria-hidden="true"
    />
    <span class="mc-banner__sr">{{ title }}</span>
    <span
      v-if="!fontReady"
      class="mc-banner__fallback"
      :style="{background: fill || 'transparent', color}"
      aria-hidden="true"
    >{{ title }}</span>
  </div>
</template>

<style scoped>
.mc-banner {
  position: relative;
  display: block;
  flex: none;
  overflow: hidden;
  image-rendering: pixelated;
}

.mc-banner__canvas {
  display: block;
  image-rendering: pixelated;
}

.mc-banner__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.mc-banner__fallback {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  padding: 0 10px;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.04em;
}
</style>
