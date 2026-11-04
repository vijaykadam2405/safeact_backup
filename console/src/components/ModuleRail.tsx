import { NavLink, useParams } from 'react-router-dom'
import { RESOLVED_MODULES } from '@/registry'
import { PLANTS } from '@/registry/fleet'
import { useConsole } from '@/state/console'
import { Icon } from './Icon'
import type { IconId } from '@/registry'
import { useSession } from '@/auth/SessionProvider'

function RailLink({
  to,
  icon,
  label,
  pip,
  end,
}: {
  to: string
  icon: IconId
  label: string
  pip?: string
  end?: boolean
}) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => `mbtn ${isActive ? 'active' : ''}`}>
      <Icon id={icon} />
      <span className="t">{label}</span>
      {pip ? <span className={`pip ${pip}`} title={pip} /> : <span />}
    </NavLink>
  )
}

export function ModuleRail() {
  const { siteId } = useParams()
  const { appliance } = useConsole()
  const base = `/site/${siteId}`
  const plant = PLANTS.find((p) => p.id === siteId)
  const { can, isAdmin } = useSession()
  const admin = isAdmin(siteId ?? '')

  return (
    <nav className="rail" aria-label="Plant navigation">
      <div className="rail-head">{plant?.city ?? 'Plant'}</div>
      <RailLink to={base} icon="deck" label="Plant overview" end />
      {admin && <>
      <RailLink to={`${base}/command`} icon="deck" label="Command deck" />
      <RailLink to={`${base}/live`} icon="camera" label="Control room" />
      <RailLink to={`${base}/evidence`} icon="registry" label="Evidence" />

      <div className="rail-head">Detection modules</div>
      {RESOLVED_MODULES.map((m) => (
        <RailLink
          key={m.id}
          to={`${base}/module/${m.id}`}
          icon={m.icon}
          label={m.name}
          pip={m.readiness}
        />
      ))}

      <div className="rail-head">Build</div>
      <RailLink to={`${base}/review`} icon="defect" label="Discovery review" />

      <div className="rail-head">Reference</div>
      <RailLink to={`${base}/registry`} icon="registry" label="Model registry" />
      <RailLink to={`${base}/access`} icon="registry" label="Shared access" />

      <div className="rail-foot">
        <b>Capacity basis</b>
        <br />
        {appliance.evidence}. Figures move with the appliance and rate selectors.
      </div>
      </>}
      {!admin && <><div className="rail-head">Shared insights</div>{can(siteId ?? '', 'anpr.analytics.view') && <RailLink to={`${base}/module/access/dashboard`} icon="anpr" label="ANPR analytics" />}{can(siteId ?? '', 'reports.view') && <RailLink to={`${base}/module/access/reports`} icon="registry" label="ANPR reports" />}<div className="rail-foot">Read-only access is controlled by this plant’s admin.</div></>}
    </nav>
  )
}
