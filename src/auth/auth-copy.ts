import type { LanguagePreference } from '../domain/types'

export interface AuthCopy {
  languageLabel: string
  overviewLabel: string
  showcaseEyebrow: string
  formEyebrow: string
  showcaseFoot: string
  brandTagline: string
  featureHeading: string
  features: string[]
  existingDataNotice: string
  signInFormName: string
  signInTitle: string
  signInDescription: string
  signInButton: string
  emailLabel: string
  passwordLabel: string
  confirmPasswordLabel: string
  passwordHint: string
  forgotPassword: string
  createAccount: string
  hasAccount: string
  backToSignIn: string
  signUpTitle: string
  signUpDescription: string
  signUpButton: string
  verificationTitle: string
  verificationMessage: string
  recoveryFormName: string
  recoveryTitle: string
  recoveryDescription: string
  sendRecovery: string
  recoverySentTitle: string
  recoverySentMessage: string
  newPasswordLabel: string
  confirmNewPasswordLabel: string
  updatePassword: string
  passwordUpdatedTitle: string
  passwordUpdatedMessage: string
  loadingTitle: string
  loadingMessage: string
  setupRequiredTitle: string
  setupRequiredMessage: string
  setupRequiredSteps: string[]
  sessionExpired: string
  workspaceLoadErrorTitle: string
  workspaceLoadError: string
  retry: string
  signOut: string
  submitBusy: string
  emailRequired: string
  emailInvalid: string
  passwordRequired: string
  passwordMinimum: string
  passwordMismatch: string
  invalidCredentials: string
  emailNotConfirmed: string
  accountAlreadyExists: string
  weakPassword: string
  rateLimited: string
  networkError: string
  genericError: string
}

