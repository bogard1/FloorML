import type { JSX } from 'react'
import type { Room, Window } from '../domain/model'
import { projectOpeningOnWall } from '../geometry/opening-projection'
import { useOpeningDrag } from './drag-handlers'

export interface WindowShapeProps {
  room: Room
  window: Window
}

export function WindowShape({ room, window }: WindowShapeProps): JSX.Element | null {
  const { live, onMouseDown } = useOpeningDrag(
    window.id,
    room,
    window.width,
    window.wallSide,
    window.offset,
  )
  const wallSide = live?.wallSide ?? window.wallSide
  const offset = live?.offset ?? window.offset
  const wall = room.walls.find((w) => w.side === wallSide)
  if (!wall) return null

  const opening = projectOpeningOnWall(wall, offset, window.width)
  const isDragging = live !== undefined

  return (
    <g
      data-entity-id={window.id}
      onMouseDown={onMouseDown}
      style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
    >
      {/* Wider invisible line to make the window easier to grab */}
      <line
        x1={opening.start.x}
        y1={opening.start.y}
        x2={opening.end.x}
        y2={opening.end.y}
        stroke="transparent"
        strokeWidth={Math.max(wall.thickness, 300)}
      />
      <line
        x1={opening.start.x}
        y1={opening.start.y}
        x2={opening.end.x}
        y2={opening.end.y}
        stroke="var(--floorplan-window)"
        strokeWidth={wall.thickness}
        strokeLinecap="butt"
        opacity={isDragging ? 0.85 : 1}
      />
    </g>
  )
}
