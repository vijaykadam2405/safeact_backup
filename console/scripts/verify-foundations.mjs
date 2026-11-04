import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
let checks = 0
const check = (condition, description) => { assert.ok(condition, description); checks++ }
try {
  const { canAccess } = await server.ssrLoadModule('/src/auth/permissions.ts')
  const { authenticateDemo } = await server.ssrLoadModule('/src/auth/demoCredentials.ts')
  check(authenticateDemo('admin', 'admin123') === 'admin', 'Admin credentials resolve the full-access account')
  check(authenticateDemo('user', 'user123') === 'user:wada', 'User credentials resolve the restricted account')
  check(authenticateDemo(' ADMIN ', 'admin123') === 'admin', 'Username casing and surrounding spaces are normalised')
  check(authenticateDemo('admin', 'wrong') === null, 'Wrong password is rejected')
  check(authenticateDemo('unknown', 'admin123') === null, 'Unknown username is rejected')
  check(authenticateDemo('admin', '') === null, 'Blank password is rejected')
  check(authenticateDemo('__proto__', 'admin123') === null, 'Inherited object names cannot sign in')
  const { computeLoad } = await server.ssrLoadModule('/src/lib/capacity.ts')
  const { plantFixtures } = await server.ssrLoadModule('/src/data/plants.ts')
  const { APPLIANCES, RESOLVED_MODULES, modelCost } = await server.ssrLoadModule('/src/registry/index.ts')
  const admin = { userId: 'admin', name: 'Admin', role: 'Admin', homePlantId: 'chakan' }
  const user = { userId: 'user:wada', name: 'Wada User', role: 'User', homePlantId: 'wada' }
  const now = Date.parse('2026-10-29T12:00:00Z')
  const grant = { id: 'g1', sourcePlantId: 'chakan', recipientId: user.userId, recipientPlantId: 'wada', permissions: ['analytics.view', 'reports.view'], createdAt: new Date(now).toISOString(), expiresAt: new Date(now + 60_000).toISOString() }
  for (const permission of ['plant.view', 'analytics.view', 'anpr.analytics.view', 'reports.view', 'operations.manage', 'evidence.view', 'discovery.review', 'registry.view', 'access.manage']) {
    for (const siteId of ['chakan', 'wada', 'hosur', 'bhiwadi', 'sanand', 'kharagpur']) {
      check(canAccess(admin, [], siteId, permission, now), `Admin has full ${permission} access at ${siteId}`)
    }
  }
  check(!canAccess(null, [grant], 'chakan', 'plant.view', now), 'Signed-out access denied')
  check(canAccess(user, [grant], 'chakan', 'analytics.view', now), 'Matching recipient can view shared analytics')
  check(canAccess(user, [grant], 'chakan', 'reports.view', now), 'Matching recipient can view shared reports')
  check(!canAccess(user, [grant], 'chakan', 'anpr.analytics.view', now), 'Plant analytics does not imply ANPR analytics')
  check(!canAccess(user, [grant], 'chakan', 'operations.manage', now), 'Sharing never enables mutations')
  check(!canAccess(user, [grant], 'wada', 'analytics.view', now), 'Grant is specific to source plant')
  check(!canAccess({ ...user, userId: 'user:hosur' }, [grant], 'chakan', 'analytics.view', now), 'Wrong identity denied')
  check(!canAccess({ ...user, homePlantId: 'hosur' }, [grant], 'chakan', 'analytics.view', now), 'Wrong recipient plant denied')
  check(!canAccess(user, [{ ...grant, revokedAt: new Date(now).toISOString() }], 'chakan', 'plant.view', now), 'Revocation denies plant entry')
  check(!canAccess(user, [grant], 'chakan', 'plant.view', now + 60_000), 'Grant expires at boundary')
  check(!canAccess(user, [{ ...grant, expiresAt: 'invalid' }], 'chakan', 'plant.view', now), 'Invalid expiry fails closed')
  const fixtures = plantFixtures('chakan')
  check(fixtures.cameras.length > 0 && fixtures.events.length > 0, 'Original camera inventory and event feed preserved')
  check(plantFixtures('wada').cameras.length === 0, 'Other plants do not inherit Chakan inventory')
  check(plantFixtures('wada').events.every(event => event.siteId === 'wada'), 'Other plant evidence remains scoped')
  const input = { appliance: APPLIANCES[0], liveFps: 1, cameras: fixtures.cameras, assignment: { ppe: ['C-04'] }, enabled: { ppe: {} } }
  const idle = computeLoad(input)
  check(idle.armedCameras.length === 0 && idle.ingestMbps === 0 && idle.gpuPct === 0, 'Assigned camera with no active checks is not armed')
  const module = RESOLVED_MODULES.find(item => item.id === 'ppe')
  const dependent = module.capabilities.find(item => item.id === 'head-ppe')
  const sharedOnly = computeLoad({ ...input, enabled: { ppe: { 'head-ppe': true } } })
  const expected = dependent.models.reduce((sum, model) => sum + modelCost(model), 0) * APPLIANCES[0].pctPerUnitFps
  check(sharedOnly.gpuPct >= expected && sharedOnly.gpuPct > 0, 'Shared check still includes its model cost when baseline is off')
  const withBaseline = computeLoad({ ...input, enabled: { ppe: { presence: true, 'head-ppe': true } } })
  check(withBaseline.gpuPct === sharedOnly.gpuPct, 'Shared model is not double-counted within the module')
  check(computeLoad({ ...input, cameras: [], enabled: { ppe: { presence: true } } }).armedCameras.length === 0, 'Unknown plant camera cannot enter load calculation')
  console.log(`Passed ${checks} permission, fixture ownership and capacity checks.`)
} finally {
  await server.close()
}
