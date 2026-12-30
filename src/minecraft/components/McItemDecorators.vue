<script setup lang="ts">
import {computed} from 'vue'
import {
  computeRockerySizeSprites,
  ROCKERY_DIGITS_SHEET_HEIGHT,
  ROCKERY_DIGITS_SHEET_WIDTH,
  ROCKERY_DIGITS_TEXTURE_REL,
} from '../decorators'
import type {ItemDecorator} from '../types'

const props = defineProps<{
  decorators?: ItemDecorator[]
  rockeryDigitsUrl?: string
}>()

const defaultBaseUrl = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL)
    ? import.meta.env.BASE_URL
    : '/'

const digitsUrl = computed(() => props.rockeryDigitsUrl ?? `${defaultBaseUrl}${ROCKERY_DIGITS_TEXTURE_REL}`)

const rockerySprites = computed(() => {
  const list = props.decorators ?? []
  return list.flatMap((decorator, decIndex) => {
    if (decorator.type !== 'rockery-size') return []
    return computeRockerySizeSprites(decorator.width, decorator.height, decorator.depth).map(sprite => ({
      key: `${decIndex}-${sprite.axis}-${sprite.digit}`,
      style: {
        left: `${sprite.x}px`,
        top: `${sprite.y}px`,
        width: `${sprite.width}px`,
        height: `${sprite.height}px`,
        backgroundImage: `url('${digitsUrl.value}')`,
        backgroundSize: `${ROCKERY_DIGITS_SHEET_WIDTH}px ${ROCKERY_DIGITS_SHEET_HEIGHT}px`,
        backgroundPosition: `${-sprite.u}px ${-sprite.v}px`,
      },
    }))
  })
})
</script>

<template>
  <span v-if="rockerySprites.length" class="mc-item-decorators" aria-hidden="true">
    <span
        v-for="sprite in rockerySprites"
        :key="sprite.key"
        class="mc-item-decorator__digit"
        :style="sprite.style"
    />
  </span>
</template>

<style scoped>
.mc-item-decorators {
  position: absolute;
  inset: 0;
  pointer-events: none;
  image-rendering: pixelated;
}

.mc-item-decorator__digit {
  position: absolute;
  background-repeat: no-repeat;
  image-rendering: pixelated;
}
</style>
