import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { CalendarGlyph } from './CalendarGlyph'

afterEach(() => cleanup())

describe('CalendarGlyph', () => {
  it('renders a filled calendar body, visible hooks, a header, and date marks', () => {
    const { container } = render(<CalendarGlyph size={32} strokeWidth={2.1} aria-hidden="true" />)
    const svg = container.querySelector('svg.calendar-glyph')

    expect(svg?.getAttribute('viewBox')).toBe('0 0 24 24')
    expect(svg?.getAttribute('width')).toBe('32')
    expect(svg?.getAttribute('stroke-width')).toBe('2.1')
    expect(svg?.getAttribute('aria-hidden')).toBe('true')
    expect(container.querySelector('.calendar-glyph-body')).not.toBeNull()
    expect(container.querySelector('.calendar-glyph-header')).not.toBeNull()
    expect(container.querySelector('.calendar-glyph-hooks')).not.toBeNull()
    expect(container.querySelectorAll('.calendar-glyph-date')).toHaveLength(6)
  })
})
