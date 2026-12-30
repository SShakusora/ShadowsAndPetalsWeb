<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch} from 'vue'
import {prepareFont} from '../fonts/font'
import type {PreparedFont} from '../fonts/font'
import {activeElements, tooltipText} from '../tooltip/normalize'
import {measureComponents, textComponent, wrapRuns} from '../tooltip/layout'
import {customComponent} from '../tooltip/adapters'
import {paintTooltip} from '../tooltip/paint'
import {positionTooltip, wrapWidth} from '../tooltip/position'
import {
  activeTooltip,
  dismissTooltip,
  repositionTooltip,
  tooltipContext,
  tooltipId,
  tooltipPinned
} from '../tooltip/useItemTooltip'
import type {TooltipComponent} from '../tooltip/types'

const props = withDefaults(defineProps<{ maxWidth?: number }>(), {maxWidth: 320})
const canvas = ref<HTMLCanvasElement>(), surface = ref<HTMLDivElement>()
const viewport = ref({width: 1, height: 1, dpr: 1, left: 0, top: 0})
const scrollTop = ref(0)
const data = computed(() => activeTooltip.value?.data())
const elements = computed(() => data.value ? activeElements(data.value, tooltipContext) : [])
const plainText = computed(() => tooltipText(elements.value))
const scale = computed(() => Math.min(8, Math.max(1, Math.round(activeTooltip.value?.scale() ?? 3))))
const font = shallowRef<PreparedFont>(), custom = shallowRef(new Map<number, TooltipComponent>())
const loading = ref(false), error = ref('')
let generation = 0, frame = 0, observer: ResizeObserver | undefined
const textWidth = computed(() => font.value ? Math.max(0, ...elements.value.map(e => e.kind === 'text' ? font.value!.measure(e.runs) : 0)) : 0)
const maxWidth = computed(() => wrapWidth(((activeTooltip.value?.x ?? 0) - viewport.value.left) / scale.value, viewport.value.width / scale.value, textWidth.value, props.maxWidth))
const layout = computed(() => measureComponents(font.value ? elements.value.flatMap((e, i) => e.kind === 'text'
    ? wrapRuns(e.runs, font.value!, maxWidth.value).map(runs => textComponent(runs, font.value!))
    : custom.value.has(i) ? [custom.value.get(i)!] : []) : []))
const visible = computed(() => !!activeTooltip.value && !!elements.value.length && !loading.value && !error.value && layout.value.components.length > 0)
const position = computed(() => positionTooltip(((activeTooltip.value?.x ?? 0) - viewport.value.left) / scale.value,
    ((activeTooltip.value?.y ?? 0) - viewport.value.top) / scale.value, layout.value.width,
    Math.min(layout.value.height, Math.max(8, viewport.value.height / scale.value - 8)),
    viewport.value.width / scale.value, viewport.value.height / scale.value))
const surfaceStyle = computed(() => {
  const s = scale.value, dpr = viewport.value.dpr
  return {
    left: `${Math.round(((position.value.x - 4) * s + viewport.value.left) * dpr) / dpr}px`,
    top: `${Math.round(((position.value.y - 4) * s + viewport.value.top) * dpr) / dpr}px`,
    width: `${(layout.value.width + 8) * s}px`, maxWidth: `${viewport.value.width}px`,
    maxHeight: `${viewport.value.height}px`,
  }
})
const needsDetail = computed(() => (layout.value.height + 8) * scale.value > viewport.value.height)
// Exclude the accessible name (the first line) from the description.
const description = computed(() => tooltipText(elements.value.slice(1)))

watch(elements, async list => {
  const token = ++generation
  error.value = '';
  loading.value = !!list.length;
  font.value = undefined;
  custom.value = new Map()
  scrollTop.value = 0
  if (!list.length) {
    loading.value = false;
    return
  }
  try {
    const runs = list.flatMap(e => e.kind === 'text' ? e.runs : [{text: e.alt, style: {}}])
    const ready = await prepareFont(runs)
    if (token !== generation) return
    font.value = ready
    // A pointer move or resize may change the wrap width during image loading.
    let settled = false
    while (!settled) {
      const width = maxWidth.value
      const entries = await Promise.all(list.map(async (e, i) => e.kind === 'custom'
          ? [i, await customComponent(e, ready, width)] as const : undefined))
      if (token !== generation) return
      if (width === maxWidth.value) {
        custom.value = new Map(entries.filter((entry): entry is NonNullable<typeof entry> => !!entry))
        settled = true
      }
    }
    loading.value = false
  } catch (reason) {
    if (token === generation) {
      error.value = reason instanceof Error ? reason.message : String(reason)
      loading.value = false
    }
  }
}, {immediate: true})

// Reprepare custom components when the available width changes (image adapters may shrink).
watch(maxWidth, async width => {
  if (!font.value || loading.value || !elements.value.some(e => e.kind === 'custom')) return
  const token = generation, currentFont = font.value
  const entries = await Promise.all(elements.value.map(async (e, i) => e.kind === 'custom'
      ? [i, await customComponent(e, currentFont, width)] as const : undefined)).catch(() => undefined)
  if (entries && token === generation && width === maxWidth.value) custom.value = new Map(entries.filter((entry): entry is NonNullable<typeof entry> => !!entry))
})

function draw(time = 0): void {
  if (!canvas.value || !visible.value) return
  const target = canvas.value, s = scale.value, dpr = viewport.value.dpr
  const width = (layout.value.width + 8) * s, height = Math.min((layout.value.height + 8) * s, viewport.value.height)
  const pixels = Math.max(2, s * dpr) // Retain Unihex's half-pixel metrics at scale 1/DPR 1.
  const pw = Math.ceil((layout.value.width + 8) * pixels), ph = Math.ceil(height / s * pixels)
  if (target.width !== pw || target.height !== ph) {
    target.width = pw;
    target.height = ph
  }
  target.style.width = `${width}px`;
  target.style.height = `${height}px`
  const ctx = target.getContext('2d')!
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pw, ph)
  ctx.setTransform(pixels, 0, 0, pixels, 0, -scrollTop.value / s * pixels)
  paintTooltip(ctx, layout.value, data.value?.theme, time, scrollTop.value / s, height / s)
}

