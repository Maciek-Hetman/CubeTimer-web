import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useApp } from '../../app/AppContext'
import { claimFormerServerData, findFormerServerData } from '../../sync/formerServer'
import { Alert } from '../../ui/Alert'
import { Button } from '../../ui/Button'
import { Panel } from '../../ui/Panel'

/** Offers solves of accounts that were lost with the former server. Renders nothing without any. */
export function FormerServerPanel() {
  const { ownerId, user, requestSync } = useApp()
  const [claiming, setClaiming] = useState(false)
  const [error, setError] = useState('')
  const [restored, setRestored] = useState(0)
  const solves =
    useLiveQuery(async () => {
      try {
        return ownerId ? (await findFormerServerData(ownerId)).solves : 0
      } catch (caught) {
        // This panel is optional: never let it take the account page down.
        console.error('Could not look for solves from the old server', caught)
        return 0
      }
    }, [ownerId]) ?? 0

  async function claim() {
    if (!ownerId) {
      return
    }
    setClaiming(true)
    setError('')
    try {
      setRestored(await claimFormerServerData(ownerId))
      if (user) {
        requestSync()
      }
    } catch (caught) {
      console.error('Could not restore solves from the old server', caught)
      setError('Could not restore these solves. Nothing was changed; try again.')
    } finally {
      setClaiming(false)
    }
  }

  if (solves === 0) {
    return restored > 0 ? (
      <Alert tone="success" role="status">
        {restored === 1 ? '1 solve was restored.' : `${restored} solves were restored.`}
      </Alert>
    ) : null
  }
  return (
    <Panel className="stack">
      <h2>Solves from the old server</h2>
      <p className="muted" style={{ margin: 0 }}>
        {solves === 1 ? '1 solve' : `${solves} solves`} on this device belonged to an account on our old server, which no
        longer exists. Restore {solves === 1 ? 'it' : 'them'} only if that account was yours.
      </p>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div>
        <Button type="button" variant="primary" loading={claiming} onClick={() => void claim()}>
          {user ? 'Add to my account' : 'Restore on this device'}
        </Button>
      </div>
    </Panel>
  )
}
