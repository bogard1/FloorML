import { rotateRectToPolygon } from '@geometry/primitives'
import type { Furniture, Project, Room } from '../domain/model'
import type { Command, CommandContext, TextEdit } from './command'
import { findMemberProperty } from './cst-utils'
import { deriveChildIndent } from './insert-utils'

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

/** Mutates `furniture.rotation` and recomputes its `obb`, which is derived and
 * would otherwise go stale (see domain/model.ts). */
function applyRotation(room: Room, furniture: Furniture, rotation: number): void {
  furniture.rotation = rotation
  const absoluteRect = {
    x: room.at.x + furniture.at.x,
    y: room.at.y + furniture.at.y,
    width: furniture.size.width,
    height: furniture.size.height,
  }
  furniture.obb = rotateRectToPolygon(absoluteRect, rotation)
}

function formatAngle(degrees: number): string {
  return `${degrees}deg`
}

/**
 * Rotates a furniture/closet in place (its center stays fixed). Patches an
 * existing `rotation:` property if there is one; otherwise inserts a new one —
 * `rotation` is optional in the DSL (defaults to 0), so a furniture rotated
 * for the first time may not have the property at all yet.
 */
export class RotateElementCommand implements Command {
  readonly description = 'Rotate element'
  private readonly entityId: string
  private readonly targetRotation: number
  private originalRotation: number | undefined

  constructor(entityId: string, targetRotation: number) {
    this.entityId = entityId
    this.targetRotation = targetRotation
  }

  do(ctx: CommandContext): TextEdit[] {
    const found = findFurniture(ctx.project, this.entityId)
    if (!found) return []
    this.originalRotation = found.furniture.rotation
    applyRotation(found.room, found.furniture, this.targetRotation)
    return this.buildEdits(ctx, this.targetRotation)
  }

  undo(ctx: CommandContext): TextEdit[] {
    if (this.originalRotation === undefined) return []
    const found = findFurniture(ctx.project, this.entityId)
    if (!found) return []
    const to = this.originalRotation
    applyRotation(found.room, found.furniture, to)
    return this.buildEdits(ctx, to)
  }

  private buildEdits(ctx: CommandContext, rotation: number): TextEdit[] {
    const decl = ctx.cstIndex.get(this.entityId)
    if (!decl) return []

    const rotationProp = findMemberProperty(decl, 'rotation')
    if (rotationProp) {
      return [
        {
          from: rotationProp.value.range.start.index,
          to: rotationProp.value.range.end.index,
          insert: formatAngle(rotation),
        },
      ]
    }

    const childIndent = deriveChildIndent(decl)
    const last = decl.members[decl.members.length - 1]
    const from = last ? last.range.end.index : decl.openBrace.range.end.index
    return [
      { from, to: from, insert: `\n${childIndent}rotation: ${formatAngle(rotation)}` },
    ]
  }
}
