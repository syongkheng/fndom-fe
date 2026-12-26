<script setup lang="ts">
import { useToast } from '@shared/composables/useToast'
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import HttpClient from '@shared/interceptors/HttpClient'
import { ApiRoute } from '@shared/constants/ApiRoute'
import PageBackButton from '@shared/components/common/PageBackButton.vue'

const { t, locale } = useI18n()
const toast = useToast()

interface AdminRecord {
  id: number
  telegramUserId: number
  addedAt: number
}

const admins = ref<AdminRecord[]>([])
const loading = ref(true)
const removing = ref<Record<number, boolean>>({})

const addVisible = ref(false)
const addUserId = ref('')
const adding = ref(false)

const formatDt = (ts: number) =>
  new Date(ts).toLocaleDateString(locale.value === 'zh' ? 'zh-CN' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

const fetchAdmins = async () => {
  loading.value = true
  const res = await HttpClient.get(ApiRoute.TG_IMG.ADMIN.LIST).catch(() => null)
  admins.value = res?.data?.data ?? []
  loading.value = false
}

onMounted(fetchAdmins)

const openAdd = () => {
  addUserId.value = ''
  addVisible.value = true
}

const submitAdd = async () => {
  const userId = Number(addUserId.value.trim())
  if (!userId || isNaN(userId)) return
  adding.value = true
  const res = await HttpClient.post(ApiRoute.TG_IMG.ADMIN.ADD, { telegramUserId: userId }).catch(
    () => null,
  )
  adding.value = false
  if (res?.data?.data?.added) {
    toast.success(t('toast.adminTgUserAdded', { userId }))
    addVisible.value = false
    await fetchAdmins()
  } else {
    toast.error(t('toast.adminTgAddFailed'))
  }
}

const removeAdmin = async (record: AdminRecord) => {
  removing.value[record.id] = true
  const res = await HttpClient.post(ApiRoute.TG_IMG.ADMIN.REMOVE, {
    telegramUserId: record.telegramUserId,
  }).catch(() => null)
  removing.value[record.id] = false
  if (res?.data?.data?.removed) {
    admins.value = admins.value.filter((a) => a.id !== record.id)
    toast.success(t('toast.adminTgRemoved'))
  } else {
    toast.error(t('toast.adminTgRemoveFailed'))
  }
}
</script>

<template>
  <div class="tgia-root page-container" v-loading="loading">
    <!-- Header -->
    <div class="tgia-header">
      <div class="tgia-header-left">
        <PageBackButton />
        <div>
          <h1 class="tgia-title">{{ t('admin.botAdmins.title') }}</h1>
          <p class="tgia-subtitle">{{ t('admin.botAdmins.subtitle', { count: admins.length }) }}</p>
          <RouterLink class="tgia-link" to="/telegram-log-subscriptions">
            {{ t('admin.telegramLogSubscriptions.title') }}
          </RouterLink>
        </div>
      </div>
      <el-button type="primary" size="small" @click="openAdd">{{
        t('admin.botAdmins.add')
      }}</el-button>
    </div>

    <!-- Empty -->
    <div v-if="!loading && admins.length === 0" class="tgia-empty">
      {{ t('admin.botAdmins.empty') }}
    </div>

    <!-- List -->
    <div class="tgia-list">
      <div v-for="record in admins" :key="record.id" class="tgia-card">
        <div class="tgia-card-left">
          <div class="tgia-avatar">{{ String(record.telegramUserId).charAt(0) }}</div>
          <div class="tgia-info">
            <code class="tgia-uid">{{ record.telegramUserId }}</code>
            <span class="tgia-date">{{
              t('admin.botAdmins.added', { date: formatDt(record.addedAt) })
            }}</span>
          </div>
        </div>
        <el-button
          text
          type="danger"
          size="small"
          :loading="removing[record.id]"
          @click="removeAdmin(record)"
          >{{ t('admin.botAdmins.remove') }}</el-button
        >
      </div>
    </div>

    <!-- Add dialog -->
    <el-dialog
      v-model="addVisible"
      :title="t('admin.botAdmins.addTitle')"
      width="400px"
      :close-on-click-modal="false"
    >
      <el-form label-position="top" @submit.prevent="submitAdd">
        <el-form-item :label="t('admin.botAdmins.userId')" required>
          <el-input
            v-model="addUserId"
            :placeholder="t('admin.botAdmins.userIdPlaceholder')"
            type="number"
          />
          <p class="tgia-hint">{{ t('admin.botAdmins.userIdHint') }}</p>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="addVisible = false">{{ t('common.cancel') }}</el-button>
        <el-button
          type="primary"
          :loading="adding"
          :disabled="!addUserId.trim() || isNaN(Number(addUserId))"
          @click="submitAdd"
          >{{ t('admin.botAdmins.confirmAdd') }}</el-button
        >
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.tgia-root {
  max-width: 720px;
}

.tgia-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 24px 0 20px;
  gap: 12px;
}

.tgia-header-left {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
}

.tgia-title {
  font-size: 1.7rem;
  font-weight: 800;
  color: var(--color-heading);
  margin: 0;
}

.tgia-subtitle {
  font-size: 0.85rem;
  color: var(--color-text-secondary);
  margin: 4px 0 0;
}

.tgia-link {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-primary);
}

.tgia-empty {
  text-align: center;
  padding: 48px 0;
  font-size: 0.9rem;
  color: var(--color-text);
  opacity: 0.4;
}

.tgia-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tgia-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  background: var(--color-background-soft);
  transition: border-color 0.15s;
}

.tgia-card:hover {
  border-color: var(--el-color-primary-light-5);
}

.tgia-card-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.tgia-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--el-color-primary-light-8);
  color: var(--el-color-primary);
  font-size: 0.9rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  text-transform: uppercase;
}

.tgia-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.tgia-uid {
  font-size: 0.88rem;
  font-family: monospace;
  color: var(--color-heading);
  font-weight: 600;
}

.tgia-date {
  font-size: 0.72rem;
  color: var(--color-text);
  opacity: 0.45;
}

.tgia-hint {
  font-size: 0.72rem;
  color: var(--color-text);
  opacity: 0.45;
  margin: 4px 0 0;
  line-height: 1.4;
}
</style>
