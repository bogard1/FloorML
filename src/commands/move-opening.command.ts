import type { Opening, Project, Room, WallSide } from '../domain/model'
import type { Command, CommandContext, TextEdit } from './command'
import { findMemberProperty } from './cst-utils'

interface FoundOpening {
  room: Room
  opening: Opening
}

interface OpeningPosition {
  wallSide: WallSide
  offset: number
}

function findOpening(project: Project, id: string): FoundOpening | undefined {
  for (const room of project.rooms) {
    const opening = [...room.doors, ...room.windows].find((o) => o.id === id)
    if (opening) return { room, opening }
  }
  return undefined
}

/** Moves a door/window: changes its `offset:` along a wall and, when it
 * crosses to a different wall, its `wall:` too — patching only those
 * properties' value ranges in the text. */
export class MoveOpeningCommand implements Command {
  readonly description = 'Mover apertura'
  private readonly entityId: string
  private readonly target: OpeningPosition
  private original: OpeningPosition | undefined

  constructor(entityId: string, target: OpeningPosition) {
    this.entityId = entityId
    this.target = target
  }

  do(ctx: CommandContext): TextEdit[] {
    const found = findOpening(ctx.project, this.entityId)
    if (!found) return []
    this.original = { wallSide: found.opening.wallSide, offset: found.opening.offset }
    return this.apply(ctx, found.opening, this.target)
  }

  undo(ctx: CommandContext): TextEdit[] {
    if (!this.original) return []
    const found = findOpening(ctx.project, this.entityId)
    if (!found) return []
    return this.apply(ctx, found.opening, this.original)
  }

  private apply(
    ctx: CommandContext,
    opening: Opening,
    target: OpeningPosition,
  ): TextEdit[] {
    const decl = ctx.cstIndex.get(this.entityId)
    const edits: TextEdit[] = []

    if (decl && opening.wallSide !== target.wallSide) {
      const wallProp = findMemberProperty(decl, 'wall')
      if (wallProp) {
        edits.push({
          from: wallProp.value.range.start.index,
          to: wallProp.value.range.end.index,
          insert: target.wallSide,
        })
      }
    }

    const offsetProp = decl && findMemberProperty(decl, 'offset')
    if (offsetProp) {
      edits.push({
        from: offsetProp.value.range.start.index,
        to: offsetProp.value.range.end.index,
        insert: String(target.offset),
      })
    }

    opening.wallSide = target.wallSide
    opening.offset = target.offset
    return edits
  }
}
