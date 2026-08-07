import type { JSX } from 'react'
import type { Rect, Segment } from '../geometry/primitives'
import { polygonBoundingBox } from '../geometry/primitives'
import { projectOpeningOnWall } from '../geometry/opening-projection'
import type { Project } from '../domain/model'

export interface SelectionOverlayProps {
  project: Project
  selectedId: string | undefined
}

const MARGIN_MM = 60

function segmentBoundingRect(segment: Segment, padding: number): Rect {
  const minX = Math.min(segment.start.x, segment.end.x) - padding
  const minY = Math.min(segment.start.y, segment.end.y) - padding
  const maxX = Math.max(segment.start.x, segment.end.x) + padding
  const maxY = Math.max(segment.start.y, segment.end.y) + padding
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

function findSelectedBounds(project: Project, id: string): Rect | undefined {
  for (const room of project.rooms) {
    if (room.id === id) return polygonBoundingBox(room.outline)

    for (const furniture of [...room.furniture, ...room.closets]) {
      if (furniture.id === id) return polygonBoundingBox(furniture.obb)
    }

    for (const opening of [...room.doors, ...room.windows]) {
      if (opening.id !== id) continue
      const wall = room.walls.find((w) => w.side === opening.wallSide)
      if (!wall) return undefined
      const span = projectOpeningOnWall(wall, opening.offset, opening.width)
      return segmentBoundingRect(span, wall.thickness / 2)
    }
  }
  return undefined
}

/** A dashed highlight drawn on top of everything else, around whichever shape is selected. */
export function SelectionOverlay({
  project,
  selectedId,
}: SelectionOverlayProps): JSX.Element | null {
  if (!selectedId) return null
  const bounds = findSelectedBounds(project, selectedId)
  if (!bounds) return null

  return (
    <rect
      data-export-exclude="true"
      x={bounds.x - MARGIN_MM}
      y={bounds.y - MARGIN_MM}
      width={bounds.width + MARGIN_MM * 2}
      height={bounds.height + MARGIN_MM * 2}
      fill="none"
      stroke="var(--floorplan-selection)"
      strokeWidth={30}
      strokeDasharray="80 40"
      pointerEvents="none"
    />
  )
}
