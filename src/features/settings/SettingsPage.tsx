import { useEffect, useId, type CSSProperties } from 'react'
import { useApp } from '../../app/AppContext'
import type { AppSettings, ExternalTimerConnection, TimerControls, TimerDisplayMode } from '../../domain/models'
import { Button } from '../../ui/Button'
import { Field } from '../../ui/Field'
import { Select } from '../../ui/Select'
import { PageHeader } from '../../ui/PageHeader'
import { Panel } from '../../ui/Panel'
import { Switch } from '../../ui/Switch'
import { WiredTimerSettings } from './WiredTimerSettings'

const THEMES: readonly { value: AppSettings['theme']; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

const rangeFill = (value: number, min: number, max: number): CSSProperties =>
  ({ '--fill': `${((value - min) / (max - min)) * 100}%` }) as CSSProperties

export function SettingsPage() {
  const { settings, updateSettings } = useApp()
  const themeLabelId = useId()

  // The router doesn't scroll to a hash itself, so links such as /settings#timer do it here.
  useEffect(() => {
    const target = document.getElementById(window.location.hash.replace(/^#/, ''))
    if (target) {
      requestAnimationFrame(() => {
        target.scrollIntoView({ behavior: 'smooth' })
      })
    }
  }, [])

  return (
    <div className="stack narrow-page">
      <PageHeader title="Settings" />

      <Panel id="timer" className="stack settings-section">
        <h2>Timer</h2>
        <Field label="Timing device">
          <Select
            value={settings.timingDevice === 'external_timer' ? settings.externalTimer : 'keyboard'}
            onChange={(val) =>
              void updateSettings(
                val === 'keyboard'
                  ? { timingDevice: 'keyboard' }
                  : { timingDevice: 'external_timer', externalTimer: val as ExternalTimerConnection },
              )
            }
            options={[
              { value: 'keyboard', label: 'Keyboard or touch' },
              { value: 'bluetooth', label: 'Bluetooth timer' },
              { value: 'wired', label: 'Wired timer' },
            ]}
          />
        </Field>
        {settings.timingDevice === 'external_timer' && settings.externalTimer === 'wired' ? (
          <WiredTimerSettings />
        ) : null}
        {settings.timingDevice !== 'external_timer' ? (
          <>
            <Field label="Start and stop with">
              <Select
                value={settings.timerControls}
                onChange={(val) => void updateSettings({ timerControls: val as TimerControls })}
                options={[
                  { value: 'space', label: 'Spacebar only' },
                  { value: 'keys', label: 'Any key' },
                  { value: 'keys_and_pointer', label: 'Any key, touch and mouse' },
                ]}
              />
            </Field>
            <Field label={`Hold delay (${settings.timerStartDelayMs} ms)`}>
              <input
                type="range"
                min={0}
                max={1000}
                step={50}
                value={settings.timerStartDelayMs}
                style={rangeFill(settings.timerStartDelayMs, 0, 1000)}
                onChange={(event) => void updateSettings({ timerStartDelayMs: Number(event.target.value) })}
              />
            </Field>
            <Switch
              label="Inspection"
              description="15 seconds before each solve. Starting late adds +2, or DNF after 17 seconds"
              checked={settings.inspection}
              onChange={(checked) => void updateSettings({ inspection: checked })}
            />
          </>
        ) : null}
        <Field label="Timer display during solve">
          <Select
            value={settings.timerDisplayMode ?? 'show'}
            onChange={(val) => void updateSettings({ timerDisplayMode: val as TimerDisplayMode })}
            options={[
              { value: 'show', label: 'Show full time' },
              { value: 'hide_decimals', label: 'Hide decimals' },
              { value: 'hide', label: 'Hide completely' },
            ]}
          />
        </Field>
        <Switch
          label="Show timer hints"
          checked={settings.showTimerHints ?? true}
          onChange={(checked) => void updateSettings({ showTimerHints: checked })}
        />
        <Switch
          label="Focus mode"
          description="Hide the scramble, event and timing-device pickers, stats and widgets while solving"
          checked={settings.focusMode}
          onChange={(checked) => void updateSettings({ focusMode: checked })}
        />
        <Switch
          label="Show widgets"
          description="Desktop only"
          checked={settings.enableWidgets ?? true}
          onChange={(checked) => void updateSettings({ enableWidgets: checked })}
        />
      </Panel>

      <Panel id="sessions" className="stack settings-section">
        <h2>Sessions</h2>
        <Field label={`Inactivity gap (${settings.inactivityGapMinutes} min)`}>
          <input
            type="range"
            min={5}
            max={240}
            step={5}
            value={settings.inactivityGapMinutes}
            style={rangeFill(settings.inactivityGapMinutes, 5, 240)}
            onChange={(event) => void updateSettings({ inactivityGapMinutes: Number(event.target.value) })}
          />
        </Field>
      </Panel>

      <Panel id="appearance" className="stack settings-section">
        <h2>Appearance</h2>
        <div className="field">
          <span id={themeLabelId}>Theme</span>
          <div className="segmented" role="group" aria-labelledby={themeLabelId}>
            {THEMES.map((theme) => (
              <Button
                key={theme.value}
                type="button"
                aria-pressed={settings.theme === theme.value}
                onClick={() => void updateSettings({ theme: theme.value })}
              >
                {theme.label}
              </Button>
            ))}
          </div>
        </div>
      </Panel>
    </div>
  )
}
