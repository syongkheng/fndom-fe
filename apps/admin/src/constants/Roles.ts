export interface RoleDefinition {
  value: string
  module: string
  level: number
  /** Locale keys. */
  labelKey: string
  descriptionKey: string
  danger?: boolean
}

const role = (module: string, level: number, danger = false): RoleDefinition => ({
  value: `${module}_R${level}`,
  module,
  level,
  labelKey: `admin.roles.${module}_R${level}.label`,
  descriptionKey: `admin.roles.${module}_R${level}.description`,
  danger,
})

export const OWNER_ROLE = 'SYSTEM_R5'

export const GRANTABLE_ROLES: RoleDefinition[] = [
  role('TRAVEL', 1),
  role('TRAVEL', 4),
  role('TRAVEL', 5, true),
  role('SYSTEM', 5, true),
]

export const MODULE_COLORS: Record<string, 'success' | 'danger'> = {
  TRAVEL: 'success',
  SYSTEM: 'danger',
}
