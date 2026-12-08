import { realWorkspace } from '@/auth/workspace'
import { useModelDefinitions } from '@/hooks/data'
import { Navigate, useParams } from 'react-router-dom'
import { moduleById } from '@/registry'
import type { ResolvedCapability } from '@/registry'
import { useConsole } from '@/state/console'
import { Icon } from '@/components/Icon'
import { AvailabilityTag, ModelCard, Panel, Tag } from '@/components/primitives'
import { InfoTooltip } from '@/components/InfoTooltip'

/** What a blocked capability is waiting for, named rather than hidden. */
function waitingOn(cap: ResolvedCapability): string | null {
  if (cap.availability === 'available') return null
  if (cap.missing.length) return `not in registry: ${cap.missing.join(', ')}`
  const absent = cap.models.filter((m) => m.status === 'absent').map((m) => m.name)
  if (absent.length) return `needs ${absent.join(', ')}`
  const degraded = cap.models.filter((m) => m.status === 'degraded').map((m) => m.name)
  if (degraded.length) return `${degraded.join(', ')} fails on this domain`
  const unl = cap.models.filter((m) => m.licence === 'agpl-3.0' || m.licence === 'research-only')
  if (unl.length) return `${unl.map((m) => m.name).join(', ')} cannot ship on its licence`
  return null
}

/** Read-only capability & assigned-camera overview for a module. All camera & model configuration happens in Control Room. */
export function ModuleView({
  moduleId: selectedModuleId,
  showHeader = true,
  showAssignedCameras = true,
  showBuiltInModels = true,
}: {
  moduleId?: string
  showHeader?: boolean
  showAssignedCameras?: boolean
  showBuiltInModels?: boolean
} = {}) {
  const { moduleId: routeModuleId, siteId } = useParams()
  const moduleId = selectedModuleId ?? routeModuleId
  const Heading = selectedModuleId ? 'h2' : 'h1'
  const { cameras, enabled, assignment, appliance, liveFps } = useConsole()
  const mod = moduleId ? moduleById(moduleId) : undefined

  const definitions = useModelDefinitions()
  if (!mod) return <Navigate to={`/site/${siteId}`} replace />

  const flags = enabled[mod.id] ?? {}
  const assigned = assignment[mod.id] ?? []

  return (
    <>
      {showHeader && (
        <div className="shead">
          <div className="ttl title-with-info">
            <Heading>{mod.name}</Heading>
            <InfoTooltip title={mod.name} description={mod.blurb} />
          </div>
          {!realWorkspace && <Tag kind={mod.readiness}>{mod.readiness}</Tag>}
        </div>
      )}

      <Panel title="Sub-models" hint="configured per camera inside Control Room">
        <div className="caps">
          {realWorkspace ? <table><thead><tr><th>Model</th><th>Version</th><th>Detection classes</th></tr></thead>
            <tbody>{definitions.data?.filter(model => model.moduleIds.includes(mod.id)).map(model =>
              <tr key={model.id}><td>{model.name}</td><td>{model.version}</td><td>{model.classes.map(check => check.label).join(', ') || '—'}</td></tr>
            )}</tbody></table> : mod.capabilities.map((cap) => {
            const locked = cap.availability !== 'available'
            const on = Boolean(flags[cap.id]) && !locked
            const waiting = waitingOn(cap)
            const cost = cap.cost * liveFps * appliance.pctPerUnitFps
            return (
              <div
                key={cap.id}
                className={`cap cr-readonly ${on ? 'on' : ''} ${locked ? 'locked' : ''}`}
              >
                <span className="box" aria-hidden="true">
                  <Icon id="tick" />
                </span>
                <span>
                  <span className="nm">
                    {cap.name}
                    <AvailabilityTag value={cap.availability} />
                  </span>
                  <span className="ds">{cap.description}</span>
                  <span className="needs">
                    {waiting ?? `${cost.toFixed(2)}% per camera · emits ${cap.emits.join(', ')}`}
                  </span>
                </span>
              </div>
            )
          })}
        </div>
      </Panel>

      {showAssignedCameras && (
        <Panel
          title="Assigned cameras (read-only)"
          hint={`${assigned.length} of ${cameras.length} plant cameras currently running this module`}
        >
          <div className="cams">
            {!cameras.length && <p className="note">No cameras are registered for this plant yet.</p>}
            {cameras.map((cam) => {
              const on = assigned.includes(cam.id)
              return (
                <div
                  key={cam.id}
                  className={`chip cr-readonly ${on ? 'on' : ''}`}
                >
                  <span className="dot" />
                  <span>{cam.name}</span>
                  <span className="id">{cam.id}</span>
                </div>
              )
            })}
          </div>
        </Panel>
      )}

      {showBuiltInModels && <Panel title="Models behind it" hint="Hatched cards mark models waiting for training">
        <div className="models">
          {!realWorkspace && mod.models.map((m) => (
            <ModelCard key={m.id} model={m} />
          ))}
        </div>
      </Panel>}
    </>
  )
}
