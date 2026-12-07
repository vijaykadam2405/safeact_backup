import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
let checks = 0
const check = (condition, description) => { assert.ok(condition, description); checks++ }
try {
  const model = await server.ssrLoadModule('/src/domain/model.ts')
  const camera = await server.ssrLoadModule('/src/domain/camera.ts')
  const sharing = await server.ssrLoadModule('/src/domain/sharing.ts')
  const { validateDefinition, validateValues } = await server.ssrLoadModule('/src/domain/validate.ts')
  const { demoCameras, demoAnalytics, demoModelDefinitions } = await server.ssrLoadModule('/src/services/mock/seed.ts')
  const { PLANTS } = await server.ssrLoadModule('/src/registry/fleet.ts')

  const def = { id: 'm', name: 'Test', version: '1', kind: 'detector', moduleIds: [], parameters: [], outputs: [], requires: { minWidth: 1280, needsScale: true }, licence: 'mit', status: 'exported', classes: [{ id: 'a', label: 'A', severity: 'info', defaultThreshold: 0.5, enabled: true }] }
  check(validateDefinition(def).length === 0, 'A valid generic model definition passes')
  check(validateDefinition({ ...def, classes: [] }).length > 0, 'A model without classes is rejected')
  check(validateDefinition({ ...def, classes: [...def.classes, def.classes[0]] }).some(m => m.includes('Duplicate')), 'Duplicate class ids are rejected')
  check(validateDefinition({ ...def, classes: [{ ...def.classes[0], defaultThreshold: 1.5 }] }).length > 0, 'Out-of-range class threshold is rejected')
  check(validateDefinition({ ...def, parameters: [{ key: 'confidence', label: 'x', type: 'number', group: 'g', default: 1 }] }).some(m => m.includes('Duplicate')), 'A parameter cannot shadow a common one')
  const values = model.defaultValues(def)
  check(validateValues(def, values).length === 0, 'Default values validate')
  check(validateValues(def, { ...values, confidence: 5 }).length === 1, 'Out-of-range confidence is reported')
  const instance = model.createInstance(def, 'any-plant')
  check(model.effectiveThreshold(def, { ...instance, classOverrides: { a: { threshold: 0.8 } } }, 'a') === 0.8, 'Per-class override wins')
  check(model.effectiveThreshold(def, instance, 'a') === 0.5, 'Class default is used without override')

  for (const plant of PLANTS) {
    const cams = demoCameras(plant.id)
    check(cams.every(c => c.siteId === plant.id), `${plant.id}: demo cameras are owned by the plant`)
    check(cams.length === plant.cameras, `${plant.id}: demo camera count follows the plant summary`)
    check(camera.validateCamera(cams[0] ?? { name: 'x', zone: 'z', protocol: 'rtsp', streamUrl: 'rtsp://h', host: 'h', width: 640, height: 480, fps: 5 }).length === 0, `${plant.id}: demo cameras validate`)
    const analytics = demoAnalytics({ siteId: plant.id, rangeDays: 7 })
    check(analytics && analytics.trend.length === 7 && analytics.detections > 0, `${plant.id}: analytics are generated for any plant`)
  }
  const supplied = demoCameras('chakan')
  check(supplied[0].name === 'Gate 1 — inbound' && supplied[3].mmPerPx === 0.42, 'A supplied inventory keeps its names and calibration')
  check(demoCameras('wada')[0].name !== 'Gate 1 — inbound', 'Plants without a supplied inventory get generated cameras')
  check(camera.validateCamera({ name: 'c', zone: 'z', protocol: 'rtsp', streamUrl: 'http://x', host: 'h', width: 640, height: 480, fps: 5 }).length === 1, 'RTSP camera requires an rtsp URL')
  check(camera.validateCamera({ name: 'c', zone: 'z', protocol: 'rtsp', streamUrl: 'rtsp://x', host: 'h', port: 70000, width: 640, height: 480, fps: 5 }).length === 1, 'Port range is enforced')

  const cam = { ...demoCameras('chakan')[0], width: 640, fps: 5, mmPerPx: undefined }
  const compat = camera.cameraCompatibility(cam, def)
  check(!compat.ok && compat.reasons.length === 2, 'Compatibility reports width and calibration problems')
  check(camera.cameraCompatibility({ ...cam, width: 1920, fps: 25, mmPerPx: 0.4 }, def).ok, 'Compatible camera passes')
  check(!camera.cameraCompatibility({ ...cam, width: 1920, mmPerPx: 0.4 }, { ...def, status: 'absent' }).ok, 'Untrained model is incompatible')

  for (const lifecycleState of ['failed', 'queued', 'testing', 'configuring', 'waiting_activation']) {
    check(!camera.cameraCompatibility({ ...cam, width: 1920, mmPerPx: 0.4, lifecycleState }, def).ok,
      `A camera in ${lifecycleState} cannot receive new model assignments`)
  }
  check(!camera.cameraCompatibility({ ...cam, width: 1920, mmPerPx: 0.4, setupIncomplete: true }, def).ok,
    'An incomplete setup cannot receive assignments even when its status reads online')

  const analytics = demoAnalytics({ siteId: 'wada', rangeDays: 30 })
  const policy = { id: 'p', sourceSiteId: 'wada', audience: { type: 'user', id: 'u' }, scopes: ['charts', 'trends'], status: 'active', requestedBy: 'x', createdAt: new Date().toISOString() }
  const view = sharing.buildShareView(analytics, policy)
  check(view.byCategory && view.trend && !('detections' in view) && !('byCamera' in view) && !('openAlerts' in view), 'Share view contains only granted scopes')
  const everything = sharing.buildShareView(analytics, { ...policy, scopes: sharing.SHARE_SCOPES.map(s => s.id) })
  const text = JSON.stringify(everything)
  check(!/rtsp|streamUrl|credentials|password|10\.\d+\.0\./i.test(text), 'Even full share views carry no connection details')
  const narrowed = sharing.buildShareView(analytics, { ...policy, scopes: ['camera.summary'], cameraIds: [analytics.byCamera[0].id] })
  check(narrowed.byCamera.length === 1, 'Camera filter narrows the shared camera list')
  const now = Date.now()
  check(sharing.policyStatus({ ...policy, expiresAt: new Date(now - 1).toISOString() }, now) === 'expired', 'Expired policies report expired')
  check(sharing.policyStatus({ ...policy, status: 'revoked' }, now) === 'revoked', 'Revoked stays revoked')
  check(sharing.policyStatus({ ...policy, expiresAt: 'garbage' }, now) === 'expired', 'Invalid expiry fails closed')

  const live = { ...policy, recipientIds: ['u'], grantIds: [], scopes: ['charts'], status: 'active' }
  const rs = sharing.recipientScopes([live, { ...live, id: 'q', scopes: ['trends'] }], 'u', now)
  check(rs.scopes.length === 2 && rs.cameraIds === undefined, 'Recipient scopes combine live policies')
  check(sharing.recipientScopes([{ ...live, status: 'revoked' }], 'u', now).scopes.length === 0, 'Revoked policy grants nothing')
  check(sharing.recipientScopes([live], 'someone-else', now).scopes.length === 0, 'Policy only covers its recipients')
  check(sharing.recipientScopes([{ ...live, expiresAt: new Date(now - 5).toISOString() }], 'u', now).scopes.length === 0, 'Expired policy grants nothing')
  check(sharing.recipientScopes([{ ...live, cameraIds: ['a'] }, { ...live, id: 'z', cameraIds: ['b'] }], 'u', now).cameraIds.length === 2, 'Camera filters from several policies combine')
  const perms = sharing.scopesToPermissions(['charts', 'trends', 'anpr.analytics', 'reports'])
  check(perms.length === 3 && perms.includes('analytics.view') && perms.includes('anpr.analytics.view') && perms.includes('reports.view'), 'Scopes map to route permissions')
  check(!sharing.scopesToPermissions(sharing.SHARE_SCOPES.map(x => x.id)).some(p => /manage|review|registry|evidence/.test(p)), 'Sharing never maps to a management permission')
  const asg = (cameraId, instanceId, moduleId) => ({ cameraId, instanceId, moduleId, enabledClasses: [], thresholdOverrides: {} })
  const derived = camera.moduleAssignment([asg('C-01', 'x:m1', 'a'), asg('C-02', 'x:m1', 'b'), asg('C-03', 'x:m2')], { m1: ['a', 'b'], m2: ['a', 'c'] }, 'x')
  check(derived.a.join() === 'C-01,C-03' && derived.b.join() === 'C-02' && derived.c.join() === 'C-03', 'Module cameras derive from scoped and unscoped assignments')
  const { demoAssignments } = await server.ssrLoadModule('/src/services/mock/seed.ts')
  const seeded = demoAssignments('chakan', demoCameras('chakan'), demoModelDefinitions())
  const seededModules = camera.moduleAssignment(seeded, Object.fromEntries(demoModelDefinitions().map(d => [d.id, d.moduleIds])), 'chakan')
  check(seededModules.ppe.length === 8 && seededModules.vehicles.join() === 'C-07,C-11,C-12', 'Seeded plan reproduces the supplied module-to-camera plan')
  check(!seededModules.vehicles.includes('C-01'), 'A shared model does not leak a camera into another module')
  check(demoAssignments('wada', demoCameras('wada'), demoModelDefinitions()).length === 0, 'Plants without a supplied plan start unassigned')
  const converted = demoModelDefinitions()
  check(converted.length > 0 && converted.filter(d => d.classes.length).every(d => validateDefinition(d).length === 0), 'Registry models with classes convert to valid generic definitions (untrained placeholders have none)')
  const all = demoAnalytics({ siteId: 'wada', rangeDays: 7 }), onlyPpe = demoAnalytics({ siteId: 'wada', rangeDays: 7, moduleId: 'ppe' })
  check(onlyPpe.byModel.length === 1 && onlyPpe.detections < all.detections && onlyPpe.byCategory.every(c => c.count >= 0), 'Module filter narrows analytics to that module')
  check(demoAnalytics({ siteId: 'wada', rangeDays: 7 }).detections === all.detections, 'Analytics are deterministic')
  console.log(`${checks} domain checks passed`)
} finally {
  await server.close()
}
