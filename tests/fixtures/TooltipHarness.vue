<script setup lang="ts">
import {onBeforeUnmount, ref} from 'vue'
import McSlot from '../../src/minecraft/components/McSlot.vue'
import McModelIcon from '../../src/minecraft/components/McModelIcon.vue'
import McTooltipHost from '../../src/minecraft/components/McTooltipHost.vue'
import McTooltipImport from '../../src/minecraft/components/McTooltipImport.vue'
import {exampleItems, longTooltip} from '../../src/minecraft/tooltip/examples'
import {tooltipContext} from '../../src/minecraft/tooltip/useItemTooltip'
import {tooltipText} from '../../src/minecraft/tooltip/normalize'
import {disposeLoadedIconRenderer} from '../../src/minecraft/rendering/iconLifecycle'
import type {ItemTooltipData} from '../../src/minecraft/tooltip/types'
import type {SlotItem} from '../../src/minecraft/types'

const scale = ref(3), imported = ref<SlotItem>()
const silentFixtures = new URLSearchParams(location.search).has('silent')
const long = {
  name: '长说明测试',
  tooltip: longTooltip(),
  icon: '/mc/assets/shadowsandpetals/textures/item/aluminum_ingot.png'
}

function load(data: ItemTooltipData) {
  imported.value = {name: tooltipText(data.elements.slice(0, 1)) || '导入项', tooltip: data, icon: long.icon}
}

onBeforeUnmount(disposeLoadedIconRenderer)
</script>
<template>
  <main class="home">
    <div class="tooltip-demo">
      <p>Tooltip verification</p>
      <div class="tooltip-demo__slots">
        <McSlot v-for="entry in exampleItems" :key="entry.id" :item="entry.item" :scale="scale">
          <template #item>
            <McModelIcon :request="{id: entry.id, kind: 'item'}"/>
          </template>
        </McSlot>
        <McSlot :item="long" :scale="scale"/>
        <McSlot v-if="imported" :item="imported" :scale="scale"/>
        <template v-if="silentFixtures">
          <McSlot label="Empty fixture"/>
          <McSlot :item="{name: 'Disabled fixture'}" disabled/>
          <McSlot
              :item="{name: 'Hidden fixture', tooltip: {schemaVersion: 1, source: 'manual', locale: 'zh_cn', elements: []}}"/>
        </template>
      </div>
      <div class="tooltip-demo__controls">
        <label><input v-model="tooltipContext.advanced" type="checkbox">高级说明</label>
        <label>像素倍率<select v-model="scale">
          <option :value="1">1×</option>
          <option :value="2">2×</option>
          <option :value="3">3×</option>
        </select></label>
        <McTooltipImport @loaded="load"/>
      </div>
    </div>
  </main>
  <McTooltipHost/>
</template>
