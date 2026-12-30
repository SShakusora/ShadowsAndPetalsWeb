<script setup lang="ts">
import {computed, defineAsyncComponent, h, ref, watch} from 'vue'
import type McBlockViewerComponent from '../../minecraft/components/McBlockViewer.vue'
import McItemDecorators from '../../minecraft/components/McItemDecorators.vue'
import McModelIcon from '../../minecraft/components/McModelIcon.vue'
import McPanel from '../../minecraft/components/McPanel.vue'
import {
  DEFAULT_WIND_CHIME_COLOR,
  WIND_CHIME_COLORS,
} from '../../minecraft/models/windChime'
import type {WindChimeColor} from '../../minecraft/models/windChime'
import type {PreviewRequest} from '../../minecraft/models/types'
import {buildBlockStates, findDefaultStateIndex} from '../catalog'
import type {WikiEntry, WikiSection} from '../catalog'

const ViewerLoading = {
  render: () => h('div', {class: 'inspector__viewer-loading', role: 'status'}, '正在加载 3D 预览…'),
}

const McBlockViewer = defineAsyncComponent({
  loader: () => import('../../minecraft/components/McBlockViewer.vue'),
  loadingComponent: ViewerLoading,
  delay: 120,
})

const props = withDefaults(defineProps<{
  entry: WikiEntry | undefined
  section: WikiSection | undefined
  scale: number
  resetTick?: number
}>(), {
  resetTick: 0,
})

const viewer = ref<InstanceType<typeof McBlockViewerComponent>>()
const copied = ref(false)
const stateIndex = ref(0)
const ribbonColor = ref<WindChimeColor>(DEFAULT_WIND_CHIME_COLOR)
const vaneColor = ref<WindChimeColor>(DEFAULT_WIND_CHIME_COLOR)
let copyTimer = 0

const states = computed(() => (props.entry ? buildBlockStates(props.entry) : []))
const currentState = computed(() => states.value[stateIndex.value] ?? states.value[0])
const rockerySize = computed(() =>
    props.entry?.item.decorators?.find(d => d.type === 'rockery-size'),
)
const isWindChime = computed(() => props.entry?.id === 'shadowsandpetals:wind_chime')
const ribbonColorLabel = computed(() =>
    WIND_CHIME_COLORS.find(c => c.id === ribbonColor.value)?.label ?? '粉红色',
)
const vaneColorLabel = computed(() =>
    WIND_CHIME_COLORS.find(c => c.id === vaneColor.value)?.label ?? '粉红色',
)

watch(() => props.resetTick, () => {
  viewer.value?.resetView()
})

watch(
    () => props.entry,
    entry => {
      stateIndex.value = entry ? findDefaultStateIndex(entry, states.value) : 0
      ribbonColor.value = DEFAULT_WIND_CHIME_COLOR
      vaneColor.value = DEFAULT_WIND_CHIME_COLOR
      copied.value = false
    },
    {immediate: true},
)

const iconRequest = computed<PreviewRequest | undefined>(() => {
  if (!props.entry) return undefined
  if (
      isWindChime.value &&
      (ribbonColor.value !== DEFAULT_WIND_CHIME_COLOR || vaneColor.value !== DEFAULT_WIND_CHIME_COLOR)
  ) {
    return {
      id: props.entry.id,
      kind: 'item',
      properties: {ribbon: ribbonColor.value, vane: vaneColor.value},
    }
  }
  return {id: props.entry.id, kind: 'item'}
})

const request = computed<PreviewRequest | undefined>(() => {
  if (!props.entry) return undefined
  if (isWindChime.value) {
    return {
      id: props.entry.id,
      kind: 'block',
      properties: {ribbon: ribbonColor.value, vane: vaneColor.value},
      seed: 42,
    }
  }
  return {
    id: props.entry.id,
    kind: props.entry.kind,
    properties: props.entry.kind === 'block'
        ? (currentState.value?.properties ?? props.entry.defaultProperties)
        : undefined,
    seed: 42,
  }
})

async function copyId() {
  if (!props.entry) return
  try {
    await navigator.clipboard.writeText(props.entry.id)
    copied.value = true
    window.clearTimeout(copyTimer)
    copyTimer = window.setTimeout(() => {
      copied.value = false
    }, 1600)
  } catch {
    copied.value = false
  }
}
</script>

