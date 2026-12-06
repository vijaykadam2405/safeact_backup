import { useEffect, useMemo, useRef, useState } from 'react'
import { FileSpreadsheet, Play, Radar, Server, Upload, X } from 'lucide-react'
import type { Camera, CameraProtocol } from '@/domain/camera'
import {
  parseCameraCsv,
  scanSubnetCameras,
  SITE_AGENTS,
} from '@/domain/provisioning'
import { loadProfiles, loadZoneRules, startProvisioningJob } from './provisioningEngine'

const CSV_PLACEHOLDER = `id,name,zone,protocol,host,port,streamUrl
C-101,Gate 2 Inbound,Gate,rtsp,10.134.2.10,554,rtsp://10.134.2.10:554/stream1
C-102,Casting Bay North,Production,rtsp,10.134.3.11,554,rtsp://10.134.3.11:554/stream1`

export function BulkOnboardingModal({
  siteId,
  existingCameras,
  onClose,
  onStarted,
}: {
  siteId: string
  existingCameras: Camera[]
  onClose: () => void
  onStarted: () => void
}) {
  const [mode, setMode] = useState<'csv' | 'scan'>('csv')
  const [csvText, setCsvText] = useState('')
  const [subnet, setSubnet] = useState('10.134.60.0/24')
  const [scanZone, setScanZone] = useState('Warehouse')
  const [scanProtocol, setScanProtocol] = useState<CameraProtocol>('rtsp')
  const [scanCount, setScanCount] = useState(24)
  const [scannedDrafts, setScannedDrafts] = useState<Camera[]>([])
  const [scheduleMode, setScheduleMode] = useState<'immediate' | 'off-hours'>('immediate')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal?.()
  }, [])

  const preview = useMemo(
    () => parseCameraCsv(csvText, siteId, existingCameras),
    [csvText, siteId, existingCameras],
  )

  const draftList = mode === 'csv' ? preview.valid : scannedDrafts
  const draftZones = useMemo(() => {
    const counts = new Map<string, number>()
    for (const c of draftList) counts.set(c.zone, (counts.get(c.zone) ?? 0) + 1)
    return [...counts.entries()]
  }, [draftList])

  const profiles = useMemo(() => loadProfiles(siteId), [siteId])
  const zoneRules = useMemo(
    () => loadZoneRules(siteId, draftZones.map(([z]) => z)),
    [siteId, draftZones],
  )

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    const text = await file.text()
    setCsvText(text)
    setError('')
  }

  const runScan = () => {
    const found = scanSubnetCameras(subnet, scanZone, scanProtocol, scanCount, siteId, existingCameras)
    setScannedDrafts(found)
    setError(found.length === 0 ? 'All addresses in this subnet range are already registered.' : '')
  }

  const startPipeline = async () => {
    if (draftList.length === 0) {
      setError('Upload a valid CSV inventory or discover streams before starting provisioning.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await startProvisioningJob(siteId, draftList, { scheduleMode })
      onStarted()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start provisioning workflow.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="cr-editor-dialog cr-bulk-dialog"
      aria-labelledby="cr-bulk-title"
      onClose={() => !busy && onClose()}
      onClick={e => {
        if (e.target === e.currentTarget && !busy) onClose()
      }}
    >
      <div className="cr-editor-shell">
        <header className="cr-editor-head">
          <div>
            <h2 id="cr-bulk-title">Batch Camera Provisioning</h2>
            <p>Import plant camera inventory or scan network subnets for automated zone configuration and activation.</p>
          </div>
          <button type="button" className="cr-icon-btn" disabled={busy} onClick={onClose} aria-label="Close batch provisioning">
            <X size={16} />
          </button>
        </header>

        <div className="cr-editor-body cr-bulk-body">
          <div className="cr-segmented" role="tablist" aria-label="Provisioning source">
            <button type="button" role="tab" aria-selected={mode === 'csv'} className={mode === 'csv' ? 'on' : ''} onClick={() => setMode('csv')}>
              <FileSpreadsheet size={14} aria-hidden="true" />
              <span>CSV Import</span>
            </button>
            <button type="button" role="tab" aria-selected={mode === 'scan'} className={mode === 'scan' ? 'on' : ''} onClick={() => setMode('scan')}>
              <Radar size={14} aria-hidden="true" />
              <span>Network Discovery</span>
            </button>
          </div>

          {mode === 'csv' ? (
            <div className="cr-bulk-section">
              <div className="cr-bulk-actions">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,text/csv"
                  hidden
                  onChange={e => void handleFile(e.target.files?.[0])}
                />
                <button type="button" className="btn ghost" onClick={() => fileRef.current?.click()}>
                  <Upload size={14} aria-hidden="true" /> Upload CSV
                </button>
              </div>

              <textarea
                aria-label="Camera inventory CSV"
                className="cr-csv-input num"
                rows={6}
                placeholder={CSV_PLACEHOLDER}
                value={csvText}
                onChange={e => setCsvText(e.target.value)}
                spellCheck={false}
              />

              <div className="cr-dryrun-bar">
                <span className="cr-dry-ok"><strong>{preview.valid.length}</strong> Validated</span>
                <span className={preview.duplicates.length ? 'cr-dry-warn' : ''}><strong>{preview.duplicates.length}</strong> Duplicates</span>
                <span className={preview.invalid.length ? 'cr-dry-crit' : ''}><strong>{preview.invalid.length}</strong> Invalid</span>
              </div>
            </div>
          ) : (
            <div className="cr-bulk-section">
              <div className="field-grid">
                <label>
                  Subnet / CIDR Range
                  <input value={subnet} onChange={e => setSubnet(e.target.value)} placeholder="10.134.60.0/24" />
                </label>
                <label>
                  Target Plant Zone
                  <input value={scanZone} onChange={e => setScanZone(e.target.value)} placeholder="Gate, Production, Yard, Warehouse" />
                </label>
                <label>
                  Protocol
                  <select value={scanProtocol} onChange={e => setScanProtocol(e.target.value as CameraProtocol)}>
                    <option value="rtsp">RTSP</option>
                    <option value="onvif">ONVIF</option>
                    <option value="http-mjpeg">HTTP MJPEG</option>
                  </select>
                </label>
                <label>
                  Host Range Limit
                  <input type="number" min={1} max={240} value={scanCount} onChange={e => setScanCount(Math.min(240, Math.max(1, Number(e.target.value) || 1)))} />
                </label>
              </div>
              <div className="cr-bulk-actions">
                <button type="button" className="btn" onClick={runScan}>
                  <Radar size={14} aria-hidden="true" /> Discover Streams
                </button>
                {scannedDrafts.length > 0 && (
                  <span className="note">{scannedDrafts.length} streams staged for {scanZone}.</span>
                )}
              </div>
            </div>
          )}

          {draftZones.length > 0 && (
            <div className="cr-zone-preview">
              <h3>Location Allocation ({draftList.length} cameras)</h3>
              <div className="cr-zone-preview-grid">
                {draftZones.map(([zone, count]) => {
                  const rule = zoneRules.find(r => r.zone.toLowerCase() === zone.toLowerCase())
                  const profile = profiles.find(p => p.id === rule?.profileId)
                  const agent = SITE_AGENTS.find(a => a.id === rule?.agentId)
                  return (
                    <div key={zone} className="cr-zone-mini">
                      <strong>{zone} · <span className="num">{count}</span></strong>
                      <span>{profile?.name ?? 'Default Profile'}</span>
                      <small><Server size={11} aria-hidden="true" /> {agent?.name ?? 'Central Server'}</small>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          <div className="cr-bulk-footer-opts">
            <label>
              Deployment Schedule
              <select value={scheduleMode} onChange={e => setScheduleMode(e.target.value as 'immediate' | 'off-hours')}>
                <option value="immediate">Immediate (Staged pilot &amp; adaptive rollout)</option>
                <option value="off-hours">Scheduled Maintenance Window (22:00 – 05:00)</option>
              </select>
            </label>
          </div>

          {error && <p role="alert" className="field-error">{error}</p>}
        </div>

        <footer className="cr-modal-footer">
          <button type="button" className="btn ghost" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy || draftList.length === 0}
            onClick={() => void startPipeline()}
          >
            <Play size={14} aria-hidden="true" />
            <span>{busy ? 'Starting…' : `Start Provisioning (${draftList.length})`}</span>
          </button>
        </footer>
      </div>
    </dialog>
  )
}
