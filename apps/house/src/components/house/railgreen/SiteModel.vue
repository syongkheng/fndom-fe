<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useThemeStore } from '@shared/stores/theme'
import { railGreen } from '@/constants/railgreen/data'
import type { SiteScene, StackKey, SiteView } from '@/three/railgreen/scene'
import type { SunPosition } from '@/utilities/sun'

/**
 * The 3D model and its controls. In the page it leaves scrolling to the page; "Explore" fills the screen,
 * where the wheel and fingers belong to the model.
 */
const props = defineProps<{ selected: StackKey | null; sun: SunPosition }>()
/** `unavailable`: there is no model to speak of (no WebGL, or it did not load). */
const emit = defineEmits<{ pick: [key: StackKey]; unavailable: [] }>()
const exploring = defineModel<boolean>('exploring', { default: false })

const { t, locale } = useI18n()
const theme = useThemeStore()

const host = ref<HTMLElement>()
const stage = ref<HTMLElement>()
const exploreButton = ref<HTMLButtonElement>()
const scene = shallowRef<SiteScene>()
const status = ref<'loading' | 'ready' | 'unsupported' | 'failed'>('loading')
const heading = ref(0)
let gone = false

const names = () => ({
  canal: t('house.railGreen.names.canal'),
  road: t('house.railGreen.names.road'),
  carPark: t('house.railGreen.names.carPark'),
})

onMounted(async () => {
  let create: typeof import('@/three/railgreen/scene').createSiteScene
  try {
    // the 3D engine is fetched only for this box: the rest of the page reads without it
    create = (await import('@/three/railgreen/scene')).createSiteScene
  } catch (error) {
    console.error(error)
    status.value = 'failed'
    emit('unavailable')
    return
  }
  if (gone) return
  try {
    const made = create(host.value!, railGreen, {
      pick: (key) => emit('pick', key),
      heading: (degrees) => (heading.value = degrees),
      covered: () =>
        [...(stage.value?.querySelectorAll('button, .details > *') ?? [])].map((e) =>
          e.getBoundingClientRect(),
        ),
    })
    made.setTheme(theme.isDark)
    made.setNames(names())
    made.setSun(props.sun)
    made.select(props.selected)
    scene.value = made
    status.value = 'ready'
  } catch (error) {
    console.error(error)
    status.value = 'unsupported'
    emit('unavailable')
  }
})

watch(
  () => props.selected,
  (key) => scene.value?.select(key),
)
watch(
  () => props.sun,
  (sun) => scene.value?.setSun(sun),
)
watch(
  () => theme.isDark,
  (dark) => scene.value?.setTheme(dark),
)
watch(locale, () => scene.value?.setNames(names()))

/** While the model fills the screen, the page behind it neither scrolls nor takes the keyboard. */
function holdPage(on: boolean) {
  document.documentElement.style.overflow = on ? 'hidden' : ''
  const app = document.getElementById('app')
  if (app) app.inert = on
}
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape') exploring.value = false
}
watch(exploring, async (on) => {
  holdPage(on)
  scene.value?.setExplore(on)
  if (on) window.addEventListener('keydown', onKey)
  else window.removeEventListener('keydown', onKey)
  await nextTick()
  // the button moved with the model, and a moved element loses the focus
  exploreButton.value?.focus({ preventScroll: true })
})

const look = (view: SiteView) => scene.value?.view(view)
const zoom = (factor: number) => scene.value?.zoom(factor)
const reload = () => window.location.reload()

onBeforeUnmount(() => {
  gone = true
  if (exploring.value) {
    exploring.value = false
    holdPage(false)
  }
  window.removeEventListener('keydown', onKey)
  scene.value?.dispose()
})
</script>

