import { MODELS, RESOLVED_MODULES } from '@/registry'
import { getPlant, plantFixtures } from '@/data/plants'
import { EVENT_CATEGORIES, EVIDENCE } from '@/registry/fleet'
import type { Camera, CameraAssignment, CameraStatus } from '@/domain/camera'
import type { AnalyticsQuery, PlantAnalytics, TimePoint } from '@/domain/detection'
import type { ClassDef, ModelDefinition } from '@/domain/model'

/**
 * DEMO DATA ONLY.
 *
 * Everything in this file exists so the screens have something to show before a
 * backend is connected. It is generated the same way for every plant and holds
 * no plant-specific logic. Replace this file's callers (the demo adapter) with
 * an API adapter and nothing else in the app changes.
 */

const DEMO_ZONES = ['Gate', 'Production', 'Yard', 'Despatch', 'Stores']
const DEMO_SPOTS = ['Main gate', 'Weighbridge', 'Casting bay', 'Demoulding line', 'Curing yard', 'Rebar shop', 'Batching plant', 'Stockyard', 'Despatch ramp', 'Canteen approach', 'Store aisle', 'Yard road']

/** Small deterministic hash so a plant always gets the same demo numbers. */
export function hash(text: string): number {
  let value = 2166136261
  for (let index = 0; index < text.length; index++) value = Math.imul(value ^ text.charCodeAt(index), 16777619)
  return value >>> 0
}
const pick = (seed: string, modulo: number) => hash(seed) % modulo

export function demoModelDefinitions(): ModelDefinition[] {
  return MODELS.map(model => {
    const classes: ClassDef[] = model.classes.map(id => ({ id, label: id.replace(/_/g, ' '), severity: 'info', defaultThreshold: 0.5, enabled: true }))
    const moduleIds = RESOLVED_MODULES.filter(module => module.models.some(item => item.id === model.id)).map(module => module.id)
    return {
      id: model.id, name: model.name, version: '1.0.0', kind: model.kind, arch: model.arch, note: model.note,
      artefacts: model.artefacts, costOverride: model.costOverride, moduleIds, classes, parameters: [],
      outputs: [], requires: model.kind === 'detector' ? { minWidth: 640 } : {}, licence: model.licence, status: model.status,
    }
  })
}

export function demoCameras(siteId: string): Camera[] {
  const plant = getPlant(siteId)
  if (!plant) return []
  const count = plant.cameras
  // A plant with a supplied inventory keeps its real names, zones and calibration; the rest are generated.
  const supplied = plantFixtures(siteId).cameras
  const evidenceNames = new Map(EVIDENCE.filter(item => item.siteId === siteId).map(item => [item.cameraRef, item.cameraName]))
  return Array.from({ length: count }, (_, index) => {
    const number = String(index + 1).padStart(2, '0')
    const status: CameraStatus = plant.status === 'offline' ? 'offline' : index === count - 1 && plant.status === 'degraded' ? 'degraded' : index < plant.camerasArmed ? 'online' : 'disabled'
    return {
      id: `C-${number}`, siteId, name: supplied[index]?.name ?? evidenceNames.get(`C-${number}`) ?? DEMO_SPOTS[index % DEMO_SPOTS.length], zone: supplied[index]?.zone ?? DEMO_ZONES[index % DEMO_ZONES.length],
      protocol: 'rtsp', host: `10.${pick(siteId, 200) + 1}.0.${index + 10}`, port: 554, streamUrl: `rtsp://10.${pick(siteId, 200) + 1}.0.${index + 10}:554/stream1`,
      credentialsRef: `secret:${siteId}:C-${number}`, width: 1920, height: 1080, fps: 25, codec: 'h264', mmPerPx: supplied[index]?.mmPerPx, tags: [], status,
      health: { lastSeen: new Date(0).toISOString(), fpsActual: status === 'online' ? 24.6 : 0, bitrateMbps: status === 'online' ? 3.81 : 0, dropRatePct: status === 'degraded' ? 6.2 : 0.2, uptime24hPct: status === 'online' ? 99.6 : status === 'degraded' ? 91 : 0, lastError: status === 'offline' ? 'No route to host' : undefined },
    }
  })
}

