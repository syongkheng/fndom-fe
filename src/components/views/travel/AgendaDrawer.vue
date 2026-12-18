<script lang="ts" setup>
import { useToast } from '@/composables/useToast'
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Close } from '@element-plus/icons-vue'
import { TRAVEL_CATEGORIES } from '@/constants/TravelCategories'
import { PIN_ICON_SVG } from '@/constants/TravelIconSvg'
import TravelIcon from '@/components/icons/TravelIcon.vue'
import { searchPlaces, type Place } from '@/composables/useGeocode'
import type { AgendaItem } from '@/interfaces/forms/itinerary/AgendaItem'
import { dateKeyForDay, formatShortDate } from '@/composables/useTravelDayGroups'
import { AGENDA_TITLE_MAX_LENGTH } from '@/constants/TravelLimits'

const props = defineProps<{
  modelValue: boolean
  item: AgendaItem | null
  isNew: boolean
  drawerDirection: 'rtl' | 'btt'
  drawerSize: string
  // Trip days (1..dayCount) for the Day picker; startKey (YYYY-MM-DD) adds
  // the calendar date to each option when the trip has real dates.
  dayCount: number
  startKey?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  'save': [item: AgendaItem]
  'cancel': []
  'sync': [item: AgendaItem]
}>()

const { t } = useI18n()
const toast = useToast()

const makeBlankDraft = (): AgendaItem => ({
  _localIndex: `agenda-${Date.now()}`,
  category: undefined,
  title: '',
  desc: '',
  day: undefined,
  date: '',
  city: '',
  cityRaw: [],
  coordinates: undefined,
  placeDisplay: undefined,
  unknownTime: true,
  startTime: undefined,
  endTime: undefined,
})

// ── Place search ──────────────────────────────────────────────────────────────
const placeOptions = ref<Place[]>([])
const placeLoading = ref(false)
let placeDebounce: ReturnType<typeof setTimeout> | null = null

const onPlaceSearch = (query: string) => {
  if (placeDebounce) clearTimeout(placeDebounce)
  if (!query.trim()) { placeOptions.value = []; return }
  placeLoading.value = true
  placeDebounce = setTimeout(async () => {
    placeOptions.value = await searchPlaces(query)
    placeLoading.value = false
  }, 400)
}

const onPlaceSelect = (placeId: string) => {
  const place = placeOptions.value.find((p) => p.placeId === placeId)
  if (!place) return
  drawerForm.value.placeDisplay = place.displayName
  drawerForm.value.coordinates = { lat: place.lat, lng: place.lng }
  drawerForm.value.cityRaw = [place.displayName]
  drawerForm.value.city = JSON.stringify([place.displayName])
}

const clearPlace = () => {
  drawerForm.value.placeDisplay = undefined
  // null (not undefined, which JSON drops) so the save clears the stored coordinates.
  drawerForm.value.coordinates = null
  drawerForm.value.cityRaw = []
  drawerForm.value.city = ''
  placeOptions.value = []
}

const drawerForm = ref<AgendaItem>(makeBlankDraft())

const resetDraft = (item: AgendaItem | null) => {
  drawerForm.value = item ? { ...item } : makeBlankDraft()
}

watch(() => props.item, resetDraft, { immediate: true })

watch(() => props.modelValue, (val) => {
  if (val) resetDraft(props.item)
})

// Day picker: 0 = unscheduled (the select needs a concrete value), 1..N = trip
// day. The parent derives the calendar date from the day on save.
const dayOptions = computed(() => [
  { value: 0, label: t('travel.agenda.unscheduled'), date: '' },
  ...Array.from({ length: Math.max(1, props.dayCount) }, (_, i) => {
    const n = i + 1
    const key = props.startKey ? dateKeyForDay(props.startKey, n) : undefined
    return { value: n, label: t('travel.planner.dayN', { n }), date: key ? formatShortDate(key) : '' }
  }),
])

const daySelect = computed({
  get: () => (drawerForm.value.day && drawerForm.value.day > 0 ? drawerForm.value.day : 0),
  set: (v: number) => { drawerForm.value.day = v > 0 ? v : undefined },
})

const save = () => {
  if (!drawerForm.value.title.trim()) {
    toast.warning(t('travel.agenda.titleRequired'))
    return
  }
  emit('save', { ...drawerForm.value })
  emit('update:modelValue', false)
}

const cancel = () => {
  emit('cancel')
  emit('update:modelValue', false)
}
</script>

