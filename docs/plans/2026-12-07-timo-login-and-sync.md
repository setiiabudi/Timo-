# Timo Login and Multi-Device Sync Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add verified Supabase email/password accounts, a bilingual login gate, and secure multi-device workspace sync with conflict merging and targeted device revocation.

**Architecture:** Keep Timo's `TimoData` shape as a per-user JSONB workspace, with a revisioned change journal and database RPC for atomic field-level patches. Supabase Auth plus a per-session registry and RLS isolate accounts and revoke individual devices; the existing local store is not used for authenticated workspace data.

**Tech Stack:** React 19, TypeScript, Vitest, Supabase JS, Supabase Auth/Postgres/Realtime, SQL RLS.

---

## File map

**Create**
- `src/auth/supabase.ts`: optional client configuration and singleton.
- `src/auth/AuthContext.tsx`: auth state and auth actions.
- `src/auth/AuthGate.tsx`, `src/auth/AuthPage.tsx`, `src/auth/auth-copy.ts`: startup gate and bilingual login/signup/recovery UI.
- `src/auth/session-id.ts`: decode the current JWT session ID for same-session event filtering only.
- `src/auth/device-sessions.ts`, `src/auth/multi-device-coordinator.ts`: session heartbeats, revocation, remote change prompts.
- `src/components/MultiDeviceConflictNotice.tsx`: accessible notification and two-step prompt for another device.
- `src/data/sync-patches.ts`, `src/data/cloud-workspace.ts`, `src/data/useSyncedTimoData.ts`: diff/merge, repository and React persistence.
- `src/vite-env.d.ts`: Vite client environment types required for `import.meta.env`.
- `supabase/migrations/20261207_timo_auth_sync.sql`: tables, RPCs, RLS and Realtime.
- `src/auth/*.test.ts(x)`, `src/data/{sync-patches,cloud-workspace,useSyncedTimoData}.test.ts(x)`, `src/components/MultiDeviceConflictNotice.test.tsx`, `src/App.test.tsx`: focused tests.
- `docs/setup/supabase.md`: project, email, env, SQL and local setup.

**Modify**
- `package.json`, `package-lock.json`, `.env.example`, `README.md`: SDK and setup docs.
- `src/main.tsx`, `src/App.tsx`, `src/data/seed.ts`: mount auth context, gate the current app and initialize new accounts in the selected language.
- `src/pages/SettingsPage.tsx`, `src/components/settings/ProfileSecuritySections.tsx`, `src/domain/settings-copy.ts`: account email, devices, sign-out, workspace clear, bilingual copy.
- `src/styles.css`: responsive login and sync-status styles.
- Existing tests for storage, settings and app shell: protect local-data isolation and new account controls.

The feature is one plan because auth, the account data source, and multi-device sync must ship together for a useful logged-in workspace. This directory is not a Git repository, so worktree and commit steps are unavailable; use passing tests/builds as checkpoints.

## Tasks

### Task 1: Add the Supabase client and configuration boundary

**Files:** Create `src/auth/supabase.ts`, `src/auth/supabase.test.ts`; modify `package.json`, `package-lock.json`, `.env.example`.

- [x] **Step 1: Write failing tests** for the exported `createSupabaseClient(config)` contract:

```ts
expect(createSupabaseClient({ url: '', anonKey: '' })).toBeNull()
expect(createSupabaseClient({ url: 'https://project.supabase.co', anonKey: 'public-test-key' })).not.toBeNull()
```

- [x] **Step 2: Run `npm test -- src/auth/supabase.test.ts`**; expect failures because the module does not exist.
- [x] **Step 3: Install `@supabase/supabase-js`** with `npm install @supabase/supabase-js`; add only `VITE_SUPABASE_URL=` and `VITE_SUPABASE_ANON_KEY=` to `.env.example`.
- [x] **Step 4: Implement the client factory** with this public shape:

```ts
export function createSupabaseClient(config: { url: string; anonKey: string }) {
  if (!config.url.trim() || !config.anonKey.trim()) return null
  return createClient(config.url, config.anonKey, {
    auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true },
  })
}
export const supabase = createSupabaseClient({
  url: import.meta.env.VITE_SUPABASE_URL ?? '',
  anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY ?? '',
})
```

