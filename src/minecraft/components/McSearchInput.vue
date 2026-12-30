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
    <svg class="mc-search__icon" width="14" height="14" viewBox="0 0 14 14" shape-rendering="crispEdges"
         aria-hidden="true">
      <rect x="3" y="1" width="5" height="1" fill="currentColor"/>
      <rect x="2" y="2" width="1" height="1" fill="currentColor"/>
      <rect x="8" y="2" width="1" height="1" fill="currentColor"/>
      <rect x="1" y="3" width="1" height="5" fill="currentColor"/>
      <rect x="9" y="3" width="1" height="5" fill="currentColor"/>
      <rect x="2" y="8" width="1" height="1" fill="currentColor"/>
      <rect x="8" y="8" width="1" height="1" fill="currentColor"/>
      <rect x="3" y="9" width="5" height="1" fill="currentColor"/>
      <rect x="9" y="9" width="2" height="2" fill="currentColor"/>
      <rect x="11" y="11" width="2" height="2" fill="currentColor"/>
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
  background: #000;
  border: 2px solid var(--mc-search-border-tl, #373737);
  border-right-color: var(--mc-search-border-br, #fff);
  border-bottom-color: var(--mc-search-border-br, #fff);
  box-shadow: inset 1px 1px 0 #1c1c1c, inset -1px -1px 0 #2b2b2b;
  color: #a0a0a0;
  cursor: text;
}

.mc-search--focused {
  background: #000;
  border-color: var(--mc-search-focus-border, #fff);
  outline: 2px solid var(--mc-search-focus-outline, #1e1e1e);
  outline-offset: 0;
  color: #fff;
}

.mc-search__icon {
  flex: none;
  opacity: 0.9;
}

.mc-search__input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: #fff;
  caret-color: #fff;
  text-shadow: 1px 1px 0 #3f3f3f;
  font: inherit;
  font-size: 13px;
}

.mc-search__input::placeholder {
  color: #808080;
  text-shadow: none;
}

.mc-search__input::-webkit-search-cancel-button {
  display: none;
}

.mc-search__clear {
  flex: none;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 1px solid #1e1e1e;
  background: #8b8b8b;
  box-shadow: inset 1px 1px 0 #dcdcdc, inset -1px -1px 0 #4f4f4f;
  color: #fff;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}

.mc-search__clear:hover {
  background: #a4a4a4;
  color: #fff;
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
  color: #b8b8b8;
  background: #242424;
  border: 1px solid #555;
  box-shadow: inset 1px 1px 0 #3d3d3d;
}
</style>
