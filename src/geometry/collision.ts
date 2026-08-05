import type { Point, Polygon, Rect, Vector } from './primitives'

/** Axis-aligned overlap test between two rects. Touching edges do not count as overlap. */
export function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  )
}

/** True if `inner` fits entirely within `outer` (both axis-aligned). */
export function rectContains(outer: Rect, inner: Rect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  )
}

/** Ray-casting point-in-polygon test. Works for convex and simple concave polygons. */
export function pointInPolygon(p: Point, polygon: Polygon): boolean {
  const pts = polygon.points
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const pi = pts[i]!
    const pj = pts[j]!
    const intersects =
      pi.y > p.y !== pj.y > p.y &&
      p.x < ((pj.x - pi.x) * (p.y - pi.y)) / (pj.y - pi.y) + pi.x
    if (intersects) inside = !inside
  }
  return inside
}

function polygonEdgeNormals(polygon: Polygon): Vector[] {
  const pts = polygon.points
  const normals: Vector[] = []
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!
    const b = pts[(i + 1) % pts.length]!
    const edge = { x: b.x - a.x, y: b.y - a.y }
    normals.push({ x: -edge.y, y: edge.x })
  }
  return normals
}

function projectPolygon(polygon: Polygon, axis: Vector): { min: number; max: number } {
  const dots = polygon.points.map((p) => p.x * axis.x + p.y * axis.y)
  return { min: Math.min(...dots), max: Math.max(...dots) }
}

/**
 * Separating Axis Theorem overlap test for two convex polygons (e.g. two
 * furniture OBBs, or an OBB against a room outline). Touching edges do not
 * count as overlap.
 */
export function convexPolygonsOverlap(a: Polygon, b: Polygon): boolean {
  const axes = [...polygonEdgeNormals(a), ...polygonEdgeNormals(b)]
  for (const axis of axes) {
    const lengthSq = axis.x * axis.x + axis.y * axis.y
    if (lengthSq === 0) continue
    const projA = projectPolygon(a, axis)
    const projB = projectPolygon(b, axis)
    if (projA.max <= projB.min || projB.max <= projA.min) return false
  }
  return true
}

/** True if every point of `inner` lies within `outer` (both convex). */
export function polygonContains(outer: Polygon, inner: Polygon): boolean {
  return inner.points.every((p) => pointInPolygon(p, outer))
}
