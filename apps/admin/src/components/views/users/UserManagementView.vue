<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PageBackButton from '@shared/components/common/PageBackButton.vue'
import { useToast } from '@shared/composables/useToast'
import HttpClient from '@shared/interceptors/HttpClient'
import { ApiRoute } from '@shared/constants/ApiRoute'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { GRANTABLE_ROLES, MODULE_COLORS, OWNER_ROLE, type RoleDefinition } from '@/constants/Roles'
import type { AdminUser } from '@/interfaces/user.model'

/** The system people sign in to here; usernames are only unique within one. */
const SIGN_IN_SYSTEM = 'fnd'
/** The confirm button appears under the finger: ignore presses this long, so a double tap can't confirm. */
const CONFIRM_DELAY_MS = 500

const { t, locale } = useI18n()
const toast = useToast()
const auth = useAuthenticationStore()

const users = ref<AdminUser[]>([])
const loading = ref(true)
const failed = ref(false)
const saving = ref(false)
const search = ref('')

const drawerVisible = ref(false)
const selectedUser = ref<AdminUser | null>(null)
const draftRoles = ref<string[]>([])
const confirmVisible = ref(false)
const confirmArmed = ref(false)
let armTimer: ReturnType<typeof setTimeout> | undefined

const shownUsers = computed(() => {
  const needle = search.value.trim().toLowerCase()
  if (!needle) return users.value
  // `String`: a server not yet upgraded still sends numbers
  return users.value.filter((u) =>
    [u.username, u.email ?? '', String(u.id ?? '')].some((value) =>
      value.toLowerCase().includes(needle),
    ),
  )
})
const withRoles = computed(() => users.value.filter((u) => u.roles.length > 0).length)

const groupedRoles = computed(() => {
  const map: Record<string, RoleDefinition[]> = {}
  for (const role of GRANTABLE_ROLES) (map[role.module] ??= []).push(role)
  return map
})

const added = computed(() =>
  draftRoles.value.filter((role) => !selectedUser.value?.roles.includes(role)),
)
const removed = computed(
  () => selectedUser.value?.roles.filter((role) => !draftRoles.value.includes(role)) ?? [],
)
const changed = computed(() => added.value.length > 0 || removed.value.length > 0)

/** The server refuses to let owners remove their own owner role; say so instead of offering it. */
const isLocked = (role: string) =>
  role === OWNER_ROLE &&
  selectedUser.value?.system === SIGN_IN_SYSTEM &&
  selectedUser.value.username === auth.userProfile.username &&
  selectedUser.value.roles.includes(OWNER_ROLE)

