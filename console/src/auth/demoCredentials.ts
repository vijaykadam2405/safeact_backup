import { DEMO_ADMIN_EMAIL } from './workspace'

// Public frontend fixtures only. Replace with the authentication service when
// the backend is connected; these values do not secure production data.
const ACCOUNTS: Record<string, { userId: string; password: string }> = {
  [DEMO_ADMIN_EMAIL]: { userId: 'admin', password: 'admin123' },
  admin: { userId: 'admin', password: 'admin123' },
  user: { userId: 'user:wada', password: 'user123' },
}

export function authenticateDemo(username: string, password: string): string | null {
  const name = username.trim().toLowerCase()
  const account = Object.hasOwn(ACCOUNTS, name) ? ACCOUNTS[name] : undefined
  return account?.password === password ? account.userId : null
}
