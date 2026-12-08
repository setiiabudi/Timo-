import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, ArrowUp, Bot, LoaderCircle, RefreshCw, Sparkles, UserRound } from 'lucide-react'
import type { LearningChatMessage, LearningGoalProfile, LearningMaterial, LearningModule } from '../domain/types'
import { askLearningAssistant, type AiPromptPreferences } from '../api/learning'

const makeId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

export function LearningAssistant({ goal, contextModule, material, messages, starter, aiPreferences, showSuggestions = true, onAddMessage }: {
  goal: LearningGoalProfile | null
  contextModule: LearningModule | null
  material?: LearningMaterial
  messages: LearningChatMessage[]
  starter?: { text: string; nonce: number } | null
  aiPreferences?: AiPromptPreferences
  showSuggestions?: boolean
  onAddMessage: (message: LearningChatMessage) => void
}) {
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [failedPrompt, setFailedPrompt] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const contextId = contextModule?.id
  const thread = useMemo(() => messages.filter((message) => (message.moduleId ?? null) === (contextId ?? null)).slice(-40), [messages, contextId])
  const suggestions = useMemo(() => contextModule
    ? [`Explain ${contextModule.title} like I'm new to it`, `Give me 3 practice questions on ${contextModule.title}`, `Summarize the key points of ${contextModule.title}`, `What should I focus on first in ${contextModule.title}?`]
    : goal
      ? [`What should I learn first for ${goal.title}?`, `How can I study ${goal.title} more effectively?`, `Give me a simple overview of ${goal.title}`]
      : [], [contextModule, goal])

  useEffect(() => {
    if (starter) setDraft(starter.text)
  }, [starter])
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [thread.length, sending])

  const send = async (prompt: string, appendUser = true) => {
    const text = prompt.trim()
    if (!text || !goal || sending) return
    setDraft('')
    setError('')
    setFailedPrompt('')
    if (appendUser) onAddMessage({ id: makeId('chat'), role: 'user', content: text, createdAt: new Date().toISOString(), moduleId: contextId })
    setSending(true)
    try {
      const reply = await askLearningAssistant({
        goal: { title: goal.title, purpose: goal.purpose, approach: goal.approach },
        module: contextModule ? { title: contextModule.title, description: contextModule.description, keyPoints: material?.keyPoints ?? [] } : null,
        messages: thread.map((message) => ({ role: message.role, content: message.content })).slice(-10),
        prompt: text,
        preferences: aiPreferences,
      })
      onAddMessage({ id: makeId('chat'), role: 'assistant', content: reply, createdAt: new Date().toISOString(), moduleId: contextId })
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : 'The AI assistant could not answer right now. Please try again.')
      setFailedPrompt(text)
    } finally {
      setSending(false)
    }
  }

  return <section className="card learning-assistant-card">
    <div className="assistant-heading">
      <span className="assistant-avatar"><Bot size={20} /></span>
      <div><strong>AI Learning Assistant</strong><p>{contextModule ? `Ask anything about ${contextModule.title}` : goal ? 'Ask anything about your learning goal' : 'Your personal study tutor'}</p></div>
      <Sparkles size={17} className="assistant-spark" aria-hidden="true" />
    </div>
    {!goal ? <div className="assistant-locked"><Bot size={26} /><strong>Set your learning goal first</strong><p>Start Learning to tell Timo what you want to learn. The assistant can then answer questions about your actual path and materials.</p></div> : <>
      <div className="assistant-thread" ref={listRef} aria-live="polite" aria-label="Conversation with the AI learning assistant">
        {thread.length === 0 && !sending && <div className="assistant-empty"><span><Sparkles size={17} /></span><p>Ask a question, request a simpler explanation, or generate practice. Answers come from the AI, not a script.</p></div>}
        {thread.map((message) => <div key={message.id} className={`assistant-message ${message.role}`}>
          <span className="message-role">{message.role === 'assistant' ? <Bot size={14} /> : <UserRound size={14} />}</span>
          <p>{message.content}</p>
        </div>)}
        {sending && <div className="assistant-message assistant typing"><span className="message-role"><Bot size={14} /></span><span className="typing-dots" role="status" aria-label="The assistant is thinking"><i /><i /><i /></span></div>}
      </div>
      {error && <div className="assistant-error" role="alert"><AlertTriangle size={15} /><span>{error}</span>{failedPrompt && <button type="button" className="text-action" onClick={() => void send(failedPrompt, false)}><RefreshCw size={13} />Retry</button>}</div>}
      {showSuggestions && thread.length === 0 && suggestions.length > 0 && <div className="assistant-suggestions">{suggestions.map((suggestion) => <button type="button" key={suggestion} onClick={() => void send(suggestion)}>{suggestion}</button>)}</div>}
      <form className="assistant-composer" onSubmit={(event) => { event.preventDefault(); void send(draft) }}>
        <label className="sr-only" htmlFor="assistant-input">Ask the AI learning assistant</label>
        <textarea id="assistant-input" rows={2} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Type your question…" onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(draft) }
        }} disabled={sending} />
        <button type="submit" className="assistant-send" aria-label="Send question" disabled={!draft.trim() || sending}>{sending ? <LoaderCircle size={17} className="spin-icon" /> : <ArrowUp size={18} />}</button>
      </form>
      <p className="assistant-note">AI can make mistakes. Check important facts.</p>
    </>}
  </section>
}
