<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import QRCode from 'qrcode'
import { useToast } from '@/composables/useToast'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'
import { joinLink, wallLink } from '@/utilities/guestbook/links'
import Collapsible from './Collapsible.vue'
import ConfirmDialog from './ConfirmDialog.vue'

const { t } = useI18n()
const toast = useToast()
const store = useGuestbookAdminStore()

const rotating = ref<'join' | 'wall' | null>(null)
const codes = ref<{ table: number; url: string; image: string }[]>([])
const guest = ref<{ url: string; image: string } | null>(null)

// dark on white whatever the theme: phones read that best
const qr = async (url: string) => ({
  url,
  image: await QRCode.toDataURL(url, { width: 360, margin: 2 }),
})

const wall = computed(() =>
  store.event ? wallLink(window.location.origin, store.event.wallKey) : '',
)

watch(
  () => [store.event?.joinToken, store.event?.tableCount] as const,
  async ([token, count]) => {
    if (!token || !count) {
      guest.value = null
      codes.value = []
      return
    }
    guest.value = await qr(joinLink(window.location.origin, token))
    codes.value = await Promise.all(
      Array.from({ length: count }, async (_, i) => ({
        table: i + 1,
        ...(await qr(joinLink(window.location.origin, token, i + 1))),
      })),
    )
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

    <Collapsible :title="t('guestbook.admin.qrCodes')">
      <p class="links-hint">{{ t('guestbook.admin.qrHint') }}</p>
      <ul class="qr-grid">
        <li v-for="code in codes" :key="code.table" class="qr">
          <img :src="code.image" :alt="t('guestbook.admin.qrAlt', { n: code.table })" />
          <strong>{{ t('guestbook.table', { n: code.table }) }}</strong>
          <button type="button" class="bp-btn links-btn" @click="copy(code.url)">
            {{ t('guestbook.admin.copy') }}
          </button>
        </li>
      </ul>
    </Collapsible>

    <!-- outside the folds, so the codes can be printed without opening them -->
    <div class="links-actions">
      <button type="button" class="bp-btn bp-btn--primary links-btn" @click="print">
        {{ t('guestbook.admin.print') }}
      </button>
    </div>

    <!-- only this is on paper -->
    <Teleport to="body">
      <div class="gb-print">
        <div v-for="code in codes" :key="code.table" class="gb-print-card">
          <p class="gb-print-title">{{ store.event?.title }}</p>
          <img :src="code.image" alt="" />
          <p class="gb-print-table">{{ t('guestbook.table', { n: code.table }) }}</p>
          <p>{{ t('guestbook.admin.scanMe') }}</p>
        </div>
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
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 24px;
    color: #000;
    text-align: center;
  }

  .gb-print-card {
    break-inside: avoid;
    border: 1px dashed #999;
    padding: 16px;
  }

  .gb-print-card img {
    width: 100%;
    max-width: 260px;
  }

  .gb-print-card p {
    margin: 4px 0;
  }

  .gb-print-title,
  .gb-print-table {
    font-size: 1.3rem;
    font-weight: 800;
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

.qr-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.qr {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.qr img {
  width: 100%;
  border-radius: var(--radius-sm);
}
</style>
