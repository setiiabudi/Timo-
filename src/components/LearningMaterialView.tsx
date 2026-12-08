import { useState } from 'react'
import { AlertTriangle, ArrowLeft, ArrowUpRight, BookOpenCheck, Check, ChevronRight, CircleHelp, ExternalLink, FileText, Layers3, Lightbulb, LoaderCircle, PlayCircle, RefreshCw, Sparkles, SquarePen } from 'lucide-react'
import type { LearningGoalProfile, LearningMaterial, LearningModule, PracticeAttempt, PracticeQuestion } from '../domain/types'
import { practiceSummary } from '../domain/learning'
import { formatDate } from '../domain/dates'
import { Badge, Card, SectionTitle } from './UI'
import { LearningModuleIcon } from './LearningModuleIcon'

function resourceUrl(resource: LearningMaterial['resources'][number]): string {
  const query = encodeURIComponent(resource.query)
  if (resource.type === 'Video') return `https://www.youtube.com/results?search_query=${query}`
  if (resource.type === 'Article') return `https://en.wikipedia.org/w/index.php?search=${query}`
  if (resource.type === 'Documentation') return `https://www.google.com/search?q=${query}+documentation`
  return `https://www.google.com/search?q=${query}`
}

const resourceIcon = (type: LearningMaterial['resources'][number]['type']) => type === 'Video' ? <PlayCircle size={17} /> : type === 'Documentation' ? <FileText size={17} /> : type === 'Article' ? <SquarePen size={17} /> : <Layers3 size={17} />

function PracticeCard({ question, index, attempt, onAnswer, onAsk }: {
  question: PracticeQuestion; index: number; attempt?: PracticeAttempt
  onAnswer: (answerIndex: number) => void
  onAsk: (text: string) => void
}) {
  const [choice, setChoice] = useState<number | null>(null)
  const answered = Boolean(attempt)
  const selected = attempt?.answerIndex ?? choice
  return <article className={`practice-card ${answered ? attempt?.correct ? 'correct' : 'incorrect' : ''}`}>
    <div className="practice-heading"><span>Question {index + 1}</span>{answered && <Badge tone={attempt?.correct ? 'green' : 'red'}>{attempt?.correct ? <><Check size={12} />Correct</> : 'Try to review'}</Badge>}</div>
    <p className="practice-question">{question.question}</p>
    <div className="practice-options" role="group" aria-label={`Options for question ${index + 1}`}>
      {question.options.map((option, optionIndex) => {
        const isSelected = selected === optionIndex
        const isCorrect = answered && optionIndex === question.correctIndex
        return <label key={`${question.id}-${optionIndex}`} className={`practice-option ${isSelected ? 'selected' : ''} ${isCorrect ? 'is-correct' : ''} ${answered && isSelected && !attempt?.correct ? 'is-wrong' : ''}`}>
          <input type="radio" name={`${question.id}-answer`} checked={isSelected} disabled={answered} onChange={() => setChoice(optionIndex)} />
          <span>{option}</span>
        </label>
      })}
    </div>
    {!answered && <button type="button" className="button button-secondary button-small" disabled={choice === null} onClick={() => { if (choice !== null) onAnswer(choice) }}>Check answer</button>}
    {answered && <div className="practice-feedback" role="status"><strong>{attempt?.correct ? 'That’s correct.' : 'Not quite yet.'}</strong><p>{question.explanation}</p>{!attempt?.correct && <button type="button" className="text-action" onClick={() => onAsk(`I chose "${question.options[attempt?.answerIndex ?? 0]}" but the correct answer is "${question.options[question.correctIndex]}". Explain why my answer is wrong and help me understand the concept.`)}><Sparkles size={14} />Ask the assistant to explain</button>}</div>}
  </article>
}

