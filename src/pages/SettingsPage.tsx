import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Bell, Database, Info, LifeBuoy, Palette, Save, ShieldCheck, Sparkles, UserRound } from 'lucide-react'
import type { DeviceSession } from '../auth/device-sessions'
import { getSettingsCopy, type SettingsCategoryId } from '../domain/settings-copy'
import type { TimoData, UserSettings } from '../domain/types'
import { PageHeading } from '../components/UI'
import { CalendarGlyph } from '../components/CalendarGlyph'
import { AccountSecuritySection, ProfileSection } from '../components/settings/ProfileSecuritySections'
import { AiPreferencesSection, AppearanceSection, CalendarScheduleSection, NotificationsSection } from '../components/settings/PreferenceSections'
import { AboutTimoSection, HelpSupportSection, PrivacyDataSection } from '../components/settings/InfoDataSections'

const categoryOrder: Array<{ id: SettingsCategoryId; icon: typeof UserRound | typeof CalendarGlyph }> = [
  { id: 'profile', icon: UserRound },
  { id: 'security', icon: ShieldCheck },
  { id: 'notifications', icon: Bell },
  { id: 'appearance', icon: Palette },
  { id: 'ai', icon: Sparkles },
  { id: 'calendar', icon: CalendarGlyph },
  { id: 'privacy', icon: Database },
  { id: 'help', icon: LifeBuoy },
  { id: 'about', icon: Info },
]

const editableCategories = new Set<SettingsCategoryId>(['profile', 'notifications', 'appearance', 'ai', 'calendar', 'privacy'])

function mergeUntouchedFields<T extends object>(draft: T, previous: T, incoming: T): T {
  const merged = { ...draft }
  for (const key of Object.keys(incoming) as Array<keyof T>) {
    merged[key] = Object.is(draft[key], previous[key]) ? incoming[key] : draft[key]
  }
  return merged
}

type SettingsSaveResult = { ok: true } | { ok: false; error: string }

export interface SettingsPageProps {
  data: TimoData
  settings: UserSettings
  authEmail: string
  devices: DeviceSession[]
  currentSessionId: string
  devicesStatus: 'loading' | 'ready' | 'error'
  onRefreshDevices: () => Promise<void>
  onSave: (settings: UserSettings) => Promise<SettingsSaveResult> | SettingsSaveResult
  onClearLearningHistory: () => void
  onSignOut: () => Promise<void>
  onRevokeDevice: (sessionId: string) => Promise<void>
  onClearWorkspace: () => Promise<void>
  notify: (message: string) => void
}