Never read or expose a service-role key. Add `src/vite-env.d.ts` containing `/// <reference types="vite/client" />` so TypeScript recognizes Vite's `import.meta.env`.
- [x] **Step 5: Run `npm test -- src/auth/supabase.test.ts`**; expect configuration tests to pass without credentials.
- [x] **Step 6: Run `npm run build`**; expect the client module to type-check without credentials.

### Task 2: Define patch operations and merge behavior

**Files:** Create `src/data/sync-patches.ts`, `src/data/sync-patches.test.ts`.

- [x] **Step 1: Write failing tests** against these APIs: `diffTimoData(base, next, baseRevision)`, `applySyncPatches(data, patches)`, and `mergeCommittedPatches(data, batches)`. Include a task insert, task delete, nested setting edit, disjoint edits from two sessions, same-field edits at revisions 4 and 5, and deletion not restoring an item. Test rejection of pre-reset patches in Task 4's repository/RPC tests. Example:

```ts
const base = createEmptyData()
const local = { ...base, tasks: [{ ...task, title: 'Essay' }] }
expect(diffTimoData(base, local, 0)).toMatchObject([
  { op: 'upsert', collection: 'tasks', key: task.id, changes: expect.objectContaining({ title: 'Essay' }) },
])
```

- [x] **Step 2: Run `npm test -- src/data/sync-patches.test.ts`**; expect module-not-found failures.
- [x] **Step 3: Implement `SyncPatch`** as `{ op: 'upsert' | 'delete' | 'merge'; collection: SyncCollection; key: string; changes?: Record<string, unknown>; deletedFields?: string[]; baseRevision: number }`, where `SyncCollection` is `'tasks' | 'events' | 'topics' | 'roadmap' | 'learningPath' | 'learningMaterials' | 'practiceAttempts' | 'learningActivity' | 'learningChat' | 'expenses' | 'dailySummaries' | 'settings' | 'learningGoal' | 'schemaVersion'`. Key records by `id`, `learningMaterials` by `moduleId`, and `dailySummaries` by `date`; `changes` keys are JSON-pointer paths relative to that record. Diff objects recursively, nested `id` arrays by ID, and scalar arrays as one field. Exclude `settings.email`; it is derived from Supabase Auth.
- [x] **Step 4: Define committed batches** as `{ revision: number; sessionId: string; patches: SyncPatch[] }`; the database supplies `revision` and `sessionId` from its transaction/JWT, not from client patch input.
- [x] **Step 5: Implement `applySyncPatches` and `mergeCommittedPatches`**: combine independent fields, apply the higher committed revision to the same path, and reject patches whose base revision predates the latest reset marker.
- [x] **Step 6: Run `npm test -- src/data/sync-patches.test.ts`**; expect all merge cases to pass.

### Task 3: Create Supabase schema, session guards, and atomic RPCs

**Files:** Create `supabase/migrations/20261207_timo_auth_sync.sql`; create `docs/setup/supabase.md`.

- [x] **Step 1: Write the migration skeleton** with transaction markers and named sections for workspace, journal, devices, RLS, RPCs, and Realtime.
- [x] **Step 2: Add tables and constraints**: `timo_workspaces(user_id, data, revision, reset_revision, updated_at)`, `timo_changes(user_id, revision, session_id, patches, created_at)` with `(user_id, revision)` primary key, and `timo_device_sessions(user_id, session_id, device_label, last_seen_at, revoked_at)` with `(user_id, session_id)` primary key. Reference `auth.users(id) ON DELETE CASCADE`.
- [x] **Step 3: Add RLS and session validation**. Enable RLS on all three tables; every workspace/journal policy checks `user_id = auth.uid()` and the active `auth.jwt()->>'session_id'`. Use a narrowly scoped SQL helper with a fixed `search_path` to check revocation without recursive RLS. A revoked session may read only its own device-registry row so its Realtime listener can observe revocation; it has no workspace/journal access.
- [x] **Step 4: Add RPCs** `register_timo_device`, `heartbeat_timo_device`, `get_or_create_timo_workspace(p_language)`, `apply_timo_patches`, `clear_timo_workspace(p_language)`, and `revoke_timo_device`. Each derives the owner from `auth.uid()`; never accept a caller-selected owner ID. Validate `p_language` against `id`/`en`. `apply_timo_patches` derives the source session from `auth.jwt()->>'session_id'`, locks the workspace row, applies incoming patches over current server data in commit order, increments revision, and inserts the journal record in one transaction. Reject patches older than `reset_revision`; reject invalid future revisions and malformed payloads.
- [x] **Step 5: Add the reset rule**: clearing replaces data with empty data, increments revision, updates `reset_revision`, deletes old journal payloads, and inserts one payload-free reset marker. Reject patches with `base_revision < reset_revision`.
- [x] **Step 6: Enable Realtime** for workspace, changes, and device-session changes. Add setup documentation for applying this migration and testing owner isolation with two authenticated accounts.
- [x] **Step 7: Review SQL** for grants, fixed `search_path`, RLS coverage, and absence of service-role usage in client-accessible code. Live database execution remains unverified because this environment has no Supabase project, PostgreSQL client, Supabase CLI, or Docker.

