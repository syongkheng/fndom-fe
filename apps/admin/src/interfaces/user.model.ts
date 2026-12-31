/** One row of qindom's admin user list. */
export interface AdminUser {
  /** The external id (8 characters), the one the request log names them by. */
  id: string
  username: string
  email: string | null
  system: string
  roles: string[]
  state: string
  lastLoggedInDt: number | null
  createdDt: number
}
