import { describe, expect, it, vi } from 'vitest'
import { loadLastPlan, saveLastPlan } from '@persistence/local-storage'

// No local beforeEach/afterEach needed: tests/setup/local-storage-shim.ts
// clears localStorage after every test suite-wide.
describe('saveLastPlan / loadLastPlan', () => {
  it('returns undefined when nothing has been saved yet', () => {
    expect(loadLastPlan()).toBeUndefined()
  })

  it('round-trips the exact source text, including comments and whitespace', () => {
    const source = '// a comment\nproject "P" {\n  room r {\n  }\n}\n'
    saveLastPlan(source)
    expect(loadLastPlan()).toBe(source)
  })

  it('overwrites a previously saved plan', () => {
    saveLastPlan('project "First" {}')
    saveLastPlan('project "Second" {}')
    expect(loadLastPlan()).toBe('project "Second" {}')
  })

  it('does not throw and returns undefined when localStorage.getItem fails', () => {
    const spy = vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
      throw new Error('storage disabled')
    })
    expect(() => loadLastPlan()).not.toThrow()
    expect(loadLastPlan()).toBeUndefined()
    spy.mockRestore()
  })

  it('does not throw when localStorage.setItem fails (e.g. quota exceeded)', () => {
    const spy = vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded')
    })
    expect(() => saveLastPlan('project "P" {}')).not.toThrow()
    spy.mockRestore()
  })
})
