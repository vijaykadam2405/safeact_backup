import type { Camera, CameraAssignment } from '@/domain/camera'
import type { AnalyticsQuery, PlantAnalytics } from '@/domain/detection'
import type { ClassDef, ModelDefinition, ModelInstance } from '@/domain/model'
import type { AccessAudit, ShareGroup, SharePolicy } from '@/domain/sharing'

/**
 * Data contracts the UI depends on. Every method is plant-keyed and async so a
 * real HTTP adapter can replace the demo adapter without touching components.
 * Production servers must enforce permissions on each of these calls; the
 * frontend guards are a convenience, not security.
 */
export interface ModelApi {
  listDefinitions(): Promise<ModelDefinition[]>
  saveDefinition(
    def: ModelDefinition,
    options?: { createOnly?: boolean; expectedRevision?: number; expectedSnapshot?: ModelDefinition },
  ): Promise<ModelDefinition>
  addClass(modelId: string, check: ClassDef): Promise<ModelDefinition>
  listInstances(siteId: string): Promise<ModelInstance[]>
  saveInstance(instance: ModelInstance): Promise<ModelInstance>
}

export interface CameraTestInput extends Partial<Camera> {
  username?: string
  password?: string
  etag?: string
  idempotencyKey?: string
}

export interface CameraTestResult {
  ok: boolean
  status?: 'succeeded' | 'queued' | 'running' | 'failed' | 'expired'
  latencyMs?: number
  message: string
  cameraId?: string
  probeId?: string
  jobId?: string
  statusUrl?: string
  expiresAt?: string
  revision?: number
  etag?: string
  agentId?: string
  requestId?: string
  width?: number
  height?: number
  fps?: number
  codec?: Camera['codec']
}

export interface CameraSaveOptions {
  create?: boolean
  expected?: Camera
  setupOnly?: boolean
  probeId?: string
  etag?: string
  idempotencyKey?: string
}

export interface CameraApi {
  list(siteId: string): Promise<Camera[]>
  read?(siteId: string, cameraId: string): Promise<Camera>
  save(camera: Camera, options?: CameraSaveOptions): Promise<Camera>
  saveBatch(siteId: string, cameras: Camera[]): Promise<Camera[]>
  setLifecycle?(siteId: string, cameraIds: string[], enabled: boolean): Promise<Camera[]>
  remove(siteId: string, cameraId: string): Promise<void>
  testConnection(camera: CameraTestInput): Promise<CameraTestResult>
  listAssignments(siteId: string): Promise<CameraAssignment[]>
  saveAssignment(siteId: string, assignment: CameraAssignment): Promise<void>
  saveAssignmentsBatch(siteId: string, assignments: CameraAssignment[]): Promise<void>
  /** Replace one camera's bundle if the saved assignments still match the draft's starting point. */
  replaceCameraAssignments(siteId: string, cameraId: string, expected: CameraAssignment[], next: CameraAssignment[]): Promise<void>
  /** With `moduleId`, removes only that module's assignment; without it, every assignment of the model on the camera. */
  removeAssignment(siteId: string, cameraId: string, instanceId: string, moduleId?: string): Promise<void>
}

export interface AnalyticsApi {
  plant(query: AnalyticsQuery): Promise<PlantAnalytics>
}

export interface SharingApi {
  listPolicies(siteId: string): Promise<SharePolicy[]>
  savePolicy(policy: SharePolicy): Promise<SharePolicy>
  listGroups(siteId: string): Promise<ShareGroup[]>
  saveGroup(group: ShareGroup): Promise<ShareGroup>
  deleteGroup(siteId: string, groupId: string): Promise<void>
  listAudit(siteId: string): Promise<AccessAudit[]>
  recordAudit(entry: Omit<AccessAudit, 'id' | 'at'>): Promise<void>
}

export interface Services {
  /** Identifies the adapter so screens can label demo data honestly. */
  source: 'demo' | 'local' | 'api'
  models: ModelApi
  cameras: CameraApi
  analytics: AnalyticsApi
  sharing: SharingApi
}
