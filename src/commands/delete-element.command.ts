import type { Door, Furniture, Project, Room, Window } from '../domain/model'
import type { Command, CommandContext, TextEdit } from './command'
import { findDeclarationLocation } from './cst-utils'

/** Where an entity lives in the domain model — enough to remove it and, on
 * undo, splice it back into the exact same array slot. */
type DomainLocation =
  | { kind: 'room'; index: number; entity: Room }
  | { kind: 'door'; roomId: string; index: number; entity: Door }
  | { kind: 'window'; roomId: string; index: number; entity: Window }
  | { kind: 'furniture'; roomId: string; index: number; entity: Furniture }
  | { kind: 'closet'; roomId: string; index: number; entity: Furniture }

function locateInDomain(project: Project, id: string): DomainLocation | undefined {
  const roomIndex = project.rooms.findIndex((r) => r.id === id)
  if (roomIndex !== -1) {
    return { kind: 'room', index: roomIndex, entity: project.rooms[roomIndex]! }
  }
  for (const room of project.rooms) {
    const doorIndex = room.doors.findIndex((d) => d.id === id)
    if (doorIndex !== -1) {
      return {
        kind: 'door',
        roomId: room.id,
        index: doorIndex,
        entity: room.doors[doorIndex]!,
      }
    }
    const windowIndex = room.windows.findIndex((w) => w.id === id)
    if (windowIndex !== -1) {
      return {
        kind: 'window',
        roomId: room.id,
        index: windowIndex,
        entity: room.windows[windowIndex]!,
      }
    }
    const furnitureIndex = room.furniture.findIndex((f) => f.id === id)
    if (furnitureIndex !== -1) {
      return {
        kind: 'furniture',
        roomId: room.id,
        index: furnitureIndex,
        entity: room.furniture[furnitureIndex]!,
      }
    }
    const closetIndex = room.closets.findIndex((c) => c.id === id)
    if (closetIndex !== -1) {
      return {
        kind: 'closet',
        roomId: room.id,
        index: closetIndex,
        entity: room.closets[closetIndex]!,
      }
    }
  }
  return undefined
}

function removeFromDomain(project: Project, loc: DomainLocation): void {
  if (loc.kind === 'room') {
    project.rooms.splice(loc.index, 1)
    return
  }
  const room = project.rooms.find((r) => r.id === loc.roomId)
  if (!room) return
  switch (loc.kind) {
    case 'door':
      room.doors.splice(loc.index, 1)
      return
    case 'window':
      room.windows.splice(loc.index, 1)
      return
    case 'furniture':
      room.furniture.splice(loc.index, 1)
      return
    case 'closet':
      room.closets.splice(loc.index, 1)
  }
}

function restoreToDomain(project: Project, loc: DomainLocation): void {
  if (loc.kind === 'room') {
    project.rooms.splice(loc.index, 0, loc.entity)
    return
  }
  const room = project.rooms.find((r) => r.id === loc.roomId)
  if (!room) return
  switch (loc.kind) {
    case 'door':
      room.doors.splice(loc.index, 0, loc.entity)
      return
    case 'window':
      room.windows.splice(loc.index, 0, loc.entity)
      return
    case 'furniture':
      room.furniture.splice(loc.index, 0, loc.entity)
      return
    case 'closet':
      room.closets.splice(loc.index, 0, loc.entity)
  }
}

/**
 * Deletes any addressable entity (room, door, window, furniture, closet) by
 * id: removes it from the domain model and deletes its declaration's whole
 * text range (see findDeclarationLocation for exactly which range). Unlike
 * the move/resize commands, undo can't just re-derive a value from the CST —
 * once deleted there's no CST node left to read — so `do()` captures the
 * exact removed substring and the domain array/index it came from, and
 * `undo()` reinserts both verbatim.
 */
export class DeleteElementCommand implements Command {
  readonly description = 'Delete element'
  private readonly entityId: string
  private deletedText: string | undefined
  private deletedFrom: number | undefined
  private domainLocation: DomainLocation | undefined

  constructor(entityId: string) {
    this.entityId = entityId
  }

  do(ctx: CommandContext): TextEdit[] {
    const domainLocation = locateInDomain(ctx.project, this.entityId)
    const cstLocation = findDeclarationLocation(ctx.cst, this.entityId)
    if (!domainLocation || !cstLocation) return []

    const { container, index, decl } = cstLocation
    const from =
      index === 0
        ? container.openBrace.range.end.index
        : container.members[index - 1]!.range.end.index
    const to = decl.range.end.index

    this.domainLocation = domainLocation
    this.deletedFrom = from
    this.deletedText = ctx.sourceText.slice(from, to)

    removeFromDomain(ctx.project, domainLocation)
    return [{ from, to, insert: '' }]
  }

  undo(ctx: CommandContext): TextEdit[] {
    if (
      !this.domainLocation ||
      this.deletedText === undefined ||
      this.deletedFrom === undefined
    ) {
      return []
    }
    restoreToDomain(ctx.project, this.domainLocation)
    const from = this.deletedFrom
    return [{ from, to: from, insert: this.deletedText }]
  }
}
