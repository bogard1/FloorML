import type { JSX } from 'react'
import type { Door, Room, WallSide } from '../domain/model'
import { projectOpeningOnWall } from '../geometry/opening-projection'
import { useOpeningDrag } from './drag-handlers'

export interface DoorShapeProps {
  room: Room
  door: Door
}

/** Direction pointing from the wall into the room, used to draw the door leaf. */
const INWARD_NORMALS: Record<WallSide, { x: number; y: number }> = {
  north: { x: 0, y: 1 },
  south: { x: 0, y: -1 },
  east: { x: -1, y: 0 },
  west: { x: 1, y: 0 },
}

export function DoorShape({ room, door }: DoorShapeProps): JSX.Element | null {
  const { live, onMouseDown } = useOpeningDrag(
    door.id,
    room,
    door.width,
    door.wallSide,
    door.offset,
  )
  const wallSide = live?.wallSide ?? door.wallSide
  const offset = live?.offset ?? door.offset
  const wall = room.walls.find((w) => w.side === wallSide)
  if (!wall) return null

  const opening = projectOpeningOnWall(wall, offset, door.width)
  const normal = INWARD_NORMALS[wallSide]
  const hinge = opening.start
  const leafTip = {
    x: hinge.x + normal.x * door.width,
    y: hinge.y + normal.y * door.width,
  }
  const isDragging = live !== undefined

  return (
    <g
      data-entity-id={door.id}
      onMouseDown={onMouseDown}
      style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
    >
      {/* Wider invisible line to make the door easier to grab */}
      <line
        x1={opening.start.x}
        y1={opening.start.y}
        x2={opening.end.x}
        y2={opening.end.y}
        stroke="transparent"
        strokeWidth={Math.max(wall.thickness, 300)}
      />
      {/* Gap in the wall where the door sits */}
      <line
        x1={opening.start.x}
        y1={opening.start.y}
        x2={opening.end.x}
        y2={opening.end.y}
        stroke="var(--floorplan-bg)"
        strokeWidth={wall.thickness + 20}
      />
      {/* Door leaf, hinged at the opening's start */}
      <line
        x1={hinge.x}
        y1={hinge.y}
        x2={leafTip.x}
        y2={leafTip.y}
        stroke="var(--floorplan-wall)"
        strokeWidth={40}
      />
      {/* Swing arc from the leaf tip to the opening's far edge */}
      <path
        d={`M ${leafTip.x} ${leafTip.y} A ${door.width} ${door.width} 0 0 1 ${opening.end.x} ${opening.end.y}`}
        fill="none"
        stroke="var(--floorplan-wall)"
        strokeWidth={16}
        strokeDasharray="60 40"
      />
    </g>
  )
}
