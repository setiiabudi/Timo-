import { useState } from 'react'
import { Bell, BookOpen, CheckSquare, Clock3, Globe, Info, Monitor, Moon, Palette, Sparkles, Sun, Wallet } from 'lucide-react'
import { CalendarGlyph } from '../CalendarGlyph'
import { formatClock, formatDate, formatLongDate, getLocalTimezoneName, resolveTimezone, todayISO } from '../../domain/dates'
import { getBrowserNotificationPermission, type BrowserNotificationPermissionState } from '../../domain/notifications'
import type { SettingsCopy } from '../../domain/settings-copy'
import type { AiExplanationLevel, AiResponseStyle, CalendarViewPreference, DateFormatPreference, LanguagePreference, ThemePreference, TimeFormatPreference, UserSettings } from '../../domain/types'
import { Badge } from '../UI'
import { SettingsOptionGroup, SettingsSectionCard, SettingsToggleRow } from './SettingsControls'

export function NotificationsSection({
  draft,
  copy,
  onChange,
}: {
  draft: UserSettings
  copy: SettingsCopy
  onChange: <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => void
}) {
  const [permission, setPermission] = useState<BrowserNotificationPermissionState>(() => getBrowserNotificationPermission())
  const c = copy.notifications
  const prefs = draft.notificationPrefs
  const updatePref = <K extends keyof typeof prefs>(key: K, value: (typeof prefs)[K]) => {
    onChange('notificationPrefs', { ...prefs, [key]: value })
  }

  const requestPermission = async () => {
    if (typeof Notification === 'undefined') {
      setPermission('unsupported')
      return
    }
    try {
      const next = await Notification.requestPermission()
      setPermission(next)
      if (next === 'granted') updatePref('browserNotifications', true)
      else if (next === 'denied') updatePref('browserNotifications', false)
    } catch {
      setPermission(getBrowserNotificationPermission())
    }
  }

  const toggleBrowserNotifications = async (checked: boolean) => {
    if (!checked) {
      updatePref('browserNotifications', false)
      return
    }
    const current = getBrowserNotificationPermission()
    setPermission(current)
    if (current === 'granted') {
      updatePref('browserNotifications', true)
      return
    }
    if (current === 'default') {
      await requestPermission()
      return
    }
    updatePref('browserNotifications', false)
  }

  const disabledAll = !draft.notifications
  const permBadge = permission === 'granted'
    ? <Badge tone="green">{c.browserGranted}</Badge>
    : permission === 'denied'
      ? <Badge tone="red">{c.browserDenied}</Badge>
      : permission === 'unsupported'
        ? <Badge tone="muted">{c.browserUnsupported}</Badge>
        : <Badge tone="muted">{c.browserDefault}</Badge>

  return (
    <div className="settings-section-stack">
      <SettingsSectionCard icon={<Bell size={19} />} title={c.masterTitle}>
        <SettingsToggleRow
          id="notif-master"
          label={c.masterLabel}
          description={c.masterDesc}
          checked={draft.notifications}
          onChange={(checked) => onChange('notifications', checked)}
        />
        <label className="field settings-field-half">
          <span>{c.timingLabel}</span>
          <select
            value={prefs.reminderLeadMinutes}
            disabled={disabledAll}
            onChange={(event) => updatePref('reminderLeadMinutes', Number(event.target.value))}
          >
            {c.timingOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
      </SettingsSectionCard>

      <SettingsSectionCard icon={<CheckSquare size={19} />} title={c.taskTitle}>
        <SettingsToggleRow
          id="notif-task-reminders"
          label={c.taskReminders[0]}
          description={c.taskReminders[1]}
          checked={prefs.taskReminders}
          disabled={disabledAll}
          onChange={(checked) => updatePref('taskReminders', checked)}
        />
        <SettingsToggleRow
          id="notif-upcoming-deadlines"
          label={c.upcomingDeadlines[0]}
          description={c.upcomingDeadlines[1]}
          checked={prefs.upcomingDeadlineReminders}
          disabled={disabledAll}
          onChange={(checked) => updatePref('upcomingDeadlineReminders', checked)}
        />
        <SettingsToggleRow
          id="notif-overdue-tasks"
          label={c.overdueTasks[0]}
          description={c.overdueTasks[1]}
          checked={prefs.overdueTaskNotifications}
          disabled={disabledAll}
          onChange={(checked) => updatePref('overdueTaskNotifications', checked)}
        />
      </SettingsSectionCard>

      <SettingsSectionCard icon={<CalendarGlyph size={19} />} title={c.scheduleTitle}>
        <SettingsToggleRow
          id="notif-class-reminders"
          label={c.classReminders[0]}
          description={c.classReminders[1]}
          checked={prefs.classScheduleReminders}
          disabled={disabledAll}
          onChange={(checked) => updatePref('classScheduleReminders', checked)}
        />
        <SettingsToggleRow
          id="notif-activity-reminders"
          label={c.activityReminders[0]}
          description={c.activityReminders[1]}
          checked={prefs.upcomingActivityReminders}
          disabled={disabledAll}
          onChange={(checked) => updatePref('upcomingActivityReminders', checked)}
        />
      </SettingsSectionCard>

      <SettingsSectionCard icon={<BookOpen size={19} />} title={c.learningTitle}>
        <SettingsToggleRow
          id="notif-learning-schedule"
          label={c.learningSchedule[0]}
          description={c.learningSchedule[1]}
          checked={prefs.learningScheduleReminders}
          disabled={disabledAll}
          onChange={(checked) => updatePref('learningScheduleReminders', checked)}
        />
        <SettingsToggleRow
          id="notif-learning-progress"
          label={c.learningProgress[0]}
          description={c.learningProgress[1]}
          checked={prefs.learningProgressReminders}
          disabled={disabledAll}
          onChange={(checked) => updatePref('learningProgressReminders', checked)}
        />
      </SettingsSectionCard>

      <SettingsSectionCard icon={<Wallet size={19} />} title={c.expenseTitle}>
        <SettingsToggleRow
          id="notif-expense-summary"
          label={c.dailyExpenseSummary[0]}
          description={c.dailyExpenseSummary[1]}
          checked={prefs.dailyExpenseSummary}
          disabled={disabledAll}
          onChange={(checked) => updatePref('dailyExpenseSummary', checked)}
        />
      </SettingsSectionCard>

      <SettingsSectionCard icon={<Bell size={19} />} title={c.generalTitle}>
        <SettingsToggleRow
          id="notif-browser"
          label={c.browserNotifications[0]}
          description={c.browserNotifications[1]}
          checked={prefs.browserNotifications && permission === 'granted'}
          disabled={disabledAll || permission === 'unsupported'}
          onChange={(checked) => { void toggleBrowserNotifications(checked) }}
        />
        <div className="browser-permission-bar">
          <div>
            <span>{c.browserStatusLabel}</span>
            {permBadge}
          </div>
          {permission === 'default' && (
            <button type="button" className="button button-secondary button-small" onClick={() => { void requestPermission() }}>
              {c.browserRequestBtn}
            </button>
          )}
        </div>
        {permission === 'denied' && (
          <div className="settings-warning-callout" role="status">
            <Info size={16} aria-hidden="true" />
            <p>{c.browserDeniedHint}</p>
          </div>
        )}
        <SettingsToggleRow
          id="notif-general-updates"
          label={c.generalUpdates[0]}
          description={c.generalUpdates[1]}
          checked={prefs.generalUpdates}
          disabled={disabledAll}
          note={c.generalUpdatesNote}
          onChange={(checked) => updatePref('generalUpdates', checked)}
        />
      </SettingsSectionCard>
    </div>
  )
}

export function AppearanceSection({
  draft,
  copy,
  onChange,
}: {
  draft: UserSettings
  copy: SettingsCopy
  onChange: <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => void
}) {
  const c = copy.appearance
  const previewPrefs = {
    language: draft.language,
    dateFormat: draft.dateFormat,
    timeFormat: draft.timeFormat,
    weekStartsOn: draft.weekStartsOn,
    timezone: draft.calendarPrefs.timezone,
  }
  const now = new Date()

  return (
    <div className="settings-section-stack">
      <SettingsSectionCard icon={<Palette size={19} />} title={c.themeTitle} description={c.themeDesc}>
        <SettingsOptionGroup<ThemePreference>
          name="timo-theme"
          value={draft.theme}
          columns={3}
          onChange={(theme) => {
            onChange('theme', theme)
            onChange('darkMode', theme === 'dark')
          }}
          options={[
            { value: 'light', label: c.themes.light[0], description: c.themes.light[1], icon: <Sun size={18} /> },
            { value: 'dark', label: c.themes.dark[0], description: c.themes.dark[1], icon: <Moon size={18} /> },
            { value: 'system', label: c.themes.system[0], description: c.themes.system[1], icon: <Monitor size={18} /> },
          ]}
        />
      </SettingsSectionCard>

      <SettingsSectionCard icon={<Globe size={19} />} title={c.languageTitle} description={c.languageDesc}>
        <SettingsOptionGroup<LanguagePreference>
          name="timo-language"
          value={draft.language}
          columns={2}
          onChange={(language) => onChange('language', language)}
          options={[
            { value: 'en', label: c.languages.en[0], description: c.languages.en[1] },
            { value: 'id', label: c.languages.id[0], description: c.languages.id[1] },
          ]}
        />
      </SettingsSectionCard>

      <SettingsSectionCard icon={<CalendarGlyph size={19} />} title={c.formattingTitle} description={c.formattingDesc}>
        <div className="settings-fields-grid">
          <label className="field">
            <span>{c.dateFormatLabel}</span>
            <select
              value={draft.dateFormat}
              onChange={(event) => onChange('dateFormat', event.target.value as DateFormatPreference)}
            >
              {(['locale', 'dmy', 'mdy', 'ymd'] as const).map((key) => (
                <option key={key} value={key}>{c.dateFormats[key]}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{c.timeFormatLabel}</span>
            <select
              value={draft.timeFormat}
              onChange={(event) => onChange('timeFormat', event.target.value as TimeFormatPreference)}
            >
              {(['12h', '24h'] as const).map((key) => (
                <option key={key} value={key}>{c.timeFormats[key]}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="field settings-field-half">
          <label htmlFor="appearance-week-start">{c.weekStartLabel}</label>
          <select
            id="appearance-week-start"
            value={String(draft.weekStartsOn)}
            onChange={(event) => onChange('weekStartsOn', event.target.value === '0' ? 0 : 1)}
          >
            <option value="1">{c.weekStarts['1']}</option>
            <option value="0">{c.weekStarts['0']}</option>
          </select>
          <small className="field-hint">{c.weekStartSyncNote}</small>
        </div>
        <div className="settings-preview-box">
          <span>{c.previewLabel}</span>
          <strong>
            {formatLongDate(now, previewPrefs)} · {formatDate(now, undefined, previewPrefs)} · {formatClock('14:30', draft.timeFormat)}
          </strong>
        </div>
      </SettingsSectionCard>
    </div>
  )
}

export function AiPreferencesSection({
  draft,
  copy,
  onChange,
}: {
  draft: UserSettings
  copy: SettingsCopy
  onChange: <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => void
}) {
  const c = copy.ai
  const ai = draft.aiPrefs
  const updateAi = <K extends keyof typeof ai>(key: K, value: (typeof ai)[K]) => {
    onChange('aiPrefs', { ...ai, [key]: value })
  }

  return (
    <div className="settings-section-stack">
      <SettingsSectionCard icon={<Sparkles size={19} />} title={c.styleTitle} description={c.styleDesc}>
        <SettingsOptionGroup<AiResponseStyle>
          name="ai-response-style"
          legend={c.responseStyleLabel}
          value={ai.responseStyle}
          columns={3}
          onChange={(style) => updateAi('responseStyle', style)}
          options={[
            { value: 'concise', label: c.responseStyles.concise[0], description: c.responseStyles.concise[1] },
            { value: 'balanced', label: c.responseStyles.balanced[0], description: c.responseStyles.balanced[1] },
            { value: 'detailed', label: c.responseStyles.detailed[0], description: c.responseStyles.detailed[1] },
          ]}
        />
        <SettingsOptionGroup<AiExplanationLevel>
          name="ai-explanation-level"
          legend={c.explanationLevelLabel}
          value={ai.explanationLevel}
          columns={3}
          onChange={(level) => updateAi('explanationLevel', level)}
          options={[
            { value: 'beginner', label: c.explanationLevels.beginner[0], description: c.explanationLevels.beginner[1] },
            { value: 'intermediate', label: c.explanationLevels.intermediate[0], description: c.explanationLevels.intermediate[1] },
            { value: 'advanced', label: c.explanationLevels.advanced[0], description: c.explanationLevels.advanced[1] },
          ]}
        />
      </SettingsSectionCard>

      <SettingsSectionCard icon={<Sparkles size={19} />} title={c.automationTitle}>
        <SettingsToggleRow
          id="ai-auto-priority"
          label={c.autoPriority[0]}
          description={c.autoPriority[1]}
          checked={ai.autoTaskPriorityAnalysis}
          onChange={(checked) => updateAi('autoTaskPriorityAnalysis', checked)}
        />
        <SettingsToggleRow
          id="ai-learning-recs"
          label={c.learningRecommendations[0]}
          description={c.learningRecommendations[1]}
          checked={ai.learningRecommendations}
          onChange={(checked) => updateAi('learningRecommendations', checked)}
        />
        <SettingsToggleRow
          id="ai-auto-materials"
          label={c.autoPrepareMaterials[0]}
          description={c.autoPrepareMaterials[1]}
          checked={ai.autoPrepareMaterials}
          onChange={(checked) => updateAi('autoPrepareMaterials', checked)}
        />
        <SettingsToggleRow
          id="ai-assistant-suggestions"
          label={c.assistantSuggestions[0]}
          description={c.assistantSuggestions[1]}
          checked={ai.assistantSuggestions}
          onChange={(checked) => updateAi('assistantSuggestions', checked)}
        />
        <div className="settings-info-callout">
          <Info size={16} aria-hidden="true" />
          <p>{c.securityNotice}</p>
        </div>
      </SettingsSectionCard>
    </div>
  )
}

const commonTimezones = [
  'Asia/Jakarta',
  'Asia/Makassar',
  'Asia/Jayapura',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Los_Angeles',
  'UTC',
]

export function CalendarScheduleSection({
  draft,
  copy,
  studyHoursError,
  onChange,
}: {
  draft: UserSettings
  copy: SettingsCopy
  studyHoursError: string
  onChange: <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => void
}) {
  const c = copy.calendar
  const cal = draft.calendarPrefs
  const localTz = getLocalTimezoneName()
  const tzList = commonTimezones.includes(localTz) ? commonTimezones : [localTz, ...commonTimezones]
  const updateCal = <K extends keyof typeof cal>(key: K, value: (typeof cal)[K]) => {
    onChange('calendarPrefs', { ...cal, [key]: value })
  }
  const previewPrefs = {
    language: draft.language,
    dateFormat: draft.dateFormat,
    timeFormat: draft.timeFormat,
    weekStartsOn: draft.weekStartsOn,
    timezone: cal.timezone,
  }

  return (
    <div className="settings-section-stack">
      <SettingsSectionCard icon={<CalendarGlyph size={19} />} title={c.viewTitle} description={c.viewDesc}>
        <SettingsOptionGroup<CalendarViewPreference>
          name="calendar-default-view"
          legend={c.defaultViewLabel}
          value={cal.defaultView}
          columns={3}
          onChange={(view) => updateCal('defaultView', view)}
          options={[
            { value: 'Month', label: c.views.Month },
            { value: 'Week', label: c.views.Week },
            { value: 'Day', label: c.views.Day },
          ]}
        />
        <div className="field settings-field-half">
          <label htmlFor="calendar-week-start">{c.weekStartLabel}</label>
          <select
            id="calendar-week-start"
            value={String(draft.weekStartsOn)}
            onChange={(event) => onChange('weekStartsOn', event.target.value === '0' ? 0 : 1)}
          >
            <option value="1">{copy.appearance.weekStarts['1']}</option>
            <option value="0">{copy.appearance.weekStarts['0']}</option>
          </select>
          <small className="field-hint">{c.weekStartHint}</small>
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard icon={<Clock3 size={19} />} title={c.scheduleTitle} description={c.scheduleDesc}>
        <div className="settings-fields-grid">
          <label className="field">
            <span>{c.studyStart}</span>
            <input type="time" value={draft.studyStart} onChange={(event) => onChange('studyStart', event.target.value)} />
          </label>
          <label className="field">
            <span>{c.studyEnd}</span>
            <input type="time" value={draft.studyEnd} onChange={(event) => onChange('studyEnd', event.target.value)} />
          </label>
        </div>
        {studyHoursError && <p className="form-error" role="alert">{studyHoursError}</p>}
        <div className="settings-fields-grid">
          <label className="field">
            <span>{c.breakMinutes}</span>
            <select value={draft.breakMinutes} onChange={(event) => onChange('breakMinutes', Number(event.target.value))}>
              {[5, 10, 15, 20, 30].map((minutes) => (
                <option key={minutes} value={minutes}>{minutes} minutes</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{c.defaultDuration}</span>
            <select
              value={cal.defaultEventDurationMinutes}
              onChange={(event) => updateCal('defaultEventDurationMinutes', Number(event.target.value))}
            >
              {[30, 45, 60, 90, 120].map((minutes) => (
                <option key={minutes} value={minutes}>{minutes} minutes</option>
              ))}
            </select>
          </label>
        </div>
        <label className="field settings-field-half">
          <span>{c.defaultReminder}</span>
          <select value={cal.defaultReminder} onChange={(event) => updateCal('defaultReminder', event.target.value)}>
            <option value="">{c.noReminder}</option>
            <option value="At start time">At start time</option>
            <option value="15 minutes before">15 minutes before</option>
            <option value="30 minutes before">30 minutes before</option>
            <option value="1 hour before">1 hour before</option>
          </select>
        </label>
        <SettingsToggleRow
          id="cal-class-reminders"
          label={c.classReminders[0]}
          description={c.classReminders[1]}
          checked={draft.notificationPrefs.classScheduleReminders}
          onChange={(checked) => onChange('notificationPrefs', { ...draft.notificationPrefs, classScheduleReminders: checked })}
        />
        <SettingsToggleRow
          id="cal-show-deadlines"
          label={c.showDeadlines[0]}
          description={c.showDeadlines[1]}
          checked={cal.showTaskDeadlines}
          onChange={(checked) => updateCal('showTaskDeadlines', checked)}
        />
      </SettingsSectionCard>

      <SettingsSectionCard icon={<Globe size={19} />} title={c.timezoneTitle} description={c.timezoneDesc}>
        <label className="field settings-field-half">
          <span>{c.timezoneLabel}</span>
          <select value={cal.timezone} onChange={(event) => updateCal('timezone', event.target.value)}>
            <option value="auto">{c.timezoneAuto(localTz)}</option>
            {tzList.map((zone) => <option key={zone} value={zone}>{zone}</option>)}
          </select>
        </label>
        <div className="settings-preview-box">
          <span>{c.currentTimePreview} ({resolveTimezone(cal.timezone)})</span>
          <strong>{formatLongDate(todayISO(cal.timezone), previewPrefs)}</strong>
        </div>
        <p className="field-hint">{c.existingEventsNote}</p>
      </SettingsSectionCard>
    </div>
  )
}
