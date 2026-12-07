import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Wifi } from 'lucide-react'
import { notify } from '@/lib/notifications'
import { services } from '@/services'
import { validateCamera, type Camera, type CameraProtocol } from '@/domain/camera'
import { useCameras } from '@/hooks/data'
import { InfoTooltip } from '@/components/InfoTooltip'

const PROTOCOLS: { id: CameraProtocol; label: string; defaultPort: number; example: string }[] = [
  { id: 'rtsp', label: 'RTSP', defaultPort: 554, example: 'rtsp://10.134.2.10:554/stream1' },
  { id: 'onvif', label: 'ONVIF', defaultPort: 80, example: 'http://10.134.2.10/onvif/device_service' },
  { id: 'http-mjpeg', label: 'HTTP MJPEG', defaultPort: 80, example: 'http://10.134.2.10/video.mjpg' },
  { id: 'webrtc', label: 'WebRTC', defaultPort: 443, example: 'https://gateway.local/whep/cam1' },
  { id: 'usb', label: 'USB / Local Device', defaultPort: 554, example: '/dev/video0' },
  { id: 'file', label: 'Recorded File', defaultPort: 554, example: 'file:///data/sample.mp4' },
]

const STANDARD_ZONES = ['Gate', 'Production', 'Yard', 'Warehouse', 'Despatch', 'Stores']

function blank(siteId: string): Partial<Camera> {
  return {
    siteId,
    name: '',
    zone: '',
    protocol: 'rtsp',
    host: '',
    port: 554,
    streamUrl: 'rtsp://',
    width: 1920,
    height: 1080,
    fps: 25,
    codec: 'h264',
    tags: [],
    status: 'offline',
  }
}

export function CameraForm() {
  const { siteId = '', cameraId = 'new' } = useParams()
  const navigate = useNavigate()
  const cameras = useCameras(siteId)
  const existing = cameras.data?.find(item => item.id === cameraId)
  const back = () => navigate(`/site/${siteId}/live?tab=cameras`)

  if (cameras.loading && !cameras.data) return <p role="status">Loading camera inventory…</p>
  if (cameras.error) return <p role="alert">{cameras.error}</p>
  if (cameraId !== 'new' && !existing) {
    return (
      <p className="note warn" role="alert">
        Camera {cameraId} was not found. <Link to={`/site/${siteId}/live?tab=cameras`}>Return to Cameras</Link>
      </p>
    )
  }

  return (
    <>
      <div className="shead">
        <div className="ttl title-with-info">
          <h1>{existing ? `Edit Camera · ${existing.name}` : 'Add camera'}</h1>
          <InfoTooltip
            title="Camera Registration"
            description="Configure camera location assignment and network stream credentials."
          />
        </div>
      </div>
      <CameraEditor key={`${siteId}:${cameraId}`} siteId={siteId} existing={existing} onSaved={camera => navigate(`/site/${siteId}/live?tab=models&camera=${encodeURIComponent(camera.id)}`)} onCancel={back} />
    </>
  )
}

interface CameraEditorProps {
  siteId: string
  existing?: Camera
  onSaved: (camera: Camera) => void
  onCancel: () => void
  onDirtyChange?: (dirty: boolean) => void
  onBusyChange?: (busy: boolean) => void
}

