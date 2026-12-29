<script setup lang="ts">
/**
 * The picture over the controls on a guest's phone: the room as the big screen has it, with what is
 * said in a strip below, or the plain picture when there is no room to show. Both stay laid out, so
 * the height is the same either way and nothing below moves. Controls never depend on which.
 */
import {
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  shallowRef,
  watch,
  type Component,
  type ShallowRef,
} from 'vue'
import type { GuestbookAvatar, RoomFarewell } from '@/interfaces/Guestbook.model'
import GuestScene from './GuestScene.vue'

/** Shorter than this, or wider than tall, there is no room for a second picture of any use. */
const MIN_HEIGHT = 500

defineProps<{
  avatar: GuestbookAvatar
  name: string
  mood: 'idle' | 'wave' | 'walk' | 'jump'
  /** Everything that may be said, so that nothing below moves when the words change. */
  lines: readonly string[]
}>()

const emit = defineEmits<{ farewell: [seen: RoomFarewell | null] }>()
const view: ShallowRef<Component | null> = shallowRef(null)
const live = ref(false)
const whole = ref(false)
/** The picture is the whole screen whatever is tapped. */
const held = ref(false)
const root = ref<HTMLElement | null>(null)
const fits = () => window.innerHeight >= MIN_HEIGHT && window.innerHeight > window.innerWidth
const possible = ref(fits())

async function load() {
  if (!possible.value || view.value) return
  try {
    view.value = (await import('./RoomView.vue')).default
  } catch {
    // an old page after a release, or a poor network: the plain picture is all it needs
  }
}

function onResize() {
  possible.value = fits()
  if (!possible.value) live.value = false
  void load()
}

/** The words move between the two pictures: focus on them goes along. */
watch(live, async () => {
  const words = () => root.value?.querySelector<HTMLElement>('[data-focus]')
  if (words() !== document.activeElement) return
  await nextTick()
  words()?.focus({ preventScroll: true })
})

onMounted(() => {
  window.addEventListener('resize', onResize)
  void load()
})
onUnmounted(() => window.removeEventListener('resize', onResize))
</script>

<template>
  <div v-if="possible" ref="root" class="room">
    <div class="room-picture" :class="{ 'room-hidden': !live }">
      <component
        :is="view"
        v-if="view"
        v-model:whole="whole"
        @live="live = $event"
        @farewell="emit('farewell', $event)"
        @held="held = $event"
      />
    </div>
    <!-- as tall as its longest line, shown or not: the plain picture is then the same height -->
    <div class="room-says" :class="{ 'room-hidden': !live }">
      <slot v-if="live" :live="true" :whole="whole" :held="held" />
      <p v-for="line in lines" :key="line" class="room-room" aria-hidden="true">{{ line }}</p>
    </div>
    <GuestScene
      class="room-plain"
      :class="{ 'room-hidden': live }"
      :avatar="avatar"
      :name="name"
      :mood="mood"
      :room="lines"
    >
      <slot v-if="!live" :live="false" :whole="false" :held="false" />
    </GuestScene>
  </div>
  <GuestScene v-else :avatar="avatar" :name="name" :mood="mood" :room="lines">
    <slot :live="false" :whole="false" :held="false" />
  </GuestScene>
</template>

<style scoped>
.room {
  /* as tall as the plain picture at least, and more where the screen has it to give */
  --picture: clamp(120px, 100dvh - 540px, 260px);
  display: grid;
  grid-template-rows: var(--picture) auto;
  grid-template-columns: minmax(0, 1fr);
  flex: none;
  border-radius: var(--radius);
  overflow: hidden;
}

@media (min-width: 360px) and (min-height: 641px) {
  .room {
    --picture: clamp(180px, 100dvh - 540px, 260px);
  }
}

.room-picture {
  grid-area: 1 / 1;
  min-height: 0;
}

/* not `display: none`: the picture keeps its size, to be ready */
.room-hidden {
  visibility: hidden;
}

.room-says {
  grid-area: 2 / 1;
  display: grid;
  align-items: center;
  padding: 4px 8px;
  background: var(--color-background-soft);
  font-size: min(1rem, 9vw);
  font-weight: 700;
  line-height: 1.3;
  text-align: center;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.room-says > :deep(*) {
  grid-area: 1 / 1;
  margin: 0;
}

.room-room {
  visibility: hidden;
}

.room-plain {
  grid-area: 1 / 1 / 3 / 2;
}
</style>
