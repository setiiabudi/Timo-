import { useState } from 'react'
import { AlertTriangle, Camera, GraduationCap, Info, KeyRound, Laptop, LogOut, Mail, Save, ShieldAlert, Trash2, Upload, UserRound } from 'lucide-react'
import type { DeviceSession } from '../../auth/device-sessions'
import type { SettingsCopy } from '../../domain/settings-copy'
import type { LanguagePreference, UserSettings } from '../../domain/types'
import { Badge, Dialog } from '../UI'
import { SettingsSectionCard } from './SettingsControls'

async function compressProfileImage(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Invalid file'))
    reader.onerror = () => reject(new Error('Read failed'))
    reader.readAsDataURL(file)
  })
  if (typeof Image === 'undefined') return dataUrl
  return new Promise<string>((resolve) => {
    const img = new Image()
    img.onload = () => {
      try {
        const maxSize = 256
        const scale = Math.min(1, maxSize / Math.max(img.width || maxSize, img.height || maxSize))
        const width = Math.max(1, Math.round(img.width * scale))
        const height = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) { resolve(dataUrl); return }
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', 0.84))
      } catch {
        resolve(dataUrl)
      }
    }
    img.onerror = () => resolve(dataUrl)
    img.src = dataUrl
  })
}

export function ProfileSection({
  draft,
  authEmail,
  copy,
  dirty,
  saving,
  onChange,
  onSave,
  onDiscard,
}: {
  draft: UserSettings
  authEmail: string
  copy: SettingsCopy
  dirty: boolean
  saving: boolean
  onChange: <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => void
  onSave: () => void
  onDiscard: () => void
}) {
  const [photoError, setPhotoError] = useState('')
  const c = copy.profile

  const handlePhotoUpload = async (file?: File) => {
    if (!file) return
    setPhotoError('')
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError(c.photoTooLargeError)
      return
    }
    try {
      const processed = await compressProfileImage(file)
      onChange('avatarDataUrl', processed)
    } catch {
      setPhotoError(c.photoReadError)
    }
  }

  return (
    <div className="settings-section-stack">
      <SettingsSectionCard icon={<Camera size={19} />} title={c.pictureTitle} description={c.pictureDesc}>
        <div className="profile-avatar-row">
          <div className="profile-avatar-preview">
            {draft.avatarDataUrl
              ? <img src={draft.avatarDataUrl} alt={draft.displayName.trim() || copy.profileNotSet} />
              : <UserRound size={30} aria-hidden="true" />}
          </div>
          <div className="profile-avatar-actions">
            <div className="profile-avatar-buttons">
              <label className="button button-secondary button-small avatar-upload-btn">
                <Upload size={15} />
                <span>{draft.avatarDataUrl ? c.changePhoto : c.uploadPhoto}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(event) => {
                    void handlePhotoUpload(event.target.files?.[0])
                    event.currentTarget.value = ''
                  }}
                />
              </label>
              {draft.avatarDataUrl && (
                <button
                  type="button"
                  className="button button-danger-quiet button-small"
                  onClick={() => { setPhotoError(''); onChange('avatarDataUrl', '') }}
                >
                  <Trash2 size={14} />
                  {c.removePhoto}
                </button>
              )}
            </div>
            <p className="field-hint">{c.noPhotoHint}</p>
            {photoError && <p className="form-error" role="alert">{photoError}</p>}
          </div>
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard icon={<UserRound size={19} />} title={c.identityTitle}>
        <div className="settings-fields-grid profile-identity-fields">
          <div className="field">
            <label htmlFor="profile-full-name">{c.fullName}</label>
            <input
              id="profile-full-name"
              value={draft.displayName}
              maxLength={120}
              onChange={(event) => onChange('displayName', event.target.value)}
              placeholder={c.fullNamePlaceholder}
            />
            <small className="field-hint">{c.fullNameHint}</small>
          </div>
          <div className="field">
            <label htmlFor="profile-email">{c.email}</label>
            <input
              id="profile-email"
              type="email"
              value={authEmail}
              readOnly
              autoComplete="email"
              aria-describedby="profile-auth-email-note"
            />
          </div>
        </div>
        <div className="settings-info-callout">
          <Info size={16} aria-hidden="true" />
          <p id="profile-auth-email-note">{c.emailVerificationNote}</p>
        </div>
        <div className="field">
          <label htmlFor="profile-bio">{c.bio}</label>
          <textarea
            id="profile-bio"
            rows={3}
            maxLength={400}
            value={draft.bio}
            onChange={(event) => onChange('bio', event.target.value)}
            placeholder={c.bioPlaceholder}
          />
          <small className="field-hint">{draft.bio.length}/400</small>
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard icon={<GraduationCap size={19} />} title={c.studentTitle} description={c.studentDesc}>
        <div className="settings-fields-grid">
          <label className="field">
            <span>{c.institution}</span>
            <input
              value={draft.studentInfo.institution}
              maxLength={160}
              onChange={(event) => onChange('studentInfo', { ...draft.studentInfo, institution: event.target.value })}
              placeholder={c.institutionPlaceholder}
            />
          </label>
          <label className="field">
            <span>{c.major}</span>
            <input
              value={draft.studentInfo.major}
              maxLength={160}
              onChange={(event) => onChange('studentInfo', { ...draft.studentInfo, major: event.target.value })}
              placeholder={c.majorPlaceholder}
            />
          </label>
        </div>
        <label className="field settings-field-half">
          <span>{c.academicLevel}</span>
          <input
            value={draft.studentInfo.academicLevel}
            maxLength={80}
            onChange={(event) => onChange('studentInfo', { ...draft.studentInfo, academicLevel: event.target.value })}
            placeholder={c.academicLevelPlaceholder}
          />
        </label>
      </SettingsSectionCard>

      <div className="settings-inline-actions">
        {dirty && (
          <button type="button" className="button button-secondary" disabled={saving} onClick={onDiscard}>
            {copy.discardChanges}
          </button>
        )}
        <button type="button" className="button button-primary" disabled={saving} onClick={onSave}>
          <Save size={16} />
          {saving ? copy.saving : copy.saveChanges}
        </button>
      </div>
    </div>
  )
}

