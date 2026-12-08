import { cameraCompatibility, validateCamera, type Camera, type CameraAssignment, type CameraProtocol } from './camera'
import type { ModelDefinition } from './model'

export interface DeploymentProfile {
  id: string
  name: string
  description: string
  builtin?: boolean
  modules: {
    moduleId: string
    modelIds: string[]
    minConfidence: number
  }[]
}

export interface SiteAgent {
  id: string
  name: string
  location: string
  mode: 'central' | 'remote-agent'
  note: string
}

export interface ZoneRule {
  zone: string
  profileId: string
  concurrencyLimit: number
  agentId: string
}

export const SITE_AGENTS: SiteAgent[] = [
  {
    id: 'central',
    name: 'Central Plant Server',
    location: 'Local LAN',
    mode: 'central',
    note: 'Direct stream probing over local VLAN',
  },
  {
    id: 'warehouse-agent',
    name: 'Warehouse Edge Agent',
    location: 'Remote Building · WAN',
    mode: 'remote-agent',
    note: 'Tests streams locally in Warehouse and pushes summary metrics only',
  },
  {
    id: 'gate-agent',
    name: 'Gatehouse Agent',
    location: 'Perimeter Gate VLAN',
    mode: 'remote-agent',
    note: 'Isolated gate VLAN prober keeping backbone traffic low',
  },
]

export const DEFAULT_PROFILES: DeploymentProfile[] = [
  {
    id: 'gate-anpr',
    name: 'Gate ANPR Standard',
    description: 'License plate detection, text-row OCR, and vehicle classification for gates & weighbridges.',
    builtin: true,
    modules: [
      {
        moduleId: 'access',
        modelIds: ['plate-det', 'text-row', 'plate-ocr', 'veh-det'],
        minConfidence: 0.6,
      },
    ],
  },
  {
    id: 'floor-ppe-fire',
    name: 'Production PPE & Fire Safety',
    description: 'Personal protective equipment adherence paired with continuous fire and smoke detection.',
    builtin: true,
    modules: [
      {
        moduleId: 'ppe',
        modelIds: ['ppe-det', 'fire-det'],
        minConfidence: 0.55,
      },
    ],
  },
  {
    id: 'yard-vehicle-safety',
    name: 'Yard Vehicle & Hazard Zone',
    description: 'Mixed pedestrian PPE monitoring plus mobile equipment and heavy vehicle tracking.',
    builtin: true,
    modules: [
      {
        moduleId: 'ppe',
        modelIds: ['ppe-det'],
        minConfidence: 0.55,
      },
      {
        moduleId: 'vehicles',
        modelIds: ['veh-det', 'mhe-det'],
        minConfidence: 0.6,
      },
    ],
  },
  {
    id: 'warehouse-safety',
    name: 'Warehouse Floor PPE',
    description: 'Safety vest, helmet, and footwear checks across indoor racking and loading bays.',
    builtin: true,
    modules: [
      {
        moduleId: 'ppe',
        modelIds: ['ppe-det'],
        minConfidence: 0.55,
      },
    ],
  },
  {
    id: 'qc-metrology-defects',
    name: 'QC Surface & Metrology',
    description: 'Surface crack/spalling inspection (calibration-checked when mm/px is configured).',
    builtin: true,
    modules: [
      {
        moduleId: 'defects',
        modelIds: ['surf-cls', 'surf-det'],
        minConfidence: 0.6,
      },
    ],
  },
]

export function defaultZoneRule(zone: string): ZoneRule {
  const z = zone.trim().toLowerCase()
  if (z.includes('gate') || z.includes('weigh')) {
    return { zone, profileId: 'gate-anpr', concurrencyLimit: 3, agentId: 'gate-agent' }
  }
  if (z.includes('yard') || z.includes('despatch')) {
    return { zone, profileId: 'yard-vehicle-safety', concurrencyLimit: 3, agentId: 'central' }
  }
  if (z.includes('warehouse') || z.includes('store')) {
    return { zone, profileId: 'warehouse-safety', concurrencyLimit: 3, agentId: 'warehouse-agent' }
  }
  if (z.includes('qc') || z.includes('metrology')) {
    return { zone, profileId: 'qc-metrology-defects', concurrencyLimit: 2, agentId: 'central' }
  }
  return { zone, profileId: 'floor-ppe-fire', concurrencyLimit: 3, agentId: 'central' }
}

export function buildAssignmentsForProfile(
  siteId: string,
  cameraId: string,
  profile: DeploymentProfile,
  definitions: ModelDefinition[],
  camera?: Camera,
): CameraAssignment[] {
  const byId = new Map(definitions.map(d => [d.id, d]))
  const out: CameraAssignment[] = []

  for (const modEntry of profile.modules) {
    for (const modelId of modEntry.modelIds) {
      const def = byId.get(modelId)
      if (!def || def.status === 'absent' || !def.classes.length) continue
      if (camera && !cameraCompatibility(camera, def).ok) continue
      const thresholdOverrides: Record<string, number> = {}
      for (const cls of def.classes) thresholdOverrides[cls.id] = modEntry.minConfidence
      out.push({
        cameraId,
        instanceId: `${siteId}:${def.id}`,
        moduleId: modEntry.moduleId,
        enabledClasses: def.classes.filter(c => c.enabled).map(c => c.id),
        thresholdOverrides,
      })
    }
  }
  return out
}

