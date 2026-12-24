import type { Penalty } from '../../domain/models'

type TimerPhase = 'idle' | 'inspecting' | 'holding' | 'ready' | 'running' | 'finished'

export interface TimerSnapshot {
  phase: TimerPhase
  holdProgress: number
  elapsedMs: number
  finishedMs: number | null
  /** Set from the start of inspection until the solve starts, including while holding. */
  inspectionStartedAt: number | null
  /** Earned by starting after inspection ran out. */
  penalty: Penalty
}

export const INSPECTION_MS = 15_000
export const INSPECTION_DNF_MS = 17_000

export function inspectionPenalty(inspectedMs: number): Penalty {
  if (inspectedMs >= INSPECTION_DNF_MS) {
    return 'dnf'
  }
  return inspectedMs >= INSPECTION_MS ? 'plus_two' : 'none'
}

export const IDLE_TIMER: TimerSnapshot = {
  phase: 'idle',
  holdProgress: 0,
  elapsedMs: 0,
  finishedMs: null,
  inspectionStartedAt: null,
  penalty: 'none',
}

export interface TimerEngine {
  getSnapshot(): TimerSnapshot
  start(now: number): TimerSnapshot
  stop(now: number): TimerSnapshot
  /** Finishes a running solve with a duration measured by an external timer. */
  complete(durationMs: number): TimerSnapshot
  press(now: number): TimerSnapshot
  release(now: number): TimerSnapshot
  /** Drops a hold; an inspection in progress carries on. */
  cancel(): TimerSnapshot
  tick(now: number): TimerSnapshot
  reset(): TimerSnapshot
  setHoldDelay?(ms: number): void
  /** With inspection on, the first press starts the countdown and the next one holds to start. */
  setInspection(enabled: boolean): void
}

export function createTimerEngine(getHoldMs?: () => number): TimerEngine {
  let holdMsValue = 500
  let phase: TimerPhase = 'idle'
  let holdStartedAt = 0
  let runStartedAt = 0
  let holdProgress = 0
  let elapsedMs = 0
  let finishedMs: number | null = null
  let inspectionEnabled = false
  let inspectionStartedAt: number | null = null
  let penalty: Penalty = 'none'

  function snapshot(): TimerSnapshot {
    return { phase, holdProgress, elapsedMs, finishedMs, inspectionStartedAt, penalty }
  }

  function holdDurationMs(): number {
    const duration = getHoldMs ? getHoldMs() : holdMsValue
    return Number.isFinite(duration) ? Math.max(0, duration) : 0
  }

  function normalizeTime(now?: number): number {
    if (typeof now === 'number' && Number.isFinite(now) && now >= 0) {
      return now
    }
    return typeof performance !== 'undefined' ? performance.now() : Date.now()
  }

  function beginRun(now: number): void {
    phase = 'running'
    runStartedAt = normalizeTime(now)
    penalty = inspectionStartedAt === null ? 'none' : inspectionPenalty(runStartedAt - inspectionStartedAt)
    inspectionStartedAt = null
    elapsedMs = 0
    finishedMs = null
    holdProgress = 1
  }

  function finishRun(now: number): void {
    const t = normalizeTime(now)
    phase = 'finished'
    // Event clocks are sub-millisecond, but a solve is stored and synced in whole milliseconds.
    finishedMs = Math.max(0, Math.floor(t - runStartedAt))
    elapsedMs = finishedMs
  }

  function startHold(now: number): void {
    holdStartedAt = normalizeTime(now)
    holdProgress = 0
    if (holdDurationMs() === 0) {
      phase = 'ready'
      holdProgress = 1
      return
    }
    phase = 'holding'
  }

  function dropHold(): void {
    phase = inspectionStartedAt === null ? 'idle' : 'inspecting'
    holdProgress = 0
  }

  return {
    getSnapshot: snapshot,
    start(now) {
      if (phase === 'idle' || phase === 'finished') {
        beginRun(now)
      }
      return snapshot()
    },
    stop(now) {
      if (phase === 'running') {
        finishRun(now)
      }
      return snapshot()
    },
    complete(durationMs) {
      if (phase === 'running' && Number.isFinite(durationMs) && durationMs > 0) {
        phase = 'finished'
        finishedMs = Math.round(durationMs)
        elapsedMs = finishedMs
      }
      return snapshot()
    },
    press(now) {
      if (phase === 'running') {
        finishRun(now)
        return snapshot()
      }
      if (phase === 'inspecting') {
        startHold(now)
        return snapshot()
      }
      if (phase === 'idle' || phase === 'finished') {
        elapsedMs = 0
        finishedMs = null
        penalty = 'none'
        if (inspectionEnabled) {
          phase = 'inspecting'
          holdProgress = 0
          inspectionStartedAt = normalizeTime(now)
        } else {
          startHold(now)
        }
      }
      return snapshot()
    },
    release(now) {
      const t = normalizeTime(now)
      if (phase === 'holding') {
        const holdMs = holdDurationMs()
        if (holdMs === 0 || t - holdStartedAt >= holdMs) {
          beginRun(t)
        } else {
          dropHold()
        }
        return snapshot()
      }
      if (phase === 'ready') {
        beginRun(t)
        return snapshot()
      }
      return snapshot()
    },
    cancel() {
      if (phase === 'holding' || phase === 'ready') {
        dropHold()
      }
      return snapshot()
    },
    tick(now) {
      const t = normalizeTime(now)
      if (phase === 'holding') {
        const holdMs = holdDurationMs()
        if (holdMs === 0) {
          phase = 'ready'
          holdProgress = 1
          return snapshot()
        }
        holdProgress = Math.max(0, Math.min(1, (t - holdStartedAt) / holdMs))
        if (holdProgress >= 1) {
          phase = 'ready'
          holdProgress = 1
        }
        return snapshot()
      }
      if (phase === 'running') {
        elapsedMs = Math.max(0, t - runStartedAt)
        return snapshot()
      }
      return snapshot()
    },
    reset() {
      phase = 'idle'
      holdProgress = 0
      elapsedMs = 0
      finishedMs = null
      inspectionStartedAt = null
      penalty = 'none'
      return snapshot()
    },
    setHoldDelay(ms: number) {
      holdMsValue = ms
    },
    setInspection(enabled) {
      inspectionEnabled = enabled
    },
  }
}

export function isTimerBusy(phase: TimerPhase): boolean {
  return phase === 'inspecting' || phase === 'holding' || phase === 'ready' || phase === 'running'
}
