# Timo Login and Multi-Device Sync

**Status:** Design approved in conversation; awaiting review of this document
**Date:** 2026-12-07

## Context

Timo currently opens directly into the planner and stores all personal data in browser `localStorage` under `timo-data-v1`. There is no authentication backend or remote database. Consequently, each browser/device has its own independent data.

This change adds real email/password accounts, a first-entry login gate, and cloud synchronization so a student can use the same Timo workspace on multiple devices. The user selected Supabase, email verification, an empty new account (no migration of existing local data), bilingual login, password reset, and a multi-device conflict flow.

## Goals

- Require authentication before mounting the personal Timo workspace.
- Support registration, sign-in, email verification, password reset, and sign-out.
- Store each student's workspace in Supabase and synchronize it between that student's devices.
- Detect simultaneous sessions and explain changes arriving from another device.
- Merge non-conflicting edits; for edits to the same field, the latest committed edit wins.
- Let a student revoke a specific other device while remaining signed in on the current device.
- Keep the existing Timo navigation and core planner features.

## Non-goals

- Importing or automatically uploading existing browser-local data.
- Social sign-in, school/SSO sign-in, or guest access.
- Permanently deleting a Supabase Auth account. The existing destructive action will clear the Timo workspace only and will be labelled accordingly.
- Replacing Timo's existing feature set or AI integrations.

## User experience

### Login and account creation

- Use the approved split-welcome layout: the left panel shows the actual Timo sidebar mark (`/images/timo-logo.png` with the `imo` wordmark) and a concise feature list; the right panel contains the focused form.
- The feature list covers the daily dashboard/reminders, tasks/deadlines/priority insights, calendar/classes, AI-assisted learning paths and study plans, and Rupiah expense tracking. AI-dependent features remain subject to the existing Gemini configuration.
- The initial screen has labeled email and password inputs, a primary **Sign in** button, **Forgot password**, and **Create an account**.
- Registration asks for email, password, and password confirmation. A display name is not required during signup; it can be added later in the existing profile settings.
- Email verification is required. After signup, show a clear “check your email” state; do not show the planner until a verified session exists.
- Password reset sends a Supabase recovery email and provides a reset-password state when the student follows its link.
- Login and auth messages support Indonesian and English. Default to Indonesian, provide a language switch, and use the selected language when initializing a new account's language preference.
- Retain the chosen auth language locally until an account is available. Existing account language preferences take over after its workspace loads.

### Authenticated workspace and settings

- Mount the existing planner only after authentication and the account workspace have loaded. Do not render local or stale workspace data while an account is being resolved.
- Add a real sign-out action in **Settings → Account & Security**.
- Show the signed-in email and active device sessions in Account & Security. Device labels should use approximate browser and operating-system names, not IP address or location.
- Keep the existing data-clearing action, but label it as clearing the Timo workspace. It empties the current account's cloud data while leaving the email/password account intact.
- Treat the profile email as the Auth email source of truth; it must not be presented as a freely editable profile-only value.
- Actual permanent Auth-account deletion and in-session password change are outside this change.

### Existing local data

- A new account starts with `createEmptyData()`.
- The old global `timo-data-v1` record is not read into, uploaded to, or overwritten by the authenticated workspace flow. It remains on that browser as legacy local data.
- Store the signed-in account's cache and pending patch queue under a key scoped by Supabase user ID. Never load another account's cache or treat an unverified cache as the cloud source of truth.
- The login/sign-up flow should clearly state that existing browser-only data will not be moved to the new account.

## Architecture

### Authentication and client configuration

