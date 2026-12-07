import { InfoTooltip } from '@/components/InfoTooltip'
import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useSession } from './SessionProvider'

export function Login() {
  const { session, signIn, sessionExpired } = useSession()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate(), location = useLocation()
  if (session) return <Navigate to="/" replace />
  return <main className="session-page"><form className="session-card" onSubmit={event => {
    event.preventDefault()
    const from = (location.state as { from?: string } | null)?.from
    if (!signIn(username, password)) {
      setError('Incorrect username or password.')
      setPassword('')
      return
    }
    setPassword('')
    navigate(from?.startsWith('/') && !from.startsWith('//') && !from.startsWith('/login') ? from : '/', { replace: true })
  }}><span className="eyebrow">SafeAct Vision</span><h1>Sign in</h1>{sessionExpired && <p role="alert">Your session expired. Sign in again.</p>}
    <label htmlFor="login-username">Username</label><input id="login-username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required value={username} aria-invalid={Boolean(error)} aria-describedby={error ? 'login-error' : undefined} onChange={event => { setUsername(event.target.value); setError('') }} />
    <label htmlFor="login-password">Password</label><div className="session-password"><input id="login-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={password} aria-invalid={Boolean(error)} aria-describedby={error ? 'login-error' : undefined} onChange={event => { setPassword(event.target.value); setError('') }} /><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-controls="login-password" aria-pressed={showPassword} onClick={() => setShowPassword(previous => !previous)}>{showPassword ? 'Hide' : 'Show'}</button></div>
    {error && <p id="login-error" className="session-error" role="alert">{error}</p>}<button className="btn" type="submit">Sign in</button><InfoTooltip title="Demo sign-in" description="Shared users sign in with their assigned username and demo password." /></form></main>
}
