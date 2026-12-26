<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import apiKeyHeaderImage from '@/assets/applepay-setup/shortcut-api-key-header.jpg'
import dbsManageNotificationsImage from '@/assets/applepay-setup/dbs-1-manage-notifications.jpg'
import dbsLocalTransactionsImage from '@/assets/applepay-setup/dbs-2-local-transactions.jpg'
import dbsOnlineTransactionsImage from '@/assets/applepay-setup/dbs-3-online-transactions.jpg'
import uobNotificationSettingsImage from '@/assets/applepay-setup/uob-1-notification-settings.jpg'
import uobCardActivityImage from '@/assets/applepay-setup/uob-2-card-activity.jpg'
import uobCardChargesImage from '@/assets/applepay-setup/uob-3-card-charges.jpg'

/**
 * How to connect the bank SMS Shortcut, in four steps. The `key` slot is step 1's action, since only
 * a signed-in visitor can generate a key.
 */
defineProps<{ signedOut?: boolean }>()

const { t } = useI18n()

const serverBaseUrl = import.meta.env.VITE_SERVER_BASE_URL as string

interface BankGuideImage {
  src: string
  captionKey: string
}

interface BankGuide {
  key: string
  name: string
  /** Omitted until a ready-made Shortcut is published for this bank. */
  shortcutUrl?: string
  images: BankGuideImage[]
  /** Text the Message automation should match on ("Message contains …"). Shown when there's no ready-made Shortcut. */
  triggerPhrase?: string
}

const bankGuides: BankGuide[] = [
  {
    key: 'dbs',
    name: 'DBS/POSB',
    shortcutUrl: 'https://www.icloud.com/shortcuts/817102d6ed7e49c1bfafe778618578b4',
    images: [
      { src: dbsManageNotificationsImage, captionKey: 'applepay.setup.bankImages.dbs1' },
      { src: dbsLocalTransactionsImage, captionKey: 'applepay.setup.bankImages.dbs2' },
      { src: dbsOnlineTransactionsImage, captionKey: 'applepay.setup.bankImages.dbs3' },
    ],
  },
  {
    key: 'uob',
    name: 'UOB',
    shortcutUrl: 'https://www.icloud.com/shortcuts/3c74ab6d2cd14966ad6eaf6893afebfe',
    images: [
      { src: uobNotificationSettingsImage, captionKey: 'applepay.setup.bankImages.uob1' },
      { src: uobCardActivityImage, captionKey: 'applepay.setup.bankImages.uob2' },
      { src: uobCardChargesImage, captionKey: 'applepay.setup.bankImages.uob3' },
    ],
  },
  {
    // Parsing is supported server-side (ApplePay.v2.controller.ts); no
    // published Shortcut or screenshots yet.
    key: 'citi',
    name: 'Citibank',
    images: [],
    triggerPhrase: 'There was a charge of',
  },
]

const selectedBankKey = ref(bankGuides[0].key)
const selectedBank = computed(() =>
  bankGuides.find((bank) => bank.key === selectedBankKey.value) ?? bankGuides[0]
)
</script>

