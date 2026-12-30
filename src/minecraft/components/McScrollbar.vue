<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, ref, watch} from 'vue'

const props = withDefaults(defineProps<{
  scrollEl: HTMLElement | null
  scale?: number
  controlsId?: string
  contentKey?: string | number
}>(), {
  scale: 3,
  controlsId: undefined,
  contentKey: undefined,
})

const trackRef = ref<HTMLElement>()
const canScroll = ref(false)
const progress = ref(0)
const trackHeight = ref(0)
const dragging = ref(false)

let resizeObserver: ResizeObserver | undefined
let observedScrollEl: HTMLElement | null = null
let observedContentEl: Element | null = null

const unit = computed(() => Math.max(1, Math.round(props.scale)))
const thumbHeight = computed(() => 15 * unit.value)
const trackInnerHeight = computed(() => Math.max(thumbHeight.value, trackHeight.value - 2 * unit.value))
const maxThumbOffset = computed(() => Math.max(0, trackInnerHeight.value - thumbHeight.value))
const thumbTop = computed(() => Math.round(progress.value * maxThumbOffset.value))
const ariaNow = computed(() => Math.round(progress.value * 100))

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function sync() {
  const track = trackRef.value
  if (track) {
    trackHeight.value = track.clientHeight
  }
  const el = props.scrollEl
  if (!el) {
    canScroll.value = false
    progress.value = 0
    return
  }
  const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight)
  canScroll.value = maxScroll > 1
  progress.value = canScroll.value ? clamp(el.scrollTop / maxScroll, 0, 1) : 0
}

function applyPointerY(clientY: number) {
  const el = props.scrollEl
  const track = trackRef.value
  if (!el || !track || !canScroll.value) return
  const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight)
  if (maxScroll <= 1) return

  const rect = track.getBoundingClientRect()
  const travel = maxThumbOffset.value
  if (travel <= 0) return

  const rawOffset = clientY - rect.top - unit.value - thumbHeight.value / 2
  const nextProgress = clamp(rawOffset / travel, 0, 1)
  el.scrollTop = nextProgress * maxScroll
  progress.value = nextProgress
}

function onPointerDown(event: PointerEvent) {
  if (event.button !== 0 || !canScroll.value) return
  dragging.value = true
  trackRef.value?.setPointerCapture(event.pointerId)
  applyPointerY(event.clientY)
}

function onPointerMove(event: PointerEvent) {
  if (!dragging.value) return
  applyPointerY(event.clientY)
}

function onPointerUp(event: PointerEvent) {
  if (!dragging.value) return
  dragging.value = false
  if (trackRef.value?.hasPointerCapture(event.pointerId)) {
    trackRef.value.releasePointerCapture(event.pointerId)
  }
}

function onWheel(event: WheelEvent) {
  const el = props.scrollEl
  if (!el || !canScroll.value) return
  event.preventDefault()
  el.scrollTop += event.deltaY
}

function onKeydown(event: KeyboardEvent) {
  const el = props.scrollEl
  if (!el || !canScroll.value) return
  const pageStep = Math.max(54, Math.round(el.clientHeight * 0.85))
  switch (event.key) {
    case 'ArrowUp':
      event.preventDefault()
      el.scrollTop -= 54
      break
    case 'ArrowDown':
      event.preventDefault()
      el.scrollTop += 54
      break
    case 'PageUp':
      event.preventDefault()
      el.scrollTop -= pageStep
      break
    case 'PageDown':
      event.preventDefault()
      el.scrollTop += pageStep
      break
    case 'Home':
      event.preventDefault()
      el.scrollTop = 0
      break
    case 'End':
      event.preventDefault()
      el.scrollTop = el.scrollHeight
      break
  }
}

function detachScrollEl() {
  if (observedScrollEl) {
    observedScrollEl.removeEventListener('scroll', sync)
    resizeObserver?.unobserve(observedScrollEl)
    observedScrollEl = null
  }
  if (observedContentEl) {
    resizeObserver?.unobserve(observedContentEl)
    observedContentEl = null
  }
}

function attachScrollEl(el: HTMLElement | null) {
  if (observedScrollEl === el) {
    const nextContent = el?.firstElementChild ?? null
    if (nextContent !== observedContentEl) {
      if (observedContentEl) resizeObserver?.unobserve(observedContentEl)
      observedContentEl = nextContent
      if (observedContentEl) resizeObserver?.observe(observedContentEl)
    }
    sync()
    return
  }

  detachScrollEl()
  if (el) {
    observedScrollEl = el
    el.addEventListener('scroll', sync, {passive: true})
    resizeObserver?.observe(el)
    observedContentEl = el.firstElementChild
    if (observedContentEl) resizeObserver?.observe(observedContentEl)
  }
  sync()
}

watch(() => props.scrollEl, (el) => {
  attachScrollEl(el)
})

watch(() => props.contentKey, () => {
  nextTick(() => {
    attachScrollEl(props.scrollEl)
  })
})

watch(() => props.scale, () => {
  nextTick(sync)
})

onMounted(() => {
  resizeObserver = new ResizeObserver(sync)
  if (trackRef.value) resizeObserver.observe(trackRef.value)
  attachScrollEl(props.scrollEl)
})

onBeforeUnmount(() => {
  detachScrollEl()
  resizeObserver?.disconnect()
})
</script>

