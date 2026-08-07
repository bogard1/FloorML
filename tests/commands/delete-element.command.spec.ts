import { describe, expect, it } from 'vitest'
import { parse } from '@dsl/parser/parser'
import { cstToAst } from '@dsl/ast/cst-to-ast'
import { astToDomain } from '@domain/ast-to-domain'
import { buildCstIndex } from '@commands/cst-utils'
import { DeleteElementCommand } from '@commands/delete-element.command'
import type { CommandContext } from '@commands/command'

const SOURCE = `project "P" {\n  room living {\n    at: 0, 0\n    size: 5000 x 4000\n\n    door mainDoor {\n      wall: south\n      offset: 1200mm\n      width: 900mm\n    }\n\n    window win1 {\n      wall: north\n      offset: 800mm\n      width: 1200mm\n    }\n\n    furniture sofa1 {\n      type: sofa\n      at: 500, 300\n      size: 2000 x 900\n      rotation: 0deg\n    }\n\n    furniture table1 {\n      type: table\n      at: 2800, 1500\n      size: 1200 x 800\n      rotation: 90deg\n    }\n  }\n}\n`

function buildContext(source: string): CommandContext {
  const { cst } = parse(source)
  const { ast } = cstToAst(cst)
  const project = astToDomain(ast)
  return { project, cst, sourceText: source, cstIndex: buildCstIndex(cst) }
}

function applyEdits(
  source: string,
  edits: { from: number; to: number; insert: string }[],
): string {
  let patched = source
  for (const edit of [...edits].sort((a, b) => b.from - a.from)) {
    patched = patched.slice(0, edit.from) + edit.insert + patched.slice(edit.to)
  }
  return patched
}

describe('DeleteElementCommand: furniture (middle sibling)', () => {
  it('removes the entity from the domain model', () => {
    const ctx = buildContext(SOURCE)
    const command = new DeleteElementCommand('sofa1')
    command.do(ctx)
    expect(ctx.project.rooms[0]!.furniture.map((f) => f.id)).toEqual(['table1'])
  })

  it('deletes the whole declaration and its separator, leaving neighbors byte-identical', () => {
    const ctx = buildContext(SOURCE)
    const command = new DeleteElementCommand('sofa1')
    const edits = command.do(ctx)
    const patched = applyEdits(SOURCE, edits)

    expect(patched).not.toContain('sofa1')
    expect(patched).toContain(
      'window win1 {\n      wall: north\n      offset: 800mm\n      width: 1200mm\n    }\n\n    furniture table1 {',
    )
  })

  it('produces text that reparses without diagnostics', () => {
    const ctx = buildContext(SOURCE)
    const command = new DeleteElementCommand('sofa1')
    const edits = command.do(ctx)
    const patched = applyEdits(SOURCE, edits)

    const { diagnostics } = parse(patched)
    expect(diagnostics).toEqual([])
    const reparsedCtx = buildContext(patched)
    expect(reparsedCtx.project.rooms[0]!.furniture.map((f) => f.id)).toEqual(['table1'])
  })

  it('undo restores the entity and the exact original text', () => {
    const ctx = buildContext(SOURCE)
    const command = new DeleteElementCommand('sofa1')
    const edits = command.do(ctx)
    const patched = applyEdits(SOURCE, edits)

    const undoEdits = command.undo(ctx)
    expect(ctx.project.rooms[0]!.furniture.map((f) => f.id)).toEqual(['sofa1', 'table1'])
    expect(applyEdits(patched, undoEdits)).toBe(SOURCE)
  })

  it('redo (do again after undo) removes it again identically', () => {
    const ctx = buildContext(SOURCE)
    const command = new DeleteElementCommand('sofa1')
    const firstEdits = command.do(ctx)
    let text = applyEdits(SOURCE, firstEdits)
    text = applyEdits(text, command.undo(ctx))
    expect(text).toBe(SOURCE)

    const secondEdits = command.do(ctx)
    text = applyEdits(text, secondEdits)
    expect(text).not.toContain('sofa1')
    expect(ctx.project.rooms[0]!.furniture.map((f) => f.id)).toEqual(['table1'])
  })
})

describe('DeleteElementCommand: first sibling', () => {
  it('deletes the door (first member) cleanly, joining "{" to the next member', () => {
    const ctx = buildContext(SOURCE)
    const command = new DeleteElementCommand('mainDoor')
    const edits = command.do(ctx)
    const patched = applyEdits(SOURCE, edits)

    expect(patched).not.toContain('mainDoor')
    const { diagnostics } = parse(patched)
    expect(diagnostics).toEqual([])
    expect(ctx.project.rooms[0]!.doors).toHaveLength(0)
  })

  it('undo restores it exactly', () => {
    const ctx = buildContext(SOURCE)
    const command = new DeleteElementCommand('mainDoor')
    const edits = command.do(ctx)
    const patched = applyEdits(SOURCE, edits)
    const undoEdits = command.undo(ctx)
    expect(applyEdits(patched, undoEdits)).toBe(SOURCE)
  })
})

describe('DeleteElementCommand: last sibling', () => {
  it('deletes the last furniture cleanly, joining the previous member to the closing brace', () => {
    const ctx = buildContext(SOURCE)
    const command = new DeleteElementCommand('table1')
    const edits = command.do(ctx)
    const patched = applyEdits(SOURCE, edits)

    expect(patched).not.toContain('table1')
    const { diagnostics } = parse(patched)
    expect(diagnostics).toEqual([])
    expect(ctx.project.rooms[0]!.furniture).toHaveLength(1)
  })

  it('undo restores it exactly', () => {
    const ctx = buildContext(SOURCE)
    const command = new DeleteElementCommand('table1')
    const edits = command.do(ctx)
    const patched = applyEdits(SOURCE, edits)
    const undoEdits = command.undo(ctx)
    expect(applyEdits(patched, undoEdits)).toBe(SOURCE)
  })
})

describe('DeleteElementCommand: window and room', () => {
  it('deletes a window', () => {
    const ctx = buildContext(SOURCE)
    const command = new DeleteElementCommand('win1')
    const edits = command.do(ctx)
    expect(ctx.project.rooms[0]!.windows).toHaveLength(0)
    const patched = applyEdits(SOURCE, edits)
    expect(parse(patched).diagnostics).toEqual([])
  })

  it('deletes an entire room, including all of its children', () => {
    const ctx = buildContext(SOURCE)
    const command = new DeleteElementCommand('living')
    const edits = command.do(ctx)
    expect(ctx.project.rooms).toHaveLength(0)
    const patched = applyEdits(SOURCE, edits)
    expect(patched).toBe('project "P" {\n}\n')
    expect(parse(patched).diagnostics).toEqual([])
  })

  it('undo restores a deleted room and all its children', () => {
    const ctx = buildContext(SOURCE)
    const command = new DeleteElementCommand('living')
    const edits = command.do(ctx)
    const patched = applyEdits(SOURCE, edits)
    const undoEdits = command.undo(ctx)
    expect(ctx.project.rooms[0]!.furniture).toHaveLength(2)
    expect(applyEdits(patched, undoEdits)).toBe(SOURCE)
  })
})

describe('DeleteElementCommand: edge cases', () => {
  it('is a no-op when the target entity does not exist', () => {
    const ctx = buildContext(SOURCE)
    const command = new DeleteElementCommand('does-not-exist')
    expect(command.do(ctx)).toEqual([])
  })

  it('undo before do() has run is a no-op', () => {
    const ctx = buildContext(SOURCE)
    const command = new DeleteElementCommand('sofa1')
    expect(command.undo(ctx)).toEqual([])
  })
})
