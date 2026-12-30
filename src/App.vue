<script setup lang="ts">
import {computed, defineAsyncComponent, h, onBeforeUnmount, onMounted, ref, watch} from 'vue'
import FallingPetalsCanvas from './wiki/components/FallingPetalsCanvas.vue'
import HomeLanding from './wiki/components/HomeLanding.vue'
import WikiFooter from './wiki/components/WikiFooter.vue'
import WikiHeader from './wiki/components/WikiHeader.vue'
import {pageTitleFor, parsePageFromHash} from './wiki/routes'
import type {WikiPage} from './wiki/routes'
import {pickRandomPlank} from './wiki/theme'

const WikiLoading = {
  render: () => h('div', {class: 'wiki-loading', role: 'status'}, '正在加载物品 Wiki…'),
}

const WikiCatalogView = defineAsyncComponent({
  loader: () => import('./wiki/components/WikiCatalogView.vue'),
  loadingComponent: WikiLoading,
  delay: 120,
})

const activePlank = pickRandomPlank()
if (typeof document !== 'undefined') {
  document.documentElement.dataset.plank = activePlank.id
}

const activePage = ref<WikiPage>(
    typeof window !== 'undefined' ? parsePageFromHash(window.location.hash) : 'home',
)
const canopyBaseHeight = ref(60)
const footerRef = ref<InstanceType<typeof WikiFooter>>()
const footerEl = computed(() => footerRef.value?.rootEl ?? null)
const scale = 3

let initializedTitle = false

function syncPageFromHash() {
  if (typeof window === 'undefined') return
  activePage.value = parsePageFromHash(window.location.hash)
}

watch(
    activePage,
    page => {
      if (typeof document !== 'undefined') {
        document.title = pageTitleFor(page)
      }
      if (initializedTitle && typeof window !== 'undefined') {
        window.scrollTo({top: 0})
      }
      initializedTitle = true
    },
    {immediate: true},
)

onMounted(() => {
  window.addEventListener('hashchange', syncPageFromHash)
})

onBeforeUnmount(() => {
  window.removeEventListener('hashchange', syncPageFromHash)
})
</script>

<template>
  <div
      class="wiki-shell"
      :data-plank="activePlank.id"
      :style="{'--wiki-plank-bg': `url('${activePlank.src}')`}"
  >
    <div class="wiki-backdrop" aria-hidden="true">
      <div class="wiki-backdrop__planks"/>
      <div class="wiki-backdrop__mask"/>
    </div>

    <FallingPetalsCanvas
        :plank-id="activePlank.id"
        :base-height="canopyBaseHeight"
        :footer-el="footerEl"
    />

    <WikiHeader
        :plank-id="activePlank.id"
        :active-page="activePage"
        @layout-change="canopyBaseHeight = $event"
    />

    <main>
      <HomeLanding v-if="activePage === 'home'" :scale="scale"/>
      <WikiCatalogView v-else :scale="scale"/>
    </main>

    <WikiFooter ref="footerRef" :plank-id="activePlank.id"/>
  </div>
</template>
