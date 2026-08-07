import { describe, expect, it } from 'vitest'
import { parse } from '@dsl/parser/parser'
import { cstToAst } from '@dsl/ast/cst-to-ast'
import { astToDomain } from '@domain/ast-to-domain'
import { buildCstIndex } from '@commands/cst-utils'
import { MoveElementCommand } from '@commands/move-element.command'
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

describe('MoveElementCommand', () => {
  it('mutates the furniture position in the domain model on do()', () => {
    const ctx = buildContext(SOURCE)
    const command = new MoveElementCommand('sofa1', { x: 1200, y: 800 })
    command.do(ctx)
    expect(findSofa(ctx).at).toEqual({ x: 1200, y: 800 })
  })

  it('recomputes the OBB so it stays consistent with the new position', () => {
    const ctx = buildContext(SOURCE)
    const command = new MoveElementCommand('sofa1', { x: 1200, y: 800 })
    command.do(ctx)
    const sofa = findSofa(ctx)
    // room.at is (0,0), so absolute origin == local at
    expect(sofa.obb.points[0]).toEqual({ x: 1200, y: 800 })
  })

  it('returns a minimal text edit targeting only the "at:" value range', () => {
    const ctx = buildContext(SOURCE)
    const command = new MoveElementCommand('sofa1', { x: 1200, y: 800 })
    const edits = command.do(ctx)
    expect(edits).toHaveLength(1)
    expect(edits[0]!.insert).toBe('1200, 800')
    expect(SOURCE.slice(edits[0]!.from, edits[0]!.to)).toBe('500, 300')
  })

  it('undo restores the original position and returns the original text', () => {
    const ctx = buildContext(SOURCE)
    const command = new MoveElementCommand('sofa1', { x: 1200, y: 800 })
    command.do(ctx)
    const undoEdits = command.undo(ctx)
    expect(findSofa(ctx).at).toEqual({ x: 500, y: 300 })
    expect(undoEdits[0]!.insert).toBe('500, 300')
  })

  it('applying the returned edit to the source text reparses to the same position', () => {
    const ctx = buildContext(SOURCE)
    const command = new MoveElementCommand('sofa1', { x: 1200, y: 800 })
    const [edit] = command.do(ctx)
    const patchedSource =
      SOURCE.slice(0, edit!.from) + edit!.insert + SOURCE.slice(edit!.to)

    const reparsedCtx = buildContext(patchedSource)
    expect(findSofa(reparsedCtx).at).toEqual({ x: 1200, y: 800 })
  })

  it('is a no-op when the target entity does not exist', () => {
    const ctx = buildContext(SOURCE)
    const command = new MoveElementCommand('does-not-exist', { x: 1, y: 1 })
    expect(command.do(ctx)).toEqual([])
  })
})
