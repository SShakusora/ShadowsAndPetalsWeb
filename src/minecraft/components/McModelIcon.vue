<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref, watch} from 'vue'
import {ICON_ATLAS} from '../rendering/iconAtlas.generated'
import {getIconAtlasUrl} from '../rendering/iconAtlasUrl'
import type {PreviewRequest} from '../models/types'

const props = defineProps<{ request: PreviewRequest }>()
const rootEl = ref<HTMLElement>()
const url = ref(''), error = ref('')
const atlasUrl = getIconAtlasUrl()

const atlasIndex = computed<number | undefined>(() => {
  const req = props.request
  if (
      req.kind !== 'item' ||
      req.predicates ||
      req.tints ||
      req.layer ||
      req.properties ||
      req.seed !== undefined
  ) {
    return undefined
  }
  return ICON_ATLAS.entries[req.id]
})

const atlasStyle = computed(() => {
  const index = atlasIndex.value
  if (index === undefined) return undefined
  const col = index % ICON_ATLAS.cols
  const row = Math.floor(index / ICON_ATLAS.cols)
  const posX = (col * 100) / (ICON_ATLAS.cols - 1)
  const posY = (row * 100) / (ICON_ATLAS.rows - 1)
  return {
    backgroundImage: `url('${atlasUrl}')`,
    backgroundSize: `${ICON_ATLAS.cols * 100}% ${ICON_ATLAS.rows * 100}%`,
    backgroundPosition: `${posX}% ${posY}%`,
  }
})

const visible = ref(typeof IntersectionObserver === 'undefined')
let observer: IntersectionObserver | undefined
let generation = 0

async function loadIcon(request: PreviewRequest) {
  const token = ++generation
  url.value = ''
  error.value = ''
  try {
    const {renderItemIcon} = await import('../rendering/icons')
    const result = await renderItemIcon(request)
    if (token === generation) url.value = result
  } catch (reason) {
    if (token === generation) error.value = reason instanceof Error ? reason.message : String(reason)
  }
}

watch(
    () => [props.request, visible.value, atlasIndex.value] as const,
    ([request, isVisible, index]) => {
      if (index !== undefined) {
        generation++
        url.value = ''
        error.value = ''
        observer?.disconnect()
        observer = undefined
        return
      }
      if (isVisible) void loadIcon(request)
    },
    {immediate: true, deep: true},
)

onMounted(() => {
  if (atlasIndex.value !== undefined || visible.value) return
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
  <span v-if="atlasStyle" ref="rootEl" class="model-icon model-icon--atlas" :style="atlasStyle"
        aria-hidden="true"></span>
  <img v-else-if="url" ref="rootEl" class="model-icon" :src="url" alt="" draggable="false">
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

.model-icon--atlas {
  background-repeat: no-repeat;
  image-rendering: pixelated;
}

.fallback {
  background: repeating-conic-gradient(#290c32 0% 25%, #ad368f 0% 50%) 0 0/16px 16px;
  color: white;
  font-size: 12px;
  text-align: center
}
</style>