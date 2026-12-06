import { useEffect, useState } from 'react'
import { Image, Paperclip } from 'lucide-react'
import { useAsync } from '@/hooks/useAsync'
import { getPpeCapture, PPE_EVIDENCE_TYPES, savePpeCapture } from './evidence'

export function PpeCapture({ siteId, caseId, editable, onSaved }: {
  siteId: string
  caseId: string
  editable: boolean
  onSaved: () => void
}) {
  const capture = useAsync(() => getPpeCapture(siteId, caseId), [siteId, caseId])
  const [preview, setPreview] = useState<{ file: File; url: string }>()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [previewError, setPreviewError] = useState(false)
  const file = capture.data?.file
  const url = preview?.file === file ? preview?.url : undefined

  useEffect(() => {
    setPreviewError(false)
    if (!file) { setPreview(undefined); return }
    const next = URL.createObjectURL(file)
    setPreview({ file, url: next })
    return () => URL.revokeObjectURL(next)
  }, [file])

  const attach = async (next: File) => {
    if (!editable || busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await savePpeCapture(siteId, caseId, next)
      capture.reload()
      onSaved()
      setNotice('Capture saved.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save the capture.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="ppe-capture" aria-label="Incident photo or video">
    <header>
      <h3>Incident evidence</h3>
      {editable && <label className="ppe-file-picker">
        <input className="ppe-sr-only" type="file" accept={PPE_EVIDENCE_TYPES} disabled={busy || capture.loading} onChange={event => {
          const next = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (next) void attach(next)
        }} />
        <span><Paperclip size={15} aria-hidden="true" />{busy ? 'Saving…' : file ? 'Replace capture' : 'Attach photo or clip'}</span>
      </label>}
    </header>
    {capture.loading && !file && <p role="status">Loading capture…</p>}
    {!capture.loading && !capture.error && !file && <div className="ppe-capture-empty"><Image size={22} aria-hidden="true" /><span>No camera capture attached to this incident.</span></div>}
    {file && url && <figure>
      {previewError ? <p role="status">This browser could not preview the attached file.</p> : file.type.startsWith('video/') ? (
        <video key={url} src={url} aria-label="Attached incident clip" controls playsInline preload="metadata" onError={() => setPreviewError(true)} />
      ) : <img key={url} src={url} alt="Attached incident photo" onError={() => setPreviewError(true)} />}
      <figcaption><a href={url} download={file.name}>{file.name}</a><span>Reviewer attachment</span></figcaption>
    </figure>}
    {editable && !file && <small>Choose the original image or clip for this camera and time. Up to 50 MB.</small>}
    {(error || capture.error) && <p className="ppe-error" role="alert">{error || capture.error}</p>}
    {notice && <p role="status">{notice}</p>}
  </section>
}
