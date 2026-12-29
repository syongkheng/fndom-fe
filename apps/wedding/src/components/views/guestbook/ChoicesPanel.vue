<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from '@shared/composables/useToast'
import Collapsible from '@shared/components/common/Collapsible.vue'
import {
  MAX_WISHES,
  WISH_EN_MAX_LENGTH,
  WISH_ICONS,
  WISH_TEMPLATES,
  WISH_ZH_MAX_LENGTH,
  WISHES,
  type WishTemplate,
} from '@/constants/Guestbook'
import type { GuestbookWish } from '@/interfaces/Guestbook.model'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'
import { isBlank, textLength } from '@/utilities/guestbook/text'
import { isTemplate } from '@/utilities/guestbook/wishes'
import ConfirmDialog from './ConfirmDialog.vue'
import PixelIcon from './PixelIcon.vue'

/** The message choices guests tap on their phones: ready-made ones, and the owner's own. */
const { t } = useI18n()
const toast = useToast()
const store = useGuestbookAdminStore()

const TEMPLATES = Object.keys(WISH_TEMPLATES) as WishTemplate[]
const STANDARD: GuestbookWish[] = WISHES.map((id) => ({ id }))
/** Both languages, whatever the owner reads: a guest's phone may be set to either. */
const words = (id: WishTemplate, locale: 'en' | 'zh') =>
  t(`guestbook.wish.ready.${id}`, {}, { locale })

/** What is saved; null is the standard six. */
const saved = computed(() => store.event?.wishes)
const list = () => (saved.value ?? STANDARD).filter((w) => !('id' in w) || isTemplate(w.id))
/** What is ticked here, in the order a phone will show it. */
const chosen = ref<GuestbookWish[]>([])
const reset = () => (chosen.value = [...list()])
// only when they differ: saving anything else brings them back as they were
watch(() => JSON.stringify(saved.value), reset, { immediate: true })

const dirty = computed(() => JSON.stringify(chosen.value) !== JSON.stringify(list()))
const full = computed(() => chosen.value.length >= MAX_WISHES)
const own = computed(() => chosen.value.filter((w) => !('id' in w)))
const ticked = (id: WishTemplate) => chosen.value.some((w) => 'id' in w && w.id === id)

function toggle(id: WishTemplate) {
  if (ticked(id)) chosen.value = chosen.value.filter((w) => !('id' in w) || w.id !== id)
  else if (!full.value) chosen.value.push({ id })
}
const remove = (wish: GuestbookWish) => (chosen.value = chosen.value.filter((w) => w !== wish))
const label = (wish: GuestbookWish) =>
  'id' in wish ? wish.id : [wish.en, wish.zh].filter(Boolean).join(' · ')
const icon = (wish: GuestbookWish) =>
  WISH_ICONS.find((name) => 'icon' in wish && name === wish.icon) ?? 'wish'

const draft = reactive({ en: '', zh: '', icon: 'love' as (typeof WISH_ICONS)[number] })
const problem = ref<'empty' | 'long' | 'duplicate' | ''>('')
watch(draft, () => (problem.value = ''))

function add() {
  if (full.value) return
  const en = draft.en.trim()
  const zh = draft.zh.trim()
  if (isBlank(en) && isBlank(zh)) return (problem.value = 'empty')
  if (textLength(en) > WISH_EN_MAX_LENGTH || textLength(zh) > WISH_ZH_MAX_LENGTH) {
    return (problem.value = 'long')
  }
  const wish = { icon: draft.icon, ...(!isBlank(en) && { en }), ...(!isBlank(zh) && { zh }) }
  // two buttons saying the same would be no choice
  if (chosen.value.some((one) => !('id' in one) && one.en === wish.en && one.zh === wish.zh)) {
    return (problem.value = 'duplicate')
  }
  chosen.value.push(wish)
  draft.en = draft.zh = ''
}

const confirming = ref(false)
/** What the owner typed is not to be lost to one press, saved yet or not. */
function useStandard() {
  if ([...chosen.value, ...list()].some((w) => !('id' in w))) confirming.value = true
  else void save(null)
}

