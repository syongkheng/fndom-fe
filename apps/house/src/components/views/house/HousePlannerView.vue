<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import FurnitureBuilder from '@/components/house/FurnitureBuilder.vue'
import LayoutsDialog from '@/components/house/LayoutsDialog.vue'
import InfoBar from '@/components/house/InfoBar.vue'
import InsightsPanel from '@/components/house/insights/InsightsPanel.vue'
import InsightsToggle from '@/components/house/insights/InsightsToggle.vue'
import PlannerCanvas from '@/components/house/PlannerCanvas.vue'
import RoomLegend from '@/components/house/RoomLegend.vue'
import FurnitureMenu from '@/components/house/FurnitureMenu.vue'
import ShareDialog from '@/components/house/ShareDialog.vue'
import ViewPanel from '@/components/house/ViewPanel.vue'
import PlannerHints from '@/components/house/PlannerHints.vue'
import ShortcutsDialog from '@/components/house/ShortcutsDialog.vue'
import { activePlan } from '@/constants/houseplan/floorplan'
import { planSize } from '@/utilities/houseGeometry'
import { printPlan, type PrintGroup } from '@/utilities/housePrint'
import Toolbar from '@/components/house/Toolbar.vue'
import { useHouseInsightsStore } from '@/stores/houseInsights'
import { useHousePlanStore } from '@/stores/housePlan'
import { useHouseLayoutsStore } from '@/stores/houseLayouts'
import { useToast } from '@shared/composables/useToast'

const { t } = useI18n()
const store = useHousePlanStore()
const insights = useHouseInsightsStore()
const layouts = useHouseLayoutsStore()
const toast = useToast()
const canvas = ref<InstanceType<typeof PlannerCanvas>>()

function snapshot() {
  const url = canvas.value?.snapshot()
  if (!url) {
    toast.error(t('house.toast.captureFailed'))
    return
  }
  const a = document.createElement('a')
  a.href = url
  a.download = 'awense-house-plan.png'
  a.click()
}

/** Print / save as PDF: the picture as currently shown, plus what is in each room. */
function print() {
  const url = canvas.value?.snapshot()
  if (!url) {
    toast.error(t('house.toast.captureFailed'))
    return
  }
  const cm = (m: number) => Math.round(m * 100)
  const fmt = (it: (typeof store.items)[number]) => {
    const sz = planSize(it)
    return { name: store.displayName(it.catalogId, it.name), size: `${cm(sz.x)} × ${cm(sz.y)} × ${cm(it.h)} cm` }
  }
  const groups: PrintGroup[] = []
  for (const r of activePlan.rooms) {
    const list = store.roomContents.byRoom.get(r.id)
    if (list?.length) groups.push({ room: t(r.nameKey), items: list.map(fmt) })
  }
  if (store.roomContents.outside.length) groups.push({ room: t('house.legend.outside'), items: store.roomContents.outside.map(fmt) })
  printPlan({
    title: layouts.layouts.find((l) => l.id === layouts.currentId)?.name ?? t('house.print.title'),
    subtitle: [new Date().toLocaleDateString(), activePlan.name, store.viewMirrored ? t('house.fengshui.mirrorTag') : '']
      .filter(Boolean)
      .join(' · '),
    imageUrl: url,
    groups,
    labels: { furniture: t('house.print.furniture'), total: (n) => t('house.print.total', { n }), footer: t('house.print.footer') },
  })
}

// Leaving with edits that have not reached the saved layout (autosave off, still pending, or failed) asks first.
const unsaved = computed(() => layouts.status === 'unsaved' || layouts.status === 'saving' || layouts.status === 'error')
function onBeforeUnload(e: BeforeUnloadEvent) {
  if (!unsaved.value) return
  e.preventDefault()
  e.returnValue = ''
}

