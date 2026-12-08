import { realWorkspace } from '@/auth/workspace'
import { NavLink, Link, useLocation, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Compass,
  Cpu,
  Film,
  Gauge,
  HardHat,
  LayoutDashboard,
  Ruler,
  ScanLine,
  ScanSearch,
  Truck,
  Users,
  Video,
  type LucideIcon,
} from 'lucide-react'
import { RESOLVED_MODULES } from '@/registry'
import { usePlants } from '@/hooks/data'
import type { IconId } from '@/registry'
import { useSession } from '@/auth/SessionProvider'

const MODULE_ICONS: Partial<Record<IconId, LucideIcon>> = {
  deck: LayoutDashboard,
  anpr: ScanLine,
  ppe: HardHat,
  vehicle: Truck,
  defect: ScanSearch,
  meter: Gauge,
  metrology: Ruler,
  registry: Cpu,
  camera: Video,
}

const READINESS_META: Record<string, { label: string; tone: string }> = {
  live: { label: 'Live module', tone: 'live' },
  ready: { label: 'Live module', tone: 'live' },
  demo: { label: 'Pilot / calibration', tone: 'demo' },
  pilot: { label: 'Pilot / calibration', tone: 'demo' },
  planned: { label: 'Planned rollout', tone: 'planned' },
  stub: { label: 'Planned rollout', tone: 'planned' },
}

function RailLink({
  to,
  glyph: Glyph,
  label,
  pip,
  end,
}: {
  to: string
  glyph: LucideIcon
  label: string
  pip?: string
  end?: boolean
}) {
  const { state } = useLocation()
  const status = pip ? READINESS_META[pip] ?? { label: pip, tone: pip } : null
  return (
    <NavLink to={to} end={end} state={state} className={({ isActive }) => `mbtn ${isActive ? 'active' : ''}`}>
      <span className="mbtn-ico" aria-hidden="true">
        <Glyph size={16} strokeWidth={1.85} />
      </span>
      <span className="t">{label}</span>
      {status ? (
        <span className={`pip ${status.tone}`} title={status.label} aria-label={status.label} />
      ) : (
        <span />
      )}
    </NavLink>
  )
}

export function ModuleRail() {
  const directory = usePlants()
  const { siteId } = useParams()
  const base = `/site/${siteId}`
  const plant = directory.find((p) => p.id === siteId)
  const { can, isAdmin } = useSession()
  const admin = isAdmin(siteId ?? '')

  return (
    <nav className="rail" aria-label="Plant navigation">
      <div className="rail-section">
        <div className="rail-head">{plant?.city ?? 'Plant'} Workspace</div>
        <RailLink to={base} glyph={LayoutDashboard} label="Plant overview" end />
        {admin && (
          <>
            <RailLink to={`${base}/live`} glyph={Video} label="Control room" />
            <RailLink to={`${base}/evidence`} glyph={Film} label="Evidence Room" />
          </>
        )}
      </div>

      {admin && (
        <>
          <div className="rail-section">
            <div className="rail-head">Detection modules</div>
            {RESOLVED_MODULES.map((m) => (
              <RailLink
                key={m.id}
                to={`${base}/module/${m.id}`}
                glyph={MODULE_ICONS[m.icon] ?? ScanSearch}
                label={m.name}
                pip={realWorkspace ? undefined : m.readiness}
              />
            ))}
          </div>

          <div className="rail-section">
            <div className="rail-head">Operations & Access</div>
            <RailLink to={`${base}/review`} glyph={Compass} label="Discovery review" />
            <RailLink to={`${base}/registry`} glyph={Cpu} label="Model registry" />
            <RailLink to={`${base}/access`} glyph={Users} label="Shared and User Management" />
          </div>

          <div className="rail-foot">
            {!realWorkspace && <div className="rail-legend" aria-label="Module readiness legend">
              <span><i className="pip live" /> Live</span>
              <span><i className="pip demo" /> Pilot</span>
              <span><i className="pip planned" /> Planned</span>
            </div>}
            <Link className="rail-fleet-link" to="/">
              <ArrowLeft size={12} aria-hidden="true" />
              <span>All plants overview</span>
            </Link>
          </div>
        </>
      )}

      {!admin && (
        <>
          {(can(siteId ?? '', 'anpr.analytics.view') || can(siteId ?? '', 'reports.view')) && (
            <div className="rail-section">
              <div className="rail-head">Shared insights</div>
              {can(siteId ?? '', 'anpr.analytics.view') && (
                <RailLink to={`${base}/module/access/dashboard`} glyph={ScanLine} label="ANPR analytics" />
              )}
              {can(siteId ?? '', 'reports.view') && (
                <RailLink to={`${base}/module/access/reports`} glyph={Film} label="ANPR reports" />
              )}
            </div>
          )}
          <div className="rail-foot">
            <div className="rail-note">Read-only access managed by plant admin.</div>
            <Link className="rail-fleet-link" to="/">
              <ArrowLeft size={12} aria-hidden="true" />
              <span>All plants overview</span>
            </Link>
          </div>
        </>
      )}
    </nav>
  )
}
