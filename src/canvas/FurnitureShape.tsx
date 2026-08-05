import type { JSX } from 'react'
import type { Point, Rect } from '../geometry/primitives'
import { rotateRectToPolygon } from '../geometry/primitives'
import type { Furniture } from '../domain/model'
import { useProjectStore } from '../store/project-store'
import { useFurnitureDrag, useFurnitureResize } from './drag-handlers'
import { ResizeHandles } from './ResizeHandles'

export interface FurnitureShapeProps {
  furniture: Furniture
  roomAt: Point
  outOfBounds?: boolean
}

function centroid(points: Point[]): Point {
  const sum = points.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), {
    x: 0,
    y: 0,
  })
  return { x: sum.x / points.length, y: sum.y / points.length }
}

/** Renders the already-rotated OBB polygon directly — no separate SVG rotate
 * transform, so there is a single source of truth for the shape's geometry.
 * While being dragged or resized, a locally computed live rect (from
 * drag-handlers) overrides the committed one for a smooth preview. */
export function FurnitureShape({
  furniture,
  roomAt,
  outOfBounds,
}: FurnitureShapeProps): JSX.Element {
  const isSelected = useProjectStore((s) => s.selectedId === furniture.id)
  const { liveAt, onMouseDown } = useFurnitureDrag(furniture.id, furniture.at)
  const { liveRect, onMouseDown: onResizeMouseDown } = useFurnitureResize(
    furniture.id,
    roomAt,
    furniture.at,
    furniture.size,
    furniture.rotation,
  )
  const isDragging = liveAt !== undefined
  const isResizing = liveRect !== undefined

  const liveDisplayRect: Rect | undefined =
    liveRect ??
    (liveAt
      ? {
          x: roomAt.x + liveAt.x,
          y: roomAt.y + liveAt.y,
          width: furniture.size.width,
          height: furniture.size.height,
        }
      : undefined)
  const obb = liveDisplayRect
    ? rotateRectToPolygon(liveDisplayRect, furniture.rotation)
    : furniture.obb

  const points = obb.points.map((p) => `${p.x},${p.y}`).join(' ')
  const center = centroid(obb.points)
  const label = furniture.label ?? furniture.type ?? furniture.id

  return (
    <g
      data-entity-id={furniture.id}
      onMouseDown={onMouseDown}
      style={{ cursor: isDragging || isResizing ? 'grabbing' : 'grab' }}
    >
      <polygon
        points={points}
        fill="var(--floorplan-furniture-fill)"
        stroke={
          outOfBounds
            ? 'var(--floorplan-furniture-warning)'
            : 'var(--floorplan-furniture-stroke)'
        }
        strokeWidth={isDragging || isResizing ? 40 : 20}
        opacity={isDragging || isResizing ? 0.85 : 1}
      />
      <text
        x={center.x}
        y={center.y}
        fill="var(--floorplan-label)"
        fontSize={160}
        textAnchor="middle"
        dominantBaseline="middle"
      >
        {label}
      </text>
      {isSelected && (
        <ResizeHandles
          corners={obb.points as [Point, Point, Point, Point]}
          onMouseDown={onResizeMouseDown}
        />
      )}
    </g>
  )
}
