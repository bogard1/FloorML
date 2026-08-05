import type { Project, Window } from '../domain/model'
import type { Command, CommandContext, TextEdit } from './command'
import { buildInsertionEdit, generateUniqueId } from './insert-utils'

const DEFAULT_WIDTH_MM = 1200
const DEFAULT_HEIGHT_MM = 1000
const DEFAULT_SILL_MM = 900

function findRoom(project: Project, roomId: string) {
  return project.rooms.find((r) => r.id === roomId)
}

/** Adds a new window to a room with sensible defaults. See AddDoorCommand's
 * doc comment for the insert/undo strategy — identical, mirrored here for windows. */
export class AddWindowCommand implements Command {
  readonly description = 'Agregar ventana'
  private readonly roomId: string
  private newId: string | undefined
  private inserted: { from: number; length: number } | undefined

  constructor(roomId: string) {
    this.roomId = roomId
  }

  /** The new window's id, available once `do()` has run at least once. */
  get createdId(): string | undefined {
    return this.newId
  }

  do(ctx: CommandContext): TextEdit[] {
    const room = findRoom(ctx.project, this.roomId)
    if (!room) return []
    const decl = ctx.cstIndex.get(this.roomId)
    if (!decl) return []

    const id = this.newId ?? generateUniqueId(ctx.project, 'window')
    this.newId = id

    const window: Window = {
      id,
      kind: 'window',
      roomId: room.id,
      wallSide: 'north',
      offset: 0,
      width: DEFAULT_WIDTH_MM,
      height: DEFAULT_HEIGHT_MM,
      sill: DEFAULT_SILL_MM,
    }
    room.windows.push(window)

    const edit = buildInsertionEdit(decl, 'window', id, [
      'wall: north',
      'offset: 0',
      `width: ${DEFAULT_WIDTH_MM}mm`,
      `height: ${DEFAULT_HEIGHT_MM}mm`,
      `sill: ${DEFAULT_SILL_MM}mm`,
    ])
    this.inserted = { from: edit.from, length: edit.insert.length }
    return [edit]
  }

  undo(ctx: CommandContext): TextEdit[] {
    if (!this.newId || !this.inserted) return []
    const room = findRoom(ctx.project, this.roomId)
    if (room) room.windows = room.windows.filter((w) => w.id !== this.newId)
    const { from, length } = this.inserted
    return [{ from, to: from + length, insert: '' }]
  }
}
