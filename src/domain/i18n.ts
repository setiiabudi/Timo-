import type { LanguagePreference } from './types'

export const appVersion = '1.0.0'

export interface AppCopy {
  nav: {
    home: string
    calendar: string
    tasks: string
    learning: string
    expenses: string
    settings: string
    skipToContent: string
    searchPlaceholder: string
    searchAria: string
    noResults: (query: string) => string
    comingUpSoon: string
    allCaughtUp: string
    noDeadlines: (firstName: string) => string
    reviewTasks: string
  }
  dashboard: {
    subtitle: string
    dailyInsight: string
    ruleBasedSuggestion: string
    todaysActivities: string
    activities: string
    noActivitiesPlanned: string
    noActivitiesYet: string
    noActivitiesDetail: string
    noActivitiesEmptyDetail: string
    addActivity: string
    viewFullSchedule: string
    priorityTasks: string
    viewAll: string
    noPriorityTasks: string
    noPriorityTasksDetail: string
    addATask: string
    learningProgress: string
    completed: string
    continueLearning: string
    reviewYourPath: string
    startLearning: string
    allModulesComplete: string
    startJourney: string
    startJourneyDetail: string
    todaysExpenses: string
    expensesLabel: string
    viewDetails: string
    addExpense: string
    transactionsCount: (count: number) => string
    priorityPausedNote: string
  }
  tasks: {
    title: string
    subtitle: string
    addTask: string
    allTasks: string
    pending: string
    completed: string
    searchPlaceholder: string
    sortBy: string
    sortOptions: Record<'AI Priority' | 'Deadline' | 'Recently Added' | 'Difficulty', string>
    noTasksYet: string
    noTasksDetail: string
    addFirstTask: string
    allCaughtUp: string
    nothingCompleted: string
    completedShowHere: string
    noPendingTasks: string
    clearFilters: string
    priorityAnalysisTitle: string
    priorityAnalysisBody: string
    reanalyzeButton: string
    autoAnalysisOffNote: string
    quickStats: string
    totalTasks: string
    completedCountLabel: string
    overallCompletion: string
    comingUp: string
    next7Days: string
    upcomingEmpty: string
    dueThisWeek: (count: number) => string
  }
  calendar: {
    title: string
    subtitle: string
    addSchedule: string
    views: Record<'Month' | 'Week' | 'Day', string>
    selectedDay: string
    today: string
    deadlines: string
    expenses: string
    activities: string
    viewDetails: string
    noExpenses: string
    schedule: string
    add: string
    emptyTitle: string
    emptyDetail: string
    tasks: string
    noTasksOnDate: (isToday: boolean) => string
    personalTask: string
    dueAt: string
    weekly: string
  }
  learning: {
    title: string
    subtitleEmpty: string
    subtitleActive: string
    nextClass: string
    noUpcomingClass: string
    noLaterClass: string
    viewSchedule: string
    learningGoal: string
    activeLearning: string
    completedTopics: string
    overallProgress: string
    myLearningPath: string
    learningMaterials: string
    smartStudyPlan: string
    viewMyPlan: string
    createLearningGoal: string
    startLearning: string
    noGoalYet: string
    tellTimoGoal: string
    noMaterialsYet: string
    noMaterialsDetail: string
    viewDetails: string
    completedLabel: string
    inProgressLabel: string
    remainingLabel: string
  }
  expenses: {
    title: string
    subtitle: string
    addExpense: string
    periods: Record<'Today' | 'This week' | 'This month', string>
    spentToday: string
    spentPeriod: (period: string) => string
    transactions: string
    quickAdd: string
    searchPlaceholder: string
    allCategories: string
    byCategory: string
    categoryEmpty: string
    dailySummary: string
    ruleBased: string
    createSummary: string
    emptyTitle: string
    emptyDetail: string
    addAnExpense: string
    chartReady: string
    chartDetail: string
    summaryEmptyTitle: string
    summaryEmptyDetail: string
  }
}

