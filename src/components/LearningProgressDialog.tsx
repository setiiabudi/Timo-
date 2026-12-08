import { useMemo } from 'react'
import { ArrowUpRight, CheckCircle2, CircleHelp, Clock3, History, Sparkles, Target, TrendingUp } from 'lucide-react'
import type { LearningActivity, LearningMaterial, LearningModule, PracticeAttempt } from '../domain/types'
import { learningOverview, moduleProgress, nextRecommendedModule, practiceSummary } from '../domain/learning'
import { addDays, dateFromISO, formatDate, formatLongDate, isoDate, todayISO } from '../domain/dates'
import { Badge, Dialog, EmptyState } from './UI'
import { CircularProgress } from './CircularProgress'
import { LearningModuleIcon } from './LearningModuleIcon'

export function LearningProgressDialog({ modules, materials, attempts, activity, showRecommendations = true, onClose, onOpenModule }: {
  modules: LearningModule[]; materials: LearningMaterial[]; attempts: PracticeAttempt[]; activity: LearningActivity[]
  showRecommendations?: boolean; onClose: () => void; onOpenModule: (module: LearningModule) => void
}) {
  const overview = learningOverview(modules, materials, attempts)
  const next = showRecommendations ? nextRecommendedModule(modules) : undefined
  const trend = useMemo(() => {
    const end = dateFromISO(todayISO())
    return Array.from({ length: 7 }, (_, index) => {
      const date = isoDate(addDays(end, index - 6))
      return {
        date,
        label: formatDate(date, { weekday: 'short' }),
        count: activity.filter((item) => item.createdAt.slice(0, 10) === date).length,
      }
    })
  }, [activity])
  const trendMax = Math.max(1, ...trend.map((day) => day.count))
  return <Dialog title="Learning progress" onClose={onClose} className="learning-progress-dialog">
    <div className="progress-dialog-body">
      {!modules.length ? <EmptyState icon={<History size={21} />} title="No learning activity yet" detail="Complete your learning goal and open a module. Progress, practice results, and history will appear here." /> : <>
        <div className="progress-summary-card">
          <CircularProgress value={overview.percent} size={94} stroke={9} label="Overall learning progress" />
          <div className="progress-summary-copy"><span className="eyebrow">Overall progress</span><strong>{overview.completed} of {overview.total} modules completed</strong><p>{overview.inProgress} in progress · {overview.remaining} remaining</p></div>
        </div>
        <div className="progress-stat-row">
          <div><CheckCircle2 size={17} /><strong>{overview.completed}</strong><span>Completed</span></div>
          <div><Clock3 size={17} /><strong>{overview.inProgress}</strong><span>In progress</span></div>
          <div><Target size={17} /><strong>{overview.remaining}</strong><span>Remaining</span></div>
        </div>
        {next && <section className="progress-section"><div className="progress-section-title"><Sparkles size={17} /><h3>Recommended next</h3></div><button type="button" className="recommendation-row" onClick={() => onOpenModule(next)}><span className="material-icon small"><LearningModuleIcon icon={next.icon} size={18} /></span><span><strong>{next.title}</strong><small>{next.description || 'Continue this module in your path.'}</small></span><Badge tone={next.status === 'In Progress' ? 'blue' : 'muted'}>{next.status}</Badge><ArrowUpRight size={15} /></button></section>}
        <section className="progress-section"><div className="progress-section-title"><TrendingUp size={17} /><h3>Weekly trend</h3></div><div className="learning-trend" role="img" aria-label={`Recorded learning activity over the last 7 days: ${trend.map((day) => `${day.label} ${day.count}`).join(', ')}`}>{trend.map((day) => <div key={day.date} className="trend-day"><span className="trend-track"><span className={`trend-fill ${day.count ? 'has-activity' : ''}`} style={{ height: `${Math.round((day.count / trendMax) * 100)}%` }} /></span><small>{day.label}</small><span className="trend-count">{day.count}</span></div>)}</div><p className="trend-caption">Real study actions recorded per day — material generation, practice answers, module starts, and completions.</p></section>
        <section className="progress-section"><div className="progress-section-title"><CircleHelp size={17} /><h3>Practice results</h3></div>{materials.length ? <div className="progress-practice-list">{materials.map((material) => {
          const module = modules.find((item) => item.id === material.moduleId)
          if (!module) return null
          const summary = practiceSummary(module.id, material, attempts)
          return <div key={material.moduleId}><span><strong>{module.title}</strong><small>{summary.answered} of {summary.total} answered</small></span><div className="practice-result-line"><progress value={summary.percent} max={100} aria-label={`${module.title} practice score`}>{summary.percent}%</progress><strong>{summary.correct}/{summary.total}</strong></div></div>
        })}</div> : <p className="muted-copy">No practice questions answered yet.</p>}</section>
        <section className="progress-section"><div className="progress-section-title"><CheckCircle2 size={17} /><h3>Completed modules</h3></div>{overview.completedModules.length ? <ul className="completed-module-list">{overview.completedModules.map((module) => <li key={module.id}><span><strong>{module.title}</strong><small>{module.completedAt ? formatLongDate(module.completedAt) : 'Completed'} · {module.estimatedMinutes} min</small></span><Badge tone="green">100%</Badge><button type="button" className="text-action" onClick={() => onOpenModule(module)}>Review</button></li>)}</ul> : <p className="muted-copy">No modules completed yet. Your finished modules will be listed here for review.</p>}</section>
        <section className="progress-section"><div className="progress-section-title"><History size={17} /><h3>Learning history</h3></div>{activity.length ? <ol className="learning-history-list">{activity.slice().reverse().slice(0, 20).map((item) => <li key={item.id}><span className={`learning-history-dot history-${item.kind}`} /><div><strong>{item.label}</strong><small>{formatDate(item.createdAt, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</small></div></li>)}</ol> : <p className="muted-copy">Your study activity will be recorded here.</p>}</section>
        <div className="progress-module-progress">{modules.map((module) => <div key={module.id}><span><strong>{module.title}</strong><small>{moduleProgress(module, materials.find((material) => material.moduleId === module.id), attempts)}%</small></span><progress value={moduleProgress(module, materials.find((material) => material.moduleId === module.id), attempts)} max={100} aria-label={`${module.title} progress`} /></div>)}</div>
      </>}
    </div>
  </Dialog>
}
