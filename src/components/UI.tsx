import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { ArrowRight, Sparkles } from 'lucide-react'

export function PageHeading({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) {
  return <div className="page-heading"><div><h1>{title}</h1><p>{subtitle}</p></div>{action && <div className="heading-action">{action}</div>}</div>
}

export function Card({ children, className = '', ...props }: { children: ReactNode; className?: string; [key: string]: unknown }) {
  return <section className={`card ${className}`} {...props}>{children}</section>
}

export function SectionTitle({ icon, title, action }: { icon?: ReactNode; title: string; action?: ReactNode }) {
  return <div className="section-title">{icon && <span className="section-icon">{icon}</span>}<h2>{title}</h2>{action && <div className="section-action">{action}</div>}</div>
}

export function Badge({ children, tone = 'blue' }: { children: ReactNode; tone?: 'blue' | 'high' | 'medium' | 'low' | 'green' | 'red' | 'muted' }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

export function EmptyState({ icon, title, detail, action }: { icon?: ReactNode; title: string; detail: string; action?: ReactNode }) {
  return <div className="empty-state"><span className="empty-icon">{icon ?? <Sparkles size={21} />}</span><strong>{title}</strong><p>{detail}</p>{action}</div>
}

export function Progress({ value, label }: { value: number; label: string }) {
  const safeValue = Math.max(0, Math.min(100, value))
  return <div className="progress-wrap"><progress value={safeValue} max={100} aria-label={label}>{safeValue}%</progress><span>{safeValue}%</span></div>
}

export function Dialog({ title, children, onClose, className = '', closeLabel = 'Close dialog' }: { title: string; children: ReactNode; onClose: () => void; className?: string; closeLabel?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    dialog.showModal()
    return () => { if (dialog.open) dialog.close() }
  }, [])
  return <dialog ref={ref} className={`dialog ${className}`} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose() }}>
    <div className="dialog-heading"><div><span className="dialog-kicker">Timo</span><h2 id={titleId}>{title}</h2></div><button type="button" className="icon-button" aria-label={closeLabel} onClick={onClose}>×</button></div>
    {children}
  </dialog>
}

export function TextAction({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <button className="text-action" onClick={onClick}>{children}<ArrowRight size={15} /></button>
}

export function FormField({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <div className="field"><label>{label}</label>{children}{hint && <small className="field-hint">{hint}</small>}</div>
}
