<script setup lang="ts">
import {ref} from 'vue'

withDefaults(defineProps<{
  modelValue: string
  placeholder?: string
  shortcut?: string
}>(), {
  placeholder: '搜索物品、方块或 ID…',
  shortcut: '/',
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  submit: []
}>()

const input = ref<HTMLInputElement>()
const focused = ref(false)

function focus() {
  input.value?.focus()
}

function blur() {
  input.value?.blur()
}

function onInput(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement).value)
}

function clear() {
  emit('update:modelValue', '')
  input.value?.focus()
}

defineExpose({focus, blur})
</script>

<template>
  <label class="mc-search" :class="{'mc-search--focused': focused}">
    <svg class="mc-search__icon" width="14" height="14" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="3" y="1" width="5" height="1" fill="currentColor" />
      <rect x="2" y="2" width="1" height="1" fill="currentColor" />
      <rect x="8" y="2" width="1" height="1" fill="currentColor" />
      <rect x="1" y="3" width="1" height="5" fill="currentColor" />
      <rect x="9" y="3" width="1" height="5" fill="currentColor" />
      <rect x="2" y="8" width="1" height="1" fill="currentColor" />
      <rect x="8" y="8" width="1" height="1" fill="currentColor" />
      <rect x="3" y="9" width="5" height="1" fill="currentColor" />
      <rect x="9" y="9" width="2" height="2" fill="currentColor" />
      <rect x="11" y="11" width="2" height="2" fill="currentColor" />
    </svg>
    <input
      ref="input"
      class="mc-search__input"
      type="search"
      :value="modelValue"
      :placeholder="placeholder"
      autocomplete="off"
      spellcheck="false"
      @input="onInput"
      @focus="focused = true"
      @blur="focused = false"
      @keydown.enter="emit('submit')"
    >
    <button
      v-if="modelValue"
      class="mc-search__clear"
      type="button"
      aria-label="清空搜索"
      @click="clear"
    >
      ×
    </button>
    <kbd v-else-if="shortcut && !focused" class="mc-search__kbd" aria-hidden="true">{{ shortcut }}</kbd>
  </label>
</template>

<style scoped>
.mc-search {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  height: 32px;
  padding: 0 8px;
  background: var(--theme-surface, #fbf3f5);
  border: 2px solid var(--theme-border, #c5a3aa);
  box-shadow: inset 1px 1px 0 var(--theme-bevel-in, #dfc7cc), inset -1px -1px 0 #fff;
  color: var(--theme-muted, #825d66);
  cursor: text;
}

.mc-search--focused {
  background: var(--theme-surface-focus, #fff9fa);
  border-color: var(--theme-border-strong, #9e6a76);
  color: var(--theme-heading, #4a2a31);
}

.mc-search__icon {
  flex: none;
  opacity: 0.85;
}

.mc-search__input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--theme-ink, #3a2328);
  caret-color: var(--theme-accent-text, #8f4a59);
  font: inherit;
  font-size: 13px;
}

.mc-search__input::placeholder {
  color: var(--theme-subtle, #9a7981);
}

.mc-search__input::-webkit-search-cancel-button {
  display: none;
}

.mc-search__clear {
  flex: none;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 1px solid var(--theme-border-mid, #cfa5ae);
  background: var(--theme-chip, #f2dfe3);
  color: var(--theme-heading, #4a2a31);
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}

.mc-search__clear:hover {
  border-color: var(--theme-border-strong, #9e6a76);
  background: var(--theme-chip-hover, #e8cdd3);
  color: var(--theme-ink, #2d171c);
}

.mc-search__kbd {
  flex: none;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  display: grid;
  place-items: center;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  color: var(--theme-muted, #7c5861);
  background: var(--theme-chip, #f2dfe3);
  border: 1px solid var(--theme-border-soft, #cfaeb5);
}
</style>
