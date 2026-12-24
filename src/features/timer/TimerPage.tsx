import confetti from 'canvas-confetti'
import React, { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSettings } from '../../contexts/SettingsContext'
import { useBluetoothTimer } from '../../contexts/BluetoothTimerContext'
import { useWiredTimer } from '../../contexts/WiredTimerContext'
import { useSolves } from '../../contexts/SolvesContext'
import { useScramble } from '../../contexts/ScrambleContext'
import {
  EVENTS,
  effectiveTimeMs,
  eventLabel,
  type AppSettings,
  type CubeEvent,
  type ExternalTimerConnection,
  type Penalty,
  type Solve,
  type TimerControls,
  type TimerDisplayMode,
} from '../../domain/models'
import { averageFromValues } from '../../domain/stats/averages'
import { formatAverage, formatDuration, formatSolveTime } from '../../domain/stats/formatTime'
import { Button } from '../../ui/Button'
import { CloseIcon, RefreshIcon } from '../../ui/NavIcons'
import { Toast } from '../../ui/StatGrid'
import { Select } from '../../ui/Select'
import {
  createTimerEngine,
  inspectionPenalty,
  isTimerBusy,
  IDLE_TIMER,
  INSPECTION_DNF_MS,
  INSPECTION_MS,
  type TimerSnapshot,
  type TimerEngine,
} from './timerMachine'
import { BluetoothTimerControls } from './BluetoothTimerControls'
import { WiredTimerControls } from './WiredTimerControls'
import { appUpdater } from '../../app/appUpdate'

function isFormTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

// canvas-confetti only takes hex colours, so these repeat --text, --text-muted and --border-field.
function confettiColors(theme: AppSettings['theme']): string[] {
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  return dark ? ['#f2f2f2', '#a6a6a6', '#757575'] : ['#111111', '#5a5a5a', '#8a8a8a']
}

// Keys that never drive the timer: modifiers, and keys the browser needs (focus, Esc, F5, …).
const SYSTEM_KEYS = new Set([
  'Alt',
  'AltGraph',
  'CapsLock',
  'ContextMenu',
  'Control',
  'Escape',
  'Fn',
  'Meta',
  'NumLock',
  'OS',
  'ScrollLock',
  'Shift',
  'Tab',
])

// Multimedia keys (play/pause, volume, track skip, browser/launch buttons) belong to the OS, not the timer.
const MULTIMEDIA_KEY = /^(Media|Audio|Volume|Browser|Launch)/

function isSystemKey(event: KeyboardEvent): boolean {
  return (
    SYSTEM_KEYS.has(event.key) ||
    MULTIMEDIA_KEY.test(event.key) ||
    /^F\d{1,2}$/.test(event.key) ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  )
}

function startHint(controls: TimerControls, variant: 'mobile' | 'desktop'): string {
  if (controls === 'space') {
    return 'Hold Space to start'
  }
  return controls === 'keys' || variant === 'desktop' ? 'Hold any key to start' : 'Hold any key or tap and hold to start'
}

function pressHint(controls: TimerControls, variant: 'mobile' | 'desktop', action: 'inspect' | 'stop'): string {
  if (controls === 'space') {
    return `Press Space to ${action}`
  }
  return controls === 'keys' || variant === 'desktop' ? `Press any key to ${action}` : `Tap or press any key to ${action}`
}

/** What the timer shows after this much inspection: whole seconds left, then the penalty for starting now. */
function inspectionLabel(inspectedMs: number): string {
  const penalty = inspectionPenalty(inspectedMs)
  if (penalty !== 'none') {
    return penalty === 'dnf' ? 'DNF' : '+2'
  }
  return String(Math.ceil((INSPECTION_MS - Math.max(0, inspectedMs)) / 1000))
}

/** Spoken to screen readers, at the moments a WCA judge calls out and when the penalty changes. */
const INSPECTION_CALLS: readonly [atMs: number, message: string][] = [
  [8_000, '8 seconds'],
  [12_000, '12 seconds'],
  [INSPECTION_MS, 'Plus 2'],
  [INSPECTION_DNF_MS, 'DNF'],
]

function getEventTimestamp(event?: { timeStamp?: number }): number {
  if (event && typeof event.timeStamp === 'number' && event.timeStamp > 0 && event.timeStamp < 1_000_000_000) {
    return event.timeStamp
  }
  return performance.now()
}

