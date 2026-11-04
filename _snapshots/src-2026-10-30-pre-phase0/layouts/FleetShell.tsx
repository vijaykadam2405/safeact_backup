import type { ReactNode } from 'react'

export function FleetShell({ children }: { children: ReactNode }) {
  return <main className="stage stage-wide">{children}</main>
}
