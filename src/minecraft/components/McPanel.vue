<script setup lang="ts">
import {computed} from 'vue'
import {MC_PANEL_DARK_FRAME, MC_PANEL_INVENTORY_DARK_FRAME, MC_PANEL_INVENTORY_FRAME} from '../pixelFrame'

const props = withDefaults(defineProps<{
  variant?: 'inventory' | 'dark' | 'inset'
  scale?: number
  tag?: string
}>(), {
  variant: 'inventory',
  scale: 3,
  tag: 'div',
})

const frameUnitPx = computed(() => {
  const s = Number.isFinite(props.scale) ? Math.round(props.scale) : 3
  return `${Math.max(2, Math.min(3, s - 1))}px`
})

const panelStyle = computed(() => ({
  '--mc-frame-px': frameUnitPx.value,
  '--mc-inventory-frame-light': MC_PANEL_INVENTORY_FRAME,
  '--mc-inventory-frame-dark': MC_PANEL_INVENTORY_DARK_FRAME,
  '--mc-dark-frame': MC_PANEL_DARK_FRAME,
}))
</script>

<template>
  <component
      :is="tag"
      class="mc-panel"
      :class="`mc-panel--${variant}`"
      :style="panelStyle"
  >
    <slot/>
  </component>
</template>

<style scoped>
.mc-panel {
  position: relative;
  border-radius: 0;
  --mc-frame-px: 2px;
}

/* Classic bright-gray Minecraft GUI container (#c6c6c6) with stepped pixel corners */
.mc-panel--inventory {
  background: transparent;
  color: var(--mc-panel-ink, #3f3f3f);
  border-style: solid;
  border-color: transparent;
  border-width: calc(var(--mc-frame-px) * 4);
  border-image-source: var(--mc-inventory-frame-light);
  border-image-slice: 4 fill;
  border-image-repeat: stretch;
  image-rendering: pixelated;
}

/* Deep rose-plum panel variant with stepped pixel corners */
.mc-panel--dark {
  background: transparent;
  color: #f6eaed;
  border-style: solid;
  border-color: transparent;
  border-width: calc(var(--mc-frame-px) * 4);
  border-image-source: var(--mc-dark-frame);
  border-image-slice: 4 fill;
  border-image-repeat: stretch;
  image-rendering: pixelated;
}

/* Vanilla Minecraft recessed gray-white preview well on #c6c6c6 inventory panels */
.mc-panel--inset {
  background: var(--mc-inset-bg, #8b8b8b);
  color: #fff;
  border: 0;
  box-shadow: inset 2px 2px 0 var(--mc-inset-shadow, #373737),
  inset -2px -2px 0 var(--mc-inset-hi, #fff);
}
</style>

<style>
:root[data-theme="dark"] .mc-panel.mc-panel--inventory {
  border-image-source: var(--mc-inventory-frame-dark);
}
</style>
