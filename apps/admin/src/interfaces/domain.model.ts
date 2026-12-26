/** Mirrors qindom's src/domain/Domain.types.ts. */
export type VercelState = 'verified' | 'unverified' | 'missing' | 'unknown'
export type DnsState = 'ok' | 'proxied' | 'other' | 'missing' | 'unknown'
export type DomainStepStatus = 'done' | 'conflict' | 'failed' | 'skipped' | 'kept' | 'unverified'

export interface Domain {
  /** The label before the apex; empty for the apex itself. */
  name: string
  hostname: string
  locked: boolean
  vercel: VercelState
  cloudflare: DnsState
}

export interface DomainList {
  configured: boolean
  missing: string[]
  apex: string
  lockedNames: string[]
  domains: Domain[]
}

export interface DomainChange {
  name: string
  hostname: string
  vercel: DomainStepStatus
  cloudflare: DomainStepStatus
}
