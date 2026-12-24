<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PageBackButton from '@/components/common/PageBackButton.vue'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'
import ModerationList from './ModerationList.vue'
import SessionLinks from './SessionLinks.vue'
import SessionSettings from './SessionSettings.vue'

const { t } = useI18n()
const store = useGuestbookAdminStore()
const state = ref<'loading' | 'ready' | 'error'>('loading')

async function load() {
  state.value = 'loading'
  try {
    await store.load()
    state.value = 'ready'
  } catch {
    state.value = 'error'
  }
}

onMounted(load)
</script>

<template>
  <div class="guestbook-admin">
    <header class="head">
      <PageBackButton to="/admin" />
      <h1>{{ t('guestbook.name') }}</h1>
    </header>

    <p v-if="state === 'loading'" role="status">{{ t('common.loading') }}</p>
    <div v-else-if="state === 'error'" class="bp-panel failed">
      <p>{{ t('guestbook.admin.loadFailed') }}</p>
      <button type="button" class="bp-btn retry" @click="load">
        {{ t('guestbook.state.retry') }}
      </button>
    </div>
    <template v-else>
      <SessionSettings />
      <template v-if="store.event">
        <SessionLinks />
        <ModerationList />
      </template>
    </template>
  </div>
</template>

<style scoped>
.guestbook-admin {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  max-width: 860px;
  padding-bottom: 48px;
}

.guestbook-admin :deep(.el-input__wrapper),
.guestbook-admin :deep(.el-input-number),
.guestbook-admin :deep(.el-input-number__decrease),
.guestbook-admin :deep(.el-input-number__increase),
.guestbook-admin :deep(.el-switch),
.guestbook-admin :deep(.el-segmented__item) {
  min-height: 44px;
}

.guestbook-admin :deep(.el-input-number .el-input__wrapper) {
  min-height: 42px;
}

.guestbook-admin :deep(.el-switch) {
  min-width: 44px;
  justify-content: center;
}

.guestbook-admin :deep(.page-back) {
  width: 44px;
  height: 44px;
}

.head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-top: 24px;
}

.head h1 {
  margin: 0;
  font-size: 1.7rem;
  color: var(--color-heading);
}

.failed {
  padding: 16px;
}

.retry {
  min-height: 44px;
}
</style>
