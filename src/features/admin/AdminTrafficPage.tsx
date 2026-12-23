import { useMemo } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { EmptyState } from '../../ui/EmptyState'
import { Panel } from '../../ui/Panel'
import { scalePx, useUiScale } from '../../ui/useUiScale'
import type { AdminContextType } from './AdminLayout'

const chartTooltipStyle = {
  background: 'var(--surface)',
  border: '1px solid var(--border-strong)',
  borderRadius: 'var(--radius-sm)',
}
// Series colours can be too faint to read as text, so tooltip and legend text stays ink.
const chartTooltipItemStyle = { color: 'var(--text)' }
const barCursor = { fill: 'var(--surface-muted)' }
const legendText = (value: unknown) => <span style={{ color: 'var(--text)' }}>{String(value)}</span>

const REQUEST_TYPE_LABELS: Record<string, string> = {
  auth: 'Auth',
  account: 'Account',
  sync: 'Sync',
  snapshot: 'Snapshot',
  sessions: 'Sessions',
  stats: 'Stats',
  other: 'Other',
}

export function AdminTrafficPage() {
  const { requests, requestTypes, loading } = useOutletContext<AdminContextType>()
  const uiScale = useUiScale()

  const chartData = useMemo(() => {
    if (!requests || !requests.points) return []
    return requests.points.map(point => {
      const minutesInBucket = requests.interval === 'day' ? 24 * 60 : 60
      const throughputRpm = point.request_count / minutesInBucket
      
      const successRate = point.request_count > 0 ? (point.status_2xx / point.request_count) * 100 : 0
      const errorRate = point.request_count > 0 ? ((point.status_4xx + point.status_5xx) / point.request_count) * 100 : 0
      
      return {
        ...point,
        throughput_rpm: throughputRpm,
        success_rate: successRate,
        error_rate: errorRate
      }
    })
  }, [requests])

  const typeData = useMemo(() => {
    if (!requestTypes || !requestTypes.types) return []
    return [...requestTypes.types]
      .sort((a, b) => b.request_count - a.request_count)
      .map(entry => ({
        ...entry,
        label: REQUEST_TYPE_LABELS[entry.type] ?? entry.type,
      }))
  }, [requestTypes])

  const typeTotal = useMemo(
    () => typeData.reduce((sum, entry) => sum + entry.request_count, 0),
    [typeData],
  )

  if (loading && (!requests || chartData.length === 0)) {
    return (
      <Panel className="stack" role="status">
        <p className="muted" style={{ margin: 0 }}>
          Loading traffic data…
        </p>
      </Panel>
    )
  }

  if (!requests) return null

  return (
    <Panel className="stack">
      <h2>Requests</h2>
      {chartData.length === 0 ? (
        <EmptyState title="No request data" description="There are no requests in this range." />
      ) : (
        <div className="admin-charts">
          <div className="admin-chart">
            <h3>Request types</h3>
            {typeData.length === 0 ? (
              <EmptyState title="No request type data" description="There are no requests in this range." />
            ) : (
              <>
                <div className="admin-chart-canvas">
                  <ResponsiveContainer>
                    <BarChart data={typeData} layout="vertical" margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis type="number" stroke="var(--text-muted)" allowDecimals={false} />
                      <YAxis type="category" dataKey="label" width={scalePx(84, uiScale)} stroke="var(--text-muted)" />
                      <Tooltip
                        contentStyle={chartTooltipStyle}
                        itemStyle={chartTooltipItemStyle}
                        cursor={barCursor}
                        formatter={(value) => [`${Number(value).toLocaleString()} requests`, undefined]}
                      />
                      <Bar dataKey="request_count" name="Requests" fill="var(--text)" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="admin-table-wrap">
                  <table className="data-table admin-table">
                    <thead>
                      <tr>
                        <th>Type</th>
                        <th className="num">Requests</th>
                        <th className="num">Share</th>
                      </tr>
                    </thead>
                    <tbody>
                      {typeData.map(entry => (
                        <tr key={entry.type}>
                          <td>{entry.label}</td>
                          <td className="num">{entry.request_count.toLocaleString()}</td>
                          <td className="num">
                            {typeTotal > 0 ? `${((entry.request_count / typeTotal) * 100).toFixed(1)}%` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="muted" style={{ marginTop: 'var(--space-2)', marginBottom: 0, fontSize: 'var(--text-sm)' }}>
                    "Other" covers unmatched and unknown routes, such as 404s, as well as the API version endpoint
                    ({'/v1'}). Health checks and admin stats requests are not recorded at all.
                  </p>
                </div>
              </>
            )}
          </div>
          <div className="admin-chart">
            <h3>Volume and status</h3>
            <div className="admin-chart-canvas">
              <ResponsiveContainer>
                <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="bucket" tickFormatter={formatBucket} stroke="var(--text-muted)" minTickGap={24} />
                  <YAxis width={scalePx(40, uiScale)} stroke="var(--text-muted)" allowDecimals={false} />
                  <Tooltip
                    contentStyle={chartTooltipStyle}
                    itemStyle={chartTooltipItemStyle}
                    cursor={barCursor}
                    labelFormatter={formatBucket}
                  />
                  <Legend formatter={legendText} />
                  <Bar dataKey="status_2xx" name="2xx" stackId="status" fill="var(--chart-time)" />
                  <Bar dataKey="status_3xx" name="3xx" stackId="status" fill="var(--text-muted)" />
                  <Bar dataKey="status_4xx" name="4xx" stackId="status" fill="var(--text)" />
                  <Bar dataKey="status_5xx" name="5xx" stackId="status" fill="var(--danger)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="admin-chart">
            <h3>Throughput</h3>
            <div className="admin-chart-canvas">
              <ResponsiveContainer>
                <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="bucket" tickFormatter={formatBucket} stroke="var(--text-muted)" minTickGap={24} />
                  <YAxis width={scalePx(48, uiScale)} stroke="var(--text-muted)" tickFormatter={(value: number) => `${value.toFixed(1)}`} />
                  <Tooltip
                    contentStyle={chartTooltipStyle}
                    itemStyle={chartTooltipItemStyle}
                    labelFormatter={formatBucket}
                    formatter={(value) => [`${Number(value).toFixed(2)} RPM`, undefined]}
                  />
                  <Legend formatter={legendText} iconType="plainline" />
                  <Line
                    type="monotone"
                    dataKey="throughput_rpm"
                    name="Requests / min"
                    stroke="var(--text)"
                    dot={false}
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="admin-chart">
            <h3>Success & Error Rates</h3>
            <div className="admin-chart-canvas">
              <ResponsiveContainer>
                <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="bucket" tickFormatter={formatBucket} stroke="var(--text-muted)" minTickGap={24} />
                  <YAxis width={scalePx(48, uiScale)} stroke="var(--text-muted)" domain={[0, 100]} tickFormatter={(value: number) => `${Math.round(value)}%`} />
                  <Tooltip
                    contentStyle={chartTooltipStyle}
                    itemStyle={chartTooltipItemStyle}
                    labelFormatter={formatBucket}
                    formatter={(value) => [`${Number(value).toFixed(2)}%`, undefined]}
                  />
                  <Legend formatter={legendText} iconType="plainline" />
                  <Line
                    type="monotone"
                    dataKey="success_rate"
                    name="Success Rate"
                    stroke="var(--text)"
                    dot={false}
                    strokeWidth={2}
                  />
                  <Line
                    type="monotone"
                    dataKey="error_rate"
                    name="Error Rate"
                    stroke="var(--danger)"
                    dot={false}
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="admin-chart">
            <h3>Latency</h3>
            <div className="admin-chart-canvas">
              <ResponsiveContainer>
                <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="bucket" tickFormatter={formatBucket} stroke="var(--text-muted)" minTickGap={24} />
                  <YAxis width={scalePx(48, uiScale)} stroke="var(--text-muted)" tickFormatter={(value: number) => `${Math.round(value)}`} />
                  <Tooltip
                    contentStyle={chartTooltipStyle}
                    itemStyle={chartTooltipItemStyle}
                    labelFormatter={formatBucket}
                    formatter={(value) => [`${Number(value).toFixed(1)} ms`, undefined]}
                  />
                  <Legend formatter={legendText} iconType="plainline" />
                  <Line
                    type="monotone"
                    dataKey="average_duration_ms"
                    name="Average ms"
                    stroke="var(--text)"
                    dot={false}
                    strokeWidth={2}
                  />
                  <Line
                    type="monotone"
                    dataKey="max_duration_ms"
                    name="Max ms"
                    stroke="var(--text-muted)"
                    strokeDasharray="6 4"
                    dot={false}
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </Panel>
  )
}

function formatBucket(value: unknown) {
  if (typeof value !== 'string') {
    return String(value ?? '')
  }
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) {
    return value
  }
  return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
