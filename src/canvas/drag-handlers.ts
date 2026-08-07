import { useCallback, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import type {
  ClosestPointResult,
  Point,
  Rect,
  Size,
  Vector,
} from '../geometry/primitives'
import {
  addPoints,
  closestPointOnSegment,
  rectCenter,
  rectCorners,
  rotatePoint,
  rotateRectToPolygon,
  segmentLength,
  subtractPoints,
} from '../geometry/primitives'
import { snapPoint, snapValue } from '../geometry/snapping'
import type { Room, Wall, WallSide } from '../domain/model'
import { MoveElementCommand } from '../commands/move-element.command'
import { MoveOpeningCommand } from '../commands/move-opening.command'
import { ResizeElementCommand } from '../commands/resize-element.command'
import { RotateElementCommand } from '../commands/rotate-element.command'
import { dispatchAndApply } from '../editor/dispatch-command'
import { useProjectStore } from '../store/project-store'

const GRID_SNAP_MM = 50
const MIN_FURNITURE_SIZE_MM = 100
const ROTATION_SNAP_DEG = 15

function clientToPlan(svg: SVGSVGElement, clientX: number, clientY: number): Point {
  const ctm = svg.getScreenCTM()
  if (!ctm) return { x: 0, y: 0 }
  const point = svg.createSVGPoint()
  point.x = clientX
  point.y = clientY
  const transformed = point.matrixTransform(ctm.inverse())
  return { x: transformed.x, y: transformed.y }
}

function commitMove(id: string, at: Point): void {
  dispatchAndApply(new MoveElementCommand(id, at))
}

function commitResize(id: string, target: { at: Point; size: Size }): void {
  dispatchAndApply(new ResizeElementCommand(id, target))
}

function commitRotate(id: string, rotation: number): void {
  dispatchAndApply(new RotateElementCommand(id, rotation))
}

function normalizeDegrees(degrees: number): number {
  return ((degrees % 360) + 360) % 360
}

/** Angle of `v`, in degrees, using the same axes `rotatePoint`'s matrix does —
 * so a pointer sweeping around the center tracks 1:1 with the visual rotation. */
function angleOfVector(v: Vector): number {
  return (Math.atan2(v.y, v.x) * 180) / Math.PI
}

function commitOpeningMove(
  id: string,
  target: { wallSide: WallSide; offset: number },
): void {
  dispatchAndApply(new MoveOpeningCommand(id, target))
}

export interface FurnitureDragHandle {
  /** Local (room-relative) position while actively dragging; undefined when idle. */
  liveAt: Point | undefined
  onMouseDown: (event: ReactMouseEvent<SVGGElement>) => void
}

/**
 * Drag-to-move for a furniture/closet shape. Uses plain mouse events (rather
 * than Pointer Events) with window-level listeners while the button is held —
 * the classic drag pattern, universally supported for mouse-driven input.
 * mousedown captures the start position, mousemove updates a local live
 * preview (snapped to grid), mouseup commits via MoveElementCommand and
 * patches the editor text.
 */
export function useFurnitureDrag(
  furnitureId: string,
  committedAt: Point,
): FurnitureDragHandle {
  const [liveAt, setLiveAt] = useState<Point | undefined>(undefined)
  // Mirrors `liveAt` outside React state. handleUp needs to read the latest
  // live position to commit it — using setState's functional-updater form for
  // that (`setLiveAt(current => { commitMove(current); return undefined })`)
  // is the tempting alternative, but React may invoke updater functions more
  // than once (StrictMode's purity check, and its own eager-bailout
  // evaluation for updates from outside React's event system, as this
  // window-level listener is) — which would run commitMove's side effects
  // (dispatch + text patch) twice. A ref sidesteps that entirely: it's read,
  // not computed from, so there's nothing for React to re-invoke.
  const liveAtRef = useRef<Point | undefined>(undefined)

  const onMouseDown = useCallback(
    (event: ReactMouseEvent<SVGGElement>) => {
      if (event.button !== 0) return
      if (useProjectStore.getState().pendingTextEdit) return
      const ownerSvg = event.currentTarget.ownerSVGElement
      if (!ownerSvg) return
      // Narrowing doesn't cross into the nested function declarations below,
      // so re-bind to a type guaranteed non-null for their closures.
      const svg: SVGSVGElement = ownerSvg

      event.preventDefault()
      const pointerStart = clientToPlan(svg, event.clientX, event.clientY)
      const atStart = committedAt
      liveAtRef.current = atStart
      setLiveAt(atStart)

      function handleMove(moveEvent: globalThis.MouseEvent): void {
        const pointerNow = clientToPlan(svg, moveEvent.clientX, moveEvent.clientY)
        const next = snapPoint(
          {
            x: atStart.x + (pointerNow.x - pointerStart.x),
            y: atStart.y + (pointerNow.y - pointerStart.y),
          },
          GRID_SNAP_MM,
        )
        liveAtRef.current = next
        setLiveAt(next)
      }

      function handleUp(): void {
        window.removeEventListener('mousemove', handleMove)
        window.removeEventListener('mouseup', handleUp)
        const finalAt = liveAtRef.current
        liveAtRef.current = undefined
        setLiveAt(undefined)
        if (finalAt) commitMove(furnitureId, finalAt)
      }

      window.addEventListener('mousemove', handleMove)
      window.addEventListener('mouseup', handleUp)
    },
    [furnitureId, committedAt],
  )

  return { liveAt, onMouseDown }
}

interface NearestWall {
  wall: Wall
  closest: ClosestPointResult
}

/** The wall (from `walls`, always non-empty) whose segment is perpendicularly
 * closest to `point` — how a dragged opening picks up a new wall to attach to. */
function findNearestWall(walls: Wall[], point: Point): NearestWall {
  let best: NearestWall | undefined
  for (const wall of walls) {
    const closest = closestPointOnSegment(point, wall.segment)
    if (!best || closest.distanceFrom < best.closest.distanceFrom) {
      best = { wall, closest }
    }
  }
  return best!
}

export interface OpeningPosition {
  wallSide: WallSide
  offset: number
}

export interface OpeningDragHandle {
  /** Live wall + offset while actively dragging; undefined when idle. */
  live: OpeningPosition | undefined
  onMouseDown: (event: ReactMouseEvent<SVGGElement>) => void
}

/**
 * Drag-to-move for a door/window, including onto a different wall of the same
 * room. On every mousemove, the pointer's plan-space position is projected
 * onto whichever wall segment is currently closest (clamped to that wall's
 * extent), so the opening "snaps" onto the nearest wall and slides along it.
 */
export function useOpeningDrag(
  openingId: string,
  room: Room,
  width: number,
  committedWallSide: WallSide,
  committedOffset: number,
): OpeningDragHandle {
  const [live, setLive] = useState<OpeningPosition | undefined>(undefined)
  // See useFurnitureDrag's liveAtRef comment: side effects don't belong inside
  // a setState updater, since React may invoke it more than once.
  const liveRef = useRef<OpeningPosition | undefined>(undefined)

  const onMouseDown = useCallback(
    (event: ReactMouseEvent<SVGGElement>) => {
      if (event.button !== 0) return
      if (useProjectStore.getState().pendingTextEdit) return
      const ownerSvg = event.currentTarget.ownerSVGElement
      if (!ownerSvg) return
      const svg: SVGSVGElement = ownerSvg

      event.preventDefault()
      const start: OpeningPosition = {
        wallSide: committedWallSide,
        offset: committedOffset,
      }
      liveRef.current = start
      setLive(start)

      function handleMove(moveEvent: globalThis.MouseEvent): void {
        const pointerNow = clientToPlan(svg, moveEvent.clientX, moveEvent.clientY)
        const nearest = findNearestWall(room.walls, pointerNow)
        const maxOffset = Math.max(0, segmentLength(nearest.wall.segment) - width)
        const offset = Math.min(
          Math.max(snapValue(nearest.closest.distanceAlong, GRID_SNAP_MM), 0),
          maxOffset,
        )
        const next: OpeningPosition = { wallSide: nearest.wall.side, offset }
        liveRef.current = next
        setLive(next)
      }

      function handleUp(): void {
        window.removeEventListener('mousemove', handleMove)
        window.removeEventListener('mouseup', handleUp)
        const final = liveRef.current
        liveRef.current = undefined
        setLive(undefined)
        if (final) commitOpeningMove(openingId, final)
      }

      window.addEventListener('mousemove', handleMove)
      window.addEventListener('mouseup', handleUp)
    },
    [openingId, room, width, committedWallSide, committedOffset],
  )

  return { live, onMouseDown }
}

/** OBB corner index, matching `rectCorners()`'s order: 0=TL, 1=TR, 2=BR, 3=BL. */
export type CornerIndex = 0 | 1 | 2 | 3

function oppositeCorner(index: CornerIndex): CornerIndex {
  return ((index + 2) % 4) as CornerIndex
}

export interface FurnitureResizeHandle {
  /** Live absolute (room+furniture, pre-rotation) rect while resizing; undefined when idle. */
  liveRect: Rect | undefined
  onMouseDown: (
    cornerIndex: CornerIndex,
  ) => (event: ReactMouseEvent<SVGRectElement>) => void
}

/**
 * Resize-by-corner for a furniture/closet shape. Rotation never changes: the
 * dragged corner's absolute position is converted into the furniture's own
 * unrotated local frame (relative to the FIXED opposite/anchor corner, whose
 * absolute position stays constant across the drag), which turns the problem
 * into plain axis-aligned rect resizing. See handleMove below for why this
 * conversion works without needing to know the rotation's actual pivot.
 */
export function useFurnitureResize(
  furnitureId: string,
  roomAt: Point,
  committedAt: Point,
  committedSize: Size,
  rotation: number,
): FurnitureResizeHandle {
  const [liveRect, setLiveRect] = useState<Rect | undefined>(undefined)
  // See useFurnitureDrag's liveAtRef comment: side effects don't belong inside
  // a setState updater, since React may invoke it more than once.
  const liveRectRef = useRef<Rect | undefined>(undefined)

  const onMouseDown = useCallback(
    (cornerIndex: CornerIndex) => (event: ReactMouseEvent<SVGRectElement>) => {
      if (event.button !== 0) return
      if (useProjectStore.getState().pendingTextEdit) return
      const ownerSvg = event.currentTarget.ownerSVGElement
      if (!ownerSvg) return
      const svg: SVGSVGElement = ownerSvg

      event.preventDefault()
      // Stops the furniture's own move-drag (attached to an ancestor <g>)
      // from also starting when a resize handle is grabbed.
      event.stopPropagation()

      const committedRect: Rect = {
        x: roomAt.x + committedAt.x,
        y: roomAt.y + committedAt.y,
        width: committedSize.width,
        height: committedSize.height,
      }
      const anchorIndex = oppositeCorner(cornerIndex)
      // CornerIndex is always 0-3 and both arrays always have exactly 4
      // points, so these indexed accesses can never actually be undefined.
      const anchorLocal = rectCorners(committedRect)[anchorIndex]!
      const anchorAbs = rotateRectToPolygon(committedRect, rotation).points[anchorIndex]!

      liveRectRef.current = committedRect
      setLiveRect(committedRect)

      function handleMove(moveEvent: globalThis.MouseEvent): void {
        const pointerAbs = clientToPlan(svg, moveEvent.clientX, moveEvent.clientY)
        // Rotation pivot cancels out in a difference of two points rigidly
        // attached to the same rotation, so this recovers the pointer's
        // position in the furniture's unrotated local frame without needing
        // to know the *actual* pivot `rotateRectToPolygon` used for the rect.
        const offsetWorld = subtractPoints(pointerAbs, anchorAbs)
        const offsetLocal = rotatePoint(offsetWorld, { x: 0, y: 0 }, -rotation)
        const pointerLocal = addPoints(anchorLocal, offsetLocal)

        const dx = pointerLocal.x - anchorLocal.x
        const dy = pointerLocal.y - anchorLocal.y
        const width = snapValue(
          Math.max(Math.abs(dx), MIN_FURNITURE_SIZE_MM),
          GRID_SNAP_MM,
        )
        const height = snapValue(
          Math.max(Math.abs(dy), MIN_FURNITURE_SIZE_MM),
          GRID_SNAP_MM,
        )
        const x = dx >= 0 ? anchorLocal.x : anchorLocal.x - width
        const y = dy >= 0 ? anchorLocal.y : anchorLocal.y - height

        const next: Rect = { x, y, width, height }
        liveRectRef.current = next
        setLiveRect(next)
      }

      function handleUp(): void {
        window.removeEventListener('mousemove', handleMove)
        window.removeEventListener('mouseup', handleUp)
        const final = liveRectRef.current
        liveRectRef.current = undefined
        setLiveRect(undefined)
        if (final) {
          commitResize(furnitureId, {
            at: { x: final.x - roomAt.x, y: final.y - roomAt.y },
            size: { width: final.width, height: final.height },
          })
        }
      }

      window.addEventListener('mousemove', handleMove)
      window.addEventListener('mouseup', handleUp)
    },
    [furnitureId, roomAt, committedAt, committedSize, rotation],
  )

  return { liveRect, onMouseDown }
}

export interface FurnitureRotateHandle {
  /** Live rotation (degrees) while actively rotating; undefined when idle. */
  liveRotation: number | undefined
  onMouseDown: (event: ReactMouseEvent<SVGCircleElement>) => void
}

/**
 * Rotate-by-handle for a furniture/closet shape, pivoting around its own
 * center (which rotation never moves). Tracks the pointer's angle around that
 * center rather than its raw position, so the shape turns by exactly the
 * angle the pointer sweeps through, snapped to `ROTATION_SNAP_DEG`.
 */
export function useFurnitureRotate(
  furnitureId: string,
  roomAt: Point,
  committedAt: Point,
  committedSize: Size,
  committedRotation: number,
): FurnitureRotateHandle {
  const [liveRotation, setLiveRotation] = useState<number | undefined>(undefined)
  // See useFurnitureDrag's liveAtRef comment: side effects don't belong inside
  // a setState updater, since React may invoke it more than once.
  const liveRotationRef = useRef<number | undefined>(undefined)

  const onMouseDown = useCallback(
    (event: ReactMouseEvent<SVGCircleElement>) => {
      if (event.button !== 0) return
      if (useProjectStore.getState().pendingTextEdit) return
      const ownerSvg = event.currentTarget.ownerSVGElement
      if (!ownerSvg) return
      const svg: SVGSVGElement = ownerSvg

      event.preventDefault()
      // Stops the furniture's own move-drag (attached to an ancestor <g>)
      // from also starting when the rotate handle is grabbed.
      event.stopPropagation()

      const center = rectCenter({
        x: roomAt.x + committedAt.x,
        y: roomAt.y + committedAt.y,
        width: committedSize.width,
        height: committedSize.height,
      })
      const pointerStart = clientToPlan(svg, event.clientX, event.clientY)
      const startPointerAngle = angleOfVector(subtractPoints(pointerStart, center))

      function handleMove(moveEvent: globalThis.MouseEvent): void {
        const pointerNow = clientToPlan(svg, moveEvent.clientX, moveEvent.clientY)
        const pointerAngle = angleOfVector(subtractPoints(pointerNow, center))
        const delta = pointerAngle - startPointerAngle
        const snapped =
          Math.round((committedRotation + delta) / ROTATION_SNAP_DEG) * ROTATION_SNAP_DEG
        const next = normalizeDegrees(snapped)
        liveRotationRef.current = next
        setLiveRotation(next)
      }

      function handleUp(): void {
        window.removeEventListener('mousemove', handleMove)
        window.removeEventListener('mouseup', handleUp)
        const final = liveRotationRef.current
        liveRotationRef.current = undefined
        setLiveRotation(undefined)
        if (final !== undefined) commitRotate(furnitureId, final)
      }

      window.addEventListener('mousemove', handleMove)
      window.addEventListener('mouseup', handleUp)
    },
    [furnitureId, roomAt, committedAt, committedSize, committedRotation],
  )

  return { liveRotation, onMouseDown }
}
