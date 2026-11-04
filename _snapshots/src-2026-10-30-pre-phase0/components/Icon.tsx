import type { IconId } from '@/registry'

const PATHS: Record<IconId | 'theme' | 'site' | 'tick', JSX.Element> = {
  deck: <path d="M3 13h7V3H3v10Zm0 8h7v-6H3v6Zm11 0h7V11h-7v10Zm0-18v6h7V3h-7Z" stroke="currentColor" strokeWidth="1.7" fill="none" />,
  anpr: (
    <>
      <rect x="2.5" y="6.5" width="19" height="11" rx="1.6" stroke="currentColor" strokeWidth="1.7" fill="none" />
      <path d="M6 10.5v3M9 10.5v3M12 10.5v3M15.5 10.5v3M18 10.5v3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </>
  ),
  ppe: (
    <>
      <circle cx="12" cy="7" r="3.2" stroke="currentColor" strokeWidth="1.7" fill="none" />
      <path d="M4.5 21v-2.2c0-3.1 3.4-5.3 7.5-5.3s7.5 2.2 7.5 5.3V21" stroke="currentColor" strokeWidth="1.7" fill="none" />
      <path d="M6.6 8.2a5.8 5.8 0 0 1 10.8 0" stroke="currentColor" strokeWidth="1.7" fill="none" />
    </>
  ),
  vehicle: (
    <>
      <path d="M2.5 16.5V8.8h10v7.7M12.5 11h4.2l3.3 3.4v2.1" stroke="currentColor" strokeWidth="1.7" fill="none" />
      <circle cx="7" cy="18" r="1.9" stroke="currentColor" strokeWidth="1.7" fill="none" />
      <circle cx="17.2" cy="18" r="1.9" stroke="currentColor" strokeWidth="1.7" fill="none" />
    </>
  ),
  defect: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="1.6" stroke="currentColor" strokeWidth="1.7" fill="none" />
      <path d="M6.5 15.2 9.8 11l2.5 2.8 2.1-2.4 3.1 3.8" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" />
      <circle cx="8.4" cy="7.6" r="1.1" fill="currentColor" />
    </>
  ),
  meter: (
    <>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.7" fill="none" />
      <path d="M12 12l4.2-3.1" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M12 3.3v1.8M20.7 12h-1.8M12 20.7v-1.8M3.3 12h1.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </>
  ),
  metrology: (
    <>
      <path d="M2.6 8.2h18.8v7.6H2.6z" stroke="currentColor" strokeWidth="1.7" fill="none" />
      <path d="M6.4 8.2v3.1M10.2 8.2v4.4M14 8.2v3.1M17.8 8.2v4.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </>
  ),
  registry: (
    <>
      <path d="M4 4.8h16v14.4H4z" stroke="currentColor" strokeWidth="1.7" fill="none" />
      <path d="M8 9h8M8 12.5h8M8 16h4.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </>
  ),
  camera: (
    <>
      <path d="M3 7.5h4l1.5-2h7L17 7.5h4v11H3z" stroke="currentColor" strokeWidth="1.7" fill="none" />
      <circle cx="12" cy="12.6" r="3.4" stroke="currentColor" strokeWidth="1.7" fill="none" />
    </>
  ),
  site: <path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-5h6v5" stroke="currentColor" strokeWidth="1.7" fill="none" />,
  theme: (
    <>
      <path d="M12 3v2M12 19v2M5 12H3M21 12h-2M6.3 6.3 4.9 4.9M19.1 19.1l-1.4-1.4M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.7" fill="none" />
    </>
  ),
  tick: <path d="M2 6.3 4.7 9 10 3.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />,
}

export function Icon({ id, className }: { id: IconId | 'theme' | 'site' | 'tick'; className?: string }) {
  const box = id === 'tick' ? '0 0 12 12' : '0 0 24 24'
  return (
    <svg className={className} viewBox={box} fill="none" aria-hidden="true">
      {PATHS[id]}
    </svg>
  )
}