export interface CsvImportPreview {
  valid: Camera[]
  invalid: { row: number; name: string; zone: string; reason: string }[]
  duplicates: { row: number; id: string; host: string; reason: string }[]
}

const VALID_PROTOCOLS: CameraProtocol[] = ['rtsps', 'rtsp', 'onvif', 'http-mjpeg', 'webrtc', 'usb', 'file']

function splitCsvLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      inQuotes = !inQuotes
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  result.push(current.trim())
  return result
}

export function parseCameraCsv(
  text: string,
  siteId: string,
  existingCameras: Camera[],
): CsvImportPreview {
  const lines = text
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean)

  const valid: Camera[] = []
  const invalid: CsvImportPreview['invalid'] = []
  const duplicates: CsvImportPreview['duplicates'] = []
  if (!lines.length) return { valid, invalid, duplicates }

  const headerCells = splitCsvLine(lines[0]).map(h => h.toLowerCase())
  const hasHeader = headerCells.includes('name') || headerCells.includes('host') || headerCells.includes('streamurl')
  const startRow = hasHeader ? 1 : 0

  const idx = (key: string, fallback: number) => {
    if (!hasHeader) return fallback
    const pos = headerCells.indexOf(key.toLowerCase())
    return pos >= 0 ? pos : -1
  }

  const knownHosts = new Set(existingCameras.map(c => c.host.trim().toLowerCase()))
  const knownIds = new Set(existingCameras.map(c => c.id.trim().toUpperCase()))
  const knownNames = new Set(existingCameras.map(c => c.name.trim().toLowerCase()))
  let nextNum =
    existingCameras.reduce((max, c) => Math.max(max, Number(c.id.replace(/\D/g, '')) || 0), 0) + 1

  for (let i = startRow; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i])
    const get = (key: string, fallback: number) => {
      const pos = idx(key, fallback)
      return pos >= 0 ? cols[pos] ?? '' : ''
    }

    const rawId = get('id', 0).trim()
    const name = get('name', 1).trim()
    const zone = get('zone', 2).trim() || 'Production'
    const rawProtoText = get('protocol', 3).trim().toLowerCase()
    if (rawProtoText && !VALID_PROTOCOLS.includes(rawProtoText as CameraProtocol)) {
      invalid.push({ row: i + 1, name: name || rawId || `Row ${i + 1}`, zone, reason: `Unsupported protocol "${rawProtoText}".` })
      continue
    }
    const protocol: CameraProtocol = (rawProtoText || 'rtsp') as CameraProtocol
    const host = get('host', 4).trim()
    const rawPortText = get('port', 5).trim()
    let portVal = 554
    if (rawPortText) {
      if (!/^\d+$/.test(rawPortText)) {
        invalid.push({ row: i + 1, name: name || rawId || `Row ${i + 1}`, zone, reason: `Invalid port "${rawPortText}".` })
        continue
      }
      portVal = Number(rawPortText)
    }
    const streamUrl = get('streamUrl', 6).trim() || `${protocol}://${host}:${portVal}/stream1`
    const width = Number(get('width', 7)) || 1920
    const height = Number(get('height', 8)) || 1080
    const fps = Number(get('fps', 9)) || 25
    const rawCodec = get('codec', 10).trim().toLowerCase()
    const codec: Camera['codec'] = rawCodec === 'h265' || rawCodec === 'mjpeg' ? rawCodec : 'h264'
    const mmRaw = Number(get('mmPerPx', 11))
    const mmPerPx = Number.isFinite(mmRaw) && mmRaw > 0 ? mmRaw : undefined

    const id = rawId || `C-${String(nextNum++).padStart(3, '0')}`

    if (knownIds.has(id.toUpperCase()) || (host && knownHosts.has(host.toLowerCase())) || (name && knownNames.has(name.toLowerCase()))) {
      duplicates.push({
        row: i + 1,
        id,
        host,
        reason: knownIds.has(id.toUpperCase())
          ? `Duplicate camera ID ${id}`
          : name && knownNames.has(name.toLowerCase())
            ? `Camera name "${name}" is already registered`
            : `Host ${host} already registered`,
      })
      continue
    }

    const candidate: Camera = {
      id,
      siteId,
      name,
      zone,
      protocol,
      host,
      port: portVal,
      streamUrl,
      credentialsRef: `secret:${siteId}:${id}`,
      width,
      height,
      fps,
      codec,
      mmPerPx,
      tags: ['bulk-import'],
      status: 'disabled',
      lifecycleState: 'queued',
      stateUpdatedAt: new Date().toISOString(),
      health: {
        lastSeen: new Date().toISOString(),
        fpsActual: 0,
        bitrateMbps: 0,
        dropRatePct: 0,
        uptime24hPct: 0,
      },
    }

    const problems = validateCamera(candidate)
    if (problems.length > 0) {
      invalid.push({ row: i + 1, name: name || id, zone, reason: problems[0] })
      continue
    }

    knownIds.add(id.toUpperCase())
    knownHosts.add(host.toLowerCase())
    if (name) knownNames.add(name.toLowerCase())
    valid.push(candidate)
  }

  return { valid, invalid, duplicates }
}

