# Schedule import design

## Goal

Allow a user to upload a PDF or supported image of their class schedule, have the configured AI service extract recurring classes, review the results, and add selected classes to the Timo calendar.

## Current findings

- The extraction endpoint intentionally returns a setup error when `OPENAI_API_KEY` is absent.
- There is no project `.env` file and no `OPENAI_API_KEY` in the current environment.
- The PDF request currently sends raw base64 in `file_data`; the Responses API expects a `data:application/pdf;base64,...` data URL.
- The existing UI already provides a review-and-confirm step and the calendar importer creates weekly class events for 12 weeks.

## Design

1. Continue using the server-side OpenAI Responses API integration. Load the key only from server environment configuration; never expose it in the browser or client bundle.
2. Send PDF file data as a MIME-qualified data URL, matching the format expected by the Responses API. Keep supported image uploads as data URLs.
3. Preserve the existing review step. Users can edit or deselect extracted classes, see conflicts with saved events, and explicitly confirm before saving.
4. On confirmation, add selected classes as weekly calendar events for the existing 12-week range, starting on the chosen date.
5. Keep missing-key feedback actionable. Actual AI extraction requires the user to obtain an OpenAI API key and configure it locally in `.env`; code changes cannot supply a provider credential.

## Error handling and privacy

- Continue validating MIME type, file signature, file size, extracted fields, and class count on the server.
- Keep provider failures and malformed AI responses from adding partial or unreviewed calendar events.
- Continue sending the document only to the server-side extraction endpoint; the OpenAI key stays server-side.

## Verification

- Add a regression test asserting PDF requests use a `data:application/pdf;base64,` value and that a valid mocked AI response is normalized.
- Retain the missing-key test to verify the endpoint fails clearly without making an upstream request.
- Run the schedule extraction tests and the full production build.
- A real provider call can only be verified after the user configures a valid key locally.
