<script setup lang="ts">
import {computed, onBeforeUnmount, ref} from 'vue'
import McTooltipHost from './minecraft/components/McTooltipHost.vue'
import {disposeLoadedIconRenderer} from './minecraft/rendering/iconLifecycle'
import {tooltipContext} from './minecraft/tooltip/useItemTooltip'
import {
  filterEntries,
  pickRandomPlank,
  WIKI_ENTRIES,
  WIKI_SECTIONS,
} from './wiki/catalog'
import type {WikiEntry, WikiSectionId} from './wiki/catalog'
import CreativeCatalogPanel from './wiki/components/CreativeCatalogPanel.vue'
import FallingPetalsCanvas from './wiki/components/FallingPetalsCanvas.vue'
import HeroShowcase from './wiki/components/HeroShowcase.vue'
import WikiFooter from './wiki/components/WikiFooter.vue'
import WikiHeader from './wiki/components/WikiHeader.vue'

const activePlank = pickRandomPlank()
if (typeof document !== 'undefined') {
  document.documentElement.dataset.plank = activePlank.id
}
tooltipContext.advanced = true
const searchQuery = ref('')
const activeSection = ref<WikiSectionId | 'all'>('all')
const selectedId = ref<string>('shadowsandpetals:red_roof_tile_stairs')
const resetTick = ref(0)
const canopyBaseHeight = ref(60)
const footerRef = ref<InstanceType<typeof WikiFooter>>()
const footerEl = computed(() => footerRef.value?.rootEl ?? null)
const scale = 3

const filteredEntries = computed(() => filterEntries(WIKI_ENTRIES, searchQuery.value, activeSection.value))

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({behavior: 'smooth', block: 'start'})
}

function handleSelectEntry(entry: WikiEntry) {
  selectedId.value = entry.id
  resetTick.value++
}

function handleClearSearch() {
  searchQuery.value = ''
  activeSection.value = 'all'
}

onBeforeUnmount(disposeLoadedIconRenderer)
</script>

<template>
  <div
    class="wiki-shell"
    :data-plank="activePlank.id"
    :style="{'--wiki-plank-bg': `url('${activePlank.src}')`}"
  >
    <div class="wiki-backdrop" aria-hidden="true">
      <div class="wiki-backdrop__planks" />
      <div class="wiki-backdrop__mask" />
    </div>

    <FallingPetalsCanvas
      :plank-id="activePlank.id"
      :base-height="canopyBaseHeight"
      :footer-el="footerEl"
    />

    <WikiHeader
      v-model:search-query="searchQuery"
      :plank-id="activePlank.id"
      @search-submit="scrollToId('catalog')"
      @layout-change="canopyBaseHeight = $event"
    />

    <main>
      <HeroShowcase />

      <CreativeCatalogPanel
        v-model:active-section="activeSection"
        :sections="WIKI_SECTIONS"
        :entries="filteredEntries"
        :all-entries="WIKI_ENTRIES"
        :search-query="searchQuery"
        :selected-id="selectedId"
        :scale="scale"
        :reset-tick="resetTick"
        @select-entry="handleSelectEntry"
        @clear-search="handleClearSearch"
      />
    </main>

    <WikiFooter ref="footerRef" :plank-id="activePlank.id" />

    <McTooltipHost />
  </div>
</template>
