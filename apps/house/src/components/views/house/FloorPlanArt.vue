<script setup lang="ts">
import { activePlan } from '@/constants/houseplan/floorplan'
import { categoryColor } from '@/constants/houseplan/furniture'
import { couplesHome } from '@/constants/houseplan/presets'
import { footprint } from '@/utilities/houseGeometry'

/** The planner's own sample home, drawn flat for the front page: nothing here loads the 3D engine. */
defineProps<{ label: string }>()

const MARGIN = 0.3
const viewBox = [
  -MARGIN,
  -MARGIN,
  activePlan.width + MARGIN * 2,
  activePlan.depth + MARGIN * 2,
].join(' ')
const floor = activePlan.outline.map((point) => point.join(',')).join(' ')
const pieces = couplesHome.items.map((item) => {
  const { x0, y0, x1, y1 } = footprint(item)
  return {
    key: item.uid,
    x: x0,
    y: y0,
    width: x1 - x0,
    height: y1 - y0,
    fill: `#${categoryColor(item.category).toString(16).padStart(6, '0')}`,
  }
})
</script>

<template>
  <svg class="plan" :viewBox="viewBox" role="img" :aria-label="label">
    <polygon class="floor" :points="floor" />
    <rect v-for="{ key, ...piece } in pieces" :key="key" v-bind="piece" rx="0.08" />
    <line
      v-for="(wall, i) in activePlan.walls"
      :key="i"
      :class="wall.kind"
      :x1="wall.x1"
      :y1="wall.y1"
      :x2="wall.x2"
      :y2="wall.y2"
    />
    <!-- windows: the wall opened up and glazed, as on a drawing -->
    <g v-for="(w, i) in activePlan.windows" :key="`w${i}`" class="window">
      <line class="glass" :x1="w.x1" :y1="w.y1" :x2="w.x2" :y2="w.y2" />
      <line class="pane" :x1="w.x1" :y1="w.y1" :x2="w.x2" :y2="w.y2" />
    </g>
  </svg>
</template>

<style scoped>
.plan {
  display: block;
  width: 100%;
  height: auto;
  padding: 8px;
  border-radius: var(--radius);
  background: var(--color-background-soft);
}

.floor {
  fill: var(--color-background-mute);
}

.wall {
  stroke: var(--color-heading);
  stroke-width: 0.15;
  stroke-linecap: square;
}

/* a doorway: the gap in the wall, marked thinly */
.door {
  stroke: var(--color-text-tertiary);
  stroke-width: 0.04;
}

.parapet {
  stroke: var(--color-text-tertiary);
  stroke-width: 0.08;
}

.glass {
  stroke: #2a8fe0;
  stroke-width: 0.17;
}

.pane {
  stroke: var(--color-background-soft);
  stroke-width: 0.04;
}
</style>
