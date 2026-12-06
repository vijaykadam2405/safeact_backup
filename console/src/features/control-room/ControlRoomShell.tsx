import { useEffect, useState, type KeyboardEvent } from 'react'
import { controlTabs as TABS } from './navigationTabs'
import { Camera, Cpu } from 'lucide-react'
import { useLocation, useParams, useSearchParams } from 'react-router-dom'
import { InfoTooltip } from '@/components/InfoTooltip'
import { useCameras } from '@/hooks/data'
import { useConsole } from '@/state/console'
import { LiveWall } from './ControlRoom'
import { CameraInventory } from './CameraInventory'
import { Assignment } from './Assignment'
import { CameraHealth } from './CameraHealth'
import { LiveProvisioningPanel } from './LiveProvisioningPanel'
import { subscribeProvisioning, type ProvisioningSummary } from './provisioningEngine'

export type ControlTabId = (typeof TABS)[number]['id']

/** Control room: the single hub for camera setup, bulk onboarding, live feeds, and AI model assignment. */
export function ControlRoom() {
  const { siteId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const cameras = useCameras(siteId)
  const { appliance, load } = useConsole()
  const [jobSummary, setJobSummary] = useState<ProvisioningSummary | null>(null)

  useEffect(() => subscribeProvisioning(siteId, setJobSummary), [siteId])

  const rawTab = params.get('tab')
  const normalizedTab = rawTab === 'assignment' ? 'models' : rawTab
  const tab: ControlTabId = TABS.find(item => item.id === normalizedTab)?.id ?? 'live'

  const cameraList = cameras.data ?? []
  const onlineCount = cameraList.filter(c => c.status === 'online').length
  const gpuTone = load.gpuPct >= 90 ? 'crit' : load.gpuPct >= 70 ? 'warn' : 'ok'

  const selectTab = (id: ControlTabId, extra?: Record<string, string>) => {
    const next = new URLSearchParams(params)
    if (id === 'live') next.delete('tab')
    else next.set('tab', id)
    if (extra) {
      for (const [k, v] of Object.entries(extra)) {
        if (v) next.set(k, v)
        else next.delete(k)
      }
    }
    setParams(next, { state })
  }

  const switchWithKeyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = TABS.findIndex(item => item.id === tab)
    let next: number
    switch (event.key) {
      case 'ArrowLeft': next = (current + TABS.length - 1) % TABS.length; break
      case 'ArrowRight': next = (current + 1) % TABS.length; break
      case 'Home': next = 0; break
      case 'End': next = TABS.length - 1; break
      default: return
    }
    event.preventDefault()
    event.currentTarget.querySelectorAll('button')[next]?.focus()
    selectTab(TABS[next].id)
  }

  const jobRunning = jobSummary && (jobSummary.status === 'running' || jobSummary.status === 'load_paused')

  return (
    <section className="control-room" aria-labelledby="control-room-heading">
      <header className="control-heading">
        <div className="control-heading-title">
          <div className="title-with-info">
            <h1 id="control-room-heading">Control Room</h1>
            <InfoTooltip
              title="Control Room"
              description="Centralized workspace for camera inventory, batch provisioning, model assignment, live video monitoring, and stream diagnostics."
            />
          </div>
          <p className="control-subtitle">
            Register cameras, assign AI detection pipelines, and monitor live plant streams.
          </p>
        </div>

        <div className="control-head-telemetry" aria-label="Plant compute and camera summary">
          {jobRunning && (
            <button
              type="button"
              className="cr-pill cr-pill-warn"
              onClick={() => selectTab('cameras')}
              title="View live background onboarding progress"
            >
              <span className="num">
                Queue: <strong>{jobSummary.done}/{jobSummary.total}</strong> ({jobSummary.pct}%)
              </span>
            </button>
          )}
          <div className="cr-pill">
            <Camera size={14} aria-hidden="true" />
            <span>
              <strong className="num">{onlineCount}/{cameraList.length}</strong> online
            </span>
          </div>
          <div className={`cr-pill cr-pill-${gpuTone}`}>
            <Cpu size={14} aria-hidden="true" />
            <span>
              {appliance.name} · <strong className="num">{load.gpuPct.toFixed(0)}%</strong> GPU
            </span>
          </div>
        </div>
      </header>

      <div className="control-tabs" role="tablist" aria-label="Control room sections" onKeyDown={switchWithKeyboard}>
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            id={`control-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls="control-panel"
            tabIndex={tab === id ? 0 : -1}
            onClick={() => selectTab(id)}
          >
            <Icon size={16} aria-hidden="true" />
            <span>{label}</span>
            {id === 'cameras' && cameraList.length > 0 && (
              <span className="cr-tab-count num">{cameraList.length}</span>
            )}
          </button>
        ))}
      </div>

      {tab !== 'live' && (
        <LiveProvisioningPanel
          siteId={siteId}
          onFixCamera={(cameraId) => selectTab('cameras', { edit: cameraId })}
        />
      )}

      <div className="control-panel" id="control-panel" role="tabpanel" aria-labelledby={`control-tab-${tab}`} tabIndex={0}>
        {tab === 'live' && <LiveWall onConfigureCamera={(cameraId) => selectTab('models', { camera: cameraId })} />}
        {tab === 'cameras' && <CameraInventory onConfigureModels={(cameraId) => selectTab('models', { camera: cameraId })} />}
        {tab === 'models' && <Assignment onEditCamera={(cameraId) => selectTab('cameras', { edit: cameraId })} />}
        {tab === 'health' && <CameraHealth onConfigureCamera={(cameraId) => selectTab('cameras', { edit: cameraId })} />}
      </div>
    </section>
  )
}
