import { useMemo } from 'react'
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useSolves } from '../../../contexts/SolvesContext'
import { effectiveTimeMs } from '../../../domain/models'
import { formatDuration } from '../../../domain/stats/formatTime'

export function RecentTimesChart() {
  const { recentSolves } = useSolves()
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

  return (
    <div style={{ width: '100%', height: '9rem' }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 0, bottom: 8, left: 0 }}>
          <XAxis dataKey="index" hide />
          <YAxis
            hide
            domain={[
              (dataMin: number) => dataMin - 500,
              (dataMax: number) => dataMax + 500,
            ]}
          />
          <Tooltip
            isAnimationActive={false}
            cursor={{ stroke: 'var(--border)' }}
            contentStyle={{
              background: 'var(--surface)',
              border: '1px solid var(--border-strong)',
              borderRadius: 'var(--radius-sm)',
              color: 'var(--text)',
            }}
            itemStyle={{ color: 'var(--text)' }}
            labelStyle={{ color: 'var(--text-muted)' }}
            formatter={(value) => formatDuration(Number(value))}
          />
          <Line
            type="linear"
            dataKey="ms"
            name="Time"
            stroke="var(--text)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 3, fill: 'var(--text)', stroke: 'none' }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
