import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../data/db'
import { newSession } from '../data/repositories/sessions'
import { newSolve } from '../data/repositories/solves'
import { nowIso, type Solve } from '../domain/models'
import { claimFormerServerData, findFormerServerData, keepFormerServerData } from './formerServer'
import { getCursor, setCursor } from './syncEngine'

const solveOf = (ownerId: string, fields: Partial<Solve> = {}): Solve => ({
  ...newSolve({ ownerId, sessionId: null, durationMs: 9000, penalty: 'none', scramble: 'R', event: '3x3' }),
  version: 3,
  ...fields,
})

const outbox = (ownerId: string) => db.outbox.where('ownerId').equals(ownerId).sortBy('entity')

describe('data of the former server', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('is uploaded as new, without anything that refers to the old versions', async () => {
    const live = { ...newSession({ ownerId: 'old', name: 'Live', event: '3x3', kind: 'manual' }), version: 2 }
    const deleted = {
      ...newSession({ ownerId: 'old', name: 'Deleted', event: '3x3', kind: 'manual' }), version: 2, deletedAt: nowIso(),
    }
    await db.sessions.bulkPut([live, deleted])
    const kept = solveOf('old', { sessionId: live.id })
    const orphan = solveOf('old', { sessionId: deleted.id })
    const gone = solveOf('old', { deletedAt: nowIso() })
    await db.solves.bulkPut([kept, orphan, gone])
    await setCursor('old', 7)
    const reference = { ownerId: 'old', entity: 'solve' as const, entityId: kept.id, createdAt: nowIso() }
    await db.outbox.put({ ...reference, id: 'm1', operation: 'upsert', baseVersion: 3 })
    await db.conflicts.put({ ...reference, id: 'c1', message: '', current: kept, local: kept })
    await db.rejections.put({ ...reference, id: 'r1', operation: 'upsert' })

    await keepFormerServerData('old', 'guest:1')
    expect(await db.outbox.count()).toBe(0)
    expect(await db.conflicts.count()).toBe(0)
    expect(await db.rejections.count()).toBe(0)
    expect(await db.solves.where('ownerId').equals('guest:1').count()).toBe(3)

    // The account's cursor stays, so a solve that another tab still saves for it can be found.
    expect(await getCursor('old')).toBe(7)
    await db.solves.put(solveOf('old', { id: 'late' }))
    expect(await findFormerServerData('guest:1')).toEqual({ ownerIds: ['old'], solves: 1 })

    await claimFormerServerData('u-new')
    expect((await outbox('u-new')).map(({ entityId, baseVersion }) => [entityId, baseVersion])).toEqual([['late', 0]])
    expect(await findFormerServerData('u-new')).toEqual({ ownerIds: [], solves: 0 })
    expect(await getCursor('old')).toBe(7)
    expect(await db.solves.get(orphan.id)).toMatchObject({ sessionId: null, version: 0 })
    expect(await db.solves.get(kept.id)).toMatchObject({ sessionId: live.id, version: 0 })
  })

  it('starts at the last change id below those of the current server', async () => {
    // CubeSync's first change id is 1,000,000,001. Its own tests hold it to that.
    await setCursor('last-old', 1_000_000_000)
    await setCursor('first-new', 1_000_000_001)
    await db.solves.bulkPut([solveOf('last-old'), solveOf('first-new')])
    expect(await findFormerServerData('current')).toEqual({ ownerIds: ['last-old'], solves: 1 })
  })

  it('does not include guests, current accounts, deleted solves, or accounts of the current server', async () => {
    await setCursor('current', 5)
    await setCursor('new-server', 1_000_000_001)
    await setCursor('only-deleted', 5)
    await db.solves.bulkPut([
      solveOf('current'), solveOf('new-server'), solveOf('never-synced'), solveOf('guest:9'),
      solveOf('only-deleted', { deletedAt: nowIso() }),
    ])
    expect(await findFormerServerData('current')).toEqual({ ownerIds: [], solves: 0 })
    await keepFormerServerData('new-server', 'guest:1')
    await keepFormerServerData('never-synced', 'guest:1')
    expect(await db.solves.where('ownerId').equals('guest:1').count()).toBe(0)
  })
})
