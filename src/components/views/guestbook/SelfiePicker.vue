<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { FACE_GUIDE, PHOTO_HEIGHT, PHOTO_WIDTH, readSelfie } from '@/utilities/guestbook/selfie'

const emit = defineEmits<{
  colors: [colors: { skinColor: string; hairColor: string; topColor: string }]
}>()
const { t } = useI18n()

const canvas = ref<HTMLCanvasElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const hasPhoto = ref(false)
const failed = ref(false)

const boxes = Object.entries(FACE_GUIDE).flatMap(([name, regions]) =>
  regions.map(([x, y, w, h]) => ({
    name,
    style: { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` },
  })),
)

async function onPick(event: Event) {
  const field = event.target as HTMLInputElement
  const file = field.files?.[0]
  field.value = ''
  if (!file || !canvas.value) return
  failed.value = false
  try {
    emit('colors', await readSelfie(file, canvas.value))
    hasPhoto.value = true
  } catch {
    failed.value = true
  }
}
</script>

<template>
  <div class="selfie">
    <button type="button" class="bp-btn selfie-btn" @click="input?.click()">
      {{ hasPhoto ? t('guestbook.selfie.retake') : t('guestbook.selfie.take') }}
    </button>
    <p class="selfie-hint">{{ t('guestbook.selfie.privacy') }}</p>
    <p class="selfie-hint">{{ t('guestbook.selfie.guide') }}</p>
    <input
      ref="input"
      class="selfie-input"
      type="file"
      accept="image/*"
      capture="user"
      :aria-label="t('guestbook.selfie.take')"
      tabindex="-1"
      @change="onPick"
    />
    <p v-if="failed" class="selfie-error" role="alert">{{ t('guestbook.selfie.failed') }}</p>
    <div v-show="hasPhoto" class="selfie-frame">
      <canvas ref="canvas" :width="PHOTO_WIDTH" :height="PHOTO_HEIGHT" />
      <span class="selfie-oval" />
      <span v-for="(box, i) in boxes" :key="i" class="selfie-box" :style="box.style" />
    </div>
  </div>
</template>

<style scoped>
.selfie {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.selfie-btn {
  min-height: 44px;
}

.selfie-hint,
.selfie-error {
  margin: 0;
  font-size: 0.8rem;
  color: var(--color-text-secondary);
}

.selfie-error {
  color: var(--color-danger);
}

.selfie-input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.selfie-frame {
  position: relative;
  align-self: center;
  width: 180px;
  border-radius: var(--radius-sm);
  overflow: hidden;
}

.selfie-frame canvas {
  display: block;
  width: 100%;
}

.selfie-oval {
  position: absolute;
  inset: 18% 22% 24%;
  border: 2px dashed #fff;
  border-radius: 50%;
}

.selfie-box {
  position: absolute;
  border: 2px solid #fff;
  box-shadow: 0 0 0 1px #000;
}
</style>
