import { InfoTooltip } from '@/components/InfoTooltip'
import { reportFailure } from '@/lib/notifications'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useParams, useSearchParams } from 'react-router-dom'
import { AlertTriangle, BookmarkPlus, Check, Cpu, LayoutGrid, List, Search, Server, Settings2, Sliders } from 'lucide-react'
import { useSession } from '@/auth/SessionProvider'
import { services } from '@/services'
import { cameraCompatibility, setAssignmentClass, type CameraAssignment } from '@/domain/camera'
import { createInstance } from '@/domain/model'
import { buildAssignmentsForProfile, SITE_AGENTS, type DeploymentProfile, type ZoneRule } from '@/domain/provisioning'
import { useAssignments, useCameras, useModelDefinitions, useModelInstances } from '@/hooks/data'
import { useConsole } from '@/state/console'
import { APPLIANCES, RESOLVED_MODULES } from '@/registry'
import { Panel, Tag } from '@/components/primitives'
import { EmptyState } from '@/components/KpiTile'
import { loadProfiles, loadZoneRules, saveCustomProfile, saveZoneRule } from './provisioningEngine'

/** Unified Control Room configurator: edge compute capacity, zone profile rules, & per-camera AI detection settings. */
export function Assignment({
  onEditCamera,
}: {
  onEditCamera?: (cameraId: string) => void
}) {
  const { siteId = '' } = useParams()
  const { isAdmin } = useSession()
  const admin = isAdmin(siteId)
  const { appliance, setApplianceId, liveFps, setLiveFps, load } = useConsole()

  const cameras = useCameras(siteId)
  const definitions = useModelDefinitions()
  const instances = useModelInstances(siteId)
  const assignments = useAssignments(siteId)

  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const [viewMode, setViewMode] = useState<'camera' | 'matrix'>('camera')
  const [camQuery, setCamQuery] = useState('')
  const [zoneFilter, setZoneFilter] = useState('')
  const [listPage, setListPage] = useState(1)
  const [showZoneRules, setShowZoneRules] = useState(false)
  const [profileList, setProfileList] = useState<DeploymentProfile[]>(() => loadProfiles(siteId))
  const [rules, setRules] = useState<ZoneRule[]>([])
  const [customNotice, setCustomNotice] = useState('')

  const list = cameras.data ?? []
  const defs = definitions.data ?? []
  const allAssignments = assignments.data ?? []
  const zones = useMemo(() => [...new Set(list.map(c => c.zone))].sort(), [list])

  useEffect(() => {
    setProfileList(loadProfiles(siteId))
    setRules(loadZoneRules(siteId, zones))
  }, [siteId, zones])

  const filteredCameras = useMemo(() => {
    const q = camQuery.trim().toLowerCase()
    return list.filter(
      c =>
        (!q || `${c.id} ${c.name} ${c.zone}`.toLowerCase().includes(q)) &&
        (!zoneFilter || c.zone === zoneFilter),
    )
  }, [list, camQuery, zoneFilter])

  useEffect(() => {
    setListPage(1)
  }, [camQuery, zoneFilter, viewMode])

  const camPageSize = viewMode === 'matrix' ? 25 : 40
  const totalPages = Math.max(1, Math.ceil(filteredCameras.length / camPageSize))
  const safePage = Math.min(listPage, totalPages)
  const pagedCameras = useMemo(
    () => filteredCameras.slice((safePage - 1) * camPageSize, safePage * camPageSize),
    [filteredCameras, safePage, camPageSize],
  )

  const picked = params.get('camera')
  const camera = list.find(item => item.id === picked) ?? filteredCameras[0] ?? list[0]

  const error = cameras.error || definitions.error || assignments.error
  if (error) return <p className="note warn" role="alert">{error}</p>
  if (!cameras.data || !definitions.data || !assignments.data) {
    return <p className="note" role="status">Loading models &amp; camera assignments…</p>
  }
  if (!camera) {
    return (
      <EmptyState title="No cameras registered yet">
        Register a camera in the Cameras tab first, then configure which AI models run on it here.
      </EmptyState>
    )
  }

  const selectCamera = (cameraId: string) => {
    const next = new URLSearchParams(params)
    next.set('camera', cameraId)
    setParams(next, { replace: true, state: location.state })
  }

  const reload = () => {
    assignments.reload()
    instances.reload()
  }

  const updateZoneRule = (nextRule: ZoneRule) => {
    saveZoneRule(siteId, nextRule)
    setRules(loadZoneRules(siteId, zones))
  }

  const assignModel = async (targetCamId: string, modelId: string, scopedModuleId?: string) => {
    const def = defs.find(item => item.id === modelId)
    if (!def) return
    const instance =
      instances.data?.find(item => item.modelId === modelId) ??
      (await services.models.saveInstance({ ...createInstance(def, siteId), enabled: true }))

    const primary = primaryModuleOf(def)
    const moduleTargets = scopedModuleId
      ? [scopedModuleId]
      : primary
        ? [primary]
        : [undefined]

    for (const moduleId of moduleTargets) {
      await services.cameras.saveAssignment(siteId, {
        cameraId: targetCamId,
        instanceId: instance.id,
        moduleId,
        enabledClasses: def.classes.filter(item => item.enabled).map(item => item.id),
        thresholdOverrides: {},
      })
    }
    reload()
  }

  const unassignModel = async (targetCamId: string, instanceId: string, moduleId?: string) => {
    await services.cameras.removeAssignment(siteId, targetCamId, instanceId, moduleId)
    reload()
  }

  const toggleClass = async (targetCamId: string, instanceId: string, classId: string, scopedModuleId?: string) => {
    const variants = allAssignments.filter(
      item =>
        item.cameraId === targetCamId &&
        item.instanceId === instanceId &&
        (!scopedModuleId || item.moduleId === undefined || item.moduleId === scopedModuleId),
    )
    const enabled = !variants.some(item => item.enabledClasses.includes(classId))
    for (const variant of variants) {
      await services.cameras.saveAssignment(siteId, setAssignmentClass(variant, classId, enabled))
    }
    reload()
  }

  const primaryModuleOf = (def: typeof defs[number]) =>
    def.moduleIds.find(id => RESOLVED_MODULES.some(m => m.id === id)) ?? def.moduleIds[0]

  const toggleModuleForCamera = async (targetCamId: string, moduleId: string) => {
    const camObj = list.find(c => c.id === targetCamId)
    if (!camObj) return
    const moduleModels = defs.filter(d => primaryModuleOf(d) === moduleId && d.status !== 'absent')
    const currentInModule = allAssignments.filter(
      a => a.cameraId === targetCamId && (a.moduleId === moduleId || moduleModels.some(m => `${siteId}:${m.id}` === a.instanceId)),
    )

    if (currentInModule.length > 0) {
      for (const asg of currentInModule) {
        await services.cameras.removeAssignment(siteId, targetCamId, asg.instanceId, asg.moduleId ?? moduleId)
      }
      reload()
      return
    }

    const compatible = moduleModels.filter(def => def.classes.length > 0 && cameraCompatibility(camObj, def).ok)
    for (const def of compatible) {
      await assignModel(targetCamId, def.id, moduleId)
    }
  }

  const applyProfileToCamera = async (targetCamId: string, profileId: string) => {
    const profile = profileList.find(p => p.id === profileId)
    if (!profile) return
    const nextAssignments = buildAssignmentsForProfile(siteId, targetCamId, profile, defs)
    await services.cameras.saveAssignmentsBatch(siteId, nextAssignments)
    reload()
    setCustomNotice(`Applied "${profile.name}" to ${targetCamId}.`)
  }

  const saveCameraAsCustomProfile = () => {
    const myAsgs = allAssignments.filter(a => a.cameraId === camera.id)
    if (myAsgs.length === 0) return
    const name = window.prompt('Name this reusable profile:', `${camera.zone} Custom Profile`)
    if (!name?.trim()) return
    const byMod = new Map<string, { modelIds: string[]; conf: number }>()
    for (const a of myAsgs) {
      const modId = a.moduleId ?? 'ppe'
      const mId = a.instanceId.replace(`${siteId}:`, '')
      const prev = byMod.get(modId) ?? { modelIds: [], conf: 0.55 }
      if (!prev.modelIds.includes(mId)) prev.modelIds.push(mId)
      const val = Object.values(a.thresholdOverrides)[0]
      if (typeof val === 'number') prev.conf = val
      byMod.set(modId, prev)
    }
    const profile: DeploymentProfile = {
      id: `custom-${Date.now()}`,
      name: name.trim(),
      description: `Custom profile saved from ${camera.id} (${camera.zone})`,
      modules: [...byMod.entries()].map(([moduleId, val]) => ({
        moduleId,
        modelIds: val.modelIds,
        minConfidence: val.conf,
      })),
    }
    setProfileList(saveCustomProfile(siteId, profile))
    setCustomNotice(`Saved profile "${profile.name}".`)
  }

  const cameraMine = allAssignments.filter(item => item.cameraId === camera.id)
  const gpuPctRounded = Math.min(100, Math.round(load.gpuPct))
  const loadState = load.gpuPct >= 90 ? 'crit' : load.gpuPct >= 70 ? 'warn' : ''
  const recommendedNodes = Math.max(1, Math.ceil(Math.max(load.armedCameras.length, 1) / appliance.shardAbove))

  // Enforce 1 sub-model -> 1 main module on Assignment so no model renders twice across groups.
  const groupedModules = RESOLVED_MODULES.map(mod => {
    const models = defs.filter(
      def =>
        primaryModuleOf(def) === mod.id &&
        (def.status !== 'absent' ||
          cameraMine.some(a => a.instanceId === `${siteId}:${def.id}` && (a.moduleId === undefined || a.moduleId === mod.id))),
    )
    return { module: mod, models }
  }).filter(group => group.models.length > 0)

  const unassignedDefs = defs.filter(
    def =>
      def.moduleIds.length === 0 &&
      (def.status !== 'absent' || cameraMine.some(a => a.instanceId === `${siteId}:${def.id}`)),
  )

  return (
    <div className="cr-config-stack">
      {/* Unified Edge Compute & Analysis Rate Header */}
      <Panel title="Edge Appliance & Compute Budget" hint="live capacity across all configured camera pipelines">
        <div className="cr-compute-bar">
          <label>
            Appliance
            <select value={appliance.id} disabled={!admin} onChange={e => setApplianceId(e.target.value)}>
              {APPLIANCES.map(item => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </label>

          <div className="cr-fps-group">
            <span>Sampling rate</span>
            <div className="cr-segmented" role="group" aria-label="Inference frame rate">
              {([1, 2, 5] as const).map(fps => (
                <button
                  key={fps}
                  type="button"
                  disabled={!admin}
                  className={liveFps === fps ? 'on' : ''}
                  onClick={() => setLiveFps(fps)}
                >
                  {fps} fps
                </button>
              ))}
            </div>
          </div>

          <div className="cr-compute-meter">
            <div className="cr-compute-stats">
              <span>
                <Cpu size={13} aria-hidden="true" /> <strong className="num">{load.armedCameras.length}/{list.length}</strong> cameras running AI
              </span>
              <span className="num">{load.ingestMbps.toFixed(1)} Mbps ingest</span>
              <span className="num"><strong>{load.gpuPct.toFixed(0)}%</strong> GPU</span>
              {recommendedNodes > 1 && (
                <span className="cr-shard-inline">Requires {recommendedNodes} × {appliance.name}</span>
              )}
            </div>
            <div className={`meter ${loadState}`} aria-label={`GPU usage ${gpuPctRounded}%`}>
              <i style={{ width: `${gpuPctRounded}%` }} />
            </div>
          </div>

          <button
            type="button"
            className={`btn ghost cr-rules-toggle ${showZoneRules ? 'on' : ''}`}
            onClick={() => setShowZoneRules(prev => !prev)}
          >
            <Sliders size={14} aria-hidden="true" />
            <span>Zone Auto-Rules ({rules.length})</span>
          </button>

          <div className="cr-segmented" role="group" aria-label="Configuration view">
            <button
              type="button"
              className={viewMode === 'camera' ? 'on' : ''}
              onClick={() => setViewMode('camera')}
            >
              <List size={14} aria-hidden="true" />
              <span>Per-Camera</span>
            </button>
            <button
              type="button"
              className={viewMode === 'matrix' ? 'on' : ''}
              onClick={() => setViewMode('matrix')}
            >
              <LayoutGrid size={14} aria-hidden="true" />
              <span>Matrix</span>
            </button>
          </div>
        </div>
      </Panel>

      {/* Zone-to-Profile Auto Rules & Site Agents */}
      {showZoneRules && (
        <Panel title="Location-Aware Zone Auto-Assignment & Agents" hint="applied automatically when cameras are imported or scanned">
          <div className="tblwrap">
            <table>
              <thead>
                <tr>
                  <th>Work Area / Zone</th>
                  <th>Auto-Applied Deployment Profile</th>
                  <th>Concurrent Probe Limit</th>
                  <th>Probe Execution Agent</th>
                </tr>
              </thead>
              <tbody>
                {rules.map(rule => (
                  <tr key={rule.zone}>
                    <td><strong>{rule.zone}</strong></td>
                    <td>
                      <select
                        aria-label={`Profile for ${rule.zone}`}
                        disabled={!admin}
                        value={rule.profileId}
                        onChange={e => updateZoneRule({ ...rule, profileId: e.target.value })}
                      >
                        {profileList.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                    </td>
                    <td>
                      <select
                        aria-label={`Concurrency cap for ${rule.zone}`}
                        disabled={!admin}
                        value={rule.concurrencyLimit}
                        onChange={e => updateZoneRule({ ...rule, concurrencyLimit: Number(e.target.value) })}
                      >
                        {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n} probes / batch</option>)}
                      </select>
                    </td>
                    <td>
                      <div className="cr-agent-select">
                        <Server size={13} aria-hidden="true" />
                        <select
                          aria-label={`Agent for ${rule.zone}`}
                          disabled={!admin}
                          value={rule.agentId}
                          onChange={e => updateZoneRule({ ...rule, agentId: e.target.value })}
                        >
                          {SITE_AGENTS.map(a => <option key={a.id} value={a.id}>{a.name} ({a.location})</option>)}
                        </select>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {customNotice && (
        <p role="status" className="note cr-notice-bar">
          {customNotice} <button type="button" className="linkbtn" onClick={() => setCustomNotice('')}>Dismiss</button>
        </p>
      )}

      {viewMode === 'camera' ? (
        <div className="cr-split-config">
          {/* Left Pane: Camera Selector (Paginated for 400+ scale) */}
          <aside className="cr-cam-sidebar" aria-label="Camera list">
            <div className="cr-cam-sidebar-tools">
              <label className="control-search cr-cam-search">
                <Search size={14} aria-hidden="true" />
                <input
                  type="search"
                  placeholder="Filter cameras..."
                  value={camQuery}
                  onChange={e => setCamQuery(e.target.value)}
                />
              </label>
              <select aria-label="Filter list by area" value={zoneFilter} onChange={e => setZoneFilter(e.target.value)}>
                <option value="">All zones ({list.length})</option>
                {zones.map(z => <option key={z} value={z}>{z}</option>)}
              </select>
            </div>

            <div className="cr-cam-list" role="listbox" aria-label="Select camera to configure">
              {pagedCameras.map(item => {
                const asgs = allAssignments.filter(a => a.cameraId === item.id)
                const activeCount = new Set(asgs.map(a => a.instanceId)).size
                const checkCount = asgs.reduce((sum, a) => sum + a.enabledClasses.length, 0)
                const selected = item.id === camera.id

                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className={`cr-cam-item ${selected ? 'selected' : ''}`}
                    onClick={() => selectCamera(item.id)}
                  >
                    <div className="cr-cam-item-top">
                      <span className={`cr-dot ${item.status}`} aria-hidden="true" />
                      <strong>{item.id} · {item.name}</strong>
                    </div>
                    <div className="cr-cam-item-sub">
                      <span>{item.zone}</span>
                      <span className="num">
                        {activeCount > 0 ? `${activeCount} models · ${checkCount} checks` : 'Unassigned'}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>

            {totalPages > 1 && (
              <div className="cr-sidebar-pager">
                <button type="button" className="linkbtn" disabled={safePage <= 1} onClick={() => setListPage(p => Math.max(1, p - 1))}>Prev</button>
                <span className="num">{safePage}/{totalPages} ({filteredCameras.length})</span>
                <button type="button" className="linkbtn" disabled={safePage >= totalPages} onClick={() => setListPage(p => Math.min(totalPages, p + 1))}>Next</button>
              </div>
            )}
          </aside>

          {/* Right Pane: Module & Model Pipeline Configurator for Selected Camera */}
          <div className="cr-cam-canvas">
            <header className="cr-cam-banner">
              <div>
                <h2>{camera.id} · {camera.name}</h2>
                <p>
                  <span>{camera.zone}</span>
                  <span>·</span>
                  <span className="num">{camera.width}×{camera.height} @ {camera.fps} fps</span>
                  <span>·</span>
                  <span>{camera.protocol.toUpperCase()}</span>
                  {camera.mmPerPx && (
                    <>
                      <span>·</span>
                      <span className="num">{camera.mmPerPx} mm/px calibrated</span>
                    </>
                  )}
                </p>
              </div>
              <div className="cr-cam-banner-actions">
                <Tag kind={camera.status === 'online' ? 'ready' : camera.status === 'degraded' ? 'degraded' : 'planned'}>
                  {camera.status}
                </Tag>
                {admin && (
                  <select
                    aria-label="Apply deployment profile to camera"
                    defaultValue=""
                    onChange={e => {
                      if (e.target.value) void applyProfileToCamera(camera.id, e.target.value).catch(reportFailure)
                      e.target.value = ''
                    }}
                  >
                    <option value="">Apply profile…</option>
                    {profileList.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                )}
                {admin && cameraMine.length > 0 && (
                  <button type="button" className="btn ghost" onClick={saveCameraAsCustomProfile}>
                    <BookmarkPlus size={14} aria-hidden="true" />
                    <span>Save profile</span>
                  </button>
                )}
                {onEditCamera && admin && (
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => onEditCamera(camera.id)}
                  >
                    <Settings2 size={14} aria-hidden="true" />
                    <span>Edit stream</span>
                  </button>
                )}
              </div>
            </header>

            {picked && picked !== camera.id && (
              <p role="status" className="note">Camera {picked} is unavailable. Showing {camera.id}.</p>
            )}

            <div className="cr-modules-config">
              <h2>Model selection</h2>
              {groupedModules.map(({ module, models }) => (
                <section key={module.id} className="cr-module-group">
                  <header className="cr-module-group-head">
                    <div>
                      <h3>{module.name}</h3>
                      <InfoTooltip title={module.name} description={module.blurb} />
                    </div>
                    <Tag kind={module.readiness}>{module.readiness}</Tag>
                  </header>

                  <div className="cr-model-cards">
                    {models.map(def => {
                      const fit = cameraCompatibility(camera, def)
                      const instanceId = `${siteId}:${def.id}`
                      const assignedVariants = cameraMine.filter(
                        a => a.instanceId === instanceId,
                      )
                      const isAssigned = assignedVariants.length > 0
                      const enabledClassSet = new Set(assignedVariants.flatMap(a => a.enabledClasses))

                      return (
                        <div key={`${module.id}:${def.id}`} className={`cr-model-card ${isAssigned ? 'assigned' : ''}`}>
                          <div className="cr-model-head">
                            <div>
                              <div className="cr-model-title">
                                <strong>{def.name}</strong>
                                <span className="num">v{def.version} · {def.kind}</span>
                              </div>
                              {!fit.ok && (
                                <p className="cr-compat-warn">
                                  <AlertTriangle size={13} aria-hidden="true" />
                                  <span>Not compatible: {fit.reasons.join('; ')}</span>
                                </p>
                              )}
                            </div>

                            {admin && (
                              <button
                                type="button"
                                className={`cr-assign-toggle ${isAssigned ? 'on' : ''}`}
                                disabled={!isAssigned && !fit.ok}
                                onClick={() =>
                                  void (isAssigned
                                    ? unassignModel(camera.id, instanceId, module.id)
                                    : assignModel(camera.id, def.id, module.id)).catch(reportFailure)
                                }
                              >
                                {isAssigned ? (
                                  <>
                                    <Check size={14} aria-hidden="true" />
                                    <span>Assigned</span>
                                  </>
                                ) : (
                                  <span>Assign to camera</span>
                                )}
                              </button>
                            )}
                          </div>

                          {isAssigned && def.classes.length > 0 && (
                            <div className="cr-model-body">
                              <div className="cr-classes-row">
                                <span className="cr-field-label">Enabled Detections ({enabledClassSet.size}/{def.classes.length})</span>
                                <div className="cr-class-chips">
                                  {def.classes.map(cls => {
                                    const active = enabledClassSet.has(cls.id)
                                    return (
                                      <label key={cls.id} className={`cr-class-chip ${active ? 'on' : ''}`}>
                                        <input
                                          type="checkbox"
                                          disabled={!admin}
                                          checked={active}
                                          onChange={() => void toggleClass(camera.id, instanceId, cls.id, module.id).catch(reportFailure)}
                                        />
                                        <span>{cls.label}</span>
                                      </label>
                                    )
                                  })}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </section>
              ))}

              {unassignedDefs.length > 0 && (
                <section className="cr-module-group">
                  <header className="cr-module-group-head">
                    <div>
                      <h3>Custom / Standalone Models</h3>
                      <p>Model definitions not linked to a specific module.</p>
                    </div>
                  </header>
                  <div className="cr-model-cards">
                    {unassignedDefs.map(def => {
                      const fit = cameraCompatibility(camera, def)
                      const instanceId = `${siteId}:${def.id}`
                      const isAssigned = cameraMine.some(a => a.instanceId === instanceId)
                      return (
                        <div key={def.id} className={`cr-model-card ${isAssigned ? 'assigned' : ''}`}>
                          <div className="cr-model-head">
                            <div>
                              <div className="cr-model-title">
                                <strong>{def.name}</strong>
                                <span className="num">v{def.version}</span>
                              </div>
                              {!fit.ok && <p className="cr-compat-warn">{fit.reasons.join('; ')}</p>}
                            </div>
                            {admin && (
                              <button
                                type="button"
                                className={`cr-assign-toggle ${isAssigned ? 'on' : ''}`}
                                disabled={!isAssigned && !fit.ok}
                                onClick={() =>
                                  void (isAssigned
                                    ? unassignModel(camera.id, instanceId)
                                    : assignModel(camera.id, def.id)).catch(reportFailure)
                                }
                              >
                                {isAssigned ? 'Assigned' : 'Assign to camera'}
                              </button>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Matrix Overview (Paginated for 400+ scale) */
        <Panel title="Camera × Module Matrix" hint={`${filteredCameras.length} cameras · click any cell to toggle module inference`}>
          <div className="toolrow cr-cameras-bar">
            <label className="control-search">
              <Search size={14} aria-hidden="true" />
              <input type="search" placeholder="Filter matrix cameras..." value={camQuery} onChange={e => setCamQuery(e.target.value)} />
            </label>
            <select aria-label="Filter matrix by zone" value={zoneFilter} onChange={e => setZoneFilter(e.target.value)}>
              <option value="">All zones</option>
              {zones.map(z => <option key={z} value={z}>{z}</option>)}
            </select>
          </div>
          <div className="tblwrap">
            <table className="cr-matrix-table">
              <thead>
                <tr>
                  <th>Camera</th>
                  <th>Area</th>
                  {RESOLVED_MODULES.map(m => (
                    <th key={m.id}>{m.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pagedCameras.map(cam => (
                  <tr key={cam.id}>
                    <td>
                      <button
                        type="button"
                        className="linkbtn"
                        onClick={() => {
                          selectCamera(cam.id)
                          setViewMode('camera')
                        }}
                      >
                        <strong>{cam.id}</strong> {cam.name}
                      </button>
                    </td>
                    <td>{cam.zone}</td>
                    {RESOLVED_MODULES.map(mod => {
                      const modDefs = defs.filter(d => primaryModuleOf(d) === mod.id && d.status !== 'absent' && d.classes.length > 0)
                      const activeAsgs: CameraAssignment[] = allAssignments.filter(
                        a => a.cameraId === cam.id && (a.moduleId === mod.id || modDefs.some(d => `${siteId}:${d.id}` === a.instanceId)),
                      )
                      const compatibleCount = modDefs.filter(d => cameraCompatibility(cam, d).ok).length
                      const on = activeAsgs.length > 0

                      return (
                        <td key={mod.id}>
                          {modDefs.length === 0 ? (
                            <span className="note">—</span>
                          ) : compatibleCount === 0 && !on ? (
                            <span className="cr-matrix-cell blocked" title="Camera does not meet module hardware or calibration requirements">
                              Incompatible
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!admin}
                              className={`cr-matrix-btn ${on ? 'on' : ''}`}
                              onClick={() => void toggleModuleForCamera(cam.id, mod.id).catch(reportFailure)}
                            >
                              {on ? 'Active' : 'Off'}
                            </button>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="cr-pagination">
              <span>Showing <strong className="num">{(safePage - 1) * camPageSize + 1}–{Math.min(safePage * camPageSize, filteredCameras.length)}</strong> of <strong className="num">{filteredCameras.length}</strong></span>
              <div className="cr-page-controls">
                <button type="button" className="btn ghost" disabled={safePage <= 1} onClick={() => setListPage(p => Math.max(1, p - 1))}>Prev</button>
                <span className="num">Page {safePage} / {totalPages}</span>
                <button type="button" className="btn ghost" disabled={safePage >= totalPages} onClick={() => setListPage(p => Math.min(totalPages, p + 1))}>Next</button>
              </div>
            </div>
          )}
        </Panel>
      )}
    </div>
  )
}
