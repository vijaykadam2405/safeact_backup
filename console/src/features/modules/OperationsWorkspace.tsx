import { Link, NavLink, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, Camera, ChevronRight, ListFilter } from 'lucide-react'
import { useSession } from '@/auth/SessionProvider'
import { Icon } from '@/components/Icon'
import { InfoTooltip } from '@/components/InfoTooltip'
import { Panel, Tag } from '@/components/primitives'
import { useAssignments, useCameras, useModelDefinitions } from '@/hooks/data'
import { moduleById } from '@/registry'
import { EVENT_CATEGORIES, EVIDENCE } from '@/registry/fleet'
import { useConsole } from '@/state/console'
import { ModuleView } from './ModuleView'
import { OPERATIONS_WORKSPACES, operationsSections, type OperationsModuleId } from './workspaceSections'
import './operations.css'

export function OperationsWorkspace({ moduleId }: { moduleId: OperationsModuleId }) {
  const { siteId = '', '*': path } = useParams()
  const { enabled, plant } = useConsole()
  const { can } = useSession()
  const { state } = useLocation()
  const [params, setParams] = useSearchParams()
  const cameras = useCameras(siteId)
  const assignments = useAssignments(siteId)
  const definitions = useModelDefinitions()
  const module = moduleById(moduleId)!
  const workspace = OPERATIONS_WORKSPACES[moduleId]
  const sections = operationsSections(moduleId)
  const section = path?.replace(/\/$/, '') || 'overview'
  const sitePath = `/site/${siteId}`
  const base = `${sitePath}/module/${moduleId}`
  const sectionPath = (id: string) => id === 'overview' ? base : `${base}/${id}`
  const isOverview = section === 'overview'
  const cameraId = params.get('camera') ?? ''
  const categoryId = params.get('category') ?? ''
  const setFilter = (name: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next, { replace: true, state })
  }

  const canViewEvidence = can(siteId, 'evidence.view')
  const clips = canViewEvidence ? EVIDENCE.filter(item => item.siteId === siteId && item.moduleId === moduleId) : []
  const categories = EVENT_CATEGORIES.filter(category => category.moduleIds.includes(moduleId) || clips.some(clip => clip.categoryId === category.id))
  const clipCameras = new Map(clips.map(clip => [clip.cameraRef, clip.cameraName]))
  const filtered = clips.filter(clip => (!cameraId || clip.cameraRef === cameraId) && (!categoryId || clip.categoryId === categoryId))
  const focus = module.capabilities.filter(item => workspace.focus.some(id => id === item.id))
  const definitionByInstance = new Map((definitions.data ?? []).map(model => [`${siteId}:${model.id}`, model]))
  const moduleAssignments = (assignments.data ?? []).filter(item => item.moduleId
    ? item.moduleId === moduleId : definitionByInstance.get(item.instanceId)?.moduleIds.includes(moduleId))
  const assignedIds = new Set(moduleAssignments.map(item => item.cameraId))
  const assignedCameras = (cameras.data ?? []).filter(item => assignedIds.has(item.id))
  const configured = assignedCameras.filter(camera => {
    return camera.status !== 'disabled' && moduleAssignments.some(item => item.cameraId === camera.id && item.enabledClasses.length > 0)
  })
  const calibrated = assignedCameras.filter(camera => typeof camera.mmPerPx === 'number' && camera.mmPerPx > 0)
  const inventoryLoading = [cameras, assignments, definitions].some(result => result.loading && !result.data)
  const inventoryError = cameras.error || assignments.error || definitions.error
  const hasReadyInventory = !inventoryLoading && !inventoryError
  const recordsLink = `${base}/records${params.size ? `?${params}` : ''}`
  const modelDefinitions = definitions.data?.filter(model => model.moduleIds.includes(moduleId)) ?? []

  const capabilityPanel = <Panel title={moduleId === 'instruments' ? 'Reading channels' : moduleId === 'defects' ? 'Inspection readiness' : 'Detection readiness'}>
    <dl className="ops-capabilities">
      {focus.map(item => <div key={item.id}>
        <dt>{item.name}<Tag kind={item.availability}>{item.availability === 'available' ? enabled[moduleId]?.[item.id] ? 'Enabled' : 'Available' : item.availability}</Tag></dt>
        <dd>{item.description}</dd>
      </div>)}
    </dl>
    <div className="ops-panel-actions"><Link to={`${base}/configuration`} state={state}>View model specs <ArrowRight size={14} /></Link></div>
  </Panel>

  const recordsPanel = canViewEvidence && <Panel title={workspace.records} hint="Sample evidence">
    {!isOverview && <div className="ops-filters" aria-label="Evidence filters">
      <ListFilter size={17} aria-hidden="true" />
      <label>Category<select value={categoryId} onChange={event => setFilter('category', event.target.value)}><option value="">All categories</option>{categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>Camera<select value={cameraId} onChange={event => setFilter('camera', event.target.value)}><option value="">All cameras</option>{[...clipCameras].map(([id, name]) => <option key={id} value={id}>{id} · {name}</option>)}</select></label>
      {(categoryId || cameraId) && <button type="button" className="btn ghost" onClick={() => setParams({}, { replace: true, state })}>Clear filters</button>}
    </div>}
    {filtered.length ? <ul className="ops-records">
      {(isOverview ? filtered.slice(0, 3) : filtered).map(clip => <li key={clip.id}>
        <Link className="ops-record" state={state} to={`${sitePath}/evidence?${new URLSearchParams({ clip: clip.id })}`}>
          <div><strong>{clip.headline}</strong><p>{clip.detail}</p><small>{clip.cameraName} · {clip.time}</small></div>
          <Tag kind={clip.verdict === 'review' ? 'degraded' : 'available'}>{clip.verdict === 'review' ? 'Needs review' : clip.verdict === 'pass' ? 'Pass' : 'Confirmed'}</Tag>
          <ChevronRight size={16} aria-hidden="true" />
        </Link>
      </li>)}
    </ul> : <p className="ops-empty">{workspace.missing}</p>}
    {isOverview && <div className="ops-panel-actions"><Link state={state} to={recordsLink}>Open {workspace.records.toLowerCase()} <ArrowRight size={14} /></Link></div>}
  </Panel>

  const coveragePanel = <Panel title={workspace.coverage}>
    {hasReadyInventory && assignedCameras.length ? <div className="tblwrap"><table>
      <thead><tr><th scope="col">Camera</th><th scope="col">Work area</th><th scope="col">Camera status</th><th scope="col">{moduleId === 'metrology' ? 'Scale' : 'Enabled checks'}</th><th scope="col">Stream spec</th></tr></thead>
      <tbody>{(isOverview ? assignedCameras.slice(0, 4) : assignedCameras).map(camera => {
        const checks = new Set(moduleAssignments.filter(item => item.cameraId === camera.id).flatMap(item => item.enabledClasses.map(id => `${item.instanceId}:${id}`)))
        return <tr key={camera.id}>
          <th scope="row">{camera.name}<small className="ops-camera-id">{camera.id}</small></th>
          <td>{camera.zone}</td><td>{camera.status}</td>
          <td>{moduleId === 'metrology' ? camera.mmPerPx && camera.mmPerPx > 0 ? `${camera.mmPerPx} mm/px` : <Tag kind="degraded">Needs calibration</Tag> : checks.size}</td>
          <td className="num">{camera.width}×{camera.height} · {camera.fps} fps</td>
        </tr>
      })}</tbody>
    </table></div> : <p className="ops-empty">{hasReadyInventory ? 'No cameras are assigned to this module.' : 'Camera coverage is currently unavailable.'}</p>}
    <div className="ops-panel-actions">{isOverview && assignedCameras.length > 0 && <Link state={state} to={`${base}/coverage`}>View camera coverage <ArrowRight size={14} /></Link>}</div>
  </Panel>

  const yardZones = [...new Set(assignedCameras.map(camera => camera.zone))].sort()
  const yardCoverage = <Panel title="Yard coverage by work area">
    {yardZones.length ? <dl className="ops-capabilities">{yardZones.map(zone => <div key={zone}>
      <dt>{zone}</dt><dd>{configured.filter(camera => camera.zone === zone).length} of {assignedCameras.filter(camera => camera.zone === zone).length} assigned cameras have checks on</dd>
    </div>)}</dl> : <p className="ops-empty">No yard camera assignments for this plant.</p>}
    <div className="ops-panel-actions"><Link to={`${base}/coverage`} state={state}>Open yard camera coverage <ArrowRight size={14} /></Link></div>
  </Panel>
  const mainPanel = workspace.primary === 'coverage' ? coveragePanel : workspace.primary === 'capabilities' ? capabilityPanel : recordsPanel || coveragePanel
  const secondaryPanel = moduleId === 'vehicles' ? yardCoverage
    : workspace.primary === 'capabilities' ? recordsPanel || coveragePanel
      : workspace.primary === 'coverage' ? recordsPanel || capabilityPanel : capabilityPanel

  return <div className="ops-workspace" data-module={moduleId}>
    <header className="ops-heading">
      <Icon id={module.icon} className="ops-heading-icon" />
      <div className="title-with-info"><h1>{module.name}</h1><InfoTooltip title={module.name} description={workspace.description} /></div>
      <span className="ops-source">{plant?.city} <span>Demo data</span></span>
    </header>
    <nav className="ops-tabs" aria-label={`${module.name} sections`}>
      {sections.filter(item => item.id !== 'records' || canViewEvidence).map(item => <NavLink key={item.id} to={sectionPath(item.id)} end state={state}>{item.label}</NavLink>)}
    </nav>
    {inventoryLoading && <p className="ops-feedback" role="status">Loading camera and model settings…</p>}
    {inventoryError && <p className="ops-feedback" role="alert">{inventoryError} <button type="button" className="btn ghost" onClick={() => { cameras.reload(); assignments.reload(); definitions.reload() }}>Retry</button></p>}
    {isOverview && <>
      <dl className="ops-summary" aria-label="Module summary">
        <div><dt>Assigned cameras</dt><dd>{hasReadyInventory ? assignedCameras.length : '—'}</dd></div>
        <div><dt>{moduleId === 'metrology' ? 'Cameras with a scale' : 'Cameras with checks on'}</dt><dd>{hasReadyInventory ? moduleId === 'metrology' ? calibrated.length : configured.length : '—'}</dd></div>
        <div><dt>Available capabilities</dt><dd>{module.counts.available}<small> / {module.counts.total}</small></dd></div>
        {canViewEvidence && <div><dt>Sample records to review</dt><dd>{clips.filter(clip => clip.verdict === 'review').length}</dd></div>}
      </dl>
      <div className="ops-columns">{mainPanel}{secondaryPanel}</div>
      <nav className="ops-related" aria-label="Related operations">
        <Link to={`${base}/coverage`} state={state}><Camera size={16} /> {workspace.coverage}</Link>
      </nav>
    </>}
    {section === 'records' && (recordsPanel || <p className="ops-empty">Evidence access is required to view these records.</p>)}
    {section === 'coverage' && coveragePanel}
    {section === 'configuration' && <>
      <ModuleView moduleId={moduleId} showBuiltInModels={false} />
      <Panel title="Registered model definitions">
        {modelDefinitions.length ? <ul className="ops-records">{modelDefinitions.map(model => <li key={model.id}>
          <Link className="ops-record" state={state} to={`${sitePath}/registry/models/${encodeURIComponent(model.id)}`}>
            <div><strong>{model.name}</strong><small>{model.classes.length} detection classes · v{model.version}</small></div>
            <span>{model.status}</span><ChevronRight size={16} aria-hidden="true" />
          </Link>
        </li>)}</ul> : <p className="ops-empty">No models are registered for this module.</p>}
      </Panel>
    </>}
    {!sections.some(item => item.id === section) && <section className="ops-empty"><h2>Section not found</h2><Link state={state} to={base}>Return to {module.name}</Link></section>}
  </div>
}
