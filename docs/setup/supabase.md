# Supabase setup for Timo

Timo uses Supabase Auth for verified email/password accounts and Postgres for
the private, account-scoped workspace. No existing `timo-data-v1` browser data
is imported, uploaded, or cleared by this setup.

> **Implementation status:** Auth UI, cloud sync, conflict notices, device
> revocation, and account/device Settings are implemented and pass local tests
> with a mock Supabase client. Live database, email, and Realtime behavior **must**
> be verified against a test Supabase project before deployment.

## 1. Create a Supabase project

1. Create a project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. In **Authentication → Providers → Email**, enable email/password sign-in,
   require email confirmation, and disable auto-confirm.
3. In **Authentication → URL Configuration**, set the local Site URL to
   `http://localhost:5173` and add `http://localhost:5173/**` to permitted
   redirect URLs for email confirmation and password recovery. Add the exact
   production origin and its permitted paths before deploying.
4. In **Project Settings → API**, copy the Project URL and the public anon /
   publishable key. Never use the `service_role` key in Vite or in a browser.

## 2. Configure local development

Copy `.env.example` to `.env` and set:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

Keep `.env` local. Restart Vite after changing it. The app must show a
configuration message rather than simulate a successful login when either
value is missing.

## 3. Apply the database migration

Open **SQL Editor** in the Supabase Dashboard and run these migrations
**in order**, one at a time:

1. `supabase/migrations/20261207_timo_auth_sync.sql`
2. `supabase/migrations/20261208_fix_timo_json_pointer_paths.sql`

The first creates the workspace, revision journal, device registry, RLS
policies, and the six authenticated RPCs used by Timo. It also adds these tables
to the `supabase_realtime` publication. The project must have Realtime enabled.
The second corrects a JSON pointer validator that rejected valid field edits;
it changes no workspace data. If the first migration has already succeeded,
run **only the second**. Do not rerun the first migration.

After applying the second migration, use a confirmed test account to add a
task, edit its title/status, confirm sync, and reload to check persistence.
If the app has pending changes from before the fix, click **Coba lagi / Try
again** and confirm they are saved. SQL Editor success alone does not verify
authenticated RPC behavior or cross-account RLS.

The client receives only `SELECT` access under RLS. Writes are performed by
owner-scoped RPCs that derive the owner and source session from the verified
JWT. Do not grant browser roles direct table writes or add a service-role key
to the client.

## 4. Email delivery

Supabase's default email service is intended for development and may be
rate-limited. Configure custom SMTP under **Authentication → SMTP Settings**
before relying on confirmation and recovery messages for real users. Use
Supabase's email templates for the confirmation and password-recovery links.

## 5. Verify email and workspace security with two accounts

Use two confirmed test accounts and separate browser profiles:

1. Sign up and confirm account A via its email link. Sign in; verify the
   workspace starts empty. Request a password reset, follow the email link,
   choose a new password, return to sign-in, and sign in again.
2. Add a task on device A, then sign into account A on device B and verify that
   the same workspace loads. Make distinct edits on both devices, then edit the
   same field on both; verify the later server commit wins on the conflicting
   field and no unrelated edits are lost. Confirm the bilingual “Is this you?”
   flow only revokes the other session after the second explicit confirmation.
3. Sign up and confirm account B. While signed in as B, verify that only B's
   workspace and device rows are visible.
4. As A, attempt to SELECT and mutate B's workspace/change journal and read,
   revoke, or clear B's device/workspace using B's IDs. Check that RLS limits
   the SELECT results and owner-scoped RPCs only affect A; repeat from B.
5. Revoke one of A's device sessions and verify that only that session loses
   workspace/journal access (including a direct RPC with its cached JWT) while
   the other device remains signed in. Check local sign-out only signs out the
   current device.
6. Clear A's workspace and confirm that its other active device clears too
   while the account and login session survive.
   Submit an offline patch created before the clear and verify that the server
   rejects it instead of restoring the cleared data.

Do not use a production account for these checks. The `service_role` key is
not required for the app or these user-level flows.

## Frontend-only browser checks

With the Vite dev server running, the Python Playwright test below intercepts
the Supabase client in the browser. It uses no credentials and does not modify
the application source. It checks that Realtime revocation and heartbeat denial
remove the planner, stop timers/listeners, and call device-local sign-out—even
if sign-out fails to reach the server. It also checks that a tab resuming with
an expired heartbeat recovers without being incorrectly signed out.

```powershell
. "$HOME\.local\opencode-venv\Scripts\Activate.ps1"
python tests/device_sessions_smoke.py --url http://localhost:5173 --output-dir "$env:TEMP\opencode\timo-device-sessions"
```

This requires Python Playwright and Chromium in the virtual environment. It is
not a substitute for the live RLS and two-device checks above.

Run the auth/sync workflow smoke test against Vite with a test-only client
interceptor. It covers settings saves with delayed/failed RPCs, conflict choices,
single-device revocation, clear/reset, legacy storage isolation, keyboard
navigation, desktop/mobile overflow, and axe accessibility checks. The test
uses no Supabase project or service-role key:

```powershell
. "$HOME\.local\opencode-venv\Scripts\Activate.ps1"
python "$HOME\.config\opencode\skills\testing-webapps\scripts\with_server.py" --server "node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5184 --strictPort" --port 5184 -- python tests/auth_sync_workflows.py --output-dir "$env:TEMP\opencode\timo-auth-sync"
```

The legacy `tests/workflows.py` depends on pre-auth `timo-data-v1` storage
and is not a validation of the new account-based application.

## Current environment note

The repository does not include a Supabase project, PostgreSQL client, Supabase
CLI, or Docker runtime. The migration therefore cannot be applied or validated
against a live database from this workspace. Complete steps 1–3 when a project
is available, then run the two-account checks above; configuration is also
required before real Auth, email, RLS, and Realtime behavior can be verified.
