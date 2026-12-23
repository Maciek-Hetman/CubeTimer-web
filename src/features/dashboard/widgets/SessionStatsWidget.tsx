import { useLiveQuery } from 'dexie-react-hooks'
import { useAuth } from '../../../contexts/AuthContext'
import { useSettings } from '../../../contexts/SettingsContext'
import { useSolves } from '../../../contexts/SolvesContext'
import { computeSolveStats } from '../../../data/repositories/solveStats'
import { formatAverage } from '../../../domain/stats/formatTime'
import { StatGrid } from '../../../ui/StatGrid'

export function SessionStatsWidget() {
  const { ownerId } = useAuth()
  const { settings } = useSettings()
  const { currentSession } = useSolves()
  const sessionStats = useLiveQuery(
    async () =>
      currentSession ? computeSolveStats(ownerId, settings.event, currentSession.id) : null,
    [ownerId, settings.event, currentSession?.id],
  )

  if (!currentSession) {
    return <p className="muted widget-empty">Starts with your next solve</p>
  }

  if (!sessionStats || sessionStats.count === 0) {
    return <p className="muted widget-empty">No solves yet</p>
  }
  return (
    <div className="stack">
      <StatGrid
        size="large"
        columns={3}
        items={[
          ['Solves', String(sessionStats.count)],
          ['Best', formatAverage(sessionStats.best)],
          ['Mean', formatAverage(sessionStats.mean)],
          ['Ao5', sessionStats.count < 5 ? '—' : formatAverage(sessionStats.ao5)],
          ['Ao12', sessionStats.count < 12 ? '—' : formatAverage(sessionStats.ao12)],
          ['Worst', formatAverage(sessionStats.worst)],
        ]}
      />
    </div>
  )
}