<template>
  <div class="model">
    <Teleport to="body" :disabled="!exploring">
      <div
        ref="stage"
        class="stage"
        :class="{ 'is-exploring': exploring }"
        :role="exploring ? 'dialog' : undefined"
        :aria-modal="exploring || undefined"
        :aria-label="exploring ? t('house.railGreen.model.title') : undefined"
      >
        <div
          v-show="status === 'loading' || status === 'ready'"
          ref="host"
          class="host"
          role="img"
          :aria-label="t('house.railGreen.model.label')"
        />

        <div v-if="status !== 'ready'" class="state" role="status">
          <p v-if="status === 'loading'">{{ t('house.railGreen.model.loading') }}</p>
          <p v-else-if="status === 'unsupported'">{{ t('house.railGreen.model.noWebgl') }}</p>
          <template v-else>
            <p>{{ t('house.railGreen.model.failed') }}</p>
            <button type="button" class="bp-btn" @click="reload">
              {{ t('house.railGreen.model.reload') }}
            </button>
          </template>
        </div>

        <template v-else>
          <div class="views" role="group" :aria-label="t('house.railGreen.model.views')">
            <button type="button" class="bp-btn" @click="look('reset')">
              {{ t('house.railGreen.model.reset') }}
            </button>
            <button type="button" class="bp-btn" @click="look('top')">
              {{ t('house.railGreen.model.top') }}
            </button>
            <button type="button" class="bp-btn" @click="look('north')">
              {{ t('house.railGreen.model.north') }}
            </button>
          </div>
          <div class="corner">
            <button
              type="button"
              class="bp-btn compass"
              :aria-label="t('house.railGreen.model.compass')"
              @click="look('north')"
            >
              <svg
                viewBox="-20 -20 40 40"
                aria-hidden="true"
                :style="{ transform: `rotate(${-heading}deg)` }"
              >
                <path class="north" d="M0 -17 L5 -3 L-5 -3 Z" />
                <path class="south" d="M0 17 L5 3 L-5 3 Z" />
                <!-- turned back, so the letter stays upright -->
                <text :transform="`rotate(${heading})`">{{ t('house.fengshui.directionsShort.n') }}</text>
              </svg>
            </button>
            <button
              type="button"
              class="bp-btn zoom"
              :aria-label="t('house.railGreen.model.zoomIn')"
              @click="zoom(1.35)"
            >
              +
            </button>
            <button
              type="button"
              class="bp-btn zoom"
              :aria-label="t('house.railGreen.model.zoomOut')"
              @click="zoom(1 / 1.35)"
            >
              −
            </button>
          </div>
        </template>

        <div class="foot">
          <div v-if="exploring" class="details">
            <slot name="details" />
          </div>
          <div class="foot-row">
            <p v-if="exploring" class="hint">{{ t('house.railGreen.model.hintExplore') }}</p>
            <button
              v-if="status === 'ready'"
              ref="exploreButton"
              type="button"
              class="bp-btn explore"
              @click="exploring = !exploring"
            >
              {{ t(`house.railGreen.model.${exploring ? 'exit' : 'explore'}`) }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
    <p v-if="status === 'loading' || status === 'ready'" class="caption">
      <span>{{ t('house.railGreen.model.hint') }}</span>
      <span>{{ t('house.railGreen.model.stripes') }}</span>
    </p>
  </div>
</template>

<style scoped>
.model {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.stage {
  position: relative;
  height: clamp(320px, 62dvh, 620px);
  overflow: hidden;
  border: 1px solid var(--color-divider);
  border-radius: var(--radius);
  background: var(--color-background-soft);
}
.stage.is-exploring {
  position: fixed;
  inset: 0;
  z-index: 1800; /* over the header (1500), under Element Plus overlays (2000+) */
  height: auto;
  border: 0;
  border-radius: 0;
}
.host {
  position: absolute;
  inset: 0;
}
.state {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 24px;
  text-align: center;
}
.bp-btn {
  min-height: 44px;
}
.views {
  position: absolute;
  top: 8px;
  left: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  max-width: calc(100% - 68px);
}
.views .bp-btn {
  padding: 0 12px;
}
.corner {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.compass,
.zoom {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
}
.zoom {
  font-size: 22px;
  line-height: 1;
}
.compass svg {
  width: 36px;
  height: 36px;
}
.compass .north {
  fill: var(--color-primary);
}
.compass .south {
  fill: var(--color-text-tertiary);
}
.compass text {
  fill: currentColor;
  font-size: 10px;
  font-weight: 800;
  text-anchor: middle;
  dominant-baseline: central;
}
/* only the buttons and cards take presses: the rest of the strip belongs to the model */
.foot {
  position: absolute;
  right: 8px;
  bottom: 8px;
  left: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 60%;
  pointer-events: none;
}
.details {
  width: 100%;
  max-width: 360px;
  min-height: 0;
  overflow-y: auto;
  pointer-events: auto;
}
.details:empty {
  display: none;
}
.foot-row {
  display: flex;
  align-items: flex-end;
  justify-content: flex-end;
  gap: 8px;
}
.explore {
  pointer-events: auto;
}
.hint {
  flex: 1;
  font-size: 12px;
  color: var(--color-text-secondary);
}
@media (max-width: 559px) {
  /* no room beside the button, and fingers find their own way */
  .hint {
    display: none;
  }
}
.caption {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--color-text-secondary);
}
</style>

<!-- the scene makes these itself, so scoped rules would not reach them -->
<style>
.site-block-label {
  padding: 1px 4px;
  border-radius: 8px;
  background: var(--color-background-soft);
  border: 1px solid var(--color-divider);
  color: var(--color-heading);
  font-size: 12px;
  font-weight: 800;
}
@media (max-width: 559px) {
  .site-block-label {
    padding: 0 4px;
    font-size: 11px;
  }
}
@media (max-width: 359px) {
  .site-block-label {
    padding: 0 3px;
    font-size: 10px;
  }
}
.site-name-label {
  color: var(--color-heading);
  font-size: 11px;
  font-weight: 700;
  text-shadow:
    0 0 3px var(--color-background),
    0 0 3px var(--color-background);
}
</style>
