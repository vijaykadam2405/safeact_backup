import { realWorkspace } from '@/auth/workspace'
import { lazy, Suspense, useMemo, useState } from 'react'
import { useAssignments, useCameras, useModelDefinitions, useSharePolicies } from '@/hooks/data'
import { PLANT_SCOPES, recipientScopes } from '@/domain/sharing'
import { modelIdOf } from '@/features/home/atlasData'
import { useConsole } from '@/state/console'
import { useSession } from '@/auth/SessionProvider'
import { RESOLVED_MODULES } from '@/registry'
import { EVIDENCE } from '@/registry/fleet'
import { Panel, Tag } from '@/components/primitives'
import { InfoTooltip } from '@/components/InfoTooltip'
import './plantOverview.css'

const AnalyticsDashboard = lazy(() => import('./AnalyticsDashboard'))

type EventFilter = 'all' | 'critical' | 'warning' | 'info'

const READINESS_TAG: Record<string, { label: string; kind: string }> = {
  ready: { label: 'Live', kind: 'ready' },
  live: { label: 'Live', kind: 'ready' },
  partial: { label: 'Pilot', kind: 'partial' },
  demo: { label: 'Pilot', kind: 'partial' },
  planned: { label: 'Planned', kind: 'planned' },
}

export function PlantOverview() {
  const { plant, siteId, cameras, events, appliance, liveFps, enabled, assignment, load } = useConsole()
  const { can, isAdmin, session } = useSession()
  const registeredCameras = useCameras(siteId)
  const assignments = useAssignments(siteId)
  const definitions = useModelDefinitions()
  const policies = useSharePolicies(siteId)
  const [eventFilter, setEventFilter] = useState<EventFilter>('all')

  const cameraStats = useMemo(() => {
    const list = registeredCameras.data ?? []
    let online = 0
    let degraded = 0
    let offline = 0
    let disabled = 0
    let calibrated = 0
    const defs = definitions.data ?? []
    const assignList = assignments.data ?? []
    const primaryModuleOf = (def: (typeof defs)[number]) =>
      def.moduleIds.find(id => RESOLVED_MODULES.some(m => m.id === id)) ?? def.moduleIds[0]
    const defModuleMap = new Map(defs.map(d => [d.id, primaryModuleOf(d)]))

    const modelsByCam = new Map<string, Set<string>>()
    const modulesByCam = new Map<string, Set<string>>()
    for (const a of assignList) {
      const mId = modelIdOf(siteId, a.instanceId)
      const mSet = modelsByCam.get(a.cameraId) ?? new Set<string>()
      mSet.add(mId)
      modelsByCam.set(a.cameraId, mSet)

      const modId = defModuleMap.get(mId) ?? a.moduleId
      if (modId) {
        const modSet = modulesByCam.get(a.cameraId) ?? new Set<string>()
        modSet.add(RESOLVED_MODULES.find(m => m.id === modId)?.name ?? modId)
        modulesByCam.set(a.cameraId, modSet)
      }
    }

    const zoneMap = new Map<string, { total: number; online: number; models: Set<string>; modules: Set<string> }>()
    for (const cam of list) {
      if (cam.status === 'online') online++
      else if (cam.status === 'degraded') degraded++
      else if (cam.status === 'offline') offline++
      else disabled++
      if (cam.mmPerPx) calibrated++

      const z = zoneMap.get(cam.zone) ?? { total: 0, online: 0, models: new Set<string>(), modules: new Set<string>() }
      z.total++
      if (cam.status === 'online') z.online++
      for (const mId of modelsByCam.get(cam.id) ?? []) z.models.add(mId)
      for (const modName of modulesByCam.get(cam.id) ?? []) z.modules.add(modName)
      zoneMap.set(cam.zone, z)
    }

    return {
      total: list.length || cameras.length,
      online,
      degraded,
      offline,
      disabled,
      calibrated,
      zones: [...zoneMap.entries()]
        .map(([zone, info]) => ({
          zone,
          total: info.total,
          online: info.online,
          modelCount: info.models.size,
          modules: [...info.modules],
        }))
        .sort((a, b) => b.total - a.total || a.zone.localeCompare(b.zone)),
    }
  }, [registeredCameras.data, assignments.data, definitions.data, cameras.length, siteId])

  const moduleCoverage = useMemo(() => {
    const defs = definitions.data ?? []
    const assignList = assignments.data ?? []
    const primaryModuleOf = (def: (typeof defs)[number]) =>
      def.moduleIds.find(id => RESOLVED_MODULES.some(m => m.id === id)) ?? def.moduleIds[0]

    const camsByModel = new Map<string, Set<string>>()
    for (const a of assignList) {
      const mId = modelIdOf(siteId, a.instanceId)
      const set = camsByModel.get(mId) ?? new Set<string>()
      set.add(a.cameraId)
      camsByModel.set(mId, set)
    }

    return RESOLVED_MODULES.map(mod => {
      const modDefs = defs.filter(d => primaryModuleOf(d) === mod.id)
      const modCams = new Set(assignment[mod.id] ?? [])
      const modFlags = enabled[mod.id] ?? {}
      const checksOn = mod.capabilities.filter(c => c.availability === 'available' && modFlags[c.id]).length
      const activeSubmodels = modDefs
        .map(def => ({ id: def.id, name: def.name, camerasCount: camsByModel.get(def.id)?.size ?? 0 }))
        .filter(s => s.camerasCount > 0)
      return {
        module: mod,
        cameraCount: modCams.size,
        checksOn,
        checksAvailable: mod.counts.available,
        totalSubmodels: modDefs.length,
        activeSubmodels,
      }
    })
  }, [definitions.data, assignments.data, assignment, enabled, siteId])

  const eventSeverity = (event: (typeof events)[number]): 'critical' | 'warning' | 'info' => {
    const detail = event.detail.toLowerCase()
    if (event.severity === 'critical' || detail.includes('critical')) return 'critical'
    if (event.severity === 'warning' || detail.includes('warning')) return 'warning'
    return 'info'
  }

  const evidenceById = useMemo(
    () => new Map(EVIDENCE.filter(item => item.siteId === siteId).map(item => [item.id, item])),
    [siteId],
  )
  const filteredEvents = useMemo(
    () => events.filter(event => (eventFilter === 'all' ? true : eventSeverity(event) === eventFilter)),
    [events, eventFilter],
  )

  if (!plant) return null
  const admin = isAdmin(siteId)
  const analytics = can(siteId, 'analytics.view')

  const shared =
    admin || !session
      ? null
      : recipientScopes(policies.data ?? [], session.userId)
  const scoped = !admin && Boolean(shared?.scopes.length)
  const canSee = (scope: (typeof PLANT_SCOPES)[number]) =>
    admin || !scoped || Boolean(shared?.scopes.includes(scope))

  const deployedSubModels = moduleCoverage.reduce((sum, item) => sum + item.activeSubmodels.length, 0)
  const activeModules = moduleCoverage.filter(item => item.cameraCount > 0 || item.checksOn > 0).length
  const confirmedEvents = events.filter(event => event.verdict.toLowerCase().includes('confirmed')).length

  return (
    <div className="po-page">
      {/* Standalone Plant Overview Header (zero redirects) */}
      <header className="po-heading">
        <div className="po-heading-main">
          <div className="title-with-info">
            <h1>{plant.name}</h1>
            <InfoTooltip
              title={`${plant.name} Overview`}
              description="Self-contained operational overview of plant behaviour, detection trends, category share, zone readiness, active AI modules, and recent floor activity."
            />
          </div>
          <div className="po-meta">
            <span className={`po-status-pill ${plant.status}`}>
              <i aria-hidden="true" />
              {plant.status.toUpperCase()}
            </span>
            <a href={`https://www.google.com/maps/search/?api=1&query=${plant.lat},${plant.lon}`}
              target="_blank" rel="noreferrer" aria-label={`Open ${plant.name} location in Google Maps`}>
              {plant.address && plant.address.toLowerCase().includes(plant.city.toLowerCase())
                ? plant.address
                : `${plant.address ? `${plant.address} · ` : ''}${plant.city}, ${plant.state}`}{' '}
              ({plant.lat.toFixed(4)}, {plant.lon.toFixed(4)}) ↗
            </a>
            <span>Shift {plant.shift}</span>
            <span className="num">{appliance.name} · {liveFps} fps</span>
          </div>
        </div>
      </header>

      {/* Behaviour Analysis + KPIs + Trend Graph + Pie Chart + Bar Graphs */}
      {analytics && (admin || !policies.loading) && (
        <Suspense
          fallback={
            <p className="note" role="status">
              Loading plant overview…
            </p>
          }
        >
          <AnalyticsDashboard
            siteId={siteId}
            admin={admin}
            scopes={scoped ? shared!.scopes : PLANT_SCOPES}
            cameraIds={scoped ? shared!.cameraIds : undefined}
            expiresAt={scoped ? shared!.expiresAt : undefined}
            summary={{
              cameraOnline: cameraStats.online,
              cameraTotal: cameraStats.total,
              cameraDegraded: cameraStats.degraded,
              cameraOffline: cameraStats.offline,
              activeModules,
              totalModules: RESOLVED_MODULES.length,
              deployedSubModels,
              gpuPct: load.gpuPct,
              applianceName: appliance.name,
              overBudget: load.overBudget,
              confirmedEvents,
              totalEvents: events.length,
            }}
          />
        </Suspense>
      )}

      {/* Whole-Plant Floor Coverage: Zone Readiness + AI Modules & Sub-models */}
      {(canSee('camera.summary') || canSee('model.summary')) && (
        <div className="po-detail-grid">
          {canSee('camera.summary') && (
            <Panel
              title="Zone & camera readiness"
              hint={`${cameraStats.total} cameras across ${cameraStats.zones.length} zones`}
            >
              <div className="po-panel-body">
                <div className="po-health-chips">
                  <span className="po-health-chip"><i style={{ background: 'var(--ok)' }} /> Online <strong>{cameraStats.online}</strong></span>
                  <span className="po-health-chip"><i style={{ background: 'var(--warn)' }} /> Degraded <strong>{cameraStats.degraded}</strong></span>
                  <span className="po-health-chip"><i style={{ background: 'var(--crit)' }} /> Offline <strong>{cameraStats.offline}</strong></span>
                  <span className="po-health-chip"><i style={{ background: 'var(--ink-3)' }} /> Disabled <strong>{cameraStats.disabled}</strong></span>
                  <span className="po-health-chip"><i style={{ background: 'var(--accent)' }} /> Calibrated <strong>{cameraStats.calibrated}</strong></span>
                </div>

                {cameraStats.zones.length ? (
                  <div className="tblwrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Zone</th>
                          <th>Cameras</th>
                          <th>Online</th>
                          <th>Active AI modules</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cameraStats.zones.map(row => (
                          <tr key={row.zone}>
                            <td><strong>{row.zone}</strong></td>
                            <td className="num">{row.total}</td>
                            <td className="num">{row.online}</td>
                            <td>
                              {row.modules.length ? (
                                <div className="po-mini-tags">
                                  {row.modules.map(name => (
                                    <span className="po-mini-tag active" key={name}>{name}</span>
                                  ))}
                                </div>
                              ) : (
                                <span className="po-mini-tag">Monitoring paused</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="empty">No camera zone data recorded for {plant.city} yet.</p>
                )}
              </div>
            </Panel>
          )}

          {canSee('model.summary') && (
            <Panel
              title="Detection modules & active sub-models"
              hint={`${deployedSubModels} sub-models running`}
            >
              <div className="tblwrap">
                <table>
                  <thead>
                    <tr>
                      <th>Module</th>
                      <th>Status</th>
                      <th>Cameras</th>
                      <th>Checks</th>
                      <th>Running sub-models</th>
                    </tr>
                  </thead>
                  <tbody>
                    {moduleCoverage.map(({ module, cameraCount, checksOn, checksAvailable, activeSubmodels }) => {
                      const badge = READINESS_TAG[module.readiness] ?? { label: module.readiness, kind: 'planned' }
                      return (
                        <tr key={module.id}>
                          <td><strong>{module.name}</strong></td>
                          <td>{realWorkspace ? '—' : <Tag kind={badge.kind}>{badge.label}</Tag>}</td>
                          <td className="num">{cameraCount}</td>
                          <td className="num">{checksOn}/{checksAvailable}</td>
                          <td>
                            {activeSubmodels.length ? (
                              <div className="po-mini-tags">
                                {activeSubmodels.map(sub => (
                                  <span className="po-mini-tag active" key={sub.id}>
                                    {sub.name} ({sub.camerasCount})
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="po-mini-tag">Not assigned</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </div>
      )}

      {/* Self-Contained Incident & Floor Activity Log (with in-page severity filter) */}
      {(canSee('alerts.stats') || canSee('plant.summary')) && (
        <Panel
          title="Plant incident & activity log"
          hint={`${filteredEvents.length} of ${events.length} events`}
        >
          {events.length > 0 && (
            <div className="po-events-head">
              <div className="po-sev-tabs" role="tablist" aria-label="Filter plant events by severity">
                {(
                  [
                    ['all', `All (${events.length})`],
                    ['critical', `Critical (${events.filter(e => eventSeverity(e) === 'critical').length})`],
                    ['warning', `Warning (${events.filter(e => eventSeverity(e) === 'warning').length})`],
                    ['info', `Info (${events.filter(e => eventSeverity(e) === 'info').length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={eventFilter === key}
                    onClick={() => setEventFilter(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {filteredEvents.length ? (
            <div className="tblwrap">
              <table>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Severity</th>
                    <th>Camera / Location</th>
                    <th>Event</th>
                    <th>Verdict</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEvents.map(event => {
                    const sev = eventSeverity(event)
                    const clip = evidenceById.get(event.id)
                    const location = clip
                      ? `${clip.cameraRef} · ${clip.cameraName}`
                      : RESOLVED_MODULES.find(m => m.id === event.moduleId)?.name ?? event.moduleId
                    return (
                      <tr key={event.id}>
                        <td className="num">{event.time}</td>
                        <td>
                          <span className={`sev ${sev}`} style={{ display: 'inline-block', marginRight: 6, verticalAlign: 'middle' }} />
                          <span style={{ textTransform: 'capitalize' }}>{sev}</span>
                        </td>
                        <td>{location}</td>
                        <td>
                          <strong>{event.headline}</strong>
                          <br />
                          <small>{event.detail}</small>
                        </td>
                        <td><span className="po-verdict-pill">{event.verdict}</span></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty">No plant events match the selected filter.</p>
          )}
        </Panel>
      )}
    </div>
  )
}
