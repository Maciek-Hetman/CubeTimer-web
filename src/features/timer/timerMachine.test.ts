import { describe, expect, it } from 'vitest'
import { createTimerEngine } from './timerMachine'

describe('timer machine', () => {
  it('cancels a hold released too early', () => {
    const engine = createTimerEngine(() => 500)
    engine.press(0)
    engine.tick(200)
    const snapshot = engine.release(200)
    expect(snapshot.phase).toBe('idle')
  })

  it('starts immediately when the hold delay is disabled', () => {
    const engine = createTimerEngine(() => 0)

    expect(engine.press(100).phase).toBe('ready')
    expect(engine.release(100).phase).toBe('running')
  })

  it('starts when release reaches the hold threshold before a tick', () => {
    const engine = createTimerEngine(() => 500)

    engine.press(0)
    expect(engine.release(500).phase).toBe('running')
  })

  it('starts after a completed hold and records elapsed time on stop', () => {
    const engine = createTimerEngine(() => 500)
    engine.press(0)
    expect(engine.tick(500).phase).toBe('ready')
    expect(engine.release(500).phase).toBe('running')
    expect(engine.tick(1500).elapsedMs).toBe(1000)
    const finished = engine.press(1625)
    expect(finished.phase).toBe('finished')
    expect(finished.finishedMs).toBe(1125)
  })

  it('starts a new hold when pressed after finishing', () => {
    const engine = createTimerEngine(() => 100)
    engine.press(0)
    engine.tick(100)
    engine.release(100)
    engine.press(200)
    const again = engine.press(250)
    expect(again.phase).toBe('holding')
    expect(again.finishedMs).toBeNull()
  })

  it('starts and stops immediately for desktop input', () => {
    const engine = createTimerEngine(() => 500)
    expect(engine.start(100).phase).toBe('running')
    const finished = engine.stop(725)
    expect(finished.phase).toBe('finished')
    expect(finished.finishedMs).toBe(625)
  })

  it('records whole milliseconds from sub-millisecond event times', () => {
    const engine = createTimerEngine(() => 500)
    engine.start(1000.3)
    const finished = engine.stop(23333.4)
    expect(finished.finishedMs).toBe(22333)
    expect(finished.elapsedMs).toBe(22333)
  })

  it('cancels an interrupted hold without starting', () => {
    const engine = createTimerEngine(() => 500)
    engine.press(0)
    expect(engine.tick(500).phase).toBe('ready')
    expect(engine.cancel().phase).toBe('idle')
  })

  describe('inspection', () => {
    function inspecting() {
      const engine = createTimerEngine(() => 500)
      engine.setInspection(true)
      expect(engine.press(1000)).toMatchObject({ phase: 'inspecting', inspectionStartedAt: 1000 })
      expect(engine.release(1050).phase).toBe('inspecting')
      return engine
    }

    it.each([
      [15_999, 'none'],
      [16_000, 'plus_two'],
      [17_999, 'plus_two'],
      [18_000, 'dnf'],
    ] as const)('starting at %i ms gives penalty %s', (startAt, penalty) => {
      const engine = inspecting()
      engine.press(startAt - 600)
      expect(engine.release(startAt)).toMatchObject({ phase: 'running', inspectionStartedAt: null, penalty })
      expect(engine.press(startAt + 9000)).toMatchObject({ phase: 'finished', finishedMs: 9000, penalty })
    })

    it('carries on when a hold is released early or cancelled', () => {
      const engine = inspecting()
      engine.press(5000)
      expect(engine.release(5100)).toMatchObject({ phase: 'inspecting', inspectionStartedAt: 1000 })
      engine.press(6000)
      expect(engine.cancel()).toMatchObject({ phase: 'inspecting', inspectionStartedAt: 1000 })
    })

    it('starts over after a finished solve, without the old penalty', () => {
      const engine = inspecting()
      engine.press(20_000)
      engine.release(21_000)
      engine.press(30_000)
      expect(engine.press(40_000)).toMatchObject({
        phase: 'inspecting',
        inspectionStartedAt: 40_000,
        finishedMs: null,
        penalty: 'none',
      })
    })

    it('goes back to idle on reset', () => {
      const engine = inspecting()
      expect(engine.reset()).toMatchObject({ phase: 'idle', inspectionStartedAt: null })
    })
  })
})
