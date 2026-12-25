<script setup lang="ts">
import AppIcon from '@shared/components/common/AppIcon.vue'

/** A section that starts closed. What is inside stays in the page. */
defineProps<{ title: string }>()
</script>

<template>
  <details class="fold">
    <summary>
      <h2>{{ title }}</h2>
      <AppIcon name="chevron" size="20" />
    </summary>
    <div class="fold-body">
      <slot />
    </div>
  </details>
</template>

<style scoped>
.fold {
  border-bottom: 1px solid var(--color-divider);
}

summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 48px;
  cursor: pointer;
  list-style: none;
}

summary::-webkit-details-marker {
  display: none;
}

h2 {
  margin: 0;
  font-size: 1.1rem;
}

summary :deep(svg) {
  flex-shrink: 0;
  transition: transform 0.15s;
}

.fold[open] summary :deep(svg) {
  transform: rotate(90deg);
}

.fold-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 8px 0 16px;
}
</style>
