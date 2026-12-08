import { normalizeScheduleClasses, type ExtractedClass } from '../domain/schedule-import'

const MAX_FILE_BYTES = 4 * 1024 * 1024
const allowedTypes = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif'])

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result ?? '')
      const comma = result.indexOf(',')
      if (comma < 0) reject(new Error('The file could not be prepared for upload.'))
      else resolve(result.slice(comma + 1))
    }
    reader.onerror = () => reject(new Error('The file could not be read. Try choosing it again.'))
    reader.readAsDataURL(file)
  })
}

export async function extractScheduleClasses(file: File): Promise<ExtractedClass[]> {
  if (!allowedTypes.has(file.type)) throw new Error('Choose a PDF or a PNG, JPG, WEBP, or GIF schedule image.')
  if (!file.size || file.size > MAX_FILE_BYTES) throw new Error('Schedule files must be 4 MB or smaller.')
  const dataBase64 = await readAsBase64(file)
  const response = await fetch('/api/schedule/extract', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fileName: file.name, mimeType: file.type, dataBase64 }),
  })
  const result: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const message = result && typeof result === 'object' && 'error' in result && typeof result.error === 'string'
      ? result.error : 'Timo could not read this schedule. You can add classes manually.'
    throw new Error(message)
  }
  if (!result || typeof result !== 'object' || !('classes' in result)) throw new Error('Timo received an unexpected schedule response. Try adding classes manually.')
  const classes = normalizeScheduleClasses(result.classes)
  return classes.map((item, index) => ({
    ...item,
    id: globalThis.crypto?.randomUUID?.() ?? `import-${Date.now()}-${index}`,
  }))
}
