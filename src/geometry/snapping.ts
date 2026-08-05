import type { Millimeters, Point } from './primitives'

/** Rounds `value` to the nearest multiple of `gridSize`. A gridSize <= 0 disables snapping. */
export function snapValue(value: Millimeters, gridSize: Millimeters): Millimeters {
  if (gridSize <= 0) return value
  return Math.round(value / gridSize) * gridSize
}

export function snapPoint(p: Point, gridSize: Millimeters): Point {
  return { x: snapValue(p.x, gridSize), y: snapValue(p.y, gridSize) }
}