const en: AppCopy = {
  nav: {
    home: 'Home',
    calendar: 'Calendar',
    tasks: 'Tasks',
    learning: 'Learning Path',
    expenses: 'Expenses',
    settings: 'Settings',
    skipToContent: 'Skip to content',
    searchPlaceholder: 'Search anything...',
    searchAria: 'Search tasks, events, topics, and expenses',
    noResults: (query) => `No results for “${query}”.`,
    comingUpSoon: 'Coming up soon',
    allCaughtUp: 'You’re all caught up',
    noDeadlines: (firstName) => firstName ? `${firstName}, you have no deadlines or reminders right now.` : 'You have no deadlines or reminders right now.',
    reviewTasks: 'Review tasks',
  },
  dashboard: {
    subtitle: 'Let’s make today count.',
    dailyInsight: 'Timo’s Daily Insight',
    ruleBasedSuggestion: 'Rule-based suggestion',
    todaysActivities: 'Today’s activities',
    activities: 'Activities',
    noActivitiesPlanned: 'No activities planned',
    noActivitiesYet: 'No activities yet',
    noActivitiesDetail: 'No activities scheduled for this date.',
    noActivitiesEmptyDetail: 'Add an activity or let Timo help plan your day.',
    addActivity: 'Add Activity',
    viewFullSchedule: 'View full schedule',
    priorityTasks: 'Priority Tasks',
    viewAll: 'View all',
    noPriorityTasks: 'No priority tasks yet',
    noPriorityTasksDetail: 'Your upcoming tasks will show here.',
    addATask: 'Add a task',
    learningProgress: 'Learning Progress',
    completed: 'Completed',
    continueLearning: 'Continue Learning',
    reviewYourPath: 'Review your path',
    startLearning: 'Start Learning',
    allModulesComplete: 'All learning modules complete',
    startJourney: 'Start your learning journey',
    startJourneyDetail: 'Choose a topic you want to learn.',
    todaysExpenses: 'Today’s Expenses',
    expensesLabel: 'Expenses',
    viewDetails: 'View details',
    addExpense: 'Add expense',
    transactionsCount: (count) => `${count} ${count === 1 ? 'transaction' : 'transactions'}`,
    priorityPausedNote: 'Automatic priority analysis is turned off in Settings.',
  },
  tasks: {
    title: 'My Tasks',
    subtitle: 'Stay organized, achieve more!',
    addTask: 'Add task',
    allTasks: 'All Tasks',
    pending: 'Pending',
    completed: 'Completed',
    searchPlaceholder: 'Search tasks...',
    sortBy: 'Sort by',
    sortOptions: {
      'AI Priority': 'AI Priority',
      Deadline: 'Deadline',
      'Recently Added': 'Recently Added',
      Difficulty: 'Difficulty',
    },
    noTasksYet: 'No tasks yet',
    noTasksDetail: 'Add your first task to stay organized.',
    addFirstTask: 'Add your first task',
    allCaughtUp: 'All caught up',
    nothingCompleted: 'Nothing completed just yet',
    completedShowHere: 'Completed tasks will show here.',
    noPendingTasks: 'You have no pending tasks. Add one whenever you need to.',
    clearFilters: 'Clear search and filters',
    priorityAnalysisTitle: 'AI task priority analysis',
    priorityAnalysisBody: 'Priorities reflect deadlines, effort, difficulty, grade weight, workload, and your available study hours.',
    reanalyzeButton: 'Re-analyze my tasks',
    autoAnalysisOffNote: 'Automatic analysis is off. Click above to run priority analysis manually.',
    quickStats: 'Quick stats',
    totalTasks: 'Total tasks',
    completedCountLabel: 'Completed',
    overallCompletion: 'Overall task completion',
    comingUp: 'Coming up',
    next7Days: 'Next 7 days',
    upcomingEmpty: 'Your next deadlines will appear here.',
    dueThisWeek: (count) => `${count === 1 ? 'high-priority task' : 'high-priority tasks'} due this week`,
  },
  calendar: {
    title: 'Calendar',
    subtitle: 'Your schedule, all in one place',
    addSchedule: 'Add schedule',
    views: { Month: 'Month', Week: 'Week', Day: 'Day' },
    selectedDay: 'Selected day',
    today: 'Today',
    deadlines: 'Deadlines',
    expenses: 'Expenses',
    activities: 'Activities',
    viewDetails: 'View details',
    noExpenses: 'No expenses recorded on this date.',
    schedule: 'Schedule',
    add: 'Add',
    emptyTitle: 'Your schedule is empty',
    emptyDetail: 'Add your first schedule item to see it here.',
    tasks: 'Tasks',
    noTasksOnDate: (isToday) => `No tasks due on ${isToday ? 'today' : 'this date'}.`,
    personalTask: 'Personal task',
    dueAt: 'due',
    weekly: 'Weekly',
  },
  learning: {
    title: 'Learning Path',
    subtitleEmpty: 'Your personal path, built with AI.',
    subtitleActive: 'Your personal roadmap, powered by AI.',
    nextClass: 'Next Class',
    noUpcomingClass: 'No upcoming class',
    noLaterClass: 'Your calendar has no later class scheduled.',
    viewSchedule: 'View Schedule',
    learningGoal: 'Learning Goal',
    activeLearning: 'Active Learning',
    completedTopics: 'Completed Topics',
    overallProgress: 'Overall Progress',
    myLearningPath: 'My Learning Path',
    learningMaterials: 'Learning Materials',
    smartStudyPlan: 'Smart Study Plan',
    viewMyPlan: 'View My Plan',
    createLearningGoal: 'Create learning goal',
    startLearning: 'Start Learning',
    noGoalYet: 'No goal yet',
    tellTimoGoal: 'Tell Timo what you want to learn.',
    noMaterialsYet: 'No materials yet',
    noMaterialsDetail: 'Materials are generated by AI after you create a learning goal and a path.',
    viewDetails: 'View Details',
    completedLabel: 'Topics Completed',
    inProgressLabel: 'Topics In Progress',
    remainingLabel: 'Topics Remaining',
  },
  expenses: {
    title: 'Expenses',
    subtitle: 'A clear picture of where your money goes.',
    addExpense: 'Add expense',
    periods: { Today: 'Today', 'This week': 'This week', 'This month': 'This month' },
    spentToday: 'Spent today',
    spentPeriod: (period) => `Spent ${period.toLowerCase()}`,
    transactions: 'Transactions',
    quickAdd: 'Quick add',
    searchPlaceholder: 'Search expenses...',
    allCategories: 'All categories',
    byCategory: 'By category',
    categoryEmpty: 'Category totals will appear when you add expenses.',
    dailySummary: 'Daily spending summary',
    ruleBased: 'Rule-based',
    createSummary: 'Create today’s summary',
    emptyTitle: 'No expenses recorded yet',
    emptyDetail: 'Add your first expense to start tracking your spending.',
    addAnExpense: 'Add an expense',
    chartReady: 'Your chart is ready',
    chartDetail: 'Add an expense to see a helpful spending overview.',
    summaryEmptyTitle: 'A daily summary, when you need it',
    summaryEmptyDetail: 'Create a rule-based report from today’s transactions. No background report job is running.',
  },
}

