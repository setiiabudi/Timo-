# Timo Student Companion Implementation Plan

> **For agentic workers:** Use this plan as an implementation checklist. Work in focused batches and run the listed checks after each domain change.

**Goal:** Build a responsive student productivity app that keeps tasks, calendar, learning, and expense data connected and persistent.

**Architecture:** A Vite React/TypeScript single-page application uses typed localStorage-backed collections and pure domain helpers for date formatting, task priority, and schedule suggestions. Feature pages receive shared data/actions from the app shell; reusable dialogs and form controls support consistent responsive workflows.

**Tech Stack:** React, TypeScript, Vite, CSS, Lucide React, Vitest, Testing Library, Playwright.

## File map

- `src/domain/types.ts`: task, event, learning, expense, and settings data contracts.
- `src/domain/dates.ts`, `priority.ts`, `planner.ts`: pure, testable date, priority, and schedule logic.
- `src/data/seed.ts`, `storage.ts`: editable demo seed data and versioned browser persistence.
- `src/components/`: app shell, navigation, shared cards, dialogs, forms, and calendar primitives.
- `src/pages/`: Dashboard, Tasks, Calendar, Learning, Expenses, and Settings views.
- `src/App.tsx`: shared state, navigation, search, toasts, and cross-page mutations.
- `src/styles.css`: visual tokens, responsive layout, accessibility states, and component styles.
- `src/domain/*.test.ts`: behavior tests for priority, overdue completion, and conflict-aware planning.
- `tests/workflows.py`: browser workflows and viewport checks.

## Tasks

### 1. Foundation and domain behaviors

- Create the Vite React/TypeScript project, strict TypeScript configuration, test configuration, and scripts.
- Define persisted entity types and seed data relative to the current date.
- Write tests first for task priority, late-completion wording, event conflict detection, and suggested work-session allocation; run them red, implement the pure domain helpers, then run green.
- Add a versioned localStorage adapter and protect startup from malformed or unavailable stored data.

### 2. Shared responsive application shell

- Implement desktop sidebar, compact tablet navigation, five-item mobile bottom navigation, top search, notifications, profile, and Settings access.
- Implement shared accessible buttons, fields, cards, badges, progress indicators, modal dialogs, confirmation flow, and success/error toasts.
- Establish the reference-matched design tokens in CSS and support keyboard focus and reduced motion.

### 3. Dashboard and task workflows

- Build the greeting/insight panel, selectable dashboard month calendar, selected-date timeline, priority tasks, learning progress, and daily expense summary.
- Implement Tasks search, exactly three status filters (All Tasks, Pending, Completed), four sort modes, dynamic priority explanation, completion, overdue state, lateness, and task CRUD.
- Add task details, editable checklist items, file attachments, and editable/deletable work sessions.
- Verify dashboard and task data stay synchronized after every mutation and refresh.

### 4. Calendar and schedule planning

- Build month/week/day views, date navigation, Today, date summary cards, deadlines, expenses, and event schedule.
- Implement activity/class/study/other event CRUD, task creation from Calendar, weekly recurring classes, and event detail/edit/delete flows.
- Build a planner that respects existing event/class time, requested availability, deadlines, task durations, breaks, and manual commitments; show a reviewable proposal before adding sessions.
- Support schedule document upload and make unavailable AI extraction explicit; allow extracted class details to be reviewed/entered before saving.

### 5. Learning, expenses, and settings

- Implement free-topic learning, custom topics, completed markers, optional editable roadmap, interactive rule-based lesson fallback, and calendar-linked study sessions.
- Implement quick expense entry, date/category filtering, daily/weekly/monthly totals, category and daily charts, and next-day/on-demand summaries in Indonesian Rupiah.
- Implement profile, study hours, break preferences, notification settings, and optional appearance preferences.
- Add global search results across tasks, events, learning topics, and expenses.

### 6. Verification and polish

- Run unit tests, TypeScript/build checks, and browser checks for add/edit/delete/complete, overdue lateness, calendar selection, expense updates, and persistence after refresh.
- Inspect desktop, tablet, and mobile at 1440, 1024, 768, 390, and 360 pixels; fix overflow and layout defects.
- Inspect browser console errors, keyboard focus, dialog behavior, empty states, and reduced-motion behavior.

## Acceptance checks

- `npm test` passes domain behavior tests.
- `npm run build` completes with strict TypeScript checks.
- Browser workflows confirm cross-page updates and local persistence.
- The mobile layout has no horizontal overflow and keeps all five primary destinations reachable.
- The Tasks page exposes only All Tasks, Pending, and Completed as its main filters.
- Rule-based suggestions are presented as fallback suggestions; no client-side secret or unsupported AI claim is introduced.
