<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

/** The confirm button ignores presses at first, so a double tap cannot confirm. */
const ARM_MS = 500

const props = defineProps<{ open: boolean; message: string }>()
const emit = defineEmits<{ confirm: []; cancel: [] }>()
const { t } = useI18n()

const armed = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

watch(
  () => props.open,
  (open) => {
    armed.value = false
    clearTimeout(timer)
    if (open) timer = setTimeout(() => (armed.value = true), ARM_MS)
  },
)
onUnmounted(() => clearTimeout(timer))
</script>

<template>
  <el-dialog
    :model-value="open"
    :title="t('common.confirm')"
    width="min(420px, 92vw)"
    append-to-body
    @close="emit('cancel')"
  >
    <p>{{ message }}</p>
    <template #footer>
      <button type="button" class="bp-btn confirm-btn" @click="emit('cancel')">
        {{ t('common.cancel') }}
      </button>
      <button
        type="button"
        class="bp-btn bp-btn--primary confirm-btn"
        :disabled="!armed"
        @click="emit('confirm')"
      >
        {{ t('common.confirm') }}
      </button>
    </template>
  </el-dialog>
</template>

<style scoped>
.confirm-btn {
  min-height: 44px;
  margin-left: 8px;
}
</style>
