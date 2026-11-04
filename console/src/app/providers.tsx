import type { ReactNode } from 'react'
import { SessionProvider } from '@/auth/SessionProvider'

export function AppProviders({ children }: { children: ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>
}
