import { notify, reportFailure } from '@/lib/notifications'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Plus, RefreshCw, Search, SlidersHorizontal, Upload, X } from 'lucide-react'
import { useSession } from '@/auth/SessionProvider'
import { services } from '@/services'
import {
  deriveLifecycleState,
  moduleAssignment,
  type Camera,
  type CameraLifecycleState,
  type CameraStatus,
} from '@/domain/camera'
import { useAssignments, useCameras, useModelDefinitions } from '@/hooks/data'
import { RESOLVED_MODULES } from '@/registry'
import { Panel, Tag } from '@/components/primitives'
import { EmptyState } from '@/components/KpiTile'
import { BulkOnboardingModal } from './BulkOnboardingModal'
import { retryFailedCameras } from './provisioningEngine'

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

  const [query, setQuery] = useState('')
  const [zone, setZone] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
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



  const isApi = services.source === 'api'
  const list = cameras.data ?? []
  const zones = useMemo(() => [...new Set(list.map(item => item.zone))].sort(), [list])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return list.filter(item => {
      if (q && !`${item.name} ${item.id} ${item.zone} ${item.host}`.toLowerCase().includes(q)) return false
      if (zone && item.zone !== zone) return false
      if (status && item.status !== status) return false
      return true
    })
  }, [list, query, zone, status])

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pagedRows = useMemo(
    () => rows.slice((safePage - 1) * pageSize, safePage * pageSize),
    [rows, safePage, pageSize],
  )

  useEffect(() => {
    setPage(1)
  }, [query, zone, status, pageSize])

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

  const setState = async (camera: Camera, next: CameraStatus) => {
    if (next === 'disabled' && !window.confirm(`Disable ${camera.name} and stop its detections?`)) return
    try {
      const enabled = next === 'online'
      if (isApi) {
        const latest = services.cameras.read ? await services.cameras.read(siteId, camera.id) : camera
        await services.cameras.save(
          { ...latest, status: next },
          { etag: latest.etag, expected: latest },
        )
      } else if (services.cameras.setLifecycle) {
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
        <div className="cr-cameras-bar">
          <label className="control-search">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search cameras"
              placeholder="Search camera, ID, zone or IP..."
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
            {query && (
              <button
                type="button"
                className="cr-search-clear"
                aria-label="Clear search"
                onClick={() => setQuery('')}
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </label>
          <select aria-label="Filter by zone" value={zone} onChange={event => setZone(event.target.value)}>
            <option value="">All zones</option>
            {zones.map(item => <option key={item}>{item}</option>)}
          </select>
          <select aria-label="Filter by status" value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">Any status</option>
            {(['online', 'degraded', 'offline', 'disabled'] as const).map(item => <option key={item}>{item}</option>)}
          </select>
          {(query || zone || status) && (
            <button
              type="button"
              className="cr-filter-clear-btn"
              onClick={() => {
                setQuery('')
                setZone('')
                setStatus('')
              }}
            >
              Reset
            </button>
          )}

          {admin && (
            <div className="cr-cameras-cta">
              {services.source === 'demo' && (
                <button type="button" className="btn ghost" onClick={() => setBulkOpen(true)}>
                  <Upload size={15} aria-hidden="true" />
                  <span>Upload File</span>
                </button>
              )}
              <button type="button" className="btn cr-add-cam-btn" onClick={() => navigate(`/site/${siteId}/live/camera/new`)}>
                <Plus size={15} aria-hidden="true" />
                <span>Add Camera</span>
              </button>
            </div>
          )}
        </div>

        {cameras.loading && <p className="note cr-inv-state" role="status">Loading cameras…</p>}
        {cameras.error && <p className="note warn cr-inv-state" role="alert">{cameras.error}</p>}

        {!cameras.loading && !cameras.error && !rows.length && (
          <EmptyState title={list.length ? 'No matching cameras' : 'No cameras registered'}>
            {list.length
              ? 'Adjust the filters to view other cameras.'
              : 'Select Add Camera to register the first camera.'}
          </EmptyState>
        )}

        <>
            <div className="tblwrap">
              <table className="cr-cam-table">
                <thead>
                  <tr>
                    <th>Camera</th>
                    <th>Work Area</th>
                    <th>Assigned Models</th>
                    <th>Status</th>
                    {admin && <th className="cr-actions-col">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {pagedRows.map(camera => {
                    const mods = cameraModules(camera.id)
                    const lc = deriveLifecycleState(camera)
                    return (
                      <tr key={camera.id}>
                        <td>
                          <div className="cr-cam-title-line">
                            <span className="cr-cam-id-code">{camera.id}</span>
                            <strong>{camera.name}</strong>
                          </div>
                          <small className="cr-cell-sub num">
                            {camera.host ? `${camera.protocol.toUpperCase()} · ${camera.host}` : camera.protocol.toUpperCase()}
                          </small>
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
                            <span className="cr-unassigned">Unassigned</span>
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
                          <td className="cr-actions-col">
                            <div className="cr-row-actions">
                              <button type="button" className="linkbtn" onClick={() => navigate(`/site/${siteId}/live/camera/${encodeURIComponent(camera.id)}`)}>
                                Edit
                              </button>
                              {!isApi && lc === 'failed' && (
                                <button type="button" className="linkbtn" onClick={() => void retryFailedCameras(siteId, [camera.id]).catch(reportFailure)}>
                                  <RefreshCw size={12} aria-hidden="true" /> Retry
                                </button>
                              )}
                              {!isApi && onConfigureModels && (
                                <button
                                  type="button"
                                  className="linkbtn"
                                  onClick={() => onConfigureModels(camera.id)}
                                >
                                  <SlidersHorizontal size={12} aria-hidden="true" /> Models
                                </button>
                              )}
                              {(!isApi || !camera.setupIncomplete) && (
                                camera.status === 'disabled' ? (
                                  <button type="button" className="linkbtn" onClick={() => void setState(camera, 'online').catch(reportFailure)}>
                                    Enable
                                  </button>
                                ) : (
                                  <button type="button" className="linkbtn" onClick={() => void setState(camera, 'disabled').catch(reportFailure)}>
                                    Disable
                                  </button>
                                )
                              )}
                              {!isApi && (
                                <button type="button" className="linkbtn danger" onClick={() => void remove(camera).catch(reportFailure)}>
                                  Remove
                                </button>
                              )}
                            </div>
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
                Showing <strong className="num">{rows.length ? (safePage - 1) * pageSize + 1 : 0}–{Math.min(safePage * pageSize, rows.length)}</strong> of <strong className="num">{rows.length}</strong>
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