function onKey(e: KeyboardEvent) {
  const el = e.target as HTMLElement | null
  if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return
  if (store.builder || layouts.dialogOpen || store.helpOpen) return // the furniture builder / dialogs own the keyboard while open
  const mod = e.ctrlKey || e.metaKey
  const key = e.key

  if (mod && key.toLowerCase() === 'z') {
    e.preventDefault()
    if (e.shiftKey) store.redo()
    else store.undo()
    return
  }
  if (mod && key.toLowerCase() === 'y') {
    e.preventDefault()
    store.redo()
    return
  }
  // Copy / cut / paste only take over the keys when there is something to act on, so normal text copy still works.
  if (mod && key.toLowerCase() === 'c' && store.selected) {
    e.preventDefault()
    store.copySelected()
    return
  }
  if (mod && key.toLowerCase() === 'x' && store.selected) {
    e.preventDefault()
    store.cutSelected()
    return
  }
  if (mod && key.toLowerCase() === 'v' && store.clipboard) {
    e.preventDefault()
    store.paste(canvas.value?.cursor() ?? null)
    return
  }
  if (mod && key.toLowerCase() === 'd') {
    e.preventDefault() // browsers bookmark on Ctrl/Cmd+D
    if (store.selected) store.duplicateSelected()
    return
  }
  if (mod || e.altKey) return

  if (key === 'Escape') {
    if (store.wallTool) store.setWallTool(null)
    else if (store.measuring) store.toggleMeasure()
    else store.select(null)
    return
  }
  if (key === '?') {
    e.preventDefault()
    store.helpOpen = true
    return
  }
  if (key === 'f' || key === 'F') {
    e.preventDefault()
    canvas.value?.zoomToSelection()
    return
  }
  if (!store.selected) return

  const step = e.shiftKey ? 0.01 : 0.05
  const arrows: Record<string, [number, number]> = {
    ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step],
  }
  if (arrows[key]) {
    e.preventDefault()
    store.nudgeSelected(...arrows[key])
  } else if (key === 'Enter') {
    if (el?.tagName === 'BUTTON') return // Enter activates a focused button
    e.preventDefault()
    store.openBuilder(true)
  } else if (key === 'r' || key === 'R') {
    e.preventDefault()
    store.rotateSelected()
  } else if (key === '[' || key === ']') {
    e.preventDefault()
    store.rotateBy(key === '[' ? -15 : 15)
  } else if (key === 'Delete' || key === 'Backspace') {
    e.preventDefault()
    store.deleteSelected()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKey)
  window.addEventListener('beforeunload', onBeforeUnload)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('beforeunload', onBeforeUnload)
})
</script>

<template>
  <div class="house-planner">
    <Toolbar @snapshot="snapshot" @print="print" />
    <div class="workspace">
      <section class="stage">
        <PlannerCanvas ref="canvas" />
        <ViewPanel @fit="canvas?.fitPlan()" @zoom-sel="canvas?.zoomToSelection()" />
        <RoomLegend />
        <FurnitureMenu @locate="canvas?.zoomToSelection()" />
        <PlannerHints />
      </section>
      <InsightsPanel v-if="insights.open" @locate="canvas?.zoomToSelection()" />
    </div>
    <div class="under-plan">
      <InfoBar :class="{ 'under-sheet': insights.open }" @locate="canvas?.zoomToSelection()" />
      <!-- beside the line under the plan and never on it, where it covered cards, rooms and walls on a
           short screen; not in the toolbar either, where it pushed the row onto a second line -->
      <div v-show="!insights.open" class="beside-info">
        <InsightsToggle />
      </div>
    </div>
    <FurnitureBuilder v-if="store.builder" />
    <LayoutsDialog />
    <ShareDialog />
    <ShortcutsDialog />
  </div>
</template>

<style scoped>
.house-planner {
  display: flex;
  flex-direction: column;
  width: 100%;
  /* viewport minus the 64px sticky header: this site has no tab bar, and the footer is hidden on this route */
  height: calc(100dvh - 64px);
  min-height: 0;
  background: var(--color-background);
}
.workspace {
  display: flex;
  flex: 1;
  min-height: 0;
}
.stage {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
}
.under-plan {
  display: flex;
}
.under-plan > .info {
  flex: 1;
  min-width: 0;
}
.beside-info {
  display: flex;
  align-items: center;
  padding: 4px 8px calc(4px + env(safe-area-inset-bottom)) 0;
  border-top: 1px solid var(--color-border);
  background: var(--color-background-soft);
}
/* the compass alone where the line is needed: for a piece's sizes on a phone, and on the narrowest ones */
@media (max-width: 759px) {
  .under-plan:has(.size) :deep(.lbl) {
    display: none;
  }
}
@media (max-width: 359px) {
  .under-plan :deep(.lbl) {
    display: none;
  }
}
/* the panel needs the room under the plan more than the idle tip does, and says itself that a flat is
   mirrored. A selected piece's sizes, the warnings, a measurement and a tool's instruction stay */
@media (max-width: 759px), (max-height: 500px) {
  .under-sheet :deep(.hint.idle),
  .under-sheet :deep(.mirror),
  .under-sheet:not(:has(.size, .jump, .measure, .hint:not(.idle))) {
    display: none;
  }
}
/* a phone held upright: the panel is a sheet under the plan. On its side there is no height to share, so
   the panel stays beside the plan */
@media (max-width: 759px) and (min-height: 501px) {
  .workspace {
    flex-direction: column;
  }
  .stage {
    min-height: 170px; /* the sheet gives way, not the plan */
  }
}
</style>
