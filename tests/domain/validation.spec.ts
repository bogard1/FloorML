import { describe, expect, it } from 'vitest'
import { loadDocument } from '@domain/load-document'

describe('validateProject', () => {
  it('has no diagnostics for a well-formed project', () => {
    const source = `project "P" {\n  room r {\n    at: 0, 0\n    size: 5000 x 4000\n    door d {\n      wall: south\n      offset: 1200\n      width: 900\n    }\n  }\n}\n`
    const { diagnostics } = loadDocument(source)
    expect(diagnostics).toEqual([])
  })

  it('flags a room with zero size', () => {
    const source = `project "P" {\n  room r {\n    at: 0, 0\n    size: 0 x 0\n  }\n}\n`
    const { diagnostics } = loadDocument(source)
    expect(diagnostics.some((d) => /tamaño inválido/.test(d.message))).toBe(true)
  })

  it('flags a door that exceeds the wall length', () => {
    const source = `project "P" {\n  room r {\n    at: 0, 0\n    size: 1000 x 1000\n    door d {\n      wall: south\n      offset: 900\n      width: 500\n    }\n  }\n}\n`
    const { diagnostics } = loadDocument(source)
    expect(diagnostics.some((d) => /excede el largo del muro/.test(d.message))).toBe(true)
  })

  it('flags two openings that overlap on the same wall', () => {
    const source = `project "P" {\n  room r {\n    at: 0, 0\n    size: 5000 x 4000\n    door d1 {\n      wall: south\n      offset: 0\n      width: 1000\n    }\n    window w1 {\n      wall: south\n      offset: 500\n      width: 800\n    }\n  }\n}\n`
    const { diagnostics } = loadDocument(source)
    expect(diagnostics.some((d) => /se superponen/.test(d.message))).toBe(true)
  })

  it('does not flag two openings on different walls with overlapping offsets', () => {
    const source = `project "P" {\n  room r {\n    at: 0, 0\n    size: 5000 x 4000\n    door d1 {\n      wall: south\n      offset: 0\n      width: 1000\n    }\n    window w1 {\n      wall: north\n      offset: 0\n      width: 1000\n    }\n  }\n}\n`
    const { diagnostics } = loadDocument(source)
    expect(diagnostics.some((d) => /se superponen/.test(d.message))).toBe(false)
  })

  it('warns when furniture falls outside its room', () => {
    const source = `project "P" {\n  room r {\n    at: 0, 0\n    size: 1000 x 1000\n    furniture f {\n      at: 900, 900\n      size: 500 x 500\n    }\n  }\n}\n`
    const { diagnostics } = loadDocument(source)
    const warning = diagnostics.find((d) => /fuera de los límites/.test(d.message))
    expect(warning?.severity).toBe('warning')
  })

  it('flags two rooms that overlap', () => {
    const source = `project "P" {\n  room a {\n    at: 0, 0\n    size: 2000 x 2000\n  }\n  room b {\n    at: 1000, 1000\n    size: 2000 x 2000\n  }\n}\n`
    const { diagnostics } = loadDocument(source)
    expect(diagnostics.some((d) => /se solapan/.test(d.message))).toBe(true)
  })

  it('flags duplicate ids with the correct source range', () => {
    const source = `project "P" {\n  room a {\n    at: 0, 0\n    size: 1000 x 1000\n  }\n  room a {\n    at: 2000, 0\n    size: 1000 x 1000\n  }\n}\n`
    const { diagnostics } = loadDocument(source)
    const dup = diagnostics.find((d) => /Identificador duplicado/.test(d.message))
    expect(dup).toBeDefined()
    // Both declarations share the id "a"; the range reported is whichever the id-range
    // map retains last (the second "room a" block, line 6).
    expect(dup!.range.start.line).toBe(6)
  })
})
