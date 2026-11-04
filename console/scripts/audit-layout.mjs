// Finds layout problems on every page: overlapping siblings, text that spills out of its box,
// and pages that scroll sideways. Run while the app is up:
//
//   node scripts/audit-layout.mjs                 (all pages, widths 1024 1366 1440 390)
//   WIDTHS=1280 ONLY=control-room node scripts/audit-layout.mjs
import { launch } from './lib/cdp.mjs'
import { ADMIN, BASE, USER, seed } from './lib/pages.mjs'

const widths = (process.env.WIDTHS ?? '1024,1366,1440,390').split(',').map(Number)
const only = process.env.ONLY?.split(',')

// Runs in the page. Reports at most a few findings per kind so the output stays readable.
const CHECK = `(() => {
  const describe = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\\s+/).slice(0, 2).join('.') : '') + ' "' + (e.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 28) + '"'
  const visible = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0' }
  const overlaps = [], spills = []
  for (const parent of document.querySelectorAll('body *')) {
    if (['SCRIPT', 'STYLE', 'SVG', 'svg', 'TABLE', 'TBODY', 'TR', 'THEAD'].includes(parent.tagName) || parent.closest('svg') || parent.closest('.recharts-wrapper')) continue
    const kids = [...parent.children].filter(k => visible(k) && !['absolute', 'fixed'].includes(getComputedStyle(k).position))
    if (kids.length < 2 || kids.length > 80) continue
    for (let a = 0; a < kids.length; a++) for (let b = a + 1; b < kids.length; b++) {
      const r = kids[a].getBoundingClientRect(), t = kids[b].getBoundingClientRect()
      const w = Math.min(r.right, t.right) - Math.max(r.left, t.left), h = Math.min(r.bottom, t.bottom) - Math.max(r.top, t.top)
      if (w > 4 && h > 4 && (!kids[a].contains(kids[b])) && (!kids[b].contains(kids[a]))) overlaps.push(describe(kids[a]) + '  X  ' + describe(kids[b]) + '  (' + Math.round(w) + 'x' + Math.round(h) + ')')
    }
  }
  for (const e of document.querySelectorAll('body *')) {
    if (e.closest('svg') || e.closest('.recharts-wrapper') || !visible(e)) continue
    const s = getComputedStyle(e)
    if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 && s.overflowX === 'visible' && e.children.length === 0 && (e.innerText || '').trim()) spills.push(describe(e) + ' (' + e.scrollWidth + ' > ' + e.clientWidth + ')')
  }
  const sideways = document.documentElement.scrollWidth - innerWidth
  return { overlaps: [...new Set(overlaps)].slice(0, 8), spills: [...new Set(spills)].slice(0, 8), sideways: sideways > 2 ? sideways : 0 }
})()`

const page = await launch(BASE)
const problems = []
try {
  await page.open('/login')
  const run = async (userId, pages) => {
    await seed(page, userId, true)
    for (const [name, path] of pages) {
      if (only && !only.some(item => name.includes(item))) continue
      await page.open(path)
      for (const width of widths) {
        await page.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 })
        await page.evaluate("document.documentElement.setAttribute('data-theme', 'dark')")
        await new Promise(done => setTimeout(done, 450))
        const found = await page.evaluate(CHECK)
        const count = found.overlaps.length + found.spills.length + (found.sideways ? 1 : 0)
        if (count) problems.push({ name, width, ...found })
        console.log(`${name.padEnd(30)} ${String(width).padStart(5)}  ${count ? count + ' problem(s)' : 'ok'}`)
      }
    }
  }
  await run('admin', ADMIN)
  await run('user:wada', USER)
} finally {
  await page.close()
}

console.log(`\n${problems.length} page/width combinations have problems\n`)
for (const item of problems) {
  console.log(`## ${item.name} @ ${item.width}`)
  if (item.sideways) console.log(`  scrolls sideways by ${item.sideways}px`)
  item.overlaps.forEach(line => console.log('  overlap: ' + line))
  item.spills.forEach(line => console.log('  spill:   ' + line))
}