### Task 4: Add the cloud workspace repository and account-scoped cache

**Files:** Create `src/data/cloud-workspace.ts`, `src/data/cloud-workspace.test.ts`.

- [x] **Step 1: Write failing repository tests** for first-login empty workspace initialization, loading an existing revision, submitting a patch batch, rejected stale-reset patches, and a user-scoped cache key.
- [x] **Step 2: Run `npm test -- src/data/cloud-workspace.test.ts`**; expect module-not-found failures.
- [x] **Step 3: Implement this repository contract** and mock `client.rpc` in unit tests:

```ts
loadWorkspace(client, language): Promise<{ data: TimoData; revision: number }>
applyPatches(client, baseRevision, patches): Promise<{ data: TimoData; revision: number }>
clearWorkspace(client, language): Promise<{ data: TimoData; revision: number }>
```

Use the RPC names from Task 3. Store pending patches under `timo-account-cache-v1:<userId>`; never read `timo-data-v1` in this module. Validate the RPC response shape/revision before exposing workspace data; let Supabase's authenticated client attach the session and do not send a user ID.
- [x] **Step 4: Run the focused tests** and verify RPC parameters forward the correct base revision without accepting a caller-supplied user ID; the Supabase client attaches the authenticated session.
- [x] **Step 5: Add cache tests** proving user A's pending patches are not returned for user B and a reset marker discards patches from an older revision.
- [x] **Step 6: Run `npm test -- src/data/cloud-workspace.test.ts`** and expect all repository/cache cases to pass.

### Task 5: Implement Supabase Auth state and actions

**Files:** Create `src/auth/AuthContext.tsx`, `src/auth/AuthContext.test.tsx`, `src/auth/session-id.ts`, `src/auth/session-id.test.ts`.

- [x] **Step 1: Add failing provider tests** for initial loading, signed-out state, restored verified session, signup awaiting confirmation, login errors, recovery email, a `PASSWORD_RECOVERY` callback event, password update, and sign-out.
- [x] **Step 2: Run `npm test -- src/auth/AuthContext.test.tsx`**; expect module-not-found failures.
- [x] **Step 3: Define the context contract**:

```ts
type AuthStatus = 'loading' | 'signed-out' | 'signed-in' | 'unconfigured'
type AuthState = { status: AuthStatus; session: Session | null; sessionId: string | null; recoveryPending: boolean }
type AuthActions = {
  signIn(email: string, password: string): Promise<void>
  signUp(email: string, password: string): Promise<void>
  sendPasswordReset(email: string): Promise<void>
  updatePassword(password: string): Promise<void>
  signOut(): Promise<void>
}
```

- [x] **Step 4: Add `getSessionId(accessToken)`** that base64url-decodes the JWT payload and returns its string `session_id`, or `null` for malformed/missing claims. Test valid, missing, and malformed payloads; use this only to match Realtime events, never to authorize RPC calls.
- [x] **Step 5: Implement the provider** using `auth.getSession()` and `auth.onAuthStateChange()`; expose `recoveryPending` for `PASSWORD_RECOVERY`, session, and decoded `sessionId`; unsubscribe on unmount. Treat unverified/no session as signed out, surface Supabase errors, and never store submitted passwords in context or local storage.
- [x] **Step 6: Make sign-out device-local** with `auth.signOut({ scope: 'local' })`; test that it does not call global sign-out.
- [x] **Step 7: Run provider and session-ID tests** with mocked Supabase Auth; expect each action to call the matching `signInWithPassword`, `signUp`, `resetPasswordForEmail`, `updateUser`, or local `signOut`.

