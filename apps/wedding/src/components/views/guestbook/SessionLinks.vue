<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import QRCode from 'qrcode'
import { useToast } from '@shared/composables/useToast'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'
import { joinLink, wallLink } from '@/utilities/guestbook/links'
import Collapsible from '@shared/components/common/Collapsible.vue'
import ConfirmDialog from './ConfirmDialog.vue'

const { t } = useI18n()
const toast = useToast()
const store = useGuestbookAdminStore()

const rotating = ref<'join' | 'wall' | null>(null)
const guest = ref<{ url: string; image: string } | null>(null)

// dark on white whatever the theme: phones read that best
const qr = async (url: string) => ({
  url,
  image: await QRCode.toDataURL(url, { width: 1080, margin: 2 }),
})

const wall = computed(() =>
  store.event ? wallLink(window.location.origin, store.event.wallKey) : '',
)

watch(
  () => store.event?.joinToken,
  async (token) => {
    guest.value = token ? await qr(joinLink(window.location.origin, token)) : null
  },
  { immediate: true },
)

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(t('guestbook.admin.copied'))
  } catch {
    toast.error(t('guestbook.admin.copyFailed'))
  }
}

async function rotate() {
  const which = rotating.value
  rotating.value = null
  try {
    await (which === 'join' ? store.rotateJoinLink() : store.rotateWallKey())
    toast.success(t('guestbook.admin.rotated'))
  } catch {
    toast.error(t('guestbook.admin.saveFailed'))
  }
}

const print = () => window.print()
</script>

<template>
  <section class="bp-panel links">
    <Collapsible :title="t('guestbook.admin.guestLink')">
      <p class="links-hint">{{ t('guestbook.admin.guestLinkHint') }}</p>
      <div v-if="guest" class="share">
        <img :src="guest.image" :alt="t('guestbook.admin.guestQrAlt')" />
        <div class="share-body">
          <code class="links-url">{{ guest.url }}</code>
          <div class="links-actions">
            <button type="button" class="bp-btn bp-btn--primary links-btn" @click="copy(guest.url)">
              {{ t('guestbook.admin.copy') }}
            </button>
            <button type="button" class="bp-btn links-btn" @click="rotating = 'join'">
              {{ t('guestbook.admin.rotateJoin') }}
            </button>
          </div>
        </div>
      </div>
    </Collapsible>

    <Collapsible :title="t('guestbook.admin.wall')">
      <p class="links-hint">{{ t('guestbook.admin.wallHint') }}</p>
      <code class="links-url">{{ wall }}</code>
      <div class="links-actions">
        <a class="bp-btn links-btn" :href="wall" target="_blank" rel="noopener noreferrer">
          {{ t('guestbook.admin.openWall') }}
        </a>
        <a
          class="bp-btn links-btn"
          href="/guestbook/wall?demo"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ t('guestbook.admin.openDemo') }}
        </a>
        <button type="button" class="bp-btn links-btn" @click="copy(wall)">
          {{ t('guestbook.admin.copy') }}
        </button>
        <button type="button" class="bp-btn links-btn" @click="rotating = 'wall'">
          {{ t('guestbook.admin.rotateWall') }}
        </button>
      </div>
    </Collapsible>

    <!-- outside the folds, so the code can be printed without opening them -->
    <div class="links-actions">
      <button
        type="button"
        class="bp-btn bp-btn--primary links-btn"
        :disabled="!guest"
        @click="print"
      >
        {{ t('guestbook.admin.print') }}
      </button>
    </div>

    <!-- only this is on paper -->
    <Teleport to="body">
      <div v-if="guest" class="gb-print">
        <p class="gb-print-title">{{ store.event?.title }}</p>
        <img :src="guest.image" alt="" />
        <p class="gb-print-scan">{{ t('guestbook.admin.scanMe') }}</p>
      </div>
    </Teleport>

    <ConfirmDialog
      :open="!!rotating"
      :message="
        t(rotating === 'join' ? 'guestbook.admin.confirmJoin' : 'guestbook.admin.confirmWall')
      "
      @confirm="rotate"
      @cancel="rotating = null"
    />
  </section>
</template>

<style>
.gb-print {
  display: none;
}

@media print {
  body:has(> .gb-print) > :not(.gb-print) {
    display: none !important;
  }

  body:has(> .gb-print) {
    background: #fff;
  }

  .gb-print {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 24px;
    padding-top: 48px;
    color: #000;
    text-align: center;
  }

  .gb-print img {
    width: 80%;
    max-width: 16cm;
  }

  .gb-print-title {
    margin: 0;
    font-size: 2.4rem;
    font-weight: 800;
    overflow-wrap: anywhere;
  }

  .gb-print-scan {
    margin: 0;
    font-size: 1.6rem;
  }
}
</style>

<style scoped>
.links {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
}

.links-hint {
  margin: 0;
  color: var(--color-text-secondary);
}

.links-url {
  overflow-wrap: anywhere;
  font-size: 0.8rem;
  padding: 8px 12px;
  border-radius: var(--radius-sm);
  background: var(--color-background-mute);
}

.links-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.links-btn {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  text-decoration: none;
}

.share {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}

.share img {
  width: 180px;
  border-radius: var(--radius-sm);
}

.share-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12px;
  min-width: 220px;
}
</style>