function schedule(): void {
  if (frame) return
  frame = requestAnimationFrame(time => {
    frame = 0;
    draw(time)
    if (visible.value && layout.value.animated) schedule()
  })
}

watch([visible, layout, scale, viewport, () => data.value?.theme], async () => {
  await nextTick();
  schedule()
})
watch([tooltipPinned, visible], async ([pinned, shown]) => {
  if (pinned && shown) {
    await nextTick();
    surface.value?.focus({preventScroll: true})
  }
})

function resize(): void {
  const v = window.visualViewport
  viewport.value = {
    width: v?.width ?? innerWidth, height: v?.height ?? innerHeight, dpr: devicePixelRatio || 1,
    left: v?.offsetLeft ?? 0, top: v?.offsetTop ?? 0
  }
}

function key(event: KeyboardEvent): void {
  tooltipContext.shift = event.shiftKey;
  tooltipContext.control = event.ctrlKey
  if (event.key === 'Escape') {
    const owner = activeTooltip.value?.owner
    owner?.focus({preventScroll: true})
    dismissTooltip()
  }
}

function blur(): void {
  dismissTooltip();
  tooltipContext.shift = false;
  tooltipContext.control = false
}

function outside(event: PointerEvent): void {
  if (tooltipPinned.value && !surface.value?.contains(event.target as Node) && !activeTooltip.value?.owner.contains(event.target as Node)) dismissTooltip()
}

function close(): void {
  activeTooltip.value?.owner.focus({preventScroll: true})
  dismissTooltip()
}

function scroll(event: Event): void {
  if (event.target instanceof Node && surface.value?.contains(event.target)) return
  repositionTooltip()
}

function scrollDetail(): void {
  scrollTop.value = surface.value?.scrollTop ?? 0;
  schedule()
}

onMounted(() => {
  resize()
  observer = new ResizeObserver(resize);
  observer.observe(document.documentElement)
  window.addEventListener('resize', resize);
  window.addEventListener('blur', blur)
  window.addEventListener('scroll', scroll, true)
  window.addEventListener('keydown', key);
  window.addEventListener('keyup', key)
  window.addEventListener('pointerdown', outside)
  window.visualViewport?.addEventListener('resize', resize)
  window.visualViewport?.addEventListener('scroll', resize)
})
onBeforeUnmount(() => {
  generation++;
  cancelAnimationFrame(frame);
  observer?.disconnect();
  dismissTooltip()
  window.removeEventListener('resize', resize);
  window.removeEventListener('blur', blur)
  window.removeEventListener('scroll', scroll, true)
  window.removeEventListener('keydown', key);
  window.removeEventListener('keyup', key)
  window.removeEventListener('pointerdown', outside)
  window.visualViewport?.removeEventListener('resize', resize)
  window.visualViewport?.removeEventListener('scroll', resize)
})
</script>

<template>
  <Teleport to="body">
    <div v-if="visible" :id="tooltipId" ref="surface" class="mc-tooltip" :class="{'mc-tooltip--pinned': tooltipPinned}"
         :style="surfaceStyle" :role="tooltipPinned ? 'dialog' : 'tooltip'"
         :aria-label="tooltipPinned ? activeTooltip?.owner.getAttribute('aria-label') ?? '物品说明' : undefined"
         :tabindex="tooltipPinned ? -1 : undefined" :data-overflow="needsDetail || undefined" @scroll="scrollDetail">
      <div class="mc-tooltip__document" :style="{height: `${(layout.height+8)*scale}px`}">
        <canvas ref="canvas" aria-hidden="true" :style="{top: `${scrollTop}px`}"/>
      </div>
      <span class="mc-tooltip__sr">{{ description }}</span>
      <template v-if="tooltipPinned">
        <button class="mc-tooltip__close" type="button" @click="close">关闭说明（Esc）</button>
      </template>
      <span v-else-if="needsDetail" class="mc-tooltip__hint">点击物品查看完整说明</span>
    </div>
    <div v-else-if="error && activeTooltip && elements.length" :id="tooltipId" class="mc-tooltip mc-tooltip--error"
         :style="{left: '8px', top: '8px'}" role="tooltip">
      <span>{{ plainText }}</span>
      <small>像素字体暂未加载，可重新移入物品重试。</small>
    </div>
  </Teleport>
</template>

<style scoped>
.mc-tooltip {
  position: fixed;
  z-index: 10000;
  pointer-events: none;
  overflow: hidden;
  outline: none;
}

.mc-tooltip__document {
  position: relative;
}

.mc-tooltip canvas {
  position: absolute;
  left: 0;
  display: block;
  image-rendering: pixelated;
}

.mc-tooltip--pinned {
  pointer-events: auto;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}

.mc-tooltip__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: pre;
}

.mc-tooltip__close, .mc-tooltip__hint {
  position: sticky;
  bottom: 0;
  display: block;
  padding: 6px 10px;
  background: #180c21;
  color: #ddd;
  border: 0;
  font-size: 12px;
}

.mc-tooltip__close {
  width: 100%;
  cursor: pointer;
}

.mc-tooltip--error {
  white-space: pre-wrap;
  background: #180c21;
  color: white;
  padding: 10px;
  max-width: calc(100vw - 16px);
}

.mc-tooltip--error small {
  display: block;
  color: #aaa;
}
</style>
