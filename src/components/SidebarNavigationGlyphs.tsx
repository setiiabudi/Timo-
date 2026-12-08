import { Settings } from 'lucide-react'
import type { LucideProps } from 'lucide-react'

type GlyphProps = Pick<LucideProps, 'size' | 'strokeWidth' | 'className'>

function SvgGlyph({ size = 24, strokeWidth = 1.8, className = '', children }: GlyphProps & { children: React.ReactNode }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

export function TasksNavigationGlyph(props: GlyphProps) {
  return (
    <SvgGlyph {...props} className={`nav-icon-tasks ${props.className ?? ''}`.trim()}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4.8" />
      <circle className="nav-icon-task-center" cx="12" cy="12" r="1.7" fill="var(--nav-icon-task-center-fill)" stroke="none" />
    </SvgGlyph>
  )
}

export function LearningNavigationGlyph(props: GlyphProps) {
  return (
    <SvgGlyph {...props} className={`nav-icon-learning ${props.className ?? ''}`.trim()}>
      <path className="nav-icon-learning-board" d="m2 8.7 10-4.6 10 4.6-10 4.7L2 8.7Z" fill="currentColor" />
      <path d="M6 11.4v4.1c3.3 2.1 8.7 2.1 12 0v-4.1L12 14l-6-2.6Z" fill="currentColor" />
      <path d="M2 8.8v4.1" strokeWidth="1.7" />
      <path className="nav-icon-learning-tassel" d="M1.1 12.7h1.8v5.4a.9.9 0 0 1-1.8 0v-5.4Z" fill="currentColor" />
      <ellipse className="nav-icon-learning-cutout" cx="12" cy="8.7" rx="1.45" ry=".78" fill="var(--nav-icon-cutout)" stroke="none" />
    </SvgGlyph>
  )
}

export function ExpensesNavigationGlyph(props: GlyphProps) {
  return (
    <SvgGlyph {...props} className={`nav-icon-expenses ${props.className ?? ''}`.trim()}>
      <path
        className="nav-icon-expenses-body"
        d="M20 8V5.5A1.5 1.5 0 0 0 18.5 4H5a3 3 0 0 0 0 6h15v8a2 2 0 0 1-2 2H5a3 3 0 0 1-3-3V6"
        fill="currentColor"
      />
      <path className="nav-icon-expenses-slot" d="M20 12h-4a2 2 0 0 0 0 4h4" fill="none" stroke="var(--nav-icon-cutout)" strokeWidth="1.5" />
      <circle cx="16" cy="14" r=".75" fill="var(--nav-icon-cutout)" stroke="none" />
    </SvgGlyph>
  )
}

export function SettingsNavigationGlyph(props: GlyphProps) {
  return (
    <Settings
      {...props}
      className={`nav-icon-settings ${props.className ?? ''}`}
      aria-hidden="true"
      focusable="false"
    />
  )
}
