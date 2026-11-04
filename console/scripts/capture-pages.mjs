// Captures every SafeAct page as a PNG for design work in Figma.
//
//   npm run dev                              (app on http://127.0.0.1:5000)
//   node scripts/capture-pages.mjs [outDir]  (default: ../docs/figma/screens)
//   ONLY=home,plant-overview node scripts/capture-pages.mjs   (just those pages)
//
// Pages are shown with demo data; the seeded shares and requests are for display only.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { launch } from './lib/cdp.mjs'
import { ADMIN, BASE, MOBILE, USER, seed } from './lib/pages.mjs'

const OUT = resolve(process.argv[2] ?? new URL('../../docs/figma/screens', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const only = process.env.ONLY?.split(',')
const wanted = name => !only || only.includes(name)

const page = await launch(BASE)
mkdirSync(OUT, { recursive: true })
const manifest = []
let index = 0
async function save(file, width, theme) {
  await page.fit(width, theme)
  writeFileSync(file, await page.screenshot())
}

try {
  await page.open('/login')
  await seed(page, null, false)
  await page.open('/login')
  for (const theme of ['dark', 'light']) { mkdirSync(join(OUT, theme), { recursive: true }); await save(join(OUT, theme, '00-sign-in.png'), 1440, theme) }
  manifest.push({ file: '00-sign-in.png', path: '/login', role: 'signed out' })

  const run = async (userId, pages, prefixed) => {
    await seed(page, userId, true)
    for (const [name, path] of pages) {
      index++
      if (!wanted(name)) continue
      const file = `${String(index).padStart(2, '0')}-${name}.png`
      await page.open(path)
      for (const theme of ['dark', 'light']) await save(join(OUT, theme, file), 1440, theme)
      if (!prefixed && MOBILE.includes(name)) { mkdirSync(join(OUT, 'mobile'), { recursive: true }); await save(join(OUT, 'mobile', file), 390, 'dark') }
      manifest.push({ file, path, role: userId === 'admin' ? 'Admin' : 'User (Wada)', mobile: !prefixed && MOBILE.includes(name) })
      console.log(file)
    }
  }
  await run('admin', ADMIN, false)
  await run('user:wada', USER, true)
  if (!only) writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({ capturedAt: new Date().toISOString(), baseUrl: BASE, size: '1440 wide desktop, 390 wide mobile', pages: manifest }, null, 2))
  console.log(`Saved ${manifest.length} pages to ${OUT}`)
} finally {
  await page.close()
}
