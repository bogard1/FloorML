import { describe, expect, it } from 'vitest'
import { parse } from '@dsl/parser/parser'
import { cstToAst } from '@dsl/ast/cst-to-ast'
import { astToDomain } from '@domain/ast-to-domain'
import { buildCstIndex } from '@commands/cst-utils'
import { MoveOpeningCommand } from '@commands/move-opening.command'
import type { CommandContext } from '@commands/command'

const SOURCE = `project "P" {\n  room living {\n    at: 0, 0\n    size: 5000 x 4000\n    door mainDoor {\n      wall: south\n      offset: 1200mm\n      width: 900mm\n      swing: in-left\n    }\n    window win1 {\n      wall: north\n      offset: 800mm\n      width: 1200mm\n    }\n  }\n}\n`

function buildContext(source: string): CommandContext {
  const { cst } = parse(source)
  const { ast } = cstToAst(cst)
  const project = astToDomain(ast)
  return { project, cst, sourceText: source, cstIndex: buildCstIndex(cst) }
}

function findDoor(ctx: CommandContext) {
  return ctx.project.rooms[0]!.doors.find((d) => d.id === 'mainDoor')!
}

function findWindow(ctx: CommandContext) {
  return ctx.project.rooms[0]!.windows.find((w) => w.id === 'win1')!
}

describe('MoveOpeningCommand: same-wall move', () => {
  it('mutates the door offset in the domain model on do()', () => {
    const ctx = buildContext(SOURCE)
    const command = new MoveOpeningCommand('mainDoor', {
      wallSide: 'south',
      offset: 2000,
    })
    command.do(ctx)
    expect(findDoor(ctx).offset).toBe(2000)
    expect(findDoor(ctx).wallSide).toBe('south')
  })

  it('also works for windows, addressed by the same flat id namespace', () => {
    const ctx = buildContext(SOURCE)
    const command = new MoveOpeningCommand('win1', { wallSide: 'north', offset: 1500 })
    command.do(ctx)
    expect(findWindow(ctx).offset).toBe(1500)
  })

  it('returns a single text edit targeting only the "offset:" value range', () => {
    const ctx = buildContext(SOURCE)
    const command = new MoveOpeningCommand('mainDoor', {
      wallSide: 'south',
      offset: 2000,
    })
    const edits = command.do(ctx)
    expect(edits).toHaveLength(1)
    expect(edits[0]!.insert).toBe('2000')
    expect(SOURCE.slice(edits[0]!.from, edits[0]!.to)).toBe('1200mm')
  })

  it('undo restores the original offset and returns the original text', () => {
    const ctx = buildContext(SOURCE)
    const command = new MoveOpeningCommand('mainDoor', {
      wallSide: 'south',
      offset: 2000,
    })
    command.do(ctx)
    const undoEdits = command.undo(ctx)
    expect(findDoor(ctx).offset).toBe(1200)
    expect(undoEdits[0]!.insert).toBe('1200')
  })

  it('applying the returned edit to the source text reparses to the same offset', () => {
    const ctx = buildContext(SOURCE)
    const command = new MoveOpeningCommand('mainDoor', {
      wallSide: 'south',
      offset: 2000,
    })
    const [edit] = command.do(ctx)
    const patchedSource =
      SOURCE.slice(0, edit!.from) + edit!.insert + SOURCE.slice(edit!.to)

    const reparsedCtx = buildContext(patchedSource)
    expect(findDoor(reparsedCtx).offset).toBe(2000)
  })

  it('is a no-op when the target entity does not exist', () => {
    const ctx = buildContext(SOURCE)
    const command = new MoveOpeningCommand('does-not-exist', {
      wallSide: 'south',
      offset: 1000,
    })
    expect(command.do(ctx)).toEqual([])
  })
})

describe('MoveOpeningCommand: moving to a different wall', () => {
  it('mutates both wallSide and offset in the domain model', () => {
    const ctx = buildContext(SOURCE)
    const command = new MoveOpeningCommand('mainDoor', { wallSide: 'east', offset: 500 })
    command.do(ctx)
    expect(findDoor(ctx)).toMatchObject({ wallSide: 'east', offset: 500 })
  })

  it('returns edits for both the "wall:" and "offset:" properties', () => {
    const ctx = buildContext(SOURCE)
    const command = new MoveOpeningCommand('mainDoor', { wallSide: 'east', offset: 500 })
    const edits = command.do(ctx)
    expect(edits).toHaveLength(2)

    const wallEdit = edits.find((e) => SOURCE.slice(e.from, e.to) === 'south')!
    expect(wallEdit.insert).toBe('east')
    const offsetEdit = edits.find((e) => SOURCE.slice(e.from, e.to) === '1200mm')!
    expect(offsetEdit.insert).toBe('500')
  })

  it('applying the edits reparses to a door on the new wall at the new offset', () => {
    const ctx = buildContext(SOURCE)
    const command = new MoveOpeningCommand('mainDoor', { wallSide: 'east', offset: 500 })
    const edits = command.do(ctx)

    // Apply edits back-to-front so earlier offsets stay valid.
    let patched = SOURCE
    for (const edit of [...edits].sort((a, b) => b.from - a.from)) {
      patched = patched.slice(0, edit.from) + edit.insert + patched.slice(edit.to)
    }

    const reparsedCtx = buildContext(patched)
    expect(findDoor(reparsedCtx)).toMatchObject({ wallSide: 'east', offset: 500 })
  })

  it('undo restores both the original wall and offset', () => {
    const ctx = buildContext(SOURCE)
    const command = new MoveOpeningCommand('mainDoor', { wallSide: 'east', offset: 500 })
    command.do(ctx)
    const undoEdits = command.undo(ctx)
    expect(findDoor(ctx)).toMatchObject({ wallSide: 'south', offset: 1200 })
    expect(undoEdits.find((e) => e.insert === 'south')).toBeDefined()
    expect(undoEdits.find((e) => e.insert === '1200')).toBeDefined()
  })

  it('does not emit a "wall:" edit when the wall does not change', () => {
    const ctx = buildContext(SOURCE)
    const command = new MoveOpeningCommand('mainDoor', {
      wallSide: 'south',
      offset: 2000,
    })
    const edits = command.do(ctx)
    expect(edits).toHaveLength(1)
  })
})
