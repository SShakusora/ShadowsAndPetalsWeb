<script setup lang="ts">
import {computed} from 'vue'

const props = withDefaults(defineProps<{
  variant?: 'inventory' | 'dark' | 'inset'
  scale?: number
  tag?: string
}>(), {
  variant: 'inventory',
  scale: 3,
  tag: 'div',
})

const pixelSize = computed(() => {
  const s = Number.isFinite(props.scale) ? Math.min(4, Math.max(1, Math.round(props.scale))) : 3
  return `${Math.max(2, s)}px`
})
</script>

<template>
  <component
    :is="tag"
    class="mc-panel"
    :class="`mc-panel--${variant}`"
    :style="{'--mc-px': pixelSize}"
  >
    <slot />
  </component>
</template>

<style scoped>
.mc-panel {
  position: relative;
  border-radius: 0;
  --mc-px: 3px;
}

/* Classic bright-gray Minecraft GUI container (#c6c6c6) */
.mc-panel--inventory {
  background: #c6c6c6;
  color: #3f3f3f;
  border: 2px solid #000;
  box-shadow:
    inset var(--mc-px) var(--mc-px) 0 #fff,
    inset calc(var(--mc-px) * -1) calc(var(--mc-px) * -1) 0 #555;
}

/* Deep rose-plum panel variant */
.mc-panel--dark {
  background: linear-gradient(180deg, #3b282d 0%, #2d1e22 100%);
  color: #f6eaed;
  border: 2px solid #1d1215;
  box-shadow:
    inset var(--mc-px) var(--mc-px) 0 #6e4e56,
    inset calc(var(--mc-px) * -1) calc(var(--mc-px) * -1) 0 #1a1013;
}

/* Vanilla Minecraft recessed gray-white preview well on #c6c6c6 inventory panels */
.mc-panel--inset {
  background: #8b8b8b;
  color: #fff;
  border: 0;
  box-shadow:
    inset 2px 2px 0 #373737,
    inset -2px -2px 0 #fff;
}
</style>
