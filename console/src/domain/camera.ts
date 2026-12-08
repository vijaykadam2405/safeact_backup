import type { ModelDefinition } from './model'

export type CameraProtocol = 'rtsps' | 'rtsp' | 'onvif' | 'http-mjpeg' | 'webrtc' | 'usb' | 'file'
export type CameraStatus = 'online' | 'degraded' | 'offline' | 'disabled'
export type CameraLifecycleState =
  | 'queued'
  | 'testing'
  | 'configuring'
  | 'waiting_activation'
  | 'active'
  | 'failed'

export interface CameraHealth {
  lastSeen: string
  fpsActual: number
  bitrateMbps: number
  dropRatePct: number
  uptime24hPct: number
  lastError?: string
}

/**
 * Admin-only record. Connection details are secrets: shared viewers must never
 * receive this type, only the aggregate analytics projection.
 */
export interface Camera {
  id: string
  siteId: string
  name: string
  assetTag?: string
  zone: string
  protocol: CameraProtocol
  host: string
  port?: number
  streamUrl: string
  verifySsl?: boolean
  caCertificateName?: string
  caCertificatePem?: string
  /** Opaque reference; the credential itself never reaches the frontend. */
  credentialsRef?: string
  width: number
  height: number
  fps: number
  codec: 'h264' | 'h265' | 'mjpeg'
  mmPerPx?: number
  tags: string[]
  status: CameraStatus
  setupIncomplete?: boolean
  previousStatus?: CameraStatus
  previousLifecycle?: CameraLifecycleState
  health: CameraHealth
  lifecycleState?: CameraLifecycleState
  failureReason?: string
  stateUpdatedAt?: string
  profileId?: string
  agentId?: string
  revision?: number
  etag?: string
  enabled?: boolean
  healthMetricsAvailable?: boolean
}

export function deriveLifecycleState(camera: Pick<Camera, 'status' | 'lifecycleState'>): CameraLifecycleState {
  if (camera.lifecycleState) return camera.lifecycleState
  if (camera.status === 'online' || camera.status === 'degraded') return 'active'
  if (camera.status === 'offline') return 'failed'
  return 'queued'
}

export interface CameraAssignment {
  cameraId: string
  instanceId: string
  /** The module this was assigned under. Without it the assignment counts for every module that uses the model. */
  moduleId?: string
  enabledClasses: string[]
  /** Class selection to restore when a paused model is turned back on. */
  pausedClasses?: string[]
  thresholdOverrides: Record<string, number>
}

export function setAssignmentClass(assignment: CameraAssignment, classId: string, enabled: boolean): CameraAssignment {
  const { pausedClasses: _paused, ...current } = assignment
  const enabledClasses = current.enabledClasses.filter(id => id !== classId)
  return { ...current, enabledClasses: enabled ? [...enabledClasses, classId] : enabledClasses }
}

export function setAssignmentDetections(assignment: CameraAssignment, definition: ModelDefinition, enabled: boolean): CameraAssignment {
  if (!enabled) return { ...assignment, pausedClasses: [...assignment.enabledClasses], enabledClasses: [] }
  if (assignment.enabledClasses.length) return assignment
  const { pausedClasses, ...current } = assignment
  const available = new Set(definition.classes.map(item => item.id))
  const saved = pausedClasses?.filter(id => available.has(id))
  const defaults = definition.classes.filter(item => item.enabled).map(item => item.id)
  return { ...current, enabledClasses: saved ?? (defaults.length ? defaults : [...available]) }
}

export type Compatibility = { ok: boolean; reasons: string[] }

/** Derived, never stored. */
export function cameraCompatibility(camera: Camera, def: ModelDefinition): Compatibility {
  const reasons: string[] = []
  if (camera.status === 'disabled') reasons.push('camera is disabled')
  else if (camera.setupIncomplete || deriveLifecycleState(camera) !== 'active') reasons.push('complete camera configuration first')
  if (def.requires.minWidth && camera.width < def.requires.minWidth) reasons.push(`needs width of at least ${def.requires.minWidth}px`)
  if (def.requires.minFps && camera.fps < def.requires.minFps) reasons.push(`needs at least ${def.requires.minFps} fps`)
  if (def.requires.needsScale && !camera.mmPerPx) reasons.push('needs a mm-per-pixel calibration')
  if (def.status === 'absent') reasons.push('model is not trained')
  return { ok: reasons.length === 0, reasons }
}

const SCHEMES: Record<CameraProtocol, string[]> = {
  rtsps: ['rtsps://'],
  rtsp: ['rtsp://', 'rtsps://'],
  onvif: ['http://', 'https://'],
  'http-mjpeg': ['http://', 'https://'],
  webrtc: ['http://', 'https://', 'wss://'],
  usb: ['/dev/', 'usb:'],
  file: ['file:', '/', './'],
}

export function hasStreamUrlCredentials(streamUrl: string): boolean {
  const match = /^[a-z][a-z0-9+.-]*:\/\/([^/?#]*)/i.exec(streamUrl.trim())
  return Boolean(match && match[1].includes('@'))
}

export function stripStreamUrlCredentials(streamUrl: string): string {
  return streamUrl.replace(/^([a-z][a-z0-9+.-]*:\/\/)[^/?#@]+@/i, '$1')
}

export function validateCamera(input: Partial<Camera>): string[] {
  const errors: string[] = []
  if (!input.name?.trim()) errors.push('Name is required.')
  if (!input.zone?.trim()) errors.push('Zone is required.')
  if (!input.protocol) errors.push('Protocol is required.')
  else if (!input.streamUrl?.trim() || !SCHEMES[input.protocol].some(prefix => input.streamUrl!.trim().startsWith(prefix))) {
    errors.push(`Stream URL must start with ${SCHEMES[input.protocol].join(' or ')}.`)
  } else {
    const trimmed = input.streamUrl.trim()
    if (hasStreamUrlCredentials(trimmed)) {
      errors.push('Do not embed username or password inside the stream URL; use the dedicated credential fields instead.')
    }
    if (['rtsps', 'rtsp', 'onvif', 'http-mjpeg', 'webrtc'].includes(input.protocol)) {
      const authority = /^[a-z][a-z0-9+.-]*:\/\/([^/?#]*)/i.exec(trimmed)?.[1] ?? ''
      const cleanHost = authority.replace(/^[^@]*@/, '').replace(/:\d+$/, '')
      if (!cleanHost) errors.push('Stream URL must include a valid host or IP address.')
    }
  }
  if (!input.host?.trim()) errors.push('Host or address is required.')
  if (input.port !== undefined && (!Number.isInteger(input.port) || input.port < 1 || input.port > 65535)) errors.push('Port must be 1-65535.')
  if (!input.width || !input.height || input.width < 160 || input.height < 120) errors.push('Resolution is too small.')
  if (!input.fps || input.fps < 1 || input.fps > 120) errors.push('Frame rate must be 1-120.')
  return errors
}

/** Cameras running each module, derived from model assignments so there is one source of truth. */
export function moduleAssignment(assignments: CameraAssignment[], modelModules: Record<string, string[]>, siteId: string): Record<string, string[]> {
  const out: Record<string, Set<string>> = {}
  for (const item of assignments) {
    const modelId = item.instanceId.startsWith(`${siteId}:`) ? item.instanceId.slice(siteId.length + 1) : item.instanceId
    for (const moduleId of item.moduleId ? [item.moduleId] : modelModules[modelId] ?? []) (out[moduleId] ??= new Set()).add(item.cameraId)
  }
  return Object.fromEntries(Object.entries(out).map(([moduleId, ids]) => [moduleId, [...ids]]))
}
