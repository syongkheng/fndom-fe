<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import EmptyState from '@shared/components/common/EmptyState.vue'
import ConsentCheckbox from '@shared/components/privacy/ConsentCheckbox.vue'
import { useToast } from '@shared/composables/useToast'
import { PRIVACY_POLICY_VERSION } from '@shared/constants/Privacy'
import { MAX_TABLE_COUNT, TITLE_MAX_LENGTH } from '@/constants/Guestbook'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'
import { failureOf } from '@/stores/guestbookGuest'
import { isBlank, isEmail, textLength } from '@/utilities/guestbook/text'
import GuestbookLanding from './GuestbookLanding.vue'

const { t } = useI18n()
const router = useRouter()
const toast = useToast()
const store = useGuestbookAdminStore()
// this is the site's home page, so signed-out visitors see it too
const { isAuthenticated } = storeToRefs(useAuthenticationStore())

const DEFAULT_TABLE_COUNT = 10

const state = ref<'loading' | 'ready' | 'error'>('loading')
const title = ref('')
const tableCount = ref(DEFAULT_TABLE_COUNT)
const creating = ref(false)
/** Unticked until said: the account making it may well be a planner's or a relative's. */
const isCouple = ref(false)
const coupleEmail = ref('')
const consented = ref(false)
/** Pressed without them: said under each. */
const emailMissing = ref(false)
const consentMissing = ref(false)
watch([isCouple, coupleEmail], () => (emailMissing.value = false))
watch(consented, () => (consentMissing.value = false))

// those someone else made for the couple do not count
const atLimit = computed(
  () =>
    !!store.maxGuestbooks &&
    store.guestbooks.filter((book) => book.isCreator !== false).length >= store.maxGuestbooks,
)
const canCreate = computed(
  () =>
    !atLimit.value && !isBlank(title.value) && textLength(title.value.trim()) <= TITLE_MAX_LENGTH,
)

async function load() {
  state.value = 'loading'
  try {
    await store.loadList()
    state.value = 'ready'
  } catch {
    state.value = 'error'
  }
}

async function create() {
  if (!canCreate.value || creating.value) return
  emailMissing.value = !isCouple.value && !isEmail(coupleEmail.value)
  consentMissing.value = !consented.value
  if (emailMissing.value || consentMissing.value) return
  creating.value = true
  try {
    const created = await store.create({
      title: title.value.trim(),
      tableCount: tableCount.value,
      consentVersion: PRIVACY_POLICY_VERSION,
      isCouple: isCouple.value,
      ...(isCouple.value ? {} : { coupleEmail: coupleEmail.value.trim() }),
    })
    resetForm()
    await router.push(`/guestbook/${created.id}`)
  } catch (error) {
    const { status, code } = failureOf(error)
    const known: Record<string, string> = {
      invalid_request_guestbooks: 'guestbook.admin.limitReached',
      invalid_request_coupleEmail: 'guestbook.admin.coupleEmailNeeded',
      no_verified_email: 'guestbook.admin.noVerifiedEmail',
      consent_required: 'consent.stale',
    }
    const other = status === 429 ? 'tooMany' : 'createFailed'
    toast.error(t(known[code ?? ''] ?? `guestbook.admin.${other}`))
  } finally {
    creating.value = false
  }
}

function resetForm() {
  title.value = ''
  tableCount.value = DEFAULT_TABLE_COUNT
  isCouple.value = false
  coupleEmail.value = ''
  consented.value = false
}

// signing in here loads the list; signing out takes it, and any half-typed title, off the screen
watch(
  isAuthenticated,
  (authed) => {
    if (authed) return load()
    store.clearList()
    resetForm()
  },
  { immediate: true },
)
</script>

