import { useMemo } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useSolves } from '../../../contexts/SolvesContext'
import { effectiveTimeMs } from '../../../domain/models'
import { averageFromValues } from '../../../domain/stats/averages'
import { formatAverage } from '../../../domain/stats/formatTime'
import { chartTooltipProps } from '../../../ui/chartTooltip'
import { scalePx, useUiScale } from '../../../ui/useUiScale'

const SHOWN = 20

/** The Ao5 after each of the last solves. The only two gridlines are the slowest and the fastest of them. */
export function RecentAo5Chart() {
  const { recentSolves } = useSolves()
  const uiScale = useUiScale()
  const data = useMemo(() => {
    const times = recentSolves.map(effectiveTimeMs)
    return times
      .slice(0, SHOWN)
      .map((_, index) => ({
        index: -index,
        // A window cut short by the end of the recent solves has no average.
        ms: index + 5 > times.length ? null : averageFromValues(times.slice(index, index + 5), 5),
      }))
      .toReversed()
      .filter((point): point is { index: number; ms: number } => point.ms !== null)
  }, [recentSolves])

  if (data.length === 0) {
    return <p className="muted widget-empty">{recentSolves.length < 5 ? 'Starts after 5 solves' : 'Only DNF averages in the last solves'}</p>
  }

  const averages = data.map((point) => point.ms)
  const fastest = Math.min(...averages)
  const slowest = Math.max(...averages)
  // A single average, or equal ones, would otherwise leave the axis without a height.
  const margin = fastest === slowest ? 500 : 0

  return (
    <div
      className="widget-chart"
      role="img"
      aria-label={`${data.length} Ao5 ${data.length === 1 ? 'average' : 'averages'} from the recent solves, from ${formatAverage(fastest)} to ${formatAverage(slowest)}. DNF averages are left out.`}
    >
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 4, bottom: 8, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="index" hide />
          <YAxis
            orientation="right"
            domain={[fastest - margin, slowest + margin]}
            ticks={fastest === slowest ? [fastest] : [fastest, slowest]}
            interval={0}
            tickFormatter={(value) => formatAverage(Number(value))}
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
            formatter={(value) => formatAverage(Number(value))}
          />
          <Line
            type="linear"
            dataKey="ms"
            name="Ao5"
            stroke="var(--text)"
            strokeWidth={2}
            dot={data.length === 1 ? { r: scalePx(3, uiScale), fill: 'var(--text)', stroke: 'none' } : false}
            activeDot={{ r: scalePx(4, uiScale), fill: 'var(--text)', stroke: 'none' }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
