<script lang="ts" setup>
import { useToast } from '@/composables/useToast'
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useLayoutStateStore } from '@/stores/layoutState'
import { useNav } from '@/hooks/useNav'
import { useAuthenticationStore } from '@/stores/authentication'
import { usePermission } from '@/composables/usePermission'
import { useAnalyticsStore } from '@/stores/analytics'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { useThemeStore } from '@/stores/theme'
import { useLocale } from '@/composables/useLocale'
import { isActivePath } from '@/utilities/RouteUtils'
import { IS_WEDDING } from '@/constants/Site'

const authStore = useAuthenticationStore()
const layoutStore = useLayoutStateStore()
const navigate = useNav()
const { hasModuleAccess } = usePermission()
const { t } = useI18n()
const toast = useToast()
const route = useRoute()
const themeStore = useThemeStore()
const { locale, setLocale } = useLocale()

const { isAuthenticated } = storeToRefs(authStore)
const isInternal = computed(() => hasModuleAccess('SYSTEM', 5))
const { systems: analyticsSystems } = storeToRefs(useAnalyticsStore())

const closeMenu = () => layoutStore.mobileNavMenu.setFalse()

const handleMenuClick = (action: () => void) => {
  action()
  closeMenu()
}

// The login dialog opens only once the menu has fully closed, so focus is back on the
// menu button by then and closing the login dialog returns it there.
const loginRequested = ref(false)

const requestLogin = () => {
  loginRequested.value = true
  closeMenu()
}

const handleClosed = () => {
  if (!loginRequested.value) return
  loginRequested.value = false
  layoutStore.loginDialog.setTrue()
}

const isActive = (path: string) => isActivePath(route.path, path)

const handleLogout = () => {
  authStore.handleLogout()
  navigate.redirectToLanding()
  toast.success(t('toast.logoutSuccess'))
}

// Mirrors TopNavigation's primary links, numbered like a drawing index.
const items = computed(() => IS_WEDDING ? [] : [
  { key: 'home', label: t('nav.workbench'), path: '/', show: true },
  { key: 'house', label: t('nav.house'), path: '/house', show: true },
  { key: 'applePay', label: t('nav.applePay'), path: '/apple-pay', show: isAuthenticated.value },
  { key: 'camera', label: t('nav.camera'), path: '/camera', show: isAuthenticated.value },
  { key: 'analytics', label: t('nav.analytics'), path: '/analytics', show: isAuthenticated.value && analyticsSystems.value.length > 0 },
  { key: 'admin', label: t('nav.admin'), path: '/admin', show: isInternal.value },
].filter((i) => i.show))
</script>

<template>
  <el-dialog
    v-model="layoutStore.mobileNavMenu.isVisible"
    width="280px"
    align-center
    class="mobile-menu-dialog"
    @closed="handleClosed"
  >
    <!-- names the dialog for screen readers -->
    <template #header="{ titleId }">
      <span :id="titleId" class="sr-only">{{ t('nav.menuTitle') }}</span>
    </template>

    <div class="menu-container">
      <button v-if="!isAuthenticated" type="button" class="menu-item" @click="requestLogin">
        <span class="menu-label">{{ t('nav.login') }}</span>
      </button>

      <RouterLink
        v-for="(item, i) in items"
        :key="item.key"
        :to="item.path"
        class="menu-item"
        :aria-current="isActive(item.path) ? 'page' : undefined"
        @click="closeMenu"
      >
        <span class="menu-index" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
        <span class="menu-label">{{ item.label }}</span>
      </RouterLink>

      <RouterLink
        v-if="IS_WEDDING"
        to="/privacy"
        class="menu-item"
        :aria-current="isActive('/privacy') ? 'page' : undefined"
        @click="closeMenu"
      >
        <span class="menu-label">{{ t('footer.links.privacy') }}</span>
      </RouterLink>

      <template v-if="isAuthenticated">
        <el-divider class="menu-divider" />
        <RouterLink
          to="/profile"
          class="menu-item"
          :aria-current="isActive('/profile') ? 'page' : undefined"
          @click="closeMenu"
        >
          <span class="menu-label">{{ t('nav.profile') }}</span>
        </RouterLink>
        <button type="button" class="menu-item menu-item--danger" @click="handleMenuClick(handleLogout)">
          <span class="menu-label">{{ t('nav.logout') }}</span>
        </button>
      </template>

      <!-- Only on the narrowest phones, where the header has no room for these -->
      <div class="menu-prefs">
        <el-divider class="menu-divider" />
        <div class="menu-item menu-lang" role="group" :aria-label="t('nav.language')">
          <span class="menu-label" aria-hidden="true">{{ t('nav.language') }}</span>
          <button type="button" class="lang-btn" :aria-pressed="locale === 'en'" @click="setLocale('en')">EN</button>
          <button type="button" class="lang-btn" :aria-pressed="locale === 'zh'" @click="setLocale('zh')">中</button>
        </div>
        <button type="button" class="menu-item menu-theme" @click="themeStore.toggle()">
          <span class="menu-label">{{ t('nav.toggleTheme') }}</span>
        </button>
      </div>
    </div>
  </el-dialog>
</template>

<style scoped>
.mobile-menu-dialog {
  --menu-bg: var(--color-background-soft);
  --menu-hover: var(--color-background-mute);
  --menu-active: var(--el-color-primary-light-9);
  --menu-text: var(--color-heading);

  .el-dialog__body {
    padding: 0;
  }
}

.menu-container {
  display: flex;
  flex-direction: column;
  padding: 10px 0;
  background-color: var(--menu-bg);
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 44px;
  box-sizing: border-box;
  padding: 8px 20px;
  background: none;
  border: none;
  color: var(--menu-text);
  font: inherit;
  font-size: 0.95rem;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  user-select: none;
  transition: background 0.15s;
}

.menu-item:hover {
  background-color: var(--menu-hover);
}

.menu-item:active {
  background-color: var(--menu-active);
}

.menu-item:focus-visible,
.lang-btn:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: -2px;
}

.menu-item[aria-current='page'] {
  background-color: var(--color-primary-soft);
}

.menu-item--danger {
  color: var(--color-danger);
  opacity: 0.85;
}

.menu-index {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  color: var(--color-text-tertiary);
}

.menu-label {
  flex: 1;
  font-family: var(--font-mono);
  font-size: 0.85rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.menu-divider {
  margin: 8px 0;
}

.menu-lang {
  cursor: default;
}

.lang-btn {
  min-width: 44px;
  min-height: 44px;
  padding: 0 12px;
  background: none;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  color: var(--color-text);
  font: inherit;
  font-weight: 800;
  cursor: pointer;
}

.lang-btn[aria-pressed='true'] {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--color-on-primary);
}

.menu-prefs {
  display: none;
}

@media (max-width: 359px) {
  .menu-prefs {
    display: block;
  }
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
