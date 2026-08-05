import { rotateRectToPolygon } from '@geometry/primitives'
import type { Furniture, Project } from '../domain/model'
import type { Command, CommandContext, TextEdit } from './command'
import { buildInsertionEdit, generateUniqueId } from './insert-utils'

const DEFAULT_SIZE_MM = 500
const BASE_OFFSET_MM = 200
const STAGGER_MM = 50

function findRoom(project: Project, roomId: string) {
  return project.rooms.find((r) => r.id === roomId)
}

/** Adds a new custom furniture item to a room with sensible defaults. See
 * AddDoorCommand's doc comment for the insert/undo strategy — identical,
 * mirrored here for furniture. Successive additions are staggered slightly
 * so they don't land exactly on top of each other. */
export class AddFurnitureCommand implements Command {
  readonly description = 'Agregar mueble'
  private readonly roomId: string
  private newId: string | undefined
  private inserted: { from: number; length: number } | undefined

  constructor(roomId: string) {
    this.roomId = roomId
  }

  /** The new furniture's id, available once `do()` has run at least once. */
  get createdId(): string | undefined {
    return this.newId
  }

  do(ctx: CommandContext): TextEdit[] {
    const room = findRoom(ctx.project, this.roomId)
    if (!room) return []
    const decl = ctx.cstIndex.get(this.roomId)
    if (!decl) return []

    const id = this.newId ?? generateUniqueId(ctx.project, 'furniture')
    this.newId = id

    const existingCount = room.furniture.length + room.closets.length
    const offset = BASE_OFFSET_MM + existingCount * STAGGER_MM
    const at = { x: offset, y: offset }
    const size = { width: DEFAULT_SIZE_MM, height: DEFAULT_SIZE_MM }

    const furniture: Furniture = {
      id,
      kind: 'furniture',
      roomId: room.id,
      type: 'custom',
      at,
      size,
      rotation: 0,
      label: undefined,
      obb: rotateRectToPolygon(
        {
          x: room.at.x + at.x,
          y: room.at.y + at.y,
          width: size.width,
          height: size.height,
        },
        0,
      ),
    }
    room.furniture.push(furniture)

    const edit = buildInsertionEdit(decl, 'furniture', id, [
      'type: custom',
      `at: ${at.x}, ${at.y}`,
      `size: ${size.width} x ${size.height}`,
      'rotation: 0deg',
    ])
    this.inserted = { from: edit.from, length: edit.insert.length }
    return [edit]
  }

  undo(ctx: CommandContext): TextEdit[] {
    if (!this.newId || !this.inserted) return []
    const room = findRoom(ctx.project, this.roomId)
    if (room) room.furniture = room.furniture.filter((f) => f.id !== this.newId)
    const { from, length } = this.inserted
    return [{ from, to: from + length, insert: '' }]
  }
}