### Task 6: Build the bilingual login, signup, and recovery screen

**Files:** Create `src/auth/AuthPage.tsx`, `src/auth/auth-copy.ts`, `src/auth/AuthPage.test.tsx`; modify `src/styles.css`.

- [x] **Step 1: Write failing UI tests** for Indonesian default text, English toggle, email/password labels, password confirmation, required-field feedback, signup “check email” state, reset-email state, and accessible Supabase errors.
- [x] **Step 2: Run `npm test -- src/auth/AuthPage.test.tsx`**; expect missing component failures.
- [x] **Step 3: Implement `auth-copy.ts`** as complete `id` and `en` dictionaries for sign-in, signup, verification, password recovery, loading, setup-required, and error states. Do not embed untranslated auth errors in JSX.
- [x] **Step 4: Implement `AuthPage`** with the approved split layout and `/images/timo-logo.png`; show the feature list, email/password sign-in, create-account, forgot-password, and language controls. Signup validates matching passwords and an 8-character minimum before calling `signUp`.
- [x] **Step 5: Add responsive styles** in `src/styles.css`; ensure the form stacks below the feature panel at narrow widths and all fields have visible labels and keyboard focus.
- [x] **Step 6: Run `npm test -- src/auth/AuthPage.test.tsx`**; expect all localized states and input validation cases to pass. Visual browser verification is deferred until AuthPage is mounted in Task 7.

### Task 7: Gate the planner and load cloud data before rendering it

**Files:** Create `src/auth/AuthGate.tsx`, `src/auth/AuthGate.test.tsx`, `src/data/useSyncedTimoData.ts`, `src/data/useSyncedTimoData.test.ts`, `src/App.test.tsx`; modify `src/main.tsx`, `src/App.tsx`, `src/data/seed.ts`.

- [x] **Step 1: Add failing tests**: unconfigured users see setup guidance; unauthenticated users see `AuthPage`; loading does not render `AppShell`; a first account loads empty data; a selected `id` locale initializes new data in Indonesian; signed-in users never call `loadData()` or write `timo-data-v1`.
- [x] **Step 2: Run `npm test -- src/auth/AuthGate.test.tsx src/data/useSyncedTimoData.test.ts src/App.test.tsx`**; expect missing module/behavior failures.
- [x] **Step 3: Update `createEmptyData`** to accept `language: LanguagePreference = 'en'` and assign `settings.language = language`; keep existing no-argument tests passing.
- [x] **Step 4: Implement `useSyncedTimoData(userId, sessionId, language)`** with states `loading | ready | error`, initial `loadWorkspace`, a user-scoped cache, patch queue, server-confirmed sync status, and Realtime subscription cleanup.
- [x] **Step 5: Wrap `<App />` in `<AuthProvider>` in `src/main.tsx`**; do not mount a second provider inside the planner.
- [x] **Step 6: Refactor `App.tsx`** into an auth gate and the existing authenticated planner. Mount the planner only when auth is verified and `useSyncedTimoData` is `ready`; replace `useTimoData()` with the synced hook and preserve the current `setData` API for page actions.
- [x] **Step 7: Run `npm test -- src/auth/AuthGate.test.tsx src/data/useSyncedTimoData.test.ts src/App.test.tsx src/data/storage.test.ts`**; expect local migration tests to pass and signed-in startup not to access the global key.
- [x] **Step 8: Run `npm run build`**; expect the auth-gated planner to type-check.

### Task 8: Register devices, heartbeat, and targeted revocation

**Files:** Extend `src/auth/device-sessions.ts`, `src/auth/device-sessions.test.ts`; integrate lifecycle in `src/data/useSyncedTimoData.ts` and `src/auth/AuthGate.tsx` with their tests. Add `tests/device_sessions_smoke.py`.

