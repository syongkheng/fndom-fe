<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import LandingPage from '@shared/components/landing/LandingPage.vue'
import { useLayoutStateStore } from '@shared/stores/layoutState'
import { SKIN_PALETTE } from '@/constants/Guestbook'
import { character } from '@/utilities/guestbook/cast'
import AvatarSprite from './AvatarSprite.vue'
import GuestScene from './GuestScene.vue'
import TryDemo from './TryDemo.vue'

/** The wedding site for someone who is not signed in: what the guestbook is and how to start one. */
const { t } = useI18n()
const layoutStateStore = useLayoutStateStore()

const DEMO_HREF = '/guestbook/wall?demo&show'

// the first of each look, so that the picture is the same on every visit
const [LEFT_GUEST, RIGHT_GUEST] = [
  character('woman', () => 0, SKIN_PALETTE[1]),
  character('boy', () => 0, SKIN_PALETTE[3]),
]

const features = computed(() =>
  (
    [
      ['wishes', 'chat'],
      ['character', 'user'],
      ['moments', 'lantern'],
      ['control', 'shield'],
    ] as const
  ).map(([key, icon]) => ({
    icon,
    title: t(`guestbook.landing.features.${key}.title`),
    text: t(`guestbook.landing.features.${key}.text`),
  })),
)

const steps = computed(() =>
  ['make', 'print', 'screen'].map((key) => ({
    title: t(`guestbook.landing.steps.${key}.title`),
    text: t(`guestbook.landing.steps.${key}.text`),
  })),
)
</script>

<template>
  <LandingPage
    :title="t('guestbook.landing.title')"
    :lead="t('guestbook.admin.intro')"
    :note="t('guestbook.admin.introMore')"
    :features="features"
    :steps="steps"
    :facts="[t('guestbook.landing.facts.needs'), t('guestbook.landing.facts.guests')]"
    :sign-in="t('guestbook.admin.signIn')"
  >
    <template #actions>
      <button
        type="button"
        class="bp-btn bp-btn--primary create"
        @click="layoutStateStore.loginDialog.setTrue()"
      >
        {{ t('guestbook.landing.create') }}
      </button>
      <a class="bp-btn demo" :href="DEMO_HREF" target="_blank" rel="noopener">
        {{ t('guestbook.landing.demo') }}
      </a>
    </template>
    <template #cards>
      <TryDemo />
    </template>
    <template #art>
      <!-- the big screen, drawn by the guestbook's own art -->
      <div class="art" aria-hidden="true">
        <div class="art-screen">
          <GuestScene />
          <div class="art-wishes">
            <p class="art-bubble">{{ t('guestbook.wish.ready.congrats') }}</p>
            <p class="art-bubble">{{ t('guestbook.wish.ready.ever') }}</p>
          </div>
          <AvatarSprite class="art-guest art-guest--left" :avatar="LEFT_GUEST" />
          <AvatarSprite class="art-guest art-guest--right" :avatar="RIGHT_GUEST" />
        </div>
        <span class="art-stand" />
      </div>
    </template>
  </LandingPage>
</template>

<style scoped>
.art {
  --u: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.art-screen {
  position: relative;
  width: 100%;
  border: 8px solid #2b1b14;
  border-radius: 16px;
  overflow: hidden;
  background: #74bfe0;
}

/* more sky than on a guest's phone, for the wishes */
.art-screen :deep(.scene) {
  min-height: calc(96 * var(--u) * 1px);
  border-radius: 0;
}

/* one under the other, at opposite sides */
.art-wishes {
  position: absolute;
  top: 12px;
  right: 8px;
  left: 8px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}

.art-bubble:last-child {
  align-self: flex-end;
}

.art-bubble {
  position: relative;
  max-width: 85%;
  padding: 4px 12px;
  border: 2px solid #33232f;
  border-radius: 16px;
  background: #fff;
  color: #33232f;
  font-size: 0.85rem;
  font-weight: 700;
  line-height: 1.3;
  text-align: center;
}

.art-bubble::after {
  content: '';
  position: absolute;
  bottom: -6px;
  left: calc(50% - 4px);
  width: 8px;
  height: 8px;
  border: solid #33232f;
  border-width: 0 2px 2px 0;
  background: inherit;
  transform: rotate(45deg);
}

.art-guest {
  position: absolute;
  bottom: calc(3 * var(--u) * 1px);
}

.art-guest--left {
  left: 2%;
}

.art-guest--right {
  right: 2%;
}

.art-stand {
  width: 32%;
  height: 8px;
  border-radius: 0 0 8px 8px;
  background: #2b1b14;
}

/* wide enough for the art a size up */
@media (min-width: 480px) and (max-width: 800px), (min-width: 1000px) {
  .art {
    --u: 3;
  }
}
</style>