export function SettingsPage({
  data,
  settings,
  authEmail,
  devices,
  currentSessionId,
  devicesStatus,
  onRefreshDevices,
  onSave,
  onClearLearningHistory,
  onSignOut,
  onRevokeDevice,
  onClearWorkspace,
  notify,
}: SettingsPageProps) {
  const incoming = useMemo(() => ({ ...settings, email: authEmail }), [settings, authEmail])
  const previousSettings = useRef(incoming)
  const [activeCategory, setActiveCategory] = useState<SettingsCategoryId>('profile')
  const [draft, setDraft] = useState<UserSettings>(incoming)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [studyHoursError, setStudyHoursError] = useState('')

  useEffect(() => {
    const previous = previousSettings.current
    setDraft((current) => ({
      ...mergeUntouchedFields(current, previous, incoming),
      email: authEmail,
      studentInfo: mergeUntouchedFields(current.studentInfo, previous.studentInfo, incoming.studentInfo),
      notificationPrefs: mergeUntouchedFields(current.notificationPrefs, previous.notificationPrefs, incoming.notificationPrefs),
      aiPrefs: mergeUntouchedFields(current.aiPrefs, previous.aiPrefs, incoming.aiPrefs),
      calendarPrefs: mergeUntouchedFields(current.calendarPrefs, previous.calendarPrefs, incoming.calendarPrefs),
    }))
    previousSettings.current = incoming
  }, [incoming, authEmail])

  const copy = useMemo(() => getSettingsCopy(draft.language), [draft.language])
  const isDirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(incoming), [draft, incoming])

  const change = <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => {
    setSaveError('')
    if (key === 'studyStart' || key === 'studyEnd') setStudyHoursError('')
    setDraft((current) => ({ ...current, [key]: value }))
  }

  const discardChanges = () => {
    setDraft(incoming)
    setSaveError('')
    setStudyHoursError('')
  }

  const handleSave = async () => {
    if (saving) return
    setSaveError('')
    setStudyHoursError('')

    if (draft.studyStart && draft.studyEnd && draft.studyStart >= draft.studyEnd) {
      setStudyHoursError(copy.calendar.studyHoursError)
      setActiveCategory('calendar')
      return
    }

    setSaving(true)
    try {
      const result = await onSave({ ...draft, email: authEmail })
      if (!result.ok) {
        setSaveError(result.error)
        return
      }
      notify(copy.savedToast)
    } catch {
      setSaveError(copy.saveFailed)
    } finally {
      setSaving(false)
    }
  }

  const activeInfo = copy.categories[activeCategory]
  const ActiveIcon = categoryOrder.find((item) => item.id === activeCategory)?.icon ?? UserRound

  return (
    <div className="settings-page">
      <PageHeading title={copy.pageTitle} subtitle={copy.pageSubtitle} />

      <div className="settings-shell">
        <aside className="settings-nav-panel" aria-label={copy.navigationLabel}>
          <div className="settings-profile-summary">
            <div className="settings-summary-avatar">
              {draft.avatarDataUrl
                ? <img src={draft.avatarDataUrl} alt="" />
                : <UserRound size={22} aria-hidden="true" />}
            </div>
            <div className="settings-summary-copy">
              <strong>{draft.displayName.trim() || copy.profileNotSet}</strong>
              <span>{authEmail || copy.noEmailSet}</span>
            </div>
          </div>

          <nav className="settings-category-nav" aria-label={copy.categoriesLabel}>
            {categoryOrder.map(({ id, icon: Icon }) => {
              const active = activeCategory === id
              return (
                <button
                  key={id}
                  type="button"
                  className={`settings-nav-item ${active ? 'active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setActiveCategory(id)}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{copy.categories[id].label}</span>
                </button>
              )
            })}
          </nav>
        </aside>

        <div className="settings-content-area">
          {isDirty && (
            <div className="settings-unsaved-bar" role="status">
              <span>{copy.unsavedBanner}</span>
              <div>
                <button type="button" className="button button-secondary button-small" disabled={saving} onClick={discardChanges}>
                  {copy.discardChanges}
                </button>
                <button type="button" className="button button-primary button-small" disabled={saving} onClick={handleSave}>
                  <Save size={14} />
                  {saving ? copy.saving : copy.saveChanges}
                </button>
              </div>
            </div>
          )}

          {saveError && (
            <div className="import-error settings-save-error" role="alert">
              <AlertTriangle size={16} aria-hidden="true" />
              <span>{saveError}</span>
            </div>
          )}

          <header className="settings-category-header">
            <span className="settings-category-badge" aria-hidden="true"><ActiveIcon size={20} /></span>
            <div>
              <h2>{activeInfo.title}</h2>
              <p>{activeInfo.description}</p>
            </div>
          </header>

          {activeCategory === 'profile' && (
            <ProfileSection
              draft={draft}
              authEmail={authEmail}
              copy={copy}
              dirty={isDirty}
              saving={saving}
              onChange={change}
              onSave={handleSave}
              onDiscard={discardChanges}
            />
          )}

          {activeCategory === 'security' && (
            <AccountSecuritySection
              authEmail={authEmail}
              devices={devices}
              currentSessionId={currentSessionId}
              devicesStatus={devicesStatus}
              copy={copy}
              language={draft.language}
              onRefreshDevices={onRefreshDevices}
              onSignOut={onSignOut}
              onRevokeDevice={onRevokeDevice}
              onClearWorkspace={onClearWorkspace}
              notify={notify}
            />
          )}

          {activeCategory === 'notifications' && (
            <NotificationsSection draft={draft} copy={copy} onChange={change} />
          )}

          {activeCategory === 'appearance' && (
            <AppearanceSection draft={draft} copy={copy} onChange={change} />
          )}

          {activeCategory === 'ai' && (
            <AiPreferencesSection draft={draft} copy={copy} onChange={change} />
          )}

          {activeCategory === 'calendar' && (
            <CalendarScheduleSection
              draft={draft}
              copy={copy}
              studyHoursError={studyHoursError}
              onChange={change}
            />
          )}

          {activeCategory === 'privacy' && (
            <PrivacyDataSection
              data={data}
              draft={draft}
              copy={copy}
              onChange={change}
              onClearLearningHistory={onClearLearningHistory}
              onNavigateCategory={setActiveCategory}
              notify={notify}
            />
          )}

          {activeCategory === 'help' && (
            <HelpSupportSection settings={settings} copy={copy} notify={notify} />
          )}

          {activeCategory === 'about' && (
            <AboutTimoSection copy={copy} />
          )}

          {editableCategories.has(activeCategory) && activeCategory !== 'profile' && (
            <div className="settings-save-row">
              {isDirty && (
                <button type="button" className="button button-secondary" disabled={saving} onClick={discardChanges}>
                  {copy.discardChanges}
                </button>
              )}
              <button type="button" className="button button-primary" disabled={saving} onClick={handleSave}>
                <Save size={16} />
                {saving ? copy.saving : copy.saveChanges}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
