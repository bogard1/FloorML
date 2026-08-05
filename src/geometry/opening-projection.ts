import type { Millimeters, Segment } from './primitives'
import { pointAlongSegment, segmentLength } from './primitives'

/** The minimal shape a wall needs to have for opening projection — no domain dependency. */
export interface WallLike {
  segment: Segment
  thickness: Millimeters
}

/**
 * Projects a door/window onto its wall's centerline, given its offset from the
 * wall's start and its width. Returns the opening's own centerline segment.
 */
export function projectOpeningOnWall(
  wall: WallLike,
  offset: Millimeters,
  width: Millimeters,
): Segment {
  return {
    start: pointAlongSegment(wall.segment, offset),
    end: pointAlongSegment(wall.segment, offset + width),
  }
}

/** True if an opening of `width` at `offset` fits within the wall's length. */
export function openingFitsOnWall(
  wall: WallLike,
  offset: Millimeters,
  width: Millimeters,
): boolean {
  return offset >= 0 && width >= 0 && offset + width <= segmentLength(wall.segment)
}
