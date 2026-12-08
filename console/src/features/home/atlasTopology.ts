import type { Camera, CameraAssignment } from '@/domain/camera'
import { cameraCompatibility, moduleAssignment } from '@/domain/camera'
import type { ModelDefinition, ModelInstance } from '@/domain/model'
import { APPLIANCES, RESOLVED_MODULES } from '@/registry'
import { EVIDENCE, type PlantSummary } from '@/registry/fleet'
import type { Permission } from '@/auth/types'
import { computeLoad } from '@/lib/capacity'
import type { Configuration } from '@/state/plantConfiguration'
import { cameraNodeId, modelIdOf, plantNodeId, type AtlasEdgeDef, type AtlasNodeDef, type AtlasStory, type NodeStatus } from './atlasData'
import { addFleetBranches } from './atlasFleetBranches'
import { inspectionSections } from '@/features/modules/navigationTabs'
import { anprTabs } from '@/features/anpr/navigationTabs'
import { controlTabs } from '@/features/control-room/navigationTabs'

export { modelIdOf, plantNodeId } from './atlasData'

export interface PlantInventory {
  cameras: Camera[]
  assignments: CameraAssignment[]
  instances: ModelInstance[]
  configuration: Configuration
}

const WORKSPACES: { id: string; name: string; path: string; permission: Permission; summary: string }[] = [
  { id: 'overview', name: 'Plant overview', path: '', permission: 'plant.view', summary: 'Plant analytics, detection trends and event summaries.' },
  { id: 'control', name: 'Control Room', path: '/live', permission: 'operations.manage', summary: 'Camera inventory, model assignment, health and monitoring.' },
  { id: 'evidence', name: 'Evidence Room', path: '/evidence', permission: 'evidence.view', summary: 'Detection evidence and review verdicts for this plant.' },
  { id: 'discovery', name: 'Discovery Review', path: '/review', permission: 'discovery.review', summary: 'Review and export detection annotations.' },
  { id: 'registry', name: 'Model Registry', path: '/registry', permission: 'registry.view', summary: 'Registered models, model status and inference types.' },
  { id: 'sharing', name: 'Shared and User Management', path: '/access', permission: 'access.manage', summary: 'Manage access to plant analytics and reports.' },
  { id: 'reports', name: 'ANPR Reports', path: '/module/access/reports', permission: 'reports.view', summary: 'Vehicle gate activity reports.' },
]

const healthColor: Record<string, NodeStatus> = { online: 'healthy', degraded: 'warning', offline: 'offline', disabled: 'offline' }

function plantNode(plant: PlantSummary, inventory?: PlantInventory): AtlasNodeDef {
  const modelCount = new Set(inventory?.assignments.map(item => modelIdOf(plant.id, item.instanceId))).size
  const count = inventory?.cameras.length
  const detail = count !== undefined ? `${count} ${count === 1 ? 'camera' : 'cameras'} · ${modelCount} ${modelCount === 1 ? 'model' : 'models'}` : 'Plant overview'
  return {
    id: plantNodeId(plant.id), label: plant.name, cluster: 'plants', siteId: plant.id,
    status: healthColor[plant.status], fileId: `${plant.city}, ${plant.state}`, metric: detail,
    route: `/site/${plant.id}`, summary: `${plant.address ? `${plant.address} · ` : ''}${plant.city}, ${plant.state}`,
    metadata: inventory ? [
      { label: 'Plant status', value: plant.status },
      { label: 'Shift', value: plant.shift },
      { label: 'Open alarms', value: String(plant.openAlarms) },
      { label: 'Critical alarms', value: String(plant.criticalAlarms) },
      { label: 'Recorded evidence', value: String(EVIDENCE.filter(event => event.siteId === plant.id).length) },
    ] : [],
    kpis: inventory ? [
      { label: 'Cameras', value: String(inventory.cameras.length), color: 'var(--ink)' },
      { label: 'Online', value: String(inventory.cameras.filter(camera => camera.status === 'online').length), color: 'var(--ok)' },
      { label: 'Assigned models', value: String(modelCount), color: 'var(--accent)' },
    ] : [],
  }
}

