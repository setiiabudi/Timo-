import type { LucideProps } from 'lucide-react'

export function CalendarGlyph({ size = 24, strokeWidth = 1.8, className = '', ...props }: LucideProps) {
  return (
    <svg {...props} className={`lucide calendar-glyph ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <rect className="calendar-glyph-body" x="4" y="6" width="16" height="15" rx="2.5" />
      <path className="calendar-glyph-header" d="M4.8 10.2h14.4" />
      <path className="calendar-glyph-hooks" d="M8 3.5v5M16 3.5v5" />
      <circle className="calendar-glyph-date" cx="8.2" cy="13.6" r="1" />
      <circle className="calendar-glyph-date" cx="12" cy="13.6" r="1" />
      <circle className="calendar-glyph-date" cx="15.8" cy="13.6" r="1" />
      <circle className="calendar-glyph-date calendar-glyph-date-muted" cx="8.2" cy="17.4" r="1" />
      <circle className="calendar-glyph-date calendar-glyph-date-muted" cx="12" cy="17.4" r="1" />
      <circle className="calendar-glyph-date calendar-glyph-date-muted" cx="15.8" cy="17.4" r="1" />
    </svg>
  )
}