function series(seed: string, days: number, base: number): TimePoint[] {
  const points = days === 1 ? 24 : days
  return Array.from({ length: points }, (_, index) => ({ t: days === 1 ? `${index}:00` : `D-${points - index}`, count: Math.max(0, Math.round(base * (0.6 + (pick(`${seed}:${index}`, 80) / 100)))) }))
}

export function demoAnalytics(query: AnalyticsQuery): PlantAnalytics | null {
  const plant = getPlant(query.siteId)
  if (!plant) return null
  const { siteId, rangeDays } = query
  const scale = (plant.cameras ? Math.max(1, plant.camerasArmed) : 0) * (rangeDays === 1 ? 6 : rangeDays === 7 ? 40 : 160)
  const evidence = EVIDENCE.filter(item => item.siteId === siteId)
  const cameras = demoCameras(siteId)
  const categories = query.moduleId ? EVENT_CATEGORIES.filter(category => category.moduleIds.includes(query.moduleId!)) : EVENT_CATEGORIES
  const byCategory = categories.map(category => ({ id: category.id, label: category.name, count: Math.round(scale * (0.05 + pick(`${siteId}:${category.id}`, 30) / 100)) + evidence.filter(item => item.categoryId === category.id).length }))
  const total = byCategory.reduce((sum, item) => sum + item.count, 0)
  const byCamera = cameras.filter(camera => camera.status !== 'disabled').map(camera => ({ id: camera.id, label: camera.name, count: Math.round(scale * (0.2 + pick(`${siteId}:${camera.id}`, 50) / 100)) }))
  const byModel = RESOLVED_MODULES.filter(module => module.readiness !== 'planned' && (!query.moduleId || module.id === query.moduleId)).map(module => ({ id: module.id, label: module.name, count: Math.round(scale * (0.3 + pick(`${siteId}:${module.id}`, 60) / 100)) }))
  const critical = plant.criticalAlarms, open = plant.openAlarms
  return {
    siteId, rangeDays,
    cameras: { total: plant.cameras, online: cameras.filter(camera => camera.status === 'online').length, armed: plant.camerasArmed },
    activeModels: scale ? byModel.length : 0, detections: total, openAlerts: open, criticalAlerts: critical,
    trend: series(`${siteId}:t:${query.moduleId ?? ''}`, rangeDays, total / Math.max(1, rangeDays === 1 ? 24 : rangeDays)), previousTrend: series(`${siteId}:p:${query.moduleId ?? ''}`, rangeDays, total * 0.9 / Math.max(1, rangeDays === 1 ? 24 : rangeDays)),
    byCategory, byCamera, byModel,
    bySeverity: [{ severity: 'critical', count: critical * rangeDays }, { severity: 'warning', count: open * rangeDays }, { severity: 'info', count: Math.round(total / 3) }],
  }
}

/** Starting assignments from a plant's supplied module-to-camera plan, if it has one. */
export function demoAssignments(siteId: string, cameras: Camera[], definitions: ModelDefinition[]): CameraAssignment[] {
  const known = new Set(cameras.map(camera => camera.id)), out: CameraAssignment[] = []
  for (const [moduleId, cameraIds] of Object.entries(plantFixtures(siteId).assignment)) {
    for (const cameraId of cameraIds.filter(id => known.has(id))) {
      for (const def of definitions.filter(item => item.moduleIds.includes(moduleId) && item.status !== 'absent' && item.classes.length)) {
        out.push({ cameraId, instanceId: `${siteId}:${def.id}`, moduleId, enabledClasses: def.classes.filter(item => item.enabled).map(item => item.id), thresholdOverrides: {} })
      }
    }
  }
  return out
}
