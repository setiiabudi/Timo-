import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { getSessionId } from './session-id'
import { supabase } from './supabase'

export type AuthStatus = 'loading' | 'signed-out' | 'signed-in' | 'unconfigured'

export interface AuthState {
  status: AuthStatus
  session: Session | null
  sessionId: string | null
  recoveryPending: boolean
}

export interface AuthActions {
  signIn(email: string, password: string): Promise<void>
  signUp(email: string, password: string): Promise<void>
  sendPasswordReset(email: string): Promise<void>
  updatePassword(password: string): Promise<void>
  signOut(): Promise<void>
}

export type AuthContextValue = AuthState & AuthActions & { client: SupabaseClient | null }

interface AuthProviderProps {
  children: ReactNode
  client?: SupabaseClient | null
}

const AuthContext = createContext<AuthContextValue | null>(null)

function isVerifiedEmailSession(session: Session | null): session is Session {
  return Boolean(
    session
    && (session.user.email_confirmed_at || session.user.confirmed_at),
  )
}

function makeAuthState(session: Session | null, recoveryPending: boolean): AuthState {
  if (!isVerifiedEmailSession(session)) {
    return {
      status: 'signed-out',
      session: null,
      sessionId: null,
      recoveryPending: false,
    }
  }
  return {
    status: 'signed-in',
    session,
    sessionId: getSessionId(session.access_token),
    recoveryPending,
  }
}

function appRedirectUrl(): string | undefined {
  return typeof window === 'undefined' ? undefined : window.location.origin
}

export function AuthProvider({ children, client }: AuthProviderProps) {
  const authClient = client === undefined ? supabase : client
  const [state, setState] = useState<AuthState>(() => ({
    status: authClient ? 'loading' : 'unconfigured',
    session: null,
    sessionId: null,
    recoveryPending: false,
  }))
  const recoveryPendingRef = useRef(false)

  useEffect(() => {
    if (!authClient) {
      setState({
        status: 'unconfigured',
        session: null,
        sessionId: null,
        recoveryPending: false,
      })
      return
    }

    let mounted = true
    let authEventVersion = 0
    const { data: { subscription } } = authClient.auth.onAuthStateChange((event, session) => {
      if (!mounted) return
      authEventVersion += 1
      if (event === 'PASSWORD_RECOVERY') recoveryPendingRef.current = true
      if (event === 'SIGNED_OUT' || event === 'SIGNED_IN') recoveryPendingRef.current = false
      setState(makeAuthState(session, recoveryPendingRef.current))
    })
    const initialEventVersion = authEventVersion

    void authClient.auth.getSession().then(({ data, error }) => {
      if (!mounted || authEventVersion !== initialEventVersion) return
      if (error) {
        recoveryPendingRef.current = false
        setState({
          status: 'signed-out',
          session: null,
          sessionId: null,
          recoveryPending: false,
        })
        return
      }
      setState(makeAuthState(data.session, recoveryPendingRef.current))
    }).catch(() => {
      if (!mounted || authEventVersion !== initialEventVersion) return
      recoveryPendingRef.current = false
      setState({
        status: 'signed-out',
        session: null,
        sessionId: null,
        recoveryPending: false,
      })
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [authClient])

  const signIn = useCallback(async (email: string, password: string) => {
    if (!authClient) throw new Error('Supabase is not configured.')
    const { data, error } = await authClient.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error) throw error
    if (!isVerifiedEmailSession(data.session)) {
      if (data.session) await authClient.auth.signOut({ scope: 'local' })
      throw new Error('email_confirmation_required')
    }
    recoveryPendingRef.current = false
    setState(makeAuthState(data.session, false))
  }, [authClient])

  const signUp = useCallback(async (email: string, password: string) => {
    if (!authClient) throw new Error('Supabase is not configured.')
    const redirectTo = appRedirectUrl()
    const { data, error } = await authClient.auth.signUp({
      email: email.trim(),
      password,
      ...(redirectTo ? { options: { emailRedirectTo: redirectTo } } : {}),
    })
    if (error) throw error
    if (data.session && !isVerifiedEmailSession(data.session)) {
      await authClient.auth.signOut({ scope: 'local' })
    }
    recoveryPendingRef.current = false
    setState(makeAuthState(null, false))
  }, [authClient])

  const sendPasswordReset = useCallback(async (email: string) => {
    if (!authClient) throw new Error('Supabase is not configured.')
    const redirectTo = appRedirectUrl()
    const { error } = await authClient.auth.resetPasswordForEmail(
      email.trim(),
      redirectTo ? { redirectTo } : undefined,
    )
    if (error) throw error
  }, [authClient])

  const updatePassword = useCallback(async (password: string) => {
    if (!authClient) throw new Error('Supabase is not configured.')
    const { error } = await authClient.auth.updateUser({ password })
    if (error) throw error
  }, [authClient])

  const signOut = useCallback(async () => {
    if (!authClient) throw new Error('Supabase is not configured.')
    const { error } = await authClient.auth.signOut({ scope: 'local' })
    if (error) throw error
    recoveryPendingRef.current = false
    setState({
      status: 'signed-out',
      session: null,
      sessionId: null,
      recoveryPending: false,
    })
  }, [authClient])

  const value = useMemo<AuthContextValue>(() => ({
    ...state,
    client: authClient,
    signIn,
    signUp,
    sendPasswordReset,
    updatePassword,
    signOut,
  }), [state, authClient, signIn, signUp, sendPasswordReset, updatePassword, signOut])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider.')
  return context
}
