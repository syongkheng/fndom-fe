/** One row of qindom's admin user list. */
export interface AdminUser {
  id: number
  username: string
  email: string | null
  system: string
  roles: string[]
  state: string
  lastLoggedInDt: number | null
  createdDt: number
}
