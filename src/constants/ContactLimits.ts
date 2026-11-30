// Contact form caps. Keep in sync with CONTACT_EMAIL_MAX_LENGTH / CONTACT_MESSAGE_MAX_LENGTH in
// qindom's src/contact/Contact.validator.ts (the backend answers an oversized field with a 400).

/** RFC 5321 address limit */
export const CONTACT_EMAIL_MAX_LENGTH = 254
/** Kept well under Telegram's 4096-character message limit */
export const CONTACT_MESSAGE_MAX_LENGTH = 2000
/** Frontend-only floor to discourage one-word messages (qindom doesn't enforce a minimum) */
export const CONTACT_MESSAGE_MIN_LENGTH = 30
