# Supabase JSON Pointer Validation Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore syncing for valid nested field edits without weakening malformed-path rejection.

**Architecture:** Keep the previously applied migration immutable. Add a guarded follow-up migration that replaces only the two defective regex literals in the existing validator definition; retain its grants, ownership, and other validation. Test accepted and rejected paths against the deployed database, then retry the queued edit in Timo.

**Tech Stack:** PostgreSQL (Supabase SQL Editor), Vitest, React/Vite.

---

## File map

- Create `supabase/migrations/20261208_fix_timo_json_pointer_paths.sql`: guarded, transactional correction and SQL assertions.
- Create `src/data/sql-migrations.test.ts`: local regression for the currently rejected path and migration's effective predicate.
- Modify `docs/setup/supabase.md`: migration order and verification notes.

## Tasks

### Task 1: Reproduce and guard path validation

- [x] Add a Vitest assertion that `/status` must be accepted, while `status`, `/`, `/a//b`, `/a/`, and `/a/~2` must be rejected by the effective database path predicate.
- [x] Run `npm test -- src/data/sql-migrations.test.ts` and confirm it fails on the existing migration's `^/` branch.

### Task 2: Write a safe follow-up migration

- [x] Add a transaction that reads `pg_get_functiondef('public.timo_validate_patches(jsonb,bigint)'::regprocedure)`, verifies exactly two instances of the defective regex, and replaces those literals with the corrected regex using `CREATE OR REPLACE FUNCTION` from the catalog definition.
- [x] In the same transaction, assert that `timo_validate_patches` accepts an authenticated-independent sample merge patch with `/status`, and rejects a sample with `/a//b`. Do not modify the original migration or table data.
- [x] Run the focused Vitest test; expect it to pass.

### Task 3: Verify and guide deployment

- [x] Run `npm test` (248 tests passed) and `npm run build` (succeeded; existing bundle-size warning).
- [ ] Ask the project owner to run only the follow-up migration in Supabase SQL Editor and report its result.
- [ ] Re-test the existing queued task using **Coba lagi**, confirm the database revision increases, and separately diagnose the task's completed status if it persists.

No Git repository exists in this workspace; no commit or worktree is possible.