export const authCopy: Record<LanguagePreference, AuthCopy> = {
  id: {
    languageLabel: 'Bahasa',
    overviewLabel: 'Ringkasan Timo',
    showcaseEyebrow: 'KAWAN BELAJAR',
    formEyebrow: 'LANGKAH BERIKUTNYA DIMULAI DI SINI',
    showcaseFoot: 'Sedikit kemajuan, setiap hari.',
    brandTagline: 'Ruang belajar yang membantumu maju, satu langkah setiap hari.',
    featureHeading: 'Semua rencana belajar, di satu tempat.',
    features: [
      'Ringkasan harian dan pengingat tugas',
      'Tugas, tenggat, dan prioritas yang jelas',
      'Jadwal kelas dan kalender kegiatan',
      'Jalur belajar berbantuan AI dan catatan pengeluaran',
    ],
    existingDataNotice: 'Data Timo lama di browser ini tidak akan dipindahkan ke akun baru.',
    signInFormName: 'Masuk',
    signInTitle: 'Selamat datang kembali',
    signInDescription: 'Masuk untuk melanjutkan rencana belajarmu.',
    signInButton: 'Masuk',
    emailLabel: 'Email',
    passwordLabel: 'Kata sandi',
    confirmPasswordLabel: 'Konfirmasi kata sandi',
    passwordHint: 'Gunakan kata sandi minimal 8 karakter.',
    forgotPassword: 'Lupa kata sandi?',
    createAccount: 'Buat akun',
    hasAccount: 'Sudah punya akun?',
    backToSignIn: 'Kembali ke masuk',
    signUpTitle: 'Buat akun Timo',
    signUpDescription: 'Workspace baru dimulai kosong dan siap kamu atur.',
    signUpButton: 'Buat akun',
    verificationTitle: 'Periksa emailmu',
    verificationMessage: 'Kami mengirim tautan verifikasi ke alamat ini. Buka tautan tersebut sebelum masuk ke Timo.',
    recoveryFormName: 'Reset kata sandi',
    recoveryTitle: 'Atur ulang kata sandi',
    recoveryDescription: 'Masukkan email akunmu dan kami akan mengirim tautan pemulihan.',
    sendRecovery: 'Kirim tautan pemulihan',
    recoverySentTitle: 'Periksa emailmu',
    recoverySentMessage: 'Jika alamat tersebut terdaftar, tautan pemulihan akan segera dikirim.',
    newPasswordLabel: 'Kata sandi baru',
    confirmNewPasswordLabel: 'Konfirmasi kata sandi baru',
    updatePassword: 'Simpan kata sandi baru',
    passwordUpdatedTitle: 'Kata sandi diperbarui',
    passwordUpdatedMessage: 'Kata sandi barumu sudah disimpan. Masuk untuk melanjutkan.',
    loadingTitle: 'Menyiapkan Timo',
    loadingMessage: 'Memeriksa akunmu dengan aman.',
    setupRequiredTitle: 'Hubungkan Timo ke Supabase',
    setupRequiredMessage: 'Login belum tersedia sampai konfigurasi Supabase selesai.',
    setupRequiredSteps: ['Buat project Supabase.', 'Tambahkan URL project dan public anon key ke file .env.', 'Jalankan migrasi database yang disertakan.'],
    sessionExpired: 'Sesi berakhir. Masuk kembali untuk melanjutkan.',
    workspaceLoadErrorTitle: 'Workspace belum dimuat',
    workspaceLoadError: 'Periksa koneksi internetmu lalu coba lagi.',
    retry: 'Coba lagi',
    signOut: 'Keluar',
    submitBusy: 'Memproses…',
    emailRequired: 'Masukkan alamat email.',
    emailInvalid: 'Masukkan alamat email yang valid.',
    passwordRequired: 'Masukkan kata sandi.',
    passwordMinimum: 'Gunakan kata sandi minimal 8 karakter.',
    passwordMismatch: 'Kata sandi tidak cocok.',
    invalidCredentials: 'Email atau kata sandi belum sesuai. Periksa kembali lalu coba lagi.',
    emailNotConfirmed: 'Verifikasi emailmu terlebih dahulu melalui tautan di kotak masuk.',
    accountAlreadyExists: 'Akun dengan email ini sudah ada. Coba masuk.',
    weakPassword: 'Kata sandi belum cukup kuat. Gunakan minimal 8 karakter.',
    rateLimited: 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.',
    networkError: 'Tidak dapat terhubung. Periksa koneksi internet lalu coba lagi.',
    genericError: 'Permintaan belum berhasil. Coba lagi sebentar lagi.',
  },
  en: {
    languageLabel: 'Language',
    overviewLabel: 'Timo overview',
    showcaseEyebrow: 'YOUR STUDY COMPANION',
    formEyebrow: 'YOUR NEXT STEP STARTS HERE',
    showcaseFoot: 'A little progress, every day.',
    brandTagline: 'A study space to help you move forward, one step at a time.',
    featureHeading: 'Your study plans, all in one place.',
    features: [
      'Daily overview and task reminders',
      'Tasks, deadlines, and clear priorities',
      'Class schedules and calendar events',
      'AI-assisted learning paths and expense tracking',
    ],
    existingDataNotice: 'Existing Timo data in this browser will not be moved to your new account.',
    signInFormName: 'Sign in',
    signInTitle: 'Welcome back',
    signInDescription: 'Sign in to continue your study plans.',
    signInButton: 'Sign in',
    emailLabel: 'Email address',
    passwordLabel: 'Password',
    confirmPasswordLabel: 'Confirm password',
    passwordHint: 'Use at least 8 characters.',
    forgotPassword: 'Forgot password?',
    createAccount: 'Create an account',
    hasAccount: 'Already have an account?',
    backToSignIn: 'Back to sign in',
    signUpTitle: 'Create your Timo account',
    signUpDescription: 'Your new workspace starts empty and is ready for you.',
    signUpButton: 'Create an account',
    verificationTitle: 'Check your email',
    verificationMessage: 'We sent a verification link to this address. Open it before signing in to Timo.',
    recoveryFormName: 'Reset password',
    recoveryTitle: 'Reset your password',
    recoveryDescription: 'Enter your account email and we will send a recovery link.',
    sendRecovery: 'Send recovery link',
    recoverySentTitle: 'Check your email',
    recoverySentMessage: 'If that address has an account, a recovery link will arrive shortly.',
    newPasswordLabel: 'New password',
    confirmNewPasswordLabel: 'Confirm new password',
    updatePassword: 'Save new password',
    passwordUpdatedTitle: 'Password updated',
    passwordUpdatedMessage: 'Your new password is saved. Sign in to continue.',
    loadingTitle: 'Getting Timo ready',
    loadingMessage: 'Checking your account securely.',
    setupRequiredTitle: 'Connect Timo to Supabase',
    setupRequiredMessage: 'Login will be available after Supabase is configured.',
    setupRequiredSteps: ['Create a Supabase project.', 'Add the project URL and public anon key to your local .env file.', 'Apply the included database migration.'],
    sessionExpired: 'Your session ended. Sign in again to continue.',
    workspaceLoadErrorTitle: 'Could not load your workspace',
    workspaceLoadError: 'Check your internet connection and try again.',
    retry: 'Try again',
    signOut: 'Sign out',
    submitBusy: 'Working…',
    emailRequired: 'Enter your email address.',
    emailInvalid: 'Enter a valid email address.',
    passwordRequired: 'Enter your password.',
    passwordMinimum: 'Use at least 8 characters.',
    passwordMismatch: 'The passwords do not match.',
    invalidCredentials: 'That email and password do not match. Check them and try again.',
    emailNotConfirmed: 'Verify your email first using the link in your inbox.',
    accountAlreadyExists: 'An account with this email already exists. Try signing in.',
    weakPassword: 'That password is not strong enough. Use at least 8 characters.',
    rateLimited: 'Too many attempts. Wait a moment and try again.',
    networkError: 'Could not connect. Check your internet connection and try again.',
    genericError: 'That request did not work. Please try again.',
  },
}

