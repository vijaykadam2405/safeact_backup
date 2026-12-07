import { notify, reportFailure } from '@/lib/notifications'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Play, Plus, Radar, RefreshCw, Search, SlidersHorizontal } from 'lucide-react'
import { useSession } from '@/auth/SessionProvider'
import { services } from '@/services'
import {
  deriveLifecycleState,
  moduleAssignment,
  type Camera,
  type CameraLifecycleState,
  type CameraStatus,
} from '@/domain/camera'
import { buildAssignmentsForProfile } from '@/domain/provisioning'
import { createInstance } from '@/domain/model'
import { useAssignments, useCameras, useModelDefinitions, useModelInstances } from '@/hooks/data'
import { RESOLVED_MODULES } from '@/registry'
import { Panel, Tag } from '@/components/primitives'
import { EmptyState } from '@/components/KpiTile'
import { BulkOnboardingModal } from './BulkOnboardingModal'
import { loadProfiles, retryFailedCameras, startProvisioningJob } from './provisioningEngine'

const STATUS_TAG: Record<CameraStatus, string> = {
  online: 'ready',
  degraded: 'degraded',
  offline: 'unbuilt',
  disabled: 'planned',
}

const LIFECYCLE_LABELS: Record<CameraLifecycleState, string> = {
  queued: 'Queued',
  testing: 'Testing',
  configuring: 'Configuring',
  waiting_activation: 'Waiting wave',
  active: 'Active',
  failed: 'Failed',
}

