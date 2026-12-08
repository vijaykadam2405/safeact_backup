import { useEffect, useMemo, useRef, useState } from 'react'
import { FileSpreadsheet, Play, Server, Upload, X } from 'lucide-react'
import type { Camera } from '@/domain/camera'
import {
  parseCameraCsv,
  SITE_AGENTS,
} from '@/domain/provisioning'
import { loadProfiles, loadZoneRules, startProvisioningJob } from './provisioningEngine'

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
  const [csvText, setCsvText] = useState('')
  const [fileName, setFileName] = useState('')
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

  const draftList = preview.valid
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
    setFileName(file.name)
    setError('')
  }

  const startPipeline = async () => {
    if (draftList.length === 0) {
      setError('Upload a valid CSV file before importing cameras.')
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
            <h2 id="cr-bulk-title">Upload Camera File</h2>
            <p>Upload a CSV inventory file to validate and onboard cameras.</p>
          </div>
          <button type="button" className="cr-icon-btn" disabled={busy} onClick={onClose} aria-label="Close upload file dialog">
            <X size={16} />
          </button>
        </header>

        <div className="cr-editor-body cr-bulk-body">
          <div className="cr-bulk-section">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              hidden
              onChange={e => {
                void handleFile(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <div className="cr-upload-drop">
              <div className="cr-upload-drop-info">
                <FileSpreadsheet size={20} aria-hidden="true" />
                <div>
                  <strong>{fileName || 'Select a CSV camera inventory file'}</strong>
                  <small>Columns: id, name, zone, protocol, host, port, streamUrl</small>
                </div>
              </div>
              <div className="cr-bulk-actions">
                <button type="button" className="btn ghost" onClick={() => fileRef.current?.click()}>
                  <Upload size={14} aria-hidden="true" /> {fileName ? 'Choose another file' : 'Upload File'}
                </button>
                {fileName && (
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => {
                      setFileName('')
                      setCsvText('')
                      setError('')
                    }}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {fileName && (
              <div className="cr-dryrun-bar">
                <span className="cr-dry-ok"><strong>{preview.valid.length}</strong> Validated</span>
                <span className={preview.duplicates.length ? 'cr-dry-warn' : ''}><strong>{preview.duplicates.length}</strong> Duplicates</span>
                <span className={preview.invalid.length ? 'cr-dry-crit' : ''}><strong>{preview.invalid.length}</strong> Invalid</span>
              </div>
            )}
          </div>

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
            <span>{busy ? 'Uploading…' : `Import Cameras (${draftList.length})`}</span>
          </button>
        </footer>
      </div>
    </dialog>
  )
}