const saving = ref(false)
async function save(wishes: GuestbookWish[] | null) {
  confirming.value = false
  saving.value = true
  try {
    await store.save({ wishes })
    reset()
    toast.success(t('guestbook.admin.saved'))
  } catch {
    toast.error(t('guestbook.admin.saveFailed'))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <!-- a server without choices says nothing about them -->
  <section v-if="saved !== undefined" class="bp-panel choices">
    <Collapsible :title="t('guestbook.choices.heading')">
      <p>{{ t('guestbook.choices.hint', { max: MAX_WISHES }) }}</p>
      <p class="choices-count" aria-live="polite">
        {{ t('guestbook.choices.chosen', { n: chosen.length, max: MAX_WISHES }) }}
      </p>
      <p v-if="full" class="choices-note">{{ t('guestbook.choices.full', { max: MAX_WISHES }) }}</p>

      <template v-if="own.length">
        <h3>{{ t('guestbook.choices.yours') }}</h3>
        <ul class="choices-own">
          <li v-for="(wish, i) in own" :key="`${i} ${label(wish)}`">
            <PixelIcon :name="icon(wish)" />
            <span>{{ label(wish) }}</span>
            <button
              type="button"
              class="bp-btn choices-btn"
              :aria-label="`${t('guestbook.choices.remove')}: ${label(wish)}`"
              @click="remove(wish)"
            >
              {{ t('guestbook.choices.remove') }}
            </button>
          </li>
        </ul>
      </template>

      <h3>{{ t('guestbook.choices.ready') }}</h3>
      <div class="choices-list" role="group" :aria-label="t('guestbook.choices.ready')">
        <label
          v-for="id in TEMPLATES"
          :key="id"
          class="choice"
          :class="{ 'is-on': ticked(id), 'is-off': full && !ticked(id) }"
        >
          <input
            type="checkbox"
            :checked="ticked(id)"
            :disabled="full && !ticked(id)"
            @change="toggle(id)"
          />
          <PixelIcon :name="WISH_TEMPLATES[id]" />
          <span>
            <span lang="en">{{ words(id, 'en') }}</span>
            <small lang="zh-Hans">{{ words(id, 'zh') }}</small>
          </span>
        </label>
      </div>

      <h3>{{ t('guestbook.choices.add') }}</h3>
      <form class="choices-add" novalidate @submit.prevent="add">
        <label class="choices-field">
          <span>
            {{ t('guestbook.choices.english') }}
            <small>{{ textLength(draft.en.trim()) }}/{{ WISH_EN_MAX_LENGTH }}</small>
          </span>
          <el-input v-model="draft.en" size="large" lang="en" />
        </label>
        <label class="choices-field">
          <span>
            {{ t('guestbook.choices.chinese') }}
            <small>{{ textLength(draft.zh.trim()) }}/{{ WISH_ZH_MAX_LENGTH }}</small>
          </span>
          <el-input v-model="draft.zh" size="large" lang="zh-Hans" />
        </label>
        <fieldset class="choices-icons">
          <legend>{{ t('guestbook.choices.picture') }}</legend>
          <label v-for="name in WISH_ICONS" :key="name" :class="{ 'is-on': draft.icon === name }">
            <input
              v-model="draft.icon"
              type="radio"
              name="choice-icon"
              :value="name"
              :aria-label="t(`guestbook.choices.icons.${name}`)"
            />
            <PixelIcon :name="name" />
          </label>
        </fieldset>
        <p class="choices-note">{{ t('guestbook.choices.either') }}</p>
        <p v-if="problem" class="choices-problem" role="alert">
          {{
            t(`guestbook.choices.${problem}`, {
              en: WISH_EN_MAX_LENGTH,
              zh: WISH_ZH_MAX_LENGTH,
            })
          }}
        </p>
        <button type="submit" class="bp-btn choices-btn" :disabled="full">
          {{ t('guestbook.choices.addButton') }}
        </button>
      </form>

      <p v-if="!chosen.length" class="choices-problem">{{ t('guestbook.choices.needOne') }}</p>
      <p v-else-if="dirty" class="choices-note" role="status">
        {{ t('guestbook.choices.unsaved') }}
      </p>
      <div class="choices-actions">
        <button
          type="button"
          class="bp-btn bp-btn--primary choices-btn"
          :disabled="!dirty || !chosen.length || saving"
          @click="save(chosen)"
        >
          {{ t('common.save') }}
        </button>
        <button
          type="button"
          class="bp-btn choices-btn"
          :disabled="(saved === null && !dirty) || saving"
          @click="useStandard"
        >
          {{ t('guestbook.choices.standard') }}
        </button>
      </div>
    </Collapsible>
    <ConfirmDialog
      :open="confirming"
      :message="t('guestbook.choices.confirmStandard')"
      @confirm="save(null)"
      @cancel="confirming = false"
    />
  </section>
</template>

<style scoped>
.choices {
  padding: 8px 16px;
}

.choices :deep(.fold) {
  border-bottom: 0;
}

p {
  margin: 0;
}

h3 {
  margin: 0;
  font-size: 1rem;
}

.choices-count {
  font-weight: 700;
}

.choices-note {
  font-size: 0.85rem;
  color: var(--color-text-secondary);
}

.choices-problem {
  font-weight: 700;
  color: var(--color-danger);
}

.choices-own {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.choices-own li {
  display: flex;
  align-items: center;
  gap: 8px;
}

.choices-own span {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.choices svg {
  flex: none;
  width: 28px;
  height: 28px;
}

.choices-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr));
  gap: 8px;
}

.choice {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 52px;
  padding: 4px 8px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.choice.is-on {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
}

.choice.is-off {
  opacity: 0.5;
  cursor: not-allowed;
}

.choice input {
  flex: none;
  width: 20px;
  height: 20px;
  accent-color: var(--color-primary);
}

.choice > span {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow-wrap: anywhere;
}

.choice small {
  color: var(--color-text-secondary);
}

.choices-add {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
}

.choices-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  max-width: 420px;
  font-weight: 700;
}

.choices-field small {
  font-weight: 400;
  color: var(--color-text-secondary);
}

.choices-icons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  border: 0;
}

.choices-icons legend {
  margin-bottom: 4px;
  padding: 0;
  font-weight: 700;
}

.choices-icons label {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.choices-icons label.is-on {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
}

.choices-icons label:has(:focus-visible) {
  outline: 3px solid var(--color-primary);
  outline-offset: 2px;
}

.choices-icons input {
  position: absolute;
  opacity: 0;
}

.choices-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.choices-btn {
  min-height: 44px;
}
</style>
