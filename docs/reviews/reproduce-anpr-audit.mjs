// Read-only audit reproductions. Run from the repository root:
// node docs/reviews/reproduce-anpr-audit.mjs
// Storage is an isolated in-memory Map; no browser records are read or changed.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'
const root = fileURLToPath(new URL('../../', import.meta.url))
const consoleRoot = path.join(root, 'console')
const require = createRequire(path.join(consoleRoot, 'package.json'))
const { createServer } = await import(pathToFileURL(path.join(path.dirname(require.resolve('vite/package.json')), 'dist/node/index.js')).href)
const React = require('react')
const { renderToString } = require('react-dom/server')
const { MemoryRouter, Routes, Route } = require('react-router-dom')
const server = await createServer({ root: consoleRoot, server: { middlewareMode: true }, appType: 'custom' })
const memory = new Map()
const originalStorage = globalThis.localStorage
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) } })
const originalError = console.error
console.error = (message, ...args) => { if (!String(message).includes('useLayoutEffect does nothing on the server')) originalError(message, ...args) }
try {
  const { SessionProvider } = await server.ssrLoadModule('/src/auth/SessionProvider.tsx')
  const { AnprProvider } = await server.ssrLoadModule('/src/features/anpr/state/AnprProvider.tsx')
  const h = React.createElement
  async function render(file, route, state = {}) {
    memory.clear()
    memory.set('safeact:session:v1', JSON.stringify({ userId: 'admin' }))
    memory.set('safeact:anpr:v2:chakan', JSON.stringify({ version: 2, values: {}, collections: {}, activity: [], ...state }))
    const { default: Page } = await server.ssrLoadModule(`/src/features/anpr/pages/${file}.tsx`)
    const routePattern = file === 'TransactionDetail' ? 'transaction/:id' : file === 'drivers/DriverDetails' ? 'drivers/:id' : '*'
    return renderToString(h(SessionProvider, null, h(MemoryRouter, { initialEntries: [`/site/chakan/module/access/${route}`] }, h(Routes, null,
      h(Route, { path: `/site/:siteId/module/access/${routePattern}`, element: h(AnprProvider, { siteId: 'chakan' }, h(Page)) }),
    ))))
  }
  const results = []
  const unknown = await render('TransactionDetail', 'transaction/DOES-NOT-EXIST')
  assert.ok(unknown.includes('DOES-NOT-EXIST') && unknown.includes('CLOSED TRANSACTION') && unknown.includes('MH 12 AB 1234'))
  results.push('Unknown transaction ID renders a completed unrelated transaction instead of not-found.')
  const exit = await render('gate/exit/ExitSuccess', 'outbound/review', { values: { 'exitWeight.driverName': 'AUDIT DRIVER', 'exitWeight.matName': 'AUDIT MATERIAL', 'exitWeight.gross': '35000', 'exitWeight.tare': '10000' } })
  assert.ok(!exit.includes('AUDIT DRIVER') && !exit.includes('AUDIT MATERIAL') && exit.includes('Rajesh Kumar'))
  results.push('Outbound final review ignores the saved driver/material draft and renders Rajesh Kumar.')
  const weight = await render('gate/exit/WeightComparison', 'outbound/weight', { values: { 'exitWeight.gross': '30', 'exitWeight.tare': '10', 'exitWeight.declared': '15', 'exitWeight.weightUnit': 'Metric Ton (MT)', 'exitWeight.tolerance': '±200 kg' } })
  assert.ok(weight.includes('Within Tolerance'))
  results.push('A 5 MT discrepancy is labelled Within Tolerance for a ±200 kg limit.')
  await assert.rejects(() => render('vehicles/VehiclesList', 'vehicles', { collections: { vehicles: {} } }), /filter is not a function/)
  results.push('Valid JSON with a non-array vehicles collection crashes the vehicle directory.')
  const driver = await render('drivers/DriverDetails', 'drivers/DOES-NOT-EXIST')
  assert.ok(driver.includes('Rajesh Kumar'))
  results.push('Unknown driver ID silently opens the first driver profile.')
  memory.clear()
  memory.set('safeact:session:v1', JSON.stringify({ userId: 123 }))
  assert.throws(() => renderToString(h(SessionProvider, null, h('p', null, 'test'))), /startsWith is not a function/)
  results.push('Valid JSON with a numeric session userId crashes session initialization.')
  console.log(JSON.stringify({ reproduced: results.length, results, limitation: 'SSR reproductions verify render/data handling. Click sequences, file uploads, and concurrent tabs were reviewed statically, not exercised by this script.' }, null, 2))
} finally {
  console.error = originalError
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: originalStorage })
  await server.close()
}