/** Registered cameras, bulk CSV/subnet auto-onboarding, and batch actions for the current plant. */
export function CameraInventory({
  onConfigureModels,
}: {
  onConfigureModels?: (cameraId: string) => void
}) {
  const { siteId = '' } = useParams()
  const { state } = useLocation()
  const [params] = useSearchParams()
  const { isAdmin } = useSession()
  const admin = isAdmin(siteId)
  const cameras = useCameras(siteId)
  const assignments = useAssignments(siteId)
  const definitions = useModelDefinitions()
  const instances = useModelInstances(siteId)

  const [query, setQuery] = useState('')
  const [zone, setZone] = useState('')
  const [status, setStatus] = useState('')
  const [lifecycle, setLifecycle] = useState<'' | CameraLifecycleState>('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [bulkProfileId, setBulkProfileId] = useState('')
  const [bulkOpen, setBulkOpen] = useState(false)
  const navigate = useNavigate()
  const editParam = params.get('edit')
  useEffect(() => {
    if (!editParam || !cameras.data) return
    const target = cameras.data.find(c => c.id === editParam)
    if (target) {
      navigate(`/site/${siteId}/live/camera/${encodeURIComponent(target.id)}`, { replace: true, state })
    }
  }, [editParam, cameras.data, navigate, siteId, state])



  const list = cameras.data ?? []
  const profiles = useMemo(() => loadProfiles(siteId), [siteId])
  const zones = useMemo(() => [...new Set(list.map(item => item.zone))].sort(), [list])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return list.filter(item => {
      const lc = deriveLifecycleState(item)
      if (q && !`${item.name} ${item.id} ${item.zone} ${item.host}`.toLowerCase().includes(q)) return false
      if (zone && item.zone !== zone) return false
      if (status && item.status !== status) return false
      if (lifecycle && lc !== lifecycle) return false
      return true
    })
  }, [list, query, zone, status, lifecycle])

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pagedRows = useMemo(
    () => rows.slice((safePage - 1) * pageSize, safePage * pageSize),
    [rows, safePage, pageSize],
  )

  useEffect(() => {
    setPage(1)
  }, [query, zone, status, lifecycle, pageSize])

  const moduleDefMap = useMemo(
    () => Object.fromEntries((definitions.data ?? []).map(def => [def.id, def.moduleIds])),
    [definitions.data],
  )
  const byModule = useMemo(
    () => moduleAssignment(assignments.data ?? [], moduleDefMap, siteId),
    [assignments.data, moduleDefMap, siteId],
  )

  const cameraModules = (cameraId: string) =>
    RESOLVED_MODULES.filter(m => byModule[m.id]?.includes(cameraId)).map(m => m.name)

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])
  const allPageSelected = pagedRows.length > 0 && pagedRows.every(c => selectedSet.has(c.id))

  const toggleSelect = (id: string) =>
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))

  const toggleSelectPage = () => {
    const pageIds = pagedRows.map(c => c.id)
    if (allPageSelected) {
      setSelectedIds(prev => prev.filter(id => !pageIds.includes(id)))
    } else {
      setSelectedIds(prev => [...new Set([...prev, ...pageIds])])
    }
  }

  const selectZoneAll = () => {
    setSelectedIds(rows.map(r => r.id))
  }

  const batchSetStatus = async (next: CameraStatus) => {
    const targets = list.filter(c => selectedSet.has(c.id))
    if (!targets.length) return
    if (next === 'disabled' && !window.confirm(`Disable ${targets.length} selected cameras and stop their detections?`)) return
    try {
      const enabled = next === 'online'
      if (services.cameras.setLifecycle) {
        await services.cameras.setLifecycle(siteId, targets.map(c => c.id), enabled)
      } else {
        await services.cameras.saveBatch(siteId, targets.map(c => ({
          ...c,
          status: next,
          lifecycleState: enabled ? 'active' : 'queued',
        })))
      }
      notify('success', `${targets.length} camera(s) ${enabled ? 'enabled' : 'disabled'}.`)
      cameras.reload()
      setSelectedIds([])
    } catch (reason) {
      notify('error', reason instanceof Error ? reason.message : 'Unable to update camera status.')
    }
  }

  const batchProvisionSelected = async () => {
    const targets = list.filter(c => selectedSet.has(c.id))
    if (!targets.length) return
    try {
      await startProvisioningJob(siteId, targets)
      notify('success', `Provisioning started for ${targets.length} camera(s).`)
      setSelectedIds([])
    } catch (reason) {
      notify('error', reason instanceof Error ? reason.message : 'Unable to start provisioning job.')
    }
  }

  const batchApplyProfile = async () => {
    const profile = profiles.find(p => p.id === bulkProfileId)
    if (!profile || !definitions.data || selectedIds.length === 0) return
    try {
      const selectedCameras = list.filter(c => selectedSet.has(c.id))
      const disabledCams = selectedCameras.filter(c => c.status === 'disabled')
      if (disabledCams.length === selectedCameras.length) {
        notify('error', 'Selected cameras are disabled. Enable cameras before applying a model profile.')
        return
      }
      const batchAssignments = selectedCameras.flatMap(cam =>
        buildAssignmentsForProfile(siteId, cam.id, profile, definitions.data!, cam),
      )
      if (!batchAssignments.length) {
        notify('error', `None of the selected cameras meet the compatibility requirements for ${profile.name}.`)
        return
      }
      const instSet = new Set((instances.data ?? []).map(i => i.modelId))
      for (const mod of profile.modules) {
        for (const mId of mod.modelIds) {
          const def = definitions.data.find(d => d.id === mId)
          if (def && !instSet.has(def.id)) {
            await services.models.saveInstance({ ...createInstance(def, siteId), enabled: true })
            instSet.add(def.id)
          }
        }
      }
      await services.cameras.saveAssignmentsBatch(siteId, batchAssignments)
      const skipped = selectedCameras.length - new Set(batchAssignments.map(a => a.cameraId)).size
      notify(
        skipped > 0 ? 'warning' : 'success',
        skipped > 0
          ? `Applied ${profile.name} (${skipped} incompatible/disabled camera(s) skipped).`
          : `Applied ${profile.name} to the selected cameras.`,
      )
      assignments.reload()
      instances.reload()
      setSelectedIds([])
    } catch (reason) {
      notify('error', reason instanceof Error ? reason.message : 'Unable to apply profile to selected cameras.')
    }
  }

  const setState = async (camera: Camera, next: CameraStatus) => {
    if (next === 'disabled' && !window.confirm(`Disable ${camera.name} and stop its detections?`)) return
    try {
      const enabled = next === 'online'
      if (services.cameras.setLifecycle) {
        await services.cameras.setLifecycle(siteId, [camera.id], enabled)
      } else {
        await services.cameras.save({
          ...camera,
          status: next,
          lifecycleState: enabled ? 'active' : 'queued',
        })
      }
      notify('success', `${camera.name} ${enabled ? 'enabled' : 'disabled'}.`)
      cameras.reload()
    } catch (reason) {
      notify('error', reason instanceof Error ? reason.message : 'Unable to update camera state.')
    }
  }

  const remove = async (camera: Camera) => {
    if (!window.confirm(`Remove ${camera.name} (${camera.id}) from this plant? Its model assignments will no longer apply.`)) {
      return
    }
    try {
      await services.cameras.remove(siteId, camera.id)
      notify('success', `${camera.name} removed from this plant.`)
      cameras.reload()
      assignments.reload()
    } catch (reason) {
      notify('error', reason instanceof Error ? reason.message : 'Unable to remove camera.')
    }
  }

  return (
    <>
      <Panel title="Camera Configuration & Bulk Registry" hint={`${rows.length} matching · ${list.length} total`}>
        <div className="toolrow cr-cameras-bar">
          <label className="control-search">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search cameras"
              placeholder="Search camera, ID, zone or IP..."
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
          </label>
          <select aria-label="Filter by zone" value={zone} onChange={event => setZone(event.target.value)}>
            <option value="">All zones</option>
            {zones.map(item => <option key={item}>{item}</option>)}
          </select>
          <select aria-label="Filter by status" value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">Any status</option>
            {(['online', 'degraded', 'offline', 'disabled'] as const).map(item => <option key={item}>{item}</option>)}
          </select>
          <select
            aria-label="Filter by pipeline state"
            value={lifecycle}
            onChange={event => setLifecycle(event.target.value as typeof lifecycle)}
          >
            <option value="">All pipeline states</option>
            {(['active', 'queued', 'testing', 'configuring', 'waiting_activation', 'failed'] as const).map(st => (
              <option key={st} value={st}>{LIFECYCLE_LABELS[st]}</option>
            ))}
          </select>

          {admin && (
            <div className="cr-cameras-cta">
              <button type="button" className="btn ghost" onClick={() => setBulkOpen(true)}>
                <Radar size={15} aria-hidden="true" />
                <span>Batch Provisioning</span>
              </button>
              <button type="button" className="btn cr-add-cam-btn" onClick={() => navigate(`/site/${siteId}/live/camera/new`)}>
                <Plus size={15} aria-hidden="true" />
                <span>Add Camera</span>
              </button>
            </div>
          )}
        </div>

        {/* Multi-select Bulk Actions Bar */}
        {admin && selectedIds.length > 0 && (
          <div className="cr-bulk-action-bar" role="region" aria-label="Bulk camera actions">
            <span>
              <strong className="num">{selectedIds.length}</strong> selected
              {selectedIds.length < rows.length && (
                <button type="button" className="linkbtn cr-select-all-btn" onClick={selectZoneAll}>
                  Select all {rows.length} filtered
                </button>
              )}
            </span>

            <div className="cr-bulk-bar-btns">
              <button type="button" className="btn" onClick={() => void batchProvisionSelected().catch(reportFailure)}>
                <Play size={13} aria-hidden="true" /> Run Auto-Pipeline
              </button>
              <div className="cr-bulk-profile-apply">
                <select aria-label="Choose profile for selected cameras" value={bulkProfileId} onChange={e => setBulkProfileId(e.target.value)}>
                  <option value="">Apply profile…</option>
                  {profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <button type="button" className="btn ghost" disabled={!bulkProfileId} onClick={() => void batchApplyProfile().catch(reportFailure)}>
                  Apply
                </button>
              </div>
              <button type="button" className="btn ghost" onClick={() => void batchSetStatus('online').catch(reportFailure)}>Enable</button>
              <button type="button" className="btn ghost" onClick={() => void batchSetStatus('disabled').catch(reportFailure)}>Disable</button>
              <button type="button" className="linkbtn" onClick={() => setSelectedIds([])}>Clear</button>
            </div>
          </div>
        )}

        {cameras.loading && <p className="note" role="status">Loading cameras…</p>}
        {cameras.error && <p className="note warn" role="alert">{cameras.error}</p>}

        {!cameras.loading && !cameras.error && !rows.length && (
          <EmptyState title={list.length ? 'No matching cameras' : 'No cameras registered'}>
            {list.length
              ? 'Adjust the filters to view other cameras.'
              : 'Use "Batch provisioning" for CSV/subnet import or click "Add camera".'}
          </EmptyState>
        )}

        {pagedRows.length > 0 && (
          <>
            <div className="tblwrap">
              <table>
                <thead>
                  <tr>
                    {admin && (
                      <th className="cr-chk-col">
                        <input
                          type="checkbox"
                          aria-label="Select cameras on this page"
                          checked={allPageSelected}
                          onChange={toggleSelectPage}
                        />
                      </th>
                    )}
                    <th>Camera</th>
                    <th>Work Area</th>
                    <th>Assigned Models</th>
                    <th>Status</th>
                    {admin && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {pagedRows.map(camera => {
                    const mods = cameraModules(camera.id)
                    const lc = deriveLifecycleState(camera)
                    const checked = selectedSet.has(camera.id)
                    return (
                      <tr key={camera.id} className={checked ? 'cr-row-selected' : ''}>
                        {admin && (
                          <td className="cr-chk-col">
                            <input
                              type="checkbox"
                              aria-label={`Select ${camera.id}`}
                              checked={checked}
                              onChange={() => toggleSelect(camera.id)}
                            />
                          </td>
                        )}
                        <td>
                          <strong>{camera.id}</strong> {camera.name}
                          <small className="cr-cell-sub num">{camera.protocol.toUpperCase()} · {camera.host}</small>
                        </td>
                        <td>
                          {camera.zone}
                        </td>
                        <td>
                          {mods.length > 0 ? (
                            <div className="cr-module-badges">
                              {mods.map(name => (
                                <span key={name} className="cr-mod-badge">{name}</span>
                              ))}
                            </div>
                          ) : (
                            <span className="note">Unassigned</span>
                          )}
                        </td>
                        <td>
                          <div className="cr-status-stack">
                            <Tag kind={STATUS_TAG[camera.status]}>{camera.status}</Tag>
                            {lc !== 'active' && (
                              <small className={`cr-lc-badge lc-${lc}`} title={camera.failureReason}>
                                {camera.setupIncomplete ? 'Configuration incomplete' : LIFECYCLE_LABELS[lc]}
                              </small>
                            )}
                          </div>
                        </td>
                        {admin && (
                          <td className="row-actions">
                            <button type="button" className="linkbtn" onClick={() => navigate(`/site/${siteId}/live/camera/${encodeURIComponent(camera.id)}`)}>
                              Edit
                            </button>
                            {lc === 'failed' && (
                              <button type="button" className="linkbtn" onClick={() => void retryFailedCameras(siteId, [camera.id]).catch(reportFailure)}>
                                <RefreshCw size={12} aria-hidden="true" /> Retry
                              </button>
                            )}
                            {onConfigureModels && (
                              <button
                                type="button"
                                className="linkbtn"
                                onClick={() => onConfigureModels(camera.id)}
                              >
                                <SlidersHorizontal size={12} aria-hidden="true" /> Models
                              </button>
                            )}
                            {camera.status === 'disabled' ? (
                              <button type="button" className="linkbtn" onClick={() => void setState(camera, 'online').catch(reportFailure)}>
                                Enable
                              </button>
                            ) : (
                              <button type="button" className="linkbtn" onClick={() => void setState(camera, 'disabled').catch(reportFailure)}>
                                Disable
                              </button>
                            )}
                            <button type="button" className="linkbtn danger" onClick={() => void remove(camera).catch(reportFailure)}>
                              Remove
                            </button>
                          </td>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer for 400+ scale */}
            <div className="cr-pagination">
              <span>
                Showing <strong className="num">{(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, rows.length)}</strong> of <strong className="num">{rows.length}</strong>
              </span>
              <div className="cr-page-controls">
                <label>
                  Rows
                  <select aria-label="Rows per page" value={pageSize} onChange={e => setPageSize(Number(e.target.value))}>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </label>
                <button type="button" className="btn ghost" disabled={safePage <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                  Prev
                </button>
                <span className="num">Page {safePage} / {totalPages}</span>
                <button type="button" className="btn ghost" disabled={safePage >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </Panel>

      {bulkOpen && (
        <BulkOnboardingModal
          siteId={siteId}
          existingCameras={list}
          onClose={() => setBulkOpen(false)}
          onStarted={() => {
            setBulkOpen(false)
            cameras.reload()
          }}
        />
      )}

    </>
  )
}
