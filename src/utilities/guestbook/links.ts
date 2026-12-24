/** The one way in: printed as the guestbook's QR code. */
export const joinLink = (origin: string, joinToken: string): string => `${origin}/g/${joinToken}`

/** The key sits in the fragment, which browsers never send to a server. */
export const wallLink = (origin: string, wallKey: string): string =>
  `${origin}/guestbook/wall#${wallKey}`
