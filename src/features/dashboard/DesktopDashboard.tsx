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
      <aside className="widget-column" aria-label="Averages, recent times and scramble">
        <div className="widget-grid-item">
          <h3>Averages</h3>
          <AveragesWidget />
        </div>
        <div className="widget-grid-item fill">
          <h3>Recent times</h3>
          <Suspense fallback={<div className="widget-chart" />}>
            <RecentTimesChart />
          </Suspense>
        </div>
        <div className="widget-grid-item fill">
          <h3>Scramble</h3>
          <Suspense fallback={<div className="widget-scramble" />}>
            <ScramblePreviewWidget />
          </Suspense>
        </div>
      </aside>
      <section className="desktop-center">
        <TimerPage variant="desktop" />
      </section>
      <aside className="widget-column" aria-label="Session and recent solves">
        <div className="widget-grid-item">
          <h3>{currentSession?.name || 'Session'}</h3>
          <SessionStatsWidget />
        </div>
        <div className="widget-grid-item fill">
          <h3>Recent solves</h3>
          <RecentSolvesWidget />
        </div>
      </aside>
    </div>
  )
}
