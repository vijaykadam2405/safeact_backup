import type { Camera } from '@/domain/camera'
import { CAMERA_DATA_CHANGED } from '../changes'
import type { CameraApi, CameraSaveOptions, CameraTestInput, CameraTestResult } from '../contracts'
import type { ApiResponse } from './http'
import { apiRequest } from './http'

interface PaginatedCameras {
  items: RawCamera[]
  nextCursor?: string | number | null
}

type RawCamera = Partial<Camera> & {
  id: string
  revision?: number
  etag?: string
  enabled?: boolean
  healthMetricsAvailable?: boolean
}

interface RawProbeResponse {
  ok?: boolean
  status?: 'succeeded' | 'queued' | 'running' | 'failed' | 'expired'
  message?: string
  detail?: string
  latencyMs?: number
  cameraId?: string
  probeId?: string
  jobId?: string
  statusUrl?: string
  expiresAt?: string
  revision?: number
  agentId?: string
  requestId?: string
  width?: number
  height?: number
  fps?: number
  codec?: Camera['codec']
}

interface RawAgent {
  id: string
  name?: string
  status?: string
  approved?: boolean
}

function notifyCameraChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(CAMERA_DATA_CHANGED))
  }
}

function normalizeCamera(raw: RawCamera, siteIdFallback: string, etag?: string): Camera {
  const tags = Array.isArray(raw.tags) ? raw.tags : []
  const assetFromTag = tags.find(t => t.startsWith('asset:'))?.slice(6)
  const streamUrl = raw.streamUrl ?? ''
  const protocol =
    raw.protocol === 'rtsp' && streamUrl.toLowerCase().startsWith('rtsps://')
      ? 'rtsps'
      : (raw.protocol ?? (streamUrl.toLowerCase().startsWith('rtsps://') ? 'rtsps' : 'rtsp'))

  return {
    id: String(raw.id),
    siteId: raw.siteId ?? siteIdFallback,
    name: raw.name ?? '',
    assetTag: raw.assetTag ?? assetFromTag,
    zone: raw.zone ?? '',
    protocol,
    host: raw.host ?? '',
    port: raw.port,
    streamUrl,
    credentialsRef: raw.credentialsRef,
    width: raw.width ?? 1920,
    height: raw.height ?? 1080,
    fps: raw.fps ?? 25,
    codec: raw.codec ?? 'h264',
    mmPerPx: raw.mmPerPx,
    tags,
    status: raw.status ?? 'offline',
    setupIncomplete: raw.setupIncomplete,
    previousStatus: raw.previousStatus,
    previousLifecycle: raw.previousLifecycle,
    health: raw.health ?? {
      lastSeen: '',
      fpsActual: 0,
      bitrateMbps: 0,
      dropRatePct: 0,
      uptime24hPct: 0,
    },
    lifecycleState: raw.lifecycleState,
    failureReason: raw.failureReason,
    stateUpdatedAt: raw.stateUpdatedAt,
    profileId: raw.profileId,
    agentId: raw.agentId,
    revision: raw.revision,
    etag: etag ?? raw.etag,
    enabled: raw.enabled,
    healthMetricsAvailable: raw.healthMetricsAvailable,
  }
}

function sitePath(siteId: string) {
  return `/api/v1/sites/${encodeURIComponent(siteId)}`
}

async function readCamera(siteId: string, cameraId: string): Promise<Camera> {
  const res = await apiRequest<RawCamera>(`${sitePath(siteId)}/cameras/${encodeURIComponent(cameraId)}`)
  return normalizeCamera(res.data, siteId, res.etag)
}

async function pickAgentId(siteId: string, preferred?: string): Promise<string | undefined> {
  if (preferred) return preferred
  try {
    const res = await apiRequest<RawAgent[] | { items?: RawAgent[] }>(`${sitePath(siteId)}/camera-agents`)
    const list = Array.isArray(res.data) ? res.data : (res.data?.items ?? [])
    if (list.length <= 1) return list[0]?.id
    const online = list.find(a => a.status === 'online' || a.approved)
    return online?.id ?? list[0]?.id
  } catch {
    return undefined
  }
}

function sleep(ms: number) {
  return new Promise(resolve => window.setTimeout(resolve, ms))
}

