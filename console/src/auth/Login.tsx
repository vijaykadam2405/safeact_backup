import { DEMO_ONLY } from '@/config/env'
import { DEMO_ADMIN_EMAIL, REAL_ADMIN_EMAIL } from './workspace'
import { needsLocalPassword } from './localAdmin'
import { InfoTooltip } from '@/components/InfoTooltip'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { API_BASE_URL, IS_BACKEND_ENABLED } from '@/services/api/config'
import { useSession } from './SessionProvider'

export function Login() {
  const { session, restoring, signIn, sessionExpired } = useSession()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const enroll = !DEMO_ONLY && !API_BASE_URL && username.trim().toLowerCase() === REAL_ADMIN_EMAIL && needsLocalPassword()
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate(), location = useLocation()
  if (restoring) return <main className="session-page" role="status"><div className="session-card"><p>Restoring session…</p></div></main>
  if (session) return <Navigate to="/" replace />

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setError('')
    try {
      if (enroll && password !== confirmation) { setError('The passwords must match.'); return }
      const result = await signIn(username, password, enroll)
      if (!result.ok) {
        setError(result.error ?? (IS_BACKEND_ENABLED ? 'Invalid email or password.' : 'Incorrect username or password.'))
        setPassword('')
        return
      }
      setPassword('')
      const from = (location.state as { from?: string } | null)?.from
      navigate(from?.startsWith('/') && !from.startsWith('//') && !from.startsWith('/login') ? from : '/', { replace: true })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to sign in.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="session-page">
      <form className="session-card" onSubmit={event => void submit(event)}>
        <span className="eyebrow">SafeAct Vision</span>
        <h1>Sign in</h1>
        {sessionExpired && <p role="alert">Your session expired. Sign in again.</p>}
        <label htmlFor="login-username">{IS_BACKEND_ENABLED ? 'Email' : 'Username'}</label>
        <input
          id="login-username"
          name={IS_BACKEND_ENABLED ? 'email' : 'username'}
          type={IS_BACKEND_ENABLED ? 'email' : 'text'}
          autoComplete={IS_BACKEND_ENABLED ? 'email' : 'username'}
          autoCapitalize="none"
          spellCheck={false}
          placeholder={DEMO_ONLY ? DEMO_ADMIN_EMAIL : IS_BACKEND_ENABLED ? REAL_ADMIN_EMAIL : ''}
          required
          disabled={submitting}
          value={username}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'login-error' : undefined}
          onChange={event => {
            setUsername(event.target.value)
            setConfirmation('')
            setPassword('')
            setError('')
          }}
        />
        <label htmlFor="login-password">{enroll ? 'Create a local password (12 characters minimum)' : 'Password'}</label>
        <div className="session-password">
          <input
            id="login-password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete={enroll ? 'new-password' : 'current-password'}
            minLength={enroll ? 12 : undefined}
            required
            disabled={submitting}
            value={password}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'login-error' : undefined}
            onChange={event => {
              setPassword(event.target.value)
              setError('')
            }}
          />
          <button
            type="button"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-controls="login-password"
            aria-pressed={showPassword}
            onClick={() => setShowPassword(previous => !previous)}
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        </div>
        {enroll && <label>Confirm local password
          <input type="password" required autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} />
          <small>This password and your workspace data are saved in this browser.</small>
        </label>}
        {error && <p id="login-error" className="session-error" role="alert">{error}</p>}
        <button className="btn" type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
        <InfoTooltip
          title={API_BASE_URL ? 'Account sign-in' : 'Browser-local sign-in'}
          description={
            DEMO_ONLY ? 'Sign in with admindemo@actin.co.in to open the presentation workspace.' : API_BASE_URL
              ? `Operational accounts sign in through ${API_BASE_URL}. The demo email opens the local presentation workspace.`
              : 'Use admindemo@actin.co.in for the demo or admin@actin.co.in for your own configuration.'
          }
        />
      </form>
    </main>
  )
}
