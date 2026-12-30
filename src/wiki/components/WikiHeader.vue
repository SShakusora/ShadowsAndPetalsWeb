<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref, watch} from 'vue'
import {canopyFillPath, canopyStrokePath, computeCanopyDimensions, generateCanopyLeaves} from '../canopy'
import type {ColorScheme} from '../colorMode'
import {PAGE_HASH} from '../routes'
import type {WikiPage} from '../routes'
import {getPetalSpritesForPlank} from '../theme'
import type {WikiPlankBg} from '../theme'
import {loadPetalSpriteSheet} from '../petalSprites'
import type {PetalSpriteSheet} from '../petalSprites'

const props = withDefaults(defineProps<{
  plankId: WikiPlankBg['id']
  activePage?: WikiPage
  colorScheme?: ColorScheme
}>(), {
  activePage: 'home',
  colorScheme: 'light',
})

const emit = defineEmits<{
  layoutChange: [baseHeight: number]
  toggleColorScheme: []
}>()

const headerRef = ref<HTMLElement>()
const innerRef = ref<HTMLElement>()
const canopyCanvas = ref<HTMLCanvasElement>()

const measuredWidth = ref(1280)
const measuredBaseHeight = ref(60)
const lastEmittedHeight = ref(0)

let resizeObserver: ResizeObserver | undefined
let disposed = false
let spriteSheet: PetalSpriteSheet | null = null

const dims = computed(() => computeCanopyDimensions(measuredWidth.value, measuredBaseHeight.value))
const svgHeight = computed(() => dims.value.baseHeight + dims.value.archDrop)
const canvasHeight = computed(() => dims.value.baseHeight + dims.value.archDrop + dims.value.overhang)
const fillPath = computed(() => canopyFillPath(dims.value))
const strokePath = computed(() => canopyStrokePath(dims.value))

function drawCanopy() {
  const el = canopyCanvas.value
  if (!el || !spriteSheet) return

  const d = dims.value
  const cssW = d.width
  const cssH = d.baseHeight + d.archDrop + d.overhang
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
  const stamps = generateCanopyLeaves(d, weightedIndices)

  for (const stamp of stamps) {
    const frame = spriteSheet.frames[stamp.spriteIndex]
    if (!frame) continue
    ctx.save()
    ctx.globalAlpha = stamp.alpha
    if (stamp.overhang) {
      ctx.shadowColor = props.colorScheme === 'dark' ? 'rgba(0, 0, 0, 0.45)' : 'rgba(58, 35, 40, 0.18)'
      ctx.shadowBlur = 3
      ctx.shadowOffsetY = 2
    }
    ctx.translate(stamp.x, stamp.y)
    ctx.rotate(stamp.angle)
    if (stamp.flipX) ctx.scale(-1, 1)
    ctx.drawImage(
        spriteSheet.image,
        frame.x,
        frame.y,
        frame.w,
        frame.h,
        -stamp.size / 2,
        -stamp.size / 2,
        stamp.size,
        stamp.size,
    )
    ctx.restore()
  }
}

function measureLayout() {
  const headerEl = headerRef.value
  const innerEl = innerRef.value
  if (!headerEl || !innerEl) return

  const nextWidth = Math.max(1, Math.round(headerEl.clientWidth || window.innerWidth))
  const nextHeight = Math.max(44, Math.round(innerEl.offsetHeight || 60))

  measuredWidth.value = nextWidth
  measuredBaseHeight.value = nextHeight

  if (nextHeight !== lastEmittedHeight.value) {
    lastEmittedHeight.value = nextHeight
    emit('layoutChange', nextHeight)
  }

  drawCanopy()
}

watch(() => [props.plankId, props.colorScheme], () => {
  drawCanopy()
})

onMounted(async () => {
  measureLayout()

  resizeObserver = new ResizeObserver(measureLayout)
  if (headerRef.value) resizeObserver.observe(headerRef.value)
  if (innerRef.value) resizeObserver.observe(innerRef.value)

  const loaded = await loadPetalSpriteSheet()
  if (disposed || !loaded) return
  spriteSheet = loaded
  drawCanopy()
})

