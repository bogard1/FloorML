import type { JSX, MouseEvent as ReactMouseEvent } from 'react'
import type { Point } from '../geometry/primitives'

export interface RotateHandleProps {
  /** Where the handle's connecting line starts — the rotated top-edge midpoint. */
  attachPoint: Point
  /** Where the draggable circle itself is drawn — `attachPoint` pushed further
   * outward along the same (already-rotated) direction. */
  handlePoint: Point
  onMouseDown: (event: ReactMouseEvent<SVGCircleElement>) => void
}

const HANDLE_RADIUS_MM = 70

/** Draggable handle shown above a selected furniture's OBB, used to rotate it. */
export function RotateHandle({
  attachPoint,
  handlePoint,
  onMouseDown,
}: RotateHandleProps): JSX.Element {
  return (
    <g data-export-exclude="true">
      <line
        x1={attachPoint.x}
        y1={attachPoint.y}
        x2={handlePoint.x}
        y2={handlePoint.y}
        stroke="var(--floorplan-selection)"
        strokeWidth={20}
      />
      <circle
        cx={handlePoint.x}
        cy={handlePoint.y}
        r={HANDLE_RADIUS_MM}
        fill="var(--floorplan-selection)"
        stroke="var(--floorplan-bg)"
        strokeWidth={20}
        style={{ cursor: 'grab' }}
        onMouseDown={onMouseDown}
      />
    </g>
  )
}
