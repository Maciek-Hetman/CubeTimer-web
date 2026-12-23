import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { ConflictBanner } from '../features/sync/ConflictBanner'
import { SyncIndicator } from '../features/sync/SyncIndicator'
import { AccountButton, AccountTabIcon } from '../features/account/AccountButton'
import { AppBrand } from '../ui/AppBrand'
import { Footer } from '../ui/Footer'
import { SettingsIcon, ShieldIcon, StatsIcon, TimerIcon, HistoryIcon } from '../ui/NavIcons'
import { useMediaQuery } from '../ui/useMediaQuery'
import { useAuth } from '../contexts/AuthContext'
import { appUpdater } from './appUpdate'

export function AppShell() {
  const { user, isAdmin } = useAuth()
  const location = useLocation()
  const isWide = useMediaQuery('(min-width: 768px)')
  const isDesktop = useMediaQuery('(min-width: 1200px)')
  const isAuthRoute =
    location.pathname.startsWith('/login') ||
    location.pathname.startsWith('/register') ||
    location.pathname.startsWith('/verify-email') ||
    location.pathname.startsWith('/reset-password') ||
    location.pathname.startsWith('/forgot-password')
  const navItems = [
    { to: '/', label: 'Timer', end: true, icon: <TimerIcon /> },
    { to: '/stats', label: 'Stats', end: false, icon: <StatsIcon /> },
    { to: '/history', label: 'History', end: false, icon: <HistoryIcon /> },
    ...(isAdmin ? [{ to: '/admin', label: 'Admin', end: false, icon: <ShieldIcon /> }] : []),
    { to: '/settings', label: 'Settings', end: false, icon: <SettingsIcon /> },
    ...(!isWide ? [{ to: user ? '/account' : '/login', label: user ? 'Account' : 'Sign in', end: false, icon: <AccountTabIcon /> }] : []),
  ]

  const showHeaderNav = !isAuthRoute && isWide
  const showBottomNav = !isAuthRoute && !isWide
  const isHome = location.pathname === '/'
  const isDesktopHome = isDesktop && isHome
  const showSync = !isAuthRoute && !isHome

  // Moving to another page is a natural point to pick up a deployed update.
  const visitedPathRef = useRef(location.pathname)
  useEffect(() => {
    if (visitedPathRef.current !== location.pathname) {
      visitedPathRef.current = location.pathname
      appUpdater.navigated()
    }
  }, [location.pathname])

  const mainClass = [
    'app-main',
    isDesktopHome ? 'desktop-timer' : '',
    isAuthRoute ? 'auth-route' : '',
    showHeaderNav ? 'has-header' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="app-shell">
      {showHeaderNav ? (
        <header className="app-header">
          <AppBrand />
          <nav className="header-nav" aria-label="Primary">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end}>
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="header-actions">
            <AccountButton />
          </div>
        </header>
      ) : null}
      <main className={mainClass}>
        <ConflictBanner />
        {showSync && (!showHeaderNav || !user) ? <SyncIndicator /> : null}

        <Outlet />
      </main>
      {!isHome ? <Footer /> : null}
      {showBottomNav ? (
        <nav className="bottom-nav" aria-label="Primary">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end}>
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      ) : null}
    </div>
  )
}