onBeforeUnmount(() => {
  disposed = true
  resizeObserver?.disconnect()
})
</script>

<template>
  <header ref="headerRef" class="wiki-header">
    <svg
        class="wiki-header__shape"
        :viewBox="`0 0 ${dims.width} ${svgHeight}`"
        :style="{height: `${svgHeight}px`}"
        preserveAspectRatio="none"
        aria-hidden="true"
    >
      <path class="wiki-header__fill" :d="fillPath"/>
      <path class="wiki-header__stroke" :d="strokePath"/>
    </svg>

    <canvas
        ref="canopyCanvas"
        class="wiki-header__leaves"
        :style="{height: `${canvasHeight}px`}"
        aria-hidden="true"
    />

    <div ref="innerRef" class="wiki-header__inner">
      <a class="wiki-brand" :href="PAGE_HASH.home" aria-label="织影落花 主页">
        <!--        <img class="wiki-brand__logo" :src="MOD_ASSETS.logo" alt="" width="46" height="46" fetchpriority="high" decoding="async">-->
        <span class="wiki-brand__text">
          <h1 class="wiki-brand__title">织影落花</h1>
        </span>
      </a>

      <button
          type="button"
          class="wiki-theme-toggle"
          :aria-pressed="colorScheme === 'dark'"
          :aria-label="colorScheme === 'dark' ? '切换到浅色模式' : '切换到暗色模式'"
          :title="colorScheme === 'dark' ? '切换到浅色模式' : '切换到暗色模式'"
          @click="emit('toggleColorScheme')"
      >
        <svg
            v-if="colorScheme === 'dark'"
            class="wiki-theme-toggle__icon"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            shape-rendering="crispEdges"
            aria-hidden="true"
        >
          <rect x="7" y="1" width="2" height="2" fill="currentColor"/>
          <rect x="7" y="13" width="2" height="2" fill="currentColor"/>
          <rect x="1" y="7" width="2" height="2" fill="currentColor"/>
          <rect x="13" y="7" width="2" height="2" fill="currentColor"/>
          <rect x="3" y="3" width="2" height="2" fill="currentColor"/>
          <rect x="11" y="3" width="2" height="2" fill="currentColor"/>
          <rect x="3" y="11" width="2" height="2" fill="currentColor"/>
          <rect x="11" y="11" width="2" height="2" fill="currentColor"/>
          <rect x="6" y="5" width="4" height="6" fill="currentColor"/>
          <rect x="5" y="6" width="6" height="4" fill="currentColor"/>
        </svg>
        <svg
            v-else
            class="wiki-theme-toggle__icon"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            shape-rendering="crispEdges"
            aria-hidden="true"
        >
          <rect x="7" y="2" width="4" height="1" fill="currentColor"/>
          <rect x="5" y="3" width="4" height="1" fill="currentColor"/>
          <rect x="4" y="4" width="3" height="1" fill="currentColor"/>
          <rect x="3" y="5" width="3" height="2" fill="currentColor"/>
          <rect x="2" y="7" width="4" height="2" fill="currentColor"/>
          <rect x="3" y="9" width="4" height="2" fill="currentColor"/>
          <rect x="4" y="11" width="5" height="1" fill="currentColor"/>
          <rect x="5" y="12" width="6" height="1" fill="currentColor"/>
          <rect x="7" y="13" width="4" height="1" fill="currentColor"/>
          <rect x="9" y="11" width="3" height="1" fill="currentColor"/>
          <rect x="11" y="10" width="2" height="1" fill="currentColor"/>
        </svg>
        <span class="wiki-theme-toggle__label">{{ colorScheme === 'dark' ? '浅色' : '暗色' }}</span>
      </button>
    </div>
  </header>
</template>

<style scoped>
.wiki-header {
  position: sticky;
  top: 0;
  z-index: 40;
  overflow: visible;
  background: transparent;
}