const id: AppCopy = {
  nav: {
    home: 'Beranda',
    calendar: 'Kalender',
    tasks: 'Tugas',
    learning: 'Jalur Belajar',
    expenses: 'Pengeluaran',
    settings: 'Pengaturan',
    skipToContent: 'Lewati ke konten',
    searchPlaceholder: 'Cari apa saja...',
    searchAria: 'Cari tugas, jadwal, topik, dan pengeluaran',
    noResults: (query) => `Tidak ada hasil untuk “${query}”.`,
    comingUpSoon: 'Segera berlangsung',
    allCaughtUp: 'Semua sudah beres',
    noDeadlines: (firstName) => firstName ? `${firstName}, belum ada tenggat atau pengingat saat ini.` : 'Belum ada tenggat atau pengingat saat ini.',
    reviewTasks: 'Lihat tugas',
  },
  dashboard: {
    subtitle: 'Mari buat hari ini lebih produktif.',
    dailyInsight: 'Wawasan Harian Timo',
    ruleBasedSuggestion: 'Saran berbasis aturan',
    todaysActivities: 'Aktivitas hari ini',
    activities: 'Aktivitas',
    noActivitiesPlanned: 'Belum ada aktivitas',
    noActivitiesYet: 'Belum ada aktivitas',
    noActivitiesDetail: 'Tidak ada aktivitas terjadwal pada tanggal ini.',
    noActivitiesEmptyDetail: 'Tambahkan aktivitas atau biarkan Timo membantu mengatur harimu.',
    addActivity: 'Tambah Aktivitas',
    viewFullSchedule: 'Lihat jadwal lengkap',
    priorityTasks: 'Tugas Prioritas',
    viewAll: 'Lihat semua',
    noPriorityTasks: 'Belum ada tugas prioritas',
    noPriorityTasksDetail: 'Tugas mendatang akan muncul di sini.',
    addATask: 'Tambah tugas',
    learningProgress: 'Progres Belajar',
    completed: 'Selesai',
    continueLearning: 'Lanjut Belajar',
    reviewYourPath: 'Tinjau jalurmu',
    startLearning: 'Mulai Belajar',
    allModulesComplete: 'Semua modul belajar selesai',
    startJourney: 'Mulai perjalanan belajarmu',
    startJourneyDetail: 'Pilih topik yang ingin kamu pelajari.',
    todaysExpenses: 'Pengeluaran Hari Ini',
    expensesLabel: 'Pengeluaran',
    viewDetails: 'Lihat detail',
    addExpense: 'Tambah pengeluaran',
    transactionsCount: (count) => `${count} transaksi`,
    priorityPausedNote: 'Analisis prioritas otomatis sedang dimatikan di Pengaturan.',
  },
  tasks: {
    title: 'Tugas Saya',
    subtitle: 'Tetap teratur, capai lebih banyak!',
    addTask: 'Tambah tugas',
    allTasks: 'Semua Tugas',
    pending: 'Tertunda',
    completed: 'Selesai',
    searchPlaceholder: 'Cari tugas...',
    sortBy: 'Urutkan',
    sortOptions: {
      'AI Priority': 'Prioritas AI',
      Deadline: 'Tenggat',
      'Recently Added': 'Baru Ditambahkan',
      Difficulty: 'Kesulitan',
    },
    noTasksYet: 'Belum ada tugas',
    noTasksDetail: 'Tambahkan tugas pertamamu agar tetap teratur.',
    addFirstTask: 'Tambah tugas pertama',
    allCaughtUp: 'Semua beres',
    nothingCompleted: 'Belum ada tugas yang selesai',
    completedShowHere: 'Tugas yang selesai akan muncul di sini.',
    noPendingTasks: 'Tidak ada tugas tertunda. Tambahkan kapan saja dibutuhkan.',
    clearFilters: 'Hapus pencarian & filter',
    priorityAnalysisTitle: 'Analisis prioritas tugas AI',
    priorityAnalysisBody: 'Prioritas mempertimbangkan tenggat, durasi, kesulitan, bobot nilai, beban kerja, dan jam belajarmu.',
    reanalyzeButton: 'Analisis ulang tugasku',
    autoAnalysisOffNote: 'Analisis otomatis dimatikan. Klik tombol di atas untuk menganalisis secara manual.',
    quickStats: 'Statistik cepat',
    totalTasks: 'Total tugas',
    completedCountLabel: 'Selesai',
    overallCompletion: 'Penyelesaian tugas keseluruhan',
    comingUp: 'Mendatang',
    next7Days: '7 hari ke depan',
    upcomingEmpty: 'Tenggat terdekat akan muncul di sini.',
    dueThisWeek: (count) => `${count} tugas prioritas tinggi minggu ini`,
  },
  calendar: {
    title: 'Kalender',
    subtitle: 'Seluruh jadwalmu dalam satu tempat',
    addSchedule: 'Tambah jadwal',
    views: { Month: 'Bulan', Week: 'Minggu', Day: 'Hari' },
    selectedDay: 'Tanggal dipilih',
    today: 'Hari ini',
    deadlines: 'Tenggat',
    expenses: 'Pengeluaran',
    activities: 'Aktivitas',
    viewDetails: 'Lihat detail',
    noExpenses: 'Tidak ada pengeluaran tercatat pada tanggal ini.',
    schedule: 'Jadwal',
    add: 'Tambah',
    emptyTitle: 'Jadwalmu masih kosong',
    emptyDetail: 'Tambahkan jadwal pertamamu untuk melihatnya di sini.',
    tasks: 'Tugas',
    noTasksOnDate: (isToday) => `Tidak ada tugas jatuh tempo ${isToday ? 'hari ini' : 'pada tanggal ini'}.`,
    personalTask: 'Tugas pribadi',
    dueAt: 'tenggat',
    weekly: 'Mingguan',
  },
  learning: {
    title: 'Jalur Belajar',
    subtitleEmpty: 'Jalur belajarmu, dirancang bersama AI.',
    subtitleActive: 'Peta belajarmu, didukung AI.',
    nextClass: 'Kelas Berikutnya',
    noUpcomingClass: 'Tidak ada kelas berikutnya',
    noLaterClass: 'Belum ada kelas lain terjadwal di kalendermu.',
    viewSchedule: 'Lihat Jadwal',
    learningGoal: 'Tujuan Belajar',
    activeLearning: 'Sedang Dipelajari',
    completedTopics: 'Topik Selesai',
    overallProgress: 'Progres Keseluruhan',
    myLearningPath: 'Jalur Belajar Saya',
    learningMaterials: 'Materi Belajar',
    smartStudyPlan: 'Rencana Belajar Cerdas',
    viewMyPlan: 'Lihat Rencanaku',
    createLearningGoal: 'Buat tujuan belajar',
    startLearning: 'Mulai Belajar',
    noGoalYet: 'Belum ada tujuan',
    tellTimoGoal: 'Beri tahu Timo apa yang ingin kamu pelajari.',
    noMaterialsYet: 'Belum ada materi',
    noMaterialsDetail: 'Materi dibuat oleh AI setelah kamu menentukan tujuan dan jalur belajar.',
    viewDetails: 'Lihat Detail',
    completedLabel: 'Topik Selesai',
    inProgressLabel: 'Topik Berjalan',
    remainingLabel: 'Topik Tersisa',
  },
  expenses: {
    title: 'Pengeluaran',
    subtitle: 'Gambaran jelas ke mana uangmu pergi.',
    addExpense: 'Tambah pengeluaran',
    periods: { Today: 'Hari ini', 'This week': 'Minggu ini', 'This month': 'Bulan ini' },
    spentToday: 'Pengeluaran hari ini',
    spentPeriod: (period) => `Pengeluaran ${period.toLowerCase()}`,
    transactions: 'Transaksi',
    quickAdd: 'Tambah cepat',
    searchPlaceholder: 'Cari pengeluaran...',
    allCategories: 'Semua kategori',
    byCategory: 'Per kategori',
    categoryEmpty: 'Total per kategori akan muncul setelah kamu mencatat pengeluaran.',
    dailySummary: 'Ringkasan harian',
    ruleBased: 'Berbasis aturan',
    createSummary: 'Buat ringkasan hari ini',
    emptyTitle: 'Belum ada pengeluaran',
    emptyDetail: 'Catat pengeluaran pertamamu untuk mulai memantau keuangan.',
    addAnExpense: 'Tambah pengeluaran',
    chartReady: 'Grafikmu siap',
    chartDetail: 'Tambahkan pengeluaran untuk melihat ringkasan visual.',
    summaryEmptyTitle: 'Ringkasan harian sesuai kebutuhan',
    summaryEmptyDetail: 'Buat ringkasan berbasis aturan dari transaksi hari ini. Tidak ada proses latar belakang yang berjalan otomatis.',
  },
}

export function getAppCopy(language: LanguagePreference = 'en'): AppCopy {
  return language === 'id' ? id : en
}
