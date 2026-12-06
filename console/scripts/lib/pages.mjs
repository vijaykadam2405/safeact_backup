// The pages that are captured, and the demo state they are shown with.
export const BASE = process.env.SAFEACT_URL ?? 'http://127.0.0.1:5000'

const NOW = Date.now(), iso = offset => new Date(NOW + offset).toISOString()
const SHARE_SCOPES = ['plant.summary', 'detections.stats', 'charts', 'trends', 'camera.summary', 'model.summary', 'alerts.stats', 'anpr.analytics', 'reports']
const grant = { id: 'demo-grant', sourcePlantId: 'chakan', recipientId: 'user:wada', recipientPlantId: 'wada', permissions: ['analytics.view', 'anpr.analytics.view', 'reports.view'], createdAt: iso(-86400000) }
const policies = [
  { id: 'p1', sourceSiteId: 'chakan', audience: { type: 'user', id: 'user:wada' }, recipientIds: ['user:wada'], grantIds: ['demo-grant'], scopes: SHARE_SCOPES, status: 'active', requestedBy: 'admin', decidedBy: 'admin', createdAt: iso(-86400000) },
  { id: 'p2', sourceSiteId: 'chakan', audience: { type: 'user', id: 'user:sanand' }, recipientIds: ['user:sanand'], grantIds: [], scopes: ['plant.summary', 'charts', 'trends'], status: 'pending', requestedBy: 'user:sanand', createdAt: iso(-3600000) },
]
const groups = [{ id: 'g1', siteId: 'chakan', name: 'Maharashtra plants', memberIds: ['user:wada'] }]
const audit = [
  { id: 'a3', siteId: 'chakan', at: iso(-1800000), actorId: 'user:wada', action: 'Viewed shared analytics', reference: '7d', scope: 'plant.summary' },
  { id: 'a2', siteId: 'chakan', at: iso(-3600000), actorId: 'user:sanand', action: 'Access requested', reference: '3 scopes' },
  { id: 'a1', siteId: 'chakan', at: iso(-86400000), actorId: 'admin', action: 'Policy created', reference: 'Wada User' },
]

/** Seeds a fresh browser profile: who is signed in, and the sample shares shown on the sharing pages. */
export async function seed(page, userId, withShares) {
  const entries = { 'safeact:session:v1': userId ? { userId } : null, 'safeact:access:v1': { grants: withShares ? [grant] : [], activity: [] } }
  if (withShares) Object.assign(entries, { 'safeact:svc:v1:chakan:policies': policies, 'safeact:svc:v1:chakan:groups': groups, 'safeact:svc:v1:chakan:audit': audit })
  await page.evaluate(`localStorage.clear(); for (const [k, v] of Object.entries(${JSON.stringify(entries)})) if (v !== null) localStorage.setItem(k, JSON.stringify(v)); 0`)
}

const C = '/site/chakan', A = `${C}/module/access`
export const ADMIN = [
  ['home', '/'], ['plant-overview', C], ['model-detail', `${C}/registry/models/ppe-det`], ['add-model', `${C}/registry/new`],
  ['control-room-live', `${C}/live`], ['control-room-cameras', `${C}/live?tab=cameras`], ['control-room-assignment', `${C}/live?tab=assignment`], ['control-room-health', `${C}/live?tab=health`], ['add-camera', `${C}/live/camera/new`],
  ['evidence', `${C}/evidence`], ['discovery-review', `${C}/review`], ['model-registry', `${C}/registry`],
  ['module-ppe', `${C}/module/ppe`], ['module-vehicles', `${C}/module/vehicles`], ['module-defects', `${C}/module/defects`], ['module-instruments', `${C}/module/instruments`], ['module-metrology', `${C}/module/metrology`],
  ['sharing-shares', `${C}/access`], ['sharing-requests', `${C}/access?tab=requests`], ['sharing-groups', `${C}/access?tab=groups`], ['sharing-audit', `${C}/access?tab=audit`], ['sharing-direct-grants', `${C}/access?tab=grants`],
  ['anpr-dashboard', `${A}/dashboard`], ['anpr-inbound-capture', `${A}/inbound/capture`], ['anpr-inbound-verify', `${A}/inbound/verify`], ['anpr-inbound-material', `${A}/inbound/material`], ['anpr-inbound-review', `${A}/inbound/review`],
  ['anpr-outbound-capture', `${A}/outbound/capture`], ['anpr-outbound-documents', `${A}/outbound/documents`], ['anpr-outbound-weight', `${A}/outbound/weight`], ['anpr-outbound-match', `${A}/outbound/match`], ['anpr-outbound-review', `${A}/outbound/review`],
  ['anpr-gate-cameras', `${A}/cameras`], ['anpr-vehicles', `${A}/vehicles`], ['anpr-vehicle-new', `${A}/vehicles/new`], ['anpr-vehicle-detail', `${A}/vehicles/detail`],
  ['anpr-drivers', `${A}/drivers`], ['anpr-driver-new', `${A}/drivers/new`], ['anpr-driver-detail', `${A}/drivers/detail`],
  ['anpr-security', `${A}/security`], ['anpr-reports', `${A}/reports`], ['anpr-audit', `${A}/audit`], ['anpr-users', `${A}/users`], ['anpr-transactions', `${A}/transactions`], ['anpr-transaction', `${A}/transaction`], ['anpr-settings', `${A}/settings`],
]
export const USER = [['user-home', '/'], ['user-plant-overview-shared', C], ['user-anpr-dashboard-shared', `${A}/dashboard`], ['user-anpr-reports-shared', `${A}/reports`], ['user-access-denied', `${C}/live`], ['user-request-access', '/site/hosur']]
export const MOBILE = ['home', 'plant-overview', 'control-room-cameras', 'anpr-dashboard']
