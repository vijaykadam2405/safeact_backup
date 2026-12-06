import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createServer } from 'vite'
import React from 'react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
const memory = new Map([['safeact:session:v1', JSON.stringify({ userId: 'admin' })]])
const originalStorage = globalThis.localStorage
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: key => memory.get(key) ?? null, setItem: (key, val) => memory.set(key, String(val)), removeItem: key => memory.delete(key) } })
let checks = 0
const check = (value, description) => { assert.ok(value, description); checks++ }
const originalError = console.error
console.error = (message, ...args) => { if (!String(message).includes('useLayoutEffect does nothing on the server')) originalError(message, ...args) }
try {
  const { anprPath } = await server.ssrLoadModule('/src/features/anpr/navigation.ts')
  const { getRole, setRole, getOperatorInfo } = await server.ssrLoadModule('/src/features/anpr/role.ts')
  check(getRole() === 'admin', 'Default role is admin')
  setRole('security')
  check(getRole() === 'admin', 'ANPR workspace locks to Admin-only perspective')
  const adminOp = getOperatorInfo('admin')
  check(adminOp.badge === 'ADMIN' && adminOp.name.includes('Sharma'), 'Admin operator profile verified')
  setRole('admin')

  const { inboundWeight } = await server.ssrLoadModule('/src/features/anpr/state/weight.ts')
  check(inboundWeight('21,000', '8,450').netKg === 12550, 'Inbound weight accepts formatted readings and calculates net payload')
  check(!inboundWeight('8000', '8450').valid, 'Gross weight below tare is rejected')
  check(!inboundWeight('', '8450').valid, 'Missing gross weight is rejected')
  check(!inboundWeight('invalid', '8450').valid, 'Non-numeric weight is rejected')
  for (const [from, to] of Object.entries({ '/dashboard': 'dashboard', '/gate/entry/capture': 'inbound/capture', '/gate/entry/verify': 'inbound/verify', '/gate/entry/material': 'inbound/material', '/gate/entry/review': 'inbound/review', '/gate/exit/match': 'outbound/capture', '/gate/exit/driver': 'outbound/documents', '/gate/exit/weight': 'outbound/weight', '/gate/exit/review': 'outbound/match', '/gate/exit/success': 'outbound/review', '/vehicles/add': 'vehicles/new', '/drivers/add': 'drivers/new', '/vehicles/MH-12-AB-1234': 'vehicles/MH-12-AB-1234' })) {
    check(anprPath('wada', from) === `/site/wada/module/access/${to}`, `Source navigation retains plant and module: ${from}`)
  }
  const { SessionProvider } = await server.ssrLoadModule('/src/auth/SessionProvider.tsx')
  const { ConsoleProvider } = await server.ssrLoadModule('/src/state/console.tsx')
  const { StatusBar } = await server.ssrLoadModule('/src/components/StatusBar.tsx')
  const { PlantShell } = await server.ssrLoadModule('/src/layouts/PlantShell.tsx')
  const { AnprProvider } = await server.ssrLoadModule('/src/features/anpr/state/AnprProvider.tsx')
  const pages = {
    Dashboard: 'dashboard', GateCameras: 'cameras', Reports: 'reports', AuditLogs: 'audit', Users: 'users', Security: 'security', Transactions: 'transactions', TransactionDetail: 'transaction/GT-TEST',
    'vehicles/VehiclesList': 'vehicles', 'vehicles/AddVehicle': 'vehicles/new', 'vehicles/VehicleDetails': 'vehicles/MH-12-AB-1234',
    'drivers/DriversList': 'drivers', 'drivers/AddDriver': 'drivers/new', 'drivers/DriverDetails': 'drivers/rajesh-kumar',
    'gate/entry/Capture': 'inbound/capture', 'gate/entry/IdentifyVerify': 'inbound/verify', 'gate/entry/MaterialWeight': 'inbound/material', 'gate/entry/ReviewConfirm': 'inbound/review',
    'gate/exit/MatchTransaction': 'outbound/capture', 'gate/exit/ExitDriver': 'outbound/documents', 'gate/exit/WeightComparison': 'outbound/weight', 'gate/exit/ExitReview': 'outbound/match', 'gate/exit/ExitSuccess': 'outbound/review',
    Login: 'login', DesignGallery: 'design',
  }
  const element = React.createElement
  memory.set('safeact:anpr:v2:chakan', JSON.stringify({ collections: { transactions: [
    { id: 'GT-TEST', name: 'QA 01 AA 0001', detail: 'Entry authorised (demo)', status: 'Inside' },
  ] } }))
  for (const [file, pagePath] of Object.entries(pages)) {
    const { default: Page } = await server.ssrLoadModule(`/src/features/anpr/pages/${file}.tsx`)
    const routePath = file === 'TransactionDetail' ? '/site/:siteId/module/access/transaction/:id' : '/site/:siteId/module/access/*'
    const content = element(SessionProvider, null, element(MemoryRouter, { initialEntries: [`/site/chakan/module/access/${pagePath}`] }, element(Routes, null,
      element(Route, { path: routePath, element: element(ConsoleProvider, { siteId: 'chakan' }, element('div', { className: 'app' }, element(StatusBar), element(PlantShell, { wide: true, tail: 'Access & ANPR' }, element(AnprProvider, { siteId: 'chakan' }, element(Page))))) }),
    )))
    const html = renderToString(content)
    check(html.includes('SafeAct') && html.includes('Plant navigation'), `${file} renders in the shared SafeAct shell`)
    check(!html.includes('<iframe') && !html.includes('anpr-sidebar') && !html.includes('anpr-design-canvas'), `${file} is a native page, without the old shell/canvas`)
    if (file === 'TransactionDetail') check(html.includes('QA 01 AA 0001') && html.includes('Completed Logistical Timeline') && html.includes('Audit Trail Logs') && html.includes('Download receipt'), 'The transaction route renders full transaction details for saved trips')
  }
  memory.delete('safeact:anpr:v2:chakan')
  const { default: Dashboard } = await server.ssrLoadModule('/src/features/anpr/pages/Dashboard.tsx')
  const shared = renderToString(element(MemoryRouter, null, element(Dashboard, { shared: true })))
  check(shared.includes('Gate Activity') && !shared.includes('Recent Vehicle Entries') && !shared.includes('Overstay Watchlist'), 'Shared dashboard keeps analytics without operational records')
  const { AccessAnpr } = await server.ssrLoadModule('/src/features/anpr/AccessAnpr.tsx')
  const anprHtml = renderToString(element(SessionProvider, null, element(MemoryRouter, { initialEntries: ['/site/chakan/module/access/dashboard'] }, element(AccessAnpr, { siteId: 'chakan' }))))
  check(!anprHtml.includes('A. K. Sharma') && !anprHtml.includes('SYS ONLINE') && !anprHtml.includes('Demo data') && !anprHtml.includes('Saved gate transactions'), 'Operator status bar, demo data badge, and saved gate transactions are omitted')
  check(anprHtml.includes('Overview') && anprHtml.includes('Transactions') && anprHtml.includes('Vehicles') && anprHtml.includes('Drivers') && anprHtml.includes('Gate cameras') && !anprHtml.includes('Design Specs'), 'ANPR workspace exposes full admin navigation tabs without Design Specs')
  check(!anprHtml.includes('aria-label="Breadcrumb"'), 'Breadcrumbs are removed from the shell')

  const css = fs.readFileSync('src/styles/anpr-native.css', 'utf8')
  check(css.includes('var(--accent)') && css.includes('var(--font-body)') && css.includes('var(--surface)'), 'Module CSS uses SafeAct palette and font tokens')
  check(!/\n(?:body|html|:root)[\s{]/.test(css), 'Module CSS does not override global theme or page styles')
  console.log(`Passed ${checks} ANPR navigation, source-page rendering and design-system checks (${Object.keys(pages).length} pages).`)
} finally {
  console.error = originalError
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: originalStorage })
  await server.close()
}
