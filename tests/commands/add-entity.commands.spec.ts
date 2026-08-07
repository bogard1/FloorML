import { describe, expect, it } from 'vitest'
import { parse } from '@dsl/parser/parser'
import { cstToAst } from '@dsl/ast/cst-to-ast'
import { astToDomain } from '@domain/ast-to-domain'
import { buildCstIndex } from '@commands/cst-utils'
import { AddDoorCommand } from '@commands/add-door.command'
import { AddWindowCommand } from '@commands/add-window.command'
import { AddFurnitureCommand } from '@commands/add-furniture.command'
import type { CommandContext } from '@commands/command'

const SOURCE = `project "P" {\n  room living {\n    at: 0, 0\n    size: 5000 x 4000\n    door mainDoor {\n      wall: south\n      offset: 1200mm\n      width: 900mm\n    }\n  }\n}\n`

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

describe('AddDoorCommand', () => {
  it('adds a door to the domain model with a fresh id', () => {
    const ctx = buildContext(SOURCE)
    const command = new AddDoorCommand('living')
    command.do(ctx)
    expect(ctx.project.rooms[0]!.doors).toHaveLength(2)
    expect(command.createdId).toBe('door1')
  })

  it('produces text that reparses to a domain model with the new door', () => {
    const ctx = buildContext(SOURCE)
    const command = new AddDoorCommand('living')
    const edits = command.do(ctx)
    const patched = applyEdits(SOURCE, edits)

    const { diagnostics } = parse(patched)
    expect(diagnostics).toEqual([])
    const reparsedCtx = buildContext(patched)
    expect(reparsedCtx.project.rooms[0]!.doors.map((d) => d.id)).toEqual([
      'mainDoor',
      'door1',
    ])
  })

  it('preserves the existing door and formatting untouched', () => {
    const ctx = buildContext(SOURCE)
    const command = new AddDoorCommand('living')
    const edits = command.do(ctx)
    const patched = applyEdits(SOURCE, edits)
    expect(patched).toContain(
      'door mainDoor {\n      wall: south\n      offset: 1200mm\n      width: 900mm\n    }',
    )
  })

  it('undo removes the door and its inserted text', () => {
    const ctx = buildContext(SOURCE)
    const command = new AddDoorCommand('living')
    const edits = command.do(ctx)
    const patched = applyEdits(SOURCE, edits)

    const undoEdits = command.undo(ctx)
    expect(ctx.project.rooms[0]!.doors).toHaveLength(1)
    const restored = applyEdits(patched, undoEdits)
    expect(restored).toBe(SOURCE)
  })

  it('is a no-op when the target room does not exist', () => {
    const ctx = buildContext(SOURCE)
    const command = new AddDoorCommand('does-not-exist')
    expect(command.do(ctx)).toEqual([])
    expect(command.createdId).toBeUndefined()
  })

  it('redo reuses the same id rather than generating a new one', () => {
    const ctx = buildContext(SOURCE)
    const command = new AddDoorCommand('living')
    command.do(ctx)
    const firstId = command.createdId
    command.undo(ctx)
    command.do(ctx)
    expect(command.createdId).toBe(firstId)
  })
})

describe('AddWindowCommand', () => {
  it('adds a window with sensible defaults that satisfy required properties', () => {
    const ctx = buildContext(SOURCE)
    const command = new AddWindowCommand('living')
    const edits = command.do(ctx)
    const patched = applyEdits(SOURCE, edits)

    const { diagnostics } = parse(patched)
    expect(diagnostics).toEqual([])
    const reparsedCtx = buildContext(patched)
    const window = reparsedCtx.project.rooms[0]!.windows[0]!
    expect(window).toMatchObject({ wallSide: 'north', offset: 0, width: 1200 })
  })

  it('undo removes the window and its inserted text', () => {
    const ctx = buildContext(SOURCE)
    const command = new AddWindowCommand('living')
    const edits = command.do(ctx)
    const patched = applyEdits(SOURCE, edits)
    const undoEdits = command.undo(ctx)
    expect(ctx.project.rooms[0]!.windows).toHaveLength(0)
    expect(applyEdits(patched, undoEdits)).toBe(SOURCE)
  })
})

describe('AddFurnitureCommand', () => {
  it('adds a furniture item with a valid obb', () => {
    const ctx = buildContext(SOURCE)
    const command = new AddFurnitureCommand('living')
    command.do(ctx)
    const furniture = ctx.project.rooms[0]!.furniture[0]!
    expect(furniture.size).toEqual({ width: 500, height: 500 })
    expect(furniture.obb.points).toHaveLength(4)
  })

  it('staggers successive additions so they do not stack exactly', () => {
    const ctx = buildContext(SOURCE)
    new AddFurnitureCommand('living').do(ctx)
    const second = new AddFurnitureCommand('living')
    second.do(ctx)
    const [first, next] = ctx.project.rooms[0]!.furniture
    expect(next!.at).not.toEqual(first!.at)
  })

  it('produces text that reparses to a domain model matching the mutated one', () => {
    const ctx = buildContext(SOURCE)
    const command = new AddFurnitureCommand('living')
    const edits = command.do(ctx)
    const patched = applyEdits(SOURCE, edits)

    const { diagnostics } = parse(patched)
    expect(diagnostics).toEqual([])
    const reparsedCtx = buildContext(patched)
    const reparsedFurniture = reparsedCtx.project.rooms[0]!.furniture[0]!
    expect(reparsedFurniture.at).toEqual(ctx.project.rooms[0]!.furniture[0]!.at)
  })

  it('undo removes the furniture and its inserted text', () => {
    const ctx = buildContext(SOURCE)
    const command = new AddFurnitureCommand('living')
    const edits = command.do(ctx)
    const patched = applyEdits(SOURCE, edits)
    const undoEdits = command.undo(ctx)
    expect(ctx.project.rooms[0]!.furniture).toHaveLength(0)
    expect(applyEdits(patched, undoEdits)).toBe(SOURCE)
  })
})