interface TimerDisplayProps {
  engine: TimerEngine
  phase: TimerSnapshot['phase']
  finishedMs: number | null
  inspectionStartedAt: number | null
  colorClass: string
  hint: string
  showHints: boolean
  variant: 'mobile' | 'desktop'
  timerDisplayMode?: TimerDisplayMode
  timerStartDelayMs: number
  onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => void
  onPointerUp: (event: React.PointerEvent<HTMLButtonElement>) => void
  onPointerCancel: () => void
  onLostPointerCapture: () => void
  onReady: (snapshot: TimerSnapshot) => void
}

const TimerDisplay = React.memo(function TimerDisplay({
  engine,
  phase,
  finishedMs,
  inspectionStartedAt,
  colorClass,
  hint,
  showHints,
  variant,
  timerDisplayMode,
  timerStartDelayMs,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onLostPointerCapture,
  onReady,
}: TimerDisplayProps) {
  const [elapsedMs, setElapsedMs] = useState(0)
  const [inspectionText, setInspectionText] = useState(() => inspectionLabel(0))

  useEffect(() => {
    if (inspectionStartedAt === null) {
      return
    }
    let frame = 0
    const loop = () => {
      setInspectionText(inspectionLabel(performance.now() - inspectionStartedAt))
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(frame)
      setInspectionText(inspectionLabel(0))
    }
  }, [inspectionStartedAt])

  useEffect(() => {
    if (phase !== 'running') {
      return
    }
    let frame = 0
    const loop = (now: number) => {
      const snap = engine.tick(now)
      setElapsedMs(snap.elapsedMs)
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [engine, phase])

  useEffect(() => {
    if (phase !== 'holding') {
      return
    }
    let frame = 0
    const loop = () => {
      const snap = engine.tick(performance.now())
      if (snap.phase === 'ready') {
        onReady(snap)
        return
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [engine, onReady, phase])

  const timeMs =
    phase === 'running'
      ? elapsedMs
      : phase === 'finished'
        ? (finishedMs ?? 0)
        : 0

  return (
    <button
      type="button"
      className={`timer-display ${colorClass}`}
      aria-label="Timer"
      aria-describedby={showHints ? `timer-hint-${variant}` : undefined}
      style={{
        flex: 1,
        width: '100%',
        border: 0,
        background: 'transparent',
        minHeight: variant === 'desktop' ? 380 : 240,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        paddingBottom: '8vh',
      }}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onLostPointerCapture={onLostPointerCapture}
      onContextMenu={(event) => event.preventDefault()}
    >
      {inspectionStartedAt !== null ? (
        <span>{inspectionText}</span>
      ) : (
        <TimeDigits
          ms={timeMs}
          mode={timerDisplayMode ?? 'show'}
          isRunning={phase === 'running'}
        />
      )}
      {showHints ? (
        <div id={`timer-hint-${variant}`} className="timer-hint">
          {hint}
        </div>
      ) : null}
      {phase === 'holding' ? (
        <div className="progress" aria-hidden="true">
          <span style={{ animation: `fill-progress ${timerStartDelayMs}ms linear forwards` }} />
        </div>
      ) : null}
    </button>
  )
})

export function TimerPage({ variant = 'mobile' }: { variant?: 'mobile' | 'desktop' }) {
  const { settings, setEvent, updateSettings } = useSettings()
  const { recentSolves, solveStats, saveSolve } = useSolves()
  const { scramble, scrambleState, loadScramble } = useScramble()
  const bluetoothTimer = useBluetoothTimer()
  const wiredTimer = useWiredTimer()
  const useExternalTimer = settings.timingDevice === 'external_timer'
  const externalConnection = settings.externalTimer
  const externalTimer = externalConnection === 'wired' ? wiredTimer : bluetoothTimer
  const subscribeToExternalTimer = externalTimer.subscribe
  const controls = settings.timerControls
  const pointerEnabled = controls === 'keys_and_pointer'

  const [engine] = useState(() => createTimerEngine())

  // Input settings apply in the same commit as the hint that describes them. A passive effect
  // lags the render, so a key pressed in between would be judged by the old controls and delay.
  useLayoutEffect(() => {
    engine.setHoldDelay?.(settings.timerStartDelayMs)
    engine.setInspection(settings.inspection)
  }, [engine, settings.inspection, settings.timerStartDelayMs])

  const [snapshot, setSnapshot] = useState<TimerSnapshot>(IDLE_TIMER)
  const [notice, setNotice] = useState('')
  const [runningSeconds, setRunningSeconds] = useState(0)
  const [inspectionCall, setInspectionCall] = useState('')
  const autoSavedRef = useRef(false)
  const activeKeyRef = useRef<string | null>(null)
  const activePointerRef = useRef<number | null>(null)
  const isSolvingOrPreparing = isTimerBusy(snapshot.phase)

  // Never reload onto a new version in the middle of a solve. The save takes over with its own hold in the same
  // commit's effects (a released hold settles on a microtask), so there is no gap between finish and save.
  useEffect(() => (isSolvingOrPreparing ? appUpdater.hold() : undefined), [isSolvingOrPreparing])

  const finish = useCallback(
    async (durationMs: number, penalty: Penalty) => {
      const prevSingle = solveStats.best
      const prevAo5 = solveStats.bestAo5
      const prevAo12 = solveStats.bestAo12
      const prevAo25 = solveStats.bestAo25

      const savedSolve = await saveSolve({
        durationMs,
        penalty,
        scramble: scramble || '—',
        timingDevice: useExternalTimer ? 'external_timer' : 'keyboard',
      })

      const newSingle = bestWithNew(prevSingle, savedSolve)
      const currentAo5 = bestWindowWithNew(prevAo5, recentSolves, savedSolve, 5)
      const currentAo12 = bestWindowWithNew(prevAo12, recentSolves, savedSolve, 12)
      const currentAo25 = bestWindowWithNew(prevAo25, recentSolves, savedSolve, 25)

      const broken: string[] = []
      if (prevSingle !== null && newSingle !== null && newSingle < prevSingle) {
        broken.push(`Single: ${formatDuration(newSingle)}`)
      }
      if (prevAo5 !== null && currentAo5 !== null && currentAo5 < prevAo5) {
        broken.push(`Ao5: ${formatAverage(currentAo5)}`)
      }
      if (prevAo12 !== null && currentAo12 !== null && currentAo12 < prevAo12) {
        broken.push(`Ao12: ${formatAverage(currentAo12)}`)
      }
      if (prevAo25 !== null && currentAo25 !== null && currentAo25 < prevAo25) {
        broken.push(`Ao25: ${formatAverage(currentAo25)}`)
      }

      if (broken.length > 0) {
        confetti({
          particleCount: 120,
          spread: 70,
          origin: { y: 0.6 },
          colors: confettiColors(settings.theme),
        })
        setNotice(`New PB! ${broken.join(' & ')}`)
      } else {
        setNotice(`Saved ${formatSolveTime(savedSolve)}`)
      }

      await loadScramble()
    },
    [loadScramble, recentSolves, saveSolve, scramble, settings.theme, solveStats, useExternalTimer],
  )

  useEffect(() => {
    if (snapshot.phase !== 'finished' || snapshot.finishedMs === null) {
      autoSavedRef.current = false
      return
    }
    if (autoSavedRef.current) {
      return
    }
    autoSavedRef.current = true
    const duration = snapshot.finishedMs
    const releaseUpdate = appUpdater.hold()
    void finish(duration, snapshot.penalty)
      .catch(() => {
        setNotice('Could not save solve')
      })
      .finally(releaseUpdate)
  }, [finish, snapshot.finishedMs, snapshot.penalty, snapshot.phase])

  useEffect(() => {
    if (!notice) {
      return
    }
    const timer = window.setTimeout(() => setNotice(''), 1800)
    return () => window.clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    if (snapshot.phase !== 'running') {
      return
    }
    const timer = window.setInterval(() => {
      setRunningSeconds((prev) => prev + 1)
    }, 1000)
    return () => {
      window.clearInterval(timer)
      setRunningSeconds(0)
    }
  }, [snapshot.phase])

  useEffect(() => {
    const startedAt = snapshot.inspectionStartedAt
    if (startedAt === null) {
      return
    }
    const timers = INSPECTION_CALLS.map(([atMs, message]) =>
      window.setTimeout(() => setInspectionCall(message), startedAt + atMs - performance.now()),
    )
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
      setInspectionCall('')
    }
  }, [snapshot.inspectionStartedAt])

  const liveMessage = useMemo(() => {
    if (useExternalTimer && snapshot.phase === 'idle') {
      const wired = externalConnection === 'wired'
      if (externalTimer.status === 'connected') {
        return `Timer ready. Start the solve on your ${wired ? 'wired' : 'Bluetooth'} timer.`
      }
      if (externalTimer.status === 'listening') {
        return 'No signal from the wired timer. Turn it on and check the cable.'
      }
      return wired ? 'Wired timer not connected.' : 'Bluetooth timer not connected.'
    }
    if (snapshot.phase === 'idle') {
      return `Timer ready. ${settings.inspection ? pressHint(controls, variant, 'inspect') : startHint(controls, variant)}.`
    }
    if (snapshot.phase === 'inspecting') {
      return inspectionCall || `Inspection started. ${startHint(controls, variant)}.`
    }
    if (snapshot.phase === 'holding') {
      return 'Holding to start'
    }
    if (snapshot.phase === 'ready') {
      return 'Ready. Release to start.'
    }
    if (snapshot.phase === 'finished') {
      return `Saved ${formatSolveTime({ durationMs: snapshot.finishedMs ?? 0, penalty: snapshot.penalty })}`
    }
    if (snapshot.phase === 'running') {
      return `Running ${formatDuration(runningSeconds * 1000)}`
    }
    return 'Timer ready'
  }, [
    snapshot.phase,
    snapshot.finishedMs,
    snapshot.penalty,
    variant,
    runningSeconds,
    inspectionCall,
    settings.inspection,
    useExternalTimer,
    externalConnection,
    externalTimer.status,
    controls,
  ])

  useEffect(() => {
    if (!useExternalTimer) {
      return
    }
    return subscribeToExternalTimer((event) => {
      switch (event.state) {
        case 'ready':
          setSnapshot((prev) => (prev.phase === 'running' ? prev : { ...IDLE_TIMER, phase: 'ready', holdProgress: 1 }))
          return
        case 'running':
          // Wired timers are noticed a little after they start; count from their own reading.
          setSnapshot(engine.start(Math.max(0, performance.now() - (event.elapsedMs ?? 0))))
          return
        case 'stopped':
          setSnapshot(engine.complete(event.timeMs))
          return
        case 'disconnected':
          if (engine.getSnapshot().phase === 'running') {
            engine.reset()
          }
          setSnapshot(engine.getSnapshot())
          return
        default:
          if (event.state === 'idle' && engine.getSnapshot().phase === 'running') {
            // Reset mid-solve: no final time is coming, so drop the solve.
            setSnapshot(engine.reset())
            return
          }
          // Hands lifted early or timer reset: drop the "ready" state but keep the last time.
          setSnapshot((prev) => (prev.phase === 'ready' ? engine.getSnapshot() : prev))
      }
    })
  }, [subscribeToExternalTimer, engine, useExternalTimer])

  // A layout effect for the same reason as the hold delay: swap listeners in the hint's commit.
  useLayoutEffect(() => {
    if (useExternalTimer) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') {
        // Tabbing to the timer is keyboard navigation: bring its focus ring back.
        document.body.classList.remove('timer-keys')
      }
      if (isFormTarget(event.target)) {
        return
      }
      // Escape is a system key, so handle it before that guard (but not from form controls).
      if (event.key === 'Escape' && engine.getSnapshot().inspectionStartedAt !== null) {
        setSnapshot(engine.reset())
        return
      }
      if (isSystemKey(event)) {
        return
      }
      if (controls === 'space' && event.code !== 'Space') {
        return
      }
      // Browsers treat keys pressed on a focused button as keyboard focus and draw a ring around the timer.
      document.body.classList.add('timer-keys')
      event.preventDefault()
      if (event.repeat) {
        return
      }
      if (activeKeyRef.current !== null) {
        return
      }
      activeKeyRef.current = event.code
      const now = getEventTimestamp(event)
      setSnapshot(engine.press(now))
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (isFormTarget(event.target) || activeKeyRef.current !== event.code) {
        return
      }
      activeKeyRef.current = null
      event.preventDefault()
      const now = getEventTimestamp(event)
      const next = isSystemKey(event)
        ? engine.cancel()
        : engine.release(now)
      setSnapshot(next)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      document.body.classList.remove('timer-keys')
    }
  }, [engine, controls, useExternalTimer])

  const ao5 = useMemo(() => solveStats.ao5, [solveStats])
  const ao12 = useMemo(() => solveStats.ao12, [solveStats])
  const recent = recentSolves.slice(0, 5)
  const showHints = settings.showTimerHints ?? true
  const isInspecting = snapshot.inspectionStartedAt !== null
  // Inspection keeps the toolbar, which has the button to cancel it.
  const isFocused = settings.focusMode && isSolvingOrPreparing && snapshot.phase !== 'inspecting'

  // On the body so the dashboard's widget columns, outside this page, fade out too.
  useEffect(() => {
    document.body.classList.toggle('focus-mode', isFocused)
    // Don't strand focus on a control that is about to become visibility:hidden.
    const active = document.activeElement
    if (isFocused && active instanceof HTMLElement && active.closest('.focus-hide, .widget-column')) active.blur()
    return () => document.body.classList.remove('focus-mode')
  }, [isFocused])

  const colorClass =
    snapshot.phase === 'holding'
      ? 'timer-holding'
      : snapshot.phase === 'ready'
        ? 'timer-ready'
        : snapshot.phase === 'running'
          ? 'timer-running'
          : snapshot.phase === 'finished'
            ? 'timer-finished'
            : 'timer-idle'

  const externalHint =
    externalTimer.status !== 'connected' && snapshot.phase !== 'running'
      ? externalTimer.status === 'listening'
        ? 'Turn on your timer to start'
        : `Connect your ${externalConnection === 'wired' ? 'wired' : 'Bluetooth'} timer to start`
      : snapshot.phase === 'ready'
        ? 'Release to start!'
        : snapshot.phase === 'running'
          ? 'Stop the timer to finish'
          : 'Place your hands on the timer'

  const hint = useExternalTimer
    ? externalHint
    : snapshot.phase === 'holding'
      ? 'Hold…'
      : snapshot.phase === 'ready'
        ? 'Release to start!'
        : snapshot.phase === 'running'
          ? pressHint(controls, variant, 'stop')
          : settings.inspection && snapshot.phase !== 'inspecting'
            ? pressHint(controls, variant, 'inspect')
            : startHint(controls, variant)

  const cancelHold = useCallback(() => {
    activePointerRef.current = null
    setSnapshot((prev) => {
      if (prev.phase === 'holding' || prev.phase === 'ready') {
        return engine.cancel()
      }
      return prev
    })
  }, [engine])

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (useExternalTimer || !pointerEnabled || event.button !== 0 || activePointerRef.current !== null) {
        return
      }
      event.preventDefault()
      activePointerRef.current = event.pointerId
      event.currentTarget.setPointerCapture?.(event.pointerId)
      const now = getEventTimestamp(event)
      setSnapshot(engine.press(now))
    },
    [engine, pointerEnabled, useExternalTimer],
  )

  const handlePointerUp = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (activePointerRef.current !== event.pointerId) {
        return
      }
      activePointerRef.current = null
      const now = getEventTimestamp(event)
      setSnapshot(engine.release(now))
    },
    [engine],
  )

  const handleReady = useCallback((snap: TimerSnapshot) => {
    setSnapshot(snap)
  }, [])

  return (
    <div className={`stack timer-page${variant === 'desktop' ? ' desktop' : ''}`}>
      <h1 className="sr-only">Timer</h1>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveMessage}
      </div>

      <div className="timer-toolbar-wrap focus-hide">
        <div className="timer-toolbar">
          <div className="timer-toolbar-controls">
            <Select
              variant="ghost"
              size="small"
              className="timer-event-select"
              aria-label="Event"
              value={settings.event}
              disabled={isSolvingOrPreparing}
              onChange={(val) => void setEvent(val as CubeEvent)}
              options={EVENTS.map((item) => ({ value: item, label: eventLabel(item) }))}
            />
            <Select
              variant="ghost"
              size="small"
              className="timer-device-select"
              aria-label="Timing device"
              value={useExternalTimer ? externalConnection : 'keyboard'}
              disabled={isSolvingOrPreparing}
              onChange={(val) =>
                void updateSettings(
                  val === 'keyboard'
                    ? { timingDevice: 'keyboard' }
                    : { timingDevice: 'external_timer', externalTimer: val as ExternalTimerConnection },
                )
              }
              options={[
                { value: 'keyboard', label: variant === 'desktop' ? 'Keyboard' : 'Touch' },
                { value: 'bluetooth', label: 'Bluetooth' },
                { value: 'wired', label: 'Wired' },
              ]}
            />
          </div>
          <span className={`scramble${scramble && scramble.length > LONG_SCRAMBLE ? ' long' : ''}`}>
            {scrambleState === 'loading' ? (
              <span className="muted">Generating scramble…</span>
            ) : scrambleState === 'error' ? (
              <span role="alert">Could not generate scramble</span>
            ) : (
              <ScrambleMoves scramble={scramble} />
            )}
          </span>
          {isInspecting ? (
            <Button
              type="button"
              variant="ghost"
              className="icon timer-toolbar-refresh"
              aria-label="Cancel inspection"
              title="Cancel inspection (Esc)"
              onClick={() => setSnapshot(engine.reset())}
            >
              <CloseIcon />
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              className="icon timer-toolbar-refresh"
              disabled={isSolvingOrPreparing}
              aria-label={scrambleState === 'error' ? 'Retry' : 'New scramble'}
              title={scrambleState === 'error' ? 'Retry' : 'New scramble'}
              onClick={() => void loadScramble()}
            >
              <RefreshIcon />
            </Button>
          )}
        </div>
      </div>

      {useExternalTimer && !isSolvingOrPreparing ? (
        externalConnection === 'wired' ? <WiredTimerControls /> : <BluetoothTimerControls compact />
      ) : null}

      <TimerDisplay
        engine={engine}
        phase={snapshot.phase}
        finishedMs={snapshot.finishedMs}
        inspectionStartedAt={snapshot.inspectionStartedAt}
        colorClass={colorClass}
        hint={hint}
        showHints={showHints}
        variant={variant}
        timerDisplayMode={settings.timerDisplayMode}
        timerStartDelayMs={settings.timerStartDelayMs}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={cancelHold}
        onLostPointerCapture={cancelHold}
        onReady={handleReady}
      />

      {variant !== 'desktop' ? (
        <dl className="timer-averages focus-hide">
          <div>
            <dt>Ao5</dt>
            <dd>{solveStats.count < 5 ? '—' : formatAverage(ao5)}</dd>
          </div>
          <div>
            <dt>Ao12</dt>
            <dd>{solveStats.count < 12 ? '—' : formatAverage(ao12)}</dd>
          </div>
        </dl>
      ) : null}

      {variant !== 'desktop' ? (
        <div className="row wrap focus-hide" style={{ justifyContent: 'center' }}>
          {recent.map((solve) => (
            <span key={solve.id} className="chip">
              {formatSolveTime(solve)}
            </span>
          ))}
        </div>
      ) : null}

      {notice ? <Toast>{notice}</Toast> : null}
    </div>
  )
}

