export interface ExtractedScheduleClass {
  title: string
  dayOfWeek: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday'
  startTime: string
  endTime: string
  location: string | null
  confidence: number
}

export class ScheduleApiError extends Error {
  statusCode: number
}

export function extractScheduleClasses(
  input: unknown,
  environment?: NodeJS.ProcessEnv,
): Promise<{ classes: ExtractedScheduleClass[] }>
export function extractTextFromResponse(response: unknown): string
export function normalizeModelClasses(value: unknown): ExtractedScheduleClass[]
export function validateScheduleUpload(input: unknown): { fileName: string; mimeType: string; bytes: Buffer }
