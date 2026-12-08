import { useEffect, useState } from 'react'
import { Link, useMatch, useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronDown, LogOut, MapPin, Moon, Sun } from 'lucide-react'
import { usePlants } from '@/hooks/data'
import { useSession } from '@/auth/SessionProvider'
import { isOperationsModule, operationsSections } from '@/features/modules/workspaceSections'

function readIsDark(): boolean {
  if (typeof document === 'undefined') return false
  const current = document.documentElement.getAttribute('data-theme')
  return current
    ? current === 'dark'
    : typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
}

/**
 * The status bar reports the scope you are actually in.
 *
 * Home keeps the shared brand, plant switcher, and account controls;
 * plant pages surface the active site context, shift badge, and switcher.
 */
export function StatusBar() {
  const directory = usePlants()
  const navigate = useNavigate()
  // Both hooks run every render. Short-circuiting with `??` across two
  // useMatch calls would skip the second one whenever the first matched,
  // changing hook order between renders.
  const nested = useMatch('/site/:siteId/*')
  const exact = useMatch('/site/:siteId')
  const map = useMatch('/system-map')
  const [params] = useSearchParams()
  const { session, can, isAdmin, signOut } = useSession()
  const [dark, setDark] = useState(readIsDark)

  const [offline, setOffline] = useState(!navigator.onLine)
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine)
    window.addEventListener('online', sync)
    window.addEventListener('offline', sync)
    return () => {
      window.removeEventListener('online', sync)
      window.removeEventListener('offline', sync)
    }
  }, [])

  const handleToggleTheme = () => {
    const nextDark = !readIsDark()
    document.documentElement.setAttribute('data-theme', nextDark ? 'dark' : 'light')
    setDark(nextDark)
  }

  const mapPlant = map ? params.get('plant') : null
  const visibleMapPlant = directory.find(plant => plant.id === mapPlant && can(plant.id, 'plant.view'))
  const siteId = (nested ?? exact)?.params.siteId ?? visibleMapPlant?.id
  const plant = directory.find((p) => p.id === siteId)
  const authorisedPlants = directory.filter(item => can(item.id, 'plant.view'))

  const selectPlant = (id: string) => {
    if (id === siteId) return
    if (map) navigate(id ? `/system-map?plant=${encodeURIComponent(id)}` : '/system-map')
    else if (!id) navigate('/')
    else {
      const section = nested?.params['*'] ?? ''
      const [, module, tab] = section.split('/')
      const transferable = ['live', 'evidence', 'registry'].includes(section)
        || section.startsWith('module/') && (module === 'ppe' || isOperationsModule(module))
      const permission = section === 'evidence' ? 'evidence.view' : section === 'registry' ? 'registry.view' : 'operations.manage'
      const canTransfer = transferable && can(id, permission)
      const nextSection = canTransfer && isOperationsModule(module) && tab && !operationsSections(module).some(item => item.id === tab)
        ? `module/${module}` : section
      navigate(`/site/${id}${canTransfer ? `/${nextSection}` : ''}`)
    }
  }

  const roleLabel = plant
    ? isAdmin(plant.id) ? 'Plant admin' : 'Shared access'
    : (session?.role && session.role !== session.name ? session.role : 'Fleet admin')
  const initials = (session?.name ?? 'A')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() ?? '')
    .join('')

  return (
    <header className="bar">
      {offline && <span role="alert" className="note warn">Offline · Changes are stored in this browser.</span>}
      <Link className="brand" to="/" aria-label="SafeAct Vision home">
        <span className="brand-emblem" aria-hidden="true">
          <svg className="mark" viewBox="0 0 24 24" fill="none">
            <path d="M12 2.5 3.5 6v6c0 5 3.6 8.6 8.5 9.5 4.9-.9 8.5-4.5 8.5-9.5V6L12 2.5Z" stroke="currentColor" strokeWidth="1.7" />
            <circle cx="12" cy="11.4" r="2.7" stroke="currentColor" strokeWidth="1.7" />
            <path d="M12 2.5v6M12 14.1v7.4" stroke="currentColor" strokeWidth="1.7" />
          </svg>
        </span>
        <span className="brand-copy">
          <b>SafeAct</b>
          <span>Vision Console</span>
        </span>
      </Link>

      {(plant || map) && (
        <div className="bar-context">
          <div className="plant-switcher-wrap">
            <span className={`live-dot ${plant ? 'on' : ''}`} aria-hidden="true" />
            <div className="plant-select-box">
              <select
                aria-label="Select authorised plant"
                value={siteId ?? ''}
                onChange={event => selectPlant(event.target.value)}
              >
                <option value="">{map ? 'All plants · Fleet' : 'All plants · Home'}</option>
                {authorisedPlants.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.city})
                  </option>
                ))}
              </select>
              <ChevronDown size={14} className="select-chevron" aria-hidden="true" />
            </div>
          </div>

          {plant ? (
            <div className="site-meta" title={`${plant.name} · ${plant.city}, ${plant.state}`}>
              <span className="site-loc">
                <MapPin size={12} aria-hidden="true" />
                {plant.city}, {plant.state}
              </span>
              <span className="shift-pill">Shift {plant.shift}</span>
            </div>
          ) : (
            <div className="site-meta">
              <span className="site-loc">{authorisedPlants.length} authorised sites</span>
            </div>
          )}
        </div>
      )}

      <div className="bar-space" />

      <div className="session-tools">
        <div className="account-chip">
          <span className="account-avatar" aria-hidden="true">{initials}</span>
          <div className="account-name">
            <strong>{session?.name ?? 'Admin'}</strong>
            <small>{roleLabel}</small>
          </div>
        </div>

        <button type="button" className="btn-signout" onClick={signOut}>
          <LogOut size={13} aria-hidden="true" />
          <span>Sign out</span>
        </button>

        <button
          type="button"
          className="themer"
          onClick={handleToggleTheme}
          title={dark ? 'Switch to light theme' : 'Switch to dark theme'}
          aria-label="Switch theme"
        >
          {dark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
        </button>
      </div>
    </header>
  )
}
