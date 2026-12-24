/** `tableNo` of a guest with no table: no QR table, or that table was full. */
export const ENTRANCE_TABLE_NO = 0

/** A table the count no longer reaches is the entrance too (keep in step with qindom's `seatOf`). */
export const seatOf = (tableNo: number, tableCount: number): number =>
  tableNo <= tableCount ? tableNo : ENTRANCE_TABLE_NO

type Translate = (key: string, named?: Record<string, unknown>) => string

export const seatLabel = (t: Translate, tableNo: number, tableCount: number): string =>
  seatOf(tableNo, tableCount) ? t('guestbook.table', { n: tableNo }) : t('guestbook.entrance')
