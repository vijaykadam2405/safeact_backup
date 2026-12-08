import { workspaceKey } from '@/auth/workspace'
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera as CameraIcon,
  CheckCircle2,
  Circle,
  Cpu,
  Eye,
  EyeOff,
  FileKey2,
  Lock,
  MapPin,
  Network,
  ShieldCheck,
  Upload,
  Video,
  Wifi,
  X,
} from 'lucide-react'
import { notify } from '@/lib/notifications'
import { services } from '@/services'
import type { CameraTestResult } from '@/services/contracts'
import { cameraCompatibility, validateCamera, type Camera, type CameraAssignment, type CameraProtocol } from '@/domain/camera'
import { createInstance, type ModelDefinition } from '@/domain/model'
import { useAssignments, useCameras, useModelDefinitions, useModelInstances } from '@/hooks/data'
import { useAsync } from '@/hooks/useAsync'
import { useConsole } from '@/state/console'
import { RESOLVED_MODULES } from '@/registry'
import { InfoTooltip } from '@/components/InfoTooltip'
import { Panel, Tag } from '@/components/primitives'

const PROTOCOLS: { id: CameraProtocol; label: string; defaultPort: number; example: string }[] = [
  { id: 'rtsps', label: 'RTSPS', defaultPort: 322, example: 'rtsps://10.134.2.10:322/stream1' },
  { id: 'rtsp', label: 'RTSP', defaultPort: 554, example: 'rtsp://10.134.2.10:554/stream1' },
  { id: 'onvif', label: 'ONVIF', defaultPort: 80, example: 'http://10.134.2.10/onvif/device_service' },
  { id: 'http-mjpeg', label: 'HTTP MJPEG', defaultPort: 80, example: 'http://10.134.2.10/video.mjpg' },
  { id: 'webrtc', label: 'WebRTC', defaultPort: 443, example: 'https://gateway.local/whep/cam1' },
  { id: 'usb', label: 'USB / Local Device', defaultPort: 554, example: '/dev/video0' },
  { id: 'file', label: 'Recorded File', defaultPort: 554, example: 'file:///data/sample.mp4' },
]

const STREAM_PROTOCOL_OPTIONS = PROTOCOLS.slice(0, 2)

const STANDARD_ZONES = ['Gate', 'Production', 'Yard', 'Warehouse', 'Despatch', 'Stores']