const formatDate = (ts: number | null) => {
  if (!ts) return '—'
  return new Date(ts).toLocaleDateString(locale.value === 'zh' ? 'zh-CN' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

const formatLastSeen = (ts: number | null) => {
  if (!ts) return t('admin.users.never')
  const days = Math.floor((Date.now() - ts) / 86_400_000)
  if (days === 0) return t('admin.users.today')
  if (days === 1) return t('admin.users.yesterday')
  if (days < 30) return t('admin.users.daysAgo', { days })
  return formatDate(ts)
}

const roleName = (value: string) => {
  const role = GRANTABLE_ROLES.find((r) => r.value === value)
  return role ? `${t(role.labelKey)} (${value})` : value
}
const roleTagType = (role: string) => MODULE_COLORS[role.split('_')[0]] ?? 'info'

async function fetchUsers() {
  loading.value = true
  failed.value = false
  try {
    const res = await HttpClient.get(ApiRoute.ADMIN.LIST_USERS)
    users.value = res.data.data
  } catch {
    failed.value = true
    toast.error(t('toast.adminUsersLoadFailed'))
  } finally {
    loading.value = false
  }
}

/** The row's small print; an account without an id shows none. */
const metaLine = (user: AdminUser) =>
  [
    user.id ? t('admin.users.id', { id: user.id }) : '',
    t('admin.users.meta', {
      joined: formatDate(user.createdDt),
      seen: formatLastSeen(user.lastLoggedInDt),
    }),
  ]
    .filter(Boolean)
    .join(' · ')

function openRoleEditor(user: AdminUser) {
  selectedUser.value = user
  draftRoles.value = [...user.roles]
  drawerVisible.value = true
}

function toggleRole(role: string) {
  if (isLocked(role)) return
  draftRoles.value = draftRoles.value.includes(role)
    ? draftRoles.value.filter((r) => r !== role)
    : [...draftRoles.value, role]
}

function askToConfirm() {
  confirmArmed.value = false
  confirmVisible.value = true
  clearTimeout(armTimer)
  armTimer = setTimeout(() => (confirmArmed.value = true), CONFIRM_DELAY_MS)
}

async function saveRoles() {
  const user = selectedUser.value
  if (!user?.id || !confirmArmed.value || saving.value) return
  const roles = [...draftRoles.value]
  saving.value = true
  try {
    await HttpClient.post(ApiRoute.ADMIN.UPDATE_USER_ROLES(user.id), { roles })
    user.roles = roles
    toast.success(t('toast.adminRolesUpdated'))
    confirmVisible.value = false
    drawerVisible.value = false
  } catch {
    toast.error(t('toast.adminRolesFailed'))
  } finally {
    saving.value = false
  }
}

onMounted(fetchUsers)
onBeforeUnmount(() => clearTimeout(armTimer))
</script>

<template>
  <div class="users-root">
    <div class="users-header">
      <PageBackButton />
      <div class="users-header-text">
        <h1 class="users-title">{{ t('admin.users.title') }}</h1>
        <p class="users-subtitle">{{ t('admin.users.subtitle') }}</p>
      </div>
      <el-button :loading="loading" @click="fetchUsers">{{ t('admin.users.refresh') }}</el-button>
    </div>

    <el-input
      v-model="search"
      class="users-search"
      clearable
      :placeholder="t('admin.users.search')"
      :aria-label="t('admin.users.search')"
    />

    <div v-if="loading" class="users-state">
      <el-skeleton :rows="6" animated />
    </div>

    <div v-else-if="failed" class="users-state">
      <p>{{ t('toast.adminUsersLoadFailed') }}</p>
      <el-button @click="fetchUsers">{{ t('admin.users.retry') }}</el-button>
    </div>

    <template v-else>
      <p class="users-counts">
        {{ t('admin.users.counts', { total: users.length, withRoles }) }}
      </p>
      <p v-if="!shownUsers.length" class="users-state">
        {{ search.trim() ? t('admin.users.noMatch') : t('admin.users.empty') }}
      </p>
      <ul v-else class="user-list">
        <li v-for="user in shownUsers" :key="user.id ?? user.username">
          <button type="button" class="user-row" @click="openRoleEditor(user)">
            <span class="user-avatar" aria-hidden="true">
              {{ user.username.charAt(0).toUpperCase() }}
            </span>
            <span class="user-main">
              <span class="user-name">{{ user.username }}</span>
              <span v-if="user.email" class="user-email">{{ user.email }}</span>
              <span class="user-meta">{{ metaLine(user) }}</span>
              <span class="user-roles">
                <el-tag
                  v-for="role in user.roles"
                  :key="role"
                  :type="roleTagType(role)"
                  size="small"
                >
                  {{ role }}
                </el-tag>
                <span v-if="!user.roles.length" class="user-meta">{{
                  t('admin.users.member')
                }}</span>
              </span>
            </span>
            <span class="user-action">{{ t('admin.users.editRoles') }}</span>
          </button>
        </li>
      </ul>
    </template>
  </div>

  <el-drawer
    v-model="drawerVisible"
    :title="t('admin.users.drawerTitle', { name: selectedUser?.username ?? '' })"
    direction="rtl"
    size="min(400px, 100%)"
  >
    <div v-if="selectedUser" class="drawer-body">
      <p class="user-meta">
        {{ selectedUser.email }} · {{ t('admin.users.system', { system: selectedUser.system }) }}
      </p>

      <div>
        <div class="section-label">{{ t('admin.users.currentRoles') }}</div>
        <div class="user-roles">
          <el-tag
            v-for="role in draftRoles"
            :key="role"
            :type="roleTagType(role)"
            :closable="!isLocked(role)"
            size="small"
            @close="toggleRole(role)"
          >
            {{ role }}
          </el-tag>
          <span v-if="!draftRoles.length" class="user-meta">{{ t('admin.users.noRoles') }}</span>
        </div>
      </div>

      <div v-for="(roles, module) in groupedRoles" :key="module" class="role-group">
        <div class="section-label">{{ module }}</div>
        <button
          v-for="role in roles"
          :key="role.value"
          type="button"
          class="role-option"
          :class="{ selected: draftRoles.includes(role.value), danger: role.danger }"
          :aria-pressed="draftRoles.includes(role.value)"
          :disabled="isLocked(role.value)"
          @click="toggleRole(role.value)"
        >
          <span class="role-option-label">
            {{ t(role.labelKey) }}
            <span v-if="draftRoles.includes(role.value)" aria-hidden="true">✓</span>
          </span>
          <span class="role-option-desc">{{ t(role.descriptionKey) }}</span>
          <span v-if="isLocked(role.value)" class="role-option-desc">
            {{ t('admin.users.ownRole') }}
          </span>
        </button>
      </div>
    </div>

    <template #footer>
      <div class="drawer-footer">
        <span v-if="selectedUser && !selectedUser.id" class="user-meta">{{
          t('admin.users.noId')
        }}</span>
        <span v-else-if="!changed" class="user-meta">{{ t('admin.users.noChanges') }}</span>
        <el-button @click="drawerVisible = false">{{ t('common.cancel') }}</el-button>
        <el-button type="primary" :disabled="!changed || !selectedUser?.id" @click="askToConfirm">
          {{ t('admin.users.review') }}
        </el-button>
      </div>
    </template>
  </el-drawer>

  <el-dialog
    v-model="confirmVisible"
    :title="t('admin.users.confirmTitle', { name: selectedUser?.username ?? '' })"
    width="min(420px, 92vw)"
    class="confirm-roles"
  >
    <p v-if="selectedUser?.email" class="user-meta">{{ selectedUser.email }}</p>
    <template v-if="added.length">
      <div class="section-label">{{ t('admin.users.adding') }}</div>
      <ul class="change-list">
        <li v-for="role in added" :key="role">{{ roleName(role) }}</li>
      </ul>
    </template>
    <template v-if="removed.length">
      <div class="section-label">{{ t('admin.users.removing') }}</div>
      <ul class="change-list">
        <li v-for="role in removed" :key="role">{{ roleName(role) }}</li>
      </ul>
    </template>
    <p class="consequence">{{ t('admin.users.consequence') }}</p>
    <p v-if="added.includes(OWNER_ROLE)" class="consequence warning">
      {{ t('admin.users.ownerWarning') }}
    </p>
    <template #footer>
      <div class="drawer-footer">
        <el-button @click="confirmVisible = false">{{ t('admin.users.goBack') }}</el-button>
        <el-button type="primary" :loading="saving" :disabled="!confirmArmed" @click="saveRoles">
          {{ t('admin.users.confirm') }}
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped>
.users-root {
  max-width: 900px;
  width: 100%;
  min-width: 0;
  padding-bottom: 48px;
}

.users-header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 24px 0 16px;
}

.users-header-text {
  flex: 1;
  min-width: 0;
}

.users-title {
  font-size: 1.4rem;
  font-weight: 800;
  color: var(--color-heading);
}

.users-subtitle,
.users-counts {
  font-size: 0.85rem;
  color: var(--color-text-secondary);
}

.users-search {
  margin-bottom: 12px;
}

.users-search :deep(.el-input__wrapper) {
  min-height: 44px;
}

.users-counts {
  margin-bottom: 8px;
}

.users-state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 16px 0;
}

