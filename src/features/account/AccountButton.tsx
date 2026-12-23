import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useSync } from '../../contexts/SyncContext'
import type { SyncStatus } from '../../sync/syncEngine'
import { UserIcon } from '../../ui/NavIcons'
import { SYNC_LABELS, syncTone } from '../sync/syncStatus'

/** The dot's meaning in words. */
function syncLabel(user: { email_verified: boolean }, status: SyncStatus): string {
  return user.email_verified ? (SYNC_LABELS[status] ?? status) : 'Verify email to sync'
}

export function AccountButton() {
  const { user } = useAuth()
  const { syncStatus } = useSync()
  const navigate = useNavigate()

  if (!user) {
    return (
      <Link to="/login" className="btn compact">
        Sign in
      </Link>
    )
  }

  const tone = syncTone(syncStatus)
  const label = `Account. ${syncLabel(user, syncStatus)}`

  return (
    <button
      type="button"
      className="btn ghost icon account-icon"
      onClick={() => navigate('/account')}
      title={label}
      aria-label={label}
    >
      <UserIcon />
      <span className={`sync-dot account-dot ${tone}`} />
    </button>
  )
}

export function AccountTabIcon() {
  const { user } = useAuth()
  const { syncStatus } = useSync()
  
  if (!user) {
    return <UserIcon />
  }

  const tone = syncTone(syncStatus)

  return (
    <div className="account-icon">
      <UserIcon />
      <span className={`sync-dot account-dot ${tone}`} />
      <span className="sr-only">{syncLabel(user, syncStatus)}. </span>
    </div>
  )
}
