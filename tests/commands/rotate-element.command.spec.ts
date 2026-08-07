import { describe, expect, it } from 'vitest'
import { parse } from '@dsl/parser/parser'
import { cstToAst } from '@dsl/ast/cst-to-ast'
import { astToDomain } from '@domain/ast-to-domain'
import { buildCstIndex } from '@commands/cst-utils'
import { RotateElementCommand } from '@commands/rotate-element.command'
import type { CommandContext } from '@commands/command'

const SOURCE = `project "P" {\n  room living {\n    at: 0, 0\n    size: 5000 x 4000\n    furniture sofa1 {\n      at: 500, 300\n      size: 2000 x 900\n      rotation: 0deg\n    }\n    furniture table1 {\n      at: 2800, 1500\n      size: 1200 x 800\n    }\n  }\n}\n`

function buildContext(source: string): CommandContext {
  const { cst } = parse(source)
  const { ast } = cstToAst(cst)
  const project = astToDomain(ast)
  return { project, cst, sourceText: source, cstIndex: buildCstIndex(cst) }
}

function findFurniture(ctx: CommandContext, id: string) {
  return ctx.project.rooms[0]!.furniture.find((f) => f.id === id)!
}

describe('RotateElementCommand', () => {
  it('mutates rotation in the domain model on do()', () => {
    const ctx = buildContext(SOURCE)
    const command = new RotateElementCommand('sofa1', 90)
    command.do(ctx)
    expect(findFurniture(ctx, 'sofa1').rotation).toBe(90)
  })

  it("recomputes the OBB to match the new rotation, pivoting on the shape's own center", () => {
    const ctx = buildContext(SOURCE)
    const command = new RotateElementCommand('sofa1', 90)
    command.do(ctx)
    const sofa = findFurniture(ctx, 'sofa1')
    // A 2000x900 rect rotated 90deg around its own center becomes 900x2000.
    const xs = sofa.obb.points.map((p) => p.x)
    const ys = sofa.obb.points.map((p) => p.y)
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(900)
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(2000)
  })

  it('patches the existing "rotation:" property when there is one', () => {
    const ctx = buildContext(SOURCE)
    const command = new RotateElementCommand('sofa1', 90)
    const edits = command.do(ctx)
    expect(edits).toHaveLength(1)
    expect(SOURCE.slice(edits[0]!.from, edits[0]!.to)).toBe('0deg')
    expect(edits[0]!.insert).toBe('90deg')
  })

  it('inserts a new "rotation:" property when the furniture has none yet', () => {
    const ctx = buildContext(SOURCE)
    const command = new RotateElementCommand('table1', 45)
    const edits = command.do(ctx)
    expect(edits).toHaveLength(1)
    expect(edits[0]!.insert).toContain('rotation: 45deg')

    let patched = SOURCE
    for (const edit of [...edits].sort((a, b) => b.from - a.from)) {
      patched = patched.slice(0, edit.from) + edit.insert + patched.slice(edit.to)
    }
    const { diagnostics } = parse(patched)
    expect(diagnostics).toEqual([])
    const reparsedCtx = buildContext(patched)
    expect(findFurniture(reparsedCtx, 'table1').rotation).toBe(45)
  })

  it('undo restores the original rotation and returns the original text', () => {
    const ctx = buildContext(SOURCE)
    const command = new RotateElementCommand('sofa1', 90)
    command.do(ctx)
    const undoEdits = command.undo(ctx)
    expect(findFurniture(ctx, 'sofa1').rotation).toBe(0)
    expect(undoEdits.find((e) => e.insert === '0deg')).toBeDefined()
  })

  it('applying the returned edits reparses to the same rotation', () => {
    const ctx = buildContext(SOURCE)
    const command = new RotateElementCommand('sofa1', 90)
    const edits = command.do(ctx)

    let patched = SOURCE
    for (const edit of [...edits].sort((a, b) => b.from - a.from)) {
      patched = patched.slice(0, edit.from) + edit.insert + patched.slice(edit.to)
    }
    const reparsedCtx = buildContext(patched)
    expect(findFurniture(reparsedCtx, 'sofa1').rotation).toBe(90)
  })

  it('is a no-op when the target entity does not exist', () => {
    const ctx = buildContext(SOURCE)
    const command = new RotateElementCommand('does-not-exist', 90)
    expect(command.do(ctx)).toEqual([])
  })
})
