import { lazy, Suspense } from 'react'
import { useSolves } from '../../contexts/SolvesContext'
import { TimerPage } from '../timer/TimerPage'
import { AveragesWidget } from './widgets/AveragesWidget'
import { RecentSolvesWidget } from './widgets/RecentSolvesWidget'
import { SessionStatsWidget } from './widgets/SessionStatsWidget'

const RecentTimesChart = lazy(() =>
  import('./widgets/RecentTimesChart').then((m) => ({ default: m.RecentTimesChart })),
)

const ScramblePreviewWidget = lazy(() =>
  import('./widgets/ScramblePreviewWidget').then((m) => ({ default: m.ScramblePreviewWidget })),
)

export function DesktopDashboard() {
  const { currentSession } = useSolves()

  return (
    <div className="desktop-dashboard">
      <aside className="widget-column" aria-label="Recent times, averages and scramble">
        <div className="widget-grid-item">
          <h3>Recent times</h3>
          <Suspense fallback={<div style={{ height: '9rem' }} />}>
            <RecentTimesChart />
          </Suspense>
        </div>
        <div className="widget-grid-item">
          <h3>Averages</h3>
          <AveragesWidget />
        </div>
        <div className="widget-grid-item">
          <h3>Scramble preview</h3>
          <Suspense fallback={<div style={{ height: '13.5rem' }} />}>
            <ScramblePreviewWidget />
          </Suspense>
        </div>
      </aside>
      <section className="desktop-center">
        <TimerPage variant="desktop" />
      </section>
      <aside className="widget-column" aria-label="Session and recent solves">
        <div className="widget-grid-item">
          <h3>{currentSession?.name ? `Session stats — ${currentSession.name}` : 'Session stats'}</h3>
          <SessionStatsWidget />
        </div>
        <div className="widget-grid-item">
          <h3>Recent solves</h3>
          <RecentSolvesWidget />
        </div>
      </aside>
    </div>
  )
}
