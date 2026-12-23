import { useMemo } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useSolves } from '../../../contexts/SolvesContext'
import { effectiveTimeMs } from '../../../domain/models'
import { formatDuration } from '../../../domain/stats/formatTime'
import { chartTooltipProps } from '../../../ui/chartTooltip'
import { scalePx, useUiScale } from '../../../ui/useUiScale'

/** The last 20 times. The only two gridlines are the slowest and the fastest of them. */
export function RecentTimesChart() {
  const { recentSolves } = useSolves()
  const uiScale = useUiScale()
  const data = useMemo(
    () =>
      recentSolves
        .slice(0, 20)
        .toReversed()
        .map((solve, index) => ({
          index: index + 1,
          ms: effectiveTimeMs(solve),
          label: solve.id,
        }))
        .filter((point) => point.ms !== null),
    [recentSolves],
  )

  if (data.length === 0) {
    return <p className="muted widget-empty">No times yet</p>
  }

  const times = data.map((point) => point.ms ?? 0)
  const fastest = Math.min(...times)
  const slowest = Math.max(...times)
  // A single time, or equal ones, would otherwise leave the axis without a height.
  const margin = fastest === slowest ? 500 : 0

  return (
    <div className="widget-chart">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 4, bottom: 8, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="index" hide />
          <YAxis
            orientation="right"
            domain={[fastest - margin, slowest + margin]}
            ticks={fastest === slowest ? [fastest] : [fastest, slowest]}
            interval={0}
            tickFormatter={(value) => formatDuration(Number(value))}
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--text-muted)', fontSize: scalePx(12, uiScale) }}
            width={scalePx(slowest >= 60_000 ? 52 : 40, uiScale)}
          />
          <Tooltip
            {...chartTooltipProps}
            isAnimationActive={false}
            cursor={{ stroke: 'var(--border)' }}
            labelFormatter={() => ''}
            formatter={(value) => formatDuration(Number(value))}
          />
          <Line
            type="linear"
            dataKey="ms"
            name="Time"
            stroke="var(--text)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: scalePx(4, uiScale), fill: 'var(--text)', stroke: 'none' }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
