import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { TimoData } from '../domain/types'
import { useAuth } from './AuthContext'
import { AuthPage } from './AuthPage'
import { getAuthCopy, loadAuthLanguage } from './auth-copy'
import { useSyncedTimoData, type SyncedTimoData } from '../data/useSyncedTimoData'

export interface ReadyWorkspace extends SyncedTimoData {
  status: 'ready'
  data: TimoData
}

interface AuthGateProps {
  children: (workspace: ReadyWorkspace) => ReactNode
}

function AuthStatePanel({
  title,
  message,
  children,
  busy = false,
  focusOnMount = false,
}: {
  title: string
  message: string
  children?: ReactNode
  busy?: boolean
  focusOnMount?: boolean
}) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (focusOnMount) titleRef.current?.focus()
  }, [focusOnMount])

  return (
    <main className="auth-state-page">
      <section className="auth-state-card" role={busy ? 'status' : undefined} aria-busy={busy}>
        <img src="/images/timo-logo.png" alt="" width="58" height="58" />
        <p className="auth-eyebrow auth-eyebrow-blue">TIMO</p>
        <h1 id="auth-state-title" ref={titleRef} tabIndex={-1}>{title}</h1>
        <p>{message}</p>
        {children}
      </section>
    </main>
  )
}

function WorkspaceGate({
  client,
  userId,
  sessionId,
  language,
  children,
  onSignOut,
  focusLoading,
  onLanguageChange,
}: {
  client: SupabaseClient
  userId: string
  sessionId: string
  language: 'id' | 'en'
  children: AuthGateProps['children']
  onSignOut: () => Promise<void>
  focusLoading: boolean
  onLanguageChange: (language: 'id' | 'en') => void
}) {
  const workspace = useSyncedTimoData(client, userId, sessionId, language, { onSessionRevoked: onSignOut })
  const copy = getAuthCopy(language)

  if (workspace.status === 'revoked') {
    return <AuthPage initialLanguage={language} onLanguageChange={onLanguageChange} />
  }
  if (workspace.status === 'loading') {
    return <AuthStatePanel title={copy.loadingTitle} message={copy.loadingMessage} busy focusOnMount={focusLoading} />
  }
  if (workspace.status === 'error' || !workspace.data) {
    return (
      <AuthStatePanel title={copy.workspaceLoadErrorTitle} message={copy.workspaceLoadError} focusOnMount>
        <div className="auth-state-actions">
          <button className="auth-primary-button" type="button" onClick={workspace.retry}>{copy.retry}</button>
          <button className="auth-text-button" type="button" onClick={onSignOut}>{copy.signOut}</button>
        </div>
      </AuthStatePanel>
    )
  }
  return <>{children({ ...workspace, status: 'ready', data: workspace.data })}</>
}

export function AuthGate({ children }: AuthGateProps) {
  const auth = useAuth()
  const [language, setLanguage] = useState(() => loadAuthLanguage())
  const previousAuthStatus = useRef(auth.status)
  const focusWorkspaceLoading = previousAuthStatus.current === 'signed-out' && auth.status === 'signed-in'
  const copy = getAuthCopy(language)

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])
  useEffect(() => {
    previousAuthStatus.current = auth.status
  }, [auth.status])

  if (auth.status === 'unconfigured' || !auth.client) {
    return (
      <AuthStatePanel title={copy.setupRequiredTitle} message={copy.setupRequiredMessage}>
        <ol className="auth-setup-steps">
          {copy.setupRequiredSteps.map((step) => <li key={step}>{step}</li>)}
        </ol>
      </AuthStatePanel>
    )
  }

  if (auth.status === 'loading') {
    return <AuthStatePanel title={copy.loadingTitle} message={copy.loadingMessage} busy />
  }

  if (auth.recoveryPending || auth.status === 'signed-out' || !auth.session) {
    return (
      <AuthPage
        initialLanguage={language}
        onLanguageChange={setLanguage}
      />
    )
  }

  if (!auth.sessionId) {
    return (
      <AuthStatePanel title={copy.sessionExpired} message={copy.workspaceLoadError}>
        <button className="auth-primary-button" type="button" onClick={() => { void auth.signOut() }}>
          {copy.signOut}
        </button>
      </AuthStatePanel>
    )
  }

  return (
    <WorkspaceGate
      key={`${auth.session.user.id}:${auth.sessionId}`}
      client={auth.client}
      userId={auth.session.user.id}
      sessionId={auth.sessionId}
      language={language}
      onSignOut={auth.signOut}
      focusLoading={focusWorkspaceLoading}
      onLanguageChange={setLanguage}
    >
      {children}
    </WorkspaceGate>
  )
}
