// Builds a click-through prototype from the dark screenshots, automatically.
//
//   npm run dev                                (app on http://127.0.0.1:5000)
//   node scripts/capture-pages.mjs             (once, to make the screenshots)
//   node scripts/build-prototype.mjs           (writes docs/figma/prototype)
//
// It opens each page, finds every clickable item and its position, works out where
// it leads (links by address, buttons by clicking them in a throwaway profile), and
// writes a viewer you open by double-clicking prototype/index.html.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { launch, sleep } from './lib/cdp.mjs'
import { ADMIN, BASE, USER, seed } from './lib/pages.mjs'

const root = resolve(new URL('../../docs/figma', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const SCREENS = join(root, 'screens'), OUT = join(root, 'prototype')
const manifest = JSON.parse(readFileSync(join(SCREENS, 'manifest.json'), 'utf8'))
const only = process.env.ONLY?.split(',')

const name = file => file.replace(/\.png$/, '')
const pngSize = file => { const bytes = readFileSync(join(SCREENS, 'dark', file)); return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) } }

/* ---------- which address is which screen --------------------------------- */
const C = '/site/chakan', A = `${C}/module/access`
function keyOf(address) {
  const url = new URL(address, BASE)
  let path = url.pathname.replace(/\/+$/, '') || '/'
  if (path === A) path = `${A}/dashboard`
  const tab = url.searchParams.get('tab')
  return tab ? `${path}?tab=${tab}` : path
}
const WORKFLOW_FALLBACKS = [[/^\/site\/chakan\/registry\/models\/(?!new$)[^/]+$/, `${C}/registry/models/ppe-det`], [new RegExp(`^${A}/vehicles/(?!new$|detail$)[^/]+$`), `${A}/vehicles/detail`], [new RegExp(`^${A}/drivers/(?!new$|detail$)[^/]+$`), `${A}/drivers/detail`], [new RegExp(`^${A}/transaction/[^/]+$`), `${A}/transaction`]]

function resolver(pages) {
  const byKey = new Map(pages.map(page => [keyOf(page.path), name(page.file)]))
  return address => {
    const key = keyOf(address)
    if (byKey.has(key)) return byKey.get(key)
    const hit = WORKFLOW_FALLBACKS.find(([pattern]) => pattern.test(key))
    return hit ? byKey.get(hit[1]) ?? null : null
  }
}

// Steps that are one "Next" after another. Used when a button could not be followed by clicking it.
const CHAINS = [['22-anpr-inbound-capture', '23-anpr-inbound-verify', '24-anpr-inbound-material', '25-anpr-inbound-review', '21-anpr-dashboard'], ['26-anpr-outbound-capture', '27-anpr-outbound-documents', '28-anpr-outbound-weight', '29-anpr-outbound-match', '30-anpr-outbound-review', '21-anpr-dashboard']]
const NEXT = new Map(CHAINS.flatMap(chain => chain.slice(0, -1).map((id, i) => [id, chain[i + 1]])))
const NEXT_LABEL = /next|continue|confirm|proceed|verify|review|save|submit|complete|finish|done|capture|match/i

/* ---------- in-page helpers ----------------------------------------------- */
const TAG = `(() => {
  const out = []; let n = 0
  for (const e of document.querySelectorAll('a[href], button, [role=tab]')) {
    if (e.closest('select')) continue
    const r = e.getBoundingClientRect(), s = getComputedStyle(e)
    if (r.width < 8 || r.height < 8 || s.visibility === 'hidden' || s.display === 'none') continue
    e.dataset.hs = String(n)
    const href = e.tagName === 'A' ? e.getAttribute('href') : null
    out.push({ i: n++, tag: e.tagName.toLowerCase(), role: e.getAttribute('role') || '', cls: e.className || '', label: (e.getAttribute('aria-label') || e.innerText || e.title || '').replace(/\\s+/g, ' ').trim().slice(0, 60), href: href && href.startsWith('/') ? href : null, x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) })
  }
  return out
})()`
const WHERE = 'location.pathname + location.search'
const SKIP_PROBE = /remove|delete|revoke|deny|discard|sign out|^\d+\s*(hours?|days?)$|export|test connection|approve|enable|disable/i
const PROBE_WORTH = /next|continue|back|cancel|add|new|view|open|detail|confirm|verify|capture|proceed|review|submit|finish|done|save|match/i

const page = await launch(BASE)
mkdirSync(join(OUT, 'screens'), { recursive: true })
const result = []
const unmapped = new Map()

