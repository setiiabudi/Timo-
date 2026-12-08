import { useState } from 'react'
import { Activity, BookOpenCheck, ChevronDown, Copy, Database, Download, FileText, HelpCircle, Info, LifeBuoy, ShieldCheck, Sparkles, Trash2 } from 'lucide-react'
import { estimateStorageBytes } from '../../data/storage'
import { appVersion } from '../../domain/i18n'
import type { SettingsCategoryId, SettingsCopy } from '../../domain/settings-copy'
import type { TimoData, UserSettings } from '../../domain/types'
import { Badge, Dialog } from '../UI'
import { SettingsSectionCard, SettingsToggleRow } from './SettingsControls'

export function PrivacyDataSection({
  data,
  draft,
  copy,
  onChange,
  onClearLearningHistory,
  onNavigateCategory,
  notify,
}: {
  data: TimoData
  draft: UserSettings
  copy: SettingsCopy
  onChange: <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => void
  onClearLearningHistory: () => void
  onNavigateCategory: (category: SettingsCategoryId) => void
  notify: (message: string) => void
}) {
  const [clearOpen, setClearOpen] = useState(false)
  const c = copy.privacy
  const sizeKb = (estimateStorageBytes(data) / 1024).toFixed(1)
  const historyTotal = data.learningActivity.length + data.learningChat.length + data.practiceAttempts.length

  const downloadMyData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      appVersion,
      schemaVersion: data.schemaVersion,
      settings: draft,
      tasks: data.tasks,
      events: data.events,
      learningGoal: data.learningGoal,
      learningPath: data.learningPath,
      learningMaterials: data.learningMaterials,
      practiceAttempts: data.practiceAttempts,
      learningActivity: data.learningActivity,
      learningChat: data.learningChat,
      expenses: data.expenses,
      dailySummaries: data.dailySummaries,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `timo-data-export-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
    notify(c.exportSuccess)
  }

  return (
    <div className="settings-section-stack">
      <SettingsSectionCard icon={<Database size={19} />} title={c.dataOverviewTitle} description={c.dataOverviewDesc}>
        <div className="privacy-stats-grid">
          <div><span>{c.storageStats.tasks}</span><strong>{data.tasks.length}</strong></div>
          <div><span>{c.storageStats.events}</span><strong>{data.events.length}</strong></div>
          <div><span>{c.storageStats.learning}</span><strong>{data.learningPath.length}</strong></div>
          <div><span>{c.storageStats.expenses}</span><strong>{data.expenses.length}</strong></div>
          <div><span>{c.storageStats.footprint}</span><strong>{sizeKb} KB</strong></div>
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard icon={<Download size={19} />} title={c.exportTitle} description={c.exportDesc}>
        <div>
          <button type="button" className="button button-secondary" onClick={downloadMyData}>
            <Download size={16} />
            {c.exportButton}
          </button>
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard icon={<Sparkles size={19} />} title={c.aiDataTitle} description={c.aiDataDesc}>
        <SettingsToggleRow
          id="privacy-ai-schedule-context"
          label={c.allowScheduleContext[0]}
          description={c.allowScheduleContext[1]}
          checked={draft.aiPrefs.allowScheduleContext}
          onChange={(checked) => onChange('aiPrefs', { ...draft.aiPrefs, allowScheduleContext: checked })}
        />
      </SettingsSectionCard>

      <SettingsSectionCard icon={<BookOpenCheck size={19} />} title={c.learningHistoryTitle} description={c.learningHistoryDesc}>
        <p className="settings-meta-line">
          {historyTotal > 0
            ? c.learningHistoryCount(data.learningActivity.length, data.learningChat.length, data.practiceAttempts.length)
            : c.clearHistoryEmpty}
        </p>
        <div>
          <button
            type="button"
            className="button button-danger-quiet"
            disabled={historyTotal === 0}
            onClick={() => setClearOpen(true)}
          >
            <Trash2 size={15} />
            {c.clearHistoryBtn}
          </button>
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard icon={<ShieldCheck size={19} />} title={c.accountDataTitle} description={c.accountDataDesc}>
        <div>
          <button type="button" className="button button-secondary" onClick={() => onNavigateCategory('security')}>
            {c.goToAccountSecurity}
          </button>
        </div>
      </SettingsSectionCard>

      {clearOpen && (
        <Dialog title={c.clearHistoryDialogTitle} onClose={() => setClearOpen(false)}>
          <div className="confirm-delete">
            <p>{c.clearHistoryDialogBody}</p>
            <div>
              <button type="button" className="button button-secondary" onClick={() => setClearOpen(false)}>
                {c.clearHistoryCancel}
              </button>
              <button
                type="button"
                className="button button-danger"
                onClick={() => {
                  onClearLearningHistory()
                  setClearOpen(false)
                  notify(c.clearHistorySuccess)
                }}
              >
                {c.clearHistoryConfirm}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  )
}

export function HelpSupportSection({
  settings,
  copy,
  notify,
}: {
  settings: UserSettings
  copy: SettingsCopy
  notify: (message: string) => void
}) {
  const [serverState, setServerState] = useState<'idle' | 'checking' | 'online' | 'offline'>('idle')
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [reportType, setReportType] = useState<'problem' | 'feedback' | 'question'>('problem')
  const [subject, setSubject] = useState('')
  const [details, setDetails] = useState('')
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true)
  const c = copy.help

  const checkServer = async () => {
    setServerState('checking')
    try {
      const response = await fetch('/api/health', { cache: 'no-store' })
      setServerState(response.ok ? 'online' : 'offline')
    } catch {
      setServerState('offline')
    }
  }

  const buildReportText = () => {
    const lines = [
      `Timo ${c.reportTypes[reportType]}`,
      `Summary: ${subject.trim() || '(none)'}`,
      '',
      details.trim() || '(no details provided)',
    ]
    if (includeDiagnostics) {
      lines.push(
        '',
        '--- Environment Diagnostics (non-sensitive) ---',
        `App version: ${appVersion}`,
        `Language: ${settings.language}`,
        `Theme: ${settings.theme}`,
        `Viewport: ${typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'unknown'}`,
      )
    }
    return lines.join('\n')
  }

  const copyReport = async () => {
    const content = buildReportText()
    try {
      await navigator.clipboard.writeText(content)
      notify(c.copiedToast)
    } catch {
      downloadReport()
    }
  }

  const downloadReport = () => {
    const blob = new Blob([buildReportText()], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `timo-${reportType}-report-${new Date().toISOString().slice(0, 10)}.txt`
    link.click()
    URL.revokeObjectURL(url)
    notify(c.downloadedToast)
  }

  return (
    <div className="settings-section-stack">
      <SettingsSectionCard icon={<LifeBuoy size={19} />} title={c.centerTitle} description={c.centerDesc}>
        <div className="help-guides-grid">
          {c.guides.map((guide) => (
            <article key={guide.title} className="help-guide-item">
              <strong>{guide.title}</strong>
              <p>{guide.body}</p>
            </article>
          ))}
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard icon={<HelpCircle size={19} />} title={c.faqTitle}>
        <div className="faq-list">
          {c.faqs.map((faq, index) => {
            const expanded = openFaq === index
            return (
              <div key={faq.q} className={`faq-item ${expanded ? 'open' : ''}`}>
                <button
                  type="button"
                  className="faq-trigger"
                  aria-expanded={expanded}
                  onClick={() => setOpenFaq(expanded ? null : index)}
                >
                  <span>{faq.q}</span>
                  <ChevronDown size={16} />
                </button>
                {expanded && <p className="faq-answer">{faq.a}</p>}
              </div>
            )
          })}
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard icon={<Activity size={19} />} title={c.diagnosticsTitle} description={c.diagnosticsDesc}>
        <div className="server-check-row">
          <button type="button" className="button button-secondary button-small" disabled={serverState === 'checking'} onClick={() => { void checkServer() }}>
            {serverState === 'checking' ? c.checkingServer : c.checkServerBtn}
          </button>
          {serverState === 'online' && <Badge tone="green">{c.serverOnline}</Badge>}
          {serverState === 'offline' && <Badge tone="red">{c.serverOffline}</Badge>}
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard icon={<FileText size={19} />} title={c.reportTitle} description={c.reportDesc}>
        <div className="settings-fields-grid">
          <label className="field">
            <span>{c.reportTypeLabel}</span>
            <select value={reportType} onChange={(event) => setReportType(event.target.value as 'problem' | 'feedback' | 'question')}>
              <option value="problem">{c.reportTypes.problem}</option>
              <option value="feedback">{c.reportTypes.feedback}</option>
              <option value="question">{c.reportTypes.question}</option>
            </select>
          </label>
          <label className="field">
            <span>{c.reportSubjectLabel}</span>
            <input value={subject} maxLength={140} onChange={(event) => setSubject(event.target.value)} placeholder={c.reportSubjectPlaceholder} />
          </label>
        </div>
        <label className="field">
          <span>{c.reportDetailsLabel}</span>
          <textarea rows={3} maxLength={2000} value={details} onChange={(event) => setDetails(event.target.value)} placeholder={c.reportDetailsPlaceholder} />
        </label>
        <label className="check-row">
          <input type="checkbox" checked={includeDiagnostics} onChange={(event) => setIncludeDiagnostics(event.target.checked)} />
          <span>{c.includeDiagnosticsLabel}</span>
        </label>
        <div className="report-action-row">
          <button type="button" className="button button-secondary" disabled={!subject.trim() && !details.trim()} onClick={() => { void copyReport() }}>
            <Copy size={15} />
            {c.copyReportBtn}
          </button>
          <button type="button" className="button button-secondary" disabled={!subject.trim() && !details.trim()} onClick={downloadReport}>
            <Download size={15} />
            {c.downloadReportBtn}
          </button>
        </div>
        <div className="settings-info-callout">
          <Info size={16} aria-hidden="true" />
          <p>{c.noBackendNotice}</p>
        </div>
      </SettingsSectionCard>
    </div>
  )
}

export function AboutTimoSection({ copy }: { copy: SettingsCopy }) {
  const c = copy.about
  return (
    <div className="settings-section-stack">
      <SettingsSectionCard className="about-hero-card" title="Timo">
        <div className="about-brand-row">
          <img className="about-brand-logo" src="/images/timo-logo.png" alt="Timo logo" />
          <div>
            <strong>Timo</strong>
            <p className="about-tagline">{c.tagline}</p>
            <p className="settings-description about-description">{c.description}</p>
          </div>
        </div>
      </SettingsSectionCard>
    </div>
  )
}
