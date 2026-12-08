import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, BookOpen, BookOpenCheck, Check, CheckCircle2, Clock3, Pencil, Play, Plus, Sparkles, TrendingUp } from 'lucide-react'
import type { CalendarEvent, LearningActivity, LearningChatMessage, LearningGoalProfile, LearningMaterial, LearningModule, PracticeQuestion, TimoData } from '../domain/types'
import type { GeneratedModule, StudyPlanItem } from '../domain/learning'
import { learningOverview, moduleProgress, nextClassEvent, nextRecommendedModule, practiceSummary } from '../domain/learning'
import { currentHourInTimezone, formatClock, formatLongDate, todayISO } from '../domain/dates'
import { localizedGreeting } from '../domain/greeting'
import { getAppCopy } from '../domain/i18n'
import { generateLearningMaterial } from '../api/learning'
import { Badge, Card, EmptyState, PageHeading, SectionTitle } from '../components/UI'
import { CircularProgress } from '../components/CircularProgress'
import { LearningGoalDialog } from '../components/LearningGoalDialog'
import { LearningModuleIcon } from '../components/LearningModuleIcon'
import { CalendarGlyph } from '../components/CalendarGlyph'
import { DashboardArtIcon } from '../components/DashboardArtIcon'
import { LearningAssistant } from '../components/LearningAssistant'
import { LearningMaterialView } from '../components/LearningMaterialView'
import { LearningProgressDialog } from '../components/LearningProgressDialog'
import { StudyPlanDialog } from '../components/StudyPlanDialog'

type PathFilter = 'all' | 'active' | 'completed'

