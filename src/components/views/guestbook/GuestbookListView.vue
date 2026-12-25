<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import EmptyState from '@/components/common/EmptyState.vue'
import PageBackButton from '@/components/common/PageBackButton.vue'
import SignInPrompt from '@/components/views/dashboard/SignInPrompt.vue'
import { useToast } from '@/composables/useToast'
import { MAX_TABLE_COUNT, TITLE_MAX_LENGTH } from '@/constants/Guestbook'
import { IS_WEDDING } from '@/constants/Site'
import { useAuthenticationStore } from '@/stores/authentication'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'
import { failureOf } from '@/stores/guestbookGuest'
import { isBlank, textLength } from '@/utilities/guestbook/text'

const { t } = useI18n()
const router = useRouter()
const toast = useToast()
const store = useGuestbookAdminStore()
// wedding.awense.com shows this page to signed-out visitors too
const { isAuthenticated } = storeToRefs(useAuthenticationStore())

const DEFAULT_TABLE_COUNT = 10

const state = ref<'loading' | 'ready' | 'error'>('loading')
const title = ref('')
const tableCount = ref(DEFAULT_TABLE_COUNT)
const creating = ref(false)

const atLimit = computed(
  () => !!store.maxGuestbooks && store.guestbooks.length >= store.maxGuestbooks,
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
  creating.value = true
  try {
    const created = await store.create({
      title: title.value.trim(),
      tableCount: tableCount.value,
    })
    await router.push(`/guestbook/${created.id}`)
  } catch (error) {
    const { status, code } = failureOf(error)
    const message =
      code === 'invalid_request_guestbooks'
        ? 'limitReached'
        : status === 429
          ? 'tooMany'
          : 'createFailed'
    toast.error(t(`guestbook.admin.${message}`))
  } finally {
    creating.value = false
  }
}

// signing in here loads the list; signing out takes it, and any half-typed title, off the screen
watch(
  isAuthenticated,
  (authed) => {
    if (authed) return load()
    store.clearList()
    title.value = ''
    tableCount.value = DEFAULT_TABLE_COUNT
  },
  { immediate: true },
)
</script>

<template>
  <div class="guestbook-page">
    <header class="head">
      <PageBackButton v-if="!IS_WEDDING" to="/" />
      <h1>{{ t('guestbook.name') }}</h1>
    </header>
    <div class="intro">
      <p>{{ t('guestbook.admin.intro') }}</p>
      <p class="intro-more">{{ t('guestbook.admin.introMore') }}</p>
    </div>

    <section v-if="!isAuthenticated" class="bp-panel signin">
      <SignInPrompt :message="t('guestbook.admin.signIn')" />
    </section>
    <p v-else-if="state === 'loading'" role="status">{{ t('common.loading') }}</p>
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
          <button
            type="submit"
            class="bp-btn bp-btn--primary retry"
            :disabled="!canCreate || creating"
          >
            {{ t('guestbook.admin.create') }}
          </button>
        </form>
        <router-link class="hyperlink privacy" to="/privacy">
          {{ t('footer.links.privacy') }}
        </router-link>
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

.signin {
  padding: 16px;
}

/* the page's main action here: full contrast, and tall enough for a finger */
.signin :deep(.signin-msg) {
  opacity: 1;
}

.signin :deep(.el-button) {
  min-height: 44px;
  padding: 0 24px;
}

.privacy {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  min-height: 44px;
  font-size: 0.85rem;
}
</style>
