import type { LanguagePreference } from './types'

export type SettingsCategoryId =
  | 'profile'
  | 'security'
  | 'notifications'
  | 'appearance'
  | 'ai'
  | 'calendar'
  | 'privacy'
  | 'help'
  | 'about'

export interface SettingsCopy {
  pageTitle: string
  pageSubtitle: string
  unsavedBanner: string
  saveChanges: string
  saving: string
  discardChanges: string
  savedToast: string
  saveFailed: string
  profileNotSet: string
  noEmailSet: string
  accountModeBadge: string
  navigationLabel: string
  categoriesLabel: string
  categories: Record<SettingsCategoryId, { label: string; title: string; description: string }>
  profile: {
    pictureTitle: string
    pictureDesc: string
    uploadPhoto: string
    changePhoto: string
    removePhoto: string
    noPhotoHint: string
    photoTooLargeError: string
    photoReadError: string
    identityTitle: string
    fullName: string
    fullNamePlaceholder: string
    fullNameHint: string
    email: string
    emailVerificationNote: string
    studentTitle: string
    studentDesc: string
    institution: string
    institutionPlaceholder: string
    major: string
    majorPlaceholder: string
    academicLevel: string
    academicLevelPlaceholder: string
    bio: string
    bioPlaceholder: string
  }
  security: {
    modeTitle: string
    modeDesc: string
    modeStatusLabel: string
    modeStatusValue: string
    passwordTitle: string
    passwordUnavailable: string
    emailStatusTitle: string
    currentEmail: string
    sessionsTitle: string
    sessionsDesc: string
    currentSessionLabel: string
    otherSessionLabel: string
    lastSeenLabel: string
    lastSeenUnknown: string
    sessionsLoading: string
    sessionsEmpty: string
    sessionsError: string
    sessionsRetry: string
    revokeTrigger: (label: string) => string
    revokeDialogTitle: string
    revokeDescription: string
    revokeConfirm: string
    revokeCancel: string
    revoking: string
    revokeError: string
    revokedToast: string
    signOutTitle: string
    signOutDescription: string
    signOutButton: string
    signingOut: string
    signOutError: string
    dangerTitle: string
    dangerDesc: string
    clearTrigger: string
    clearDialogTitle: string
    clearWarningHeading: string
    clearConsequences: string[]
    clearAckLabel: string
    clearConfirmPrompt: (word: string) => string
    clearConfirmWord: string
    clearCancel: string
    clearConfirmBtn: string
    clearing: string
    clearError: string
    clearedToast: string
  }
  notifications: {
    masterTitle: string
    masterLabel: string
    masterDesc: string
    timingLabel: string
    timingOptions: Array<{ value: number; label: string }>
    taskTitle: string
    taskReminders: [string, string]
    upcomingDeadlines: [string, string]
    overdueTasks: [string, string]
    scheduleTitle: string
    classReminders: [string, string]
    activityReminders: [string, string]
    learningTitle: string
    learningSchedule: [string, string]
    learningProgress: [string, string]
    expenseTitle: string
    dailyExpenseSummary: [string, string]
    generalTitle: string
    browserNotifications: [string, string]
    browserStatusLabel: string
    browserGranted: string
    browserDenied: string
    browserDefault: string
    browserUnsupported: string
    browserRequestBtn: string
    browserDeniedHint: string
    generalUpdates: [string, string]
    generalUpdatesNote: string
  }
  appearance: {
    themeTitle: string
    themeDesc: string
    themes: Record<'light' | 'dark' | 'system', [string, string]>
    languageTitle: string
    languageDesc: string
    languages: Record<'en' | 'id', [string, string]>
    formattingTitle: string
    formattingDesc: string
    dateFormatLabel: string
    dateFormats: Record<'locale' | 'dmy' | 'mdy' | 'ymd', string>
    timeFormatLabel: string
    timeFormats: Record<'12h' | '24h', string>
    weekStartLabel: string
    weekStarts: Record<'0' | '1', string>
    weekStartSyncNote: string
    previewLabel: string
  }
  ai: {
    styleTitle: string
    styleDesc: string
    responseStyleLabel: string
    responseStyles: Record<'concise' | 'balanced' | 'detailed', [string, string]>
    explanationLevelLabel: string
    explanationLevels: Record<'beginner' | 'intermediate' | 'advanced', [string, string]>
    automationTitle: string
    autoPriority: [string, string]
    learningRecommendations: [string, string]
    autoPrepareMaterials: [string, string]
    assistantSuggestions: [string, string]
    securityNotice: string
  }
  calendar: {
    viewTitle: string
    viewDesc: string
    defaultViewLabel: string
    views: Record<'Month' | 'Week' | 'Day', string>
    weekStartLabel: string
    weekStartHint: string
    scheduleTitle: string
    scheduleDesc: string
    studyStart: string
    studyEnd: string
    studyHoursError: string
    breakMinutes: string
    defaultDuration: string
    defaultReminder: string
    noReminder: string
    classReminders: [string, string]
    showDeadlines: [string, string]
    timezoneTitle: string
    timezoneDesc: string
    timezoneLabel: string
    timezoneAuto: (detected: string) => string
    currentTimePreview: string
    existingEventsNote: string
  }
  privacy: {
    dataOverviewTitle: string
    dataOverviewDesc: string
    storageStats: { tasks: string; events: string; learning: string; expenses: string; footprint: string }
    exportTitle: string
    exportDesc: string
    exportButton: string
    exportSuccess: string
    aiDataTitle: string
    aiDataDesc: string
    allowScheduleContext: [string, string]
    learningHistoryTitle: string
    learningHistoryDesc: string
    learningHistoryCount: (activities: number, chats: number, attempts: number) => string
    clearHistoryBtn: string
    clearHistoryEmpty: string
    clearHistoryDialogTitle: string
    clearHistoryDialogBody: string
    clearHistoryConfirm: string
    clearHistoryCancel: string
    clearHistorySuccess: string
    accountDataTitle: string
    accountDataDesc: string
    goToAccountSecurity: string
  }
  help: {
    centerTitle: string
    centerDesc: string
    guides: Array<{ title: string; body: string }>
    faqTitle: string
    faqs: Array<{ q: string; a: string }>
    diagnosticsTitle: string
    diagnosticsDesc: string
    checkServerBtn: string
    checkingServer: string
    serverOnline: string
    serverOffline: string
    reportTitle: string
    reportDesc: string
    reportTypeLabel: string
    reportTypes: Record<'problem' | 'feedback' | 'question', string>
    reportSubjectLabel: string
    reportSubjectPlaceholder: string
    reportDetailsLabel: string
    reportDetailsPlaceholder: string
    includeDiagnosticsLabel: string
    copyReportBtn: string
    downloadReportBtn: string
    copiedToast: string
    downloadedToast: string
    noBackendNotice: string
  }
  about: {
    tagline: string
    description: string
  }
}

