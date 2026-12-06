export type ClusterId =
  | 'core'
  | 'plants'
  | 'modules'
  | 'models'
  | 'dashboards'
  | 'reports'
  | 'appliances'
  | 'cameras'
  | 'checks'

export type NodeStatus = 'healthy' | 'warning' | 'critical' | 'active' | 'offline'

export const plantNodeId = (siteId: string) => `plant-${siteId}`
export const cameraNodeId = (siteId: string, cameraId: string) => `camera:${siteId}:${cameraId}`
export const modelIdOf = (siteId: string, instanceId: string) =>
  instanceId.startsWith(`${siteId}:`) ? instanceId.slice(siteId.length + 1) : instanceId

export interface ClusterMeta {
  id: ClusterId
  label: string
  short: string
  color: string
  code: string
}

export interface NodeKpi {
  label: string
  value: string
  color: string
}

export interface AtlasNodeDef {
  id: string
  label: string
  cluster: ClusterId
  status: NodeStatus
  fileId: string
  metric: string
  summary: string
  kpis: NodeKpi[]
  route?: string
  position?: { x: number; y: number }
  siteId?: string
  cameraId?: string
  modelId?: string
  classId?: string
  detectionOn?: boolean
  metadata?: { label: string; value: string }[]
  destinationLabel?: string
  destinations?: { label: string; route: string }[]
}

export interface AtlasNodeRuntime extends AtlasNodeDef {
  x: number
  y: number
  tx: number
  ty: number
}

export interface AtlasEdgeDef {
  from: string
  to: string
  type?: 'backbone'
}

export interface AtlasEdgeRuntime extends AtlasEdgeDef {
  id: number
  particles: Array<{ t: number; speed: number }>
}

export interface AtlasStory {
  title: string
  narrative: string
  nodes: string[]
  focusNode: string
}

export const CLUSTERS: Record<ClusterId, ClusterMeta> = {
  core: { id: 'core', label: 'CORE HUB', short: 'CORE', color: '#E2F8FF', code: '00' },
  plants: { id: 'plants', label: 'PLANTS', short: 'PLANTS', color: '#10B981', code: '01' },
  modules: { id: 'modules', label: 'DETECTION CATEGORIES', short: 'CATEGORIES', color: '#F59E0B', code: '02' },
  models: { id: 'models', label: 'MODEL REGISTRY', short: 'MODELS', color: '#00E5FF', code: '03' },
  dashboards: { id: 'dashboards', label: 'WORKSPACES', short: 'WORKSPACES', color: '#A855F7', code: '04' },
  reports: { id: 'reports', label: 'REPORTS & EVIDENCE', short: 'REPORTS', color: '#FF2A4B', code: '05' },
  appliances: { id: 'appliances', label: 'EDGE APPLIANCES', short: 'EDGE', color: '#CBD5E1', code: '06' },
  cameras: { id: 'cameras', label: 'CAMERAS', short: 'CAMERAS', color: '#35B2BB', code: '07' },
  checks: { id: 'checks', label: 'DETECTION CHECKS', short: 'CHECKS', color: '#10B981', code: '08' },
}

export const STATUS_COLORS: Record<NodeStatus, string> = {
  healthy: '#10B981',
  warning: '#F59E0B',
  critical: '#FF2A4B',
  active: '#00E5FF',
  offline: '#899497',
}
