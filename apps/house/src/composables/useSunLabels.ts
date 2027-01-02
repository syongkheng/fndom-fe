import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { directionOf } from '@/utilities/compass'
import type { SunPosition } from '@/utilities/sun'

/** Month names, clock times and the sun's place in words, in the visitor's language. */
export function useSunLabels() {
  const { t, locale } = useI18n()

  const months = computed(() => {
    const format = new Intl.DateTimeFormat(locale.value, { month: 'long' })
    return Array.from({ length: 12 }, (_, i) => ({
      value: i + 1,
      label: format.format(new Date(2026, i, 1)),
    }))
  })

  /** 13.5 → "1:30 PM" */
  const clock = (hour: number) =>
    new Intl.DateTimeFormat(locale.value, { hour: 'numeric', minute: '2-digit' }).format(
      new Date(2026, 0, 1, Math.floor(hour), (hour % 1) * 60),
    )

  const describe = ({ altitude, azimuth }: SunPosition) =>
    altitude <= 0
      ? t('house.fengshui.sun.below')
      : t('house.fengshui.sun.position', {
          direction: t(`house.fengshui.directions.${directionOf(azimuth)}`),
          altitude: Math.round(altitude),
        })

  return { months, clock, describe }
}