export function AccountSecuritySection({
  authEmail,
  devices,
  currentSessionId,
  devicesStatus,
  copy,
  language,
  onRefreshDevices,
  onSignOut,
  onRevokeDevice,
  onClearWorkspace,
  notify,
}: {
  authEmail: string
  devices: DeviceSession[]
  currentSessionId: string
  devicesStatus: 'loading' | 'ready' | 'error'
  copy: SettingsCopy
  language: LanguagePreference
  onRefreshDevices: () => Promise<void>
  onSignOut: () => Promise<void>
  onRevokeDevice: (sessionId: string) => Promise<void>
  onClearWorkspace: () => Promise<void>
  notify: (message: string) => void
}) {
  const [clearDialogOpen, setClearDialogOpen] = useState(false)
  const [acknowledged, setAcknowledged] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [selectedDevice, setSelectedDevice] = useState<DeviceSession | null>(null)
  const [pending, setPending] = useState<'refresh' | 'revoke' | 'signout' | 'clear' | null>(null)
  const [refreshError, setRefreshError] = useState(false)
  const [revokeError, setRevokeError] = useState(false)
  const [signOutError, setSignOutError] = useState(false)
  const [clearError, setClearError] = useState(false)
  const c = copy.security
  const activeDevices = devices.filter((device) => device.revokedAt === null)
  const canConfirmClear = acknowledged && confirmText.trim() === c.clearConfirmWord

  const openClearDialog = () => {
    setAcknowledged(false)
    setConfirmText('')
    setClearError(false)
    setClearDialogOpen(true)
  }

  const refreshDevices = async () => {
    if (pending) return
    setPending('refresh')
    setRefreshError(false)
    try {
      await onRefreshDevices()
    } catch {
      setRefreshError(true)
    } finally {
      setPending(null)
    }
  }

  const signOut = async () => {
    if (pending) return
    setPending('signout')
    setSignOutError(false)
    try {
      await onSignOut()
    } catch {
      setSignOutError(true)
    } finally {
      setPending(null)
    }
  }

  const revokeSelectedDevice = async () => {
    if (pending || !selectedDevice || selectedDevice.sessionId === currentSessionId) return
    // Re-check current props so a refreshed or revoked row cannot become an accidental target.
    if (!activeDevices.some((device) => device.sessionId === selectedDevice.sessionId)) {
      setRevokeError(true)
      return
    }
    setPending('revoke')
    setRevokeError(false)
    try {
      await onRevokeDevice(selectedDevice.sessionId)
      setSelectedDevice(null)
      notify(c.revokedToast)
    } catch {
      setRevokeError(true)
    } finally {
      setPending(null)
    }
  }

  const clearWorkspace = async () => {
    if (pending || !canConfirmClear) return
    setPending('clear')
    setClearError(false)
    try {
      await onClearWorkspace()
      setClearDialogOpen(false)
      notify(c.clearedToast)
    } catch {
      setClearError(true)
    } finally {
      setPending(null)
    }
  }

  return (
    <div className="settings-section-stack">
      <SettingsSectionCard
        icon={<Info size={19} />}
        title={c.modeTitle}
        description={c.modeDesc}
        badge={<Badge tone="blue">{copy.accountModeBadge}</Badge>}
      >
        <div className="settings-kv-row">
          <span>{c.modeStatusLabel}</span>
          <strong>{c.modeStatusValue}</strong>
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard icon={<Mail size={19} />} title={c.emailStatusTitle}>
        <div className="settings-kv-row">
          <div>
            <span>{c.currentEmail}</span>
            <strong>{authEmail || copy.noEmailSet}</strong>
          </div>
        </div>
        <p className="field-hint">{copy.profile.emailVerificationNote}</p>
      </SettingsSectionCard>

      <SettingsSectionCard icon={<KeyRound size={19} />} title={c.passwordTitle}>
        <div className="settings-info-callout">
          <Info size={16} aria-hidden="true" />
          <p>{c.passwordUnavailable}</p>
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard icon={<Laptop size={19} />} title={c.sessionsTitle} description={c.sessionsDesc}>
        <div aria-live="polite" aria-atomic="true">
          {(devicesStatus === 'loading' || pending === 'refresh') && <p className="field-hint" role="status">{c.sessionsLoading}</p>}
          {devicesStatus === 'ready' && pending !== 'refresh' && !refreshError && activeDevices.length === 0 && (
            <p className="field-hint">{c.sessionsEmpty}</p>
          )}
        </div>
        {(devicesStatus === 'error' || refreshError) && pending !== 'refresh' && (
          <div className="settings-inline-actions">
            <p className="form-error" role="alert">{c.sessionsError}</p>
            <button type="button" className="button button-secondary button-small" disabled={pending !== null} onClick={() => { void refreshDevices() }}>
              {c.sessionsRetry}
            </button>
          </div>
        )}
        {devicesStatus === 'ready' && pending !== 'refresh' && !refreshError && activeDevices.length > 0 && (
          <ul className="settings-device-list">
            {activeDevices.map((device) => {
              const current = device.sessionId === currentSessionId
              const lastSeen = new Date(device.lastSeenAt)
              return (
                <li className="session-current-card" key={device.sessionId}>
                  <span className="session-current-icon" aria-hidden="true"><Laptop size={18} /></span>
                  <div>
                    <strong>{device.label}</strong>
                    <small>
                      {Number.isNaN(lastSeen.getTime()) ? c.lastSeenUnknown : (
                        <>{c.lastSeenLabel}: <time dateTime={device.lastSeenAt}>{lastSeen.toLocaleString(language === 'id' ? 'id-ID' : 'en-US')}</time></>
                      )}
                    </small>
                  </div>
                  <Badge tone={current ? 'green' : 'muted'}>{current ? c.currentSessionLabel : c.otherSessionLabel}</Badge>
                  {!current && (
                    <button
                      type="button"
                      className="button button-danger-quiet button-small"
                      disabled={pending !== null}
                      onClick={() => { setRevokeError(false); setSelectedDevice(device) }}
                    >
                      {c.revokeTrigger(device.label)}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </SettingsSectionCard>

      <SettingsSectionCard icon={<LogOut size={19} />} title={c.signOutTitle}>
        <p className="settings-description">{c.signOutDescription}</p>
        {signOutError && <p className="form-error" role="alert">{c.signOutError}</p>}
        <div>
          <button type="button" className="button button-secondary" disabled={pending !== null} onClick={() => { void signOut() }}>
            <LogOut size={16} aria-hidden="true" />
            {pending === 'signout' ? c.signingOut : c.signOutButton}
          </button>
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard
        icon={<ShieldAlert size={19} />}
        title={c.dangerTitle}
        description={c.dangerDesc}
        className="settings-danger-card"
      >
        <div className="danger-action-row">
          <button type="button" className="button button-danger" disabled={pending !== null} onClick={openClearDialog}>
            <Trash2 size={16} aria-hidden="true" />
            {c.clearTrigger}
          </button>
        </div>
      </SettingsSectionCard>

      {selectedDevice && (
        <Dialog title={c.revokeDialogTitle} closeLabel={language === 'id' ? 'Tutup dialog' : 'Close dialog'} onClose={() => { if (!pending) setSelectedDevice(null) }} className="settings-confirm-dialog">
          <div className="confirm-delete">
            <p>{c.revokeDescription}</p>
            <strong>{selectedDevice.label}</strong>
            <p className="form-error" role={revokeError ? 'alert' : undefined} aria-live="assertive">{revokeError ? c.revokeError : ''}</p>
            <div className="dialog-actions">
              <button type="button" className="button button-secondary" disabled={pending !== null} onClick={() => setSelectedDevice(null)}>
                {c.revokeCancel}
              </button>
              <button type="button" className="button button-danger" disabled={pending !== null || selectedDevice.sessionId === currentSessionId} onClick={() => { void revokeSelectedDevice() }}>
                {pending === 'revoke' ? c.revoking : c.revokeConfirm}
              </button>
            </div>
          </div>
        </Dialog>
      )}

      {clearDialogOpen && (
        <Dialog title={c.clearDialogTitle} closeLabel={language === 'id' ? 'Tutup dialog' : 'Close dialog'} onClose={() => { if (!pending) setClearDialogOpen(false) }} className="settings-confirm-dialog">
          <div className="confirm-delete settings-delete-modal" aria-busy={pending === 'clear'}>
            <div className="danger-warning-box">
              <AlertTriangle size={18} aria-hidden="true" />
              <strong>{c.clearWarningHeading}</strong>
            </div>
            <ul className="consequence-list">
              {c.clearConsequences.map((line) => <li key={line}>{line}</li>)}
            </ul>
            <label className="check-row">
              <input type="checkbox" checked={acknowledged} disabled={pending !== null} onChange={(event) => setAcknowledged(event.target.checked)} />
              <span>{c.clearAckLabel}</span>
            </label>
            <label className="field">
              <span>{c.clearConfirmPrompt(c.clearConfirmWord)}</span>
              <input
                value={confirmText}
                disabled={pending !== null}
                onChange={(event) => setConfirmText(event.target.value)}
                placeholder={c.clearConfirmWord}
                autoComplete="off"
                aria-describedby={clearError ? 'workspace-clear-error' : undefined}
              />
            </label>
            <p id="workspace-clear-error" className="form-error" role={clearError ? 'alert' : undefined} aria-live="assertive">{clearError ? c.clearError : ''}</p>
            <div className="dialog-actions">
              <button type="button" className="button button-secondary" disabled={pending !== null} onClick={() => setClearDialogOpen(false)}>
                {c.clearCancel}
              </button>
              <button
                type="button"
                className="button button-danger"
                disabled={!canConfirmClear || pending !== null}
                onClick={() => { void clearWorkspace() }}
              >
                {pending === 'clear' ? c.clearing : c.clearConfirmBtn}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  )
}
