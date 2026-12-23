import { useSolves } from '../../../contexts/SolvesContext'
import { formatAverage, formatDuration, formatSolveTime } from '../../../domain/stats/formatTime'

const WINDOWS = [5, 12, 25, 50, 100, 250, 500, 1000] as const
type Window = (typeof WINDOWS)[number]

/** Shown even before there are enough solves; longer averages join once they exist. */
const ALWAYS_SHOWN = 100

export function AveragesWidget() {
  const { recentSolves, solveStats } = useSolves()
  const latest = recentSolves[0]
  // Too few solves is not a DNF average.
  const format = (n: Window, key: `ao${Window}` | `bestAo${Window}`) =>
    solveStats.count < n ? '—' : formatAverage(solveStats[key])

  return (
    <table className="data-table">
      <thead>
        <tr>
          <th>
            <span className="sr-only">Average</span>
          </th>
          <th className="num">Current</th>
          <th className="num">Best</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Single</td>
          <td className="num">{latest ? formatSolveTime(latest) : '—'}</td>
          <td className="num best-time">{solveStats.best === null ? '—' : formatDuration(solveStats.best)}</td>
        </tr>
        {WINDOWS.filter((n) => n <= ALWAYS_SHOWN || solveStats.count >= n).map((n) => (
          <tr key={n}>
            <td>Ao{n}</td>
            <td className="num">{format(n, `ao${n}`)}</td>
            <td className="num best-time">{format(n, `bestAo${n}`)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
