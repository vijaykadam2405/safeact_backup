import { useId, useState } from 'react'
import { Info } from 'lucide-react'

/** Hover/focus tooltip for the `i` icon; clicking does not open a modal popup. */
export function InfoTooltip({
  title,
  description,
  align = 'start',
}: {
  title: string
  description: string
  align?: 'start' | 'end'
}) {
  const tooltipId = useId()
  const [dismissed, setDismissed] = useState(false)

  return (
    <span
      className={`info-tip-wrap info-tip-${align}`}
      data-dismissed={dismissed}
      onMouseEnter={() => setDismissed(false)}
    >
      <button
        type="button"
        className="info-tip-trigger"
        aria-label={`About ${title}`}
        aria-describedby={tooltipId}
        onFocus={() => setDismissed(false)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setDismissed(true)
        }}
      >
        <Info size={16} aria-hidden="true" />
      </button>
      <span className="info-tip-box" id={tooltipId} role="tooltip">
        {description}
      </span>
    </span>
  )
}
