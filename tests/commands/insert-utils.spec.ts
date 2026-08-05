import { describe, expect, it } from 'vitest'
import { parse } from '@dsl/parser/parser'
import { buildCstIndex } from '@commands/cst-utils'
import { buildInsertionEdit, generateUniqueId } from '@commands/insert-utils'
import { astToDomain } from '@domain/ast-to-domain'
import { cstToAst } from '@dsl/ast/cst-to-ast'

describe('generateUniqueId', () => {
  it('returns "prefix1" when nothing with that prefix exists', () => {
    const source = `project "P" {\n  room r {\n    at: 0, 0\n    size: 1 x 1\n  }\n}\n`
    const { ast } = cstToAst(parse(source).cst)
    const project = astToDomain(ast)
    expect(generateUniqueId(project, 'door')).toBe('door1')
  })

  it('skips ids already used anywhere in the flat namespace', () => {
    const source = `project "P" {\n  room door1 {\n    at: 0, 0\n    size: 1 x 1\n    door door2 {\n      wall: south\n      offset: 0\n      width: 1\n    }\n  }\n}\n`
    const { ast } = cstToAst(parse(source).cst)
    const project = astToDomain(ast)
    expect(generateUniqueId(project, 'door')).toBe('door3')
  })
})

describe('buildInsertionEdit', () => {
  it('inserts the first child right after the opening brace with a single newline', () => {
    const source = `project "P" {\n  room r {\n  }\n}\n`
    const { cst } = parse(source)
    const decl = buildCstIndex(cst).get('r')!
    const edit = buildInsertionEdit(decl, 'door', 'door1', ['wall: south', 'offset: 0'])

    expect(edit.from).toBe(edit.to) // pure insertion
    const patched = source.slice(0, edit.from) + edit.insert + source.slice(edit.to)
    expect(patched).toBe(
      `project "P" {\n  room r {\n    door door1 {\n      wall: south\n      offset: 0\n    }\n  }\n}\n`,
    )
  })

  it('inserts a blank-line-separated block after the last existing member', () => {
    const source = `project "P" {\n  room r {\n    at: 0, 0\n    size: 5000 x 4000\n  }\n}\n`
    const { cst } = parse(source)
    const decl = buildCstIndex(cst).get('r')!
    const edit = buildInsertionEdit(decl, 'furniture', 'furniture1', [
      'type: custom',
      'at: 200, 200',
    ])

    const patched = source.slice(0, edit.from) + edit.insert + source.slice(edit.to)
    expect(patched).toBe(
      `project "P" {\n  room r {\n    at: 0, 0\n    size: 5000 x 4000\n\n    furniture furniture1 {\n      type: custom\n      at: 200, 200\n    }\n  }\n}\n`,
    )
  })

  it('detects indentation from existing nested declarations rather than properties', () => {
    const source = `project "P" {\n  room r {\n    at: 0, 0\n    size: 5000 x 4000\n\n    door mainDoor {\n      wall: south\n      offset: 0\n      width: 900mm\n    }\n  }\n}\n`
    const { cst } = parse(source)
    const decl = buildCstIndex(cst).get('r')!
    const edit = buildInsertionEdit(decl, 'window', 'win1', ['wall: north', 'offset: 0'])

    const patched = source.slice(0, edit.from) + edit.insert + source.slice(edit.to)
    expect(patched).toContain(
      '    window win1 {\n      wall: north\n      offset: 0\n    }\n  }\n}\n',
    )
  })

  it('produces text that reparses without diagnostics', () => {
    const source = `project "P" {\n  room r {\n    at: 0, 0\n    size: 5000 x 4000\n  }\n}\n`
    const { cst } = parse(source)
    const decl = buildCstIndex(cst).get('r')!
    const edit = buildInsertionEdit(decl, 'furniture', 'sofa1', [
      'type: sofa',
      'at: 200, 200',
      'size: 500 x 500',
      'rotation: 0deg',
    ])
    const patched = source.slice(0, edit.from) + edit.insert + source.slice(edit.to)

    const { diagnostics } = parse(patched)
    expect(diagnostics).toEqual([])
  })
})
