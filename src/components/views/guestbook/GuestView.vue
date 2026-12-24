<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useLocale } from '@/composables/useLocale'
import { useToast } from '@/composables/useToast'
import { useGuestbookGuestStore } from '@/stores/guestbookGuest'
import { StorageKey } from '@/utilities/StorageUtils'
import type { GuestbookAvatar } from '@/interfaces/Guestbook.model'
import AvatarBuilder from './AvatarBuilder.vue'
import AvatarPreview from './AvatarPreview.vue'
import AvatarSprite from './AvatarSprite.vue'
import JoinForm from './JoinForm.vue'
import MessageForm from './MessageForm.vue'
import PhoneController from './PhoneController.vue'

const route = useRoute()
const { t } = useI18n()
const toast = useToast()
const { locale, setLocale } = useLocale()
const store = useGuestbookGuestStore()

const tab = ref<'message' | 'move'>('message')
const editing = ref<GuestbookAvatar | null>(null)

const tabs = computed(() => [
  { label: t('guestbook.tabs.message'), value: 'message' },
  { label: t('guestbook.tabs.move'), value: 'move' },
])

// returning guests who have written already most likely want to play
watch(
  () => store.phase,
  (phase) => {
    if (phase === 'live' && store.me?.messages.length) tab.value = 'move'
  },
)

const load = () => store.load(String(route.params.token))

async function saveAvatar() {
  if (!editing.value) return
  try {
    await store.updateAvatar(editing.value)
    editing.value = null
  } catch {
    toast.error(t('guestbook.avatar.saveFailed'))
  }
}

const onVisible = () => {
  if (document.visibilityState === 'visible') store.wake()
}

/** Joined in another tab: show that avatar here instead of a second join form. */
const onStorage = (event: StorageEvent) => {
  if (event.key !== StorageKey.GUESTBOOK_SESSIONS || !event.newValue) return
  // switches straight to the avatar; if that fails the form, and what was typed, stays
  if (store.phase === 'join') void store.resumeStored().catch(() => {})
}

onMounted(() => {
  window.addEventListener('storage', onStorage)
  document.addEventListener('visibilitychange', onVisible)
  void load()
})
onUnmounted(() => {
  window.removeEventListener('storage', onStorage)
  document.removeEventListener('visibilitychange', onVisible)
  store.disconnect()
})
</script>

<template>
  <div class="guest">
    <header class="guest-head">
      <div class="guest-heading">
        <h1>{{ store.event?.title || t('guestbook.name') }}</h1>
        <!-- what is on the screen, said over the title so that nothing below moves under a thumb -->
        <p class="guest-moment" :class="{ 'guest-moment--on': store.moment }" aria-live="polite">
          {{ store.moment ? t(`guestbook.controller.moment.${store.moment}`) : '' }}
        </p>
      </div>
      <button
        type="button"
        class="bp-btn guest-lang"
        :aria-label="t('nav.language')"
        @click="setLocale(locale === 'zh' ? 'en' : 'zh')"
      >
        {{ locale === 'zh' ? 'EN' : '中' }}
      </button>
    </header>

    <p v-if="store.phase === 'loading'" class="guest-state" role="status">
      {{ t('guestbook.state.loading') }}
    </p>

    <div v-else-if="store.phase === 'invalid'" class="guest-state bp-panel">
      <h2>{{ t('guestbook.state.invalidTitle') }}</h2>
      <p>{{ t('guestbook.state.invalidBody') }}</p>
    </div>

    <div
      v-else-if="store.phase === 'error' || store.phase === 'closed'"
      class="guest-state bp-panel"
    >
      <h2>{{ t(`guestbook.state.${store.phase}Title`) }}</h2>
      <p>{{ t(`guestbook.state.${store.phase}Body`) }}</p>
      <button type="button" class="bp-btn bp-btn--primary guest-action" @click="load">
        {{ t('guestbook.state.retry') }}
      </button>
    </div>

    <JoinForm v-else-if="store.phase === 'join' && store.info" />

    <template v-else-if="store.me">
      <div v-if="store.replaced" class="guest-state bp-panel">
        <h2>{{ t('guestbook.state.replacedTitle') }}</h2>
        <button type="button" class="bp-btn bp-btn--primary guest-action" @click="store.takeOver">
          {{ t('guestbook.state.takeOver') }}
        </button>
      </div>
      <template v-else>
        <section class="guest-me bp-panel">
          <AvatarSprite :avatar="store.me.guest.avatar" :scale="3" />
          <div class="guest-who">
            <strong>{{ store.me.guest.nickname }}</strong>
          </div>
          <button
            v-if="!editing && store.me.event.isOpen"
            type="button"
            class="bp-btn guest-action"
            @click="editing = { ...store.me.guest.avatar }"
          >
            {{ t('guestbook.avatar.edit') }}
          </button>
        </section>

        <template v-if="editing">
          <AvatarPreview v-model="editing" />
          <AvatarBuilder v-model="editing" />
          <div class="guest-edit">
            <button type="button" class="bp-btn guest-action" @click="editing = null">
              {{ t('common.cancel') }}
            </button>
            <button type="button" class="bp-btn bp-btn--primary guest-action" @click="saveAvatar">
              {{ t('common.save') }}
            </button>
          </div>
        </template>
        <template v-else>
          <el-segmented v-model="tab" :options="tabs" block size="large" />
          <MessageForm v-show="tab === 'message'" />
          <PhoneController v-if="tab === 'move'" />
        </template>
      </template>
    </template>
  </div>
</template>

<style scoped>
.guest {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  max-width: 460px;
  margin: 0 auto;
  padding: 16px 16px 32px;
  box-sizing: border-box;
  min-height: 100dvh;
}

.guest :deep(.el-segmented__item) {
  min-height: 44px;
}

.guest-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.guest-head h1 {
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: 1.35rem;
  color: var(--color-heading);
}

.guest-lang {
  min-width: 44px;
  min-height: 44px;
  flex-shrink: 0;
}

.guest-state {
  padding: 24px 16px;
  text-align: center;
}

.guest-action {
  min-height: 44px;
}

.guest-me {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
}

.guest-who {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.guest-heading {
  position: relative;
  flex: 1;
  min-width: 0;
}

/* always in the page, so that what appears in it is read out */
.guest-moment {
  position: absolute;
  inset: -6px 0;
  display: flex;
  align-items: center;
  margin: 0;
  padding: 0 12px;
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.3;
  color: var(--color-heading);
}

.guest-moment--on {
  background: var(--color-background-soft);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius);
}

.guest-edit {
  display: flex;
  gap: 12px;
}

.guest-edit button {
  flex: 1;
}
</style>
