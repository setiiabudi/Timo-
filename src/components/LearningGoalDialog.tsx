import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, ChevronDown, LoaderCircle, Sparkles } from 'lucide-react'
import type { FormEvent } from 'react'
import type { LearningApproach, LearningGoalProfile } from '../domain/types'
import type { GeneratedModule } from '../domain/learning'
import type { AiPromptPreferences } from '../api/learning'
import { generateLearningPath } from '../api/learning'
import { Dialog } from './UI'

const topicSuggestions = [
  'Python programming', 'Web development', 'Data analysis', 'Machine learning',
  'Calculus', 'Physics', 'Chemistry', 'Biology', 'English writing', 'Public speaking',
  'Graphic design', 'Financial literacy', 'Japanese', 'World history', 'Economics',
]

export function LearningGoalDialog({ goal, aiPreferences, onClose, onApply, onSaveProfile }: {
  goal: LearningGoalProfile | null
  aiPreferences?: AiPromptPreferences
  onClose: () => void
  onApply: (goal: LearningGoalProfile, modules: GeneratedModule[], merge: boolean) => void
  onSaveProfile: (goal: LearningGoalProfile) => void
}) {
  const editing = Boolean(goal)
  const [topic, setTopic] = useState(goal?.title ?? '')
  const [purpose, setPurpose] = useState(goal?.purpose ?? '')
  const [approach, setApproach] = useState<LearningApproach>(goal?.approach ?? 'Guided')
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const changed = !goal || topic.trim() !== goal.title || purpose.trim() !== goal.purpose || approach !== goal.approach

  useEffect(() => () => abortRef.current?.abort(), [])
  useEffect(() => {
    const close = (event: MouseEvent) => { if (!dropdownRef.current?.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const buildGoal = (): LearningGoalProfile => {
    const now = new Date().toISOString()
    return {
      title: topic.trim(),
      purpose: purpose.trim(),
      approach,
      createdAt: goal?.createdAt ?? now,
      updatedAt: now,
    }
  }

  const generate = async (submitEvent: FormEvent) => {
    submitEvent.preventDefault()
    setError('')
    if (topic.trim().length < 2) { setError('Enter the topic you want to learn.'); return }
    if (purpose.trim().length < 10) { setError('Describe what you want to achieve in at least a short sentence.'); return }
    const nextGoal = buildGoal()
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)
    try {
      const modules = await generateLearningPath(nextGoal, controller.signal, aiPreferences)
      onApply(nextGoal, modules, editing)
    } catch (submitError) {
      if (submitError instanceof DOMException && submitError.name === 'AbortError') return
      setError(submitError instanceof Error ? submitError.message : 'The AI could not build your path. Please try again.')
    } finally {
      if (abortRef.current === controller) abortRef.current = null
      setLoading(false)
    }
  }

  return <Dialog title={editing ? 'Edit learning goal' : 'Set your learning goal'} onClose={onClose} className="learning-goal-dialog">
    <form className="learning-goal-form" onSubmit={generate}>
      <div className="goal-intro"><span><Sparkles size={18} /></span><div><strong>{editing ? 'Keep your path aligned with your goal.' : 'Timo will build your personal path with AI.'}</strong><p>{editing ? 'Saving your goal keeps your current modules and progress. Regenerate only when you want a new roadmap.' : 'Tell Timo what you want to learn and why. The roadmap is created only after you submit this form.'}</p></div></div>
      <div className="field topic-combobox" ref={dropdownRef}>
        <label htmlFor="learning-topic">Learning topic <b>*</b></label>
        <div className="topic-input-row">
          <input id="learning-topic" role="combobox" aria-autocomplete="list" autoFocus value={topic} onChange={(change) => setTopic(change.target.value)} placeholder="Choose a topic or type your own" autoComplete="off" aria-expanded={open} aria-controls="learning-topic-options" aria-label="Learning topic" />
          <button type="button" className="icon-button" aria-label={open ? 'Close topic suggestions' : 'Show topic suggestions'} aria-expanded={open} onClick={() => setOpen((value) => !value)}><ChevronDown size={18} className={open ? 'flipped' : ''} /></button>
        </div>
        {open && <div className="topic-options" id="learning-topic-options" role="listbox" aria-label="Topic suggestions">
          {topicSuggestions.filter((item) => !topic.trim() || item.toLowerCase().includes(topic.trim().toLowerCase())).map((item) => <button type="button" role="option" aria-selected={topic === item} key={item} onClick={() => { setTopic(item); setOpen(false) }}>{item}</button>)}
          <p>Not in the list? Type any topic above — your own words are always allowed.</p>
        </div>}
      </div>
      <label className="field"><span>Learning purpose <b>*</b></span><textarea rows={4} value={purpose} onChange={(change) => setPurpose(change.target.value)} placeholder="What do you want to achieve, and how will you use this knowledge?" /><small>This context helps the AI choose relevant modules and examples.</small></label>
      <fieldset className="field approach-field">
        <legend>Learning approach</legend>
        <div className="approach-options">
          <label className={`approach-option ${approach === 'Flexible' ? 'selected' : ''}`}>
            <input type="radio" name="learning-approach" checked={approach === 'Flexible'} onChange={() => setApproach('Flexible')} />
            <span><strong>Flexible Learning</strong><small>Explore modules in any order. Finish what interests you now, and ask the AI what to try next.</small></span>
          </label>
          <label className={`approach-option ${approach === 'Guided' ? 'selected' : ''}`}>
            <input type="radio" name="learning-approach" checked={approach === 'Guided'} onChange={() => setApproach('Guided')} />
            <span><strong>Guided Learning</strong><small>Follow an AI-ordered roadmap from foundations to applied work, with a recommended next step.</small></span>
          </label>
        </div>
      </fieldset>
      {error && <div className="import-error" role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}
      <div className="dialog-actions learning-goal-actions">
        <button type="button" className="button button-secondary" onClick={onClose}>Cancel</button>
        {editing && !changed && <button type="button" className="button button-primary" onClick={() => { onSaveProfile(buildGoal()); onClose() }}>Save goal</button>}
        {editing && changed && <button type="button" className="button button-secondary" disabled={loading} onClick={() => { const next = buildGoal(); if (next.title.length < 2 || next.purpose.length < 10) { setError('Add a topic and a short purpose before saving.'); return } onSaveProfile(next); onClose() }}>Save goal only</button>}
        {(editing ? changed : true) && <button type="submit" className="button button-primary" disabled={loading}>{loading ? <><LoaderCircle size={16} className="spin-icon" />Building your path…</> : <><Sparkles size={16} />{editing ? 'Save & regenerate path' : 'Generate learning path'}</>}</button>}
      </div>
      {loading && <div className="goal-loading-note" role="status"><LoaderCircle size={16} className="spin-icon" />The AI is designing modules from your goal. This can take a moment.</div>}
    </form>
  </Dialog>
}
