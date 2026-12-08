import { DEMO_ADMIN_EMAIL } from './workspace'
import { InfoTooltip } from '@/components/InfoTooltip'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useSession } from './SessionProvider'

export function Login() {
  const { session, restoring, signIn, sessionExpired } = useSession()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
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
      const result = await signIn(username, password)
      if (!result.ok) {
        setError(result.error ?? 'Incorrect email or password.')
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
        <label htmlFor="login-username">Email</label>
        <input
          id="login-username"
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder={DEMO_ADMIN_EMAIL}
          required
          disabled={submitting}
          value={username}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'login-error' : undefined}
          onChange={event => {
            setUsername(event.target.value)
            setPassword('')
            setError('')
          }}
        />
        <label htmlFor="login-password">Password</label>
        <div className="session-password">
          <input
            id="login-password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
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
        {error && <p id="login-error" className="session-error" role="alert">{error}</p>}
        <button className="btn" type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
        <InfoTooltip
          title="Demo sign-in"
          description={`Sign in with ${DEMO_ADMIN_EMAIL} to open the demo workspace.`}
        />
      </form>
    </main>
  )
}
