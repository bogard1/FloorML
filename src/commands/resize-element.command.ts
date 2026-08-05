import type { Point, Size } from '@geometry/primitives'
import { rotateRectToPolygon } from '@geometry/primitives'
import type { Furniture, Project, Room } from '../domain/model'
import type { Command, CommandContext, TextEdit } from './command'
import { findMemberProperty } from './cst-utils'

interface FoundFurniture {
  room: Room
  furniture: Furniture
}

interface ResizeTarget {
  at: Point
  size: Size
}

function findFurniture(project: Project, id: string): FoundFurniture | undefined {
  for (const room of project.rooms) {
    const furniture = [...room.furniture, ...room.closets].find((f) => f.id === id)
    if (furniture) return { room, furniture }
  }
  return undefined
}

/** Mutates `furniture.at`/`size` and recomputes its `obb`, which is derived and
 * would otherwise go stale (see domain/model.ts). */
function applyResize(room: Room, furniture: Furniture, target: ResizeTarget): void {
  furniture.at = target.at
  furniture.size = target.size
  const absoluteRect = {
    x: room.at.x + target.at.x,
    y: room.at.y + target.at.y,
    width: target.size.width,
    height: target.size.height,
  }
  furniture.obb = rotateRectToPolygon(absoluteRect, furniture.rotation)
}

function formatSize(size: Size): string {
  return `${size.width} x ${size.height}`
}

function formatCoordinate(at: Point): string {
  return `${at.x}, ${at.y}`
}

/**
 * Resizes a furniture/closet by dragging one of its OBB corners while the
 * opposite corner stays fixed (rotation is left unchanged). Always patches
 * `size:`; `at:` is only patched when the anchor corner isn't the top-left —
 * i.e. only when the furniture's local origin actually moves.
 */
export class ResizeElementCommand implements Command {
  readonly description = 'Redimensionar elemento'
  private readonly entityId: string
  private readonly target: ResizeTarget
  private original: ResizeTarget | undefined

  constructor(entityId: string, target: ResizeTarget) {
    this.entityId = entityId
    this.target = target
  }

  do(ctx: CommandContext): TextEdit[] {
    const found = findFurniture(ctx.project, this.entityId)
    if (!found) return []
    this.original = { at: { ...found.furniture.at }, size: { ...found.furniture.size } }
    applyResize(found.room, found.furniture, this.target)
    return this.buildEdits(ctx, this.original, this.target)
  }

  undo(ctx: CommandContext): TextEdit[] {
    if (!this.original) return []
    const found = findFurniture(ctx.project, this.entityId)
    if (!found) return []
    const from: ResizeTarget = {
      at: { ...found.furniture.at },
      size: { ...found.furniture.size },
    }
    const to = this.original
    applyResize(found.room, found.furniture, to)
    return this.buildEdits(ctx, from, to)
  }

  private buildEdits(
    ctx: CommandContext,
    from: ResizeTarget,
    to: ResizeTarget,
  ): TextEdit[] {
    const decl = ctx.cstIndex.get(this.entityId)
    if (!decl) return []
    const edits: TextEdit[] = []

    const sizeProp = findMemberProperty(decl, 'size')
    if (sizeProp) {
      edits.push({
        from: sizeProp.value.range.start.index,
        to: sizeProp.value.range.end.index,
        insert: formatSize(to.size),
      })
    }

    if (from.at.x !== to.at.x || from.at.y !== to.at.y) {
      const atProp = findMemberProperty(decl, 'at')
      if (atProp) {
        edits.push({
          from: atProp.value.range.start.index,
          to: atProp.value.range.end.index,
          insert: formatCoordinate(to.at),
        })
      }
    }

    return edits
  }
}