const LANGUAGE_STORAGE_KEY = 'timo-auth-language-v1'

export function getAuthCopy(language: LanguagePreference): AuthCopy {
  return authCopy[language]
}

export function loadAuthLanguage(): LanguagePreference {
  try {
    return window.localStorage.getItem(LANGUAGE_STORAGE_KEY) === 'en' ? 'en' : 'id'
  } catch {
    return 'id'
  }
}

export function saveAuthLanguage(language: LanguagePreference): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
  } catch {
    // The preference remains available in component state for this visit.
  }
}

export function getAuthErrorMessage(error: unknown, language: LanguagePreference): string {
  const copy = getAuthCopy(language)
  const record = typeof error === 'object' && error !== null
    ? error as { code?: unknown; message?: unknown; name?: unknown }
    : null
  const code = typeof record?.code === 'string' ? record.code.toLowerCase() : ''
  const message = typeof record?.message === 'string' ? record.message.toLowerCase() : ''
  const name = typeof record?.name === 'string' ? record.name.toLowerCase() : ''

  if (code === 'invalid_credentials' || /invalid login|invalid credentials|email or password/.test(message)) {
    return copy.invalidCredentials
  }
  if (code === 'email_not_confirmed' || /email not confirmed|email confirmation required/.test(message)) {
    return copy.emailNotConfirmed
  }
  if (/already registered|user already exists|already been registered/.test(message)) {
    return copy.accountAlreadyExists
  }
  if (/weak password|password should be|password.*too short/.test(message)) {
    return copy.weakPassword
  }
  if (code === 'over_request_rate_limit' || code === 'too_many_requests' || /rate limit|too many requests/.test(message)) {
    return copy.rateLimited
  }
  if (name === 'typeerror' || /fetch failed|network error|failed to fetch/.test(message)) {
    return copy.networkError
  }
  if (message === 'email_confirmation_required') return copy.emailNotConfirmed
  return copy.genericError
}
