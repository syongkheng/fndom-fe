<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useLocale } from '@shared/composables/useLocale'
import { useGuestbookGuestStore } from '@/stores/guestbookGuest'
import { StorageKey } from '@shared/utilities/StorageUtils'
import { characters } from '@/utilities/guestbook/cast'
import type { GuestbookAvatar } from '@/interfaces/Guestbook.model'
import CharacterPicker from './CharacterPicker.vue'
import GuestScene from './GuestScene.vue'
import LookEditor from './LookEditor.vue'
import NameForm from './NameForm.vue'
import PhoneController from './PhoneController.vue'
import WishForm from './WishForm.vue'

/** A second tap this soon after a new screen was meant for the last one. */
const SETTLE_MS = 400

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { locale, setLocale } = useLocale()
const store = useGuestbookGuestStore()

const cast = ref(characters())
/** Who a guest is about to be, and what they are called. */
const chosen = ref<GuestbookAvatar | null>(null)
const nickname = ref('')

/**
 * The screen to show. The steps are in the address (#name), so that the phone's own Back button goes
 * back a step rather than away.
 */
const step = computed(() => {
  const asked = route.hash.slice(1)
  if (store.phase === 'join') {
    if (asked === 'look') return 'look'
    return asked === 'name' && chosen.value ? 'name' : 'who'
  }
  if (store.phase !== 'live') return store.phase
  if (store.replaced) return 'replaced'
  if (asked === 'look') return 'look'
  // straight on from their name: a note to the couple first, then a message for the screen
  if (asked === 'secret' || asked === 'name') return 'secret'
  return asked === 'wish' ? 'wish' : 'play'
})

function go(to: string, how: 'push' | 'replace' = 'push') {
  void router[how]({ query: route.query, hash: to && `#${to}` })
}
/** Back to the screen this one was opened from. */
const leave = () => (window.history.state?.back ? router.back() : go('', 'replace'))
/**
 * Sent or skipped: on to the message. Not while a note is still on its way, or its answer would take
 * them off the message form; nor once the guestbook has closed.
 */
const noteDone = () => go(store.me?.event.isOpen && !store.sending ? 'wish' : '', 'replace')

function pick(avatar: GuestbookAvatar) {
  chosen.value = avatar
  go('name')
}

function dressed(avatar: GuestbookAvatar) {
  if (store.phase === 'live') return leave()
  chosen.value = avatar
  go('name', 'replace')
}

// just joined: a note to the couple comes next, unless another tab of this phone has sent something
watch(
  () => store.phase,
  (now, before) => {
    if (now !== 'live' || before !== 'join') return
    go(store.me?.messages.length ? '' : 'secret', 'replace')
  },
)

const root = ref<HTMLElement | null>(null)
const settling = ref(false)
let settleTimer: ReturnType<typeof setTimeout> | undefined
watch(
  step,
  (_, before) => {
    if (before === 'loading') return
    window.scrollTo(0, 0)
    // at once, while the tap still counts: only then does a phone open its keyboard for the name
    root.value?.querySelector<HTMLElement>('[data-focus]')?.focus()
    settling.value = true
    clearTimeout(settleTimer)
    settleTimer = setTimeout(() => (settling.value = false), SETTLE_MS)
  },
  { flush: 'post' },
)

const load = () => store.load(String(route.params.token))

const onVisible = () => {
  if (document.visibilityState === 'visible') store.wake()
}

/** Joined in another tab: show that avatar here instead of asking again. */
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
  clearTimeout(settleTimer)
  store.disconnect()
})
</script>

<template>
  <div
    ref="root"
    class="guest"
    :class="{ 'guest--settling': settling }"
    :lang="locale === 'zh' ? 'zh-Hans' : 'en'"
  >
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
        class="bp-btn"
        :lang="locale === 'zh' ? 'en' : 'zh-Hans'"
        @click="setLocale(locale === 'zh' ? 'en' : 'zh')"
      >
        {{ locale === 'zh' ? 'English' : '中文' }}
      </button>
    </header>

    <CharacterPicker v-if="step === 'who'" v-model="cast" @pick="pick" @own="go('look')" />
    <LookEditor
      v-else-if="step === 'look'"
      :start="store.me?.guest.avatar ?? chosen ?? cast[0]"
      :name="store.me?.guest.nickname"
      @done="dressed"
      @cancel="leave"
    />
    <NameForm
      v-else-if="step === 'name' && chosen"
      v-model="nickname"
      :avatar="chosen"
      @back="leave"
    />
    <!-- once: an answer that comes as they leave must not take them back a page further -->
    <WishForm v-else-if="step === 'secret'" note-only @done.once="noteDone" />
    <WishForm v-else-if="step === 'wish'" @done.once="leave" />
    <PhoneController v-else-if="step === 'play'" @wish="go('wish')" @look="go('look')" />

    <section v-else class="step guest-state">
      <GuestScene />
      <p v-if="step === 'loading'" role="status">{{ t('guestbook.state.loading') }}</p>
      <template v-else>
        <div class="step-ask">
          <h2 tabindex="-1" data-focus>{{ t(`guestbook.state.${step}Title`) }}</h2>
          <p v-if="step !== 'replaced'">{{ t(`guestbook.state.${step}Body`) }}</p>
        </div>
        <button
          v-if="step === 'replaced'"
          type="button"
          class="bp-btn bp-btn--primary"
          @click="store.takeOver"
        >
          {{ t('guestbook.state.takeOver') }}
        </button>
        <button
          v-else-if="step !== 'invalid'"
          type="button"
          class="bp-btn bp-btn--primary"
          @click="load"
        >
          {{ t('guestbook.state.retry') }}
        </button>
      </template>
    </section>
  </div>
</template>

<style src="./guest.css"></style>
<style scoped>
.guest-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.guest-head h1 {
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: 1.25rem;
  line-height: 1.25;
}

.guest-head .bp-btn {
  flex: none;
  min-height: 44px;
  font-size: 1rem;
}

.guest-heading {
  position: relative;
  flex: 1;
  min-width: 0;
}

/* always in the page, so that what appears in it is read out */
.guest-moment {
  position: absolute;
  inset: -8px 0 auto;
  z-index: 2;
  display: flex;
  align-items: center;
  /* over the whole title; large text goes on down over the picture, rather than being cut off */
  min-height: calc(100% + 16px);
  padding: 4px 12px;
  /* not so large on a narrow phone that a long word has to be broken */
  font-size: min(1rem, 9vw);
  font-weight: 700;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.guest-moment--on {
  background: var(--color-background-soft);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius);
}

.guest-state {
  text-align: center;
}
</style>