const en: SettingsCopy = {
  pageTitle: 'Settings',
  pageSubtitle: 'Manage your profile, preferences, privacy, and Timo workspace.',
  unsavedBanner: 'You have unsaved changes.',
  saveChanges: 'Save changes',
  saving: 'Saving…',
  discardChanges: 'Discard',
  savedToast: 'Your settings have been saved.',
  saveFailed: 'Your settings could not be saved. Try again.',
  profileNotSet: 'Your profile',
  noEmailSet: 'No account email available',
  accountModeBadge: 'Supabase account',
  navigationLabel: 'Settings navigation',
  categoriesLabel: 'Settings categories',
  categories: {
    profile: { label: 'My Profile', title: 'My Profile', description: 'Personalize how Timo addresses you and keep your optional student details up to date.' },
    security: { label: 'Account & Security', title: 'Account & Security', description: 'Review your account email and device sessions, sign out, or clear your workspace without deleting your account.' },
    notifications: { label: 'Notifications', title: 'Notifications', description: 'Control which real reminders Timo shows for your tasks, classes, learning, and expenses.' },
    appearance: { label: 'Appearance', title: 'Appearance', description: 'Customize theme, language, date and time formatting, and week start across all pages.' },
    ai: { label: 'AI Preferences', title: 'AI Preferences', description: 'Adjust how Timo’s AI explains concepts, structures answers, and assists your tasks and study plan.' },
    calendar: { label: 'Calendar & Schedule', title: 'Calendar & Schedule', description: 'Configure default calendar views, study hours, default event settings, and timezone.' },
    privacy: { label: 'Privacy & Data', title: 'Privacy & Data', description: 'Inspect your synced workspace, export loaded records, manage AI context, or clear learning history.' },
    help: { label: 'Help & Support', title: 'Help & Support', description: 'Find guides, read FAQs, check API availability, or prepare a diagnostic report.' },
    about: { label: 'About Timo', title: 'About Timo', description: 'Learn what Timo does and how it brings everyday student planning together.' },
  },
  profile: {
    pictureTitle: 'Profile Picture',
    pictureDesc: 'Saved with your synced account profile and displayed in your Timo header.',
    uploadPhoto: 'Upload photo',
    changePhoto: 'Change photo',
    removePhoto: 'Remove',
    noPhotoHint: 'No profile picture uploaded yet. PNG, JPG, or WebP supported.',
    photoTooLargeError: 'Please choose an image file smaller than 5 MB.',
    photoReadError: 'This image could not be processed. Try another PNG or JPG file.',
    identityTitle: 'Personal Information',
    fullName: 'Full Name',
    fullNamePlaceholder: 'Enter your full name',
    fullNameHint: 'Used in your Home and Learning Path greetings.',
    email: 'Email Address',
    emailVerificationNote: 'This is your Supabase Auth email. Changing it requires a separate verified email-change flow, which is not available in these settings.',
    studentTitle: 'Student Information',
    studentDesc: 'Optional academic details saved with your profile.',
    institution: 'School / University',
    institutionPlaceholder: 'Optional',
    major: 'Major / Program',
    majorPlaceholder: 'Optional',
    academicLevel: 'Year / Semester',
    academicLevelPlaceholder: 'Optional',
    bio: 'Bio',
    bioPlaceholder: 'Write a short note about yourself or your current focus (optional)',
  },
  security: {
    modeTitle: 'Account & Storage Mode',
    modeDesc: 'Supabase Auth manages your sign-in. Your workspace is synced to your account; check the sync status before leaving or switching devices.',
    modeStatusLabel: 'Current mode',
    modeStatusValue: 'Authenticated account with cloud sync',
    passwordTitle: 'Password & Email Verification',
    passwordUnavailable: 'Passwords and email verification are managed by Supabase Auth, not your editable profile. Credential changes require a separate verified flow and are not available on this page.',
    emailStatusTitle: 'Account Email',
    currentEmail: 'Supabase Auth email',
    sessionsTitle: 'Active Sessions',
    sessionsDesc: 'Review your registered active device sessions. Revoking a selected other session blocks its workspace access; use Sign Out for this device.',
    currentSessionLabel: 'This device',
    otherSessionLabel: 'Other device',
    lastSeenLabel: 'Last seen',
    lastSeenUnknown: 'Last seen time unavailable',
    sessionsLoading: 'Loading device sessions…',
    sessionsEmpty: 'No device sessions to display.',
    sessionsError: 'Device sessions could not be loaded. Try again.',
    sessionsRetry: 'Retry',
    revokeTrigger: (label) => `Revoke session: ${label}`,
    revokeDialogTitle: 'Revoke this device session?',
    revokeDescription: 'Only the selected session will lose access to your Timo workspace. Your current session and other devices will not be revoked.',
    revokeConfirm: 'Revoke selected session',
    revokeCancel: 'Cancel',
    revoking: 'Revoking…',
    revokeError: 'This session could not be revoked. Try again.',
    revokedToast: 'The selected device session has been revoked.',
    signOutTitle: 'Sign Out',
    signOutDescription: 'Sign out of Supabase Auth on this device only. Your account and synced workspace are not deleted, and other devices remain signed in. Wait for pending sync changes before leaving.',
    signOutButton: 'Sign out of this device',
    signingOut: 'Signing out…',
    signOutError: 'Sign-out failed. Try again.',
    dangerTitle: 'Clear Workspace',
    dangerDesc: 'Permanently clear your synced workspace data. This is not account deletion and does not sign you out.',
    clearTrigger: 'Clear workspace',
    clearDialogTitle: 'Permanently clear your workspace?',
    clearWarningHeading: 'Workspace clearing cannot be undone.',
    clearConsequences: [
      'Your workspace profile details and preferences will be reset.',
      'Your tasks, checklists, and scheduled work blocks will be removed.',
      'Your calendar classes, events, and imported schedules will be removed.',
      'Your learning goals, modules, materials, chats, and expenses will be cleared from your synced workspace.',
      'Your Supabase Auth account and email remain. You will stay signed in.',
    ],
    clearAckLabel: 'I understand that my synced Timo workspace data will be permanently cleared. My account will not be deleted.',
    clearConfirmPrompt: (word) => `Type ${word} to confirm workspace clearing`,
    clearConfirmWord: 'CLEAR',
    clearCancel: 'Keep my workspace',
    clearConfirmBtn: 'Permanently clear workspace',
    clearing: 'Clearing workspace…',
    clearError: 'Your workspace could not be cleared. Your account is unchanged. Try again.',
    clearedToast: 'Your workspace has been cleared. Your account is still active.',
  },
  notifications: {
    masterTitle: 'Notification Controls',
    masterLabel: 'Enable Timo reminders',
    masterDesc: 'Master switch for the topbar notification bell and browser alerts.',
    timingLabel: 'Reminder window',
    timingOptions: [
      { value: 15, label: '15 minutes ahead' },
      { value: 60, label: '1 hour ahead' },
      { value: 1440, label: '1 day ahead' },
      { value: 4320, label: '3 days ahead' },
    ],
    taskTitle: 'Task Notifications',
    taskReminders: ['Task Reminders', 'Notify for scheduled task work sessions happening today.'],
    upcomingDeadlines: ['Upcoming Deadline Reminders', 'Show pending tasks whose deadlines fall inside your reminder window.'],
    overdueTasks: ['Overdue Task Notifications', 'Highlight pending tasks whose deadlines have already passed.'],
    scheduleTitle: 'Schedule Notifications',
    classReminders: ['Class Schedule Reminders', 'Remind you about upcoming Class events on your calendar.'],
    activityReminders: ['Upcoming Activity Reminders', 'Remind you about meetings, exams, activities, and other events.'],
    learningTitle: 'Learning Notifications',
    learningSchedule: ['Learning Schedule Reminders', 'Notify for scheduled Study and Learning Path calendar blocks.'],
    learningProgress: ['Learning Progress Reminders', 'Remind you of your next active or unfinished learning module.'],
    expenseTitle: 'Expense Notifications',
    dailyExpenseSummary: ['Daily Expense Summary', 'Generate yesterday’s rule-based summary and show spending reminders when transactions exist.'],
    generalTitle: 'General Notifications',
    browserNotifications: ['Browser Notifications', 'Use native browser notifications when reminders are active and permission is granted.'],
    browserStatusLabel: 'Browser permission',
    browserGranted: 'Allowed by browser',
    browserDenied: 'Blocked by browser',
    browserDefault: 'Not requested yet',
    browserUnsupported: 'Not supported in this browser',
    browserRequestBtn: 'Request permission',
    browserDeniedHint: 'Permission is blocked in your browser settings. Allow notifications for this site in your browser address bar, then re-enable this toggle.',
    generalUpdates: ['General Updates', 'Show informational workspace updates when available.'],
    generalUpdatesNote: 'Timo only displays real reminders generated from your actual saved items.',
  },
  appearance: {
    themeTitle: 'Theme',
    themeDesc: 'Choose light mode, dark mode, or match your device appearance automatically.',
    themes: {
      light: ['Light', 'Bright white and soft blue surfaces (default).'],
      dark: ['Dark', 'Low-glare navy surfaces for evening study.'],
      system: ['System Default', 'Follows your operating system light/dark preference.'],
    },
    languageTitle: 'Language',
    languageDesc: 'Switch interface labels and date localization across supported Timo pages.',
    languages: {
      en: ['English', 'Use English across Timo’s interface.'],
      id: ['Bahasa Indonesia', 'Gunakan Bahasa Indonesia pada antarmuka Timo.'],
    },
    formattingTitle: 'Date, Time & Week Formatting',
    formattingDesc: 'Applied consistently across Calendar, Tasks, Dashboard, Learning Path, and Expenses.',
    dateFormatLabel: 'Date format',
    dateFormats: {
      locale: 'Regional default (e.g. Dec 6, 2026)',
      dmy: 'Day Month Year (e.g. 6 Dec 2026)',
      mdy: 'Month Day, Year (e.g. Dec 6, 2026)',
      ymd: 'ISO Year-Month-Day (2026-12-06)',
    },
    timeFormatLabel: 'Time format',
    timeFormats: { '12h': '12-hour (2:30 PM)', '24h': '24-hour (14:30)' },
    weekStartLabel: 'Start of week',
    weekStarts: { '0': 'Sunday', '1': 'Monday' },
    weekStartSyncNote: 'Synced with Week Starts On in Calendar & Schedule.',
    previewLabel: 'Live preview',
  },
  ai: {
    styleTitle: 'AI Response & Explanation',
    styleDesc: 'Used by Timo’s AI Learning Path generator, Study Material writer, Study Planner, and Learning Assistant.',
    responseStyleLabel: 'AI Response Style',
    responseStyles: {
      concise: ['Concise', 'Short, direct explanations and bullet-focused answers.'],
      balanced: ['Balanced', 'Clear, well-paced answers with practical context.'],
      detailed: ['Detailed', 'Thorough step-by-step walkthroughs and deeper reasoning.'],
    },
    explanationLevelLabel: 'Explanation Level',
    explanationLevels: {
      beginner: ['Beginner-friendly', 'Plain language, defined terms, and intuitive analogies.'],
      intermediate: ['Intermediate', 'Practical clarity paired with standard terminology.'],
      advanced: ['Advanced', 'Technical precision and deeper edge-case reasoning.'],
    },
    automationTitle: 'AI Assistance & Automation',
    autoPriority: ['Automatic Task Priority Analysis', 'Automatically rank and badge tasks when you add or edit them. When off, use "Re-analyze my tasks" manually.'],
    learningRecommendations: ['AI Learning Recommendations', 'Show "Next up" and "AI pick" module suggestions in Learning Path and Progress.'],
    autoPrepareMaterials: ['Auto-prepare module study materials', 'Automatically generate study materials when opening a module. Turn off to generate manually on demand.'],
    assistantSuggestions: ['AI Learning Assistant starter prompts', 'Show quick question suggestions inside the AI Learning Assistant chat.'],
    securityNotice: 'API keys are managed strictly on the server environment (.env) and are never exposed or editable in browser settings. Opening Settings never sends AI requests.',
  },
  calendar: {
    viewTitle: 'Calendar Layout',
    viewDesc: 'Choose your default view when opening Calendar. Changing defaults never modifies existing events.',
    defaultViewLabel: 'Default Calendar View',
    views: { Month: 'Month', Week: 'Week', Day: 'Day' },
    weekStartLabel: 'Week Starts On',
    weekStartHint: 'Synced with Appearance → Start of Week.',
    scheduleTitle: 'Schedule Preferences',
    scheduleDesc: 'Control preferred study hours used by Task & Study Planners and defaults for new events.',
    studyStart: 'Preferred study start',
    studyEnd: 'Preferred study end',
    studyHoursError: 'Preferred study end time must be later than start time.',
    breakMinutes: 'Break between study blocks',
    defaultDuration: 'Default event duration',
    defaultReminder: 'Default reminder for new events',
    noReminder: 'No default reminder',
    classReminders: ['Class Schedule Reminders', 'Synced with Notifications → Class Schedule Reminders.'],
    showDeadlines: ['Show task deadlines on calendar', 'Display pending task deadlines alongside scheduled activities and calendar dots.'],
    timezoneTitle: 'Timezone',
    timezoneDesc: 'Used for current-day detection, greetings, and timestamp formatting.',
    timezoneLabel: 'Active timezone',
    timezoneAuto: (detected) => `Local device timezone (${detected})`,
    currentTimePreview: 'Current date in selected timezone',
    existingEventsNote: 'Existing events keep their saved dates, times, and reminders.',
  },
  privacy: {
    dataOverviewTitle: 'Data Management',
    dataOverviewDesc: 'Your account workspace is synced with Supabase. These counts describe the data currently loaded on this device; check sync status for pending or failed changes.',
    storageStats: { tasks: 'Tasks', events: 'Schedule events', learning: 'Learning modules', expenses: 'Expenses', footprint: 'Loaded data size' },
    exportTitle: 'Download My Data',
    exportDesc: 'Download a JSON copy of the workspace currently loaded on this device, including unsaved settings shown here. It is not a complete Supabase Auth account export.',
    exportButton: 'Download my data (.json)',
    exportSuccess: 'Your Timo data export has started downloading.',
    aiDataTitle: 'AI Data Preferences',
    aiDataDesc: 'AI features send relevant content to Timo’s server when you import a schedule, generate a learning path, material, or study plan, or use the Learning Assistant. Enabled automation may generate materials when you open a module.',
    allowScheduleContext: ['Include task deadlines & calendar events in Smart Study Plan', 'Allow Smart Study Plan AI prompts to see your upcoming deadlines and classes. Turn off to generate topic-only focus plans.'],
    learningHistoryTitle: 'Learning History',
    learningHistoryDesc: 'Clear recorded learning activities, AI assistant chat messages, and practice quiz attempts while keeping your learning goal and modules.',
    learningHistoryCount: (activities, chats, attempts) => `${activities} activity logs · ${chats} assistant messages · ${attempts} practice attempts`,
    clearHistoryBtn: 'Clear learning history',
    clearHistoryEmpty: 'No learning history recorded yet.',
    clearHistoryDialogTitle: 'Clear learning history?',
    clearHistoryDialogBody: 'This removes learning activities, AI assistant chats, and practice attempts from your workspace and queues the change for sync. Your tasks, calendar, and expenses are untouched.',
    clearHistoryConfirm: 'Clear learning history',
    clearHistoryCancel: 'Cancel',
    clearHistorySuccess: 'Learning history cleared on this device; check sync status for cloud confirmation.',
    accountDataTitle: 'Workspace Clearing',
    accountDataDesc: 'Use the confirmed flow in Account & Security to permanently clear your synced workspace. This does not delete your account or sign you out.',
    goToAccountSecurity: 'Open Account & Security',
  },
  help: {
    centerTitle: 'Help Center',
    centerDesc: 'Quick guides for Timo’s core features based on how the app works today.',
    guides: [
      { title: 'Tasks & Priority Analysis', body: 'Add deadlines, estimated duration, difficulty, and grade weight. Timo ranks pending tasks using urgency, workload, and your study hours.' },
      { title: 'Calendar & Schedule Import', body: 'Switch between Month, Week, and Day views. Inside Add schedule → Import file, upload a PDF or image class schedule to review before saving.' },
      { title: 'Learning Path & AI Assistant', body: 'Create a goal to generate modules, open any module for explanations and practice quizzes, and use Smart Study Plan to fit blocks around your schedule.' },
      { title: 'Expenses Tracking', body: 'Record Indonesian Rupiah (IDR) transactions, inspect category totals, and generate rule-based daily summaries.' },
    ],
    faqTitle: 'Frequently Asked Questions',
    faqs: [
      { q: 'Where is my Timo data stored?', a: 'Supabase Auth manages your account, and your workspace syncs to Supabase. Check sync status for pending changes or errors. Clearing browser data does not delete your cloud workspace; use Clear Workspace for that.' },
      { q: 'Why do AI features sometimes show an unavailable notice?', a: 'AI features require an authenticated session, a reachable Timo server, and a configured AI service. Check your connection and sign-in status, then try again. Cloud sync also needs a connection.' },
      { q: 'Why are Browser Notifications not firing?', a: 'Browser Notifications require both the toggle to be ON and explicit permission granted by your browser for this site.' },
      { q: 'Does changing Calendar defaults change old events?', a: 'No. Default view, default reminder, and default duration only affect new events and how the calendar opens.' },
    ],
    diagnosticsTitle: 'Service Connection Check',
    diagnosticsDesc: 'Check whether Timo’s API server (/api/health) is reachable. This does not verify your account session or cloud sync.',
    checkServerBtn: 'Check server status',
    checkingServer: 'Checking…',
    serverOnline: 'API server is reachable (HTTP 200 OK).',
    serverOffline: 'Could not reach the API server right now.',
    reportTitle: 'Report a Problem / Feedback',
    reportDesc: 'Timo does not have a remote support or feedback backend configured yet, so messages are not automatically sent to a server. You can compose a structured report here and copy or download it.',
    reportTypeLabel: 'Type',
    reportTypes: { problem: 'Report a problem', feedback: 'Feedback & suggestion', question: 'Support question' },
    reportSubjectLabel: 'Summary',
    reportSubjectPlaceholder: 'Briefly describe the issue or suggestion',
    reportDetailsLabel: 'Details',
    reportDetailsPlaceholder: 'Steps to reproduce, what you expected, or your idea...',
    includeDiagnosticsLabel: 'Include non-sensitive app environment info (version, theme, language, viewport)',
    copyReportBtn: 'Copy report',
    downloadReportBtn: 'Download report (.txt)',
    copiedToast: 'Report copied to clipboard.',
    downloadedToast: 'Report file downloaded.',
    noBackendNotice: 'Note: No external ticket is submitted automatically—share the copied or downloaded report with your support contact.',
  },
  about: {
    tagline: 'A Better Way to Manage Your Day.',
    description: 'Timo was created because students often manage tasks, class schedules, learning goals, and expenses in separate places. When these things are disconnected, deadlines and priorities are easy to miss, while planning a productive day becomes harder.\n\nTimo brings these needs together in one daily-planning website. Students can record tasks and review priority insights, organize classes and activities in the calendar, build a Learning Path with AI-assisted materials and practice, create a Smart Study Plan that adapts to their schedule, and track expenses in Indonesian Rupiah. In one workspace, Timo helps students choose what to focus on, plan their activities, follow learning progress, and understand their spending more consistently.',
  },
}

