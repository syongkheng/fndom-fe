/** What deleting the account does to a guestbook — qindom `GuestbookDeletionImpactDto`. */
export interface DeletionGuestbook {
  id: number
  title: string
  secretNoteCount: number
  /** This account is the couple: deleting it ends its way to the secret notes. */
  isCouple: boolean
  outcome: 'deleted' | 'to_couple' | 'couple_email_removed'
}
