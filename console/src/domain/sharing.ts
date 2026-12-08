import type { PlantAnalytics } from './detection'

/** Every scope is read-only and analytical. There is deliberately no write scope. */
export type ShareScope = 'plant.summary' | 'detections.stats' | 'charts' | 'trends' | 'camera.summary' | 'model.summary' | 'alerts.stats' | 'anpr.analytics' | 'reports'
export const SHARE_SCOPES: { id: ShareScope; label: string }[] = [
  { id: 'plant.summary', label: 'Plant performance summary' },
  { id: 'detections.stats', label: 'Detection statistics' },
  { id: 'charts', label: 'Charts and pie charts' },
  { id: 'trends', label: 'Historical trends' },
  { id: 'camera.summary', label: 'Camera-wise summaries' },
  { id: 'model.summary', label: 'Model-wise summaries' },
  { id: 'alerts.stats', label: 'Event and alert statistics' },
  { id: 'anpr.analytics', label: 'Access & ANPR analytics' },
  { id: 'reports', label: 'Access & ANPR reports' },
]

export interface SharePolicy {
  id: string
  sourceSiteId: string
  audience: { type: 'user' | 'group' | 'plant'; id: string }
  /** Users resolved from the audience when the policy was created or approved. */
  recipientIds: string[]
  /** Session grants that enforce this policy; revoked together with it. */
  grantIds: string[]
  scopes: ShareScope[]
  cameraIds?: string[]
  moduleIds?: string[]
  expiresAt?: string
  reason?: string
  status: 'pending' | 'active' | 'revoked' | 'expired' | 'denied'
  requestedBy: string
  decidedBy?: string
  createdAt: string
}

export interface AccessAudit {
  id: string
  siteId: string
  at: string
  actorId: string
  actorRole?: 'Admin' | 'User'
  action: string
  scope?: ShareScope
  rbacRole?: string
  permissions?: string[]
  reference: string
}

export function policyStatus(policy: SharePolicy, now = Date.now()): SharePolicy['status'] {
  if (policy.status !== 'active') return policy.status
  if (policy.expiresAt && !(Date.parse(policy.expiresAt) > now)) return 'expired'
  return 'active'
}

/**
 * Builds what a recipient may see. Fields not covered by a granted scope are
 * left out, camera lists are narrowed by the policy filter, and the result has
 * no property that could carry a connection detail.
 */
export function buildShareView(data: PlantAnalytics, policy: SharePolicy): Partial<PlantAnalytics> {
  const has = (scope: ShareScope) => policy.scopes.includes(scope)
  const cameras = policy.cameraIds ? data.byCamera.filter(item => policy.cameraIds!.includes(item.id)) : data.byCamera
  return {
    siteId: data.siteId,
    rangeDays: data.rangeDays,
    ...(has('plant.summary') ? { cameras: data.cameras, activeModels: data.activeModels } : {}),
    ...(has('detections.stats') ? { detections: data.detections, bySeverity: data.bySeverity } : {}),
    ...(has('charts') ? { byCategory: data.byCategory } : {}),
    ...(has('trends') ? { trend: data.trend, previousTrend: data.previousTrend } : {}),
    ...(has('camera.summary') ? { byCamera: cameras } : {}),
    ...(has('model.summary') ? { byModel: data.byModel } : {}),
    ...(has('alerts.stats') ? { openAlerts: data.openAlerts, criticalAlerts: data.criticalAlerts } : {}),
  }
}

export interface ShareGroup { id: string; siteId: string; name: string; memberIds: string[] }

/** The existing route-level permissions that a set of scopes needs. */
export function scopesToPermissions(scopes: ShareScope[]): ('analytics.view' | 'anpr.analytics.view' | 'reports.view')[] {
  const out = new Set<'analytics.view' | 'anpr.analytics.view' | 'reports.view'>()
  for (const scope of scopes) out.add(scope === 'anpr.analytics' ? 'anpr.analytics.view' : scope === 'reports' ? 'reports.view' : 'analytics.view')
  return [...out]
}

export const PLANT_SCOPES: ShareScope[] = ['plant.summary', 'detections.stats', 'charts', 'trends', 'camera.summary', 'model.summary', 'alerts.stats']

/** What a recipient may see, from the policies that currently cover them. */
export function recipientScopes(policies: SharePolicy[], userId: string, now = Date.now()): { scopes: ShareScope[]; cameraIds?: string[]; expiresAt?: string } {
  const live = policies.filter(policy => policy.recipientIds.includes(userId) && policyStatus(policy, now) === 'active')
  const scopes = [...new Set(live.flatMap(policy => policy.scopes))]
  // A policy without a camera filter shows every camera; otherwise cameras from all policies combine.
  const cameraIds = live.some(policy => !policy.cameraIds) ? undefined : [...new Set(live.flatMap(policy => policy.cameraIds ?? []))]
  const dates = live.map(policy => policy.expiresAt).filter((value): value is string => Boolean(value)).sort()
  return { scopes, cameraIds, expiresAt: live.every(policy => policy.expiresAt) ? dates[dates.length - 1] : undefined }
}
