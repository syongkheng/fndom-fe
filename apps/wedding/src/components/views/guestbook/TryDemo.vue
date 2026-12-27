<script setup lang="ts">
import { computed, defineAsyncComponent, h, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

/**
 * The landing page's way into the demo. A wide window shows it in the page; a narrower one offers a
 * button that opens it over the whole screen, and only then is its code fetched.
 */
const WIDE = '(min-width: 1000px)'
/** The full screen is a step in the address, so that the phone's own Back button closes it. */
const HASH = '#try'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const media = window.matchMedia(WIDE)
const wide = ref(media.matches)
const follow = () => (wide.value = media.matches)
const open = computed(() => !wide.value && route.hash === HASH)

const DemoBoard = defineAsyncComponent({
  loader: () => import('./DemoBoard.vue'),
  loadingComponent: () => h('p', { role: 'status' }, t('common.loading')),
  errorComponent: () => h('p', { role: 'alert' }, t('guestbook.landing.try.failed')),
})

const button = ref<HTMLButtonElement | null>(null)
const show = () => void router.push({ query: route.query, hash: HASH })
/** A second tap before the first has taken effect must not go back twice, off the page. */
let closing = false
/** Back to the entry it was opened from; someone who came by its link has none to go back to. */
function close() {
  if (closing || !open.value) return
  closing = true
  if (window.history.state?.back) router.back()
  else void router.replace({ query: route.query, hash: '' })
}

watch(
  open,
  (on) => {
    closing = false
    // the page behind stays where it is (a lock on <body> does not reach the window on this site)
    document.documentElement.classList.toggle('try-open', on)
  },
  { immediate: true },
)

onMounted(() => media.addEventListener('change', follow))
onUnmounted(() => {
  media.removeEventListener('change', follow)
  document.documentElement.classList.remove('try-open')
})
</script>

<template>
  <section class="try" :class="{ 'bp-panel try--card': !wide }" aria-labelledby="try-title">
    <h2 id="try-title">{{ t('guestbook.landing.try.title') }}</h2>
    <div class="try-words">
      <p>{{ t('guestbook.landing.try.line') }}</p>
      <p class="try-more">{{ t('guestbook.landing.try.demo') }}</p>
    </div>

    <DemoBoard v-if="wide" />
    <template v-else>
      <button
        ref="button"
        type="button"
        class="bp-btn bp-btn--primary try-button"
        aria-haspopup="dialog"
        @click="show"
      >
        {{ t('guestbook.landing.try.open') }}
      </button>
      <el-dialog
        :model-value="open"
        class="try-dialog"
        :title="t('guestbook.landing.try.title')"
        fullscreen
        append-to-body
        destroy-on-close
        :lock-scroll="false"
        :show-close="false"
        :before-close="close"
        @closed="button?.focus({ preventScroll: true })"
      >
        <template #header>
          <h2 class="try-dialog-title">{{ t('guestbook.landing.try.title') }}</h2>
          <button type="button" class="bp-btn try-close" @click="close">
            {{ t('guestbook.landing.try.close') }}
          </button>
        </template>
        <DemoBoard full />
      </el-dialog>
    </template>
  </section>
</template>

<style scoped>
.try {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.try--card {
  padding: 16px;
}

h2 {
  font-size: 1.3rem;
  font-weight: 800;
  color: var(--color-heading);
}

.try-words {
  line-height: 1.5;
}

.try-more {
  color: var(--color-text-secondary);
}

.try-button {
  min-height: 56px;
  font-size: 1.125rem;
}
</style>
<style>
/* the dialog is moved to <body>, out of the reach of scoped rules */
html.try-open {
  overflow: hidden;
}

.el-dialog.try-dialog.is-fullscreen {
  /* as on the real phone: the wish form's bar fades into this colour */
  --el-dialog-bg-color: var(--color-background);
  display: flex;
  flex-direction: column;
  padding: 0;
  border-radius: 0;
  overflow: hidden;
}

.try-dialog .el-dialog__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 0;
  padding: max(8px, env(safe-area-inset-top)) 12px 8px;
}

.try-dialog .try-dialog-title {
  font-size: 1.15rem;
  font-weight: 800;
  color: var(--color-heading);
}

.try-dialog .try-close {
  min-height: 44px;
  padding: 8px 24px;
  font-size: 1rem;
}

.try-dialog .el-dialog__body {
  flex: 1;
  min-height: 0;
  padding: 0 12px calc(12px + env(safe-area-inset-bottom));
  overflow-y: auto;
  overscroll-behavior: contain;
}
</style>