try {
  await page.open('/login')

  async function scan(role, pages, userId) {
    await seed(page, userId, true)
    const where = resolver(pages)
    for (const entry of pages) {
      const id = name(entry.file)
      if (only && !only.some(item => id.includes(item))) continue
      const { width, height } = pngSize(entry.file)
      await page.open(entry.path)
      await page.fit(1440, 'dark')
      let found = await page.evaluate(TAG)
      const start = await page.evaluate(WHERE)
      const spots = []
      const add = (item, to, via) => { if (to && to !== id && !spots.some(s => s.x === item.x && s.y === item.y && s.to === to)) spots.push({ x: item.x, y: item.y, w: item.w, h: item.h, label: item.label, to, via }) }

      for (const item of found) {
        if (item.href) { const to = where(item.href); add(item, to, 'link'); if (!to) unmapped.set(item.href, (unmapped.get(item.href) ?? 0) + 1) }
        else if (/sign out/i.test(item.label)) add(item, '00-sign-in', 'sign-out')
      }
      // Buttons with the same label (the "View" on every table row) lead to the same kind of screen, so each label is clicked once.
      const probed = new Set()
      const candidates = found.filter(item => !item.href && item.tag === 'button' && item.label && !SKIP_PROBE.test(item.label) && (item.role === 'tab' || /btn/.test(String(item.cls)) || PROBE_WORTH.test(item.label)))
      for (const item of candidates) {
        if (probed.has(item.label)) continue
        if (probed.size >= 14) break
        probed.add(item.label)
        await page.evaluate(`document.querySelector('[data-hs="${item.i}"]')?.click(); 0`)
        await sleep(650)
        const now = await page.evaluate(WHERE)
        if (now !== start) {
          const to = where(now)
          for (const twin of candidates.filter(other => other.label === item.label)) add(twin, to, 'click')
          await page.evaluate('history.back(); 0'); await sleep(900)
          if ((await page.evaluate(WHERE)) !== start) { await page.open(entry.path) }
          await page.fit(1440, 'dark')
          found = await page.evaluate(TAG)
        }
      }
      // A step's own Next button, when clicking it did not move (for example a form that needs input first).
      const next = NEXT.get(id)
      if (next && !spots.some(s => s.to === next)) {
        const button = [...found].reverse().find(item => item.tag === 'button' && !/sign out|back|cancel/i.test(item.label) && NEXT_LABEL.test(item.label))
        if (button) add(button, next, 'chain')
      }
      if (id === '00-sign-in') { const button = found.find(item => item.tag === 'button' && /^sign in$/i.test(item.label)); if (button) add(button, '01-home', 'sign-in') }
      result.push({ id, file: entry.file, role, width, height, next: NEXT.get(id) ?? null, hotspots: spots })
      console.log(id.padEnd(34), spots.length, 'clickable areas')
    }
  }

  const byRole = role => manifest.pages.filter(item => item.role === role)
  await page.open('/login'); await seed(page, null, false); await page.open('/login')
  await scan('signed-out', [{ file: '00-sign-in.png', path: '/login' }], null)
  await scan('Admin', byRole('Admin'), 'admin')
  await scan('User', byRole('User (Wada)'), 'user:wada')
} finally {
  await page.close()
}

for (const screen of result) copyFileSync(join(SCREENS, 'dark', screen.file), join(OUT, 'screens', screen.file))
writeFileSync(join(OUT, 'hotspots.js'), `window.PROTOTYPE = ${JSON.stringify({ builtAt: new Date().toISOString(), screens: result }, null, 1)}\n`)
writeFileSync(join(OUT, 'index.html'), readFileSync(new URL('./lib/prototype-viewer.html', import.meta.url), 'utf8'))
const total = result.reduce((sum, screen) => sum + screen.hotspots.length, 0)
console.log(`\n${result.length} screens, ${total} clickable areas -> ${OUT}`)
const by = via => result.flatMap(screen => screen.hotspots).filter(spot => spot.via === via).length
console.log(`links ${by('link')}, button clicks ${by('click')}, step chains ${by('chain')}`)
const empty = result.filter(screen => !screen.hotspots.length).map(screen => screen.id)
if (empty.length) console.log('Screens with nothing clickable:', empty.join(', '))
console.log('Addresses with no matching screen (fine for pages that were not captured):')
for (const [href, count] of [...unmapped].sort((a, b) => b[1] - a[1]).slice(0, 15)) console.log(`  ${count}x ${href}`)
