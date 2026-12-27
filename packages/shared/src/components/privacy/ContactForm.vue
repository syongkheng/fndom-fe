<script lang="ts" setup>
import { reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { FormInstance, FormRules } from 'element-plus'
import type { AxiosError } from 'axios'
import HttpClient from '@shared/interceptors/HttpClient'
import { ApiRoute } from '@shared/constants/ApiRoute'
import { EMAIL_REGEX } from '@shared/constants/Regex'
import {
  CONTACT_EMAIL_MAX_LENGTH,
  CONTACT_MESSAGE_MAX_LENGTH,
  CONTACT_MESSAGE_MIN_LENGTH,
} from '@shared/constants/ContactLimits'
import { PRIVACY_POLICY_VERSION } from '@shared/constants/Privacy'
import ConsentCheckbox from './ConsentCheckbox.vue'

const TOO_MANY_REQUESTS = 429

const { t } = useI18n()

// Deliberate friction: the form starts collapsed behind a quiet link, and the fields only show
// once the visitor confirms the policy above didn't already answer their question.
const expanded = ref(false)
const acknowledged = ref(false)

const formRef = ref<FormInstance>()
// `website` is a honeypot: hidden from people, so only bots fill it (qindom drops those silently).
const form = reactive({ email: '', message: '', website: '' })
const sending = ref(false)
const sent = ref(false)
const errorKey = ref('')
const consent = ref(false)
const consentMissing = ref(false)
watch(consent, () => (consentMissing.value = false))

const rules: FormRules = {
  email: [
    { required: true, message: () => t('privacy.contactForm.errors.emailRequired'), trigger: 'blur' },
    { pattern: EMAIL_REGEX, message: () => t('privacy.contactForm.errors.emailInvalid'), trigger: 'blur' },
  ],
  message: [
    { required: true, whitespace: true, message: () => t('privacy.contactForm.errors.messageRequired'), trigger: 'blur' },
    {
      validator: (_rule, value: string, callback) =>
        value.trim().length < CONTACT_MESSAGE_MIN_LENGTH
          ? callback(new Error(t('privacy.contactForm.errors.messageTooShort', { min: CONTACT_MESSAGE_MIN_LENGTH })))
          : callback(),
      trigger: 'blur',
    },
  ],
}

function errorKeyFor(err: unknown): string {
  const res = (err as AxiosError<{ data?: { code?: string } }>).response
  if (!res) return 'privacy.contactForm.errors.network'
  if (res.data?.data?.code === 'consent_required') return 'consent.stale'
  if (res.status === TOO_MANY_REQUESTS) return 'privacy.contactForm.errors.tooMany'
  if (res.data?.data?.code === 'invalid_request_email') return 'privacy.contactForm.errors.emailInvalid'
  return 'privacy.contactForm.errors.failed'
}

async function submit() {
  if (sending.value) return
  // said at once, beside whatever else the form finds wrong
  consentMissing.value = !consent.value
  if (!(await formRef.value?.validate().catch(() => false)) || consentMissing.value) return
  sending.value = true
  errorKey.value = ''
  try {
    await HttpClient.post(ApiRoute.CONTACT.MESSAGE, {
      email: form.email.trim(),
      message: form.message.trim(),
      website: form.website,
      consentVersion: PRIVACY_POLICY_VERSION,
    })
    sent.value = true
  } catch (err) {
    errorKey.value = errorKeyFor(err)
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <button v-if="!expanded" type="button" class="contact-reveal" @click="expanded = true">
    {{ t('privacy.contactForm.reveal') }}
  </button>

  <div v-else class="bp-panel contact-card">
    <div v-if="sent" class="contact-sent" role="status">
      <p class="contact-sent-title">{{ t('privacy.contactForm.sentTitle') }}</p>
      <p>{{ t('privacy.contactForm.sentBody', { email: form.email.trim() }) }}</p>
    </div>

    <div v-else-if="!acknowledged" class="contact-gate">
      <p>{{ t('privacy.contactForm.gateBody') }}</p>
      <el-checkbox v-model="acknowledged">{{ t('privacy.contactForm.gateConfirm') }}</el-checkbox>
    </div>

    <el-form v-else ref="formRef" :model="form" :rules="rules" label-position="top" @submit.prevent="submit">
      <el-form-item :label="t('privacy.contactForm.emailLabel')" prop="email">
        <el-input
          v-model="form.email"
          type="email"
          autocomplete="email"
          :maxlength="CONTACT_EMAIL_MAX_LENGTH"
          :placeholder="t('privacy.contactForm.emailPlaceholder')"
        />
      </el-form-item>
      <el-form-item :label="t('privacy.contactForm.messageLabel')" prop="message">
        <el-input
          v-model="form.message"
          type="textarea"
          :rows="5"
          :maxlength="CONTACT_MESSAGE_MAX_LENGTH"
          show-word-limit
          :placeholder="t('privacy.contactForm.messagePlaceholder')"
        />
      </el-form-item>

      <div class="contact-honeypot" aria-hidden="true">
        <label>
          {{ t('privacy.contactForm.honeypotLabel') }}
          <input v-model="form.website" type="text" name="website" tabindex="-1" autocomplete="off" />
        </label>
      </div>

      <p v-if="errorKey" class="contact-error" role="alert">{{ t(errorKey) }}</p>

      <div class="contact-send">
        <ConsentCheckbox
          v-model="consent"
          keypath="consent.contact"
          :error="consentMissing"
          class="contact-consent"
        />
        <el-button type="primary" native-type="submit" :loading="sending">
          {{ sending ? t('privacy.contactForm.sending') : t('privacy.contactForm.send') }}
        </el-button>
      </div>
    </el-form>
  </div>
</template>

<style scoped>
.contact-reveal {
  margin-top: 4px;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-size: 0.8rem;
  color: var(--color-text-tertiary);
  text-decoration: underline;
  cursor: pointer;
}

.contact-gate p {
  margin: 0 0 8px;
  font-size: 0.9rem;
  color: var(--color-text-secondary);
}

.contact-card {
  padding: 20px 22px;
  margin-top: 12px;
}

.contact-send {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 16px;
}

.contact-consent {
  flex: 1 1 16rem;
  font-size: 0.88rem;
}

.contact-send .el-button {
  min-height: 44px;
}

.contact-error {
  color: var(--color-danger);
  font-size: 0.88rem;
  margin: 0 0 12px;
}

.contact-sent-title {
  font-weight: 700;
  color: var(--color-heading);
  margin: 0 0 4px;
}

.contact-sent p {
  margin: 0 0 12px;
}

/* Off-screen rather than display:none, which some bots skip. */
.contact-honeypot {
  position: absolute;
  left: -9999px;
  width: 1px;
  height: 1px;
  overflow: hidden;
}
</style>
