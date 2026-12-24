<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import type { GuestbookAvatar } from '@/interfaces/Guestbook.model'
import { drawAvatar, SPRITE_HEIGHT, SPRITE_WIDTH } from '@/utilities/guestbook/sprite'

const props = withDefaults(defineProps<{ avatar: GuestbookAvatar; scale?: number }>(), {
  scale: 8,
})

const canvas = ref<HTMLCanvasElement | null>(null)

function paint() {
  const ctx = canvas.value?.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  drawAvatar(ctx, props.avatar, ctx.canvas.width / 2, ctx.canvas.height - props.scale, props.scale)
}

onMounted(paint)
watch(() => [props.avatar, props.scale], paint, { deep: true, flush: 'post' })
</script>

<template>
  <canvas
    ref="canvas"
    class="avatar-sprite"
    :width="SPRITE_WIDTH * scale"
    :height="SPRITE_HEIGHT * scale"
    aria-hidden="true"
  />
</template>

<style scoped>
.avatar-sprite {
  display: block;
  image-rendering: pixelated;
}
</style>
