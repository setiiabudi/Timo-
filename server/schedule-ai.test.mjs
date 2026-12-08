import { afterEach, describe, expect, it, vi } from 'vitest'
import { extractScheduleClasses, normalizeModelClasses, validateScheduleUpload } from './schedule-ai.mjs'

afterEach(() => vi.unstubAllGlobals())

describe('schedule upload validation', () => {
  it('accepts supported PDFs and images under the byte limit', () => {
    const upload = validateScheduleUpload({ fileName: 'classes.pdf', mimeType: 'application/pdf', dataBase64: Buffer.from('%PDF-demo').toString('base64') })
    expect(upload.bytes.toString()).toBe('%PDF-demo')
  })

  it('rejects unsupported media, malformed base64, and oversize uploads', () => {
    expect(() => validateScheduleUpload({ fileName: 'classes.zip', mimeType: 'application/zip', dataBase64: 'UEs=' })).toThrow(/PDF or image/i)
    expect(() => validateScheduleUpload({ fileName: 'classes.pdf', mimeType: 'application/pdf', dataBase64: 'bad%' })).toThrow(/file data/i)
    const huge = Buffer.alloc(4 * 1024 * 1024 + 1).toString('base64')
    expect(() => validateScheduleUpload({ fileName: 'classes.pdf', mimeType: 'application/pdf', dataBase64: huge })).toThrow(/4 MB/i)
  })

  it('returns a setup-specific error without contacting the AI provider when no key is configured', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    await expect(extractScheduleClasses({ fileName: 'classes.pdf', mimeType: 'application/pdf', dataBase64: Buffer.from('%PDF-demo').toString('base64') }, {}))
      .rejects.toMatchObject({ statusCode: 503, message: expect.stringMatching(/GEMINI_API_KEY.*manually/i) })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('model response handling', () => {
  it('uses the free Flash-Lite model when the selected Gemini model is unavailable', async () => {
    const classes = [{ title: 'Physics', dayOfWeek: 'Friday', startTime: '13:00', endTime: '14:30', location: null, confidence: 0.88, dates: ['2026-09-25'] }]
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ classes }) }] } }] }) })
    vi.stubGlobal('fetch', fetchMock)

    const result = await extractScheduleClasses({ fileName: 'classes.pdf', mimeType: 'application/pdf', dataBase64: Buffer.from('%PDF-demo').toString('base64') }, { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-3.6-flash' })

    expect(result.classes).toEqual(classes)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[1][0]).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent')
    expect(fetchMock.mock.calls[1][1].body).toBe(fetchMock.mock.calls[0][1].body)
  })

  it('uses Flash-Lite when the selected Gemini model times out', async () => {
    const timeout = Object.assign(new Error('timed out'), { name: 'TimeoutError' })
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(timeout)
      .mockResolvedValueOnce({ ok: true, json: async () => ({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{"classes":[]}' }] } }] }) })
    vi.stubGlobal('fetch', fetchMock)

    const result = await extractScheduleClasses({ fileName: 'classes.pdf', mimeType: 'application/pdf', dataBase64: Buffer.from('%PDF-demo').toString('base64') }, { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-3.6-flash' })

    expect(result.classes).toEqual([])
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[1][0]).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent')
  })

  it('reports provider unavailability after the Flash-Lite fallback also fails', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 503 })
    vi.stubGlobal('fetch', fetchMock)

    await expect(extractScheduleClasses({ fileName: 'classes.pdf', mimeType: 'application/pdf', dataBase64: Buffer.from('%PDF-demo').toString('base64') }, { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-3.6-flash' }))
      .rejects.toMatchObject({ statusCode: 503, message: expect.stringMatching(/Gemini.*temporarily unavailable/i) })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('explains a Gemini free-tier quota limit', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false, status: 429,
    }))

    await expect(extractScheduleClasses({ fileName: 'classes.pdf', mimeType: 'application/pdf', dataBase64: Buffer.from('%PDF-demo').toString('base64') }, { GEMINI_API_KEY: 'test-key' }))
      .rejects.toMatchObject({ statusCode: 429, message: expect.stringMatching(/Gemini.*quota/i) })
  })

  it('explains a rejected Gemini API key', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false, status: 403,
    }))

    await expect(extractScheduleClasses({ fileName: 'classes.pdf', mimeType: 'application/pdf', dataBase64: Buffer.from('%PDF-demo').toString('base64') }, { GEMINI_API_KEY: 'test-key' }))
      .rejects.toMatchObject({ statusCode: 503, message: expect.stringMatching(/Gemini API key/i) })
  })

  it('sends PDF data inline to Gemini and normalizes the structured response', async () => {
    const classes = [{ title: 'Physics', dayOfWeek: 'Friday', startTime: '13:00', endTime: '14:30', location: null, confidence: 0.88, dates: ['2026-09-25'] }]
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ classes }) }] } }] }) })
    vi.stubGlobal('fetch', fetchMock)
    const pdf = Buffer.from('%PDF-demo')

    const result = await extractScheduleClasses({ fileName: 'classes.pdf', mimeType: 'application/pdf', dataBase64: pdf.toString('base64') }, { GEMINI_API_KEY: 'test-key' })
    const [url, options] = fetchMock.mock.calls[0]
    const requestBody = JSON.parse(fetchMock.mock.calls[0][1].body)
    const file = requestBody.contents[0].parts[1].inlineData

    expect(result.classes).toEqual(classes)
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent')
    expect(options.headers['x-goog-api-key']).toBe('test-key')
    expect(file).toEqual({ mimeType: 'application/pdf', data: pdf.toString('base64') })
    expect(requestBody.generationConfig.responseMimeType).toBe('application/json')
    expect(requestBody.generationConfig.responseSchema.properties.classes.type).toBe('ARRAY')
    expect(requestBody.generationConfig.responseSchema.properties.classes.items.properties.dates.type).toBe('ARRAY')
    expect(requestBody.contents[0].parts[0].text).toMatch(/year.*weekday/i)
  })

  it('sends an image with its MIME type and respects the configured model', async () => {
    const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1])
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{"classes":[]}' }] } }] }) })
    vi.stubGlobal('fetch', fetchMock)

    const result = await extractScheduleClasses({ fileName: 'schedule.png', mimeType: 'image/png', dataBase64: png.toString('base64') }, { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-3.8-flash' })
    const [url, options] = fetchMock.mock.calls[0]

    expect(result.classes).toEqual([])
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent')
    expect(JSON.parse(options.body).contents[0].parts[1].inlineData).toEqual({ mimeType: 'image/png', data: png.toString('base64') })
  })

  it('does not return partial or invalid model output as calendar classes', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: '{"classes":[]}' }] } }] }) }))
    await expect(extractScheduleClasses({ fileName: 'classes.pdf', mimeType: 'application/pdf', dataBase64: Buffer.from('%PDF-demo').toString('base64') }, { GEMINI_API_KEY: 'test-key' }))
      .rejects.toMatchObject({ statusCode: 502, message: expect.stringMatching(/unreadable/i) })
  })

  it('rejects model output that contains invalid class times or excessive entries', () => {
    expect(() => normalizeModelClasses({ classes: [{ title: 'Math', dayOfWeek: 'Monday', startTime: '15:00', endTime: '08:00', location: null, confidence: 0.8 }] })).toThrow(/time/i)
    expect(() => normalizeModelClasses({ classes: Array.from({ length: 61 }, () => ({})) })).toThrow(/60/i)
    expect(normalizeModelClasses({ classes: [{ title: 'AI', dayOfWeek: 'Thursday', startTime: '09:00', endTime: '12:00', location: null, confidence: 0.9, dates: ['2026-11-05', '2026-09-24', '2026-09-24'] }] })).toEqual([{ title: 'AI', dayOfWeek: 'Thursday', startTime: '09:00', endTime: '12:00', location: null, confidence: 0.9, dates: ['2026-09-24', '2026-11-05'] }])
    expect(() => normalizeModelClasses({ classes: [{ title: 'AI', dayOfWeek: 'Thursday', startTime: '09:00', endTime: '12:00', location: null, confidence: 0.9, dates: ['2025-09-24'] }] })).toThrow(/weekday/i)
  })
})
