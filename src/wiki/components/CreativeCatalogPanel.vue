<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref, watch} from 'vue'
import McButton from '../../minecraft/components/McButton.vue'
import McModelIcon from '../../minecraft/components/McModelIcon.vue'
import McPanel from '../../minecraft/components/McPanel.vue'
import McScrollbar from '../../minecraft/components/McScrollbar.vue'
import McSearchInput from '../../minecraft/components/McSearchInput.vue'
import McSectionBanner from '../../minecraft/components/McSectionBanner.vue'
import McSlot from '../../minecraft/components/McSlot.vue'
import {
  MC_TAB_ACTIVE_DARK_FRAME,
  MC_TAB_ACTIVE_FRAME,
  MC_TAB_HOVER_DARK_FRAME,
  MC_TAB_HOVER_FRAME,
  MC_TAB_IDLE_DARK_FRAME,
  MC_TAB_IDLE_FRAME,
} from '../../minecraft/pixelFrame'
import {groupEntriesBySection} from '../catalog'
import type {WikiEntry, WikiSection, WikiSectionId} from '../catalog'
import ItemInspector from './ItemInspector.vue'

const props = defineProps<{
  sections: WikiSection[]
  entries: WikiEntry[]
  allEntries: WikiEntry[]
  searchQuery: string
  activeSection: WikiSectionId | 'all'
  selectedId: string
  scale: number
  resetTick?: number
}>()

const emit = defineEmits<{
  'update:activeSection': [section: WikiSectionId | 'all']
  'update:searchQuery': [value: string]
  selectEntry: [entry: WikiEntry]
  clearSearch: []
}>()

const gridWrap = ref<HTMLDivElement>()
const searchRef = ref<InstanceType<typeof McSearchInput>>()
const availableWidth = ref(600)
let observer: ResizeObserver | undefined

const activeTabLabel = computed(() => {
  if (props.searchQuery.trim()) return '搜索物品'
  if (props.activeSection === 'all') return '全部物品'
  return props.sections.find(section => section.id === props.activeSection)?.title ?? '全部物品'
})

function onGlobalKeydown(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null
  const inField = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    searchRef.value?.focus()
  } else if (event.key === '/' && !inField && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault()
    searchRef.value?.focus()
  } else if (event.key === 'Escape' && inField && target?.classList.contains('mc-search__input')) {
    searchRef.value?.blur()
  }
}

const slotPx = computed(() => 18 * Math.min(8, Math.max(1, Math.round(props.scale))))
const scrollbarScale = computed(() => (availableWidth.value < 380 ? 2 : props.scale))
const columns = computed(() => {
  const maxFit = Math.floor(Math.max(144, availableWidth.value - 8) / slotPx.value)
  return Math.max(4, Math.min(9, maxFit))
})
const gridCssWidth = computed(() => columns.value * slotPx.value)
const tabFrameStyle = {
  '--mc-tab-idle-light': MC_TAB_IDLE_FRAME,
  '--mc-tab-hover-light': MC_TAB_HOVER_FRAME,
  '--mc-tab-active-light': MC_TAB_ACTIVE_FRAME,
  '--mc-tab-idle-dark': MC_TAB_IDLE_DARK_FRAME,
  '--mc-tab-hover-dark': MC_TAB_HOVER_DARK_FRAME,
  '--mc-tab-active-dark': MC_TAB_ACTIVE_DARK_FRAME,
}

const scrollContentKey = computed(() => `${props.activeSection}|${props.searchQuery}|${props.entries.length}|${columns.value}`)

watch([() => props.activeSection, () => props.searchQuery], () => {
  if (gridWrap.value) gridWrap.value.scrollTop = 0
})

const groups = computed(() => groupEntriesBySection(props.entries, props.sections))

const selectedEntry = computed(() =>
    props.allEntries.find(entry => entry.key === props.selectedId) ?? props.entries[0] ?? props.allEntries[0],
)

const selectedSection = computed(() =>
    props.sections.find(section => section.id === selectedEntry.value?.section),
)

function fillerCount(count: number): number {
  const remainder = count % columns.value
  return remainder === 0 ? 0 : columns.value - remainder
}

onMounted(() => {
  window.addEventListener('keydown', onGlobalKeydown)
  if (!gridWrap.value) return
  availableWidth.value = gridWrap.value.clientWidth || 600
  observer = new ResizeObserver(entries => {
    const width = entries[0]?.contentRect.width
    if (width) availableWidth.value = width
  })
  observer.observe(gridWrap.value)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
  observer?.disconnect()
})
</script>

