import { NavLink } from 'react-router-dom'
import type { User } from '../../api/types'
import { useAuth } from '../../contexts/AuthContext'
import { useSync } from '../../contexts/SyncContext'
import type { SyncStatus } from '../../sync/syncEngine'
import { UserIcon } from '../../ui/NavIcons'
import { SYNC_LABELS, syncTone } from '../sync/syncStatus'

/** The dot's look and its meaning in words. An unverified account doesn't sync, whatever the status says. */
function syncDot(user: User, status: SyncStatus): { className: string; label: string } {
  if (!user.email_verified) {
    return { className: 'sync-dot warn', label: 'Verify email to sync' }
  }
  return {
    className: `sync-dot ${syncTone(status)}${status === 'syncing' ? ' syncing' : ''}`,
    label: SYNC_LABELS[status] ?? status,
  }
}

export function AccountButton() {
  const { user } = useAuth()
  const { syncStatus } = useSync()

  // The keys replay the entrance when signing in or out swaps one for the other.
  if (!user) {
    return (
      <NavLink key="login" to="/login" className="btn compact account-btn">
        Sign in
      </NavLink>
    )
  }

  const dot = syncDot(user, syncStatus)

  return (
    <NavLink key="account" to="/account" className="btn compact account-btn" title={dot.label}>
      <span className={dot.className} />
      <span>
        Account<span className="sr-only">. {dot.label}</span>
      </span>
    </NavLink>
  )
}

export function AccountTabIcon() {
  const { user } = useAuth()
  const { syncStatus } = useSync()

  if (!user) {
    return <UserIcon />
  }

  const dot = syncDot(user, syncStatus)

  return (
    <div className="account-icon">
      <UserIcon />
      <span className={`${dot.className} account-dot`} />
      <span className="sr-only">{dot.label}. </span>
    </div>
  )
}
