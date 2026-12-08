import { realWorkspace } from '@/auth/workspace'
import type { Permission } from '@/auth/types'
import type { ModelDefinition } from '@/domain/model'
import { APPLIANCES, MODELS } from '@/registry'
import { EVENT_CATEGORIES, EVIDENCE, type PlantSummary } from '@/registry/fleet'
import { modelIdOf, plantNodeId, type AtlasNodeDef } from './atlasData'
import type { PlantInventory } from './atlasTopology'

const PINNED_MODELS = ['ppe-det', 'vehicle-det', 'precast-element', 'scale-calib', 'plate-ocr', 'pose-fall', 'fire-smoke']
const PINNED_REPORTS = ['ppe', 'fire', 'nearmiss', 'spill', 'crowding']
const plural = (count: number, singular: string) => `${count} ${singular}${count === 1 ? '' : 's'}`

export function addFleetBranches(
  plants: PlantSummary[],
  inventories: Record<string, PlantInventory>,
  definitions: ModelDefinition[],
  can: (siteId: string, permission: Permission) => boolean,
  add: (node: AtlasNodeDef, parents: string[]) => void,
) {
  const operators = plants.filter(plant => can(plant.id, 'operations.manage'))
  const operator = operators[0]
  const hasInventory = operators.some(plant => inventories[plant.id])

  const plantsHalfSpan = Math.max(0, ((plants.length - 1) / 2) * 68)
  const reportY = Math.max(305, plantsHalfSpan + 115)
  const applianceY = Math.min(-315, -plantsHalfSpan - 115)

  if (operator) {
    const builtIns = new Set(MODELS.map(model => model.id))
    const pinned = [
      ...definitions.filter(model => !builtIns.has(model.id)).reverse(),
      ...PINNED_MODELS.flatMap(id => definitions.filter(model => model.id === id)),
    ].slice(0, PINNED_MODELS.length + 3)
    const modelPath = (id: string, siteId = operator.id) => `/site/${siteId}/registry/models/${encodeURIComponent(id)}`
    pinned.forEach((model, index) => {
      const placements = operators.map(plant => {
        const records = inventories[plant.id]?.assignments.filter(record => modelIdOf(plant.id, record.instanceId) === model.id) ?? []
        return { plant, cameraIds: new Set(records.map(record => record.cameraId)), enabled: new Set(records.filter(record => record.enabledClasses.length > 0).map(record => record.cameraId)) }
      }).filter(item => item.cameraIds.size > 0)
      const assigned = placements.reduce((total, item) => total + item.cameraIds.size, 0)
      const enabled = placements.reduce((total, item) => total + item.enabled.size, 0)
      add({
        id: `fleet-model:${model.id}`, label: model.name, cluster: 'models', modelId: model.id,
        status: model.status === 'absent' ? 'offline' : 'active', fileId: 'Sub-model',
        metric: assigned ? `${plural(assigned, 'camera')} · ${enabled} with detections on` : model.status === 'absent' ? 'Not available' : 'No camera assignments',
        summary: model.classes.length ? `Enabled detections: ${model.classes.map(item => item.label).join(', ')}.` : 'This sub-model has no detection classes in the registry.',
        route: modelPath(model.id, placements[0]?.plant.id),
        position: { x: 745, y: (index - pinned.length / 2) * 68 }, kpis: [],
        metadata: [
          { label: 'Registry status', value: model.status },
          { label: 'Registry version', value: model.version },
          { label: 'Camera assignments', value: String(assigned) },
          { label: 'Cameras with detections on', value: String(enabled) },
        ],
        destinationLabel: 'Assigned cameras',
        destinations: placements.flatMap(({ plant, cameraIds }) => [...cameraIds].map(id => ({
          label: `${plant.city} · ${id} ${inventories[plant.id]?.cameras.find(camera => camera.id === id)?.name ?? ''}`.trim(),
          route: `/system-map?${new URLSearchParams({ plant: plant.id, camera: id, inspect: `model:${model.id}` })}`,
        }))),
      }, model.moduleIds.length ? model.moduleIds.map(id => `module:${id}`) : ['core'])
    })

    const others = definitions.filter(model => !pinned.includes(model))
    add({
      id: 'fleet:models', label: others.length ? `+${others.length} sub-models` : 'Sub-model catalogue', cluster: 'models',
      status: 'active', fileId: 'Model registry', metric: hasInventory ? `${definitions.length} registered` : 'Loading definitions',
      summary: 'Browse all registered sub-models and open individual model details.',
      route: `/site/${operator.id}/registry`, position: { x: 745, y: (pinned.length - pinned.length / 2) * 68 }, kpis: [],
      destinationLabel: 'More registered sub-models',
      destinations: others.map(model => ({ label: `${model.name} · ${model.status}`, route: modelPath(model.id) })),
    }, ['workspace:registry'])

    APPLIANCES.forEach((appliance, index) => {
      const selected = operators.filter(plant => inventories[plant.id]?.configuration.applianceId === appliance.id)
      if (realWorkspace && !selected.length) return
      add({
        id: `fleet-edge:${appliance.id}`, label: appliance.name, cluster: 'appliances',
        status: 'active', fileId: 'Edge appliance', metric: hasInventory ? `${plural(selected.length, 'plant')} selected` : 'Loading plant settings',
        summary: appliance.detail, position: { x: -195 + index * 245, y: applianceY }, kpis: [],
        metadata: [
          { label: 'Link rating', value: `${appliance.linkMbps} Mbps` },
          { label: 'Capacity basis', value: appliance.evidence },
        ],
        destinationLabel: 'Plants configured to use this appliance',
        destinations: selected.map(plant => ({ label: plant.city, route: `/system-map?plant=${plant.id}&inspect=edge%3Aappliance` })),
      }, selected.length ? selected.map(plant => plantNodeId(plant.id)) : ['core'])
    })
  }

  const evidencePlants = plants.filter(plant => can(plant.id, 'evidence.view'))
  if (!evidencePlants.length) return
  const evidence = EVIDENCE.filter(record => evidencePlants.some(plant => plant.id === record.siteId))
  if (realWorkspace && !evidence.length) return
  const byCategory = EVENT_CATEGORIES.map(category => ({
    category, clips: evidence.filter(record => record.categoryId === category.id),
  }))
  const clipPath = (siteId: string, category: string) => `/site/${siteId}/evidence?${new URLSearchParams({ category })}`
  const pinnedReports = PINNED_REPORTS.flatMap(id => byCategory.filter(item => item.category.id === id))
  pinnedReports.forEach(({ category, clips }, index) => {
    const byPlant = evidencePlants.map(plant => ({ plant, count: clips.filter(clip => clip.siteId === plant.id).length })).filter(item => item.count)
    add({
      id: `fleet-report:${category.id}`, label: category.name, cluster: 'reports', status: 'active',
      fileId: 'Evidence category', metric: plural(clips.length, 'sample clip'),
      summary: category.description, position: { x: -500 + (index % 3) * 235, y: reportY + Math.floor(index / 3) * 78 }, kpis: [],
      metadata: [
        { label: 'Category priority', value: category.severity },
        { label: 'Needs review', value: String(clips.filter(clip => clip.verdict === 'review').length) },
      ],
      route: clipPath(byPlant[0]?.plant.id ?? evidencePlants[0].id, category.id),
      destinationLabel: 'Sample evidence by plant',
      destinations: byPlant.map(({ plant, count }) => ({ label: `${plant.city} · ${plural(count, 'clip')}`, route: clipPath(plant.id, category.id) })),
    }, ['workspace:evidence'])
  })
  const otherReports = byCategory.filter(item => !pinnedReports.includes(item))
  if (otherReports.length) add({
    id: 'fleet:reports', label: `+${otherReports.length} evidence categories`, cluster: 'reports',
    status: 'active', fileId: 'Evidence summary', metric: `${EVENT_CATEGORIES.length} categories`,
    summary: 'Other detection categories and their available sample evidence.',
    route: `/site/${evidencePlants[0].id}/evidence`, position: { x: -30, y: reportY + 78 }, kpis: [],
    destinationLabel: 'More evidence categories',
    destinations: otherReports.map(({ category, clips }) => ({
      label: `${category.name} · ${plural(clips.length, 'clip')}`,
      route: clipPath(clips[0]?.siteId ?? evidencePlants[0].id, category.id),
    })),
  }, ['workspace:evidence'])
}