<template>
  <McPanel variant="inventory" :scale="scale" tag="aside" class="inspector" aria-label="物品快速检查器">
    <template v-if="entry">
      <header class="inspector__head">
        <div class="inspector__icon-box" aria-hidden="true">
          <div class="inspector__icon-stack">
            <McModelIcon v-if="iconRequest" :request="iconRequest"/>
            <McItemDecorators v-if="entry.item.decorators?.length" :decorators="entry.item.decorators"/>
          </div>
        </div>
        <div class="inspector__titles">
          <div class="inspector__name-row">
            <h3 class="inspector__name">{{ entry.name }}</h3>
            <span v-if="section" class="inspector__section" :style="{'--sec-color': section.accent}">
              {{ section.title }}
            </span>
            <span v-if="rockerySize" class="inspector__size-badge">
              <span class="inspector__axis inspector__axis--w">{{ rockerySize.width }}</span>×<span
                class="inspector__axis inspector__axis--h">{{ rockerySize.height }}</span>×<span
                class="inspector__axis inspector__axis--d">{{ rockerySize.depth }}</span>
            </span>
          </div>
          <p class="inspector__en">{{ entry.englishName }}</p>
        </div>
      </header>

      <button class="inspector__id" type="button" :title="`点击复制 ${entry.id}`" @click="copyId">
        <code>{{ entry.id }}</code>
        <span>{{ copied ? '已复制' : '复制 ID' }}</span>
      </button>

      <McPanel variant="inset" class="inspector__viewer-box">
        <McBlockViewer
            v-if="request"
            ref="viewer"
            :request="request"
            :auto-rotate="true"
            :show-grid="false"
        />
      </McPanel>

      <div v-if="isWindChime" class="inspector__dye-picker" role="group" aria-label="风铃配色">
        <div class="dye-picker__row">
          <div class="dye-picker__head">
            <span class="dye-picker__label">悬绳颜色</span>
            <span class="dye-picker__value">{{ ribbonColorLabel }}</span>
          </div>
          <div class="dye-picker__swatches">
            <button
                v-for="color in WIND_CHIME_COLORS"
                :key="`ribbon-${color.id}`"
                type="button"
                class="dye-swatch"
                :class="{'dye-swatch--active': ribbonColor === color.id}"
                :style="{backgroundColor: color.hex}"
                :title="`悬绳：${color.label}`"
                :aria-label="`悬绳：${color.label}`"
                :aria-pressed="ribbonColor === color.id"
                @click="ribbonColor = color.id"
            />
          </div>
        </div>
        <div class="dye-picker__row">
          <div class="dye-picker__head">
            <span class="dye-picker__label">短册颜色</span>
            <span class="dye-picker__value">{{ vaneColorLabel }}</span>
          </div>
          <div class="dye-picker__swatches">
            <button
                v-for="color in WIND_CHIME_COLORS"
                :key="`vane-${color.id}`"
                type="button"
                class="dye-swatch"
                :class="{'dye-swatch--active': vaneColor === color.id}"
                :style="{backgroundColor: color.hex}"
                :title="`短册：${color.label}`"
                :aria-label="`短册：${color.label}`"
                :aria-pressed="vaneColor === color.id"
                @click="vaneColor = color.id"
            />
          </div>
        </div>
      </div>

      <div v-if="states.length > 1" class="inspector__state-slider">
        <div class="state-slider__head">
          <label for="inspector-blockstate-slider" class="state-slider__label">方块状态</label>
          <span class="state-slider__count">{{ stateIndex + 1 }} / {{ states.length }}</span>
        </div>
        <input
            id="inspector-blockstate-slider"
            v-model.number="stateIndex"
            class="state-slider__input"
            type="range"
            :min="0"
            :max="states.length - 1"
            :step="1"
            :aria-valuetext="currentState?.label"
        >
      </div>

      <div class="inspector__body">
        <p class="inspector__summary">{{ entry.summary }}</p>

        <div class="inspector__meta-block">
          <span class="inspector__label">获取方式</span>
          <p>{{ entry.obtainHint }}</p>
        </div>

        <div v-if="entry.note" class="inspector__note" role="note">
          {{ entry.note }}
        </div>

        <div class="inspector__tags">
          <span v-for="tag in entry.tags" :key="tag" class="inspector__tag"># {{ tag }}</span>
        </div>
      </div>

    </template>

    <div v-else class="inspector__empty">
      请选择左侧创造栏中的任意物品以查看 3D 模型与属性信息。
    </div>
  </McPanel>
