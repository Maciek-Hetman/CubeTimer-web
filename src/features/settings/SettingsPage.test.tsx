/** @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppSettings } from '../../domain/models'
import { DEFAULT_SETTINGS } from '../../domain/models'
import { SettingsPage } from './SettingsPage'

const mocks = vi.hoisted(() => ({
  settings: {
    ownerId: 'u1',
    event: '3x3',
    inactivityGapMinutes: 60,
    timerStartDelayMs: 500,
    timerDisplayMode: 'show',
    showTimerHints: true,
    focusMode: false,
    enableWidgets: true,
    theme: 'system',
    currentSessionIds: {},
    statsChartScale: 'all',
  } as AppSettings,
  updateSettings: vi.fn(),
}))

vi.mock('../../app/AppContext', () => ({
  useApp: () => ({
    settings: mocks.settings,
    updateSettings: mocks.updateSettings,
  }),
}))

vi.mock('../../contexts/SettingsContext', () => ({
  useSettings: () => ({
    settings: mocks.settings,
    updateSettings: mocks.updateSettings,
  }),
}))

vi.mock('../../contexts/WiredTimerContext', () => ({
  useWiredTimer: () => ({
    status: 'connected',
    inputLabel: 'USB Audio Device',
    error: null,
    connect: vi.fn(),
    disconnect: vi.fn(),
    subscribe: vi.fn(),
  }),
}))

vi.mock('../timer/wired/wiredTimer', () => ({
  listAudioInputs: async () => [
    { deviceId: 'mic-1', label: 'Built-in Microphone' },
    { deviceId: 'usb-1', label: 'USB Audio Device' },
  ],
}))

function renderPage() {
  return render(
    <MemoryRouter>
      <SettingsPage />
    </MemoryRouter>,
  )
}

describe('SettingsPage', () => {
  beforeEach(() => {
    mocks.settings = {
      ...DEFAULT_SETTINGS,
      ownerId: 'u1',
    }
    mocks.updateSettings.mockReset()
    window.location.hash = ''
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('renders every section on one page', () => {
    renderPage()

    expect(screen.getByRole('heading', { name: 'Settings', level: 1 })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      'Timer',
      'Sessions',
      'Appearance',
    ])
  })

  it('scrolls to the section named in the hash', async () => {
    window.location.hash = '#appearance'
    renderPage()

    await waitFor(() => expect(window.HTMLElement.prototype.scrollIntoView).toHaveBeenCalled())
    const target = vi.mocked(window.HTMLElement.prototype.scrollIntoView).mock.contexts[0] as HTMLElement
    expect(target.id).toBe('appearance')
  })

  it('updates settings on user interaction', async () => {
    const user = userEvent.setup()
    renderPage()

    fireEvent.change(screen.getByRole('slider', { name: /hold delay/i }), { target: { value: '300' } })
    expect(mocks.updateSettings).toHaveBeenCalledWith({ timerStartDelayMs: 300 })

    const showHintsSwitch = screen.getByRole('checkbox', { name: 'Show timer hints' })
    expect(showHintsSwitch).toBeChecked()
    await user.click(showHintsSwitch)
    expect(mocks.updateSettings).toHaveBeenCalledWith({ showTimerHints: false })

    const inspectionSwitch = screen.getByRole('checkbox', { name: /^Inspection/ })
    expect(inspectionSwitch).not.toBeChecked()
    await user.click(inspectionSwitch)
    expect(mocks.updateSettings).toHaveBeenCalledWith({ inspection: true })
  })

  it('switches the theme', async () => {
    const user = userEvent.setup()
    renderPage()

    const theme = within(screen.getByRole('group', { name: 'Theme' }))
    expect(theme.getByRole('button', { name: 'System' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(theme.getByRole('button', { name: 'Dark' }))
    expect(mocks.updateSettings).toHaveBeenCalledTimes(1)
    expect(mocks.updateSettings).toHaveBeenCalledWith({ theme: 'dark' })
  })

  it('toggles focus mode from a single switch', async () => {
    const user = userEvent.setup()
    renderPage()

    expect(screen.queryByRole('checkbox', { name: /hide scramble during solve/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: /hide widgets during solve/i })).not.toBeInTheDocument()
    const focusSwitch = screen.getByRole('checkbox', { name: /focus mode/i })
    expect(focusSwitch).not.toBeChecked()
    await user.click(focusSwitch)
    expect(mocks.updateSettings).toHaveBeenCalledWith({ focusMode: true })
  })

  it('chooses which inputs start and stop the keyboard timer', async () => {
    const user = userEvent.setup()
    renderPage()

    const controls = screen.getByLabelText('Start and stop with')
    expect(controls).toHaveValue('keys_and_pointer')
    await user.selectOptions(controls, 'space')
    expect(mocks.updateSettings).toHaveBeenCalledWith({ timerControls: 'space' })
  })

  it('switches the timing device', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.selectOptions(screen.getByLabelText('Timing device'), 'wired')
    expect(mocks.updateSettings).toHaveBeenCalledWith({ timingDevice: 'external_timer', externalTimer: 'wired' })
    await user.selectOptions(screen.getByLabelText('Timing device'), 'keyboard')
    expect(mocks.updateSettings).toHaveBeenCalledWith({ timingDevice: 'keyboard' })
  })

  it('shows wired timer options instead of keyboard ones for a wired timer', async () => {
    mocks.settings = { ...mocks.settings, timingDevice: 'external_timer', externalTimer: 'wired' }
    const user = userEvent.setup()
    renderPage()

    expect(screen.queryByLabelText('Start and stop with')).not.toBeInTheDocument()
    expect(screen.queryByRole('slider', { name: /hold delay/i })).not.toBeInTheDocument()
    expect(screen.getByText('Timer connected')).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Wired timer type'), 'moyu')
    expect(mocks.updateSettings).toHaveBeenCalledWith({ wiredTimerProtocol: 'moyu' })

    const input = screen.getByLabelText('Audio input')
    await screen.findByRole('option', { name: 'USB Audio Device' })
    await user.selectOptions(input, 'usb-1')
    expect(mocks.updateSettings).toHaveBeenCalledWith({ wiredTimerInputId: 'usb-1' })
  })
})
