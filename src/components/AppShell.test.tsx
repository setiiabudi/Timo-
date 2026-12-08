import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppShell } from './AppShell'

afterEach(() => cleanup())

describe('AppShell navigation icons', () => {
  it('uses the requested feature glyphs in both primary navigations', () => {
    const { container } = render(
      <AppShell
        page="tasks"
        name="Nadia"
        search=""
        results={[]}
        notifications={[]}
        onSearch={vi.fn()}
        onSelectResult={vi.fn()}
        onNavigate={vi.fn()}
      >
        <h1>Tasks</h1>
      </AppShell>,
    )

    expect(container.querySelector('.brand-mark')?.getAttribute('src')).toBe('/images/timo-logo.png')
    expect(container.querySelector('.brand > span')?.textContent).toBe('imo')
    expect(screen.getByRole('button', { name: 'imo — Timo home' })).toBe(container.querySelector('.brand'))

    for (const name of ['Primary navigation', 'Primary mobile navigation']) {
      const nav = screen.getByRole('navigation', { name })
      const tasks = within(nav).getByRole('button', { name: 'Tasks' }).querySelector('svg.nav-icon-tasks')
      expect(tasks?.querySelector('.nav-icon-task-center')?.getAttribute('fill')).toBe('var(--nav-icon-task-center-fill)')
      expect(tasks?.getAttribute('aria-hidden')).toBe('true')

      const learning = within(nav).getByRole('button', { name: 'Learning Path' }).querySelector('svg.nav-icon-learning')
      expect(learning?.querySelector('.nav-icon-learning-board')?.getAttribute('fill')).toBe('currentColor')
      expect(learning?.querySelector('.nav-icon-learning-cutout')?.getAttribute('fill')).toBe('var(--nav-icon-cutout)')
      expect(learning?.querySelector('.nav-icon-learning-tassel')).not.toBeNull()
      expect(learning?.getAttribute('aria-hidden')).toBe('true')

      const expenses = within(nav).getByRole('button', { name: 'Expenses' }).querySelector('svg.nav-icon-expenses')
      expect(expenses?.querySelector('.nav-icon-expenses-body')?.getAttribute('fill')).toBe('currentColor')
      expect(expenses?.querySelector('.nav-icon-expenses-slot')?.getAttribute('stroke')).toBe('var(--nav-icon-cutout)')
      expect(expenses?.getAttribute('aria-hidden')).toBe('true')
    }

    const settings = container.querySelector('.sidebar .nav-link-settings svg.nav-icon-settings')
    expect(settings?.querySelector('circle')).not.toBeNull()
    expect(settings?.getAttribute('aria-hidden')).toBe('true')
  })
})