<template>
  <el-drawer :model-value="modelValue" @update:model-value="(v: boolean) => emit('update:modelValue', v)"
    :title="isNew ? t('travel.agenda.newItem') : t('travel.agenda.editItem')" :direction="drawerDirection"
    :size="drawerSize">
    <div class="drawer-form">

      <!-- Category -->
      <div class="form-section">
        <div class="form-label">{{ t('travel.agenda.category') }}</div>
        <div class="category-grid">
          <button v-for="cat in TRAVEL_CATEGORIES" :key="cat.value" class="cat-btn"
            :class="{ active: drawerForm.category === cat.value }" @click="drawerForm.category = cat.value">
            <span class="cat-emoji"><TravelIcon :svg="cat.icon" /></span>
            <span class="cat-label">{{ t(cat.labelKey) }}</span>
          </button>
        </div>
      </div>

      <!-- Title -->
      <div class="form-section">
        <div class="form-label">{{ t('travel.agenda.title') }} <span class="req">*</span></div>
        <el-input v-model="drawerForm.title" :maxlength="AGENDA_TITLE_MAX_LENGTH" :placeholder="t('travel.agenda.titlePlaceholder')" size="large" />
      </div>

      <!-- Day -->
      <div class="form-section">
        <div class="form-label">{{ t('travel.agenda.day') }}</div>
        <el-select v-model="daySelect" style="width: 100%" size="large">
          <el-option v-for="opt in dayOptions" :key="opt.value" :value="opt.value" :label="opt.date ? `${opt.label} · ${opt.date}` : opt.label">
            <span>{{ opt.label }}</span>
            <span v-if="opt.date" class="day-opt-date">{{ opt.date }}</span>
          </el-option>
        </el-select>
      </div>

      <!-- Place search -->
      <div class="form-section">
        <div class="form-label">{{ t('travel.agenda.place') }}</div>
        <div v-if="drawerForm.placeDisplay" class="place-selected">
          <span class="place-selected-text"><TravelIcon :svg="PIN_ICON_SVG" /> {{ drawerForm.placeDisplay }}</span>
          <el-button link size="small" @click="clearPlace" class="place-clear">
            <el-icon><Close /></el-icon>
          </el-button>
        </div>
        <el-select v-else style="width: 100%" size="large" filterable remote :remote-method="onPlaceSearch"
          :loading="placeLoading" :placeholder="t('travel.agenda.searchPlace')" value-key="placeId"
          @change="onPlaceSelect">
          <el-option v-for="place in placeOptions" :key="place.placeId" :label="place.displayName"
            :value="place.placeId">
            <span style="font-weight: 500">{{ place.shortName }}</span>
            <span style="font-size: 0.78rem; color: var(--el-text-color-secondary); margin-left: 6px">
              {{ place.displayName }}
            </span>
          </el-option>
        </el-select>
      </div>

      <!-- Time -->
      <div class="form-section">
        <div class="form-label">{{ t('travel.agenda.time') }}</div>
        <div class="time-row">
          <el-time-picker v-model="drawerForm.startTime" :placeholder="t('travel.agenda.start')" style="flex: 1"
            format="HH:mm" value-format="HH:mm" :disabled="drawerForm.unknownTime" size="large" />
          <span class="time-sep">–</span>
          <el-time-picker v-model="drawerForm.endTime" :placeholder="t('travel.agenda.end')" style="flex: 1"
            format="HH:mm" value-format="HH:mm" :disabled="drawerForm.unknownTime" size="large" />
        </div>
        <el-checkbox v-model="drawerForm.unknownTime" style="margin-top: 6px">{{ t('travel.agenda.timeTbc')
        }}</el-checkbox>
      </div>

      <!-- Notes -->
      <div class="form-section">
        <div class="form-label">{{ t('travel.agenda.notes') }}</div>
        <el-input v-model="drawerForm.desc" type="textarea" :rows="3" :placeholder="t('travel.agenda.notesPlaceholder')"
          size="large" />
      </div>

      <!-- Budget -->
      <div class="form-section">
        <div class="form-label">{{ t('travel.agenda.budget') }}</div>
        <el-input-number v-model="drawerForm.budget" :min="0" style="width: 100%" size="large" placeholder="0.00" />
      </div>

      <!-- Actions -->
      <div class="drawer-actions">
        <el-button style="flex: 1" @click="cancel">{{ t('travel.agenda.cancel') }}</el-button>
        <el-button style="flex: 1" type="primary" @click="save">
          {{ isNew ? t('travel.agenda.addItem') : t('travel.agenda.saveChanges') }}
        </el-button>
      </div>

    </div>
  </el-drawer>
</template>

<style scoped>
.drawer-form {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.drawer-actions {
  display: flex;
  gap: 8px;
  position: sticky;
  bottom: 0;
  padding: 16px 0 8px;
  background: var(--el-drawer-bg-color, var(--color-background-soft));
}

.form-section {
  margin-bottom: 18px;
}

.form-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-text);
  opacity: 0.7;
  margin-bottom: 6px;
}

.req {
  color: #f87171;
}

.day-opt-date {
  float: right;
  font-size: 0.78rem;
  color: var(--el-text-color-secondary);
}

/* Category grid */
.category-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}

.cat-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 8px 4px;
  border-radius: 8px;
  border: 1px solid var(--color-border);
  background: var(--color-background-soft);
  cursor: pointer;
  transition: border-color 0.12s, background 0.12s;
}

.cat-btn:hover {
  border-color: var(--el-color-primary);
  background: var(--color-background-mute);
}

.cat-btn.active {
  border-color: var(--el-color-primary);
  background: color-mix(in srgb, var(--el-color-primary) 10%, transparent);
}

.cat-emoji {
  font-size: 1.3rem;
  line-height: 1;
}

.cat-label {
  font-size: 0.68rem;
  color: var(--color-text);
  font-weight: 500;
}

/* Place selected */
.place-selected {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 6px;
  border: 1px solid var(--el-border-color);
  background: var(--color-background-soft);
}

.place-selected-text {
  flex: 1;
  font-size: 0.9rem;
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.place-clear {
  color: var(--el-text-color-secondary);
  flex-shrink: 0;
}

/* Time row */
.time-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.time-sep {
  font-size: 0.9rem;
  color: var(--color-text);
  opacity: 0.5;
  flex-shrink: 0;
}
</style>
