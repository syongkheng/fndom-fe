<script lang="ts" setup>
import { useI18n } from 'vue-i18n'
import PageBackButton from '@shared/components/common/PageBackButton.vue'
import ContactForm from '@shared/components/privacy/ContactForm.vue'

const { t } = useI18n()

/**
 * Section layout for the policy. Copy lives in `privacy.sections.<id>.*` (en + zh);
 * `paras` / `items` list the numbered keys each section has, so adding a line means
 * adding the key to both locale files and its name here.
 */
const SECTIONS: { id: string; paras: string[]; items?: string[]; after?: string[] }[] = [
  { id: 'analytics', paras: ['p1'], items: ['i1', 'i2', 'i3', 'i4', 'i5'], after: ['p3', 'p4'] },
  { id: 'email', paras: ['p1'], items: ['i1', 'i2', 'i3', 'i4'], after: ['p2', 'p3'] },
  { id: 'cookies', paras: ['p1', 'p2'] },
  { id: 'content', paras: ['p1'] },
  {
    id: 'guestbook',
    paras: ['p1'],
    items: ['i1', 'i2', 'i3'],
    after: ['p2', 'p3', 'p6', 'p4', 'p5', 'p7'],
  },
  { id: 'thirdParty', paras: ['p1'], items: ['i1', 'i2', 'i3', 'i4'] },
  { id: 'retention', paras: ['p1', 'p2', 'p3', 'p4'] },
  { id: 'choices', paras: ['p1', 'p2', 'p3'] },
  { id: 'changes', paras: ['p1'] },
  { id: 'contact', paras: ['p1'] },
]

const key = (id: string, part: string) => `privacy.sections.${id}.${part}`
</script>

<template>
  <div class="privacy-page">
    <header class="privacy-head">
      <div class="privacy-title-row">
        <PageBackButton />
        <h1 class="privacy-title">{{ t('privacy.title') }}</h1>
      </div>
      <p class="privacy-updated">{{ t('privacy.lastUpdated') }}</p>
    </header>

    <section class="bp-panel privacy-summary">
      <h2>{{ t('privacy.summary.title') }}</h2>
      <ul>
        <li>{{ t('privacy.summary.i1') }}</li>
        <li>{{ t('privacy.summary.i2') }}</li>
        <li>{{ t('privacy.summary.i3') }}</li>
      </ul>
    </section>

    <p class="privacy-intro">{{ t('privacy.intro') }}</p>

    <section v-for="(s, index) in SECTIONS" :key="s.id" class="privacy-section">
      <h2>{{ index + 1 }}. {{ t(key(s.id, 'title')) }}</h2>
      <p v-for="p in s.paras" :key="p">{{ t(key(s.id, p)) }}</p>
      <ul v-if="s.items">
        <li v-for="i in s.items" :key="i">{{ t(key(s.id, i)) }}</li>
      </ul>
      <p v-for="p in s.after ?? []" :key="p">{{ t(key(s.id, p)) }}</p>
      <ContactForm v-if="s.id === 'contact'" />
    </section>
  </div>
</template>

<style scoped>
.privacy-page {
  max-width: 760px;
  margin: 0 auto;
  padding: 32px 1.5rem 64px;
  color: var(--color-text);
  line-height: 1.65;
}

.privacy-head {
  margin-bottom: 24px;
}

.privacy-title-row {
  display: flex;
  gap: 14px;
  align-items: center;
  margin-bottom: 4px;
}

/* PageBackButton nudges itself down for eyebrow-label headers; this one centres on the title. */
.privacy-title-row :deep(.page-back) {
  margin-top: 0;
}

.privacy-title {
  margin: 0;
  font-size: 1.9rem;
  line-height: 1.2;
  color: var(--color-heading);
}

.privacy-updated {
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-text-tertiary);
}

.privacy-summary {
  padding: 18px 22px;
  margin-bottom: 24px;
}

.privacy-summary h2 {
  margin: 0 0 8px;
  font-size: 1.05rem;
}

.privacy-intro {
  color: var(--color-text-secondary);
}

.privacy-section {
  margin-top: 28px;
}

.privacy-section h2 {
  font-size: 1.15rem;
  color: var(--color-heading);
  margin: 0 0 8px;
}

.privacy-section p {
  margin: 0 0 10px;
}

ul {
  margin: 0 0 12px;
  padding-left: 1.25rem;
}

li {
  margin-bottom: 6px;
}

@media (max-width: 640px) {
  .privacy-page {
    padding: 20px 1.25rem 48px;
  }

  .privacy-title {
    font-size: 1.5rem;
  }
}
</style>
