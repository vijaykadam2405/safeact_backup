import { createHash } from 'node:crypto'
import { readFile, readdir, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const manifest = join(root, 'SafeAct.md5')
const mode = process.argv[2] ?? 'check'
if (!['check', 'update'].includes(mode)) throw new Error('Expected check or update')

// Source, shipped assets, build/test tools, deployment inputs and handoff docs.
const files = [
  '.gitignore', 'README.md', 'SETUP.md', 'setup.cmd', 'start.cmd',
  'console/.gitignore', 'console/README.md', 'console/index.html',
  'console/package.json', 'console/package-lock.json', 'console/tsconfig.json',
  'console/vercel.json', 'console/vite.config.ts', 'docs/FRONTEND_STRUCTURE.md',
  'docs/IMPLEMENTATION_STATUS.md', 'output/pdf/SafeAct-backend-engineering-handoff.pdf',
]
async function collect(directory) {
  for (const entry of await readdir(join(root, directory), { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue
    const path = directory + '/' + entry.name
    if (entry.isDirectory()) await collect(path)
    else if (entry.isFile() && !/\.(?:log|tmp|bak|tsbuildinfo)$/i.test(path)) files.push(path)
  }
}
for (const directory of ['console/src', 'console/public', 'console/scripts']) await collect(directory)

const lines = []
for (const path of files.sort()) {
  const digest = createHash('md5').update(await readFile(join(root, path))).digest('hex')
  lines.push(`${digest} *${path}`)
}
const overview = (await readFile(join(root, 'README.md'), 'utf8')).replaceAll('\r\n', '\n').trimEnd()
const heading = overview.split('\n').map(line => line ? '# ' + line.replace(/^#{1,6} /, '') : '#')
const expected = [...heading, '#', `# File checksums (${lines.length} files)`, ...lines]
const current = expected.join('\n') + '\n'
if (mode === 'update') {
  const temp = manifest + '.' + process.pid + '.tmp'
  await writeFile(temp, current, { flag: 'wx' })
  await rename(temp, manifest)
  console.log(`Updated SafeAct.md5 with ${lines.length} files.`)
} else {
  const saved = (await readFile(manifest, 'utf8')).replaceAll('\r\n', '\n')
  if (saved !== current) {
    const previous = new Set(saved.trimEnd().split('\n'))
    const actual = new Set(expected)
    for (const line of previous) if (!actual.has(line)) console.error('- ' + line)
    for (const line of actual) if (!previous.has(line)) console.error('+ ' + line)
    throw new Error('Manifest differs from the working tree.')
  }
  console.log(`Verified ${lines.length} files against SafeAct.md5.`)
}
