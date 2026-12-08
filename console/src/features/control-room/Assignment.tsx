import { InfoTooltip } from '@/components/InfoTooltip'
import { reportFailure } from '@/lib/notifications'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useParams, useSearchParams } from 'react-router-dom'
import { AlertTriangle, Check, Layers, Power, Search, Settings2 } from 'lucide-react'
import { useSession } from '@/auth/SessionProvider'
import { services } from '@/services'
import { cameraCompatibility, setAssignmentClass } from '@/domain/camera'
import { createInstance } from '@/domain/model'
import { useAssignments, useCameras, useModelDefinitions, useModelInstances } from '@/hooks/data'
import { RESOLVED_MODULES } from '@/registry'
import { Panel, Tag } from '@/components/primitives'

/** Control Room AI Models & Sub-models Configurator: clear 2-level assignment per camera. */
export function Assignment({
  onEditCamera,
}: {
  onEditCamera?: (cameraId: string) => void
}) {
  const { siteId = '' } = useParams()
  const { isAdmin } = useSession()
  const admin = isAdmin(siteId)

  const cameras = useCameras(siteId)
  const definitions = useModelDefinitions()
  const instances = useModelInstances(siteId)
  const assignments = useAssignments(siteId)

  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const [camQuery, setCamQuery] = useState('')
  const [zoneFilter, setZoneFilter] = useState('')
  const [listPage, setListPage] = useState(1)
  const [selectedAiModelId, setSelectedAiModelId] = useState<string>('')

  const list = cameras.data ?? []
  const defs = definitions.data ?? []
  const allAssignments = assignments.data ?? []
  const zones = useMemo(() => [...new Set(list.map(c => c.zone))].sort(), [list])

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
  }, [camQuery, zoneFilter])

  const camPageSize = 40
  const totalPages = Math.max(1, Math.ceil(filteredCameras.length / camPageSize))
  const safePage = Math.min(listPage, totalPages)
  const pagedCameras = useMemo(
    () => filteredCameras.slice((safePage - 1) * camPageSize, safePage * camPageSize),
    [filteredCameras, safePage],
  )

  const picked = params.get('camera')
  const camera = list.find(item => item.id === picked) ?? filteredCameras[0] ?? list[0]

  const primaryModuleOf = (def: typeof defs[number]) =>
    def.moduleIds.find(id => RESOLVED_MODULES.some(m => m.id === id)) ?? def.moduleIds[0]

  const cameraMine = useMemo(
    () => (camera ? allAssignments.filter(item => item.cameraId === camera.id) : []),
    [allAssignments, camera],
  )

  const aiModelGroups = useMemo(() => {
    const groups = RESOLVED_MODULES.map(mod => {
      const submodels = defs.filter(
        def =>
          primaryModuleOf(def) === mod.id &&
          (def.status !== 'absent' ||
            cameraMine.some(a => a.instanceId === `${siteId}:${def.id}` && (a.moduleId === undefined || a.moduleId === mod.id))),
      )
      const activeCount = submodels.filter(def =>
        cameraMine.some(a => a.instanceId === `${siteId}:${def.id}`),
      ).length
      return {
        id: mod.id,
        name: mod.name,
        blurb: mod.blurb,
        readiness: mod.readiness,
        submodels,
        activeCount,
      }
    }).filter(group => group.submodels.length > 0)

    const standalone = defs.filter(
      def =>
        !primaryModuleOf(def) &&
        (def.status !== 'absent' || cameraMine.some(a => a.instanceId === `${siteId}:${def.id}`)),
    )
    if (standalone.length > 0) {
      groups.push({
        id: 'standalone',
        name: 'Standalone Sub-models',
        blurb: 'Additional detection sub-models not tied to a single main AI model.',
        readiness: 'ready' as const,
        submodels: standalone,
        activeCount: standalone.filter(def => cameraMine.some(a => a.instanceId === `${siteId}:${def.id}`)).length,
      })
    }
    return groups
  }, [defs, cameraMine, siteId])

  const activeGroup = useMemo(
    () => aiModelGroups.find(g => g.id === selectedAiModelId) ?? aiModelGroups.find(g => g.activeCount > 0) ?? aiModelGroups[0],
    [aiModelGroups, selectedAiModelId],
  )

  const error = cameras.error || definitions.error || assignments.error
  if (error) return <p className="note warn" role="alert">{error}</p>
  if (!cameras.data || !definitions.data || !assignments.data) {
    return <p className="note" role="status">Loading AI models &amp; sub-models…</p>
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

  const assignSubmodel = async (targetCamId: string, modelId: string, scopedModuleId?: string) => {
    const def = defs.find(item => item.id === modelId)
    if (!def) return
    const instance =
      instances.data?.find(item => item.modelId === modelId) ??
      (await services.models.saveInstance({ ...createInstance(def, siteId), enabled: true }))

    const primary = primaryModuleOf(def)
    const moduleTargets = scopedModuleId && scopedModuleId !== 'standalone'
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

  const unassignSubmodel = async (targetCamId: string, instanceId: string, moduleId?: string) => {
    await services.cameras.removeAssignment(siteId, targetCamId, instanceId, moduleId === 'standalone' ? undefined : moduleId)
    reload()
  }

  const toggleClass = async (targetCamId: string, instanceId: string, classId: string, scopedModuleId?: string) => {
    const variants = allAssignments.filter(
      item =>
        item.cameraId === targetCamId &&
        item.instanceId === instanceId &&
        (!scopedModuleId || scopedModuleId === 'standalone' || item.moduleId === undefined || item.moduleId === scopedModuleId),
    )
    const enabled = !variants.some(item => item.enabledClasses.includes(classId))
    for (const variant of variants) {
      await services.cameras.saveAssignment(siteId, setAssignmentClass(variant, classId, enabled))
    }
    reload()
  }

  const toggleMainAiModel = async (targetCamId: string, groupId: string) => {
    const group = aiModelGroups.find(g => g.id === groupId)
    if (!group) return
    const currentInGroup = cameraMine.filter(a =>
      group.submodels.some(s => `${siteId}:${s.id}` === a.instanceId),
    )

    if (currentInGroup.length > 0) {
      for (const asg of currentInGroup) {
        await services.cameras.removeAssignment(siteId, targetCamId, asg.instanceId, asg.moduleId ?? (groupId === 'standalone' ? undefined : groupId))
      }
      reload()
      return
    }

    const compatible = group.submodels.filter(def => cameraCompatibility(camera, def).ok)
    for (const def of compatible) {
      await assignSubmodel(targetCamId, def.id, groupId)
    }
  }

  return (
    <div className="cr-config-stack">
      <div className="cr-split-config">
        {/* Left Pane: Camera Selector */}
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
              const activeSubs = new Set(asgs.map(a => a.instanceId)).size
              const activeMains = aiModelGroups.filter(g =>
                g.submodels.some(s => asgs.some(a => a.instanceId === `${siteId}:${s.id}`)),
              ).length
              const selected = item.id === camera?.id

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
                      {activeSubs > 0 ? `${activeMains} AI · ${activeSubs} sub` : 'Unassigned'}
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

        {/* Right Pane: Clean 2-Tier AI Models -> Sub-models Configurator */}
        <div className="cr-cam-canvas">
          {!camera ? <>
            <Panel title="Camera"><p className="note">—</p></Panel>
            <Panel title="1 · AI Models"><p className="note">—</p></Panel>
            <Panel title="2 · Sub-models"><p className="note">—</p></Panel>
          </> : <><header className="cr-cam-banner">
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

          {/* Tier 1: Main AI Models */}
          <Panel title="1 · AI Models" hint="Select a main AI model to configure its sub-models">
            <div className="cr-ai-models-grid" role="tablist" aria-label="Main AI models">
              {aiModelGroups.map(group => {
                const isSelected = activeGroup?.id === group.id
                const isActive = group.activeCount > 0
                return (
                  <button
                    key={group.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`cr-ai-model-tab ${isSelected ? 'selected' : ''} ${isActive ? 'active' : ''}`}
                    onClick={() => setSelectedAiModelId(group.id)}
                  >
                    <div className="cr-ai-model-tab-top">
                      <span className={`cr-ai-dot ${isActive ? 'on' : ''}`} aria-hidden="true" />
                      <strong>{group.name}</strong>
                    </div>
                    <div className="cr-ai-model-tab-meta">
                      <span className="num">
                        {group.activeCount}/{group.submodels.length} sub-models
                      </span>
                      <Tag kind={group.readiness}>{group.readiness}</Tag>
                    </div>
                  </button>
                )
              })}
            </div>
          </Panel>

          {/* Tier 2: Sub-models of Selected Main AI Model */}
          {!activeGroup && <Panel title="2 · Sub-models"><p className="note">—</p></Panel>}
          {activeGroup && (
            <section className="cr-submodels-panel" aria-label={`Sub-models for ${activeGroup.name}`}>
              <header className="cr-submodels-head">
                <div className="cr-submodels-title">
                  <div className="title-with-info">
                    <Layers size={15} aria-hidden="true" />
                    <h3>2 · Sub-models · {activeGroup.name}</h3>
                    <InfoTooltip title={activeGroup.name} description={activeGroup.blurb} />
                  </div>
                  <p>{activeGroup.blurb}</p>
                </div>

                {admin && (
                  <button
                    type="button"
                    className={`btn ${activeGroup.activeCount > 0 ? 'ghost' : ''}`}
                    onClick={() => void toggleMainAiModel(camera.id, activeGroup.id).catch(reportFailure)}
                  >
                    <Power size={14} aria-hidden="true" />
                    <span>{activeGroup.activeCount > 0 ? 'Disable AI model' : 'Enable compatible sub-models'}</span>
                  </button>
                )}
              </header>

              <div className="cr-submodel-list">
                {activeGroup.submodels.map(def => {
                  const fit = cameraCompatibility(camera, def)
                  const instanceId = `${siteId}:${def.id}`
                  const assignedVariants = cameraMine.filter(a => a.instanceId === instanceId)
                  const isAssigned = assignedVariants.length > 0
                  const enabledClassSet = new Set(assignedVariants.flatMap(a => a.enabledClasses))

                  return (
                    <article key={`${activeGroup.id}:${def.id}`} className={`cr-submodel-card ${isAssigned ? 'assigned' : ''}`}>
                      <div className="cr-submodel-top">
                        <div className="cr-submodel-info">
                          <div className="cr-submodel-name">
                            <strong>{def.name}</strong>
                            <span className="num">v{def.version} · {def.kind}</span>
                          </div>
                          {!fit.ok && (
                            <p className="cr-compat-warn">
                              <AlertTriangle size={13} aria-hidden="true" />
                              <span>Not compatible: {fit.reasons.join('; ')}</span>
                            </p>
                          )}
                          {!isAssigned && def.classes.length > 0 && (
                            <p className="cr-submodel-preview">
                              Detects: {def.classes.map(c => c.label).join(', ')}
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
                                ? unassignSubmodel(camera.id, instanceId, activeGroup.id)
                                : assignSubmodel(camera.id, def.id, activeGroup.id)).catch(reportFailure)
                            }
                          >
                            {isAssigned ? (
                              <>
                                <Check size={14} aria-hidden="true" />
                                <span>Assigned</span>
                              </>
                            ) : (
                              <span>Assign sub-model</span>
                            )}
                          </button>
                        )}
                      </div>

                      {isAssigned && def.classes.length > 0 && (
                        <div className="cr-submodel-detections">
                          <span className="cr-field-label">
                            Enabled detections (<span className="num">{enabledClassSet.size}/{def.classes.length}</span>)
                          </span>
                          <div className="cr-class-chips">
                            {def.classes.map(cls => {
                              const active = enabledClassSet.has(cls.id)
                              return (
                                <label key={cls.id} className={`cr-class-chip ${active ? 'on' : ''}`}>
                                  <input
                                    type="checkbox"
                                    disabled={!admin}
                                    checked={active}
                                    onChange={() => void toggleClass(camera.id, instanceId, cls.id, activeGroup.id).catch(reportFailure)}
                                  />
                                  <span>{cls.label}</span>
                                </label>
                              )
                            })}
                          </div>
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            </section>
          )}
          </>}
        </div>
      </div>
    </div>
  )
}
