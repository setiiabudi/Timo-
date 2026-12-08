# Schedule Import Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make PDF schedule uploads compatible with OpenAI Responses and keep imports reviewable before they become weekly calendar events.

**Architecture:** Keep file validation and OpenAI requests in the server module. Send PDF data as a MIME-qualified data URL, return validated classes to the existing client review step, and only persist selected classes after confirmation. Provider credentials remain server-side.

**Tech Stack:** Node.js, Vitest, OpenAI Responses API, React/Vite.

---

## File map

- `server/schedule-ai.test.mjs` — regression tests for unconfigured AI and the PDF request body.
- `server/schedule-ai.mjs` — server-side file validation, OpenAI request, response normalization, and setup feedback.
- `src/components/PlannerDialog.tsx` and `src/domain/schedule-import.ts` — existing review/weekly calendar flow; no behavior change planned.

### Task 1: Add a failing PDF request regression test

**Files:**
- Modify: `server/schedule-ai.test.mjs`

- [x] **Step 1: Test a successful mocked PDF extraction and inspect its request.** Add the following test to the model response handling suite and import `afterEach` and `vi` from Vitest:

```js
afterEach(() => vi.unstubAllGlobals())

it('sends PDF data as a MIME data URL and normalizes the AI response', async () => {
  const classes = [{ title: 'Physics', dayOfWeek: 'Friday', startTime: '13:00', endTime: '14:30', location: null, confidence: 0.88 }]
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ output_text: JSON.stringify({ classes }) }) })
  vi.stubGlobal('fetch', fetchMock)
  const pdf = Buffer.from('%PDF-demo')

  const result = await extractScheduleClasses({ fileName: 'classes.pdf', mimeType: 'application/pdf', dataBase64: pdf.toString('base64') }, { OPENAI_API_KEY: 'test-key' })
  const requestBody = JSON.parse(fetchMock.mock.calls[0][1].body)
  const file = requestBody.input[0].content.find((item) => item.type === 'input_file')

  expect(result.classes).toEqual(classes)
  expect(file.file_data).toBe(`data:application/pdf;base64,${pdf.toString('base64')}`)
})
```

- [x] **Step 2: Run the targeted test and confirm it fails.** Run `npm test -- server/schedule-ai.test.mjs`. The assertion failed because the PDF sent bare base64; the missing-key assertion also failed before the message update.

### Task 2: Correct the server request and setup message

**Files:**
- Modify: `server/schedule-ai.mjs`
- Test: `server/schedule-ai.test.mjs`

- [x] **Step 1: Use the already-built MIME data URL for PDF `file_data`.** Replaced raw base64 with `fileData`.
- [x] **Step 2: Make the missing-key response actionable.** Updated the missing-key response and test. The test asserts `OPENAI_API_KEY` is named and that `fetch` is not called.
- [x] **Step 3: Run the targeted test.** `npm test -- server/schedule-ai.test.mjs` passed: 1 test file, 6 tests.

### Task 3: Verify the application

**Files:** No additional changes expected.

- [x] **Step 1: Run all tests.** `npm test` passed: 9 test files, 34 tests.
- [x] **Step 2: Run the production build.** `npm run build` passed; TypeScript and Vite completed.
- [x] **Step 3: Confirm the setup limitation.** The local API returned HTTP 503 with the new configuration instructions because no key is configured. After adding a valid key to `.env`, restart Vite and test a schedule file through the existing preview/confirm flow.
