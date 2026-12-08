import { useEffect, useId, useRef, useState } from 'react'
import type { MultiDeviceNotice } from '../auth/multi-device-coordinator'
import { Dialog } from './UI'

interface MultiDeviceConflictNoticeProps {
  notice: MultiDeviceNotice | null
  language: 'id' | 'en'
  onKeep: () => void
  onDismiss: () => void
  onRevokeDevice: (sessionId: string) => Promise<void>
}

const copy = {
  en: {
    trigger: 'Another device saved changes. Is this you?',
    question: 'Is this you?',
    description: 'Another session saved changes while you were editing. You can keep both sessions active and continue merging your edits, or review the other session. Your edits may still be syncing.',
    keep: 'Yes, keep both sessions',
    no: 'No, review this session',
    later: 'Not now',
    confirmTitle: 'Sign out the other session?',
    confirmDescription: 'Only the session that sent this update will be signed out. Your current session and all other sessions will stay active. This will not undo changes already saved.',
    cancel: 'Cancel',
    revoke: 'Sign out this session',
    busy: 'Signing out…',
    error: 'Could not sign out this session. Check your connection and try again.',
    retry: 'Try again',
    close: 'Close dialog',
  },
  id: {
    trigger: 'Perangkat lain menyimpan perubahan. Apakah ini kamu?',
    question: 'Apakah ini kamu?',
    description: 'Sesi lain menyimpan perubahan saat kamu sedang mengedit. Kamu dapat mempertahankan kedua sesi dan melanjutkan penggabungan perubahan, atau meninjau sesi lain. Perubahanmu mungkin masih disinkronkan.',
    keep: 'Ya, pertahankan kedua sesi',
    no: 'Bukan, tinjau sesi ini',
    later: 'Nanti saja',
    confirmTitle: 'Keluarkan sesi lain?',
    confirmDescription: 'Hanya sesi yang mengirim pembaruan ini yang akan dikeluarkan. Sesi saat ini dan semua sesi lainnya tetap aktif. Perubahan yang sudah disimpan tidak akan dibatalkan.',
    cancel: 'Batal',
    revoke: 'Keluarkan sesi ini',
    busy: 'Mengeluarkan sesi…',
    error: 'Sesi ini belum dapat dikeluarkan. Periksa koneksi lalu coba lagi.',
    retry: 'Coba lagi',
    close: 'Tutup dialog',
  },
}

export function MultiDeviceConflictNotice({
  notice, language, onKeep, onDismiss, onRevokeDevice,
}: MultiDeviceConflictNoticeProps) {
  const c = copy[language]
  const [selectedNotice, setSelectedNotice] = useState<MultiDeviceNotice | null>(null)
  const [step, setStep] = useState<'question' | 'confirm' | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const safeButtonRef = useRef<HTMLButtonElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const pendingRef = useRef(false)
  const mountedRef = useRef(false)
  const wasOpenRef = useRef(false)
  const descriptionId = useId()

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  useEffect(() => {
    if (step) safeButtonRef.current?.focus()
    else if (wasOpenRef.current) triggerRef.current?.focus()
    wasOpenRef.current = step !== null
  }, [step])

  useEffect(() => {
    const dialog = bodyRef.current?.closest('dialog')
    if (!dialog) return
    dialog.lang = language
    dialog.setAttribute('aria-describedby', descriptionId)
  }, [step, language, descriptionId])

  function openNotice() {
    if (!notice || step) return
    // Keep failed/in-flight work attached to its original target, even when
    // the trigger is reopened after Escape. The parent queues notices FIFO.
    if (selectedNotice && (failed || pendingRef.current)) {
      setStep('confirm')
      return
    }
    setSelectedNotice({ ...notice })
    setFailed(false)
    setStep('question')
  }

  function finish(onHandled: () => void) {
    if (pendingRef.current) return
    setStep(null)
    setSelectedNotice(null)
    setFailed(false)
    onHandled()
  }

  async function revokeSelectedSession() {
    if (!selectedNotice || step !== 'confirm' || pendingRef.current) return
    pendingRef.current = true
    setBusy(true)
    try {
      await onRevokeDevice(selectedNotice.sessionId)
      if (!mountedRef.current) return
      setStep(null)
      setSelectedNotice(null)
      setFailed(false)
      onDismiss()
    } catch {
      if (mountedRef.current) setFailed(true)
    } finally {
      pendingRef.current = false
      if (mountedRef.current) setBusy(false)
    }
  }

  return <>
    <div className="multi-device-notice" role="status" aria-live="polite" aria-atomic="true" lang={language}>
      {notice && <button
        ref={triggerRef}
        type="button"
        className="button button-secondary multi-device-notice-trigger"
        aria-haspopup="dialog"
        aria-expanded={step !== null}
        disabled={step !== null}
        onClick={openNotice}
      >{c.trigger}</button>}
    </div>
    {!step && failed && <p className="form-error" role="alert" lang={language}>{c.error}</p>}
    {!step && busy && <p role="status" lang={language}>{c.busy}</p>}
    {step && selectedNotice && <Dialog
      key={step}
      title={step === 'question' ? c.question : c.confirmTitle}
      onClose={() => setStep(null)}
      className="multi-device-dialog"
      closeLabel={c.close}
    >
      <div className="form-stack" ref={bodyRef} aria-busy={busy}>
        <p id={descriptionId}>{step === 'question' ? c.description : c.confirmDescription}</p>
        {failed && <p className="form-error" role="alert">{c.error}</p>}
        <div className="dialog-actions">
          <button ref={safeButtonRef} type="button" className="button button-secondary" disabled={busy} onClick={() => finish(onDismiss)}>
            {step === 'question' ? c.later : c.cancel}
          </button>
          {step === 'question' ? <>
            <button type="button" className="button button-primary" onClick={() => finish(onKeep)}>{c.keep}</button>
            <button type="button" className="button button-secondary" onClick={() => setStep('confirm')}>{c.no}</button>
          </> : <button type="button" className="button button-danger-quiet" disabled={busy} aria-busy={busy} onClick={() => { void revokeSelectedSession() }}>
            {busy ? c.busy : failed ? c.retry : c.revoke}
          </button>}
        </div>
      </div>
    </Dialog>}
  </>
}