/** Enterprise stepped camera setup form (fixed standard stream specification applied automatically). */
export function CameraEditor({ siteId, existing, onSaved, onCancel, onBusyChange, onDirtyChange }: CameraEditorProps) {
  const original = useRef(existing)
  const draftKey = `safeact:draft:camera:${siteId}:${existing?.id ?? 'new'}`
  const readCameraDraft = (): { form?: Partial<Camera>; username?: string; step?: number; setupId?: string } => {
    try {
      const raw = window.sessionStorage?.getItem(draftKey)
      return raw ? (JSON.parse(raw) as { form?: Partial<Camera>; username?: string; step?: number; setupId?: string }) : {}
    } catch {
      return {}
    }
  }
  const clearCameraDraft = () => {
    try {
      window.sessionStorage?.removeItem(draftKey)
    } catch {
      // ignore storage restriction
    }
  }
  const [initialDraft] = useState(readCameraDraft)
  const [setupId, setSetupId] = useState(existing?.id ?? initialDraft.setupId)
  const [step, setStep] = useState<1 | 2>(initialDraft.step === 2 && !!setupId && initialDraft.form?.name?.trim() && initialDraft.form.zone?.trim() ? 2 : 1)
  const [form, setForm] = useState<Partial<Camera>>(() => ({
    ...(existing ? existing : blank(siteId)),
    ...(initialDraft.form ?? {}),
  }))
  const [username, setUsername] = useState(initialDraft.username ?? '')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [test, setTest] = useState<{ ok: boolean; message: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const dirty = existing
    ? Boolean(
        form.name !== existing.name
        || form.zone !== existing.zone
        || form.protocol !== existing.protocol
        || form.host !== existing.host
        || form.port !== existing.port
        || form.streamUrl !== existing.streamUrl
        || username.trim()
        || password.trim(),
      )
    : Boolean(form.name?.trim() || form.zone?.trim() || form.host?.trim() || username.trim() || password.trim())

  useEffect(() => { onDirtyChange?.(dirty); return () => onDirtyChange?.(false) }, [dirty, onDirtyChange])

  useEffect(() => {
    try {
      if (!dirty) {
        window.sessionStorage?.removeItem(draftKey)
        return
      }
      // Never persist passwords in browser storage; store non-secret fields only.
      window.sessionStorage?.setItem(draftKey, JSON.stringify({
        step, setupId,
        form: {
          name: form.name,
          zone: form.zone,
          protocol: form.protocol,
          host: form.host,
          port: form.port,
          streamUrl: form.streamUrl,
          width: form.width,
          height: form.height,
          fps: form.fps,
          codec: form.codec,
          tags: form.tags,
        },
        username,
      }))
    } catch {
      // ignore storage restriction
    }
  }, [dirty, draftKey, form, username, step, setupId])

  useEffect(() => {
    if (!dirty || busy) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty, busy])

  const set = <K extends keyof Camera>(key: K, value: Camera[K] | undefined) => {
    setForm(previous => ({ ...previous, [key]: value }))
    setTest(null)
    setErrors([])
  }

  const protocol = PROTOCOLS.find(item => item.id === form.protocol)

  const handleProtocolChange = (nextProto: CameraProtocol) => {
    const meta = PROTOCOLS.find(p => p.id === nextProto)
    setForm(prev => ({
      ...prev,
      protocol: nextProto,
      port: meta?.defaultPort ?? prev.port,
      streamUrl:
        nextProto === 'rtsp' && prev.host
          ? `rtsp://${prev.host}:${meta?.defaultPort ?? 554}/stream1`
          : nextProto === 'onvif' && prev.host
          ? `http://${prev.host}/onvif/device_service`
          : prev.streamUrl,
    }))
    setTest(null)
    setErrors([])
  }

  const validateStep1 = () => {
    const errs: string[] = []
    if (!form.name?.trim()) errs.push('Camera name is required.')
    if (!form.zone?.trim()) errs.push('Work area / zone is required.')
    setErrors(errs)
    return errs.length === 0
  }

  const goStep2 = async () => {
    if (busy || !validateStep1()) return
    setBusy(true)
    onBusyChange?.(true)
    try {
      const baseline = original.current ?? (setupId
        ? (await services.cameras.list(siteId)).find(camera => camera.id === setupId)
        : undefined)
      if (setupId && (!baseline || (!existing && !baseline.setupIncomplete))) {
        throw new Error('This setup changed. Open the camera from the inventory.')
      }
      const saved = await services.cameras.save({
        ...(baseline ?? blank(siteId)),
        id: baseline?.id ?? '', siteId, name: form.name!.trim(), zone: form.zone!.trim(),
        setupIncomplete: baseline ? baseline.setupIncomplete : true,
        health: baseline?.health ?? { lastSeen: '', fpsActual: 0, bitrateMbps: 0, dropRatePct: 0, uptime24hPct: 0 },
      } as Camera, { create: !baseline, expected: baseline, setupOnly: true })
      original.current = saved
      setSetupId(saved.id)
      setStep(2)
    } catch (reason) {
      setErrors([reason instanceof Error ? reason.message : 'Could not save camera setup.'])
    } finally {
      setBusy(false)
      onBusyChange?.(false)
    }
  }

  const normalizedPayload = (): Partial<Camera> => ({
    ...form,
    width: form.width || 1920,
    height: form.height || 1080,
    fps: form.fps || 25,
    codec: form.codec || 'h264',
  })

  const runTest = async () => {
    setBusy(true)
    onBusyChange?.(true)
    try {
      setTest(await services.cameras.testConnection(normalizedPayload()))
    } catch {
      setTest({ ok: false, message: 'Connection check failed.' })
    } finally {
      setBusy(false)
      onBusyChange?.(false)
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    if (step === 1) {
      goStep2()
      return
    }
    const payload = normalizedPayload()
    const problems = validateCamera(payload)
    setErrors(problems)
    if (problems.length) return
    if (!test?.ok) { setErrors(['Verify the camera connection before saving.']); return }

    setBusy(true)
    onBusyChange?.(true)
    try {
      const name = payload.name!.trim()
      const id = setupId
      if (!id) throw new Error('Save camera setup first.')
      const baseline = original.current ?? (await services.cameras.list(siteId)).find(camera => camera.id === id)
      if (!baseline || (!existing && !baseline.setupIncomplete)) throw new Error('Camera setup changed. Reopen the camera from inventory.')
      const credentialsRef = username || password ? `secret:${siteId}:${id || 'pending'}` : payload.credentialsRef
      const health = payload.health ?? {
        lastSeen: new Date().toISOString(),
        fpsActual: 0,
        bitrateMbps: 0,
        dropRatePct: 0,
        uptime24hPct: 0,
      }
      const updatedCamera = await services.cameras.save(
        {
          ...(payload as Camera),
          name,
          zone: payload.zone!.trim(),
          id,
          siteId,
          credentialsRef,
          status: existing?.status === 'disabled' ? 'disabled' : 'online',
          lifecycleState: 'active',
          setupIncomplete: false,
          failureReason: undefined,
          health,
        },
        { expected: baseline },
      )
      notify('success', `Camera ${updatedCamera.name} saved in this browser.`)
      clearCameraDraft()
      onSaved(updatedCamera)
    } catch (reason) {
      setErrors([reason instanceof Error ? reason.message : 'Unable to save camera configuration.'])
    } finally {
      setBusy(false)
      onBusyChange?.(false)
    }
  }

  return (
    <form className="cr-step-form" onSubmit={event => void submit(event)} noValidate>
      {/* Production Step Progress Bar */}
      <nav className="cr-stepper" aria-label="Camera configuration steps">
        <button
          type="button"
          className={`cr-step-item ${step === 1 ? 'active' : 'done'}`}
          onClick={() => {
            setErrors([])
            setStep(1)
          }}
        >
          <span className="cr-step-num">
            {step > 1 ? <CheckCircle2 size={14} aria-hidden="true" /> : '1'}
          </span>
          <span className="cr-step-text">
            <strong>Camera setup</strong>

          </span>
        </button>

        <span className="cr-step-divider" aria-hidden="true" />

        <button
          type="button"
          className={`cr-step-item ${step === 2 ? 'active' : ''}`}
          disabled={!form.name?.trim() || !form.zone?.trim() || busy}
          onClick={goStep2}
        >
          <span className="cr-step-num">2</span>
          <span className="cr-step-text">
            <strong>Camera configuration</strong>

          </span>
        </button>
        <button type="button" className="cr-step-item" disabled>3 · Model selection</button>
      </nav>

      {step === 1 ? (
        <fieldset disabled={busy} className="cr-step-card">
          <div className="field-grid">
            <label>
              Camera name
              <input
                value={form.name ?? ''}
                onChange={event => set('name', event.target.value)}
                placeholder="e.g. Gate 2 Inbound"
                autoFocus
              />
            </label>
            <label>
              Zone
              <input
                list="cr-zone-options"
                value={form.zone ?? ''}
                onChange={event => set('zone', event.target.value)}
                placeholder="Select or enter zone"
              />
              <datalist id="cr-zone-options">
                {STANDARD_ZONES.map(z => <option key={z} value={z} />)}
              </datalist>
            </label>
          </div>
        </fieldset>
      ) : (
        <fieldset disabled={busy} className="cr-step-card">
          <div className="field-grid">
            <label>
              Stream Protocol
              <select
                value={form.protocol}
                onChange={event => handleProtocolChange(event.target.value as CameraProtocol)}
              >
                {PROTOCOLS.map(item => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </label>
            <label>
              IP Address / Hostname
              <input
                value={form.host ?? ''}
                onChange={event => set('host', event.target.value)}
                placeholder="10.134.2.10"
              />
            </label>
            <label>
              Port
              <input
                type="number"
                value={form.port ?? ''}
                onChange={event => set('port', event.target.value === '' ? undefined : Number(event.target.value))}
              />
            </label>
            <label className="wide">
              {form.protocol === 'file' ? 'File path' : form.protocol === 'usb' ? 'Device path' : 'Stream URL'}
              <input
                value={form.streamUrl ?? ''}
                onChange={event => set('streamUrl', event.target.value)}
                placeholder={protocol?.example}
              />
            </label>
            <label>
              Username
              <input autoComplete="off" value={username} onChange={event => { setTest(null); setUsername(event.target.value) }} />
            </label>
            <label>
              Password
              <input type="password" autoComplete="new-password" value={password} onChange={event => { setTest(null); setPassword(event.target.value) }} />
            </label>
          </div>

          <div className="cr-verify-row">
            <button type="button" className="btn ghost" disabled={busy} onClick={() => void runTest()}>
              <Wifi size={14} aria-hidden="true" />
              <span>Verify Connection</span>
            </button>
            {test && (
              <span role="status" className={test.ok ? 'cr-test-ok' : 'field-error'}>
                {test.message}
              </span>
            )}
          </div>
        </fieldset>
      )}

      {errors.length > 0 && (
        <ul role="alert" className="field-error cr-form-errors">
          {errors.map(message => <li key={message}>{message}</li>)}
        </ul>
      )}

      <div className="cr-step-footer">
        <button type="button" className="btn ghost" disabled={busy} onClick={() => { if (!dirty || window.confirm('Discard camera changes?')) { clearCameraDraft(); onCancel() } }}>
          Cancel
        </button>
        <div className="cr-step-footer-right">
          {step === 2 && (
            <button type="button" className="btn ghost" disabled={busy} onClick={() => setStep(1)}>
              Back
            </button>
          )}
          {step === 1 ? (
            <button key="next" type="button" className="btn" disabled={busy || !form.name?.trim() || !form.zone?.trim()} onClick={goStep2}>
              <span>Save setup and continue</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          ) : (
            <button key="save" type="submit" className="btn" disabled={busy || !test?.ok}>
              {'Save configuration and select models'}
            </button>
          )}
        </div>
      </div>
    </form>
  )
}
