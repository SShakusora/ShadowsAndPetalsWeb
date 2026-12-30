<script setup lang="ts">
import {computed, onBeforeUnmount, ref} from 'vue'
import McButton from '../../minecraft/components/McButton.vue'
import McTooltipHost from '../../minecraft/components/McTooltipHost.vue'
import {disposeLoadedIconRenderer} from '../../minecraft/rendering/iconLifecycle'
import {tooltipContext} from '../../minecraft/tooltip/useItemTooltip'
import {
  filterEntries,
  WIKI_ENTRIES,
  WIKI_SECTIONS,
} from '../catalog'
import type {WikiEntry, WikiSectionId} from '../catalog'
import {PAGE_HASH} from '../routes'
import CreativeCatalogPanel from './CreativeCatalogPanel.vue'

withDefaults(defineProps<{
  scale?: number
}>(), {
  scale: 3,
})

tooltipContext.advanced = true
const searchQuery = ref('')
const activeSection = ref<WikiSectionId | 'all'>('all')
const selectedId = ref<string>(WIKI_ENTRIES[0]?.key ?? '')
const resetTick = ref(0)

const filteredEntries = computed(() => filterEntries(WIKI_ENTRIES, searchQuery.value, activeSection.value))

function handleSelectEntry(entry: WikiEntry) {
  selectedId.value = entry.key
  resetTick.value++
}

function handleClearSearch() {
  searchQuery.value = ''
  activeSection.value = 'all'
}

onBeforeUnmount(disposeLoadedIconRenderer)
</script>

<template>
  <div class="wiki-catalog-view">
    <nav class="wiki-back-bar" aria-label="页面导航">
      <McButton variant="stone" :href="PAGE_HASH.home">← 返回主页</McButton>
    </nav>

    <CreativeCatalogPanel
        v-model:active-section="activeSection"
        v-model:search-query="searchQuery"
        :sections="WIKI_SECTIONS"
        :entries="filteredEntries"
        :all-entries="WIKI_ENTRIES"
        :selected-id="selectedId"
        :scale="scale"
        :reset-tick="resetTick"
        @select-entry="handleSelectEntry"
        @clear-search="handleClearSearch"
    />

    <McTooltipHost/>
  </div>
</template>

<style scoped>
.wiki-back-bar {
  max-width: 1320px;
  margin: 0 auto;
  padding: 46px 20px 0;
  display: flex;
  align-items: center;
}

@media (max-width: 600px) {
  .wiki-back-bar {
    padding: 32px 14px 0;
  }
}
</style>