export const CSV_TEMPLATE_SAMPLE = [
  'id,name,zone,protocol,host,port,streamUrl,width,height,fps,codec,mmPerPx',
  'C-101,Gate 2 Inbound,Gate,rtsp,10.134.2.10,554,rtsp://10.134.2.10:554/stream1,1920,1080,25,h264,',
  'C-102,Bay C Line 1,Production,rtsp,10.134.3.11,554,rtsp://10.134.3.11:554/stream1,1920,1080,25,h264,0.40',
  'C-103,East Yard Crane,Yard,onvif,10.134.4.12,80,http://10.134.4.12/onvif/device_service,1920,1080,25,h264,',
  'C-104,Warehouse Aisle 4,Warehouse,rtsp,10.134.5.13,554,rtsp://10.134.5.13:554/stream1,1920,1080,25,h264,',
].join('\n')

/** Generates a realistic 400-camera plant CSV across 4 zones (Gate 40, Production 180, Yard 90, Warehouse 90) including ~5% intentional failure cases to demonstrate error capture + retry. */
export function generateIndustrial400Csv(existingCameras: Camera[]): string {
  const maxNum = existingCameras.reduce((m, c) => Math.max(m, Number(c.id.replace(/\D/g, '')) || 0), 100)
  let seq = maxNum + 1
  const rows: string[] = ['id,name,zone,protocol,host,port,streamUrl,width,height,fps,codec,mmPerPx']

  const zones: { zone: string; count: number; subnet: number; prefix: string }[] = [
    { zone: 'Gate', count: 40, subnet: 10, prefix: 'Gate Lane' },
    { zone: 'Production', count: 180, subnet: 20, prefix: 'Prod Bay' },
    { zone: 'Yard', count: 90, subnet: 30, prefix: 'Yard Sector' },
    { zone: 'Warehouse', count: 90, subnet: 40, prefix: 'Warehouse Aisle' },
  ]

  let index = 0
  for (const cfg of zones) {
    for (let k = 1; k <= cfg.count; k++) {
      index++
      const id = `C-${String(seq++).padStart(3, '0')}`
      const host = `10.134.${cfg.subnet}.${10 + (k % 230)}`
      const name = `${cfg.prefix} ${String(k).padStart(2, '0')}`
      // Deliberate deterministic test failure patterns (~4% of batch): wrong password, timeout, low resolution
      let width = 1920
      let height = 1080
      let url = `rtsp://${host}:554/stream1`
      if (index % 53 === 0) url = `rtsp://${host}:554/badpass`
      else if (index % 47 === 0) url = `rtsp://${host}:554/timeout`
      else if (index % 79 === 0) {
        width = 480
        height = 360
      }
      rows.push(`${id},${name},${cfg.zone},rtsp,${host},554,${url},${width},${height},25,h264,${cfg.zone === 'Production' ? '0.42' : ''}`)
    }
  }
  return rows.join('\n')
}

/** Simulates discovering cameras on a subnet range, outputting validated Camera drafts ready for batch queueing. */
export function scanSubnetCameras(
  subnet: string,
  zone: string,
  protocol: CameraProtocol,
  count: number,
  siteId: string,
  existingCameras: Camera[],
): Camera[] {
  const baseMatch = subnet.trim().match(/^(\d{1,3}\.\d{1,3}\.\d{1,3})\./)
  const prefix = baseMatch ? baseMatch[1] : '10.134.50'
  const knownHosts = new Set(existingCameras.map(c => c.host))
  let seq = existingCameras.reduce((m, c) => Math.max(m, Number(c.id.replace(/\D/g, '')) || 0), 100) + 1

  const out: Camera[] = []
  let octet = 10
  while (out.length < count && octet < 250) {
    const host = `${prefix}.${octet++}`
    if (knownHosts.has(host)) continue
    const id = `C-${String(seq++).padStart(3, '0')}`
    const streamUrl =
      protocol === 'onvif'
        ? `http://${host}/onvif/device_service`
        : protocol === 'http-mjpeg'
        ? `http://${host}/video.mjpg`
        : `rtsp://${host}:554/stream1`
    out.push({
      id,
      siteId,
      name: `${zone} Cam ${out.length + 1}`,
      zone,
      protocol,
      host,
      port: protocol === 'onvif' ? 80 : 554,
      streamUrl,
      credentialsRef: `secret:${siteId}:${id}`,
      width: 1920,
      height: 1080,
      fps: 25,
      codec: 'h264',
      tags: ['subnet-scan'],
      status: 'disabled',
      lifecycleState: 'queued',
      stateUpdatedAt: new Date().toISOString(),
      health: {
        lastSeen: new Date().toISOString(),
        fpsActual: 0,
        bitrateMbps: 0,
        dropRatePct: 0,
        uptime24hPct: 0,
      },
    })
  }
  return out
}