- [x] **Step 1: Write failing tests** for browser/OS labels, session registration, 30-second heartbeat cleanup, listing only the current user's sessions, and revocation of one selected session.
- [x] **Step 2: Run `npm test -- src/auth/device-sessions.test.ts`**; new tests fail on missing functions (the module already exists from Task 7).
- [x] **Step 3: Implement `registerDevice` (existing name `registerCurrentDevice`), `heartbeatDevice`, `listDevices`, `revokeDevice`, and `subscribeToDeviceRevocation`** using the Task 3 RPCs and the current JWT `session_id`; do not send a client-supplied user ID.
- [x] **Step 4: Generate labels from the browser user-agent** (browser + OS only); store no IP address or location.
- [x] **Step 5: On revocation, stop heartbeat/realtime, call Supabase local sign-out, clear in-memory workspace, and navigate to login.** Block planner access immediately even if local sign-out fails; reject late startup/save responses after revocation. Resume heartbeat on focus/visibility/online; transient network errors do not sign the user out.
- [x] **Step 6: Run the focused tests**; expect only the selected session to be revoked and all subscriptions/timers to be cleaned up on unmount. Browser smoke passed using a mock Supabase client for desktop Realtime revocation and mobile heartbeat fallback, including local sign-out failure. Actual database isolation and Realtime delivery remain unverified without a project.

### Task 9: Notify and merge concurrent edits across devices

**Files:** Create `src/auth/multi-device-coordinator.ts`, `src/auth/multi-device-coordinator.test.ts`, `src/components/MultiDeviceConflictNotice.tsx`, `src/components/MultiDeviceConflictNotice.test.tsx`; modify `src/data/useSyncedTimoData.ts`, `src/App.tsx`, `src/styles.css`.

- [x] **Step 1: Write failing tests** for a remote revision arriving with no pending local edits (apply silently), arriving with pending edits (emit notification), answering **Yes** (keep both sessions and merge), answering **No** (open targeted revoke confirmation), and declining revoke (leave both devices active).
- [x] **Step 2: Run `npm test -- src/auth/multi-device-coordinator.test.ts`**; new tests failed before the coordinator existed.
- [x] **Step 3: Implement a coordinator** that subscribes to `timo_changes`, ignores patches from its own `session_id`, and compares remote revisions with local pending patches.
- [x] **Step 4: On “Yes, this is me,”** refresh the authoritative workspace and rebase pending local patches. Non-conflicting committed paths remain; the database serializes same-path commits by revision. Neither device is signed out.
- [x] **Step 5: On “No,”** expose the second confirmation. Only its explicit confirm calls `revokeDevice(targetSessionId)`; cancel leaves both sessions active. Show the notification in Indonesian and English.
- [x] **Step 6: Implement `MultiDeviceConflictNotice`** with an `aria-live="polite"` notification; activating it opens “Is this you?” with **Yes/No**. **No** opens a second confirmation; only its explicit confirmation revokes the selected session. Add keyboard and dialog tests.
- [x] **Step 7: Mount the notice in the authenticated app** and style both prompt states in `src/styles.css`.
- [x] **Step 8: Test workspace reset propagation**: discard local queued patches older than `reset_revision`, replace local state with the empty server workspace, and show that it was cleared elsewhere.
- [x] **Step 9: Run coordinator, notice, and sync-hook tests**; expect no stale snapshot or patch to overwrite a higher server revision.

### Task 10: Connect account settings to Auth and cloud controls

**Files:** Modify `src/pages/SettingsPage.tsx`, `src/components/settings/ProfileSecuritySections.tsx`, `src/domain/settings-copy.ts`, `src/pages/SettingsPage.test.tsx`.

- [x] **Step 1: Update failing settings tests** to expect the Auth email as read-only, a real sign-out button, current/other session labels, a targeted “sign out this device” action, and “Clear Timo workspace” (not “delete account”).
- [x] **Step 2: Run `npm test -- src/pages/SettingsPage.test.tsx`**; new tests failed on old local-only copy/controls.
- [x] **Step 3: Extend `SettingsPage` and `AccountSecuritySection` props** with `authEmail`, `devices`, `currentSessionId`, `onSignOut`, `onRevokeDevice`, and `onClearWorkspace`; render active-device status and confirmation dialogs using existing `Dialog` patterns.
- [x] **Step 4: Pass `authEmail` to `ProfileSection` and `AccountSecuritySection`**; show it read-only in Profile and Security. Explain that changing the Auth email requires a separate verified flow.
- [x] **Step 5: Wire clear-data confirmation** to `clear_timo_workspace`; keep the Auth account/session and show a localized success or failure notice.
- [x] **Step 6: Add Indonesian/English copy** for mode, device list, sign-out, clear-workspace consequences, and errors; retain the existing multi-step destructive confirmation.
- [x] **Step 7: Run `npm test -- src/pages/SettingsPage.test.tsx`**; settings behavior and both languages pass.

