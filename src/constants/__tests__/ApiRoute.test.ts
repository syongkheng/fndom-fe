import { describe, it, expect } from 'vitest'
import { ApiRoute } from '@/constants/ApiRoute'

describe('ApiRoute — qindom-aligned paths', () => {
  it('budget mutations are /:id/update|delete, items /item/:itemId/update, leave is /:id/leave', () => {
    expect(ApiRoute.BUDGET.RENAME('b1')).toBe('/budget/b1/update')
    expect(ApiRoute.BUDGET.DELETE('b1')).toBe('/budget/b1/delete')
    expect(ApiRoute.BUDGET.UPDATE_ITEM('b1', 'i1')).toBe('/budget/b1/item/i1/update')
    expect(ApiRoute.BUDGET.DELETE_ITEM('b1', 'i1')).toBe('/budget/b1/item/i1/delete')
    expect(ApiRoute.BUDGET.REMOVE_COLLABORATOR('b1', 5)).toBe('/budget/b1/collaborator/5/delete')
    expect(ApiRoute.BUDGET.LEAVE('b1')).toBe('/budget/b1/leave')
  })

  it('SS key revoke and LTA nearby routes exist', () => {
    expect(ApiRoute.SS_KEY.REVOKE_API_KEY).toBe('/ss-key/api-key/delete')
    expect(ApiRoute.LTA.GET_NEARBY_BUS_STOPS).toBe('/lta/bus-stops/nearby')
    expect(ApiRoute.LTA.GET_NEAREST_MRT_STATIONS).toBe('/lta/mrt-stations/nearest')
  })

  it('removed PPHS / MCP / FILE / image upload routes are gone', () => {
    expect(ApiRoute).not.toHaveProperty('PPHS')
    expect(ApiRoute).not.toHaveProperty('MCP_KEY')
    expect(ApiRoute).not.toHaveProperty('FILE')
    expect(ApiRoute.TG_IMG).not.toHaveProperty('UPLOAD')
  })

  it('no route uses an underscore in a path segment', () => {
    const paths: string[] = []
    const walk = (o: unknown) => {
      for (const v of Object.values(o as Record<string, unknown>)) {
        if (typeof v === 'string') paths.push(v)
        else if (typeof v === 'function') paths.push((v as (...a: string[]) => string)('x', 'y'))
        else if (v && typeof v === 'object') walk(v)
      }
    }
    walk(ApiRoute)
    const relative = paths.filter((p) => p.startsWith('/'))
    expect(relative.length).toBeGreaterThan(0)
    for (const p of relative) expect(p.split('?')[0], p).not.toMatch(/_/)
  })
})
