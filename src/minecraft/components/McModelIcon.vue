<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref, watch} from 'vue'
import {renderItemIcon} from '../rendering/icons'
import type {PreviewRequest} from '../models/types'

const props = defineProps<{ request: PreviewRequest }>()
const rootEl = ref<HTMLElement>()
const url = ref(''), error = ref('')
const visible = ref(typeof IntersectionObserver === 'undefined')
let observer: IntersectionObserver | undefined
let generation = 0

async function loadIcon(request: PreviewRequest) {
  const token = ++generation
  url.value = ''
  error.value = ''
  try {
    const result = await renderItemIcon(request)
    if (token === generation) url.value = result
  } catch (reason) {
    if (token === generation) error.value = reason instanceof Error ? reason.message : String(reason)
  }
}

watch(
  () => [props.request, visible.value] as const,
  ([request, isVisible]) => {
    if (isVisible) void loadIcon(request)
  },
  {immediate: true, deep: true},
)

onMounted(() => {
  if (visible.value) return
  const el = rootEl.value
  if (!el) {
    visible.value = true
    return
  }
  const scrollRoot = el.closest('.creative-window__scroll')
  observer = new IntersectionObserver(
    entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        visible.value = true
        observer?.disconnect()
        observer = undefined
      }
    },
    {root: scrollRoot, rootMargin: '240px'},
  )
  observer.observe(el)
})

onBeforeUnmount(() => {
  observer?.disconnect()
})
</script>
<template>
  <img v-if="url" ref="rootEl" class="model-icon" :src="url" alt="" draggable="false">
  <span v-else-if="error" ref="rootEl" class="model-icon fallback" role="img" :aria-label="error">?</span>
  <span v-else ref="rootEl" class="model-icon" aria-hidden="true"></span>
</template>
<style scoped>
.model-icon {
  display: block;
  width: 16px;
  height: 16px;
  image-rendering: pixelated;
  object-fit: contain
}

.fallback {
  background: repeating-conic-gradient(#290c32 0% 25%, #ad368f 0% 50%) 0 0/16px 16px;
  color: white;
  font-size: 12px;
  text-align: center
}
</style>
