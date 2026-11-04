// Drives a local Chrome or Edge over the DevTools protocol, with no dependencies.
// A throwaway profile is used, so the user's own browser data is untouched.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BROWSERS = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe']
export const sleep = ms => new Promise(done => setTimeout(done, ms))

const MEASURE = `(() => { let h = document.documentElement.scrollHeight; for (const e of document.querySelectorAll('*')) { const o = getComputedStyle(e).overflowY; if ((o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight) h = Math.max(h, Math.ceil(e.scrollHeight + e.getBoundingClientRect().top)) } return h })()`

export async function launch(base, port = 9333) {
  const exe = process.env.BROWSER ?? BROWSERS.find(existsSync)
  if (!exe) throw new Error('Chrome or Edge was not found. Set BROWSER to its path.')
  const profile = mkdtempSync(join(tmpdir(), 'safeact-capture-'))
  const child = spawn(exe, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--hide-scrollbars', '--force-device-scale-factor=1', '--no-first-run', 'about:blank'], { stdio: 'ignore' })
  let url
  for (let attempt = 0; attempt < 60 && !url; attempt++) {
    try { url = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(item => item.type === 'page')?.webSocketDebuggerUrl } catch { /* still starting */ }
    if (!url) await sleep(250)
  }
  if (!url) throw new Error('Could not reach the browser.')
  const socket = new WebSocket(url)
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail })
  let counter = 0
  const waiting = new Map(), listeners = []
  socket.onmessage = event => {
    const message = JSON.parse(event.data)
    if (message.id && waiting.has(message.id)) { const { done, fail } = waiting.get(message.id); waiting.delete(message.id); message.error ? fail(new Error(message.error.message)) : done(message.result) }
    else listeners.forEach(listener => listener(message))
  }
  const send = (method, params = {}) => new Promise((done, fail) => { const id = ++counter; waiting.set(id, { done, fail }); socket.send(JSON.stringify({ id, method, params })) })
  const evaluate = async expression => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value
  await send('Page.enable')

  async function open(path) {
    const loaded = new Promise(done => { listeners.push(message => { if (message.method === 'Page.loadEventFired') done() }); setTimeout(done, 8000) })
    await send('Page.navigate', { url: base + path })
    await loaded
    await sleep(1700)
    // Dialogs would block a headless page, so decline them.
    await evaluate('window.confirm = () => false; window.alert = () => {}; 0')
  }

  /** Sizes the viewport so the whole page is visible, exactly as it is when captured. Returns the height. */
  async function fit(width, theme) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 })
    await evaluate(`document.documentElement.setAttribute('data-theme', '${theme}')`)
    await sleep(350)
    let height = 900
    for (let pass = 0; pass < 2; pass++) {
      height = Math.min(6000, Math.max(900, await evaluate(MEASURE)))
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 })
      await sleep(350)
    }
    return height
  }

  async function screenshot() { return Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64') }

  async function close() {
    socket.close(); child.kill(); await sleep(500)
    try { rmSync(profile, { recursive: true, force: true }) } catch { /* the OS cleans temp */ }
  }
  return { send, evaluate, open, fit, screenshot, close }
}
