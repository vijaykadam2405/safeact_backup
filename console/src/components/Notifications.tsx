import { createPortal } from 'react-dom'
import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { dismissNotice, getNotices, subscribeNotices, type Notice } from '@/lib/notifications'
import './notifications.css'

function Notification({ notice }: { notice: Notice }) {
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    if (notice.tone !== 'success' || hovered || focused) return
    const timer = window.setTimeout(() => dismissNotice(notice.id), 7000)
    return () => window.clearTimeout(timer)
  }, [notice, hovered, focused])
  return <div className={`app-notice ${notice.tone}`} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
    <div role={notice.tone === 'error' ? 'alert' : 'status'}>
      <strong>{{ success: 'Success', warning: 'Warning', error: 'Error' }[notice.tone]}</strong>
      <div>{notice.message}</div>
    </div>
    <button type="button" aria-label="Dismiss notification" onClick={() => dismissNotice(notice.id)}>×</button>
  </div>
}
export function Notifications() {
  const notices = useSyncExternalStore(subscribeNotices, getNotices, getNotices)
  const [host, setHost] = useState<HTMLElement | null>(null)
  const notice = notices.find(item => item.tone === 'error') ?? notices.find(item => item.tone === 'warning') ?? notices[0]
  const visible = Boolean(notice)
  useLayoutEffect(() => {
    if (!visible) return
    // Native modal dialogs make the rest of the document inert, including its live regions.
    const sync = () => {
      const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog[open]')
      setHost(dialogs[dialogs.length - 1] ?? document.body)
    }
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] })
    return () => observer.disconnect()
  }, [visible])
  if (!visible || !host) return null
  return createPortal(<div className="app-notices">{notice && <Notification key={notice.id} notice={notice} />}</div>, host)
}
