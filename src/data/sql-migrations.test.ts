import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const migrationDir = resolve(process.cwd(), 'supabase/migrations')

function effectivePointerPattern(): RegExp {
  const original = readFileSync(resolve(migrationDir, '20261207_timo_auth_sync.sql'), 'utf8')
  const predicate = original.match(/v_path ~ '([^']+)'/)
  if (!predicate) throw new Error('Database path validation predicate was not found.')

  const followUp = resolve(migrationDir, '20261208_fix_timo_json_pointer_paths.sql')
  let pattern = predicate[1]
  if (existsSync(followUp)) {
    const migration = readFileSync(followUp, 'utf8')
    const correction = migration.match(/v_good constant text := '([^']+)'/)
    if (!correction || !migration.includes('execute replace(v_function, v_bad, v_good)')) {
      throw new Error('Follow-up migration does not replace the validator predicate.')
    }
    pattern = correction[1]
  }
  return new RegExp(pattern)
}

describe('Timo database JSON pointer path validation', () => {
  it('accepts valid nested paths and rejects malformed paths', () => {
    const invalidPath = effectivePointerPattern()
    const accepts = (path: string) => path.startsWith('/') && !invalidPath.test(path)

    expect(accepts('/status')).toBe(true)
    expect(accepts('/checklist/@id:step-1/completed')).toBe(true)
    for (const path of ['status', '/', '/a//b', '/a/', '/a/~2']) {
      expect(accepts(path)).toBe(false)
    }
  })
})
