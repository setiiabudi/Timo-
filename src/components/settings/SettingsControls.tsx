import type { ReactNode } from 'react'
import { Card } from '../UI'

export function SettingsSectionCard({
  icon,
  title,
  description,
  badge,
  children,
  className = '',
}: {
  icon?: ReactNode
  title: string
  description?: string
  badge?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <Card className={`settings-card ${className}`}>
      <div className="settings-card-head">
        {icon && <span className="settings-card-icon" aria-hidden="true">{icon}</span>}
        <div className="settings-card-heading">
          <div className="settings-card-title-row">
            <h2>{title}</h2>
            {badge}
          </div>
          {description && <p className="settings-description">{description}</p>}
        </div>
      </div>
      <div className="settings-card-body">{children}</div>
    </Card>
  )
}

export function SettingsToggleRow({
  id,
  label,
  description,
  checked,
  disabled = false,
  note,
  onChange,
}: {
  id: string
  label: string
  description: string
  checked: boolean
  disabled?: boolean
  note?: string
  onChange: (checked: boolean) => void
}) {
  return (
    <div className={`settings-toggle-row ${disabled ? 'is-disabled' : ''}`}>
      <label className="settings-toggle-label" htmlFor={id}>
        <strong>{label}</strong>
        <small>{description}</small>
        {note && <em className="settings-inline-note">{note}</em>}
      </label>
      <label className="timo-switch" aria-label={label}>
        <input
          id={id}
          type="checkbox"
          role="switch"
          aria-checked={checked}
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span className="timo-switch-track" aria-hidden="true">
          <span className="timo-switch-thumb" />
        </span>
      </label>
    </div>
  )
}

export function SettingsOptionGroup<T extends string>({
  name,
  legend,
  value,
  options,
  onChange,
  columns = 3,
}: {
  name: string
  legend?: string
  value: T
  options: Array<{ value: T; label: string; description?: string; icon?: ReactNode }>
  onChange: (value: T) => void
  columns?: 2 | 3
}) {
  return (
    <fieldset className="settings-option-fieldset">
      {legend && <legend>{legend}</legend>}
      <div className={`settings-option-grid cols-${columns}`}>
        {options.map((option) => {
          const selected = value === option.value
          return (
            <label key={option.value} className={`settings-option-card ${selected ? 'selected' : ''}`}>
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={selected}
                onChange={() => onChange(option.value)}
              />
              {option.icon && <span className="settings-option-icon" aria-hidden="true">{option.icon}</span>}
              <span className="settings-option-copy">
                <strong>{option.label}</strong>
                {option.description && <small>{option.description}</small>}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
