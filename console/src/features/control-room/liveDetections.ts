import { realWorkspace } from '@/auth/workspace'
import type { Camera, CameraAssignment } from '@/domain/camera'
import type { ModelDefinition } from '@/domain/model'
import { RESOLVED_MODULES } from '@/registry'

export interface LiveDetectionBox {
  id: string
  moduleId: string
  label: string
  confidence: number
  tone: 'ok' | 'warn' | 'crit' | 'accent'
  xPct: number
  yPct: number
  wPct: number
  hPct: number
}

export interface CameraLivePipeline {
  camera: Camera
  activeModules: { id: string; name: string }[]
  enabledClassCount: number
  detections: LiveDetectionBox[]
  alertCount: number
}

const BOX_SLOTS = [
  { xPct: 10, yPct: 26, wPct: 20, hPct: 44 },
  { xPct: 37, yPct: 30, wPct: 22, hPct: 42 },
  { xPct: 60, yPct: 22, wPct: 21, hPct: 46 },
  { xPct: 22, yPct: 50, wPct: 24, hPct: 32 },
  { xPct: 52, yPct: 52, wPct: 24, hPct: 30 },
] as const

const CLASS_LABEL_OVERRIDES: Record<string, { label: string; tone: LiveDetectionBox['tone'] }> = {
  helmet: { label: 'HELMET OK', tone: 'ok' },
  no_helmet: { label: 'NO HELMET', tone: 'crit' },
  vest: { label: 'VEST OK', tone: 'ok' },
  no_vest: { label: 'NO VEST', tone: 'warn' },
  boots: { label: 'BOOTS OK', tone: 'ok' },
  footwear: { label: 'FOOTWEAR OK', tone: 'ok' },
  smoke: { label: 'SMOKE HAZARD', tone: 'crit' },
  flame: { label: 'FLAME DETECTED', tone: 'crit' },
  person: { label: 'PERSON', tone: 'accent' },
  license_plate: { label: 'MH 12 AB 4587', tone: 'accent' },
  plate: { label: 'PLATE OCR', tone: 'accent' },
  vehicle: { label: 'VEHICLE', tone: 'ok' },
  truck: { label: 'HEAVY TRUCK', tone: 'ok' },
  forklift: { label: 'FORKLIFT', tone: 'warn' },
  near_miss: { label: 'PROXIMITY 1.6m', tone: 'warn' },
  crack: { label: 'CRACK', tone: 'warn' },
  honeycomb: { label: 'HONEYCOMB', tone: 'warn' },
  spalling: { label: 'SPALLING', tone: 'crit' },
  gauge: { label: '6.42 BAR OK', tone: 'ok' },
  digital_display: { label: 'READ 218.4°C', tone: 'accent' },
  dimension: { label: '2400mm ±0.8', tone: 'ok' },
}

function seedHash(text: string): number {
  let value = 2166136261
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619)
  return value >>> 0
}

/**
 * Derives live visual detections for a camera strictly from the models and
 * enabled detection classes actually assigned to it in Control Room.
 */
export function buildCameraLivePipeline(
  camera: Camera,
  assignments: CameraAssignment[],
  definitions: ModelDefinition[],
  tick = 0,
): CameraLivePipeline {
  const byInstance = new Map(definitions.map(def => [`${camera.siteId}:${def.id}`, def]))
  const camAssignments = assignments.filter(item => item.cameraId === camera.id && item.enabledClasses.length > 0)

  const moduleIds = new Set<string>()
  const classCandidates: { moduleId: string; classId: string; label: string; threshold: number }[] = []

  for (const asg of camAssignments) {
    const def = byInstance.get(asg.instanceId)
    if (!def) continue
    const targetModules = asg.moduleId ? [asg.moduleId] : def.moduleIds
    for (const modId of targetModules) moduleIds.add(modId)

    const primaryMod = targetModules[0] ?? 'general'
    for (const classId of asg.enabledClasses) {
      const clsDef = def.classes.find(c => c.id === classId)
      const threshold = asg.thresholdOverrides[classId] ?? clsDef?.defaultThreshold ?? 0.5
      classCandidates.push({
        moduleId: primaryMod,
        classId,
        label: clsDef?.label ?? classId.replace(/_/g, ' '),
        threshold,
      })
    }
  }

  const activeModules = RESOLVED_MODULES
    .filter(m => moduleIds.has(m.id))
    .map(m => ({ id: m.id, name: m.name }))

  if (realWorkspace || camera.status === 'offline' || camera.status === 'disabled' || classCandidates.length === 0) {
    return {
      camera,
      activeModules,
      enabledClassCount: classCandidates.length,
      detections: [],
      alertCount: 0,
    }
  }

  // Pick up to 3 representative live detections rotating cleanly with the camera hash + tick.
  const h = seedHash(`${camera.id}:${camera.zone}`)
  const maxBoxes = Math.min(3, classCandidates.length)
  const detections: LiveDetectionBox[] = []

  for (let i = 0; i < maxBoxes; i++) {
    const candidate = classCandidates[(h + i + tick) % classCandidates.length]
    const slot = BOX_SLOTS[(h + i) % BOX_SLOTS.length]
    const key = candidate.classId.toLowerCase()
    const preset = CLASS_LABEL_OVERRIDES[key]
    const driftX = ((tick + i) % 3) * 2 - 2
    const driftY = ((tick + i) % 2) * 2 - 1

    const isException = key.includes('no_') || key.includes('smoke') || key.includes('flame') || key.includes('crack') || key.includes('near')
    const conf = Math.min(0.98, Math.max(candidate.threshold + 0.14, 0.84 + ((h + i * 7) % 13) / 100))

    detections.push({
      id: `${camera.id}-${candidate.classId}-${i}`,
      moduleId: candidate.moduleId,
      label: preset?.label ?? candidate.label.toUpperCase(),
      confidence: Number(conf.toFixed(2)),
      tone: preset?.tone ?? (isException ? 'warn' : 'ok'),
      xPct: Math.max(6, Math.min(64, slot.xPct + driftX)),
      yPct: Math.max(16, Math.min(62, slot.yPct + driftY)),
      wPct: slot.wPct,
      hPct: slot.hPct,
    })
  }

  const alertCount = detections.filter(d => d.tone === 'crit' || d.tone === 'warn').length

  return {
    camera,
    activeModules,
    enabledClassCount: classCandidates.length,
    detections,
    alertCount,
  }
}
