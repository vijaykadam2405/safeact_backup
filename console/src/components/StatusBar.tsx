import { Link, useMatch, useNavigate } from 'react-router-dom'
import { PLANTS } from '@/registry/fleet'
import { Icon } from './Icon'
import { useSession } from '@/auth/SessionProvider'

function toggleTheme() {
  const root = document.documentElement
  const current = root.getAttribute('data-theme')
  const isDark = current
    ? current === 'dark'
    : window.matchMedia('(prefers-color-scheme: dark)').matches
  root.setAttribute('data-theme', isDark ? 'light' : 'dark')
}

/**
 * The status bar reports the scope you are actually in.
 *
 * Home keeps the shared brand and account controls; plant pages also show
 * the selected plant.
 */
export function StatusBar() {
  const navigate = useNavigate()
  // Both hooks run every render. Short-circuiting with `??` across two
  // useMatch calls would skip the second one whenever the first matched,
  // changing hook order between renders.
  const nested = useMatch('/site/:siteId/*')
  const exact = useMatch('/site/:siteId')
  const siteId = (nested ?? exact)?.params.siteId
  const plant = PLANTS.find((p) => p.id === siteId)
  const { session, can, isAdmin, signOut } = useSession()

  return (
    <header className="bar">
      <Link className="brand" to="/">
        <svg className="mark" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 2.5 3.5 6v6c0 5 3.6 8.6 8.5 9.5 4.9-.9 8.5-4.5 8.5-9.5V6L12 2.5Z" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="12" cy="11.4" r="2.7" stroke="currentColor" strokeWidth="1.6" />
          <path d="M12 2.5v6M12 14.1v7.4" stroke="currentColor" strokeWidth="1.6" />
        </svg>
        <span>
          <b>SafeAct</b>
          <br />
          <span>Vision</span>
        </span>
      </Link>

      {plant && <div className="site">
        <Icon id="site" />
        <div>
          <div className="nm">{plant.name}</div>
          <div className="sub">
            {plant.city}, {plant.state} · shift {plant.shift}
          </div>
        </div>
      </div>}

      <div className="bar-space" />

      <div className="session-tools"><label>Plant<select aria-label="Select authorised plant" value={siteId ?? ''} onChange={event => { navigate(event.target.value ? `/site/${event.target.value}` : '/') }}><option value="">Home</option>{PLANTS.filter(item => can(item.id, 'plant.view')).map(item => <option key={item.id} value={item.id}>{item.city}{isAdmin(item.id) ? '' : ' · Shared'}</option>)}</select></label><div className="account-name"><strong>{session?.name}</strong><small>{plant && !isAdmin(plant.id) ? 'User · Shared access' : session?.role} · Demo session</small></div><button className="btn ghost" onClick={signOut}>Sign out</button></div>

      <button className="themer" onClick={toggleTheme} title="Switch theme" aria-label="Switch theme">
        <Icon id="theme" />
      </button>
    </header>
  )
}