<template>
  <section id="catalog" class="catalog-section" aria-labelledby="catalog-heading">
    <div class="catalog-section__head">
      <div>
        <h2 id="catalog-heading" class="catalog-section__title">所有物品</h2>
      </div>
    </div>

    <div class="catalog-layout">
      <div class="creative-browser">
        <!-- Horizontal Minecraft Creative Mode Tabs spanning the full window width -->
        <div class="creative-tabs" :style="tabFrameStyle" role="tablist" aria-orientation="horizontal"
             aria-label="物品栏分区标签">
          <button
              type="button"
              role="tab"
              class="creative-tab"
              :class="{'creative-tab--active': activeSection === 'all'}"
              :aria-selected="activeSection === 'all'"
              @click="emit('update:activeSection', 'all')"
          >
            全部
          </button>
          <button
              v-for="section in sections"
              :key="section.id"
              type="button"
              role="tab"
              class="creative-tab"
              :class="{'creative-tab--active': activeSection === section.id}"
              :aria-selected="activeSection === section.id"
              @click="emit('update:activeSection', section.id)"
          >
            {{ section.title }}
          </button>
        </div>

        <McPanel variant="inventory" :scale="scale" class="creative-window">
          <div class="creative-window__toolbar">
            <div class="creative-window__title-group">
              <span class="creative-window__title">{{ activeTabLabel }}</span>
              <span class="creative-window__count">{{ entries.length }}</span>
            </div>
            <div class="creative-window__search">
              <McSearchInput
                  ref="searchRef"
                  :model-value="searchQuery"
                  @update:model-value="emit('update:searchQuery', $event)"
              />
            </div>
          </div>
          <div class="creative-window__body">
            <div id="creative-inventory-scroll" ref="gridWrap" class="creative-window__scroll">
              <div v-if="groups.length" class="creative-grid-stack" :style="{width: `${gridCssWidth}px`}">
                <div v-for="group in groups" :key="group.section.id" class="creative-group">
                  <McSectionBanner
                      :title="group.section.title"
                      :scale="scale"
                      :width="columns * 18"
                      :height="18"
                      :fill="group.section.banner.fill"
                      :sprite="group.section.banner.sprite"
                      :color="group.section.banner.color"
                      :secondary-color="group.section.banner.secondaryColor"
                      :background="group.section.banner.background"
                      :shadow-color="group.section.banner.shadowColor"
                  />
                  <div
                      class="creative-group__slots"
                      :style="{gridTemplateColumns: `repeat(${columns}, ${slotPx}px)`}"
                  >
                    <McSlot
                        v-for="entry in group.entries"
                        :key="entry.key"
                        :item="entry.item"
                        :scale="scale"
                        :pin-on-click="false"
                        :selected="selectedEntry?.key === entry.key"
                        @activate="emit('selectEntry', entry)"
                    >
                      <template #item>
                        <McModelIcon :request="{id: entry.id, kind: 'item'}"/>
                      </template>
                    </McSlot>
                    <span
                        v-for="idx in fillerCount(group.entries.length)"
                        :key="`fill-${idx}`"
                        class="mc-slot-filler"
                        :style="{width: `${slotPx}px`, height: `${slotPx}px`, '--slot-scale': scale}"
                        aria-hidden="true"
                    />
                  </div>
                </div>
              </div>

              <div v-else class="creative-empty">
                <p>没有找到与当前筛选条件匹配的物品或方块。</p>
                <McButton variant="stone" @click="emit('clearSearch')">清空搜索</McButton>
              </div>
            </div>

            <McScrollbar
                :scroll-el="gridWrap ?? null"
                :scale="scrollbarScale"
                controls-id="creative-inventory-scroll"
                :content-key="scrollContentKey"
            />
          </div>
        </McPanel>
      </div>

      <ItemInspector
          :entry="selectedEntry"
          :section="selectedSection"
          :scale="scale"
          :reset-tick="resetTick"
      />
    </div>
  </section>
</template>

<style scoped>
.catalog-section {
  max-width: 1320px;
  margin: 0 auto;
  padding: 28px 20px 56px;
}

.catalog-section__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}

