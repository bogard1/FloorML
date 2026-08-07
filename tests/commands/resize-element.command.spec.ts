import { describe, expect, it } from 'vitest'
import { parse } from '@dsl/parser/parser'
import { cstToAst } from '@dsl/ast/cst-to-ast'
import { astToDomain } from '@domain/ast-to-domain'
import { buildCstIndex } from '@commands/cst-utils'
import { ResizeElementCommand } from '@commands/resize-element.command'
import type { CommandContext } from '@commands/command'

const SOURCE = `project "P" {\n  room living {\n    at: 0, 0\n    size: 5000 x 4000\n    furniture sofa1 {\n      at: 500, 300\n      size: 2000 x 900\n      rotation: 0deg\n    }\n  }\n}\n`

function buildContext(source: string): CommandContext {
  const { cst } = parse(source)
  const { ast } = cstToAst(cst)
  const project = astToDomain(ast)
  return { project, cst, sourceText: source, cstIndex: buildCstIndex(cst) }
}

function findSofa(ctx: CommandContext) {
  return ctx.project.rooms[0]!.furniture.find((f) => f.id === 'sofa1')!
}

describe('ResizeElementCommand', () => {
  it('mutates size and at in the domain model on do()', () => {
    const ctx = buildContext(SOURCE)
    const command = new ResizeElementCommand('sofa1', {
      at: { x: 300, y: 200 },
      size: { width: 2200, height: 1000 },
    })
    command.do(ctx)
    const sofa = findSofa(ctx)
    expect(sofa.size).toEqual({ width: 2200, height: 1000 })
    expect(sofa.at).toEqual({ x: 300, y: 200 })
  })

  it('recomputes the OBB to stay consistent with the new size/position', () => {
    const ctx = buildContext(SOURCE)
    const command = new ResizeElementCommand('sofa1', {
      at: { x: 300, y: 200 },
      size: { width: 2200, height: 1000 },
    })
    command.do(ctx)
    const sofa = findSofa(ctx)
    // room.at is (0,0) and rotation is 0deg, so obb matches the rect exactly.
    expect(sofa.obb.points[0]).toEqual({ x: 300, y: 200 })
    expect(sofa.obb.points[2]).toEqual({ x: 300 + 2200, y: 200 + 1000 })
  })

  it('always patches "size:" and patches "at:" when the anchor moves the origin', () => {
    const ctx = buildContext(SOURCE)
    const command = new ResizeElementCommand('sofa1', {
      at: { x: 300, y: 200 },
      size: { width: 2200, height: 1000 },
    })
    const edits = command.do(ctx)
    expect(edits).toHaveLength(2)

    const sizeEdit = edits.find((e) => SOURCE.slice(e.from, e.to) === '2000 x 900')!
    expect(sizeEdit.insert).toBe('2200 x 1000')
    const atEdit = edits.find((e) => SOURCE.slice(e.from, e.to) === '500, 300')!
    expect(atEdit.insert).toBe('300, 200')
  })

  it('does not patch "at:" when it is unchanged (e.g. growing from the top-left corner)', () => {
    const ctx = buildContext(SOURCE)
    const command = new ResizeElementCommand('sofa1', {
      at: { x: 500, y: 300 },
      size: { width: 2500, height: 1200 },
    })
    const edits = command.do(ctx)
    expect(edits).toHaveLength(1)
    expect(edits[0]!.insert).toBe('2500 x 1200')
  })

  it('undo restores the original size/position and returns the original text', () => {
    const ctx = buildContext(SOURCE)
    const command = new ResizeElementCommand('sofa1', {
      at: { x: 300, y: 200 },
      size: { width: 2200, height: 1000 },
    })
    command.do(ctx)
    const undoEdits = command.undo(ctx)
    const sofa = findSofa(ctx)
    expect(sofa.size).toEqual({ width: 2000, height: 900 })
    expect(sofa.at).toEqual({ x: 500, y: 300 })
    expect(undoEdits.find((e) => e.insert === '2000 x 900')).toBeDefined()
    expect(undoEdits.find((e) => e.insert === '500, 300')).toBeDefined()
  })

  it('applying the returned edits reparses to the same size and position', () => {
    const ctx = buildContext(SOURCE)
    const command = new ResizeElementCommand('sofa1', {
      at: { x: 300, y: 200 },
      size: { width: 2200, height: 1000 },
    })
    const edits = command.do(ctx)

    let patched = SOURCE
    for (const edit of [...edits].sort((a, b) => b.from - a.from)) {
      patched = patched.slice(0, edit.from) + edit.insert + patched.slice(edit.to)
    }

    const reparsedCtx = buildContext(patched)
    const sofa = findSofa(reparsedCtx)
    expect(sofa.size).toEqual({ width: 2200, height: 1000 })
    expect(sofa.at).toEqual({ x: 300, y: 200 })
  })

  it('is a no-op when the target entity does not exist', () => {
    const ctx = buildContext(SOURCE)
    const command = new ResizeElementCommand('does-not-exist', {
      at: { x: 0, y: 0 },
      size: { width: 100, height: 100 },
    })
    expect(command.do(ctx)).toEqual([])
  })
})

describe('ResizeElementCommand: negative coordinates round-trip through text', () => {
  // Regression test for a real bug: resizing past the anchor corner can push
  // `at` negative (e.g. dragging a corner "through" the opposite one). The
  // DSL lexer originally had no support for a leading "-", so the patched
  // text failed to reparse correctly, corrupting the *next* edit (undo) that
  // relied on ranges from that reparse.
  it('produces text that reparses correctly when the new position is negative', () => {
    const ctx = buildContext(SOURCE)
    const command = new ResizeElementCommand('sofa1', {
      at: { x: -15300, y: -16950 },
      size: { width: 15800, height: 17250 },
    })
    const edits = command.do(ctx)

    let patched = SOURCE
    for (const edit of [...edits].sort((a, b) => b.from - a.from)) {
      patched = patched.slice(0, edit.from) + edit.insert + patched.slice(edit.to)
    }
    expect(patched).toContain('at: -15300, -16950')

    const { diagnostics } = parse(patched)
    expect(diagnostics).toEqual([])
    const reparsedCtx = buildContext(patched)
    expect(findSofa(reparsedCtx).at).toEqual({ x: -15300, y: -16950 })
  })

  it('a second resize (undoing back to a positive position) patches cleanly after the first', () => {
    const ctx = buildContext(SOURCE)
    const toNegative = new ResizeElementCommand('sofa1', {
      at: { x: -15300, y: -16950 },
      size: { width: 15800, height: 17250 },
    })
    const firstEdits = toNegative.do(ctx)
    let patched = SOURCE
    for (const edit of [...firstEdits].sort((a, b) => b.from - a.from)) {
      patched = patched.slice(0, edit.from) + edit.insert + patched.slice(edit.to)
    }

    // Simulate undo running against a freshly reparsed context, exactly like
    // the real store does after the silent reparse following an app edit.
    const reparsedCtx = buildContext(patched)
    const undoEdits = toNegative.undo(reparsedCtx)
    let final = patched
    for (const edit of [...undoEdits].sort((a, b) => b.from - a.from)) {
      final = final.slice(0, edit.from) + edit.insert + final.slice(edit.to)
    }

    expect(final).toContain('at: 500, 300')
    expect(final).not.toMatch(/\d-\d/) // no digit-hyphen-digit — the exact corruption shape seen before the fix
    const { diagnostics } = parse(final)
    expect(diagnostics).toEqual([])
  })
})
