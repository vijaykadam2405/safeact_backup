import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createServer } from 'vite'
import { launch, sleep } from './lib/cdp.mjs'

// Use a throwaway browser profile and isolate the test from any configured API.
const server = await createServer({ define: { 'import.meta.env.VITE_SAFEACT_API_URL': '""' },
  server: { host: '127.0.0.1', port: 0, hmr: false } })
let browser
try {
  await server.listen()
  browser = await launch(server.resolvedUrls.local[0].replace(/\/$/, ''), 19483)
  const q = browser.evaluate
  async function waitFor(expr) {
    for (let n = 0; n < 100; n++) {
      if (await q(expr)) return
      await sleep(100)
    }
    throw new Error('Timed out waiting for ' + expr + '\n' + (await q('document.body.innerText')).slice(-1500))
  }
  async function fill(selector, value) {
    assert.ok(await q(`(() => {
      const e = document.querySelector(${JSON.stringify(selector)})
      if (!e) return false
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)})
      e.dispatchEvent(new Event('input',{bubbles:true}))
      return true
    })()`), selector)
  }
  async function login(email, password, enroll = false) {
    await fill('#login-username', email)
    await fill('#login-password', password)
    if (enroll) await fill('label > input[autocomplete="new-password"]', password)
    await q("document.querySelector('form').requestSubmit()")
  }
  async function logout() {
    await q("document.querySelector('.btn-signout').click()")
    await waitFor("!!document.querySelector('#login-username')")
  }
  const home = () => waitFor("!!document.querySelector('#fleet-overview-heading')")
  const records = () => q(`(async () => {
    const {listPlants} = await import('/src/data/plantDirectory.ts')
    const {services} = await import('/src/services/index.ts')
    return [listPlants().map(p=>p.id), (await services.models.listDefinitions()).map(m=>m.id)]
  })()`)
  const password = randomUUID(), demoEmail = 'admindemo@actin.co.in', realEmail = 'admin@actin.co.in'
  await browser.open('/login')
  await login(demoEmail, 'admin123')
  await home()
  const demo = await records()
  assert.ok(demo[0].includes('chakan') && demo[1].length)
  const demoOnly = await q("(async () => (await import('/src/config/env.ts')).DEMO_ONLY)()")
  if (demoOnly) {
    assert.match(await q('document.body.innerText'), /Add plant/i)
    await logout()
    await q("sessionStorage.setItem('safeact:workspace','real'); localStorage.setItem('safeact:workspace','real')")
    await browser.open('/login')
    await login(realEmail, password)
    await waitFor("!!document.querySelector('#login-error')")
    await login(demoEmail, 'admin123')
    await home()
    await browser.open('/')
    await home()
    assert.deepEqual(await records(), demo)
    console.log('Passed demo administrator login, retired login rejection, Add Plant, and demo data after refresh.')
  } else {
    await logout()
    await login(realEmail, password, true)
    await home()
    assert.deepEqual(await records(), [[], []])
    await browser.open('/site/chakan/module/access')
    assert.match(await q('document.body.innerText'), /Plant not found/)
    const site = await q(`(async () => {
      const {addPlant} = await import('/src/data/plantDirectory.ts')
      const {services} = await import('/src/services/index.ts')
      const plant = await addPlant({name:'Isolation test plant',city:'Pune',state:'MH',lat:18,lon:73})
      await services.models.saveDefinition({id:'isolation-model',name:'Isolation model',kind:'geometric-rule',
        moduleIds:['ppe'],version:'1',licence:'Apache-2.0',status:'exported',classes:[],parameters:[],requires:{},outputs:[]},{createOnly:true})
      return plant.id
    })()`)
    assert.ok(site)
    await browser.open('/site/' + site + '/live/camera/new')
    await fill('input[placeholder="e.g. Gate 2 Inbound"]', 'Entry camera')
    await q("const zone=document.querySelector('.cr-step1-grid select'); zone.selectedIndex=1; zone.dispatchEvent(new Event('change',{bubbles:true}));zone.closest('form').requestSubmit()")
    await waitFor("!!document.querySelector('input[placeholder=\"10.134.2.10\"]')")
    await fill('input[placeholder="10.134.2.10"]', '192.0.2.10')
    await fill('input[placeholder^="/stream1"]', '/stream')
    await q("document.querySelector('input[placeholder^=\"/stream1\"]').closest('form').requestSubmit()")
    const saved = `(async () => (await (await import('/src/services/index.ts')).services.cameras.list('${site}')).some(c => c.name==='Entry camera' && !c.setupIncomplete && c.status==='offline' && c.streamUrl.endsWith('/stream')))()`
    await waitFor(saved)
    await browser.open('/')
    await logout()
    await login(demoEmail, 'admin123')
    await home()
    assert.deepEqual(await records(), demo)
    await browser.open('/site/' + site)
    assert.match(await q('document.body.innerText'), /Plant not found/)
    await logout()
    await login(realEmail, 'admin123')
    await waitFor("!!document.querySelector('#login-error')")
    await login(realEmail, password)
    await home()
    assert.deepEqual(await records(), [[site], ['isolation-model']])
    assert.equal(await q(saved), true)
    await browser.open('/site/' + site + '/registry')
    assert.match(await q('document.body.innerText'), /Isolation model/)
    for (const [section, label] of [
      ['/live?tab=health', 'Stream Health & Diagnostics'],
      ['/live?tab=models', 'AI Models'],
      ['/access', 'Shared access'],
      ['/review', 'Proposal queue'],
    ]) {
      await browser.open('/site/' + site + section)
      await waitFor(`document.body.innerText.toLowerCase().includes(${JSON.stringify(label.toLowerCase())})`)
    }
    const moduleRoot = '/site/' + site + '/module/'
    for (const [route, heading] of [
      ['access', 'Recent Vehicle Entries'], ['access/inbound/capture', 'Plate recognition'],
      ['access/outbound/weight', 'Net weight'], ['access/transactions', 'Transaction'],
      ['access/vehicles', 'Vehicle Registry'], ['access/drivers', 'Driver'],
      ['access/security', 'Blacklist'], ['access/reports', 'Breakdown'], ['access/audit', 'Activity'],
      ['access/users', 'User'], ['access/sub-models', 'Detection classes'], ['access/cameras', 'Gate Cameras'], ['ppe', 'PPE compliance'], ['vehicles', 'Industrial Vehicles'],
      ['defects', 'Surface'], ['instruments', 'Instrument'], ['metrology', 'Metrology'],
    ]) {
      await browser.open(moduleRoot + route)
      const body = await q('document.body.innerText')
      assert.ok(body.toLowerCase().includes(heading.toLowerCase()), route + ': ' + body.slice(-400))
      assert.doesNotMatch(body, /No operational records|Rajesh Kumar|MH 12 AB 4587|GT-2026-00481/)
    }
    console.log('Passed account isolation, direct links, empty start, camera setup, model and plant persistence, and password checks.')
  }
} finally {
  if (browser) await browser.close()
  await server.close()
}
