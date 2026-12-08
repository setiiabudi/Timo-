import { describe, expect, it } from 'vitest'
import { createEmptyData } from './seed'

describe('createEmptyData', () => {
  it('defaults to an English workspace for existing callers', () => {
    expect(createEmptyData().settings.language).toBe('en')
  })

  it('uses the selected language for a new workspace', () => {
    expect(createEmptyData('id').settings.language).toBe('id')
  })
})