/** Megaminx and big-cube scrambles, in characters. They get smaller text. */
const LONG_SCRAMBLE = 150

/** Keeps each move whole: a line may otherwise break after a hyphen, inside Megaminx's "R--". */
function ScrambleMoves({ scramble }: { scramble: string | null }) {
  if (!scramble?.includes('-')) {
    return scramble
  }
  return scramble.split(/\s+/).map((move, index) => (
    <Fragment key={index}>
      {index > 0 ? ' ' : null}
      <span className="scramble-move">{move}</span>
    </Fragment>
  ))
}

function bestWithNew(prev: number | null, solve: Solve): number | null {
  const effective = effectiveTimeMs(solve)
  if (effective === null) {
    return prev
  }
  return prev === null ? effective : Math.min(prev, effective)
}

function bestWindowWithNew(
  prevBest: number | null,
  latest: Solve[],
  newest: Solve,
  n: number,
): number | null {
  const window = [newest, ...latest.slice(0, n - 1)].map(effectiveTimeMs)
  const current = averageFromValues(window, n)
  if (prevBest === null) {
    return current
  }
  if (current === null) {
    return prevBest
  }
  return Math.min(prevBest, current)
}

function TimeDigits({
  ms,
  mode,
  isRunning,
}: {
  ms: number
  mode: TimerDisplayMode
  isRunning: boolean
}) {
  const formatted = formatDuration(ms)
  const [main, decimals] = formatted.includes('.') ? formatted.split('.') : [formatted, '00']

  if (isRunning && mode === 'hide') {
    return (
      <span style={{ visibility: 'hidden' }}>
        {main}
        <span className="decimals">.{decimals}</span>
      </span>
    )
  }

  if (isRunning && mode === 'hide_decimals') {
    return (
      <span>
        {main}
      </span>
    )
  }

  return (
    <span>
      {main}
      <span className="decimals">.{decimals}</span>
    </span>
  )
}