<template>
  <GuestbookLanding v-if="!isAuthenticated" />
  <div v-else class="guestbook-page">
    <header class="head">
      <h1>{{ t('guestbook.name') }}</h1>
    </header>
    <div class="intro">
      <p>{{ t('guestbook.admin.intro') }}</p>
      <p class="intro-more">{{ t('guestbook.admin.introMore') }}</p>
    </div>

    <p v-if="state === 'loading'" role="status">{{ t('common.loading') }}</p>
    <div v-else-if="state === 'error'" class="bp-panel failed">
      <p>{{ t('guestbook.admin.loadFailed') }}</p>
      <button type="button" class="bp-btn retry" @click="load">
        {{ t('guestbook.state.retry') }}
      </button>
    </div>
    <template v-else>
      <section class="books">
        <h2>{{ t('guestbook.admin.yours') }}</h2>
        <EmptyState
          v-if="!store.guestbooks.length"
          icon="book"
          :title="t('guestbook.admin.empty')"
          :message="t('guestbook.admin.emptyHint')"
        />
        <ul v-else>
          <li v-for="book in store.guestbooks" :key="book.id">
            <router-link class="bp-panel book" :to="`/guestbook/${book.id}`">
              <span class="book-body">
                <strong>{{ book.title }}</strong>
                <span class="book-badges">
                  <span class="bp-label">
                    {{ t(`guestbook.admin.status${book.isOpen ? 'Open' : 'Closed'}`) }}
                  </span>
                  <span v-if="book.isPaused" class="bp-label">
                    {{ t('guestbook.admin.statusPaused') }}
                  </span>
                </span>
                <small>
                  {{
                    t('guestbook.admin.summary', {
                      tables: book.tableCount,
                      guests: book.guestCount,
                      messages: book.messageCount,
                    })
                  }}
                </small>
              </span>
              <span class="book-open">{{ t('guestbook.admin.manage') }}</span>
            </router-link>
          </li>
        </ul>
      </section>

      <section class="bp-panel new">
        <h2>{{ t('guestbook.admin.newHeading') }}</h2>
        <p v-if="atLimit" class="new-hint">
          {{ t('guestbook.admin.atLimit', { n: store.maxGuestbooks }) }}
        </p>
        <form class="new-form" @submit.prevent="create">
          <label class="new-field">
            <span>{{ t('guestbook.admin.title') }}</span>
            <el-input v-model="title" size="large" :disabled="atLimit" />
          </label>
          <label class="new-field">
            <span>{{ t('guestbook.admin.tableCount') }}</span>
            <el-input-number
              v-model="tableCount"
              size="large"
              :min="1"
              :max="MAX_TABLE_COUNT"
              :precision="0"
              :value-on-clear="1"
              :disabled="atLimit"
            />
          </label>
          <div class="new-wide">
            <label class="new-check">
              <input v-model="isCouple" type="checkbox" :disabled="atLimit" />
              <span>{{ t('guestbook.admin.isCouple') }}</span>
            </label>
            <label v-if="!isCouple" class="new-field new-email">
              <span>{{ t('guestbook.admin.coupleEmail') }}</span>
              <el-input
                v-model="coupleEmail"
                type="email"
                size="large"
                autocomplete="off"
                :disabled="atLimit"
                :aria-invalid="emailMissing"
              />
            </label>
            <p v-if="emailMissing" class="new-error" role="alert">
              {{ t('guestbook.admin.coupleEmailNeeded') }}
            </p>
            <p class="new-hint">
              {{ t(`guestbook.admin.${isCouple ? 'codeToYou' : 'codeToCouple'}`) }}
            </p>
            <p v-if="!isCouple && isEmail(coupleEmail)" class="new-hint new-echo">
              {{ t('guestbook.admin.coupleEmailEcho', { email: coupleEmail.trim() }) }}
            </p>
            <ConsentCheckbox
              v-model="consented"
              class="new-consent"
              keypath="guestbook.admin.consent"
              :error="consentMissing"
            />
          </div>
          <button
            type="submit"
            class="bp-btn bp-btn--primary retry"
            :disabled="!canCreate || creating"
          >
            {{ t('guestbook.admin.create') }}
          </button>
        </form>
      </section>
    </template>
  </div>
</template>

<style scoped src="./owner.css"></style>
<style scoped>
h2 {
  margin: 0;
  font-size: 1.1rem;
}

.intro p {
  margin: 0;
}

.intro-more,
.new-hint {
  color: var(--color-text-secondary);
}

.books {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.books ul {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.book {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px;
  color: var(--color-text);
  text-decoration: none;
}

.book-body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.book-body strong {
  font-weight: 800;
  color: var(--color-heading);
}

.book-body small {
  color: var(--color-text-secondary);
}

.book-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.book-open {
  flex-shrink: 0;
  font-weight: 700;
  color: var(--color-primary);
}

.new {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
}

.new-hint {
  margin: 0;
}

.new-wide {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-basis: 100%;
}

.new-check {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  font-weight: 700;
  cursor: pointer;
}

.new-check input {
  flex: none;
  width: 24px;
  height: 24px;
  margin: 0;
  accent-color: var(--color-primary);
}

.new-field.new-email {
  max-width: 360px;
}

.new-echo {
  overflow-wrap: anywhere;
}

.new-error {
  margin: 0;
  color: var(--color-danger);
  font-weight: 700;
}

.new-form {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px;
}

.new-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-weight: 700;
}

.new-field:first-child {
  flex: 1;
  min-width: 220px;
}
</style>
