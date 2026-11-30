import type { CaptureStatus } from '../../db/db'

/** Pastille de suivi : vide, vu (œil), capturé (Poké Ball), capturé shiny (Poké Ball + étoile). */
export function CaptureBadge({ status, size = 20 }: { status: CaptureStatus | undefined; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {status === undefined && <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 2.4" opacity="0.7" />}
      {status === 'seen' && (
        <g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z" />
          <circle cx="12" cy="12" r="2.6" fill="currentColor" />
        </g>
      )}
      {(status === 'caught' || status === 'shiny') && (
        <g>
          <path d="M3.5 12a8.5 8.5 0 0 1 17 0z" fill="#e3132b" />
          <path d="M3.5 12a8.5 8.5 0 0 0 17 0z" fill="#f2f3f7" />
          <rect x="3.5" y="11" width="17" height="2" fill="#14141b" />
          <circle cx="12" cy="12" r="3.2" fill="#14141b" />
          <circle cx="12" cy="12" r="2" fill="#f2f3f7" />
        </g>
      )}
      {status === 'shiny' && <path d="M19 1.5l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" fill="#ffd84a" />}
    </svg>
  )
}
