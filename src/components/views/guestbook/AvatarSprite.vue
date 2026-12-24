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
  // one sprite pixel of room all round for the outline
  const { width, height } = ctx.canvas
  drawAvatar(ctx, props.avatar, width / 2, height - props.scale * 2, props.scale)
}

onMounted(paint)
watch(() => [props.avatar, props.scale], paint, { deep: true, flush: 'post' })
</script>

<template>
  <canvas
    ref="canvas"
    class="avatar-sprite"
    :width="(SPRITE_WIDTH + 2) * scale"
    :height="(SPRITE_HEIGHT + 2) * scale"
    aria-hidden="true"
  />
</template>

<style scoped>
.avatar-sprite {
  display: block;
  image-rendering: pixelated;
}
</style>