const id: SettingsCopy = {
  pageTitle: 'Pengaturan',
  pageSubtitle: 'Kelola profil, preferensi, privasi, dan ruang kerja Timo milikmu.',
  unsavedBanner: 'Ada perubahan yang belum disimpan.',
  saveChanges: 'Simpan perubahan',
  saving: 'Menyimpan…',
  discardChanges: 'Batalkan',
  savedToast: 'Pengaturanmu telah disimpan.',
  saveFailed: 'Pengaturanmu tidak dapat disimpan. Coba lagi.',
  profileNotSet: 'Profilmu',
  noEmailSet: 'Email akun tidak tersedia',
  accountModeBadge: 'Akun Supabase',
  navigationLabel: 'Navigasi pengaturan',
  categoriesLabel: 'Kategori pengaturan',
  categories: {
    profile: { label: 'Profil Saya', title: 'Profil Saya', description: 'Atur identitas tampilanmu di Timo dan informasi pendidikan opsional.' },
    security: { label: 'Akun & Keamanan', title: 'Akun & Keamanan', description: 'Tinjau email akun dan sesi perangkat, keluar, atau kosongkan ruang kerja tanpa menghapus akun.' },
    notifications: { label: 'Notifikasi', title: 'Notifikasi', description: 'Kendalikan pengingat nyata yang ditampilkan Timo untuk tugas, jadwal, belajar, dan pengeluaran.' },
    appearance: { label: 'Tampilan', title: 'Tampilan', description: 'Sesuaikan tema, bahasa, format tanggal/waktu, dan awal minggu di seluruh aplikasi.' },
    ai: { label: 'Preferensi AI', title: 'Preferensi AI', description: 'Atur gaya jawaban, tingkat penjelasan, dan perilaku otomatis fitur AI Timo.' },
    calendar: { label: 'Kalender & Jadwal', title: 'Kalender & Jadwal', description: 'Atur tampilan kalender bawaan, jam belajar, pengingat default, dan zona waktu.' },
    privacy: { label: 'Privasi & Data', title: 'Privasi & Data', description: 'Tinjau ruang kerja tersinkron, unduh data yang dimuat, atur konteks AI, atau hapus riwayat belajar.' },
    help: { label: 'Bantuan & Dukungan', title: 'Bantuan & Dukungan', description: 'Baca panduan fitur, FAQ, cek koneksi server, atau buat laporan masalah.' },
    about: { label: 'Tentang Timo', title: 'Tentang Timo', description: 'Kenali tujuan Timo dan cara fitur-fiturnya menyatukan perencanaan harian mahasiswa.' },
  },
  profile: {
    pictureTitle: 'Foto Profil',
    pictureDesc: 'Disimpan bersama profil akun yang tersinkron dan ditampilkan di header Timo.',
    uploadPhoto: 'Unggah foto',
    changePhoto: 'Ganti foto',
    removePhoto: 'Hapus',
    noPhotoHint: 'Belum ada foto profil. Mendukung PNG, JPG, atau WebP.',
    photoTooLargeError: 'Pilih file gambar berukuran kurang dari 5 MB.',
    photoReadError: 'Gambar tidak dapat diproses. Coba file PNG atau JPG lain.',
    identityTitle: 'Informasi Pribadi',
    fullName: 'Nama Lengkap',
    fullNamePlaceholder: 'Masukkan nama lengkapmu',
    fullNameHint: 'Digunakan pada sapaan di Beranda dan Jalur Belajar.',
    email: 'Alamat Email',
    emailVerificationNote: 'Ini adalah email Supabase Auth milikmu. Perubahannya memerlukan alur perubahan email terverifikasi terpisah yang belum tersedia di pengaturan ini.',
    studentTitle: 'Informasi Mahasiswa / Pelajar',
    studentDesc: 'Informasi pendidikan opsional yang disimpan bersama profilmu.',
    institution: 'Sekolah / Universitas',
    institutionPlaceholder: 'Opsional',
    major: 'Jurusan / Program Studi',
    majorPlaceholder: 'Opsional',
    academicLevel: 'Tahun / Semester',
    academicLevelPlaceholder: 'Opsional',
    bio: 'Bio',
    bioPlaceholder: 'Tulis deskripsi singkat tentang dirimu atau fokusmu saat ini (opsional)',
  },
  security: {
    modeTitle: 'Mode Akun & Penyimpanan',
    modeDesc: 'Supabase Auth mengelola proses masukmu. Ruang kerja disinkronkan ke akunmu; periksa status sinkronisasi sebelum keluar atau berganti perangkat.',
    modeStatusLabel: 'Mode saat ini',
    modeStatusValue: 'Akun terautentikasi dengan sinkronisasi cloud',
    passwordTitle: 'Password & Verifikasi Email',
    passwordUnavailable: 'Password dan verifikasi email dikelola Supabase Auth, bukan profil yang dapat diedit. Perubahan kredensial memerlukan alur terverifikasi terpisah dan belum tersedia di halaman ini.',
    emailStatusTitle: 'Email Akun',
    currentEmail: 'Email Supabase Auth',
    sessionsTitle: 'Sesi Aktif',
    sessionsDesc: 'Tinjau sesi perangkat aktif yang terdaftar. Mencabut sesi perangkat lain yang dipilih akan memblokir akses ruang kerjanya; gunakan Keluar untuk perangkat ini.',
    currentSessionLabel: 'Perangkat ini',
    otherSessionLabel: 'Perangkat lain',
    lastSeenLabel: 'Terakhir aktif',
    lastSeenUnknown: 'Waktu terakhir aktif tidak tersedia',
    sessionsLoading: 'Memuat sesi perangkat…',
    sessionsEmpty: 'Belum ada sesi perangkat untuk ditampilkan.',
    sessionsError: 'Sesi perangkat tidak dapat dimuat. Coba lagi.',
    sessionsRetry: 'Coba lagi',
    revokeTrigger: (label) => `Cabut sesi: ${label}`,
    revokeDialogTitle: 'Cabut sesi perangkat ini?',
    revokeDescription: 'Hanya sesi yang dipilih yang akan kehilangan akses ke ruang kerja Timo. Sesi saat ini dan perangkat lain tidak akan dicabut.',
    revokeConfirm: 'Cabut sesi yang dipilih',
    revokeCancel: 'Batal',
    revoking: 'Mencabut…',
    revokeError: 'Sesi ini tidak dapat dicabut. Coba lagi.',
    revokedToast: 'Sesi perangkat yang dipilih telah dicabut.',
    signOutTitle: 'Keluar (Sign Out)',
    signOutDescription: 'Keluar dari Supabase Auth hanya pada perangkat ini. Akun dan ruang kerja tersinkron tidak dihapus, dan perangkat lain tetap masuk. Tunggu perubahan tersinkron sebelum keluar.',
    signOutButton: 'Keluar dari perangkat ini',
    signingOut: 'Keluar…',
    signOutError: 'Gagal keluar. Coba lagi.',
    dangerTitle: 'Kosongkan Ruang Kerja',
    dangerDesc: 'Kosongkan data ruang kerja tersinkron secara permanen. Ini bukan penghapusan akun dan tidak membuatmu keluar.',
    clearTrigger: 'Kosongkan ruang kerja',
    clearDialogTitle: 'Kosongkan ruang kerjamu secara permanen?',
    clearWarningHeading: 'Pengosongan ruang kerja tidak dapat dibatalkan.',
    clearConsequences: [
      'Detail profil ruang kerja dan preferensi akan diatur ulang.',
      'Tugas, daftar periksa, dan sesi kerja terjadwal akan dihapus.',
      'Kelas, acara kalender, dan jadwal impor akan dihapus.',
      'Tujuan belajar, modul, materi, chat, dan pengeluaran akan dikosongkan dari ruang kerja tersinkron.',
      'Akun dan email Supabase Auth tetap ada. Kamu tetap masuk.',
    ],
    clearAckLabel: 'Saya memahami bahwa data ruang kerja Timo yang tersinkron akan dikosongkan secara permanen. Akun saya tidak akan dihapus.',
    clearConfirmPrompt: (word) => `Ketik ${word} untuk mengonfirmasi pengosongan ruang kerja`,
    clearConfirmWord: 'KOSONGKAN',
    clearCancel: 'Pertahankan ruang kerjaku',
    clearConfirmBtn: 'Kosongkan ruang kerja permanen',
    clearing: 'Mengosongkan ruang kerja…',
    clearError: 'Ruang kerjamu tidak dapat dikosongkan. Akunmu tidak berubah. Coba lagi.',
    clearedToast: 'Ruang kerjamu telah dikosongkan. Akunmu tetap aktif.',
  },
  notifications: {
    masterTitle: 'Kontrol Notifikasi',
    masterLabel: 'Aktifkan pengingat Timo',
    masterDesc: 'Sakelar utama untuk lonceng notifikasi di bilah atas dan notifikasi browser.',
    timingLabel: 'Jendela waktu pengingat',
    timingOptions: [
      { value: 15, label: '15 menit sebelumnya' },
      { value: 60, label: '1 jam sebelumnya' },
      { value: 1440, label: '1 hari sebelumnya' },
      { value: 4320, label: '3 hari sebelumnya' },
    ],
    taskTitle: 'Notifikasi Tugas',
    taskReminders: ['Pengingat Tugas', 'Ingatkan sesi kerja tugas terjadwal untuk hari ini.'],
    upcomingDeadlines: ['Pengingat Tenggat Mendatang', 'Tampilkan tugas tertunda yang tenggatnya masuk jendela pengingat.'],
    overdueTasks: ['Notifikasi Tugas Terlambat', 'Tampilkan tugas tertunda yang sudah melewati tenggat waktu.'],
    scheduleTitle: 'Notifikasi Jadwal',
    classReminders: ['Pengingat Jadwal Kelas', 'Ingatkan jadwal kelas mendatang di kalendermu.'],
    activityReminders: ['Pengingat Aktivitas Mendatang', 'Ingatkan rapat, ujian, aktivitas, dan acara kalender lainnya.'],
    learningTitle: 'Notifikasi Belajar',
    learningSchedule: ['Pengingat Jadwal Belajar', 'Ingatkan blok waktu belajar yang terjadwal di kalender.'],
    learningProgress: ['Pengingat Progres Belajar', 'Ingatkan modul belajar aktif atau belum selesai berikutnya.'],
    expenseTitle: 'Notifikasi Pengeluaran',
    dailyExpenseSummary: ['Ringkasan Pengeluaran Harian', 'Buat ringkasan harian berbasis aturan dan tampilkan pengingat saat ada transaksi.'],
    generalTitle: 'Notifikasi Umum',
    browserNotifications: ['Notifikasi Browser', 'Kirim notifikasi asli browser saat pengingat aktif dan izin telah diberikan.'],
    browserStatusLabel: 'Izin browser',
    browserGranted: 'Diizinkan oleh browser',
    browserDenied: 'Diblokir oleh browser',
    browserDefault: 'Belum diminta',
    browserUnsupported: 'Tidak didukung di browser ini',
    browserRequestBtn: 'Minta izin browser',
    browserDeniedHint: 'Izin notifikasi diblokir di pengaturan browsermu. Izinkan notifikasi untuk situs ini dari bilah alamat browser, lalu aktifkan kembali.',
    generalUpdates: ['Pembaruan Umum', 'Tampilkan informasi pembaruan ruang kerja bila tersedia.'],
    generalUpdatesNote: 'Timo hanya menampilkan pengingat nyata dari data yang benar-benar kamu simpan.',
  },
  appearance: {
    themeTitle: 'Tema',
    themeDesc: 'Pilih tampilan terang, gelap, atau ikuti tema sistem perangkat secara otomatis.',
    themes: {
      light: ['Light', 'Tampilan terang putih dan biru lembut (default).'],
      dark: ['Dark', 'Tampilan navy gelap yang nyaman di malam hari.'],
      system: ['System Default', 'Mengikuti pengaturan tema sistem operasi perangkatmu.'],
    },
    languageTitle: 'Bahasa',
    languageDesc: 'Ubah bahasa antarmuka dan format lokal di halaman Timo yang didukung.',
    languages: {
      en: ['English', 'Gunakan Bahasa Inggris di seluruh antarmuka Timo.'],
      id: ['Bahasa Indonesia', 'Gunakan Bahasa Indonesia di seluruh antarmuka Timo.'],
    },
    formattingTitle: 'Format Tanggal, Waktu & Awal Minggu',
    formattingDesc: 'Diterapkan secara konsisten pada Kalender, Tugas, Beranda, Jalur Belajar, dan Pengeluaran.',
    dateFormatLabel: 'Format tanggal',
    dateFormats: {
      locale: 'Default regional (mis. 6 Des 2026)',
      dmy: 'Hari Bulan Tahun (mis. 6 Des 2026)',
      mdy: 'Bulan Hari, Tahun (mis. Des 6, 2026)',
      ymd: 'ISO Tahun-Bulan-Hari (2026-12-06)',
    },
    timeFormatLabel: 'Format waktu',
    timeFormats: { '12h': 'Format 12 jam (2:30 PM)', '24h': 'Format 24 jam (14:30)' },
    weekStartLabel: 'Awal minggu',
    weekStarts: { '0': 'Minggu (Sunday)', '1': 'Senin (Monday)' },
    weekStartSyncNote: 'Tersinkronisasi dengan pengaturan Hari Awal Minggu di Kalender & Jadwal.',
    previewLabel: 'Pratinjau langsung',
  },
  ai: {
    styleTitle: 'Gaya Jawaban & Tingkat Penjelasan AI',
    styleDesc: 'Digunakan oleh generator Jalur Belajar, penulis Materi Belajar, Smart Study Plan, dan Asisten Belajar AI.',
    responseStyleLabel: 'Gaya Respons AI',
    responseStyles: {
      concise: ['Ringkas (Concise)', 'Jawaban singkat, padat, dan langsung ke inti.'],
      balanced: ['Seimbang (Balanced)', 'Penjelasan jelas dengan konteks yang cukup.'],
      detailed: ['Detail (Detailed)', 'Penjelasan mendalam langkah demi langkah beserta alasannya.'],
    },
    explanationLevelLabel: 'Tingkat Penjelasan',
    explanationLevels: {
      beginner: ['Ramah Pemula', 'Bahasa sederhana, istilah dijelaskan, dan analogi mudah.'],
      intermediate: ['Menengah', 'Kejelasan praktis dengan istilah standar yang umum.'],
      advanced: ['Lanjutan', 'Presisi teknis dan penalaran konsep yang lebih dalam.'],
    },
    automationTitle: 'Bantuan & Otomatisasi AI',
    autoPriority: ['Analisis Prioritas Tugas Otomatis', 'Analisis dan beri label prioritas saat tugas ditambah atau diubah. Jika mati, gunakan tombol analisis manual.'],
    learningRecommendations: ['Rekomendasi Belajar AI', 'Tampilkan saran modul "Berikutnya" / "Pilihan AI" di Jalur Belajar dan Progres.'],
    autoPrepareMaterials: ['Siapkan materi modul otomatis', 'Otomatis membuat materi saat membuka modul. Matikan agar materi dibuat hanya saat kamu menekan tombol.'],
    assistantSuggestions: ['Saran pertanyaan di Asisten Belajar AI', 'Tampilkan tombol contoh pertanyaan cepat pada chat Asisten Belajar.'],
    securityNotice: 'API key dikelola sepenuhnya di sisi server (.env) dan tidak pernah ditampilkan atau diubah dari halaman ini. Membuka Pengaturan tidak memicu panggilan AI apa pun.',
  },
  calendar: {
    viewTitle: 'Tampilan Kalender',
    viewDesc: 'Pilih tampilan awal saat membuka Kalender. Mengubah pengaturan bawaan tidak mengubah jadwal yang sudah ada.',
    defaultViewLabel: 'Tampilan Kalender Bawaan',
    views: { Month: 'Bulan (Month)', Week: 'Minggu (Week)', Day: 'Hari (Day)' },
    weekStartLabel: 'Minggu Dimulai Pada',
    weekStartHint: 'Tersinkronisasi dengan Tampilan → Awal minggu.',
    scheduleTitle: 'Preferensi Jadwal',
    scheduleDesc: 'Atur jam belajar pilihan untuk perencana jadwal dan nilai default saat menambah acara baru.',
    studyStart: 'Jam mulai belajar pilihan',
    studyEnd: 'Jam selesai belajar pilihan',
    studyHoursError: 'Jam selesai belajar harus lebih akhir dari jam mulai.',
    breakMinutes: 'Jeda antar blok belajar',
    defaultDuration: 'Durasi acara baru bawaan',
    defaultReminder: 'Pengingat bawaan untuk jadwal baru',
    noReminder: 'Tanpa pengingat bawaan',
    classReminders: ['Pengingat Jadwal Kelas', 'Tersinkronisasi dengan Notifikasi → Pengingat Jadwal Kelas.'],
    showDeadlines: ['Tampilkan tenggat tugas di kalender', 'Tampilkan tenggat tugas tertunda bersama aktivitas terjadwal dan titik kalender.'],
    timezoneTitle: 'Zona Waktu',
    timezoneDesc: 'Digunakan untuk penentuan hari ini, sapaan waktu, dan tampilan tanggal/waktu.',
    timezoneLabel: 'Zona waktu aktif',
    timezoneAuto: (detected) => `Zona waktu lokal perangkat (${detected})`,
    currentTimePreview: 'Tanggal saat ini pada zona waktu terpilih',
    existingEventsNote: 'Jadwal yang sudah dibuat tetap mempertahankan tanggal, jam, dan pengingat aslinya.',
  },
  privacy: {
    dataOverviewTitle: 'Pengelolaan Data',
    dataOverviewDesc: 'Ruang kerja akunmu disinkronkan dengan Supabase. Jumlah ini menunjukkan data yang dimuat di perangkat ini; periksa status sinkronisasi untuk perubahan tertunda atau gagal.',
    storageStats: { tasks: 'Tugas', events: 'Acara jadwal', learning: 'Modul belajar', expenses: 'Pengeluaran', footprint: 'Ukuran data yang dimuat' },
    exportTitle: 'Unduh Data Saya',
    exportDesc: 'Unduh salinan JSON ruang kerja yang dimuat di perangkat ini, termasuk draf pengaturan yang terlihat. Ini bukan ekspor lengkap akun Supabase Auth.',
    exportButton: 'Unduh data saya (.json)',
    exportSuccess: 'Unduhan file cadangan data Timo telah dimulai.',
    aiDataTitle: 'Preferensi Data AI',
    aiDataDesc: 'Fitur AI mengirim konten terkait ke server Timo saat mengimpor jadwal, membuat jalur, materi, atau rencana belajar, atau memakai Asisten Belajar. Otomatisasi yang aktif dapat membuat materi saat modul dibuka.',
    allowScheduleContext: ['Sertakan tenggat tugas & jadwal kalender di Smart Study Plan', 'Izinkan Smart Study Plan membaca jadwal kelas dan tenggatmu. Matikan untuk membuat rencana berdasarkan topik saja.'],
    learningHistoryTitle: 'Riwayat Pembelajaran',
    learningHistoryDesc: 'Hapus log aktivitas belajar, riwayat chat asisten AI, dan riwayat jawaban latihan tanpa menghapus tujuan dan modul belajarmu.',
    learningHistoryCount: (activities, chats, attempts) => `${activities} log aktivitas · ${chats} pesan asisten · ${attempts} jawaban latihan`,
    clearHistoryBtn: 'Hapus riwayat belajar',
    clearHistoryEmpty: 'Belum ada riwayat pembelajaran yang tercatat.',
    clearHistoryDialogTitle: 'Hapus riwayat pembelajaran?',
    clearHistoryDialogBody: 'Tindakan ini menghapus aktivitas belajar, chat asisten AI, dan hasil latihan dari ruang kerja, lalu mengantrekan sinkronisasi. Tugas, kalender, dan pengeluaran tetap aman.',
    clearHistoryConfirm: 'Hapus riwayat belajar',
    clearHistoryCancel: 'Batal',
    clearHistorySuccess: 'Riwayat belajar di perangkat ini dihapus; periksa status sinkronisasi untuk konfirmasi cloud.',
    accountDataTitle: 'Pengosongan Ruang Kerja',
    accountDataDesc: 'Gunakan alur konfirmasi di Akun & Keamanan untuk mengosongkan ruang kerja tersinkron secara permanen. Ini tidak menghapus akun atau membuatmu keluar.',
    goToAccountSecurity: 'Buka Akun & Keamanan',
  },
  help: {
    centerTitle: 'Pusat Bantuan',
    centerDesc: 'Panduan singkat fitur-fitur Timo sesuai cara kerja aplikasi saat ini.',
    guides: [
      { title: 'Tugas & Analisis Prioritas', body: 'Isi tenggat, estimasi durasi, tingkat kesulitan, dan bobot nilai. Timo mengurutkan prioritas berdasarkan urgensi, beban kerja, dan jam belajarmu.' },
      { title: 'Kalender & Impor Jadwal', body: 'Beralih antar tampilan Bulan, Minggu, dan Hari. Melalui Tambah jadwal → Import file, unggah PDF atau gambar jadwal kuliah untuk ditinjau sebelum disimpan.' },
      { title: 'Jalur Belajar & Asisten AI', body: 'Buat tujuan belajar untuk menyusun modul, buka modul untuk membaca materi dan kuis latihan, lalu gunakan Smart Study Plan untuk menjadwalkan sesi belajar.' },
      { title: 'Pencatatan Pengeluaran', body: 'Catat transaksi dalam Rupiah (IDR), pantau rincian kategori, dan buat ringkasan harian berbasis aturan.' },
    ],
    faqTitle: 'Pertanyaan yang Sering Diajukan (FAQ)',
    faqs: [
      { q: 'Di mana data Timo saya disimpan?', a: 'Supabase Auth mengelola akunmu, dan ruang kerjamu disinkronkan ke Supabase. Periksa status sinkronisasi untuk perubahan tertunda atau gagal. Menghapus data browser tidak menghapus ruang kerja cloud; gunakan Kosongkan Ruang Kerja untuk itu.' },
      { q: 'Mengapa fitur AI terkadang menampilkan pesan tidak tersedia?', a: 'Fitur AI memerlukan sesi terautentikasi, server Timo yang terjangkau, dan layanan AI yang dikonfigurasi. Periksa koneksi dan status masukmu, lalu coba lagi. Sinkronisasi cloud juga memerlukan koneksi.' },
      { q: 'Mengapa Notifikasi Browser tidak muncul?', a: 'Notifikasi Browser membutuhkan sakelar aktif serta izin notifikasi yang disetujui oleh browser untuk situs ini.' },
      { q: 'Apakah mengubah pengaturan default Kalender mengubah jadwal lama?', a: 'Tidak. Tampilan bawaan, pengingat bawaan, dan durasi bawaan hanya berlaku untuk jadwal baru dan tampilan awal kalender.' },
    ],
    diagnosticsTitle: 'Pemeriksaan Koneksi Layanan',
    diagnosticsDesc: 'Periksa apakah server API Timo (/api/health) dapat dijangkau. Ini tidak memverifikasi sesi akun atau sinkronisasi cloud.',
    checkServerBtn: 'Cek status server',
    checkingServer: 'Memeriksa…',
    serverOnline: 'Server API dapat dijangkau (HTTP 200 OK).',
    serverOffline: 'Tidak dapat menjangkau server API saat ini.',
    reportTitle: 'Laporkan Masalah / Saran',
    reportDesc: 'Timo belum memiliki sistem backend pengiriman tiket atau umpan balik jarak jauh, sehingga laporan tidak dikirim otomatis ke server. Kamu dapat menyusun laporan terstruktur di sini lalu menyalin atau mengunduhnya.',
    reportTypeLabel: 'Jenis',
    reportTypes: { problem: 'Laporkan masalah', feedback: 'Saran & masukan', question: 'Pertanyaan bantuan' },
    reportSubjectLabel: 'Ringkasan',
    reportSubjectPlaceholder: 'Jelaskan masalah atau saran secara singkat',
    reportDetailsLabel: 'Detail',
    reportDetailsPlaceholder: 'Langkah kejadian, hasil yang diharapkan, atau idemu...',
    includeDiagnosticsLabel: 'Sertakan info lingkungan aplikasi non-sensitif (versi, tema, bahasa, ukuran layar)',
    copyReportBtn: 'Salin laporan',
    downloadReportBtn: 'Unduh laporan (.txt)',
    copiedToast: 'Laporan disalin ke clipboard.',
    downloadedToast: 'File laporan berhasil diunduh.',
    noBackendNotice: 'Catatan: Tidak ada tiket yang dikirim otomatis ke server—kirimkan teks atau file yang diunduh ke kontak dukunganmu.',
  },
  about: {
    tagline: 'A Better Way to Manage Your Day.',
    description: 'Timo dibuat karena mahasiswa sering mengelola tugas, jadwal kelas, target belajar, dan pengeluaran di tempat yang terpisah. Ketika semua tidak saling terhubung, tenggat dan prioritas mudah terlewat, sementara menyusun rencana harian terasa lebih sulit.\n\nTimo menyatukan kebutuhan itu dalam satu website perencana harian. Pengguna dapat mencatat tugas dan melihat analisis prioritas, mengatur kelas dan kegiatan di kalender, membangun Learning Path dengan materi serta latihan berbantuan AI, menyusun Smart Study Plan yang menyesuaikan jadwal, dan mencatat pengeluaran dalam rupiah. Dengan satu ruang kerja, Timo membantu mahasiswa menentukan fokus, merencanakan aktivitas, memantau progres belajar, dan memahami pengeluaran dengan lebih teratur.',
  },
}

export function getSettingsCopy(language: LanguagePreference = 'en'): SettingsCopy {
  return language === 'id' ? id : en
}
