# Timo

Timo is a responsive student planner for tasks, calendars, learning, and Indonesian Rupiah expense tracking. A verified Supabase account is required; each new account starts with an empty, private cloud workspace that syncs between devices.

## Run locally

Create a Supabase project, require email confirmation, apply
`supabase/migrations/20261207_timo_auth_sync.sql`, and set the public project
URL and anon/publishable key in `.env` as described in
[the setup guide](docs/setup/supabase.md). Never put a service-role key in Vite.
Without these public values, Timo shows setup guidance instead of a planner.

```bash
npm install
npm run dev
```

The development command starts Vite at `http://localhost:5173`; its API middleware handles schedule extraction in the same process. Build and run the production Express server with:

```bash
npm run build
npm run start
```

The production server serves the built app and API at `http://localhost:8787` by default.

## Supabase account and sync setup

See [docs/setup/supabase.md](docs/setup/supabase.md) for project provisioning,
email confirmation and password-recovery redirects, environment variables,
database migration, and the required two-account security checks. Sign up,
confirm the email link, then sign in. A device can keep its own session, review
other sessions, or explicitly revoke one selected other device. Changes to
different items/fields merge; changes to the same field are ordered by the
server's committed revisions. Settings → Account & Security can clear the
workspace after confirmation **without deleting the account or signing out**.

## AI schedule import (Gemini)

The calendar planner accepts PDF and image schedule files and sends them only to the server-side extraction route. Create a [Gemini API key in Google AI Studio](https://aistudio.google.com/api-keys), copy `.env.example` to a local `.env`, and set:

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

Restart the server after changing `.env`. The key stays on the server and is never included in the browser bundle. Gemini 3.5 Flash-Lite has a free tier subject to Google's usage limits. If you configure another Gemini model and it times out or returns HTTP 503, Timo tries Flash-Lite once. For PDF calendars with positioned text and a verifiable year, Timo reads the date cells directly to avoid shifting class dates; other PDF layouts and images use Gemini. Extracted meeting dates appear in an editable review step; they are not added until the user confirms them. Only dates printed in the file are added, and conflicts with saved events are shown. The review also offers an optional checkbox to replace older weekly imports made with the previous version of Timo. Without a key, manual class entry and all other workflows remain available. An OpenAI key does not work as `GEMINI_API_KEY`.

## Checks

```bash
npm test
npm run build
```

Browser workflows, responsive widths, and accessibility checks use Python
Playwright. The former `tests/workflows.py` exercises an obsolete browser-only
storage flow and must not be used to verify the authenticated planner. Run the
frontend/cloud-mock smoke checks against Vite:

```bash
. "$HOME\.local\opencode-venv\Scripts\Activate.ps1"
python "$HOME\.config\opencode\skills\testing-webapps\scripts\with_server.py" --server "node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5184 --strictPort" --port 5184 -- python tests/auth_sync_workflows.py --output-dir "$env:TEMP\opencode\timo-auth-sync"
```

## Data

Tasks, calendar items, learning progress, expenses, and settings live in the
private, account-scoped Supabase workspace. An account-scoped browser cache
stores **only pending patches** for recovery during connection failures; the
sync indicator distinguishes pending, confirmed, and failed changes. Existing
browser data under `timo-data-v1` is **never read, imported, uploaded, or
deleted** by the authenticated application. Clearing your workspace resets its
cloud data and discards patches predating the reset; the Supabase Auth account
and email remain intact.
