import type { Rect, Segment } from '@geometry/primitives'
import { rectToPolygon, rotateRectToPolygon } from '@geometry/primitives'
import type { FurnitureAst, OpeningAst, ProjectAst, RoomAst } from '../dsl/ast/ast-types'
import type {
  Door,
  Furniture,
  Project,
  Room,
  SwingType,
  Wall,
  WallSide,
  Window,
} from './model'

export function astToDomain(ast: ProjectAst): Project {
  return {
    name: ast.name,
    units: ast.units,
    wallThickness: ast.wallThickness,
    rooms: ast.rooms.map(buildRoom),
  }
}

function buildRoom(room: RoomAst): Room {
  const rect: Rect = {
    x: room.at.x,
    y: room.at.y,
    width: room.size.width,
    height: room.size.height,
  }

  return {
    id: room.id,
    at: room.at,
    size: room.size,
    label: room.label,
    wallThickness: room.wallThickness,
    doors: room.doors.map((d) => buildOpening(room.id, d) as Door),
    windows: room.windows.map((w) => buildOpening(room.id, w) as Window),
    furniture: room.furniture.map((f) => buildFurniture(room.id, room.at, f)),
    closets: room.closets.map((f) => buildFurniture(room.id, room.at, f)),
    outline: rectToPolygon(rect),
    walls: deriveWalls(room.id, rect, room.wallThickness),
  }
}

/** Wall "start" is the corner nearest the room's origin — offsets are measured from there. */
function deriveWalls(roomId: string, rect: Rect, thickness: number): Wall[] {
  const topLeft = { x: rect.x, y: rect.y }
  const topRight = { x: rect.x + rect.width, y: rect.y }
  const bottomLeft = { x: rect.x, y: rect.y + rect.height }
  const bottomRight = { x: rect.x + rect.width, y: rect.y + rect.height }

  const sides: [WallSide, Segment][] = [
    ['north', { start: topLeft, end: topRight }],
    ['south', { start: bottomLeft, end: bottomRight }],
    ['west', { start: topLeft, end: bottomLeft }],
    ['east', { start: topRight, end: bottomRight }],
  ]

  return sides.map(([side, segment]) => ({
    id: `${roomId}#wall-${side}`,
    roomId,
    side,
    segment,
    thickness,
  }))
}

function buildOpening(roomId: string, opening: OpeningAst): Door | Window {
  const wallSide = opening.wall as WallSide
  if (opening.kind === 'door') {
    return {
      id: opening.id,
      kind: 'door',
      roomId,
      wallSide,
      offset: opening.offset,
      width: opening.width,
      height: opening.height,
      swing: opening.swing as SwingType | undefined,
    }
  }
  return {
    id: opening.id,
    kind: 'window',
    roomId,
    wallSide,
    offset: opening.offset,
    width: opening.width,
    height: opening.height,
    sill: opening.sill,
  }
}

function buildFurniture(
  roomId: string,
  roomAt: { x: number; y: number },
  furniture: FurnitureAst,
): Furniture {
  const absoluteRect: Rect = {
    x: roomAt.x + furniture.at.x,
    y: roomAt.y + furniture.at.y,
    width: furniture.size.width,
    height: furniture.size.height,
  }
  return {
    id: furniture.id,
    kind: furniture.kind,
    roomId,
    type: furniture.type,
    at: furniture.at,
    size: furniture.size,
    rotation: furniture.rotation,
    label: furniture.label,
    obb: rotateRectToPolygon(absoluteRect, furniture.rotation),
  }
}
