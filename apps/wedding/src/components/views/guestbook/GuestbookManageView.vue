<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import PageBackButton from '@shared/components/common/PageBackButton.vue'
import { useToast } from '@shared/composables/useToast'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'
import { failureOf } from '@/stores/guestbookGuest'
import ChoicesPanel from './ChoicesPanel.vue'
import ConfirmDialog from './ConfirmDialog.vue'
import CoupleAccess from './CoupleAccess.vue'
import ExtrasPanel from './ExtrasPanel.vue'
import ModerationList from './ModerationList.vue'
import MomentsPanel from './MomentsPanel.vue'
import SessionControls from './SessionControls.vue'
import SessionLinks from './SessionLinks.vue'
import SessionSettings from './SessionSettings.vue'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const toast = useToast()
const store = useGuestbookAdminStore()
const state = ref<'loading' | 'ready' | 'missing' | 'error'>('loading')
const confirming = ref(false)

const id = computed(() => Number(route.params.id))

async function load() {
  const asked = id.value
  state.value = 'loading'
  try {
    await store.load(asked)
    if (asked === id.value) state.value = 'ready'
  } catch (error) {
    if (asked === id.value) state.value = failureOf(error).status === 404 ? 'missing' : 'error'
  }
}

/** A server that says nothing of `canDelete` lets only the creator. */
const cannotDelete = computed(() => !(store.event?.canDelete ?? store.event?.isCreator !== false))

const deleteQuestion = computed(() => {
  const asked = t('guestbook.admin.confirmDelete', { name: store.event?.title ?? '' })
  const hasNotes =
    store.event?.hasHadSecretNote || store.messages.some((message) => message.hasPrivateText)
  return hasNotes ? `${asked} ${t('guestbook.admin.confirmNotesToo')}` : asked
})

async function remove() {
  confirming.value = false
  try {
    await store.remove()
    toast.success(t('guestbook.admin.deleted'))
    await router.push('/guestbook')
  } catch {
    toast.error(t('guestbook.admin.deleteFailed'))
  }
}

watch(
  () => route.params.id,
  (next) => {
    if (next) void load()
  },
  { immediate: true },
)
</script>

<template>
  <div class="guestbook-page">
    <header class="head">
      <PageBackButton to="/guestbook" />
      <h1>{{ store.event?.title || t('guestbook.name') }}</h1>
    </header>

    <p v-if="state === 'loading'" role="status">{{ t('common.loading') }}</p>
    <div v-else-if="state === 'missing'" class="bp-panel failed">
      <p>{{ t('guestbook.admin.notFound') }}</p>
    </div>
    <div v-else-if="state === 'error'" class="bp-panel failed">
      <p>{{ t('guestbook.admin.loadFailed') }}</p>
      <button type="button" class="bp-btn retry" @click="load">
        {{ t('guestbook.state.retry') }}
      </button>
    </div>
    <div v-else-if="store.expired" class="bp-panel failed">
      <p>{{ t('guestbook.admin.signedOut') }}</p>
      <button type="button" class="bp-btn retry" @click="load">
        {{ t('guestbook.state.retry') }}
      </button>
    </div>
    <template v-else-if="store.event">
      <SessionControls />
      <MomentsPanel />
      <ExtrasPanel />
      <!-- above the messages, so that going to and from the replay shows none of them;
           a server that knows no choices keeps nothing to play back either -->
      <section v-if="store.event.wishes !== undefined" class="bp-panel replay">
        <p>{{ t('guestbook.replay.hint') }}</p>
        <RouterLink class="bp-btn retry replay-link" :to="`/guestbook/${store.event.id}/replay`">
          {{ t('guestbook.replay.button') }}
        </RouterLink>
      </section>
      <ModerationList />
      <CoupleAccess />
      <SessionSettings />
      <ChoicesPanel />
      <SessionLinks />
      <section class="bp-panel danger">
        <h2>{{ t('guestbook.admin.dangerHeading') }}</h2>
        <p>{{ t('guestbook.admin.dangerHint') }}</p>
        <button
          type="button"
          class="bp-btn retry danger-btn"
          :disabled="cannotDelete"
          @click="confirming = true"
        >
          {{ t('guestbook.admin.delete') }}
        </button>
        <p v-if="cannotDelete">{{ t('guestbook.admin.deleteCreatorOnly') }}</p>
      </section>
      <ConfirmDialog
        :open="confirming"
        :message="deleteQuestion"
        @confirm="remove"
        @cancel="confirming = false"
      />
    </template>
  </div>
</template>

<style scoped src="./owner.css"></style>
