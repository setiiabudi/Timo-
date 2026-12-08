import { useState } from 'react'
import { Bell, ChevronDown, House, Search, UserRound } from 'lucide-react'
import { CalendarGlyph } from './CalendarGlyph'
import { ExpensesNavigationGlyph, LearningNavigationGlyph, SettingsNavigationGlyph, TasksNavigationGlyph } from './SidebarNavigationGlyphs'
import { getAppCopy } from '../domain/i18n'
import type { TimoNotificationItem } from '../domain/notifications'
import type { LanguagePreference } from '../domain/types'

export type PageKey = 'home' | 'calendar' | 'tasks' | 'learning' | 'expenses' | 'settings'
export interface SearchResult { id: string; label: string; kind: string; page: PageKey }

export function AppShell({
  page,
  name,
  avatarDataUrl = '',
  language = 'en',
  search,
  results,
  notifications,
  onSearch,
  onSelectResult,
  onNavigate,
  onOpenNotification,
  children,
}: {
  page: PageKey
  name: string
  avatarDataUrl?: string
  language?: LanguagePreference
  search: string
  results: SearchResult[]
  notifications: TimoNotificationItem[]
  onSearch: (value: string) => void
  onSelectResult: (result: SearchResult) => void
  onNavigate: (page: PageKey) => void
  onOpenNotification?: (item: TimoNotificationItem) => void
  children: React.ReactNode
}) {
  const [showNotifications, setShowNotifications] = useState(false)
  const copy = getAppCopy(language)
  const links: Array<{ id: PageKey; label: string; icon: typeof House | typeof CalendarGlyph | typeof TasksNavigationGlyph | typeof LearningNavigationGlyph | typeof ExpensesNavigationGlyph }> = [
    { id: 'home', label: copy.nav.home, icon: House },
    { id: 'calendar', label: copy.nav.calendar, icon: CalendarGlyph },
    { id: 'tasks', label: copy.nav.tasks, icon: TasksNavigationGlyph },
    { id: 'learning', label: copy.nav.learning, icon: LearningNavigationGlyph },
    { id: 'expenses', label: copy.nav.expenses, icon: ExpensesNavigationGlyph },
  ]
  const firstName = name.trim().split(/\s+/)[0] ?? ''

  return <div className="app-frame">
    <a className="skip-link" href="#main">{copy.nav.skipToContent}</a>
    <div className="sidebar">
      <button className="brand" onClick={() => onNavigate('home')} aria-label="imo — Timo home">
        <img className="brand-mark" src="/images/timo-logo.png" alt="" /><span>imo</span>
      </button>
      <nav className="side-nav" aria-label="Primary navigation">
        {links.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-link nav-link-${id} ${page === id ? 'active' : ''}`} onClick={() => onNavigate(id)} aria-current={page === id ? 'page' : undefined}>
          <Icon size={20} strokeWidth={2.1} /><span>{label}</span>
        </button>)}
      </nav>
      <div className="sidebar-foot">
         <button className={`nav-link nav-link-settings ${page === 'settings' ? 'active' : ''}`} onClick={() => onNavigate('settings')} aria-current={page === 'settings' ? 'page' : undefined}><SettingsNavigationGlyph size={20} /><span>{copy.nav.settings}</span></button>
      </div>
    </div>
    <div className="workspace">
      <header className="topbar">
        <div className="global-search-wrap">
          <Search size={18} aria-hidden="true" />
          <input aria-label={copy.nav.searchAria} placeholder={copy.nav.searchPlaceholder} value={search} onChange={(event) => onSearch(event.target.value)} />
          {search.trim() && <div className="search-results" role="listbox" aria-label="Search results">
            {results.length ? results.slice(0, 6).map((result) => <button role="option" aria-selected="false" key={`${result.kind}-${result.id}`} onClick={() => onSelectResult(result)}><span>{result.label}</span><small>{result.kind}</small></button>) : <p>{copy.nav.noResults(search)}</p>}
          </div>}
        </div>
        <div className="top-actions">
          <div className="notification-wrap">
            <button className="icon-button notification-button" aria-label={`Notifications${notifications.length ? `, ${notifications.length} active reminders` : ''}`} aria-expanded={showNotifications} onClick={() => setShowNotifications((value) => !value)}><Bell size={19} />{notifications.length > 0 && <span className="notification-dot" />}</button>
            {showNotifications && <div className="notification-popover">
              <strong>{notifications.length ? copy.nav.comingUpSoon : copy.nav.allCaughtUp}</strong>
              {notifications.length ? <ul>{notifications.slice(0, 5).map((item) => <li key={item.id}>
                <button type="button" className="notification-item-btn" onClick={() => { setShowNotifications(false); onOpenNotification?.(item) ?? onNavigate(item.page) }}>{item.text}</button>
              </li>)}</ul> : <p>{copy.nav.noDeadlines(firstName)}</p>}
              <button className="text-action" onClick={() => { onNavigate('tasks'); setShowNotifications(false) }}>{copy.nav.reviewTasks}</button>
            </div>}
          </div>
          <button className="profile-chip" onClick={() => onNavigate('settings')}>
            <span className="avatar" aria-hidden="true">
              {avatarDataUrl ? <img className="avatar-image" src={avatarDataUrl} alt="" /> : <UserRound size={19} />}
            </span>
            <span className="sr-only">Open {name.trim() || 'profile'} and settings</span>
            <ChevronDown size={15} />
          </button>
        </div>
      </header>
      <main id="main" className="page-content" tabIndex={-1}>{children}</main>
      <nav className="mobile-nav" aria-label="Primary mobile navigation">
        {links.map(({ id, label, icon: Icon }) => <button key={id} className={`mobile-nav-link mobile-nav-link-${id} ${page === id ? 'active' : ''}`} onClick={() => onNavigate(id)} aria-current={page === id ? 'page' : undefined}><Icon size={20} /><span>{label}</span></button>)}
      </nav>
    </div>
  </div>
}
