<script setup lang="ts">
import { computed } from 'vue'
import { ICON_SIZE, iconPixels, type IconName } from '@/utilities/guestbook/icons'

/** A small picture in the wall's own pixel art, for beside a label. */
const props = defineProps<{ name: IconName }>()
const pixels = computed(() => iconPixels(props.name))
</script>

<template>
  <svg
    class="pixel-icon"
    :viewBox="`0 0 ${ICON_SIZE} ${ICON_SIZE}`"
    shape-rendering="crispEdges"
    aria-hidden="true"
  >
    <rect
      v-for="(p, i) in pixels"
      :key="i"
      :x="p.x"
      :y="p.y"
      :width="p.w"
      :height="p.h"
      :fill="p.color"
    />
  </svg>
</template>

<style scoped>
.pixel-icon {
  flex: none;
  width: 42px;
  height: 42px;
}
</style>
