/** @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AccountButton } from './AccountButton'

const mocks = vi.hoisted(() => ({
  user: null as { email_verified: boolean } | null,
  syncStatus: 'idle',
}))

vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }))
vi.mock('../../contexts/SyncContext', () => ({ useSync: () => ({ syncStatus: mocks.syncStatus }) }))

function renderButton(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AccountButton />
    </MemoryRouter>,
  )
}

describe('AccountButton', () => {
  afterEach(() => {
    cleanup()
    mocks.user = null
    mocks.syncStatus = 'idle'
  })

  it('links guests to sign in', () => {
    renderButton()
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
  })

  it('names the sync status and marks the account page as current', () => {
    mocks.user = { email_verified: true }
    mocks.syncStatus = 'syncing'
    const { container } = renderButton('/account')
    const link = screen.getByRole('link', { name: 'Account. Syncing' })
    expect(link).toHaveAttribute('href', '/account')
    expect(link).toHaveAttribute('aria-current', 'page')
    expect(container.querySelector('.sync-dot')).toHaveClass('ok', 'syncing')
  })

  it('does not show an unverified account as synced', () => {
    mocks.user = { email_verified: false }
    const { container } = renderButton()
    expect(screen.getByRole('link', { name: 'Account. Verify email to sync' })).toBeInTheDocument()
    expect(container.querySelector('.sync-dot')).toHaveClass('warn')
  })
})
