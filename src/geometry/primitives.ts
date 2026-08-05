/**
 * Pure geometric primitives, in millimeters. No dependency on React, the DSL,
 * or the domain model — this module only knows about shapes and numbers.
 */

export type Millimeters = number
export type Degrees = number

export interface Point {
  x: Millimeters
  y: Millimeters
}

export interface Vector {
  x: Millimeters
  y: Millimeters
}

export interface Size {
  width: Millimeters
  height: Millimeters
}

export interface Rect {
  x: Millimeters
  y: Millimeters
  width: Millimeters
  height: Millimeters
}

export interface Segment {
  start: Point
  end: Point
}

export interface Polygon {
  points: Point[]
}

/** 2D affine matrix in row-major form: [a c e; b d f; 0 0 1]. */
export interface Matrix2D {
  a: number
  b: number
  c: number
  d: number
  e: number
  f: number
}

export function point(x: Millimeters, y: Millimeters): Point {
  return { x, y }
}

export function vector(x: Millimeters, y: Millimeters): Vector {
  return { x, y }
}

export function addPoints(a: Point, b: Vector): Point {
  return { x: a.x + b.x, y: a.y + b.y }
}

export function subtractPoints(a: Point, b: Point): Vector {
  return { x: a.x - b.x, y: a.y - b.y }
}

export function scaleVector(v: Vector, factor: number): Vector {
  return { x: v.x * factor, y: v.y * factor }
}

export function vectorLength(v: Vector): number {
  return Math.hypot(v.x, v.y)
}

export function distance(a: Point, b: Point): number {
  return vectorLength(subtractPoints(b, a))
}

export function segmentLength(segment: Segment): number {
  return distance(segment.start, segment.end)
}

/** Point at `distance` mm from `segment.start`, along the segment's direction. */
export function pointAlongSegment(segment: Segment, distanceMm: Millimeters): Point {
  const length = segmentLength(segment)
  if (length === 0) return { ...segment.start }
  const direction = scaleVector(subtractPoints(segment.end, segment.start), 1 / length)
  return addPoints(segment.start, scaleVector(direction, distanceMm))
}

export interface ClosestPointResult {
  point: Point
  /** Distance from `segment.start` to the closest point, clamped to [0, segment length]. */
  distanceAlong: Millimeters
  /** Perpendicular distance from the query point to the closest point on the segment. */
  distanceFrom: Millimeters
}

/** The closest point on a segment to an arbitrary point, clamped to the
 * segment's extent (never projects past either end). */
export function closestPointOnSegment(p: Point, segment: Segment): ClosestPointResult {
  const length = segmentLength(segment)
  if (length === 0) {
    return {
      point: { ...segment.start },
      distanceAlong: 0,
      distanceFrom: distance(p, segment.start),
    }
  }
  const direction = scaleVector(subtractPoints(segment.end, segment.start), 1 / length)
  const toPoint = subtractPoints(p, segment.start)
  const projected = toPoint.x * direction.x + toPoint.y * direction.y
  const distanceAlong = Math.min(Math.max(projected, 0), length)
  const closest = addPoints(segment.start, scaleVector(direction, distanceAlong))
  return { point: closest, distanceAlong, distanceFrom: distance(p, closest) }
}

export function rectCenter(rect: Rect): Point {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
}

/** The four corners of a rect, clockwise starting at the top-left. */
export function rectCorners(rect: Rect): [Point, Point, Point, Point] {
  return [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.width, y: rect.y },
    { x: rect.x + rect.width, y: rect.y + rect.height },
    { x: rect.x, y: rect.y + rect.height },
  ]
}

export function rectToPolygon(rect: Rect): Polygon {
  return { points: rectCorners(rect) }
}

export function identityMatrix(): Matrix2D {
  return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }
}

export function translateMatrix(dx: number, dy: number): Matrix2D {
  return { a: 1, b: 0, c: 0, d: 1, e: dx, f: dy }
}

export function rotateMatrix(degrees: Degrees): Matrix2D {
  const rad = (degrees * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  return { a: cos, b: sin, c: -sin, d: cos, e: 0, f: 0 }
}

/** Composes two matrices as `m1` applied first, then `m2` (i.e. m2 · m1). */
export function composeMatrix(m1: Matrix2D, m2: Matrix2D): Matrix2D {
  return {
    a: m2.a * m1.a + m2.c * m1.b,
    b: m2.b * m1.a + m2.d * m1.b,
    c: m2.a * m1.c + m2.c * m1.d,
    d: m2.b * m1.c + m2.d * m1.d,
    e: m2.a * m1.e + m2.c * m1.f + m2.e,
    f: m2.b * m1.e + m2.d * m1.f + m2.f,
  }
}

export function applyMatrix(m: Matrix2D, p: Point): Point {
  return {
    x: m.a * p.x + m.c * p.y + m.e,
    y: m.b * p.x + m.d * p.y + m.f,
  }
}

export function rotatePoint(p: Point, pivot: Point, degrees: Degrees): Point {
  const toOrigin = translateMatrix(-pivot.x, -pivot.y)
  const rotate = rotateMatrix(degrees)
  const backToPivot = translateMatrix(pivot.x, pivot.y)
  const m = composeMatrix(composeMatrix(toOrigin, rotate), backToPivot)
  return applyMatrix(m, p)
}

/**
 * The oriented bounding box of a rect rotated by `degrees` around `pivot`
 * (defaults to the rect's own center — how furniture rotation is defined).
 */
export function rotateRectToPolygon(
  rect: Rect,
  degrees: Degrees,
  pivot?: Point,
): Polygon {
  const center = pivot ?? rectCenter(rect)
  const points = rectCorners(rect).map((corner) => rotatePoint(corner, center, degrees))
  return { points }
}

/** Axis-aligned bounding box of an arbitrary polygon. */
export function polygonBoundingBox(polygon: Polygon): Rect {
  const xs = polygon.points.map((p) => p.x)
  const ys = polygon.points.map((p) => p.y)
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const maxX = Math.max(...xs)
  const maxY = Math.max(...ys)
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}
