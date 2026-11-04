import { Navigate, useParams } from 'react-router-dom'
import { moduleById } from '@/registry'
import type { ResolvedCapability } from '@/registry'
import { useConsole } from '@/state/console'
import { Icon } from '@/components/Icon'
import { AvailabilityTag, ModelCard, Panel, Tag } from '@/components/primitives'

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

export function ModuleView({ moduleId: selectedModuleId }: { moduleId?: string } = {}) {
  const { moduleId: routeModuleId, siteId } = useParams()
  const moduleId = selectedModuleId ?? routeModuleId
  const Heading = selectedModuleId ? 'h2' : 'h1'
  const { cameras, enabled, toggleCapability, assignment, toggleCamera, appliance, liveFps } = useConsole()
  const mod = moduleId ? moduleById(moduleId) : undefined

  if (!mod) return <Navigate to={`/site/${siteId}`} replace />

  const flags = enabled[mod.id] ?? {}
  const assigned = assignment[mod.id] ?? []

  return (
    <>
      <div className="shead">
        <div className="ttl">
          <Heading>{mod.name}</Heading>
          <p>{mod.blurb}</p>
        </div>
        <Tag kind={mod.readiness}>{mod.readiness}</Tag>
      </div>

      <Panel title="What this module detects" hint="applies to every camera assigned below">
        <div className="caps">
          {mod.capabilities.map((cap) => {
            const locked = cap.availability !== 'available'
            const on = Boolean(flags[cap.id]) && !locked
            const waiting = waitingOn(cap)
            const cost = cap.cost * liveFps * appliance.pctPerUnitFps
            return (
              <button
                key={cap.id}
                type="button"
                role="checkbox"
                aria-checked={on}
                aria-disabled={locked}
                disabled={locked}
                className={`cap ${on ? 'on' : ''} ${locked ? 'locked' : ''}`}
                onClick={() => !locked && toggleCapability(mod.id, cap.id)}
              >
                <span className="box">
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
              </button>
            )
          })}
        </div>
      </Panel>

      <Panel
        title="Cameras running this module"
        hint={`${assigned.length} of ${cameras.length} supplied cameras selected`}
      >
        <div className="cams">
          {!cameras.length && <p className="note">No cameras are registered for this plant. Add one in the Control room.</p>}
          {cameras.map((cam) => {
            const on = assigned.includes(cam.id)
            return (
              <button
                key={cam.id}
                type="button"
                aria-pressed={on}
                className={`chip ${on ? 'on' : ''}`}
                onClick={() => toggleCamera(mod.id, cam.id)}
              >
                <span className="dot" />
                <span>{cam.name}</span>
                <span className="id">{cam.id}</span>
              </button>
            )
          })}
        </div>
      </Panel>

      <Panel title="Models behind it" hint="hatched means nothing is trained yet">
        <div className="models">
          {mod.models.map((m) => (
            <ModelCard key={m.id} model={m} />
          ))}
        </div>
      </Panel>
    </>
  )
}
