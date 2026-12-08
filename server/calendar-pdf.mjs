const months = new Map([['JAN', 1], ['FEB', 2], ['MAR', 3], ['APR', 4], ['MAY', 5], ['MEI', 5], ['JUN', 6], ['JUL', 7], ['AUG', 8], ['AGU', 8], ['SEP', 9], ['OKT', 10], ['OCT', 10], ['NOV', 11], ['DES', 12], ['DEC', 12]])
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const meetingPattern = /^(\d{1,2})[.:](\d{2})\s*-\s*(\d{1,2})[.:](\d{2})\s*:\s*(.+)$/

const column = (x, isDate = false) => Math.floor((x + (isDate ? 0 : 2) - 52) / 99)
const monthNumber = (text) => months.get(text.trim().slice(0, 3).toUpperCase())
const iso = (year, month, day) => `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`

function findGridYear(pages, fileName) {
  const anchors = []
  for (const items of pages) {
    for (const heading of items) {
      const month = monthNumber(heading.text)
      if (!month || heading.x > 100) continue
      const first = items.find((item) => item.text === '1' && heading.y - item.y > 5 && heading.y - item.y < 40 && column(item.x, true) >= 0)
      if (first) anchors.push({ month, weekdayIndex: column(first.x, true) })
    }
  }
  if (!anchors.length) return null
  const hinted = Number(fileName.match(/\b20\d{2}\b/)?.[0])
  const header = Number(pages.flat().find((item) => /\b20\d{2}\b/.test(item.text))?.text.match(/\b20\d{2}\b/)?.[0])
  return [hinted, header].find((year) => year >= 2020 && year <= 2100 && anchors.every((anchor) => new Date(Date.UTC(year, anchor.month - 1, 1)).getUTCDay() === anchor.weekdayIndex)) ?? null
}

// Calendar-grid PDFs can anchor meetings to printed day cells instead of guessed weekly recurrences.
export function parseCalendarPages(pages, fileName) {
  const year = findGridYear(pages, fileName)
  if (!year) return null
  const groups = new Map()
  let month = null
  let row = null
  let meetings = 0
  for (const page of pages) {
    const items = page.filter((item) => item.text?.trim()).sort((a, b) => b.y - a.y || a.x - b.x)
    for (const item of items) {
      const nextMonth = item.x < 100 && monthNumber(item.text)
      if (nextMonth) { month = nextMonth; row = null; continue }
      // Date labels are positioned near the right edge of their weekday cell.
      if (/^(?:[1-9]|[12]\d|3[01])$/.test(item.text) && item.x > 120 && column(item.x, true) < 7) {
        if (!row || Math.abs(row.y - item.y) > 3) row = { y: item.y, days: new Map() }
        row.days.set(column(item.x, true), Number(item.text))
        continue
      }
      const match = meetingPattern.exec(item.text)
      if (!match) continue
      meetings += 1
      if (!month || !row) return null
      const dayIndex = column(item.x)
      const day = row.days.get(dayIndex)
      if (dayIndex < 0 || dayIndex > 6 || !row.days.size) return null
      const [anchorIndex, anchorDay] = row.days.entries().next().value
      const actual = new Date(Date.UTC(year, month - 1, anchorDay + dayIndex - anchorIndex))
      const date = actual.toISOString().slice(0, 10)
      if (day && date !== iso(year, month, day)) return null
      if (actual.getUTCDay() !== dayIndex) return null
      const startTime = `${match[1].padStart(2, '0')}:${match[2]}`
      const endTime = `${match[3].padStart(2, '0')}:${match[4]}`
      const title = match[5].split(/\s+-\s+/)[0].trim()
      if (!title) return null
      const locationText = items.find((part) => Math.abs(part.x - item.x) < 10 && item.y - part.y > 0 && item.y - part.y < 12 && /Batavia\s*\d+/i.test(part.text))?.text
      const location = locationText?.match(/Batavia\s*\d+(?:\s*\/\s*Online)?/i)?.[0].replace(/\s*\/\s*Online/i, ' / Online') ?? null
      const key = JSON.stringify([title, dayIndex, startTime, endTime, location])
      if (!groups.has(key)) groups.set(key, { title, dayOfWeek: weekdays[dayIndex], startTime, endTime, location, confidence: 0.98, dates: [] })
      groups.get(key).dates.push(date)
    }
  }
  if (!meetings || !groups.size) return null
  return [...groups.values()].map((group) => ({ ...group, dates: [...new Set(group.dates)].sort() }))
}

export async function extractCalendarGrid(bytes, fileName) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const loadingTask = getDocument({ data: new Uint8Array(bytes), useSystemFonts: true })
  const document = await loadingTask.promise
  try {
    if (document.numPages > 24) return null
    const pages = []
    for (let index = 1; index <= document.numPages; index += 1) {
      const content = await (await document.getPage(index)).getTextContent()
      pages.push(content.items.filter((item) => typeof item.str === 'string').map((item) => ({ text: item.str.trim(), x: item.transform[4], y: item.transform[5] })))
    }
    return parseCalendarPages(pages, fileName)
  } finally {
    await loadingTask.destroy()
  }
}