<template>
  <i18n-t keypath="applepay.setup.consent" tag="p" scope="global" class="setup-consent">
    <template #policy>
      <a href="/privacy" target="_blank" rel="noopener noreferrer">{{ t('consent.policy') }}</a>
    </template>
  </i18n-t>

  <ol class="setup-steps">
    <li>
      <strong>{{ t('applepay.setup.step1Title') }}</strong>
      <p>{{ t('applepay.setup.step1Desc') }}</p>
      <slot name="key" />
    </li>

    <li>
      <strong>{{ t('applepay.setup.step2Title') }}</strong>
      <p>{{ t('applepay.setup.step2Desc') }}</p>

      <el-radio-group v-model="selectedBankKey" size="small" class="bank-guide-selector">
        <el-radio-button v-for="bank in bankGuides" :key="bank.key" :value="bank.key">
          {{ bank.name }}
        </el-radio-button>
      </el-radio-group>

      <div class="bank-guide">
        <div v-if="selectedBank.triggerPhrase" class="bank-guide-note">
          <p>{{ t('applepay.setup.bankSupportedNote', { bank: selectedBank.name }) }}</p>
          <p>
            {{ t('applepay.setup.bankTriggerLabel') }}
            <code class="bank-guide-trigger">{{ selectedBank.triggerPhrase }}</code>
          </p>
        </div>
        <template v-else-if="selectedBank.images.length">
          <figure v-for="image in selectedBank.images" :key="image.captionKey" class="setup-guide-image">
            <img :src="image.src" :alt="t(image.captionKey)" loading="lazy" />
            <figcaption>{{ t(image.captionKey) }}</figcaption>
          </figure>
        </template>
        <p v-else class="bank-guide-image-pending">{{ t('applepay.setup.bankImagePending') }}</p>

        <a
          v-if="selectedBank.shortcutUrl"
          :href="selectedBank.shortcutUrl"
          target="_blank"
          rel="noopener"
          class="bank-guide-shortcut-link"
        >
          {{ t('applepay.setup.bankShortcutLink', { bank: selectedBank.name }) }}
        </a>
      </div>
    </li>

    <li>
      <strong>{{ t('applepay.setup.step3Title') }}</strong>
      <p>{{ t('applepay.setup.step3Desc') }}</p>
      <div class="endpoint-row">
        <span class="endpoint-method">POST</span>
        <code class="endpoint-path">{{ serverBaseUrl }}/v2/ss/ap/sms</code>
      </div>
      <p class="setup-substep">{{ t('applepay.setup.step3Header') }} <code>x-api-key: &lt;{{ t('applepay.setup.yourKey') }}&gt;</code></p>
      <p class="setup-substep">{{ t('applepay.setup.step3Body') }} <code>{ "smsBody": "..." }</code></p>

      <figure class="setup-guide-image">
        <img
          :src="apiKeyHeaderImage"
          :alt="t('applepay.setup.apiKeyImageCaption')"
          loading="lazy"
        />
        <figcaption>{{ t('applepay.setup.apiKeyImageCaption') }}</figcaption>
      </figure>
    </li>

    <li>
      <strong>{{ t('applepay.setup.step4Title') }}</strong>
      <p>{{ signedOut ? t('applepay.setup.step4DescSignedOut') : t('applepay.setup.step4Desc') }}</p>
    </li>
  </ol>
</template>

<style scoped>
.setup-consent {
  margin: 0 0 12px;
  font-size: 0.8rem;
  line-height: 1.5;
  color: var(--color-text-secondary);
}

.setup-consent a {
  color: var(--color-heading);
  font-weight: 700;
  text-decoration: underline;
}

.setup-steps {
  margin: 0;
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.setup-steps li strong {
  font-size: 0.85rem;
  color: var(--color-heading);
}

.setup-steps li p {
  font-size: 0.8rem;
  color: var(--color-text);
  opacity: 0.7;
  line-height: 1.5;
  margin: 4px 0 8px;
}

.setup-substep {
  font-size: 0.78rem;
  color: var(--color-text);
  opacity: 0.65;
  margin: 4px 0 0;
}

.setup-substep code,
.setup-steps li p code {
  background: var(--color-background-mute);
  border-radius: 4px;
  padding: 1px 5px;
  font-size: 0.75rem;
  word-break: break-all;
}

.endpoint-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.endpoint-method {
  font-size: 0.72rem;
  font-weight: 700;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  border-radius: 4px;
  padding: 2px 6px;
  flex-shrink: 0;
}

.endpoint-path {
  font-size: 0.78rem;
  word-break: break-all;
  background: var(--color-background-mute);
  border-radius: 4px;
  padding: 1px 5px;
}

.bank-guide-selector {
  margin: 4px 0 10px;
}

.bank-guide {
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 320px;
}

.setup-guide-image {
  margin: 8px 0 0;
  max-width: 260px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.setup-guide-image img {
  width: 100%;
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
}

.setup-guide-image figcaption {
  font-size: 0.75rem;
  color: var(--color-text);
  opacity: 0.6;
  line-height: 1.4;
}

.bank-guide-image-pending {
  margin: 0;
  font-size: 0.75rem;
  color: var(--color-text);
  opacity: 0.5;
  font-style: italic;
}

.bank-guide-note {
  padding: 10px 12px;
  border-radius: var(--radius);
  background: var(--el-color-primary-light-9);
  border: 1px solid var(--el-color-primary-light-7);
  font-size: 0.8rem;
  line-height: 1.5;
  color: var(--color-text);
}

.bank-guide-note p {
  margin: 0;
}

.bank-guide-note p + p {
  margin-top: 6px;
}

.bank-guide-trigger {
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--color-background-soft);
  border: 1px solid var(--color-border);
  font-size: 0.78rem;
  white-space: nowrap;
}

.bank-guide-shortcut-link {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--el-color-primary);
  text-decoration: none;
  align-self: flex-start;
}

.bank-guide-shortcut-link:hover {
  text-decoration: underline;
}
</style>
