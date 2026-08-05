import type { Door, Project } from '../domain/model'
import type { Command, CommandContext, TextEdit } from './command'
import { buildInsertionEdit, generateUniqueId } from './insert-utils'

const DEFAULT_WIDTH_MM = 900

function findRoom(project: Project, roomId: string) {
  return project.rooms.find((r) => r.id === roomId)
}

/**
 * Adds a new door to a room with sensible defaults, inserting a well-formatted
 * block right before the room's closing brace. Unlike the move/resize
 * commands, there is no existing CST node to patch, so `do()` builds one from
 * scratch; `undo()` deletes exactly the range it inserted (captured at `do()`
 * time), rather than re-locating the new declaration through the CST — simpler
 * and doesn't depend on a reparse having already re-indexed it.
 */
export class AddDoorCommand implements Command {
  readonly description = 'Agregar puerta'
  private readonly roomId: string
  private newId: string | undefined
  private inserted: { from: number; length: number } | undefined

  constructor(roomId: string) {
    this.roomId = roomId
  }

  /** The new door's id, available once `do()` has run at least once. */
  get createdId(): string | undefined {
    return this.newId
  }

  do(ctx: CommandContext): TextEdit[] {
    const room = findRoom(ctx.project, this.roomId)
    if (!room) return []
    const decl = ctx.cstIndex.get(this.roomId)
    if (!decl) return []

    const id = this.newId ?? generateUniqueId(ctx.project, 'door')
    this.newId = id

    const door: Door = {
      id,
      kind: 'door',
      roomId: room.id,
      wallSide: 'south',
      offset: 0,
      width: DEFAULT_WIDTH_MM,
      height: undefined,
      swing: 'in-left',
    }
    room.doors.push(door)

    const edit = buildInsertionEdit(decl, 'door', id, [
      'wall: south',
      'offset: 0',
      `width: ${DEFAULT_WIDTH_MM}mm`,
      'swing: in-left',
    ])
    this.inserted = { from: edit.from, length: edit.insert.length }
    return [edit]
  }

  undo(ctx: CommandContext): TextEdit[] {
    if (!this.newId || !this.inserted) return []
    const room = findRoom(ctx.project, this.roomId)
    if (room) room.doors = room.doors.filter((d) => d.id !== this.newId)
    const { from, length } = this.inserted
    return [{ from, to: from + length, insert: '' }]
  }
}
