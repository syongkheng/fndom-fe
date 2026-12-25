<script lang="ts" setup>
import AppIcon from '@shared/components/common/AppIcon.vue'
import type { Component } from 'vue'

defineProps<{
  icon: string | Component
  title: string
  message?: string
}>()
</script>

<template>
  <div class="empty-state">
    <div class="empty-icon">
      <el-icon v-if="typeof icon !== 'string'"><component :is="icon" /></el-icon>
      <AppIcon v-else :name="icon" />
    </div>
    <div class="empty-title">{{ title }}</div>
    <p v-if="message" class="empty-desc">{{ message }}</p>
    <slot />
  </div>
</template>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 60px 0;
  text-align: center;
}

.empty-icon {
  font-size: 2.4rem;
}

.empty-title {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--color-heading);
}

.empty-desc {
  font-size: 0.85rem;
  color: var(--color-text);
  opacity: 0.55;
  line-height: 1.5;
  margin: 0;
}
</style>