function extractStreamPath(streamUrl?: string, fallback = '/stream1'): string {
  const trimmed = streamUrl?.trim()
  if (!trimmed || trimmed === 'rtsp://' || trimmed === 'rtsps://') return fallback
  const match = /^[a-z][a-z0-9+.-]*:\/\/[^/?#]*(\/[^#]*)?$/i.exec(trimmed)
  if (match) {
    return match[1] && match[1] !== '/' ? match[1] : fallback
  }
  return trimmed.startsWith('/') ? trimmed : fallback
}

function normalizeStreamPath(rawPath: string): string {
  const trimmed = rawPath.trim()
  if (!trimmed) return ''
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`
}

function buildStreamUrl(
  protocol: CameraProtocol,
  host: string,
  port: number | undefined,
  streamPath: string,
): string {
  const cleanHost = host.trim()
  if (!cleanHost) return ''
  const meta = PROTOCOLS.find(item => item.id === protocol) ?? PROTOCOLS[0]
  const effectivePort = port !== undefined && Number.isInteger(port) && port >= 1 && port <= 65535 ? port : meta.defaultPort
  const cleanPath = normalizeStreamPath(streamPath) || '/stream1'
  if (protocol === 'usb' || protocol === 'file') {
    return streamPath.trim()
  }
  const scheme = protocol === 'rtsps' ? 'rtsps' : protocol === 'rtsp' ? 'rtsp' : protocol === 'webrtc' ? 'https' : 'http'
  return `${scheme}://${cleanHost}:${effectivePort}${cleanPath}`
}

function primaryModuleOf(def: ModelDefinition): string | undefined {
  return def.moduleIds.find(id => RESOLVED_MODULES.some(m => m.id === id)) ?? def.moduleIds[0]
}

function blank(siteId: string): Partial<Camera> {
  return {
    siteId,
    name: '',
    assetTag: '',
    zone: '',
    protocol: 'rtsps',
    host: '',
    port: 322,
    streamUrl: '',
    verifySsl: true,
    caCertificateName: '',
    caCertificatePem: '',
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
  const { plant } = useConsole()
  const cameras = useCameras(siteId)
  const reader = services.cameras.read
  const detail = useAsync(
    () => (cameraId !== 'new' && reader ? reader(siteId, cameraId) : Promise.resolve(undefined)),
    [siteId, cameraId, reader],
  )
  const existing = detail.data ?? cameras.data?.find(item => item.id === cameraId)
  const backPath = `/site/${siteId}/live?tab=cameras`
  const back = () => navigate(backPath)

  if ((cameras.loading && !cameras.data) || (cameraId !== 'new' && reader && detail.loading && !detail.data)) {
    return <section className="cr-camera-page"><p role="status">Loading camera inventory…</p></section>
  }
  if (detail.error) return <section className="cr-camera-page"><p role="alert">{detail.error}</p></section>
  if (cameras.error && !existing) return <section className="cr-camera-page"><p role="alert">{cameras.error}</p></section>
  if (cameraId !== 'new' && !existing) {
    return (
      <section className="cr-camera-page">
        <p className="note warn" role="alert">
          Camera {cameraId} was not found. <Link to={backPath}>Return to Cameras</Link>
        </p>
      </section>
    )
  }

  return (
    <section className="cr-camera-page">
      <div className="cr-back-row">
        <Link className="cr-back-link" to={backPath}>
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Back to Cameras</span>
        </Link>
      </div>

      <header className="cr-cam-header">
        <div className="cr-cam-header-main">
          <div className="ttl title-with-info">
            <h1>{existing ? `Edit Camera · ${existing.name}` : 'Add camera'}</h1>
            <InfoTooltip
              title="Camera Registration"
              description="Configure camera location assignment and network stream credentials."
            />
          </div>
          <p className="cr-cam-subtitle">
            {plant ? `${plant.name} · ` : ''}Register camera identity, configure RTSPS / RTSP stream transport, and assign AI models.
          </p>
        </div>

        <div className="cr-cam-header-pills">
          {plant && (
            <span className="cr-pill">
              <MapPin size={13} aria-hidden="true" />
              <span>{plant.city}</span>
            </span>
          )}
          <span className="cr-pill">
            <Video size={13} aria-hidden="true" />
            <span>RTSPS / RTSP</span>
          </span>
        </div>
      </header>

      <CameraEditor
        key={`${siteId}:${cameraId}:${existing?.etag ?? existing?.revision ?? ''}`}
        siteId={siteId}
        plantName={plant?.name}
        showSummary
        inlineModelStep
        existing={existing}
        onSaved={camera =>
          navigate(
            services.source === 'api'
              ? `/site/${siteId}/live?tab=cameras`
              : `/site/${siteId}/live?tab=models&camera=${encodeURIComponent(camera.id)}`,
          )
        }
        onCancel={back}
      />
    </section>
  )
}

interface CameraEditorProps {
  siteId: string
  plantName?: string
  showSummary?: boolean
  inlineModelStep?: boolean
  existing?: Camera
  onSaved: (camera: Camera) => void
  onCancel: () => void
  onDirtyChange?: (dirty: boolean) => void
  onBusyChange?: (busy: boolean) => void
}

/** Enterprise stepped camera setup form (fixed standard stream specification applied automatically). */
export function CameraEditor({
  siteId,
  plantName,
  showSummary = false,
  inlineModelStep = false,
  existing,
  onSaved,
  onCancel,
  onBusyChange,
  onDirtyChange,
}: CameraEditorProps) {
  const original = useRef(existing)
  const draftKey = workspaceKey(`safeact:draft:camera:${siteId}:${existing?.id ?? 'new'}`)
  const readCameraDraft = (): { form?: Partial<Camera>; streamPath?: string; username?: string; step?: number; setupId?: string } => {
    try {
      const raw = window.sessionStorage?.getItem(draftKey)
      return raw ? (JSON.parse(raw) as { form?: Partial<Camera>; streamPath?: string; username?: string; step?: number; setupId?: string }) : {}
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
  const [savedCamera, setSavedCamera] = useState<Camera | undefined>(existing)
  const [step, setStep] = useState<1 | 2 | 3>(
    initialDraft.step === 2 && !!setupId && initialDraft.form?.name?.trim() && initialDraft.form.zone?.trim() ? 2 : 1,
  )
  const [form, setForm] = useState<Partial<Camera>>(() => {
    const base = existing
      ? {
          ...existing,
          assetTag: existing.assetTag ?? existing.tags?.find(t => t.startsWith('asset:'))?.slice(6) ?? '',
          verifySsl: existing.verifySsl ?? true,
        }
      : blank(siteId)
    const merged = { ...base, ...(initialDraft.form ?? {}) }
    if (!merged.protocol) merged.protocol = 'rtsps'
    if (merged.port === undefined) merged.port = merged.protocol === 'rtsps' ? 322 : 554
    if (merged.verifySsl === undefined) merged.verifySsl = true
    return merged
  })
  const [streamPath, setStreamPath] = useState<string>(() => {
    if (initialDraft.streamPath !== undefined) return initialDraft.streamPath
    return extractStreamPath(existing?.streamUrl, '/stream1')
  })
  const [username, setUsername] = useState(initialDraft.username ?? '')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const [test, setTest] = useState<CameraTestResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [modelSearch, setModelSearch] = useState('')
  const [selectedModelIds, setSelectedModelIds] = useState<string[]>([])
  const [modelsDirty, setModelsDirty] = useState(false)
  const [modelNotice, setModelNotice] = useState('')
  const [successPopup, setSuccessPopup] = useState<{
    cameraName: string
    zone: string
    streamUrl: string
    modelCount: number
  } | null>(null)
  const probeKeyRef = useRef<string>(crypto.randomUUID())

  const definitions = useModelDefinitions()
  const instances = useModelInstances(siteId)
  const assignments = useAssignments(siteId)

  const activeCamera = savedCamera ?? existing
  const activeCameraId = activeCamera?.id ?? setupId

  const cameraExistingAssignments = useMemo(
    () => (assignments.data ?? []).filter(item => item.cameraId === activeCameraId),
    [assignments.data, activeCameraId],
  )

  useEffect(() => {
    if (modelsDirty || !activeCameraId || !assignments.data) return
    const ids = [
      ...new Set(
        cameraExistingAssignments.map(a =>
          a.instanceId.startsWith(`${siteId}:`) ? a.instanceId.slice(siteId.length + 1) : a.instanceId,
        ),
      ),
    ]
    setSelectedModelIds(ids)
  }, [assignments.data, activeCameraId, cameraExistingAssignments, modelsDirty, siteId])

  const currentProtocol = form.protocol ?? 'rtsps'
  const isRtsps = currentProtocol === 'rtsps'
  const verifySsl = form.verifySsl ?? true
  const builtStreamUrl = useMemo(
    () => buildStreamUrl(currentProtocol, form.host ?? '', form.port, streamPath),
    [currentProtocol, form.host, form.port, streamPath],
  )

  const effectiveExisting = existing ?? savedCamera
  const existingAssetTag = effectiveExisting?.assetTag ?? effectiveExisting?.tags?.find(t => t.startsWith('asset:'))?.slice(6) ?? ''
  const isApi = services.source === 'api'
  const streamOrCredChanged = !effectiveExisting || Boolean(effectiveExisting.setupIncomplete)
    ? true
    : Boolean(
        currentProtocol !== effectiveExisting.protocol
        || (form.host ?? '').trim() !== effectiveExisting.host
        || form.port !== effectiveExisting.port
        || builtStreamUrl !== effectiveExisting.streamUrl
        || Boolean(verifySsl) !== Boolean(effectiveExisting.verifySsl ?? true)
        || (form.caCertificateName ?? '') !== (effectiveExisting.caCertificateName ?? '')
        || (form.width || 1920) !== effectiveExisting.width
        || (form.height || 1080) !== effectiveExisting.height
        || (form.fps || 25) !== effectiveExisting.fps
        || (form.codec || 'h264') !== effectiveExisting.codec
        || username.trim()
        || password,
      )
  const localOnly = services.source === 'local'
  const credentialsRequired = !effectiveExisting?.credentialsRef || Boolean(username.trim()) || Boolean(password)
  const verificationRequired = !isApi || streamOrCredChanged
  const canSaveStep2 = localOnly || Boolean(test?.ok) || (!verificationRequired && (!test || test.ok))

  const dirty = effectiveExisting
    ? Boolean(
        form.name !== effectiveExisting.name
        || (form.assetTag ?? '') !== existingAssetTag
        || form.zone !== effectiveExisting.zone
        || currentProtocol !== effectiveExisting.protocol
        || (form.host ?? '').trim() !== effectiveExisting.host
        || form.port !== effectiveExisting.port
        || builtStreamUrl !== effectiveExisting.streamUrl
        || Boolean(verifySsl) !== Boolean(effectiveExisting.verifySsl ?? true)
        || (form.caCertificateName ?? '') !== (effectiveExisting.caCertificateName ?? '')
        || username.trim()
        || password.trim()
        || modelsDirty,
      )
    : Boolean(
        form.name?.trim()
        || form.assetTag?.trim()
        || form.zone?.trim()
        || form.host?.trim()
        || form.caCertificateName
        || username.trim()
        || password.trim()
        || modelsDirty,
      )

  useEffect(() => { onDirtyChange?.(dirty); return () => onDirtyChange?.(false) }, [dirty, onDirtyChange])

  useEffect(() => {
    try {
      if (!dirty || savedCamera) {
        window.sessionStorage?.removeItem(draftKey)
        return
      }
      // Never persist passwords or private certificate contents in browser storage.
      window.sessionStorage?.setItem(draftKey, JSON.stringify({
        step: step === 3 ? 2 : step,
        setupId,
        streamPath,
        form: {
          name: form.name,
          assetTag: form.assetTag,
          zone: form.zone,
          protocol: currentProtocol,
          host: form.host,
          port: form.port,
          streamUrl: builtStreamUrl,
          verifySsl,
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
  }, [dirty, savedCamera, draftKey, streamPath, form, currentProtocol, builtStreamUrl, verifySsl, username, step, setupId])

  useEffect(() => {
    if (!successPopup) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSuccessPopup(null)
        onCancel()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [successPopup, onCancel])

  useEffect(() => {
    if (!dirty || busy) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty, busy])

  const clearVerification = () => {
    setTest(null)
    probeKeyRef.current = crypto.randomUUID()
    setErrors([])
  }

  const set = <K extends keyof Camera>(key: K, value: Camera[K] | undefined) => {
    setForm(previous => ({ ...previous, [key]: value }))
    clearVerification()
  }

  const protocol = PROTOCOLS.find(item => item.id === currentProtocol)

  const handleProtocolChange = (nextProto: CameraProtocol) => {
    const meta = PROTOCOLS.find(p => p.id === nextProto)
    setForm(prev => ({
      ...prev,
      protocol: nextProto,
      port: meta?.defaultPort ?? prev.port,
      ...(nextProto === 'rtsps' && prev.verifySsl === undefined ? { verifySsl: true } : {}),
    }))
    clearVerification()
  }

  const handleCertUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const lower = file.name.toLowerCase()
    if (!lower.endsWith('.pem') && !lower.endsWith('.crt')) {
      setErrors(['CA / Server Certificate must be a .pem or .crt file.'])
      return
    }
    try {
      const content = await file.text()
      setForm(prev => ({ ...prev, caCertificateName: file.name, caCertificatePem: content }))
      clearVerification()
    } catch {
      setErrors(['Unable to read the selected certificate file.'])
    }
  }

  const validateStep1 = () => {
    const errs: string[] = []
    if (!form.name?.trim()) errs.push('Camera name is required.')
    if (!form.zone?.trim()) errs.push('Zone / Area is required.')
    setErrors(errs)
    return errs.length === 0
  }

  const goStep2 = async () => {
    if (busy || !validateStep1()) return
    setBusy(true)
    onBusyChange?.(true)
    try {
      let baseline = original.current ?? (setupId
        ? (services.cameras.read
            ? await services.cameras.read(siteId, setupId).catch(() => undefined)
            : (await services.cameras.list(siteId)).find(camera => camera.id === setupId))
        : undefined)
      if (setupId && !effectiveExisting && (!baseline || !baseline.setupIncomplete)) {
        baseline = undefined
        setSetupId(undefined)
        clearCameraDraft()
      }
      const cleanAssetTag = form.assetTag?.trim()
      const mergedTags = [
        ...((baseline?.tags ?? form.tags ?? []).filter(tag => !tag.startsWith('asset:'))),
        ...(cleanAssetTag ? [`asset:${cleanAssetTag}`] : []),
      ]
      const saved = await services.cameras.save({
        ...(baseline ?? blank(siteId)),
        id: baseline?.id ?? '',
        siteId,
        name: form.name!.trim(),
        assetTag: cleanAssetTag || undefined,
        tags: mergedTags,
        zone: form.zone!.trim(),
        setupIncomplete: baseline ? baseline.setupIncomplete : true,
        health: baseline?.health ?? { lastSeen: '', fpsActual: 0, bitrateMbps: 0, dropRatePct: 0, uptime24hPct: 0 },
      } as Camera, {
        create: !baseline,
        expected: baseline,
        setupOnly: true,
        etag: baseline?.etag,
      })
      original.current = saved
      setSetupId(saved.id)
      setForm(prev => ({
        ...prev,
        id: saved.id,
        etag: saved.etag,
        revision: saved.revision,
        tags: saved.tags,
        credentialsRef: saved.credentialsRef ?? prev.credentialsRef,
      }))
      setStep(2)
    } catch (reason) {
      setErrors([reason instanceof Error ? reason.message : 'Could not save camera setup.'])
    } finally {
      setBusy(false)
      onBusyChange?.(false)
    }
  }

  const normalizedPayload = (): Partial<Camera> => {
    const cleanAssetTag = form.assetTag?.trim()
    const mergedTags = [
      ...((form.tags ?? []).filter(tag => !tag.startsWith('asset:'))),
      ...(cleanAssetTag ? [`asset:${cleanAssetTag}`] : []),
    ]
    return {
      ...form,
      protocol: currentProtocol,
      host: (form.host ?? '').trim(),
      port: form.port,
      streamUrl: builtStreamUrl,
      assetTag: cleanAssetTag || undefined,
      tags: mergedTags,
      verifySsl: isRtsps ? verifySsl : undefined,
      caCertificateName: isRtsps && verifySsl ? (form.caCertificateName || undefined) : undefined,
      caCertificatePem: isRtsps && verifySsl ? (form.caCertificatePem || undefined) : undefined,
      width: form.width || 1920,
      height: form.height || 1080,
      fps: form.fps || 25,
      codec: form.codec || 'h264',
    }
  }

  const validateStep2Fields = (payload: Partial<Camera>): string[] => {
    const errs = validateCamera(payload)
    if (payload.port === undefined || !Number.isInteger(payload.port) || payload.port < 1 || payload.port > 65535) {
      if (!errs.some(msg => msg.includes('Port'))) errs.push(`${isRtsps ? 'RTSPS' : 'RTSP'} Port must be between 1 and 65535.`)
    }
    if (!streamPath.trim()) errs.push('Stream path is required.')
    if (!localOnly && credentialsRequired) {
      if (!username.trim()) errs.push('Stream username is required.')
      if (!password) errs.push('Stream password is required.')
    }
    return errs
  }

  const runTest = async () => {
    const payload = normalizedPayload()
    const problems = validateStep2Fields(payload)
    if (problems.length) {
      setErrors(problems)
      return
    }
    setBusy(true)
    onBusyChange?.(true)
    setErrors([])
    try {
      const result = await services.cameras.testConnection({
        ...payload,
        id: setupId ?? form.id,
        siteId,
        username: username.trim() || undefined,
        password: password || undefined,
        etag: form.etag ?? original.current?.etag,
        idempotencyKey: probeKeyRef.current,
      })
      setTest(result)
      if (result.cameraId) {
        setSetupId(result.cameraId)
      }
      if (result.cameraId || result.etag || result.revision !== undefined || result.agentId) {
        setForm(prev => ({
          ...prev,
          ...(result.cameraId ? { id: result.cameraId } : {}),
          ...(result.etag ? { etag: result.etag } : {}),
          ...(result.revision !== undefined ? { revision: result.revision } : {}),
          ...(result.agentId ? { agentId: result.agentId } : {}),
        }))
        if (original.current && (!original.current.id || original.current.id === result.cameraId)) {
          original.current = {
            ...original.current,
            ...(result.cameraId ? { id: result.cameraId } : {}),
            ...(result.etag ? { etag: result.etag } : {}),
            ...(result.revision !== undefined ? { revision: result.revision } : {}),
          }
        }
      }
    } catch (reason) {
      setTest({
        ok: false,
        message: reason instanceof Error ? reason.message : 'Connection check failed.',
      })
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
    const problems = validateStep2Fields(payload)
    setErrors(problems)
    if (problems.length) return
    if (!canSaveStep2) {
      setErrors(['Verify the camera connection before saving.'])
      return
    }

    setBusy(true)
    onBusyChange?.(true)
    try {
      const name = payload.name!.trim()
      const id = test?.cameraId ?? setupId
      if (!id) throw new Error('Save camera setup or verify connection first.')
      const baseline = original.current ?? (services.cameras.read
        ? await services.cameras.read(siteId, id).catch(() => undefined)
        : (await services.cameras.list(siteId)).find(camera => camera.id === id))
      if (!baseline || (!effectiveExisting && !baseline.setupIncomplete)) {
        throw new Error('Camera setup changed. Reopen the camera from inventory.')
      }

      const credentialsRef = localOnly ? undefined : isApi
        ? (payload.credentialsRef && !payload.credentialsRef.startsWith('secret:') ? payload.credentialsRef : undefined)
        : (username || password ? `secret:${siteId}:${id || 'pending'}` : payload.credentialsRef)

      const health = payload.health ?? {
        lastSeen: isApi || localOnly ? '' : new Date().toISOString(),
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
          healthMetricsAvailable: localOnly ? false : payload.healthMetricsAvailable,
          status: isApi || localOnly ? (effectiveExisting?.status ?? 'offline') : (effectiveExisting?.status === 'disabled' ? 'disabled' : 'online'),
          lifecycleState: isApi || localOnly ? (effectiveExisting?.lifecycleState ?? 'waiting_activation') : 'active',
          setupIncomplete: false,
          failureReason: undefined,
          health,
        },
        {
          expected: baseline,
          probeId: test?.probeId,
          etag: test?.etag ?? form.etag ?? baseline.etag,
        },
      )
      original.current = updatedCamera
      setSavedCamera(updatedCamera)
      setSetupId(updatedCamera.id)
      setForm(prev => ({
        ...prev,
        ...updatedCamera,
      }))
      notify('success', isApi ? `Camera ${updatedCamera.name} saved.` : `Camera ${updatedCamera.name} saved in this browser.`)
      clearCameraDraft()
      if (inlineModelStep) {
        setModelNotice('')
        setStep(3)
      } else {
        onSaved(updatedCamera)
      }
    } catch (reason) {
      setErrors([reason instanceof Error ? reason.message : 'Unable to save camera configuration.'])
    } finally {
      setBusy(false)
      onBusyChange?.(false)
    }
  }

  const saveModelSelection = async () => {
    const targetCamera = savedCamera ?? existing
    if (busy || !targetCamera) return
    setBusy(true)
    onBusyChange?.(true)
    setErrors([])
    setModelNotice('')
    try {
      const defs = definitions.data ?? []
      if (isApi) {
        const msg = `Selected ${selectedModelIds.length} model(s) in preview for ${targetCamera.name}. (RTSP backend stores camera stream configuration only.)`
        setModelNotice(msg)
        setModelsDirty(false)
        clearCameraDraft()
        setSuccessPopup({
          cameraName: targetCamera.name,
          zone: targetCamera.zone,
          streamUrl: targetCamera.streamUrl || builtStreamUrl,
          modelCount: selectedModelIds.length,
        })
        return
      }

      const instList = await services.models.listInstances(siteId)
      const nextAssignments: CameraAssignment[] = []
      for (const modelId of selectedModelIds) {
        const def = defs.find(item => item.id === modelId)
        if (!def) continue
        let instance = instList.find(item => item.modelId === def.id)
        if (!instance) {
          instance = await services.models.saveInstance({ ...createInstance(def, siteId), enabled: true })
          instList.push(instance)
        }
        nextAssignments.push({
          cameraId: targetCamera.id,
          instanceId: instance.id,
          moduleId: primaryModuleOf(def),
          enabledClasses: def.classes.filter(c => c.enabled).map(c => c.id),
          thresholdOverrides: {},
        })
      }
      await services.cameras.replaceCameraAssignments(siteId, targetCamera.id, cameraExistingAssignments, nextAssignments)
      assignments.reload()
      instances.reload()
      setModelsDirty(false)
      clearCameraDraft()
      const msg = `${selectedModelIds.length} model(s) assigned to ${targetCamera.name}.`
      setModelNotice(msg)
      setSuccessPopup({
        cameraName: targetCamera.name,
        zone: targetCamera.zone,
        streamUrl: targetCamera.streamUrl || builtStreamUrl,
        modelCount: selectedModelIds.length,
      })
    } catch (reason) {
      setErrors([reason instanceof Error ? reason.message : 'Unable to save model assignments.'])
    } finally {
      setBusy(false)
      onBusyChange?.(false)
    }
  }

  const toggleModel = (modelId: string) => {
    setModelNotice('')
    setModelsDirty(true)
    setSelectedModelIds(prev => (prev.includes(modelId) ? prev.filter(id => id !== modelId) : [...prev, modelId]))
  }

  const zoneOptions = useMemo(() => {
    const currentZone = form.zone?.trim()
    if (currentZone && !STANDARD_ZONES.some(z => z.toLowerCase() === currentZone.toLowerCase())) {
      return [currentZone, ...STANDARD_ZONES]
    }
    return STANDARD_ZONES
  }, [form.zone])

  const groupedModels = useMemo(() => {
    const defs = definitions.data ?? []
    const q = modelSearch.trim().toLowerCase()
    const visible = defs.filter(def => {
      if (def.status === 'absent' && !selectedModelIds.includes(def.id)) return false
      if (!q) return true
      const text = `${def.name} ${def.id} ${def.classes.map(c => c.label).join(' ')}`.toLowerCase()
      return text.includes(q)
    })
    const groups = RESOLVED_MODULES.map(mod => ({
      id: mod.id,
      name: mod.name,
      models: visible.filter(def => primaryModuleOf(def) === mod.id),
    })).filter(g => g.models.length > 0)
    const standalone = visible.filter(def => !primaryModuleOf(def))
    if (standalone.length > 0) {
      groups.push({ id: 'standalone', name: 'Standalone models', models: standalone })
    }
    return groups
  }, [definitions.data, modelSearch, selectedModelIds])

  const step1Ready = Boolean(form.name?.trim() && form.zone?.trim())
  const streamValid = validateCamera(normalizedPayload()).length === 0 && Boolean(streamPath.trim()) && Boolean(form.port)
  const credsReady = !credentialsRequired || (Boolean(username.trim()) && Boolean(password))
  const probeVerified = Boolean(test?.ok) || (!verificationRequired && !test)
  const step3Unlocked = inlineModelStep && Boolean(activeCamera && !activeCamera.setupIncomplete)
  const protocolSelectOptions = STREAM_PROTOCOL_OPTIONS.some(item => item.id === currentProtocol)
    ? STREAM_PROTOCOL_OPTIONS
    : [...STREAM_PROTOCOL_OPTIONS, ...PROTOCOLS.filter(item => item.id === currentProtocol)]

  return (
    <div className={showSummary ? 'cr-camera-split' : ''}>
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
              <small>Identity &amp; location</small>
            </span>
          </button>

          <span className="cr-step-divider" aria-hidden="true" />

          <button
            type="button"
            className={`cr-step-item ${step === 2 ? 'active' : step > 2 ? 'done' : ''}`}
            disabled={!step1Ready || busy}
            onClick={() => {
              if (step === 3) {
                setErrors([])
                setStep(2)
              } else {
                void goStep2()
              }
            }}
          >
            <span className="cr-step-num">
              {step > 2 ? <CheckCircle2 size={14} aria-hidden="true" /> : '2'}
            </span>
            <span className="cr-step-text">
              <strong>Camera configuration</strong>
              <small>Stream, network &amp; SSL</small>
            </span>
          </button>

          <span className="cr-step-divider" aria-hidden="true" />

          <button
            type="button"
            className={`cr-step-item ${step === 3 ? 'active' : ''}`}
            disabled={!step3Unlocked || busy}
            onClick={() => {
              if (step3Unlocked) {
                setErrors([])
                setStep(3)
              }
            }}
          >
            <span className="cr-step-num">3</span>
            <span className="cr-step-text">
              <strong>Model selection</strong>
              <small>Assign AI models</small>
            </span>
          </button>
        </nav>

        {step === 1 && (
          <fieldset disabled={busy} className="cr-step-card">
            <div className="cr-step-card-head">
              <div className="cr-step-card-title">
                <CameraIcon size={15} aria-hidden="true" />
                <h2>Step 1 · Camera Setup</h2>
              </div>
              <span className="cr-step-badge">Identity &amp; Location</span>
            </div>

            <div className="cr-step-card-body">
              <div className="field-grid cr-step1-grid">
                <label className="cr-field">
                  <span>Camera Name <em className="cr-req" aria-hidden="true">*</em></span>
                  <input
                    value={form.name ?? ''}
                    onChange={event => set('name', event.target.value)}
                    placeholder="e.g. Gate 2 Inbound"
                    autoFocus
                  />
                  <small className="cr-field-hint">Used on live wall, health monitor, and alerts.</small>
                </label>

                <label className="cr-field">
                  <span>Zone / Area <em className="cr-req" aria-hidden="true">*</em></span>
                  <select
                    value={form.zone ?? ''}
                    onChange={event => set('zone', event.target.value)}
                  >
                    <option value="">Select zone area</option>
                    {zoneOptions.map(zone => (
                      <option key={zone} value={zone}>{zone}</option>
                    ))}
                  </select>
                  <small className="cr-field-hint">Plant operating area where the camera is mounted.</small>
                </label>

                <label className="cr-field wide">
                  <span>Asset Tag / Camera Code</span>
                  <input
                    className="num"
                    value={form.assetTag ?? ''}
                    onChange={event => set('assetTag', event.target.value)}
                    placeholder="e.g. CAM-CHK-01"
                  />
                  <small className="cr-field-hint">Optional hardware code for plant inventory (e.g., CAM-CHK-01).</small>
                </label>
              </div>
            </div>
          </fieldset>
        )}

        {step === 2 && (
          <fieldset disabled={busy} className="cr-step-card">
            <div className="cr-step-card-head">
              <div className="cr-step-card-title">
                <Network size={15} aria-hidden="true" />
                <h2>Step 2 · Camera Configuration</h2>
              </div>
              <span className="cr-step-badge">Stream, Network &amp; Security</span>
            </div>

            <div className="cr-step-card-body">
              <div className="cr-form-section">
                <span className="cr-section-label">Stream &amp; network</span>
                <div className="field-grid cr-step2-grid">
                  <label className="cr-field cr-col-2">
                    <span>Stream Protocol <em className="cr-req" aria-hidden="true">*</em></span>
                    <select
                      value={currentProtocol}
                      onChange={event => handleProtocolChange(event.target.value as CameraProtocol)}
                    >
                      {protocolSelectOptions.map(item => (
                        <option key={item.id} value={item.id}>{item.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="cr-field cr-col-3">
                    <span>IP Address / Hostname <em className="cr-req" aria-hidden="true">*</em></span>
                    <input
                      className="num"
                      value={form.host ?? ''}
                      onChange={event => set('host', event.target.value)}
                      placeholder="10.134.2.10"
                    />
                  </label>
                  <label className="cr-field cr-col-1">
                    <span>{isRtsps ? 'RTSPS Port' : 'RTSP Port'} <em className="cr-req" aria-hidden="true">*</em></span>
                    <input
                      className="num"
                      type="number"
                      min={1}
                      max={65535}
                      value={form.port ?? ''}
                      onChange={event => set('port', event.target.value === '' ? undefined : Number(event.target.value))}
                    />
                  </label>
                  <label className="cr-field wide">
                    <span>Stream Path <em className="cr-req" aria-hidden="true">*</em></span>
                    <input
                      className="num"
                      value={streamPath}
                      onChange={event => {
                        setStreamPath(event.target.value)
                        clearVerification()
                      }}
                      placeholder="/stream1 or /Streaming/Channels/101"
                    />
                    <small className="cr-field-hint">
                      Example: <code>/stream1</code> or <code>/Streaming/Channels/101</code>
                    </small>
                  </label>
                </div>
              </div>

              {!localOnly && <div className="cr-form-section">
                <span className="cr-section-label">
                  <Lock size={12} aria-hidden="true" />
                  <span>Stream credentials</span>
                </span>
                <div className="field-grid cr-step2-grid">
                  <label className="cr-field cr-col-3">
                    <span>Stream Username <em className="cr-req" aria-hidden="true">*</em></span>
                    <input
                      autoComplete="off"
                      placeholder="Camera stream username"
                      value={username}
                      onChange={event => { clearVerification(); setUsername(event.target.value) }}
                    />
                  </label>
                  <label className="cr-field cr-col-3">
                    <span>Stream Password <em className="cr-req" aria-hidden="true">*</em></span>
                    <div className="cr-password-wrap">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="Camera stream password"
                        value={password}
                        onChange={event => { clearVerification(); setPassword(event.target.value) }}
                      />
                      <button
                        type="button"
                        className="cr-eye-btn"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showPassword}
                        onClick={() => setShowPassword(prev => !prev)}
                      >
                        {showPassword ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                      </button>
                    </div>
                  </label>
                </div>
              </div>}

              {isRtsps && (
                <div className="cr-form-section">
                  <span className="cr-section-label">
                    <ShieldCheck size={12} aria-hidden="true" />
                    <span>TLS / SSL Security</span>
                  </span>
                  <div className="cr-tls-box">
                    <div className="cr-toggle-row">
                      <div className="cr-toggle-copy">
                        <span id="cr-verify-ssl-label">Verify SSL Certificate <em className="cr-req" aria-hidden="true">*</em></span>
                        <small className="cr-field-hint">Validate the camera&apos;s TLS certificate when establishing an RTSPS session.</small>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={verifySsl}
                        aria-labelledby="cr-verify-ssl-label"
                        className={`cr-switch ${verifySsl ? 'on' : ''}`}
                        onClick={() => set('verifySsl', !verifySsl)}
                      >
                        <span className="cr-switch-thumb" aria-hidden="true" />
                        <span className="cr-switch-text">{verifySsl ? 'ON' : 'OFF'}</span>
                      </button>
                    </div>

                    {verifySsl && (
                      <div className="cr-cert-field">
                        <label htmlFor="cr-ca-cert" className="cr-cert-label">
                          <span>CA / Server Certificate</span>
                          <small className="cr-field-hint">Accepts .pem or .crt files.</small>
                        </label>
                        <div className="cr-cert-controls">
                          <label className="cr-upload-btn" htmlFor="cr-ca-cert">
                            <Upload size={14} aria-hidden="true" />
                            <span>{form.caCertificateName ? 'Replace certificate' : 'Upload .pem / .crt'}</span>
                          </label>
                          <input
                            id="cr-ca-cert"
                            type="file"
                            accept=".pem,.crt"
                            className="cr-file-hidden"
                            onChange={event => void handleCertUpload(event)}
                          />
                          {form.caCertificateName ? (
                            <span className="cr-cert-pill">
                              <FileKey2 size={13} aria-hidden="true" />
                              <span className="num">{form.caCertificateName}</span>
                              <button
                                type="button"
                                aria-label="Remove certificate"
                                onClick={() => {
                                  setForm(prev => ({ ...prev, caCertificateName: '', caCertificatePem: '' }))
                                  clearVerification()
                                }}
                              >
                                <X size={13} aria-hidden="true" />
                              </button>
                            </span>
                          ) : (
                            <span className="cr-verify-hint">Optional custom CA or self-signed server certificate.</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className={`cr-verify-row ${test ? (test.ok ? 'is-ok' : 'is-fail') : ''}`}>
                <button type="button" className="btn ghost" disabled={busy || localOnly} onClick={() => void runTest()}>
                  <Wifi size={14} aria-hidden="true" />
                  <span>Verify Connection</span>
                </button>
                {test ? (
                  <div role="status" className="cr-verify-status">
                    <span className={test.ok ? 'cr-test-ok' : 'cr-test-fail'}>
                      {test.message}
                    </span>
                    {test.ok && (test.width || test.fps || test.latencyMs) && (
                      <span className="cr-probe-meta num">
                        {[
                          test.width && test.height ? `${test.width}×${test.height}` : null,
                          test.fps ? `${test.fps} fps` : null,
                          test.codec ? test.codec.toUpperCase() : null,
                          test.latencyMs ? `${test.latencyMs} ms` : null,
                        ].filter(Boolean).join(' · ')}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="cr-verify-hint">
                    {localOnly ? 'Configuration can be saved offline. Connect the camera API to verify the stream.' : verificationRequired
                      ? 'Verify stream connectivity before continuing to model selection.'
                      : 'Existing stream verified; re-verify only if stream or credentials changed.'}
                  </span>
                )}
              </div>
            </div>
          </fieldset>
        )}

        {step === 3 && activeCamera && (
          <fieldset disabled={busy} className="cr-step-card">
            <div className="cr-step-card-head">
              <div className="cr-step-card-title">
                <Cpu size={15} aria-hidden="true" />
                <h2>Step 3 · Model selection</h2>
              </div>
              <span className="cr-step-badge num">{selectedModelIds.length} selected</span>
            </div>

            <div className="cr-step-card-body">
              <div className="cr-model-toolbar">
                <input
                  type="search"
                  className="cr-model-search"
                  aria-label="Filter models"
                  placeholder="Search models or detection classes..."
                  value={modelSearch}
                  onChange={event => setModelSearch(event.target.value)}
                />
                <span className="cr-verify-hint">
                  Assign AI models directly to <strong>{activeCamera.name}</strong> ({activeCamera.zone}).
                </span>
              </div>

              {modelNotice && (
                <p role="status" className="cr-model-notice">
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span>{modelNotice}</span>
                </p>
              )}

              {definitions.loading && !definitions.data ? (
                <p role="status" className="cr-verify-hint">Loading AI models…</p>
              ) : groupedModels.length === 0 ? (
                <p className="cr-verify-hint">No matching models found.</p>
              ) : (
                <div className="cr-model-groups">
                  {groupedModels.map(group => (
                    <section key={group.id} className="cr-model-group" aria-label={group.name}>
                      <header className="cr-model-group-head">
                        <strong>{group.name}</strong>
                        <span className="num">{group.models.length}</span>
                      </header>
                      <div className="cr-model-grid">
                        {group.models.map(def => {
                          const checked = selectedModelIds.includes(def.id)
                          const compat = cameraCompatibility(activeCamera, def)
                          const disabled = !compat.ok && !checked
                          return (
                            <label
                              key={def.id}
                              className={`cr-model-option ${checked ? 'on' : ''} ${disabled ? 'disabled' : ''}`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={disabled}
                                onChange={() => toggleModel(def.id)}
                              />
                              <div className="cr-model-option-body">
                                <div className="cr-model-option-top">
                                  <strong>{def.name}</strong>
                                  <Tag kind={compat.ok ? (checked ? 'ready' : 'neutral') : 'blocked'}>
                                    {checked ? 'Selected' : compat.ok ? 'Compatible' : 'Incompatible'}
                                  </Tag>
                                </div>
                                {def.classes.length > 0 && (
                                  <div className="cr-model-classes">
                                    {def.classes.slice(0, 4).map(c => (
                                      <span key={c.id} className="cr-model-class-chip">{c.label}</span>
                                    ))}
                                    {def.classes.length > 4 && (
                                      <span className="cr-model-class-chip">+{def.classes.length - 4}</span>
                                    )}
                                  </div>
                                )}
                                {!compat.ok && (
                                  <small className="cr-model-reason">{compat.reasons.join(', ')}</small>
                                )}
                              </div>
                            </label>
                          )
                        })}
                      </div>
                    </section>
                  ))}
                </div>
              )}
            </div>
          </fieldset>
        )}

        {errors.length > 0 && (
          <div role="alert" className="cr-form-errors">
            <AlertCircle size={15} aria-hidden="true" />
            <ul>
              {errors.map(message => <li key={message}>{message}</li>)}
            </ul>
          </div>
        )}

        <div className="cr-step-footer">
          {step === 3 ? (
            <>
              <button
                type="button"
                className="btn ghost"
                disabled={busy}
                onClick={() => {
                  setErrors([])
                  setStep(2)
                }}
              >
                Back
              </button>
              <button
                key="save-models"
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => void saveModelSelection()}
              >
                <span>{busy ? 'Saving models…' : 'Save model & done'}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn ghost"
                disabled={busy}
                onClick={() => {
                  if (!dirty || window.confirm('Discard camera changes?')) {
                    clearCameraDraft()
                    onCancel()
                  }
                }}
              >
                Cancel
              </button>
              <div className="cr-step-footer-right">
                {step === 2 && (
                  <button
                    type="button"
                    className="btn ghost"
                    disabled={busy}
                    onClick={() => {
                      setErrors([])
                      setStep(1)
                    }}
                  >
                    Back
                  </button>
                )}
                {step === 1 ? (
                  <button key="next" type="button" className="btn" disabled={busy || !step1Ready} onClick={goStep2}>
                    <span>Save setup and continue</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                ) : (
                  <button key="save" type="submit" className="btn" disabled={busy || !canSaveStep2}>
                    <span>{inlineModelStep ? 'Save configuration & select models' : 'Save configuration'}</span>
                    {inlineModelStep && <ArrowRight size={14} aria-hidden="true" />}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </form>

      {showSummary && (
        <aside className="cr-camera-summary" aria-label="Camera configuration summary">
          <Panel title="Configuration summary" hint={activeCamera ? (localOnly ? 'Saved configuration' : 'Active stream') : 'New stream'}>
            <dl className="cr-summary-list">
              <div>
                <dt>Plant</dt>
                <dd>{plantName || siteId}</dd>
              </div>
              <div>
                <dt>Camera Name</dt>
                <dd>{form.name?.trim() || <span className="muted">Not set</span>}</dd>
              </div>
              <div>
                <dt>Asset Tag</dt>
                <dd className="num">{form.assetTag?.trim() || <span className="muted">Optional</span>}</dd>
              </div>
              <div>
                <dt>Zone / Area</dt>
                <dd>{form.zone?.trim() || <span className="muted">Not set</span>}</dd>
              </div>
              <div>
                <dt>Stream Protocol</dt>
                <dd className="num">{protocol?.label ?? 'RTSPS'}</dd>
              </div>
              <div>
                <dt>Host &amp; Port</dt>
                <dd className="num">
                  {form.host?.trim()
                    ? `${form.host.trim()}:${form.port ?? (isRtsps ? 322 : 554)}`
                    : <span className="muted">Not set</span>}
                </dd>
              </div>
              <div className="cr-summary-stack">
                <dt>Stream URL</dt>
                <dd className="num cr-summary-uri">{builtStreamUrl || '—'}</dd>
              </div>
              <div>
                <dt>Stream Credentials</dt>
                <dd>
                  {username.trim() || password
                    ? `${username.trim() || 'User'} · ${password ? '••••••••' : 'No password'}`
                    : effectiveExisting?.credentialsRef
                      ? 'Saved credentials'
                      : <span className="muted">Required</span>}
                </dd>
              </div>
              {isRtsps && (
                <div>
                  <dt>Verify SSL Certificate</dt>
                  <dd>
                    <Tag kind={verifySsl ? 'ready' : 'neutral'}>
                      {verifySsl ? (form.caCertificateName ? `ON (${form.caCertificateName})` : 'ON') : 'OFF'}
                    </Tag>
                  </dd>
                </div>
              )}
              <div>
                <dt>Probe status</dt>
                <dd>
                  <Tag kind={test ? (test.ok ? 'ready' : 'blocked') : 'neutral'}>
                    {test ? (test.ok ? 'Verified' : 'Failed') : 'Pending'}
                  </Tag>
                </dd>
              </div>
              <div>
                <dt>AI models</dt>
                <dd className="num">{selectedModelIds.length} selected</dd>
              </div>
            </dl>
          </Panel>

          <Panel title="Readiness checklist" hint="3-step onboarding">
            <ul className="cr-readiness-list">
              <li className={step1Ready ? 'done' : ''}>
                {step1Ready ? <CheckCircle2 size={15} aria-hidden="true" /> : <Circle size={15} aria-hidden="true" />}
                <span>Camera name &amp; zone / area</span>
              </li>
              <li className={streamValid ? 'done' : ''}>
                {streamValid ? <CheckCircle2 size={15} aria-hidden="true" /> : <Circle size={15} aria-hidden="true" />}
                <span>Host, port &amp; stream path</span>
              </li>
              <li className={credsReady ? 'done' : ''}>
                {credsReady ? <CheckCircle2 size={15} aria-hidden="true" /> : <Circle size={15} aria-hidden="true" />}
                <span>Stream username &amp; password</span>
              </li>
              <li className={probeVerified ? 'done' : ''}>
                {probeVerified ? <CheckCircle2 size={15} aria-hidden="true" /> : <Circle size={15} aria-hidden="true" />}
                <span>Connection probe verified</span>
              </li>
              <li className={selectedModelIds.length > 0 ? 'done' : ''}>
                {selectedModelIds.length > 0 ? <CheckCircle2 size={15} aria-hidden="true" /> : <Circle size={15} aria-hidden="true" />}
                <span>AI models selected</span>
              </li>
            </ul>
          </Panel>
        </aside>
      )}

      {successPopup && (
        <div
          className="cr-success-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cr-success-title"
          onClick={() => {
            setSuccessPopup(null)
            onCancel()
          }}
        >
          <div className="cr-success-popup" onClick={event => event.stopPropagation()}>
            <div className="cr-success-icon" aria-hidden="true">
              <CheckCircle2 size={28} />
            </div>
            <h2 id="cr-success-title">Camera configured successfully</h2>
            <p className="cr-success-copy">
              <strong>{successPopup.cameraName}</strong> ({successPopup.zone}) is saved with{' '}
              <strong className="num">{successPopup.modelCount}</strong> AI model{successPopup.modelCount === 1 ? '' : 's'}.
            </p>
            {successPopup.streamUrl && (
              <code className="cr-success-uri num">{successPopup.streamUrl}</code>
            )}
            <div className="cr-success-actions">
              <button
                type="button"
                className="btn ghost"
                onClick={() => setSuccessPopup(null)}
              >
                Stay here
              </button>
              <button
                type="button"
                className="btn"
                autoFocus
                onClick={() => {
                  setSuccessPopup(null)
                  onCancel()
                }}
              >
                Go to Cameras
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
