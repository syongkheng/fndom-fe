<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '@shared/components/common/AppIcon.vue'

/** A section that starts closed. What is inside stays in the page. */
defineProps<{ title: string }>()

const fold = ref<HTMLDetailsElement>()

/** For a button elsewhere on the page: opens it, brings it to the top and moves the keyboard there. */
function reveal() {
  const details = fold.value
  if (!details) return
  details.open = true
  details.querySelector('summary')?.focus({ preventScroll: true })
  details.scrollIntoView?.({ block: 'start' })
}
defineExpose({ reveal })
</script>

<template>
  <details ref="fold" class="fold">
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
  /* clear of the sticky header when scrolled to */
  scroll-margin-top: 72px;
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
