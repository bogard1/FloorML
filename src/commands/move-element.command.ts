import type { Point } from '@geometry/primitives'
import { rotateRectToPolygon } from '@geometry/primitives'
import type { Furniture, Project, Room } from '../domain/model'
import type { Command, CommandContext, TextEdit } from './command'
import { findMemberProperty } from './cst-utils'

interface FoundFurniture {
  room: Room
  furniture: Furniture
}

function findFurniture(project: Project, id: string): FoundFurniture | undefined {
  for (const room of project.rooms) {
    const furniture = [...room.furniture, ...room.closets].find((f) => f.id === id)
    if (furniture) return { room, furniture }
  }
  return undefined
}

/** Mutates `furniture.at` and recomputes its `obb`, which is derived and would
 * otherwise go stale (see domain/model.ts). */
function applyMove(room: Room, furniture: Furniture, at: Point): void {
  furniture.at = at
  const absoluteRect = {
    x: room.at.x + at.x,
    y: room.at.y + at.y,
    width: furniture.size.width,
    height: furniture.size.height,
  }
  furniture.obb = rotateRectToPolygon(absoluteRect, furniture.rotation)
}

function formatCoordinate(at: Point): string {
  return `${at.x}, ${at.y}`
}

/** Moves a furniture/closet to a new local (room-relative) position, patching
 * only the `at:` property's value range in the source text. */
export class MoveElementCommand implements Command {
  readonly description = 'Mover elemento'
  private readonly entityId: string
  private readonly targetAt: Point
  private originalAt: Point | undefined

  constructor(entityId: string, targetAt: Point) {
    this.entityId = entityId
    this.targetAt = targetAt
  }

  do(ctx: CommandContext): TextEdit[] {
    const found = findFurniture(ctx.project, this.entityId)
    if (!found) return []
    this.originalAt = { ...found.furniture.at }
    applyMove(found.room, found.furniture, this.targetAt)
    return this.buildEdits(ctx, this.targetAt)
  }

  undo(ctx: CommandContext): TextEdit[] {
    if (!this.originalAt) return []
    const found = findFurniture(ctx.project, this.entityId)
    if (!found) return []
    applyMove(found.room, found.furniture, this.originalAt)
    return this.buildEdits(ctx, this.originalAt)
  }

  private buildEdits(ctx: CommandContext, at: Point): TextEdit[] {
    const decl = ctx.cstIndex.get(this.entityId)
    const atProp = decl && findMemberProperty(decl, 'at')
    if (!atProp) return []
    return [
      {
        from: atProp.value.range.start.index,
        to: atProp.value.range.end.index,
        insert: formatCoordinate(at),
      },
    ]
  }
}
