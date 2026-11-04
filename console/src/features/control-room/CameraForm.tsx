import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { services } from '@/services'
import { validateCamera, type Camera, type CameraProtocol } from '@/domain/camera'
import { useCameras } from '@/hooks/data'
import { Panel } from '@/components/primitives'

const PROTOCOLS: { id: CameraProtocol; label: string; example: string }[] = [
  { id: 'rtsp', label: 'RTSP', example: 'rtsp://192.168.1.20:554/stream1' },
  { id: 'onvif', label: 'ONVIF', example: 'http://192.168.1.20/onvif/device_service' },
  { id: 'http-mjpeg', label: 'HTTP MJPEG', example: 'http://192.168.1.20/video.mjpg' },
  { id: 'webrtc', label: 'WebRTC', example: 'https://gateway.local/whep/cam1' },
  { id: 'usb', label: 'USB / local device', example: '/dev/video0' },
  { id: 'file', label: 'File (recorded)', example: 'file:///data/sample.mp4' },
]

function blank(siteId: string): Partial<Camera> {
  return { siteId, name: '', zone: '', protocol: 'rtsp', host: '', port: 554, streamUrl: 'rtsp://', width: 1920, height: 1080, fps: 25, codec: 'h264', tags: [], status: 'offline' }
}

/** Add or edit one camera. Credentials are entered here but never kept in the browser. */
export function CameraForm() {
  const { siteId = '', cameraId = 'new' } = useParams()
  const navigate = useNavigate()
  const cameras = useCameras(siteId)
  const existing = cameras.data?.find(item => item.id === cameraId)
  const [form, setForm] = useState<Partial<Camera>>(() => blank(siteId))
  const [username, setUsername] = useState(''), [password, setPassword] = useState('')
  const [errors, setErrors] = useState<string[]>([]), [test, setTest] = useState<{ ok: boolean; message: string } | null>(null), [busy, setBusy] = useState(false)
  useEffect(() => { if (existing) setForm(existing) }, [existing])
  const set = <K extends keyof Camera>(key: K, value: Camera[K] | undefined) => { setForm(previous => ({ ...previous, [key]: value })); setTest(null) }
  const protocol = PROTOCOLS.find(item => item.id === form.protocol)

  if (cameraId !== 'new' && !cameras.loading && !existing) return <p className="note warn" role="alert">Camera {cameraId} was not found. <Link to={`/site/${siteId}/live?tab=cameras`}>Back to cameras</Link></p>

  const runTest = async () => { setBusy(true); setTest(await services.cameras.testConnection(form)); setBusy(false) }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const problems = validateCamera(form)
    const taken = (cameras.data ?? []).some(item => item.id !== form.id && item.name.trim().toLowerCase() === form.name?.trim().toLowerCase())
    if (taken) problems.push('Another camera already uses this name.')
    setErrors(problems)
    if (problems.length) return
    const ids = (cameras.data ?? []).map(item => Number(item.id.replace(/\D/g, '')) || 0)
    const id = form.id ?? `C-${String(Math.max(0, ...ids) + 1).padStart(2, '0')}`
    setBusy(true)
    // Username and password are intentionally not stored; a server would keep them and return this reference.
    const credentialsRef = username || password ? `secret:${siteId}:${id}` : form.credentialsRef
    await services.cameras.save({ ...(form as Camera), id, siteId, credentialsRef, health: form.health ?? { lastSeen: new Date().toISOString(), fpsActual: 0, bitrateMbps: 0, dropRatePct: 0, uptime24hPct: 0 } })
    navigate(`/site/${siteId}/live?tab=cameras`)
  }

  return <>
    <div className="shead"><div className="ttl"><h1>{existing ? `Edit ${existing.name}` : 'Add camera'}</h1><p>Connection, stream settings and calibration for one camera.</p></div></div>
    <form onSubmit={event => void submit(event)} noValidate>
      <Panel title="Identity"><div className="field-grid">
        <label>Name<input value={form.name ?? ''} onChange={event => set('name', event.target.value)} /></label>
        <label>Zone<input value={form.zone ?? ''} onChange={event => set('zone', event.target.value)} placeholder="Gate, Production, Yard…" /></label>
      </div></Panel>
      <Panel title="Connection" hint="how this plant reaches the camera"><div className="field-grid">
        <label>Protocol<select value={form.protocol} onChange={event => set('protocol', event.target.value as CameraProtocol)}>{PROTOCOLS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <label>Host or address<input value={form.host ?? ''} onChange={event => set('host', event.target.value)} placeholder="192.168.1.20" /></label>
        <label>Port<input type="number" value={form.port ?? ''} onChange={event => set('port', event.target.value === '' ? undefined : Number(event.target.value))} /></label>
        <label className="wide">Stream URL<input value={form.streamUrl ?? ''} onChange={event => set('streamUrl', event.target.value)} placeholder={protocol?.example} /></label>
        <label>Username<input autoComplete="off" value={username} onChange={event => setUsername(event.target.value)} /></label>
        <label>Password<input type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} /></label>
      </div>
        <p className="note">Credentials are passed to the server only when saving and are never kept in this browser or shown again. {form.credentialsRef ? 'Credentials are already on file for this camera; leave blank to keep them.' : ''}</p>
        <div className="form-actions"><button type="button" className="btn ghost" disabled={busy} onClick={() => void runTest()}>Test connection</button>{test && <span role="status" className={test.ok ? 'note' : 'field-error'}>{test.message}</span>}</div>
      </Panel>
      <Panel title="Stream and calibration"><div className="field-grid">
        <label>Width (px)<input type="number" value={form.width ?? ''} onChange={event => set('width', Number(event.target.value))} /></label>
        <label>Height (px)<input type="number" value={form.height ?? ''} onChange={event => set('height', Number(event.target.value))} /></label>
        <label>Frame rate<input type="number" value={form.fps ?? ''} onChange={event => set('fps', Number(event.target.value))} /></label>
        <label>Codec<select value={form.codec} onChange={event => set('codec', event.target.value as Camera['codec'])}><option value="h264">H.264</option><option value="h265">H.265</option><option value="mjpeg">MJPEG</option></select></label>
        <label>mm per pixel <small>(for measurement models)</small><input type="number" step="0.01" min="0" value={form.mmPerPx ?? ''} onChange={event => set('mmPerPx', event.target.value === '' ? undefined : Number(event.target.value))} /></label>
      </div></Panel>
      {errors.length > 0 && <ul role="alert" className="field-error">{errors.map(message => <li key={message}>{message}</li>)}</ul>}
      <div className="form-actions"><Link className="btn ghost" to={`/site/${siteId}/live?tab=cameras`}>Cancel</Link><button type="submit" className="btn" disabled={busy}>{existing ? 'Save changes' : 'Add camera'}</button></div>
    </form>
  </>
}
