import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { LanguagePreference } from '../domain/types'
import { useAuth } from './AuthContext'
import { getAuthCopy, getAuthErrorMessage, loadAuthLanguage, saveAuthLanguage } from './auth-copy'

interface AuthPageProps {
  initialLanguage?: LanguagePreference
  onLanguageChange?: (language: LanguagePreference) => void
}

type AuthView = 'sign-in' | 'sign-up' | 'forgot-password' | 'verification-sent' | 'recovery-sent' | 'password-updated'
type AuthField = 'email' | 'password' | 'confirmPassword'
type FieldErrors = Partial<Record<AuthField, string>>

const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function AuthPage({ initialLanguage, onLanguageChange }: AuthPageProps) {
  const auth = useAuth()
  const [language, setLanguage] = useState<LanguagePreference>(() => initialLanguage ?? loadAuthLanguage())
  const copy = useMemo(() => getAuthCopy(language), [language])
  const [view, setView] = useState<AuthView>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [formError, setFormError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [statusAnnouncement, setStatusAnnouncement] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const pendingFocusRef = useRef<AuthField | null>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const confirmationRef = useRef<HTMLInputElement>(null)
  const isRecovery = auth.recoveryPending && view !== 'password-updated'

  useEffect(() => {
    const field = pendingFocusRef.current
    if (!field) return
    pendingFocusRef.current = null
    if (field === 'email') emailRef.current?.focus()
    else if (field === 'password') passwordRef.current?.focus()
    else confirmationRef.current?.focus()
  }, [fieldErrors])

  function changeLanguage(next: LanguagePreference) {
    setLanguage(next)
    saveAuthLanguage(next)
    onLanguageChange?.(next)
    setFormError('')
    setFieldErrors({})
    setStatusAnnouncement('')
  }

  function changeView(next: AuthView) {
    setView(next)
    setFormError('')
    setFieldErrors({})
    setStatusAnnouncement('')
    setPassword('')
    setConfirmation('')
  }

  function clearFieldError(field: AuthField) {
    setFieldErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
    setFormError('')
  }

  function validate(): FieldErrors {
    const errors: FieldErrors = {}
    const normalizedEmail = email.trim()
    if (view !== 'password-updated' && !isRecovery) {
      if (!normalizedEmail) errors.email = copy.emailRequired
      else if (!validEmail.test(normalizedEmail)) errors.email = copy.emailInvalid
    } else if (view === 'forgot-password') {
      if (!normalizedEmail) errors.email = copy.emailRequired
      else if (!validEmail.test(normalizedEmail)) errors.email = copy.emailInvalid
    }

    if (isRecovery) {
      if (!password) errors.password = copy.passwordRequired
      else if (password.length < 8) errors.password = copy.passwordMinimum
      if (!confirmation) errors.confirmPassword = copy.passwordRequired
      else if (password !== confirmation) errors.confirmPassword = copy.passwordMismatch
    } else if (view === 'sign-in') {
      if (!password) errors.password = copy.passwordRequired
    } else if (view === 'sign-up') {
      if (!password) errors.password = copy.passwordRequired
      else if (password.length < 8) errors.password = copy.passwordMinimum
      if (!confirmation) errors.confirmPassword = copy.passwordRequired
      else if (password.length >= 8 && password !== confirmation) errors.confirmPassword = copy.passwordMismatch
    }
    return errors
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')
    const validation = validate()
    if (Object.keys(validation).length) {
      pendingFocusRef.current = validation.email
        ? 'email'
        : validation.password
          ? 'password'
          : 'confirmPassword'
      setFieldErrors(validation)
      return
    }

    setFieldErrors({})
    setIsSubmitting(true)
    try {
      if (isRecovery) {
        await auth.updatePassword(password)
        setPassword('')
        setConfirmation('')
        setView('password-updated')
        setStatusAnnouncement(copy.passwordUpdatedMessage)
      } else if (view === 'sign-in') {
        await auth.signIn(email.trim(), password)
      } else if (view === 'sign-up') {
        await auth.signUp(email.trim(), password)
        setPassword('')
        setConfirmation('')
        setView('verification-sent')
        setStatusAnnouncement(`${copy.verificationMessage} ${email.trim()}`)
      } else if (view === 'forgot-password') {
        await auth.sendPasswordReset(email.trim())
        setView('recovery-sent')
        setStatusAnnouncement(copy.recoverySentMessage)
      }
    } catch (error) {
      setFormError(getAuthErrorMessage(error, language))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function finishPasswordRecovery() {
    try {
      await auth.signOut()
      changeView('sign-in')
    } catch (error) {
      setFormError(getAuthErrorMessage(error, language))
    }
  }

  function renderEmailField() {
    const errorId = 'auth-email-error'
    return (
      <div className="auth-field">
        <label htmlFor="auth-email">{copy.emailLabel}</label>
        <input
          ref={emailRef}
          id="auth-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          required
          aria-invalid={fieldErrors.email ? 'true' : undefined}
          aria-describedby={fieldErrors.email ? errorId : undefined}
          onChange={(event) => {
            setEmail(event.target.value)
            clearFieldError('email')
          }}
        />
        {fieldErrors.email && <p className="auth-field-error" id={errorId}>{fieldErrors.email}</p>}
      </div>
    )
  }

  function renderPasswordField(label: string, field: 'password' | 'confirmPassword', autocomplete: string) {
    const error = fieldErrors[field]
    const errorId = `auth-${field}-error`
    const hintId = field === 'password' && (view === 'sign-up' || isRecovery) ? 'auth-password-hint' : undefined
    const describedBy = [hintId, error ? errorId : undefined].filter(Boolean).join(' ') || undefined
    return (
      <div className="auth-field">
        <label htmlFor={`auth-${field}`}>{label}</label>
        <input
          ref={field === 'password' ? passwordRef : confirmationRef}
          id={`auth-${field}`}
          name={field}
          type="password"
          autoComplete={autocomplete}
          value={field === 'password' ? password : confirmation}
          required
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          onChange={(event) => {
            if (field === 'password') setPassword(event.target.value)
            else setConfirmation(event.target.value)
            clearFieldError(field)
          }}
        />
        {hintId && <p className="auth-field-hint" id={hintId}>{copy.passwordHint}</p>}
        {error && <p className="auth-field-error" id={errorId}>{error}</p>}
      </div>
    )
  }

  function submitLabel() {
    if (isSubmitting) return copy.submitBusy
    if (isRecovery) return copy.updatePassword
    if (view === 'sign-up') return copy.signUpButton
    if (view === 'forgot-password') return copy.sendRecovery
    return copy.signInButton
  }

  const activeTitle = isRecovery
    ? copy.recoveryTitle
    : view === 'sign-up'
      ? copy.signUpTitle
      : view === 'forgot-password'
        ? copy.recoveryTitle
        : view === 'verification-sent'
          ? copy.verificationTitle
          : view === 'recovery-sent'
            ? copy.recoverySentTitle
            : view === 'password-updated'
              ? copy.passwordUpdatedTitle
              : copy.signInTitle

  return (
    <div className="auth-page">
      <aside className="auth-showcase" aria-label={copy.overviewLabel}>
        <div className="auth-showcase-brand">
          <img src="/images/timo-logo.png" alt="" width="58" height="58" />
          <span>imo</span>
        </div>
        <div className="auth-showcase-content">
          <p className="auth-eyebrow">{copy.showcaseEyebrow}</p>
          <p className="auth-showcase-title">{copy.featureHeading}</p>
          <p className="auth-tagline">{copy.brandTagline}</p>
          <ul className="auth-feature-list">
            {copy.features.map((feature) => (
              <li key={feature}>
                <span aria-hidden="true">✓</span>
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="auth-showcase-foot">{copy.showcaseFoot}</p>
      </aside>

      <main className="auth-main">
        <header className="auth-topbar">
          <span>{copy.languageLabel}</span>
          <div className="auth-language-switch" role="group" aria-label={copy.languageLabel}>
            <button
              type="button"
              aria-pressed={language === 'id'}
              onClick={() => changeLanguage('id')}
            >
              Bahasa Indonesia
            </button>
            <button
              type="button"
              aria-pressed={language === 'en'}
              onClick={() => changeLanguage('en')}
            >
              English
            </button>
          </div>
        </header>
        <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{statusAnnouncement}</p>

        <section className="auth-content" aria-labelledby="auth-title">
          <div className="auth-content-heading">
            <p className="auth-eyebrow auth-eyebrow-blue">{copy.formEyebrow}</p>
            <h1 id="auth-title">{activeTitle}</h1>
            {view === 'sign-in' && !isRecovery && <p>{copy.signInDescription}</p>}
            {view === 'sign-up' && !isRecovery && <p>{copy.signUpDescription}</p>}
            {view === 'forgot-password' && !isRecovery && <p>{copy.recoveryDescription}</p>}
          </div>

          <p className="auth-form-error" role="alert" aria-live="assertive" aria-atomic="true">{formError}</p>

          {view === 'verification-sent' && !isRecovery && (
            <div className="auth-result">
              <span className="auth-result-mark" aria-hidden="true">✉</span>
              <p>{copy.verificationMessage}</p>
              <strong>{email}</strong>
              <button type="button" className="auth-text-button" onClick={() => changeView('sign-in')}>
                {copy.backToSignIn}
              </button>
            </div>
          )}

          {view === 'recovery-sent' && !isRecovery && (
            <div className="auth-result">
              <span className="auth-result-mark" aria-hidden="true">✉</span>
              <p>{copy.recoverySentMessage}</p>
              <button type="button" className="auth-text-button" onClick={() => changeView('sign-in')}>
                {copy.backToSignIn}
              </button>
            </div>
          )}

          {view === 'password-updated' && !isRecovery && (
            <div className="auth-result">
              <span className="auth-result-mark" aria-hidden="true">✓</span>
              <p>{copy.passwordUpdatedMessage}</p>
              <button type="button" className="auth-primary-button" onClick={() => { void finishPasswordRecovery() }}>
                {copy.signInButton}
              </button>
            </div>
          )}

          {!['verification-sent', 'recovery-sent', 'password-updated'].includes(view) || isRecovery ? (
            <form
              className="auth-form"
              aria-label={isRecovery ? copy.updatePassword : view === 'forgot-password' ? copy.recoveryFormName : view === 'sign-up' ? copy.signUpButton : copy.signInFormName}
              aria-busy={isSubmitting}
              onSubmit={handleSubmit}
              noValidate
            >
              {!isRecovery && renderEmailField()}
              {view !== 'forgot-password' || isRecovery
                ? renderPasswordField(isRecovery ? copy.newPasswordLabel : copy.passwordLabel, 'password', isRecovery || view === 'sign-up' ? 'new-password' : 'current-password')
                : null}
              {(isRecovery || view === 'sign-up') && renderPasswordField(
                isRecovery ? copy.confirmNewPasswordLabel : copy.confirmPasswordLabel,
                'confirmPassword',
                'new-password',
              )}

              <button type="submit" className="auth-primary-button" disabled={isSubmitting} aria-busy={isSubmitting}>
                {submitLabel()}
              </button>

              {view === 'sign-in' && !isRecovery && (
                <div className="auth-form-links">
                  <button type="button" className="auth-text-button" onClick={() => changeView('forgot-password')}>
                    {copy.forgotPassword}
                  </button>
                  <p>{copy.hasAccount} <button type="button" className="auth-text-button" onClick={() => changeView('sign-up')}>{copy.createAccount}</button></p>
                </div>
              )}

              {(view === 'sign-up' || view === 'forgot-password') && !isRecovery && (
                <button type="button" className="auth-text-button auth-back-button" onClick={() => changeView('sign-in')}>
                  {copy.backToSignIn}
                </button>
              )}
            </form>
          ) : null}

          <p className="auth-data-notice">{copy.existingDataNotice}</p>
        </section>
      </main>
    </div>
  )
}
