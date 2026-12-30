<script setup lang="ts">
import {ref} from 'vue'
import {parseTooltipData} from '../tooltip/import'
import type {ItemTooltipData} from '../tooltip/types'

const emit = defineEmits<{ loaded: [data: ItemTooltipData] }>()
const error = ref('')
let generation = 0

async function read(event: Event) {
  const input = event.target as HTMLInputElement, file = input.files?.[0], token = ++generation
  if (!file) return
  error.value = ''
  try {
    if (file.size > 2 * 1024 * 1024) throw new Error('说明文件超过 2 MB')
    const data = parseTooltipData(JSON.parse(await file.text()))
    if (token === generation) emit('loaded', data)
  } catch (reason) {
    if (token === generation) error.value = reason instanceof Error ? reason.message : String(reason)
  }
  input.value = ''
}
</script>

<template>
  <label>导入游戏说明 JSON <input type="file" accept=".json,application/json" @change="read"></label>
  <p v-if="error" role="alert">{{ error }}</p>
</template>