.catalog-section__title {
  margin: 0;
  font-size: clamp(22px, 2.8vw, 28px);
  color: var(--theme-heading, #4a2c34);
  text-shadow: 0 1px 0 var(--theme-title-shadow, rgba(255, 255, 255, 0.7));
}

.catalog-section__sub {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--theme-muted, #75525b);
}

/* Full-width Minecraft Creative Tabs docked flush above the #c6c6c6 panel */
.creative-browser {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  min-width: 0;
  filter: drop-shadow(0 8px 20px var(--theme-shadow, rgba(74, 44, 52, 0.18)));
}

.creative-tabs {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 4px;
  width: 100%;
  margin-bottom: 0;
  position: relative;
  z-index: 2;
  --mc-tab-idle: var(--mc-tab-idle-light);
  --mc-tab-hover: var(--mc-tab-hover-light);
  --mc-tab-active: var(--mc-tab-active-light);
}

.creative-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 0;
  padding: 4px 2px 7px;
  font: inherit;
  font-size: 16px;
  font-weight: 700;
  color: var(--mc-tab-idle-ink, #f1e6db);
  background: transparent;
  border-style: solid;
  border-color: transparent;
  border-width: 8px 8px 0 8px;
  border-image-source: var(--mc-tab-idle);
  border-image-slice: 4 4 0 4 fill;
  border-image-repeat: stretch;
  image-rendering: pixelated;
  cursor: pointer;
  white-space: nowrap;
}

.creative-tab:hover {
  border-image-source: var(--mc-tab-hover);
  color: var(--mc-tab-hover-ink, #fff);
}

.creative-tab:focus-visible {
  outline: 2px solid var(--theme-focus-soft, #f3b6c3);
  outline-offset: -3px;
}

.creative-tab--active {
  border-image-source: var(--mc-tab-active);
  color: var(--mc-tab-active-ink, #2c2c2c);
  margin-bottom: -6px;
  padding-bottom: 13px;
  position: relative;
  z-index: 3;
}

.catalog-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(300px, 0.9fr);
  align-items: start;
  gap: 20px;
}

.creative-window {
  flex: 1;
  min-width: 0;
  padding: 8px;
}

.creative-window__titlebar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.creative-window__toolbar {
  display: grid;
  grid-template-columns: auto minmax(180px, 1fr);
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
}

.creative-window__title-group {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  white-space: nowrap;
}

.creative-window__search {
  width: 100%;
  max-width: 340px;
  justify-self: end;
}

.creative-window__title {
  font-size: 14px;
  font-weight: 700;
  color: var(--mc-panel-ink, #3f3f3f);
}

.creative-window__count {
  font-size: 12px;
  font-weight: 700;
  color: var(--mc-panel-muted, #555);
  font-variant-numeric: tabular-nums;
}

.creative-window__body {
  display: flex;
  align-items: stretch;
  gap: 10px;
}

.creative-window__scroll {
  flex: 1;
  min-width: 0;
  padding: 6px;
  background: var(--mc-scroll-bg, #7c7c7c);
  box-shadow: inset 2px 2px 0 var(--mc-inset-shadow, #373737), inset -2px -2px 0 var(--mc-inset-hi, #fff);
  overflow-x: hidden;
  overflow-y: auto;
  max-height: 680px;
  display: flex;
  justify-content: center;
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.creative-window__scroll::-webkit-scrollbar {
  display: none;
}

.creative-grid-stack {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.creative-group {
  display: flex;
  flex-direction: column;
}

.creative-group__slots {
  display: grid;
  gap: 0;
}

.mc-slot-filler {
  display: block;
  position: relative;
  background: var(--mc-slot-bg, #8b8b8b);
  box-shadow: inset calc(var(--slot-scale, 3) * 1px) calc(var(--slot-scale, 3) * 1px) 0 var(--mc-slot-shadow, #373737),
  inset calc(var(--slot-scale, 3) * -1px) calc(var(--slot-scale, 3) * -1px) 0 var(--mc-slot-hi, #fff);
}

.mc-slot-filler::before {
  content: '';
  position: absolute;
  left: 0;
  bottom: 0;
  width: calc(var(--slot-scale, 3) * 1px);
  height: calc(var(--slot-scale, 3) * 1px);
  background: var(--mc-slot-bg, #8b8b8b);
  box-shadow: calc(var(--slot-scale, 3) * 17px) calc(var(--slot-scale, 3) * -17px) 0 var(--mc-slot-bg, #8b8b8b);
}

.creative-empty {
  padding: 40px 16px;
  text-align: center;
  color: #f4ece4;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.creative-empty p {
  margin: 0;
  font-size: 13px;
}

@media (max-width: 960px) {
  .catalog-layout {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 600px) {
  .catalog-section {
    padding: 20px 12px 40px;
  }

  .creative-window {
    padding: 4px;
  }

  .creative-window__toolbar {
    grid-template-columns: 1fr;
    gap: 8px;
    margin-bottom: 8px;
  }

  .creative-window__search {
    max-width: none;
    justify-self: stretch;
  }

  .creative-window__body {
    gap: 6px;
  }

  .creative-tabs {
    gap: 3px;
  }

  .creative-tab {
    padding: 2px 0 5px;
    gap: 4px;
    font-size: 14px;
  }

  .creative-tab--active {
    margin-bottom: -6px;
    padding-bottom: 11px;
  }
}
</style>

<style>
:root[data-theme="dark"] .creative-tabs {
  --mc-tab-idle: var(--mc-tab-idle-dark);
  --mc-tab-hover: var(--mc-tab-hover-dark);
  --mc-tab-active: var(--mc-tab-active-dark);
}
</style>
