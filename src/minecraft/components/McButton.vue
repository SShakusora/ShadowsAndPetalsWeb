<script setup lang="ts">
import {computed} from 'vue'

const props = withDefaults(defineProps<{
  variant?: 'stone' | 'primary' | 'ghost'
  active?: boolean
  disabled?: boolean
  href?: string
  target?: string
  rel?: string
  type?: 'button' | 'submit'
}>(), {
  variant: 'stone',
  active: false,
  disabled: false,
  type: 'button',
})

const emit = defineEmits<{ click: [event: MouseEvent] }>()

const resolvedRel = computed(() => {
  if (props.rel) return props.rel
  if (props.target === '_blank') return 'noopener noreferrer'
  return undefined
})

function onClick(event: MouseEvent) {
  if (props.disabled) {
    event.preventDefault()
    return
  }
  emit('click', event)
}
</script>

<template>
  <a
      v-if="href"
      class="mc-btn"
      :class="[`mc-btn--${variant}`, {'mc-btn--active': active, 'mc-btn--disabled': disabled}]"
      :href="disabled ? undefined : href"
      :target="target"
      :rel="resolvedRel"
      :aria-disabled="disabled || undefined"
      @click="onClick"
  >
    <slot/>
  </a>
  <button
      v-else
      class="mc-btn"
      :class="[`mc-btn--${variant}`, {'mc-btn--active': active}]"
      :type="type"
      :disabled="disabled"
      :aria-pressed="active || undefined"
      @click="onClick"
  >
    <slot/>
  </button>
</template>

<style scoped>
.mc-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 34px;
  padding: 6px 14px;
  border-radius: 0;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.2;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
  transition: background-color 80ms ease, filter 80ms ease, border-color 80ms ease;
}

.mc-btn:focus-visible {
  outline: 2px solid var(--theme-focus, #d88c9e);
  outline-offset: 2px;
}

/* Classic Minecraft stone button */
.mc-btn--stone {
  background: var(--mc-stone-bg, #8b8b8b);
  color: var(--mc-stone-ink, #fff);
  text-shadow: 1px 1px 0 var(--mc-stone-shadow-text, #3a3a3a);
  border: 2px solid var(--mc-stone-border, #1e1e1e);
  box-shadow: inset 2px 2px 0 var(--mc-stone-hi, #c6c6c6),
  inset -2px -2px 0 var(--mc-stone-lo, #555);
}

.mc-btn--stone:hover:not(:disabled):not(.mc-btn--disabled) {
  background: var(--mc-stone-hover-bg, #7888b2);
  border-color: var(--mc-stone-hover-border, #fff);
  box-shadow: inset 2px 2px 0 var(--mc-stone-hover-hi, #a3b3dc),
  inset -2px -2px 0 var(--mc-stone-hover-lo, #4d5a7c);
}

.mc-btn--stone.mc-btn--active,
.mc-btn--stone:active:not(:disabled) {
  background: var(--mc-stone-active-bg, #6c6c6c);
  box-shadow: inset 2px 2px 0 var(--mc-stone-active-hi, #4a4a4a),
  inset -2px -2px 0 var(--mc-stone-active-lo, #a5a5a5);
}

/* Adaptive pastel primary button matching the active plank theme */
.mc-btn--primary {
  background: var(--theme-accent, #c98696);
  color: #fff9fa;
  text-shadow: 1px 1px 0 var(--theme-accent-shadow, #7a4754);
  border: 2px solid var(--theme-accent-border, #6e404c);
  box-shadow: inset 2px 2px 0 var(--theme-accent-hi, #e6b8c3),
  inset -2px -2px 0 var(--theme-accent-lo, #9e606f);
}

.mc-btn--primary:hover:not(:disabled):not(.mc-btn--disabled) {
  background: var(--theme-accent-hover, #d695a4);
  border-color: var(--theme-heading, #4f2b34);
  box-shadow: inset 2px 2px 0 var(--theme-slot-hi, #f2ccd5),
  inset -2px -2px 0 var(--theme-accent-lo, #ab6b7b);
}

.mc-btn--primary:active:not(:disabled),
.mc-btn--primary.mc-btn--active {
  background: var(--theme-accent-active, #b37282);
  box-shadow: inset 2px 2px 0 var(--theme-accent-shadow, #8a4f5e),
  inset -2px -2px 0 var(--theme-accent-hi, #dea8b5);
}

/* Compact adaptive HUD toggle button */
.mc-btn--ghost {
  min-height: 30px;
  padding: 4px 10px;
  font-size: 12px;
  background: var(--theme-surface, rgba(251, 243, 245, 0.92));
  color: var(--theme-muted, #5c3a43);
  border: 2px solid var(--theme-border, #c5a3aa);
  box-shadow: inset 1px 1px 0 var(--mc-ghost-hi, #fff),
  inset -1px -1px 0 var(--theme-bevel-in, #dfc7cc);
}

.mc-btn--ghost:hover:not(:disabled):not(.mc-btn--disabled) {
  background: var(--mc-ghost-hover-bg, #fff);
  color: var(--theme-ink, #3a2328);
  border-color: var(--theme-border-strong, #a67682);
}

.mc-btn--ghost.mc-btn--active {
  background: var(--theme-ghost-active-bg, #e8c7cf);
  color: var(--theme-ghost-active-ink, #4a232d);
  border-color: var(--theme-ghost-active-border, #a86f7d);
  box-shadow: inset 1px 1px 0 var(--theme-ghost-active-hi, #c99aa5),
  inset -1px -1px 0 var(--theme-header-bevel, #faeef1);
}

.mc-btn:disabled,
.mc-btn--disabled {
  cursor: not-allowed;
  opacity: 0.45;
  filter: grayscale(0.4);
}
</style>