export function LearningMaterialView({ module, goal, material, attempts, loading, error, autoPrepare = true, onBack, onRetry, onAnswer, onComplete, onAskAssistant }: {
  module: LearningModule; goal: LearningGoalProfile; material?: LearningMaterial; attempts: PracticeAttempt[]
  loading: boolean; error: string; autoPrepare?: boolean; onBack: () => void; onRetry: () => void
  onAnswer: (question: PracticeQuestion, answerIndex: number) => void
  onComplete: () => void
  onAskAssistant: (text: string) => void
}) {
  const summary = practiceSummary(module.id, material, attempts)
  const moduleAttempts = attempts.filter((attempt) => attempt.moduleId === module.id)
  return <div className="learning-material-view">
    <button type="button" className="text-action material-back" onClick={onBack}><ArrowLeft size={15} />Back to learning path</button>
    <Card className={`material-hero ${module.status === 'Completed' ? 'is-complete' : ''}`}>
      <div className="material-hero-main">
        <span className="material-icon"><LearningModuleIcon icon={module.icon} size={25} /></span>
        <div><div className="material-eyebrow"><span>Module {module.order + 1}</span><Badge tone={module.status === 'Completed' ? 'green' : module.status === 'In Progress' ? 'blue' : 'muted'}>{module.status}</Badge><span>{module.estimatedMinutes} min</span></div><h1>{module.title}</h1><p>{module.description || goal.title}</p></div>
      </div>
      <div className="material-hero-actions">
        {module.status === 'Completed' ? <Badge tone="green"><Check size={13} />Completed</Badge> : <button type="button" className="button button-primary" disabled={!material} onClick={onComplete}><BookOpenCheck size={16} />Mark module completed</button>}
      </div>
    </Card>

    {loading && <Card className="material-loading"><LoaderCircle size={25} className="spin-icon" /><strong>Preparing your study material</strong><p>The AI is writing explanations, examples, practice questions, and resource searches for this module.</p></Card>}
    {!material && !loading && !error && !autoPrepare && <Card className="material-loading"><Sparkles size={24} /><strong>Study material is ready to prepare</strong><p>Automatic material generation is paused in AI Preferences. Click below when you want Timo’s AI to generate this module’s study material.</p><button type="button" className="button button-primary" onClick={onRetry}><Sparkles size={16} />Generate study material</button></Card>}
    {error && !loading && <Card className="material-error"><div className="import-error" role="alert"><AlertTriangle size={16} /><span>{error}</span></div><button type="button" className="button button-secondary" onClick={onRetry}><RefreshCw size={16} />Try again</button></Card>}
    {material && !loading && <>
      <Card className="material-section"><SectionTitle icon={<BookOpenCheck size={19} />} title="Topic explanation" /><div className="material-paragraphs">{material.explanation.map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div></Card>
      <Card className="material-section"><SectionTitle icon={<Lightbulb size={19} />} title="Key points" /><ul className="key-point-list">{material.keyPoints.map((point, index) => <li key={index}><span>{index + 1}</span><p>{point}</p></li>)}</ul></Card>
      <Card className="material-section"><SectionTitle icon={<Layers3 size={19} />} title="Examples" /><div className="example-grid">{material.examples.map((example, index) => <article key={index}><span className="example-tag">Example {index + 1}</span><strong>{example.title}</strong><p>{example.body}</p></article>)}</div></Card>
      <Card className="material-section practice-section">
        <SectionTitle icon={<CircleHelp size={19} />} title="Practice questions" action={summary.total ? <span className="practice-score"><strong>{summary.correct}/{summary.total}</strong> correct · {summary.answered} answered</span> : undefined} />
        <p className="material-intro">Answer each question to check your understanding. Your result and the explanation appear right after you submit.</p>
        <div className="practice-list">{material.practice.map((question, index) => <PracticeCard key={question.id} question={question} index={index} attempt={moduleAttempts.find((attempt) => attempt.questionId === question.id)} onAnswer={(answerIndex) => onAnswer(question, answerIndex)} onAsk={onAskAssistant} />)}</div>
      </Card>
      <Card className="material-section"><SectionTitle icon={<ExternalLink size={19} />} title="Learning resources" /><p className="material-intro">These are AI-recommended searches. Timo links to real search pages instead of inventing sources or URLs.</p><ul className="resource-list">{material.resources.map((resource, index) => <li key={index}><a href={resourceUrl(resource)} target="_blank" rel="noreferrer noopener"><span className="resource-icon">{resourceIcon(resource.type)}</span><span><strong>{resource.title}</strong><small>{resource.type} · {resource.reason}</small><em>Open search <ArrowUpRight size={12} /></em></span></a></li>)}</ul></Card>
      <div className="material-footer"><span>Generated {formatDate(material.generatedAt, { month: 'short', day: 'numeric', year: 'numeric' })}</span><button type="button" className="text-action" onClick={onBack}>Back to path <ChevronRight size={14} /></button></div>
    </>}
  </div>
}
