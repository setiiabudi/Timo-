import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { DashboardArtIcon } from './DashboardArtIcon'

afterEach(() => cleanup())

describe('DashboardArtIcon', () => {
  it.each([
    ['goal', '/images/priority-target.png'],
    ['learning', '/images/learning-cap.png'],
    ['expenses', '/images/expense-wallet.png'],
    ['calendar', '/images/calendar-mark.png'],
  ] as const)('renders the %s dashboard illustration as decorative art', (kind, src) => {
    const { container } = render(<DashboardArtIcon kind={kind} size={24} className="extra" />)
    const image = container.querySelector('img.dashboard-art-icon')
    expect(image?.getAttribute('src')).toBe(src)
    expect(image?.getAttribute('width')).toBe('24')
    expect(image?.getAttribute('height')).toBe('24')
    expect(image?.classList.contains('extra')).toBe(true)
    expect(image?.getAttribute('alt')).toBe('')
    expect(image?.getAttribute('aria-hidden')).toBe('true')
  })

  it('renders the insight lamp as decorative transparent vector art', () => {
    const { container } = render(<DashboardArtIcon kind="insight" size={34} />)
    const svg = container.querySelector('svg.dashboard-art-icon')

    expect(svg?.getAttribute('viewBox')).toBe('0 0 40 40')
    expect(svg?.getAttribute('width')).toBe('34')
    expect(svg?.getAttribute('height')).toBe('34')
    expect(svg?.getAttribute('aria-hidden')).toBe('true')
    expect(svg?.querySelector('path')).not.toBeNull()
    expect(container.querySelector('img')).toBeNull()
  })
})
