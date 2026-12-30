<script setup lang="ts">
import {computed, onBeforeUnmount, ref, watch} from 'vue'
import type {SlotItem} from '../types'
import minecraftDigits from '../fonts/digits.json'
import McItemDecorators from './McItemDecorators.vue'
import {nameTooltip} from '../tooltip/normalize'
import {
  activeTooltip,
  blurTooltip,
  focusTooltip,
  hoverTooltip,
  leaveTooltip,
  moveTooltip,
  pinTooltip,
  removeTooltip,
  tooltipId
} from '../tooltip/useItemTooltip'

const props = withDefaults(defineProps<{
  item?: SlotItem
  scale?: number
  label?: string
  disabled?: boolean
  pinOnClick?: boolean
  selected?: boolean
}>(), {scale: 3, label: 'Empty Slot', disabled: false, pinOnClick: true, selected: false})
const emit = defineEmits<{ activate: [event: MouseEvent] }>()
const button = ref<HTMLButtonElement>()
const tooltip = computed(() => props.item?.tooltip ?? nameTooltip(props.item?.name ?? props.label))
const tooltipAvailable = computed(() => occupied.value && !props.disabled && !!tooltip.value.elements.length)
const describedBy = computed(() => tooltipAvailable.value && activeTooltip.value?.owner === button.value ? tooltipId : undefined)
let pointerFocus = false

function pointerDown() {
  pointerFocus = true
  if (button.value) blurTooltip(button.value)
}

function clearPointerFocus() {
  pointerFocus = false
}

function hover(event: PointerEvent) {
  if (tooltipAvailable.value && button.value && event.pointerType !== 'touch') hoverTooltip(button.value, () => tooltip.value, () => pixelScale.value, event.clientX, event.clientY)
}

function move(event: PointerEvent) {
  if (button.value) moveTooltip(button.value, event.clientX, event.clientY)
}

function leave() {
  pointerFocus = false
  if (button.value) leaveTooltip(button.value)
}

function focus() {
  if (pointerFocus) {
    pointerFocus = false
    return
  }
  if (tooltipAvailable.value && button.value) focusTooltip(button.value, () => tooltip.value, () => pixelScale.value)
}

function blur() {
  if (button.value) blurTooltip(button.value)
}

function activate(event: MouseEvent) {
  if (props.pinOnClick && tooltipAvailable.value && button.value) pinTooltip(button.value, () => tooltip.value, () => pixelScale.value)
  emit('activate', event)
}

onBeforeUnmount(() => {
  if (button.value) removeTooltip(button.value)
})
const pixelScale = computed(() => Number.isFinite(props.scale) ? Math.min(8, Math.max(1, Math.round(props.scale))) : 3)
const count = computed(() => {
  const value = props.item?.count ?? 1
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 1
})
const occupied = computed(() => !!props.item && count.value > 0)
watch(tooltipAvailable, available => {
  if (!available && button.value) removeTooltip(button.value)
})
const accessibleLabel = computed(() => occupied.value ? `${props.item!.name}` : props.label)
const barWidth = computed(() => {
  const value = props.item?.bar?.width ?? 0
  return Number.isFinite(value) ? Math.min(13, Math.max(0, Math.round(value))) : 0
})
const cooldown = computed(() => {
  const value = props.item?.cooldown ?? 0
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0
})
// Glyph pixels and advances extracted from Fusion Pixel 8px (SIL OFL 1.1).
const digits: Record<string, { advance: number; pixels: number[][] }> = minecraftDigits.glyphs
const countText = computed(() => String(count.value))
const countLayout = computed(() => {
  let width = 0
  const pixels: { x: number; y: number }[] = []
  for (const digit of countText.value) {
    const glyph = digits[digit]
    if (!glyph) continue
    for (const [x = 0, y = 0] of glyph.pixels) pixels.push({x: width + x, y})
    width += glyph.advance
  }
  return {width, pixels}
})
const iconEl = ref<HTMLImageElement>()
const loadedIcon = ref<string>()
const failedIcon = ref<string>()
const showIcon = computed(() => props.item?.icon && failedIcon.value !== props.item.icon)
const iconReady = computed(() => !!props.item?.icon && loadedIcon.value === props.item.icon)
watch(() => props.item?.icon, src => {
  if (!src) {
    loadedIcon.value = undefined
    return
  }
  const el = iconEl.value
  if (el && el.complete && el.naturalWidth > 0 && el.getAttribute('src') === src) {
    loadedIcon.value = src
  }
}, {flush: 'post', immediate: true})
</script>