export function buildAtlasGraph(
  plants: PlantSummary[],
  inventories: Record<string, PlantInventory>,
  definitions: ModelDefinition[],
  siteId: string | undefined,
  cameraId: string | undefined,
  can: (site: string, permission: Permission) => boolean,
  expandedModelId?: string,
) {
  const root: AtlasNodeDef = {
    id: 'core', label: 'SafeAct', cluster: 'core', status: 'active',
    fileId: 'SafeAct Vision', metric: `${plants.length} accessible plants`,
    summary: 'Select a plant to explore its workspaces, cameras and model assignments.',
    route: '/', kpis: [{ label: 'Accessible plants', value: String(plants.length), color: 'var(--accent)' }],
    position: { x: -550, y: 0 },
  }
  const nodes: AtlasNodeDef[] = [], edges: AtlasEdgeDef[] = [], stories: AtlasStory[] = []
  const add = (node: AtlasNodeDef, parents: string[] = []) => {
    nodes.push(node)
    parents.forEach(from => edges.push({ from, to: node.id }))
  }
  const workspace = (site: string, item: typeof WORKSPACES[number], position?: AtlasNodeDef['position']): AtlasNodeDef => ({
    id: `workspace:${item.id}`, label: item.name, cluster: item.id === 'reports' ? 'reports' : 'dashboards',
    status: 'active', fileId: 'Workspace', metric: 'Workspace', position,
    route: `/site/${site}${item.path}`, summary: item.summary, kpis: [],
    destinations: item.id === 'control'
      ? controlTabs.map(({ label, id }) => ({ label, route: `/site/${site}/live${id === 'live' ? '' : '?tab=' + id}` }))
      : undefined,
  })
  const category = (site: string, module: typeof RESOLVED_MODULES[number], position?: AtlasNodeDef['position']): AtlasNodeDef => {
    const route = `/site/${site}/module/${module.id}`
    const destinations = module.id === 'access'
      ? anprTabs.filter(tab => can(site, tab.permission)).map(tab => ({ label: tab.label, route: route + '/' + tab.target }))
      : inspectionSections(module.id).map(tab => ({ label: tab.label, route: tab.slug === 'dashboard' ? route : route + '/' + tab.slug }))
    const cameraIds = assignmentsByModule[module.id] ?? []
    const flags = siteId === site ? inventories[site]?.configuration.enabled[module.id] : undefined
    return {
      id: `module:${module.id}`, label: module.name, cluster: 'modules', status: 'active', siteId: site,
      fileId: 'AI Model', metric: flags ? `${cameraIds.length} assigned cameras · ${Object.values(flags).filter(Boolean).length} sub-models on` : `${module.counts.available} available sub-models`, position,
      route, summary: module.blurb, kpis: [],
      destinations,
      metadata: flags ? module.capabilities.map(check => ({
        label: check.name, value: check.availability === 'available' ? flags[check.id] ? 'Enabled' : 'Off' : check.availability,
      })) : undefined,
    }
  }
  const plant = plants.find(item => item.id === siteId)
  const inventory = plant && inventories[plant.id]
  const activeCameraIds = new Set(inventory?.cameras.filter(c => c.status !== 'disabled' && c.status !== 'offline').map(c => c.id) ?? [])
  const defsMap = new Map(definitions.map(d => [d.id, d]))
  const activeAssignments = (inventory?.assignments ?? []).filter(a => {
    if (!activeCameraIds.has(a.cameraId)) return false
    const d = defsMap.get(modelIdOf(plant?.id ?? '', a.instanceId))
    return !d?.classes.length || a.enabledClasses.length > 0
  })
  const assignmentsByModule = plant && inventory
    ? moduleAssignment(activeAssignments, Object.fromEntries(definitions.map(model => [model.id, model.moduleIds])), plant.id)
    : {}
  if (!plant) {
    add(root)
    plants.forEach((item, index) => add({ ...plantNode(item, inventories[item.id]), position: { x: -305, y: (index - (plants.length - 1) / 2) * 68 } }, [root.id]))
    WORKSPACES.forEach((item, index) => {
      const firstPlant = plants.find(plant => can(plant.id, item.permission))
      if (firstPlant) add(workspace(firstPlant.id, item, {
        x: -45 + (index % 2) * 245, y: (Math.floor(index / 2) - 1.5) * 82,
      }), [root.id])
    })
    const operational = plants.find(item => can(item.id, 'operations.manage'))
    const accessOnly = plants.find(item => can(item.id, 'anpr.analytics.view'))
    RESOLVED_MODULES.forEach((item, index) => {
      const destination = operational ?? (item.id === 'access' ? accessOnly : undefined)
      if (destination) add(category(destination.id, item, { x: 465, y: (index - (RESOLVED_MODULES.length - 1) / 2) * 72 }), [root.id])
    })
    addFleetBranches(plants, inventories, definitions, can, add)
    for (const item of WORKSPACES.filter(item => ['control', 'evidence', 'registry'].includes(item.id))) {
      const id = `workspace:${item.id}`
      if (nodes.some(node => node.id === id)) stories.push({ title: item.name, narrative: item.summary, focusNode: id, nodes: [root.id, id] })
    }
    return { nodes, edges, stories }
  }

  const current = inventory?.cameras.find(camera => camera.id === cameraId)
  const cursor = plantNode(plant, inventory)
  const scope = `/site/${plant.id}`
  const availableWorkspaces = WORKSPACES.filter(item => can(plant.id, item.permission))
  const isOperator = can(plant.id, 'operations.manage')
  const allowedCategories = isOperator
    ? RESOLVED_MODULES
    : RESOLVED_MODULES.filter(item => item.id === 'access' && can(plant.id, 'anpr.analytics.view'))
  const cameraNode = (camera: Camera, position: AtlasNodeDef['position']): AtlasNodeDef => {
    const assigned = new Set(inventory?.assignments.filter(item => item.cameraId === camera.id).map(item => item.instanceId))
    return {
      id: cameraNodeId(plant.id, camera.id), label: camera.name, cluster: 'cameras',
      siteId: plant.id, cameraId: camera.id, status: healthColor[camera.status], fileId: camera.id, position,
      metric: `${camera.status} · ${assigned.size} ${assigned.size === 1 ? 'model' : 'models'}`,
      summary: `${camera.zone} · ${camera.width} × ${camera.height} · ${camera.fps} fps`,
      route: `${scope}/live?tab=models&camera=${encodeURIComponent(camera.id)}`,
      destinations: [
        { label: 'Camera settings', route: `${scope}/live/camera/${encodeURIComponent(camera.id)}` },
        { label: 'Camera evidence', route: `${scope}/evidence?camera=${encodeURIComponent(camera.id)}` },
      ],
      metadata: [
        ...(camera.assetTag ? [{ label: 'Asset tag', value: camera.assetTag }] : []),
        { label: 'Protocol', value: `${camera.protocol.toUpperCase()}${camera.port ? ` :${camera.port}` : ''}` },
        ...(camera.protocol === 'rtsps' ? [{ label: 'SSL verification', value: camera.verifySsl !== false ? (camera.caCertificateName ? `Verified (${camera.caCertificateName})` : 'Verified') : 'Disabled' }] : []),
        { label: 'Codec', value: camera.codec.toUpperCase() },
        { label: 'Actual frame rate', value: `${camera.health.fpsActual} fps` },
        { label: 'Stream bitrate', value: `${camera.health.bitrateMbps} Mbps` },
        { label: 'Scale', value: camera.mmPerPx ? `${camera.mmPerPx} mm/px` : 'Uncalibrated' },
        ...(camera.health.lastError ? [{ label: 'Last reported issue', value: camera.health.lastError }] : []),
      ],
      kpis: [{ label: 'Assigned models', value: String(assigned.size), color: 'var(--accent)' }],
    }
  }
  if (!current || !isOperator) {
    add({ ...cursor, position: { x: -460, y: 0 } })
    const workspaceRows = availableWorkspaces.map((item, i) => workspace(plant.id, item, { x: -208, y: -245 + i * 75 }))
    workspaceRows.forEach(item => add(item, [cursor.id]))
    if (inventory) {
      const { configuration, cameras } = inventory
      const appliance = APPLIANCES.find(item => item.id === configuration.applianceId) ?? APPLIANCES[0]
      const load = computeLoad({
        assignment: assignmentsByModule, enabled: configuration.enabled, appliance, liveFps: configuration.liveFps,
        cameras: cameras.map(camera => ({ ...camera, ingestMbps: camera.health.bitrateMbps || 3.81 })),
      })
      add({
        id: 'edge:appliance', label: appliance.name, cluster: 'appliances', status: load.overBudget ? 'warning' : 'active',
        fileId: 'Edge configuration', metric: `${load.gpuPct.toFixed(1)}% estimated GPU`,
        position: { x: -208, y: -245 + workspaceRows.length * 75 }, summary: appliance.detail,
        metadata: [
          { label: 'Fleet snapshot appliance', value: plant.appliance },
          { label: 'Configured inference rate', value: `${configuration.liveFps} fps` },
          { label: 'Estimated ingest', value: `${load.ingestMbps.toFixed(1)} Mbps` },
          { label: 'Cameras in capacity estimate', value: String(load.armedCameras.length) },
        ],
        route: scope, kpis: [],
      }, [cursor.id])
    }
    allowedCategories.forEach((item, i) => add(category(plant.id, item, { x: 42, y: -245 + i * 75 }), [cursor.id]))
    const cameras = isOperator ? inventory?.cameras ?? [] : []
    cameras.forEach((camera, i) => add(cameraNode(camera, {
      x: 292 + Math.floor(i / 8) * 235, y: (i % 8 - 3.5) * 75,
    }), ['workspace:control']))
    return { nodes, edges, stories }
  }

  add(cameraNode(current, { x: -300, y: 0 }))
  const records = inventory?.assignments.filter(item => item.cameraId === current.id) ?? []
  const modelIds = [...new Set(records.map(item => modelIdOf(plant.id, item.instanceId)))]
  const modules = new Map<string, string[]>()
  modelIds.forEach((id, index) => {
    const definition = definitions.find(item => item.id === id)
    const instance = inventory?.instances.find(item => item.modelId === id)
    const assignments = records.filter(item => modelIdOf(plant.id, item.instanceId) === id)
    const classes = [...new Set(assignments.flatMap(item => item.enabledClasses))]
    const cameraActive = current.status !== 'disabled' && current.status !== 'offline'
    const instanceActive = instance ? instance.enabled : true
    const definitionReady = definition ? definition.status !== 'absent' : true
    const compatible = definition ? cameraCompatibility(current, definition).ok : true
    const detectionOn = definition?.classes.length
      ? (cameraActive && instanceActive && definitionReady && compatible && classes.length > 0)
      : (cameraActive && instanceActive && definitionReady && compatible ? undefined : false)
    const modelNodeStatus: NodeStatus = !definition
      ? 'warning'
      : definition.status === 'absent'
        ? 'offline'
        : definition.status === 'deployed' && instanceActive && compatible
          ? 'active'
          : 'warning'
    const readinessLabel = !definition
      ? 'Missing from catalogue'
      : definition.status === 'absent'
        ? 'Unavailable (absent)'
        : !instanceActive
          ? 'Disabled at plant'
          : !compatible
            ? 'Incompatible stream'
            : definition.status === 'deployed'
              ? `${detectionOn ? 'On' : 'Off'} · ${classes.length} ${classes.length === 1 ? 'check' : 'checks'}`
              : `${definition.status} · ${classes.length} ${classes.length === 1 ? 'check' : 'checks'}`
    const moduleIds = new Set(assignments.flatMap(item => item.moduleId ? [item.moduleId] : definition?.moduleIds ?? []))
    const nodeId = `model:${id}`
    for (const moduleId of moduleIds) modules.set(moduleId, [...modules.get(moduleId) ?? [], nodeId])
    add({
      id: nodeId, label: definition?.name ?? id, cluster: 'models', status: modelNodeStatus, fileId: 'Sub-model',
      position: { x: -35, y: (index - (modelIds.length - 1) / 2) * 79 },
      siteId: plant.id, cameraId: current.id, modelId: id, detectionOn,
      metric: detectionOn === undefined ? 'Assigned' : readinessLabel,
      summary: classes.length ? `Enabled detections: ${classes.map(classId => definition?.classes.find(item => item.id === classId)?.label ?? classId).join(', ')}.` : 'No detections are enabled for this sub-model.',
      route: definition ? `${scope}/registry/models/${encodeURIComponent(id)}` : undefined, kpis: [],
      metadata: definition ? [
        { label: 'Registry version', value: definition.version },
        { label: 'Registry state', value: definition.status },
        { label: 'Plant model settings', value: instance ? instance.enabled ? 'Enabled' : 'Disabled' : 'Definition defaults' },
        { label: 'Camera compatibility', value: cameraCompatibility(current, definition).reasons.join(', ') || 'Compatible' },
        { label: 'Licence', value: definition.licence },
      ] : [],
    }, [cameraNodeId(plant.id, current.id)])
    if (id === expandedModelId && definition) {
      definition.classes.forEach((check, i) => {
        const detectionOn = classes.includes(check.id)
        add({
          id: `check:${id}:${check.id}`, label: check.label, cluster: 'checks',
          status: detectionOn ? 'healthy' : 'offline', fileId: 'Enabled detection',
          siteId: plant.id, cameraId: current.id, modelId: id, classId: check.id,
          metric: detectionOn ? 'On' : 'Off', detectionOn,
          summary: `Detection for ${check.label} on ${current.name}.`, kpis: [],
          position: { x: 250 + Math.floor(i / 9) * 235, y: (i % 9 - (Math.min(definition.classes.length, 9) - 1) / 2) * 72 },
        }, [nodeId])
      })
    }
  })
  const used = allowedCategories.filter(item => modules.has(item.id))
  const checks = nodes.filter(node => node.cluster === 'checks').length
  const categoryX = checks ? 250 + Math.ceil(checks / 9) * 245 : 255
  used.forEach((item, i) => add(category(plant.id, item, { x: categoryX, y: (i - (used.length - 1) / 2) * 79 }), modules.get(item.id)))
  return { nodes, edges, stories }
}
