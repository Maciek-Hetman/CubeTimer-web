import type { CSSProperties } from 'react'

/** Shared look of every chart's tooltip: a small raised surface, like a dialog. */
export const chartTooltipProps: {
  contentStyle: CSSProperties
  itemStyle: CSSProperties
  labelStyle: CSSProperties
} = {
  contentStyle: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius-sm)',
    boxShadow: 'var(--overlay-shadow)',
    color: 'var(--text)',
  },
  // Series colours can be too faint to read as text, so tooltip text stays ink.
  itemStyle: { color: 'var(--text)' },
  labelStyle: { color: 'var(--text-muted)', fontWeight: 600 },
}
