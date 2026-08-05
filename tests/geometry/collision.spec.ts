import { describe, expect, it } from 'vitest'
import {
  convexPolygonsOverlap,
  pointInPolygon,
  polygonContains,
  rectContains,
  rectsOverlap,
} from '@geometry/collision'
import { rectToPolygon, rotateRectToPolygon } from '@geometry/primitives'

describe('rectsOverlap', () => {
  it('detects overlapping rects', () => {
    expect(
      rectsOverlap(
        { x: 0, y: 0, width: 10, height: 10 },
        { x: 5, y: 5, width: 10, height: 10 },
      ),
    ).toBe(true)
  })

  it('does not consider touching edges as overlap', () => {
    expect(
      rectsOverlap(
        { x: 0, y: 0, width: 10, height: 10 },
        { x: 10, y: 0, width: 10, height: 10 },
      ),
    ).toBe(false)
  })

  it('detects disjoint rects', () => {
    expect(
      rectsOverlap(
        { x: 0, y: 0, width: 10, height: 10 },
        { x: 100, y: 100, width: 10, height: 10 },
      ),
    ).toBe(false)
  })
})

describe('rectContains', () => {
  it('is true when the inner rect fits entirely within the outer rect', () => {
    expect(
      rectContains(
        { x: 0, y: 0, width: 100, height: 100 },
        { x: 10, y: 10, width: 20, height: 20 },
      ),
    ).toBe(true)
  })

  it('is false when the inner rect spills outside the outer rect', () => {
    expect(
      rectContains(
        { x: 0, y: 0, width: 100, height: 100 },
        { x: 90, y: 90, width: 20, height: 20 },
      ),
    ).toBe(false)
  })
})

describe('pointInPolygon', () => {
  const square = rectToPolygon({ x: 0, y: 0, width: 10, height: 10 })

  it('is true for a point inside the polygon', () => {
    expect(pointInPolygon({ x: 5, y: 5 }, square)).toBe(true)
  })

  it('is false for a point outside the polygon', () => {
    expect(pointInPolygon({ x: 50, y: 50 }, square)).toBe(false)
  })
})

describe('convexPolygonsOverlap (SAT)', () => {
  it('detects overlap between a rotated furniture OBB and a room outline when it fits', () => {
    const room = rectToPolygon({ x: 0, y: 0, width: 5000, height: 4000 })
    const furniture = rotateRectToPolygon({ x: 500, y: 300, width: 2000, height: 900 }, 0)
    expect(convexPolygonsOverlap(room, furniture)).toBe(true)
  })

  it('detects no overlap between two disjoint rotated rects', () => {
    const a = rotateRectToPolygon({ x: 0, y: 0, width: 100, height: 100 }, 45)
    const b = rotateRectToPolygon({ x: 1000, y: 1000, width: 100, height: 100 }, 45)
    expect(convexPolygonsOverlap(a, b)).toBe(false)
  })

  it('detects overlap between two rotated rects that intersect', () => {
    const a = rotateRectToPolygon({ x: 0, y: 0, width: 200, height: 200 }, 45)
    const b = rotateRectToPolygon({ x: 100, y: 100, width: 200, height: 200 }, 45)
    expect(convexPolygonsOverlap(a, b)).toBe(true)
  })
})

describe('polygonContains', () => {
  it('is true when a furniture OBB fits entirely inside a room outline', () => {
    const room = rectToPolygon({ x: 0, y: 0, width: 5000, height: 4000 })
    const furniture = rotateRectToPolygon(
      { x: 500, y: 800, width: 2000, height: 900 },
      90,
    )
    expect(polygonContains(room, furniture)).toBe(true)
  })

  it('is false when a furniture OBB spills outside a room outline', () => {
    const room = rectToPolygon({ x: 0, y: 0, width: 500, height: 400 })
    const furniture = rotateRectToPolygon({ x: 0, y: 0, width: 2000, height: 900 }, 0)
    expect(polygonContains(room, furniture)).toBe(false)
  })
})