### Task 11: Document project provisioning and update product copy

**Files:** Create `docs/setup/supabase.md`; modify `README.md`, `.env.example`.

- [x] **Step 1: Write `docs/setup/supabase.md`** with the two public Vite env variables, migration path, email verification/recovery redirect URLs, and local URL `http://localhost:5173`; explicitly forbid putting a service-role key in the browser.
- [x] **Step 2: Update `README.md`**: explain account setup, signup verification, Supabase project requirements, cross-device sync, local legacy-data behavior, and that workspace clearing does not delete the login account.
- [x] **Step 3: Ensure `.env.example`** contains `VITE_SUPABASE_URL=` and `VITE_SUPABASE_ANON_KEY=` alongside existing Gemini/server variables, with no real credentials.
- [x] **Step 4: Read the setup docs from a fresh-project perspective**; confirm a developer can create a Supabase project, apply `supabase/migrations/20261207_timo_auth_sync.sql`, configure Auth URLs/email, copy `.env.example`, and run Timo.

### Task 12: End-to-end verification and security checks

**Files:** Modify/create focused tests as needed; no service credentials are committed.

- [x] **Step 1: Run focused tests**:

```powershell
npm test -- src/auth src/data/sync-patches.test.ts src/data/cloud-workspace.test.ts src/data/useSyncedTimoData.test.ts src/pages/SettingsPage.test.tsx
```

Expect all auth, patch, cache, sync, and settings tests to pass.
- [x] **Step 2: Run `npm test`**; 247 tests pass in 33 test files.
- [x] **Step 3: Run `npm run build`**; TypeScript and Vite succeed. Existing bundle-size warning remains (~765 kB JS, ~219 kB gzip).
- [x] **Step 4: Run browser workflows** with the documented Python Playwright command; replaced the obsolete pre-auth browser-storage workflow with `tests/auth_sync_workflows.py` (mock cloud) and `tests/setup_required_smoke.py` (missing config). Checked desktop/mobile/Indonesian/English/dark dialog, keyboard, axe, resets, and unchanged legacy data. The older `tests/device_sessions_smoke.py` also verifies revocation and expired-heartbeat recovery.
- [ ] **Step 5: With a real Supabase project configured locally, manually verify** signup → email confirmation → login → reset password → data sync across two devices → notification/merge → targeted device revocation → local sign-out → clear workspace. **Blocked:** no project URL/public anon key is configured; mock browser tests cannot prove real email or Realtime delivery.
- [ ] **Step 6: Verify RLS using two test accounts**: account A cannot read, patch, clear, or revoke account B's workspace/session; a revoked session cannot write with its cached JWT. **Blocked:** no project/PostgreSQL runtime is available. Do not deploy before this check.
- [x] **Step 7: Re-run `npm test` and `npm run build`** after local browser/a11y fixes. 247 tests and build pass; `npm audit --omit=dev` found 0 vulnerabilities. Live Supabase flows and migration validation remain unverified.

## Execution notes

- Keep each task test-first and finish with its focused tests before continuing.
- Per user approval, the current session registration and browser/OS label were moved forward from Task 8 so startup registers the JWT session before the workspace RPC; heartbeat, session listing, and targeted revocation remain in Task 8.
- Task 8 review identified that workspace `42501` can also mean an expired heartbeat after tab suspension. Added regressions for writes, refresh, and offline recovery. A denied workspace RPC now confirms the session through heartbeat and retries once; only a denied heartbeat, denied registration, or explicit Realtime revocation ends the session. Full suite: 152 tests passing; build passes with the existing chunk-size warning. Browser mock smoke also covers a delayed heartbeat racing a refresh after resume.
- Task 9–10 integration additionally preserves all in-flight patches in the account cache until acknowledgement, remounts page-local drafts on reset, confirms Settings saves with the server before reporting success, and keeps the change-journal revision separate from the workspace revision because Realtime events can arrive in either order. Browser mock exercises both language options, keyboard/dialog navigation, mobile/dark layouts, a11y, sync failure, delayed writes, target-only revocation, and remote clear.
- Do not create or request a service-role key for frontend use.
- A real Supabase project is required for live email, RLS, Realtime, and two-device checks. Until the owner creates/configures that project, the application should remain in the explicit setup-required state.
- There is no `.git` directory in this workspace; do not attempt Git worktree or commit commands.