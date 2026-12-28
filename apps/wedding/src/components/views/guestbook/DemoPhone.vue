<script setup lang="ts">
import { nextTick, onUnmounted, provide, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { GuestbookAvatar } from '@/interfaces/Guestbook.model'
import { GUEST_CONTROLS } from '@/stores/guestControls'
import { characters } from '@/utilities/guestbook/cast'
import type { PhonePage, TryParty } from '@/utilities/guestbook/tryParty'
import CharacterPicker from './CharacterPicker.vue'
import PhoneController from './PhoneController.vue'
import WishForm from './WishForm.vue'

/**
 * A guest's phone for the demo: the real controller, wish form and character picker, working from the
 * demo's stand-in rather than a guest's store. What the real phone offers besides (a secret note that
 * is saved for the couple, dressing up with a selfie) is left out.
 */
const props = defineProps<{
  party: TryParty
  /** Smaller controls and no picture, to share a phone's screen with the big screen. */
  compact?: boolean
}>()
const page = defineModel<PhonePage>('page', { required: true })
const { t, locale } = useI18n()

provide(GUEST_CONTROLS, props.party.controls)

const cast = ref(characters())

/** As on the real phone: a second tap this soon after a new screen was meant for the last one. */
const SETTLE_MS = 400
const root = ref<HTMLElement | null>(null)
const settling = ref(false)
let settleTimer: ReturnType<typeof setTimeout> | undefined

/** To the top of the new screen, and its question read out. */
async function show(next: PhonePage) {
  page.value = next
  await nextTick()
  const el = root.value
  if (!el) return
  // full screen, it is the dialog that scrolls: back to the big screen, or to the question
  const dialog = el.closest<HTMLElement>('.el-dialog__body')
  if (!dialog) el.scrollTop = 0
  else if (next === 'play') dialog.scrollTop = 0
  else dialog.scrollTop += el.getBoundingClientRect().top - dialog.getBoundingClientRect().top
  el.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true })
  settling.value = true
  clearTimeout(settleTimer)
  settleTimer = setTimeout(() => (settling.value = false), SETTLE_MS)
}

/**
 * The wish form brings its field to the middle of the screen, clear of a phone's keyboard. From a
 * frame in a page that would drag the page along, and the big screen out of sight: the page goes back,
 * and moves only as far as it must to show the field.
 */
function holdPage({ target }: FocusEvent) {
  if (props.compact || !(target instanceof HTMLTextAreaElement)) return
  const { scrollX: left, scrollY: top } = window
  requestAnimationFrame(() => {
    window.scrollTo({ left, top, behavior: 'instant' })
    target.scrollIntoView({ block: 'nearest' })
  })
}

function dress(avatar: GuestbookAvatar) {
  props.party.dress(avatar)
  void show('play')
}

onUnmounted(() => clearTimeout(settleTimer))
</script>

<template>
  <div
    ref="root"
    class="demo-phone guest"
    :class="{ 'demo-phone--compact': compact, 'guest--settling': settling }"
    :lang="locale === 'zh' ? 'zh-Hans' : 'en'"
    @focus.capture="holdPage"
  >
    <p class="demo-phone-title">{{ party.controls.me?.event.title }}</p>
    <PhoneController v-if="page === 'play'" @wish="show('wish')" @look="show('look')" />
    <!-- once: an answer that comes as they leave must not count twice -->
    <WishForm v-else-if="page === 'wish'" @done.once="show('play')" />
    <template v-else>
      <button type="button" class="bp-btn" @click="show('play')">
        {{ t('guestbook.landing.try.back') }}
      </button>
      <CharacterPicker v-model="cast" @pick="dress" />
    </template>
  </div>
</template>

<style src="./guest.css"></style>
<style scoped>
/* the real phone's screens are sized to the window; here they are in a box of the page */
.demo-phone.guest {
  height: 100%;
  min-height: 0;
  overflow-y: auto;
}

.demo-phone :deep(.pad) {
  --pad: 80px;
}

