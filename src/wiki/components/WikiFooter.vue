<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref, watch} from 'vue'
import {computeCanopyDimensions, footerFillPath, footerStrokePath, generateFooterLeaves} from '../canopy'
import {getPetalSpritesForPlank} from '../catalog'
import type {WikiPlankBg} from '../catalog'

const props = defineProps<{
  plankId: WikiPlankBg['id']
}>()

const footerRef = ref<HTMLElement>()
const innerRef = ref<HTMLElement>()
const leafCanvas = ref<HTMLCanvasElement>()

defineExpose({rootEl: footerRef})

const measuredWidth = ref(1280)
const measuredBaseHeight = ref(80)

let resizeObserver: ResizeObserver | undefined
let disposed = false
let images: (HTMLImageElement | null)[] = []

const dims = computed(() => computeCanopyDimensions(measuredWidth.value, measuredBaseHeight.value))
const svgHeight = computed(() => dims.value.archDrop + dims.value.baseHeight)
const canvasHeight = computed(() => dims.value.overhang + dims.value.archDrop + dims.value.baseHeight)
const fillPath = computed(() => footerFillPath(dims.value))
const strokePath = computed(() => footerStrokePath(dims.value))

function drawLeaves() {
  const el = leafCanvas.value
  if (!el || !images.length) return

  const d = dims.value
  const cssW = d.width
  const cssH = d.overhang + d.archDrop + d.baseHeight
  const dpr = Math.min(window.devicePixelRatio || 1, 2)

  el.width = Math.max(1, Math.round(cssW * dpr))
  el.height = Math.max(1, Math.round(cssH * dpr))
  el.style.width = `${cssW}px`
  el.style.height = `${cssH}px`

  const ctx = el.getContext('2d')
  if (!ctx) return

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, cssW, cssH)
  ctx.imageSmoothingEnabled = false

  const {weightedIndices} = getPetalSpritesForPlank(props.plankId)
  const stamps = generateFooterLeaves(d, weightedIndices)

  for (const stamp of stamps) {
    const img = images[stamp.spriteIndex]
    if (!img) continue
    ctx.save()
    ctx.globalAlpha = stamp.alpha
    if (stamp.overhang) {
      ctx.shadowColor = 'rgba(58, 35, 40, 0.18)'
      ctx.shadowBlur = 3
      ctx.shadowOffsetY = 2
    }
    ctx.translate(stamp.x, stamp.y)
    ctx.rotate(stamp.angle)
    if (stamp.flipX) ctx.scale(-1, 1)
    ctx.drawImage(img, -stamp.size / 2, -stamp.size / 2, stamp.size, stamp.size)
    ctx.restore()
  }
}

function measureLayout() {
  const footerEl = footerRef.value
  const innerEl = innerRef.value
  if (!footerEl || !innerEl) return

  measuredWidth.value = Math.max(1, Math.round(footerEl.clientWidth || window.innerWidth))
  measuredBaseHeight.value = Math.max(64, Math.round(innerEl.offsetHeight || 80))

  drawLeaves()
}

watch(() => props.plankId, () => {
  drawLeaves()
})

onMounted(async () => {
  measureLayout()

  resizeObserver = new ResizeObserver(measureLayout)
  if (footerRef.value) resizeObserver.observe(footerRef.value)
  if (innerRef.value) resizeObserver.observe(innerRef.value)

  const {urls} = getPetalSpritesForPlank(props.plankId)
  const loaded = await Promise.all(
    urls.map(src => new Promise<HTMLImageElement | null>(resolve => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => resolve(null)
      img.src = src
    })),
  )
  if (disposed) return
  images = loaded
  drawLeaves()
})

onBeforeUnmount(() => {
  disposed = true
  resizeObserver?.disconnect()
})
</script>

<template>
  <footer ref="footerRef" class="wiki-footer">
    <svg
      class="wiki-footer__shape"
      :viewBox="`0 0 ${dims.width} ${svgHeight}`"
      :style="{height: `${svgHeight}px`}"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path class="wiki-footer__fill" :d="fillPath" />
      <path class="wiki-footer__stroke" :d="strokePath" />
    </svg>

    <canvas
      ref="leafCanvas"
      class="wiki-footer__leaves"
      :style="{height: `${canvasHeight}px`}"
      aria-hidden="true"
    />

    <div ref="innerRef" class="wiki-footer__inner">
      <div class="wiki-footer__pill">
        <strong>织影落花 Wiki</strong>
      </div>
      <div class="wiki-footer__pill">
        <p class="wiki-footer__note">
          Minecraft 相关资产权利归 Mojang Studios / Microsoft 所有。
        </p>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.wiki-footer {
  position: relative;
  z-index: 1;
  margin-top: 24px;
  background: transparent;
  overflow: visible;
}

.wiki-footer__shape {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  pointer-events: none;
  overflow: visible;
  z-index: 0;
}

.wiki-footer__fill {
  fill: var(--theme-footer-bg, #efe0e3);
  filter: drop-shadow(0 -6px 12px var(--theme-header-shadow, rgba(74, 46, 52, 0.14)));
}

.wiki-footer__stroke {
  fill: none;
  stroke: var(--theme-border, #c5a3aa);
  stroke-width: 2;
}

.wiki-footer__leaves {
  position: absolute;
  bottom: 0;
  left: 0;
  pointer-events: none;
  z-index: 1;
  image-rendering: pixelated;
}

.wiki-footer__inner {
  position: relative;
  z-index: 2;
  max-width: 1320px;
  margin: 0 auto;
  padding: 26px 20px 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.wiki-footer__pill {
  background: color-mix(in srgb, var(--theme-surface, #fbf3f5) 86%, transparent);
  backdrop-filter: blur(4px);
  border: 1px solid var(--theme-border-soft, #cfaeb5);
  padding: 6px 12px;
  box-shadow: 0 2px 8px var(--theme-header-shadow, rgba(74, 46, 52, 0.14));
}

.wiki-footer__pill strong {
  color: var(--theme-ink, #3a2328);
  font-size: 14px;
}

.wiki-footer__note {
  margin: 0;
  font-size: 12px;
  color: var(--theme-muted, #77555d);
  line-height: 1.5;
  max-width: 540px;
}

@media (max-width: 600px) {
  .wiki-footer {
    margin-top: 14px;
  }

  .wiki-footer__inner {
    padding: 20px 14px 22px;
    gap: 10px;
  }
}
</style>
