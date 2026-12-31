/** One row of qindom's admin user list. */
export interface AdminUser {
  /**
   * The external id (8 characters), the one the request log names them by. Null for an account made while
   * the server was being upgraded, until its first sign-in.
   */
  id: string | null
  username: string
  email: string | null
  system: string
  roles: string[]
  state: string
  lastLoggedInDt: number | null
  createdDt: number
}