<template>
  <button ref="button" class="mc-slot" :class="{'mc-slot--selected': selected}" type="button"
          :style="{ width: `${18 * pixelScale}px`, height: `${18 * pixelScale}px`, '--slot-scale': pixelScale }"
          :aria-label="accessibleLabel" :aria-describedby="describedBy" :aria-pressed="selected || undefined"
          :disabled="disabled"
          @pointerdown="pointerDown" @pointerup="clearPointerFocus" @pointercancel="clearPointerFocus"
          @pointerenter="hover" @pointermove="move" @pointerleave="leave" @focus="focus" @blur="blur"
          @click="activate">
    <span class="mc-slot__pixels" aria-hidden="true">
      <span class="mc-slot__content">
        <template v-if="occupied">
          <slot name="item" :item="item">
            <img v-if="showIcon" ref="iconEl" class="mc-slot__icon" :class="{'mc-slot__icon--loading': !iconReady}"
                 :src="item!.icon" alt="" draggable="false"
                 @load="loadedIcon = item!.icon" @error="failedIcon = item!.icon">
            <span v-else class="mc-slot__missing"></span>
          </slot>
          <!-- Minecraft draws count first, then the bar and cooldown overlay. -->
          <svg v-if="count !== 1" class="mc-slot__count" :style="{ width: `${countLayout.width}px` }"
               :viewBox="`0 0 ${countLayout.width} ${minecraftDigits.height}`" shape-rendering="crispEdges">
            <g fill="rgb(25% 25% 25%)"><rect v-for="(pixel, index) in countLayout.pixels" :key="index" :x="pixel.x + 1"
                                             :y="pixel.y + 1"
                                             width="1" height="1"/></g>
            <g fill="#fff"><rect v-for="(pixel, index) in countLayout.pixels" :key="index" :x="pixel.x" :y="pixel.y"
                                 width="1"
                                 height="1"/></g>
          </svg>
          <span v-if="item!.bar" class="mc-slot__bar"><span
              :style="{ width: `${barWidth}px`, backgroundColor: item!.bar.color }"></span></span>
          <span v-if="cooldown > 0" class="mc-slot__cooldown"
                :style="{ top: `${Math.floor(16 * (1 - cooldown))}px`, height: `${Math.ceil(16 * cooldown)}px` }"></span>
          <McItemDecorators v-if="item!.decorators?.length" :decorators="item!.decorators"/>
        </template>
        <slot v-else name="empty"/>
        <span class="mc-slot__highlight"></span>
      </span>
    </span>
  </button>
</template>

<style scoped>
.mc-slot {
  position: relative;
  display: inline-block;
  flex: none;
  vertical-align: top;
  padding: 0;
  border: 0;
  background: transparent;
  border-radius: 0;
  cursor: pointer;
  touch-action: manipulation;
}

.mc-slot__pixels {
  position: absolute;
  inset: 0 auto auto 0;
  width: 18px;
  height: 18px;
  transform: scale(var(--slot-scale));
  transform-origin: top left;
  background: var(--mc-slot-bg, #8b8b8b);
  box-shadow: inset 1px 1px var(--mc-slot-shadow, #373737), inset -1px -1px var(--mc-slot-hi, #fff);
  image-rendering: pixelated;
}

.mc-slot__pixels::before {
  content: '';
  position: absolute;
  left: 0;
  bottom: 0;
  width: 1px;
  height: 1px;
  background: var(--mc-slot-bg, #8b8b8b);
  box-shadow: 17px -17px var(--mc-slot-bg, #8b8b8b);
}

.mc-slot__content {
  position: absolute;
  top: 1px;
  left: 1px;
  width: 16px;
  height: 16px;
}

.mc-slot__icon {
  display: block;
  width: 16px;
  height: 16px;
  object-fit: contain;
  image-rendering: pixelated;
}

.mc-slot__icon--loading {
  opacity: 0;
}

.mc-slot__missing {
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  color: #fff;
  background: repeating-conic-gradient(#150015 0% 25%, #d400d4 0% 50%) 0 0 / 8px 8px;
}

.mc-slot__bar {
  position: absolute;
  left: 2px;
  top: 13px;
  width: 13px;
  height: 2px;
  background: #000;
}

.mc-slot__bar > span {
  display: block;
  height: 1px;
}

.mc-slot__cooldown {
  position: absolute;
  left: 0;
  width: 16px;
  background: rgb(255 255 255 / 50%);
}

.mc-slot__count {
  position: absolute;
  top: 9px;
  right: -1px;
  height: 8px;
  overflow: visible;
}

.mc-slot__highlight {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.mc-slot:not(:disabled):hover .mc-slot__highlight, .mc-slot:focus-visible .mc-slot__highlight {
  background: var(--mc-slot-hover, rgb(255 255 255 / 50%));
}

.mc-slot--selected .mc-slot__pixels {
  background: var(--theme-slot-bg, #c79ea7);
  box-shadow: inset 1px 1px var(--theme-slot-hi, #fce8ec), inset -1px -1px var(--theme-slot-lo, #a6727f), 0 0 0 1px var(--theme-slot-outline, #523139);
  z-index: 2;
}

.mc-slot--selected .mc-slot__pixels::before {
  background: var(--theme-slot-hi, #fce8ec);
  box-shadow: 17px -17px var(--theme-slot-hi, #fce8ec);
}

.mc-slot:disabled {
  cursor: default;
  opacity: 0.45;
}
</style>
