import { Check, Cloud, TriangleAlert } from 'lucide-react'
import type { LanguagePreference } from '../domain/types'
import type { WorkspaceSyncStatus } from '../data/useSyncedTimoData'

export function SyncStatus({
  language, status, pendingCount, cacheError, isClearing, resetNotice, onRetry, onDismissReset,
}: {
  language: LanguagePreference
  status: WorkspaceSyncStatus
  pendingCount: number
  cacheError: boolean
  isClearing: boolean
  resetNotice: boolean
  onRetry: () => void
  onDismissReset: () => void
}) {
  const id = language === 'id'
  const message = isClearing
    ? id ? 'Mengosongkan workspace…' : 'Clearing workspace…'
    : status === 'error'
      ? id ? 'Belum tersinkron. Periksa koneksi internetmu.' : 'Not synced. Check your internet connection.'
      : status === 'syncing' || pendingCount > 0
        ? id ? 'Menyinkronkan perubahan…' : 'Syncing changes…'
        : id ? 'Tersinkron dengan akunmu' : 'Synced to your account'
  const Icon = status === 'error' ? TriangleAlert : status === 'synced' && pendingCount === 0 ? Check : Cloud
  return (
    <div className="sync-status-area">
      <div className={`sync-status-line ${status === 'error' ? 'sync-status-error' : ''}`}>
        <Icon size={16} aria-hidden="true" />
        <p role="status" aria-live="polite" aria-atomic="true">{message}</p>
        {status === 'error' && <button className="text-action" type="button" onClick={onRetry}>{id ? 'Coba lagi' : 'Try again'}</button>}
      </div>
      <div role="alert" aria-atomic="true">
        {cacheError && pendingCount > 0 && <p className="sync-warning">{id
          ? 'Penyimpanan pemulihan browser tidak tersedia. Jangan tutup halaman ini sebelum sinkronisasi selesai.'
          : 'Browser recovery storage is unavailable. Do not close this page until syncing completes.'}</p>}
      </div>
      {resetNotice && <div className="sync-reset-notice">
        <p>{id ? 'Workspace dikosongkan dari perangkat lain. Perubahan lama yang belum tersinkron tidak dipulihkan.' : 'Your workspace was cleared on another device. Older unsynced changes were not restored.'}</p>
        <button type="button" className="text-action" onClick={onDismissReset}>{id ? 'Tutup' : 'Dismiss'}</button>
      </div>}
    </div>
  )
}