.wiki-header__shape {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  pointer-events: none;
  overflow: visible;
  z-index: 0;
}

.wiki-header__fill {
  fill: var(--theme-header-bg, rgba(242, 224, 227, 0.94));
  filter: drop-shadow(0 6px 12px var(--theme-header-shadow, rgba(74, 46, 52, 0.14)));
}

.wiki-header__stroke {
  fill: none;
  stroke: var(--theme-border, #c5a3aa);
  stroke-width: 2;
}

.wiki-header__leaves {
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
  z-index: 1;
  image-rendering: pixelated;
}

.wiki-header__inner {
  position: relative;
  z-index: 2;
  max-width: 1320px;
  margin: 0 auto;
  padding: 12px 20px;
  display: flex;
  justify-content: center;
  align-items: center;
}

.wiki-brand {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  text-decoration: none;
  color: inherit;
  min-width: 0;
  background: color-mix(in srgb, var(--theme-surface, #fbf3f5) 86%, transparent);
  backdrop-filter: blur(4px);
  border: 1px solid var(--theme-border-soft, #cfaeb5);
  padding: 8px 22px;
  box-shadow: 0 2px 8px var(--theme-header-shadow, rgba(74, 46, 52, 0.14));
}

.wiki-brand__logo {
  width: 50px;
  height: 50px;
  flex: none;
  border: 2px solid var(--theme-logo-border, #b88f98);
  box-shadow: 0 0 0 1px var(--theme-logo-outline, #7c5660);
  image-rendering: pixelated;
}

.wiki-brand__text {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  line-height: 1.15;
}

.wiki-brand__title {
  margin: 0;
  font-size: clamp(24px, 2.8vw, 30px);
  font-weight: 800;
  color: var(--theme-ink, #3a2328);
  letter-spacing: 0.12em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.wiki-brand__wiki {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--theme-accent-text, #7c3846);
  background: var(--theme-wiki-bg, #faeef0);
  border: 1px solid var(--theme-border-mid, #cfa5ae);
  padding: 2px 7px;
}

.wiki-brand__badge {
  font-size: 11px;
  font-weight: 600;
  color: var(--theme-heading, #5c3c44);
  background: var(--theme-badge-bg, #f8ecef);
  border: 1px solid var(--theme-border-soft, #cfaeb5);
  padding: 2px 7px;
  white-space: nowrap;
}

.wiki-theme-toggle {
  position: absolute;
  right: 20px;
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  padding: 6px 12px;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  color: var(--theme-ink, #3a2328);
  background: color-mix(in srgb, var(--theme-surface, #fbf3f5) 86%, transparent);
  backdrop-filter: blur(4px);
  border: 1px solid var(--theme-border-soft, #cfaeb5);
  box-shadow: 0 2px 8px var(--theme-header-shadow, rgba(74, 46, 52, 0.14));
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
}

.wiki-theme-toggle:hover {
  background: var(--theme-surface-focus, #fff9fa);
  border-color: var(--theme-border-strong, #9e6a76);
}

.wiki-theme-toggle:focus-visible {
  outline: 2px solid var(--theme-focus, #d88c9e);
  outline-offset: 2px;
}

.wiki-theme-toggle__icon {
  flex: none;
  image-rendering: pixelated;
}

@media (max-width: 980px) {
  .wiki-brand__badge {
    display: none;
  }
}

@media (max-width: 780px) {
  .wiki-header__inner {
    padding: 10px 14px;
  }
}

@media (max-width: 560px) {
  .wiki-theme-toggle {
    right: 14px;
    width: 36px;
    height: 36px;
    padding: 0;
  }

  .wiki-theme-toggle__label {
    display: none;
  }
}

@media (max-width: 440px) {
  .wiki-brand__logo {
    width: 40px;
    height: 40px;
  }

  .wiki-brand__title {
    font-size: 22px;
  }

  .wiki-brand__wiki {
    font-size: 11px;
    padding: 1px 6px;
  }
}
</style>