/* the frame is as narrow as a small phone: the wish goes under its picture, like the two beside it */
.demo-phone:not(.demo-phone--compact) :deep(.step-more > .says) {
  flex-direction: column;
  gap: 0;
  padding: 4px;
}

/* here the frame itself scrolls: the bar sits on its bottom edge, not above its padding */
.demo-phone:not(.demo-phone--compact) :deep(.step-bar) {
  bottom: calc(var(--foot) * -1);
}

/*
 * The frame is as narrow and as short as a small phone, but guest.css and the wish form look at the
 * window: their small-phone sizes, here too.
 */
.demo-phone:not(.demo-phone--compact).guest {
  --u: 2;
  gap: 8px;
}

.demo-phone:not(.demo-phone--compact) :deep(h2) {
  font-size: 1.25rem;
}

.demo-phone:not(.demo-phone--compact) :deep(.bp-btn) {
  min-height: 48px;
}

.demo-phone:not(.demo-phone--compact) :deep(.bp-btn--primary) {
  min-height: 56px;
}

.demo-phone:not(.demo-phone--compact) :deep(.wishes) {
  gap: 4px;
}

.demo-phone:not(.demo-phone--compact) :deep(.wish) {
  min-height: 52px;
  gap: 4px;
  padding: 4px;
  font-size: 1rem;
}

.demo-phone:not(.demo-phone--compact) :deep(.wish svg) {
  width: 28px;
  height: 28px;
}

.demo-phone:not(.demo-phone--compact) :deep(.step) {
  gap: 8px;
}

.demo-phone:not(.demo-phone--compact) :deep(.scene-says) {
  margin-top: 4px;
  margin-right: 4px;
  margin-bottom: calc(1.5rem + 4px);
  padding: 4px 10px;
  line-height: 1.2;
}

/* a swipe that starts on an arrow can still scroll */
.demo-phone :deep(.pad-btn) {
  touch-action: manipulation;
}

/* no dressing up from scratch, and no secret note: nobody is here to save it for */
.demo-phone :deep(.cast + .step-more > :nth-child(2)),
.demo-phone :deep(.wish:has(input[value='secret'])) {
  display: none;
}

.demo-phone-title {
  font-weight: 800;
  line-height: 1.25;
  text-align: center;
  color: var(--color-heading);
}

/* sharing a phone's screen with the big screen: small controls, and no second picture */
.demo-phone--compact.guest {
  --u: 2;
  gap: 8px;
  height: auto;
  padding: 0;
  overflow: visible;
}

.demo-phone--compact .demo-phone-title {
  display: none;
}

.demo-phone--compact :deep(.step),
.demo-phone--compact :deep(.step-more) {
  gap: 8px;
}

/* what the character says, without the picture it stands in */
.demo-phone--compact :deep(.scene) {
  min-height: 0;
  background: none;
}

.demo-phone--compact :deep(.scene canvas),
.demo-phone--compact :deep(.scene-name),
.demo-phone--compact :deep(.scene-says::before) {
  display: none;
}

.demo-phone--compact :deep(.scene-says) {
  flex: 1;
  margin: 0;
  padding: 4px 12px;
  border: 1px solid var(--color-divider);
  background: var(--color-background-soft);
  color: var(--color-text);
  font-size: 1rem;
  text-align: center;
}

/* on the width of the screen its lines can run on; Chinese would be left with gaps, so it keeps them */
.demo-phone--compact:lang(en) :deep(.scene-says) {
  white-space: normal;
}

.demo-phone--compact :deep(.pad) {
  --pad: 64px;
}

.demo-phone--compact :deep(.pad-btn svg) {
  width: 40px;
  height: 40px;
}

.demo-phone--compact :deep(.bp-btn) {
  min-height: 48px;
}

.demo-phone--compact :deep(.says) {
  min-height: 56px;
}

.demo-phone--compact :deep(.says svg) {
  width: 28px;
  height: 28px;
}

/* the real form's bar reaches to the edges of the phone's padding, and there is none here */
.demo-phone--compact :deep(.step-bar) {
  margin: 0;
  padding: 8px 0 0;
}
</style>
