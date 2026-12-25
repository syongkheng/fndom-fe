<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import type { GuestbookAvatar } from '@/interfaces/Guestbook.model'
import { drawAvatar, SPRITE_HEIGHT, SPRITE_WIDTH } from '@/utilities/guestbook/sprite'

/** Drawn pixel for pixel, with room for the outline, and blown up `--u` times. */
const WIDTH = SPRITE_WIDTH + 2
const HEIGHT = SPRITE_HEIGHT + 2

const props = defineProps<{ avatar: GuestbookAvatar }>()
const canvas = ref<HTMLCanvasElement | null>(null)

function paint() {
  const ctx = canvas.value?.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, WIDTH, HEIGHT)
  drawAvatar(ctx, props.avatar, WIDTH / 2, HEIGHT - 1, 1)
}

onMounted(paint)
watch(() => props.avatar, paint)
</script>

<template>
  <canvas ref="canvas" class="avatar-sprite" :width="WIDTH" :height="HEIGHT" aria-hidden="true" />
</template>

<style scoped>
.avatar-sprite {
  display: block;
  width: calc(v-bind(WIDTH) * var(--u) * 1px);
  height: calc(v-bind(HEIGHT) * var(--u) * 1px);
  image-rendering: pixelated;
}
</style>
