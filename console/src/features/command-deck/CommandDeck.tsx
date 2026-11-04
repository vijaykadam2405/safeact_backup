import { Link, useParams } from 'react-router-dom'
import { RESOLVED_MODULES } from '@/registry'
import { useConsole } from '@/state/console'
import { useSession } from '@/auth/SessionProvider'
import { Icon } from '@/components/Icon'
import { Tag } from '@/components/primitives'

export function CommandDeck() {
  const { siteId } = useParams()
  const { enabled, assignment, load } = useConsole()
  const { isAdmin } = useSession()

  return (
    <>
      <div className="shead">
        <div className="ttl">
          <h1>Command deck</h1>
          <p>
            {load.armedCameras.length} cameras armed across {RESOLVED_MODULES.length} detection
            modules. Open a module to choose what each camera looks for. Use the plant information menu to view capacity and settings.
          </p>
        </div>
        {siteId && isAdmin(siteId) && <Link className="btn" to={`/site/${siteId}/command/new`}>Add model</Link>}
      </div>

      <div className="modcards">
        {RESOLVED_MODULES.map((mod) => {
          const flags = enabled[mod.id] ?? {}
          const on = mod.capabilities.filter((c) => flags[c.id]).length
          return (
            <Link key={mod.id} to={`/site/${siteId}/module/${mod.id}`} className="modcard">
              <div className="top">
                <Icon id={mod.icon} className="ic" />
                <Tag kind={mod.readiness}>{mod.readiness}</Tag>
              </div>
              <h4>{mod.name}</h4>
              <p>{mod.tagline}</p>
              <div className="bars">
                {mod.capabilities.map((c) => (
                  <i
                    key={c.id}
                    className={flags[c.id] ? 'on' : c.availability !== 'available' ? 'blocked' : ''}
                  />
                ))}
              </div>
              <div className="cnt">
                {on} of {mod.counts.total} on · {mod.counts.blocked} blocked ·{' '}
                {assignment[mod.id]?.length ?? 0} cameras
              </div>
            </Link>
          )
        })}
      </div>

    </>
  )
}
