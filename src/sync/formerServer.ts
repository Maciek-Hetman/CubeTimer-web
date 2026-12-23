import { isGuestOwner } from '../app/profile'
import { db } from '../data/db'
import { adoptGuestData } from './guestMerge'
import { getCursor } from './syncEngine'

/**
 * CubeSync lost its database when it moved to a new server, and every account with it. The new
 * server numbers changes from here, so an owner with a lower cursor had an account on the old one.
 *
 * UNVERIFIED here: this repo cannot check the value, and the API exposes no field to derive it from.
 * It must equal the first cursor the CubeSync migration issues on the new server (CubeSync repo:
 * the migration that seeds the change counter). If that changes, update this or live accounts will
 * be treated as gone. Prefer a server-provided floor (e.g. from a health endpoint) once one exists.
 */
const FIRST_CURSOR = 1_000_000_001

function isFormerServerCursor(cursor: number): boolean {
  return cursor > 0 && cursor < FIRST_CURSOR
}

/**
 * Hands the data of an account whose session was rejected over to `guestOwnerId` if the account is
 * gone for good. Any other account keeps its data: signing in again brings it back.
 * This is automatic on purpose. Otherwise everyone's solves disappear when the new server starts.
 */
export async function keepFormerServerData(ownerId: string, guestOwnerId: string): Promise<void> {
  if (isFormerServerCursor(await getCursor(ownerId))) {
    await adoptGuestData(ownerId, guestOwnerId, { dropSyncState: true })
  }
}

/** Accounts of the former server, other than `currentOwnerId`, that still have solves on this device. */
export async function findFormerServerData(currentOwnerId: string): Promise<{ ownerIds: string[]; solves: number }> {
  const ownerIds: string[] = []
  let solves = 0
  for (const key of await db.solves.orderBy('ownerId').uniqueKeys()) {
    const ownerId = String(key)
    if (ownerId === currentOwnerId || isGuestOwner(ownerId)) {
      continue
    }
    if (!isFormerServerCursor(await getCursor(ownerId))) {
      continue
    }
    const count = await db.solves.where('ownerId').equals(ownerId).filter((solve) => !solve.deletedAt).count()
    if (count > 0) {
      ownerIds.push(ownerId)
      solves += count
    }
  }
  return { ownerIds, solves }
}

/**
 * Moves everything findFormerServerData reports to `ownerId`, all or nothing. Returns the solves moved.
 * The former cursors stay: they mark the owner in case another tab still saves a solve for it.
 */
export async function claimFormerServerData(ownerId: string): Promise<number> {
  // One transaction, so the lookup and every move see the same data and a failure undoes them all.
  const tables = [db.sessions, db.solves, db.outbox, db.conflicts, db.rejections, db.settings, db.widgetLayouts, db.meta]
  return db.transaction('rw', tables, async () => {
    const { ownerIds, solves } = await findFormerServerData(ownerId)
    for (const former of ownerIds) {
      await adoptGuestData(former, ownerId, { dropSyncState: true })
    }
    return solves
  })
}