- Use `@supabase/supabase-js` for email/password Auth and database/realtime access.
- Required browser configuration is `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the ignored local `.env`. The anon key is public and safe only when all database tables enforce RLS; a service-role key must never be included in the Vite client.
- The app must detect missing configuration and show a useful setup message rather than pretending login or signup succeeded.
- Supabase Auth owns password storage, email verification, recovery links, and persisted auth sessions.
- The project currently has no Supabase project. Provide setup instructions for creating the project, setting local environment variables, configuring email confirmation/recovery redirect URLs, and applying the database SQL/policies. Production email delivery may require configuring SMTP in Supabase.

### Workspace persistence and merge

Keep Timo's current `TimoData` shape in a private JSONB workspace while adding explicit synchronization metadata:

- `timo_workspaces`: one row per `auth.users.id`, containing the JSONB workspace, a monotonically increasing revision, and update metadata.
- `timo_changes`: an ordered, per-user change journal containing revision, originating session, changed item/field operations, server commit order, and deletion tombstones.
- Apply a batch of changes atomically through a database function/RPC. The function validates the authenticated user and active session, applies field-level patches, increments the revision, and records the committed changes.
- Merge independent item/field changes. When two sessions change the same field on the same item, the later server-accepted commit wins (a deterministic order that does not depend on device clocks). Tombstones prevent a delete from being accidentally resurrected by a stale snapshot.
- The client tracks its last-seen revision and pending local patches. A stale workspace snapshot must not replace a newer server revision wholesale.
- Subscribe to relevant workspace/change events through Supabase Realtime. Changes from another session update the current workspace and trigger the multi-device notification when the student is actively editing.

### Device sessions and revocation

- `timo_device_sessions` records the user ID, Supabase Auth session ID, a browser/OS label, last-seen time, and optional revocation time.
- Register the current session after verified sign-in and update a heartbeat every 30 seconds. Treat a session as active while its last heartbeat is less than two minutes old.
- Realtime session changes show the student which other device is active. Do not store IP addresses or precise location.
- If the student confirms that a specific other device should be signed out, mark that session revoked. The other device listens for revocation, signs out locally, and returns to the login screen.
- Database row-level security (RLS) must validate both `auth.uid()` and that the JWT's session ID is still active for workspace reads/writes. Revocation must prevent further data access even if the device still has a locally cached access token.
- RLS policies on every workspace, change, and device-session table ensure students can see only their own account records. Any database function must be safe for authenticated callers and must not trust a client-supplied user ID.

## Data and session flow

1. **Startup:** Read Supabase configuration and restore Auth state. While this is unresolved, show a loading state and do not mount the current `useTimoData()` local-storage hook.
2. **No valid verified session:** Show the bilingual login/signup screen.
3. **Signup:** Validate email/password/confirmation, call Supabase Auth, and show the email-verification waiting state. Do not create or display personal workspace data before verification.
4. **Verified sign-in:** Register the device session, fetch only that account's workspace, and initialize an empty cloud workspace if it is the account's first sign-in. Use the selected login language for a new workspace.
5. **Edits:** Convert app state changes into patches and write pending patches to the user-scoped recovery cache before submitting them through the database function. Remove a patch from the queue only after the server confirms it. If browser storage is unavailable, keep the edit in memory and warn that it is not safely queued or synced.
6. **Other-device notification:** When another session's update arrives while the current device has local uncommitted edits, show an in-app notification. Clicking it opens “Is this you?”:
   - **Yes:** keep both sessions active and continue merging.
   - **No:** ask a second confirmation to sign out the identified other device. Confirming revokes only that device; declining leaves both sessions active.
7. **Sign out:** Revoke/sign out only the current session, stop subscriptions/heartbeats, clear account data from memory, and return to login. Keep the old global localStorage record untouched.
8. **Clear workspace:** After the existing multi-step destructive confirmation, atomically replace the account workspace with empty data at a new revision, remove prior change-journal payloads, and append a minimal reset marker. Broadcast the reset so other active devices clear their caches and pending patches. Reject any stale pre-reset patch so an offline device cannot silently restore cleared data. Keep the Auth account and current session.

## State coverage and failure handling

- Auth restoration/loading: show a focused loading state; never briefly display another account's or legacy local data.
- Missing Supabase configuration: show setup instructions and do not enable fake auth buttons.
- Invalid credentials, unverified email, expired/revoked session, duplicate registration, and password-reset outcomes: show localized, accessible inline feedback.
- Network/database failure: clearly indicate unsynced changes and provide retry. Do not claim a save succeeded before the server confirms it. Keep pending changes in the current account's scoped recovery cache; if the cache cannot be written, warn the student not to close the page until sync succeeds.
- Offline/reconnect: preserve pending patches and submit them against the newest known revision after reconnecting; use the same merge rules.
- Session revoked on another device: stop writes immediately, clear its in-memory workspace, and show that the account was signed out remotely.
- Simultaneous edits: keep non-conflicting edits; for the same field, the later server-accepted commit wins. Show a visible notification when another session's change is received while local edits are pending.
- Email confirmation and recovery redirects must work on the local development URL and be configurable for production.

## Security and privacy requirements

- Never store or log plaintext passwords.
- Never ship Supabase service-role credentials in browser code or `.env.example`.
- Enforce owner and active-session RLS on reads, writes, deletes, change-journal access, and session revocation.
- Validate patch shape, supported schema version, and payload size in the database function.
- Do not upload legacy local data or device IP/location.
- Show truthful sync state; local cache is not proof that data reached Supabase.
- Keep local secrets out of version control; this project already ignores `.env`.

## Acceptance criteria

- A fresh visitor sees login, not the personal planner.
- Signup requires email, password, and confirmation, then requires email verification before workspace access.
- Sign-in and password reset work through Supabase; Auth state persists across page reloads.
- A verified new account starts empty, without importing `timo-data-v1`.
- Two devices using the same account load and synchronize the same workspace.
- Independent simultaneous edits merge; same-field conflicts use latest committed edit.
- An active edit from another device triggers the notification and the “Is this you?” flow.
- Confirmed revocation signs out only the selected other device and blocks further database access from that session.
- Current-device sign-out returns to login and does not expose cached data to another account.
- Clearing Timo data empties the cloud workspace but does not delete the Supabase Auth account.
- Clearing the workspace updates every active device and prevents stale offline edits from restoring cleared data.
- Login and auth error/waiting states are accessible and available in Indonesian and English.
- The app explains missing Supabase setup and has no fake-success path.

## Verification plan

- Unit-test the authentication view-state transitions, patch extraction/merge rules, revision-conflict handling, and workspace clearing.
- Test that unauthenticated startup never reads/writes the legacy `timo-data-v1` key.
- Test session revocation behavior and account-scoped cache isolation.
- Validate RLS and database functions against a Supabase project with two test users and two sessions; verify that a user cannot read, update, or revoke another user's data.
- Manually test signup confirmation, sign-in, reset-password, two-device merge, notification confirmation, targeted remote sign-out, and local configuration errors.
- Run the existing test suite and production build.