const activityId = () => `learning-activity-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

export function LearningPage({ data, initialModuleId, onApplyGoal, onSaveGoal, onUpdateModule, onSaveMaterial, onSaveAttempt, onSaveActivity, onAddChatMessage, onAddPlanEvents, onNavigate, notify }: {
  data: TimoData
  initialModuleId?: string | null
  onApplyGoal: (goal: LearningGoalProfile, modules: GeneratedModule[], merge: boolean) => void
  onSaveGoal: (goal: LearningGoalProfile) => void
  onUpdateModule: (module: LearningModule) => void
  onSaveMaterial: (material: LearningMaterial) => void
  onSaveAttempt: (attempt: TimoData['practiceAttempts'][number]) => void
  onSaveActivity: (activity: LearningActivity) => void
  onAddChatMessage: (message: LearningChatMessage) => void
  onAddPlanEvents: (items: StudyPlanItem[]) => void
  onNavigate: (page: 'calendar' | 'settings') => void
  notify: (message: string) => void
}) {
  const [goalOpen, setGoalOpen] = useState(false)
  const [pathFilter, setPathFilter] = useState<PathFilter>('all')
  const [activeModuleId, setActiveModuleId] = useState<string | null>(initialModuleId ?? null)
  const [progressOpen, setProgressOpen] = useState(false)
  const [planOpen, setPlanOpen] = useState(false)
  const [materialLoading, setMaterialLoading] = useState(false)
  const [materialError, setMaterialError] = useState('')
  const [materialRetry, setMaterialRetry] = useState(0)
  const [assistantStarter, setAssistantStarter] = useState<{ text: string; nonce: number } | null>(null)

  const copy = getAppCopy(data.settings.language)
  const aiPrefs = data.settings.aiPrefs
  const promptPreferences = { responseStyle: aiPrefs.responseStyle, explanationLevel: aiPrefs.explanationLevel }
  const goal = data.learningGoal
  const modules = useMemo(() => [...data.learningPath].sort((a, b) => a.order - b.order), [data.learningPath])
  const progressById = useMemo(() => Object.fromEntries(modules.map((module) => [module.id, moduleProgress(module, data.learningMaterials.find((material) => material.moduleId === module.id), data.practiceAttempts)])), [modules, data.learningMaterials, data.practiceAttempts])
  const overview = learningOverview(modules, data.learningMaterials, data.practiceAttempts)
  const activeModule = modules.find((module) => module.id === activeModuleId) ?? null
  const recommended = aiPrefs.learningRecommendations ? nextRecommendedModule(modules) : undefined
  const contextModule = activeModule ?? recommended ?? modules[0] ?? null
  const contextMaterial = contextModule ? data.learningMaterials.find((material) => material.moduleId === contextModule.id) : undefined
  const activeMaterial = activeModule ? data.learningMaterials.find((material) => material.moduleId === activeModule.id) : undefined
  const nextClass = nextClassEvent(data.events)
  const hour = currentHourInTimezone()
  const greeting = localizedGreeting(hour, data.settings.language)
  const firstName = data.settings.displayName.trim().split(/\s+/)[0] ?? ''

  useEffect(() => {
    if (!initialModuleId || !modules.some((module) => module.id === initialModuleId)) return
    setActiveModuleId(initialModuleId)
  }, [initialModuleId, modules])

  useEffect(() => {
    if (!activeModule || activeMaterial) return
    if (!aiPrefs.autoPrepareMaterials && materialRetry === 0) return
    const controller = new AbortController()
    setMaterialLoading(true)
    setMaterialError('')
    void generateLearningMaterial({
      goal: { title: goal!.title, purpose: goal!.purpose, approach: goal!.approach },
      module: { title: activeModule.title, description: activeModule.description, index: activeModule.order, total: modules.length },
      preferences: promptPreferences,
    }, controller.signal).then((generated) => {
      const material: LearningMaterial = { moduleId: activeModule.id, ...generated, generatedAt: new Date().toISOString() }
      onSaveMaterial(material)
      onSaveActivity({ id: activityId(), kind: 'material-generated', moduleId: activeModule.id, label: `Study material prepared for ${activeModule.title}`, createdAt: new Date().toISOString() })
    }).catch((error) => {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setMaterialError(error instanceof Error ? error.message : 'The AI could not prepare this material. Please try again.')
    }).finally(() => {
      if (!controller.signal.aborted) setMaterialLoading(false)
    })
    return () => controller.abort()
    // The retry counter intentionally restarts a failed material request.
  }, [activeModule?.id, activeMaterial?.moduleId, materialRetry, aiPrefs.autoPrepareMaterials]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!goal) {
    return <div className="learning-path-page learning-empty-page">
      <PageHeading title={copy.learning.title} subtitle={copy.learning.subtitleEmpty} />
      <LearningEmpty copy={copy} nextClass={nextClass} firstName={firstName} greeting={greeting} onStart={() => setGoalOpen(true)} onCalendar={() => onNavigate('calendar')} />
      {goalOpen && <LearningGoalDialog goal={null} aiPreferences={promptPreferences} onClose={() => setGoalOpen(false)} onApply={(nextGoal, generated, merge) => { onApplyGoal(nextGoal, generated, merge); setGoalOpen(false); notify('Your AI learning path is ready.') }} onSaveProfile={onSaveGoal} />}
    </div>
  }

  const openModule = (module: LearningModule) => {
    setActiveModuleId(module.id)
    setAssistantStarter(null)
    setMaterialRetry(0)
    if (module.status === 'Not Started') {
      onUpdateModule({ ...module, status: 'In Progress', startedAt: new Date().toISOString() })
      onSaveActivity({ id: activityId(), kind: 'started', moduleId: module.id, label: `Started ${module.title}`, createdAt: new Date().toISOString() })
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const retryMaterial = () => { setMaterialError(''); setMaterialRetry((value) => value + 1) }

  const answerQuestion = (question: PracticeQuestion, answerIndex: number) => {
    if (!activeModule) return
    const correct = answerIndex === question.correctIndex
    onSaveAttempt({ id: `attempt-${activeModule.id}-${question.id}-${Date.now()}`, moduleId: activeModule.id, questionId: question.id, answerIndex, correct, answeredAt: new Date().toISOString() })
    onSaveActivity({ id: activityId(), kind: 'practice-answered', moduleId: activeModule.id, label: `Answered practice ${question.id.toUpperCase()} in ${activeModule.title} · ${correct ? 'correct' : 'incorrect'}`, createdAt: new Date().toISOString() })
  }

  const completeModule = () => {
    if (!activeModule) return
    onUpdateModule({ ...activeModule, status: 'Completed', completedAt: new Date().toISOString() })
    onSaveActivity({ id: activityId(), kind: 'completed', moduleId: activeModule.id, label: `Completed ${activeModule.title}`, createdAt: new Date().toISOString() })
    notify('Module completed. Your progress is saved.')
  }

  const askAssistant = (text: string) => {
    setAssistantStarter({ text, nonce: Date.now() })
    window.setTimeout(() => document.querySelector('.learning-assistant-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60)
  }

  if (activeModule) {
    return <div className="learning-path-page learning-detail-page">
      <div className="learning-detail-layout">
        <LearningMaterialView module={activeModule} goal={goal} material={activeMaterial} attempts={data.practiceAttempts} loading={materialLoading} error={materialError} autoPrepare={aiPrefs.autoPrepareMaterials} onBack={() => setActiveModuleId(null)} onRetry={retryMaterial} onAnswer={answerQuestion} onComplete={completeModule} onAskAssistant={askAssistant} />
        <aside className="learning-detail-side"><LearningAssistant goal={goal} contextModule={activeModule} material={activeMaterial} messages={data.learningChat} starter={assistantStarter} aiPreferences={promptPreferences} showSuggestions={aiPrefs.assistantSuggestions} onAddMessage={onAddChatMessage} /></aside>
      </div>
    </div>
  }

  const filteredModules = modules.filter((module) => pathFilter === 'active' ? module.status === 'In Progress' || module.status === 'Not Started' : pathFilter === 'completed' ? module.status === 'Completed' : true)
  const showFilter = (filter: PathFilter) => {
    setPathFilter(filter)
    window.setTimeout(() => document.getElementById('learning-path-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40)
  }

  return <div className="learning-path-page">
    <PageHeading title={copy.learning.title} subtitle={copy.learning.subtitleActive} />
    <header className="learning-greeting">
      <span className="greeting-orbit one" aria-hidden="true" /><span className="greeting-orbit two" aria-hidden="true" />
      <div className="greeting-copy"><span className="eyebrow">{greeting}</span><h1>{firstName ? `${greeting}, ${firstName}!` : `${greeting}!`}</h1><p>{overview.completed === overview.total && overview.total > 0 ? `You completed every module in ${goal.title}. Review a topic or refresh your goal when you are ready for more.` : `Let’s keep moving on ${goal.title}.`}</p><div className="greeting-progress"><span><TrendingUp size={14} />{overview.percent}% overall</span><span><BookOpenCheck size={14} />{overview.completed} of {overview.total} modules complete</span></div></div>
      <div className="next-class-card">
        <span className="next-class-icon"><DashboardArtIcon kind="calendar" size={32} /></span>
        <div><small>{copy.learning.nextClass}</small>{nextClass ? <><strong>{nextClass.title}</strong><span>{nextClass.date === todayISO() ? copy.calendar.today : formatLongDate(nextClass.date)} · {formatClock(nextClass.startTime)}–{formatClock(nextClass.endTime)}</span></> : <><strong>{copy.learning.noUpcomingClass}</strong><span>{copy.learning.noLaterClass}</span></>}</div>
        <button type="button" className="text-action" onClick={() => onNavigate('calendar')}>{copy.learning.viewSchedule} <ArrowRight size={14} /></button>
      </div>
    </header>

    <div className="learning-overview-grid">
      <Card className="overview-card goal-card">
        <span className="overview-icon goal"><DashboardArtIcon kind="goal" size={34} /></span>
        <div className="overview-copy"><span>{copy.learning.learningGoal}</span><strong>{goal.title}</strong>{goal.purpose ? <small>{goal.purpose}</small> : null}</div>
        <button type="button" className="icon-button overview-edit" aria-label="Edit learning goal" onClick={() => setGoalOpen(true)}><Pencil size={16} /></button>
      </Card>
      <button type="button" className="card overview-card overview-button" onClick={() => showFilter('active')}>
        <span className="overview-icon blue"><DashboardArtIcon kind="learning" size={32} /></span>
        <div className="overview-copy"><span>{copy.learning.activeLearning}</span><strong>{overview.inProgress} {overview.inProgress === 1 ? 'topic' : 'topics'}</strong></div>
        <ArrowRight size={16} className="overview-arrow" />
      </button>
      <button type="button" className="card overview-card overview-button" onClick={() => showFilter('completed')}>
        <span className="overview-icon green"><CheckCircle2 size={20} /></span>
        <div className="overview-copy"><span>{copy.learning.completedTopics}</span><strong>{overview.completed} {overview.completed === 1 ? 'topic' : 'topics'}</strong></div>
        <ArrowRight size={16} className="overview-arrow" />
      </button>
      <Card className="overview-card progress-overview">
        <span className="overview-icon purple"><DashboardArtIcon kind="learning" size={32} /></span>
        <div className="overview-copy"><span>{copy.learning.overallProgress}</span><strong>{overview.percent}%</strong></div>
        <CircularProgress value={overview.percent} size={62} stroke={7} label="Overall progress" />
      </Card>
    </div>

    <div className="learning-main-layout">
      <div className="learning-main-column">
        <Card className="learning-path-card" id="learning-path-card">
          <SectionTitle icon={<DashboardArtIcon kind="learning" size={28} />} title={copy.learning.myLearningPath} action={<Badge tone={goal.approach === 'Guided' ? 'blue' : 'muted'}>{goal.approach} Learning</Badge>} />
          <p className="path-intro">{goal.approach === 'Guided' ? 'Follow the sequence the AI prepared, or jump ahead when you feel ready.' : 'Explore modules in any order. The AI recommendation adapts as you learn.'}</p>
          {pathFilter !== 'all' && <div className="filter-note"><span>Showing {pathFilter === 'active' ? 'active and not started' : 'completed'} modules</span><button type="button" className="text-action" onClick={() => setPathFilter('all')}>Show all</button></div>}
          {filteredModules.length ? <ol className="learning-path-list">{filteredModules.map((module, index) => {
            const material = data.learningMaterials.find((item) => item.moduleId === module.id)
            const progress = moduleProgress(module, material, data.practiceAttempts)
            const score = practiceSummary(module.id, material, data.practiceAttempts)
            return <li key={module.id} className={`path-item path-${module.status.toLowerCase().replace(' ', '-')}`}>
              <div className="path-rail"><span className={`path-node ${module.status === 'Completed' ? 'done' : module.status === 'In Progress' ? 'current' : ''}`}>{module.status === 'Completed' ? <Check size={14} /> : module.status === 'In Progress' ? <Play size={12} /> : index + 1}</span></div>
              <div className="path-body">
                <span className="path-icon"><LearningModuleIcon icon={module.icon} size={20} /></span>
                <div className="path-copy"><div className="path-title-row"><strong>{module.title}</strong><Badge tone={module.status === 'Completed' ? 'green' : module.status === 'In Progress' ? 'blue' : 'muted'}>{module.status}</Badge>{recommended?.id === module.id && module.status !== 'Completed' && <span className={`recommend-badge ${goal.approach === 'Guided' ? 'guided' : ''}`}>{goal.approach === 'Guided' ? 'Next up' : 'AI pick'}</span>}</div><p>{module.description || 'A module from your personal learning path.'}</p><div className="path-meta"><span><Clock3 size={13} />{module.estimatedMinutes} min</span>{module.status === 'In Progress' && <span>{progress}% complete</span>}{score.answered > 0 && <span>{score.correct}/{score.total} practice correct</span>}</div></div>
              </div>
              <div className="path-action">
                {module.status === 'In Progress' && <div className="path-progress"><div><span style={{ width: `${progress}%` }} /></div><small>{progress}%</small></div>}
                <button type="button" className={`button button-small ${module.status === 'In Progress' ? 'button-primary' : 'button-secondary'}`} onClick={() => openModule(module)}>{module.status === 'Completed' ? 'Review' : module.status === 'In Progress' ? <>Continue <ArrowRight size={14} /></> : <>Start <ArrowRight size={14} /></>}</button>
              </div>
            </li>
          })}</ol> : <EmptyState title={pathFilter === 'completed' ? 'No completed modules yet' : 'Nothing in this view'} detail={pathFilter === 'completed' ? 'Mark a module completed after you finish its material and practice.' : 'All modules in this view are complete. Show all to review them.'} action={<button type="button" className="button button-secondary" onClick={() => setPathFilter('all')}>Show all modules</button>} />}
        </Card>

        <Card className="learning-materials-card">
          <SectionTitle icon={<DashboardArtIcon kind="learning" size={28} />} title="Learning Materials" action={modules.length ? <span className="subtle-copy">{modules.length} modules</span> : undefined} />
          <p className="path-intro">Open any module to read the explanation, review key points, try practice questions, and find real resource searches.</p>
          {modules.length ? <div className="learning-materials-grid">{modules.map((module) => {
            const material = data.learningMaterials.find((item) => item.moduleId === module.id)
            const progress = moduleProgress(module, material, data.practiceAttempts)
            return <button type="button" key={module.id} className="learning-material-tile" onClick={() => openModule(module)}>
              <span className={`material-tile-icon ${module.status === 'Completed' ? 'complete' : module.status === 'In Progress' ? 'active' : ''}`}><LearningModuleIcon icon={module.icon} size={18} /></span>
              <span className="material-tile-copy"><small>Module {module.order + 1}</small><strong>{module.title}</strong><em>{module.status === 'Completed' ? 'Completed · review anytime' : module.status === 'In Progress' ? `${progress}% complete · continue` : `${module.estimatedMinutes} min · start now`}</em></span>
              <ArrowRight size={15} />
            </button>
          })}</div> : <EmptyState icon={<BookOpen size={21} />} title="No materials yet" detail="Materials are generated by AI after you create a learning goal and a path." action={<button type="button" className="button button-secondary" onClick={() => setGoalOpen(true)}><Sparkles size={16} />Set learning goal</button>} />}
        </Card>
      </div>

      <aside className="learning-right-column">
        <LearningAssistant goal={goal} contextModule={contextModule} material={contextMaterial} messages={data.learningChat} starter={assistantStarter} aiPreferences={promptPreferences} showSuggestions={aiPrefs.assistantSuggestions} onAddMessage={onAddChatMessage} />
        <Card className="learning-progress-summary">
          <SectionTitle icon={<DashboardArtIcon kind="learning" size={28} />} title={copy.learning.overallProgress} action={<button type="button" className="text-action" onClick={() => setProgressOpen(true)}>{copy.learning.viewDetails} <ArrowRight size={13} /></button>} />
          <div className="progress-card-main">
            <ul className="progress-count-list"><li><span className="progress-dot done" />{overview.completed} {copy.learning.completedLabel}</li><li><span className="progress-dot active" />{overview.inProgress} {copy.learning.inProgressLabel}</li><li><span className="progress-dot remaining" />{overview.remaining} {copy.learning.remainingLabel}</li></ul>
            <CircularProgress value={overview.percent} size={82} stroke={8} label="Overall learning progress" />
          </div>
        </Card>
        <Card className={`smart-plan-card ${modules.length ? '' : 'needs-goal'}`}>
          <div className="smart-plan-top"><span className="smart-plan-icon"><DashboardArtIcon kind="calendar" size={30} /></span><div><strong>{copy.learning.smartStudyPlan}</strong><p>{!modules.length ? 'Create and generate your learning path first. Then Timo can block realistic study time around your classes and deadlines.' : 'AI suggests the best study schedule based on your classes, deadlines, priorities, and current modules.'}</p></div></div>
          {modules.length ? <button type="button" className="button button-primary button-full" onClick={() => setPlanOpen(true)}><CalendarGlyph size={16} />{copy.learning.viewMyPlan} <ArrowRight size={14} /></button> : <button type="button" className="button button-secondary button-full" onClick={() => setGoalOpen(true)}><Plus size={16} />{copy.learning.createLearningGoal}</button>}
        </Card>
      </aside>
    </div>

    {goalOpen && <LearningGoalDialog goal={goal} aiPreferences={promptPreferences} onClose={() => setGoalOpen(false)} onApply={(nextGoal, generated, merge) => { onApplyGoal(nextGoal, generated, merge); setGoalOpen(false); setPathFilter('all'); notify(merge ? 'Your goal and learning path were updated.' : 'Your learning path was updated.') }} onSaveProfile={(nextGoal) => { onSaveGoal(nextGoal); setGoalOpen(false); notify('Learning goal updated.') }} />}
    {progressOpen && <LearningProgressDialog modules={modules} materials={data.learningMaterials} attempts={data.practiceAttempts} activity={data.learningActivity} showRecommendations={aiPrefs.learningRecommendations} onClose={() => setProgressOpen(false)} onOpenModule={(module) => { setProgressOpen(false); openModule(module) }} />}
    {planOpen && <StudyPlanDialog goal={goal} modules={modules} progressById={progressById} tasks={data.tasks} events={data.events} settings={data.settings} onClose={() => setPlanOpen(false)} onAddPlan={onAddPlanEvents} onOpenSettings={() => onNavigate('settings')} />}
  </div>
}

function LearningEmpty({ copy, nextClass, firstName, greeting, onStart, onCalendar }: {
  copy: ReturnType<typeof getAppCopy>; nextClass: CalendarEvent | undefined; firstName: string; greeting: string; onStart: () => void; onCalendar: () => void
}) {
  return <>
    <header className="learning-greeting learning-greeting-empty">
      <span className="greeting-orbit one" aria-hidden="true" /><span className="greeting-orbit two" aria-hidden="true" />
      <div className="greeting-copy"><span className="eyebrow">{greeting}</span><h1>{firstName ? `${greeting}, ${firstName}!` : `${greeting}!`}</h1><p>Set your first learning goal and Timo will help you build a personal path from it.</p></div>
      <div className="next-class-card"><span className="next-class-icon"><DashboardArtIcon kind="calendar" size={30} /></span><div><small>{copy.learning.nextClass}</small>{nextClass ? <><strong>{nextClass.title}</strong><span>{nextClass.date === todayISO() ? copy.calendar.today : formatLongDate(nextClass.date)} · {formatClock(nextClass.startTime)}–{formatClock(nextClass.endTime)}</span></> : <><strong>{copy.learning.noUpcomingClass}</strong><span>{copy.learning.noLaterClass}</span></>}</div><button type="button" className="text-action" onClick={onCalendar}>{copy.learning.viewSchedule} <ArrowRight size={14} /></button></div>
    </header>
    <div className="learning-overview-grid">
      <Card className="overview-card goal-card empty-goal"><span className="overview-icon goal"><DashboardArtIcon kind="goal" size={34} /></span><div className="overview-copy"><span>{copy.learning.learningGoal}</span><strong>{copy.learning.noGoalYet}</strong><small>{copy.learning.tellTimoGoal}</small></div><button type="button" className="button button-primary button-small" onClick={onStart}>{copy.learning.startLearning}</button></Card>
      <Card className="overview-card"><span className="overview-icon blue"><DashboardArtIcon kind="learning" size={32} /></span><div className="overview-copy"><span>{copy.learning.activeLearning}</span><strong>0 topics</strong></div></Card>
      <Card className="overview-card"><span className="overview-icon green"><CheckCircle2 size={20} /></span><div className="overview-copy"><span>{copy.learning.completedTopics}</span><strong>0 topics</strong></div></Card>
      <Card className="overview-card progress-overview"><span className="overview-icon purple"><DashboardArtIcon kind="learning" size={32} /></span><div className="overview-copy"><span>{copy.learning.overallProgress}</span><strong>0%</strong></div><CircularProgress value={0} size={62} stroke={7} label="Overall progress" /></Card>
    </div>
    <div className="learning-empty-grid">
      <Card className="learning-empty-main"><span className="empty-main-icon"><DashboardArtIcon kind="learning" size={46} /></span><h2>Your learning path starts with a goal</h2><p>Choose a topic, explain what you want to achieve, and pick Flexible or Guided learning. Timo’s AI will design modules only after you submit the form.</p><ul><li><Check size={14} />A roadmap built from your own goal</li><li><Check size={14} />AI explanations, examples, and practice</li><li><Check size={14} />Study blocks that respect your calendar</li></ul><button type="button" className="button button-primary" onClick={onStart}><Sparkles size={16} />{copy.learning.startLearning}</button><span className="empty-disclaimer">No example roadmap, progress, or material is created for you.</span></Card>
      <div className="learning-empty-side"><Card className="learning-progress-summary empty"><SectionTitle icon={<DashboardArtIcon kind="learning" size={28} />} title={copy.dashboard.learningProgress} /><p className="muted-copy">Complete your learning goal to start tracking real progress.</p><div className="progress-card-main"><ul className="progress-count-list"><li><span className="progress-dot done" />0 {copy.learning.completedLabel}</li><li><span className="progress-dot active" />0 {copy.learning.inProgressLabel}</li><li><span className="progress-dot remaining" />0 {copy.learning.remainingLabel}</li></ul><CircularProgress value={0} size={82} stroke={8} label="Overall learning progress" /></div></Card><Card className="smart-plan-card needs-goal"><div className="smart-plan-top"><span className="smart-plan-icon"><DashboardArtIcon kind="calendar" size={30} /></span><div><strong>{copy.learning.smartStudyPlan}</strong><p>Create your learning goal first. Then Timo can suggest realistic study time around your real classes and task deadlines.</p></div></div><button type="button" className="button button-secondary button-full" onClick={onStart}><Sparkles size={16} />{copy.learning.startLearning}</button></Card></div>
    </div>
    <Card className="learning-materials-card"><SectionTitle icon={<DashboardArtIcon kind="learning" size={28} />} title={copy.learning.learningMaterials} /><EmptyState icon={<BookOpen size={21} />} title={copy.learning.noMaterialsYet} detail={copy.learning.noMaterialsDetail} /></Card>
  </>
}
