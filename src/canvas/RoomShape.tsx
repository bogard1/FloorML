import type { JSX } from 'react'
import { polygonContains } from '../geometry/collision'
import type { Room } from '../domain/model'
import { DoorShape } from './DoorShape'
import { WindowShape } from './WindowShape'
import { FurnitureShape } from './FurnitureShape'

export interface RoomShapeProps {
  room: Room
}

const LABEL_MARGIN_MM = 150

export function RoomShape({ room }: RoomShapeProps): JSX.Element {
  return (
    <g data-entity-id={room.id}>
      <rect
        x={room.at.x}
        y={room.at.y}
        width={room.size.width}
        height={room.size.height}
        fill="var(--floorplan-floor)"
      />

      {room.walls.map((wall) => (
        <line
          key={wall.id}
          x1={wall.segment.start.x}
          y1={wall.segment.start.y}
          x2={wall.segment.end.x}
          y2={wall.segment.end.y}
          stroke="var(--floorplan-wall)"
          strokeWidth={wall.thickness}
          strokeLinecap="square"
        />
      ))}

      {room.doors.map((door) => (
        <DoorShape key={door.id} room={room} door={door} />
      ))}
      {room.windows.map((window) => (
        <WindowShape key={window.id} room={room} window={window} />
      ))}

      {room.label && (
        <text
          x={room.at.x + LABEL_MARGIN_MM}
          y={room.at.y + LABEL_MARGIN_MM + 180}
          fill="var(--floorplan-label)"
          fontSize={220}
        >
          {room.label}
        </text>
      )}

      {[...room.furniture, ...room.closets].map((furniture) => (
        <FurnitureShape
          key={furniture.id}
          furniture={furniture}
          roomAt={room.at}
          outOfBounds={!polygonContains(room.outline, furniture.obb)}
        />
      ))}
    </g>
  )
}
