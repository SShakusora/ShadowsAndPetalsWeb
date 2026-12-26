<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref, watch} from 'vue'
import McSearchInput from '../../minecraft/components/McSearchInput.vue'
import {canopyFillPath, canopyStrokePath, computeCanopyDimensions, generateCanopyLeaves} from '../canopy'
import {getPetalSpritesForPlank, MOD_ASSETS} from '../catalog'
import type {WikiPlankBg} from '../catalog'
import {loadPetalSpriteSheet} from '../petalSprites'
import type {PetalSpriteSheet} from '../petalSprites'

const props = defineProps<{
  searchQuery: string
  plankId: WikiPlankBg['id']
}>()

const emit = defineEmits<{
  'update:searchQuery': [value: string]
  searchSubmit: []
  layoutChange: [baseHeight: number]
}>()

const headerRef = ref<HTMLElement>()
const innerRef = ref<HTMLElement>()
const canopyCanvas = ref<HTMLCanvasElement>()
const searchRef = ref<InstanceType<typeof McSearchInput>>()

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
      ctx.shadowColor = 'rgba(58, 35, 40, 0.18)'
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

function onGlobalKeydown(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null
  const inField = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    searchRef.value?.focus()
  } else if (event.key === '/' && !inField && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault()
    searchRef.value?.focus()
  } else if (event.key === 'Escape' && inField && target?.classList.contains('mc-search__input')) {
    searchRef.value?.blur()
  }
}

watch(() => props.plankId, () => {
  drawCanopy()
})

onMounted(async () => {
  window.addEventListener('keydown', onGlobalKeydown)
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
  window.removeEventListener('keydown', onGlobalKeydown)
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
      <path class="wiki-header__fill" :d="fillPath" />
      <path class="wiki-header__stroke" :d="strokePath" />
    </svg>

    <canvas
      ref="canopyCanvas"
      class="wiki-header__leaves"
      :style="{height: `${canvasHeight}px`}"
      aria-hidden="true"
    />

    <div ref="innerRef" class="wiki-header__inner">
      <a class="wiki-brand" href="#top" aria-label="织影落花 Wiki 首页">
        <img class="wiki-brand__logo" :src="MOD_ASSETS.logo" alt="" width="46" height="46" fetchpriority="high" decoding="async">
        <span class="wiki-brand__text">
          <strong class="wiki-brand__title">织影落花 <span class="wiki-brand__wiki">WIKI</span></strong>
        </span>
      </a>

      <div class="wiki-header__search">
        <McSearchInput
          ref="searchRef"
          :model-value="searchQuery"
          @update:model-value="emit('update:searchQuery', $event)"
          @submit="emit('searchSubmit')"
        />
      </div>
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
  padding: 10px 20px;
  display: grid;
  grid-template-columns: auto minmax(200px, 1fr);
  align-items: center;
  gap: 16px;
}

.wiki-brand {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  text-decoration: none;
  color: inherit;
  min-width: 0;
  background: color-mix(in srgb, var(--theme-surface, #fbf3f5) 86%, transparent);
  backdrop-filter: blur(4px);
  border: 1px solid var(--theme-border-soft, #cfaeb5);
  padding: 5px 14px 5px 7px;
  box-shadow: 0 2px 8px var(--theme-header-shadow, rgba(74, 46, 52, 0.14));
}

.wiki-brand__logo {
  width: 46px;
  height: 46px;
  flex: none;
  border: 2px solid var(--theme-logo-border, #b88f98);
  box-shadow: 0 0 0 1px var(--theme-logo-outline, #7c5660);
  image-rendering: pixelated;
}

.wiki-brand__text {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}

.wiki-brand__title {
  font-size: 22px;
  font-weight: 800;
  color: var(--theme-ink, #3a2328);
  letter-spacing: 0.06em;
  display: inline-flex;
  align-items: center;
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

.wiki-header__search {
  max-width: 440px;
  width: 100%;
  justify-self: end;
  filter: drop-shadow(0 2px 8px var(--theme-header-shadow, rgba(74, 46, 52, 0.16)));
}

@media (max-width: 980px) {
  .wiki-brand__badge {
    display: none;
  }
}

@media (max-width: 780px) {
  .wiki-header__inner {
    padding: 10px 14px;
    grid-template-columns: 1fr;
    gap: 10px;
  }

  .wiki-header__search {
    max-width: none;
    justify-self: stretch;
  }
}

@media (max-width: 440px) {
  .wiki-brand__logo {
    width: 38px;
    height: 38px;
  }

  .wiki-brand__title {
    font-size: 19px;
  }

  .wiki-brand__wiki {
    font-size: 11px;
    padding: 1px 6px;
  }
}
</style>