<template>
  <div
      ref="trackRef"
      class="mc-scrollbar"
      :class="{'mc-scrollbar--disabled': !canScroll, 'mc-scrollbar--dragging': dragging}"
      :style="{'--sb-unit': unit}"
      role="scrollbar"
      aria-orientation="vertical"
      aria-label="物品栏滚动条"
      :aria-controls="controlsId"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="ariaNow"
      :aria-disabled="!canScroll"
      :tabindex="canScroll ? 0 : -1"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @wheel="onWheel"
      @keydown="onKeydown"
  >
    <span
        class="mc-scrollbar__thumb"
        :style="{transform: `translateY(${thumbTop}px)`}"
        aria-hidden="true"
    />
  </div>
</template>

<style scoped>
.mc-scrollbar {
  position: relative;
  flex: none;
  width: calc(var(--sb-unit) * 14px);
  background: var(--mc-sb-track-bg, #8b8b8b);
  box-shadow: inset calc(var(--sb-unit) * 1px) calc(var(--sb-unit) * 1px) 0 var(--mc-sb-track-shadow, #373737),
  inset calc(var(--sb-unit) * -1px) calc(var(--sb-unit) * -1px) 0 var(--mc-sb-track-hi, #fff);
  touch-action: none;
  user-select: none;
  cursor: pointer;
}

.mc-scrollbar::before {
  content: '';
  position: absolute;
  left: 0;
  bottom: 0;
  width: calc(var(--sb-unit) * 1px);
  height: calc(var(--sb-unit) * 1px);
  background: var(--mc-sb-track-bg, #8b8b8b);
  pointer-events: none;
}

.mc-scrollbar::after {
  content: '';
  position: absolute;
  right: 0;
  top: 0;
  width: calc(var(--sb-unit) * 1px);
  height: calc(var(--sb-unit) * 1px);
  background: var(--mc-sb-track-bg, #8b8b8b);
  pointer-events: none;
}

.mc-scrollbar:focus-visible {
  outline: 2px solid var(--theme-focus, #d88c9e);
  outline-offset: 1px;
}

.mc-scrollbar--disabled {
  cursor: default;
}

.mc-scrollbar__thumb {
  position: absolute;
  left: calc(var(--sb-unit) * 1px);
  top: calc(var(--sb-unit) * 1px);
  width: calc(var(--sb-unit) * 12px);
  height: calc(var(--sb-unit) * 15px);
  background: var(--mc-sb-thumb-bg, #c6c6c6);
  box-shadow: inset calc(var(--sb-unit) * 1px) calc(var(--sb-unit) * 1px) 0 var(--mc-sb-thumb-hi, #fff),
  inset calc(var(--sb-unit) * -1px) calc(var(--sb-unit) * -1px) 0 var(--mc-sb-thumb-shadow, #555);
  pointer-events: none;
  display: block;
}

.mc-scrollbar__thumb::before {
  content: '';
  position: absolute;
  left: 0;
  bottom: 0;
  width: calc(var(--sb-unit) * 1px);
  height: calc(var(--sb-unit) * 1px);
  background: var(--mc-sb-thumb-bg, #c6c6c6);
  box-shadow: calc(var(--sb-unit) * 11px) calc(var(--sb-unit) * -14px) 0 var(--mc-sb-thumb-bg, #c6c6c6);
}

.mc-scrollbar__thumb::after {
  content: '';
  position: absolute;
  inset: calc(var(--sb-unit) * 2px);
  background-image: repeating-linear-gradient(
      to bottom,
      var(--mc-sb-thumb-grip, #7f7f7f) 0,
      var(--mc-sb-thumb-grip, #7f7f7f) calc(var(--sb-unit) * 1px),
      transparent calc(var(--sb-unit) * 1px),
      transparent calc(var(--sb-unit) * 2px)
  );
}

.mc-scrollbar--dragging .mc-scrollbar__thumb {
  background: var(--mc-sb-thumb-drag, #d0d0d0);
}

.mc-scrollbar--dragging .mc-scrollbar__thumb::before {
  background: var(--mc-sb-thumb-drag, #d0d0d0);
  box-shadow: calc(var(--sb-unit) * 11px) calc(var(--sb-unit) * -14px) 0 var(--mc-sb-thumb-drag, #d0d0d0);
}

.mc-scrollbar--disabled .mc-scrollbar__thumb {
  background: var(--mc-sb-disabled-bg, #8b8b8b);
  box-shadow: inset calc(var(--sb-unit) * 1px) calc(var(--sb-unit) * 1px) 0 var(--mc-sb-disabled-hi, #a6a6a6),
  inset calc(var(--sb-unit) * -1px) calc(var(--sb-unit) * -1px) 0 var(--mc-sb-disabled-shadow, #555);
}

.mc-scrollbar--disabled .mc-scrollbar__thumb::before {
  background: var(--mc-sb-disabled-bg, #8b8b8b);
  box-shadow: calc(var(--sb-unit) * 11px) calc(var(--sb-unit) * -14px) 0 var(--mc-sb-disabled-bg, #8b8b8b);
}

.mc-scrollbar--disabled .mc-scrollbar__thumb::after {
  background-image: repeating-linear-gradient(
      to bottom,
      var(--mc-sb-disabled-grip, #636363) 0,
      var(--mc-sb-disabled-grip, #636363) calc(var(--sb-unit) * 1px),
      transparent calc(var(--sb-unit) * 1px),
      transparent calc(var(--sb-unit) * 2px)
  );
}
</style>