</template>

<style scoped>
.inspector {
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.inspector__head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.inspector__icon-box {
  width: 40px;
  height: 40px;
  flex: none;
  display: grid;
  place-items: center;
  background: var(--mc-inset-bg, #8b8b8b);
  box-shadow: inset 2px 2px 0 var(--mc-inset-shadow, #373737), inset -2px -2px 0 var(--mc-inset-hi, #fff);
}

.inspector__icon-stack {
  position: relative;
  width: 16px;
  height: 16px;
  transform: scale(2);
  transform-origin: center;
  image-rendering: pixelated;
}

.inspector__icon-box :deep(.model-icon) {
  width: 16px;
  height: 16px;
}

.inspector__size-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  font-weight: 700;
  color: #dcdcdc;
  background: #2f2f2f;
  border: 1px solid #161616;
  box-shadow: inset 1px 1px 0 #555;
  font-variant-numeric: tabular-nums;
}

.inspector__axis--w {
  color: #ff5555;
}

.inspector__axis--h {
  color: #55ff55;
}

.inspector__axis--d {
  color: #5555ff;
}

.inspector__titles {
  min-width: 0;
  flex: 1;
}

.inspector__name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.inspector__name {
  margin: 0;
  font-size: 18px;
  font-weight: 800;
  color: var(--mc-panel-heading, #202020);
  line-height: 1.2;
}

.inspector__section {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 6px;
  font-size: 11px;
  font-weight: 700;
  color: var(--mc-section-pill-ink, #222);
  background: var(--mc-section-pill-bg, #e4e4e4);
  border: 1px solid var(--mc-section-pill-border, #555);
  box-shadow: inset 3px 0 0 var(--sec-color, #666);
}

.inspector__en {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--mc-panel-muted, #555);
}

.inspector__id {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 5px 8px;
  background: var(--mc-chip-bg, #dcdcdc);
  border: 2px solid var(--mc-chip-border, #555);
  box-shadow: inset 1px 1px 0 var(--mc-chip-hi, #fff), inset -1px -1px 0 var(--mc-chip-lo, #a8a8a8);
  color: var(--mc-panel-title, #2b2b2b);
  font-size: 11px;
  cursor: pointer;
  text-align: left;
}

.inspector__id:hover {
  border-color: var(--mc-chip-hover-border, #2b2b2b);
  background: var(--mc-chip-hover-bg, #e9e9e9);
}

.inspector__id code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.inspector__id span {
  flex: none;
  color: var(--mc-panel-muted, #555);
  font-weight: 600;
}

.inspector__id:hover span {
  color: var(--mc-panel-heading, #222);
}

.inspector__viewer-box {
  position: relative;
  height: 230px;
  padding: 2px;
  overflow: hidden;
  background: radial-gradient(circle at 50% 45%, var(--mc-viewer-bg-inner, #9a9a9a) 0%, var(--mc-viewer-bg-outer, #7d7d7d) 100%);
}

.inspector__viewer-box :deep(.model-viewer) {
  min-height: 220px;
}

.inspector__viewer-box :deep(.inspector__viewer-loading) {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: #f4ece4;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.45);
}

.inspector__dye-picker {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 9px 10px;
  background: var(--mc-subpanel-bg, #b1b1b1);
  box-shadow: inset 2px 2px 0 var(--mc-subpanel-shadow, #707070), inset -2px -2px 0 var(--mc-subpanel-hi, #efefef);
}

.dye-picker__row {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.dye-picker__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.dye-picker__label {
  font-size: 12px;
  font-weight: 700;
  color: var(--mc-panel-title, #2c2c2c);
}

.dye-picker__value {
  font-size: 11px;
  font-weight: 700;
  color: var(--mc-panel-ink, #3f3f3f);
}

.dye-picker__swatches {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 4px;
}

.dye-swatch {
  aspect-ratio: 1 / 1;
  width: 100%;
  padding: 0;
  border: 2px solid #2b2b2b;
  box-shadow: inset 1px 1px 0 rgba(255, 255, 255, 0.35), inset -1px -1px 0 rgba(0, 0, 0, 0.3);
  cursor: pointer;
}

.dye-swatch:hover {
  border-color: #efefef;
}

.dye-swatch:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 1px;
}

.dye-swatch--active {
  border-color: #fff;
  box-shadow: 0 0 0 1px #1e1e1e, inset 0 0 0 1px rgba(0, 0, 0, 0.35);
}

.inspector__state-slider {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px 10px;
  background: var(--mc-subpanel-bg, #b1b1b1);
  box-shadow: inset 2px 2px 0 var(--mc-subpanel-shadow, #707070), inset -2px -2px 0 var(--mc-subpanel-hi, #efefef);
}

.state-slider__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.state-slider__label {
  font-size: 12px;
  font-weight: 700;
  color: var(--mc-panel-title, #2c2c2c);
}

.state-slider__count {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  font-weight: 700;
  color: var(--mc-panel-ink, #3f3f3f);
  font-variant-numeric: tabular-nums;
}

.state-slider__input {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 16px;
  margin: 0;
  background: var(--mc-slider-track-bg, #6b6b6b);
  border: 2px solid var(--mc-slider-track-border, #2b2b2b);
  box-shadow: inset 2px 2px 0 var(--mc-slider-track-shadow, #373737), inset -2px -2px 0 var(--mc-slider-track-hi, #9f9f9f);
  cursor: pointer;
}

.state-slider__input:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}

.state-slider__input::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 14px;
  height: 22px;
  background: var(--mc-slider-thumb-bg, #c6c6c6);
  border: 2px solid var(--mc-slider-thumb-border, #1e1e1e);
  box-shadow: inset 2px 2px 0 var(--mc-slider-thumb-hi, #fff), inset -2px -2px 0 var(--mc-slider-thumb-lo, #555);
  cursor: pointer;
}

.state-slider__input::-webkit-slider-thumb:hover {
  background: var(--mc-slider-thumb-hover, #dcdcdc);
}

.state-slider__input::-moz-range-thumb {
  width: 14px;
  height: 22px;
  border-radius: 0;
  background: var(--mc-slider-thumb-bg, #c6c6c6);
  border: 2px solid var(--mc-slider-thumb-border, #1e1e1e);
  box-shadow: inset 2px 2px 0 var(--mc-slider-thumb-hi, #fff), inset -2px -2px 0 var(--mc-slider-thumb-lo, #555);
  cursor: pointer;
}

.state-slider__input::-moz-range-thumb:hover {
  background: var(--mc-slider-thumb-hover, #dcdcdc);
}

.inspector__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--mc-panel-body, #292929);
}

.inspector__summary {
  margin: 0;
}

.inspector__meta-block {
  padding: 7px 9px;
  background: var(--mc-meta-bg, #b6b6b6);
  box-shadow: inset 2px 2px 0 var(--mc-meta-shadow, #7a7a7a), inset -2px -2px 0 var(--mc-meta-hi, #e6e6e6);
}

.inspector__meta-block p {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--mc-panel-title, #2b2b2b);
}

.inspector__label {
  font-size: 11px;
  font-weight: 700;
  color: var(--mc-panel-muted, #4f4f4f);
}

.inspector__note {
  padding: 7px 9px;
  background: var(--theme-note-bg, #f7e6ea);
  border: 2px solid var(--theme-note-border, #cfa1ac);
  color: var(--theme-note-text, #5c3540);
  font-size: 12px;
  line-height: 1.5;
}

.inspector__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.inspector__tag {
  font-size: 11px;
  color: var(--mc-tag-ink, #3f3f3f);
  background: var(--mc-tag-bg, #dcdcdc);
  border: 1px solid var(--mc-tag-border, #7f7f7f);
  padding: 1px 6px;
}

.inspector__foot {
  margin-top: auto;
  padding-top: 8px;
  border-top: 2px solid #969696;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.inspector__hint {
  font-size: 11px;
  color: #4c4c4c;
}

.inspector__badge {
  font-size: 11px;
  font-weight: 700;
  color: var(--theme-note-text, #6b3d48);
  background: var(--theme-chip, #f4e2e6);
  border: 1px solid var(--theme-border, #c59aa4);
  padding: 2px 7px;
}

.inspector__empty {
  padding: 40px 16px;
  text-align: center;
  color: var(--mc-panel-muted, #444);
  font-size: 13px;
}
</style>
