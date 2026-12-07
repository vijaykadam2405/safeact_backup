import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Info } from 'lucide-react'

export function InfoTooltip({ title, description, align = 'start' }: {
  title: string
  description: string
  align?: 'start' | 'end'
}) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const tip = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)
  const pinned = useRef(false)
  const close = () => { pinned.current = false; setOpen(false) }

  useLayoutEffect(() => {
    const box = tip.current
    const button = trigger.current
    if (!open || !box || !button) return
    box.setAttribute('popover', 'manual')
    box.showPopover?.()
    const position = () => {
      const rect = button.getBoundingClientRect()
      const left = align === 'end' ? rect.right - box.offsetWidth : rect.left
      box.style.left = Math.max(8, Math.min(left, innerWidth - box.offsetWidth - 8)) + 'px'
      box.style.top = (rect.bottom + box.offsetHeight + 8 < innerHeight ? rect.bottom + 4 : Math.max(8, rect.top - box.offsetHeight - 4)) + 'px'
    }
    position()
    window.addEventListener('scroll', position, true)
    window.addEventListener('resize', position)
    return () => {
      window.removeEventListener('scroll', position, true)
      window.removeEventListener('resize', position)
      if (box.matches(':popover-open')) box.hidePopover?.()
    }
  }, [open, align, description])

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => { if (!trigger.current?.contains(event.target as Node)) close() }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); close() } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [open])

  return <span className="info-tip-wrap">
    <button ref={trigger} type="button" className="info-tip-trigger" aria-label={`About ${title}`}
      aria-describedby={id} aria-expanded={open}
      onPointerEnter={event => { if (event.pointerType === 'mouse') setOpen(true) }}
      onPointerLeave={() => { if (!pinned.current && !trigger.current?.matches(':focus-visible')) setOpen(false) }}
      onFocus={() => setOpen(true)} onBlur={close}
      onClick={() => { if (pinned.current) close(); else { pinned.current = true; setOpen(true) } }}>
      <Info size={16} aria-hidden="true" />
    </button>
    <span ref={tip} id={id} role="tooltip" hidden={!open} className="info-popover">{description}</span>
  </span>
}
