import type { JSX, MouseEvent as ReactMouseEvent } from 'react'
import type { Point } from '../geometry/primitives'
import type { CornerIndex } from './drag-handlers'

export interface ResizeHandlesProps {
  /** OBB corners in `rectCorners()` order: TL, TR, BR, BL. */
  corners: [Point, Point, Point, Point]
  onMouseDown: (
    cornerIndex: CornerIndex,
  ) => (event: ReactMouseEvent<SVGRectElement>) => void
}

const HANDLE_SIZE_MM = 140
const CURSORS: Record<CornerIndex, string> = {
  0: 'nwse-resize',
  1: 'nesw-resize',
  2: 'nwse-resize',
  3: 'nesw-resize',
}

/** Draggable corner handles shown around a selected furniture's OBB. */
export function ResizeHandles({ corners, onMouseDown }: ResizeHandlesProps): JSX.Element {
  return (
    <>
      {corners.map((corner, index) => {
        const cornerIndex = index as CornerIndex
        return (
          <rect
            key={cornerIndex}
            data-export-exclude="true"
            x={corner.x - HANDLE_SIZE_MM / 2}
            y={corner.y - HANDLE_SIZE_MM / 2}
            width={HANDLE_SIZE_MM}
            height={HANDLE_SIZE_MM}
            fill="var(--floorplan-selection)"
            stroke="var(--floorplan-bg)"
            strokeWidth={20}
            style={{ cursor: CURSORS[cornerIndex] }}
            onMouseDown={onMouseDown(cornerIndex)}
          />
        )
      })}
    </>
  )
}
