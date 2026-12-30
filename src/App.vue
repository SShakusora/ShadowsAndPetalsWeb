<script setup lang="ts">
import {computed, defineAsyncComponent, h, onBeforeUnmount, onMounted, ref, watch} from 'vue'
import FallingPetalsCanvas from './wiki/components/FallingPetalsCanvas.vue'
import HomeLanding from './wiki/components/HomeLanding.vue'
import WikiFooter from './wiki/components/WikiFooter.vue'
import WikiHeader from './wiki/components/WikiHeader.vue'
import {
  applyColorScheme,
  getInitialColorScheme,
  readStoredColorScheme,
  toggleColorScheme,
  writeStoredColorScheme,
} from './wiki/colorMode'
import type {ColorScheme} from './wiki/colorMode'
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

const colorScheme = ref<ColorScheme>(getInitialColorScheme())
applyColorScheme(colorScheme.value)

function handleToggleColorScheme() {
  const next = toggleColorScheme(colorScheme.value)
  colorScheme.value = next
  writeStoredColorScheme(next, typeof localStorage !== 'undefined' ? localStorage : null)
}

watch(
    colorScheme,
    scheme => {
      applyColorScheme(scheme)
    },
    {immediate: true},
)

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

let systemSchemeQuery: MediaQueryList | undefined

function onSystemSchemeChange(event: MediaQueryListEvent) {
  const stored = readStoredColorScheme(typeof localStorage !== 'undefined' ? localStorage : null)
  if (stored === null) {
    colorScheme.value = event.matches ? 'dark' : 'light'
  }
}

onMounted(() => {
  window.addEventListener('hashchange', syncPageFromHash)
  if (typeof window.matchMedia === 'function') {
    systemSchemeQuery = window.matchMedia('(prefers-color-scheme: dark)')
    systemSchemeQuery.addEventListener('change', onSystemSchemeChange)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('hashchange', syncPageFromHash)
  systemSchemeQuery?.removeEventListener('change', onSystemSchemeChange)
})
</script>

<template>
  <div
      class="wiki-shell"
      :data-plank="activePlank.id"
      :data-theme="colorScheme"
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
        :color-scheme="colorScheme"
        @layout-change="canopyBaseHeight = $event"
        @toggle-color-scheme="handleToggleColorScheme"
    />

    <main>
      <HomeLanding v-if="activePage === 'home'" :scale="scale"/>
      <WikiCatalogView v-else :scale="scale"/>
    </main>

    <WikiFooter ref="footerRef" :plank-id="activePlank.id" :color-scheme="colorScheme"/>
  </div>
</template>