export function createApiCameraService(): CameraApi {
  return {
    async list(siteId: string): Promise<Camera[]> {
      const items: Camera[] = []
      let cursor: string | number = 0
      const seen = new Set<string>()

      while (true) {
        const cursorKey: string = String(cursor)
        if (seen.has(cursorKey)) break
        seen.add(cursorKey)

        const res: ApiResponse<PaginatedCameras | RawCamera[]> = await apiRequest<PaginatedCameras | RawCamera[]>(
          `${sitePath(siteId)}/cameras?limit=100&cursor=${encodeURIComponent(cursorKey)}`,
        )
        if (Array.isArray(res.data)) {
          items.push(...res.data.map(raw => normalizeCamera(raw, siteId)))
          break
        }
        const pageItems = res.data?.items ?? []
        items.push(...pageItems.map(raw => normalizeCamera(raw, siteId)))
        const next: string | number | null | undefined = res.data?.nextCursor
        if (next === null || next === undefined || next === '' || pageItems.length === 0) {
          break
        }
        cursor = next
      }

      return items
    },

    read: readCamera,

    async save(camera: Camera, options?: CameraSaveOptions): Promise<Camera> {
      const base = sitePath(camera.siteId)

      const mergedTags = [
        ...(camera.tags ?? []).filter(t => !t.startsWith('asset:')),
        ...(camera.assetTag?.trim() ? [`asset:${camera.assetTag.trim()}`] : []),
      ]

      if (options?.setupOnly) {
        if (options.create || !camera.id) {
          const res = await apiRequest<RawCamera>(`${base}/cameras`, {
            method: 'POST',
            idempotencyKey: options.idempotencyKey,
            body: {
              name: camera.name.trim(),
              zone: camera.zone.trim(),
              ...(mergedTags.length ? { tags: mergedTags } : {}),
              ...(camera.mmPerPx !== undefined ? { mmPerPx: camera.mmPerPx } : {}),
            },
          })
          notifyCameraChange()
          return normalizeCamera(res.data, camera.siteId, res.etag)
        }

        let ifMatch = options.etag ?? camera.etag ?? options.expected?.etag
        if (!ifMatch) {
          ifMatch = (await readCamera(camera.siteId, camera.id)).etag
        }
        const res = await apiRequest<RawCamera>(`${base}/cameras/${encodeURIComponent(camera.id)}`, {
          method: 'PATCH',
          ifMatch,
          body: {
            name: camera.name.trim(),
            zone: camera.zone.trim(),
            ...(mergedTags.length || camera.tags ? { tags: mergedTags } : {}),
            ...(camera.mmPerPx !== undefined ? { mmPerPx: camera.mmPerPx } : {}),
          },
        })
        notifyCameraChange()
        return normalizeCamera(res.data, camera.siteId, res.etag)
      }

      if (!camera.id) {
        throw new Error('Server camera ID is missing. Complete step 1 or Verify Connection first.')
      }

      let ifMatch = options?.etag ?? camera.etag ?? options?.expected?.etag
      if (!ifMatch) {
        ifMatch = (await readCamera(camera.siteId, camera.id)).etag
      }

      const payload: Record<string, unknown> = {
        id: camera.id,
        siteId: camera.siteId,
        name: camera.name.trim(),
        zone: camera.zone.trim(),
        protocol: camera.protocol === 'rtsps' ? 'rtsp' : camera.protocol,
        host: camera.host.trim(),
        ...(camera.port !== undefined ? { port: camera.port } : {}),
        streamUrl: camera.streamUrl.trim(),
        width: camera.width,
        height: camera.height,
        fps: camera.fps,
        codec: camera.codec,
        tags: mergedTags,
        status: camera.status,
        ...(camera.mmPerPx !== undefined ? { mmPerPx: camera.mmPerPx } : {}),
        ...(camera.agentId ? { agentId: camera.agentId } : {}),
        ...(camera.enabled !== undefined ? { enabled: camera.enabled } : {}),
        ...(options?.probeId ? { probeId: options.probeId } : {}),
      }

      if (camera.credentialsRef && !camera.credentialsRef.startsWith('secret:')) {
        payload.credentialsRef = camera.credentialsRef
      }

      const res = await apiRequest<RawCamera>(`${base}/cameras/${encodeURIComponent(camera.id)}`, {
        method: 'PUT',
        ifMatch,
        body: payload,
      })
      notifyCameraChange()
      return normalizeCamera(res.data, camera.siteId, res.etag)
    },

    async testConnection(draft: CameraTestInput): Promise<CameraTestResult> {
      const siteId = draft.siteId || 'chakan'
      const agentId = await pickAgentId(siteId, draft.agentId)

      const body: Record<string, unknown> = {
        siteId,
        ...(draft.id ? { id: draft.id, cameraId: draft.id } : {}),
        name: draft.name?.trim() || 'Camera verification',
        zone: draft.zone?.trim() || 'Gate',
        protocol: draft.protocol === 'rtsps' ? 'rtsp' : (draft.protocol ?? 'rtsp'),
        host: draft.host?.trim() ?? '',
        ...(draft.port !== undefined ? { port: draft.port } : {}),
        streamUrl: draft.streamUrl?.trim() ?? '',
        width: draft.width ?? 1920,
        height: draft.height ?? 1080,
        fps: draft.fps ?? 25,
        codec: draft.codec ?? 'h264',
        tags: draft.tags ?? [],
        status: draft.status ?? 'offline',
        ...(agentId ? { agentId } : {}),
        ...(draft.credentialsRef && !draft.credentialsRef.startsWith('secret:') ? { credentialsRef: draft.credentialsRef } : {}),
        ...(draft.username ? { username: draft.username } : {}),
        ...(draft.password ? { password: draft.password } : {}),
      }

      const initialRes = await apiRequest<RawProbeResponse>(`${sitePath(siteId)}/cameras/test-connection`, {
        method: 'POST',
        body,
        timeoutMs: 35000,
        idempotencyKey: draft.idempotencyKey,
      })

      let latest = initialRes.data
      let etag = initialRes.etag ?? draft.etag
      let requestId = latest.requestId ?? initialRes.requestId

      if (!latest.ok && (latest.status === 'queued' || latest.status === 'running') && latest.statusUrl) {
        let pollUrl: string = latest.statusUrl
        const deadline = Date.now() + 60000
        while (Date.now() < deadline) {
          await sleep(1000)
          const pollRes = await apiRequest<RawProbeResponse>(pollUrl, { timeoutMs: 15000 })
          latest = pollRes.data
          if (latest.statusUrl) pollUrl = latest.statusUrl
          etag = pollRes.etag ?? etag
          requestId = latest.requestId ?? pollRes.requestId ?? requestId
          if (latest.ok || latest.status === 'succeeded' || latest.status === 'failed' || latest.status === 'expired') {
            break
          }
        }
      }

      const cameraId = latest.cameraId ?? draft.id
      if ((latest.ok || latest.status === 'succeeded') && cameraId && !etag) {
        try {
          etag = (await readCamera(siteId, cameraId)).etag
        } catch {
          /* keep available metadata */
        }
      }

      const ok = Boolean(latest.ok || latest.status === 'succeeded')
      const baseMsg =
        latest.message ??
        latest.detail ??
        (ok
          ? `Stream verified${latest.latencyMs ? ` (${latest.latencyMs} ms)` : ''}.`
          : `Stream verification ${latest.status ?? 'failed'}.`)

      return {
        ok,
        status: latest.status ?? (ok ? 'succeeded' : 'failed'),
        latencyMs: latest.latencyMs,
        message: !ok && requestId && !baseMsg.includes(requestId) ? `${baseMsg} (Request ID: ${requestId})` : baseMsg,
        cameraId,
        probeId: latest.probeId,
        jobId: latest.jobId,
        statusUrl: latest.statusUrl,
        expiresAt: latest.expiresAt,
        revision: latest.revision,
        etag,
        agentId: latest.agentId ?? agentId,
        requestId,
        width: latest.width,
        height: latest.height,
        fps: latest.fps,
        codec: latest.codec,
      }
    },

    async saveBatch() {
      throw new Error('Batch camera saves are not supported in the RTSP backend integration.')
    },
    async setLifecycle() {
      throw new Error('Batch lifecycle updates are not supported in the RTSP backend integration.')
    },
    async remove() {
      throw new Error('Camera deletion is not supported in the RTSP backend integration.')
    },
    async listAssignments() {
      return []
    },
    async saveAssignment() {
      throw new Error('Model assignment writes are not supported in this RTSP backend integration.')
    },
    async saveAssignmentsBatch() {
      throw new Error('Batch model assignment writes are not supported in this RTSP backend integration.')
    },
    async replaceCameraAssignments() {
      throw new Error('Model assignment updates are not supported in this RTSP backend integration.')
    },
    async removeAssignment() {
      throw new Error('Model assignment removal is not supported in this RTSP backend integration.')
    },
  }
}