.user-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0;
  list-style: none;
}

.user-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 12px 16px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  background: var(--color-background-soft);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.user-row:hover,
.user-row:focus-visible {
  border-color: var(--color-primary);
}

.user-avatar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--color-primary-soft);
  color: var(--color-primary);
  font-weight: 700;
}

.user-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.user-name {
  font-weight: 700;
  color: var(--color-heading);
  overflow-wrap: anywhere;
}

.user-email {
  font-size: 0.82rem;
  overflow-wrap: anywhere;
}

.user-meta {
  font-size: 0.75rem;
  color: var(--color-text-secondary);
}

.user-roles {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.user-action {
  flex-shrink: 0;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--color-primary);
}

.drawer-body,
.role-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.drawer-body {
  gap: 16px;
}

.section-label {
  margin-bottom: 4px;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--color-text-secondary);
}

.role-option {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-height: 44px;
  padding: 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-background-soft);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.role-option.selected {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
}

.role-option.danger.selected {
  border-color: var(--color-danger);
}

.role-option:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.role-option-label {
  font-weight: 700;
  color: var(--color-heading);
}

.role-option-desc {
  font-size: 0.75rem;
  color: var(--color-text-secondary);
}

.drawer-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.change-list {
  margin: 0 0 12px;
  padding-left: 16px;
}

.consequence {
  margin-top: 8px;
}

.consequence.warning {
  color: var(--color-danger);
}

@media (max-width: 600px) {
  .el-button {
    min-height: 44px;
  }

  /* the round one would otherwise be stretched tall */
  .users-header :deep(.page-back) {
    width: 44px;
    height: 44px;
  }

  .user-row {
    flex-wrap: wrap;
  }

  .user-action {
    width: 100%;
    text-align: right;
  }
}
</style>
